const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = require('fs/promises');

const { startServer, diskStore } = require('../server/index');

let mainWindow = null;
let httpServer = null;
let serverUrl = null;

const getPortableRoot = () => {
  if (!app.isPackaged) {
    return path.resolve(__dirname, '..');
  }
  if (process.env.PORTABLE_EXECUTABLE_DIR) {
    return process.env.PORTABLE_EXECUTABLE_DIR;
  }
  if (process.env.APPIMAGE) {
    return path.dirname(process.env.APPIMAGE);
  }
  return path.dirname(process.execPath);
};

const getConfigFilePath = () => path.join(app.getPath('userData'), 'vault-config.json');

const readVaultConfig = () => {
  try {
    const raw = fs.readFileSync(getConfigFilePath(), 'utf8');
    return JSON.parse(raw);
  } catch {
    return {};
  }
};

const writeVaultConfig = async (updates) => {
  const current = readVaultConfig();
  const next = { ...current, ...updates, updatedAt: new Date().toISOString() };
  await fsp.mkdir(app.getPath('userData'), { recursive: true });
  await fsp.writeFile(getConfigFilePath(), JSON.stringify(next, null, 2), 'utf8');
};

const resolveInitialVaultDir = () => {
  const portableRoot = getPortableRoot();
  const fallbackUserDataDir = app.getPath('userData');
  const defaultResolved = diskStore.resolveDefaultVaultDir({
    portableRoot,
    fallbackUserDataDir
  });

  if (process.env.DSA_VAULT_DATA_DIR) {
    return { vaultDir: path.resolve(process.env.DSA_VAULT_DATA_DIR), isPortable: true };
  }

  const config = readVaultConfig();
  if (config.customVaultDir && fs.existsSync(config.customVaultDir)) {
    return {
      vaultDir: config.customVaultDir,
      isPortable: config.customVaultDir === defaultResolved.vaultDir ? defaultResolved.isPortable : false
    };
  }

  return defaultResolved;
};

const createWindow = (targetUrl) => {
  const iconPath = fs.existsSync(path.join(__dirname, '../client/dist/logo.png'))
    ? path.join(__dirname, '../client/dist/logo.png')
    : path.join(__dirname, '../client/public/logo.png');

  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 980,
    minHeight: 680,
    title: 'GOAT Vault — Personal DSA Knowledge Base',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    backgroundColor: '#f8fafc',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  // Open external links (LeetCode, Codeforces, etc.) in system default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      if (!serverUrl || !url.startsWith(serverUrl)) {
        shell.openExternal(url);
        return { action: 'deny' };
      }
    }
    return { action: 'allow' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (serverUrl && url.startsWith(serverUrl)) return;
    if (process.env.ELECTRON_DEV_URL && url.startsWith(process.env.ELECTRON_DEV_URL)) return;
    if (url.startsWith('http://') || url.startsWith('https://')) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.loadURL(targetUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
};

const registerIpcHandlers = () => {
  ipcMain.handle('vault:select-folder', async (_event, options = {}) => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: options.title || 'Select Vault Folder',
      defaultPath: options.defaultPath || diskStore.vaultDir || getPortableRoot(),
      properties: ['openDirectory', 'createDirectory']
    });
    if (result.canceled || !result.filePaths.length) {
      return { canceled: true, filePath: null };
    }
    return { canceled: false, filePath: result.filePaths[0] };
  });

  ipcMain.handle('vault:open-folder', async (_event, folderPath) => {
    const target = folderPath || diskStore.vaultDir;
    if (!target) return { success: false, error: 'No vault folder active' };
    const err = await shell.openPath(target);
    return { success: !err, error: err || null };
  });

  ipcMain.handle('vault:save-backup-file', async (_event, { defaultFileName, content }) => {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Portable DSA Vault Backup',
      defaultPath: defaultFileName || `goat-vault-backup-${new Date().toISOString().slice(0, 10)}.json`,
      filters: [{ name: 'GOAT Vault JSON Bundle', extensions: ['json'] }]
    });
    if (result.canceled || !result.filePath) {
      return { canceled: true, filePath: null };
    }
    await fsp.writeFile(result.filePath, content, 'utf8');
    return { canceled: false, filePath: result.filePath };
  });

  ipcMain.handle('vault:open-backup-file', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'Import Portable DSA Vault Backup',
      properties: ['openFile'],
      filters: [{ name: 'GOAT Vault JSON Bundle', extensions: ['json'] }]
    });
    if (result.canceled || !result.filePaths.length) {
      return { canceled: true, filePath: null, content: null };
    }
    const filePath = result.filePaths[0];
    const content = await fsp.readFile(filePath, 'utf8');
    return { canceled: false, filePath, content };
  });

  ipcMain.handle('app:get-info', () => ({
    appVersion: app.getVersion(),
    electronVersion: process.versions.electron,
    nodeVersion: process.versions.node,
    userDataDir: app.getPath('userData'),
    portableRoot: getPortableRoot(),
    isPackaged: app.isPackaged,
    platform: process.platform
  }));
};

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    // Keep minimal standard application menu
    const menuTemplate = [
      { role: 'fileMenu' },
      { role: 'editMenu' },
      { role: 'viewMenu' },
      { role: 'windowMenu' }
    ];
    Menu.setApplicationMenu(Menu.buildFromTemplate(menuTemplate));

    registerIpcHandlers();

    const devUrl = process.env.ELECTRON_DEV_URL;
    const { vaultDir, isPortable } = resolveInitialVaultDir();

    const started = await startServer({
      port: devUrl ? Number(process.env.PORT || 5000) : 0,
      host: '127.0.0.1',
      dataDir: vaultDir,
      isPortable,
      serveStatic: !devUrl,
      clientDistDir: path.join(__dirname, '../client/dist'),
      onVaultDirChanged: async (newDir) => {
        await writeVaultConfig({ customVaultDir: newDir });
      }
    });

    httpServer = started.server;
    serverUrl = `http://127.0.0.1:${started.port}`;

    createWindow(devUrl || serverUrl);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow(devUrl || serverUrl);
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('before-quit', () => {
    if (httpServer) {
      httpServer.close();
      httpServer = null;
    }
  });
}
