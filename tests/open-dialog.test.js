import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { createOpenDialog } = require('../app/electron/open-dialog.js');

function createStore() {
  const data = {};
  return {
    data,
    get: (key) => data[key],
    set: (key, value) => { data[key] = value; },
  };
}

describe('createOpenDialog', () => {
  let folder;
  let store;
  let dialog;
  let openDialog;

  beforeEach(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), 'open-dialog-'));
    store = createStore();
    dialog = { showOpenDialog: vi.fn() };
    openDialog = createOpenDialog(dialog, store);
  });

  afterEach(() => {
    fs.rmSync(folder, { recursive: true, force: true });
  });

  it('starts the next dialog in the folder of the last selected file', async () => {
    const file = path.join(folder, 'clip.mp4');
    dialog.showOpenDialog.mockResolvedValue({ canceled: false, filePaths: [file] });
    const options = { properties: ['openFile'] };

    const first = await openDialog(options);
    await openDialog(options);

    expect(first.filePaths).toEqual([file]);
    expect(dialog.showOpenDialog).toHaveBeenNthCalledWith(1, { properties: ['openFile'] });
    expect(dialog.showOpenDialog).toHaveBeenNthCalledWith(2, { properties: ['openFile'], defaultPath: folder });
    expect(options).toEqual({ properties: ['openFile'] });
  });

  it('remembers the chosen folder itself when picking a directory', async () => {
    dialog.showOpenDialog.mockResolvedValue({ canceled: false, filePaths: [folder] });
    await openDialog({ properties: ['openDirectory'] });
    expect(store.data.lastOpenFolder).toBe(folder);
  });

  it('keeps the remembered folder when the dialog is canceled', async () => {
    store.data.lastOpenFolder = folder;
    dialog.showOpenDialog.mockResolvedValue({ canceled: true, filePaths: [] });
    await openDialog();
    expect(store.data.lastOpenFolder).toBe(folder);
  });

  it('ignores a remembered folder that no longer exists', async () => {
    store.data.lastOpenFolder = path.join(folder, 'removed');
    dialog.showOpenDialog.mockResolvedValue({ canceled: true, filePaths: [] });
    await openDialog({ properties: ['openFile'] });
    expect(dialog.showOpenDialog).toHaveBeenCalledWith({ properties: ['openFile'] });
  });

  it('respects an explicit defaultPath and passes the parent window first', async () => {
    store.data.lastOpenFolder = folder;
    dialog.showOpenDialog.mockResolvedValue({ canceled: true, filePaths: [] });
    const window = {};
    await openDialog({ defaultPath: '/explicit' }, window);
    expect(dialog.showOpenDialog).toHaveBeenCalledWith(window, { defaultPath: '/explicit' });
  });
});
