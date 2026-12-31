const { existsSync } = require('node:fs');
const path = require('node:path');

const STORE_KEY = 'lastOpenFolder';

/**
 * Open-file dialog that starts in the folder used last time.
 *
 * Electron 43 以降は defaultPath を省略すると毎回「ダウンロード」が開き、
 * OS も前回のフォルダーを復元しなくなったため、アプリ側で覚えて渡す。
 * https://www.electronjs.org/docs/latest/breaking-changes
 */
function createOpenDialog(dialog, store) {
  return async function openDialog(options = {}, window = null) {
    const lastFolder = store.get(STORE_KEY);
    const dialogOptions = !options.defaultPath && lastFolder && existsSync(lastFolder)
      ? { ...options, defaultPath: lastFolder }
      : options;

    const result = window
      ? await dialog.showOpenDialog(window, dialogOptions)
      : await dialog.showOpenDialog(dialogOptions);

    const selected = !result.canceled && result.filePaths?.[0];
    if (selected) {
      const picksFolder = options.properties?.includes('openDirectory');
      store.set(STORE_KEY, picksFolder ? selected : path.dirname(selected));
    }
    return result;
  };
}

module.exports = { createOpenDialog };
