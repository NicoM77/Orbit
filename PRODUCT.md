# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(The UI is HTML/CSS/JS rendered by Electron. The shipped product is a Windows desktop app.)

## Stack

- Electron: a frameless, transparent, always-on-top window docked to a screen edge; clicks pass through outside the sidebar.
- No framework and no build step for the UI (`renderer/`), plain Node in the main process (`main.js`).
- electron-builder produces an NSIS installer (auto-updates from GitHub releases) and a portable exe.

## Users

The owner of the machine, a developer or power user on Windows 11, who works across many tools at once: Outlook, Chrome, Claude, IDEs. Job: reach apps and live information without leaving the current window, and glance at state (running Claude sessions, system load) at any time.

## Product Purpose

Orbit is an always-present, minimal edge sidebar. Idle it is a single 52 px logo tile; on hover it becomes a full-height 52 px rail; a click opens a 360 px panel with full content. Success: the user stops alt-tabbing and taskbar-hunting for the things they use most, and sees live state at a glance.

## Positioning

A modular dock, not a launcher: every section is a module fed by a source (shortcuts, script-driven lists, charts). The rail shows a compact form of each module, the panel the full form. Modules are folders of JSON, icons and scripts, so a setup can be exported and moved to another PC.

## Capabilities and Constraints

- Dock side and monitor are settings (left/right); default **right**.
- Three states: idle = logo tile vertically centred on the edge; hover = rail unfolds to full height, its icons launch directly; click on empty space, or 5 s of hovering = panel. It must stay a discreet helper; content beside it stays visible.
- Module types: `shortcuts` (apps, folders, files, URLs with running-process dots), `list` (a script returns rows, e.g. Claude Code sessions), `charts` (cpu, ram, disk or script sources; bars, line, meter, ring, value).
- Lists appear only in the open panel; in the rail a list module is one icon with a badge.
- Scripts and polling run only while the sidebar is visible.

## Brand Commitments

- Name: Orbit. Logo: "Halbschatten", a ringed planet with a lit and a dark half and an orange moon orbiting on the ring.
- Look: true black (OLED), each module a card with its own tint colour.
- UI copy is German for now; documentation is English.

## Evidence on Hand

Demo data in `scripts/screens.js` is placeholder and labelled as such; no real chat titles or metrics in published images.

## Product Principles

1. Zero cost when idle: the collapsed sidebar must never compete with the work beside it.
2. Glance first, act second: state readable in the rail, detail in the panel.
3. Modules are equal citizens: one shared shell contract, a compact and a full form for each.
4. Motion serves orientation: expansion must feel instant and never jumpy.
