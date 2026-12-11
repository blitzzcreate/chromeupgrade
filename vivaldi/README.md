# Aurora for Vivaldi

Gives Vivaldi the Aurora look: a dark glass frame with an accent glow, rounded roomy tabs (best with
tabs on the side), a centred pill address bar with a light that sweeps along it while pages load, and
pages that float on the glass with rounded corners. Google sign-in and Chrome Web Store extensions
work normally, because it's still Vivaldi underneath.

## Install (about 5 minutes, once)

1. **Install Vivaldi** from vivaldi.com and open it.
2. **Download the style:** https://github.com/blitzzcreate/chromeupgrade/releases/download/latest/Aurora-Vivaldi.zip
   Right-click it → **Extract All**, and move the extracted **Aurora-Vivaldi** folder somewhere it
   can stay, like **Documents**. Vivaldi reads it from there every time it starts.
3. **Allow style files:** type `vivaldi://experiments` in the address bar, tick
   **Allow for using CSS modifications**, and restart Vivaldi.
4. **Point Vivaldi at the folder:** Settings (Ctrl+F12) → **Appearance** → **Custom UI Modifications**
   → **Select Folder** → choose the **Aurora-Vivaldi** folder. Restart Vivaldi.

## Recommended Vivaldi settings

- **Tabs → Tab Bar Position → Left**: vertical tabs in a sidebar, like the Aurora mocks.
- **Themes**: pick the built-in **Dark** theme as a starting point (Aurora overrides its colours).
- **Workspaces** (the button at the top of the tab bar) work like Aurora's Spaces.
- **Tab Tiling** (select two tabs with Ctrl+click → right-click → Tile 2 Tabs) is split view; the tile
  you're using glows in your accent colour.
- **Quick Commands** (F2) is the closest thing to Aurora's one bar.

## The Aurora new tab page

1. Download https://github.com/blitzzcreate/chromeupgrade/releases/download/latest/Aurora-NewTab.zip
   and extract it to a folder that can stay (like Documents).
2. Go to `vivaldi://extensions`, turn on **Developer mode**, click **Load unpacked**, and choose the
   extracted **Aurora-NewTab** folder.
3. Settings → **Tabs** → **New Tab Page**: choose the option to let the extension control it.

## Change the accent colour

Open `aurora.css` in Notepad. The two colours near the top (`--aurora-accent` and
`--aurora-accent2`) set the glow; six ready-made pairs are listed just above them. Save, then
restart Vivaldi.

## Turn it off

Settings → Appearance → Custom UI Modifications → clear the folder, then restart.

Vivaldi changes its interface now and then; if a part stops looking right after a Vivaldi update,
send a screenshot and the style can be adjusted.
