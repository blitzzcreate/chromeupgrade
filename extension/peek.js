// Aurora Peek, in web pages (only after you turn on "Shift-click to Peek").
// On a normal page: Shift-click a link to Peek at it, and the page dims while a large Peek is open.
// Inside a Peek window: a small glass bar with Expand, Open as tab and Close, plus Esc, Space and Ctrl/⌘+Enter.
(() => {
  if (window.top !== window || window.__auroraPeek) return;
  window.__auroraPeek = true;
  const send = (msg) => chrome.runtime.sendMessage(msg).catch(() => null);
  let mode = null; // set when this tab is a Peek
  let bar = null, dim = null;

  const linkOf = (e) => {
    const path = e.composedPath ? e.composedPath() : [];
    const a = path.find((n) => n && n.tagName === 'A' && n.href) || (e.target && e.target.closest && e.target.closest('a[href]'));
    return a && /^https?:/i.test(a.href) && !a.hasAttribute('download') ? a : null;
  };
  window.addEventListener('click', (e) => {
    if (e.button !== 0 || !e.shiftKey || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const a = linkOf(e);
    if (!a) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (mode) { location.href = a.href; return; } // inside a Peek, links stay in it
    send({ peek: 'open', url: a.href, mode: 'mini', anchor: { x: Math.round(e.screenX), y: Math.round(e.screenY) } });
  }, true);

  const typing = () => { const n = document.activeElement; return !!n && (n.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(n.tagName)); };
  window.addEventListener('keydown', (e) => {
    if (!mode) return;
    if (e.key === 'Escape' && !typing()) { e.preventDefault(); send({ peek: 'close' }); }
    else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); e.stopPropagation(); send({ peek: 'keep' }); }
    else if (e.key === ' ' && mode !== 'card' && !typing() && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); send({ peek: 'expand' }); }
  }, true);

  const mac = /Mac/.test(navigator.platform);
  const ICON = {
    expand: '<path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7"/>',
    tab: '<rect x="3" y="6" width="18" height="14" rx="3"/><path d="M3 10h18M8 3h8"/>',
    x: '<path d="M7 7l10 10M17 7L7 17"/>',
  };
  const svg = (k) => `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[k]}</svg>`;
  function drawBar() {
    if (!document.documentElement) return;
    if (!bar) {
      bar = document.createElement('aurora-peek-bar');
      bar.attachShadow({ mode: 'open' });
      document.documentElement.append(bar);
    }
    const keep = mac ? '⌘↵' : 'Ctrl+↵';
    bar.shadowRoot.innerHTML = `<style>
:host { all: initial; position: fixed; z-index: 2147483647; left: 50%; bottom: 14px; transform: translateX(-50%); }
.bar { display: flex; align-items: center; gap: 6px; padding: 6px; border-radius: 22px; font: 600 12px/1 -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif; color: #fff;
  background: rgba(14, 18, 30, .82); backdrop-filter: blur(20px) saturate(150%); -webkit-backdrop-filter: blur(20px) saturate(150%);
  border: 1px solid #4d9dff; box-shadow: 0 0 28px rgba(77, 157, 255, .35), 0 12px 30px rgba(0, 0, 0, .35); }
button { all: unset; box-sizing: border-box; height: 30px; padding: 0 12px; border-radius: 15px; display: inline-flex; align-items: center; gap: 6px; cursor: pointer; background: rgba(255, 255, 255, .12); color: #fff; }
button:hover { background: rgba(255, 255, 255, .2); }
button:focus-visible { outline: 2px solid #4d9dff; outline-offset: 2px; }
button.primary { background: #4d9dff; color: #06101f; }
button.icon { width: 30px; padding: 0; justify-content: center; }
.hint { padding: 0 6px 0 4px; color: rgba(255, 255, 255, .7); font-weight: 500; white-space: nowrap; }
@media (max-width: 380px) { .hint { display: none; } }
</style>
<div class="bar" role="toolbar" aria-label="Peek">
  ${mode === 'card' ? '' : `<button type="button" data-a="expand" title="Expand (Space)">${svg('expand')}Expand</button>`}
  <button type="button" class="primary" data-a="keep" title="Open as tab (${keep})">${svg('tab')}Open as tab</button>
  <span class="hint">Esc closes</span>
  <button type="button" class="icon" data-a="close" title="Close (Esc)" aria-label="Close Peek">${svg('x')}</button>
</div>`;
    bar.shadowRoot.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => send({ peek: b.dataset.a })));
  }
  function setDim(on, how) {
    if (!on || how !== 'card') { if (dim) dim.remove(); dim = null; return; }
    if (dim) return;
    dim = document.createElement('aurora-peek-dim');
    dim.style.cssText = 'all: initial; position: fixed; inset: 0; z-index: 2147483646; background: rgba(3, 5, 10, .45); backdrop-filter: blur(2px); cursor: default;';
    dim.addEventListener('click', () => send({ peek: 'close' }));
    document.documentElement.append(dim);
  }
  chrome.runtime.onMessage.addListener((msg) => {
    if (!msg) return;
    if ('peekDim' in msg) setDim(msg.peekDim, msg.mode);
    if (msg.peekMode && mode) { mode = msg.peekMode; drawBar(); }
    if (msg.peekKept) { mode = null; if (bar) bar.remove(); bar = null; }
  });
  send({ peek: 'whoami' }).then((r) => {
    if (!r) return;
    mode = r.mode;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', drawBar, { once: true }); else drawBar();
  });
})();
