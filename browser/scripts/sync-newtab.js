// Copies the new tab page from ../extension so the browser and the extension share one copy.
const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, '..', '..', 'extension');
const dst = path.join(__dirname, '..', 'newtab');

if (!fs.existsSync(src)) {
  if (fs.existsSync(dst)) process.exit(0);
  console.error(`New tab source not found at ${src}`);
  process.exit(1);
}
fs.mkdirSync(dst, { recursive: true });
for (const f of ['newtab.html', 'newtab.css', 'newtab.js', 'widgets.js', 'widgets2.js', 'scene.js', 'sun.js']) fs.copyFileSync(path.join(src, f), path.join(dst, f));
for (const d of ['icons', 'photos']) fs.cpSync(path.join(src, d), path.join(dst, d), { recursive: true });
