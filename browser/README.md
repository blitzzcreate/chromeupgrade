# Aurora browser

A desktop browser built on Electron (Chromium inside) with the Aurora look: a glass sidebar with
Spaces and vertical tabs, an arc of light that follows the day, a one bar for Search / Ask / History,
split view, and an overview of your tabs hanging from the arc. The new tab page is the same one as
the Chrome extension in `../extension`.

## Get it

**Download (no setup):** https://github.com/blitzzcreate/chromeupgrade/releases/tag/latest
(`Aurora-Setup.exe` for Windows, `Aurora-arm64.dmg` for Apple silicon Macs, `Aurora-x64.dmg` for Intel Macs).

- **Mac:** open the `.dmg` (`arm64` for Apple silicon, `x64` for Intel), drag Aurora to
  Applications. The app isn't signed by Apple yet, so the first time: open it, then go to
  System Settings → Privacy & Security → **Open Anyway**. If macOS says the app "is damaged", run
  `xattr -cr /Applications/Aurora.app` in Terminal once.
- **Windows:** run the installer. SmartScreen may warn about an unknown publisher:
  **More info → Run anyway**. After that Aurora updates itself: it checks when it opens and every
  hour, downloads new versions in the background, and shows **Restart** at the bottom of the sidebar
  (or installs the update the next time you quit).

**Run from source:** install Node.js 20+, then in this folder run `npm install` and `npm start`.
`npm run dist` builds an installer for the computer you run it on.

## Shortcuts (Ctrl instead of ⌘ on Windows)

| | |
|---|---|
| ⌘T | New tab |
| ⌘L / click the address pill | One bar: go to a site or search |
| ⌘K | One bar (also finds open tabs and commands) |
| ⌘J | Ask Claude about this page |
| Shift-click a link | Peek at it (Space to expand, ⌘↵ to keep as a tab, Esc to close) |
| Tab (in the one bar) | Switch between Search, Ask and History |
| ⌘Y | History |
| ⌘\ | Split view with your previous tab |
| ⌘E | Overview of tabs |
| ⌘S | Show or hide the sidebar |
| ⌘F | Find in page |
| ⌘W / ⇧⌘T | Close tab / reopen closed tab |
| ⌘1–9, Ctrl+Tab | Jump between tabs |
| ⌘⌥← / → | Previous / next Space |
| ⇧⌘N | New Space |

**Peek**: look at a link without leaving the page. **Shift-click** a link for a small card right
by the link (press Space or Expand to make it big), or right-click a link and choose **Open Link in
Peek** for the big floating card. It's a real page: scroll, click, sign in. Keep it with **Open as
tab** (⌘↵), **Open in split** (⌘\\) or **Ask**, all without reloading; close it with Esc, ⌘W, the ×,
or a click outside. Nothing is added to your tabs unless you keep it.

**Ask about this page** (⌘J, the one bar's Ask mode, or right-click the page): type a question, or
just press Enter to summarize. Claude opens in split view beside the page with your question, the
page's title and link, any text you selected, and an excerpt of the page. The excerpt is sent in the
claude.ai link, so it goes to Claude only when you press Enter. In Ask mode you can add or remove the
page with the chip under the bar.

Right-click a tab (split, move to Space, mute, duplicate), a Space dot (rename, colour, delete), or a
page (open link in new tab or split view, search or ask about selected text). Double-click the Space
name above the tabs to rename it. Drag tabs to reorder.

## What's different from Chrome

- No Chrome extensions, password manager, autofill or Chrome sync. Use your password manager's
  desktop app.
- Some Google sign-ins may refuse unfamiliar browsers.
- Security fixes arrive when Aurora is rebuilt with a newer Electron. On Windows the rebuilt
  version installs itself; on a Mac, download the new `.dmg` (Mac self-updates need Apple signing).
- Each site asks before using your camera, microphone, location or notifications. With
  **Remember for this site** ticked (the default) Aurora keeps your answer; untick it to be asked
  again next time you open Aurora. To change or forget an answer, right-click the page and choose
  **Site permissions**.

Everything Aurora stores (tabs, history, settings) is in one file, `aurora-state.json`, in the app's
data folder on your computer.
