importScripts('ask.js');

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
  chrome.contextMenus.create({ id: 'ask-page', title: 'Ask Claude about this page', contexts: ['page'], documentUrlPatterns: ['https://*/*', 'http://*/*'] });
  chrome.contextMenus.create({ id: 'ask-selection', title: 'Ask Claude about “%s”', contexts: ['selection'], documentUrlPatterns: ['https://*/*', 'http://*/*'] });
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
  } else if (tab && (info.menuItemId === 'ask-page' || info.menuItemId === 'ask-selection')) {
    askFromShortcut(tab);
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

/* ---------- Focus timer: Time's up ---------- */
// The Focus widget tells us when a round ends; an alarm fires then even if no Aurora tab is open.
// On the Aurora new tab it shows the full Time's up screen; on any other site (with page access)
// the page dims and a Time's up card sits in the middle; otherwise a notification. Soft pulse plays.
const FOCUS_ALARM = 'aurora-focus';
const dayKey = () => new Date().toDateString();

chrome.runtime.onMessage.addListener((msg, sender, reply) => {
  if (!msg || typeof msg.focus !== 'string') return undefined;
  (async () => {
    if (msg.focus === 'set') await setFocusRun(msg.run);
    else if (msg.focus === 'action') await focusAction(msg.do);
    else if (msg.focus === 'pending') return reply(await pendingTimesUp());
    else if (msg.focus === 'preview') await timesUp({ kind: 'focus', minutes: 25, brk: 5, preview: true });
    reply(true);
  })();
  return true;
});

async function setFocusRun(run) {
  await chrome.alarms.clear(FOCUS_ALARM);
  if (run && run.end > Date.now()) {
    await chrome.storage.local.set({ focusRun: run });
    await chrome.alarms.create(FOCUS_ALARM, { when: run.end });
  } else {
    await chrome.storage.local.remove('focusRun');
  }
}

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name !== FOCUS_ALARM) return;
  const { focusRun: run } = await chrome.storage.local.get('focusRun');
  if (!run) return;
  await chrome.storage.local.remove('focusRun');
  await flipWidget(run);
  let today = 0;
  if (run.phase !== 'break') {
    const { focusToday: t } = await chrome.storage.local.get('focusToday');
    today = (t && t.day === dayKey() ? t.min : 0) + run.minutes;
    await chrome.storage.local.set({ focusToday: { day: dayKey(), min: today } });
  }
  await timesUp({ kind: run.phase === 'break' ? 'break' : 'focus', minutes: run.minutes, brk: run.brk, today, id: run.id });
});

// Move the widget on to its next phase in the saved layout, unless a new tab already did.
async function editFocusWidget(id, fn) {
  const { aurora } = await chrome.storage.local.get('aurora');
  if (!aurora) return null;
  for (const mode of ['home', 'work']) {
    const all = ((aurora[mode] && aurora[mode].widgets) || []).flatMap((x) => (x.type === 'stack' ? (x.data.items || []) : [x]));
    const w = all.find((x) => x.id === id && x.type === 'focus');
    if (w) { if (fn(w.data) !== false) await chrome.storage.local.set({ aurora }); return w.data; }
  }
  return null;
}
function flipWidget(run) {
  return editFocusWidget(run.id, (d) => {
    if (d.end !== run.end) return false;
    Object.assign(d, { phase: run.phase === 'break' ? 'focus' : 'break', end: 0, left: 0 });
  });
}

async function timesUp(info) {
  await chrome.storage.session.set({ timesUp: { ...info, at: Date.now() } });
  playPulse();
  const win = await chrome.windows.getLastFocused({ windowTypes: ['normal'] }).catch(() => null);
  const [tab] = win ? await chrome.tabs.query({ active: true, windowId: win.id }) : [];
  const url = tab ? tab.url || tab.pendingUrl || '' : '';
  let shown = false;
  if (tab && (url.startsWith('chrome://newtab') || url.startsWith(chrome.runtime.getURL('newtab.html')))) {
    shown = await chrome.runtime.sendMessage({ timesUp: info, tabId: tab.id }).then((r) => r === true, () => false);
  } else if (tab && /^https?:/i.test(url) && (await chrome.permissions.contains({ origins: [url] }))) {
    try {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['timesup.js'] });
      shown = await chrome.tabs.sendMessage(tab.id, { timesUp: info }).then((r) => r === true, () => false);
    } catch { shown = false; }
  }
  // Not on a page Aurora can draw on, or Chrome isn't in front: a notification as well.
  if (!shown || !win || !win.focused) notifyTimesUp(info);
}

function timesUpText(info) {
  return info.kind === 'break'
    ? { title: "Break's over", message: 'Ready for another round?', buttons: ['Start focusing', 'Not yet'] }
    : { title: "Time's up", message: `${info.minutes} minutes of focus done.`, buttons: [`Take a ${info.brk}-min break`, 'One more round'] };
}
function notifyTimesUp(info) {
  const t = timesUpText(info);
  chrome.notifications.create('aurora-timesup', {
    type: 'basic', iconUrl: 'icons/icon128.png', title: t.title, message: t.message,
    buttons: t.buttons.map((title) => ({ title })), requireInteraction: true, silent: true,
  });
}
chrome.notifications.onButtonClicked.addListener(async (id, i) => {
  if (id !== 'aurora-timesup') return;
  const p = await pendingTimesUp();
  const kind = p ? p.kind : 'focus';
  focusAction(kind === 'break' ? (i === 0 ? 'again' : 'done') : (i === 0 ? 'break' : 'again'));
});
chrome.notifications.onClosed.addListener((id, byUser) => { if (id === 'aurora-timesup' && byUser) focusAction('done'); });

async function pendingTimesUp() {
  const { timesUp: t } = await chrome.storage.session.get('timesUp');
  return t && Date.now() - t.at < 30 * 60000 ? t : null;
}

// What the buttons do: break, again (one more round) or done. Every open Time's up goes away.
async function focusAction(what) {
  const p = await pendingTimesUp();
  await chrome.storage.session.remove('timesUp');
  chrome.notifications.clear('aurora-timesup');
  chrome.runtime.sendMessage({ timesUpClose: true }).catch(() => {});
  for (const t of await chrome.tabs.query({ url: ['https://*/*', 'http://*/*'] })) chrome.tabs.sendMessage(t.id, { timesUpClose: true }).catch(() => {});
  if (!p || p.preview || !p.id || what === 'close') return;
  if (what === 'done') return;
  let run = null;
  await editFocusWidget(p.id, (d) => {
    const phase = what === 'break' ? 'break' : 'focus';
    const end = Date.now() + (phase === 'break' ? d.brk : d.minutes) * 60000;
    Object.assign(d, { phase, end, left: 0 });
    run = { id: p.id, end, phase, minutes: d.minutes, brk: d.brk };
  });
  if (run) await setFocusRun(run);
}

async function playPulse() {
  try {
    const has = (await chrome.runtime.getContexts({ contextTypes: ['OFFSCREEN_DOCUMENT'] })).length > 0;
    if (!has) await chrome.offscreen.createDocument({ url: 'sound.html', reasons: ['AUDIO_PLAYBACK'], justification: 'Plays the Focus timer sound when a round ends.' });
    await chrome.runtime.sendMessage({ sound: 'pulse' });
  } catch { /* no sound is better than an error */ }
}

/* ---------- Ask Claude about this page: shortcut and right-click ---------- */
// Both give Aurora one-time access to the page you're on, so no extra permission is needed.
async function askFromShortcut(tab) {
  if (!tab || !AuroraAsk.canAsk(tab.url)) return;
  let page = null;
  try { page = await AuroraAsk.grab(tab); } catch { /* the title and link still help */ }
  await AuroraAsk.openClaude(tab, page, '');
}
chrome.commands.onCommand.addListener(async (command, tab) => {
  if (command !== 'ask-page') return;
  if (!tab) [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  askFromShortcut(tab);
});
