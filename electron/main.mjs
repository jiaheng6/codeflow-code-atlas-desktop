import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { app, BrowserWindow, dialog, ipcMain } from 'electron';

import { createProjectStore } from './services/project-store.mjs';
import { createAnalysisService } from './services/analysis-service.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isDev = !app.isPackaged;

let mainWindow = null;
let projectStore = null;
let analysisService = null;

function getRendererEntry() {
  if (isDev) {
    return 'http://localhost:5173';
  }
  return path.join(__dirname, '..', 'dist', 'index.html');
}

async function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 1200,
    minHeight: 760,
    backgroundColor: '#0b1020',
    webPreferences: {
      preload: path.join(__dirname, 'preload.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  });

  const entry = getRendererEntry();
  if (isDev) {
    await mainWindow.loadURL(entry);
  } else {
    await mainWindow.loadFile(entry);
  }
}

async function registerIpcHandlers() {
  ipcMain.handle('system:pick-directory', async () => {
    const result = await dialog.showOpenDialog(mainWindow, {
      properties: ['openDirectory']
    });
    if (result.canceled || !result.filePaths.length) {
      return null;
    }
    return result.filePaths[0];
  });

  ipcMain.handle('system:save-file', async (_, payload) => {
    const result = await dialog.showSaveDialog(mainWindow, {
      defaultPath: payload.defaultPath
    });
    if (result.canceled || !result.filePath) {
      return null;
    }
    await fs.writeFile(result.filePath, payload.content, 'utf8');
    return result.filePath;
  });

  ipcMain.handle('projects:import', async (_, rootPath) => {
    if (!rootPath) {
      throw new Error('rootPath is required');
    }
    return analysisService.importProject(rootPath);
  });

  ipcMain.handle('projects:list', async () => {
    return projectStore.listProjects();
  });

  ipcMain.handle('projects:open', async (_, projectId) => {
    return projectStore.openProject(projectId);
  });

  ipcMain.handle('projects:remove', async (_, projectId) => {
    await projectStore.removeProject(projectId);
    return { ok: true };
  });

  ipcMain.handle('analysis:run', async (_, projectId) => {
    return analysisService.runAnalysis(projectId);
  });

  ipcMain.handle('analysis:get-latest', async (_, projectId) => {
    return analysisService.getLatest(projectId);
  });

  ipcMain.handle('files:read', async (_, payload) => {
    return analysisService.readProjectFile(payload.projectId, payload.relativePath);
  });
}

app.whenReady().then(async () => {
  app.setName('Code Atlas');
  const dbPath = path.join(app.getPath('userData'), 'code-atlas.sqlite');
  projectStore = await createProjectStore({ dbPath });
  analysisService = createAnalysisService({
    store: projectStore,
    sendProgress(progress) {
      mainWindow?.webContents.send('analysis:progress', progress);
    }
  });

  await registerIpcHandlers();
  await createMainWindow();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
