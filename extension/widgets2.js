/* More Aurora widgets: things Chrome knows, daily habits, handy tools, the sky, and live data.
   Same shape as widgets.js. A type may add available() → false to stay out of the gallery
   (for example where the Aurora app has no equivalent of a Chrome feature). */
(() => {
  const A = window.Aurora;
  const { el, svg, icon, ICON, uid, api } = A;
  const T = A.types;
  const isExt = typeof chrome !== 'undefined' && !!(chrome.runtime && chrome.runtime.id) && location.protocol === 'chrome-extension:';
  const adding = new Set();

  const I = {
    tabs: '<rect x="3.5" y="7" width="17" height="12.5" rx="2.5"/><path d="M3.5 11h17M7 4.500h10"/>',
    book: '<path d="M5 4.500h10a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z"/><path d="M5 16.500a3 3 0 0 1 3-3h10"/>',
    flame: '<path d="M12 3c1 3.500 4.500 5 4.500 9.500a4.500 4.500 0 0 1-9 0c0-2 1-3 1.500-4.500C10 9.500 11.500 6.500 12 3z"/>',
    drop: '<path d="M12 3.500c3.500 4.200 5.500 7 5.500 10a5.500 5.500 0 0 1-11 0c0-3 2-5.800 5.500-10z"/>',
    stretch: '<circle cx="12" cy="5" r="2"/><path d="M5 9l7 2 7-2M12 11v5l-3 5M12 16l3 5"/>',
    eye: '<path d="M2.500 12s3.500-6.500 9.500-6.500 9.500 6.500 9.500 6.500-3.500 6.500-9.500 6.500S2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>',
    quote: '<path d="M5 17v-4.500C5 9 6.500 7 9.500 6.500M14 17v-4.500C14 9 15.500 7 18.500 6.500"/><path d="M5 12.500h4V17H5zM14 12.500h4V17h-4z"/>',
    calc: '<rect x="5" y="3.500" width="14" height="17" rx="3"/><path d="M8.500 7.500h7M8.500 12h.01M12 12h.01M15.500 12h.01M8.500 16h.01M12 16h.01M15.500 16h.01" stroke-width="2.200"/>',
    ring: '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 8 8"/>',
    music: '<path d="M9 18V6l10-2v12"/><circle cx="6.500" cy="18" r="2.500"/><circle cx="16.500" cy="16" r="2.500"/>',
    rise: '<path d="M3 18h18M6.500 18a5.500 5.500 0 0 1 11 0M12 3v6M9 6l3-3 3 3"/>',
    sset: '<path d="M3 18h18M6.500 18a5.500 5.500 0 0 1 11 0M12 9V3M9 6l3 3 3-3"/>',
    air: '<path d="M3.500 9h10a2.500 2.500 0 1 0-2.500-2.500M3.500 13h14a2.500 2.500 0 1 1-2.500 2.500M3.500 17h6"/>',
    chart: '<path d="M4 19.500h16M5 15l4-4 3.500 3 6-7"/><path d="M15 7h3.500v3.500"/>',
    score: '<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500v17M3.500 12h17"/>',
    next: '<path d="M6 6v12l9-6z" fill="currentColor"/><path d="M18 6v12"/>',
    prev: '<path d="M18 6v12l-9-6z" fill="currentColor"/><path d="M6 6v12"/>',
    minus: '<path d="M5 12h14"/>',
    up: '<path d="M6 15l6-7 6 7z" fill="currentColor" stroke="none"/>',
    down: '<path d="M6 9l6 7 6-7z" fill="currentColor" stroke="none"/>',
  };

  const head = (w, def, extra) => el('div', { class: 'w-head' }, [el('span', { class: 'w-title', text: w.data.title || def }), extra || null]);
  const meta = (text) => el('span', { class: 'w-meta', text });
  const empty = (text) => el('div', { class: 'w-empty', text });
  const hint = (text) => el('p', { class: 'w-hint', text });
  const iconBtn = (label, ic, onclick, cls = '', size = 15) => el('button', { type: 'button', class: `x-ibtn ${cls}`, 'aria-label': label, title: label, onclick }, icon(ic, size));
  const dayKey = (d = new Date()) => d.toLocaleDateString('en-CA');
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
  const fmtTime = (d) => d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const bar = (pct, color) => el('div', { class: 'x-bar' }, el('span', { style: `width:${Math.max(0, Math.min(100, pct))}%${color ? `;background:${color}` : ''}` }));
  function ringNode(pct, inner, cls = '') {
    const r = svg('svg', { viewBox: '0 0 100 100', 'aria-hidden': 'true' });
    r.append(
      svg('circle', { cx: 50, cy: 50, r: 43, fill: 'none', stroke: 'rgba(255,255,255,.14)', 'stroke-width': 7 }),
      svg('circle', { cx: 50, cy: 50, r: 43, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 7, 'stroke-linecap': 'round', pathLength: 100, 'stroke-dasharray': `${Math.max(0, Math.min(100, pct))} 100`, transform: 'rotate(-90 50 50)' }),
    );
    return el('div', { class: `x-ring ${cls}` }, [r, el('div', { class: 'x-ring-in' }, inner)]);
  }
  function sparkNode(vals, w, h, color, fill) {
    const s = svg('svg', { class: 'x-spark', width: w, height: h, viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' });
    const v = vals.filter((x) => typeof x === 'number' && Number.isFinite(x));
    if (v.length < 2) return s;
    const lo = Math.min(...v), hi = Math.max(...v);
    const d = v.map((y, i) => `${i ? 'L' : 'M'}${((i * w) / (v.length - 1)).toFixed(1)} ${(h - 3 - ((y - lo) / (hi - lo || 1)) * (h - 6)).toFixed(1)}`).join(' ');
    if (fill) s.append(svg('path', { d: `${d} L${w} ${h} L0 ${h} Z`, fill: color, opacity: 0.16 }));
    s.append(svg('path', { d, fill: 'none', stroke: color, 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'vector-effect': 'non-scaling-stroke' }));
    return s;
  }
  // Re-render a widget now and then so data that comes from the network stays fresh.
  const refill = (every) => function tick(w, node) {
    const last = +node.dataset.at || 0;
    if (!last) { node.dataset.at = Date.now(); return; }
    if (Date.now() - last > every) { node.dataset.at = Date.now(); A.fillWidget(w); }
  };

  /* ---------- data from the network, kept between new tabs ---------- */
  const slots = new Map();
  function use(key, ttl, fn, type) {
    let s = slots.get(key);
    if (!s) { s = { v: null, at: 0, tried: 0, err: false, busy: false }; slots.set(key, s); }
    const wait = s.err ? Math.min(ttl, 60000) : ttl;
    if (!s.busy && (!s.tried || Date.now() - s.tried > wait)) {
      s.busy = true;
      (async () => {
        let fresh = false;
        try {
          if (!s.tried && api.storage) {
            const got = (await api.storage.local.get(`wc:${key}`))[`wc:${key}`];
            if (got && got.at) { s.v = got.v; s.at = got.at; fresh = Date.now() - got.at < ttl; }
          }
          if (!fresh) {
            s.v = await fn();
            s.at = Date.now();
            if (api.storage) api.storage.local.set({ [`wc:${key}`]: { at: s.at, v: s.v } });
          }
          s.err = false;
        } catch (err) {
          console.warn('Aurora: could not load', key, err);
          s.err = true;
        }
        s.tried = fresh ? s.at : Date.now();
        s.busy = false;
        A.refreshType(type);
      })();
    }
    return s;
  }
  async function getJson(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${res.status}`);
    return res.json();
  }
  // Shared "where are you" prompt for the sky widgets.
  function needsPlace(w, body, name) {
    if (A.weather.loc) return false;
    body.append(head(w, name), el('div', { class: 'w-center' }, [
      hint('Needs your location.'),
      el('button', { type: 'button', class: 'btn small', text: 'Use my location', onclick: () => A.weather.locate() }),
      hint('Or set a city in the Weather widget.'),
    ]));
    return true;
  }
  const failed = (w, body, name, slot, what) => {
    if (slot.v) return false;
    body.append(head(w, name), empty(slot.err ? `${what} is unavailable right now.` : 'Loading…'));
    return true;
  };

  /* ---------- Recently visited ---------- */
  T.recent = {
    name: 'Recently visited', blurb: 'Your last few sites', icon: ICON.history, sizes: ['s'], size: 's',
    available: () => !!api.history,
    sites: null,
    load() {
      if (this.loading) return;
      this.loading = true;
      api.history.search({ text: '', maxResults: 60, startTime: Date.now() - 7 * 864e5 }).then((items) => {
        const seen = new Set();
        this.sites = items.filter((i) => /^https?:/.test(i.url)).map((i) => ({ url: i.url, title: i.title || hostOf(i.url) }))
          .filter((i) => !seen.has(hostOf(i.url) + i.title) && seen.add(hostOf(i.url) + i.title)).slice(0, 4);
      }).catch(() => { this.sites = []; }).finally(() => { this.loading = false; A.refreshType('recent'); });
    },
    render(w, body) {
      body.append(head(w, 'Recent'));
      if (!this.sites) { this.load(); body.append(empty('Loading…')); return; }
      if (!this.sites.length) { body.append(empty('Sites you visit will show up here.')); return; }
      body.append(el('div', { class: 'rc-list' }, this.sites.map((s) => el('a', { class: 'rc-item', href: s.url, title: s.title }, [
        el('img', { src: api.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(s.url)}&size=32`), alt: '', width: 20, height: 20 }),
        el('span', { text: s.title }),
      ]))));
    },
  };

  /* ---------- Open tabs ---------- */
  T.tabs = {
    name: 'Open tabs', blurb: 'How many, and where', icon: I.tabs, sizes: ['s', 't'], size: 's',
    available: () => !!api.tabs,
    list: null,
    load() {
      if (this.loading) return;
      this.loading = true;
      api.tabs.query({}).then((t) => { this.list = t; }).catch(() => { this.list = []; }).finally(() => { this.loading = false; this.at = Date.now(); A.refreshType('tabs'); });
    },
    render(w, body) {
      body.append(head(w, 'Open tabs'));
      if (!this.list) { this.load(); body.append(empty('Loading…')); return; }
      const tabs = this.list;
      const wins = new Set(tabs.map((t) => t.windowId)).size;
      const stale = tabs.filter((t) => t.lastAccessed && Date.now() - t.lastAccessed > 3 * 864e5).length;
      body.append(
        el('div', { class: 'tb-num', text: String(tabs.length) }),
        el('div', { class: 'x-sub', text: `in ${wins} window${wins === 1 ? '' : 's'}` }),
      );
      if (w.size === 's') {
        if (stale) body.append(el('div', { class: 'tb-stale', text: `${stale} not used in 3 days` }));
        return;
      }
      const by = new Map();
      for (const t of tabs) { const h = hostOf(t.url || '') || 'Other pages'; by.set(h, (by.get(h) || 0) + 1); }
      const top = [...by.entries()].sort((a, b) => b[1] - a[1]);
      const rows = top.slice(0, 4);
      const rest = top.slice(4).reduce((n, x) => n + x[1], 0);
      if (rest) rows.push(['Everything else', rest]);
      const max = Math.max(...rows.map((r) => r[1]), 1);
      body.append(el('div', { class: 'tb-sites' }, rows.map(([h, n]) => el('div', { class: 'tb-site' }, [
        el('div', { class: 'tb-row' }, [el('span', { text: h }), el('span', { text: String(n) })]),
        bar((n / max) * 100),
      ]))));
      const seen = new Set();
      const dupes = tabs.filter((t) => t.url && !t.pinned && !t.active && (seen.has(t.url) || !seen.add(t.url)));
      const foot = el('div', { class: 'x-foot' });
      if (dupes.length && api.tabs.remove) {
        foot.append(el('button', {
          type: 'button', class: 'btn small ghost', text: `Close ${dupes.length} duplicate${dupes.length === 1 ? '' : 's'}`,
          onclick: async () => { await api.tabs.remove(dupes.map((t) => t.id)); A.toast(`Closed ${dupes.length} duplicate tab${dupes.length === 1 ? '' : 's'}.`); this.load(); },
        }));
      } else if (stale) foot.append(el('div', { class: 'tb-stale', text: `${stale} not used in 3 days` }));
      body.append(foot);
    },
    tick(w, node) { if (Date.now() - (T.tabs.at || 0) > 20000 && !node.contains(document.activeElement)) T.tabs.load(); },
  };

  /* ---------- Reading list (Chrome's own) ---------- */
  T.reading = {
    name: 'Reading list', blurb: 'Up next from Chrome', icon: I.book, sizes: ['s'], size: 's',
    available: () => isExt && !!chrome.readingList,
    items: null, skip: 0,
    load() {
      chrome.readingList.query({ hasBeenRead: false }).then((x) => { this.items = x.sort((a, b) => b.creationTime - a.creationTime); })
        .catch(() => { this.items = []; }).finally(() => A.refreshType('reading'));
    },
    render(w, body) {
      const items = this.items;
      if (!items) { this.load(); body.append(head(w, 'Read later'), empty('Loading…')); return; }
      body.append(head(w, 'Read later', items.length ? meta(`${items.length} left`) : null));
      if (!items.length) { body.append(hint('Nothing waiting. Right-click a tab and choose “Add tab to reading list”.')); return; }
      const it = items[this.skip % items.length];
      body.append(
        el('div', { class: 'rl-title', text: it.title }),
        el('div', { class: 'x-sub', text: hostOf(it.url) }),
        el('div', { class: 'x-foot x-row' }, [
          el('button', {
            type: 'button', class: 'btn small', text: 'Read',
            onclick: async () => { try { await chrome.readingList.updateEntry({ url: it.url, hasBeenRead: true }); } catch { /* still open it */ } location.href = it.url; },
          }),
          items.length > 1 ? el('button', { type: 'button', class: 'btn small ghost', text: 'Skip', onclick: () => { this.skip += 1; A.refreshType('reading'); } }) : null,
        ]),
      );
    },
  };

  /* ---------- Habit tracker ---------- */
  const DOW = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const monday = (d = new Date()) => addDays(d, -((d.getDay() + 6) % 7));
  function streak(h) {
    let d = new Date();
    if (!h.done[dayKey(d)]) d = addDays(d, -1);
    let n = 0;
    while (h.done[dayKey(d)]) { n += 1; d = addDays(d, -1); }
    return n;
  }
  const streakNode = (n, long) => el('span', { class: `hb-streak${n ? '' : ' none'}`, title: `${n} day streak` }, [icon(I.flame, 13), el('span', { text: long ? `${n} day streak` : String(n) })]);
  T.habits = {
    name: 'Habits', blurb: 'Tick off each day', icon: I.flame, sizes: ['s', 'w', 'l'], size: 's', renamable: true,
    init: () => ({ habits: [], sel: 0 }),
    render(w, body, ctx) {
      const d = w.data;
      d.habits = d.habits || [];
      const toggle = (h, key) => { if (h.done[key]) delete h.done[key]; else h.done[key] = 1; ctx.save(); ctx.refresh(); };
      const today = dayKey();
      const week = (h, labels) => el('div', { class: 'hb-week' }, DOW.map((l, i) => {
        const day = addDays(monday(), i), key = dayKey(day), future = key > today;
        return el('span', { class: 'hb-day' }, [
          el('button', {
            type: 'button', class: `hb-dot${h.done[key] ? ' on' : ''}${key === today ? ' today' : ''}`, disabled: future,
            'aria-pressed': String(!!h.done[key]), 'aria-label': `${h.name}, ${day.toLocaleDateString([], { weekday: 'long' })}`,
            onclick: () => toggle(h, key),
          }, h.done[key] ? icon(ICON.check, 11) : null),
          labels ? el('span', { text: l }) : null,
        ]);
      }));
      const max = w.size === 'w' ? 3 : 1;
      if (!d.habits.length || adding.has(w.id)) {
        const input = el('input', { type: 'text', placeholder: 'Name a habit', 'aria-label': 'Habit name', maxlength: 40, autocomplete: 'off' });
        body.append(head(w, 'Habits'), hint(d.habits.length ? 'Add another habit.' : 'What do you want to do every day?'), el('form', {
          class: 'w-add',
          onsubmit: (e) => {
            e.preventDefault();
            const name = input.value.trim();
            if (!name) return;
            d.habits.push({ id: uid(), name, done: {} });
            d.sel = d.habits.length - 1;
            adding.delete(w.id);
            ctx.save();
            ctx.refresh();
          },
        }, [icon(ICON.plus, 14), input]));
        if (d.habits.length) body.append(el('button', { type: 'button', class: 'w-link', text: 'Cancel', onclick: () => { adding.delete(w.id); ctx.refresh(); } }));
        return;
      }
      const h = d.habits[Math.min(d.sel || 0, d.habits.length - 1)];
      if (w.size === 's') {
        body.append(head(w, 'Habit'), el('div', { class: 'hb-name', text: h.name }), streakNode(streak(h), true), el('div', { class: 'x-foot' }, week(h, true)));
        return;
      }
      if (w.size === 'w') {
        body.append(head(w, 'Habits', meta('This week')), el('div', { class: 'hb-rows' }, d.habits.slice(0, max).map((x) => el('div', { class: 'hb-row' }, [
          el('span', { class: 'hb-rname', text: x.name, title: x.name }), week(x, false), streakNode(streak(x), false),
        ]))), el('div', { class: 'hb-row hb-labels x-foot' }, [el('span'), el('div', { class: 'hb-week' }, DOW.map((l) => el('span', { text: l }))), el('span')]));
        return;
      }
      const now = new Date(), y = now.getFullYear(), m = now.getMonth();
      const days = new Date(y, m + 1, 0).getDate(), lead = (new Date(y, m, 1).getDay() + 6) % 7;
      const grid = el('div', { class: 'hb-month' });
      for (let i = 0; i < lead; i += 1) grid.append(el('span'));
      let inMonth = 0;
      for (let n = 1; n <= days; n += 1) {
        const day = new Date(y, m, n), key = dayKey(day);
        if (h.done[key]) inMonth += 1;
        grid.append(el('button', {
          type: 'button', class: `hb-cell${h.done[key] ? ' on' : ''}${key === today ? ' today' : ''}`, disabled: key > today, text: String(n),
          'aria-pressed': String(!!h.done[key]), 'aria-label': `${h.name}, ${day.toLocaleDateString([], { month: 'long', day: 'numeric' })}`,
          onclick: () => toggle(h, key),
        }));
      }
      body.append(
        head(w, 'Habit', meta(now.toLocaleDateString([], { month: 'long' }))),
        el('div', { class: 'x-row hb-top' }, [
          el('div', { class: 'hb-name big', text: h.name }),
          el('button', { type: 'button', class: `btn small${h.done[today] ? ' ghost' : ''}`, text: h.done[today] ? 'Done today' : 'Mark today', 'aria-pressed': String(!!h.done[today]), onclick: () => toggle(h, today) }),
        ]),
        grid,
        el('div', { class: 'x-stats x-foot' }, [[streak(h), 'day streak'], [inMonth, 'days this month'], [`${Math.round((inMonth / now.getDate()) * 100)}%`, 'of days so far']]
          .map(([a, b]) => el('div', {}, [el('b', { text: String(a) }), el('span', { text: b })]))),
      );
    },
    menu: (w, ctx) => {
      const d = w.data, items = [];
      if (d.habits.length > 1 && w.size !== 'w') items.push({ label: 'Show', choices: d.habits.slice(0, 3).map((h, i) => [i, h.name.slice(0, 10)]), get: () => d.sel || 0, set: (v) => { d.sel = v; ctx.save(); ctx.refresh(); } });
      if (d.habits.length < 3) items.push({ label: 'Add a habit', icon: ICON.plus, action: () => { adding.add(w.id); ctx.refresh(); const i = document.querySelector(`.widget[data-id="${w.id}"] input`); if (i) i.focus(); } });
      for (const h of d.habits) items.push({ label: `Remove “${h.name}”`, icon: ICON.trash, action: () => { d.habits = d.habits.filter((x) => x !== h); d.sel = 0; ctx.save(); ctx.refresh(); } });
      return items;
    },
  };

  /* ---------- Water and breaks ---------- */
  const STRETCH_EVERY = 60 * 60000, STRETCH_GOAL = 4, EYES_GOAL = 6;
  const untilStretch = (d) => Math.max(0, Math.ceil(((d.nextStretch || 0) - Date.now()) / 60000));
  const stretchText = (d) => (untilStretch(d) ? `Stretch in ${untilStretch(d)} min` : 'Time to stretch');
  T.water = {
    name: 'Water and breaks', blurb: 'Glasses, stretches, eyes', icon: I.drop, sizes: ['s', 'w', 't'], size: 's',
    init: () => ({ day: dayKey(), water: 0, goal: 8, stretch: 0, eyes: 0, nextStretch: Date.now() + STRETCH_EVERY }),
    render(w, body, ctx) {
      const d = w.data;
      if (d.day !== dayKey()) { Object.assign(d, { day: dayKey(), water: 0, stretch: 0, eyes: 0, nextStretch: Date.now() + STRETCH_EVERY }); A.save(); }
      const set = (patch) => { Object.assign(d, patch); ctx.save(); ctx.refresh(); };
      const addWater = (n) => set({ water: Math.max(0, Math.min(d.goal * 2, d.water + n)) });
      const doStretch = () => set({ stretch: d.stretch + 1, nextStretch: Date.now() + STRETCH_EVERY });
      if (w.size === 's') {
        body.append(head(w, 'Water'), el('div', { class: 'wt-small' }, [
          ringNode((d.water / d.goal) * 100, [el('b', { text: String(d.water) }), el('span', { text: `of ${d.goal}` })], 'wt-ring'),
          el('div', { class: 'wt-pm' }, [iconBtn('Add a glass', ICON.plus, () => addWater(1), 'primary big', 18), iconBtn('Remove a glass', I.minus, () => addWater(-1), 'big', 18)]),
        ]));
        return;
      }
      if (w.size === 'w') {
        body.append(
          head(w, 'Water', meta(`${d.water} of ${d.goal} glasses`)),
          el('div', { class: 'wt-glasses' }, [
            ...Array.from({ length: d.goal }, (_, i) => el('button', {
              type: 'button', class: `wt-glass${i < d.water ? ' on' : ''}`, 'aria-label': `${i + 1} glass${i ? 'es' : ''}`, 'aria-pressed': String(i < d.water),
              onclick: () => set({ water: d.water === i + 1 ? i : i + 1 }),
            }, icon(I.drop, 22))),
            iconBtn('Add a glass', ICON.plus, () => addWater(1), 'primary', 16),
          ]),
          el('div', { class: 'wt-break x-foot' }, [
            el('span', { class: 'wt-bicon' }, icon(I.stretch, 20)),
            el('span', { class: 'wt-btext' }, [el('b', { class: 'wt-next', text: stretchText(d) }), el('span', { text: `${d.stretch} of ${STRETCH_GOAL} breaks taken today` })]),
            el('button', { type: 'button', class: 'btn small ghost', text: untilStretch(d) ? 'Take it now' : 'Done', onclick: doStretch }),
          ]),
        );
        return;
      }
      const row = (ic, name, n, goal, sub, color, add) => el('div', { class: 'wt-count' }, [
        el('div', { class: 'x-row' }, [el('span', { class: 'wt-cicon', style: `color:${color}` }, icon(ic, 18)), el('b', { text: name }), iconBtn(`Add one: ${name}`, ICON.plus, add, '', 13)]),
        bar((n / goal) * 100, color),
        el('span', { class: sub.cls || '', text: sub.text }),
      ]);
      body.append(head(w, 'Today'), el('div', { class: 'wt-counts' }, [
        row(I.drop, 'Water', d.water, d.goal, { text: `${d.water} of ${d.goal} glasses` }, 'var(--accent)', () => addWater(1)),
        row(I.stretch, 'Stretch', d.stretch, STRETCH_GOAL, { cls: 'wt-next2', text: `${d.stretch} of ${STRETCH_GOAL} · ${untilStretch(d) ? `next in ${untilStretch(d)} min` : 'time for one'}` }, '#ffc98a', doStretch),
        row(I.eye, 'Rest your eyes', d.eyes, EYES_GOAL, { text: `${d.eyes} of ${EYES_GOAL} · look far away for 20 s` }, '#c4b5fd', () => set({ eyes: d.eyes + 1 })),
      ]), el('div', { class: 'x-sub x-foot', text: 'Resets at midnight' }));
    },
    tick(w, node) {
      const d = w.data;
      if (d.day !== dayKey()) { A.fillWidget(w); return; }
      const a = node.querySelector('.wt-next');
      if (a && a.textContent !== stretchText(d)) A.fillWidget(w);
      const b = node.querySelector('.wt-next2');
      if (b && !b.textContent.endsWith(untilStretch(d) ? `next in ${untilStretch(d)} min` : 'time for one')) A.fillWidget(w);
    },
    menu: (w, ctx) => [{ label: 'Glasses a day', choices: [[6, '6'], [8, '8'], [10, '10'], [12, '12']], get: () => w.data.goal, set: (v) => { w.data.goal = v; ctx.save(); ctx.refresh(); } }],
  };

  /* ---------- Quote or word of the day ---------- */
  const WORDS = [
    ['petrichor', 'PET-ri-kor', 'noun', 'The smell of rain on dry ground.', 'Petrichor rose from the garden after the first shower.'],
    ['ephemeral', 'ih-FEM-er-ul', 'adjective', 'Lasting for a very short time.', 'The ephemeral colours of sunset were gone in minutes.'],
    ['halcyon', 'HAL-see-un', 'adjective', 'Calm, peaceful and happy.', 'She remembered the halcyon days of that summer.'],
    ['serendipity', 'ser-en-DIP-i-tee', 'noun', 'Finding something good without looking for it.', 'By pure serendipity, the café had one table left.'],
    ['luminous', 'LOO-mi-nus', 'adjective', 'Full of light; shining.', 'A luminous moon hung over the bay.'],
    ['mellifluous', 'meh-LIF-loo-us', 'adjective', 'Sweet and smooth to hear.', 'Her mellifluous voice filled the hall.'],
    ['wanderlust', 'WON-der-lust', 'noun', 'A strong wish to travel.', 'Every spring his wanderlust came back.'],
    ['gossamer', 'GOSS-uh-mer', 'adjective', 'Very light, thin and delicate.', 'Gossamer threads of mist lay over the field.'],
    ['solstice', 'SOL-stiss', 'noun', 'The longest or shortest day of the year.', 'They lit a fire for the winter solstice.'],
    ['zenith', 'ZEN-ith', 'noun', 'The highest point; the point of the sky right overhead.', 'At noon the sun reached its zenith.'],
    ['sonorous', 'SON-er-us', 'adjective', 'Deep, full and rich in sound.', 'The sonorous bell rang across the valley.'],
    ['resilient', 'ri-ZIL-yent', 'adjective', 'Able to recover quickly from difficulty.', 'The resilient little tree grew back after the storm.'],
    ['lucid', 'LOO-sid', 'adjective', 'Clear and easy to understand.', 'He gave a lucid account of what happened.'],
    ['verdant', 'VER-dnt', 'adjective', 'Green with growing plants.', 'The path wound through verdant hills.'],
    ['tranquil', 'TRANG-kwil', 'adjective', 'Free from disturbance; calm.', 'The lake was tranquil at dawn.'],
    ['ebullient', 'ih-BULL-yent', 'adjective', 'Cheerful and full of energy.', 'The ebullient crowd sang all the way home.'],
    ['quiescent', 'kwee-ESS-ent', 'adjective', 'Quiet and at rest.', 'The volcano has been quiescent for a century.'],
    ['limpid', 'LIM-pid', 'adjective', 'Completely clear and transparent.', 'Fish darted through the limpid water.'],
    ['equanimity', 'ek-wuh-NIM-i-tee', 'noun', 'Calmness, especially under strain.', 'She took the bad news with equanimity.'],
    ['penumbra', 'peh-NUM-bruh', 'noun', 'The lighter outer part of a shadow.', 'We stood in the penumbra of the old oak.'],
    ['susurrus', 'soo-SUR-us', 'noun', 'A soft whispering or rustling sound.', 'A susurrus of leaves followed the breeze.'],
    ['gloaming', 'GLOH-ming', 'noun', 'Twilight; dusk.', 'They walked home in the gloaming.'],
    ['eventide', 'EE-ven-tide', 'noun', 'The end of the day; evening.', 'Lamps were lit at eventide.'],
    ['apricity', 'uh-PRISS-i-tee', 'noun', 'The warmth of the sun in winter.', 'The cat stretched out to enjoy the apricity.'],
    ['crepuscular', 'kreh-PUS-kyoo-lar', 'adjective', 'Of or like twilight; active at dusk and dawn.', 'Deer are crepuscular animals.'],
    ['alpenglow', 'AL-pen-gloh', 'noun', 'The rosy light on mountain tops at sunrise or sunset.', 'Alpenglow turned the peaks pink.'],
    ['lambent', 'LAM-bent', 'adjective', 'Glowing or flickering softly.', 'Lambent firelight moved on the walls.'],
    ['reverie', 'REV-er-ee', 'noun', 'A pleasant daydream.', 'The train whistle broke his reverie.'],
    ['vespertine', 'VES-per-tine', 'adjective', 'Of the evening; opening or active in the evening.', 'The garden filled with vespertine flowers.'],
    ['effulgent', 'ih-FULL-jent', 'adjective', 'Shining brightly; radiant.', 'An effulgent sunrise lit the harbour.'],
    ['numinous', 'NOO-mi-nus', 'adjective', 'Giving a sense of wonder or awe.', 'The old forest had a numinous stillness.'],
  ];
  const QUOTES = [
    ['The sun is new each day.', 'Heraclitus'],
    ['Well begun is half done.', 'Aristotle'],
    ['A journey of a thousand miles begins with a single step.', 'Lao Tzu'],
    ['Fortune favours the bold.', 'Virgil'],
    ['While there’s life, there’s hope.', 'Cicero'],
    ['The unexamined life is not worth living.', 'Socrates'],
    ['Waste no more time arguing what a good man should be. Be one.', 'Marcus Aurelius'],
    ['It is not that we have a short time to live, but that we waste a lot of it.', 'Seneca'],
    ['No man ever steps in the same river twice.', 'Heraclitus'],
    ['He who has a why to live can bear almost any how.', 'Friedrich Nietzsche'],
    ['The only way to have a friend is to be one.', 'Ralph Waldo Emerson'],
    ['I dwell in possibility.', 'Emily Dickinson'],
    ['Hope is the thing with feathers.', 'Emily Dickinson'],
    ['There is nothing either good or bad, but thinking makes it so.', 'William Shakespeare'],
    ['The best way out is always through.', 'Robert Frost'],
    ['Nothing great was ever achieved without enthusiasm.', 'Ralph Waldo Emerson'],
    ['Adopt the pace of nature: her secret is patience.', 'Ralph Waldo Emerson'],
    ['Our life is what our thoughts make it.', 'Marcus Aurelius'],
    ['Begin at once to live, and count each separate day as a separate life.', 'Seneca'],
    ['Dwell on the beauty of life. Watch the stars, and see yourself running with them.', 'Marcus Aurelius'],
    ['The harder the conflict, the more glorious the triumph.', 'Thomas Paine'],
    ['I am not afraid of storms, for I am learning how to sail my ship.', 'Louisa May Alcott'],
    ['Tomorrow is a new day with no mistakes in it yet.', 'L. M. Montgomery'],
    ['Our life is frittered away by detail. Simplify, simplify.', 'Henry David Thoreau'],
    ['Great things are done by a series of small things brought together.', 'Vincent van Gogh'],
    ['A thing of beauty is a joy for ever.', 'John Keats'],
    ['To see a world in a grain of sand, and a heaven in a wild flower.', 'William Blake'],
    ['They can because they think they can.', 'Virgil'],
    ['Lost time is never found again.', 'Benjamin Franklin'],
    ['Energy and persistence conquer all things.', 'Benjamin Franklin'],
    ['We know what we are, but know not what we may be.', 'William Shakespeare'],
    ['What is done in love is done well.', 'Vincent van Gogh'],
    ['The mind is its own place.', 'John Milton'],
  ];
  const dayOfYear = (d = new Date()) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 0)) / 864e5);
  T.quote = {
    name: 'Quote or word', blurb: 'A new one each day', icon: I.quote, sizes: ['s', 'w', 't'], size: 's',
    render(w, body) {
      const n = dayOfYear() + new Date().getFullYear();
      if (w.size === 'w') {
        const [text, who] = QUOTES[n % QUOTES.length];
        body.append(head(w, 'Quote of the day'), el('blockquote', { class: `qt-quote${text.length > 60 ? ' long' : ''}`, text: `“${text}”` }), el('div', { class: 'x-row' }, [
          el('span', { class: 'qt-who', text: who }),
          el('button', { type: 'button', class: 'btn small ghost', text: 'Copy', onclick: () => navigator.clipboard.writeText(`“${text}” ${who}`).then(() => A.toast('Quote copied.'), () => A.toast('Could not copy.')) }),
        ]));
        return;
      }
      const [word, say, kind, def, eg] = WORDS[n % WORDS.length];
      body.append(head(w, 'Word of the day'), el('div', { class: `qt-word${word.length > 10 ? ' long' : ''}`, text: word }));
      if (w.size === 's') { body.append(el('div', { class: 'qt-kind', text: kind }), el('div', { class: 'qt-def', text: def })); return; }
      body.append(el('div', { class: 'qt-kind', text: `${say} · ${kind}` }), el('div', { class: 'qt-def', text: def }), el('div', { class: 'qt-eg', text: `“${eg}”` }), el('div', { class: 'x-sub x-foot', text: 'New word tomorrow' }));
    },
    tick(w, node) { const k = dayKey(); if (node.dataset.day && node.dataset.day !== k) A.fillWidget(w); node.dataset.day = k; },
  };

  /* ---------- Calculator and converter ---------- */
  // A small parser, so nothing typed here is ever run as code.
  function calc(src) {
    const s = src.replace(/[×xX]/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/,/g, '').replace(/\s+/g, '');
    if (!s) return null;
    let i = 0;
    const peek = () => s[i];
    function atom() {
      if (peek() === '(') { i += 1; const v = sum(); if (peek() !== ')') throw new Error('paren'); i += 1; return v; }
      if (peek() === '-') { i += 1; return -atom(); }
      if (peek() === '+') { i += 1; return atom(); }
      const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i));
      if (!m) throw new Error('number');
      i += m[0].length;
      let v = parseFloat(m[0]);
      while (peek() === '%') { i += 1; v /= 100; }
      return v;
    }
    function power() { const b = atom(); if (peek() === '^') { i += 1; return b ** power(); } return b; }
    function product() { let v = power(); while (peek() === '*' || peek() === '/') { const op = s[i]; i += 1; const r = power(); v = op === '*' ? v * r : v / r; } return v; }
    function sum() { let v = product(); while (peek() === '+' || peek() === '-') { const op = s[i]; i += 1; const r = product(); v = op === '+' ? v + r : v - r; } return v; }
    try { const v = sum(); return i === s.length && Number.isFinite(v) ? v : null; } catch { return null; }
  }
  const tidy = (v) => (Math.abs(v) >= 1e12 || (v !== 0 && Math.abs(v) < 1e-6) ? v.toExponential(4) : String(+v.toPrecision(10)).replace(/(\.\d*?[1-9])0+$/, '$1'));
  const pretty = (v) => { const t = tidy(v); if (/e/.test(t)) return t; const [a, b] = t.split('.'); return `${a.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}${b ? `.${b}` : ''}`; };
  const round = (v) => (Math.abs(v) >= 1000 ? Math.round(v) : +v.toPrecision(4));
  const UNITS = {
    temp: { name: 'Temp', units: { c: ['Celsius', '°C'], f: ['Fahrenheit', '°F'], k: ['Kelvin', 'K'] }, def: ['f', 'c'] },
    length: { name: 'Length', units: { mm: ['Millimetres', 'mm', 0.001], cm: ['Centimetres', 'cm', 0.01], m: ['Metres', 'm', 1], km: ['Kilometres', 'km', 1000], in: ['Inches', 'in', 0.0254], ft: ['Feet', 'ft', 0.3048], yd: ['Yards', 'yd', 0.9144], mi: ['Miles', 'mi', 1609.344] }, def: ['mi', 'km'] },
    weight: { name: 'Weight', units: { g: ['Grams', 'g', 1], kg: ['Kilograms', 'kg', 1000], oz: ['Ounces', 'oz', 28.349523125], lb: ['Pounds', 'lb', 453.59237], st: ['Stone', 'st', 6350.29318] }, def: ['lb', 'kg'] },
    volume: { name: 'Volume', units: { ml: ['Millilitres', 'ml', 1], l: ['Litres', 'l', 1000], tsp: ['Teaspoons (US)', 'tsp', 4.92892159375], tbsp: ['Tablespoons (US)', 'tbsp', 14.78676478125], cup: ['Cups (US)', 'cups', 236.5882365], floz: ['Fluid ounces (US)', 'fl oz', 29.5735295625], pt: ['Pints (US)', 'pt', 473.176473], gal: ['Gallons (US)', 'gal', 3785.411784] }, def: ['cup', 'ml'] },
  };
  function convert(cat, from, to, v) {
    if (cat === 'temp') {
      const c = from === 'c' ? v : from === 'f' ? ((v - 32) * 5) / 9 : v - 273.15;
      return to === 'c' ? c : to === 'f' ? (c * 9) / 5 + 32 : c + 273.15;
    }
    const u = UNITS[cat].units;
    return (v * u[from][2]) / u[to][2];
  }
  T.calc = {
    name: 'Calculator', blurb: 'Sums and unit conversions', icon: I.calc, sizes: ['s', 'w'], size: 's', focusOnAdd: true,
    init: () => ({ expr: '', cat: 'temp', from: 'f', to: 'c', val: '72' }),
    render(w, body, ctx) {
      const d = w.data;
      if (w.size === 's') {
        const out = el('output', { class: 'cl-out' });
        const input = el('input', { type: 'text', class: 'x-input', placeholder: '128 × 1.2', autocomplete: 'off', spellcheck: 'false', maxlength: 80, value: d.expr || '' });
        const show = () => {
          const v = calc(input.value);
          out.replaceChildren(...(v === null ? [el('span', { class: 'cl-wait', text: input.value.trim() ? 'Keep typing…' : '' })] : [el('span', { class: 'cl-eq', text: '=' }), el('b', { class: pretty(v).length > 8 ? 'long' : '', text: pretty(v) })]));
        };
        input.addEventListener('input', () => { d.expr = input.value; ctx.save(); show(); });
        show();
        body.append(head(w, 'Calculator'), el('label', { class: 'x-field' }, [el('span', { text: 'Type a sum' }), input]), out);
        return;
      }
      if (!UNITS[d.cat]) Object.assign(d, { cat: 'temp', from: 'f', to: 'c' });
      const cat = UNITS[d.cat];
      if (!cat.units[d.from] || !cat.units[d.to]) [d.from, d.to] = cat.def;
      const sel = (key, label) => el('select', {
        class: 'cv-unit', 'aria-label': label,
        onchange: (e) => { d[key] = e.target.value; ctx.save(); ctx.refresh(); },
      }, Object.entries(cat.units).map(([id, u]) => el('option', { value: id, selected: d[key] === id, text: u[0] })));
      const out = el('output', { class: 'cv-out' });
      const input = el('input', { type: 'text', class: 'x-input cv-in', inputmode: 'decimal', autocomplete: 'off', 'aria-label': 'Amount', maxlength: 20, value: d.val || '' });
      const show = () => {
        const v = calc(input.value);
        out.textContent = v === null ? '–' : `${pretty(round(convert(d.cat, d.from, d.to, v)))} ${cat.units[d.to][1]}`;
        out.classList.toggle('long', out.textContent.length > 11);
      };
      input.addEventListener('input', () => { d.val = input.value; ctx.save(); show(); });
      show();
      body.append(
        head(w, 'Convert'),
        el('div', { class: 'cv-cats', role: 'group', 'aria-label': 'What to convert' }, Object.entries(UNITS).map(([id, c]) => el('button', {
          type: 'button', class: `x-chip${d.cat === id ? ' on' : ''}`, 'aria-pressed': String(d.cat === id), text: c.name,
          onclick: () => { Object.assign(d, { cat: id, from: c.def[0], to: c.def[1] }); ctx.save(); ctx.refresh(); },
        }))),
        el('div', { class: 'cv-main' }, [
          el('div', { class: 'cv-side' }, [sel('from', 'From'), input]),
          el('button', { type: 'button', class: 'x-ibtn', 'aria-label': 'Swap units', title: 'Swap', onclick: () => { [d.from, d.to] = [d.to, d.from]; ctx.save(); ctx.refresh(); } }, el('span', { text: '=' })),
          el('div', { class: 'cv-side' }, [sel('to', 'To'), out]),
        ]),
      );
    },
  };

  /* ---------- Year progress ---------- */
  T.year = {
    name: 'Year progress', blurb: 'How much of the year is gone', icon: I.ring, sizes: ['s', 'w'], size: 's',
    render(w, body) {
      const now = new Date(), y = now.getFullYear();
      const start = new Date(y, 0, 1), end = new Date(y + 1, 0, 1);
      const pct = ((now - start) / (end - start)) * 100;
      const left = Math.ceil((end - now) / 864e5) - 1;
      const leftText = `${left} day${left === 1 ? '' : 's'} left`;
      if (w.size === 's') {
        body.append(head(w, String(y)), el('div', { class: 'yr-center' }, ringNode(pct, [el('b', { text: `${Math.floor(pct)}%` }), el('span', { text: leftText })], 'yr-ring')));
        return;
      }
      const week = Math.min(52, Math.ceil(dayOfYear(now) / 7));
      body.append(
        head(w, String(y), meta(`Week ${week} of 52`)),
        el('div', { class: 'yr-weeks', role: 'img', 'aria-label': `Week ${week} of 52` }, Array.from({ length: 52 }, (_, i) => el('span', { class: i + 1 < week ? 'on' : i + 1 === week ? 'now' : '' }))),
        el('div', { class: 'yr-left x-foot' }, [el('b', { text: String(left) }), el('span', { text: `day${left === 1 ? '' : 's'} left in ${y}` })]),
      );
    },
    tick(w, node) { const k = dayKey(); if (node.dataset.day && node.dataset.day !== k) A.fillWidget(w); node.dataset.day = k; },
  };

  /* ---------- Now playing, with controls ---------- */
  const MUSIC = /^https:\/\/(open\.spotify\.com|music\.youtube\.com|www\.youtube\.com|soundcloud\.com)\//;
  const SITE = { 'open.spotify.com': 'Spotify', 'music.youtube.com': 'YouTube Music', 'www.youtube.com': 'YouTube', 'soundcloud.com': 'SoundCloud' };
  // These two run inside the music tab.
  function pageInfo() {
    const all = [...document.querySelectorAll('video, audio')];
    const m = all.find((e) => !e.paused && e.currentSrc) || all.find((e) => e.currentSrc) || null;
    const ms = navigator.mediaSession, md = ms && ms.metadata;
    const art = md && md.artwork && md.artwork.length ? md.artwork[md.artwork.length - 1].src : '';
    return {
      title: md ? md.title : '', artist: md ? md.artist : '', art,
      paused: m ? m.paused : (ms && ms.playbackState === 'paused' ? true : null),
      pos: m ? m.currentTime : 0, dur: m && Number.isFinite(m.duration) ? m.duration : 0,
    };
  }
  function pageAct(action) {
    const SEL = {
      'open.spotify.com': { toggle: '[data-testid="control-button-playpause"]', next: '[data-testid="control-button-skip-forward"]', prev: '[data-testid="control-button-skip-back"]' },
      'music.youtube.com': { toggle: '#play-pause-button', next: '.next-button', prev: '.previous-button' },
      'www.youtube.com': { toggle: '.ytp-play-button', next: '.ytp-next-button', prev: '.ytp-prev-button' },
      'soundcloud.com': { toggle: '.playControls__play', next: '.playControls__next', prev: '.playControls__prev' },
    };
    const btn = SEL[location.hostname] && document.querySelector(SEL[location.hostname][action]);
    if (btn) { btn.click(); return true; }
    const m = [...document.querySelectorAll('video, audio')].find((e) => e.currentSrc);
    if (!m) return false;
    if (action === 'toggle') { if (m.paused) m.play(); else m.pause(); return true; }
    if (action === 'prev') { m.currentTime = 0; return true; }
    return false;
  }
  const np = { s: undefined, at: 0, busy: false, tabId: null, sig: '' };
  async function pollPlaying() {
    if (np.busy) return;
    np.busy = true;
    let s = null;
    try {
      const tabs = await chrome.tabs.query({});
      const tab = tabs.find((t) => t.audible) || tabs.find((t) => t.id === np.tabId) || tabs.find((t) => MUSIC.test(t.url || ''));
      if (tab) {
        np.tabId = tab.id;
        let info = null;
        try { const r = await chrome.scripting.executeScript({ target: { tabId: tab.id }, world: 'MAIN', func: pageInfo }); info = r && r[0] && r[0].result; } catch { /* a site Aurora may not read */ }
        const playing = info && info.paused !== null ? !info.paused : !!tab.audible;
        const host = (() => { try { return new URL(tab.url).hostname; } catch { return ''; } })();
        s = {
          tabId: tab.id, windowId: tab.windowId, can: !!info, playing, site: SITE[host] || host.replace(/^www\./, ''),
          title: (info && info.title) || (tab.title || 'A tab').replace(/ [-|–] (YouTube( Music)?|Spotify.*|SoundCloud)$/, ''), artist: (info && info.artist) || '',
          art: (info && info.art) || '', pos: info ? info.pos : 0, dur: info ? info.dur : 0,
        };
      }
    } catch { /* no tabs to look at */ }
    np.s = s;
    np.at = Date.now();
    np.busy = false;
    const sig = s ? [s.tabId, s.title, s.artist, s.art, s.playing, s.can, !!s.dur].join('|') : 'none';
    if (sig !== np.sig) { np.sig = sig; A.refreshType('playing'); }
  }
  async function playAct(action) {
    const s = np.s;
    if (!s) return;
    let ok = false;
    try { const r = await chrome.scripting.executeScript({ target: { tabId: s.tabId }, world: 'MAIN', func: pageAct, args: [action] }); ok = !!(r && r[0] && r[0].result); } catch { /* not allowed on this site */ }
    if (!ok) A.toast('Controls work with Spotify, YouTube, YouTube Music and SoundCloud.');
    setTimeout(pollPlaying, 350);
  }
  const mmss = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
  T.playing = {
    name: 'Now playing', blurb: 'Play, pause and skip', icon: I.music, sizes: ['s', 't'], size: 's',
    available: () => isExt && !!chrome.scripting,
    render(w, body) {
      const s = np.s;
      body.append(head(w, 'Now playing'));
      if (s === undefined) { pollPlaying(); body.append(empty('Looking…')); return; }
      if (!s) { body.append(hint('Nothing playing. Start music in a tab and it shows up here.')); return; }
      const art = () => (s.art ? el('img', { class: 'np-art', src: s.art, alt: '' }) : el('span', { class: 'np-art none' }, icon(I.music, 22)));
      const goTab = () => { chrome.tabs.update(s.tabId, { active: true }); if (chrome.windows) chrome.windows.update(s.windowId, { focused: true }); };
      const text = el('button', { type: 'button', class: 'np-text', title: 'Go to the tab', onclick: goTab }, [el('b', { text: s.title }), el('span', { text: s.artist || s.site })]);
      const controls = el('div', { class: 'np-controls x-foot' }, [
        iconBtn('Previous', I.prev, () => playAct('prev'), 'mid'),
        iconBtn(s.playing ? 'Pause' : 'Play', s.playing ? ICON.pause : ICON.play, () => playAct('toggle'), 'primary big np-toggle', 18),
        iconBtn('Next', I.next, () => playAct('next'), 'mid'),
      ]);
      if (w.size === 's') { body.append(el('div', { class: 'np-top' }, [art(), text]), controls); return; }
      body.append(el('div', { class: 'np-cover' }, art()), text);
      if (s.dur) body.append(el('div', { class: 'np-prog' }, [el('span', { class: 'np-pos', text: mmss(s.pos) }), bar((s.pos / s.dur) * 100, '#fff'), el('span', { text: mmss(s.dur) })]));
      body.append(controls, el('div', { class: 'x-sub np-site', text: `Playing on ${s.site}` }));
    },
    tick(w, node) {
      if (Date.now() - np.at > 3000) pollPlaying();
      const s = np.s;
      if (!s || !s.dur) return;
      const pos = Math.min(s.dur, s.pos + (s.playing ? (Date.now() - np.at) / 1000 : 0));
      const p = node.querySelector('.np-pos'), b = node.querySelector('.np-prog .x-bar span');
      if (p) p.textContent = mmss(pos);
      if (b) b.style.width = `${(pos / s.dur) * 100}%`;
    },
  };

  /* ---------- Sunrise and sunset ---------- */
  const span = (ms) => { const m = Math.round(ms / 60000); return `${Math.floor(m / 60)} h ${m % 60} min`; };
  T.sun = {
    name: 'Sunrise and sunset', blurb: 'Today’s daylight', icon: I.rise, sizes: ['s', 'w'], size: 's',
    render(w, body) {
      if (needsPlace(w, body, 'Sun')) return;
      const now = new Date(), { lat, lon } = A.weather.loc;
      const t = sunTimes(now, lat, lon);
      if (!t) { body.append(head(w, 'Sun'), hint('The sun does not rise or set here today.')); return; }
      const len = t.set - t.rise;
      if (w.size === 's') {
        body.append(head(w, 'Sun'), el('div', { class: 'sn-times' }, [[I.rise, 'Sunrise', t.rise], [I.sset, 'Sunset', t.set]].map(([ic, name, at]) => el('div', { class: 'sn-time' }, [
          icon(ic, 20), el('span', {}, [el('small', { text: name }), el('b', { text: fmtTime(at) })]),
        ]))), el('div', { class: 'x-sub x-foot', text: `${span(len)} of daylight` }));
        return;
      }
      const y = sunTimes(addDays(now, -1), lat, lon);
      const diff = y ? Math.round((len - (y.set - y.rise)) / 60000) : 0;
      const diffText = !y || !diff ? 'Same daylight as yesterday' : `${Math.abs(diff)} min ${diff > 0 ? 'more' : 'less'} daylight than yesterday`;
      const k = Math.max(0, Math.min(1, (now - t.rise) / len)), up = now >= t.rise && now < t.set;
      const W = 340, H = 84, x0 = 14, x1 = W - 14, base = H - 10;
      const at = (p) => [(1 - p) ** 2 * x0 + 2 * p * (1 - p) * (W / 2) + p * p * x1, (1 - p) ** 2 * base + 2 * p * (1 - p) * (-base * 0.75) + p * p * base];
      const [sx, sy] = at(k);
      const arc = svg('svg', { class: 'sn-arc', viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
      arc.append(
        svg('path', { d: `M${x0} ${base} Q${W / 2} ${-base * 0.75} ${x1} ${base}`, fill: 'none', stroke: 'rgba(255,255,255,.3)', 'stroke-width': 1.5, 'stroke-dasharray': '3 7' }),
        svg('path', { d: `M0 ${base}H${W}`, stroke: 'rgba(255,255,255,.2)' }),
      );
      if (up) arc.append(svg('circle', { cx: sx, cy: sy, r: 16, fill: '#ffb45e', opacity: 0.3 }), svg('circle', { cx: sx, cy: sy, r: 7, fill: '#fff1d6' }));
      const mid = up ? ['Daylight left', span(t.set - now)] : now < t.rise ? ['Sunrise in', span(t.rise - now)] : ['Daylight today', span(len)];
      body.append(head(w, 'Sun', meta(diffText)), arc, el('div', { class: 'sn-row' }, [['Sunrise', fmtTime(t.rise)], mid, ['Sunset', fmtTime(t.set)]].map(([a, b]) => el('span', {}, [el('small', { text: a }), el('b', { text: b })]))));
    },
    tick: refill(60000),
  };

  /* ---------- Air quality ---------- */
  const AQI = [[50, 'Good', '#4ade80', 'Fine for time outside'], [100, 'Moderate', '#fde047', 'Fine for most people'], [150, 'Poor for some', '#fb923c', 'Take it easy if you are sensitive'], [200, 'Unhealthy', '#f87171', 'Keep hard exercise indoors'], [300, 'Very unhealthy', '#c084fc', 'Best to stay inside'], [Infinity, 'Hazardous', '#e879f9', 'Stay inside if you can']];
  T.air = {
    name: 'Air quality', blurb: 'How clean the air is', icon: I.air, sizes: ['s'], size: 's',
    render(w, body) {
      if (needsPlace(w, body, 'Air quality')) return;
      const { lat, lon } = A.weather.loc;
      const slot = use(`air:${lat.toFixed(2)},${lon.toFixed(2)}`, 30 * 60000, async () => {
        const j = await getJson(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=us_aqi`);
        if (typeof j.current.us_aqi !== 'number') throw new Error('no reading');
        return { aqi: Math.round(j.current.us_aqi) };
      }, 'air');
      if (failed(w, body, 'Air quality', slot, 'Air quality')) return;
      const { aqi } = slot.v;
      const [, label, color, tip] = AQI.find((b) => aqi <= b[0]);
      body.append(
        head(w, 'Air quality'),
        el('div', { class: 'aq-now' }, [el('b', { text: String(aqi) }), el('span', { style: `color:${color}`, text: label })]),
        el('div', { class: 'x-sub', text: tip }),
        el('div', { class: 'aq-scale x-foot', role: 'img', 'aria-label': `${aqi} on a scale where 0 is clean and 300 is very unhealthy` }, el('span', { style: `left:${Math.min(100, (aqi / 300) * 100)}%` })),
      );
    },
    tick: refill(5 * 60000),
  };

  /* ---------- Moon phase ---------- */
  const SYNODIC = 29.530588853, NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);
  function moonAt(date) {
    const age = ((((date - NEW_MOON) / 864e5) % SYNODIC) + SYNODIC) % SYNODIC;
    const lit = (1 - Math.cos((2 * Math.PI * age) / SYNODIC)) / 2;
    const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
    const p = age / SYNODIC;
    const idx = p < 0.034 || p > 0.966 ? 0 : p < 0.216 ? 1 : p < 0.284 ? 2 : p < 0.466 ? 3 : p < 0.534 ? 4 : p < 0.716 ? 5 : p < 0.784 ? 6 : 7;
    const toFull = (SYNODIC / 2 - age + SYNODIC) % SYNODIC, toNew = SYNODIC - age;
    return { age, lit, waxing: age < SYNODIC / 2, name: names[idx], toFull, toNew };
  }
  function moonNode(m, size, south) {
    const r = 46, k = Math.abs(1 - 2 * m.lit) * r;
    const right = m.waxing !== !!south; // which side is lit
    const s = svg('svg', { class: 'mn-moon', width: size, height: size, viewBox: '0 0 100 100', role: 'img', 'aria-label': `${m.name}, ${Math.round(m.lit * 100)}% lit` });
    s.append(svg('circle', { cx: 50, cy: 50, r, fill: 'rgba(255,255,255,.1)', stroke: 'rgba(255,255,255,.3)', 'stroke-width': 1 }));
    if (m.lit > 0.005) {
      const outer = right ? 1 : 0, inner = (m.lit < 0.5) === right ? 0 : 1;
      s.append(svg('path', { d: `M50 4 A${r} ${r} 0 0 ${outer} 50 96 A${k.toFixed(1)} ${r} 0 0 ${inner} 50 4 Z`, fill: '#eef2ff' }));
    }
    return s;
  }
  const inDays = (n) => (Math.round(n) <= 0 ? 'today' : Math.round(n) === 1 ? 'tomorrow' : `in ${Math.round(n)} days`);
  T.moon = {
    name: 'Moon phase', blurb: 'Tonight’s moon', icon: ICON.moon, sizes: ['s', 'w'], size: 's',
    render(w, body) {
      const now = new Date(), m = moonAt(now), south = A.weather.loc && A.weather.loc.lat < 0;
      const next = m.toFull < m.toNew ? `Full moon ${inDays(m.toFull)}` : `New moon ${inDays(m.toNew)}`;
      const pct = `${Math.round(m.lit * 100)}% lit`;
      if (w.size === 's') {
        body.append(head(w, 'Moon'), el('div', { class: 'mn-small' }, [moonNode(m, 68, south), el('div', {}, [el('b', { text: m.name }), el('span', { text: pct })])]), el('div', { class: 'x-sub x-foot', text: next }));
        return;
      }
      body.append(head(w, 'Moon', meta(`${m.name} · ${pct}`)), el('div', { class: 'mn-week' }, [-3, -2, -1, 0, 1, 2, 3].map((n) => {
        const d = addDays(now, n);
        d.setHours(now.getHours(), now.getMinutes());
        return el('div', { class: `mn-day${n ? '' : ' today'}` }, [moonNode(moonAt(d), 30, south), el('span', { text: n ? d.toLocaleDateString([], { weekday: 'short' }) : 'Today' })]);
      })), el('div', { class: 'x-sub x-foot', text: next }));
    },
    tick: refill(30 * 60000),
  };

  /* ---------- Hourly forecast ---------- */
  T.hourly = {
    name: 'Hourly forecast', blurb: 'The next 12 hours', icon: ICON.partly, sizes: ['s', 'w'], size: 's',
    render(w, body) {
      if (needsPlace(w, body, 'Next hours')) return;
      const { lat, lon } = A.weather.loc, f = A.weather.unit === '°F';
      const slot = use(`hourly:${lat.toFixed(2)},${lon.toFixed(2)},${f}`, 30 * 60000, async () => {
        const j = await getJson(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&hourly=temperature_2m,precipitation_probability,weather_code,is_day&forecast_hours=12&timezone=auto&timeformat=unixtime&temperature_unit=${f ? 'fahrenheit' : 'celsius'}`);
        return j.hourly.time.map((t, i) => ({ t: t * 1000, temp: Math.round(j.hourly.temperature_2m[i]), rain: j.hourly.precipitation_probability[i] || 0, code: j.hourly.weather_code[i], day: !!j.hourly.is_day[i] }));
      }, 'hourly');
      if (failed(w, body, 'Next hours', slot, 'The forecast')) return;
      const hrs = slot.v.filter((h) => h.t > Date.now() - 3600000).slice(0, 12);
      if (hrs.length < 4) {
        body.append(head(w, 'Next hours'), empty(slot.err ? 'The forecast is unavailable right now.' : 'Loading…'));
        if (!slot.err && !slot.busy) { slot.tried = 0; slot.at = 0; setTimeout(() => A.refreshType('hourly'), 0); }
        return;
      }
      const hour = (h, i) => (i === 0 ? 'Now' : new Date(h.t).toLocaleTimeString([], { hour: 'numeric' }));
      const wet = hrs.findIndex((h) => h.rain >= 50);
      if (w.size === 's') {
        body.append(head(w, 'Next hours'), el('div', { class: 'hr-cols' }, hrs.slice(0, 4).map((h, i) => el('div', {}, [
          el('small', { text: hour(h, i) }), A.weatherIcon(h.code, h.day, 20), el('b', { text: `${h.temp}°` }),
        ]))), el('div', { class: `x-foot hr-rain${wet < 0 ? ' dry' : ''}`, text: wet < 0 ? 'No rain expected' : wet === 0 ? 'Rain likely now' : `Rain likely from ${hour(hrs[wet], wet)}` }));
        return;
      }
      const temps = hrs.map((h) => h.temp);
      body.append(
        head(w, `Next ${hrs.length} hours`, meta(`High ${Math.max(...temps)}° · Low ${Math.min(...temps)}°`)),
        el('div', { class: 'hr-line' }, sparkNode(temps, 340, 52, '#ffc98a', true)),
        el('div', { class: 'hr-labels' }, hrs.filter((_, i) => i % 2 === 0).map((h, i) => el('div', {}, [el('b', { text: `${h.temp}°` }), el('small', { text: hour(h, i * 2) })]))),
      );
    },
    tick: refill(5 * 60000),
  };

  /* ---------- Stocks and crypto (Yahoo Finance) ---------- */
  const RANGES = [['1d', '1D', '5m'], ['5d', '1W', '30m'], ['1mo', '1M', '1d'], ['1y', '1Y', '1wk'], ['5y', '5Y', '1mo']];
  async function quote(symbol, range) {
    const [, , interval] = RANGES.find((r) => r[0] === range) || RANGES[0];
    const j = await getJson(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`);
    const r = j.chart && j.chart.result && j.chart.result[0];
    if (!r || !r.meta || typeof r.meta.regularMarketPrice !== 'number') throw new Error('no quote');
    const closes = ((r.indicators.quote[0] || {}).close || []).filter((x) => typeof x === 'number');
    const price = r.meta.regularMarketPrice;
    const from = range === '1d' ? (r.meta.chartPreviousClose || r.meta.previousClose || closes[0]) : closes[0];
    return { symbol: r.meta.symbol, name: r.meta.shortName || r.meta.longName || r.meta.symbol, currency: r.meta.currency || 'USD', price, change: from ? ((price - from) / from) * 100 : 0, diff: from ? price - from : 0, closes: closes.length > 80 ? closes.filter((_, i) => i % Math.ceil(closes.length / 80) === 0) : closes };
  }
  const money = (v, cur, compact) => { try { return new Intl.NumberFormat([], { style: 'currency', currency: cur, maximumFractionDigits: v >= 1000 || compact ? (v >= 10000 ? 0 : 2) : 2 }).format(v); } catch { return v.toFixed(2); } };
  const short = (s) => s.replace(/-USD$/, '').replace(/=X$/, '');
  const changeNode = (q, long) => el('span', { class: `st-ch ${q.change >= 0 ? 'up' : 'down'}` }, [icon(q.change >= 0 ? I.up : I.down, 11), el('span', { text: `${Math.abs(q.change).toFixed(1)}%${long || ''}` })]);
  const tone = (q) => (q.change >= 0 ? '#4ade80' : '#ff8f8f');
  T.stocks = {
    name: 'Stocks and crypto', blurb: 'Prices from Yahoo Finance', icon: I.chart, sizes: ['s', 'w', 'l'], size: 's', renamable: true,
    available: () => isExt,
    init: () => ({ symbols: ['AAPL', 'MSFT', 'BTC-USD'], range: '1d' }),
    render(w, body, ctx) {
      const d = w.data;
      d.symbols = d.symbols || [];
      if (!RANGES.some((r) => r[0] === d.range)) d.range = '1d';
      if (adding.has(w.id) || !d.symbols.length) {
        const input = el('input', { type: 'text', placeholder: 'AAPL, TSLA, BTC-USD…', 'aria-label': 'Ticker symbol', maxlength: 12, autocomplete: 'off', spellcheck: 'false' });
        const msg = el('div', { class: 'form-err', role: 'alert' });
        body.append(head(w, 'Add a symbol'), hint('Type a ticker as Yahoo Finance writes it.'), el('form', {
          class: 'w-add',
          onsubmit: async (e) => {
            e.preventDefault();
            const sym = input.value.trim().toUpperCase();
            if (!sym) return;
            if (d.symbols.includes(sym)) { adding.delete(w.id); ctx.refresh(); return; }
            msg.textContent = 'Looking…';
            try { const q = await quote(sym, '1d'); d.symbols.push(q.symbol); adding.delete(w.id); ctx.save(); ctx.refresh(); } catch { msg.textContent = 'Could not find that symbol.'; }
          },
        }, [icon(ICON.plus, 14), input]), msg);
        if (d.symbols.length) body.append(el('button', { type: 'button', class: 'w-link', text: 'Cancel', onclick: () => { adding.delete(w.id); ctx.refresh(); } }));
        return;
      }
      const get = (sym, range) => use(`q:${sym}:${range}`, range === '1d' ? 2 * 60000 : 15 * 60000, () => quote(sym, range), 'stocks');
      const foot = () => el('div', { class: 'x-sub x-foot', text: 'Yahoo Finance · may be delayed' });
      const main = get(d.symbols[0], w.size === 'l' ? d.range : '1d');
      if (w.size === 's') {
        const q = main.v;
        body.append(head(w, short(d.symbols[0])));
        if (!q) { body.append(empty(main.err ? 'Prices are unavailable right now.' : 'Loading…')); return; }
        body.append(el('div', { class: `st-price${money(q.price, q.currency).length > 9 ? ' long' : ''}`, text: money(q.price, q.currency) }), el('div', { class: 'x-row st-sub' }, [changeNode(q), el('span', { class: 'x-sub', text: `${q.diff >= 0 ? '+' : '−'}${Math.abs(q.diff).toFixed(2)} today` })]), el('div', { class: 'x-foot st-spark' }, sparkNode(q.closes, 148, 40, tone(q), true)));
        return;
      }
      const rowFor = (sym, withSpark, onclick) => {
        const s = get(sym, '1d'), q = s.v;
        const cells = [el('span', { class: 'st-sym' }, [el('b', { text: short(sym) }), el('small', { text: q ? q.name : s.err ? 'Unavailable' : 'Loading…' })])];
        if (withSpark) cells.push(q ? sparkNode(q.closes, 70, 26, tone(q)) : el('span'));
        cells.push(el('span', { class: 'st-num', text: q ? money(q.price, q.currency, true) : '' }), q ? changeNode(q) : el('span'));
        return onclick ? el('button', { type: 'button', class: `st-row${withSpark ? ' spark' : ''}`, title: `Show ${short(sym)} in the chart`, onclick }, cells) : el('div', { class: `st-row${withSpark ? ' spark' : ''}` }, cells);
      };
      if (w.size === 'w') {
        body.append(head(w, 'Watchlist'), el('div', { class: 'st-rows' }, d.symbols.slice(0, 3).map((s) => rowFor(s, true))), foot());
        return;
      }
      const q = main.v;
      body.append(head(w, 'Markets'));
      if (!q) body.append(empty(main.err ? 'Prices are unavailable right now.' : 'Loading…'));
      else {
        const label = RANGES.find((r) => r[0] === d.range)[1];
        body.append(
          el('div', { class: 'x-row st-top' }, [el('div', {}, [el('small', { class: 'x-sub', text: `${q.name} · ${short(q.symbol)}` }), el('div', { class: 'st-price', text: money(q.price, q.currency) })]), changeNode(q, d.range === '1d' ? ' today' : ` in ${label}`)]),
          el('div', { class: 'st-chart' }, sparkNode(q.closes, 340, 92, tone(q), true)),
        );
      }
      body.append(
        el('div', { class: 'st-ranges', role: 'group', 'aria-label': 'Time range' }, RANGES.map(([id, label]) => el('button', { type: 'button', class: `x-chip${d.range === id ? ' on' : ''}`, 'aria-pressed': String(d.range === id), text: label, onclick: () => { d.range = id; ctx.save(); ctx.refresh(); } }))),
        el('div', { class: 'st-rows' }, d.symbols.slice(1, 5).map((s) => rowFor(s, false, () => { d.symbols = [s, ...d.symbols.filter((x) => x !== s)]; ctx.save(); ctx.refresh(); }))),
        foot(),
      );
    },
    menu: (w, ctx) => [
      ...(w.data.symbols.length < 8 ? [{ label: 'Add a symbol', icon: ICON.plus, action: () => { adding.add(w.id); ctx.refresh(); const i = document.querySelector(`.widget[data-id="${w.id}"] input`); if (i) i.focus(); } }] : []),
      ...w.data.symbols.map((s) => ({ label: `Remove ${short(s)}`, icon: ICON.trash, action: () => { w.data.symbols = w.data.symbols.filter((x) => x !== s); ctx.save(); ctx.refresh(); } })),
    ],
    tick: refill(60000),
  };

  /* ---------- Sports scores (ESPN) ---------- */
  const LEAGUES = [['football/nfl', 'NFL'], ['basketball/nba', 'NBA'], ['baseball/mlb', 'MLB'], ['hockey/nhl', 'NHL'], ['basketball/wnba', 'WNBA'], ['football/college-football', 'College football'], ['soccer/eng.1', 'Premier League'], ['soccer/esp.1', 'La Liga'], ['soccer/uefa.champions', 'Champions League'], ['soccer/usa.1', 'MLS']];
  async function scoreboard(league) {
    const j = await getJson(`https://site.api.espn.com/apis/site/v2/sports/${league}/scoreboard`);
    return (j.events || []).map((e) => {
      const c = (e.competitions && e.competitions[0]) || {}, st = e.status && e.status.type ? e.status.type : {};
      const teams = (c.competitors || []).map((t) => ({ home: t.homeAway === 'home', name: t.team.shortDisplayName || t.team.displayName || t.team.abbreviation, abbr: t.team.abbreviation || '', logo: t.team.logo || '', color: t.team.color || '', score: t.score, win: !!t.winner }));
      teams.sort((a, b) => a.home - b.home);
      return { id: e.id, at: Date.parse(e.date), state: st.state || 'pre', detail: st.shortDetail || st.detail || '', link: (e.links && e.links[0] && e.links[0].href) || '', teams };
    }).filter((g) => g.teams.length === 2);
  }
  const crest = (t, size) => {
    const letter = el('span', { class: 'sc-crest', style: `width:${size}px;height:${size}px;font-size:${Math.round(size * 0.4)}px;background:#${/^[0-9a-f]{6}$/i.test(t.color) && t.color !== '000000' ? t.color : '3b4a6b'}`, text: (t.abbr || t.name).slice(0, 1) });
    if (!t.logo) return letter;
    const img = el('img', { class: 'sc-logo', src: t.logo, alt: '', width: size, height: size });
    img.addEventListener('error', () => img.replaceWith(letter));
    return img;
  };
  const statusNode = (g) => (g.state === 'in'
    ? el('span', { class: 'sc-live' }, [el('i'), el('span', { text: `Live · ${g.detail}` })])
    : el('span', { class: 'sc-status', text: g.state === 'post' ? (g.detail || 'Final') : `${new Date(g.at).toDateString() === new Date().toDateString() ? '' : `${new Date(g.at).toLocaleDateString([], { weekday: 'short' })} `}${fmtTime(new Date(g.at))}` }));
  T.scores = {
    name: 'Sports scores', blurb: 'Live from ESPN', icon: I.score, sizes: ['s', 'w'], size: 's',
    init: () => ({ league: 'basketball/nba', team: '' }),
    render(w, body, ctx) {
      const d = w.data;
      if (!LEAGUES.some((l) => l[0] === d.league)) d.league = 'basketball/nba';
      const name = LEAGUES.find((l) => l[0] === d.league)[1];
      if (adding.has(w.id)) {
        const input = el('input', { type: 'text', placeholder: 'Team name', 'aria-label': 'Team to follow', maxlength: 30, autocomplete: 'off', value: d.team || '' });
        body.append(head(w, 'Follow a team'), hint('Its games come first. Leave empty for none.'), el('form', { class: 'w-add', onsubmit: (e) => { e.preventDefault(); d.team = input.value.trim(); adding.delete(w.id); ctx.save(); ctx.refresh(); } }, [icon(ICON.flag, 14), input]));
        return;
      }
      const slot = slots.get(`sc:${d.league}`);
      const live = slot && slot.v && slot.v.some((g) => g.state === 'in');
      const s = use(`sc:${d.league}`, live ? 30000 : 5 * 60000, () => scoreboard(d.league), 'scores');
      if (!s.v) { body.append(head(w, name), empty(s.err ? 'Scores are unavailable right now.' : 'Loading…')); return; }
      const fav = (g) => !!d.team && g.teams.some((t) => `${t.name} ${t.abbr}`.toLowerCase().includes(d.team.toLowerCase()));
      const rank = (g) => (fav(g) ? 0 : 3) + (g.state === 'in' ? 0 : g.state === 'pre' ? 1 : 2);
      const games = [...s.v].sort((a, b) => rank(a) - rank(b) || (a.state === 'post' ? b.at - a.at : a.at - b.at));
      if (!games.length) { body.append(head(w, name), hint('No games on the board right now.')); return; }
      const wrap = (g, cls, kids) => (g.link ? el('a', { class: cls, href: g.link, target: '_blank', rel: 'noopener', title: 'Open on ESPN' }, kids) : el('div', { class: cls }, kids));
      const score = (g, t) => (g.state === 'pre' ? '' : String(t.score ?? ''));
      if (w.size === 's') {
        const g = games[0];
        body.append(head(w, name), wrap(g, 'sc-one', g.teams.map((t) => el('div', { class: `sc-team${g.state === 'post' && !t.win ? ' lost' : ''}` }, [crest(t, 28), el('span', { text: t.name }), el('b', { text: score(g, t) })]))), el('div', { class: 'x-foot' }, statusNode(g)));
        return;
      }
      body.append(head(w, name, meta(new Date().toLocaleDateString([], { weekday: 'long' }))), el('div', { class: 'sc-rows' }, games.slice(0, 3).map((g) => wrap(g, 'sc-row', [
        el('span', { class: 'sc-side' }, [crest(g.teams[0], 22), el('span', { text: g.teams[0].name })]),
        el('b', { class: 'sc-score', text: g.state === 'pre' ? 'vs' : `${score(g, g.teams[0])} – ${score(g, g.teams[1])}` }),
        el('span', { class: 'sc-side end' }, [el('span', { text: g.teams[1].name }), crest(g.teams[1], 22)]),
        statusNode(g),
      ]))));
    },
    menu: (w, ctx) => [
      ...LEAGUES.map(([id, label]) => ({ label, icon: w.data.league === id ? ICON.check : I.score, action: () => { w.data.league = id; ctx.save(); ctx.refresh(); } })),
      'sep',
      { label: w.data.team ? `Following ${w.data.team}` : 'Follow a team', icon: ICON.flag, action: () => { adding.add(w.id); ctx.refresh(); const i = document.querySelector(`.widget[data-id="${w.id}"] input`); if (i) i.focus(); } },
    ],
    tick: refill(30000),
  };
})();
