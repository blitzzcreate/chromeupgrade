/* Aurora scenes: a landscape drawn in code. The sky and the land change colour with the sun,
   and the big clock sits between the far layers and the front hill. */
(() => {
  const A = (window.Aurora = window.Aurora || {});
  const NS = 'http://www.w3.org/2000/svg';

  /* ---------- colour ---------- */
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const rgb = (c) => (typeof c === 'string' ? hex(c) : c);
  const mix = (a, b, t) => { a = rgb(a); b = rgb(b); return a.map((v, i) => Math.round(v + (b[i] - v) * t)); };
  const css = (c) => `rgb(${rgb(c).join(',')})`;
  const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
  const smooth = (t) => t * t * (3 - 2 * t);

  // Sky colours from top to horizon.
  const SKY = {
    night: ['#03050d', '#0a1230', '#1a2350'],
    day: ['#1d4fae', '#4686d6', '#9cc6ec'],
    dawn: ['#2b3170', '#a0648f', '#f3b28c'],
    dusk: ['#1e1c50', '#984370', '#f6925a'],
  };

  // e is the sun's height: 1 at noon, 0 at sunrise/sunset, -1 in the middle of the night.
  function light(e, morning) {
    const day = smooth(clamp((e + 0.12) / 0.45));
    const warm = smooth(clamp(1 - Math.abs(e - 0.02) / 0.3));
    const gold = morning ? SKY.dawn : SKY.dusk;
    const sky = SKY.night.map((n, i) => mix(mix(n, SKY.day[i], day), gold[i], warm * 0.8));
    return { day, warm, sky };
  }

  /* ---------- shapes ---------- */
  function rng(seed) {
    let s = seed >>> 0;
    return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  }
  const STEP = 6;
  function path(w, h, yAt) {
    let d = `M0 ${h} L0 ${yAt(0).toFixed(1)}`;
    for (let x = STEP; x < w + STEP; x += STEP) d += ` L${Math.min(x, w)} ${yAt(Math.min(x, w)).toFixed(1)}`;
    return `${d} L${w} ${h} Z`;
  }
  const waves = (seed, n = 3) => {
    const r = rng(seed);
    return Array.from({ length: n }, (_, i) => ({ f: (0.5 + r() * 1.3) * (i + 1), p: r() * Math.PI * 2, a: 1 / (i + 1.4) }));
  };
  const wave = (ws, u) => ws.reduce((s, k) => s + k.a * Math.sin(u * Math.PI * 2 * k.f + k.p), 0);

  // Rolling hills along a baseline.
  const hills = (seed) => (g, base, amp) => { const ws = waves(seed); return (x) => base - amp * wave(ws, x / g.w); };
  // Jagged peaks: midpoint displacement, sampled with a little smoothing.
  const peaks = (seed) => (g, base, amp) => {
    const r = rng(seed);
    const N = 128;
    const pts = new Array(N + 1).fill(0);
    pts[0] = r() * 0.4; pts[N] = r() * 0.4;
    for (let step = N; step > 1; step /= 2) {
      const spread = step / N;
      for (let i = step / 2; i < N; i += step) pts[i] = (pts[i - step / 2] + pts[i + step / 2]) / 2 + (r() - 0.45) * spread * 1.6;
    }
    const lo = Math.min(...pts), hi = Math.max(...pts);
    return (x) => {
      const f = (x / g.w) * N, i = Math.min(N - 1, Math.floor(f)), t = f - i;
      return base - amp * ((pts[i] + (pts[i + 1] - pts[i]) * t - lo) / (hi - lo));
    };
  };
  // Sand dunes: waves with a steep side and a long gentle side.
  const dunes = (seed) => (g, base, amp) => {
    const ws = waves(seed, 2);
    return (x) => {
      const u = x / g.w;
      const ph = u * Math.PI * 2 * (1.2 + ws[0].f * 0.6) + ws[0].p;
      return base - amp * (0.55 + 0.45 * Math.sin(ph + 0.75 * Math.sin(ph))) - amp * 0.25 * Math.sin(u * Math.PI * 2 * ws[1].f + ws[1].p);
    };
  };
  // The front hill: a wide dome whose top crosses the bottom of the clock.
  const dome = (seed, ripple, steep = 0.16) => (g, crest) => {
    const ws = waves(seed);
    const drop = Math.max(40, g.h * steep);
    return (x) => {
      const u = (x - g.cx) / (g.w / 2);
      return crest + drop * u * u + ripple * wave(ws, x / g.w);
    };
  };

  /* ---------- scenes ---------- */
  // Each layer: shape, where it sits, its day and night colours, and how much sky haze it takes.
  // Layers marked front are drawn in front of the clock.
  const SCENES = {
    hills: {
      name: 'Hills',
      layers: [
        { shape: hills(11), base: (g) => g.horizon + 10, amp: (g) => g.h * 0.05, day: '#5f8fa6', night: '#0e1830', haze: 0.55 },
        { shape: hills(23), base: (g) => g.horizon + g.h * 0.08, amp: (g) => g.h * 0.06, day: '#4e8a63', night: '#0b1426', haze: 0.32 },
        { front: true, shape: dome(37, 4), crest: true, day: '#3c7a47', night: '#070d1b', haze: 0.12 },
        { front: true, shape: hills(47), base: (g) => g.h * 0.7, amp: (g) => g.h * 0.05, day: '#35713f', night: '#060b17', haze: 0.05 },
        { front: true, shape: hills(41), base: (g) => g.h * 0.86, amp: (g) => g.h * 0.04, day: '#2c5f35', night: '#04070f', haze: 0 },
      ],
    },
    mountains: {
      name: 'Mountains',
      layers: [
        { shape: peaks(7), base: (g) => g.horizon + g.h * 0.04, amp: (g) => g.h * 0.22, day: '#7d8db3', night: '#121c38', haze: 0.5, snow: true },
        { shape: peaks(19), base: (g) => g.horizon + g.h * 0.1, amp: (g) => g.h * 0.17, day: '#566f88', night: '#0c142a', haze: 0.3 },
        { front: true, shape: dome(5, 5), crest: true, day: '#3b6650', night: '#060c19', haze: 0.1 },
        { front: true, shape: hills(33), base: (g) => g.h * 0.72, amp: (g) => g.h * 0.05, day: '#30594a', night: '#050a16', haze: 0.05 },
        { front: true, shape: hills(29), base: (g) => g.h * 0.88, amp: (g) => g.h * 0.035, day: '#284836', night: '#03060d', haze: 0 },
      ],
    },
    dunes: {
      name: 'Dunes',
      layers: [
        { shape: dunes(3), base: (g) => g.horizon + 6, amp: (g) => g.h * 0.06, day: '#e2b07a', night: '#1d1934', haze: 0.5 },
        { shape: dunes(17), base: (g) => g.horizon + g.h * 0.09, amp: (g) => g.h * 0.08, day: '#d69659', night: '#151127', haze: 0.28 },
        { front: true, shape: dome(13, 6), crest: true, day: '#c47d40', night: '#0b0916', haze: 0.08 },
        { front: true, shape: dunes(43), base: (g) => g.h * 0.72, amp: (g) => g.h * 0.06, day: '#b86f37', night: '#090712', haze: 0.04 },
        { front: true, shape: dunes(31), base: (g) => g.h * 0.9, amp: (g) => g.h * 0.05, day: '#a8632f', night: '#06050c', haze: 0 },
      ],
    },
    sea: {
      name: 'Sea',
      // The sea's surface is the horizon, and it runs in front of the clock.
      sea: { day: '#2f6fa8', night: '#081028' },
      layers: [
        { shape: hills(53), base: (g) => g.horizon + 1, amp: (g) => g.h * 0.02, day: '#587a95', night: '#0f1a33', haze: 0.55, island: true },
        { front: true, shape: dunes(67), base: (g) => g.h * 0.9, amp: (g) => g.h * 0.035, day: '#d9bb8b', night: '#0b0d18', haze: 0 },
      ],
    },
  };
  const ORDER = ['hills', 'mountains', 'dunes', 'sea'];

  /* ---------- drawing ---------- */
  function node(tag, attrs = {}) {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
    return n;
  }
  let uid = 0;
  function gradient(defs, stops, vertical = true) {
    const id = `sg${(uid += 1)}`;
    const g = node('linearGradient', { id, x1: 0, y1: 0, x2: vertical ? 0 : 1, y2: vertical ? 1 : 0 });
    for (const [off, col, op = 1] of stops) g.append(node('stop', { offset: off, 'stop-color': css(col), 'stop-opacity': op }));
    defs.append(g);
    return `url(#${id})`;
  }

  /* opts: { w, h, horizon, crest, e, morning, sunX, sunY, stars } */
  function draw(back, front, sceneId, opts) {
    const scene = SCENES[sceneId];
    const { w, h } = opts;
    const g = { w, h, cx: w / 2, horizon: scene.sea ? opts.crest : opts.horizon };
    const L = light(opts.e, opts.morning);
    back.replaceChildren();
    if (front) front.replaceChildren();
    for (const s of [back, front]) if (s) { s.setAttribute('viewBox', `0 0 ${w} ${h}`); s.setAttribute('preserveAspectRatio', 'none'); }
    const defs = node('defs');
    back.append(defs);

    // Sky
    back.append(node('rect', { x: 0, y: 0, width: w, height: h, fill: gradient(defs, [[0, L.sky[0]], [g.horizon / h * 0.55, L.sky[1]], [Math.min(0.98, g.horizon / h + 0.05), L.sky[2]]]) }));
    // Warm glow around the sun near the horizon, a cool one around the moon
    if (opts.sunX != null) {
      const id = `sr${(uid += 1)}`;
      const rg = node('radialGradient', { id });
      const glow = opts.e > -0.05 ? mix('#fff3d6', '#ffb36b', L.warm) : [200, 214, 255];
      rg.append(node('stop', { offset: 0, 'stop-color': css(glow), 'stop-opacity': opts.e > -0.05 ? 0.55 : 0.18 }), node('stop', { offset: 1, 'stop-color': css(glow), 'stop-opacity': 0 }));
      defs.append(rg);
      back.append(node('circle', { cx: opts.sunX, cy: opts.sunY, r: Math.max(w, h) * 0.35, fill: `url(#${id})` }));
    }
    // Stars
    const starAlpha = Math.pow(1 - L.day, 1.6);
    if (opts.stars !== false && starAlpha > 0.02) {
      const r = rng(99);
      const count = Math.round((w * g.horizon) / 9000);
      const grp = node('g', { fill: '#fff', opacity: starAlpha.toFixed(2) });
      for (let i = 0; i < count; i += 1) {
        const y = r() * g.horizon * 0.95;
        grp.append(node('circle', { cx: (r() * w).toFixed(1), cy: y.toFixed(1), r: (0.4 + r() * r() * 1.3).toFixed(2), opacity: (0.35 + r() * 0.65 * (1 - y / g.horizon)).toFixed(2) }));
      }
      back.append(grp);
    }

    const tint = (layer) => {
      let c = mix(layer.night, layer.day, L.day);
      c = mix(c, mix(L.sky[2], '#6b3550', 0.35), L.warm * 0.35 * (1 - layer.haze * 0.5));
      return mix(c, L.sky[2], layer.haze * (0.35 + 0.65 * L.day));
    };

    // Sea: a flat plane from the horizon down, with a path of light under the sun
    // Islands on the horizon go behind the sea.
    const seaTarget = front || back;
    const islands = scene.sea ? scene.layers.filter((l) => l.island) : [];
    for (const layer of islands) {
      back.append(node('path', { d: path(w, h, layer.shape(g, layer.base(g), layer.amp(g))), fill: css(mix(mix(layer.night, layer.day, L.day), L.sky[2], layer.haze)) }));
    }
    if (scene.sea) {
      const sc = mix(scene.sea.night, scene.sea.day, L.day);
      seaTarget.append(node('rect', { x: 0, y: g.horizon, width: w, height: h - g.horizon, fill: gradient(defs, [[0, mix(sc, L.sky[2], 0.55)], [0.5, sc], [1, mix(sc, '#000', 0.3)]]) }));
      if (opts.sunX != null) {
        const r = rng(7);
        const grp = node('g', { fill: css(opts.e > -0.05 ? mix('#fff2cf', '#ffb06a', L.warm) : '#d6e0ff'), opacity: (opts.e > -0.05 ? 0.7 : 0.35).toFixed(2) });
        for (let i = 0; i < 46; i += 1) {
          const t = r();
          const y = g.horizon + 3 + t * t * (h - g.horizon) * 0.6;
          const spread = 6 + t * w * 0.05;
          const len = 4 + t * 26 * r();
          grp.append(node('rect', { x: (opts.sunX + (r() - 0.5) * spread * 2 - len / 2).toFixed(1), y: y.toFixed(1), width: len.toFixed(1), height: (1 + t * 1.5).toFixed(1), rx: 1, opacity: (0.3 + r() * 0.7).toFixed(2) }));
        }
        seaTarget.append(grp);
      }
    }

    for (const layer of scene.layers) {
      if (layer.island) continue;
      const target = layer.front && front ? front : back;
      const yAt = layer.crest ? layer.shape(g, opts.crest) : layer.shape(g, layer.base(g), layer.amp(g));
      const c = tint(layer);
      // Each layer is a touch lighter at its top edge, so the hills read as rounded.
      const top = Math.max(0, Math.min(...[0, 0.25, 0.5, 0.75, 1].map((u) => yAt(u * w))));
      // Gradient ids are page-wide, so the front layer can use the back's defs.
      const fill = gradient(defs, [[0, mix(c, L.sky[2], 0.12)], [Math.min(1, 160 / Math.max(1, h - top)), c], [1, mix(c, '#000', 0.3)]]);
      target.append(node('path', { d: path(w, h, yAt), fill }));
      if (layer.snow && L.day > 0) {
        // Snow caps: the highest part of the far peaks, cut off below a line.
        const capY = layer.base(g) - layer.amp(g) * 0.72;
        const id = `sc${(uid += 1)}`;
        const clip = node('clipPath', { id });
        clip.append(node('rect', { x: 0, y: 0, width: w, height: capY }));
        defs.append(clip);
        back.append(node('path', { d: path(w, h, yAt), fill: css(mix(L.sky[2], '#ffffff', 0.6)), opacity: (0.75 * (0.4 + 0.6 * L.day)).toFixed(2), 'clip-path': `url(#${id})` }));
      }
    }
  }

  A.scene = { SCENES, ORDER, draw, light };
})();
