import { describe, expect, it } from 'vitest';

const { parseScript, renderLocal } = require('../app/modules/local-export/index.js');

describe('local-export', () => {
  describe('parseScript', () => {
    it('returns one caption per line in order', () => {
      expect(parseScript('最初の行\n次の行\n最後の行')).toEqual(['最初の行', '次の行', '最後の行']);
    });

    it('accepts Windows line endings', () => {
      expect(parseScript('一行目\r\n二行目\r\n')).toEqual(['一行目', '二行目']);
    });

    it('trims lines and drops blank ones, including full-width spaces', () => {
      expect(parseScript('\n  一行目  \n\n \t \n\u3000\n\u3000二行目\u3000\n')).toEqual(['一行目', '二行目']);
    });

    it.each([undefined, null, 42, ['一行目']])('rejects a non-string script: %j', (script) => {
      expect(() => parseScript(script)).toThrow('4,000文字以内');
    });

    it.each(['', '   ', '\n\r\n\t\n'])('rejects a script without text: %j', (script) => {
      expect(() => parseScript(script)).toThrow('1〜40行');
    });

    it('accepts 40 lines and rejects 41, not counting blank lines', () => {
      expect(parseScript(Array(40).fill('字幕').join('\n\n'))).toHaveLength(40);
      expect(() => parseScript(Array(41).fill('字幕').join('\n'))).toThrow('1〜40行');
    });

    it('accepts 4,000 characters and rejects 4,001', () => {
      expect(parseScript('あ'.repeat(4000))).toEqual(['あ'.repeat(4000)]);
      expect(() => parseScript('あ'.repeat(4001))).toThrow('4,000文字以内');
    });
  });

  describe('renderLocal input checks', () => {
    // Invalid input must be rejected before any external command runs.
    const render = (options) => renderLocal({
      files: ['/media/a.png'], script: '字幕', duration: 30, outputPath: '/no-such-dir/out.mp4',
      ffmpeg: '/no-such-ffmpeg', ...options,
    });

    it.each([29, 61, 30.5, '30', undefined])('rejects duration %j', async (duration) => {
      await expect(render({ duration })).rejects.toThrow('30〜60秒');
    });

    it('rejects missing, unsupported and too many files', async () => {
      await expect(render({ files: [] })).rejects.toThrow('対応する画像・動画');
      await expect(render({ files: ['/media/a.txt'] })).rejects.toThrow('対応する画像・動画');
      await expect(render({ files: Array(31).fill('/media/a.png') })).rejects.toThrow('対応する画像・動画');
    });

    it('refuses to overwrite a source file', async () => {
      await expect(render({ files: ['/media/a.mp4'], outputPath: '/media/x/../a.mp4' }))
        .rejects.toThrow('素材と異なるファイル名');
    });
  });
});
