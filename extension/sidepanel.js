/* Aurora sidebar: vertical tabs, Spaces (Chrome tab groups), a one bar and the arc of light. */
(() => {
  const $ = (s) => document.querySelector(s);
  const SVG = 'http://www.w3.org/2000/svg';
  const ACCENTS = [
    ['#4d9dff', '#7b5cff'], ['#a58bff', '#ff5fa8'], ['#3ee0b5', '#4d9dff'],
    ['#ff8a6b', '#ffc247'], ['#ff6fb0', '#a58bff'], ['#ffc247', '#ff8a6b'],
  ];
  const GROUP_HEX = {
    grey: '#a9b3ca', blue: '#4d9dff', red: '#ff6b6b', yellow: '#ffc247', green: '#3ee0b5',
    pink: '#ff6fb0', purple: '#a58bff', cyan: '#5fd4ff', orange: '#ff8a6b',
  };
  const NEW_SPACE_COLORS = ['blue', 'purple', 'green', 'orange', 'pink', 'yellow', 'cyan'];
  const ASK_URL = 'https://claude.ai/new?q=%s';
  const NONE = chrome.tabGroups ? chrome.tabGroups.TAB_GROUP_ID_NONE : -1;

  let winId = null;
  let tabs = [];
  let groups = [];
  let space = 'all';
  let loc = null;
  let mode = 'search';
  let results = [];
  let sel = 0;
  let dragId = null;
  let renamingId = null;

  /* ---------- helpers ---------- */
  const el = (tag, props = {}, kids = []) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') n.className = v;
      else if (k === 'text') n.textContent = v;
      else if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v);
    }
    for (const c of [].concat(kids)) if (c) n.append(c);
    return n;
  };
  const svg = (tag, attrs = {}) => {
    const n = document.createElementNS(SVG, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  };
  // Static icons only: never pass page or tab text through here.
  const ICONS = {
    close: '<path d="M7 7l10 10M17 7L7 17"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    sound: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 0 1 0 7"/>',
    muted: '<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    sparkle: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    history: '<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 4v4h4"/><path d="M12 8v4l3 2"/>',
    tab: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18"/>',
  };
  const icon = (name, size = 16) => {
    const s = svg('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.9, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
    s.innerHTML = ICONS[name];
    return s;
  };
  const favicon = (url) => chrome.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`);
  const isWeb = (url) => /^https?:\/\//i.test(url || '');
  const looksLikeUrl = (t) => !/\s/.test(t) && (/^https?:\/\//i.test(t) || /^localhost(:\d+)?(\/|$)/i.test(t) || /^[^/:]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(t));
  const toUrl = (t) => (/^https?:\/\//i.test(t) ? t : `${/^(localhost|\d{1,3}(\.\d{1,3}){3})/i.test(t) ? 'http' : 'https'}://${t}`);
  const favNode = (url, title) => {
    if (!isWeb(url)) return el('span', { class: 'fav' }, el('img', { src: 'icons/icon16.png', alt: '' }));
    const img = el('img', { src: favicon(url), alt: '' });
    img.onerror = () => img.replaceWith(icon('globe', 15));
    return el('span', { class: 'fav', title: title || '' }, img);
  };

  /* ---------- accent + arc ---------- */
  function applyAccent(i) {
    const [a, b] = ACCENTS[i] || ACCENTS[0];
    document.documentElement.style.setProperty('--accent', a);
    document.documentElement.style.setProperty('--accent2', b);
  }
  function renderArc() {
    const now = new Date();
    const sun = loc && typeof sunTimes === 'function' ? sunTimes(now, loc.lat, loc.lon) : null;
    const rise = sun ? sun.rise : new Date(new Date(now).setHours(6, 30, 0, 0));
    const set = sun ? sun.set : new Date(new Date(now).setHours(18, 30, 0, 0));
    const p0 = [16, 54]; const p1 = [150, -14]; const p2 = [284, 54];
    const at = (t) => [0, 1].map((k) => (1 - t) ** 2 * p0[k] + 2 * (1 - t) * t * p1[k] + t ** 2 * p2[k]);
    const kids = [
      svg('line', { x1: 4, y1: 54, x2: 296, y2: 54, class: 'horizon' }),
      svg('path', { d: `M${p0} Q${p1} ${p2}`, class: 'track' }),
    ];
    if (now >= rise && now <= set) {
      const t = (now - rise) / (set - rise);
      const [x, y] = at(t);
      const m = [(1 - t) * p0[0] + t * p1[0], (1 - t) * p0[1] + t * p1[1]];
      kids.push(svg('path', { d: `M${p0} Q${m} ${x},${y}`, class: 'lit' }));
      kids.push(svg('circle', { cx: x, cy: y, r: 11, fill: 'var(--accent)', opacity: '.25' }));
      kids.push(svg('circle', { cx: x, cy: y, r: 4.2, fill: '#fff' }));
    } else {
      kids.push(svg('circle', { cx: 150, cy: 60, r: 7, fill: 'var(--accent)', opacity: '.16' }));
      kids.push(svg('circle', { cx: 150, cy: 60, r: 2.6, fill: 'rgba(255,255,255,.75)' }));
    }
    $('#arc').replaceChildren(...kids);
    $('#time').textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/i, '');
  }

  /* ---------- data ---------- */
  async function load() {
    [tabs, groups] = await Promise.all([
      chrome.tabs.query({ windowId: winId }),
      chrome.tabGroups ? chrome.tabGroups.query({ windowId: winId }) : [],
    ]);
    tabs.sort((a, b) => a.index - b.index);
    if (space !== 'all' && !groups.some((g) => g.id === space)) space = 'all';
    render();
  }
  let pending = null;
  const refresh = () => { clearTimeout(pending); pending = setTimeout(load, 40); };

  /* ---------- spaces (tab groups) ---------- */
  function renderSpaces() {
    const nav = $('#spaces');
    // Don't rebuild while a name is being typed (rebuilding would drop the text box).
    const editing = nav.querySelector('.chip-edit');
    if (editing && renamingId !== null && editing.dataset.id === String(renamingId)) return;
    const chips = [el('button', {
      type: 'button', class: `chip${space === 'all' ? ' on' : ''}`, 'aria-pressed': String(space === 'all'),
      onclick: () => openSpace('all'),
    }, [el('span', { class: 'dot all' }), el('span', { text: 'All' })])];
    for (const g of groups) {
      const name = g.title || 'Untitled';
      if (renamingId === g.id) {
        const input = el('input', { class: 'chip-edit', value: name, 'aria-label': 'Space name', maxlength: '24', 'data-id': String(g.id) });
        const done = (save) => {
          if (renamingId !== g.id) return;
          renamingId = null;
          if (save && input.value.trim()) chrome.tabGroups.update(g.id, { title: input.value.trim() });
          render();
        };
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') done(false); });
        input.addEventListener('blur', () => done(true));
        chips.push(input);
        setTimeout(() => { input.focus(); input.select(); }, 0);
        continue;
      }
      const chip = el('button', {
        type: 'button', class: `chip${space === g.id ? ' on' : ''}`, 'aria-pressed': String(space === g.id),
        title: 'Double-click to rename', onclick: () => openSpace(g.id),
        ondblclick: () => { renamingId = g.id; render(); },
      }, [el('span', { class: 'dot' }), el('span', { text: name })]);
      chip.style.setProperty('--c', GROUP_HEX[g.color] || GROUP_HEX.grey);
      chips.push(chip);
    }
    chips.push(el('button', { type: 'button', class: 'chip add', title: 'New space from this tab', 'aria-label': 'New space from this tab', onclick: newSpace }, icon('plus', 14)));
    nav.replaceChildren(...chips);
  }
  async function openSpace(id) {
    space = id;
    if (chrome.tabGroups) {
      // Show the chosen space in Chrome's tab strip and fold the others away.
      await Promise.all(groups.map((g) => chrome.tabGroups.update(g.id, { collapsed: id !== 'all' && g.id !== id }).catch(() => {})));
    }
    if (id !== 'all') {
      const active = tabs.find((t) => t.active);
      if (!active || active.groupId !== id) {
        const first = tabs.find((t) => t.groupId === id);
        if (first) await chrome.tabs.update(first.id, { active: true });
      }
    }
    refresh();
  }
  async function newSpace() {
    const active = tabs.find((t) => t.active);
    if (!active) return;
    const tabId = active.groupId !== NONE ? (await chrome.tabs.create({ windowId: winId, active: true })).id : active.id;
    const gid = await chrome.tabs.group({ tabIds: [tabId], createProperties: { windowId: winId } });
    await chrome.tabGroups.update(gid, { title: `Space ${groups.length + 1}`, color: NEW_SPACE_COLORS[groups.length % NEW_SPACE_COLORS.length] });
    space = gid;
    renamingId = gid;
    await load();
  }

  /* ---------- tabs ---------- */
  function renderTabs() {
    if (dragId) return;
    const shown = space === 'all' ? tabs : tabs.filter((t) => t.groupId === space);
    const gmap = new Map(groups.map((g) => [g.id, g]));
    const rows = [];
    let lastGroup = null;
    for (const t of shown) {
      const g = t.groupId !== NONE ? gmap.get(t.groupId) : null;
      if (space === 'all' && g && g.id !== lastGroup) {
        const head = el('li', { class: 'group-head', role: 'presentation', onclick: () => openSpace(g.id) }, [el('span', { class: 'dot' }), el('span', { text: g.title || 'Untitled' })]);
        head.style.setProperty('--c', GROUP_HEX[g.color] || GROUP_HEX.grey);
        rows.push(head);
      }
      if (space === 'all' && lastGroup && !g) rows.push(el('li', { class: 'group-end', role: 'presentation' }));
      lastGroup = g ? g.id : null;
      const li = el('li', {
        class: `tab${t.active ? ' active' : ''}${g ? ' grouped' : ''}`, draggable: 'true', title: t.url || '',
        'aria-current': t.active ? 'page' : 'false',
      });
      if (g) li.style.setProperty('--c', GROUP_HEX[g.color] || GROUP_HEX.grey);
      li.append(t.status === 'loading' ? el('span', { class: 'fav' }, el('span', { class: 'spin' })) : favNode(t.url || t.pendingUrl, t.title));
      li.append(el('span', { class: 'title', text: t.title || t.url || 'New Tab' }));
      if (t.audible || (t.mutedInfo && t.mutedInfo.muted)) {
        const muted = t.mutedInfo && t.mutedInfo.muted;
        li.append(el('button', { type: 'button', class: 'ib audio', 'aria-label': muted ? 'Unmute tab' : 'Mute tab', onclick: (e) => { e.stopPropagation(); chrome.tabs.update(t.id, { muted: !muted }); } }, icon(muted ? 'muted' : 'sound', 14)));
      }
      li.append(el('button', { type: 'button', class: 'ib x', 'aria-label': `Close ${t.title || 'tab'}`, onclick: (e) => { e.stopPropagation(); chrome.tabs.remove(t.id); } }, icon('close', 13)));
      li.addEventListener('click', () => chrome.tabs.update(t.id, { active: true }));
      li.addEventListener('auxclick', (e) => { if (e.button === 1) chrome.tabs.remove(t.id); });
      li.addEventListener('dragstart', (e) => { dragId = t.id; li.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
      li.addEventListener('dragend', () => { dragId = null; render(); });
      li.addEventListener('dragover', (e) => { if (!dragId) return; e.preventDefault(); document.querySelectorAll('.drop').forEach((n) => n.classList.remove('drop')); li.classList.add('drop'); });
      li.addEventListener('drop', async (e) => {
        e.preventDefault();
        const id = dragId;
        dragId = null;
        if (!id || id === t.id) return render();
        const moving = tabs.find((x) => x.id === id);
        let index = t.index;
        if (moving && moving.index < t.index) index -= 1;
        await chrome.tabs.move(id, { index: Math.max(0, index) });
        // Dropping onto a tab in a space moves it into that space; onto a loose tab takes it out.
        if (t.groupId !== NONE) await chrome.tabs.group({ groupId: t.groupId, tabIds: [id] });
        else if (moving && moving.groupId !== NONE) await chrome.tabs.ungroup([id]).catch(() => {});
        refresh();
      });
      rows.push(li);
    }
    $('#tabs').replaceChildren(...rows);
    const name = space === 'all' ? 'All tabs' : ((groups.find((g) => g.id === space) || {}).title || 'Untitled');
    $('#space-label').textContent = `${name} · ${shown.length}`;
  }
  $('#new-tab .plus').append(icon('plus', 15));
  $('#new-tab').addEventListener('click', async () => {
    const t = await chrome.tabs.create({ windowId: winId, active: true });
    if (space !== 'all') await chrome.tabs.group({ groupId: space, tabIds: [t.id] });
  });

  /* ---------- one bar ---------- */
  const q = $('#q');
  function setMode(m) {
    mode = m;
    document.querySelectorAll('.modes button').forEach((b) => {
      b.classList.toggle('on', b.dataset.mode === m);
      b.setAttribute('aria-selected', String(b.dataset.mode === m));
    });
    q.placeholder = { search: 'Search tabs or the web', ask: 'Ask Claude anything', history: 'Search your history' }[m];
    q.setAttribute('aria-label', q.placeholder);
    suggest();
  }
  document.querySelectorAll('.modes button').forEach((b) => b.addEventListener('mousedown', (e) => { e.preventDefault(); setMode(b.dataset.mode); q.focus(); }));

  let seq = 0;
  async function suggest() {
    const text = q.value.trim();
    const my = ++seq;
    const out = [];
    if (mode === 'ask') {
      if (text) out.push({ kind: 'ask', title: `Ask Claude: ${text}`, sub: 'Opens claude.ai', icon: 'sparkle' });
      const cur = tabs.find((t) => t.active);
      if (text && cur && AuroraAsk.canAsk(cur.url)) out.push({ kind: 'askpage', title: `Ask about this page: ${text}`, sub: cur.title || AuroraAsk.hostOf(cur.url), icon: 'sparkle' });
    } else if (mode === 'history') {
      const hist = await chrome.history.search({ text, maxResults: 12, startTime: 0 });
      hist.forEach((h) => out.push({ kind: 'url', title: h.title || h.url, sub: h.url, url: h.url }));
    } else if (text) {
      out.push(looksLikeUrl(text)
        ? { kind: 'go', title: text, sub: 'Go to website', icon: 'globe' }
        : { kind: 'search', title: text, sub: 'Search the web', icon: 'search' });
      const low = text.toLowerCase();
      const all = await chrome.tabs.query({});
      all.filter((t) => `${t.title} ${t.url}`.toLowerCase().includes(low)).slice(0, 4)
        .forEach((t) => out.push({ kind: 'tab', title: t.title, sub: 'Switch to tab', url: t.url, id: t.id, windowId: t.windowId }));
      const open = new Set(all.map((t) => t.url));
      const hist = await chrome.history.search({ text, maxResults: 8, startTime: 0 });
      hist.filter((h) => !open.has(h.url)).slice(0, 5).forEach((h) => out.push({ kind: 'url', title: h.title || h.url, sub: h.url, url: h.url }));
    }
    if (my !== seq) return;
    results = out;
    sel = 0;
    renderResults();
  }
  function renderResults() {
    const list = $('#results');
    list.hidden = !results.length;
    list.replaceChildren(...results.map((r, i) => {
      const lead = r.url ? favNode(r.url) : el('span', { class: 'fav' }, icon(r.icon || 'globe', 15));
      const li = el('li', { class: `res${i === sel ? ' sel' : ''}`, role: 'option', id: `r${i}`, 'aria-selected': String(i === sel) }, [
        lead, el('span', { class: 'txt' }, [el('span', { class: 't', text: r.title }), el('span', { class: 's', text: r.sub || '' })]),
      ]);
      li.addEventListener('mousedown', (e) => { e.preventDefault(); run(r, e.ctrlKey || e.metaKey); });
      return li;
    }));
    q.setAttribute('aria-activedescendant', results.length ? `r${sel}` : '');
  }
  async function run(r, newTab) {
    const text = q.value.trim();
    const active = tabs.find((t) => t.active);
    const open = (url) => (newTab || !active ? chrome.tabs.create({ url, windowId: winId }) : chrome.tabs.update(active.id, { url }));
    if (!r) {
      if (!text) return;
      r = mode === 'ask' ? { kind: 'ask' } : looksLikeUrl(text) ? { kind: 'go' } : { kind: 'search' };
    }
    if (r.kind === 'go') await open(toUrl(text));
    else if (r.kind === 'ask') await open(ASK_URL.replace('%s', encodeURIComponent(text)));
    else if (r.kind === 'askpage') await askPage(text);
    else if (r.kind === 'search') await chrome.search.query({ text, disposition: newTab ? 'NEW_TAB' : 'CURRENT_TAB' });
    else if (r.kind === 'tab') { await chrome.tabs.update(r.id, { active: true }); await chrome.windows.update(r.windowId, { focused: true }); }
    else if (r.kind === 'url') await open(r.url);
    q.value = '';
    results = [];
    renderResults();
  }
  let timer = null;
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(suggest, 60); });
  q.addEventListener('focus', () => { if (mode === 'history') suggest(); });
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && results.length) { e.preventDefault(); sel = (sel + 1) % results.length; renderResults(); }
    else if (e.key === 'ArrowUp' && results.length) { e.preventDefault(); sel = (sel - 1 + results.length) % results.length; renderResults(); }
    else if (e.key === 'Enter') { e.preventDefault(); run(results[sel], e.ctrlKey || e.metaKey); }
    else if (e.key === 'Escape') { q.value = ''; results = []; renderResults(); q.blur(); }
  });
  q.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== q) { results = []; renderResults(); } }, 120));
  $('#bar').addEventListener('submit', (e) => e.preventDefault());


  /* ---------- ask about this page ---------- */
  // Sends your question, any text you've selected and an excerpt of the page to Claude, in a new
  // tab beside the page. The first time on a site Chrome asks to let Aurora read it.
  const askp = { busy: false, url: '' };
  function updateAskCard() {
    const t = tabs.find((x) => x.active);
    const ok = !!t && AuroraAsk.canAsk(t.url);
    $('#askp').hidden = !ok;
    if (!ok) return;
    if (askp.url !== t.url) { askp.url = t.url; $('#askp-note').textContent = ''; }
    $('#askp-title').textContent = t.title || AuroraAsk.hostOf(t.url);
    const f = favNode(t.url);
    f.id = 'askp-fav';
    $('#askp-fav').replaceWith(f);
  }
  async function askPage(question) {
    const cached = tabs.find((x) => x.active);
    if (!cached || !AuroraAsk.canAsk(cached.url) || askp.busy) return;
    askp.busy = true;
    $('#askp-go').disabled = true;
    let page = null, note = '';
    try {
      const t = await chrome.tabs.get(cached.id);
      const origins = [AuroraAsk.originOf(t.url)];
      let allowed = await chrome.permissions.contains({ origins });
      if (!allowed) allowed = await chrome.permissions.request({ origins }).catch(() => false);
      if (allowed) page = await AuroraAsk.grab(t).catch(() => null);
      if (!page) note = `Sent the title and link only. Allow Aurora to read ${AuroraAsk.hostOf(t.url)} to include the page.`;
      await AuroraAsk.openClaude(t, page, question);
      $('#askp-q').value = '';
    } catch {
      note = "Couldn't open Claude. Try again.";
    } finally {
      askp.busy = false;
      $('#askp-go').disabled = false;
      $('#askp-note').textContent = note;
    }
  }
  $('#askp-form').addEventListener('submit', (e) => { e.preventDefault(); askPage($('#askp-q').value); });
  document.querySelectorAll('.askp-chips button').forEach((b) => b.addEventListener('click', () => askPage(b.dataset.q)));

  /* ---------- render + start ---------- */
  function render() {
    renderSpaces();
    renderTabs();
    updateAskCard();
  }
  async function init() {
    winId = (await chrome.windows.getCurrent()).id;
    const [sync, local] = await Promise.all([chrome.storage.sync.get(['accent']), chrome.storage.local.get(['loc'])]);
    applyAccent(Number.isInteger(sync.accent) ? sync.accent : 0);
    loc = local.loc || null;
    renderArc();
    setInterval(renderArc, 30000);
    chrome.storage.onChanged.addListener((ch, area) => {
      if (area === 'sync' && ch.accent) applyAccent(ch.accent.newValue);
      if (area === 'local' && ch.loc) { loc = ch.loc.newValue; renderArc(); }
    });
    for (const ev of ['onCreated', 'onRemoved', 'onUpdated', 'onActivated', 'onMoved', 'onAttached', 'onDetached', 'onReplaced']) chrome.tabs[ev].addListener(refresh);
    if (chrome.tabGroups) for (const ev of ['onCreated', 'onRemoved', 'onUpdated', 'onMoved']) chrome.tabGroups[ev].addListener(refresh);
    await load();
  }
  init();
})();
