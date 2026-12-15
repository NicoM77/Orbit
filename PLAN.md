# Orbit – Plan

A discreet helper on the Windows screen edge. Modular: every section is a module fed by a source.

## Behaviour (three states)

The sidebar always floats a little away from the screen edge and has rounded corners.

1. **Idle:** only the Orbit logo in a 52×52 px tile, as wide as the rail, centred on the edge.
2. **Hover:** the tile grows only up and down to full height; the icons, vertically centred, fade in from the middle outwards. A click on an icon launches it.
3. **Click on empty space, or 1.5 s of hovering (`hoverOpen`, in ms):** the panel opens to 360 px.

Closing: the mouse leaves the sidebar (short delay), a click elsewhere or `Esc` returns to the logo. The pin keeps the panel open.

## Done

- [x] Design mockup with four variants (`design/mockup.html`); chosen: **OLED complications** (true black, a tinted card per module, rail and tile 52 px)
- [x] Logo chosen: **Halbschatten**, a ringed planet with a lit and a dark side; the orange moon orbits on the ring (9 s per orbit, still under reduce motion)
- [x] Electron app with a folder-based config (`shortcuts`, `list`, `charts`), export/import, tray, hotkey, autostart, auto-update
- [x] Release pipeline: push to `main` → tag `v1.0.N` → installer and portable exe as a GitHub release
- [x] Claude sessions only in the panel, one summary icon with a badge in the rail; a click opens the session in the Claude app
- [x] README with rendered screenshots (`npm run screens`)
- [x] Rail and panel as separate columns; per module `rail` / `panel`; apps only in the rail (search hits in the panel), sessions only in the panel

## Next

- [ ] States: empty module, loading, error or source offline, very many rows, a settings panel
- [ ] Outlook badges (unread count, next meeting) via Microsoft Graph
- [ ] Optional AppBar mode that reserves the rail's width, so maximised windows do not sit underneath
- [ ] Code signing, so SmartScreen does not warn on first start

## Module contract

The **rail** (mini sidebar on the screen edge) and the **panel** (opens beside it) are two separate columns. Every module renders a rail part and a panel part on its own; the rail's icons are centred vertically and never move when the panel opens or its content grows. `"rail": false` or `"panel": false` in a module keeps it out of one of them.

A module is a folder with a `module.json`:

| Type | Rail | Panel | Source |
|---|---|---|---|
| `shortcuts` | one icon per item, dot while running | icon, name and subtitle | the item list, `tasklist` for running processes |
| `list` | one module icon, badge for waiting rows, dot while running | rows with state, time and target | a script in the module folder |
| `charts` | ring, value or nothing per chart | bars, line, meter, ring or value | `cpu`, `ram`, `disk:<path>` or a script |

The full schema is in the [README](README.md#configuration).
