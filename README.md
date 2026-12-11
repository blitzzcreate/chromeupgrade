# Aurora

Two ways to use the Aurora design:

- **`browser/`**: Aurora as its own desktop browser (Mac and Windows). See [browser/README.md](browser/README.md).
- **`vivaldi/`**: the Aurora look for the Vivaldi browser. See [vivaldi/README.md](vivaldi/README.md).
- **`chrome-theme/`**: Aurora colours for Chrome's tabs and toolbar. Download [Aurora-Theme.zip](https://github.com/blitzzcreate/chromeupgrade/releases/download/latest/Aurora-Theme.zip), extract it, and load it like the extension below (Load unpacked).
- **`extension/`**: just the new tab page, as an extension inside Chrome or Vivaldi (below).

## Aurora New Tab (Chrome extension)

A dark glass new tab page for Chrome: a thin clock, one search bar, a Mac-style dock,
and an arc of light that follows the real time of day.

### Install

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and choose the `extension/` folder
4. Open a new tab. Chrome asks once whether to keep the new page: choose **Keep it**

### What it does

- **Arc of light**: the light moves along the arc between sunrise and sunset. At night it
  becomes a moon under the horizon line and the page dims.
- **Search / Ask**: Search uses your default search engine; typing a web address goes straight
  there. Ask opens Claude with your question. Press `/` to jump to the bar.
- **Chips**: your most recently closed tabs, one click to bring them back.
- **Dock**: your most visited sites, with a dot under the ones already open, plus a
  recently-closed tile.
- **Status pill**: weather, a 25-minute focus timer, and what is playing in another tab.
  Click the pill to expand it.
- **Accent picker**: six colors, top right. Your choice syncs with your Chrome profile.

### Privacy

Nothing leaves your browser unless you click **Use my location** (or type a city when location
isn't available). Then your coordinates or city are sent to [Open-Meteo](https://open-meteo.com) for
weather and used locally for sunrise and sunset times. Without it, the arc assumes 6:30 AM to 6:30 PM.

### Not built yet

- Calendar ("next event")
- Choosing or reordering dock sites by hand
- Saved-tabs folder in the dock

To change where Ask goes or the focus length, edit `ASK_URL` and `FOCUS_MINUTES` at the top
of `extension/newtab.js`.
