const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('petAPI', {
  /**
   * Electron 32+ safe helper to extract the native filesystem path
   * from a dropped DOM File object.
   */
  getPathForFile(file) {
    try {
      if (webUtils && typeof webUtils.getPathForFile === 'function') {
        return webUtils.getPathForFile(file) || '';
      }
    } catch {
      // Fallback for older Electron builds
    }
    return (file && typeof file.path === 'string') ? file.path : '';
  },

  /** Window click-through, dragging & resizing */
  setIgnoreMouseEvents(ignore) {
    ipcRenderer.send('pet:set-ignore-mouse', Boolean(ignore));
  },
  setInteractiveLock(locked) {
    ipcRenderer.send('pet:set-interactive-lock', Boolean(locked));
  },
  getWindowBounds() {
    return ipcRenderer.invoke('pet:get-bounds');
  },
  moveWindow(x, y) {
    ipcRenderer.send('pet:move-window', x, y);
  },
  adjustSize(deltaPx) {
    return ipcRenderer.invoke('pet:adjust-size', deltaPx);
  },
  getPreferences() {
    return ipcRenderer.invoke('pet:get-preferences');
  },

  /** Native right-click menu & main->renderer notifications */
  showContextMenu() {
    ipcRenderer.send('pet:show-context-menu');
  },
  onReloadModel(callback) {
    const listener = () => callback();
    ipcRenderer.on('pet:reload-model', listener);
    return () => ipcRenderer.removeListener('pet:reload-model', listener);
  },
  onSizeChanged(callback) {
    const listener = (_event, size) => callback(size);
    ipcRenderer.on('pet:size-changed', listener);
    return () => ipcRenderer.removeListener('pet:size-changed', listener);
  },
  onToast(callback) {
    const listener = (_event, payload) => callback(payload);
    ipcRenderer.on('pet:toast', listener);
    return () => ipcRenderer.removeListener('pet:toast', listener);
  },
  onPlayInteraction(callback) {
    const listener = (_event, action) => callback(action);
    ipcRenderer.on('pet:play-interaction', listener);
    return () => ipcRenderer.removeListener('pet:play-interaction', listener);
  },
  onAutoWanderChanged(callback) {
    const listener = (_event, enabled) => callback(Boolean(enabled));
    ipcRenderer.on('pet:auto-wander-changed', listener);
    return () => ipcRenderer.removeListener('pet:auto-wander-changed', listener);
  },

  /** Filee CLI integration */
  getFormats(ext) {
    return ipcRenderer.invoke('filee:get-formats', ext);
  },
  convertFile(inputPath, targetFormat) {
    return ipcRenderer.invoke('filee:convert', { inputPath, targetFormat });
  },
  revealFile(filePath) {
    ipcRenderer.send('filee:reveal-file', filePath);
  },
});
