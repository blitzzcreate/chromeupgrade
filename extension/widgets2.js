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

  /* ---------- pages you scroll through (every widget that has more than it can show) ---------- */
  // A deck is a short vertical scroller with one page per screen; scroll it yourself, or turn on
  // Auto-scroll in the widget's menu and it glides to the next page every 4 seconds.
  const flipPage = new Map(), FLIP_EVERY = 4000;
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  // pages: one array of nodes per page. Returns the deck and, with more than one page, its dots.
  function flipDeck(w, pages, cls = '') {
    const n = pages.length, at = Math.min(flipPage.get(w.id) || 0, n - 1);
    const slides = pages.map((kids, i) => el('div', { class: `flip-slide${i === at ? ' on' : ''}` }, kids));
    const deck = el('div', { class: `flip-deck ${cls}`, tabindex: n > 1 ? '-1' : null }, slides);
    if (n < 2) return [deck];
    // A copy of the first page at the end, so auto-scroll can keep going down and loop without a jump back.
    const loop = slides[0].cloneNode(true);
    loop.classList.add('flip-loop'); loop.classList.remove('on'); loop.inert = true; loop.setAttribute('aria-hidden', 'true');
    deck.append(loop);
    const dots = el('div', { class: 'flip-dots', 'aria-hidden': 'true' }, pages.map((_, i) => el('i', { class: i === at ? 'on' : '' })));
    const mark = (i) => {
      flipPage.set(w.id, i);
      slides.forEach((sl, k) => sl.classList.toggle('on', k === i));
      dots.querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k === i));
    };
    let settle = 0;
    deck.addEventListener('scroll', () => {
      const h = deck.clientHeight || 1, i = Math.round(deck.scrollTop / h);
      mark(i >= n ? 0 : i);
      clearTimeout(settle);
      // Resting on the copy of the first page: quietly move to the real one.
      settle = setTimeout(() => { if (Math.round(deck.scrollTop / h) >= n) deck.scrollTo({ top: 0, behavior: 'instant' }); }, 160);
    }, { passive: true });
    // You scrolled it yourself: wait a full 4 seconds before auto-scroll moves on.
    const held = () => { const node = deck.closest('[data-id]'); if (node) node.dataset.flip = Date.now(); };
    deck.addEventListener('wheel', held, { passive: true });
    deck.addEventListener('touchstart', held, { passive: true });
    requestAnimationFrame(() => { if (at) deck.scrollTo({ top: at * deck.clientHeight, behavior: 'instant' }); });
    return [deck, dots];
  }
  function flipTick(w, node) {
    if (!w.data || !w.data.scroll || document.hidden) return;
    const deck = node.querySelector('.flip-deck');
    const act = document.activeElement;
    if (!deck || deck.querySelectorAll('.flip-slide:not(.flip-loop)').length < 2 || (node.contains(act) && act.matches('input, textarea, select'))) return;
    const last = +node.dataset.flip || 0;
    if (!last) { node.dataset.flip = Date.now(); return; }
    if (Date.now() - last < FLIP_EVERY) return;
    flipGo(w, node, (flipPage.get(w.id) || 0) + 1);
  }
  // Glide to page `to` (wrapping forward through the copy of the first page), and start the 4 seconds over.
  function flipGo(w, node, to) {
    const deck = node.querySelector('.flip-deck');
    if (!deck) return;
    const n = deck.querySelectorAll('.flip-slide:not(.flip-loop)').length;
    if (n < 2) return;
    node.dataset.flip = Date.now();
    const cur = flipPage.get(w.id) || 0;
    const target = to >= n && cur === n - 1 ? n : ((to % n) + n) % n; // n = the copy, then the scroll handler hops to the top
    flipPage.set(w.id, target % n);
    deck.scrollTo({ top: target * deck.clientHeight, behavior: calm() ? 'instant' : 'smooth' });
  }
  A.flip = { deck: flipDeck, tick: flipTick, go: flipGo, page: flipPage };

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
          .filter((i) => !seen.has(hostOf(i.url) + i.title) && seen.add(hostOf(i.url) + i.title)).slice(0, RC_PER * 3);
      }).catch(() => { this.sites = []; }).finally(() => { this.loading = false; A.refreshType('recent'); });
    },
    render(w, body) {
      body.append(head(w, 'Recent'));
      if (!this.sites) { this.load(); body.append(empty('Loading…')); return; }
      if (!this.sites.length) { body.append(empty('Sites you visit will show up here.')); return; }
      // Flips through your last dozen sites, a few at a time.
      const row = (s) => el('a', { class: 'rc-item', href: s.url, title: s.title }, [
        el('img', { src: api.runtime.getURL(`/_favicon/?pageUrl=${encodeURIComponent(s.url)}&size=32`), alt: '', width: 20, height: 20 }),
        el('span', { text: s.title }),
      ]);
      const pages = [];
      for (let i = 0; i < this.sites.length; i += RC_PER) pages.push([el('div', { class: 'rc-list' }, this.sites.slice(i, i + RC_PER).map(row))]);
      body.append(...flipDeck(w, pages));
    },
    tick: flipTick,
  };
  const RC_PER = 4;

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
      const by = new Map();
      for (const t of tabs) { const h = hostOf(t.url || '') || 'Other pages'; by.set(h, (by.get(h) || 0) + 1); }
      const top = [...by.entries()].sort((a, b) => b[1] - a[1]);
      const count = [
        el('div', { class: 'tb-num', text: String(tabs.length) }),
        el('div', { class: 'x-sub', text: `in ${wins} window${wins === 1 ? '' : 's'}` }),
      ];
      if (w.size === 's') {
        // Flips between how many tabs you have and which sites they're on.
        if (stale) count.push(el('div', { class: 'tb-stale', text: `${stale} not used in 3 days` }));
        if (top.length < 2) { body.append(...count); return; }
        const few = top.slice(0, 3), most = Math.max(...few.map((r) => r[1]), 1);
        body.append(...flipDeck(w, [count, [el('div', { class: 'tb-sites' }, few.map(([h, n]) => el('div', { class: 'tb-site' }, [
          el('div', { class: 'tb-row' }, [el('span', { text: h }), el('span', { text: String(n) })]), bar((n / most) * 100),
        ])))]]));
        return;
      }
      body.append(...count);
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
    tick(w, node) { if (Date.now() - (T.tabs.at || 0) > 20000 && !node.contains(document.activeElement)) T.tabs.load(); flipTick(w, node); },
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
      // Flips through what's waiting; Read opens the one showing, the arrow skips ahead.
      const list = items.slice(0, 8);
      const pages = list.map((it) => [el('div', { class: 'rl-title', text: it.title }), el('div', { class: 'x-sub', text: hostOf(it.url) })]);
      body.append(
        ...(list.length > 1 ? flipDeck(w, pages) : pages[0]),
        el('div', { class: 'x-foot x-row rl-foot' }, [
          el('button', {
            type: 'button', class: 'btn small', text: 'Read',
            onclick: async () => {
              const it = list[Math.min(flipPage.get(w.id) || 0, list.length - 1)];
              try { await chrome.readingList.updateEntry({ url: it.url, hasBeenRead: true }); } catch { /* still open it */ }
              location.href = it.url;
            },
          }),
          list.length > 1 ? iconBtn('Next', I.arrow, () => flipGo(w, body.closest('[data-id]') || body, (flipPage.get(w.id) || 0) + 1), 'nw-next', 13) : null,
        ]),
      );
    },
    tick: flipTick,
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
      const toggle = (h, key) => {
        if (h.done[key]) delete h.done[key]; else h.done[key] = 1;
        const n = body.closest('[data-id]');
        if (n) n.dataset.flip = Date.now(); // give the next flip a full 4 seconds after a tap
        ctx.save(); ctx.refresh();
      };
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
            flipPage.set(w.id, d.sel);
            adding.delete(w.id);
            ctx.save();
            ctx.refresh();
          },
        }, [icon(ICON.plus, 14), input]));
        if (d.habits.length) body.append(el('button', { type: 'button', class: 'w-link', text: 'Cancel', onclick: () => { adding.delete(w.id); ctx.refresh(); } }));
        return;
      }
      // Small and large flip through your habits, one at a time.
      if (!flipPage.has(w.id)) flipPage.set(w.id, Math.min(d.sel || 0, d.habits.length - 1));
      const many = (pageFor) => (d.habits.length > 1 ? flipDeck(w, d.habits.map(pageFor)) : pageFor(d.habits[0]));
      if (w.size === 's') {
        body.append(head(w, 'Habit'), ...many((h) => [el('div', { class: 'hb-name', text: h.name }), streakNode(streak(h), true), el('div', { class: 'x-foot' }, week(h, true))]));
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
      const monthPage = (h) => {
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
        return [
          el('div', { class: 'x-row hb-top' }, [
            el('div', { class: 'hb-name big', text: h.name }),
            el('button', { type: 'button', class: `btn small${h.done[today] ? ' ghost' : ''}`, text: h.done[today] ? 'Done today' : 'Mark today', 'aria-pressed': String(!!h.done[today]), onclick: () => toggle(h, today) }),
          ]),
          grid,
          el('div', { class: 'x-stats x-foot' }, [[streak(h), 'day streak'], [inMonth, 'days this month'], [`${Math.round((inMonth / now.getDate()) * 100)}%`, 'of days so far']]
            .map(([a, b]) => el('div', {}, [el('b', { text: String(a) }), el('span', { text: b })]))),
        ];
      };
      body.append(head(w, 'Habit', meta(now.toLocaleDateString([], { month: 'long' }))), ...many(monthPage));
    },
    menu: (w, ctx) => {
      const d = w.data, items = [];
      if (d.habits.length > 1 && w.size !== 'w') items.push({ label: 'Show', choices: d.habits.slice(0, 3).map((h, i) => [i, h.name.slice(0, 10)]), get: () => (flipPage.has(w.id) ? flipPage.get(w.id) : d.sel || 0), set: (v) => { d.sel = v; flipPage.set(w.id, v); const n = document.querySelector(`[data-id="${w.id}"]`); if (n) n.dataset.flip = Date.now(); ctx.save(); ctx.refresh(); } });
      if (d.habits.length < 3) items.push({ label: 'Add a habit', icon: ICON.plus, action: () => { adding.add(w.id); ctx.refresh(); const i = document.querySelector(`[data-id="${w.id}"] input`); if (i) i.focus(); } });
      for (const h of d.habits) items.push({ label: `Remove “${h.name}”`, icon: ICON.trash, action: () => { d.habits = d.habits.filter((x) => x !== h); d.sel = 0; flipPage.delete(w.id); ctx.save(); ctx.refresh(); } });
      return items;
    },
    tick: flipTick,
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
      const set = (patch) => {
        Object.assign(d, patch);
        const n = body.closest('[data-id]');
        if (n) n.dataset.flip = Date.now(); // a full 4 seconds before the next flip after a tap
        ctx.save(); ctx.refresh();
      };
      const addWater = (n) => set({ water: Math.max(0, Math.min(d.goal * 2, d.water + n)) });
      const doStretch = () => set({ stretch: d.stretch + 1, nextStretch: Date.now() + STRETCH_EVERY });
      const title = (text, extra) => el('div', { class: 'w-head' }, [el('span', { class: 'w-title', text }), extra ? meta(extra) : null]);
      const eyes = () => set({ eyes: d.eyes + 1 });
      // Small and wide flip between water, stretching and resting your eyes.
      if (w.size === 's') {
        const small = (name, extra, n, goal, cls, btns) => [title(name, extra), el('div', { class: 'wt-small' }, [
          ringNode((n / goal) * 100, [el('b', { text: String(n) }), el('span', { text: `of ${goal}` })], `wt-ring ${cls}`),
          el('div', { class: 'wt-pm' }, btns),
        ])];
        body.append(...flipDeck(w, [
          small(w.data.title || 'Water', 'glasses', d.water, d.goal, '', [iconBtn('Add a glass', ICON.plus, () => addWater(1), 'primary big', 18), iconBtn('Remove a glass', I.minus, () => addWater(-1), 'big', 18)]),
          small('Stretch', untilStretch(d) ? `in ${untilStretch(d)} min` : 'now', d.stretch, STRETCH_GOAL, 'st', [iconBtn('I stretched', ICON.check, doStretch, 'primary big', 18)]),
          small('Eyes', '20 s far away', d.eyes, EYES_GOAL, 'ey', [iconBtn('I rested my eyes', ICON.check, eyes, 'primary big', 18)]),
        ], 'whole'));
        return;
      }
      if (w.size === 'w') {
        const waterPage = [
          title(w.data.title || 'Water', `${d.water} of ${d.goal} glasses`),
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
        ];
        const eyesPage = [
          title('Rest your eyes', `${d.eyes} of ${EYES_GOAL} today`),
          el('div', { class: 'wt-glasses wt-eyes' }, Array.from({ length: EYES_GOAL }, (_, i) => el('button', {
            type: 'button', class: `wt-glass${i < d.eyes ? ' on' : ''}`, 'aria-label': `${i + 1} eye break${i ? 's' : ''}`, 'aria-pressed': String(i < d.eyes),
            onclick: () => set({ eyes: d.eyes === i + 1 ? i : i + 1 }),
          }, icon(I.eye, 22)))),
          el('div', { class: 'wt-break x-foot' }, [
            el('span', { class: 'wt-bicon ey' }, icon(I.eye, 20)),
            el('span', { class: 'wt-btext' }, [el('b', { text: 'Every 20 minutes' }), el('span', { text: 'look 20 feet away for 20 seconds' })]),
            el('button', { type: 'button', class: 'btn small ghost', text: 'Done', onclick: eyes }),
          ]),
        ];
        body.append(...flipDeck(w, [waterPage, eyesPage], 'whole'));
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
      const c = node.querySelector('.wt-ring.st');
      if (c) { const h = c.closest('.flip-slide').querySelector('.w-meta'); if (h && h.textContent !== (untilStretch(d) ? `in ${untilStretch(d)} min` : 'now')) A.fillWidget(w); }
      flipTick(w, node);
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
    name: 'Quote and word', blurb: 'A new pair each day', icon: I.quote, sizes: ['s', 'w', 't'], size: 's',
    render(w, body) {
      const n = dayOfYear() + new Date().getFullYear();
      const title = (t) => el('div', { class: 'w-head' }, [el('span', { class: 'w-title', text: t })]);
      const [text, who] = QUOTES[n % QUOTES.length];
      const quotePage = [title('Quote of the day'), el('blockquote', { class: `qt-quote${text.length > 60 ? ' long' : ''}`, text: `“${text}”` }), el('div', { class: 'x-row' }, [
        el('span', { class: 'qt-who', text: who }),
        w.size === 's' ? null : el('button', { type: 'button', class: 'btn small ghost', text: 'Copy', onclick: () => navigator.clipboard.writeText(`“${text}” ${who}`).then(() => A.toast('Quote copied.'), () => A.toast('Could not copy.')) }),
      ])];
      const [word, say, kind, def, eg] = WORDS[n % WORDS.length];
      const wordPage = [title('Word of the day'), el('div', { class: `qt-word${word.length > 10 ? ' long' : ''}`, text: word })];
      if (w.size === 't') wordPage.push(el('div', { class: 'qt-kind', text: `${say} · ${kind}` }), el('div', { class: 'qt-def', text: def }), el('div', { class: 'qt-eg', text: `“${eg}”` }));
      else wordPage.push(el('div', { class: 'qt-kind', text: w.size === 'w' ? `${say} · ${kind}` : kind }), el('div', { class: 'qt-def', text: def }));
      // Flips between the word and the quote; wide starts on the quote.
      body.append(...flipDeck(w, w.size === 'w' ? [quotePage, wordPage] : [wordPage, quotePage], 'whole'));
    },
    tick(w, node) { const k = dayKey(); if (node.dataset.day && node.dataset.day !== k) A.fillWidget(w); node.dataset.day = k; flipTick(w, node); },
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
        // Flips through the year, the month, the week and the day.
        const part = (title, from, to, unit) => {
          const p = ((now - from) / (to - from)) * 100, n = Math.ceil((to - now) / (unit === 'hour' ? 3600000 : 864e5)) - (unit === 'hour' ? 0 : 1);
          return [el('div', { class: 'w-head' }, [el('span', { class: 'w-title', text: title })]), el('div', { class: 'yr-center' }, ringNode(p, [el('b', { text: `${Math.floor(p)}%` }), el('span', { text: n <= 0 ? `Last ${unit}` : `${n} ${unit}${n === 1 ? '' : 's'} left` })], 'yr-ring'))];
        };
        const m0 = new Date(y, now.getMonth(), 1), m1 = new Date(y, now.getMonth() + 1, 1);
        const w0 = new Date(y, now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)), w1 = new Date(w0.getFullYear(), w0.getMonth(), w0.getDate() + 7);
        const d0 = new Date(y, now.getMonth(), now.getDate()), d1 = new Date(y, now.getMonth(), now.getDate() + 1);
        body.append(...flipDeck(w, [
          [el('div', { class: 'w-head' }, [el('span', { class: 'w-title', text: w.data.title || String(y) })]), el('div', { class: 'yr-center' }, ringNode(pct, [el('b', { text: `${Math.floor(pct)}%` }), el('span', { text: leftText })], 'yr-ring'))],
          part(now.toLocaleDateString([], { month: 'long' }), m0, m1, 'day'),
          part('This week', w0, w1, 'day'),
          part('Today', d0, d1, 'hour'),
        ], 'whole'));
        return;
      }
      const week = Math.min(52, Math.ceil(dayOfYear(now) / 7));
      body.append(
        head(w, String(y), meta(`Week ${week} of 52`)),
        el('div', { class: 'yr-weeks', role: 'img', 'aria-label': `Week ${week} of 52` }, Array.from({ length: 52 }, (_, i) => el('span', { class: i + 1 < week ? 'on' : i + 1 === week ? 'now' : '' }))),
        el('div', { class: 'yr-left x-foot' }, [el('b', { text: String(left) }), el('span', { text: `day${left === 1 ? '' : 's'} left in ${y}` })]),
      );
    },
    tick(w, node) {
      const k = dayKey(), h = new Date().getHours();
      if ((node.dataset.day && node.dataset.day !== k) || (w.size === 's' && node.dataset.hr && +node.dataset.hr !== h)) A.fillWidget(w);
      node.dataset.day = k; node.dataset.hr = h;
      flipTick(w, node);
    },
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
    if (sig !== np.sig) { np.sig = sig; A.refreshType('playing'); if (A.looks) A.looks.onPlaying(); }
  }
  async function playAct(action) {
    const s = np.s;
    if (!s) return;
    let ok = false;
    try { const r = await chrome.scripting.executeScript({ target: { tabId: s.tabId }, world: 'MAIN', func: pageAct, args: [action] }); ok = !!(r && r[0] && r[0].result); } catch { /* not allowed on this site */ }
    if (!ok) A.toast('Controls work with Spotify, YouTube, YouTube Music and SoundCloud.');
    setTimeout(pollPlaying, 350);
  }
  A.playing = { get: () => np.s, at: () => np.at, poll: pollPlaying, act: playAct, ok: () => isExt && !!chrome.scripting };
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
      const title = (text, extra) => el('div', { class: 'w-head' }, [el('span', { class: 'w-title', text }), extra ? meta(extra) : null]);
      const y = sunTimes(new Date(+now - 864e5), lat, lon), tm = sunTimes(new Date(+now + 864e5), lat, lon);
      const diff = y ? Math.round((len - (y.set - y.rise)) / 60000) : 0;
      const diffText = !y || !diff ? 'Same daylight as yesterday' : `${Math.abs(diff)} min ${diff > 0 ? 'more' : 'less'} daylight than yesterday`;
      const up = now >= t.rise && now < t.set;
      const mid = up ? ['Daylight left', span(t.set - now)] : now < t.rise ? ['Sunrise in', span(t.rise - now)] : tm ? ['Sunrise in', span(tm.rise - now)] : ['Daylight today', span(len)];
      const tmDiff = tm ? Math.round(((tm.set - tm.rise) - len) / 60000) : 0;
      // Flips between today, right now and tomorrow.
      if (w.size === 's') {
        const times = (x) => el('div', { class: 'sn-times' }, [[I.rise, 'Sunrise', x.rise], [I.sset, 'Sunset', x.set]].map(([ic, name, at]) => el('div', { class: 'sn-time' }, [
          icon(ic, 20), el('span', {}, [el('small', { text: name }), el('b', { text: fmtTime(at) })]),
        ])));
        const pages = [
          [title(w.data.title || 'Sun', 'Today'), times(t), el('div', { class: 'x-sub x-foot', text: `${span(len)} of daylight` })],
          [title('Sun', 'Now'), el('div', { class: 'sn-big' }, [el('small', { text: mid[0] }), el('b', { text: mid[1] })]), el('div', { class: 'x-sub x-foot', text: diffText })],
        ];
        if (tm) pages.push([title('Sun', 'Tomorrow'), times(tm), el('div', { class: 'x-sub x-foot', text: `${span(tm.set - tm.rise)} of daylight` })]);
        body.append(...flipDeck(w, pages, 'whole'));
        return;
      }
      const k = Math.max(0, Math.min(1, (now - t.rise) / len));
      const W = 340, H = 84, x0 = 14, x1 = W - 14, base = H - 10;
      const at = (p) => [(1 - p) ** 2 * x0 + 2 * p * (1 - p) * (W / 2) + p * p * x1, (1 - p) ** 2 * base + 2 * p * (1 - p) * (-base * 0.75) + p * p * base];
      const [sx, sy] = at(k);
      const arc = svg('svg', { class: 'sn-arc', viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' });
      arc.append(
        svg('path', { d: `M${x0} ${base} Q${W / 2} ${-base * 0.75} ${x1} ${base}`, fill: 'none', stroke: 'rgba(255,255,255,.3)', 'stroke-width': 1.5, 'stroke-dasharray': '3 7' }),
        svg('path', { d: `M0 ${base}H${W}`, stroke: 'rgba(255,255,255,.2)' }),
      );
      if (up) arc.append(svg('circle', { cx: sx, cy: sy, r: 16, fill: '#ffb45e', opacity: 0.3 }), svg('circle', { cx: sx, cy: sy, r: 7, fill: '#fff1d6' }));
      const row = (cells) => el('div', { class: 'sn-row' }, cells.map(([a2, b2]) => el('span', {}, [el('small', { text: a2 }), el('b', { text: b2 })])));
      const pages = [[title(w.data.title || 'Sun', diffText), arc, row([['Sunrise', fmtTime(t.rise)], mid, ['Sunset', fmtTime(t.set)]])]];
      if (tm) {
        pages.push([
          title('Tomorrow', !tmDiff ? 'Same daylight as today' : `${Math.abs(tmDiff)} min ${tmDiff > 0 ? 'more' : 'less'} daylight than today`),
          el('div', { class: 'sn-times sn-wide' }, [[I.rise, 'Sunrise', tm.rise], [I.sset, 'Sunset', tm.set]].map(([ic, name, at2]) => el('div', { class: 'sn-time' }, [
            icon(ic, 24), el('span', {}, [el('small', { text: name }), el('b', { text: fmtTime(at2) })]),
          ]))),
          el('div', { class: 'x-sub x-foot', text: `${span(tm.set - tm.rise)} of daylight` }),
        ]);
      }
      body.append(...flipDeck(w, pages, 'whole'));
    },
    tick(w, node) { snRefill(w, node); flipTick(w, node); },
  };
  const snRefill = refill(60000);

  /* ---------- Air quality ---------- */
  const AQI = [[50, 'Good', '#4ade80', 'Fine for time outside'], [100, 'Moderate', '#fde047', 'Fine for most people'], [150, 'Poor for some', '#fb923c', 'Take it easy if you are sensitive'], [200, 'Unhealthy', '#f87171', 'Keep hard exercise indoors'], [300, 'Very unhealthy', '#c084fc', 'Best to stay inside'], [Infinity, 'Hazardous', '#e879f9', 'Stay inside if you can']];
  T.air = {
    name: 'Air quality', blurb: 'How clean the air is', icon: I.air, sizes: ['s'], size: 's',
    render(w, body) {
      if (needsPlace(w, body, 'Air quality')) return;
      const { lat, lon } = A.weather.loc;
      const slot = use(`air2:${lat.toFixed(2)},${lon.toFixed(2)}`, 30 * 60000, async () => {
        const j = await getJson(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide&hourly=us_aqi&forecast_hours=12&timezone=auto&timeformat=unixtime`);
        const c = j.current || {};
        if (typeof c.us_aqi !== 'number') throw new Error('no reading');
        const h = j.hourly || {};
        return {
          aqi: Math.round(c.us_aqi),
          parts: [['PM2.5', c.pm2_5, 15], ['PM10', c.pm10, 45], ['Ozone', c.ozone, 100], ['NO₂', c.nitrogen_dioxide, 25]].filter((x) => typeof x[1] === 'number'),
          hours: (h.time || []).map((t, i) => ({ t: t * 1000, aqi: h.us_aqi[i] })).filter((x) => typeof x.aqi === 'number'),
        };
      }, 'air');
      if (failed(w, body, 'Air quality', slot, 'Air quality')) return;
      const { aqi, parts = [], hours = [] } = slot.v;
      const band = (v) => AQI.find((b) => v <= b[0]);
      const [, label, color, tip] = band(aqi);
      const title = (text, extra) => el('div', { class: 'w-head' }, [el('span', { class: 'w-title', text }), extra ? meta(extra) : null]);
      // Flips from the reading now to what's in the air and the next 12 hours.
      const pages = [[
        title(w.data.title || 'Air quality'),
        el('div', { class: 'aq-now' }, [el('b', { text: String(aqi) }), el('span', { style: `color:${color}`, text: label })]),
        el('div', { class: 'x-sub', text: tip }),
        el('div', { class: 'aq-scale x-foot', role: 'img', 'aria-label': `${aqi} on a scale where 0 is clean and 300 is very unhealthy` }, el('span', { style: `left:${Math.min(100, (aqi / 300) * 100)}%` })),
      ]];
      if (parts.length) {
        pages.push([title('In the air', 'µg/m³'), el('div', { class: 'aq-parts' }, parts.map(([name, v, limit]) => el('div', { class: `aq-part${v > limit ? ' high' : ''}`, title: `${v > limit ? 'Above' : 'Within'} the WHO guideline of ${limit}` }, [
          el('span', { text: name }), el('b', { text: v < 10 ? v.toFixed(1) : String(Math.round(v)) }), bar(Math.min(100, (v / (limit * 2)) * 100), v > limit ? '#fb923c' : '#4ade80'),
        ])))]);
      }
      const ahead = hours.filter((x) => x.t > Date.now() - 3600000).slice(0, 12);
      if (ahead.length >= 4) {
        const top = Math.max(60, ...ahead.map((x) => x.aqi)), best = ahead.reduce((m2, x) => (x.aqi < m2.aqi ? x : m2));
        const hr = (t) => new Date(t).toLocaleTimeString([], { hour: 'numeric' });
        pages.push([
          title('Hourly', `AQI ${Math.min(...ahead.map((x) => x.aqi))}–${Math.max(...ahead.map((x) => x.aqi))}`),
          el('div', { class: 'aq-bars', role: 'img', 'aria-label': `Air quality for the next ${ahead.length} hours` }, ahead.map((x) => el('span', { title: `${hr(x.t)}: ${x.aqi}`, style: `height:${Math.max(8, (x.aqi / top) * 100)}%;background:${band(x.aqi)[2]}` }))),
          el('div', { class: 'aq-axis' }, [el('small', { text: 'Now' }), el('small', { text: hr(ahead[ahead.length - 1].t) })]),
          el('div', { class: 'x-sub x-foot', text: best === ahead[0] ? 'Cleanest right now' : `Cleanest around ${hr(best.t)}` }),
        ]);
      }
      body.append(...(pages.length > 1 ? flipDeck(w, pages, 'whole') : pages[0]));
    },
    tick(w, node) { aqRefill(w, node); flipTick(w, node); },
  };
  const aqRefill = refill(5 * 60000);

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
      // The next new moon, first quarter, full moon and last quarter, soonest first.
      const phases = [['New moon', 0], ['First quarter', 0.25], ['Full moon', 0.5], ['Last quarter', 0.75]].map(([name, f]) => {
        const days = ((f * SYNODIC - m.age) % SYNODIC + SYNODIC) % SYNODIC || SYNODIC;
        const at = new Date(+now + days * 864e5);
        return { name, days, at, m: moonAt(at) };
      }).sort((a2, b2) => a2.days - b2.days);
      const when = (x) => `${x.at.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })} · ${inDays(x.days)}`;
      const title = (text, extra) => el('div', { class: 'w-head' }, [el('span', { class: 'w-title', text }), extra ? meta(extra) : null]);
      // Flips from tonight's moon to what's coming.
      if (w.size === 's') {
        const page = (label, mm, name, sub, foot) => [title(w.data.title || 'Moon', label), el('div', { class: 'mn-small' }, [moonNode(mm, 68, south), el('div', {}, [el('b', { text: name }), el('span', { text: sub })])]), el('div', { class: 'x-sub x-foot', text: foot })];
        const full = phases.find((x) => x.name === 'Full moon'), nw = phases.find((x) => x.name === 'New moon');
        body.append(...flipDeck(w, [
          page('Tonight', m, m.name, pct, next),
          page('Next full', full.m, 'Full moon', full.at.toLocaleDateString([], { weekday: 'long' }), when(full)),
          page('Next new', nw.m, 'New moon', nw.at.toLocaleDateString([], { weekday: 'long' }), when(nw)),
        ], 'whole'));
        return;
      }
      const week = [title(w.data.title || 'Moon', `${m.name} · ${pct}`), el('div', { class: 'mn-week' }, [-3, -2, -1, 0, 1, 2, 3].map((n) => {
        const d = addDays(now, n);
        d.setHours(now.getHours(), now.getMinutes());
        return el('div', { class: `mn-day${n ? '' : ' today'}` }, [moonNode(moonAt(d), 30, south), el('span', { text: n ? d.toLocaleDateString([], { weekday: 'short' }) : 'Today' })]);
      })), el('div', { class: 'x-sub x-foot', text: next })];
      const coming = [title('Coming up'), el('div', { class: 'mn-week mn-phases' }, phases.map((x) => el('div', { class: 'mn-day' }, [
        moonNode(x.m, 34, south), el('b', { text: x.name }), el('span', { text: x.at.toLocaleDateString([], { month: 'short', day: 'numeric' }) }),
      ]))), el('div', { class: 'x-sub x-foot', text: `Moon cycle: ${Math.round(m.age)} of ${SYNODIC.toFixed(1)} days` })];
      body.append(...flipDeck(w, [week, coming], 'whole'));
    },
    tick(w, node) { mnRefill(w, node); flipTick(w, node); },
  };
  const mnRefill = refill(30 * 60000);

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
        // Flips through the next 12 hours, four at a time.
        const pages = [];
        for (let k = 0; k + 4 <= hrs.length; k += 4) pages.push([el('div', { class: 'hr-cols' }, hrs.slice(k, k + 4).map((h, i) => el('div', {}, [
          el('small', { text: hour(h, k + i) }), A.weatherIcon(h.code, h.day, 20), el('b', { text: `${h.temp}°` }),
        ])))]);
        body.append(head(w, 'Next hours'), ...flipDeck(w, pages, 'hr-deck'), el('div', { class: `x-foot hr-rain${wet < 0 ? ' dry' : ''}`, text: wet < 0 ? 'No rain expected' : wet === 0 ? 'Rain likely now' : `Rain likely from ${hour(hrs[wet], wet)}` }));
        return;
      }
      const temps = hrs.map((h) => h.temp);
      body.append(
        head(w, `Next ${hrs.length} hours`, meta(`High ${Math.max(...temps)}° · Low ${Math.min(...temps)}°`)),
        el('div', { class: 'hr-line' }, sparkNode(temps, 340, 52, '#ffc98a', true)),
        el('div', { class: 'hr-labels' }, hrs.filter((_, i) => i % 2 === 0).map((h, i) => el('div', {}, [el('b', { text: `${h.temp}°` }), el('small', { text: hour(h, i * 2) })]))),
      );
    },
    tick(w, node) { hrRefill(w, node); flipTick(w, node); },
  };
  const hrRefill = refill(5 * 60000);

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
      // Small flips through every symbol, one at a time.
      if (w.size === 's') {
        // Each page names its symbol, even when the widget has a name of its own.
        const symHead = (sym) => el('div', { class: 'w-head' }, [el('span', { class: 'w-title', text: short(sym) }), w.data.title ? meta(w.data.title) : null]);
        body.append(...flipDeck(w, d.symbols.map((sym) => {
          const got = sym === d.symbols[0] ? main : get(sym, '1d'), q = got.v;
          if (!q) return [symHead(sym), empty(got.err ? 'Prices are unavailable right now.' : 'Loading…')];
          return [symHead(sym), el('div', { class: `st-price${money(q.price, q.currency).length > 9 ? ' long' : ''}`, text: money(q.price, q.currency) }), el('div', { class: 'x-row st-sub' }, [changeNode(q), el('span', { class: 'x-sub', text: `${q.diff >= 0 ? '+' : '−'}${Math.abs(q.diff).toFixed(2)} today` })]), el('div', { class: 'x-foot st-spark' }, sparkNode(q.closes, 148, 40, tone(q), true))];
        }), 'whole'));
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
        // Wide flips through the watchlist three at a time.
        const pages = [];
        for (let i = 0; i < d.symbols.length; i += 3) pages.push([el('div', { class: 'st-rows' }, d.symbols.slice(i, i + 3).map((s) => rowFor(s, true)))]);
        body.append(head(w, 'Watchlist'), ...flipDeck(w, pages), foot());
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
      ...(w.data.symbols.length < 8 ? [{ label: 'Add a symbol', icon: ICON.plus, action: () => { adding.add(w.id); ctx.refresh(); const i = document.querySelector(`[data-id="${w.id}"] input`); if (i) i.focus(); } }] : []),
      ...w.data.symbols.map((s) => ({ label: `Remove ${short(s)}`, icon: ICON.trash, action: () => { w.data.symbols = w.data.symbols.filter((x) => x !== s); ctx.save(); ctx.refresh(); } })),
    ],
    tick(w, node) { stRefill(w, node); flipTick(w, node); },
  };
  const stRefill = refill(60000);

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
      // Both sizes flip through the top games on their own: one game at a time when small,
      // three at a time when wide.
      const per = w.size === 's' ? 1 : 3;
      const pages = [];
      for (let i = 0; i < Math.min(games.length, SC_TOP); i += per) pages.push(games.slice(i, i + per));
      const deck = flipDeck(w, pages.map((pg) => (per === 1 ? oneGame(pg[0]) : [el('div', { class: 'sc-rows' }, pg.map(rowGame))])));
      if (per === 1) { body.append(head(w, name), ...deck); return; }
      body.append(head(w, name, meta(new Date().toLocaleDateString([], { weekday: 'long' }))), ...deck);
      function oneGame(g) {
        return [wrap(g, 'sc-one', g.teams.map((t) => el('div', { class: `sc-team${g.state === 'post' && !t.win ? ' lost' : ''}` }, [crest(t, 28), el('span', { text: t.name }), el('b', { text: score(g, t) })]))), el('div', { class: 'x-foot' }, statusNode(g))];
      }
      function rowGame(g) {
        return wrap(g, 'sc-row', [
        el('span', { class: 'sc-side' }, [crest(g.teams[0], 22), el('span', { text: g.teams[0].name })]),
        el('b', { class: 'sc-score', text: g.state === 'pre' ? 'vs' : `${score(g, g.teams[0])} – ${score(g, g.teams[1])}` }),
        el('span', { class: 'sc-side end' }, [el('span', { text: g.teams[1].name }), crest(g.teams[1], 22)]),
        statusNode(g),
      ]);
      }
    },
    menu: (w, ctx) => [
      ...LEAGUES.map(([id, label]) => ({ label, icon: w.data.league === id ? ICON.check : I.score, action: () => { w.data.league = id; ctx.save(); ctx.refresh(); } })),
      'sep',
      { label: w.data.team ? `Following ${w.data.team}` : 'Follow a team', icon: ICON.flag, action: () => { adding.add(w.id); ctx.refresh(); const i = document.querySelector(`[data-id="${w.id}"] input`); if (i) i.focus(); } },
    ],
    tick(w, node) { scRefill(w, node); flipTick(w, node); },
  };
  const SC_TOP = 6, scRefill = refill(30000);

  /* ---------- shared by News, Currency and Calendar ---------- */
  Object.assign(I, {
    news: '<path d="M5 5h11.500v13.500a2 2 0 0 0 4 0V9h-4"/><path d="M5 5v13.500a2 2 0 0 0 2 2h11.500M8.500 9.500h4.500M8.500 13h4.500M8.500 16.500h4.500"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
    swap: '<path d="M7 4v16M7 4L3.500 7.500M7 4l3.500 3.500M17 20V4M17 20l-3.500-3.500M17 20l3.500-3.500"/>',
    coins: '<circle cx="9" cy="9" r="5.500"/><path d="M14.200 10.600a5.500 5.500 0 1 1-3.600 3.600M9 7v4M7.500 9h3"/>',
    video: '<rect x="3" y="6.500" width="12" height="11" rx="2.500"/><path d="M15 10.500l6-3v9l-6-3z"/>',
    agenda: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 9.500h16M8 3.500v3M16 3.500v3M8 13.500h5M8 16.500h8"/>',
  });
  const focusIn = (w) => { const i = document.querySelector(`[data-id="${w.id}"] input, [data-id="${w.id}"] select`); if (i) i.focus(); };
  const startAdding = (w, ctx) => { adding.add(w.id); ctx.refresh(); focusIn(w); };
  const httpUrl = (raw) => {
    let s = String(raw || '').trim().replace(/^webcals?:\/\//i, 'https://').replace(/^feed:\/\//i, 'https://');
    if (s && !/^[a-z][a-z0-9+.-]*:/i.test(s)) s = `https://${s}`;
    try { const u = new URL(s); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; }
  };
  // Ask Chrome for one more site, only when the person adds it. Must be called from a click or a submit.
  function allowSite(url) {
    if (!isExt || !chrome.permissions) return Promise.resolve(true);
    return chrome.permissions.request({ origins: [`${new URL(url).origin}/*`] }).catch(() => false);
  }
  async function getText(url) {
    const res = await fetch(url, { credentials: 'omit' });
    if (!res.ok) throw new Error(`${res.status}`);
    return res.text();
  }
  const ago = (t) => {
    const m = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (m < 1) return 'just now';
    if (m < 60) return `${m} min ago`;
    if (m < 1440) return `${Math.round(m / 60)} hr ago`;
    const d = Math.round(m / 1440);
    return d === 1 ? 'yesterday' : `${d} days ago`;
  };

  /* ---------- News headlines (RSS and Atom) ---------- */
  const FEEDS = [
    ['BBC News', 'https://feeds.bbci.co.uk/news/rss.xml'],
    ['NPR', 'https://feeds.npr.org/1001/rss.xml'],
    ['The Verge', 'https://www.theverge.com/rss/index.xml'],
    ['Hacker News', 'https://hnrss.org/frontpage'],
  ];
  const plain = (s) => new DOMParser().parseFromString(String(s || ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
  async function readFeed(url) {
    const doc = new DOMParser().parseFromString(await getText(url), 'text/xml');
    if (doc.querySelector('parsererror')) throw new Error('not a feed');
    const kid = (node, ...names) => [...node.children].find((c) => names.includes(c.localName));
    const root = doc.querySelector('channel') || doc.documentElement;
    const source = plain((kid(root, 'title') || {}).textContent) || hostOf(url);
    const items = [...doc.querySelectorAll('item, entry')].slice(0, 20).map((it) => {
      const links = [...it.children].filter((c) => c.localName === 'link');
      const alt = links.find((l) => l.getAttribute('href') && (l.getAttribute('rel') || 'alternate') === 'alternate') || links.find((l) => l.getAttribute('href'));
      const link = httpUrl(alt ? alt.getAttribute('href') : links[0] ? links[0].textContent : '');
      const when = Date.parse((kid(it, 'pubDate', 'published', 'updated', 'date') || {}).textContent || '');
      return { title: plain((kid(it, 'title') || {}).textContent), link, at: Number.isFinite(when) ? when : 0, source };
    }).filter((x) => x.title && x.link);
    if (!items.length) throw new Error('empty feed');
    return items;
  }
  T.news = {
    name: 'News headlines', blurb: 'From feeds you choose', icon: I.news, sizes: ['s'], size: 's',
    available: () => isExt,
    init: () => ({ feeds: [] }),
    render(w, body, ctx) {
      const d = w.data;
      if (!Array.isArray(d.feeds)) d.feeds = [];
      if (adding.has(w.id)) {
        const input = el('input', { type: 'text', placeholder: 'Feed address', 'aria-label': 'Feed address', maxlength: 300, autocomplete: 'off', spellcheck: 'false' });
        const note = hint('Paste an RSS or Atom link. Chrome will ask to let Aurora read that site.');
        body.append(head(w, 'Add a feed'), note, el('form', { class: 'w-add', onsubmit: (e) => {
          e.preventDefault();
          const url = httpUrl(input.value);
          if (!url) { adding.delete(w.id); ctx.refresh(); return; }
          allowSite(url).then((ok) => {
            if (!ok) { note.textContent = 'Aurora needs your OK to read that site.'; return; }
            if (!d.feeds.includes(url)) d.feeds.push(url);
            adding.delete(w.id); ctx.save(); ctx.refresh();
          });
        } }, [icon(I.news, 14), input]));
        return;
      }
      if (!d.feeds.length) {
        body.append(head(w, 'News'), el('div', { class: 'w-center' }, [
          hint('Choose feeds under ···, or start with:'),
          el('button', { type: 'button', class: 'btn small', text: FEEDS[0][0], onclick: () => this.toggle(w, ctx, FEEDS[0][1]) }),
        ]));
        return;
      }
      const slotsFor = d.feeds.map((u) => use(`nw:${u}`, 15 * 60000, () => readFeed(u), 'news'));
      const seen = new Set();
      const items = slotsFor.flatMap((s) => s.v || []).sort((a, b) => b.at - a.at).filter((x) => !seen.has(x.link) && seen.add(x.link)).slice(0, 5);
      if (!items.length) { body.append(head(w, 'News'), empty(slotsFor.every((s) => s.err) ? 'Could not read your feeds right now.' : 'Loading…')); return; }
      // Flips through the newest stories on its own; the arrow skips ahead.
      const pages = items.map((it) => [
        el('a', { class: 'nw-title', href: it.link, target: '_blank', rel: 'noopener', text: it.title, title: it.title }),
        el('div', { class: 'nw-meta', text: [it.source, it.at ? ago(it.at) : ''].filter(Boolean).join(' · ') }),
      ]);
      body.append(
        head(w, 'News'),
        ...flipDeck(w, pages),
        items.length > 1 ? el('div', { class: 'nw-foot x-foot' }, [
          iconBtn('Next story', I.arrow, () => flipGo(w, body.closest('[data-id]') || body, (flipPage.get(w.id) || 0) + 1), 'nw-next', 13),
        ]) : null,
      );
    },
    toggle(w, ctx, url) {
      const d = w.data, on = d.feeds.includes(url);
      if (on) { d.feeds = d.feeds.filter((u) => u !== url); flipPage.delete(w.id); ctx.save(); ctx.refresh(); return; }
      allowSite(url).then((ok) => { if (!ok) return; d.feeds.push(url); flipPage.delete(w.id); ctx.save(); ctx.refresh(); });
    },
    menu(w, ctx) {
      const d = w.data, known = new Set(FEEDS.map((f) => f[1]));
      return [
        ...FEEDS.map(([label, url]) => ({ label, icon: d.feeds.includes(url) ? ICON.check : I.news, action: () => this.toggle(w, ctx, url) })),
        'sep',
        { label: 'Add your own feed', icon: ICON.plus, action: () => startAdding(w, ctx) },
        ...d.feeds.filter((u) => !known.has(u)).map((u) => ({ label: `Remove ${hostOf(u)}`, icon: ICON.trash, action: () => this.toggle(w, ctx, u) })),
      ];
    },
    tick(w, node) { nwRefill(w, node); flipTick(w, node); },
  };
  const nwRefill = refill(5 * 60000);

  /* ---------- Currency (European Central Bank rates, via Frankfurter) ---------- */
  const FX = 'https://api.frankfurter.dev/v1';
  async function fxLoad(base) {
    const j = await getJson(`${FX}/${dayKey(addDays(new Date(), -9))}..?base=${encodeURIComponent(base)}`);
    const days = Object.keys(j.rates || {}).sort();
    if (!days.length) throw new Error('no rates');
    return { date: days[days.length - 1], now: j.rates[days[days.length - 1]], was: days.length > 1 ? j.rates[days[days.length - 2]] : null };
  }
  const curNames = (() => { try { return new Intl.DisplayNames(undefined, { type: 'currency' }); } catch { return null; } })();
  const curName = (c) => { try { return (curNames && curNames.of(c)) || c; } catch { return c; } };
  const curHue = (c) => [...c].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
  const coin = (c) => el('span', { class: 'fx-coin', 'aria-hidden': 'true', text: c, style: `--h:${curHue(c)}` });
  const fxFmt = (v) => (!Number.isFinite(v) ? '–' : v >= 1000 ? v.toLocaleString(undefined, { maximumFractionDigits: 0 }) : v >= 10 ? v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : v.toLocaleString(undefined, { maximumSignificantDigits: 4, minimumSignificantDigits: 4 }));
  const FX_DEFAULT = ['USD', 'EUR', 'GBP', 'JPY', 'INR', 'CAD', 'AUD', 'CHF', 'CNY', 'MXN'];
  T.currency = {
    name: 'Currency', blurb: 'Exchange rates and a converter', icon: I.coins, sizes: ['s', 'w'], size: 's',
    init: () => ({ from: 'USD', to: 'EUR', val: '100' }),
    render(w, body, ctx) {
      const d = w.data;
      if (!/^[A-Z]{3}$/.test(d.from || '')) d.from = 'USD';
      if (!/^[A-Z]{3}$/.test(d.to || '')) d.to = 'EUR';
      const s = use(`fx:${d.from}`, 60 * 60000, () => fxLoad(d.from), 'currency');
      const codes = s.v ? [...new Set([d.from, ...Object.keys(s.v.now)])].sort() : [...new Set([d.from, d.to, ...FX_DEFAULT])].sort();
      const sel = (key, label) => el('select', {
        class: 'fx-sel', 'aria-label': label,
        onchange: (e) => { d[key] = e.target.value; if (d.from === d.to) d[key === 'from' ? 'to' : 'from'] = d.from === 'USD' ? 'EUR' : 'USD'; flipPage.set(w.id, 0); ctx.save(); ctx.refresh(); },
      }, (w.size === 's' ? codes : [...codes].sort((x, y) => curName(x).localeCompare(curName(y)))).map((c) => el('option', { value: c, selected: d[key] === c, text: w.size === 's' ? `${c} · ${curName(c)}` : curName(c) })));
      const swap = () => { [d.from, d.to] = [d.to, d.from]; ctx.save(); ctx.refresh(); };
      const rate = s.v ? (d.to === d.from ? 1 : s.v.now[d.to]) : NaN;
      if (w.size === 's') {
        if (adding.has(w.id)) {
          body.append(head(w, 'Currency'), el('label', { class: 'x-field' }, [el('span', { text: 'From' }), sel('from', 'From')]), el('label', { class: 'x-field fx-gap' }, [el('span', { text: 'To' }), sel('to', 'To')]),
            el('div', { class: 'x-foot' }, el('button', { type: 'button', class: 'btn small', text: 'Done', onclick: () => { adding.delete(w.id); ctx.refresh(); } })));
          return;
        }
        if (failed(w, body, 'Currency', s, 'The exchange rate')) return;
        // Flips from your pair through a few other big currencies.
        const targets = [d.to, ...FX_DEFAULT.filter((c) => c !== d.from && c !== d.to && s.v.now[c])].slice(0, 5);
        const page = (to) => {
          const r = to === d.from ? 1 : s.v.now[to], was = s.v.was && s.v.was[to], chg = was ? ((r - was) / was) * 100 : null;
          return [
            el('button', { type: 'button', class: 'fx-pair', title: 'Swap', 'aria-label': `${d.from} to ${to}. Swap`, onclick: () => { d.to = d.from; d.from = to; A.flip.page.set(w.id, 0); ctx.save(); ctx.refresh(); } }, [coin(d.from), icon(I.arrow, 13), coin(to)]),
            el('div', { class: 'fx-lab', text: `1 ${d.from} =` }),
            el('div', { class: 'fx-rate' }, [el('b', { text: fxFmt(r) }), el('span', { text: to })]),
            el('div', { class: 'fx-chg x-foot' }, chg === null || !Number.isFinite(chg) ? el('span', { text: `Rate from ${s.v.date}` }) : [
              el('span', { class: chg >= 0 ? 'up' : 'down' }, [icon(chg >= 0 ? I.up : I.down, 10), el('span', { text: `${Math.abs(chg).toFixed(2)}%` })]),
              el('span', { text: 'vs the day before' }),
            ]),
          ];
        };
        body.append(head(w, 'Currency'), ...(targets.length > 1 ? flipDeck(w, targets.map(page)) : page(d.to)));
        return;
      }
      const out = el('output', { class: 'x-input fx-out', 'aria-label': 'You get' });
      const input = el('input', { type: 'text', class: 'x-input fx-in', inputmode: 'decimal', autocomplete: 'off', maxlength: 20, value: d.val ?? '' });
      const show = () => { const v = calc(input.value); out.textContent = v === null || !Number.isFinite(rate) ? '–' : fxFmt(v * rate); out.classList.toggle('long', out.textContent.length > 9); };
      input.addEventListener('input', () => { d.val = input.value; ctx.save(); show(); });
      show();
      body.append(
        head(w, 'Currency', meta(s.v ? `1 ${d.from} = ${fxFmt(rate)} ${d.to} · ${new Date(`${s.v.date}T12:00`).toLocaleDateString([], { month: 'short', day: 'numeric' })}` : s.err ? 'Rates unavailable' : 'Loading…')),
        el('div', { class: 'fx-main' }, [
          el('div', { class: 'fx-side' }, [el('label', { class: 'x-field' }, [el('span', { text: 'You have' }), input]), el('div', { class: 'fx-pick' }, [coin(d.from), sel('from', 'From')])]),
          iconBtn('Swap currencies', I.swap, swap, 'primary mid'),
          el('div', { class: 'fx-side' }, [el('div', { class: 'x-field' }, [el('span', { text: 'You get' }), out]), el('div', { class: 'fx-pick' }, [coin(d.to), sel('to', 'To')])]),
        ]),
      );
    },
    menu: (w, ctx) => [
      { label: 'Swap', icon: I.swap, action: () => { [w.data.from, w.data.to] = [w.data.to, w.data.from]; flipPage.set(w.id, 0); ctx.save(); ctx.refresh(); } },
      ...(w.size === 's' ? [{ label: 'Change currencies', icon: I.coins, action: () => startAdding(w, ctx) }] : []),
    ],
    tick(w, node) { fxRefill(w, node); flipTick(w, node); },
  };
  const fxRefill = refill(30 * 60000);

  /* ---------- Calendar agenda (from a private iCal link) ---------- */
  const tzFmt = new Map();
  function tzOffset(tz, t) {
    let f = tzFmt.get(tz);
    if (f === undefined) {
      try { f = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }); } catch { f = null; }
      tzFmt.set(tz, f);
    }
    if (!f) return null;
    const p = {};
    for (const x of f.formatToParts(new Date(t))) p[x.type] = +x.value;
    return Date.UTC(p.year, p.month - 1, p.day, p.hour % 24, p.minute, p.second) - Math.floor(t / 1000) * 1000;
  }
  // "Wall clock" time (a UTC timestamp used as a plain calendar value) to a real instant.
  function wallToTime(wall, zone) {
    if (zone === 'UTC') return wall;
    const x = new Date(wall);
    const local = () => new Date(x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate(), x.getUTCHours(), x.getUTCMinutes(), x.getUTCSeconds()).getTime();
    if (!zone) return local();
    const o1 = tzOffset(zone, wall);
    if (o1 === null) return local();
    const o2 = tzOffset(zone, wall - o1);
    return wall - (o2 === null ? o1 : o2);
  }
  function icsDate(value, params) {
    const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec((value || '').trim());
    if (!m) return null;
    const allDay = !m[4];
    return { wall: Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)), zone: allDay ? '' : m[7] ? 'UTC' : (params.TZID || ''), allDay };
  }
  const icsText = (s) => String(s || '').replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
  const ICS_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
  const DAY = 864e5;
  // Start times (as wall clock values) of a repeating event, in order.
  function* repeats(start, rule) {
    const r = {};
    for (const part of rule.split(';')) { const [k, v] = part.split('='); if (k && v) r[k.toUpperCase()] = v.toUpperCase(); }
    const step = Math.max(1, parseInt(r.INTERVAL, 10) || 1);
    const s = new Date(start), tod = start % DAY, day0 = start - tod;
    const byday = (r.BYDAY || '').split(',').filter(Boolean).map((x) => { const m = /^([+-]?\d+)?([A-Z]{2})$/.exec(x); return m ? { n: m[1] ? +m[1] : 0, d: ICS_DAYS.indexOf(m[2]) } : null; }).filter((x) => x && x.d >= 0);
    const dim = (y, mo) => new Date(Date.UTC(y, mo + 1, 0)).getUTCDate();
    if (r.FREQ === 'DAILY') {
      for (let k = 0; k < 6000; k += 1) { const t = day0 + k * step * DAY; if (!byday.length || byday.some((b) => b.d === new Date(t).getUTCDay())) yield t + tod; }
    } else if (r.FREQ === 'WEEKLY') {
      const days = (byday.length ? byday.map((b) => b.d) : [s.getUTCDay()]).map((x) => (x + 6) % 7).sort((a, b) => a - b);
      const mon = day0 - ((s.getUTCDay() + 6) % 7) * DAY;
      for (let k = 0; k < 1500; k += 1) for (const x of days) { const t = mon + (k * step * 7 + x) * DAY; if (t >= day0) yield t + tod; }
    } else if (r.FREQ === 'MONTHLY') {
      const pos = parseInt(r.BYSETPOS, 10) || 0;
      const mdays = (r.BYMONTHDAY || '').split(',').map((x) => parseInt(x, 10)).filter(Boolean);
      for (let k = 0; k < 600; k += 1) {
        const first = new Date(Date.UTC(s.getUTCFullYear(), s.getUTCMonth() + k * step, 1)), y = first.getUTCFullYear(), mo = first.getUTCMonth(), n = dim(y, mo);
        let picks = [];
        if (byday.length) {
          for (const b of byday) {
            const hits = []; for (let dd = 1; dd <= n; dd += 1) if (new Date(Date.UTC(y, mo, dd)).getUTCDay() === b.d) hits.push(dd);
            if (b.n) { const h = b.n > 0 ? hits[b.n - 1] : hits[hits.length + b.n]; if (h) picks.push(h); } else picks.push(...hits);
          }
          picks.sort((a, b) => a - b);
          if (pos) { const h = pos > 0 ? picks[pos - 1] : picks[picks.length + pos]; picks = h ? [h] : []; }
        } else if (mdays.length) picks = mdays.map((x) => (x > 0 ? x : n + 1 + x)).filter((x) => x >= 1 && x <= n).sort((a, b) => a - b);
        else if (s.getUTCDate() <= n) picks = [s.getUTCDate()];
        for (const dd of picks) { const t = Date.UTC(y, mo, dd); if (t >= day0) yield t + tod; }
      }
    } else if (r.FREQ === 'YEARLY') {
      for (let k = 0; k < 200; k += 1) { const y = s.getUTCFullYear() + k * step; if (s.getUTCDate() <= dim(y, s.getUTCMonth())) yield Date.UTC(y, s.getUTCMonth(), s.getUTCDate()) + tod; }
    }
  }
  const MEET = /https:\/\/(?:meet\.google\.com|[\w.-]*zoom\.us|teams\.microsoft\.com|teams\.live\.com|[\w.-]*webex\.com)\/[^\s<>"\\]+/i;
  function parseIcs(text, from, to) {
    const lines = text.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
    const raw = [];
    let cur = null, depth = 0;
    for (const line of lines) {
      if (line === 'BEGIN:VEVENT') { cur = { ex: [] }; depth = 0; continue; }
      if (!cur) continue;
      if (line === 'END:VEVENT') { raw.push(cur); cur = null; continue; }
      if (line.startsWith('BEGIN:')) { depth += 1; continue; }
      if (line.startsWith('END:')) { depth -= 1; continue; }
      if (depth) continue; // alarms and the like
      const c = line.indexOf(':');
      if (c < 0) continue;
      const [name, ...ps] = line.slice(0, c).split(';');
      const params = {};
      for (const p of ps) { const q = p.indexOf('='); if (q > 0) params[p.slice(0, q).toUpperCase()] = p.slice(q + 1).replace(/^"|"$/g, ''); }
      const value = line.slice(c + 1), key = name.toUpperCase();
      if (key === 'EXDATE') { for (const v of value.split(',')) { const x = icsDate(v, params); if (x) cur.ex.push(wallToTime(x.wall, x.zone)); } } else if (!(key in cur)) cur[key] = { value, params };
    }
    const moved = new Map();
    for (const e of raw) {
      if (!e['RECURRENCE-ID'] || !e.UID) continue;
      const x = icsDate(e['RECURRENCE-ID'].value, e['RECURRENCE-ID'].params);
      if (x) { if (!moved.has(e.UID.value)) moved.set(e.UID.value, new Set()); moved.get(e.UID.value).add(wallToTime(x.wall, x.zone)); }
    }
    const out = [];
    for (const e of raw) {
      if (!e.DTSTART || (e.STATUS && /CANCELLED/i.test(e.STATUS.value))) continue;
      const st = icsDate(e.DTSTART.value, e.DTSTART.params);
      if (!st) continue;
      const en = e.DTEND && icsDate(e.DTEND.value, e.DTEND.params);
      let len = en ? en.wall - st.wall : st.allDay ? DAY : 0;
      const du = !en && e.DURATION && /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(e.DURATION.value.trim());
      if (du) len = (((+du[1] || 0) * 7 + (+du[2] || 0)) * 24 + (+du[3] || 0)) * 3600000 + (+du[4] || 0) * 60000 + (+du[5] || 0) * 1000;
      const desc = e.DESCRIPTION ? e.DESCRIPTION.value : '', loc = icsText(e.LOCATION && e.LOCATION.value);
      const conf = e['X-GOOGLE-CONFERENCE'] ? httpUrl(e['X-GOOGLE-CONFERENCE'].value) : '';
      const link = conf || (MEET.exec(`${loc} ${desc}`) || [''])[0];
      const base = { title: icsText(e.SUMMARY && e.SUMMARY.value) || 'Busy', loc: /^https?:\/\//i.test(loc) ? '' : loc, link, allDay: st.allDay };
      const add = (wall) => {
        const s = wallToTime(wall, st.zone), en2 = wallToTime(wall + len, st.zone);
        if (en2 > from && s < to) out.push({ ...base, s, e: en2 });
        return s;
      };
      if (!e.RRULE || e['RECURRENCE-ID']) { add(st.wall); continue; }
      const rule = e.RRULE.value, count = parseInt((/COUNT=(\d+)/i.exec(rule) || [])[1], 10) || Infinity;
      const um = /UNTIL=([0-9TZ]+)/i.exec(rule), ud = um && icsDate(um[1], {});
      const until = ud ? (ud.allDay ? ud.wall + DAY + 13 * 3600000 : wallToTime(ud.wall, ud.zone)) : Infinity;
      const skip = new Set([...e.ex, ...(moved.get(e.UID && e.UID.value) || [])]);
      let n = 0;
      for (const wall of repeats(st.wall, rule)) {
        n += 1;
        if (n > count || wall - DAY > to) break;
        if (wall + len + DAY < from) continue;
        const s = wallToTime(wall, st.zone);
        if (s > until) break;
        if (!skip.has(s)) add(wall);
      }
    }
    return out.sort((a, b) => a.s - b.s).slice(0, 60);
  }
  async function agendaLoad(url) {
    const text = await getText(url);
    if (!/BEGIN:VCALENDAR/i.test(text)) throw new Error('not a calendar');
    const now = Date.now();
    return parseIcs(text, now - DAY, now + 14 * DAY);
  }
  A.parseIcs = parseIcs;
  T.agenda = {
    name: 'Calendar agenda', blurb: 'Your next events', icon: I.agenda, sizes: ['s'], size: 's', focusOnAdd: true,
    available: () => isExt,
    init: () => ({ url: '' }),
    render(w, body, ctx) {
      const d = w.data;
      if (!d.url || adding.has(w.id)) {
        const input = el('input', { type: 'text', placeholder: 'iCal link', 'aria-label': 'Private iCal link', maxlength: 600, autocomplete: 'off', spellcheck: 'false' });
        const note = hint('Paste your calendar\'s private iCal link.');
        body.append(head(w, 'Calendar'), note,
          el('a', { class: 'ag-help', href: 'https://support.google.com/calendar/answer/37648', target: '_blank', rel: 'noopener', text: 'Where to find it' }),
          el('form', { class: 'w-add', onsubmit: (e) => {
            e.preventDefault();
            const url = httpUrl(input.value);
            if (!url) { if (d.url) { adding.delete(w.id); ctx.refresh(); } return; }
            allowSite(url).then((ok) => {
              if (!ok) { note.textContent = 'Aurora needs your OK to read that site.'; return; }
              d.url = url; adding.delete(w.id); slots.delete(`ag:${w.id}`);
              if (api.storage) api.storage.local.remove(`wc:ag:${w.id}`);
              ctx.save(); ctx.refresh();
            });
          } }, [icon(I.agenda, 14), input]));
        return;
      }
      const s = use(`ag:${w.id}`, 10 * 60000, () => agendaLoad(d.url), 'agenda');
      if (!s.v) { body.append(head(w, 'Calendar'), empty(s.err ? 'Could not read your calendar. Check the link under ···' : 'Loading…')); return; }
      const now = Date.now(), today = new Date(); today.setHours(0, 0, 0, 0);
      const dayOf = (t) => { const x = new Date(t); x.setHours(0, 0, 0, 0); return Math.round((x - today) / DAY); };
      const timed = s.v.filter((x) => !x.allDay && x.e > now);
      const allDay = s.v.filter((x) => x.allDay && x.e > now && x.s <= now);
      const ev = timed[0] && (dayOf(timed[0].s) <= 0 || !allDay.length) ? timed[0] : allDay[0] || timed[0] || s.v.find((x) => x.allDay && x.s > now);
      if (!ev) { body.append(head(w, 'Next up'), el('div', { class: 'w-center' }, hint('Nothing in the next two weeks.'))); return; }
      const dayName = (n, t) => (n <= 0 ? 'Today' : n === 1 ? 'Tomorrow' : new Date(t).toLocaleDateString([], { weekday: 'long' }));
      // One page per event: what's next, then the few after it, flipping every 4 seconds.
      const page = (ev, first) => {
        const mins = Math.round((ev.s - now) / 60000), dd = dayOf(ev.s);
        const when = ev.allDay ? (dd <= 0 ? 'Today' : dayName(dd, ev.s)) : mins <= 0 ? 'Now' : mins < 60 ? `in ${mins} min` : dd === 0 ? `in ${Math.round(mins / 60)} hr` : dayName(dd, ev.s);
        const sameDay = dayOf(ev.e - 1) === dd;
        const span = ev.allDay ? 'All day' : sameDay ? `${fmtTime(new Date(ev.s))} – ${fmtTime(new Date(ev.e))}` : `${fmtTime(new Date(ev.s))} →`;
        const title = mins <= 0 && !ev.allDay ? 'Now' : first ? 'Next up' : 'Later';
        return [
          el('div', { class: 'w-head' }, [el('span', { class: 'w-title', text: first && w.data.title ? w.data.title : title }), meta(when === 'Now' ? `until ${fmtTime(new Date(ev.e))}` : when)]),
          el('span', { class: 'ag-bar', 'aria-hidden': 'true' }),
          el('div', { class: 'ag-title', text: ev.title, title: ev.title }),
          el('div', { class: 'ag-time', text: span }),
          ev.link ? el('a', { class: 'ag-where link', href: ev.link, target: '_blank', rel: 'noopener' }, [icon(I.video, 12), el('span', { text: 'Join call' })])
            : ev.loc ? el('div', { class: 'ag-where', title: ev.loc }, [icon(ICON.pin, 12), el('span', { text: ev.loc })]) : null,
        ];
      };
      const list = [ev, ...s.v.filter((x) => x !== ev && x.e > now && (x.allDay || x.s >= ev.s))].slice(0, 5);
      if (list.length > 1) { body.append(...flipDeck(w, list.map((x, i) => page(x, i === 0)), 'whole')); return; }
      const dd = dayOf(ev.s);
      body.append(...page(ev, true), el('div', { class: 'ag-then x-foot', text: dd <= 0 ? 'Nothing else today' : '' }));
    },
    menu: (w, ctx) => (w.data.url ? [
      { label: 'Refresh', icon: ICON.reset, action: () => { const s = slots.get(`ag:${w.id}`); if (s) { s.tried = 1; s.at = 0; } if (api.storage) api.storage.local.remove(`wc:ag:${w.id}`).then(() => { slots.delete(`ag:${w.id}`); ctx.refresh(); }); } },
      { label: 'Change calendar link', icon: ICON.pencil, action: () => startAdding(w, ctx) },
    ] : []),
    tick(w, node) { agRefill(w, node); flipTick(w, node); },
  };
  const agRefill = refill(60000);
})();
