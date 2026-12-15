'use strict';
const { app, BrowserWindow, ipcMain, screen, shell, Tray, Menu, dialog, nativeImage, globalShortcut } = require('electron');
const fs = require('fs');
const fsp = fs.promises;
const path = require('path');
const os = require('os');
const { spawn, execFile } = require('child_process');

if (!app.requestSingleInstanceLock()) app.exit(0);

const WIDTH = 410;                                   // panel 362 + room for the shadow; the edge margin comes on top
const SETTINGS = path.join(app.getPath('userData'), 'settings.json');
const DEFAULTS = app.isPackaged ? path.join(process.resourcesPath, 'config') : path.join(__dirname, 'config');
const MIME = { '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif' };

let win, tray, cfg, configDir, watcher, reloadTimer, metricTimer;
let visible = false;
const pollers = [];
const lists = {};                                     // last items per list module (holds launch targets)

/* ---------- helpers ---------- */
const readJSON = (file, fallback) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; } };
const send = (channel, data) => win && !win.isDestroyed() && win.webContents.send(channel, data);
const expand = (p) => String(p || '').replace(/%([^%]+)%/g, (m, k) => process.env[k] ?? m).replace(/^~(?=[\\/]|$)/, os.homedir());
const isUrl = (t) => !/^[a-z]:[\\/]/i.test(t) && /^[a-z][\w+.-]*:/i.test(t);

/* ---------- config folder ---------- */
function resolveConfigDir() {
  const dir = expand(readJSON(SETTINGS, {}).configDir) || path.join(app.getPath('userData'), 'config');
  if (!fs.existsSync(path.join(dir, 'orbit.json'))) fs.cpSync(DEFAULTS, dir, { recursive: true });
  return dir;
}

async function iconFor(spec, dir, target) {
  const ext = spec && path.extname(spec).toLowerCase();
  if (ext && MIME[ext]) {
    try { return `data:${MIME[ext]};base64,${(await fsp.readFile(path.resolve(dir, expand(spec)))).toString('base64')}`; } catch { return null; }
  }
  if (spec) return spec;                              // name of a built-in glyph
  const t = expand(target);
  if (t && path.isAbsolute(t) && fs.existsSync(t)) {
    try { return (await app.getFileIcon(t, { size: 'large' })).toDataURL(); } catch { /* fall through */ }
  }
  return null;
}

async function loadConfig() {
  const root = readJSON(path.join(configDir, 'orbit.json'), {});
  const modDir = path.join(configDir, 'modules');
  const ids = root.modules || (fs.existsSync(modDir) ? fs.readdirSync(modDir).sort() : []);
  const modules = [];
  for (const id of ids) {
    const dir = path.join(modDir, id);
    const m = readJSON(path.join(dir, 'module.json'), null);
    if (!m || m.hidden) continue;
    if (m.type === 'shortcuts') {
      m.items = await Promise.all((m.items || []).map(async (it) => ({ ...it, icon: await iconFor(it.icon, dir, it.target) })));
    }
    if (m.icon) m.icon = await iconFor(m.icon, dir);   // module icon: shown in the rail for list modules
    modules.push({ ...m, id, dir });
  }
  return { side: 'right', hotkey: 'Control+Alt+Space', autostart: false, accent: '#ff9f0a', interval: 2000, hoverOpen: 1500, ...root, modules };
}

/* ---------- scripts (modules may run their own Node code) ---------- */
function runScript(file, dir, m) {
  const fn = require(path.resolve(dir, file));
  return (typeof fn === 'function' ? fn : fn.default)({ module: m, dir, os, fs, path, shell });
}

/* ---------- metrics ---------- */
let prevCpu = cpuTimes();
function cpuTimes() {
  return os.cpus().reduce((a, { times: t }) => {
    a.idle += t.idle;
    a.total += t.user + t.nice + t.sys + t.idle + t.irq;
    return a;
  }, { idle: 0, total: 0 });
}
const GB = 2 ** 30;
const BUILTIN = {
  cpu() {
    const c = cpuTimes(), dt = c.total - prevCpu.total, v = dt ? 100 * (1 - (c.idle - prevCpu.idle) / dt) : 0;
    prevCpu = c;
    return { value: v, text: `${Math.round(v)} %` };
  },
  ram() {
    const total = os.totalmem(), used = total - os.freemem();
    return { value: (100 * used) / total, text: `${(used / GB).toFixed(1)} / ${Math.round(total / GB)} GB` };
  },
  async disk(arg) {
    const s = await fsp.statfs(arg || 'C:\\');
    const total = s.blocks * s.bsize, free = s.bavail * s.bsize;
    return { value: (100 * (total - free)) / total, text: `${Math.round(free / GB)} GB frei` };
  },
};

async function readMetric(src, m, memo) {
  if (memo[src]) return memo[src];
  const [kind, ...rest] = src.split(':');
  const arg = rest.join(':');
  let r;
  if (kind === 'script') {
    r = await runScript(arg, m.dir, m);
    if (typeof r === 'number') r = { value: r, text: String(Math.round(r)) };
  } else r = await BUILTIN[kind]?.(arg);
  return (memo[src] = r);
}

async function tick() {
  const out = {}, memo = {};
  for (const m of cfg.modules) {
    if (m.type !== 'charts') continue;
    for (const [i, c] of (m.charts || []).entries()) {
      if (c.source.startsWith('script:') && !visible) continue;   // user scripts only run while Orbit is out
      try { out[`${m.id}:${i}`] = await readMetric(c.source, m, memo); } catch { /* keep last value */ }
    }
  }
  send('metrics', out);
}

/* ---------- polling that only runs while the bar is visible ---------- */
async function refreshList(m) {
  try {
    lists[m.id] = ((await runScript(m.script, m.dir, m)) || []).slice(0, m.max || 20);
  } catch (e) {
    lists[m.id] = [{ title: 'Script-Fehler', subtitle: e.message, state: 'error' }];
  }
  send('list', { id: m.id, items: lists[m.id] });
}

function runningProcesses() {
  execFile('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, maxBuffer: 4 << 20 }, (err, out) => {
    if (!err) send('running', [...new Set(out.split('\n').map((l) => l.slice(1, l.indexOf('"', 1)).toLowerCase()))]);
  });
}

function setVisible(v) {
  if (v === visible) return;
  visible = v;
  pollers.splice(0).forEach(clearInterval);
  if (!v) return;
  for (const m of cfg.modules) {
    if (m.type !== 'list' || !m.script) continue;
    refreshList(m);
    pollers.push(setInterval(() => refreshList(m), m.interval || 5000));
  }
  if (cfg.modules.some((m) => m.items?.some((it) => it.process))) {
    runningProcesses();
    pollers.push(setInterval(runningProcesses, 5000));
  }
  tick();
}

/* ---------- launching ---------- */
function launch({ module: id, index }) {
  const m = cfg.modules.find((x) => x.id === id);
  const it = m && (m.type === 'list' ? lists[id] : m.items)?.[index];
  if (!it?.target) return;
  const target = expand(it.target);
  const args = (it.args || []).map(expand);
  if (isUrl(target)) return shell.openExternal(target);
  if (!args.length && fs.existsSync(target) && !/\.(exe|bat|cmd|lnk)$/i.test(target)) return shell.openPath(target);
  // "start" resolves bare names like outlook.exe through the App Paths registry
  const q = (s) => `"${String(s).replace(/"/g, '')}"`;
  spawn('cmd.exe', ['/d', '/s', '/c', `"start "" ${[target, ...args].map(q).join(' ')}"`], {
    detached: true, stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true,
  }).unref();
}

/* ---------- window ---------- */
let margins = { top: 10, bottom: 10, edge: 10 };      // resolved px, sent to the renderer

/* a length from the config: 12 or "12px" in px, "10%" of total */
function length(v, total, fallback) {
  if (typeof v === 'number' && Number.isFinite(v)) return Math.max(0, Math.round(v));
  const m = /^\s*(\d+(?:\.\d+)?)\s*(%|px)?\s*$/i.exec(String(v ?? ''));
  if (!m) return fallback;
  return Math.round(m[2] === '%' ? (total * Number(m[1])) / 100 : Number(m[1]));
}

/* "margin": 10 | "5%" | { top, bottom, edge }; top/bottom % of the screen height, edge % of its width */
function resolveMargins(spec, a) {
  const g = spec && typeof spec === 'object' ? spec : { top: spec, bottom: spec, edge: spec };
  let top = length(g.top, a.height, 10), bottom = length(g.bottom, a.height, 10);
  const room = Math.max(0, a.height - 160);           // the open sidebar keeps at least 160 px of height
  if (top + bottom > room) { const k = room / (top + bottom); top = Math.floor(top * k); bottom = Math.floor(bottom * k); }
  return { top, bottom, edge: Math.min(length(g.edge, a.width, 10), Math.round(a.width / 2)) };
}

function place() {
  const displays = screen.getAllDisplays();
  const d = (typeof cfg.display === 'number' && displays[cfg.display]) || screen.getPrimaryDisplay();
  const a = d.workArea;
  margins = resolveMargins(cfg.margin, a);
  const width = WIDTH + margins.edge;
  win.setBounds({ x: cfg.side === 'left' ? a.x : a.x + a.width - width, y: a.y, width, height: a.height });
  send('margins', margins);
}

function publicConfig() {
  const strip = ({ dir, script, ...m }) => ({
    ...m,
    items: m.items?.map(({ target, args, ...it }) => it),
    charts: m.charts?.map(({ source, ...c }) => c),
  });
  return { side: cfg.side, accent: cfg.accent, hoverOpen: cfg.hoverOpen, margins, modules: cfg.modules.map(strip) };
}

async function reload() {
  for (const k of Object.keys(require.cache)) if (k.startsWith(configDir)) delete require.cache[k];
  cfg = await loadConfig();
  place();
  send('config', publicConfig());
  globalShortcut.unregisterAll();
  if (cfg.hotkey) globalShortcut.register(cfg.hotkey, () => { win.focus(); send('toggle'); });
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!cfg.autostart });
  clearInterval(metricTimer);
  metricTimer = setInterval(tick, Math.max(500, cfg.interval));
  const was = visible;
  visible = false;
  setVisible(was);
}

function watch() {
  watcher?.close();
  watcher = fs.watch(configDir, { recursive: true }, () => {
    clearTimeout(reloadTimer);
    reloadTimer = setTimeout(reload, 300);
  });
}

/* ---------- config folder actions ---------- */
async function pickDir(title) {
  const r = await dialog.showOpenDialog({ title, properties: ['openDirectory', 'createDirectory'] });
  return r.canceled ? null : r.filePaths[0];
}

async function exportConfig() {
  const dir = await pickDir('Export-Ziel wählen');
  if (!dir) return;
  const dest = path.join(dir, `Orbit-Konfig-${new Date().toISOString().slice(0, 10)}`);
  fs.cpSync(configDir, dest, { recursive: true });
  shell.openPath(dest);
}

async function importConfig() {
  const src = await pickDir('Orbit-Konfig zum Importieren wählen');
  if (!src) return;
  if (!fs.existsSync(path.join(src, 'orbit.json'))) return dialog.showErrorBox('Orbit', 'In diesem Ordner fehlt orbit.json.');
  fs.cpSync(configDir, `${configDir}.backup-${Date.now()}`, { recursive: true });
  watcher?.close();
  fs.rmSync(configDir, { recursive: true, force: true });
  fs.cpSync(src, configDir, { recursive: true });
  watch();
  reload();
}

async function moveConfig() {
  const dir = await pickDir('Neuen Konfig-Ordner wählen (z.B. in OneDrive)');
  if (!dir) return;
  if (!fs.existsSync(path.join(dir, 'orbit.json'))) fs.cpSync(configDir, dir, { recursive: true });
  fs.writeFileSync(SETTINGS, JSON.stringify({ configDir: dir }, null, 2));
  configDir = dir;
  watch();
  reload();
}

/* ---------- updates (installed build only; the portable exe has no updater) ---------- */
let updater, offered;
function updates(manual) {
  if (!app.isPackaged || process.env.PORTABLE_EXECUTABLE_DIR) {
    if (manual) dialog.showMessageBox({ message: 'Auto-Update gibt es nur in der installierten Version.' });
    return;
  }
  if (!updater) {
    updater = require('electron-updater').autoUpdater;
    updater.on('update-downloaded', async ({ version }) => {
      if (version === offered) return;                   // ask once per version; otherwise installs on quit
      offered = version;
      const { response } = await dialog.showMessageBox({
        type: 'info', message: `Orbit ${version} ist bereit.`, detail: 'Jetzt neu starten und installieren?',
        buttons: ['Neu starten', 'Später'], defaultId: 0, cancelId: 1,
      });
      if (response === 0) updater.quitAndInstall(true, true);
    });
  }
  updater.checkForUpdates().then((r) => {
    if (manual && !r?.isUpdateAvailable) dialog.showMessageBox({ type: 'info', message: `Orbit ${app.getVersion()} ist aktuell.` });
    else if (manual && offered !== r.updateInfo.version) dialog.showMessageBox({ type: 'info', message: `Update ${r.updateInfo.version} wird geladen …`, detail: 'Du wirst gefragt, sobald es bereit ist.' });
  }).catch((e) => manual && dialog.showErrorBox('Update fehlgeschlagen', e.message));
}

function buildTray() {
  tray = new Tray(nativeImage.createFromPath(path.join(__dirname, 'build', 'tray.png')));
  tray.setToolTip('Orbit');
  tray.on('click', () => { win.focus(); send('toggle'); });
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: 'Öffnen', click: () => { win.focus(); send('toggle'); } },
    { type: 'separator' },
    { label: 'Konfig-Ordner öffnen', click: () => shell.openPath(configDir) },
    { label: 'Konfig-Ordner wechseln …', click: moveConfig },
    { label: 'Konfig exportieren …', click: exportConfig },
    { label: 'Konfig importieren …', click: importConfig },
    { label: 'Neu laden', click: reload },
    { type: 'separator' },
    { label: 'Nach Updates suchen', click: () => updates(true) },
    { label: `Version ${app.getVersion()}`, enabled: false },
    { label: 'Beenden', click: () => app.quit() },
  ]));
}

/* ---------- boot ---------- */
app.whenReady().then(async () => {
  configDir = resolveConfigDir();
  cfg = await loadConfig();

  win = new BrowserWindow({
    width: WIDTH + margins.edge, height: 600, show: false, frame: false, transparent: true, backgroundColor: '#00000000',
    resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false,
    skipTaskbar: true, alwaysOnTop: true, hasShadow: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, spellcheck: false },
  });
  win.setIgnoreMouseEvents(true, { forward: true });
  win.on('blur', () => send('blur'));
  if (!app.isPackaged) win.webContents.on('console-message', (e) => console.log('[renderer]', e.message));
  win.webContents.on('did-finish-load', reload);
  win.once('ready-to-show', () => win.showInactive());
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  ipcMain.on('mouse', (_, through) => win.setIgnoreMouseEvents(through, { forward: true }));
  ipcMain.on('state', (_, s) => setVisible(s !== 'idle'));
  ipcMain.on('launch', (_, d) => launch(d));
  ipcMain.on('openConfig', () => shell.openPath(configDir));

  screen.on('display-metrics-changed', place);
  screen.on('display-added', place);
  screen.on('display-removed', place);

  watch();
  buildTray();
  updates(false);
  setInterval(() => updates(false), 6 * 3600e3);
});

app.on('second-instance', () => { win?.focus(); send('toggle'); });
app.on('will-quit', () => globalShortcut.unregisterAll());
app.on('window-all-closed', () => app.quit());
