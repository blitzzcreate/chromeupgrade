/* Aurora Focus: Time's up over the page you're on. The page dims and blurs and a card sits in
   the middle until you choose. Added by the extension only when a round ends; reads nothing. */
(() => {
  if (window.__auroraTimesUp) return;
  window.__auroraTimesUp = true;
  let host = null, prevFocus = null;

  const send = (msg) => chrome.runtime.sendMessage(msg).catch(() => {});
  const CSS = `
    :host { all: initial; }
    .dim { position: fixed; inset: 0; z-index: 2147483647; display: flex; align-items: center; justify-content: center;
      background: rgba(6, 10, 20, .55); backdrop-filter: blur(5px); -webkit-backdrop-filter: blur(5px);
      font-family: -apple-system, BlinkMacSystemFont, "SF Pro Text", Inter, "Segoe UI", Roboto, sans-serif; animation: fade .4s ease-out both; }
    .card { width: min(400px, calc(100vw - 40px)); box-sizing: border-box; padding: 30px 28px 22px; border-radius: 26px; background: #0c1222; color: #eef2ff;
      box-shadow: 0 30px 80px rgba(0, 0, 0, .5), 0 0 0 1px rgba(255, 255, 255, .08); display: flex; flex-direction: column; align-items: center; gap: 14px; text-align: center;
      animation: card .6s cubic-bezier(.2, .9, .3, 1.2) .15s both; }
    .ring { position: relative; width: 96px; height: 96px; }
    .rip { position: absolute; inset: 0; border-radius: 50%; border: 2px solid rgba(109, 155, 255, .8); animation: ripple 2.4s ease-out infinite both; }
    .rip.b { animation-delay: .8s; } .rip.a { animation-delay: .1s; }
    .ring svg { position: absolute; inset: 0; }
    .check { stroke-dasharray: 60; animation: draw .5s ease-out .35s both; }
    .txt { display: flex; flex-direction: column; gap: 4px; animation: rise .5s ease-out .5s both; }
    h2 { margin: 0; font-size: 30px; line-height: 1.1; font-weight: 700; letter-spacing: -0.01em; color: #fff; }
    p { margin: 0; font-size: 14px; color: #aab5cf; }
    .row { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; animation: rise .5s ease-out .65s both; }
    button { height: 40px; padding: 0 18px; border-radius: 12px; font-size: 14px; font-weight: 600; font-family: inherit; cursor: pointer; border: 1px solid rgba(255, 255, 255, .2); background: rgba(255, 255, 255, .07); color: #eef2ff; }
    button.primary { border: 0; background: #6d9bff; color: #061026; }
    button:hover { filter: brightness(1.1); }
    button:focus-visible { outline: 2px solid #fff; outline-offset: 2px; }
    small { font-size: 12px; color: #8f9bb8; }
    @keyframes fade { from { opacity: 0; } to { opacity: 1; } }
    @keyframes card { 0% { opacity: 0; transform: scale(.85); } 60% { opacity: 1; transform: scale(1.03); } 100% { transform: scale(1); } }
    @keyframes ripple { 0% { transform: scale(1); opacity: .6; } 100% { transform: scale(2.3); opacity: 0; } }
    @keyframes draw { from { stroke-dashoffset: 60; } to { stroke-dashoffset: 0; } }
    @keyframes rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: none; } }
    @media (prefers-reduced-motion: reduce) { .dim, .card, .txt, .row, .check { animation: none; } .rip { display: none; } }`;

  function text(info) {
    return info.kind === 'break'
      ? { title: "Break's over", sub: 'Ready for another round?', a: ['again', 'Start focusing'], b: ['done', 'Not yet'] }
      : { title: "Time's up", sub: `${info.minutes} minutes of focus${info.today ? ` · ${fmt(info.today)} today` : ''}`, a: ['break', `Take a ${info.brk}-min break`], b: ['again', 'One more round'] };
  }
  const fmt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} m` : ''}`.trim() : `${m} min`);

  function close() {
    if (!host) return;
    host.remove();
    host = null;
    document.removeEventListener('keydown', onKey, true);
    if (prevFocus && prevFocus.focus) prevFocus.focus();
  }
  function onKey(e) {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); send({ focus: 'action', do: 'done' }); close(); }
  }
  function show(info) {
    close();
    const t = text(info);
    host = document.createElement('aurora-times-up');
    const root = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = CSS;
    const dim = document.createElement('div');
    dim.className = 'dim';
    dim.setAttribute('role', 'alertdialog');
    dim.setAttribute('aria-modal', 'true');
    dim.setAttribute('aria-labelledby', 'tu-title');
    const card = document.createElement('div');
    card.className = 'card';
    const ring = document.createElement('div');
    ring.className = 'ring';
    ring.innerHTML = '<div class="rip a"></div><div class="rip b"></div><svg width="96" height="96" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="40" fill="rgba(109,155,255,.12)" stroke="#6d9bff" stroke-width="8"/><path class="check" d="M32 49 L43 60 L64 37" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    const txt = document.createElement('div');
    txt.className = 'txt';
    const h = document.createElement('h2');
    h.id = 'tu-title';
    h.textContent = t.title;
    const p = document.createElement('p');
    p.textContent = t.sub;
    txt.append(h, p);
    const row = document.createElement('div');
    row.className = 'row';
    const btn = ([what, label], primary) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = label;
      if (primary) b.className = 'primary';
      b.addEventListener('click', () => { send({ focus: 'action', do: what }); close(); });
      return b;
    };
    const first = btn(t.a, true);
    row.append(first, btn(t.b, false));
    const hint = document.createElement('small');
    hint.textContent = 'Esc goes back to your page';
    card.append(ring, txt, row, hint);
    dim.append(card);
    root.append(style, dim);
    prevFocus = document.activeElement;
    (document.body || document.documentElement).append(host);
    document.addEventListener('keydown', onKey, true);
    first.focus();
  }

  chrome.runtime.onMessage.addListener((msg, _s, reply) => {
    if (!msg) return undefined;
    if (msg.timesUpClose) close();
    if (msg.timesUp) { show(msg.timesUp); reply(true); }
    return undefined;
  });
})();
