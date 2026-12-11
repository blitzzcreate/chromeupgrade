/* Aurora New Tab */
(() => {
  const $ = (sel) => document.querySelector(sel);
  // In Chrome this is the extension API; in the Aurora browser the app provides the same calls.
  const api = typeof chrome !== 'undefined' && chrome.storage ? chrome : (window.auroraChrome || {});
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
  const FOCUS_MINUTES = 25;
  const WEATHER_MAX_AGE = 30 * 60 * 1000;

  const state = { accent: 0, mode: 'search', loc: null, weather: null, focusEnd: 0, playing: null, statusOpen: false };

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

  /* ---------- small DOM helpers ---------- */
  function el(tag, props = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v);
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
  // Static icons only: never pass page or tab text through here.
  function icon(paths, size = 18, stroke = 'currentColor') {
    const s = svg('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke, 'stroke-width': 1.8, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' });
    s.innerHTML = paths;
    return s;
  }
  const ICON = {
    cloud: '<circle cx="8" cy="8" r="3"/><path d="M7 19h10a4 4 0 0 0 0-8 5 5 0 0 0-9.5 1.5A3.3 3.3 0 0 0 7 19z"/>',
    pin: '<path d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.2"/>',
    history: '<path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5M4 4.5v4h4M12 8v4l3 2"/>',
  };
  const fmtTime = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const favicon = (url, size = 64) =>
    api.runtime && api.runtime.id ? api.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(url)}&size=${size}`) : '';

  /* ---------- accent ---------- */
  function applyAccent(i) {
    state.accent = i;
    const [, a, b] = ACCENTS[i];
    document.documentElement.style.setProperty('--accent', a);
    document.documentElement.style.setProperty('--accent2', b);
    document.querySelectorAll('.swatch').forEach((s, k) => s.setAttribute('aria-pressed', String(k === i)));
    renderSky();
  }
  function buildAccents() {
    const box = $('#accents');
    ACCENTS.forEach(([name, c], i) => {
      const b = el('button', { class: 'swatch', type: 'button', 'aria-label': `${name} accent`, 'aria-pressed': 'false', onclick: () => { applyAccent(i); store.set('sync', { accent: i }); } }, el('i'));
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
  function renderSky() {
    const sky = $('#sky');
    const w = window.innerWidth, h = window.innerHeight;
    const accent = ACCENTS[state.accent][1];
    const now = new Date();
    const sun = sunWindow(now);
    const isDay = now >= sun.rise && now < sun.set;
    sky.setAttribute('viewBox', `0 0 ${w} ${h}`);
    sky.replaceChildren();
    document.body.classList.toggle('night', !isDay);
    let lx, ly;

    if (isDay) {
      const base = Math.min(250, h * 0.3);
      const p0 = [60, base], p1 = [w / 2, -base * 0.52], p2 = [w - 60, base];
      const t = (now - sun.rise) / (sun.set - sun.rise);
      [lx, ly] = quad(p0, p1, p2)(t);
      sky.append(
        svg('path', { d: `M${p0[0]} ${p0[1]} Q${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]}`, fill: 'none', stroke: 'rgba(255,255,255,.16)', 'stroke-width': 1.5, 'stroke-dasharray': '3 8' }),
        svg('circle', { cx: lx, cy: ly, r: 34, fill: accent, opacity: 0.22 }),
        svg('circle', { cx: lx, cy: ly, r: 10, fill: accent }),
        svg('circle', { cx: lx, cy: ly, r: 4, fill: '#fff' }),
      );
      if (sun.real) {
        sky.append(
          svg('text', { x: p0[0], y: base + 24 }, fmtTime(sun.rise)),
          svg('text', { x: p2[0], y: base + 24, 'text-anchor': 'end' }, fmtTime(sun.set)),
        );
      }
    } else {
      // Night: a horizon with the moon travelling beneath it until sunrise.
      const DAY = 86400000;
      const lastSet = now < sun.rise ? new Date(sun.set - DAY) : sun.set;
      const nextRise = now < sun.rise ? sun.rise : new Date(+sun.rise + DAY);
      const t = Math.min(1, Math.max(0, (now - lastSet) / (nextRise - lastSet)));
      const x1 = Math.max(320, w * 0.7);
      const p0 = [60, 40], p1 = [(60 + x1) / 2, 150], p2 = [x1, 40];
      [lx, ly] = quad(p0, p1, p2)(t);
      sky.append(
        svg('path', { d: `M60 40H${x1}`, stroke: 'rgba(255,255,255,.24)', 'stroke-width': 1 }),
        svg('path', { d: `M${p0[0]} ${p0[1]} Q${p1[0]} ${p1[1]} ${p2[0]} ${p2[1]}`, fill: 'none', stroke: 'rgba(255,255,255,.16)', 'stroke-width': 1.5, 'stroke-dasharray': '2 8' }),
        svg('circle', { cx: lx, cy: ly, r: 30, fill: '#dfe6ff', opacity: 0.14 }),
        svg('circle', { cx: lx, cy: ly, r: 10, fill: '#eef2ff' }),
      );
      if (sun.real) sky.append(svg('text', { x: 60, y: 28 }, `Sunrise ${fmtTime(nextRise)}`));
    }
    document.documentElement.style.setProperty('--glow-x', `${(lx / w) * 100}%`);
    document.documentElement.style.setProperty('--glow-y', `${(ly / h) * 100}%`);
  }

  /* ---------- search ---------- */
  function looksLikeUrl(text) {
    if (/\s/.test(text)) return false;
    return /^[a-z][a-z0-9+.-]*:\/\//i.test(text) || /^localhost(:\d+)?(\/|$)/i.test(text) || /^[^/]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(text);
  }
  function setMode(mode) {
    state.mode = mode;
    document.querySelectorAll('.modes button').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
    const q = $('#q');
    q.placeholder = mode === 'ask' ? 'Ask anything' : 'Search or enter website';
    q.setAttribute('aria-label', q.placeholder);
    q.focus();
  }
  function submitSearch(e) {
    e.preventDefault();
    const text = $('#q').value.trim();
    if (!text) return;
    if (state.mode === 'ask') {
      location.href = ASK_URL.replace('%s', encodeURIComponent(text));
    } else if (looksLikeUrl(text)) {
      location.href = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `${/^(localhost|\d{1,3}(\.\d{1,3}){3})/i.test(text) ? "http" : "https"}://${text}`;
    } else if (api.search) {
      api.search.query({ text, disposition: 'CURRENT_TAB' });
    }
  }

  /* ---------- recently closed: chips + dock tile ---------- */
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
  function renderChips(closed) {
    const box = $('#chips');
    box.replaceChildren(
      ...closed.slice(0, 3).map((c) =>
        el('button', { class: 'chip', type: 'button', title: c.url, onclick: () => api.sessions.restore(c.id) }, [
          el('img', { src: favicon(c.url, 32), alt: '' }),
          el('span', { text: `Resume: ${c.title}` }),
        ])),
    );
  }

  /* ---------- dock ---------- */
  const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
  async function renderDock(closed) {
    const dock = $('#dock');
    const sites = api.topSites ? (await api.topSites.get()).slice(0, 7) : [];
    const tabs = api.tabs ? await api.tabs.query({}) : [];
    const openHosts = new Set(tabs.map((t) => hostOf(t.url || '')).filter(Boolean));
    const items = sites.map((s) => {
      const host = hostOf(s.url);
      const open = openHosts.has(host);
      return el('a', { class: `dock-item${open ? ' is-open' : ''}`, href: s.url, title: s.title || host, 'aria-label': `${s.title || host}${open ? ', open in a tab' : ''}` }, [
        el('span', { class: 'tile' }, el('img', { src: favicon(s.url), alt: '' })),
        el('span', { class: 'open-dot' }),
      ]);
    });
    if (closed.length) {
      const last = closed[0];
      if (items.length) items.push(el('span', { class: 'dock-sep' }));
      items.push(
        el('button', { class: 'dock-item', type: 'button', title: `Reopen: ${last.title}`, 'aria-label': `Reopen closed tab: ${last.title}. ${closed.length} recently closed.`, onclick: () => api.sessions.restore(last.id) }, [
          el('span', { class: 'badge', text: String(closed.length) }),
          el('span', { class: 'tile glassy' }, icon(ICON.history, 28)),
          el('span', { class: 'open-dot' }),
        ]),
      );
    }
    dock.replaceChildren(...items);
    dock.hidden = items.length === 0;
  }

  /* ---------- weather ---------- */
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
  async function refreshWeather(force) {
    if (!state.loc) return;
    if (!force && state.weather && Date.now() - state.weather.at < WEATHER_MAX_AGE) return;
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${state.loc.lat.toFixed(2)}&longitude=${state.loc.lon.toFixed(2)}&current=temperature_2m,weather_code&temperature_unit=${useFahrenheit ? 'fahrenheit' : 'celsius'}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`weather ${res.status}`);
      const cur = (await res.json()).current;
      state.weather = { temp: Math.round(cur.temperature_2m), code: cur.weather_code, at: Date.now() };
      store.set('local', { weather: state.weather });
    } catch (err) {
      console.warn('Aurora: weather unavailable', err);
    }
    renderStatus();
  }
  function askLocation() {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        state.loc = { lat: pos.coords.latitude, lon: pos.coords.longitude };
        store.set('local', { loc: state.loc });
        renderSky();
        refreshWeather(true);
      },
      (err) => {
        console.warn('Aurora: location unavailable', err.message);
        state.askCity = true;
        state.statusOpen = true;
        renderStatus();
        const input = document.querySelector('#city');
        if (input) input.focus();
      },
      { maximumAge: 3600000, timeout: 10000 },
    );
  }

  // Fallback when the device can't share a location: look the city up instead.
  async function setCity(e) {
    e.preventDefault();
    const name = $('#city').value.trim();
    if (!name) return;
    try {
      const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?count=1&name=${encodeURIComponent(name)}`);
      const hit = res.ok && ((await res.json()).results || [])[0];
      if (!hit) { $('#city').value = ''; $('#city').placeholder = 'City not found, try again'; return; }
      state.loc = { lat: hit.latitude, lon: hit.longitude };
      state.askCity = false;
      store.set('local', { loc: state.loc });
      renderSky();
      refreshWeather(true);
    } catch (err) {
      console.warn('Aurora: city lookup failed', err);
    }
  }
  function cityRow() {
    return el('form', { class: 'srow city', onsubmit: setCity }, [
      el('span', { class: 'lead' }, icon(ICON.pin)),
      el('input', { id: 'city', type: 'text', placeholder: 'Type your city', 'aria-label': 'Your city', autocomplete: 'off', spellcheck: 'false' }),
    ]);
  }

  /* ---------- focus timer ---------- */
  const focusLeft = () => Math.max(0, state.focusEnd - Date.now());
  function toggleFocus() {
    state.focusEnd = focusLeft() ? 0 : Date.now() + FOCUS_MINUTES * 60000;
    store.set('local', { focusEnd: state.focusEnd });
    renderStatus();
  }
  function focusRing() {
    const done = focusLeft() ? 1 - focusLeft() / (FOCUS_MINUTES * 60000) : 0;
    const s = svg('svg', { width: 18, height: 18, viewBox: '0 0 20 20', 'aria-hidden': 'true' });
    s.append(
      svg('circle', { cx: 10, cy: 10, r: 7.5, fill: 'none', stroke: 'rgba(255,255,255,.14)', 'stroke-width': 2.5 }),
      svg('circle', { cx: 10, cy: 10, r: 7.5, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 2.5, 'stroke-linecap': 'round', pathLength: 100, 'stroke-dasharray': `${done * 100} 100`, transform: 'rotate(-90 10 10)' }),
    );
    return s;
  }
  function focusText() {
    const ms = focusLeft();
    if (!ms) return `Start ${FOCUS_MINUTES} min`;
    const s = Math.ceil(ms / 1000);
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} left`;
  }

  /* ---------- status pill + card ---------- */
  function row(lead, label, value, onclick) {
    return el(onclick ? 'button' : 'div', { class: 'srow', ...(onclick ? { type: 'button', onclick } : {}) }, [
      el('span', { class: 'lead' }, lead),
      el('span', { class: 'label', text: label }),
      el('span', { class: 'value', text: value }),
    ]);
  }
  function bars() {
    const b = el('span', { class: 'bars' });
    [8, 14, 10].forEach((h) => { const i = el('i'); i.style.height = `${h}px`; b.append(i); });
    return b;
  }
  function renderStatus() {
    const pill = $('#status-pill'), card = $('#status-card');
    const rows = [];
    const unit = useFahrenheit ? '°F' : '°C';
    if (state.weather) rows.push(row(icon(ICON.cloud), describeWeather(state.weather.code), `${state.weather.temp}${unit}`));
    else if (state.askCity) rows.push(cityRow());
    else if (navigator.geolocation) rows.push(row(icon(ICON.pin), 'Weather and sun times', 'Use my location', askLocation));
    rows.push(row(focusRing(), 'Focus', focusText(), toggleFocus));
    if (state.playing) {
      const p = state.playing;
      rows.push(row(bars(), p.title, 'Playing', () => { api.tabs.update(p.id, { active: true }); api.windows.update(p.windowId, { focused: true }); }));
    }
    card.replaceChildren(...rows);

    const running = focusLeft() > 0;
    const head = state.weather && !running
      ? [icon(ICON.cloud), `${state.weather.temp}°`]
      : [focusRing(), running ? focusText() : 'Focus'];
    pill.replaceChildren(...head.map((h) => (typeof h === 'string' ? el('span', { text: h }) : h)));
    if (rows.length > 1) pill.append(el('span', { class: 'more', text: `+${rows.length - 1}` }));
    pill.setAttribute('aria-label', 'Show weather, focus timer and music');
    pill.setAttribute('aria-expanded', String(state.statusOpen));
    pill.hidden = false;
    card.hidden = !state.statusOpen;
  }
  async function refreshPlaying() {
    if (!api.tabs) return;
    const [tab] = await api.tabs.query({ audible: true });
    state.playing = tab ? { id: tab.id, windowId: tab.windowId, title: tab.title || 'A tab' } : null;
  }

  /* ---------- start ---------- */
  async function init() {
    buildAccents();
    renderClock();

    const [sync, local] = await Promise.all([store.get('sync', ['accent']), store.get('local', ['loc', 'weather', 'focusEnd'])]);
    state.loc = local.loc || null;
    state.weather = local.weather || null;
    state.focusEnd = local.focusEnd || 0;
    applyAccent(Number.isInteger(sync.accent) && ACCENTS[sync.accent] ? sync.accent : 0);

    $('#search').addEventListener('submit', submitSearch);
    document.querySelectorAll('.modes button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
    document.addEventListener('keydown', (e) => {
      if (e.key === '/' && !/^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName)) { e.preventDefault(); $('#q').focus(); }
      if (e.key === 'Escape' && state.statusOpen) { state.statusOpen = false; renderStatus(); }
    });
    $('#status-pill').addEventListener('click', () => { state.statusOpen = !state.statusOpen; renderStatus(); });
    window.addEventListener('resize', renderSky);

    await refreshPlaying();
    renderStatus();
    refreshWeather(false);

    const closed = await recentlyClosed().catch(() => []);
    renderChips(closed);
    renderDock(closed).catch((err) => console.warn('Aurora: dock unavailable', err));

    let lastMinute = -1;
    setInterval(() => {
      const m = new Date().getMinutes();
      if (m !== lastMinute) { lastMinute = m; renderClock(); renderSky(); }
      const typing = document.activeElement && document.activeElement.id === 'city';
      if (!typing && (focusLeft() || state.focusEnd)) {
        if (!focusLeft()) { state.focusEnd = 0; store.set('local', { focusEnd: 0 }); }
        renderStatus();
      }
    }, 1000);
  }

  init();
})();
