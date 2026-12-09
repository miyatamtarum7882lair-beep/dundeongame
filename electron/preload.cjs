// File: electron/preload.cjs
// ゲームの画面から、アプリのウィンドウを操作する窓口（2026-12-09）：全画面の切り替え・ゲームの終了。
//   マウスだけでも全画面・終了ができるように（F11・ウィンドウの × に頼らない）。ゲーム側は src/core/shell.js から使う
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('gameShell', {
  toggleFullscreen: () => ipcRenderer.invoke('shell:toggleFullscreen'),
  isFullscreen: () => ipcRenderer.invoke('shell:isFullscreen'),
  setFullscreen: (on) => ipcRenderer.invoke('shell:setFullscreen', Boolean(on)),
  // 全画面が変わった（F11・設定のどちらでも）：cb(true/false)
  onFullscreenChange: (cb) => { ipcRenderer.on('shell:fullscreen', (_e, on) => cb(Boolean(on))); },
  quit: () => ipcRenderer.invoke('shell:quit')
});
