// Clicking the Aurora toolbar button (or Alt+A) opens the Aurora sidebar.
chrome.runtime.onInstalled.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});
chrome.runtime.onStartup.addListener(() => {
  chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
});

/* ---------- Peek: look at a link in a small window over the page ---------- */
// A Peek is a Chrome popup window. Keeping it moves its tab into your window, so nothing reloads.
// With "Shift-click to Peek" turned on (it needs access to pages), a small script adds Shift-click,
// a control bar inside the Peek, Esc and Space, and dims the page behind.
const PEEK_SCRIPT = { id: 'aurora-peek', js: ['peek.js'], matches: ['https://*/*', 'http://*/*'], runAt: 'document_start', allFrames: false };
const PAGE_ACCESS = { origins: ['https://*/*', 'http://*/*'] };

async function peeks() { return (await chrome.storage.session.get('peeks')).peeks || {}; }
async function setPeeks(p) { await chrome.storage.session.set({ peeks: p }); }
async function peekFor(windowId) { return (await peeks())[windowId] || null; }

function peekBounds(src, mode, anchor) {
  const W = src.width || 1280, H = src.height || 800, L = src.left || 0, T = src.top || 0;
  if (mode === 'card') {
    const w = Math.max(420, Math.min(960, W - 140)), h = Math.max(320, H - 150);
    return { left: Math.round(L + (W - w) / 2), top: Math.round(T + 100), width: Math.round(w), height: Math.round(h) };
  }
  const w = Math.min(480, W - 40), h = Math.min(400, H - 120);
  let left = anchor ? anchor.x - 90 : L + (W - w) / 2;
  let top = anchor ? anchor.y + 18 : T + 140;
  left = Math.max(L + 10, Math.min(left, L + W - w - 10));
  if (top + h > T + H - 10) top = anchor ? Math.max(T + 80, anchor.y - h - 18) : T + H - h - 10;
  return { left: Math.round(left), top: Math.round(top), width: Math.round(w), height: Math.round(h) };
}
async function dimSource(p, on) {
  if (!p || !p.sourceTabId) return;
  chrome.tabs.sendMessage(p.sourceTabId, { peekDim: on, mode: p.mode }).catch(() => {});
}
async function openPeek(url, mode, sourceTab, anchor) {
  if (!/^https?:\/\//i.test(url || '')) return;
  // One Peek at a time.
  for (const id of Object.keys(await peeks())) await chrome.windows.remove(+id).catch(() => {});
  const src = await chrome.windows.get(sourceTab.windowId);
  const w = await chrome.windows.create({ url, type: 'popup', focused: true, ...peekBounds(src, mode, anchor) });
  const p = { tabId: w.tabs[0].id, sourceWindowId: src.id, sourceTabId: sourceTab.id, mode, at: Date.now() };
  await setPeeks({ ...(await peeks()), [w.id]: p });
  dimSource(p, true);
  updateMenus(w.id);
}
async function closePeek(windowId) {
  const p = await peekFor(windowId);
  if (!p) return;
  const all = await peeks();
  delete all[windowId];
  await setPeeks(all);
  dimSource(p, false);
  await chrome.windows.remove(windowId).catch(() => {});
}
async function keepPeek(windowId) {
  const p = await peekFor(windowId);
  if (!p) return;
  const all = await peeks();
  delete all[windowId];
  await setPeeks(all);
  dimSource(p, false);
  let index = -1;
  try { index = (await chrome.tabs.get(p.sourceTabId)).index + 1; } catch { /* source tab is gone */ }
  let target = p.sourceWindowId;
  try { await chrome.windows.get(target); } catch { target = (await chrome.windows.getLastFocused({ windowTypes: ['normal'] })).id; index = -1; }
  await chrome.tabs.move(p.tabId, { windowId: target, index });
  await chrome.tabs.update(p.tabId, { active: true });
  chrome.tabs.sendMessage(p.tabId, { peekKept: true }).catch(() => {});
  await chrome.windows.update(target, { focused: true });
}
async function expandPeek(windowId) {
  const all = await peeks();
  const p = all[windowId];
  if (!p || p.mode === 'card') return;
  p.mode = 'card';
  await setPeeks(all);
  const src = await chrome.windows.get(p.sourceWindowId).catch(() => null);
  if (src) await chrome.windows.update(windowId, peekBounds(src, 'card'));
  chrome.tabs.sendMessage(p.tabId, { peekMode: 'card' }).catch(() => {});
  dimSource(p, true);
}

// Clicking back on the page you came from closes the Peek, like clicking outside a card.
chrome.windows.onFocusChanged.addListener(async (windowId) => {
  if (windowId === chrome.windows.WINDOW_ID_NONE) return;
  const all = await peeks();
  for (const [id, p] of Object.entries(all)) {
    if (+id !== windowId && p.sourceWindowId === windowId && Date.now() - p.at > 600) closePeek(+id);
  }
  updateMenus(windowId);
});
chrome.windows.onRemoved.addListener(async (windowId) => {
  const all = await peeks();
  if (!all[windowId]) return;
  dimSource(all[windowId], false);
  delete all[windowId];
  await setPeeks(all);
});

/* menus: Open link in Peek, and the Peek's own controls when one is in front */
async function hasPageAccess() { return chrome.permissions.contains(PAGE_ACCESS); }
async function buildMenus() {
  await chrome.contextMenus.removeAll();
  chrome.contextMenus.create({ id: 'peek-link', title: 'Open link in Peek', contexts: ['link'], targetUrlPatterns: ['https://*/*', 'http://*/*'] });
  chrome.contextMenus.create({ id: 'peek-setup', title: 'Turn on Shift-click to Peek…', contexts: ['link'], visible: !(await hasPageAccess()) });
  chrome.contextMenus.create({ id: 'peek-keep', title: 'Peek: open as tab', contexts: ['page', 'frame', 'selection', 'image', 'video'], visible: false });
  chrome.contextMenus.create({ id: 'peek-expand', title: 'Peek: expand', contexts: ['page', 'frame', 'selection', 'image', 'video'], visible: false });
  chrome.contextMenus.create({ id: 'peek-close', title: 'Peek: close', contexts: ['page', 'frame', 'selection', 'image', 'video'], visible: false });
}
async function updateMenus(windowId) {
  const p = await peekFor(windowId);
  const set = (id, props) => chrome.contextMenus.update(id, props).catch(() => {});
  set('peek-keep', { visible: !!p });
  set('peek-expand', { visible: !!p && p.mode !== 'card' });
  set('peek-close', { visible: !!p });
  set('peek-setup', { visible: !(await hasPageAccess()) });
}
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'peek-link') {
    const p = tab && (await peekFor(tab.windowId));
    if (p) { chrome.tabs.update(tab.id, { url: info.linkUrl }); return; } // a link inside a Peek stays in it
    if (tab) openPeek(info.linkUrl, 'card', tab);
  } else if (info.menuItemId === 'peek-setup') {
    chrome.tabs.create({ url: chrome.runtime.getURL('peek-setup.html') });
  } else if (tab && info.menuItemId === 'peek-keep') keepPeek(tab.windowId);
  else if (tab && info.menuItemId === 'peek-expand') expandPeek(tab.windowId);
  else if (tab && info.menuItemId === 'peek-close') closePeek(tab.windowId);
});

/* the page script: Shift-click, the control bar, Esc and Space */
async function syncPeekScript() {
  const on = await hasPageAccess();
  const have = (await chrome.scripting.getRegisteredContentScripts({ ids: [PEEK_SCRIPT.id] })).length > 0;
  if (on && !have) await chrome.scripting.registerContentScripts([PEEK_SCRIPT]).catch(() => {});
  if (!on && have) await chrome.scripting.unregisterContentScripts({ ids: [PEEK_SCRIPT.id] }).catch(() => {});
  return on;
}
chrome.permissions.onAdded.addListener(async () => {
  if (!(await syncPeekScript())) return;
  // Pages that are already open get it too, so Shift-click works without reloading them.
  for (const t of await chrome.tabs.query({ url: ['https://*/*', 'http://*/*'] })) {
    chrome.scripting.executeScript({ target: { tabId: t.id }, files: ['peek.js'] }).catch(() => {});
  }
  updateMenus(chrome.windows.WINDOW_ID_CURRENT);
});
chrome.permissions.onRemoved.addListener(() => { syncPeekScript(); updateMenus(chrome.windows.WINDOW_ID_CURRENT); });
chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || typeof msg.peek !== 'string') return undefined;
  const tab = sender.tab;
  if (!tab) return undefined;
  (async () => {
    const p = await peekFor(tab.windowId);
    if (msg.peek === 'whoami') return reply(p && p.tabId === tab.id ? { mode: p.mode } : null);
    if (msg.peek === 'open' && !p) await openPeek(msg.url, msg.mode === 'card' ? 'card' : 'mini', tab, msg.anchor);
    else if (msg.peek === 'open' && p) await chrome.tabs.update(tab.id, { url: msg.url });
    else if (msg.peek === 'keep' && p) await keepPeek(tab.windowId);
    else if (msg.peek === 'expand' && p) await expandPeek(tab.windowId);
    else if (msg.peek === 'close') {
      if (p) await closePeek(tab.windowId);
      else for (const [id, q] of Object.entries(await peeks())) if (q.sourceTabId === tab.id) await closePeek(+id);
    }
    return reply(true);
  })();
  return true;
});
chrome.runtime.onInstalled.addListener(() => { buildMenus(); syncPeekScript(); });
chrome.runtime.onStartup.addListener(() => { buildMenus(); syncPeekScript(); });
