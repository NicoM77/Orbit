# Orbit – Plan

Dezenter Helfer am Bildschirmrand (Windows). Modular: jede Sektion ist ein Modul, das aus einer Quelle gespeist wird.

## Verhalten (drei Zustände)

Die Sidebar schwebt immer mit etwas Abstand zum Bildschirmrand und hat runde Ecken.

1. **Ruhe:** nur das Orbit-Logo in einem 64×64px-Quadrat, so breit wie die Leiste, mittig am Rand.
2. **Hover auf das Logo:** das Quadrat wächst nur nach oben und unten auf die volle Höhe. Das Logo fährt mit der oberen Kante mit, die Icons erscheinen von der Mitte aus nach aussen.
3. **Klick irgendwo auf die Leiste:** das Panel klappt auf 360px auf. Erst hier lösen Klicks Aktionen aus (App öffnen, Chat öffnen).

Schliessen: Maus verlässt die Sidebar (kurze Verzögerung), Klick daneben oder Esc → zurück zur Lasche. «Offen halten» pinnt das Panel.

## Phase 1 – Design (jetzt)

- [x] `index.html` mit 4 Design-Varianten zum Vergleichen (Tasten 1–4, `P` = offen halten, Dock links/rechts)
  1. **Telemetrie-Konsole**: Graustufen, Amber nur für «live / braucht dich», kreisende Orbits für Claude-Chats
  2. **OLED-Complications**: echtes Schwarz, jedes Modul eine Smartwatch-Complication mit eigener Farbe
  3. **Sternkarte**: Koordinatennetz, Wichtigkeit = Punktgrösse, Nachtsicht-Rot als Fokus
  4. **Standard Dark-Glass**: bekannte Milchglas-Sidebar (Referenz)
- [x] Variante gewählt: **OLED-Complications** (Leiste und Start-Quadrat 52px)
- [x] Logo gewählt: **Halbschatten**, Ringplanet mit heller und dunkler Seite, oranger Mond kreist auf dem Ring (9 s pro Umlauf, steht still bei «Bewegung reduzieren»)
- [x] Electron-App mit ordnerbasierter Konfig (shortcuts, list, charts), Export/Import, Tray, Hotkey, Auto-Update
- [x] Release-Pipeline: Push auf main → Tag v1.0.N → Installer + portable EXE als GitHub-Release
- [ ] Feinschliff (Abstände, Icons, Zustände)
- [ ] Zustände entwerfen: leeres Modul, Ladezustand, Fehler/Quelle offline, sehr viele Einträge, Einstellungen-Panel

## Kernidee: Modul-Vertrag

Jede Zeile besteht aus **Rail-Teil** (immer sichtbar, 64px am Bildschirmrand) und **Panel-Teil** (erscheint beim Aufklappen). Weil die Rail am Rand bleibt, bewegt sich beim Aufklappen kein Icon; nur das Panel wächst.

```ts
interface OrbitModule {
  id: string;                 // "apps", "claude-chats", "cpu"
  title: string;
  source: DataSource;         // woher die Daten kommen
  refreshMs?: number;         // Polling-Intervall, oder Push über Events
  renderRail(data): Node;     // kompakte Form (Icon, Zahl, Mini-Meter)
  renderPanel(data): Node;    // volle Form (Liste, Chart, Details)
  onActivate?(item): void;    // Klick: App starten, Chat öffnen …
  settings?: SettingsSchema;  // pro Modul konfigurierbar
}
```

Geplante Module und Quellen:

| Modul | Quelle (Windows-App) | Phase |
|---|---|---|
| Apps / Launcher | Startmenü-Verknüpfungen, laufende Prozesse, Fenster-Liste | 2 |
| Outlook-Badges | Microsoft Graph (ungelesen, nächster Termin) | 3 |
| CPU / RAM | Systemmetriken (z.B. `sysinfo`-Crate oder Windows Performance Counter) | 2 |
| Claude-Chats aktiv | Claude-Code-Sessions lokal (Prozesse, Session-Dateien) bzw. API, sobald verfügbar | 3 |
| Weitere (Kalender, GitHub PRs, Netzwerk, GPU, Notizen) | je eigene Quelle | später |

## Phase 2 – App-Grundgerüst

- Shell entscheiden: **Tauri (Empfehlung)**: kleine Binary, wenig RAM (wichtig für ein Tool, das immer läuft), Rust-Backend für Systemmetriken. Alternative Electron: grösser, aber reines JS/Node.
- Randfenster: rahmenlos, transparent, immer im Vordergrund, auf rechtem/linkem Rand; als AppBar (Windows `SHAppBarMessage`) reserviert es optional die 64px, damit maximierte Fenster nicht darunter liegen.
- Fenster-Zustände: im Ruhezustand nur ein winziges Fenster für die Lasche; bei Hover auf volle Höhe × 64px, bei Klick auf 360px (über anderen Fenstern, ohne sie zu verschieben). Kurze Verzögerung beim Schliessen.
- Modul-Registry + Einstellungen (Reihenfolge, an/aus, Dockseite) in einer JSON-Konfiguration.
- Erste Module: Apps, CPU/RAM.

## Phase 3 – Quellen anbinden

- Outlook über Microsoft Graph (OAuth-Login nötig)
- Claude-Chats: Klären, welche Daten lokal verfügbar sind (laufende Claude-Code-Sessions, Status «wartet auf dich»)
- Hotkey (z.B. Ctrl+Space) für Suche/Launcher

## Offene Entscheide

- Welche Design-Variante
- Tauri vs. Electron
- Woher die Daten für «aktive Claude-Chats» genau kommen
- Soll die Sidebar Platz reservieren (AppBar) oder nur überlagern
