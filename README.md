# Orbit

Dezente, modulare Sidebar für Windows. Im Ruhezustand nur ein kleines Logo am Bildschirmrand; Hover entfaltet die Leiste, Klick (oder 5 s Hover) öffnet das Panel.

## Installation

Auf [Releases](https://github.com/NicoM77/Orbit/releases) gibt es zwei Dateien:

- `Orbit-Setup-x.y.z.exe`: Installer, **aktualisiert sich selbst** bei neuen Releases.
- `Orbit-x.y.z-portable.exe`: einzelne EXE ohne Installation, ohne Auto-Update.

Die Builds sind nicht signiert; Windows SmartScreen fragt beim ersten Start nach («Weitere Informationen» → «Trotzdem ausführen»).

## Bedienung

| Aktion | Wirkung |
|---|---|
| Maus auf das Logo | Leiste entfaltet sich |
| Klick auf die Leiste oder 5 s Hover | Panel öffnet sich |
| `Ctrl+Alt+Space` | Panel öffnen/schliessen, Suche fokussiert |
| Tippen + `Enter` | Ersten Treffer starten |
| `Esc`, wegklicken | Zurück zum Logo |
| Tray-Icon (Rechtsklick) | Konfig öffnen, wechseln, exportieren, importieren, Updates |

## Konfiguration

Alles steckt in einem Ordner, standardmässig `%APPDATA%\Orbit\config`. Änderungen werden sofort übernommen.

```
config/
  orbit.json              globale Einstellungen
  modules/
    apps/module.json      ein Ordner pro Modul
    apps/icons/chrome.svg eigene Icons liegen im Modulordner
    claude/module.json
    claude/sessions.js    Scripts liegen ebenfalls im Modulordner
    system/module.json
```

**Auf einen anderen PC übertragen:** Tray → «Konfig exportieren» kopiert den Ordner, «Konfig importieren» übernimmt ihn (die alte Konfig wird als Backup daneben gelegt). Oder «Konfig-Ordner wechseln» auf einen OneDrive-Ordner zeigen lassen, dann teilen sich mehrere PCs dieselbe Konfig. Pfade dürfen Umgebungsvariablen enthalten (`%LOCALAPPDATA%`, `%USERPROFILE%`, `~`), damit sie auf jedem PC stimmen.

### orbit.json

```jsonc
{
  "side": "right",              // "right" oder "left"
  "display": "primary",         // oder Bildschirm-Index 0, 1, …
  "hotkey": "Control+Alt+Space",
  "autostart": true,
  "accent": "#ff9f0a",
  "interval": 2000,             // Messintervall der Charts in ms
  "hoverOpen": 5000,            // nach so vielen ms Hover öffnet das Panel, 0 = aus
  "modules": ["apps", "claude", "system"]   // Reihenfolge; ohne Angabe alphabetisch
}
```

### Modultyp `shortcuts`

Apps, Ordner, Dateien, URLs oder Befehle.

```json
{
  "type": "shortcuts",
  "title": "Apps",
  "color": "#ff9f0a",
  "items": [
    { "name": "Chrome", "subtitle": "Browser", "target": "chrome.exe", "args": ["--profile-directory=Default"],
      "icon": "icons/chrome.svg", "process": "chrome.exe" }
  ]
}
```

- `target`: Programmname (`outlook.exe`), voller Pfad, Ordner, Datei oder URL (`https://…`, `ms-settings:`).
- `icon`: eigene Datei im Modulordner (`.svg`, `.png`, `.ico`, `.jpg`, `.webp`), ein eingebautes Symbol (`mail`, `globe`, `spark`, `code`, `terminal`, `chat`, `folder`, `file`, `calendar`, `music`, `cpu`) oder weglassen: bei vollem Pfad wird das echte Programm-Icon verwendet, sonst der Anfangsbuchstabe.
- `process`: zeigt einen Punkt, solange dieser Prozess läuft.

### Modultyp `list`

Ein Script liefert die Einträge, z.B. die aktiven Claude-Sessions.

```json
{ "type": "list", "title": "Claude · Sessions", "color": "#64d2ff", "icon": "spark", "script": "sessions.js", "interval": 5000, "max": 4 }
```

```js
// sessions.js – läuft nur, solange die Leiste sichtbar ist
module.exports = async ({ module, dir, os, fs, path, shell }) => [
  { title: 'Titel', subtitle: 'Status', state: 'running', time: Date.now(), target: 'C:\\Projekt', icon: 'code' },
];
```

`state`: `running` (blau, pulsiert), `waiting` (orange), `done` (grün), `error` (rot); erscheint als Punkt vor dem Titel. Die Einträge zeigen sich nur im offenen Panel. Mit `icon` steht in der schmalen Leiste ein Symbol für das ganze Modul: die orange Zahl zählt `waiting` und `error`, der blaue Punkt erscheint bei `running`. Ein `target` wie `claude://resume?session=<id>` öffnet die Session in der Claude-App. `time` als Zeitstempel wird zu «jetzt», «4 Min.», …

### Modultyp `charts`

```json
{
  "type": "charts",
  "title": "System",
  "color": "#30d158",
  "charts": [
    { "label": "CPU", "source": "cpu", "kind": "bars", "rail": "ring" },
    { "label": "Arbeitsspeicher", "source": "ram", "kind": "meter", "rail": "ring", "color": "#bf5af2" },
    { "label": "Laufwerk C:", "source": "disk:C:\\", "kind": "meter", "rail": "none" },
    { "label": "GPU", "source": "script:gpu.js", "kind": "line" }
  ]
}
```

- `source`: `cpu`, `ram`, `disk:<Pfad>` oder `script:<Datei>`. Ein Script gibt eine Zahl 0–100 oder `{ value, text }` zurück.
- `kind` (Panel): `bars` (Verlauf als Säulen), `line` (Verlauf als Fläche), `meter` (Balken), `ring`, `value` (nur Zahl).
- `rail` (schmale Leiste): `ring`, `value` oder `none`.

Beispiel für eine GPU-Auslastung mit NVIDIA:

```js
// gpu.js
const { execFileSync } = require('child_process');
module.exports = () => Number(execFileSync('nvidia-smi', ['--query-gpu=utilization.gpu', '--format=csv,noheader,nounits']).toString());
```

> Scripts laufen mit vollen Rechten auf deinem PC. Importiere nur Konfigurationen, denen du vertraust.

## Entwicklung

```
npm install
npx install-electron --no   # lädt das Electron-Binary, falls es fehlt
npm start
npm run icons               # build/icon.png und build/tray.png neu rendern
npm run dist                # lokaler Build nach dist/
```

Jeder Push auf `main` erzeugt automatisch den nächsten Tag (`v1.0.N`), baut Installer und portable EXE und veröffentlicht sie als Release. Installierte Versionen holen sich das Update selbst.

Das Design-Mockup liegt unter [`design/mockup.html`](design/mockup.html).
