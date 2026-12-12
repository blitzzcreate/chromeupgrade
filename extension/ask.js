/* Ask Claude about this page: shared by the sidebar and the keyboard shortcut.
   Reads the page's title, link, any selected text and the readable text of its main content,
   and opens claude.ai in a new tab beside it with your question and an excerpt of the page. */
(() => {
  const ASK_URL = 'https://claude.ai/new?q=%s';
  const ASK_MAX = 7000; // keep the claude.ai link a sensible length

  const canAsk = (url) => /^https?:\/\//i.test(url || '') && !/^https:\/\/claude\.ai(\/|$)/i.test(url);
  const originOf = (url) => `${new URL(url).origin}/*`;
  const hostOf = (url) => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };

  // Runs in the page.
  function grabPage() {
    const sel = String(getSelection() || '').trim();
    const root = document.querySelector('article, main, [role=main]') || document.body;
    const text = root ? root.innerText || '' : '';
    return {
      title: document.title, url: location.href, sel: sel.slice(0, 4000),
      text: text.replace(/[ \t\r]+/g, ' ').replace(/\s*\n\s*/g, '\n').replace(/\n{2,}/g, '\n\n').trim().slice(0, 20000),
    };
  }
  async function grab(tab) {
    const [res] = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func: grabPage });
    return res && res.result ? res.result : null;
  }

  function buildPrompt(page, question) {
    const ask = String(question || '').trim() || (page.sel ? 'Explain this part of the page.' : 'Summarize this page.');
    const head = `${ask}\n\nPage: ${page.title || hostOf(page.url)}\n${page.url}`;
    const Q3 = '"'.repeat(3);
    const quote = (label, body) => (body ? `\n\n${label}:\n${Q3}\n${body}\n${Q3}` : '');
    const cut = (str, n) => (str.length <= n ? str : `${str.slice(0, n).replace(/\s+\S*$/, '')} …`);
    const sel = page.sel || '', text = page.text || '';
    const build = (selN, textN) => head + quote('Selected text', selN > 0 ? cut(sel, selN) : '') + quote(sel ? 'More of the page (excerpt)' : 'Page text (excerpt)', textN > 200 ? cut(text, textN) : '');
    const fits = (str) => encodeURIComponent(str).length <= ASK_MAX;
    let selN = sel.length;
    while (selN > 0 && !fits(build(selN, 0))) selN = Math.floor(selN * 0.8);
    let lo = 0, hi = text.length;
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (fits(build(selN, mid))) lo = mid; else hi = mid - 1; }
    return build(selN, lo);
  }

  // page: what grab() found, or null to send just the title and link.
  async function openClaude(tab, page, question) {
    const prompt = buildPrompt(page || { title: tab.title, url: tab.url }, question);
    const t = await chrome.tabs.create({ url: ASK_URL.replace('%s', encodeURIComponent(prompt)), windowId: tab.windowId, index: tab.index + 1, openerTabId: tab.id, active: true });
    const NONE = chrome.tabGroups ? chrome.tabGroups.TAB_GROUP_ID_NONE : -1;
    if (chrome.tabGroups && tab.groupId !== undefined && tab.groupId !== NONE) chrome.tabs.group({ groupId: tab.groupId, tabIds: [t.id] }).catch(() => {});
    return t;
  }

  self.AuroraAsk = { canAsk, originOf, hostOf, grab, buildPrompt, openClaude };
})();
