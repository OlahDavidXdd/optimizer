const { app, BrowserWindow, ipcMain } = require('electron');
const { exec } = require('child_process');

let win;

function createWindow() {
  win = new BrowserWindow({
    width: 1100,
    height: 720,
    minWidth: 850,
    minHeight: 600,
    frame: false,
    transparent: true,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false
    }
  });

  win.loadFile('index.html');
}

ipcMain.on('window-control', (event, action) => {
  if (!win) return;
  if (action === 'minimize') win.minimize();
  else if (action === 'maximize') {
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
  } else if (action === 'close') {
    win.close();
  }
});

ipcMain.handle('run-powershell', async (event, command) => {
  return new Promise((resolve) => {
    exec(`powershell -ExecutionPolicy Bypass -Command "${command}"`, (error, stdout, stderr) => {
      if (error) resolve({ success: false, output: stderr || error.message });
      else resolve({ success: true, output: stdout });
    });
  });
});

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});