const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { mkdtemp, readFile, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { setTimeout: delay } = require('node:timers/promises');

function checkRenderer(debuggerUrl) {
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(debuggerUrl);
    const timer = setTimeout(() => finish(new Error('Renderer check timed out')), 3000);

    function finish(error, value) {
      clearTimeout(timer);
      socket.close();
      if (error) reject(error);
      else resolve(value);
    }

    socket.addEventListener('error', () => finish(new Error('DevTools connection failed')), { once: true });
    socket.addEventListener('open', () => socket.send(JSON.stringify({
      id: 1,
      method: 'Runtime.evaluate',
      params: {
        // 実際に開いたウィンドウから IPC を呼び出し、同梱の SQLite まで確認する。
        expression: `(async () => ({
          mounted: document.getElementById('root')?.childElementCount > 0,
          projects: await window.electronAPI?.project.list(),
        }))()`,
        awaitPromise: true,
        returnByValue: true,
      },
    })), { once: true });
    socket.addEventListener('message', ({ data }) => {
      const reply = JSON.parse(data);
      if (reply.id !== 1) return;
      if (reply.error || reply.result.exceptionDetails) {
        finish(new Error('Packaged renderer evaluation failed'));
        return;
      }
      finish(null, reply.result.result.value);
    });
  });
}

async function smoke(executable, flags) {
  const profile = await mkdtemp(join(tmpdir(), 'video-package-smoke-'));
  // 一時プロファイルに対してのみ、ループバックの空きポートを割り当てる。
  const child = spawn(resolve(executable), [
    `--user-data-dir=${profile}`,
    '--disable-gpu',
    '--remote-debugging-address=127.0.0.1',
    '--remote-debugging-port=0',
    ...flags,
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  const closed = new Promise((resolve) => child.once('close', resolve));
  let launchError;
  let log = '';
  child.once('error', (error) => { launchError = error; });
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', (chunk) => { log = (log + chunk).slice(-12000); });
  }

  try {
    const deadline = Date.now() + 45000;
    let lastError;
    while (Date.now() < deadline) {
      if (launchError) throw launchError;
      if (child.exitCode !== null || child.signalCode !== null) {
        throw new Error(`Packaged app exited during startup (${child.exitCode ?? child.signalCode})`);
      }
      try {
        const port = Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]);
        const response = await fetch(`http://127.0.0.1:${port}/json/list`, { signal: AbortSignal.timeout(2000) });
        assert.equal(response.ok, true);
        const page = (await response.json()).find(({ type, url }) =>
          type === 'page' && url.startsWith('file:') && url.endsWith('/build/index.html'));
        assert.ok(page, 'Packaged renderer has not opened');
        const result = await checkRenderer(page.webSocketDebuggerUrl);
        assert.equal(result?.mounted, true);
        assert.equal(result.projects?.success, true, result.projects?.error);
        assert.deepEqual(result.projects.data, []);
        console.log('Packaged renderer started and the isolated SQLite project list loaded.');
        return;
      } catch (error) {
        lastError = error;
        await delay(500);
      }
    }
    throw new Error('Packaged renderer or SQLite did not become ready', { cause: lastError });
  } catch (error) {
    if (log) console.error(log);
    throw error;
  } finally {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await closed;
    await rm(profile, { recursive: true, force: true, maxRetries: 3 });
  }
}

const [executable, ...flags] = process.argv.slice(2);
assert.ok(executable, 'Pass the path to a packaged Electron executable');
smoke(executable, flags).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
