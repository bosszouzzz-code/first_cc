const { app, BrowserWindow, Tray, Menu, ipcMain, Notification, nativeImage } = require('electron');
const path = require('path');

let mainWindow = null;
let tray = null;
let isQuitting = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 380,
    height: 540,
    resizable: false,
    frame: false,
    transparent: false,
    backgroundColor: '#1a1a2e',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  mainWindow.setAlwaysOnTop(true);

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });
}

function createTray() {
  // Create a simple 16x16 tomato icon using canvas-like approach
  // We'll create a simple colored square as tray icon
  const size = 16;
  const buf = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      const cx = x - size / 2, cy = y - size / 2;
      const r = Math.sqrt(cx * cx + cy * cy);
      if (r < size / 2 - 1) {
        buf[i] = 0xe9;     // R
        buf[i + 1] = 0x45; // G
        buf[i + 2] = 0x3a; // B
        buf[i + 3] = 0xff; // A
      } else if (r < size / 2 + 1) {
        buf[i] = 0x16;     // R
        buf[i + 1] = 0x2a; // G
        buf[i + 2] = 0x3e; // B
        buf[i + 3] = 0xff; // A
      } else {
        buf[i + 3] = 0x00; // transparent
      }
    }
  }
  const icon = nativeImage.createFromBuffer(buf, { width: size, height: size });

  tray = new Tray(icon);
  tray.setToolTip('土豆钟 - 就绪');

  updateTrayMenu('idle');
}

function updateTrayMenu(state) {
  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示窗口',
      click: () => {
        mainWindow.show();
        mainWindow.focus();
      }
    },
    { type: 'separator' },
    {
      label: state === 'running' ? '暂停' : '开始',
      click: () => {
        mainWindow.webContents.send('tray-action', state === 'running' ? 'pause' : 'start');
      }
    },
    {
      label: '重置',
      click: () => {
        mainWindow.webContents.send('tray-action', 'reset');
      }
    },
    {
      label: '跳过',
      click: () => {
        mainWindow.webContents.send('tray-action', 'skip');
      }
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);
  tray.setContextMenu(contextMenu);
}

// IPC handlers
ipcMain.on('timer-update', (_event, data) => {
  const { timeLeft, state, phase, round } = data;
  const mins = Math.floor(timeLeft / 60);
  const secs = timeLeft % 60;
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const phaseLabel = phase === 'focus' ? '专注' : '休息';
  const emoji = phase === 'focus' ? '🍅' : '☕';
  tray.setToolTip(`土豆钟 - ${phaseLabel} ${timeStr} | 第${round}轮`);
  updateTrayMenu(state);
});

ipcMain.on('phase-complete', (_event, data) => {
  const { phase, nextPhase } = data;
  const nextLabel = nextPhase === 'focus' ? '专注' : (nextPhase === 'shortBreak' ? '短休息' : '长休息');

  if (Notification.isSupported()) {
    new Notification({
      title: '🍅 土豆钟',
      body: `${phase === 'focus' ? '专注时间结束' : '休息时间结束'}！\n下一阶段: ${nextLabel}`,
      icon: tray ? undefined : undefined,
      silent: false
    }).show();
  }
});

ipcMain.on('set-always-on-top', (_event, flag) => {
  if (mainWindow) {
    mainWindow.setAlwaysOnTop(flag);
  }
});

app.whenReady().then(() => {
  createWindow();
  createTray();

  app.on('activate', () => {
    if (mainWindow === null) {
      createWindow();
    } else {
      mainWindow.show();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
});
