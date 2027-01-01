const { app, BrowserWindow, Menu, shell } = require('electron');
const { renameSync, writeFileSync } = require('node:fs');
const path = require('node:path');

// Ordner aus der Zeit, als die App „RC-Fahrtrainer“ hieß: Dort liegen Sterne, Bestzeiten und Sendereinrichtung.
app.setPath('userData', path.join(app.getPath('appData'), 'rc-fahrtrainer'));

// Töne auch dann, wenn die App nur mit der Fernsteuerung bedient wird (ohne Klick oder Taste).
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// Linux: Ansagen laufen über speech-dispatcher und müssen eigens eingeschaltet werden.
if (process.platform === 'linux') app.commandLine.appendSwitch('enable-speech-dispatcher');

let quitting = false;
app.on('before-quit', () => { quitting = true; });

/**
 * Legt die Spielstände zusätzlich als Datei ab. Die Godot-Version kann den Speicher des Browsers nicht lesen
 * und übernimmt sie beim ersten Start von dort. Diese App selbst liest die Datei nie.
 */
async function saveCopy(win) {
  try {
    const all = await win.webContents.executeJavaScript(
      `Object.fromEntries(Object.entries(localStorage).filter(([key]) => key.split('/')[0] === 'rc-fahrtrainer'))`);
    if (!Object.keys(all).length) return;
    const file = path.join(app.getPath('userData'), 'spielstand.json');
    writeFileSync(file + '.neu', JSON.stringify(all));
    renameSync(file + '.neu', file);
  } catch (error) {
    console.warn('Spielstand nicht kopiert:', error.message);
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 900,
    minHeight: 620,
    backgroundColor: '#4a4f56',
    title: 'LateApexRC',
    // macOS und Windows nehmen das Icon aus dem Programm, Linux braucht es am Fenster.
    ...(process.platform === 'linux' && { icon: path.join(__dirname, '..', 'build', 'icon.png') }),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  });
  // Die App lädt nur eigene Dateien; fremde Adressen gehören in den Browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event) => event.preventDefault());
  win.webContents.on('did-finish-load', () => saveCopy(win));
  // Beim Schließen kurz aufhalten, damit auch die letzte Fahrt dabei ist. Hängt die Seite, geht das Fenster trotzdem zu.
  win.on('close', (event) => {
    event.preventDefault();
    Promise.race([saveCopy(win), new Promise((done) => setTimeout(done, 1000))]).then(() => {
      win.destroy();
      // Das Aufhalten hat auch das Beenden der App abgebrochen.
      if (quitting) app.quit();
    });
  });
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
}

app.whenReady().then(() => {
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null);
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
