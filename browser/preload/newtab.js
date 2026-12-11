// Gives the shared new tab page the small slice of chrome.* APIs it uses.
// Tabs keep this preload as they navigate, so it only exposes anything on Aurora's new tab page;
// the main process checks the sender again on every call.
const { contextBridge, ipcRenderer } = require('electron');

if (location.protocol === 'aurora:' && location.host === 'newtab') {
  const call = (name, ...args) => ipcRenderer.invoke('nt', name, ...args);
  const area = (name) => ({
    get: (keys) => call('storage-get', name, keys),
    set: (obj) => call('storage-set', name, obj),
  });
  contextBridge.exposeInMainWorld('auroraChrome', {
    runtime: { id: 'aurora', getURL: (p) => `aurora://newtab${p.startsWith('/') ? p : `/${p}`}` },
    storage: { sync: area('sync'), local: area('local') },
    search: { query: ({ text }) => call('search', text) },
    sessions: { getRecentlyClosed: () => call('closed'), restore: (id) => call('restore', id) },
    topSites: { get: () => call('top-sites') },
    tabs: { query: (q) => call('tabs', q || {}), update: (id) => call('focus-tab', id) },
    windows: { update: () => Promise.resolve() },
  });
}
