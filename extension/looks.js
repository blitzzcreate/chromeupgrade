/* Aurora looks: the choices in the Look panel. Accent from the wallpaper, sky-coloured glass,
   grain and edge light, moving backgrounds, clock styles, the opening animation, icon looks,
   live dock icons, the dock's mini player, widget colours, night warmth and the cursor trail. */
(() => {
  const A = window.Aurora;
  const { el, svg, icon, ICON, $, $$ } = A;
  const api = A.api;
  const DEFAULTS = {
    accentAuto: true, glass: 'sky', finish: true, clock: 'thin', opening: true, icons: 'original',
    liveIcons: true, dockPlayer: true, widgets: 'glass', warmth: 'auto', comet: true,
  };
  const CHOICES = {
    glass: ['dark', 'sky'], clock: ['thin', 'serif', 'block'], icons: ['original', 'glossy', 'tinted', 'clear'],
    widgets: ['glass', 'accent', 'pastel'], warmth: ['off', 'auto', 'on'],
  };
  const clean = (o) => {
    const out = { ...DEFAULTS };
    if (!o || typeof o !== 'object') return out;
    for (const k of Object.keys(DEFAULTS)) {
      if (CHOICES[k]) { if (CHOICES[k].includes(o[k])) out[k] = o[k]; } else if (typeof o[k] === 'boolean') out[k] = o[k];
    }
    return out;
  };
  let look = { ...DEFAULTS };
  try { look = clean(JSON.parse(localStorage.getItem('auroraLook'))); } catch { /* first run */ }
  const still = () => A.reduceMotion.matches;

  /* ---------- opening animation: starts before anything is drawn ---------- */
  if (look.opening && !still()) {
    document.body.classList.add('open-focus');
    setTimeout(() => document.body.classList.remove('open-focus'), 1700);
  }

  /* ---------- settings ---------- */
  function classes() {
    const b = document.body.classList;
    b.toggle('finish', look.finish);
    b.toggle('clock-serif', look.clock === 'serif');
    b.toggle('clock-block', look.clock === 'block');
    for (const v of CHOICES.icons) b.toggle(`icons-${v}`, look.icons === v && v !== 'original');
    b.toggle('wt-accent', look.widgets === 'accent');
    b.toggle('wt-pastel', look.widgets === 'pastel');
    if (!look.comet) $('#comet').classList.remove('on');
    warm(new Date());
  }
  function redraw() {
    classes();
    A.paintAccent();
    if (!A.state.data) return;
    scene.key = '';
    A.renderSky();
    A.renderDock();
    // The clock's size and font decide where the widgets may sit.
    A.renderBoard();
  }
  function set(patch) {
    Object.assign(look, patch);
    try { localStorage.setItem('auroraLook', JSON.stringify(look)); } catch { /* private window */ }
    A.store.set('sync', { look });
    redraw();
    if (A.popOpenFor($('#look-btn'))) fill(panel);
  }
  async function load() {
    const got = await A.store.get('sync', ['look']);
    if (got.look) look = clean(got.look);
    try { localStorage.setItem('auroraLook', JSON.stringify(look)); } catch { /* private window */ }
    classes();
    const auto = el('button', { class: 'swatch auto', type: 'button', 'data-auto': '1', 'aria-label': 'Accent from the wallpaper', title: 'From the wallpaper', 'aria-pressed': 'false', onclick: () => set({ accentAuto: true }) }, el('i'));
    $('#accents').append(auto);
    $('#look-btn').addEventListener('click', (e) => openPanel(e.currentTarget));
    document.addEventListener('pointermove', onMove, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => $('#comet').classList.remove('on'));
    window.addEventListener('blur', () => $('#comet').classList.remove('on'));
    if (api.storage && api.storage.onChanged) {
      api.storage.onChanged.addListener((changes, area) => {
        if (area !== 'sync' || !changes.look || !changes.look.newValue) return;
        const next = clean(changes.look.newValue);
        if (JSON.stringify(next) === JSON.stringify(look)) return;
        look = next;
        redraw();
      });
    }
  }

  /* ---------- the Look panel ---------- */
  let panel = null;
  const row = (label, small, control) => el('div', { class: 'menu-row' }, [
    el('span', { class: 'menu-text' }, [el('span', { class: 'menu-label', text: label }), ...(small ? [el('small', { text: small })] : [])]), control,
  ]);
  const toggle = (key, label, small) => row(label, small, el('button', {
    type: 'button', class: 'switch', role: 'switch', 'aria-checked': String(look[key]), 'aria-label': label, onclick: () => set({ [key]: !look[key] }),
  }));
  const pick = (key, label, small, opts) => row(label, small, el('div', { class: 'seg', role: 'group', 'aria-label': label }, opts.map(([v, l]) => el('button', {
    type: 'button', class: look[key] === v ? 'on' : '', 'aria-pressed': String(look[key] === v), text: l, onclick: () => set({ [key]: v }),
  }))));
  function fill(node) {
    const sec = (text) => el('div', { class: 'scene-sec', text });
    node.replaceChildren(
      el('div', { class: 'pop-title', text: 'Look' }),
      sec('Color'),
      toggle('accentAuto', 'Accent from the wallpaper', 'Uses the color opposite your wallpaper, so highlights stand out'),
      pick('widgets', 'Widget colors', '', [['glass', 'Glass'], ['accent', 'Accent'], ['pastel', 'Pastel']]),
      sec('Glass'),
      pick('glass', 'Glass color', 'Sky takes on the color of the time of day', [['dark', 'Dark'], ['sky', 'Sky']]),
      toggle('finish', 'Grain and edge light', 'A fine grain, a bright top edge and a pink-to-blue rim'),
      sec('Clock and icons'),
      pick('clock', 'Clock', '', [['thin', 'Thin'], ['serif', 'Serif'], ['block', 'Block']]),
      pick('icons', 'App icons', '', [['original', 'Original'], ['glossy', 'Glossy'], ['tinted', 'Tinted'], ['clear', 'Clear']]),
      sec('Dock'),
      toggle('liveIcons', 'Live icons', 'Calendar apps show today’s date, weather sites the temperature, and a running focus timer its minutes left'),
      toggle('dockPlayer', 'Mini player', 'Shows what is playing in a tab, with play, pause and next'),
      sec('Motion and night'),
      toggle('opening', 'Opening animation', 'A new tab comes into focus from a blur'),
      toggle('comet', 'Cursor trail', 'A soft glow follows your mouse'),
      pick('warmth', 'Night warmth', 'Turns the page deep amber late at night', [['off', 'Off'], ['auto', 'At night'], ['on', 'Always']]),
      el('div', { class: 'pop-hint', text: 'Moving backgrounds (Aurora drift and Starfield) are in the Background panel. Motion is off if your computer is set to reduce motion.' }),
    );
  }
  function openPanel(btn) {
    if (A.popOpenFor(btn)) return A.closePop();
    panel = A.openPop(btn, [], { cls: 'scene-pop look-pop', label: 'Look' });
    fill(panel);
    A.placePop();
  }

  /* ---------- colour helpers ---------- */
  function hslHex(h, s, l) {
    const a = s * Math.min(l, 1 - l);
    const f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0'); };
    return `#${f(0)}${f(8)}${f(4)}`;
  }
  function hueOfRgb(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn, l = (mx + mn) / 2;
    if (!d) return { h: 0, s: 0, l };
    const h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: h * 60, s: d / (1 - Math.abs(2 * l - 1)), l };
  }
  // The colour opposite the wallpaper's main colour.
  const opposite = (h) => [hslHex((h + 180) % 360, 0.92, 0.68), hslHex((h + 215) % 360, 0.88, 0.66)];
  function mainHue(src) {
    return new Promise((done) => {
      const img = new Image();
      img.onload = () => {
        try {
          const c = document.createElement('canvas');
          c.width = c.height = 24;
          const g = c.getContext('2d', { willReadFrequently: true });
          g.drawImage(img, 0, 0, 24, 24);
          const px = g.getImageData(0, 0, 24, 24).data;
          let x = 0, y = 0, sum = 0;
          for (let i = 0; i < px.length; i += 4) {
            const { h, s, l } = hueOfRgb(px[i], px[i + 1], px[i + 2]);
            const wgt = s * (1 - Math.abs(2 * l - 1));
            x += Math.cos((h * Math.PI) / 180) * wgt; y += Math.sin((h * Math.PI) / 180) * wgt; sum += wgt;
          }
          // A grey photo has no main colour: keep the chosen swatch.
          done(sum / (px.length / 4) < 0.03 ? null : ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360);
        } catch { done(null); }
      };
      img.onerror = () => done(null);
      img.src = src;
    });
  }

  /* ---------- follows the background ---------- */
  const scene = { key: '', pair: null, anim: '' };
  const TINTS = {
    dawn: ['rgba(104, 60, 44, .56)', 'rgba(255, 214, 190, .26)'], day: ['rgba(28, 60, 108, .52)', 'rgba(190, 220, 255, .24)'],
    dusk: ['rgba(84, 42, 86, .56)', 'rgba(255, 190, 230, .24)'], night: ['rgba(16, 24, 76, .56)', 'rgba(170, 185, 255, .2)'],
  };
  const PHOTO_PHASE = { mist: 'dawn', glen: 'day', dusk: 'dusk', peaks: 'night' };
  function onScene({ photo, anim, scened, st, e, morning }) {
    const phase = (photo && PHOTO_PHASE[photo.key]) || (anim ? 'night' : !st.isDay ? 'night' : st.t < 0.22 ? 'dawn' : st.t > 0.78 ? 'dusk' : 'day');
    const root = document.documentElement.style;
    if (look.glass === 'sky') { root.setProperty('--glass-bg', TINTS[phase][0]); root.setProperty('--glass-bd', TINTS[phase][1]); } else { root.removeProperty('--glass-bg'); root.removeProperty('--glass-bd'); }
    showAnim(anim || '');

    const key = !look.accentAuto ? 'off' : photo ? `p:${photo.bg}` : anim ? `a:${anim}` : scened ? `s:${scened}:${phase}` : 'glow';
    if (key === scene.key) return;
    scene.key = key;
    const use = (hue) => { if (scene.key !== key) return; scene.pair = hue === null ? null : opposite(hue); A.paintAccent(); };
    if (key === 'off' || key === 'glow') use(null);
    else if (anim) use(anim === 'aurora' ? 160 : 228);
    else if (scened) { const c = A.scene.light(e, morning).sky[1]; const { h, s } = hueOfRgb(c[0], c[1], c[2]); use(s < 0.08 ? null : h); } else mainHue(photo.key === 'own' ? photo.bg : A.photoFile(photo.key, '-thumb')).then(use);
  }
  const accent = () => (look.accentAuto ? scene.pair : null);

  /* ---------- moving backgrounds ---------- */
  function showAnim(id) {
    const box = $('#anim');
    if (scene.anim === id) return;
    scene.anim = id;
    box.hidden = !id;
    box.className = id;
    box.replaceChildren();
    if (id === 'aurora') box.append(...[1, 2, 3].map((n) => el('i', { class: `blob b${n}` })));
    if (id === 'stars') {
      let seed = 7;
      const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
      const layer = (cls, n, sizes) => el('div', { class: `layer ${cls}` }, Array.from({ length: n }, () => {
        const s = el('i');
        const size = sizes[Math.floor(rnd() * sizes.length)];
        s.style.cssText = `left:${(rnd() * 100).toFixed(2)}%;top:${(rnd() * 100).toFixed(2)}%;width:${size}px;height:${size}px;animation-duration:${(2 + rnd() * 3).toFixed(1)}s;animation-delay:-${(rnd() * 4).toFixed(1)}s`;
        return s;
      }));
      box.append(layer('far', 150, [1, 1, 1.5, 2]), layer('near', 60, [2, 2, 3]));
    }
  }

  /* ---------- cursor trail and star parallax ---------- */
  const ptr = { x: 0, y: 0, raf: 0 };
  const DOTS = [110, 64, 34, 14];
  function onMove(e) {
    if (e.pointerType === 'touch') return;
    ptr.x = e.clientX; ptr.y = e.clientY;
    if (!ptr.raf) ptr.raf = requestAnimationFrame(moveFrame);
  }
  function moveFrame() {
    ptr.raf = 0;
    if (scene.anim === 'stars' && !still()) {
      const box = $('#anim');
      box.style.setProperty('--px', (ptr.x / innerWidth - 0.5).toFixed(3));
      box.style.setProperty('--py', (ptr.y / innerHeight - 0.5).toFixed(3));
    }
    const comet = $('#comet');
    if (!look.comet || still()) { comet.classList.remove('on'); return; }
    if (!comet.firstChild) comet.append(...DOTS.map(() => el('i')));
    [...comet.children].forEach((d, i) => { d.style.transform = `translate(${ptr.x - DOTS[i] / 2}px, ${ptr.y - DOTS[i] / 2}px)`; });
    comet.classList.add('on');
  }

  /* ---------- night warmth ---------- */
  // 0 by day; rises through the evening to 2 (deep amber) from 11:30 PM to 5 AM.
  function warmLevel(now) {
    if (look.warmth === 'off') return 0;
    if (look.warmth === 'on') return 2;
    const h = now.getHours() + now.getMinutes() / 60;
    if (h >= 23.5 || h < 5) return 2;
    if (h >= 22) return 1 + (h - 22) / 1.5;
    if (h >= 21) return h - 21;
    if (h < 6) return 2 * (6 - h);
    return 0;
  }
  function warm(now) {
    const L = warmLevel(now), k = L - 1, node = $('#warmth');
    const f = L <= 0 ? '' : L <= 1
      ? `sepia(${(0.7 * L).toFixed(2)}) saturate(${(1 + 0.3 * L).toFixed(2)}) hue-rotate(${(-12 * L).toFixed(1)}deg) brightness(${(1 - 0.15 * L).toFixed(2)})`
      : `grayscale(${k.toFixed(2)}) sepia(${(0.7 + 0.3 * k).toFixed(2)}) saturate(${(1.3 + 3.7 * k).toFixed(2)}) hue-rotate(${(-12 - 16 * k).toFixed(1)}deg) brightness(${(0.85 - 0.35 * k).toFixed(2)})`;
    node.hidden = !f;
    node.style.backdropFilter = f;
    node.style.webkitBackdropFilter = f;
  }

  /* ---------- dock: live icons ---------- */
  const WEATHER_SITE = /weather|accuweather|wunderground|windy\.com|meteo/i;
  function liveTile(a, app) {
    if (!look.liveIcons) return;
    const old = a.querySelector('.tile');
    const now = new Date();
    let tile = null;
    if (/calendar/i.test(app.url)) {
      tile = el('span', { class: 'tile live live-cal' }, [
        el('span', { class: 'lc-mon', text: now.toLocaleDateString([], { month: 'short' }).replace('.', '') }),
        el('span', { class: 'lc-day', text: String(now.getDate()) }),
      ]);
      a.setAttribute('aria-label', `${a.getAttribute('aria-label')}. Today is ${now.toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}`);
    } else if (WEATHER_SITE.test(A.hostOf(app.url)) && A.weather.data) {
      tile = el('span', { class: 'tile live live-wx', text: `${A.weather.data.current.temp}°` });
      a.setAttribute('aria-label', `${a.getAttribute('aria-label')}. ${A.weather.data.current.temp}${A.weather.unit} now`);
    }
    if (tile && old) old.replaceWith(tile);
  }
  const running = () => A.allWidgets(A.cur()).find((w) => w.type === 'focus' && w.data.end > Date.now());
  const minsLeft = (w) => Math.max(1, Math.ceil((w.data.end - Date.now()) / 60000));
  function focusTile(w) {
    const d = w.data, total = (d.phase === 'break' ? d.brk : d.minutes) * 60000;
    const done = Math.max(0, Math.min(1, 1 - (d.end - Date.now()) / total));
    const ring = svg('svg', { viewBox: '0 0 36 36', 'aria-hidden': 'true' });
    ring.append(
      svg('circle', { cx: 18, cy: 18, r: 15, fill: 'none', stroke: 'rgba(255,255,255,.18)', 'stroke-width': 3 }),
      svg('circle', { cx: 18, cy: 18, r: 15, fill: 'none', stroke: d.phase === 'break' ? '#7fd4a8' : 'var(--accent)', 'stroke-width': 3, 'stroke-linecap': 'round', 'stroke-dasharray': `${(done * 94.2).toFixed(1)} 94.2`, transform: 'rotate(-90 18 18)' }),
    );
    const label = `${d.phase === 'break' ? 'Break' : 'Focus'}: ${minsLeft(w)} min left`;
    return el('span', { class: 'dock-item live-focus', role: 'img', 'aria-label': label }, [
      el('span', { class: 'tile live live-ring' }, [ring, el('b', { text: String(minsLeft(w)) })]),
      el('span', { class: 'dock-name', text: label, 'aria-hidden': 'true' }), el('span', { class: 'open-dot' }),
    ]);
  }

  /* ---------- dock: mini player ---------- */
  function player(s) {
    const go = () => { api.tabs.update(s.tabId, { active: true }); if (api.windows) api.windows.update(s.windowId, { focused: true }); };
    const btn = (label, paths, act, size) => el('button', { type: 'button', class: 'dp-btn', 'aria-label': label, title: label, onclick: () => A.playing.act(act) }, icon(paths, size));
    return el('div', { class: 'dock-player', role: 'group', 'aria-label': 'Now playing' }, [
      s.art ? el('img', { class: 'dp-art', src: s.art, alt: '' }) : el('span', { class: 'dp-art none' }, icon('<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>', 20)),
      el('button', { type: 'button', class: 'dp-text', title: 'Go to the tab', onclick: go }, [el('b', { text: s.title }), el('span', { text: s.artist || s.site })]),
      btn(s.playing ? 'Pause' : 'Play', s.playing ? ICON.pause : ICON.play, 'toggle', 18),
      btn('Next', '<path d="M6 6l9 6-9 6z" fill="currentColor"/><path d="M18 6v12"/>', 'next', 16),
    ]);
  }
  function dockTools() {
    const out = [];
    const w = look.liveIcons && running();
    if (w) out.push(focusTile(w));
    if (look.dockPlayer && A.playing && A.playing.ok()) {
      const s = A.playing.get();
      if (s === undefined) A.playing.poll();
      else if (s) out.push(player(s));
    }
    return out;
  }
  const redock = () => { if (A.state.data && !A.dragging()) A.renderDock(); };
  let dockSig = '';
  function tick(now) {
    if (tick.min !== now.getMinutes()) { tick.min = now.getMinutes(); warm(now); }
    if (look.dockPlayer && A.playing && A.playing.ok() && Date.now() - A.playing.at() > 3000) A.playing.poll();
    const w = look.liveIcons && running();
    const sig = `${now.toDateString()}|${w ? `${w.id}:${w.data.phase}:${minsLeft(w)}` : ''}|${look.liveIcons && A.weather.data ? A.weather.data.current.temp : ''}`;
    if (sig !== dockSig) { const first = !dockSig; dockSig = sig; if (!first) redock(); }
  }

  A.looks = { get: () => look, set, load, accent, onScene, liveTile, dockTools, tick, onPlaying: redock };
})();
