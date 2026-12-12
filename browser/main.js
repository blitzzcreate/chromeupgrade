'use strict';
/* Aurora: the browser shell. One window: a sidebar with Spaces and tabs, a slim top bar,
   and each tab as a WebContentsView. Overlays (one bar, overview) live in their own view. */
const { app, BrowserWindow, WebContentsView, ipcMain, Menu, protocol, net, session, dialog, clipboard, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const SEARCH_URL = 'https://www.google.com/search?q=%s';
const ASK_URL = 'https://claude.ai/new?q=%s';
const ASK_MAX = 7000; // keep the claude.ai link a sensible length
const isClaude = (url) => /^https:\/\/claude\.ai\//i.test(url || '');
const NEWTAB_URL = 'aurora://newtab/newtab.html';
const SHELL_URL = 'aurora://ui/shell.html';
const OVERLAY_URL = 'aurora://ui/overlay.html';
const SIDEBAR_W = 264;
const TOP_H = 52;
const GAP = 8;
const IS_MAC = process.platform === 'darwin';
const ACCENTS = [
  ['Electric blue', '#4d9dff', '#7b5cff'],
  ['Violet', '#a58bff', '#ff5fa8'],
  ['Mint', '#3ee0b5', '#4d9dff'],
  ['Coral', '#ff8a6b', '#ffc247'],
  ['Pink', '#ff6fb0', '#a58bff'],
  ['Amber', '#ffc247', '#ff8a6b'],
];

protocol.registerSchemesAsPrivileged([
  { scheme: 'aurora', privileges: { standard: true, secure: true, supportFetchAPI: true } },
]);

// AURORA_PROFILE lets you run a separate, throwaway profile (used for testing).
if (process.env.AURORA_PROFILE) app.setPath('userData', process.env.AURORA_PROFILE);
if (!app.requestSingleInstanceLock()) app.quit();

// Present as plain Chrome so sites don't treat Aurora as an unknown browser.
app.userAgentFallback = app.userAgentFallback
  .split(' ')
  .filter((t) => !/^(Electron|aurora[\w-]*|Aurora)\//i.test(t))
  .join(' ');

// Google's sign-in page refuses browsers built on Electron. On that one host Aurora presents
// itself as Firefox (which Google accepts) and drops Chromium's client-hint headers to match.
// Added at the owner's request; Google may start rejecting this at any time.
const GOOGLE_SIGNIN = /^https:\/\/accounts\.google\.com\//i;
const FIREFOX_UA = `Mozilla/5.0 (${{
  darwin: 'Macintosh; Intel Mac OS X 10.15',
  win32: 'Windows NT 10.0; Win64; x64',
}[process.platform] || 'X11; Linux x86_64'}; rv:155.0) Gecko/20100101 Firefox/155.0`;

/* ---------------- persistent store ---------------- */
let data = {};
let dataFile = '';
let saveTimer = null;
function loadData() {
  dataFile = path.join(app.getPath('userData'), 'aurora-state.json');
  try { data = JSON.parse(fs.readFileSync(dataFile, 'utf8')); } catch { data = {}; }
  data.history ||= {};
  data.favicons ||= {};
  data.closed ||= [];
  data.kv ||= { sync: {}, local: {} };
  data.ui ||= {};
  data.perms ||= {};
}
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 400);
}
function flush() {
  clearTimeout(saveTimer);
  if (!dataFile) return;
  try {
    const tmp = `${dataFile}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(data));
    fs.renameSync(tmp, dataFile);
  } catch (err) {
    console.error('Aurora: could not save state', err);
  }
}

/* ---------------- model ---------------- */
let win = null;
let overlay = null;
let overlayOpen = false;
let htmlFull = null;
let pushTimer = null;
let seq = 1;
const tabs = new Map();
let spaces = [];
let activeSpace = null;
const uid = (p) => `${p}${(seq++).toString(36)}`;
const space = (id = activeSpace) => spaces.find((s) => s.id === id);
const hostOf = (url) => { try { return new URL(url).hostname; } catch { return ''; } };
const isWeb = (url) => /^https?:\/\//i.test(url || '');

function makeTab(spaceId, url = NEWTAB_URL, title = 'New Tab') {
  const t = { id: uid('t'), spaceId, url, title, view: null, attached: false, loading: false, audible: false, crashed: false, thumb: null, favRev: 0 };
  tabs.set(t.id, t);
  return t;
}
function makeSpace(name, accent) {
  return { id: uid('s'), name, accent, tabIds: [], activeTab: null, split: null, recent: [] };
}

function restoreSession() {
  const saved = data.session;
  if (saved && Array.isArray(saved.spaces) && saved.spaces.length) {
    for (const ss of saved.spaces) {
      const s = makeSpace(String(ss.name || 'Space').slice(0, 24), ACCENTS[ss.accent] ? ss.accent : 0);
      for (const st of ss.tabs || []) {
        const url = isWeb(st.url) || st.url === NEWTAB_URL ? st.url : NEWTAB_URL;
        s.tabIds.push(makeTab(s.id, url, st.title || url).id);
      }
      if (!s.tabIds.length) s.tabIds.push(makeTab(s.id).id);
      s.activeTab = s.tabIds[ss.active] || s.tabIds[0];
      if (Array.isArray(ss.split) && s.tabIds[ss.split[0]] && s.tabIds[ss.split[1]] && ss.split[0] !== ss.split[1]) {
        s.split = [s.tabIds[ss.split[0]], s.tabIds[ss.split[1]]];
      }
      s.recent = [s.activeTab];
      spaces.push(s);
    }
    activeSpace = (spaces[saved.activeIndex] || spaces[0]).id;
  } else {
    for (const [name, accent] of [['Personal', 0], ['Work', 2]]) {
      const s = makeSpace(name, accent);
      s.tabIds.push(makeTab(s.id).id);
      s.activeTab = s.tabIds[0];
      s.recent = [s.activeTab];
      spaces.push(s);
    }
    activeSpace = spaces[0].id;
  }
}
function saveSession() {
  data.session = {
    activeIndex: spaces.findIndex((s) => s.id === activeSpace),
    spaces: spaces.map((s) => ({
      name: s.name,
      accent: s.accent,
      active: s.tabIds.indexOf(s.activeTab),
      split: s.split ? s.split.map((id) => s.tabIds.indexOf(id)) : null,
      tabs: s.tabIds.map((id) => { const t = tabs.get(id); return { url: t.url, title: t.title }; }),
    })),
  };
  save();
}

/* ---------------- history, favicons, top sites ---------------- */
function recordVisit(url, title) {
  if (!isWeb(url)) return;
  const h = (data.history[url] ||= { url, title: '', visits: 0, last: 0 });
  h.visits += 1;
  h.last = Date.now();
  if (title) h.title = title;
  const keys = Object.keys(data.history);
  if (keys.length > 6000) {
    keys.sort((a, b) => data.history[a].last - data.history[b].last).slice(0, 1000).forEach((k) => delete data.history[k]);
  }
  save();
}
function recordTitle(url, title) {
  const h = data.history[url];
  if (h && title) { h.title = title; save(); }
}
function topSites() {
  const byHost = new Map();
  for (const h of Object.values(data.history)) {
    if (/\/search\?|[?&]q=/.test(h.url)) continue;
    const host = hostOf(h.url);
    const cur = byHost.get(host) || { total: 0, best: null };
    cur.total += h.visits;
    if (!cur.best || h.visits > cur.best.visits) cur.best = h;
    byHost.set(host, cur);
  }
  return [...byHost.values()]
    .sort((a, b) => b.total - a.total)
    .slice(0, 8)
    .map(({ best }) => ({ url: best.url, title: best.title || hostOf(best.url) }));
}

const favCache = new Map();
function letterTile(host) {
  const letter = (host.replace(/^www\./, '')[0] || '?').toUpperCase();
  let hash = 0;
  for (const c of host) hash = (hash * 31 + c.charCodeAt(0)) >>> 0;
  const [, a, b] = ACCENTS[hash % ACCENTS.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#g)"/><text x="32" y="43" font-family="-apple-system,Segoe UI,sans-serif" font-size="30" font-weight="600" fill="#fff" text-anchor="middle">${letter.replace(/[<&>"]/g, '')}</text></svg>`;
  return new Response(svg, { headers: { 'content-type': 'image/svg+xml' } });
}
async function faviconResponse(pageUrl) {
  const host = hostOf(pageUrl || '');
  if (!host) return letterTile('?');
  const hit = favCache.get(host);
  if (hit && hit.buf) return new Response(hit.buf, { headers: { 'content-type': hit.type } });
  if (hit && hit.miss > Date.now()) return letterTile(host);
  for (const src of [data.favicons[host], `https://${host}/favicon.ico`].filter(Boolean)) {
    try {
      const res = await net.fetch(src);
      const type = res.headers.get('content-type') || 'image/x-icon';
      if (!res.ok || !/image|octet-stream/.test(type)) continue;
      const buf = Buffer.from(await res.arrayBuffer());
      if (!buf.length) continue;
      favCache.set(host, { buf, type });
      return new Response(buf, { headers: { 'content-type': type } });
    } catch { /* try the next source */ }
  }
  favCache.set(host, { miss: Date.now() + 10 * 60000 });
  return letterTile(host);
}
const faviconUrl = (t) => (isWeb(t.url)
  ? `aurora://newtab/_favicon/?pageUrl=${encodeURIComponent(`https://${hostOf(t.url)}/`)}&r=${t.favRev}`
  : null);

/* ---------------- search / url parsing ---------------- */
function looksLikeUrl(text) {
  if (/\s/.test(text)) return false;
  return /^https?:\/\//i.test(text) || /^localhost(:\d+)?(\/|$)/i.test(text)
    || /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/|$)/.test(text) || /^[^/:]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(text);
}
function toUrl(text, mode) {
  text = String(text || '').trim();
  if (!text) return null;
  const q = encodeURIComponent(text);
  if (mode === 'ask') return ASK_URL.replace('%s', q);
  if (looksLikeUrl(text)) {
    if (/^https?:\/\//i.test(text)) return text;
    return `${/^(localhost|\d{1,3}(\.\d{1,3}){3})/i.test(text) ? 'http' : 'https'}://${text}`;
  }
  return SEARCH_URL.replace('%s', q);
}

/* ---------------- ask about this page ---------------- */
// Runs in the page: its title, link, any selected text, and the readable text of the main content.
const PAGE_GRAB = `(() => {
  const sel = String(getSelection() || '').trim();
  const root = document.querySelector('article, main, [role=main]') || document.body;
  const text = root ? root.innerText || '' : '';
  return { title: document.title, url: location.href, sel: sel.slice(0, 4000), text: text.replace(/[ \\t\\r]+/g, ' ').replace(/\\s*\\n\\s*/g, '\\n').replace(/\\n{2,}/g, '\\n\\n').trim().slice(0, 20000) };
})()`;
function pageAskTarget() {
  const t = activeTab();
  return t && t.view && isWeb(t.url) && !isClaude(t.url) ? t : null;
}
async function askAboutPage(question) {
  const t = pageAskTarget();
  if (!t) return false;
  let page = { title: t.title, url: t.url, sel: '', text: '' };
  try { page = { ...page, ...(await t.view.webContents.executeJavaScript(PAGE_GRAB, true)) }; } catch { /* the link alone still helps */ }
  const ask = String(question || '').trim() || (page.sel ? 'Explain this part of the page.' : 'Summarize this page.');
  const head = `${ask}\n\nPage: ${page.title || hostOf(page.url)}\n${page.url}`;
  const Q3 = '"'.repeat(3);
  const quote = (label, body) => (body ? `\n\n${label}:\n${Q3}\n${body}\n${Q3}` : '');
  const cut = (str, n) => (str.length <= n ? str : `${str.slice(0, n).replace(/\s+\S*$/, '')} …`);
  // Fit as much of the page as the link allows.
  const build = (selN, textN) => head + quote('Selected text', selN > 0 ? cut(page.sel, selN) : '') + quote(page.sel ? 'More of the page (excerpt)' : 'Page text (excerpt)', textN > 200 ? cut(page.text, textN) : '');
  const fits = (str) => encodeURIComponent(str).length <= ASK_MAX;
  let selN = page.sel.length;
  while (selN > 0 && !fits(build(selN, 0))) selN = Math.floor(selN * 0.8);
  let lo = 0, hi = page.text.length;
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (fits(build(selN, mid))) lo = mid; else hi = mid - 1; }
  const url = ASK_URL.replace('%s', encodeURIComponent(build(selN, lo)));
  closeOverlay();
  // Reuse Claude if it is already open beside this page.
  const s = space();
  const other = s.split && s.split.includes(t.id) ? tabs.get(s.split.find((x) => x !== t.id)) : null;
  if (other && other.view && isClaude(other.url)) { other.view.webContents.loadURL(url); return true; }
  const n = openTab(url, { background: true, after: t.id, spaceId: t.spaceId });
  splitWith(n.id);
  return true;
}

/* ---------------- tab views ---------------- */
function ensureView(t) {
  if (t.view) return t.view;
  const view = new WebContentsView({
    webPreferences: {
      preload: path.join(__dirname, 'preload', 'newtab.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: true,
    },
  });
  view.setBackgroundColor('#06080f');
  if (typeof view.setBorderRadius === 'function') view.setBorderRadius(12);
  t.view = view;
  wire(t);
  view.webContents.loadURL(t.url).catch(() => {});
  return view;
}
function destroyView(t) {
  if (!t.view) return;
  if (t.attached && win) win.contentView.removeChildView(t.view);
  t.attached = false;
  if (!t.view.webContents.isDestroyed()) t.view.webContents.close();
  t.view = null;
}
function wire(t) {
  const wc = t.view.webContents;
  wc.on('did-start-loading', () => { t.loading = true; push(); });
  wc.on('did-stop-loading', () => { t.loading = false; push(); setTimeout(() => captureThumb(t), 600); });
  wc.on('page-title-updated', (_e, title) => { t.title = title; recordTitle(t.url, title); push(); saveSession(); });
  wc.on('did-navigate', (_e, url) => { t.url = url; recordVisit(url, wc.getTitle()); push(); saveSession(); });
  wc.on('did-navigate-in-page', (_e, url, isMainFrame) => { if (isMainFrame) { t.url = url; push(); saveSession(); } });
  wc.on('page-favicon-updated', (_e, favicons) => {
    const host = hostOf(t.url);
    if (!host || !favicons || !favicons[0] || data.favicons[host] === favicons[0]) return;
    data.favicons[host] = favicons[0];
    favCache.delete(host);
    t.favRev += 1;
    save();
    push();
  });
  wc.on('audio-state-changed', (e) => { t.audible = !!e.audible; push(); });
  wc.on('focus', () => {
    const s = space(t.spaceId);
    if (s && s.activeTab !== t.id && s.split && s.split.includes(t.id)) { s.activeTab = t.id; push(); saveSession(); }
  });
  wc.on('enter-html-full-screen', () => { htmlFull = t.id; win.setFullScreen(true); layout(); });
  wc.on('leave-html-full-screen', () => { htmlFull = null; win.setFullScreen(false); layout(); });
  wc.on('found-in-page', (_e, r) => send('find-result', { active: r.activeMatchOrdinal, total: r.matches }));
  wc.on('render-process-gone', () => { t.crashed = true; t.loading = false; push(); });
  wc.on('will-navigate', (e, url) => {
    // Web pages may not navigate into Aurora's own pages.
    if (url.startsWith('aurora:') && !wc.getURL().startsWith('aurora:')) e.preventDefault();
  });
  wc.setWindowOpenHandler(({ url, disposition, features }) => {
    // Shift-click on a link: a quick look in a mini Peek instead of a new window.
    if (disposition === 'new-window' && !features && isWeb(url)) {
      setImmediate(() => openPeek(url, 'mini', t.id));
      return { action: 'deny' };
    }
    if (disposition === 'new-window') {
      // Real popups (sign-in windows) keep their link to the opener.
      return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 700, autoHideMenuBar: true, backgroundColor: '#ffffff' } };
    }
    if (isWeb(url)) openTab(url, { background: disposition === 'background-tab', after: t.id, spaceId: t.spaceId });
    return { action: 'deny' };
  });
  wc.on('context-menu', (_e, p) => { if (t.view && t.view.webContents === wc) pageMenu(t, p); });
  wc.on('before-mouse-event', (_e, m) => { if (m.type === 'mouseDown') t.lastDown = { x: m.x, y: m.y, at: Date.now() }; });
}
function captureThumb(t) {
  if (!t || !t.view || !t.attached) return Promise.resolve();
  return t.view.webContents.capturePage()
    .then((img) => { if (!img.isEmpty()) t.thumb = img.resize({ width: 480, quality: 'good' }).toDataURL(); })
    .catch(() => {});
}

function visibleIds(s) {
  if (!s) return [];
  if (s.split && s.split.includes(s.activeTab)) return s.split;
  return [s.activeTab];
}
let panes = [];
function layout() {
  if (!win || win.isDestroyed()) return;
  const s = space();
  const [W, H] = win.getContentSize();
  const vis = visibleIds(s);
  const full = htmlFull && vis.includes(htmlFull);
  const shown = full ? [htmlFull] : vis;
  for (const t of tabs.values()) {
    if (t.attached && !shown.includes(t.id)) { win.contentView.removeChildView(t.view); t.attached = false; }
  }
  const left = data.ui.sidebarHidden ? GAP : SIDEBAR_W;
  const area = full
    ? { x: 0, y: 0, width: W, height: H }
    : { x: left, y: TOP_H, width: Math.max(0, W - left - GAP), height: Math.max(0, H - TOP_H - GAP) };
  const first = shown.length === 2 ? Math.floor((area.width - GAP) / 2) : area.width;
  panes = shown.map((id, i) => {
    const t = tabs.get(id);
    const v = ensureView(t);
    if (!t.attached) { win.contentView.addChildView(v); t.attached = true; }
    const b = { x: area.x + (i ? first + GAP : 0), y: area.y, width: i ? area.width - first - GAP : first, height: area.height };
    v.setBounds(b);
    return { ...b, id, active: id === s.activeTab };
  });
  if (overlayOpen) {
    win.contentView.addChildView(overlay); // re-adding moves it to the top
    overlay.setBounds({ x: 0, y: 0, width: W, height: H });
  }
  if (peek && overlayOpen) {
    win.contentView.addChildView(peek.view);
    peek.view.setBounds(peekRects().page);
    sendPeek();
  }
}

/* ---------------- state for the UI ---------------- */
function tabInfo(t) {
  const wc = t.view && !t.view.webContents.isDestroyed() ? t.view.webContents : null;
  return {
    id: t.id,
    title: t.title || t.url,
    url: t.url === NEWTAB_URL ? '' : t.url,
    host: isWeb(t.url) ? hostOf(t.url).replace(/^www\./, '') : '',
    secure: /^https:/i.test(t.url),
    favicon: faviconUrl(t),
    loading: t.loading,
    audible: t.audible,
    muted: wc ? wc.isAudioMuted() : false,
    crashed: t.crashed,
    canBack: wc ? wc.navigationHistory.canGoBack() : false,
    canForward: wc ? wc.navigationHistory.canGoForward() : false,
  };
}
function snapshot() {
  return {
    platform: process.platform,
    fullscreen: win ? win.isFullScreen() : false,
    sidebar: !data.ui.sidebarHidden,
    sidebarWidth: SIDEBAR_W,
    topHeight: TOP_H,
    activeSpace,
    loc: data.kv.local.loc || null,
    panes,
    spaces: spaces.map((s) => ({
      id: s.id,
      name: s.name,
      accent: ACCENTS[s.accent].slice(1),
      activeTab: s.activeTab,
      split: s.split,
      tabs: s.tabIds.map((id) => tabInfo(tabs.get(id))),
    })),
  };
}
function send(channel, payload) {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload);
}
function push() {
  if (pushTimer) return;
  pushTimer = setTimeout(() => {
    pushTimer = null;
    const snap = snapshot();
    send('state', snap);
    if (overlay && !overlay.webContents.isDestroyed()) overlay.webContents.send('state', snap);
  }, 16);
}

/* ---------------- actions ---------------- */
const activeTab = () => { const s = space(); return s && tabs.get(s.activeTab); };
const activeWc = () => { const t = activeTab(); return t && t.view ? t.view.webContents : null; };
function focusActive() {
  if (peek) { peek.view.webContents.focus(); return; }
  if (overlayOpen) return;
  const t = activeTab();
  if (t) ensureView(t).webContents.focus();
}
function activate(id) {
  const t = tabs.get(id);
  if (!t) return;
  const s = space(t.spaceId);
  const prev = activeTab();
  if (prev && prev !== t) captureThumb(prev);
  s.activeTab = id;
  s.recent = [id, ...s.recent.filter((x) => x !== id && tabs.has(x))].slice(0, 20);
  activeSpace = s.id;
  if (t.crashed && t.view) { t.crashed = false; t.view.webContents.reload(); }
  layout();
  push();
  saveSession();
  focusActive();
}
function openTab(url = NEWTAB_URL, opts = {}) {
  const s = space(opts.spaceId) || space();
  const t = makeTab(s.id, url, url === NEWTAB_URL ? 'New Tab' : url);
  const i = opts.after ? s.tabIds.indexOf(opts.after) : -1;
  if (i >= 0) s.tabIds.splice(i + 1, 0, t.id); else s.tabIds.push(t.id);
  if (opts.background || s.id !== activeSpace) { push(); saveSession(); } else activate(t.id);
  return t;
}
function closeTab(id) {
  const t = tabs.get(id);
  if (!t) return;
  const s = space(t.spaceId);
  if (isWeb(t.url)) {
    data.closed.unshift({ id: uid('c'), url: t.url, title: t.title, spaceId: s.id });
    data.closed.length = Math.min(data.closed.length, 25);
  }
  const idx = s.tabIds.indexOf(id);
  s.tabIds.splice(idx, 1);
  s.recent = s.recent.filter((x) => x !== id);
  if (s.split && s.split.includes(id)) s.split = null;
  if (htmlFull === id) { htmlFull = null; if (win.isFullScreen()) win.setFullScreen(false); }
  destroyView(t);
  tabs.delete(id);
  if (!s.tabIds.length) s.tabIds.push(makeTab(s.id).id);
  if (s.activeTab === id) s.activeTab = s.recent.find((x) => tabs.has(x)) || s.tabIds[Math.min(idx, s.tabIds.length - 1)];
  layout();
  push();
  saveSession();
  focusActive();
}
function reopenClosed(cid) {
  const i = cid ? data.closed.findIndex((c) => c.id === cid) : 0;
  const c = data.closed[i];
  if (!c) return;
  data.closed.splice(i, 1);
  openTab(c.url, { spaceId: space(c.spaceId) ? c.spaceId : activeSpace });
  if (c.spaceId && space(c.spaceId) && c.spaceId !== activeSpace) switchSpace(c.spaceId);
}
function loadInActive(url) {
  const t = activeTab();
  if (!t) return openTab(url);
  t.url = url;
  if (t.view) t.view.webContents.loadURL(url).catch(() => {});
  else layout();
  push();
  focusActive();
}
function switchSpace(id) {
  if (!space(id) || id === activeSpace) return;
  captureThumb(activeTab());
  activeSpace = id;
  layout();
  push();
  saveSession();
  focusActive();
}
function addSpace() {
  const s = makeSpace(`Space ${spaces.length + 1}`, spaces.length % ACCENTS.length);
  s.tabIds.push(makeTab(s.id).id);
  s.activeTab = s.tabIds[0];
  s.recent = [s.activeTab];
  spaces.push(s);
  switchSpace(s.id);
  send('space:rename', s.id);
  return s.id;
}
function deleteSpace(id) {
  const s = space(id);
  if (!s || spaces.length < 2) return;
  for (const tid of s.tabIds) { destroyView(tabs.get(tid)); tabs.delete(tid); }
  const i = spaces.indexOf(s);
  spaces.splice(i, 1);
  if (activeSpace === id) activeSpace = spaces[Math.max(0, i - 1)].id;
  layout();
  push();
  saveSession();
}
function toggleSplit() {
  const s = space();
  if (s.split && s.split.includes(s.activeTab)) {
    s.split = null;
  } else {
    let other = s.recent.find((id) => id !== s.activeTab && tabs.has(id) && s.tabIds.includes(id));
    if (!other) other = openTab(NEWTAB_URL, { background: true, after: s.activeTab }).id;
    s.split = [s.activeTab, other];
  }
  layout();
  push();
  saveSession();
}
function splitWith(id) {
  const s = space();
  if (!tabs.has(id) || id === s.activeTab) return;
  s.split = [s.activeTab, id];
  layout();
  push();
  saveSession();
}

/* ---------------- peek ---------------- */
// A real page in a glass card over the current tab. Nothing joins your tabs unless you keep it.
let peek = null; // { view, mode: 'card' | 'mini', from, anchor, title, url, loading, alive }
const PEEK_HEAD = 48;
function peekRects() {
  const [W, H] = win.getContentSize();
  const left = data.ui.sidebarHidden ? GAP : SIDEBAR_W;
  const area = { x: left, y: TOP_H, width: Math.max(0, W - left - GAP), height: Math.max(0, H - TOP_H - GAP) };
  let card;
  if (peek.mode === 'card') {
    const w = Math.max(320, Math.min(880, area.width - 64));
    card = { x: Math.round(area.x + (area.width - w) / 2), y: area.y + 22, width: Math.round(w), height: Math.max(240, area.height - 44) };
  } else {
    const w = Math.min(440, area.width - 24), h = Math.min(340, area.height - 24);
    const a = peek.anchor || { x: area.x + area.width / 2, y: area.y + 120 };
    const x = Math.max(area.x + 12, Math.min(a.x - 70, area.x + area.width - w - 12));
    let y = a.y + 16;
    if (y + h > area.y + area.height - 12) y = Math.max(area.y + 12, a.y - h - 16);
    card = { x: Math.round(x), y: Math.round(y), width: Math.round(w), height: Math.round(h) };
  }
  const pad = 6;
  const page = { x: card.x + pad, y: card.y + PEEK_HEAD, width: card.width - pad * 2, height: card.height - PEEK_HEAD - pad };
  return { card, page };
}
function peekInfo() {
  if (!peek) return null;
  const wc = peek.view.webContents;
  const url = wc.getURL() || peek.url;
  return {
    mode: peek.mode, url, host: hostOf(url).replace(/^www\./, ''), title: wc.getTitle() || peek.title || hostOf(url),
    favicon: faviconUrl({ url, favRev: 0 }), loading: peek.loading, canBack: wc.navigationHistory.canGoBack(), ...peekRects(),
  };
}
const sendPeek = () => { if (peek && overlay && !overlay.webContents.isDestroyed()) overlay.webContents.send('peek', peekInfo()); };
function openPeek(url, mode = 'card', fromId) {
  if (!isWeb(url) || !win) return;
  if (peek) closePeek(false);
  const from = tabs.get(fromId) || activeTab();
  let anchor = null;
  if (mode === 'mini' && from && from.lastDown && Date.now() - from.lastDown.at < 3000) {
    const pane = panes.find((p) => p.id === from.id);
    if (pane) anchor = { x: pane.x + from.lastDown.x, y: pane.y + from.lastDown.y };
  }
  const view = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload', 'newtab.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true } });
  view.setBackgroundColor('#ffffff');
  if (typeof view.setBorderRadius === 'function') view.setBorderRadius(12);
  const p = { view, mode, from: from ? from.id : null, anchor, title: '', url, loading: true, alive: true };
  peek = p;
  const wc = view.webContents;
  const live = () => p.alive && peek === p;
  wc.on('did-start-loading', () => { if (live()) { p.loading = true; sendPeek(); } });
  wc.on('did-stop-loading', () => { if (live()) { p.loading = false; sendPeek(); } });
  wc.on('page-title-updated', (_e, title) => { if (live()) { p.title = title; sendPeek(); } });
  wc.on('did-navigate', (_e, u) => { if (live()) { p.url = u; recordVisit(u, wc.getTitle()); sendPeek(); } });
  wc.on('did-navigate-in-page', (_e, u, main) => { if (live() && main) { p.url = u; sendPeek(); } });
  wc.on('will-navigate', (e, u) => { if (live() && u.startsWith('aurora:')) e.preventDefault(); });
  wc.setWindowOpenHandler(({ url: u, disposition, features }) => {
    if (!live()) return { action: 'deny' };
    if (disposition === 'new-window' && features) return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 700, autoHideMenuBar: true, backgroundColor: '#ffffff' } };
    if (!isWeb(u)) return { action: 'deny' };
    if (disposition === 'new-window') { wc.loadURL(u); return { action: 'deny' }; } // shift-click inside a Peek stays in it
    const at = tabs.get(p.from) || activeTab();
    openTab(u, { background: true, after: at && at.id, spaceId: at && at.spaceId });
    return { action: 'deny' };
  });
  wc.on('before-input-event', (e, input) => {
    if (!live() || input.type !== 'keyDown') return;
    const mod = input.meta || input.control;
    if (input.key === 'Escape') { e.preventDefault(); closePeek(); }
    else if (mod && input.key === 'Enter') { e.preventDefault(); keepPeek('tab'); }
    else if (p.mode === 'mini' && input.key === ' ' && !mod && !input.alt) { e.preventDefault(); expandPeek(); }
  });
  wc.on('context-menu', (_e, m) => {
    if (!live()) return;
    const items = [];
    if (m.linkURL && isWeb(m.linkURL)) items.push({ label: 'Open Link in New Tab', click: () => { const at = tabs.get(p.from) || activeTab(); openTab(m.linkURL, { background: true, after: at && at.id }); } }, { label: 'Copy Link', click: () => clipboard.writeText(m.linkURL) }, { type: 'separator' });
    if (m.selectionText) items.push({ role: 'copy' }, { type: 'separator' });
    items.push(
      { label: 'Back', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
      { label: 'Reload', click: () => wc.reload() },
      { type: 'separator' },
      { label: 'Open as Tab', click: () => keepPeek('tab') },
      { label: 'Open in Split View', click: () => keepPeek('split') },
      { label: 'Close Peek', click: () => closePeek() },
    );
    Menu.buildFromTemplate(items).popup({ window: win });
  });
  wc.loadURL(url).catch(() => {});
  openOverlay({ mode: 'peek', peek: peekInfo() });
  wc.focus();
}
function closePeek(alsoOverlay = true) {
  const p = peek;
  if (!p) return;
  p.alive = false;
  peek = null;
  if (win && !win.isDestroyed()) win.contentView.removeChildView(p.view);
  if (!p.view.webContents.isDestroyed()) p.view.webContents.close();
  if (alsoOverlay) closeOverlay();
}
function expandPeek() {
  if (!peek || peek.mode === 'card') return;
  peek.mode = 'card';
  layout();
  sendPeek();
}
// Keep the page: it becomes a real tab, with its history, scroll and sign-ins as they are.
function keepPeek(how = 'tab') {
  const p = peek;
  if (!p) return null;
  p.alive = false;
  peek = null;
  win.contentView.removeChildView(p.view);
  closeOverlay();
  const from = tabs.get(p.from) || activeTab();
  const s = from ? space(from.spaceId) : space();
  const wc = p.view.webContents;
  const t = makeTab(s.id, wc.getURL() || p.url, wc.getTitle() || p.url);
  t.view = p.view;
  if (typeof p.view.setBorderRadius === 'function') p.view.setBorderRadius(12);
  p.view.setBackgroundColor('#06080f');
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  wire(t);
  const i = from ? s.tabIds.indexOf(from.id) : -1;
  if (i >= 0) s.tabIds.splice(i + 1, 0, t.id); else s.tabIds.push(t.id);
  if (from && s.id === activeSpace) activate(from.id);
  if (how === 'split' && from) splitWith(t.id);
  else activate(t.id);
  if (how === 'ask') openBar('ask', { attach: true });
  push();
  saveSession();
  return t;
}

/* ---------------- overlay (one bar, overview) ---------------- */
function openOverlay(payload) {
  overlayOpen = true;
  layout();
  const go = () => { overlay.webContents.send('overlay:open', payload); overlay.webContents.focus(); };
  if (overlay.webContents.isLoading()) overlay.webContents.once('did-finish-load', go); else go();
}
function closeOverlay() {
  if (peek) { closePeek(false); }
  if (!overlayOpen) return;
  overlayOpen = false;
  win.contentView.removeChildView(overlay);
  focusActive();
}
async function openOverview() {
  await captureThumb(activeTab());
  const thumbs = {};
  for (const t of tabs.values()) if (t.thumb && t.url !== NEWTAB_URL) thumbs[t.id] = t.thumb;
  openOverlay({ mode: 'overview', thumbs });
}
function openBar(mode, extra = {}) {
  const t = activeTab();
  const pt = pageAskTarget();
  openOverlay({ mode: mode || 'search', text: mode === 'url' && t && isWeb(t.url) ? t.url : '', page: pt ? { title: pt.title || hostOf(pt.url), host: hostOf(pt.url), favicon: faviconUrl(pt) } : null, ...extra });
}

const COMMANDS = [
  ['newTab', 'New tab', IS_MAC ? '⌘T' : 'Ctrl+T'],
  ['toggleSplit', 'Split view', IS_MAC ? '⌘\\' : 'Ctrl+\\'],
  ['overview', 'Overview of tabs', IS_MAC ? '⌘E' : 'Ctrl+E'],
  ['toggleSidebar', 'Show or hide sidebar', IS_MAC ? '⌘S' : 'Ctrl+S'],
  ['reopenClosed', 'Reopen closed tab', IS_MAC ? '⇧⌘T' : 'Ctrl+Shift+T'],
  ['addSpace', 'New space', IS_MAC ? '⇧⌘N' : 'Ctrl+Shift+N'],
  ['closeTab', 'Close tab', IS_MAC ? '⌘W' : 'Ctrl+W'],
  ['askPage', 'Ask about this page', IS_MAC ? '⌘J' : 'Ctrl+J'],
];
function suggest(query, mode) {
  const q = String(query || '').trim().toLowerCase();
  const has = (s) => String(s || '').toLowerCase().includes(q);
  const out = [];
  if (mode === 'history') {
    Object.values(data.history)
      .filter((h) => !q || has(h.title) || has(h.url))
      .sort((a, b) => b.last - a.last)
      .slice(0, 14)
      .forEach((h) => out.push({ kind: 'history', title: h.title || h.url, sub: h.url, url: h.url, when: h.last, favicon: faviconUrl({ url: h.url, favRev: 0 }) }));
    return out;
  }
  if (!q) {
    const s = space();
    s.recent.filter((id) => id !== s.activeTab && tabs.has(id)).slice(0, 5).forEach((id) => {
      const t = tabs.get(id);
      out.push({ kind: 'tab', id, title: t.title, sub: 'Switch to tab', favicon: faviconUrl(t) });
    });
    data.closed.slice(0, 3).forEach((c) => out.push({ kind: 'closed', id: c.id, title: c.title, sub: 'Reopen', favicon: faviconUrl({ url: c.url, favRev: 0 }) }));
    return out;
  }
  const open = new Set();
  for (const t of tabs.values()) {
    if (out.length >= 4) break;
    if (t.url !== NEWTAB_URL && (has(t.title) || has(t.url))) {
      open.add(t.url);
      out.push({ kind: 'tab', id: t.id, title: t.title, sub: `Switch to tab · ${space(t.spaceId).name}`, favicon: faviconUrl(t) });
    }
  }
  const now = Date.now();
  Object.values(data.history)
    .filter((h) => !open.has(h.url) && (has(h.title) || has(h.url)))
    .map((h) => ({ h, score: (h.visits + (hostOf(h.url).toLowerCase().startsWith(q) ? 20 : 0)) / (1 + (now - h.last) / 864e5) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 6)
    .forEach(({ h }) => out.push({ kind: 'history', title: h.title || h.url, sub: h.url, url: h.url, favicon: faviconUrl({ url: h.url, favRev: 0 }) }));
  COMMANDS.filter(([, title]) => has(title)).slice(0, 3)
    .forEach(([id, title, keys]) => out.push({ kind: 'command', id, title, sub: keys }));
  return out;
}

/* ---------------- menus ---------------- */
function pageMenu(t, p) {
  const wc = t.view.webContents;
  const items = [];
  if (p.linkURL && isWeb(p.linkURL)) {
    items.push(
      { label: 'Open Link in Peek', click: () => openPeek(p.linkURL, 'card', t.id) },
      { label: 'Open Link in New Tab', click: () => openTab(p.linkURL, { background: true, after: t.id, spaceId: t.spaceId }) },
      { label: 'Open Link in Split View', click: () => { const n = openTab(p.linkURL, { background: true, after: t.id }); splitWith(n.id); } },
      { label: 'Copy Link', click: () => clipboard.writeText(p.linkURL) },
      { type: 'separator' },
    );
  }
  if (p.mediaType === 'image' && p.srcURL) {
    items.push(
      { label: 'Copy Image', click: () => wc.copyImageAt(p.x, p.y) },
      { label: 'Save Image As…', click: () => wc.downloadURL(p.srcURL) },
      { type: 'separator' },
    );
  }
  if (pageAskTarget() === t && !p.isEditable) {
    items.push({ label: p.selectionText ? 'Ask Claude About This Page and Selection' : 'Ask Claude About This Page', click: () => openBar('ask', { attach: true }) });
    if (!p.selectionText) items.push({ type: 'separator' });
  }
  if (p.isEditable) {
    items.push({ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }, { type: 'separator' });
  } else if (p.selectionText) {
    const text = p.selectionText.trim();
    items.push(
      { role: 'copy' },
      { label: `Search for “${text.length > 24 ? `${text.slice(0, 24)}…` : text}”`, click: () => openTab(toUrl(text, 'search'), { after: t.id }) },
      { label: 'Ask Claude about this', click: () => openTab(toUrl(text, 'ask'), { after: t.id }) },
      { type: 'separator' },
    );
  }
  items.push(
    { label: 'Back', enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
    { label: 'Forward', enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() },
    { label: 'Reload', click: () => wc.reload() },
    { type: 'separator' },
    { label: 'Inspect', click: () => wc.inspectElement(p.x, p.y) },
  );
  const perms = isWeb(t.url) && sitePermsMenu(t.url);
  if (perms) items.splice(items.length - 1, 0, perms, { type: 'separator' });
  Menu.buildFromTemplate(items).popup({ window: win });
}
function tabMenu(id) {
  const t = tabs.get(id);
  if (!t) return;
  const s = space(t.spaceId);
  const wc = t.view ? t.view.webContents : null;
  Menu.buildFromTemplate([
    { label: 'Open in Split View', enabled: id !== s.activeTab, click: () => splitWith(id) },
    { label: 'Duplicate', click: () => openTab(t.url, { after: id }) },
    { label: wc && wc.isAudioMuted() ? 'Unmute' : 'Mute', enabled: !!wc, click: () => { wc.setAudioMuted(!wc.isAudioMuted()); push(); } },
    {
      label: 'Move to Space',
      submenu: spaces.filter((x) => x.id !== s.id).map((x) => ({ label: x.name, click: () => moveToSpace(id, x.id) })),
      enabled: spaces.length > 1,
    },
    { type: 'separator' },
    { label: 'Close Other Tabs', enabled: s.tabIds.length > 1, click: () => s.tabIds.filter((x) => x !== id).forEach(closeTab) },
    { label: 'Close Tab', click: () => closeTab(id) },
  ]).popup({ window: win });
}
function moveToSpace(id, spaceId) {
  const t = tabs.get(id);
  const from = space(t.spaceId);
  const to = space(spaceId);
  if (!t || !to || from === to) return;
  from.tabIds = from.tabIds.filter((x) => x !== id);
  from.recent = from.recent.filter((x) => x !== id);
  if (from.split && from.split.includes(id)) from.split = null;
  if (!from.tabIds.length) from.tabIds.push(makeTab(from.id).id);
  if (from.activeTab === id) from.activeTab = from.recent.find((x) => tabs.has(x)) || from.tabIds[0];
  t.spaceId = to.id;
  to.tabIds.push(id);
  layout();
  push();
  saveSession();
}
function spaceMenu(id) {
  const s = space(id);
  if (!s) return;
  Menu.buildFromTemplate([
    { label: 'Rename', click: () => { switchSpace(id); send('space:rename', id); } },
    {
      label: 'Color',
      submenu: ACCENTS.map(([name], i) => ({ label: name, type: 'radio', checked: s.accent === i, click: () => { s.accent = i; push(); saveSession(); } })),
    },
    { type: 'separator' },
    {
      label: 'Delete Space',
      enabled: spaces.length > 1,
      click: async () => {
        const n = s.tabIds.filter((x) => tabs.get(x).url !== NEWTAB_URL).length;
        if (n) {
          const { response } = await dialog.showMessageBox(win, {
            type: 'warning', buttons: ['Delete', 'Cancel'], defaultId: 1, cancelId: 1,
            message: `Delete “${s.name}”?`, detail: `Its ${n} tab${n === 1 ? '' : 's'} will close.`,
          });
          if (response !== 0) return;
        }
        deleteSpace(id);
      },
    },
  ]).popup({ window: win });
}

/* ---------------- automatic updates (Windows) ---------------- */
// Each GitHub build publishes the installer and latest.yml to the "latest" release.
// Aurora checks there on launch and hourly, downloads in the background, and offers a restart.
// macOS can't update itself until the app is signed with an Apple developer certificate.
let autoUpdater = null;
let updateReady = null;
function setupUpdates() {
  if (!app.isPackaged || process.platform !== 'win32' || process.env.AURORA_NO_UPDATES) return;
  ({ autoUpdater } = require('electron-updater'));
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.on('update-downloaded', (info) => {
    updateReady = info.version;
    send('update:ready', { version: info.version });
  });
  autoUpdater.on('error', (err) => console.warn('Aurora: update check failed', err && err.message));
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 8000);
  setInterval(check, 60 * 60 * 1000);
}

/* ---------------- commands from the UI ---------------- */
const commands = {
  newTab: () => { closeOverlay(); openTab(); },
  closeTab: (id) => (peek && !id ? closePeek() : closeTab(id || space().activeTab)),
  activate: (id) => { closeOverlay(); activate(id); },
  navigate: (text, mode, inNewTab) => {
    const url = toUrl(text, mode);
    if (!url) return;
    closeOverlay();
    if (inNewTab) openTab(url); else loadInActive(url);
  },
  openUrl: (url, inNewTab) => {
    if (!isWeb(url)) return;
    closeOverlay();
    if (inNewTab) openTab(url); else loadInActive(url);
  },
  back: () => { const wc = activeWc(); if (wc && wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack(); },
  forward: () => { const wc = activeWc(); if (wc && wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward(); },
  reload: () => { const wc = activeWc(); if (wc) wc.reload(); },
  stop: () => { const wc = activeWc(); if (wc) wc.stop(); },
  toggleSidebar: () => { data.ui.sidebarHidden = !data.ui.sidebarHidden; save(); layout(); push(); },
  toggleSplit: () => { if (peek) { keepPeek('split'); return; } closeOverlay(); toggleSplit(); },
  peekKeep: (how) => { keepPeek(['tab', 'split', 'ask'].includes(how) ? how : 'tab'); },
  peekExpand: () => expandPeek(),
  peekClose: () => closePeek(),
  peekBack: () => { if (peek && peek.view.webContents.navigationHistory.canGoBack()) peek.view.webContents.navigationHistory.goBack(); },
  peekCopy: () => { if (peek) clipboard.writeText(peek.view.webContents.getURL() || peek.url); },
  peekFocus: () => { if (peek) peek.view.webContents.focus(); },
  overview: () => (overlayOpen ? closeOverlay() : openOverview()),
  bar: (mode) => openBar(mode),
  closeOverlay: () => closeOverlay(),
  switchSpace: (id) => { closeOverlay(); switchSpace(id); },
  addSpace: () => { closeOverlay(); return addSpace(); },
  renameSpace: (id, name) => {
    const s = space(id);
    const clean = String(name || '').trim().slice(0, 24);
    if (s && clean) { s.name = clean; push(); saveSession(); }
  },
  spaceMenu: (id) => spaceMenu(id),
  tabMenu: (id) => tabMenu(id),
  moveTab: (id, toIndex) => {
    const s = space();
    const from = s.tabIds.indexOf(id);
    if (from < 0) return;
    s.tabIds.splice(from, 1);
    s.tabIds.splice(Math.max(0, Math.min(Number(toIndex) || 0, s.tabIds.length)), 0, id);
    push();
    saveSession();
  },
  toggleMute: (id) => {
    const t = tabs.get(id);
    if (t && t.view) { t.view.webContents.setAudioMuted(!t.view.webContents.isAudioMuted()); push(); }
  },
  find: (text, forward = true, findNext = false) => {
    const wc = activeWc();
    if (wc && text) wc.findInPage(String(text), { forward: !!forward, findNext: !!findNext });
  },
  stopFind: () => { const wc = activeWc(); if (wc) wc.stopFindInPage('clearSelection'); focusActive(); },
  reopenClosed: (cid) => { closeOverlay(); reopenClosed(cid); },
  suggest: (q, mode) => suggest(q, mode),
  askPage: (question) => {
    if (question !== undefined) return askAboutPage(question);
    return pageAskTarget() ? openBar('ask', { attach: true }) : openBar('ask');
  },
  state: () => snapshot(),
  restartToUpdate: () => { if (updateReady) { saveSession(); flush(); autoUpdater.quitAndInstall(true, true); } },
  showDevTools: () => { const wc = activeWc(); if (wc) wc.toggleDevTools(); },
};
function isUiSender(e) {
  const ok = (win && e.sender === win.webContents) || (overlay && e.sender === overlay.webContents);
  return ok && e.senderFrame && e.senderFrame.url.startsWith('aurora://ui/');
}
ipcMain.handle('aurora:cmd', (e, name, ...args) => {
  if (!isUiSender(e) || !Object.hasOwn(commands, name)) return undefined;
  return commands[name](...args);
});

/* ---------------- new tab page bridge (replaces chrome.* APIs) ---------------- */
function newtabTab(e) {
  const f = e.senderFrame;
  if (!f || f !== e.sender.mainFrame || !f.url.startsWith('aurora://newtab/')) return null;
  for (const t of tabs.values()) if (t.view && t.view.webContents === e.sender) return t;
  return null;
}
const nt = {
  'storage-get': (t, area, keys) => {
    const store = data.kv[area === 'sync' ? 'sync' : 'local'];
    const out = {};
    for (const k of [].concat(keys || [])) {
      if (area === 'sync' && k === 'accent') out.accent = space(t.spaceId).accent;
      else if (Object.hasOwn(store, k)) out[k] = store[k];
    }
    return out;
  },
  'storage-set': (t, area, obj) => {
    const store = data.kv[area === 'sync' ? 'sync' : 'local'];
    for (const [k, v] of Object.entries(obj || {})) {
      if (area === 'sync' && k === 'accent') { if (ACCENTS[v]) space(t.spaceId).accent = v; saveSession(); } else store[k] = v;
    }
    save();
    push();
  },
  search: (t, text) => { const url = toUrl(text, 'search'); if (url && t.view) t.view.webContents.loadURL(url).catch(() => {}); },
  closed: () => data.closed.map((c) => ({ tab: { sessionId: c.id, url: c.url, title: c.title } })),
  restore: (_t, id) => reopenClosed(id),
  'top-sites': () => topSites(),
  tabs: (_t, query) => [...tabs.values()]
    .filter((x) => !(query && query.audible) || x.audible)
    .map((x) => ({ id: x.id, windowId: 1, url: x.url, title: x.title, audible: x.audible })),
  'focus-tab': (_t, id) => { const x = tabs.get(id); if (x) { if (x.spaceId !== activeSpace) switchSpace(x.spaceId); activate(id); } },
};
ipcMain.handle('nt', (e, name, ...args) => {
  const t = newtabTab(e);
  if (!t || !Object.hasOwn(nt, name)) return undefined;
  return nt[name](t, ...args);
});

/* ---------------- permissions ---------------- */
const decisions = new Map(); // answers for this run only ("Remember" unticked)
const asking = new Map(); // one prompt per site and permission, even if the page asks twice
const permKey = (origin, permission, types) => `${origin}|${permission}|${(types || []).slice().sort().join()}`;
const PERM_NAMES = { geolocation: 'Location', notifications: 'Notifications', 'clipboard-read': 'Clipboard', midi: 'MIDI devices', midiSysex: 'MIDI devices' };
function permLabel(key) {
  const [, permission, types] = key.split('|');
  if (permission !== 'media') return PERM_NAMES[permission] || permission;
  const t = types.split(',');
  return t.includes('audio') && t.includes('video') ? 'Camera and microphone' : t.includes('video') ? 'Camera' : 'Microphone';
}
function sitePermsMenu(url) {
  let origin = '';
  try { origin = new URL(url).origin; } catch { return null; }
  const keys = Object.keys(data.perms).filter((k) => k.startsWith(`${origin}|`));
  const forget = (k) => { delete data.perms[k]; decisions.delete(k); save(); };
  const set = (k, allow) => { data.perms[k] = { ...data.perms[k], allow, at: Date.now() }; save(); };
  const sub = keys.map((k) => ({
    label: `${permLabel(k)}: ${data.perms[k].allow ? 'Allowed' : 'Blocked'}`,
    submenu: [
      { label: 'Allow', type: 'radio', checked: data.perms[k].allow, click: () => set(k, true) },
      { label: 'Block', type: 'radio', checked: !data.perms[k].allow, click: () => set(k, false) },
      { type: 'separator' },
      { label: 'Ask next time', click: () => forget(k) },
    ],
  }));
  if (!sub.length) sub.push({ label: 'Nothing saved for this site', enabled: false });
  else sub.push({ type: 'separator' }, { label: 'Forget all for this site', click: () => keys.forEach(forget) });
  return { label: `Site permissions for ${hostOf(url)}`, submenu: sub };
}
function setupSession() {
  const ses = session.defaultSession;
  ses.webRequest.onBeforeSendHeaders({ urls: ['https://accounts.google.com/*'] }, (details, callback) => {
    const headers = { ...details.requestHeaders, 'User-Agent': FIREFOX_UA };
    for (const k of Object.keys(headers)) if (/^sec-ch-ua/i.test(k)) delete headers[k];
    callback({ requestHeaders: headers });
  });
  ses.setPermissionRequestHandler(async (wc, permission, callback, details) => {
    const url = details.requestingUrl || wc.getURL();
    if (url.startsWith('aurora://')) return callback(permission === 'geolocation');
    if (['fullscreen', 'clipboard-sanitized-write', 'pointerLock'].includes(permission)) return callback(true);
    let what = {
      geolocation: 'know your location',
      notifications: 'show notifications',
      'clipboard-read': 'see what you copy',
      midi: 'use your MIDI devices',
      midiSysex: 'use your MIDI devices',
    }[permission];
    if (permission === 'media') {
      const types = details.mediaTypes || [];
      what = types.includes('video') && types.includes('audio') ? 'use your camera and microphone'
        : types.includes('video') ? 'use your camera' : 'use your microphone';
    }
    if (!what) return callback(false);
    let origin = '';
    try { origin = new URL(url).origin; } catch { return callback(false); }
    const key = permKey(origin, permission, details.mediaTypes);
    if (Object.hasOwn(data.perms, key)) return callback(data.perms[key].allow);
    if (decisions.has(key)) return callback(decisions.get(key));
    if (asking.has(key)) return asking.get(key).push(callback);
    asking.set(key, [callback]);
    const { response, checkboxChecked } = await dialog.showMessageBox(win, {
      type: 'question', buttons: ['Allow', 'Block'], defaultId: 1, cancelId: 1,
      message: `${hostOf(url)} wants to ${what}`,
      detail: 'Change this later: right-click the page, then Site permissions.',
      checkboxLabel: 'Remember for this site',
      checkboxChecked: true,
    });
    const allow = response === 0;
    if (checkboxChecked) { data.perms[key] = { allow, at: Date.now() }; save(); } else decisions.set(key, allow);
    for (const cb of asking.get(key)) cb(allow);
    asking.delete(key);
    return undefined;
  });
}

/* ---------------- aurora:// protocol ---------------- */
function setupProtocol() {
  const roots = { newtab: path.join(__dirname, 'newtab'), ui: path.join(__dirname, 'ui') };
  protocol.handle('aurora', (req) => {
    const u = new URL(req.url);
    if (u.pathname === '/_favicon/' || u.pathname === '/_favicon') return faviconResponse(u.searchParams.get('pageUrl'));
    const root = roots[u.host];
    if (!root) return new Response('Not found', { status: 404 });
    const file = path.normalize(path.join(root, decodeURIComponent(u.pathname)));
    if (!file.startsWith(root + path.sep)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
}

/* ---------------- window ---------------- */
function createWindow() {
  const b = data.ui.bounds || {};
  win = new BrowserWindow({
    width: b.width || 1360,
    height: b.height || 860,
    ...(Number.isFinite(b.x) ? { x: b.x, y: b.y } : {}),
    minWidth: 760,
    minHeight: 480,
    show: false,
    title: 'Aurora',
    backgroundColor: IS_MAC ? '#00000000' : '#06080f',
    titleBarStyle: 'hidden',
    ...(IS_MAC
      ? { trafficLightPosition: { x: 18, y: 18 }, vibrancy: 'under-window', visualEffectState: 'active' }
      : { titleBarOverlay: { color: '#06080f', symbolColor: '#a9b3ca', height: TOP_H } }),
    autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload', 'shell.js'), contextIsolation: true, sandbox: true },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.on('did-finish-load', () => { push(); if (updateReady) send('update:ready', { version: updateReady }); });
  win.webContents.loadURL(SHELL_URL);
  win.once('ready-to-show', () => win.show());

  overlay = new WebContentsView({ webPreferences: { preload: path.join(__dirname, 'preload', 'shell.js'), contextIsolation: true, sandbox: true } });
  overlay.setBackgroundColor('#00000000');
  overlay.webContents.on('will-navigate', (e) => e.preventDefault());
  overlay.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  overlay.webContents.on('did-finish-load', push);
  overlay.webContents.loadURL(OVERLAY_URL);

  win.on('resize', () => { layout(); push(); });
  win.on('enter-full-screen', () => { layout(); push(); });
  win.on('leave-full-screen', () => { layout(); push(); });
  win.on('app-command', (_e, cmd) => {
    if (cmd === 'browser-backward') commands.back();
    if (cmd === 'browser-forward') commands.forward();
  });
  win.on('close', () => {
    if (!win.isFullScreen()) data.ui.bounds = win.getNormalBounds();
    saveSession();
    flush();
  });
  win.on('closed', () => {
    for (const t of tabs.values()) {
      if (t.view && !t.view.webContents.isDestroyed()) t.view.webContents.close();
      t.view = null;
      t.attached = false;
    }
    if (overlay && !overlay.webContents.isDestroyed()) overlay.webContents.close();
    win = null;
    overlay = null;
    overlayOpen = false;
  });
  layout();
}

function buildMenu() {
  const C = 'CmdOrCtrl';
  const tabKeys = Array.from({ length: 9 }, (_, i) => ({
    label: i === 8 ? 'Last Tab' : `Tab ${i + 1}`,
    accelerator: `${C}+${i + 1}`,
    click: () => { const s = space(); const id = i === 8 ? s.tabIds[s.tabIds.length - 1] : s.tabIds[i]; if (id) activate(id); },
  }));
  const step = (dir) => () => {
    const s = space();
    const i = s.tabIds.indexOf(s.activeTab);
    activate(s.tabIds[(i + dir + s.tabIds.length) % s.tabIds.length]);
  };
  const stepSpace = (dir) => () => {
    const i = spaces.findIndex((s) => s.id === activeSpace);
    switchSpace(spaces[(i + dir + spaces.length) % spaces.length].id);
  };
  const zoom = (d) => () => { const wc = activeWc(); if (wc) wc.setZoomLevel(d === 0 ? 0 : wc.getZoomLevel() + d); };
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(IS_MAC ? [{ role: 'appMenu' }] : []),
    {
      label: 'File',
      submenu: [
        { label: 'New Tab', accelerator: `${C}+T`, click: commands.newTab },
        { label: 'Open Location…', accelerator: `${C}+L`, click: () => openBar('url') },
        { label: 'Command Bar', accelerator: `${C}+K`, click: () => openBar('search') },
        { label: 'Ask About This Page', accelerator: `${C}+J`, click: () => commands.askPage() },
        { label: 'Reopen Closed Tab', accelerator: `${C}+Shift+T`, click: () => commands.reopenClosed() },
        { label: 'New Space', accelerator: `${C}+Shift+N`, click: commands.addSpace },
        { type: 'separator' },
        { label: 'Close Tab', accelerator: `${C}+W`, click: () => commands.closeTab() },
        ...(IS_MAC ? [] : [{ type: 'separator' }, { role: 'quit' }]),
      ],
    },
    {
      label: 'Edit',
      submenu: [
        { role: 'undo' }, { role: 'redo' }, { type: 'separator' },
        { role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'pasteAndMatchStyle' }, { role: 'selectAll' },
        { type: 'separator' },
        { label: 'Find…', accelerator: `${C}+F`, click: () => { closeOverlay(); win.webContents.focus(); send('find:open'); } },
      ],
    },
    {
      label: 'View',
      submenu: [
        { label: 'Reload', accelerator: `${C}+R`, click: commands.reload },
        { label: 'Force Reload', accelerator: `${C}+Shift+R`, click: () => { const wc = activeWc(); if (wc) wc.reloadIgnoringCache(); } },
        { type: 'separator' },
        { label: 'Show or Hide Sidebar', accelerator: `${C}+S`, click: commands.toggleSidebar },
        { label: 'Split View', accelerator: `${C}+\\`, click: commands.toggleSplit },
        { label: 'Overview', accelerator: `${C}+E`, click: commands.overview },
        { type: 'separator' },
        { label: 'Zoom In', accelerator: `${C}+=`, click: zoom(0.5) },
        { label: 'Zoom Out', accelerator: `${C}+-`, click: zoom(-0.5) },
        { label: 'Actual Size', accelerator: `${C}+0`, click: zoom(0) },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { label: 'Developer Tools', accelerator: IS_MAC ? 'Alt+Cmd+I' : 'Ctrl+Shift+I', click: commands.showDevTools },
      ],
    },
    {
      label: 'History',
      submenu: [
        { label: 'Back', accelerator: `${C}+[`, click: commands.back },
        { label: 'Forward', accelerator: `${C}+]`, click: commands.forward },
        { type: 'separator' },
        { label: 'Show History', accelerator: `${C}+Y`, click: () => openBar('history') },
      ],
    },
    {
      label: 'Tabs',
      submenu: [
        { label: 'Next Tab', accelerator: 'Ctrl+Tab', click: step(1) },
        { label: 'Previous Tab', accelerator: 'Ctrl+Shift+Tab', click: step(-1) },
        { type: 'separator' },
        ...tabKeys,
        { type: 'separator' },
        { label: 'Next Space', accelerator: `${C}+Alt+Right`, click: stepSpace(1) },
        { label: 'Previous Space', accelerator: `${C}+Alt+Left`, click: stepSpace(-1) },
      ],
    },
    { role: 'windowMenu' },
  ]));
}

app.on('web-contents-created', (_e, wc) => {
  wc.on('will-attach-webview', (e) => e.preventDefault());
  // Tabs and sign-in popups: match the page's own view of the browser (navigator.userAgent)
  // to the Google sign-in workaround.
  wc.on('did-start-navigation', (details) => {
    if (!details.isMainFrame || details.isSameDocument) return;
    const want = GOOGLE_SIGNIN.test(details.url) ? FIREFOX_UA : app.userAgentFallback;
    if (wc.getUserAgent() !== want) wc.setUserAgent(want);
  });
});
app.on('second-instance', () => {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.focus();
});
app.whenReady().then(() => {
  loadData();
  setupProtocol();
  setupSession();
  restoreSession();
  buildMenu();
  createWindow();
  setupUpdates();
  app.on('activate', () => { if (!win) createWindow(); });
});
app.on('window-all-closed', () => { if (!IS_MAC) app.quit(); });
app.on('before-quit', () => { saveSession(); flush(); });
