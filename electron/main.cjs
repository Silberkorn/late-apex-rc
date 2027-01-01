const { app, BrowserWindow, Menu, shell } = require('electron');
const path = require('node:path');

// Ordner aus der Zeit, als die App „RC-Fahrtrainer“ hieß: Dort liegen Sterne, Bestzeiten und Sendereinrichtung.
app.setPath('userData', path.join(app.getPath('appData'), 'rc-fahrtrainer'));

// Töne auch dann, wenn die App nur mit der Fernsteuerung bedient wird (ohne Klick oder Taste).
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// Linux: Ansagen laufen über speech-dispatcher und müssen eigens eingeschaltet werden.
if (process.platform === 'linux') app.commandLine.appendSwitch('enable-speech-dispatcher');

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
