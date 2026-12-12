// Ask for the microphone from a normal tab, so Chrome remembers it for the Aurora new tab.
(() => {
  const $ = (id) => document.getElementById(id);
  const done = (title, text, close) => {
    $('title').textContent = title;
    $('text').textContent = text;
    $('ask').hidden = !!close;
    if (close) setTimeout(() => window.close(), 1600);
  };
  async function ask() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      done('All set', 'Go back to your new tab and press the mic again.', true);
    } catch (err) {
      if (err && err.name === 'NotFoundError') done('No microphone found', 'Plug one in, then try again.');
      else done('The microphone is blocked', 'Open chrome://settings/content/microphone, find Aurora under "Not allowed to use your microphone", and remove it. Then press the button again.');
    }
  }
  $('ask').addEventListener('click', ask);
  ask();
})();
