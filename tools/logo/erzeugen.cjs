/**
 * Erzeugt alle Bilddateien des Logos neu:
 *   npm run dev -- --port 5178   (in einem zweiten Terminal)
 *   npx electron tools/logo/erzeugen.cjs http://localhost:5178
 * `icon.icns` für macOS entsteht nur auf einem Mac (iconutil).
 */
const { app, BrowserWindow } = require('electron');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '../..');
const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'logo-'));
app.setPath('userData', path.join(temp, 'daten'));

/** Windows-Icon: Kopf, Verzeichnis, dann die PNG-Dateien unverändert */
function ico(images) {
  const head = Buffer.alloc(6 + 16 * images.length);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(images.length, 4);
  let offset = head.length;
  images.forEach(({ size, png }, i) => {
    const at = 6 + 16 * i;
    head.writeUInt8(size % 256, at);
    head.writeUInt8(size % 256, at + 1);
    head.writeUInt16LE(1, at + 4);
    head.writeUInt16LE(32, at + 6);
    head.writeUInt32LE(png.length, at + 8);
    head.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([head, ...images.map((i) => i.png)]);
}

app.whenReady().then(async () => {
  const w = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false } });
  w.webContents.on('console-message', (e) => e.level === 'error' && console.error(e.message));
  const url = `${process.argv[2] ?? 'http://localhost:5173'}/tools/logo/index.html`;
  // Vite lädt die Seite beim ersten Aufruf manchmal selbst neu und bricht den Aufruf damit ab.
  for (let i = 0; ; i++) {
    try { await w.loadURL(url); break; } catch (e) { if (i === 4) throw e; await new Promise((r) => setTimeout(r, 1000)); }
  }
  const run = (code) => w.webContents.executeJavaScript(code);
  for (let i = 0; i < 80 && !(await run('!!window.logo')); i++) await new Promise((r) => setTimeout(r, 250));
  const png = async (...args) => Buffer.from((await run(`logo(...${JSON.stringify(args)})`)).split(',')[1], 'base64');
  const save = (file, data) => {
    fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
    fs.writeFileSync(path.join(root, file), data);
  };

  const windows = [];
  for (const size of [16, 24, 32, 48, 64, 128, 256]) windows.push({ size, png: await png('icon', size) });
  save('build/icon.ico', ico(windows));
  save('build/icon.png', await png('icon', 1024));
  save('src/assets/icon.png', await png('icon', 128));
  save('godot/assets/icon.png', await png('icon', 128));
  save('docs/images/logo.png', await png('wordmark', 0));
  save('docs/images/logo-dark.png', await png('wordmark', 1));

  if (process.platform === 'darwin') {
    const set = path.join(temp, 'icon.iconset');
    fs.mkdirSync(set);
    for (const size of [16, 32, 128, 256, 512]) for (const scale of [1, 2]) {
      fs.writeFileSync(path.join(set, `icon_${size}x${size}${scale === 2 ? '@2x' : ''}.png`), await png('icon', size * scale, size <= 32 ? 0.04 : 0.098));
    }
    execFileSync('iconutil', ['-c', 'icns', set, '-o', path.join(root, 'build/icon.icns')]);
  }
  app.quit();
}).catch((e) => { console.error(e); app.exit(1); });
