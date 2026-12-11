/* Aurora shell: sidebar (spaces, arc, tabs) and top bar. State comes from the main process. */
(() => {
  const A = window.aurora;
  const $ = (s) => document.querySelector(s);
  const SVG = 'http://www.w3.org/2000/svg';
  const IS_MAC = navigator.platform.startsWith('Mac');
  let S = null;
  let dragId = null;
  let renaming = false;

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
  const cur = () => S && S.spaces.find((s) => s.id === S.activeSpace);
  const activeTab = () => { const s = cur(); return s && s.tabs.find((t) => t.id === s.activeTab); };

  /* ---------- static buttons ---------- */
  const setIcon = (id, name, size) => $(id).replaceChildren(iconSvg(name, size));
  setIcon('#b-sidebar', 'sidebar');
  setIcon('#b-back', 'back');
  setIcon('#b-forward', 'forward');
  setIcon('#b-reload', 'reload', 17);
  setIcon('#b-split', 'split');
  setIcon('#b-overview', 'overview');
  setIcon('#find-prev', 'up', 16);
  setIcon('#find-next', 'down', 16);
  setIcon('#find-close', 'close', 16);
  $('#new-tab .plus').append(iconSvg('plus', 16));
  $('#newtab-key').textContent = IS_MAC ? '⌘T' : 'Ctrl+T';

  $('#b-sidebar').onclick = () => A.cmd('toggleSidebar');
  $('#b-back').onclick = () => A.cmd('back');
  $('#b-forward').onclick = () => A.cmd('forward');
  $('#b-reload').onclick = () => { const t = activeTab(); A.cmd(t && t.loading ? 'stop' : 'reload'); };
  $('#b-split').onclick = () => A.cmd('toggleSplit');
  $('#b-overview').onclick = () => A.cmd('overview');
  $('#pill').onclick = () => A.cmd('bar', 'url');
  $('#new-tab').onclick = () => A.cmd('newTab');

  /* ---------- arc of light for the space ---------- */
  function dayWindow(now, loc) {
    let rise; let set;
    const sun = loc && typeof sunTimes === 'function' ? sunTimes(now, loc.lat, loc.lon) : null;
    if (sun) { rise = sun.rise; set = sun.set; } else {
      rise = new Date(now); rise.setHours(6, 30, 0, 0);
      set = new Date(now); set.setHours(18, 30, 0, 0);
    }
    return { rise, set };
  }
  function renderArc() {
    const box = $('#space-arc');
    const now = new Date();
    const { rise, set } = dayWindow(now, S && S.loc);
    const p0 = [14, 54]; const p1 = [120, -14]; const p2 = [226, 54];
    const at = (t) => [
      (1 - t) ** 2 * p0[0] + 2 * (1 - t) * t * p1[0] + t ** 2 * p2[0],
      (1 - t) ** 2 * p0[1] + 2 * (1 - t) * t * p1[1] + t ** 2 * p2[1],
    ];
    const d = `M${p0} Q${p1} ${p2}`;
    const kids = [svg('line', { class: 'horizon', x1: 4, y1: 54, x2: 236, y2: 54 }), svg('path', { class: 'track', d })];
    const day = now >= rise && now <= set;
    if (day) {
      const t = (now - rise) / (set - rise);
      const [x, y] = at(t);
      // the part of the arc already travelled is lit
      const m = [(1 - t) * p0[0] + t * p1[0], (1 - t) * p0[1] + t * p1[1]];
      kids.push(svg('path', { class: 'lit', d: `M${p0} Q${m} ${x},${y}` }));
      kids.push(svg('circle', { cx: x, cy: y, r: 11, fill: 'var(--accent)', opacity: '.22' }));
      kids.push(svg('circle', { cx: x, cy: y, r: 4.2, fill: '#fff' }));
      document.body.classList.remove('night');
    } else {
      // night: the light waits just under the horizon
      kids.push(svg('circle', { cx: 120, cy: 62, r: 8, fill: 'var(--accent)', opacity: '.16' }));
      kids.push(svg('circle', { cx: 120, cy: 62, r: 3, fill: 'rgba(255,255,255,.75)' }));
      document.body.classList.add('night');
    }
    box.replaceChildren(...kids);
    $('#space-time').textContent = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }).replace(/\s?[AP]M$/i, '');
  }

  /* ---------- tabs ---------- */
  function favNode(t) {
    const box = el('span', { class: 'fav' });
    if (t.loading) box.append(el('span', { class: 'spin' }));
    else if (t.favicon) {
      const img = el('img', { src: t.favicon, alt: '' });
      img.onerror = () => img.replaceWith(iconSvg('globe', 16));
      box.append(img);
    } else box.append(iconSvg('arc', 18));
    return box;
  }
  function renderTabs() {
    if (dragId) return;
    const s = cur();
    const list = $('#tabs');
    const split = s.split || [];
    list.replaceChildren(...s.tabs.map((t, i) => {
      const li = el('li', {
        class: `tab${t.id === s.activeTab ? ' active' : ''}${split.includes(t.id) ? ' in-split' : ''}${t.crashed ? ' crashed' : ''}`,
        draggable: 'true',
        title: t.url || 'New Tab',
        'aria-current': t.id === s.activeTab ? 'page' : 'false',
      });
      li.append(favNode(t), el('span', { class: 'title', text: t.crashed ? `${t.title} (stopped, click to reload)` : t.title }));
      if (t.audible || t.muted) {
        li.append(el('button', { class: 'audio', type: 'button', 'aria-label': t.muted ? 'Unmute tab' : 'Mute tab', onclick: (e) => { e.stopPropagation(); A.cmd('toggleMute', t.id); } }, iconSvg(t.muted ? 'muted' : 'sound', 15)));
      }
      li.append(el('button', { class: 'x', type: 'button', 'aria-label': `Close ${t.title}`, onclick: (e) => { e.stopPropagation(); A.cmd('closeTab', t.id); } }, iconSvg('close', 14)));
      li.addEventListener('click', () => A.cmd('activate', t.id));
      li.addEventListener('auxclick', (e) => { if (e.button === 1) A.cmd('closeTab', t.id); });
      li.addEventListener('contextmenu', (e) => { e.preventDefault(); A.cmd('tabMenu', t.id); });
      li.addEventListener('dragstart', (e) => { dragId = t.id; li.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; });
      li.addEventListener('dragend', () => { dragId = null; renderTabs(); });
      li.addEventListener('dragover', (e) => { if (!dragId) return; e.preventDefault(); clearDrop(); li.classList.add('drop-before'); });
      li.addEventListener('drop', (e) => {
        e.preventDefault();
        const id = dragId;
        const from = s.tabs.findIndex((x) => x.id === id);
        dragId = null;
        if (id && id !== t.id) A.cmd('moveTab', id, from < i ? i - 1 : i);
        clearDrop();
      });
      return li;
    }));
  }
  const clearDrop = () => document.querySelectorAll('.drop-before').forEach((n) => n.classList.remove('drop-before'));
  $('#tabs').addEventListener('dragover', (e) => { if (dragId && e.target === $('#tabs')) e.preventDefault(); });
  $('#tabs').addEventListener('drop', (e) => {
    if (!dragId || e.target !== $('#tabs')) return;
    e.preventDefault();
    A.cmd('moveTab', dragId, cur().tabs.length);
    dragId = null;
  });

  /* ---------- spaces ---------- */
  function renderSpaces() {
    const box = $('#spaces');
    box.replaceChildren(
      ...S.spaces.map((sp) => {
        const b = el('button', {
          class: `space-dot${sp.id === S.activeSpace ? ' on' : ''}`, type: 'button',
          title: sp.name, 'aria-label': `Space: ${sp.name}`, 'aria-pressed': String(sp.id === S.activeSpace),
          text: sp.name.trim().slice(0, 1).toUpperCase(),
          onclick: () => A.cmd('switchSpace', sp.id),
          oncontextmenu: (e) => { e.preventDefault(); A.cmd('spaceMenu', sp.id); },
        });
        b.style.setProperty('--a', sp.accent[0]);
        b.style.setProperty('--b', sp.accent[1]);
        return b;
      }),
      el('button', { class: 'space-add', type: 'button', title: 'New space', 'aria-label': 'New space', onclick: () => A.cmd('addSpace') }, iconSvg('plus', 14)),
    );
    if (!renaming) $('#space-name').value = cur().name;
  }
  const nameInput = $('#space-name');
  function startRename() {
    renaming = true;
    nameInput.readOnly = false;
    nameInput.value = cur().name;
    nameInput.focus();
    nameInput.select();
  }
  function endRename(commit) {
    if (!renaming) return;
    renaming = false;
    nameInput.readOnly = true;
    if (commit) A.cmd('renameSpace', S.activeSpace, nameInput.value);
    nameInput.value = cur().name;
    nameInput.blur();
  }
  nameInput.addEventListener('dblclick', startRename);
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') endRename(true);
    if (e.key === 'Escape') endRename(false);
  });
  nameInput.addEventListener('blur', () => endRename(true));
  A.on('space:rename', () => setTimeout(startRename, 50));

  /* ---------- top bar ---------- */
  function renderTop() {
    const t = activeTab();
    if (!t) return;
    $('#b-back').disabled = !t.canBack;
    $('#b-forward').disabled = !t.canForward;
    setIcon('#b-reload', t.loading ? 'stop' : 'reload', 17);
    $('#b-reload').setAttribute('aria-label', t.loading ? 'Stop' : 'Reload');
    const s = cur();
    $('#b-split').classList.toggle('on', !!(s.split && s.split.includes(s.activeTab)));
    $('#b-sidebar').classList.toggle('on', !S.sidebar);
    const pill = $('#pill');
    pill.classList.toggle('loading', t.loading);
    const text = $('#pill-text');
    if (t.host) {
      $('#pill-icon').replaceChildren(iconSvg(t.secure ? 'lock' : 'globe', 13));
      text.replaceChildren(el('b', { text: t.host }), document.createTextNode(t.title && t.title !== t.url ? `  ·  ${t.title}` : ''));
    } else {
      $('#pill-icon').replaceChildren(iconSvg('search', 14));
      text.textContent = 'Search or enter website';
    }
  }
  function renderPanes() {
    const s = cur();
    const split = S.panes.length > 1;
    $('#panes').replaceChildren(...S.panes.map((p) => {
      const n = el('div', { class: `pane${p.active ? ' active' : ''}${split ? ' split' : ''}` });
      Object.assign(n.style, { left: `${p.x}px`, top: `${p.y}px`, width: `${p.width}px`, height: `${p.height}px` });
      return n;
    }));
    return s;
  }

  /* ---------- find in page ---------- */
  const find = $('#findbar');
  const fq = $('#find-q');
  function openFind() {
    find.hidden = false;
    $('#pill').hidden = true;
    fq.focus();
    fq.select();
    if (fq.value) A.cmd('find', fq.value, true, false);
  }
  function closeFind() {
    find.hidden = true;
    $('#pill').hidden = false;
    $('#find-count').textContent = '';
    A.cmd('stopFind');
  }
  A.on('find:open', openFind);
  A.on('find-result', (r) => { $('#find-count').textContent = r.total ? `${r.active}/${r.total}` : 'No matches'; });
  fq.addEventListener('input', () => { if (fq.value) A.cmd('find', fq.value, true, false); else { $('#find-count').textContent = ''; A.cmd('stopFind'); fq.focus(); } });
  fq.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeFind();
    if (e.key === 'Enter') { e.preventDefault(); A.cmd('find', fq.value, !e.shiftKey, true); }
  });
  find.addEventListener('submit', (e) => e.preventDefault());
  $('#find-next').onclick = () => A.cmd('find', fq.value, true, true);
  $('#find-prev').onclick = () => A.cmd('find', fq.value, false, true);
  $('#find-close').onclick = closeFind;

  /* ---------- render ---------- */
  let lastSpace = null;
  function render() {
    const s = cur();
    if (!s) return;
    const root = document.documentElement.style;
    root.setProperty('--accent', s.accent[0]);
    root.setProperty('--accent2', s.accent[1]);
    root.setProperty('--sb', `${S.sidebarWidth}px`);
    root.setProperty('--top', `${S.topHeight}px`);
    const b = document.body.classList;
    b.toggle('mac', S.platform === 'darwin');
    b.toggle('wco', S.platform !== 'darwin');
    b.toggle('sb-hidden', !S.sidebar);
    b.toggle('fullscreen', S.fullscreen);
    if (lastSpace && lastSpace !== s.id && !find.hidden) closeFind();
    lastSpace = s.id;
    renderTabs();
    renderSpaces();
    renderTop();
    renderPanes();
    renderArc();
  }
  A.on('update:ready', ({ version }) => {
    $('#update-version').textContent = version;
    $('#update').hidden = false;
  });
  $('#update-restart').onclick = () => A.cmd('restartToUpdate');
  A.on('state', (state) => { S = state; render(); });
  A.cmd('state').then((state) => { if (!S) { S = state; render(); } });
  setInterval(() => { if (S) renderArc(); }, 30000);
})();
