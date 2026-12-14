# Aurora

Two ways to use the Aurora design:

- **`browser/`**: Aurora as its own desktop browser (Mac and Windows). See [browser/README.md](browser/README.md).
- **`vivaldi/`**: the Aurora look for the Vivaldi browser. See [vivaldi/README.md](vivaldi/README.md).
- **`chrome-theme/`**: Aurora colours for Chrome's tabs and toolbar. Download [Aurora-Theme.zip](https://github.com/blitzzcreate/chromeupgrade/releases/download/latest/Aurora-Theme.zip), extract it, and load it like the extension below (Load unpacked).
- **`extension/`**: just the new tab page, as an extension inside Chrome or Vivaldi (below).

## Aurora for Chrome (extension + theme)

The closest Chrome allows to the Aurora browser, while keeping every Chrome extension (including
Claude in Chrome) and Google sign-in:

- **Aurora-NewTab.zip** (this `extension/` folder): the Aurora new tab page **and** the Aurora sidebar.
- **Aurora-Theme.zip** (`chrome-theme/`): Aurora colours for Chrome's tabs, toolbar and address bar.

Downloads: https://github.com/blitzzcreate/chromeupgrade/releases/tag/latest

### Install

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. Click **Load unpacked** and choose the extracted **Aurora-NewTab** folder; do the same for **Aurora-Theme**
4. Open a new tab. Chrome asks once whether to keep the new page: choose **Keep it**
5. Pin the Aurora button: click the puzzle-piece icon next to the address bar, then the pin next to **Aurora**

### What it does

- **Aurora sidebar** (click the Aurora button or press **Alt+A**): your tabs as a vertical list with
  the arc of light and time on top; **Spaces** made from Chrome tab groups (pick one to show it and
  fold the others away, **+** makes a new one, double-click to rename); a one bar for Search / Ask /
  History that also finds open tabs; drag tabs to reorder or move them between Spaces. It shares
  Chrome's side panel with other extensions like Claude: switch between them from the panel's menu.

- **Ask about this page** (in the sidebar): type a question about the page you're on, or tap
  **Summarize**, **Key points** or **Explain simply**. Claude opens in a new tab right beside the
  page with your question, any text you've highlighted, and an excerpt of the page's main text.
  You can also press **Alt+J**, right-click a page or a selection and choose "Ask Claude about
  this page", or type in the sidebar bar's **Ask** mode and pick "Ask about this page". The first
  time you ask from the sidebar on a site, Chrome asks to let Aurora read that site (Alt+J and
  right-click don't need this). If you say no, Claude gets just the title and link.

- **Path of the sun**: an arc above the clock, with a light that sits where the sun is now,
  from sunrise at one end to sunset at the other. At night a moon takes the same path. It shows on
  every background; turn it off in the Background panel.
- **Photo backgrounds** (landscape button, top right): Dusk, Peaks, Glen and Mist, or "Through
  the day", which moves from Mist at dawn to Glen, Dusk and Peaks at night. The big clock sits
  behind the hills and mountains in the photo. You can dim or blur the photo, or use a photo of your
  own (the clock sits on top of it). The four photos come from
  [BetterTab](https://github.com/rahul-codes-insta/better-tab) under its MIT licence; see
  `extension/photos/`.
- **Drawn scenes**: Hills, Mountains, Dunes or Sea, drawn
  in code, or the plain Aurora Glow. The big clock sits behind the front hill (or sinks into the
  sea). The sky and land follow the real sun through dawn, day, sunset and a starry night, or pick
  a fixed time of day. Your choice syncs with your Chrome profile.
- **Home and Work modes** (top left): each mode has its own apps and widgets, so the same
  browser can feel different on a Sunday night and a Monday morning.
- **Search / Ask**: one box for your apps and the web. Start typing anywhere on the page; your
  apps show up first (Enter opens the highlighted one, arrow keys choose), otherwise it searches
  with your default engine or goes straight to a web address. Ask opens Claude with your question.
- **Voice search**: press the mic at the right of the search bar (or Ctrl+Shift+. / Cmd+Shift+.)
  and speak; your words appear in the bar as you talk. When you stop, press Enter or the arrow to
  go, or edit first. Press the mic or Escape to stop early. Chrome turns your speech into text
  with its own speech service, so your voice goes to Google, as with voice search on google.com.
  The first time, Chrome asks for the microphone; if the new tab can't show that prompt, Aurora
  opens a tab that asks once. Extension only.
- **Chips**: what's playing in another tab, and your most recently closed tabs.
- **Apps dock**: your own apps. Click **+** and paste a link: the name and icon are found for you
  (the site's home-screen icon, or its favicon). Drag to reorder, drag onto an App folder widget
  to file it away, right-click to edit or remove. A dot shows apps already open in a tab, and a
  tile brings back recently closed tabs.
- **Widgets** (top right): To-do, Note (sticky, in six colours), Focus timer, World clock,
  Weather (with a 5-day forecast when wide), Calendar, Countdown and App folder. Drag a widget
  to move it; it snaps to a grid and stays clear of the clock, search and dock. Use the **···**
  button on a widget to resize it (small, tall, wide, large), rename it, or remove it (with undo).
- **More widgets**: Recently visited (your last dozen sites, four to a page), Open tabs (count, by site, close duplicates), Read later
  (Chrome's reading list), Habits (one habit, a week of three, or a month; small and large have a page per habit), Water and breaks,
  Word and quote of the day (a page each), Calculator and unit converter, Year progress, Sunrise and sunset,
  Air quality, Moon phase, Hourly forecast, Now playing (play, pause and skip for a Spotify,
  YouTube, YouTube Music or SoundCloud tab), Stocks and crypto (Yahoo Finance; a page per symbol when small, three to a page when wide) and Sports scores
  (ESPN; the top six games, one to a page when small, three when wide), News headlines (RSS or Atom feeds you choose; a page for each of the five newest stories), Currency (rates and a converter) and
  Calendar agenda (your next event, then a page for each of the next few). Recently visited, Read later, Now playing, Stocks, News
  and Calendar agenda are in the Chrome extension only.
- **Widget pages**: any widget with more than fits has pages you scroll through (mouse wheel or trackpad), with dots to show where you are. Turn on **Auto-scroll** in a widget's ··· menu and it glides smoothly to the next page every 4 seconds, looping back to the start; it's off unless you turn it on, and each widget has its own setting. Pages cover Read later, Countdown (each date), Year progress (year, month, week, day), Open tabs (count, then top sites), Hourly forecast (four hours at a time), Weather (now, then the next three days), World clock (when you have more cities than fit), Sunrise and sunset (today, right now, tomorrow), Moon phase (tonight, then the next full and new moons), Air quality (now, what is in the air, the next 12 hours), Water and breaks (water, stretch, eyes), Currency (your pair, then four other big currencies), plus Stocks, Sports scores, News, Calendar agenda, Habits and Recently visited.
- **Widget stacks**: drag a widget onto another of the same size (it glows) to stack them in one
  spot, like iOS. Scroll on the stack, or use the dots on its right edge (arrow keys work too), to
  flip through. The stack's ··· menu has the options of the widget it's showing, plus **Take it out
  of the stack** and **Remove stack**. A stack scrolls to its next widget on its own every 3
  seconds, looping back to the first. It waits only while you type in it, have its menu open or
  drag it, and for 3 seconds after you flip it yourself. With reduce motion on it fades
  instead of sliding. Turn it off with **Rotate: Off** in the stack's ··· menu.
- **Glass depth**: widgets lean slightly toward your mouse, the one under it lifts, and a soft
  highlight slides over the glass. Turn it off in the Background panel; it's off if your computer
  is set to reduce motion.
- **Glass shelf dock**: your apps sit on a thin glass shelf with a soft reflection, and grow as
  your mouse passes over them, like the Mac dock. Prefer the old pill? Turn off "Glass shelf
  dock" in the Background panel. With reduce motion on, the icons don't grow.
- **Look panel** (the sparkle button, top right) holds the style choices:
  - *Accent from the wallpaper*: the accent becomes the color opposite your wallpaper. Picking a
    swatch turns it off.
  - *Widget colors*: glass, accent-tinted, or solid pastels with dark text.
  - *Glass color*: dark, or tinted by the time of day (peach at dawn, blue by day, plum at dusk,
    deep blue at night).
  - *Grain and edge light*: a fine grain, a bright top edge and a pink-to-blue rim on the glass.
  - *Clock*: thin, italic serif, or big and blocky.
  - *App icons*: original, glossy, tinted to your accent, or clear glass.
  - *Live icons*: calendar apps in the dock show today's date, weather sites show the temperature
    (once the Weather widget has a place), and a running focus timer shows its minutes left.
  - *Mini player*: the dock shows what is playing in a tab, with play/pause and next. The buttons
    work with Spotify, YouTube, YouTube Music and SoundCloud.
  - *Opening animation*, *Cursor trail* and *Night warmth* (deep amber late at night: it starts
    at 9 PM, is full from 11:30 PM to 5 AM, and you can force it on or off).
- **Moving backgrounds**: Aurora drift and Starfield, in the Background panel. The stars shift
  with your mouse. They hold still when your computer is set to reduce motion.
- **Calendar agenda** reads your calendar's private iCal link. In Google Calendar: Settings,
  pick the calendar, then "Secret address in iCal format". Anyone with that link can see your
  calendar, so keep it to yourself; Aurora stores it in this browser only.
- **Time's up** (Focus timer, extension only): when a focus round or break ends, Aurora plays
  **Soft pulse** (three short, low beeps) and shows Time's up wherever you are, even if no new tab
  is open. On the new tab it fills the screen: the ring finishes, a check draws in, rings ripple
  out and the screen edges pulse until you pick **Take a break**, **One more round** or
  **Done for now** (Esc). On any other site the page dims and a Time's up card sits in the middle
  (Esc goes back to your page); this needs the same page access as Shift-click to Peek, which you
  can turn on from the Focus widget's ··· menu ("Show it over websites…"). Without it, or when
  Chrome isn't in front, you get a notification with the same buttons. Use "Preview Time's up" in
  the ··· menu to see it.
- **Peek** (any page): right-click a link and choose **Open link in Peek** to look at it in a
  floating window over the page, without opening a tab. Press Escape or click back on your page to
  close it; **Open as tab** moves it into your window as a real tab, so it doesn't reload. Turn on
  **Shift-click to Peek** (right-click a link, "Turn on Shift-click to Peek…") and Shift-click
  opens a small Peek right by the link; press Space or **Expand** to make it the big card, which
  dims the page behind. Ctrl+Enter (Cmd+Enter) opens it as a tab. A link clicked inside a Peek
  stays in the Peek. A Peek is a small Chrome window, so it can't have rounded glass corners or
  sit inside the page.
- **Accent picker**: six colours, top right (hover to see them). Your choice syncs with your
  Chrome profile.

### Privacy

Your apps, notes, tasks and layout are stored in your browser only. Weather needs you to click
**Use my location** (or type a city); then your coordinates or city go to
[Open-Meteo](https://open-meteo.com), which is also used to look up cities for the World clock.
Without it, the arc assumes 6:30 AM to 6:30 PM. When you add an app, Aurora asks that site for its
home-screen icon and, if it has none, Google's favicon service for its icon (once per app).
A photo of your own stays in this browser and is not synced.

Some widgets fetch data, and only while that widget is on your page: Air quality and Hourly
forecast send your coordinates to Open-Meteo; Stocks sends the symbols you list to Yahoo Finance;
Sports scores asks ESPN for the league you pick. Now playing reads the track title from an open
music tab and clicks that page's own play and skip buttons; nothing leaves your browser.
Currency gets daily European Central Bank rates from [Frankfurter](https://frankfurter.dev).
News fetches only the feeds you add, and Calendar agenda only your iCal link; Chrome asks your
OK for each of those sites when you add it.
Time's up only draws on the page you're on at the moment a round ends, and reads nothing.
Ask about this page reads the page only when you ask, and sends it only to claude.ai, inside the
link it opens.
Peek works on its own with no extra access. Shift-click to Peek needs access to the pages you
visit, because it adds a small script to each page that listens for Shift-clicks on links and
draws the Peek's buttons; it reads nothing and sends nothing. You can turn it off on the same page
you turned it on, or in Chrome's extension settings.
Recently visited, Open tabs and Read later read your history, tabs and reading list locally.
This is why the extension asks for access to your reading list, to those data sites and to the
four music sites.

To change where Ask goes, edit `ASK_URL` at the top of `extension/newtab.js`.
