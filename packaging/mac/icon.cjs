const { execFileSync } = require('node:child_process');
const { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } = require('node:fs');
const os = require('node:os');
const path = require('node:path');

function chunk(type, data) {
  const header = Buffer.alloc(8);
  header.write(type, 0, 'ascii');
  header.writeUInt32BE(header.length + data.length, 4);
  return Buffer.concat([header, data]);
}

function createIcon(output) {
  const temp = mkdtempSync(path.join(os.tmpdir(), 'video-editor-icon-'));
  const source = path.join(temp, 'icon.png');
  const run = (file, args) => execFileSync(file, args, { stdio: 'pipe' });
  try {
    run('/usr/bin/swift', [
      '-module-cache-path', path.join(temp, 'modules'),
      path.join(__dirname, 'create-icon.swift'), source,
    ]);
    const representations = [
      [16, 'icp4'], [32, 'icp5'], [128, 'ic07'], [256, 'ic08'], [512, 'ic09'], [1024, 'ic10'],
    ].map(([size, type]) => {
      const png = path.join(temp, `icon-${size}.png`);
      run('/usr/bin/sips', ['-z', String(size), String(size), source, '--out', png]);
      return chunk(type, readFileSync(png));
    });
    mkdirSync(path.dirname(output), { recursive: true });
    writeFileSync(output, chunk('icns', Buffer.concat(representations)));
    return output;
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}

module.exports = { createIcon };
