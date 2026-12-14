// Renders the Halbschatten logo to build/icon.png (app/installer) and build/tray.png.
// Run once with: npm run icons
const { app, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const logo = (moon) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" width="100%" height="100%">
  <defs>
    <mask id="g" maskUnits="userSpaceOnUse" x="-10" y="-10" width="48" height="48">
      <rect x="-10" y="-10" width="48" height="48" fill="#fff"/>
      <path d="M26.5 14A12.5 3 0 0 1 1.5 14" fill="none" stroke="#000" stroke-width="3.4" stroke-linecap="round"/>
    </mask>
  </defs>
  <g transform="rotate(-20 14 14)">
    <path d="M1.5 14A12.5 3 0 0 1 26.5 14" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>
    <g mask="url(#g)"><circle cx="14" cy="14" r="7" fill="#4a4a4e"/><path d="M17.5 7.94A7 7 0 0 0 10.5 20.06Z" fill="#fff"/></g>
    <path d="M26.5 14A12.5 3 0 0 1 1.5 14" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="${moon[0]}" cy="${moon[1]}" r="2.2" fill="#ff9f0a"/>
  </g>
</svg>`;

const page = (size, pad, radius) => `<!DOCTYPE html><style>html,body{margin:0;background:transparent}
div{width:${size}px;height:${size}px;box-sizing:border-box;padding:${pad}px;background:#000;border-radius:${radius}px}</style>
<div>${logo([5.2, 16.2])}</div>`;

app.whenReady().then(async () => {
  const jobs = [['icon.png', 256, 34, 56], ['tray.png', 32, 2, 8]];
  // one image per run (a second offscreen window fails to load); pass "tray" to render the tray icon
  for (const [file, size, pad, radius] of jobs.filter((j) => j[0].startsWith(process.argv.includes('tray') ? 'tray' : 'icon'))) {
    const win = new BrowserWindow({ width: size, height: size, show: false, frame: false, transparent: true, useContentSize: true, webPreferences: { offscreen: true } });
    let frame;
    win.webContents.on('paint', (_e, _dirty, image) => { frame = image; });
    const tmp = path.join(app.getPath('temp'), `orbit-${file}.html`);
    fs.writeFileSync(tmp, page(size, pad, radius));
    await win.loadFile(tmp);
    await new Promise((r) => setTimeout(r, 600));
    const img = frame.resize({ width: size, height: size, quality: 'best' });
    fs.writeFileSync(path.join(__dirname, '..', 'build', file), img.toPNG());
    win.destroy();
  }
  app.quit();
});
