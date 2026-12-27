const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const fs = require('node:fs/promises');
const path = require('node:path');

const run = promisify(execFile);
const mediaExtensions = ['png', 'jpg', 'jpeg', 'webp', 'mov', 'mp4', 'm4v'];

function parseScript(script) {
  if (typeof script !== 'string' || script.length > 4000) {
    throw new Error('台本は4,000文字以内で入力してください。');
  }
  const lines = script.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (!lines.length || lines.length > 40) {
    throw new Error('字幕1枚につき1行で、台本を1〜40行入力してください。');
  }
  return lines;
}

function captionText(line) {
  // A hard break also works with libass builds that lack Unicode word wrapping.
  const characters = [...line];
  const rows = [];
  for (let start = 0; start < characters.length; start += 30) {
    rows.push(characters.slice(start, start + 30).join(''));
  }
  return rows.join('\n');
}

function timestamp(seconds) {
  return new Date(Math.round(seconds * 1000)).toISOString().slice(11, 23).replace('.', ',');
}

async function renderLocal({ files, script, duration, outputPath, ffmpeg, sandboxDirectory, codec = 'libx264' }) {
  const lines = parseScript(script);
  if (!Number.isInteger(duration) || duration < 30 || duration > 60) {
    throw new Error('動画の長さは30〜60秒で指定してください。');
  }
  if (!files.length || files.length > duration || !files.every(file =>
    mediaExtensions.includes(path.extname(file).slice(1).toLowerCase()))) {
    throw new Error('対応する画像・動画を、指定秒数以下の点数で選んでください。');
  }
  if (files.some(file => path.resolve(file) === path.resolve(outputPath))) {
    throw new Error('素材と異なるファイル名を指定してください。');
  }

  const temp = await fs.mkdtemp(path.join(sandboxDirectory || path.dirname(outputPath), '.local-export-'));
  const videoOptions = codec === 'libopenh264'
    ? ['-c:v', codec, '-b:v', '4M']
    : ['-c:v', codec, '-preset', 'fast'];
  const encode = (args) => run(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-nostdin', ...args], {
    cwd: temp, timeout: 180000,
  });
  try {
    let elapsed = 0;
    const cues = [];
    const audioFiles = [];
    for (const [index, line] of lines.entries()) {
      const audio = `voice-${index}.aiff`;
      const textPath = path.join(temp, 'narration.txt');
      await fs.writeFile(textPath, line);
      await run('/usr/bin/say', ['-v', 'Kyoko', '-o', path.join(temp, audio), '-f', textPath], { timeout: 30000 });
      const wav = `voice-${index}.wav`;
      await encode(['-i', audio, '-ar', '48000', '-ac', '1', '-c:a', 'pcm_s16le', wav]);
      // Ask FFmpeg for the exact sample count via raw mono PCM.
      const raw = `voice-${index}.pcm`;
      await encode(['-i', wav, '-f', 's16le', raw]);
      const length = (await fs.stat(path.join(temp, raw))).size / 96000;
      if (!length) throw new Error('macOSの日本語音声（Kyoko）で音声を生成できませんでした。システム設定で音声が利用可能か確認してください。');
      cues.push(`${index + 1}\n${timestamp(elapsed)} --> ${timestamp(elapsed + length)}\n${captionText(line)}\n`);
      elapsed += length;
      if (elapsed > duration) throw new Error('ナレーションが指定秒数を超えます。台本を短くするか、動画の長さを延ばしてください。');
      audioFiles.push(wav);
    }
    await fs.writeFile(path.join(temp, 'captions.srt'), cues.join('\n'));
    await fs.writeFile(path.join(temp, 'audio.txt'), audioFiles.map(file => `file '${file}'\n`).join(''));

    const segments = [];
    for (const [index, file] of files.entries()) {
      const frames = Math.floor((index + 1) * duration * 30 / files.length)
        - Math.floor(index * duration * 30 / files.length);
      const segment = `clip-${index}.mp4`;
      // The child processes only need access to the app's own sandbox container.
      const input = sandboxDirectory ? path.join(temp, `media-${index}${path.extname(file)}`) : file;
      if (sandboxDirectory) await fs.copyFile(file, input);
      await encode([
        '-f', 'lavfi', '-i', 'color=c=black:s=1280x720:r=30',
        '-i', input, '-an',
        '-filter_complex',
        "[1:v:0]fps=30,scale=w='max(2,trunc(min(1280,720*dar)/2)*2)':h='max(2,trunc(min(720,1280/dar)/2)*2)',setsar=1[media];[0:v:0][media]overlay=(W-w)/2:(H-h)/2:eof_action=repeat:repeatlast=1[video]",
        '-map', '[video]',
        '-frames:v', String(frames), ...videoOptions, '-pix_fmt', 'yuv420p', segment,
      ]);
      segments.push(segment);
    }
    await fs.writeFile(path.join(temp, 'video.txt'), segments.map(file => `file '${file}'\n`).join(''));
    await encode([
      '-f', 'concat', '-safe', '1', '-i', 'video.txt',
      '-f', 'concat', '-safe', '1', '-i', 'audio.txt',
      '-map', '0:v:0', '-map', '1:a:0',
      '-vf', "subtitles=captions.srt:force_style='FontName=Hiragino Sans,FontSize=18,Outline=2,MarginV=20'",
      ...videoOptions, '-pix_fmt', 'yuv420p',
      '-af', 'apad', '-c:a', 'aac', '-t', String(duration), '-movflags', '+faststart', 'result.mp4',
    ]);
    const finished = path.join(temp, 'result.mp4');
    if (sandboxDirectory) {
      // A save-panel grant covers the selected file, not sibling temporary files.
      await fs.copyFile(finished, outputPath);
    } else {
      await fs.rename(finished, outputPath);
    }
  } finally {
    await fs.rm(temp, { recursive: true, force: true });
  }
}

module.exports = { mediaExtensions, parseScript, renderLocal };
