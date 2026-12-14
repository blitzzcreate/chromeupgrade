/* Aurora New Tab: clock, arc of light, one search box for apps and the web,
   your own apps dock, and widgets on a grid, in a Home mode and a Work mode. */
(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  // In Chrome this is the extension API; in the Aurora browser the app provides the same calls.
  const api = typeof chrome !== 'undefined' && chrome.storage ? chrome : (window.auroraChrome || {});
  const A = (window.Aurora = window.Aurora || {});
  A.types = A.types || {};
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const ACCENTS = [
    ['Electric blue', '#4d9dff', '#7b5cff'],
    ['Violet', '#a58bff', '#ff5fa8'],
    ['Mint', '#3ee0b5', '#4d9dff'],
    ['Coral', '#ff8a6b', '#ffc247'],
    ['Pink', '#ff6fb0', '#a58bff'],
    ['Amber', '#ffc247', '#ff8a6b'],
  ];
  const ASK_URL = 'https://claude.ai/new?q=%s';
  const WEATHER_MAX_AGE = 30 * 60 * 1000;
  // Widgets sit on one grid: a cell is 84px with a 14px gap. Sizes are columns × rows.
  const PITCH = 98, GAP = 14, TOP = 78;
  const SIZES = { s: [2, 2, 'Small'], t: [2, 4, 'Tall'], w: [4, 2, 'Wide'], l: [4, 4, 'Large'] };

  const state = {
    accent: 0, scene: 'photo:auto', sceneTime: 'auto', photoDim: 0, photoBlur: 0, clockBehind: true, sunArc: true, glassDepth: true, dockShelf: true, search: 'search', loc: null, weather: null, playing: null, closed: [],
    data: null, grid: null, spots: new Map(), openHosts: new Set(), sugg: [], sel: -1, lastSaved: '',
  };

  /* ---------- storage ---------- */
  const store = {
    async get(area, keys) {
      if (!api.storage) return {};
      return api.storage[area].get(keys);
    },
    set(area, obj) {
      if (api.storage) api.storage[area].set(obj);
    },
  };
  let saveTimer = 0;
  function flush() {
    clearTimeout(saveTimer);
    saveTimer = 0;
    state.lastSaved = JSON.stringify(state.data);
    store.set('local', { aurora: state.data });
  }
  function save() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 250);
  }
  window.addEventListener('pagehide', () => { if (saveTimer) flush(); });
  const uid = () => Math.random().toString(36).slice(2, 10);
  const cur = () => state.data[state.data.current];

  /* ---------- small DOM helpers ---------- */
  function el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'value') node.value = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : v);
    }
    for (const c of [].concat(children)) if (c) node.append(c);
    return node;
  }
  function svg(tag, attrs = {}, text) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    if (text) node.textContent = text;
    return node;
  }
  // Static icons only: never pass page, tab or user text through here.
  function icon(paths, size = 18, stroke = 'currentColor') {
    const s = svg('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke, 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
    s.innerHTML = paths;
    return s;
  }
  const ICON = {
    cloud: '<path d="M7 18.5h10a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6 1.3A3.4 3.4 0 0 0 7 18.5z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
    moon: '<path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z"/>',
    partly: '<path d="M8.5 3.5v1.3M3.9 5.4l.9.9M2.5 10h1.3M12.6 5.4l-.9.9"/><path d="M5.6 12.2A3.6 3.6 0 1 1 11.9 9"/><path d="M8.5 20h9a3.5 3.5 0 0 0 .3-7 4.8 4.8 0 0 0-9.2 1.1A3 3 0 0 0 8.5 20z"/>',
    rain: '<path d="M7 15h10a4 4 0 0 0 .4-8A5.5 5.5 0 0 0 6.8 8.3 3.4 3.4 0 0 0 7 15z"/><path d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5"/>',
    snow: '<path d="M7 14h10a4 4 0 0 0 .4-8A5.5 5.5 0 0 0 6.8 7.3 3.4 3.4 0 0 0 7 14z"/><path d="M8 18h.01M12 20h.01M16 18h.01M10 21.5h.01M14 21.5h.01" stroke-width="2.6"/>',
    storm: '<path d="M7 14h10a4 4 0 0 0 .4-8A5.5 5.5 0 0 0 6.8 7.3 3.4 3.4 0 0 0 7 14z"/><path d="M12.5 14.5l-2 3.5h3l-2 3.5"/>',
    fog: '<path d="M4 9h16M6 13h12M4 17h16"/>',
    pin: '<path d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.2"/>',
    history: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4 4.5v4h4M12 8v4l3 2"/>',
    home: '<path d="M4 10.5L12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>',
    work: '<rect x="3.5" y="7.5" width="17" height="12" rx="2.5"/><path d="M9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 12.5h17"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    more: '<circle cx="6" cy="12" r="1.3" fill="currentColor"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/><circle cx="18" cy="12" r="1.3" fill="currentColor"/>',
    x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/>',
    pause: '<path d="M8.5 5.5v13M15.5 5.5v13" stroke-width="2.6"/>',
    reset: '<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3M4 4v4.5h4.5"/>',
    skip: '<path d="M6 5.5v13l9-6.5zM18 5.5v13"/>',
    todo: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12l2.5 2.5 4.5-5"/>',
    note: '<path d="M5 4h14v10l-6 6H5z"/><path d="M13 20v-6h6"/>',
    timer: '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 1.5M9.5 2.5h5"/>',
    globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.6 5.5 3.6 8.5s-1.1 5.9-3.6 8.5c-2.5-2.6-3.6-5.5-3.6-8.5s1.1-5.9 3.6-8.5z"/>',
    calendar: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8.5 3v4M15.5 3v4"/>',
    flag: '<path d="M5.5 21V4.5M5.5 5h11l-2 4 2 4h-11"/>',
    folder: '<rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2"/>',
    left: '<path d="M14.5 6l-6 6 6 6"/>',
    right: '<path d="M9.5 6l6 6-6 6"/>',
    trash: '<path d="M4.5 7h15M9.5 7V5h5v2M6.5 7l1 12.5h9l1-12.5"/>',
    pencil: '<path d="M4.5 19.5l1-4L15.5 5.5a2.1 2.1 0 0 1 3 3l-10 10z"/>',
    open: '<path d="M14 4.5h5.5V10M19.5 4.5L11 13M17 14v4.5a1 1 0 0 1-1 1H5.5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1H10"/>',
    dock: '<rect x="3.5" y="14" width="17" height="6" rx="2.5"/><path d="M12 4v7M8.5 7.5L12 11l3.5-3.5"/>',
  };
  const fmtTime = (d, opts = {}) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', ...opts });
  const favicon = (url, size = 64) =>
    api.runtime && api.runtime.id ? api.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=${size}`) : '';
  const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

  /* ---------- links and app names ---------- */
  function looksLikeUrl(text) {
    if (/\s/.test(text)) return false;
    return /^[a-z][a-z0-9+.-]*:\/\//i.test(text) || /^localhost(:\d+)?(\/|$)/i.test(text) || /^[^/]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(text);
  }
  function normalizeUrl(text) {
    text = (text || '').trim();
    if (!text || !looksLikeUrl(text)) return '';
    const full = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text
      : `${/^(localhost|\d{1,3}(\.\d{1,3}){3})/i.test(text) ? 'http' : 'https'}://${text}`;
    try {
      const u = new URL(full);
      return /^https?:$/.test(u.protocol) ? u.href : '';
    } catch { return ''; }
  }
  const SECOND_LEVEL = new Set(['co', 'com', 'org', 'net', 'gov', 'ac', 'edu']);
  function nameFromUrl(url) {
    const parts = hostOf(url).split('.').filter(Boolean);
    if (!parts.length) return '';
    let i = Math.max(0, parts.length - 2);
    if (i > 0 && SECOND_LEVEL.has(parts[i]) && parts[i + 1] && parts[i + 1].length === 2) i -= 1;
    const word = /^\d+$/.test(parts[parts.length - 1]) ? parts.join('.') : parts[i];
    return word.charAt(0).toUpperCase() + word.slice(1);
  }
  // Tab titles are long ("Inbox (3) - me - Gmail"); keep the site's own short name when there is one.
  function nameFromTitle(title, url) {
    const bits = (title || '').split(/\s+[-|·—–]\s+/).map((s) => s.trim()).filter(Boolean);
    const last = bits[bits.length - 1];
    return last && last.length <= 18 ? last : nameFromUrl(url);
  }
  function hueOf(text) {
    let h = 0;
    for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 360;
    return h;
  }

  /* ---------- app icons ---------- */
  // Chrome answers for any site, with a plain globe when it has no icon yet;
  // spot that globe so the tile shows the app's initial instead.
  let defaultSig = null;
  function iconSig(img) {
    try {
      const c = document.createElement('canvas');
      c.width = c.height = 16;
      c.getContext('2d').drawImage(img, 0, 0, 16, 16);
      return c.toDataURL();
    } catch { return ''; }
  }
  function isDefaultIcon(img) {
    if (!defaultSig) {
      defaultSig = new Promise((resolve) => {
        const ref = new Image();
        ref.onload = () => resolve(iconSig(ref));
        ref.onerror = () => resolve('');
        ref.src = favicon('https://aurora-no-icon.invalid/', 64);
      });
    }
    return defaultSig.then((ref) => { const s = iconSig(img); return !!ref && !!s && ref === s; });
  }
  function loadImg(src) {
    return new Promise((resolve) => {
      const img = new Image();
      const t = setTimeout(() => resolve(null), 6000);
      img.onload = () => { clearTimeout(t); resolve(img); };
      img.onerror = () => { clearTimeout(t); resolve(null); };
      img.src = src;
    });
  }
  // Find the best icon for an app once, then remember it on the app:
  // the site's home-screen icon, then Chrome's own favicon, then Google's favicon service.
  const resolving = new Map();
  function resolveIcon(url) {
    if (resolving.has(url)) return resolving.get(url);
    const job = (async () => {
      let u;
      try { u = new URL(url); } catch { return { kind: 'none' }; }
      for (const name of ['apple-touch-icon.png', 'apple-touch-icon-precomposed.png']) {
        const src = `${u.origin}/${name}`;
        const img = await loadImg(src);
        if (img && img.naturalWidth >= 57 && Math.abs(img.naturalWidth - img.naturalHeight) <= 2) return { kind: 'touch', src };
      }
      const fav = favicon(url, 64);
      if (fav) {
        const img = await loadImg(fav);
        if (img && !(await isDefaultIcon(img))) return { kind: 'fav' };
      }
      const s2 = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(u.hostname)}&sz=128`;
      const img = await loadImg(s2);
      if (img && img.naturalWidth >= 32) return { kind: 'img', src: s2 };
      return { kind: 'none' };
    })();
    resolving.set(url, job);
    return job;
  }
  function paintTile(tile, app) {
    const ic = app.icon;
    tile.classList.remove('has-img', 'touch');
    tile.querySelectorAll('img').forEach((i) => i.remove());
    const src = !ic ? favicon(app.url, 64) : ic.kind === 'fav' ? favicon(app.url, 64) : ic.kind === 'none' ? '' : ic.src;
    if (!src) return;
    const img = el('img', { alt: '', src, draggable: 'false', referrerpolicy: 'no-referrer' });
    img.addEventListener('load', async () => {
      if (!ic && (await isDefaultIcon(img))) { img.remove(); return; }
      tile.classList.add('has-img');
      if (ic && ic.kind === 'touch') tile.classList.add('touch');
    });
    img.addEventListener('error', () => img.remove());
    tile.append(img);
  }
  function appIcon(app, { persist = true } = {}) {
    const tile = el('span', { class: 'tile' });
    tile.style.setProperty('--hue', hueOf(hostOf(app.url) || app.name || ''));
    tile.append(el('span', { class: 'letter', text: (app.name || '?').trim().charAt(0).toUpperCase() || '?' }));
    paintTile(tile, app);
    if (!app.icon && /^https?:/.test(app.url)) {
      resolveIcon(app.url).then((ic) => {
        if (persist && app.url) { app.icon = ic; save(); }
        paintTile(tile, { ...app, icon: ic });
      });
    }
    return tile;
  }

  /* ---------- popovers, menus, toast ---------- */
  const pop = { node: null, anchor: null, onClose: null };
  function openPop(anchor, content, { cls = '', label = '', onClose } = {}) {
    closePop();
    const node = el('div', { class: `pop glass ${cls}`, role: 'dialog', 'aria-label': label || undefined }, content);
    document.body.append(node);
    Object.assign(pop, { node, anchor, onClose });
    anchor.setAttribute('aria-expanded', 'true');
    placePop();
    return node;
  }
  function placePop() {
    const { node, anchor } = pop;
    if (!node) return;
    const r = anchor.getBoundingClientRect();
    const w = node.offsetWidth, h = node.offsetHeight;
    const left = Math.min(Math.max(12, r.left + r.width / 2 - w / 2), innerWidth - w - 12);
    let top = r.bottom + 10;
    if (top + h > innerHeight - 8) top = r.top - h - 10;
    node.style.left = `${left}px`;
    node.style.top = `${Math.max(8, top)}px`;
  }
  function closePop() {
    if (!pop.node) return;
    pop.node.remove();
    pop.anchor.setAttribute('aria-expanded', 'false');
    const done = pop.onClose;
    Object.assign(pop, { node: null, anchor: null, onClose: null });
    if (done) done();
  }
  const popOpenFor = (anchor) => pop.node && pop.anchor === anchor;
  document.addEventListener('pointerdown', (e) => {
    if (pop.node && !pop.node.contains(e.target) && !pop.anchor.contains(e.target)) closePop();
  }, true);

  // items: { label, icon, action, danger } | { label, choices: [[value, label]], swatch, get, set } | 'sep'
  function menuNode(items) {
    const box = el('div', { class: 'menu', role: 'menu' });
    for (const it of items) {
      if (it === 'sep') { box.append(el('div', { class: 'menu-sep', role: 'separator' })); continue; }
      if (it.choices) {
        const now = it.get();
        const seg = el('div', { class: `seg${it.swatch ? ' swatches' : ''}`, role: 'group', 'aria-label': it.label });
        for (const [v, l] of it.choices) {
          seg.append(el('button', {
            type: 'button', class: v === now ? 'on' : '', 'aria-pressed': String(v === now), 'aria-label': l, title: l,
            onclick: () => { it.set(v); closePop(); },
          }, it.swatch ? el('i', { class: `sw sw-${v}` }) : el('span', { text: l })));
        }
        box.append(el('div', { class: 'menu-row' }, [el('span', { class: 'menu-label', text: it.label }), seg]));
        continue;
      }
      box.append(el('button', {
        type: 'button', role: 'menuitem', class: `menu-item${it.danger ? ' danger' : ''}`,
        onclick: () => { closePop(); it.action(); },
      }, [it.icon ? icon(it.icon, 16) : el('span', { class: 'menu-gap' }), el('span', { text: it.label })]));
    }
    return box;
  }
  function openMenu(anchor, items) {
    if (popOpenFor(anchor)) return closePop();
    const node = openPop(anchor, menuNode(items), { cls: 'menu-pop', label: 'Options' });
    const first = $('button', node);
    if (first) first.focus({ preventScroll: true });
  }

  let toastTimer = 0;
  function toast(text, action) {
    const t = $('#toast');
    t.replaceChildren(el('span', { text }));
    if (action) t.append(el('button', { type: 'button', class: 'toast-btn', text: action.label, onclick: () => { t.hidden = true; action.run(); } }));
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, action ? 6000 : 3500);
  }

  /* ---------- add or edit an app ---------- */
  function openAddApp(anchor, { app, title = 'Add an app', saveLabel = 'Add', onSave }) {
    if (popOpenFor(anchor)) return closePop();
    let nameTouched = !!app;
    let timer = 0;
    const preview = el('span', { class: 'preview' });
    const link = el('input', { type: 'text', placeholder: 'Paste a link, like notion.so', 'aria-label': 'Link', value: app ? app.url : '', autocomplete: 'off', spellcheck: 'false' });
    const name = el('input', { type: 'text', placeholder: 'Name', 'aria-label': 'Name', value: app ? app.name : '', autocomplete: 'off', maxlength: 40 });
    const err = el('div', { class: 'form-err', role: 'alert' });
    const paint = () => {
      const url = normalizeUrl(link.value);
      if (!nameTouched) name.value = url ? nameFromUrl(url) : '';
      const same = app && app.url === url;
      preview.replaceChildren(appIcon({ name: name.value || '+', url: url || 'about:blank', icon: same ? app.icon : undefined }, { persist: false }));
    };
    link.addEventListener('input', () => { err.textContent = ''; clearTimeout(timer); timer = setTimeout(paint, 250); });
    name.addEventListener('input', () => { nameTouched = !!name.value; paint(); });
    const form = el('form', {
      class: 'app-form',
      onsubmit: (e) => {
        e.preventDefault();
        const url = normalizeUrl(link.value);
        if (!url) { err.textContent = 'That doesn’t look like a link.'; link.focus(); return; }
        const keepIcon = app && app.url === url && app.icon;
        onSave({ name: name.value.trim() || nameFromUrl(url), url, icon: keepIcon || undefined });
        closePop();
      },
    }, [
      el('div', { class: 'pop-title', text: title }),
      el('div', { class: 'app-form-row' }, [preview, el('div', { class: 'app-form-fields' }, [link, name])]),
      err,
      el('div', { class: 'pop-actions' }, [
        el('button', { type: 'button', class: 'btn ghost', text: 'Cancel', onclick: closePop }),
        el('button', { type: 'submit', class: 'btn', text: saveLabel }),
      ]),
    ]);
    paint();
    openPop(anchor, form, { cls: 'app-pop', label: title });
    link.focus();
  }

  /* ---------- accent ---------- */
  function applyAccent(i) {
    state.accent = i;
    paintAccent();
    renderSky();
  }
  // The accent in use: taken from the wallpaper when "Match the wallpaper" is on, else the chosen swatch.
  const accentPair = () => (A.looks && A.looks.accent()) || ACCENTS[state.accent].slice(1);
  function paintAccent() {
    const [a, b] = accentPair();
    const auto = !!(A.looks && A.looks.get().accentAuto);
    document.documentElement.style.setProperty('--accent', a);
    document.documentElement.style.setProperty('--accent2', b);
    $$('.swatch').forEach((s, k) => s.setAttribute('aria-pressed', String(s.dataset.auto ? auto : !auto && k === state.accent)));
  }
  const isAnim = (id) => id === 'aurora' || id === 'stars';
  function buildAccents() {
    const box = $('#accents');
    ACCENTS.forEach(([name, c], i) => {
      const b = el('button', { class: 'swatch', type: 'button', 'aria-label': `${name} accent`, title: name, 'aria-pressed': 'false', onclick: () => { if (A.looks) A.looks.set({ accentAuto: false }); applyAccent(i); store.set('sync', { accent: i }); } }, el('i'));
      b.style.setProperty('--c', c);
      box.append(b);
    });
  }

  /* ---------- clock ---------- */
  function greeting(h) {
    if (h < 5) return 'Good night';
    if (h < 12) return 'Good morning';
    if (h < 18) return 'Good afternoon';
    return 'Good evening';
  }
  function renderClock() {
    const now = new Date();
    $('#clock').textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/i, '');
    $('#date').textContent = `${now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })} · ${greeting(now.getHours())}`;
  }

  /* ---------- sky: the arc of light ---------- */
  function sunWindow(now) {
    if (state.loc) {
      const t = sunTimes(now, state.loc.lat, state.loc.lon);
      if (t) return { rise: t.rise, set: t.set, real: true };
    }
    const at = (h, m) => { const d = new Date(now); d.setHours(h, m, 0, 0); return d; };
    return { rise: at(6, 30), set: at(18, 30), real: false };
  }
  const quad = (p0, p1, p2) => (t) => [
    (1 - t) ** 2 * p0[0] + 2 * t * (1 - t) * p1[0] + t * t * p2[0],
    (1 - t) ** 2 * p0[1] + 2 * t * (1 - t) * p1[1] + t * t * p2[1],
  ];
  // Fixed times of day for people who want the scene to stay put.
  const TIME_PRESETS = { day: { isDay: true, t: 0.42 }, dusk: { isDay: true, t: 0.975 }, night: { isDay: false, t: 0.45 } };
  function sunState(now) {
    const sun = sunWindow(now);
    const preset = state.scene !== 'glow' && TIME_PRESETS[state.sceneTime];
    if (preset) return { ...preset, sun, preset: true };
    if (now >= sun.rise && now < sun.set) return { isDay: true, t: (now - sun.rise) / (sun.set - sun.rise), sun };
    const DAY = 86400000;
    const lastSet = now < sun.rise ? new Date(sun.set - DAY) : sun.set;
    const nextRise = now < sun.rise ? sun.rise : new Date(+sun.rise + DAY);
    return { isDay: false, t: Math.min(1, Math.max(0, (now - lastSet) / (nextRise - lastSet))), sun, nextRise };
  }
  function renderSky() {
    const sky = $('#sky');
    const w = window.innerWidth, h = window.innerHeight;
    const accent = accentPair()[0];
    const st = sunState(new Date());
    const { sun, isDay } = st;
    const photo = photoFor(st);
    const anim = !photo && isAnim(state.scene);
    const scened = !photo && !anim && state.scene !== 'glow' && A.scene && A.scene.SCENES[state.scene];
    document.body.classList.toggle('photo', !!photo);
    document.body.classList.toggle('no-arc', !state.sunArc);
    sky.setAttribute('viewBox', `0 0 ${w} ${h}`);
    sky.replaceChildren();
    document.body.classList.toggle('scened', !!(scened || photo || anim));
    let lx, ly;

    // The path of the sun: an arc over the top of the page that stays above the date and the clock.
    // The light sits where the sun is now; at night a moon takes the same path.
    {
      const d = $('#date').getBoundingClientRect(), c = $('#clock').getBoundingClientRect();
      const ends = Math.min(h - 40, c.top + c.height * 0.35); // the legs come down beside the clock
      const apex = Math.max(34, d.top - 64);
      // About as wide as the clock plus room either side, so the widgets at the edges don't hide the light.
      const half = Math.min(w / 2 - 48, Math.max(260, c.width / 2 + 130));
      const x0 = w / 2 - half, x2 = w / 2 + half;
      const p0 = [x0, ends], p1 = [w / 2, 2 * apex - ends], p2 = [x2, ends];
      [lx, ly] = quad(p0, p1, p2)(st.t);
      sky.append(svg('path', { d: `M${p0[0]} ${p0[1]} Q${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]}`, fill: 'none', stroke: scened || photo ? 'rgba(255,255,255,.34)' : 'rgba(255,255,255,.2)', 'stroke-width': 1.5, 'stroke-dasharray': isDay ? '3 8' : '2 8' }));
      if (isDay) {
        const warm = st.t < 0.12 || st.t > 0.88;
        const glow = scened || photo ? (warm ? '#ffb45e' : '#ffe2a8') : accent;
        sky.append(
          svg('circle', { cx: lx, cy: ly, r: 30, fill: glow, opacity: 0.25 }),
          svg('circle', { cx: lx, cy: ly, r: 10, fill: scened || photo ? '#fff1d6' : accent }),
          svg('circle', { cx: lx, cy: ly, r: 4, fill: '#fff' }),
        );
      } else {
        sky.append(
          svg('circle', { cx: lx, cy: ly, r: 30, fill: '#dfe6ff', opacity: 0.14 }),
          svg('circle', { cx: lx, cy: ly, r: 10, fill: '#eef2ff' }),
          svg('circle', { cx: lx + 4, cy: ly - 3, r: 8.5, fill: 'rgba(10,16,40,.55)' }),
        );
      }
      if (sun.real && !st.preset && isDay) {
        sky.append(
          svg('text', { x: p0[0], y: ends + 22 }, fmtTime(sun.rise)),
          svg('text', { x: p2[0], y: ends + 22, 'text-anchor': 'end' }, fmtTime(sun.set)),
        );
      } else if (sun.real && !st.preset && st.nextRise) {
        sky.append(svg('text', { x: p2[0], y: ends + 22, 'text-anchor': 'end' }, `Sunrise ${fmtTime(st.nextRise)}`));
      }
    }
    document.documentElement.style.setProperty('--glow-x', `${(lx / w) * 100}%`);
    document.documentElement.style.setProperty('--glow-y', `${(ly / h) * 100}%`);

    // e: how high the sun is, 1 at noon, 0 at sunrise and sunset, -1 in the middle of the night.
    const e = (isDay ? 1 : -1) * Math.sin(Math.PI * st.t);
    const morning = isDay ? st.t < 0.5 : st.t > 0.5;
    const back = $('#scene-back'), front = $('#scene-front');
    showPhoto(photo);
    if (photo) {
      back.replaceChildren();
      front.replaceChildren();
      document.body.classList.toggle('night', !!photo.night);
    } else if (scened) {
      const c = $('#clock').getBoundingClientRect();
      const crest = c.top + c.height * 0.71; // across the bottom of the digits
      A.scene.draw(back, front, state.scene, { w, h, horizon: crest - Math.max(30, h * 0.05), crest, e, morning, sunX: lx, sunY: ly });
      const L = A.scene.light(e, morning);
      document.body.classList.toggle('night', L.day < 0.3);
    } else {
      back.replaceChildren();
      front.replaceChildren();
      document.body.classList.toggle('night', anim || !isDay);
    }
    state.sunE = e;
    state.morning = morning;
    if (A.looks) A.looks.onScene({ photo, anim: anim ? state.scene : null, scened: scened ? state.scene : null, st, e, morning });
  }

  /* ---------- photo backgrounds ---------- */
  // edge: where the foreground's top edge crosses the middle of the photo, as a share of its height.
  // The photo is placed so that edge runs across the bottom of the clock's digits.
  const PHOTOS = {
    dusk: { name: 'Dusk', edge: 0.531 },
    peaks: { name: 'Peaks', edge: 0.47, night: true },
    glen: { name: 'Glen', edge: 0.54, shade: 0.24 },
    mist: { name: 'Mist', edge: 0.433, shade: 0.4 },
  };
  const PHOTO_ORDER = ['dusk', 'peaks', 'glen', 'mist'];
  const isPhotoScene = (id) => typeof id === 'string' && /^photo:(auto|own|dusk|peaks|glen|mist)$/.test(id);
  const photoFile = (id, kind = '') => `photos/${id}${kind}.${kind === '-fg' ? 'webp' : 'jpg'}`;
  // Through the day: Mist at dawn, Glen by day, Dusk in the evening, Peaks at night.
  function autoPhoto(st) {
    if (!st.isDay) return 'peaks';
    return st.t < 0.18 ? 'mist' : st.t > 0.8 ? 'dusk' : 'glen';
  }
  function photoFor(st) {
    if (!isPhotoScene(state.scene)) return null;
    const pick = state.scene.slice(6);
    if (pick === 'own') {
      if (!own.url) return null;
      return { key: 'own', bg: own.url, fg: null, shade: 0.2 };
    }
    const id = pick === 'auto' ? autoPhoto(st) : pick;
    return { key: id, bg: photoFile(id), fg: state.clockBehind ? photoFile(id, '-fg') : null, edge: PHOTOS[id].edge, night: PHOTOS[id].night, shade: PHOTOS[id].shade || 0.12 };
  }

  // Your own photo lives in this browser's IndexedDB, not in synced storage.
  const own = { url: '', loaded: false };
  function idb(mode, fn) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('aurora', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('photos');
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const tx = open.result.transaction('photos', mode);
        const req = fn(tx.objectStore('photos'));
        tx.oncomplete = () => { open.result.close(); resolve(req && req.result); };
        tx.onerror = () => { open.result.close(); reject(tx.error); };
      };
    });
  }
  async function loadOwnPhoto() {
    try {
      const blob = await idb('readonly', (os) => os.get('own'));
      if (own.url) URL.revokeObjectURL(own.url);
      own.url = blob instanceof Blob ? URL.createObjectURL(blob) : '';
    } catch { own.url = ''; }
    own.loaded = true;
  }
  async function chooseOwnPhoto(file) {
    if (!file || !/^image\//.test(file.type)) return toast('That file is not a photo.');
    try {
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, 2560 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * k);
      c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.88));
      await idb('readwrite', (os) => os.put(blob, 'own'));
      await loadOwnPhoto();
      store.set('local', { ownPhotoAt: Date.now() });
      setScene('photo:own');
    } catch {
      toast('Could not open that photo.');
    }
  }

  // Cover the window, and line the foreground's edge up with the clock when it can.
  function placePhoto(img, iw, ih, edge) {
    const w = innerWidth, h = innerHeight;
    const pad = state.photoBlur * 2; // blurred edges would show the page behind them
    const W0 = w + pad * 2, H0 = h + pad * 2;
    let H = Math.max(H0, W0 * ih / iw);
    let top;
    if (edge) {
      const c = $('#clock').getBoundingClientRect();
      const crest = c.top + c.height * 0.71 + pad;
      H = Math.max(H, crest / edge, (H0 - crest) / (1 - edge));
      top = crest - edge * H;
    } else top = (H0 - H) / 2;
    const W = H * iw / ih;
    Object.assign(img.style, { width: `${W}px`, height: `${H}px`, left: `${(W0 - W) / 2 - pad}px`, top: `${top - pad}px` });
  }
  let shown = null;
  function showPhoto(p) {
    const wrap = $('#photo'), bg = wrap.querySelector('img'), fg = $('#photo-fg');
    wrap.hidden = !p;
    fg.hidden = !p || !p.fg;
    document.documentElement.style.setProperty('--ph-dim', String(1 - state.photoDim));
    document.documentElement.style.setProperty('--ph-blur', `${state.photoBlur}px`);
    if (!p) { shown = null; return; }
    wrap.style.setProperty('--ph-shade', String(p.shade));
    const sig = `${p.bg}|${p.fg}`;
    const layout = () => {
      if (!bg.naturalWidth) return;
      const edge = p.fg ? p.edge : 0;
      placePhoto(bg, bg.naturalWidth, bg.naturalHeight, edge);
      if (p.fg) placePhoto(fg, bg.naturalWidth, bg.naturalHeight, edge);
    };
    if (shown !== sig) {
      shown = sig;
      bg.classList.remove('ready');
      fg.classList.remove('ready');
      let waiting = p.fg ? 2 : 1;
      const done = () => { if (--waiting === 0 && shown === sig) { layout(); bg.classList.add('ready'); if (p.fg) fg.classList.add('ready'); } };
      bg.onload = done; bg.onerror = done;
      fg.onload = done; fg.onerror = done;
      bg.src = p.bg;
      if (p.fg) fg.src = p.fg; else fg.removeAttribute('src');
    } else layout();
  }

  /* ---------- background picker ---------- */
  const TIMES = [['auto', 'Follow the sun'], ['day', 'Day'], ['dusk', 'Sunset'], ['night', 'Night']];
  function setScene(scene, time) {
    const wasPhoto = document.body.classList.contains('photo');
    if (scene) state.scene = scene;
    if (time) state.sceneTime = time;
    store.set('sync', { scene: state.scene, sceneTime: state.sceneTime });
    renderSky();
    // The clock is bigger over a photo, so the widgets may need to move.
    if (wasPhoto !== document.body.classList.contains('photo')) renderBoard();
    if (popOpenFor($('#scene-btn'))) fillScenePicker(pop.node);
  }
  function setPhotoOpt(patch, save = true) {
    Object.assign(state, patch);
    if (save) store.set('sync', { photoDim: state.photoDim, photoBlur: state.photoBlur, clockBehind: state.clockBehind, sunArc: state.sunArc, glassDepth: state.glassDepth, dockShelf: state.dockShelf });
    bodyOpts();
    depthKick();
    dockReset();
    renderSky();
  }
  function fillScenePicker(node) {
    const st = sunState(new Date());
    const e = (st.isDay ? 1 : -1) * Math.sin(Math.PI * st.t);
    const morning = st.isDay ? st.t < 0.5 : st.t > 0.5;
    const W = 132, H = 78;
    const opt = (id, thumb, label, onclick) => el('button', {
      type: 'button', class: 'scene-opt', 'aria-pressed': String(state.scene === id), onclick: onclick || (() => setScene(id)),
    }, [thumb, el('span', { text: label })]);
    const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: (ev) => chooseOwnPhoto(ev.target.files[0]) });
    const photoThumb = (src) => el('span', { class: 'thumb photo-thumb', style: `background-image:url(${src})` });
    const photos = [
      ...PHOTO_ORDER.map((id) => opt(`photo:${id}`, photoThumb(photoFile(id, '-thumb')), PHOTOS[id].name)),
      opt('photo:auto', el('span', { class: 'thumb auto-thumb' }, ['mist', 'glen', 'dusk', 'peaks'].map((id) => el('span', { style: `background-image:url(${photoFile(id, '-thumb')})` }))), 'Through the day'),
      own.url
        ? opt('photo:own', photoThumb(own.url), 'Your photo')
        : opt('photo:own', el('span', { class: 'thumb own-thumb' }, [
          (() => { const i = svg('svg', { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' }); i.append(svg('path', { d: 'M12 16V5M7.5 9.5L12 5l4.5 4.5M5 19.5h14' })); return i; })(),
          el('span', { text: 'Choose a photo' }),
        ]), 'Your photo', () => file.click()),
    ];
    const drawn = [...A.scene.ORDER, 'glow'].map((id) => {
      const thumb = id === 'glow' ? el('span', { class: 'thumb glow-thumb' }) : svg('svg', { class: 'thumb', width: W, height: H, 'aria-hidden': 'true' });
      if (id !== 'glow') A.scene.draw(thumb, null, id, { w: W, h: H, horizon: H * 0.5, crest: H * 0.6, e, morning, sunX: W * 0.7, sunY: H * 0.3, stars: true });
      return opt(id, thumb, id === 'glow' ? 'Glow' : A.scene.SCENES[id].name);
    });
    const isPhoto = isPhotoScene(state.scene);
    const isOwn = state.scene === 'photo:own';
    const range = (label, key, max, step, fmt) => {
      const out = el('output', { text: fmt(state[key]) });
      const input = el('input', {
        type: 'range', min: 0, max, step, value: String(state[key]), 'aria-label': label,
        oninput: (ev) => { out.textContent = fmt(+ev.target.value); setPhotoOpt({ [key]: +ev.target.value }, false); },
        onchange: (ev) => setPhotoOpt({ [key]: +ev.target.value }),
      });
      return el('label', { class: 'range-row' }, [el('span', { text: label }), input, out]);
    };
    const times = el('div', { class: 'seg', role: 'group', 'aria-label': 'Time of day' }, TIMES.map(([v, l]) => el('button', {
      type: 'button', class: state.sceneTime === v ? 'on' : '', 'aria-pressed': String(state.sceneTime === v), text: l,
      onclick: () => setScene(null, v),
    })));
    const behind = el('button', {
      type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(state.clockBehind && !isOwn), 'aria-label': 'Clock behind the landscape', disabled: isOwn,
      onclick: () => { setPhotoOpt({ clockBehind: !state.clockBehind }); fillScenePicker(node); },
    });
    const hint = state.scene === 'glow' ? 'Glow is the plain Aurora background.'
      : isOwn ? 'Your photo stays in this browser. The clock sits on top of it, because only the built-in photos come with a cut-out of their foreground.'
      : state.scene === 'photo:auto' ? 'Mist at dawn, Glen by day, Dusk in the evening and Peaks at night.'
      : isAnim(state.scene) ? 'Moving backgrounds stay still if your computer is set to reduce motion.'
      : isPhoto ? 'Photos from BetterTab, MIT licence.'
      : 'The sky and the land follow the real sun. Use your location in the Weather widget for exact sunrise and sunset.';
    node.replaceChildren(
      el('div', { class: 'pop-title', text: 'Background' }),
      el('div', { class: 'scene-sec', text: 'Photos' }),
      el('div', { class: 'scenes' }, photos),
      file,
      ...(isOwn ? [el('div', { class: 'menu-row' }, [el('span'), el('button', { type: 'button', class: 'link-btn', text: 'Choose another photo', onclick: () => file.click() })])] : []),
      ...(isPhoto ? [
        el('div', { class: 'menu-row' }, [
          el('span', { class: 'menu-text' }, [el('span', { class: 'menu-label', text: 'Clock behind the landscape' }), el('small', { text: isOwn ? 'Built-in photos only' : 'The land covers the bottom of the time' })]),
          behind,
        ]),
        range('Dim', 'photoDim', 0.6, 0.05, (v) => `${Math.round(v * 100)}%`),
        range('Blur', 'photoBlur', 20, 1, (v) => `${v}px`),
      ] : []),
      el('div', { class: 'scene-sec', text: 'Drawn scenes' }),
      el('div', { class: 'scenes' }, drawn),
      el('div', { class: 'scene-sec', text: 'Moving' }),
      el('div', { class: 'scenes' }, [
        opt('aurora', el('span', { class: 'thumb aurora-thumb' }), 'Aurora drift'),
        opt('stars', el('span', { class: 'thumb stars-thumb' }), 'Starfield'),
      ]),
      ...(!isPhoto || state.scene === 'photo:auto' ? [el('div', { class: 'menu-row' }, [el('span', { class: 'menu-label', text: 'Time of day' }), times])] : []),
      el('div', { class: 'menu-row' }, [
        el('span', { class: 'menu-text' }, [el('span', { class: 'menu-label', text: 'Path of the sun' }), el('small', { text: 'A light above the clock that moves with the time of day' })]),
        el('button', {
          type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(state.sunArc), 'aria-label': 'Path of the sun',
          onclick: () => { setPhotoOpt({ sunArc: !state.sunArc }); fillScenePicker(node); },
        }),
      ]),
      el('div', { class: 'menu-row' }, [
        el('span', { class: 'menu-text' }, [el('span', { class: 'menu-label', text: 'Glass depth' }), el('small', { text: 'Widgets lean toward your mouse and catch the light' })]),
        el('button', {
          type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(state.glassDepth), 'aria-label': 'Glass depth',
          onclick: () => { setPhotoOpt({ glassDepth: !state.glassDepth }); fillScenePicker(node); },
        }),
      ]),
      el('div', { class: 'menu-row' }, [
        el('span', { class: 'menu-text' }, [el('span', { class: 'menu-label', text: 'Glass shelf dock' }), el('small', { text: 'Apps sit on a glass shelf and grow as your mouse passes' })]),
        el('button', {
          type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(state.dockShelf), 'aria-label': 'Glass shelf dock',
          onclick: () => { setPhotoOpt({ dockShelf: !state.dockShelf }); fillScenePicker(node); },
        }),
      ]),
      el('div', { class: 'pop-hint', text: hint }),
    );
    const on = node.querySelector('.scene-opt[aria-pressed="true"]');
    if (on && !node.contains(document.activeElement)) on.focus({ preventScroll: true });
  }
  function openScenePicker(btn) {
    if (popOpenFor(btn)) return closePop();
    const node = openPop(btn, [], { cls: 'scene-pop', label: 'Background' });
    fillScenePicker(node);
    placePop();
  }

  /* ---------- weather (shared by the sky and the weather widget) ---------- */
  const useFahrenheit = /-(US|LR|MM)$/i.test(navigator.language);
  function describeWeather(code) {
    if (code === 0) return 'Clear';
    if (code <= 2) return 'Partly cloudy';
    if (code === 3) return 'Cloudy';
    if (code <= 48) return 'Fog';
    if (code <= 57) return 'Drizzle';
    if (code <= 67) return 'Rain';
    if (code <= 77) return 'Snow';
    if (code <= 82) return 'Showers';
    if (code <= 86) return 'Snow showers';
    return 'Thunderstorm';
  }
  function weatherIcon(code, isDay = true, size = 24) {
    let p = ICON.storm;
    if (code === 0) p = isDay ? ICON.sun : ICON.moon;
    else if (code <= 2) p = isDay ? ICON.partly : ICON.cloud;
    else if (code === 3) p = ICON.cloud;
    else if (code <= 48) p = ICON.fog;
    else if (code <= 67 || (code >= 80 && code <= 82)) p = ICON.rain;
    else if (code <= 86) p = ICON.snow;
    return icon(p, size);
  }
  const weather = {
    loading: false, failed: false, askingCity: false,
    get loc() { return state.loc; },
    get data() { return state.weather && state.weather.current ? state.weather : null; },
    unit: useFahrenheit ? '°F' : '°C',
    async refresh(force) {
      if (!state.loc || this.loading) return;
      if (!force && this.data && Date.now() - state.weather.at < WEATHER_MAX_AGE) return;
      this.loading = true;
      try {
        const { lat, lon } = state.loc;
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}`
          + '&current=temperature_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min'
          + `&forecast_days=6&timezone=auto&temperature_unit=${useFahrenheit ? 'fahrenheit' : 'celsius'}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`weather ${res.status}`);
        const j = await res.json();
        state.weather = {
          at: Date.now(),
          current: { temp: Math.round(j.current.temperature_2m), code: j.current.weather_code, isDay: !!j.current.is_day },
          daily: j.daily.time.map((date, i) => ({
            date, code: j.daily.weather_code[i], max: Math.round(j.daily.temperature_2m_max[i]), min: Math.round(j.daily.temperature_2m_min[i]),
          })),
        };
        this.failed = false;
        store.set('local', { weather: state.weather });
      } catch (err) {
        console.warn('Aurora: weather unavailable', err);
        this.failed = true;
      }
      this.loading = false;
      for (const t of ['weather', 'sun', 'air', 'hourly', 'moon']) refreshType(t);
    },
    locate() {
      if (!navigator.geolocation) { this.askingCity = true; refreshType('weather'); return; }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          state.loc = { lat: pos.coords.latitude, lon: pos.coords.longitude, name: '' };
          this.askingCity = false;
          store.set('local', { loc: state.loc });
          renderSky();
          this.refresh(true);
        },
        (err) => {
          console.warn('Aurora: location unavailable', err.message);
          this.askingCity = true;
          refreshType('weather');
          const input = $('.w-weather input');
          if (input) input.focus();
        },
        { maximumAge: 3600000, timeout: 10000 },
      );
    },
    // Fallback when the device can't share a location: look the city up instead.
    async setCity(name) {
      const hit = await geocode(name);
      if (!hit) return false;
      state.loc = { lat: hit.latitude, lon: hit.longitude, name: hit.name };
      this.askingCity = false;
      store.set('local', { loc: state.loc });
      renderSky();
      await this.refresh(true);
      return true;
    },
  };
  async function geocode(name) {
    try {
      const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(name)}`);
      return (res.ok && ((await res.json()).results || [])[0]) || null;
    } catch (err) {
      console.warn('Aurora: city lookup failed', err);
      return null;
    }
  }

  /* ---------- modes ---------- */
  const MODES = [['home', 'Home', 'home'], ['work', 'Work', 'work']];
  function renderModes() {
    $('#modes').replaceChildren(...MODES.map(([id, label, ic]) => el('button', {
      type: 'button', class: id === state.data.current ? 'on' : '', 'aria-pressed': String(id === state.data.current),
      onclick: () => switchMode(id),
    }, [icon(ICON[ic], 15), el('span', { text: label })])));
  }
  function switchMode(id) {
    if (state.data.current === id) return;
    closePop();
    state.data.current = id;
    save();
    renderModes();
    renderDock();
    renderBoard();
  }

  /* ---------- search: apps first, then the web ---------- */
  function setSearchMode(mode) {
    state.search = mode;
    $$('.modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
    const q = $('#q');
    q.placeholder = mode === 'ask' ? 'Ask anything' : 'Search apps and the web';
    q.setAttribute('aria-label', mode === 'ask' ? 'Ask anything' : 'Search your apps and the web');
    updateSuggest();
    q.focus();
  }
  // Widgets on a mode's board, with the ones inside stacks.
  const allWidgets = (m) => m.widgets.flatMap((w) => (w.type === 'stack' ? (w.data.items || []) : [w]));
  function allApps() {
    const m = cur();
    const seen = new Set();
    const out = [];
    for (const app of [...m.apps, ...allWidgets(m).filter((w) => w.type === 'folder').flatMap((w) => w.data.apps || [])]) {
      if (seen.has(app.url)) continue;
      seen.add(app.url);
      out.push(app);
    }
    return out;
  }
  function updateSuggest() {
    const q = $('#q'), box = $('#suggest');
    const text = q.value.trim().toLowerCase();
    state.sugg = [];
    if (text && state.search === 'search') {
      const score = (a) => (a.name.toLowerCase().startsWith(text) ? 0 : hostOf(a.url).startsWith(text) ? 1 : 2);
      state.sugg = allApps()
        .filter((a) => a.name.toLowerCase().includes(text) || hostOf(a.url).includes(text))
        .sort((a, b) => score(a) - score(b))
        .slice(0, 5);
    }
    state.sel = state.sugg.length && state.sugg[0].name.toLowerCase().startsWith(text) ? 0 : -1;
    box.replaceChildren(...state.sugg.map((app, i) => el('div', {
      class: 'sugg', role: 'option', id: `sugg-${i}`, 'aria-selected': String(i === state.sel),
      onpointerdown: (e) => { e.preventDefault(); location.href = app.url; },
    }, [appIcon(app), el('span', { class: 'sugg-name', text: app.name }), el('span', { class: 'sugg-host', text: hostOf(app.url) }), el('span', { class: 'sugg-hint', text: 'Open' })])));
    if (state.sugg.length) box.append(el('div', { class: 'sugg-foot', text: 'Enter opens the highlighted app · ↑ ↓ to choose' }));
    box.hidden = !state.sugg.length;
    q.setAttribute('aria-expanded', String(!!state.sugg.length));
    if (state.sel >= 0) q.setAttribute('aria-activedescendant', `sugg-${state.sel}`);
    else q.removeAttribute('aria-activedescendant');
  }
  function moveSel(step) {
    if (!state.sugg.length) return;
    const n = state.sugg.length;
    state.sel = state.sel < 0 ? (step > 0 ? 0 : n - 1) : (state.sel + step + n + 1) % (n + 1) - 1;
    $$('.sugg').forEach((o, i) => o.setAttribute('aria-selected', String(i === state.sel)));
    if (state.sel >= 0) $('#q').setAttribute('aria-activedescendant', `sugg-${state.sel}`);
    else $('#q').removeAttribute('aria-activedescendant');
  }
  function submitSearch(e) {
    e.preventDefault();
    const text = $('#q').value.trim();
    if (state.sel >= 0 && state.sugg[state.sel]) { location.href = state.sugg[state.sel].url; return; }
    if (!text) return;
    if (state.search === 'ask') {
      location.href = ASK_URL.replace('%s', encodeURIComponent(text));
    } else if (looksLikeUrl(text)) {
      location.href = normalizeUrl(text) || text;
    } else if (api.search) {
      api.search.query({ text, disposition: 'CURRENT_TAB' });
    }
  }

  /* ---------- voice search ---------- */
  // Speech goes to Chrome's own speech service; the words land in the search bar and wait for Enter.
  const voice = { rec: null, on: false, before: '', heard: '', noteTimer: 0 };
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  const voiceWorks = () => !!SpeechRec && location.protocol === 'chrome-extension:';
  function syncSearchButtons() {
    const has = !!$('#q').value.trim();
    $('#search').classList.toggle('has-text', has);
    $('#go').hidden = !has || voice.on;
  }
  function voiceNote(text, button) {
    const n = $('#voice-note');
    clearTimeout(voice.noteTimer);
    if (!text) { n.hidden = true; n.replaceChildren(); return; }
    n.replaceChildren(el('span', { text }), button ? el('button', { type: 'button', text: button[0], onclick: button[1] }) : null);
    n.hidden = false;
    if (!button) voice.noteTimer = setTimeout(() => voiceNote(''), 4000);
  }
  function setListening(on) {
    voice.on = on;
    const q = $('#q'), mic = $('#mic');
    $('#search').classList.toggle('listening', on);
    mic.setAttribute('aria-pressed', String(on));
    mic.setAttribute('aria-label', on ? 'Stop listening' : 'Speak your search');
    mic.title = on ? 'Stop' : 'Speak';
    q.placeholder = on ? 'Listening…' : state.search === 'ask' ? 'Ask anything' : 'Search apps and the web';
    if (on) { $('#suggest').hidden = true; q.setAttribute('aria-expanded', 'false'); }
    syncSearchButtons();
  }
  function stopVoice() { if (voice.rec) voice.rec.stop(); }
  function startVoice() {
    if (voice.on) { stopVoice(); return; }
    voiceNote('');
    const q = $('#q');
    const rec = new SpeechRec();
    rec.lang = navigator.language || 'en-US';
    rec.interimResults = true;
    rec.continuous = false;
    rec.maxAlternatives = 1;
    voice.before = q.value.trim();
    voice.heard = '';
    rec.onresult = (e) => {
      let text = '';
      for (const r of e.results) text += r[0].transcript;
      voice.heard = text.trim();
      q.value = [voice.before, voice.heard].filter(Boolean).join(' ');
      syncSearchButtons();
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        voiceNote('Aurora needs your OK to use the microphone.', ['Allow', () => { voiceNote(''); allowMic(); }]);
      } else if (e.error === 'no-speech') voiceNote('Didn’t catch that. Try again.');
      else if (e.error === 'audio-capture') voiceNote('No microphone found.');
      else if (e.error === 'network') voiceNote('Voice search needs an internet connection.');
      else if (e.error !== 'aborted') voiceNote('Voice search stopped. Try again.');
    };
    rec.onend = () => {
      voice.rec = null;
      setListening(false);
      q.focus();
      q.setSelectionRange(q.value.length, q.value.length);
      updateSuggest();
    };
    voice.rec = rec;
    try { rec.start(); setListening(true); } catch { voice.rec = null; voiceNote('Voice search stopped. Try again.'); }
  }
  // A new tab page can't always show Chrome's permission prompt, so ask from a normal tab once.
  function allowMic() {
    const url = api.runtime && api.runtime.getURL ? api.runtime.getURL('mic.html') : 'mic.html';
    if (api.tabs && api.tabs.create) api.tabs.create({ url }); else window.open(url, '_blank');
  }

  /* ---------- recently closed and now playing ---------- */
  async function recentlyClosed() {
    if (!api.sessions) return [];
    const sessions = await api.sessions.getRecentlyClosed({ maxResults: 10 });
    return sessions
      .map((s) => {
        const tab = s.tab || (s.window && s.window.tabs && s.window.tabs[0]);
        const id = s.tab ? s.tab.sessionId : s.window && s.window.sessionId;
        return tab && id && /^https?:/.test(tab.url || '') ? { id, title: tab.title || tab.url, url: tab.url } : null;
      })
      .filter(Boolean);
  }
  function bars() {
    const b = el('span', { class: 'bars', 'aria-hidden': 'true' });
    [8, 14, 10].forEach((h) => { const i = el('i'); i.style.height = `${h}px`; b.append(i); });
    return b;
  }
  function renderChips() {
    const chips = [];
    if (state.playing) {
      const p = state.playing;
      chips.push(el('button', {
        class: 'chip playing', type: 'button', title: 'Go to the tab that is playing',
        onclick: () => { api.tabs.update(p.id, { active: true }); if (api.windows) api.windows.update(p.windowId, { focused: true }); },
      }, [bars(), el('span', { text: p.title })]));
    }
    for (const c of state.closed.slice(0, state.playing ? 2 : 3)) {
      chips.push(el('button', { class: 'chip', type: 'button', title: c.url, onclick: () => api.sessions.restore(c.id) }, [
        el('img', { src: favicon(c.url, 32), alt: '' }),
        el('span', { text: `Resume: ${c.title}` }),
      ]));
    }
    $('#chips').replaceChildren(...chips);
  }

  /* ---------- dock ---------- */
  let dragApp = null;
  function dockMenu(anchor, app) {
    const m = cur();
    openMenu(anchor, [
      { label: 'Open in new tab', icon: ICON.open, action: () => (api.tabs && api.tabs.create ? api.tabs.create({ url: app.url }) : window.open(app.url, '_blank', 'noopener')) },
      { label: 'Edit', icon: ICON.pencil, action: () => openAddApp(anchor, { app, title: 'Edit app', saveLabel: 'Save', onSave: (v) => { Object.assign(app, v); save(); renderDock(); } }) },
      ...allWidgets(m).filter((w) => w.type === 'folder').map((w) => ({
        label: `Move to ${w.data.title || 'Apps'}`, icon: ICON.folder,
        action: () => { m.apps = m.apps.filter((a) => a !== app); w.data.apps.push(app); save(); renderDock(); fillWidget(w); },
      })),
      'sep',
      { label: 'Remove from dock', icon: ICON.trash, danger: true, action: () => removeApp(app) },
    ]);
  }
  function removeApp(app) {
    const m = cur();
    const i = m.apps.indexOf(app);
    if (i < 0) return;
    m.apps.splice(i, 1);
    save();
    renderDock();
    toast(`${app.name} removed`, { label: 'Undo', run: () => { m.apps.splice(i, 0, app); save(); renderDock(); } });
  }
  function renderDock() {
    const dock = $('#dock');
    const m = cur();
    const items = m.apps.map((app) => {
      const open = state.openHosts.has(hostOf(app.url));
      const a = el('a', {
        class: `dock-item${open ? ' is-open' : ''}`, href: app.url, draggable: 'true', 'data-id': app.id,
        'aria-label': `${app.name}${open ? ', open in a tab' : ''}`,
      }, [appIcon(app), el('span', { class: 'dock-name', text: app.name, 'aria-hidden': 'true' }), el('span', { class: 'open-dot' })]);
      if (A.looks) A.looks.liveTile(a, app);
      a.addEventListener('contextmenu', (e) => { e.preventDefault(); dockMenu(a, app); });
      a.addEventListener('dragstart', (e) => {
        dragApp = { app, node: a };
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('application/x-aurora-app', app.id);
        e.dataTransfer.setData('text/uri-list', app.url);
        requestAnimationFrame(() => a.classList.add('dragging'));
      });
      a.addEventListener('dragend', () => {
        dragApp = null;
        const order = $$('.dock-item[data-id]', dock).map((n) => n.dataset.id);
        m.apps.sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id));
        save();
        renderDock();
      });
      a.addEventListener('dragover', (e) => {
        if (!dragApp || dragApp.node === a) return;
        e.preventDefault();
        const r = a.getBoundingClientRect();
        dock.insertBefore(dragApp.node, e.clientX > r.left + r.width / 2 ? a.nextSibling : a);
      });
      a.addEventListener('drop', (e) => e.preventDefault());
      return a;
    });

    const tools = A.looks ? A.looks.dockTools() : [];
    if (state.closed.length) {
      const last = state.closed[0];
      tools.push(el('button', {
        class: 'dock-item', type: 'button', title: `Reopen: ${last.title}`,
        'aria-label': `Reopen closed tab: ${last.title}. ${state.closed.length} recently closed.`,
        onclick: () => api.sessions.restore(last.id),
      }, [el('span', { class: 'badge', text: String(state.closed.length) }), el('span', { class: 'tile glassy' }, icon(ICON.history, 26)), el('span', { class: 'open-dot' })]));
    }
    const add = el('button', { class: 'dock-item', type: 'button', title: 'Add an app', 'aria-label': 'Add an app', 'aria-haspopup': 'dialog' }, [
      el('span', { class: 'tile glassy' }, icon(ICON.plus, 24)), el('span', { class: 'open-dot' }),
    ]);
    add.addEventListener('click', () => openAddApp(add, { onSave: (app) => { m.apps.push({ id: uid(), ...app }); save(); renderDock(); } }));
    tools.push(add);

    dock.replaceChildren(...items, ...(items.length ? [el('span', { class: 'dock-sep', 'aria-hidden': 'true' })] : []), ...tools);
    dock.classList.toggle('empty', !items.length);
  }
  function dockKeys(e) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const items = $$('#dock .dock-item');
    const i = items.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? items.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + items.length) % items.length;
    items[next].focus();
  }

  /* ---------- widgets on a grid ---------- */
  function makeGrid() {
    const cols = Math.max(2, Math.floor((innerWidth - 32 + GAP) / PITCH));
    const rows = Math.max(2, Math.floor((innerHeight - TOP - 12 + GAP) / PITCH));
    const x0 = Math.round((innerWidth - (cols * PITCH - GAP)) / 2);
    const y0 = TOP;
    // Keep clear of the clock, search, chips, dock and the corner buttons.
    const rects = ['#clock', '#date', '.search-wrap #search', '#chips', '#dock', '#modes', '#corner']
      .map((s) => $(s))
      .filter((n) => n && n.offsetParent !== null && n.getClientRects().length && !(n.id === 'chips' && !n.children.length))
      .map((n) => n.getBoundingClientRect())
      .map((r) => ({ l: r.left - 10, t: r.top - 10, r: r.right + 10, b: r.bottom + 10 }));
    const g = { cols, rows, x0, y0, taken: [] };
    g.free = (c, r, w, h, id) => {
      if (c < 0 || r < 0 || c + w > cols || r + h > rows) return false;
      const L = x0 + c * PITCH, T = y0 + r * PITCH, R = L + w * PITCH - GAP, B = T + h * PITCH - GAP;
      if (rects.some((x) => L < x.r && R > x.l && T < x.b && B > x.t)) return false;
      return !g.taken.some((o) => o.id !== id && c < o.c + o.w && c + w > o.c && r < o.r + o.h && r + h > o.r);
    };
    // Fill the left edge downwards, then the right edge, then work inwards.
    g.find = (w, h, id, preferRight) => {
      const order = [];
      for (let k = 0; k <= Math.floor((cols - w) / 2); k += 1) {
        const pair = [k, cols - w - k];
        if (preferRight) pair.reverse();
        for (const c of pair) if (!order.includes(c) && c >= 0) order.push(c);
      }
      for (const c of order) for (let r = 0; r <= rows - h; r += 1) if (g.free(c, r, w, h, id)) return { c, r };
      return null;
    };
    return g;
  }
  // Positions are kept from the nearest side, so right-hand widgets stay right on any screen.
  function toPos(spot, w, g) {
    return spot.c + w / 2 > g.cols / 2 ? { x: g.cols - spot.c - w, y: spot.r, r: true } : { x: spot.c, y: spot.r, r: false };
  }
  function renderBoard() {
    const board = $('#board');
    const g = makeGrid();
    state.grid = g;
    state.spots.clear();
    let placedNew = false;
    const nodes = [];
    for (const w of cur().widgets) {
      if (!A.types[w.type]) continue;
      if (!SIZES[w.size] || !A.types[w.type].sizes.includes(w.size)) w.size = A.types[w.type].size;
      const [cw, ch] = SIZES[w.size];
      let spot = null;
      if (w.pos) {
        const c = w.pos.r ? g.cols - w.pos.x - cw : w.pos.x;
        if (g.free(c, w.pos.y, cw, ch, w.id)) spot = { c, r: w.pos.y };
      }
      if (!spot) spot = g.find(cw, ch, w.id, w.pos && w.pos.r);
      if (!spot) continue; // no room at this window size; it comes back when there is
      if (!w.pos) { w.pos = toPos(spot, cw, g); placedNew = true; }
      g.taken.push({ ...spot, w: cw, h: ch, id: w.id });
      state.spots.set(w.id, spot);
      nodes.push(widgetNode(w, spot, g));
    }
    board.replaceChildren(...nodes);
    if (placedNew) save();
  }
  function ctxFor(w) {
    return { save, refresh: () => fillWidget(w), size: w.size };
  }
  function widgetNode(w, spot, g) {
    const type = A.types[w.type];
    const [cw, ch] = SIZES[w.size];
    const node = el('section', { class: `widget glass w-${w.type} size-${w.size}`, 'data-id': w.id, 'aria-label': w.data.title || type.name });
    Object.assign(node.style, {
      left: `${g.x0 + spot.c * PITCH}px`, top: `${g.y0 + spot.r * PITCH}px`,
      width: `${cw * PITCH - GAP}px`, height: `${ch * PITCH - GAP}px`,
    });
    node.dataset.tone = String(Math.abs(Math.round(hueOf(w.id))) % 6);
    const more = el('button', { class: 'w-more', type: 'button', 'aria-label': `${w.data.title || type.name} options`, title: 'Options', 'aria-haspopup': 'menu', 'aria-expanded': 'false' }, icon(ICON.more, 16));
    more.addEventListener('click', () => widgetMenu(more, w));
    node.append(el('div', { class: 'w-body' }), more);
    node.addEventListener('pointerdown', (e) => startDrag(e, w, node));
    fillWidget(w, node);
    return node;
  }
  function fillWidget(w, node) {
    node = node || $(`[data-id="${w.id}"]`);
    if (!node) return;
    const body = $('.w-body', node);
    body.replaceChildren();
    try {
      A.types[w.type].render(w, body, ctxFor(w));
    } catch (err) {
      console.warn('Aurora: widget failed', w.type, err);
      body.replaceChildren(el('div', { class: 'w-empty', text: 'This widget hit a problem.' }));
    }
  }
  function refreshType(type) {
    if (!state.data) return;
    for (const w of allWidgets(cur())) if (w.type === type) fillWidget(w);
  }
  // Widgets with more than one page can glide through them on their own. Off unless you turn it on.
  function scrollChoice(w) {
    const node = document.querySelector(`#board [data-id="${w.id}"]`);
    if (!node || node.querySelectorAll('.flip-slide:not(.flip-loop)').length < 2) return [];
    return [{ label: 'Auto-scroll', choices: [['on', 'On'], ['off', 'Off']], get: () => (w.data.scroll ? 'on' : 'off'), set: (v) => { w.data.scroll = v === 'on'; node.dataset.flip = Date.now(); save(); } }];
  }
  function widgetMenu(anchor, w) {
    if (w.type === 'stack') return stackMenu(anchor, w);
    const type = A.types[w.type];
    const ctx = ctxFor(w);
    const items = [];
    if (type.sizes.length > 1) {
      items.push({ label: 'Size', choices: type.sizes.map((s) => [s, SIZES[s][2]]), get: () => w.size, set: (v) => resizeWidget(w, v) });
    }
    items.push(...scrollChoice(w));
    items.push(...(type.menu ? type.menu(w, ctx) : []));
    if (type.renamable) items.push({ label: 'Rename', icon: ICON.pencil, action: () => renameWidget(w) });
    items.push('sep', { label: 'Remove widget', icon: ICON.trash, danger: true, action: () => removeWidget(w) });
    openMenu(anchor, items);
  }
  function renameWidget(w) {
    const node = $(`[data-id="${w.id}"] .w-title`);
    if (!node) return;
    const def = A.types[w.type].name;
    const input = el('input', { class: 'w-title-edit', type: 'text', value: w.data.title || node.textContent || def, 'aria-label': 'Widget name', maxlength: 30 });
    let done = false;
    const finish = (keep) => {
      if (done) return;
      done = true;
      if (keep) { w.data.title = input.value.trim() || undefined; save(); }
      fillWidget(w);
    };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(true); if (e.key === 'Escape') finish(false); });
    input.addEventListener('blur', () => finish(true));
    node.replaceWith(input);
    input.select();
  }
  function resizeWidget(w, size) {
    if (w.size === size) return;
    const g = state.grid;
    const [cw, ch] = SIZES[size];
    const spot = state.spots.get(w.id);
    let next = spot && g.free(spot.c, spot.r, cw, ch, w.id) ? spot : null;
    // Growing on the right side grows leftwards, like it is pinned to the edge.
    if (!next && spot && w.pos && w.pos.r) {
      const c = spot.c + SIZES[w.size][0] - cw;
      if (g.free(c, spot.r, cw, ch, w.id)) next = { c, r: spot.r };
    }
    if (!next) next = g.find(cw, ch, w.id, w.pos && w.pos.r);
    if (!next) { toast('No room for that size here. Move or remove a widget first.'); return; }
    w.size = size;
    if (w.type === 'stack') for (const c of w.data.items) c.size = size;
    w.pos = toPos(next, cw, g);
    save();
    renderBoard();
  }
  function addWidget(typeId) {
    const type = A.types[typeId];
    const g = state.grid || makeGrid();
    const sizes = [type.size, ...type.sizes.filter((s) => s !== type.size).sort((a, b) => SIZES[a][0] * SIZES[a][1] - SIZES[b][0] * SIZES[b][1])];
    for (const size of sizes) {
      const [cw, ch] = SIZES[size];
      const spot = g.find(cw, ch, null);
      if (!spot) continue;
      const w = { id: uid(), type: typeId, size, pos: toPos(spot, cw, g), data: type.init ? type.init() : {} };
      cur().widgets.push(w);
      save();
      renderBoard();
      const node = $(`.widget[data-id="${w.id}"]`);
      if (node) { node.classList.add('arrive'); const f = $('input, textarea, button:not(.w-more)', node); if (f && type.focusOnAdd) f.focus(); }
      return;
    }
    toast('No room for another widget. Remove one, or make the window bigger.');
  }
  function removeWidget(w) {
    const list = cur().widgets;
    const i = list.indexOf(w);
    if (i < 0) return;
    list.splice(i, 1);
    save();
    renderBoard();
    toast(`${w.data.title || A.types[w.type].name} removed`, { label: 'Undo', run: () => { list.splice(i, 0, w); save(); renderBoard(); } });
  }
  function startDrag(e, w, node) {
    if (e.button !== 0 || e.target.closest('input, textarea, button, a, select, label, [contenteditable], .no-drag')) return;
    const g = state.grid;
    const [cw, ch] = SIZES[w.size];
    const sx = e.clientX, sy = e.clientY, ox = node.offsetLeft, oy = node.offsetTop;
    let dragging = false, ghost = null, target = null, stackOn = null;
    const clamp = (v, max) => Math.min(Math.max(v, 0), max);
    const move = (ev) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!dragging) {
        if (Math.hypot(dx, dy) < 5) return;
        dragging = true;
        closePop();
        node.classList.add('dragging');
        ghost = el('div', { class: 'drop-ghost' });
        Object.assign(ghost.style, { width: node.style.width, height: node.style.height });
        $('#board').prepend(ghost);
      }
      node.style.left = `${ox + dx}px`;
      node.style.top = `${oy + dy}px`;
      const c = clamp(Math.round((ox + dx - g.x0) / PITCH), g.cols - cw);
      const r = clamp(Math.round((oy + dy - g.y0) / PITCH), g.rows - ch);
      const ok = g.free(c, r, cw, ch, w.id);
      target = ok ? { c, r } : null;
      // Over another widget of the same size: drop to make a stack.
      const over = document.elementsFromPoint(ev.clientX, ev.clientY).map((x) => x.closest && x.closest('.widget')).find((x) => x && x !== node);
      const ow = over && cur().widgets.find((x) => x.id === over.dataset.id);
      const next = ow && ow.size === w.size && w.type !== 'stack' && canStack(w, ow.size) ? over : null;
      if (next !== stackOn) { if (stackOn) stackOn.classList.remove('stack-target'); stackOn = next; if (stackOn) stackOn.classList.add('stack-target'); }
      ghost.hidden = !!stackOn;
      ghost.style.left = `${g.x0 + c * PITCH}px`;
      ghost.style.top = `${g.y0 + r * PITCH}px`;
      ghost.classList.toggle('bad', !ok);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (!dragging) return;
      if (stackOn) { stackOn.classList.remove('stack-target'); stackInto(cur().widgets.find((x) => x.id === stackOn.dataset.id), w); return; }
      if (target) { w.pos = toPos(target, cw, g); save(); }
      renderBoard();
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }
  function openGallery(btn) {
    if (popOpenFor(btn)) return closePop();
    const items = Object.entries(A.types).filter(([, t]) => !t.available || t.available()).map(([id, t]) => el('button', {
      type: 'button', class: 'g-item', onclick: () => { closePop(); addWidget(id); },
    }, [el('span', { class: 'g-icon' }, icon(t.icon, 20)), el('span', { class: 'g-text' }, [el('b', { text: t.name }), el('small', { text: t.blurb })])]));
    const node = openPop(btn, [
      el('div', { class: 'pop-title', text: `Add a widget to ${MODES.find((m) => m[0] === state.data.current)[1]}` }),
      el('div', { class: 'gallery' }, items),
      el('div', { class: 'pop-hint', text: 'Drag widgets to move them. Use ··· on a widget to resize or remove it.' }),
    ], { cls: 'gallery-pop', label: 'Add a widget' });
    $('button', node).focus();
  }


  /* ---------- widget stacks ---------- */
  // Drag a widget onto another of the same size to stack them. Scroll on the stack, or use its
  // dots, to flip through. The stack's ··· menu has the shown widget's options and "Take out".
  const canStack = (w, size) => w.type !== 'stack' && A.types[w.type] && A.types[w.type].sizes.includes(size);
  const stripPos = (w) => { const c = { ...w }; delete c.pos; return c; };
  function stackInto(target, w) {
    const list = cur().widgets;
    if (!target || target === w) return renderBoard();
    const before = JSON.stringify(state.data);
    list.splice(list.indexOf(w), 1);
    let stack = target;
    if (target.type === 'stack') {
      target.data.items.push({ ...stripPos(w), size: target.size });
      target.data.cur = target.data.items.length - 1;
    } else {
      stack = { id: uid(), type: 'stack', size: target.size, pos: target.pos, data: { items: [stripPos(target), { ...stripPos(w), size: target.size }], cur: 1 } };
      list.splice(list.indexOf(target), 1, stack);
    }
    save();
    renderBoard();
    toast('Stacked. Scroll on it to flip through.', { label: 'Undo', run: () => { state.data = JSON.parse(before); save(); renderBoard(); } });
  }
  function takeOut(stack, child) {
    const items = stack.data.items;
    const [cw, ch] = SIZES[stack.size];
    const list = cur().widgets;
    if (items.length <= 2) {
      // Two left: the stack goes away, the other widget takes its place.
      const other = items.find((x) => x !== child);
      list.splice(list.indexOf(stack), 1, { ...other, pos: stack.pos });
      renderBoard();
      const spot = state.grid.find(cw, ch, null);
      if (spot) list.push({ ...child, pos: toPos(spot, cw, state.grid) });
      else { toast('No room to take it out here, so it stays in a stack.'); list.splice(list.findIndex((x) => x.id === other.id), 1, stack); }
    } else {
      const spot = (state.grid || makeGrid()).find(cw, ch, null);
      if (!spot) { toast('No room to take it out here. Move or remove a widget first.'); return; }
      items.splice(items.indexOf(child), 1);
      stack.data.cur = Math.min(stack.data.cur, items.length - 1);
      list.push({ ...child, pos: toPos(spot, cw, state.grid) });
    }
    save();
    renderBoard();
  }
  function stackMenu(anchor, w) {
    const child = w.data.items[w.data.cur] || w.data.items[0];
    const type = A.types[child.type];
    const items = [];
    const sizes = ['s', 't', 'w', 'l'].filter((sz) => w.data.items.every((c) => A.types[c.type] && A.types[c.type].sizes.includes(sz)));
    if (sizes.length > 1) items.push({ label: 'Size', choices: sizes.map((sz) => [sz, SIZES[sz][2]]), get: () => w.size, set: (v) => resizeWidget(w, v) });
    items.push({ label: 'Rotate', choices: [['on', 'Auto'], ['off', 'Off']], get: () => (w.data.auto === false ? 'off' : 'on'), set: (v) => { w.data.auto = v === 'on'; save(); } });
    items.push(...scrollChoice(child));
    items.push(...(type.menu ? type.menu(child, ctxFor(child)) : []));
    if (type.renamable) items.push({ label: 'Rename', icon: ICON.pencil, action: () => renameWidget(child) });
    items.push('sep', { label: `Take ${child.data.title || type.name} out of the stack`, icon: ICON.open, action: () => takeOut(w, child) });
    items.push({ label: 'Remove stack', icon: ICON.trash, danger: true, action: () => removeWidget(w) });
    openMenu(anchor, items);
  }
  const STACK_ROTATE = 3000;
  A.types.stack = {
    name: 'Stack', blurb: 'Widgets stacked in one spot', icon: ICON.more, sizes: ['s', 't', 'w', 'l'], size: 's',
    available: () => false, // made by dragging one widget onto another
    init: () => ({ items: [], cur: 0 }),
    render(w, body, ctx) {
      const d = w.data;
      d.items = (d.items || []).filter((c) => A.types[c.type]);
      if (!d.items.length) { body.append(el('div', { class: 'w-empty', text: 'This stack is empty.' })); return; }
      d.cur = Math.max(0, Math.min(d.cur || 0, d.items.length - 1));
      const node = body.parentElement;
      node.classList.toggle('stack-2', d.items.length === 2);
      const view = el('div', { class: 'st-view' });
      const slides = d.items.map((c, i) => {
        c.size = w.size;
        const slide = el('div', { class: `w-slide w-${c.type} size-${w.size}`, 'data-id': c.id, 'aria-hidden': String(i !== d.cur) }, el('div', { class: 'w-body' }));
        slide.style.setProperty('--off', i - d.cur);
        if (i !== d.cur) slide.inert = true;
        view.append(slide);
        try { A.types[c.type].render(c, slide.firstChild, ctxFor(c)); } catch (err) {
          console.warn('Aurora: widget failed', c.type, err);
          slide.firstChild.replaceChildren(el('div', { class: 'w-empty', text: 'This widget hit a problem.' }));
        }
        return slide;
      });
      // Move a slide; without animation when it has to jump to the other end.
      const place = (sl, off, animate) => {
        if (animate) { sl.style.setProperty('--off', off); return; }
        sl.style.transition = 'none';
        sl.style.setProperty('--off', off);
        void sl.offsetHeight;
        sl.style.transition = '';
      };
      // dir 1 moves down the stack, -1 up. Going past the end loops round in the same direction.
      const go = (i, { focusDot = false, dir = 0, auto = false } = {}) => {
        const n = d.items.length, prev = d.cur;
        d.cur = (i + n) % n;
        const next = d.cur;
        if (dir && n > 1 && next !== prev && (dir > 0 ? next < prev : next > prev)) {
          slides.forEach((sl, j) => { if (j !== prev && j !== next) place(sl, j - next, false); });
          place(slides[next], dir, false);
          place(slides[next], 0, true);
          place(slides[prev], -dir, true);
          setTimeout(() => { if (d.cur === next) place(slides[prev], prev - next, false); }, 450);
        } else slides.forEach((sl, j) => place(sl, j - next, true));
        slides.forEach((sl, j) => { sl.inert = j !== next; sl.setAttribute('aria-hidden', String(j !== next)); });
        dots.forEach((b, j) => { b.classList.toggle('on', j === next); b.setAttribute('aria-current', String(j === next)); });
        node.setAttribute('aria-label', `Stack: ${A.types[d.items[next].type].name}`);
        node.dataset.moved = String(Date.now());
        if (!auto) ctx.save();
        if (focusDot) dots[next].focus();
      };
      node.stackGo = go;
      node.dataset.moved = String(Date.now());
      const dots = d.items.map((c, i) => el('button', {
        type: 'button', class: `st-dot${i === d.cur ? ' on' : ''}`, 'aria-label': `Show ${c.data.title || A.types[c.type].name}`, 'aria-current': String(i === d.cur),
        onclick: () => go(i), onkeydown: (e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowRight') { e.preventDefault(); go(d.cur + 1, { focusDot: true, dir: 1 }); }
          if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') { e.preventDefault(); go(d.cur - 1, { focusDot: true, dir: -1 }); }
        },
      }));
      let last = 0;
      view.addEventListener('wheel', (e) => {
        // Let lists inside the widget scroll first.
        // (Only while they still have room to scroll that way; at the end, the stack moves on.)
        for (let n = e.target; n && n !== view; n = n.parentElement) {
          if (n.scrollHeight > n.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(n).overflowY)) {
            const room = e.deltaY > 0 ? n.scrollTop + n.clientHeight < n.scrollHeight - 2 : n.scrollTop > 2;
            if (room && !(n.classList.contains('flip-deck') && e.deltaY > 0 && n.scrollTop + 2 * n.clientHeight >= n.scrollHeight - 2)) return;
          }
        }
        if (Math.abs(e.deltaY) < 4) return;
        e.preventDefault();
        const now = Date.now();
        if (now - last < 450) return;
        last = now;
        const dir = e.deltaY > 0 ? 1 : -1;
        go(d.cur + dir, { dir });
      }, { passive: false });
      body.append(view, el('div', { class: 'st-dots', role: 'group', 'aria-label': 'Widgets in this stack' }, dots));
      node.setAttribute('aria-label', `Stack: ${A.types[d.items[d.cur].type].name}`);
    },
    tick(w, node) {
      // Rotate on its own every few seconds. It only waits while you type in it, have its menu open
      // or drag it, and for a moment after you flip it yourself.
      const d = w.data, act = document.activeElement;
      const typing = act && node.contains(act) && (/^(INPUT|TEXTAREA|SELECT)$/.test(act.tagName) || act.isContentEditable);
      if (node.stackGo && d.auto !== false && (d.items || []).length > 1 && !document.hidden
        && !typing && !node.classList.contains('dragging')
        && !(pop.anchor && node.contains(pop.anchor)) && Date.now() - Number(node.dataset.moved || 0) >= STACK_ROTATE) {
        node.stackGo(d.cur + 1, { dir: 1, auto: true });
      }
      for (const c of w.data.items || []) {
        const t = A.types[c.type];
        const slide = node.querySelector(`.w-slide[data-id="${c.id}"]`);
        if (t && t.tick && slide) t.tick(c, slide);
      }
    },
  };

  /* ---------- glass depth ---------- */
  // Widgets lean toward the mouse and a soft highlight slides over the glass.
  const depth = { x: 0, y: 0, raf: 0, on: false };
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  function depthFrame() {
    depth.raf = 0;
    const live = state.glassDepth && !reduceMotion.matches && depth.on;
    for (const n of document.querySelectorAll('#board .widget')) {
      if (!live || n.classList.contains('dragging')) { n.style.removeProperty('--rx'); n.style.removeProperty('--ry'); n.style.removeProperty('--lift'); n.style.removeProperty('--shine'); continue; }
      const r = n.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2, dx = depth.x - cx, dy = depth.y - cy;
      const near = Math.max(0, 1 - Math.hypot(dx, dy) / 700), tilt = 6;
      const clamp = (v) => Math.max(-tilt, Math.min(tilt, v));
      const inside = depth.x > r.left && depth.x < r.right && depth.y > r.top && depth.y < r.bottom;
      n.style.setProperty('--rx', `${clamp((-dy / 300) * tilt * near).toFixed(2)}deg`);
      n.style.setProperty('--ry', `${clamp((dx / 300) * tilt * near).toFixed(2)}deg`);
      n.style.setProperty('--lift', inside ? '10px' : '0px');
      n.style.setProperty('--hx', `${(((depth.x - r.left) / r.width) * 100).toFixed(1)}%`);
      n.style.setProperty('--hy', `${(((depth.y - r.top) / r.height) * 100).toFixed(1)}%`);
      n.style.setProperty('--shine', (0.05 + 0.09 * near).toFixed(3));
    }
  }
  function depthKick() { if (!depth.raf) depth.raf = requestAnimationFrame(depthFrame); }
  document.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; depth.x = e.clientX; depth.y = e.clientY; depth.on = true; depthKick(); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { depth.on = false; depthKick(); });
  window.addEventListener('blur', () => { depth.on = false; depthKick(); });

  /* ---------- glass shelf dock ---------- */
  // Icons grow as the mouse passes over them, with a smooth (cosine) falloff,
  // and lift off the shelf as they grow.
  const MAG = { zoom: 1.6, reach: 150, x: null, raf: 0 };
  function dockFrame() {
    MAG.raf = 0;
    const dock = $('#dock');
    if (!dock) return;
    const live = state.dockShelf && !reduceMotion.matches && MAG.x !== null && !dragApp;
    dock.classList.toggle('magnifying', live);
    for (const n of dock.querySelectorAll('.dock-item')) {
      if (!live) { n.style.removeProperty('--s'); continue; }
      const r = n.getBoundingClientRect();
      const d = Math.abs(MAG.x - (r.left + r.width / 2));
      const t = Math.min(1, d / MAG.reach);
      const s = 1 + (MAG.zoom - 1) * (Math.cos(t * Math.PI) + 1) / 2;
      n.style.setProperty('--s', s.toFixed(3));
    }
  }
  function dockKick() { if (!MAG.raf) MAG.raf = requestAnimationFrame(dockFrame); }
  function dockReset() { MAG.x = null; dockKick(); }
  function wireDockShelf() {
    const dock = $('#dock');
    dock.addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; MAG.x = e.clientX; dockKick(); }, { passive: true });
    dock.addEventListener('pointerleave', dockReset);
    dock.addEventListener('dragstart', dockReset);
    window.addEventListener('blur', dockReset);
  }

  /* ---------- first run ---------- */
  function widget(type, size, data) {
    return { id: uid(), type, size, pos: null, data: { ...(A.types[type] && A.types[type].init ? A.types[type].init() : {}), ...data } };
  }
  async function firstRun() {
    let sites = [];
    try { sites = api.topSites ? await api.topSites.get() : []; } catch { /* none yet */ }
    const apps = sites.filter((s) => /^https?:/.test(s.url) && !/chrome\.google\.com\/webstore|chromewebstore\.google\.com/.test(s.url)).slice(0, 6).map((s) => ({ id: uid(), name: nameFromTitle(s.title, s.url), url: s.url }));
    return {
      current: 'home',
      home: { apps, widgets: [widget('weather', 's'), widget('clock', 's'), widget('note', 's'), widget('calendar', 's')] },
      work: { apps: apps.map((a) => ({ ...a, id: uid() })), widgets: [widget('todo', 't'), widget('focus', 's'), widget('events', 's')] },
    };
  }
  function validData(d) {
    return d && typeof d === 'object' && ['home', 'work'].every((k) => d[k] && Array.isArray(d[k].apps) && Array.isArray(d[k].widgets));
  }

  /* ---------- tabs ---------- */
  async function refreshTabs() {
    if (!api.tabs) return;
    const tabs = await api.tabs.query({});
    state.openHosts = new Set(tabs.map((t) => hostOf(t.url || '')).filter(Boolean));
    const playing = tabs.find((t) => t.audible);
    state.playing = playing ? { id: playing.id, windowId: playing.windowId, title: playing.title || 'A tab' } : null;
  }


  /* ---------- Focus: Time's up ---------- */
  // The extension's background ends the round (so it works with no new tab open) and asks the
  // new tab you're looking at to show this. The buttons start a break, another round, or stop.
  const hasBg = () => !!(api.runtime && api.runtime.id && api.runtime.sendMessage);
  const tu = { node: null, info: null, prevFocus: null, tabId: null };
  function focusWidget(id) {
    for (const m of ['home', 'work']) {
      const w = allWidgets(state.data[m]).find((x) => x.id === id && x.type === 'focus');
      if (w) return w;
    }
    return null;
  }
  function syncFocus(w) {
    if (!hasBg()) return;
    const d = w.data;
    const run = d.end ? { id: w.id, end: d.end, phase: d.phase, minutes: d.minutes, brk: d.brk } : null;
    api.runtime.sendMessage({ focus: 'set', run }).catch(() => {});
  }
  const fmtMins = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} m` : ''}` : `${m} min`);
  function hideTimesUp() {
    if (!tu.node) return;
    tu.node.remove();
    tu.node = null;
    tu.info = null;
    if (tu.prevFocus && tu.prevFocus.focus) tu.prevFocus.focus();
  }
  function timesUpChoose(what) {
    const info = tu.info;
    hideTimesUp();
    const w = info && info.id && focusWidget(info.id);
    if (w && what !== 'done') {
      const phase = what === 'break' ? 'break' : 'focus';
      Object.assign(w.data, { phase, end: Date.now() + (phase === 'break' ? w.data.brk : w.data.minutes) * 60000, left: 0 });
      flush();
      fillWidget(w);
    }
    if (w) syncFocus(w);
    // Close the same Time's up everywhere else (other tabs, the notification).
    if (hasBg()) api.runtime.sendMessage({ focus: 'action', do: 'close' }).catch(() => {});
  }
  function showTimesUp(info) {
    hideTimesUp();
    tu.info = info;
    const brk = info.kind === 'break';
    const choices = brk
      ? [['again', 'Start focusing', 'primary'], ['done', 'Not yet', 'quiet']]
      : [['break', `Take a ${info.brk}-min break`, 'primary'], ['again', 'One more round', ''], ['done', 'Done for now', 'quiet']];
    const ring = svg('svg', { width: 240, height: 240, viewBox: '0 0 240 240', 'aria-hidden': 'true' });
    ring.append(
      svg('circle', { cx: 120, cy: 120, r: 100, fill: 'color-mix(in srgb, var(--accent) 12%, transparent)', stroke: 'rgba(255,255,255,.1)', 'stroke-width': 12 }),
      svg('circle', { class: 'tu-sweep', cx: 120, cy: 120, r: 100, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 12, 'stroke-linecap': 'round', 'stroke-dasharray': 629, transform: 'rotate(-90 120 120)' }),
      svg('path', { class: 'tu-check', d: 'M84 122 L110 148 L158 94', fill: 'none', stroke: '#fff', 'stroke-width': 14, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'stroke-dasharray': 100 }),
    );
    const chips = [];
    if (!brk && info.today) chips.push(el('span', { class: 'tu-chip', text: `${fmtMins(info.today)} focused today` }));
    const buttons = choices.map(([what, label, kind]) => el('button', { type: 'button', class: `tu-btn ${kind}`, text: label, onclick: () => timesUpChoose(what) }));
    tu.node = el('div', { id: 'timesup', role: 'alertdialog', 'aria-modal': 'true', 'aria-labelledby': 'tu-title', 'aria-describedby': 'tu-sub' }, [
      el('div', { class: 'tu-glow', 'aria-hidden': 'true' }),
      el('div', { class: 'tu-pill' }, [el('span', { class: 'tu-dot' }), document.createTextNode(brk ? 'Break · finished' : 'Focus · finished')]),
      el('div', { class: 'tu-center' }, [
        el('div', { class: 'tu-ring' }, [el('div', { class: 'tu-rip' }), el('div', { class: 'tu-rip' }), el('div', { class: 'tu-rip' }), ring]),
        el('div', { class: 'tu-text tu-up' }, [
          el('h1', { id: 'tu-title', text: brk ? "Break's over" : "Time's up" }),
          el('p', { id: 'tu-sub', text: brk ? `${info.brk} minutes of rest. Ready for another round?` : `${info.minutes} minutes of focus` }),
        ]),
        chips.length ? el('div', { class: 'tu-chips tu-up' }, chips) : null,
        el('div', { class: 'tu-row tu-up' }, buttons),
      ]),
      el('div', { class: 'tu-foot', text: 'Esc: ' + (brk ? 'not yet' : 'done for now') }),
    ]);
    tu.node.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); timesUpChoose('done'); }
      if (e.key === 'Tab') { // keep focus on the buttons
        const i = buttons.indexOf(document.activeElement);
        e.preventDefault();
        buttons[(i + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length].focus();
      }
    });
    tu.prevFocus = document.activeElement;
    document.body.append(tu.node);
    buttons[0].focus({ preventScroll: true });
  }
  async function listenTimesUp() {
    if (!hasBg()) return;
    try { tu.tabId = (await api.tabs.getCurrent()).id; } catch { /* not in a tab */ }
    api.runtime.onMessage.addListener((msg, _sender, reply) => {
      if (!msg) return undefined;
      if (msg.timesUpClose) hideTimesUp();
      if (msg.timesUp && msg.tabId === tu.tabId) { showTimesUp(msg.timesUp); reply(true); }
      return undefined;
    });
    // A round ended while you were somewhere else and you haven't chosen yet: show it here.
    const pending = await api.runtime.sendMessage({ focus: 'pending' }).catch(() => null);
    if (pending && pending !== true && !tu.node) showTimesUp(pending);
  }

  /* ---------- shared with widgets.js ---------- */
  Object.assign(A, {
    api, el, svg, icon, ICON, uid, save, toast, openPop, closePop, openMenu, popOpenFor, appIcon, openAddApp,
    hostOf, fmtTime, weather, weatherIcon, describeWeather, geocode, refreshType, fillWidget, removeApp,
    dockApps: () => cur().apps, renderDock, dragging: () => dragApp,
    state, store, $, $$, cur, allWidgets, renderSky, renderBoard, paintAccent, placePop, reduceMotion, photoFile, own,
    syncFocus, hasBg, previewTimesUp: () => hasBg() && api.runtime.sendMessage({ focus: 'preview' }).catch(() => {}),
  });

  /* ---------- start ---------- */
  let lastDay = new Date().toDateString();
  function tick() {
    const now = new Date();
    if (now.getSeconds() === 0 || tick.minute !== now.getMinutes()) {
      tick.minute = now.getMinutes();
      renderClock();
      renderSky();
      if (now.toDateString() !== lastDay) { lastDay = now.toDateString(); renderBoard(); }
      weather.refresh(false);
    }
    if (A.looks) A.looks.tick(now);
    for (const w of cur().widgets) {
      const t = A.types[w.type];
      if (!t || !t.tick) continue;
      const node = $(`.widget[data-id="${w.id}"]`);
      if (node) t.tick(w, node);
    }
  }

  function readPhotoOpts(o) {
    if (typeof o.photoDim === 'number' && o.photoDim >= 0 && o.photoDim <= 0.6) state.photoDim = o.photoDim;
    if (typeof o.photoBlur === 'number' && o.photoBlur >= 0 && o.photoBlur <= 20) state.photoBlur = o.photoBlur;
    if (typeof o.clockBehind === 'boolean') state.clockBehind = o.clockBehind;
    if (typeof o.sunArc === 'boolean') state.sunArc = o.sunArc;
    if (typeof o.glassDepth === 'boolean') state.glassDepth = o.glassDepth;
    if (typeof o.dockShelf === 'boolean') state.dockShelf = o.dockShelf;
    bodyOpts();
  }
  function bodyOpts() {
    document.body.classList.toggle('no-depth', !state.glassDepth);
    document.body.classList.toggle('dock-shelf', state.dockShelf);
  }

  async function init() {
    buildAccents();
    renderClock();

    const [sync, local] = await Promise.all([store.get('sync', ['accent', 'scene', 'sceneTime', 'photoDim', 'photoBlur', 'clockBehind', 'sunArc', 'glassDepth', 'dockShelf']), store.get('local', ['aurora', 'loc', 'weather'])]);
    state.loc = local.loc || null;
    state.weather = local.weather || null;
    state.data = validData(local.aurora) ? local.aurora : await firstRun();
    if (sync.scene === 'glow' || isAnim(sync.scene) || isPhotoScene(sync.scene) || (A.scene && A.scene.SCENES[sync.scene])) state.scene = sync.scene;
    if (A.looks) await A.looks.load();
    readPhotoOpts(sync);
    await loadOwnPhoto();
    // A photo of your own chosen on another computer is not here: show the built-in ones instead.
    if (state.scene === 'photo:own' && !own.url) state.scene = 'photo:auto';
    if (TIMES.some(([v]) => v === sync.sceneTime)) state.sceneTime = sync.sceneTime;
    applyAccent(Number.isInteger(sync.accent) && ACCENTS[sync.accent] ? sync.accent : 0);

    $('#search').addEventListener('submit', submitSearch);
    $$('.modes button').forEach((b) => b.addEventListener('click', () => setSearchMode(b.dataset.mode)));
    const q = $('#q');
    q.addEventListener('input', () => { updateSuggest(); syncSearchButtons(); });
    if (voiceWorks()) {
      $('#mic').hidden = false;
      $('#mic').addEventListener('click', startVoice);
      // Shortcut: Ctrl+Shift+. (Cmd+Shift+. on a Mac) starts and stops listening.
      document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === '.') { e.preventDefault(); startVoice(); } });
    }
    q.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); moveSel(1); }
      if (e.key === 'ArrowUp') { e.preventDefault(); moveSel(-1); }
      if (e.key === 'Escape') { if (voice.on) { stopVoice(); return; } q.value = ''; updateSuggest(); syncSearchButtons(); }
    });
    q.addEventListener('blur', () => setTimeout(() => { $('#suggest').hidden = true; q.setAttribute('aria-expanded', 'false'); }, 120));
    q.addEventListener('focus', updateSuggest);
    $('#add-widget').addEventListener('click', (e) => openGallery(e.currentTarget));
    $('#scene-btn').addEventListener('click', (e) => openScenePicker(e.currentTarget));
    $('#dock').addEventListener('keydown', dockKeys);
    wireDockShelf();
    document.addEventListener('keydown', (e) => {
      if (tu.node) return;
      if (e.key === 'Escape' && voice.on) { e.preventDefault(); stopVoice(); return; }
      if (e.key === 'Escape' && pop.node) { const a = pop.anchor; closePop(); a.focus(); return; }
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName) || document.activeElement.isContentEditable;
      if (typing || pop.node || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') { e.preventDefault(); q.focus(); return; }
      // Type anywhere to search.
      if (e.key.length === 1 && e.key !== ' ') q.focus();
    });
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      renderSky();
      placePop();
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(renderBoard, 120);
    });
    if (api.storage && api.storage.onChanged) {
      api.storage.onChanged.addListener((changes, area) => {
        if (area === 'sync' && changes.accent && Number.isInteger(changes.accent.newValue)) applyAccent(changes.accent.newValue);
        if (area === 'sync' && (changes.photoDim || changes.photoBlur || changes.clockBehind || changes.sunArc || changes.glassDepth || changes.dockShelf)) {
          readPhotoOpts(Object.fromEntries(Object.entries(changes).map(([k, v]) => [k, v.newValue])));
          renderSky();
        }
        if (area === 'local' && changes.ownPhotoAt) loadOwnPhoto().then(() => { shown = null; renderSky(); });
        if (area === 'sync' && (changes.scene || changes.sceneTime)) {
          if (changes.scene && changes.scene.newValue) state.scene = changes.scene.newValue;
          if (changes.sceneTime && changes.sceneTime.newValue) state.sceneTime = changes.sceneTime.newValue;
          renderSky();
        }
        // Another new tab changed things: follow along unless this one is in use.
        if (area === 'local' && changes.aurora && !document.hasFocus()) {
          const v = changes.aurora.newValue;
          if (validData(v) && JSON.stringify(v) !== state.lastSaved) {
            state.data = v;
            renderModes();
            renderDock();
            renderBoard();
          }
        }
      });
    }

    await Promise.all([
      refreshTabs().catch(() => {}),
      recentlyClosed().then((c) => { state.closed = c; }).catch(() => {}),
    ]);
    renderModes();
    renderChips();
    renderDock();
    renderBoard();
    if (!validData(local.aurora)) flush();
    weather.refresh(false);
    listenTimesUp();
    setInterval(tick, 1000);
    tick.minute = new Date().getMinutes();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
