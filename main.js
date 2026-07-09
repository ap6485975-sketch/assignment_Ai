const { app, BrowserWindow, ipcMain, dialog } = require('electron');
const path = require('path');
const { connect, close } = require('./src/main/database/connection');
const { runMigrations } = require('./src/main/database/migrations');
const { registerIpcHandlers } = require('./src/main/ipc/handlers');
const { seedDatabase } = require('./db/seed');

let mainWindow = null;

/**
 * Creates the main frameless application browser window.
 */
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 1024,
    minHeight: 720,
    icon: path.join(__dirname, 'src', 'assets', 'icon.png'),
    frame: false, // Frameless custom window chrome
    transparent: false,
    backgroundColor: '#0F172A', // Slate-900 theme background color fallback
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false, // Secure Electron preference: disable Node access in renderer
      contextIsolation: true  // Secure Electron preference: isolate window contexts
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'src', 'index.html'));

  // Open developer tools only in development mode
  if (!app.isPackaged) {
    mainWindow.webContents.openDevTools();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // Window control IPC handlers
  ipcMain.on('window-minimize', () => mainWindow?.minimize());
  ipcMain.on('window-maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize();
    } else {
      mainWindow?.maximize();
    }
  });
  ipcMain.on('window-close', () => mainWindow?.close());
}

// Bootstrap Application Lifecycle
app.whenReady().then(async () => {
  try {
    const appDataPath = app.getPath('userData');
    
    // 1. Establish SQLite database connection
    await connect(appDataPath);
    
    // 2. Execute table creations and migrations
    await runMigrations();
    
    // 3. Seed initial database values if empty
    await seedDatabase();

    // 4. Create UI Window
    createWindow();

    // 5. Register Inter-Process Communications handlers
    registerIpcHandlers(mainWindow);

  } catch (err) {
    console.error('[Bootstrap] Critical startup failure:', err);
    dialog.showErrorBox(
      'Critical Startup Error',
      `Failed to initialize the offline database: ${err.message}\n\nThe application will now close.`
    );
    app.quit();
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', async () => {
  try {
    // Gracefully shutdown database connection handles
    await close();
  } catch (e) {
    console.error('[Bootstrap] Error closing database on quit:', e);
  }

  if (process.platform !== 'darwin') {
    app.quit();
  }
});
