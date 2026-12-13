/* Aurora widgets. Each type: name, blurb, icon, sizes, size (default), init(), render(w, body, ctx),
   optional menu(w, ctx) → menu items, tick(w, node) every second, renamable. */
(() => {
  const A = window.Aurora;
  const { el, svg, icon, ICON, uid } = A;
  const T = A.types;
  const adding = new Set(); // widgets showing their "add" form right now
  const monthShift = new Map(); // calendar widgets looking at another month

  const head = (w, def, extra) => el('div', { class: 'w-head' }, [el('span', { class: 'w-title', text: w.data.title || def }), extra || null]);
  const headBtn = (label, ic, onclick) => el('button', { type: 'button', class: 'w-head-btn', 'aria-label': label, title: label, onclick }, icon(ic, 15));
  const empty = (text) => el('div', { class: 'w-empty', text });
  const midnight = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

  /* ---------- To-do ---------- */
  T.todo = {
    name: 'To-do', blurb: 'Tasks to tick off', icon: ICON.todo, sizes: ['s', 't', 'w', 'l'], size: 't', renamable: true, focusOnAdd: true,
    init: () => ({ items: [] }),
    render(w, body, ctx) {
      const d = w.data;
      d.items = d.items || [];
      const left = d.items.filter((i) => !i.done).length;
      const list = el('ul', { class: 'todo-list' });
      for (const it of [...d.items.filter((i) => !i.done), ...d.items.filter((i) => i.done)]) {
        list.append(el('li', { class: it.done ? 'done' : '' }, [
          el('button', {
            type: 'button', class: 'check', 'aria-pressed': String(!!it.done), 'aria-label': `Done: ${it.text}`,
            onclick: () => { it.done = !it.done; ctx.save(); ctx.refresh(); },
          }, it.done ? icon(ICON.check, 12) : null),
          el('span', { class: 'todo-text', text: it.text }),
          el('button', {
            type: 'button', class: 'x', 'aria-label': `Delete: ${it.text}`,
            onclick: () => { d.items = d.items.filter((x) => x !== it); ctx.save(); ctx.refresh(); },
          }, icon(ICON.x, 13)),
        ]));
      }
      if (!d.items.length) list.append(el('li', { class: 'w-empty' }, 'Nothing yet. Add a task below.'));
      const input = el('input', { type: 'text', placeholder: 'Add a task', 'aria-label': 'Add a task', maxlength: 200 });
      const form = el('form', {
        class: 'w-add',
        onsubmit: (e) => {
          e.preventDefault();
          const text = input.value.trim();
          if (!text) return;
          d.items.push({ id: uid(), text, done: false });
          ctx.save();
          ctx.refresh();
          const next = body.querySelector('.w-add input');
          if (next) next.focus();
        },
      }, [icon(ICON.plus, 14), input]);
      body.append(head(w, 'To-do', el('span', { class: 'w-meta', text: left ? `${left} left` : d.items.length ? 'All done' : '' })), list, form);
    },
    menu: (w, ctx) => (w.data.items.some((i) => i.done)
      ? [{ label: 'Clear done tasks', icon: ICON.check, action: () => { w.data.items = w.data.items.filter((i) => !i.done); ctx.save(); ctx.refresh(); } }]
      : []),
  };

  /* ---------- Note ---------- */
  T.note = {
    name: 'Note', blurb: 'A sticky note', icon: ICON.note, sizes: ['s', 't', 'w', 'l'], size: 's', renamable: true, focusOnAdd: true,
    init: () => ({ text: '', color: 'amber' }),
    render(w, body, ctx) {
      body.parentElement.dataset.color = w.data.color || 'glass';
      const ta = el('textarea', { 'aria-label': w.data.title || 'Note', placeholder: 'Write something…', maxlength: 5000 });
      ta.value = w.data.text || '';
      ta.addEventListener('input', () => { w.data.text = ta.value; ctx.save(); });
      body.append(head(w, 'Note'), ta);
    },
    menu: (w, ctx) => [{
      label: 'Colour', swatch: true,
      choices: [['glass', 'Glass'], ['amber', 'Amber'], ['rose', 'Rose'], ['mint', 'Mint'], ['sky', 'Sky'], ['violet', 'Violet']],
      get: () => w.data.color || 'glass', set: (v) => { w.data.color = v; ctx.save(); ctx.refresh(); },
    }],
  };

  /* ---------- Focus timer ---------- */
  const focusTotal = (d) => (d.phase === 'break' ? d.brk : d.minutes) * 60000;
  const focusLeft = (d) => (d.end ? Math.max(0, d.end - Date.now()) : d.left || focusTotal(d));
  const mmss = (ms) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  T.focus = {
    name: 'Focus', blurb: 'A focus timer', icon: ICON.timer, sizes: ['s', 'w'], size: 's',
    init: () => ({ minutes: 25, brk: 5, phase: 'focus', end: 0, left: 0 }),
    render(w, body, ctx) {
      const d = w.data;
      const ring = svg('svg', { class: 'f-ring', viewBox: '0 0 100 100', 'aria-hidden': 'true' });
      ring.append(
        svg('circle', { cx: 50, cy: 50, r: 44, fill: 'none', stroke: 'rgba(255,255,255,.1)', 'stroke-width': 7 }),
        svg('circle', { class: 'f-prog', cx: 50, cy: 50, r: 44, fill: 'none', stroke: 'var(--accent)', 'stroke-width': 7, 'stroke-linecap': 'round', pathLength: 100, transform: 'rotate(-90 50 50)' }),
      );
      const running = !!d.end;
      const toggle = () => {
        if (d.end) { d.left = Math.max(1000, d.end - Date.now()); d.end = 0; } else { d.end = Date.now() + (d.left || focusTotal(d)); d.left = 0; }
        ctx.save();
        A.syncFocus(w);
        ctx.refresh();
        body.querySelector('.f-play').focus();
      };
      const reset = () => { Object.assign(d, { phase: 'focus', end: 0, left: 0 }); ctx.save(); A.syncFocus(w); ctx.refresh(); };
      const skip = () => { Object.assign(d, { phase: d.phase === 'break' ? 'focus' : 'break', end: 0, left: 0 }); ctx.save(); A.syncFocus(w); ctx.refresh(); };
      body.append(
        head(w, d.phase === 'break' ? 'Break' : 'Focus', el('span', { class: 'w-meta', text: d.phase === 'break' ? `${d.brk} min` : `${d.minutes} min` })),
        el('div', { class: 'f-main' }, [
          el('div', { class: 'f-dial' }, [ring, el('span', { class: 'f-time', role: 'timer', 'aria-live': 'off' })]),
          el('div', { class: 'f-controls' }, [
            el('button', { type: 'button', class: `f-play${running ? ' on' : ''}`, 'aria-label': running ? 'Pause' : 'Start', title: running ? 'Pause' : 'Start', onclick: toggle }, icon(running ? ICON.pause : ICON.play, 16)),
            el('button', { type: 'button', class: 'f-btn', 'aria-label': 'Reset', title: 'Reset', onclick: reset }, icon(ICON.reset, 15)),
            el('button', { type: 'button', class: 'f-btn', 'aria-label': d.phase === 'break' ? 'Skip break' : 'Skip to break', title: 'Skip', onclick: skip }, icon(ICON.skip, 15)),
          ]),
        ]),
      );
      this.tick(w, body.parentElement);
    },
    tick(w, node) {
      const d = w.data;
      if (d.end && d.end <= Date.now()) {
        const wasFocus = d.phase !== 'break';
        Object.assign(d, { phase: wasFocus ? 'break' : 'focus', end: 0, left: 0 });
        A.save();
        A.fillWidget(w);
        // In Chrome the extension shows Time's up (and plays Soft pulse) wherever you are.
        if (!A.hasBg()) A.toast(wasFocus ? 'Focus session done. Time for a break.' : 'Break over. Ready when you are.');
        return;
      }
      const left = focusLeft(d);
      const time = node.querySelector('.f-time');
      if (time) time.textContent = mmss(left);
      const prog = node.querySelector('.f-prog');
      if (prog) prog.setAttribute('stroke-dasharray', `${(1 - left / focusTotal(d)) * 100} 100`);
    },
    menu: (w, ctx) => [
      { label: 'Focus', choices: [[15, '15'], [25, '25'], [45, '45'], [50, '50']], get: () => w.data.minutes, set: (v) => { Object.assign(w.data, { minutes: v, end: 0, left: 0, phase: 'focus' }); ctx.save(); A.syncFocus(w); ctx.refresh(); } },
      { label: 'Break', choices: [[5, '5'], [10, '10'], [15, '15']], get: () => w.data.brk, set: (v) => { w.data.brk = v; if (w.data.phase === 'break') Object.assign(w.data, { end: 0, left: 0 }); ctx.save(); A.syncFocus(w); ctx.refresh(); } },
      ...(A.hasBg() ? [
        { label: "Preview Time's up", icon: ICON.timer, action: () => A.previewTimesUp() },
        { label: 'Show it over websites…', icon: ICON.timer, action: () => A.api.tabs.create({ url: A.api.runtime.getURL('peek-setup.html') }) },
      ] : []),
    ],
  };

  /* ---------- World clock ---------- */
  function tzOffsetMin(tz, now) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
    }).formatToParts(now).map((x) => [x.type, x.value]));
    const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute);
    return { off: Math.round((asUtc - Math.floor(now.getTime() / 60000) * 60000) / 60000), day: new Date(+p.year, +p.month - 1, +p.day), hour: +p.hour };
  }
  T.clock = {
    name: 'World clock', blurb: 'Other cities', icon: ICON.globe, sizes: ['s', 't', 'w', 'l'], size: 's',
    init: () => ({ zones: [{ name: 'New York', tz: 'America/New_York' }, { name: 'London', tz: 'Europe/London' }, { name: 'Tokyo', tz: 'Asia/Tokyo' }] }),
    render(w, body, ctx) {
      const d = w.data;
      d.zones = d.zones || [];
      const max = { s: 3, t: 5, w: 4, l: 8 }[w.size];
      const add = headBtn('Add a city', ICON.plus, () => { adding.add(w.id); ctx.refresh(); body.querySelector('input').focus(); });
      body.append(head(w, 'World clock', d.zones.length < 12 && !adding.has(w.id) ? add : null));
      if (adding.has(w.id) || !d.zones.length) {
        const input = el('input', { type: 'text', placeholder: 'City', 'aria-label': 'City to add', autocomplete: 'off' });
        const msg = el('div', { class: 'form-err', role: 'alert' });
        body.append(el('form', {
          class: 'w-add',
          onsubmit: async (e) => {
            e.preventDefault();
            const name = input.value.trim();
            if (!name) return;
            msg.textContent = 'Looking…';
            const hit = await A.geocode(name);
            if (!hit || !hit.timezone) { msg.textContent = 'City not found.'; return; }
            d.zones.unshift({ name: hit.name, tz: hit.timezone });
            if (A.flip) A.flip.page.set(w.id, 0);
            adding.delete(w.id);
            ctx.save();
            ctx.refresh();
          },
        }, [icon(ICON.pin, 14), input, d.zones.length ? el('button', { type: 'button', class: 'x', 'aria-label': 'Cancel', onclick: () => { adding.delete(w.id); ctx.refresh(); } }, icon(ICON.x, 13)) : null]), msg);
      }
      const row = (z) => el('div', { class: 'wc-row', 'data-tz': z.tz }, [
        el('span', { class: 'wc-name', text: z.name }),
        el('span', { class: 'wc-time' }),
        el('span', { class: 'wc-off' }),
        el('button', { type: 'button', class: 'x', 'aria-label': `Remove ${z.name}`, onclick: () => { d.zones = d.zones.filter((x) => x !== z); ctx.save(); ctx.refresh(); } }, icon(ICON.x, 12)),
      ]);
      if (adding.has(w.id) || d.zones.length <= max || !A.flip) {
        body.append(el('div', { class: 'wc-list' }, d.zones.slice(0, adding.has(w.id) ? max - 1 : max).map(row)));
      } else {
        // More cities than fit: flip through them a page at a time.
        const pages = [];
        for (let i = 0; i < d.zones.length; i += max) pages.push([el('div', { class: 'wc-list' }, d.zones.slice(i, i + max).map(row))]);
        body.append(...A.flip.deck(w, pages, 'wc-deck'));
      }
      this.tick(w, body.parentElement);
    },
    menu: (w, ctx) => (w.data.zones.length < 12 ? [{
      label: 'Add a city', icon: ICON.plus,
      action: () => { adding.add(w.id); ctx.refresh(); const i = document.querySelector(`[data-id="${w.id}"] input`); if (i) i.focus(); },
    }] : []),
    tick(w, node) {
      const now = new Date();
      const today = midnight(now).getTime();
      const local = -now.getTimezoneOffset();
      for (const row of node.querySelectorAll('.wc-row')) {
        const tz = row.dataset.tz;
        try {
          const { off, day, hour } = tzOffsetMin(tz, now);
          const parts = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit', timeZone: tz }).formatToParts(now);
          const main = parts.filter((x) => x.type !== 'dayPeriod').map((x) => x.value).join('').trim();
          const period = parts.find((x) => x.type === 'dayPeriod');
          const time = row.querySelector('.wc-time');
          time.textContent = main;
          if (period) time.append(el('small', { text: ` ${period.value}` }));
          const diff = (off - local) / 60;
          const dayDiff = Math.round((day.getTime() - today) / 864e5);
          const dayText = dayDiff > 0 ? 'Tomorrow' : dayDiff < 0 ? 'Yesterday' : 'Today';
          const hrs = diff === 0 ? 'same time' : `${diff > 0 ? '+' : '−'}${Math.abs(diff)}h`;
          row.querySelector('.wc-off').textContent = `${dayText}, ${hrs}`;
          // The day and time difference show on hover.
          row.title = `${dayText}, ${hrs}`;
          row.classList.toggle('night', hour < 6 || hour >= 20);
        } catch {
          row.querySelector('.wc-time').textContent = '--';
        }
      }
      if (A.flip) A.flip.tick(w, node);
    },
  };

  /* ---------- Weather ---------- */
  function cityForm(onDone) {
    const input = el('input', { type: 'text', placeholder: 'Type your city', 'aria-label': 'Your city', autocomplete: 'off' });
    const msg = el('div', { class: 'form-err', role: 'alert' });
    return [el('form', {
      class: 'w-add',
      onsubmit: async (e) => {
        e.preventDefault();
        const name = input.value.trim();
        if (!name) return;
        msg.textContent = 'Looking…';
        if (await A.weather.setCity(name)) { if (onDone) onDone(); } else msg.textContent = 'City not found. Try again.';
      },
    }, [icon(ICON.pin, 14), input]), msg];
  }
  const dayName = (iso) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString([], { weekday: 'short' });
  };
  T.weather = {
    name: 'Weather', blurb: 'Now and this week', icon: ICON.cloud, sizes: ['s', 'w'], size: 's',
    editing: false,
    render(w, body) {
      const W = A.weather;
      const data = W.data;
      const place = W.loc && W.loc.name ? W.loc.name : 'Here';
      if (this.editing || (!W.loc && W.askingCity)) {
        body.append(head(w, 'Weather'), el('p', { class: 'w-hint', text: 'Which city?' }), ...cityForm(() => { this.editing = false; A.refreshType('weather'); }));
        return;
      }
      if (!W.loc) {
        body.append(head(w, 'Weather'), el('div', { class: 'w-center' }, [
          el('p', { class: 'w-hint', text: 'Weather and real sunrise times.' }),
          el('button', { type: 'button', class: 'btn small', text: 'Use my location', onclick: () => W.locate() }),
          el('button', { type: 'button', class: 'w-link', text: 'Type a city', onclick: () => { W.askingCity = true; A.refreshType('weather'); } }),
        ]));
        return;
      }
      if (!data) {
        if (W.failed) {
          body.append(head(w, 'Weather'), el('div', { class: 'w-center' }, [
            el('p', { class: 'w-hint', text: 'Weather is unavailable right now.' }),
            el('button', { type: 'button', class: 'btn small', text: 'Try again', onclick: () => W.refresh(true) }),
          ]));
        } else {
          body.append(head(w, 'Weather'), empty('Loading…'));
          if (!W.loading) W.refresh(true);
        }
        return;
      }
      const c = data.current;
      const today = data.daily[0];
      const nowNode = el('div', { class: 'wx-now' }, [
        el('div', { class: 'wx-top' }, [el('span', { class: 'wx-place', text: place }), el('span', { class: 'wx-icon' }, A.weatherIcon(c.code, c.isDay, 26))]),
        el('div', { class: 'wx-temp', text: `${c.temp}°` }),
        el('div', { class: 'wx-desc', text: A.describeWeather(c.code) }),
        today ? el('div', { class: 'wx-hl', text: `H ${today.max}°  L ${today.min}°` }) : null,
      ]);
      if (w.size !== 'w' && A.flip && data.daily.length > 1) {
        // Small flips from now to the next three days.
        const days = data.daily.slice(1, 4).map((day) => [el('div', { class: 'wx-now' }, [
          el('div', { class: 'wx-top' }, [el('span', { class: 'wx-place', text: dayName(day.date) }), el('span', { class: 'wx-icon' }, A.weatherIcon(day.code, true, 26))]),
          el('div', { class: 'wx-temp', text: `${day.max}°` }),
          el('div', { class: 'wx-desc', text: A.describeWeather(day.code) }),
          el('div', { class: 'wx-hl', text: `Low ${day.min}°` }),
        ])]);
        body.append(...A.flip.deck(w, [[nowNode], ...days], 'whole'));
        return;
      }
      body.append(nowNode);
      if (w.size === 'w') {
        body.append(el('div', { class: 'wx-days' }, data.daily.slice(1, 6).map((day) => el('div', { class: 'wx-day' }, [
          el('span', { class: 'wx-dname', text: dayName(day.date) }),
          A.weatherIcon(day.code, true, 20),
          el('span', { class: 'wx-dmax', text: `${day.max}°` }),
          el('span', { class: 'wx-dmin', text: `${day.min}°` }),
        ]))));
      }
    },
    menu() {
      return [
        { label: 'Change city', icon: ICON.pin, action: () => { this.editing = true; A.refreshType('weather'); const i = document.querySelector('.w-weather input'); if (i) i.focus(); } },
        ...(navigator.geolocation ? [{ label: 'Use my location', icon: ICON.globe, action: () => A.weather.locate() }] : []),
      ];
    },
  };

  /* ---------- Calendar ---------- */
  function firstDayOfWeek() {
    try {
      const loc = new Intl.Locale(navigator.language);
      const info = loc.getWeekInfo ? loc.getWeekInfo() : loc.weekInfo;
      if (info && info.firstDay) return info.firstDay % 7;
    } catch { /* older browsers */ }
    return /-US$/i.test(navigator.language) ? 0 : 1;
  }
  function monthGrid(w, ctx, view) {
    const now = new Date();
    const first = firstDayOfWeek();
    const y = view.getFullYear(), m = view.getMonth();
    const start = (new Date(y, m, 1).getDay() - first + 7) % 7;
    const days = new Date(y, m + 1, 0).getDate();
    const grid = el('div', { class: 'cal-grid', role: 'grid', 'aria-label': view.toLocaleDateString([], { month: 'long', year: 'numeric' }) });
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(2024, 0, 7 + first + i); // 7 Jan 2024 was a Sunday
      grid.append(el('span', { class: 'cal-dow', text: d.toLocaleDateString([], { weekday: 'narrow' }) }));
    }
    for (let i = 0; i < start; i += 1) grid.append(el('span'));
    for (let d = 1; d <= days; d += 1) {
      const isToday = y === now.getFullYear() && m === now.getMonth() && d === now.getDate();
      grid.append(el('span', { class: `cal-d${isToday ? ' today' : ''}`, text: String(d), 'aria-current': isToday ? 'date' : undefined }));
    }
    const shift = (n) => { monthShift.set(w.id, (monthShift.get(w.id) || 0) + n); ctx.refresh(); };
    const nav = el('div', { class: 'cal-nav' }, [
      el('span', { class: 'cal-month', text: view.toLocaleDateString([], { month: 'long', year: 'numeric' }) }),
      monthShift.get(w.id) ? el('button', { type: 'button', class: 'w-link', text: 'Today', onclick: () => { monthShift.delete(w.id); ctx.refresh(); } }) : null,
      headBtn('Previous month', ICON.left, () => shift(-1)),
      headBtn('Next month', ICON.right, () => shift(1)),
    ]);
    return el('div', { class: 'cal-month-box' }, [nav, grid]);
  }
  T.calendar = {
    name: 'Calendar', blurb: 'This month', icon: ICON.calendar, sizes: ['s', 'w', 'l'], size: 's',
    render(w, body, ctx) {
      const now = new Date();
      const big = el('div', { class: 'cal-today' }, [
        el('span', { class: 'cal-wd', text: now.toLocaleDateString([], { weekday: 'long' }) }),
        el('span', { class: 'cal-num', text: String(now.getDate()) }),
        el('span', { class: 'cal-my', text: now.toLocaleDateString([], { month: 'long', year: 'numeric' }) }),
      ]);
      if (w.size === 's') { body.append(big); return; }
      const view = new Date(now.getFullYear(), now.getMonth() + (monthShift.get(w.id) || 0), 1);
      if (w.size === 'w') body.append(big);
      body.append(monthGrid(w, ctx, view));
    },
  };

  /* ---------- Countdown ---------- */
  const parseDay = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d); };
  const daysUntil = (iso) => Math.round((parseDay(iso) - midnight()) / 864e5);
  const daysText = (n) => (n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : n > 1 ? `${n} days` : n === -1 ? 'Yesterday' : `${-n} days ago`);
  T.events = {
    name: 'Countdown', blurb: 'Days until a date', icon: ICON.flag, sizes: ['s', 't', 'w', 'l'], size: 's', renamable: true,
    init: () => ({ events: [] }),
    render(w, body, ctx) {
      const d = w.data;
      d.events = d.events || [];
      const evs = d.events.map((e) => ({ e, n: daysUntil(e.date) }))
        .sort((a, b) => (a.n < 0) - (b.n < 0) || (a.n < 0 ? b.n - a.n : a.n - b.n));
      body.append(head(w, 'Countdown', w.size === 's' ? null : headBtn('Add a date', ICON.plus, () => { adding.add(w.id); ctx.refresh(); body.querySelector('input').focus(); })));
      if (adding.has(w.id) || !evs.length) {
        const name = el('input', { type: 'text', placeholder: 'What’s happening?', 'aria-label': 'Event name', maxlength: 60, autocomplete: 'off' });
        const date = el('input', { type: 'date', 'aria-label': 'Date', value: new Date(Date.now() + 7 * 864e5).toLocaleDateString('en-CA') });
        body.append(el('form', {
          class: 'ev-form',
          onsubmit: (e) => {
            e.preventDefault();
            if (!name.value.trim() || !date.value) { name.focus(); return; }
            d.events.push({ id: uid(), name: name.value.trim(), date: date.value });
            adding.delete(w.id);
            ctx.save();
            ctx.refresh();
          },
        }, [name, el('div', { class: 'ev-form-row' }, [date, el('button', { type: 'submit', class: 'btn small', text: 'Add' })])]));
        if (adding.has(w.id) && evs.length) {
          body.append(el('button', { type: 'button', class: 'w-link', text: 'Cancel', onclick: () => { adding.delete(w.id); ctx.refresh(); } }));
        }
        return;
      }
      if (w.size === 's') {
        // Flips through your dates, soonest first.
        const big = ({ e, n }) => [el('div', { class: 'ev-big' }, [
          el('span', { class: 'ev-num', text: n > 1 ? String(n) : daysText(n) }),
          n > 1 ? el('span', { class: 'ev-unit', text: 'days until' }) : null,
          el('span', { class: 'ev-name', text: e.name }),
        ])];
        body.append(...(evs.length > 1 && A.flip ? A.flip.deck(w, evs.map(big)) : big(evs[0])));
        return;
      }
      body.append(el('ul', { class: 'ev-list' }, evs.map(({ e, n }) => el('li', { class: n < 0 ? 'past' : '' }, [
        el('div', { class: 'ev-what' }, [
          el('span', { class: 'ev-name', text: e.name }),
          el('span', { class: 'ev-date', text: parseDay(e.date).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) }),
        ]),
        el('span', { class: 'ev-days', text: daysText(n) }),
        el('button', { type: 'button', class: 'x', 'aria-label': `Remove ${e.name}`, onclick: () => { d.events = d.events.filter((x) => x !== e); ctx.save(); ctx.refresh(); } }, icon(ICON.x, 12)),
      ]))));
    },
  };

  T.events.tick = (w, node) => { if (A.flip) A.flip.tick(w, node); };
  T.weather.tick = T.events.tick;
  T.events.menu = (w, ctx) => [{
    label: 'Add a date', icon: ICON.plus,
    action: () => { adding.add(w.id); ctx.refresh(); const i = document.querySelector(`[data-id="${w.id}"] input`); if (i) i.focus(); },
  }];

  /* ---------- App folder ---------- */
  T.folder = {
    name: 'App folder', blurb: 'More apps, grouped', icon: ICON.folder, sizes: ['s', 'w', 'l'], size: 's', renamable: true,
    init: () => ({ title: 'Apps', apps: [] }),
    render(w, body, ctx) {
      const d = w.data;
      d.apps = d.apps || [];
      const grid = el('div', { class: 'fd-grid' });
      for (const app of d.apps) {
        const a = el('a', { class: 'fd-app', href: app.url, title: app.name, draggable: 'false' }, [A.appIcon(app), el('span', { class: 'fd-name', text: app.name })]);
        a.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          A.openMenu(a, [
            { label: 'Edit', icon: ICON.pencil, action: () => A.openAddApp(a, { app, title: 'Edit app', saveLabel: 'Save', onSave: (v) => { Object.assign(app, v); ctx.save(); ctx.refresh(); } }) },
            { label: 'Move to dock', icon: ICON.dock, action: () => { d.apps = d.apps.filter((x) => x !== app); A.dockApps().push(app); ctx.save(); ctx.refresh(); A.renderDock(); } },
            'sep',
            { label: 'Remove', icon: ICON.trash, danger: true, action: () => { d.apps = d.apps.filter((x) => x !== app); ctx.save(); ctx.refresh(); } },
          ]);
        });
        grid.append(a);
      }
      const add = el('button', { type: 'button', class: 'fd-app fd-add', 'aria-label': 'Add an app to this folder', title: 'Add an app' }, [el('span', { class: 'tile glassy' }, icon(ICON.plus, 18)), el('span', { class: 'fd-name', text: 'Add' })]);
      add.addEventListener('click', () => A.openAddApp(add, { title: `Add to ${d.title || 'Apps'}`, onSave: (app) => { d.apps.push({ id: uid(), ...app }); ctx.save(); ctx.refresh(); } }));
      grid.append(add);
      body.append(head(w, 'Apps', el('span', { class: 'w-meta', text: d.apps.length ? String(d.apps.length) : '' })), grid);
      if (!d.apps.length) body.append(el('p', { class: 'w-hint small', text: 'Tip: drag an app here from the dock.' }));

      // Drop an app from the dock into the folder.
      const node = body.parentElement;
      node.ondragover = (e) => {
        if (!A.dragging()) return;
        e.preventDefault();
        node.classList.add('drop-ok');
      };
      node.ondragleave = (e) => { if (!node.contains(e.relatedTarget)) node.classList.remove('drop-ok'); };
      node.ondrop = (e) => {
        const drag = A.dragging();
        node.classList.remove('drop-ok');
        if (!drag) return;
        e.preventDefault();
        const apps = A.dockApps();
        const i = apps.indexOf(drag.app);
        if (i >= 0) apps.splice(i, 1);
        d.apps.push(drag.app); // the dock redraws itself when the drag ends
        ctx.save();
        ctx.refresh();
      };
    },
  };
})();
