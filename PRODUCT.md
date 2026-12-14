# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

(Design is built and reviewed as web/HTML. The shipped product is a Windows desktop app; the native shell is not decided, see Stack.)

## Stack

- Mockup phase: static `index.html` (HTML/CSS/JS, no build step).
- Later: Windows desktop app that docks to a screen edge and stays above other windows. Shell (Tauri vs. Electron) is **undecided**.

## Users

The owner of the machine (a developer / power user on Windows 11) who works across many tools at once: Outlook, Chrome, Claude, IDEs. Job: reach apps and live information without leaving the current window, glance at state (running Claude chats, system load) at any time.

## Product Purpose

Orbit is an always-present, minimal edge sidebar. Collapsed it is a thin strip (~64px) that costs almost no screen space; on hover it expands to a ~360px panel that shows full content. Success: the user stops alt-tabbing and taskbar-hunting for the things they use most, and sees live state at a glance.

## Positioning

A modular dock, not a launcher: every section is a pluggable module fed by a source (apps, Claude chats, system metrics, later more). The collapsed strip shows a compact form of each module; the expanded panel shows the full form.

## Capabilities and Constraints

- Dock side is a user setting (left/right); default **right**.
- Three states: idle = only the Orbit logo tab, vertically centred on the edge; hover = 64px rail unfolds to full height; click anywhere on the rail = 360px panel. It must stay a discreet helper. Content beside it stays visible.
- Modules planned: app launcher (Outlook, Chrome, Claude, etc.), active Claude chats, system charts (CPU, later RAM/GPU/network). Further modules must be addable without redesigning the shell.
- Undecided: native shell, data sources/APIs for Claude chats and metrics, module configuration UI, persistence.

## Brand Commitments

- Name: Orbit (from project folder; working title).
- User-pinned look: black, modern "AI" aesthetic.

## Evidence on Hand

None yet. All data in the mockup is placeholder and must be labeled as such; no real chat titles or metrics.

## Product Principles

1. Zero cost when idle: the collapsed strip must never compete with the work beside it.
2. Glance first, act second: state readable in the strip, detail on expand.
3. Modules are equal citizens: one shared shell contract, compact + expanded form for each.
4. Motion serves orientation: expansion must feel instant and never jumpy.
