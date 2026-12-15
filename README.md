<p align="center">
  <img src="build/icon.png" width="96" alt="Orbit logo">
</p>

<h1 align="center">Orbit</h1>

<p align="center">
  A quiet, modular sidebar for the edge of your Windows screen.<br>
  Apps, live Claude sessions and system charts, one glance away and out of the way the rest of the time.
</p>

<p align="center">
  <a href="https://github.com/NicoM77/Orbit/releases/latest"><img src="https://img.shields.io/github/v/release/NicoM77/Orbit?label=download&color=ff9f0a" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/platform-Windows%2010%20%7C%2011-30d158" alt="Windows 10 and 11">
  <img src="https://img.shields.io/badge/built%20with-Electron-64d2ff" alt="Built with Electron">
</p>

<p align="center">
  <img src="docs/states.png" alt="Orbit in its three states: idle logo, hover rail, open panel">
</p>

## Three states, zero clutter

Orbit floats a few pixels from the screen edge and only grows when you ask it to.

1. **Idle**: a single logo tile, vertically centred on the edge. Nothing else.
2. **Hover**: the tile stretches top to bottom into a narrow rail, its icons centred on the edge. Click any icon to launch it right away.
3. **Click** an empty spot (or keep hovering for 1.5 s): the 360 px panel opens beside the rail.

The rail and the panel are two separate columns: opening the panel or a growing session list never moves an icon in the rail. Each module decides where it appears; by default the apps live only in the rail and the Claude sessions only in the panel.

Move the mouse away, press `Esc` or click elsewhere and it folds back to the logo. The pin keeps it open.

## What is in it

<img src="docs/panel.png" align="right" width="300" alt="The open Orbit panel">

**Apps** (rail) launch programs, folders, files and URLs. A small dot under an icon means the program is running. Every item can use its own icon.

**Claude sessions** (panel) lists your most recent Claude Code sessions with their state: working, waiting for you, or idle. A click opens the session in the Claude app.

**System** (both) shows CPU, memory and disk as bars, line charts, meters or rings in the panel, with a compact ring in the rail.

**Search** filters the panel as you type, apps included: they appear as hits on top. `Enter` launches the first hit.

Everything is defined by plain files in one folder, so you can add your own modules, icons and scripts, and take the whole setup to another PC.

<br clear="right">

## Install

Grab the latest build from [Releases](https://github.com/NicoM77/Orbit/releases/latest):

| File | What it is |
|---|---|
| `Orbit-Setup-x.y.z.exe` | Installer. Starts with Windows and **updates itself** from new releases. |
| `Orbit-x.y.z-portable.exe` | Single exe, no install, no auto-update. |

The builds are not code-signed, so Windows SmartScreen asks once on first start: **More info → Run anyway**.

## Using it

| Action | Result |
|---|---|
| Hover the logo | The rail unfolds |
| Click an icon in the rail | Launch it |
| Click empty space, or hover 1.5 s | Open the panel |
| `Ctrl+Alt+Space` | Toggle the panel with the search focused |
| Type, then `Enter` | Launch the first match |
| `Esc` or click elsewhere | Back to the logo |
| Tray icon, right-click | Open, move, export or import the config, check for updates, quit |

## Configuration

All settings live in one folder, by default `%APPDATA%\orbit\config`. Orbit watches it and applies every change the moment you save.

```
config/
├─ orbit.json                 global settings and module order
└─ modules/
   ├─ apps/
   │  ├─ module.json
   │  └─ icons/chrome.svg     custom icons sit next to their module
   ├─ claude/
   │  ├─ module.json
   │  └─ sessions.js          scripts sit next to their module too
   └─ system/
      └─ module.json
```

### `orbit.json`

```jsonc
{
  "side": "right",              // "right" or "left"
  "display": "primary",         // or a monitor index: 0, 1, …
  "hotkey": "Control+Alt+Space",
  "autostart": true,            // start with Windows
  "accent": "#ff9f0a",
  "interval": 2000,             // chart sampling in ms
  "hoverOpen": 1500,            // open the panel after hovering this long, in ms; 0 = never
  "margin": { "top": "5%", "bottom": 10, "edge": "12px" },   // space around the sidebar, see below
  "modules": ["apps", "claude", "system"]   // order; omit to load every folder alphabetically
}
```

`margin` sets the space between the sidebar and the screen: `top` and `bottom` set its height, `edge` its distance from the screen edge. Each value is a number or `"12px"` in pixels, or a percentage: `top` and `bottom` of the screen height, `edge` of its width. Missing values stay at 10 px; `"margin": 24` or `"margin": "2%"` sets all three at once. The idle logo sits centred between top and bottom.

Every `module.json` also takes these fields:

| Field | Meaning |
|---|---|
| `"hidden": true` | Switches the module off. |
| `"rail": false` | Keeps the module out of the rail (mini sidebar). |
| `"panel": false` | Keeps the module out of the panel. Shortcuts then still show up there as search hits. |

### Module type `shortcuts`

Programs, folders, files, URLs or commands.

```json
{
  "type": "shortcuts",
  "title": "Apps",
  "color": "#ff9f0a",
  "panel": false,
  "items": [
    {
      "name": "Chrome",
      "subtitle": "Browser",
      "target": "chrome.exe",
      "args": ["--profile-directory=Default"],
      "icon": "icons/chrome.svg",
      "process": "chrome.exe"
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `target` | A program name (`outlook.exe`), a full path, a folder, a file or a URL (`https://…`, `ms-settings:`, `claude://…`). Environment variables such as `%LOCALAPPDATA%` and `~` are expanded. |
| `args` | Optional arguments for programs. |
| `icon` | A file in the module folder (`.svg`, `.png`, `.ico`, `.jpg`, `.webp`), a built-in glyph, or nothing: full paths then use the program's own icon, everything else its first letter. |
| `process` | Shows a dot while this process is running. |

Built-in glyphs: `mail` `globe` `spark` `code` `terminal` `chat` `folder` `file` `calendar` `music` `cpu` `search` `gear` `pin`.

### Module type `list`

A script returns the rows, for example the active Claude sessions.

```json
{
  "type": "list",
  "title": "Claude · Sessions",
  "color": "#64d2ff",
  "rail": false,
  "icon": "spark",
  "script": "sessions.js",
  "interval": 5000,
  "max": 4
}
```

```js
// sessions.js: runs only while Orbit is visible
module.exports = async ({ module, dir, os, fs, path, shell }) => [
  {
    title: 'Release notes',
    subtitle: 'Waiting for you',
    state: 'waiting',          // running · waiting · done · error
    time: Date.now(),          // shown as a relative time
    target: 'claude://resume?session=<id>',
  },
];
```

Rows only appear in the open panel, each with a coloured state dot. If the module is in the rail (no `"rail": false`) and has an `icon`, the rail shows one icon for the whole module: an orange badge counts `waiting` and `error` rows, and a blue dot pulses while one is `running`. A row's `target` opens like a shortcut target; `claude://resume?session=<id>` opens that session in the Claude desktop app.

### Module type `charts`

```json
{
  "type": "charts",
  "title": "System",
  "color": "#30d158",
  "charts": [
    { "label": "CPU", "source": "cpu", "kind": "bars", "rail": "ring" },
    { "label": "Memory", "source": "ram", "kind": "meter", "rail": "ring", "color": "#bf5af2" },
    { "label": "Drive C:", "source": "disk:C:\\", "kind": "meter", "rail": "none" },
    { "label": "GPU", "source": "script:gpu.js", "kind": "line" }
  ]
}
```

| Field | Values |
|---|---|
| `source` | `cpu`, `ram`, `disk:<path>` or `script:<file>`; a script returns a number from 0 to 100, or `{ value, text }` |
| `kind` (panel) | `bars` history as columns · `line` history as an area · `meter` progress bar · `ring` · `value` number only |
| `rail` (narrow rail) | `ring` · `value` · `none` |

A GPU chart for NVIDIA cards, for example:

```js
// gpu.js
const { execFileSync } = require('child_process');
module.exports = () => Number(execFileSync('nvidia-smi',
  ['--query-gpu=utilization.gpu', '--format=csv,noheader,nounits']).toString());
```

> [!WARNING]
> Module scripts run with full access to your PC. Only import configurations you trust.

### Moving to another PC

From the tray menu:

- **Export config** copies the whole folder, icons and scripts included.
- **Import config** takes such a folder over and keeps the old one next to it as a backup.
- **Change config folder** points Orbit at any folder, for example one in OneDrive, so several PCs share one setup.

Keep paths portable with variables like `%LOCALAPPDATA%` or `~` instead of `C:\Users\<name>`.

## How it stays light

- Scripts, list polling and the running-process check only run while the rail or panel is visible.
- Built-in metrics are sampled every `interval` ms and drawn only when visible.
- The logo's orbiting moon is a 20 fps animation that stops when Windows is set to reduce motion.

## Development

```powershell
npm install
npx install-electron --no   # fetch the Electron binary if it is missing
npm start                   # run from source
```

| Script | Does |
|---|---|
| `npm run icons` | Renders `build/icon.png` and `build/tray.png` from the logo |
| `npm run screens` | Renders the README images in `docs/` from the real UI with demo data |
| `npm run dist` | Builds installer and portable exe into `dist/` |

Every push to `main` tags the next version (`v1.0.N`), builds both executables on GitHub Actions and publishes them as a release. Installed copies pick the update up on their own and ask before restarting.

```
main.js          window, config loading, scripts, metrics, tray, updates
preload.js       the bridge between window and main process
renderer/        the sidebar UI (HTML, CSS, JS)
config/          default config shipped with the app
scripts/         icon and screenshot renderers
design/          the original design mockup
```

The app's own interface is in German for now.
