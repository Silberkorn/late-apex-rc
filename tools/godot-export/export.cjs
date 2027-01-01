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
    const { gltf, info, signs } = await web.executeJavaScript('window.scene(' + JSON.stringify(name) + ')');
    writeFileSync(join(out, name + '.glb'), glb(gltf));
    // Halme und Steine sind Millionen Zahlen: als Text lädt Godot daran über eine Sekunde.
    const data = JSON.parse(info);
    const floats = [];
    let from = 0;
    for (const group of data.instances) {
      floats.push(Float32Array.from(group.data));
      Object.assign(group, { from, count: group.data.length });
      from += group.data.length;
      delete group.data;
    }
    if (from) writeFileSync(join(out, name + '.bin'), Buffer.concat(floats.map((f) => Buffer.from(f.buffer))));
    writeFileSync(join(out, name + '.json'), JSON.stringify(data) + '\n');
    if (signs !== '{}') writeFileSync(join(out, name + '-schilder.json'), signs + '\n');
    console.log(name, Math.round(performance.now() - before), 'ms');
  }
  clearTimeout(zeit);
  app.quit();
}).catch((error) => { console.error(error); app.exit(1); });
