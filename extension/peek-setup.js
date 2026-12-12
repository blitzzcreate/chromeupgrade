(() => {
  const ACCESS = { origins: ['https://*/*', 'http://*/*'] };
  const $ = (id) => document.getElementById(id);
  async function show() {
    const on = await chrome.permissions.contains(ACCESS);
    $('on').hidden = on;
    $('off').hidden = !on;
    $('state').textContent = on ? 'On. Shift-click a link on any page to Peek.' : '';
  }
  $('on').addEventListener('click', async () => {
    const ok = await chrome.permissions.request(ACCESS).catch(() => false);
    if (!ok) $('state').textContent = 'Not turned on. You can still right-click a link and choose Open link in Peek.';
    else show();
  });
  $('off').addEventListener('click', async () => { await chrome.permissions.remove(ACCESS).catch(() => {}); show(); });
  show();
})();
