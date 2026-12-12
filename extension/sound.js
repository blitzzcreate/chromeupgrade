/* Plays Aurora's sounds from an offscreen page, so they play whichever tab you're on.
   Soft pulse: three short low beeps, made here rather than recorded. */
let ac = null;
function pulse() {
  if (!ac) ac = new AudioContext();
  const t = ac.currentTime + 0.05;
  [0, 0.32, 0.64].forEach((d) => {
    [[1, 0.18], [2, 0.03]].forEach(([m, v]) => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.frequency.value = 440 * m;
      g.gain.setValueAtTime(0.0001, t + d);
      g.gain.exponentialRampToValueAtTime(v, t + d + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.28);
      o.connect(g); g.connect(ac.destination); o.start(t + d); o.stop(t + d + 0.32);
    });
  });
}
chrome.runtime.onMessage.addListener((msg) => { if (msg && msg.sound === 'pulse') pulse(); });
