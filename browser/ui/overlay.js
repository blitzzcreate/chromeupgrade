/* Aurora overlays: the one bar (Search / Ask / History) and the overview of tabs. */
(() => {
  const A = window.aurora;
  const $ = (s) => document.querySelector(s);
  const SVG = 'http://www.w3.org/2000/svg';
  let S = null;
  let mode = 'search';
  let items = [];
  let sel = 0;
  let thumbs = {};
  let ovSpace = null;
  let seq = 0;
  let page = null; // the tab Ask can attach
  let attached = false;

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
  const close = () => A.cmd('closeOverlay');
  const cur = () => S && S.spaces.find((s) => s.id === S.activeSpace);

  function applyAccent(space) {
    if (!space) return;
    document.documentElement.style.setProperty('--accent', space.accent[0]);
    document.documentElement.style.setProperty('--accent2', space.accent[1]);
  }

  /* ---------- one bar ---------- */
  const q = $('#q');
  const looksLikeUrl = (t) => !/\s/.test(t) && (/^https?:\/\//i.test(t) || /^localhost(:\d+)?(\/|$)/i.test(t) || /^[^/:]+\.[a-z]{2,}(:\d+)?(\/.*)?$/i.test(t));

  function setMode(m) {
    mode = m;
    document.querySelectorAll('.modes button').forEach((b) => {
      b.classList.toggle('on', b.dataset.mode === m);
      b.setAttribute('aria-selected', String(b.dataset.mode === m));
    });
    q.placeholder = { search: 'Search or enter website', ask: attached ? 'Ask about this page, or press Enter to summarize' : 'Ask anything', history: 'Search your history' }[m];
    renderAttach();
    q.setAttribute('aria-label', q.placeholder);
    $('#field-icon').replaceChildren(iconSvg({ search: 'search', ask: 'sparkle', history: 'history' }[m], 20));
    refresh();
  }
  document.querySelectorAll('.modes button').forEach((b) => b.addEventListener('mousedown', (e) => { e.preventDefault(); setMode(b.dataset.mode); q.focus(); }));

  function renderAttach() {
    const box = $('#attach');
    if (mode !== 'ask' || !page) { box.hidden = true; box.replaceChildren(); return; }
    box.hidden = false;
    const fav = page.favicon ? el('img', { src: page.favicon, alt: '' }) : iconSvg('globe', 14);
    if (fav.tagName === 'IMG') fav.onerror = () => fav.replaceWith(iconSvg('globe', 14));
    const toggle = (on) => { attached = on; setMode('ask'); q.focus(); };
    box.replaceChildren(attached
      ? el('span', { class: 'att on' }, [fav, el('span', { class: 'att-t', text: page.title }), el('button', { type: 'button', class: 'att-x', 'aria-label': 'Don’t include this page', title: 'Remove', onmousedown: (e) => { e.preventDefault(); toggle(false); } }, iconSvg('close', 12))])
      : el('button', { type: 'button', class: 'att', onmousedown: (e) => { e.preventDefault(); toggle(true); } }, [iconSvg('plus', 13), el('span', { class: 'att-t', text: `Include this page: ${page.host}` })]));
  }
  function goItem(text) {
    if (mode === 'ask' && attached) return { kind: 'askpage', title: text ? `Ask about this page: ${text}` : 'Summarize this page', sub: 'Opens Claude beside the page', icon: 'sparkle' };
    if (mode === 'ask') return { kind: 'go', title: `Ask Claude: ${text}`, sub: 'Opens claude.ai', icon: 'sparkle' };
    if (looksLikeUrl(text)) return { kind: 'go', title: text, sub: 'Go to website', icon: 'globe' };
    return { kind: 'go', title: text, sub: 'Search Google', icon: 'search' };
  }
  async function refresh() {
    const text = q.value.trim();
    const my = ++seq;
    const found = mode === 'ask' ? [] : await A.cmd('suggest', text, mode === 'history' ? 'history' : 'all');
    if (my !== seq) return;
    items = [];
    if ((text || (mode === 'ask' && attached)) && mode !== 'history') items.push(goItem(text));
    items.push(...(found || []));
    sel = 0;
    renderResults(text);
  }
  function resultIcon(it) {
    const box = el('span', { class: 'ic' });
    if (it.favicon) {
      const img = el('img', { src: it.favicon, alt: '' });
      img.onerror = () => img.replaceWith(iconSvg('globe', 16));
      box.append(img);
    } else {
      box.append(iconSvg(it.icon || { command: 'command', closed: 'history', tab: 'globe' }[it.kind] || 'globe', 16));
    }
    return box;
  }
  function renderResults(text) {
    const list = $('#results');
    const rows = [];
    let lastGroup = null;
    items.forEach((it, i) => {
      const group = !text && mode === 'search' ? ({ tab: 'Recent tabs', closed: 'Recently closed' }[it.kind] || null) : null;
      if (group && group !== lastGroup) rows.push(el('li', { class: 'group', role: 'presentation', text: group }));
      lastGroup = group;
      const sub = it.kind === 'history' && it.when ? `${it.sub}` : it.sub;
      const li = el('li', { class: `res${i === sel ? ' sel' : ''}`, role: 'option', 'aria-selected': String(i === sel), id: `r${i}` }, [
        resultIcon(it),
        el('span', { class: 'txt' }, [el('span', { class: 't', text: it.title }), sub ? el('span', { class: 's', text: sub }) : null]),
        it.kind === 'command' ? el('kbd', { class: 'k', text: it.sub || '' }) : null,
      ]);
      if (it.kind === 'command') li.querySelector('.s').remove();
      li.addEventListener('mousemove', () => { if (sel !== i) { sel = i; mark(); } });
      li.addEventListener('mousedown', (e) => { e.preventDefault(); run(it, e.metaKey || e.ctrlKey); });
      rows.push(li);
    });
    list.replaceChildren(...rows);
    q.setAttribute('aria-activedescendant', items.length ? `r${sel}` : '');
  }
  function mark() {
    document.querySelectorAll('.res').forEach((n) => {
      const on = n.id === `r${sel}`;
      n.classList.toggle('sel', on);
      n.setAttribute('aria-selected', String(on));
      if (on) n.scrollIntoView({ block: 'nearest' });
    });
    q.setAttribute('aria-activedescendant', `r${sel}`);
  }
  function run(it, newTab) {
    const text = q.value.trim();
    if (!it) {
      if (mode === 'ask' && attached) A.cmd('askPage', text);
      else if (text) A.cmd('navigate', text, mode === 'ask' ? 'ask' : 'search', newTab);
      return;
    }
    if (it.kind === 'askpage') A.cmd('askPage', text);
    else if (it.kind === 'go') A.cmd('navigate', text, mode === 'ask' ? 'ask' : 'search', newTab);
    else if (it.kind === 'tab') A.cmd('activate', it.id);
    else if (it.kind === 'closed') A.cmd('reopenClosed', it.id);
    else if (it.kind === 'history') A.cmd('openUrl', it.url, newTab);
    else if (it.kind === 'command') { A.cmd('closeOverlay').then(() => A.cmd(it.id)); }
  }
  let timer = null;
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(refresh, 50); });
  q.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); if (items.length) { sel = (sel + 1) % items.length; mark(); } }
    else if (e.key === 'ArrowUp') { e.preventDefault(); if (items.length) { sel = (sel - 1 + items.length) % items.length; mark(); } }
    else if (e.key === 'Enter') { e.preventDefault(); run(items[sel], e.metaKey || e.ctrlKey || e.shiftKey); }
    else if (e.key === 'Tab') {
      e.preventDefault();
      const order = ['search', 'ask', 'history'];
      setMode(order[(order.indexOf(mode) + (e.shiftKey ? 2 : 1)) % 3]);
    }
  });

  /* ---------- overview ---------- */
  function renderOverview() {
    const sp = S.spaces.find((s) => s.id === ovSpace) || cur();
    applyAccent(sp);
    $('#ov-spaces').replaceChildren(...S.spaces.map((s) => el('button', {
      type: 'button', role: 'tab', class: s.id === sp.id ? 'on' : '', 'aria-selected': String(s.id === sp.id), text: s.name,
      onclick: () => { ovSpace = s.id; renderOverview(); },
    })));
    const box = $('#ov-cards');
    const W = window.innerWidth;
    const CW = 260; const CH = 190; const GX = 26; const GY = 30;
    const cols = Math.max(1, Math.min(sp.tabs.length, Math.floor((W - 80 + GX) / (CW + GX))));
    const rowW = cols * CW + (cols - 1) * GX;
    const x0 = (W - rowW) / 2;
    const ax0 = x0 - 30; const ax2 = x0 + rowW + 30; const ay = 170; const peak = 70;
    // x is linear in t because the control point sits midway, so solve t from x directly
    const arcY = (x) => { const t = (x - ax0) / (ax2 - ax0); return (1 - t) ** 2 * ay + 2 * (1 - t) * t * peak + t ** 2 * ay; };
    const rows = Math.ceil(sp.tabs.length / cols);
    const height = ay + 40 + rows * (CH + GY) + 60;
    const art = svg('svg', { width: W, height, class: 'ov-svg' });
    art.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;overflow:visible';
    art.append(svg('path', { d: `M${ax0},${ay} Q${(ax0 + ax2) / 2},${2 * peak - ay} ${ax2},${ay}`, fill: 'none', stroke: 'rgba(255,255,255,.3)', 'stroke-width': 1.5, 'stroke-dasharray': '1.5 7', 'stroke-linecap': 'round' }));
    // the light on the overview arc sits where today's time is
    const now = new Date();
    const sun = S.loc && typeof sunTimes === 'function' ? sunTimes(now, S.loc.lat, S.loc.lon) : null;
    const rise = sun ? sun.rise : new Date(new Date(now).setHours(6, 30, 0, 0));
    const set = sun ? sun.set : new Date(new Date(now).setHours(18, 30, 0, 0));
    if (now >= rise && now <= set) {
      const lx = ax0 + (ax2 - ax0) * ((now - rise) / (set - rise));
      art.append(svg('circle', { cx: lx, cy: arcY(lx), r: 16, fill: 'var(--accent)', opacity: '.25' }), svg('circle', { cx: lx, cy: arcY(lx), r: 5.5, fill: '#fff' }));
    }
    const cards = sp.tabs.map((t, i) => {
      const c = i % cols; const r = Math.floor(i / cols);
      const cx = x0 + c * (CW + GX);
      const mid = cx + CW / 2;
      const top = arcY(mid) + 44 + r * (CH + GY);
      if (r === 0) {
        art.append(svg('line', { x1: mid, y1: arcY(mid), x2: mid, y2: top, stroke: 'rgba(255,255,255,.16)' }), svg('circle', { cx: mid, cy: arcY(mid), r: 2.6, fill: 'rgba(255,255,255,.6)' }));
      }
      const shot = el('div', { class: `shot${thumbs[t.id] ? '' : ' blank'}` });
      if (thumbs[t.id]) shot.style.backgroundImage = `url("${thumbs[t.id]}")`;
      const fav = t.favicon ? el('img', { src: t.favicon, alt: '' }) : iconSvg('arc', 16);
      if (fav.tagName === 'IMG') fav.onerror = () => fav.replaceWith(iconSvg('globe', 16));
      const card = el('button', {
        type: 'button', class: `card${t.id === sp.activeTab ? ' active' : ''}`, 'aria-label': t.title,
        onclick: () => { A.cmd('switchSpace', sp.id).then(() => A.cmd('activate', t.id)); },
      }, [shot, el('div', { class: 'meta' }, [fav, el('span', { class: 't', text: t.title })])]);
      card.append(el('span', {
        class: 'cx', role: 'button', 'aria-label': `Close ${t.title}`,
        onclick: (e) => { e.stopPropagation(); delete thumbs[t.id]; A.cmd('closeTab', t.id); },
      }, iconSvg('close', 14)));
      card.style.left = `${cx}px`;
      card.style.top = `${top}px`;
      return card;
    });
    box.replaceChildren(art, ...cards);
    box.style.overflowY = 'auto';
  }


  /* ---------- peek ---------- */
  const mac = navigator.platform.startsWith('Mac');
  let pk = null;
  function pkBtn(label, ic, cmd, arg, cls = '', short) {
    return el('button', { type: 'button', class: `pk-btn ${cls}`, title: label, 'aria-label': label, onclick: () => A.cmd(cmd, arg) }, [iconSvg(ic, 14), short === null ? null : el('span', { class: `lbl${short ? '' : ' long'}`, text: short || label })]);
  }
  function renderPeek(info) {
    pk = info;
    if (!info) return;
    document.body.classList.toggle('peek-card', info.mode === 'card');
    document.body.classList.toggle('peek-mini', info.mode !== 'card');
    const c = info.card;
    Object.assign($('#pk-card').style, { left: `${c.x}px`, top: `${c.y}px`, width: `${c.width}px`, height: `${c.height}px` });
    const fav = el('span', { class: 'fav' });
    if (info.favicon) { const img = el('img', { src: info.favicon, alt: '' }); img.onerror = () => img.replaceWith(iconSvg('globe', 16)); fav.append(img); } else fav.append(iconSvg('globe', 16));
    const kids = [];
    if (info.canBack) kids.push(el('button', { type: 'button', class: 'pk-btn icon', title: 'Back', 'aria-label': 'Back', onclick: () => A.cmd('peekBack') }, iconSvg('back', 15)));
    kids.push(info.loading ? el('span', { class: 'spin', role: 'img', 'aria-label': 'Loading' }) : fav);
    kids.push(el('span', { class: 'who' }, [el('b', { text: info.title || info.host }), el('span', { text: info.host })]));
    if (info.mode === 'card') {
      kids.push(
        pkBtn('Ask Claude about this page', 'sparkle', 'peekKeep', 'ask', '', 'Ask'),
        pkBtn('Copy link', 'copy', 'peekCopy', null, '', 'Copy link'),
        pkBtn('Open in split view', 'split', 'peekKeep', 'split', '', 'Open in split'),
        pkBtn('Open as tab', 'tab', 'peekKeep', 'tab', 'primary', 'Open as tab'),
      );
    } else {
      kids.push(
        pkBtn('Expand (Space)', 'expand', 'peekExpand', null, '', 'Expand'),
        pkBtn('Open as tab', 'tab', 'peekKeep', 'tab', 'primary', 'Open'),
      );
    }
    kids.push(el('button', { type: 'button', class: 'pk-btn icon', title: 'Close (Esc)', 'aria-label': 'Close Peek', onclick: () => A.cmd('peekClose') }, iconSvg('close', 14)));
    $('#pk-head').replaceChildren(...kids);
    const keys = $('#pk-keys');
    keys.hidden = info.mode !== 'card';
    if (info.mode === 'card') {
      const m = mac ? '⌘' : 'Ctrl+';
      keys.replaceChildren(...[['Esc', 'close'], [`${m}↵`, 'open as tab'], [`${m}\\`, 'open in split']].map(([k, t]) => el('span', {}, [el('kbd', { text: k }), document.createTextNode(t)])));
      Object.assign(keys.style, { left: `${c.x + c.width / 2}px`, top: `${c.y + c.height + 4}px` });
      keys.hidden = c.y + c.height + 22 > window.innerHeight;
    }
  }
  A.on('peek', (info) => { if (!$('#peek').hidden) renderPeek(info); });
  document.addEventListener('keydown', (e) => {
    if ($('#peek').hidden || !pk) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key === 'Enter') { e.preventDefault(); A.cmd('peekKeep', 'tab'); }
    else if (pk.mode !== 'card' && e.key === ' ' && !e.target.closest('button')) { e.preventDefault(); A.cmd('peekExpand'); }
  });

  /* ---------- open / close ---------- */
  A.on('overlay:open', (p) => {
    const isOv = p.mode === 'overview';
    const isPk = p.mode === 'peek';
    document.body.classList.toggle('ov', isOv);
    document.body.classList.remove('peek-card', 'peek-mini');
    $('#bar').hidden = isOv || isPk;
    $('#overview').hidden = !isOv;
    $('#peek').hidden = !isPk;
    pk = null;
    if (isPk) { applyAccent(cur()); renderPeek(p.peek); A.cmd('peekFocus'); return; }
    applyAccent(cur());
    if (isOv) {
      thumbs = p.thumbs || {};
      ovSpace = S ? S.activeSpace : null;
      if (S) renderOverview();
      const first = document.querySelector('.card.active') || document.querySelector('.card');
      if (first) first.focus();
      return;
    }
    q.value = p.text || '';
    page = p.page || null;
    attached = !!(page && p.attach);
    setMode(['history', 'ask'].includes(p.mode) ? p.mode : 'search');
    q.focus();
    q.select();
  });
  A.on('state', (state) => {
    S = state;
    if (!$('#overview').hidden) renderOverview(); else applyAccent(cur());
  });
  A.cmd('state').then((state) => { if (!S) S = state; });
  $('#backdrop').addEventListener('mousedown', close);
  $('#overview').addEventListener('mousedown', (e) => { if (e.target.id === 'overview' || e.target.id === 'ov-cards') close(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); close(); } });
  window.addEventListener('resize', () => { if (!$('#overview').hidden && S) renderOverview(); });
})();
