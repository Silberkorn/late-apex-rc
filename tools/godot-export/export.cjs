const { app, BrowserWindow } = require('electron');
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const glb = require('./glb.cjs');

const [page, out] = process.argv.slice(2);
app.setPath('userData', out + '-profil');
app.disableHardwareAcceleration();
const zeit = setTimeout(() => { console.error('Zeitüberschreitung'); app.exit(1); }, 300000);

app.whenReady().then(async () => {
  const window = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
  });
  const web = window.webContents;
  web.on('render-process-gone', (_, details) => { console.error(details.reason); app.exit(1); });
  web.on('console-message', (event) => {
    if (event.level === 'error') { console.error(event.message); app.exit(1); }
    if (event.level === 'warning') console.warn(event.message.slice(0, 300));
  });
  await window.loadFile(page);
  const names = await web.executeJavaScript('window.start()');
  for (const name of names) {
    if (!/^[a-zA-Z0-9_-]+$/.test(name)) throw new Error('Ungültiger Dateiname');
    const before = performance.now();
    const { gltf, info } = await web.executeJavaScript('window.scene(' + JSON.stringify(name) + ')');
    writeFileSync(join(out, name + '.glb'), glb(gltf));
    writeFileSync(join(out, name + '.json'), info + '\n');
    console.log(name, Math.round(performance.now() - before), 'ms');
  }
  clearTimeout(zeit);
  app.quit();
}).catch((error) => { console.error(error); app.exit(1); });
