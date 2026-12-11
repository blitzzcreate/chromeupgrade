// Bridge for Aurora's own UI (sidebar, top bar, overlays). Only loaded into aurora://ui pages.
const { contextBridge, ipcRenderer } = require('electron');

const CHANNELS = new Set(['state', 'overlay:open', 'find:open', 'find-result', 'space:rename']);

contextBridge.exposeInMainWorld('aurora', {
  cmd: (name, ...args) => ipcRenderer.invoke('aurora:cmd', name, ...args),
  on: (channel, fn) => {
    if (!CHANNELS.has(channel)) return;
    ipcRenderer.on(channel, (_e, payload) => fn(payload));
  },
});
