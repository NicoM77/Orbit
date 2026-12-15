// Renders the README images from the real renderer with demo data: docs/panel.png and docs/states.png.
// Run with: npm run screens
const { app, BrowserWindow, nativeImage } = require('electron');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const W = 900, H = 900, Z = 2;                                   // css size and pixel ratio of the captures
const wall = 'radial-gradient(1200px 700px at 15% 10%, #2b2f5e 0%, transparent 60%), radial-gradient(900px 600px at 80% 90%, #4a2440 0%, transparent 60%), #12131f';

const chrome = `data:image/svg+xml;base64,${Buffer.from(read('config/modules/apps/icons/chrome.svg')).toString('base64')}`;
const now = Date.now();
const demo = {
  config: {
    side: 'right', accent: '#ff9f0a', hoverOpen: 0,
    modules: [
      { id: 'apps', type: 'shortcuts', title: 'Apps', color: '#ff9f0a', panel: false, items: [
        { name: 'Outlook', subtitle: 'Mail und Kalender', icon: 'mail', process: 'outlook.exe' },
        { name: 'Chrome', subtitle: 'Browser', icon: chrome, process: 'chrome.exe' },
        { name: 'Claude', subtitle: 'claude.ai', icon: 'spark' },
        { name: 'VS Code', subtitle: 'Editor', icon: 'code', process: 'code.exe' },
      ] },
      { id: 'claude', type: 'list', title: 'Claude · Sessions', color: '#64d2ff', icon: 'spark', rail: false },
      { id: 'system', type: 'charts', title: 'System', color: '#30d158', charts: [
        { label: 'CPU', kind: 'bars', rail: 'ring' },
        { label: 'Arbeitsspeicher', kind: 'meter', rail: 'ring', color: '#bf5af2' },
        { label: 'Laufwerk C:', kind: 'meter', rail: 'none', color: '#64d2ff' },
      ] },
    ],
  },
  list: { id: 'claude', items: [
    { title: 'Checkout-Flow refactoren', subtitle: 'Arbeitet …', state: 'running', time: now },
    { title: 'Release Notes 2.4', subtitle: 'Wartet auf dich', state: 'waiting', time: now - 180e3 },
    { title: 'Datenimport prüfen', subtitle: 'Ruht', state: 'done', time: now - 7200e3 },
  ] },
  running: ['outlook.exe', 'chrome.exe', 'code.exe'],
};

const page = () => `<!DOCTYPE html><html lang="de"><head><meta charset="utf-8"><style>${read('renderer/style.css')}
html{background:${wall}} *,*::before,*::after{transition:none!important}</style></head><body>${read('renderer/index.html').match(/<body[^>]*>([\s\S]*?)<script/)[1]}
<script>window.orbit={h:{},on(c,f){this.h[c]=f},send(){}};</script>
<script>${read('renderer/app.js')}</script>
<script>const O=window.orbit.h, D=${JSON.stringify(demo)};
O.config(D.config); O.list(D.list); O.running(D.running);
const cpu=[22,30,26,41,35,28,47,52,38,33,45,61,48,39,44,57,50,42,36,49,63,46];
cpu.forEach((v,i)=>O.metrics({'system:0':{value:v,text:v+' %'},'system:1':{value:58,text:'18.6 / 32 GB'},'system:2':{value:64,text:'171 GB frei'}}));
</script></body></html>`;

const strip = (shots) => `<!DOCTYPE html><html><head><meta charset="utf-8"><style>
html,body{margin:0;background:${wall};font:600 15px "Segoe UI Variable Display","Segoe UI",sans-serif;color:#f5f5f7}
body{display:flex;gap:28px;padding:28px 36px 24px;justify-content:center}
figure{margin:0;display:flex;flex-direction:column;align-items:center;gap:14px}
img{width:${W / 2}px;height:${H}px;display:block;border-radius:18px;box-shadow:0 0 0 1px #ffffff14}
figcaption span{display:block;font-weight:400;font-size:13px;color:#a1a1aa;margin-top:3px;text-align:center}
</style></head><body>${shots.map(([src, a, b]) => `<figure><img src="${src}"><figcaption>${a}<span>${b}</span></figcaption></figure>`).join('')}</body></html>`;

// Captures go through the DevTools protocol: it emulates any viewport at 2x, independent of the screen size.
app.whenReady().then(async () => {
  // shown but parked off-screen: a hidden window produces no frames to capture
  const win = new BrowserWindow({ x: -4000, y: -4000, width: 400, height: 300, frame: false, skipTaskbar: true, focusable: false, webPreferences: { backgroundThrottling: false } });
  const dbg = win.webContents.debugger;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let vw, vh;
  const load = async (html, w, h) => {
    vw = w; vh = h;
    const tmp = path.join(app.getPath('temp'), 'orbit-screens.html');
    fs.writeFileSync(tmp, html);
    await win.loadFile(tmp);
    win.webContents.setZoomFactor(1);   // Electron remembers zoom per origin; never inherit one
    if (!dbg.isAttached()) dbg.attach('1.3');
    await dbg.sendCommand('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: Z, mobile: false });
    await wait(800);
  };
  const grab = async () => {
    const img = nativeImage.createFromBuffer(Buffer.from((await dbg.sendCommand('Page.captureScreenshot', {
      format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width: vw, height: vh, scale: 1 },
    })).data, 'base64'));
    // the display's own scaling multiplies in: bring every capture back to exactly Z
    return img.getSize().width === vw * Z ? img : img.resize({ width: vw * Z, height: vh * Z, quality: 'best' });
  };
  const shot = async (state) => {
    await win.webContents.executeJavaScript(`setState(${JSON.stringify(state)})`);
    await wait(400);
    return grab();
  };
  const out = (name, img) => fs.writeFileSync(path.join(root, 'docs', name), img.toPNG());
  fs.mkdirSync(path.join(root, 'docs'), { recursive: true });

  await load(page(), W, H);
  const half = { x: (W / 2) * Z, y: 0, width: (W / 2) * Z, height: H * Z };
  const idle = (await shot('idle')).crop(half);
  const rail = (await shot('rail')).crop(half);
  const open = (await shot('open')).crop(half);
  out('panel.png', open);

  const url = (img) => `data:image/png;base64,${img.toPNG().toString('base64')}`;
  await load(strip([
    [url(idle), '1 · Idle', 'just the logo on the screen edge'],
    [url(rail), '2 · Hover', 'the rail: apps and live status'],
    [url(open), '3 · Click', 'the panel: sessions and charts'],
  ]), 3 * (W / 2) + 2 * 28 + 72, H + 100);
  out('states.png', (await grab()).resize({ width: 1600, quality: 'best' }));
  app.quit();
});
