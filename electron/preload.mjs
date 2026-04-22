import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('codeflow', {
  system: {
    pickDirectory() {
      return ipcRenderer.invoke('system:pick-directory');
    },
    saveFile(payload) {
      return ipcRenderer.invoke('system:save-file', payload);
    }
  },
  projects: {
    import(rootPath) {
      return ipcRenderer.invoke('projects:import', rootPath);
    },
    list() {
      return ipcRenderer.invoke('projects:list');
    },
    open(projectId) {
      return ipcRenderer.invoke('projects:open', projectId);
    },
    remove(projectId) {
      return ipcRenderer.invoke('projects:remove', projectId);
    }
  },
  analysis: {
    run(projectId) {
      return ipcRenderer.invoke('analysis:run', projectId);
    },
    getLatest(projectId) {
      return ipcRenderer.invoke('analysis:get-latest', projectId);
    },
    onProgress(callback) {
      const handler = (_, payload) => callback(payload);
      ipcRenderer.on('analysis:progress', handler);
      return () => ipcRenderer.removeListener('analysis:progress', handler);
    }
  },
  files: {
    read(projectId, relativePath) {
      return ipcRenderer.invoke('files:read', { projectId, relativePath });
    }
  }
});
