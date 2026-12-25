const { execFileSync } = require('node:child_process');
const { accessSync, constants } = require('node:fs');
const path = require('node:path');
const { createIcon } = require('./icon.cjs');

const root = path.resolve(__dirname, '../..');
const run = (executable, args) => execFileSync(executable, args, {
  cwd: root, encoding: 'utf8', timeout: 15000,
});

function requireFile(name, mode = constants.R_OK) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is required.`);
  const absolute = path.resolve(value);
  accessSync(absolute, mode);
  process.env[name] = absolute;
  return absolute;
}

try {
  if (process.platform !== 'darwin') throw new Error('Build on macOS.');
  const identities = run('/usr/bin/security', ['find-identity', '-v']);
  if (!/Apple Distribution:|3rd Party Mac Developer Application:|Mac App Distribution:/.test(identities)
    || !/3rd Party Mac Developer Installer:|Mac Installer Distribution:/.test(identities)) {
    throw new Error('Install the Mac App Distribution and Mac Installer Distribution identities in Keychain.');
  }
  const profile = requireFile('MAS_PROFILE_PATH');
  const profileXml = run('/usr/bin/security', ['cms', '-D', '-i', profile]);
  const appId = require('../../package.json').build.appId;
  if (!profileXml.includes(`.${appId}</string>`)) {
    throw new Error(`The provisioning profile must be issued for ${appId}.`);
  }
  const ffmpeg = requireFile('MAS_FFMPEG_PATH', constants.R_OK | constants.X_OK);
  requireFile('MAS_FFMPEG_NOTICES');
  const architecture = process.arch === 'arm64' ? 'arm64' : 'x64';
  const architectures = run('/usr/bin/lipo', ['-archs', ffmpeg]).trim().split(/\s+/);
  if (!architectures.includes(architecture === 'x64' ? 'x86_64' : 'arm64')) {
    throw new Error(`The FFmpeg helper must support ${architecture}.`);
  }
  const dependencies = run('/usr/bin/otool', ['-L', ffmpeg]).split('\n').slice(1).filter(Boolean);
  if (dependencies.some(line => !/^\s+\/(usr\/lib|System\/Library)\//.test(line))) {
    throw new Error('FFmpeg must have no runtime dependency outside the macOS system libraries.');
  }
  const ffmpegHelp = (option) => run(ffmpeg, ['-hide_banner', option]);
  if (!/\bsubtitles\b/.test(ffmpegHelp('-filters'))
    || !/\blibopenh264\b/.test(ffmpegHelp('-encoders'))) {
    throw new Error('FFmpeg must support the subtitles filter and libopenh264.');
  }
  if (/--enable-(gpl|nonfree)\b/.test(ffmpegHelp('-version'))) {
    throw new Error('Use the designated FFmpeg build without GPL and nonfree components.');
  }
  run(ffmpeg, [
    '-v', 'error', '-f', 'lavfi', '-i', 'color=size=1280x720:rate=30',
    '-frames:v', '3', '-c:v', 'libopenh264', '-f', 'null', '-',
  ]);
  process.env.MAS_ICON_PATH = process.env.MAS_ICON_PATH
    ? requireFile('MAS_ICON_PATH')
    : createIcon(path.join(root, 'dist', 'assets', 'VideoEditor.icns'));
  execFileSync('npm', ['run', 'build:renderer'], { cwd: root, stdio: 'inherit' });
  execFileSync(path.join(root, 'node_modules/.bin/electron-builder'), [
    '--config', 'packaging/mac/mas.config.cjs', '--mac', 'mas', `--${architecture}`, '--publish', 'never',
  ], { cwd: root, stdio: 'inherit' });
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
