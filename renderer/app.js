'use strict';
const $ = (s) => document.querySelector(s);
const bar = $('#orbit');
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/* built-in glyphs; modules may use these names as "icon" */
const GLYPH = {
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  spark: '<path d="M12 3.5v17M3.5 12h17M6 6l12 12M18 6 6 18"/>',
  code: '<path d="m8.5 8-4 4 4 4M15.5 8l4 4-4 4M13.5 5.5l-3 13"/>',
  terminal: '<rect x="3" y="4.5" width="18" height="15" rx="2"/><path d="m7 9.5 3 2.5-3 2.5M12.5 15H17"/>',
  chat: '<path d="M4.5 5.5h15v10h-9l-6 4z"/>',
  folder: '<path d="M3 7.5a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v7.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  cpu: '<rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M10 3.5V7M14 3.5V7M10 17v3.5M14 17v3.5M3.5 10H7M3.5 14H7M17 10h3.5M17 14h3.5"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  gear: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v3M12 18.2v3M2.8 12h3M18.2 12h3M5.5 5.5l2.1 2.1M16.4 16.4l2.1 2.1M5.5 18.5l2.1-2.1M16.4 7.6l2.1-2.1"/>',
  pin: '<path d="M9 4h6l-1 6 3 3H7l3-3zM12 13v7"/>',
};
const svg = (name) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${GLYPH[name] || GLYPH.file}</svg>`;
const iconHTML = (icon, name) =>
  icon?.startsWith('data:') ? `<img src="${icon}" alt="">`
  : GLYPH[icon] ? svg(icon)
  : `<b>${esc((name || '?')[0].toUpperCase())}</b>`;

let cfg = null;
let state = 'idle';
let pinned = false;
let leaveTimer;
const hist = {};                     // chart key -> recent values
const last = {};                     // chart key -> last {value,text}

/* ---------- building: the panel (big sidebar) and the rail (mini sidebar) are separate columns ---------- */
let rowIndex = 0;
const prow = (html, { cls = '', attrs = '', tag = 'div' } = {}) =>
  `<${tag} class="prow ${cls}" style="--i:${rowIndex++}" ${attrs}>${html}</${tag}>`;
const rcell = (html, { cls = '', attrs = '', tag = 'div' } = {}) => `<${tag} class="rcell ${cls}" ${attrs}>${html}</${tag}>`;
const head = (title, count) => prow(`<span class="head">${esc(title)}${count != null ? `<span class="num">${count}</span>` : ''}</span>`, { cls: 'prow--head' });
const runDot = (it) => (it.process ? `<i class="run" hidden data-proc="${esc(it.process.toLowerCase())}"></i>` : '');

function ring(value, color, { text = true } = {}) {
  const len = Math.max(0, Math.min(100, value)) * 1.005;
  return `<svg class="ring" viewBox="0 0 42 42"><circle class="trk" cx="21" cy="21" r="16"/>`
    + `<circle class="arc" cx="21" cy="21" r="16" stroke="${color}" stroke-dasharray="${len.toFixed(1)} 101" transform="rotate(-90 21 21)"/>`
    + (text ? `<text x="21" y="25" text-anchor="middle">${Math.round(value)}</text>` : '') + '</svg>';
}

const ago = (t) => {
  if (typeof t !== 'number') return esc(t ?? '');
  const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'jetzt' : m < 60 ? `${m} Min.` : `${Math.round(m / 60)} Std.`;
};

/* ---------- module renderers: PANEL for the big sidebar, RAIL for the mini sidebar ---------- */
const PANEL = {
  shortcuts: (m) => head(m.title, m.items?.length) + (m.items || []).map((it, i) => prow(
    `<span class="glyph glyph--sm">${iconHTML(it.icon, it.name)}${runDot(it)}</span>`
    + `<span class="stack"><span class="title">${esc(it.name)}</span>${it.subtitle ? `<span class="meta">${esc(it.subtitle)}</span>` : ''}</span>`,
    { tag: 'button', attrs: `data-m="${esc(m.id)}" data-i="${i}" data-name="${esc(it.name.toLowerCase())}"` },
  )).join(''),

  list: (m) => head(m.title) + `<div class="list" data-list="${esc(m.id)}"></div>`,

  charts: (m) => head(m.title) + (m.charts || []).map((c, i) => prow(
    `<span class="metric${c.kind === 'value' ? ' metric--big' : ''}"><span class="metric__top"><span class="title">${esc(c.label)}</span><span class="num" data-text></span></span><span data-viz></span></span>`,
    { cls: c.kind === 'bars' || c.kind === 'line' ? 'prow--tall' : 'prow--item', attrs: `data-chart="${esc(m.id)}:${i}"` },
  )).join(''),
};

const RAIL = {
  shortcuts: (m) => rcell('', { cls: 'rcell--head' }) + (m.items || []).map((it, i) => rcell(
    `<span class="glyph">${iconHTML(it.icon, it.name)}${runDot(it)}</span>`,
    { tag: 'button', attrs: `data-m="${esc(m.id)}" data-i="${i}" aria-label="${esc(it.name)}" title="${esc(it.name)}"` },
  )).join(''),

  // one icon for the whole list: badge for waiting rows, pulsing dot while one runs
  list: (m) => (m.icon ? rcell(`<span class="glyph" data-sum="${esc(m.id)}">${iconHTML(m.icon, m.title)}<i class="badge" hidden></i><i class="run run--live" hidden></i></span>`, { attrs: `title="${esc(m.title)}"` }) : ''),

  charts: (m) => {
    const cells = (m.charts || []).map((c, i) => (c.rail === 'none' ? '' : rcell(`<span data-rchart="${esc(m.id)}:${i}"></span>`, { attrs: `title="${esc(c.label)}"` }))).join('');
    return cells && rcell('', { cls: 'rcell--head' }) + cells;
  },
};

function renderList(id, items) {
  const box = document.querySelector(`[data-list="${CSS.escape(id)}"]`);
  const m = cfg.modules.find((x) => x.id === id);
  if (box) {
    rowIndex = 12;
    box.innerHTML = items.length ? items.map((it, i) => prow(
      `<span class="stack"><span class="title"><i class="sdot state--${esc(it.state || 'done')}"></i>${esc(it.title)}</span><span class="meta state--${esc(it.state)}">${esc(it.subtitle)}</span></span><span class="right num">${ago(it.time)}</span>`,
      { tag: 'button', cls: 'prow--item', attrs: `data-m="${esc(id)}" data-i="${i}" data-name="${esc(String(it.title).toLowerCase())}"` },
    )).join('') : prow(`<span class="meta">${esc(m?.empty || 'Nichts aktiv')}</span>`);
    filter($('#q')?.value || '');      // keep an active search applied to the refreshed rows
  }
  const sum = document.querySelector(`[data-sum="${CSS.escape(id)}"]`);
  if (sum) {
    const waiting = items.filter((it) => it.state === 'waiting' || it.state === 'error').length;
    sum.querySelector('.badge').hidden = !waiting;
    sum.querySelector('.badge').textContent = waiting;
    sum.querySelector('.run').hidden = !items.some((it) => it.state === 'running');
  }
}

/* chart kinds: bars, line, meter, ring, value */
const VIZ = {
  bars(h, color) {
    const n = 22, s = h.slice(-n), w = 250 / n;
    return `<svg class="chart" viewBox="0 0 250 52" preserveAspectRatio="none">${s.map((v, i) => {
      const y = Math.max(3, (v / 100) * 52);
      return `<rect x="${i * w + 2}" y="${52 - y}" width="${w - 4}" height="${y}" rx="3" fill="${color}" opacity="${i === s.length - 1 ? 1 : 0.35}"/>`;
    }).join('')}</svg>`;
  },
  line(h, color) {
    if (h.length < 2) return '';
    const pts = h.map((v, i) => `${((i / (h.length - 1)) * 250).toFixed(1)},${(50 - (v / 100) * 48).toFixed(1)}`).join(' ');
    return `<svg class="chart" viewBox="0 0 250 52" preserveAspectRatio="none"><polygon points="0,52 ${pts} 250,52" fill="${color}" opacity=".15"/>`
      + `<polyline points="${pts}" fill="none" stroke="${color}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
  },
  meter: (h, color) => `<div class="meter"><i style="width:${h.at(-1) ?? 0}%;background:${color}"></i></div>`,
  ring: (h, color) => ring(h.at(-1) ?? 0, color),
  value: () => '',
};

function drawChart(key) {
  const v = last[key];
  if (!v) return;
  const [id, i] = key.split(':');
  const m = cfg.modules.find((x) => x.id === id);
  const c = m?.charts?.[i];
  if (!c) return;
  const color = c.color || m.color || 'var(--accent)';
  const el = document.querySelector(`[data-chart="${CSS.escape(key)}"]`);
  if (el) {
    el.querySelector('[data-text]').textContent = v.text ?? Math.round(v.value);
    el.querySelector('[data-viz]').innerHTML = (VIZ[c.kind] || VIZ.meter)(hist[key], color);
  }
  const r = document.querySelector(`[data-rchart="${CSS.escape(key)}"]`);
  if (r) r.innerHTML = c.rail === 'value' ? `<span class="num">${Math.round(v.value)}</span>` : ring(v.value, color);
}

/* "rail": false keeps a module out of the mini sidebar, "panel": false out of the big one
   (shortcuts then still show up in the panel as search hits) */
function render() {
  rowIndex = 0;
  document.body.dataset.side = cfg.side;
  document.documentElement.style.setProperty('--accent', cfg.accent);
  const top = prow('<span class="brand"><b>Orbit</b><span id="clock"></span></span>', { cls: 'prow--brand' })
    + prow(`<label class="search">${svg('search')}<input id="q" placeholder="Suchen und Enter" spellcheck="false"></label>`);
  let hits = '', mods = '';
  let rail = rcell(`<span class="glyph">${svg('search')}</span>`, { attrs: 'title="Suchen"' });
  for (const m of cfg.modules) {
    if (!PANEL[m.type]) continue;
    const tint = `style="--tint:${esc(m.color || 'var(--accent)')}"`;
    if (m.panel !== false) mods += `<section class="mod" ${tint}>${PANEL[m.type](m)}</section>`;
    else if (m.type === 'shortcuts') hits += `<section class="mod mod--hits" ${tint} hidden>${PANEL.shortcuts(m)}</section>`;
    const cells = m.rail !== false && RAIL[m.type](m);
    if (cells) rail += `<div class="rgroup" ${tint}>${cells}</div>`;
  }
  $('#ptop').innerHTML = top;
  $('#scroll').innerHTML = hits + mods;
  $('#rail').innerHTML = rail;
  $('#foot').innerHTML = prow(
    `<span class="foot-note">Orbit</span><span style="margin-left:auto;display:flex;gap:2px;padding-right:8px"><button class="iconbtn" id="pin" aria-label="Offen halten" aria-pressed="${pinned}">${svg('pin')}</button></span>`,
    { cls: 'prow--foot' },
  );
  $('#railfoot').innerHTML = rcell(`<button class="iconbtn" id="settings" aria-label="Konfig-Ordner öffnen">${svg('gear')}</button>`, { cls: 'rcell--foot' });
  Object.keys(last).forEach(drawChart);
  clock();
  spread();
}

/* rail cells fade in from the middle outwards as the bar grows */
function spread() {
  const box = $('.orbit__inner').getBoundingClientRect(), mid = box.top + box.height / 2;
  document.querySelectorAll('.rcell').forEach((r) => {
    const b = r.getBoundingClientRect();
    r.style.setProperty('--d', Math.min(1, Math.abs(b.top + b.height / 2 - mid) / (box.height / 2)).toFixed(3));
  });
}

function clock() {
  const el = $('#clock');
  if (el) el.textContent = new Date().toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });
}

/* ---------- states: idle → rail (hover) → open (click, or after hovering hoverOpen ms) ---------- */
let dwellTimer;
function setState(s) {
  clearTimeout(leaveTimer);
  clearTimeout(dwellTimer);
  if (s === 'rail' && cfg?.hoverOpen > 0) dwellTimer = setTimeout(() => setState('open'), cfg.hoverOpen);
  if (s === state) return;
  state = s;
  bar.classList.toggle('is-rail', s === 'rail');
  bar.classList.toggle('is-open', s === 'open');
  window.orbit.send('state', s);
  if (s !== 'idle') { Object.keys(last).forEach(drawChart); clock(); }
  if (s === 'idle') { const q = $('#q'); if (q && q.value) { q.value = ''; filter(''); } }
}

bar.addEventListener('mouseenter', () => {
  window.orbit.send('mouse', false);
  clearTimeout(leaveTimer);
  if (state === 'idle') setState('rail');
});
bar.addEventListener('mouseleave', () => {
  window.orbit.send('mouse', true);
  clearTimeout(dwellTimer);
  if (pinned) return;
  leaveTimer = setTimeout(() => setState('idle'), state === 'open' ? 500 : 250);
});

bar.addEventListener('click', (e) => {
  // a click on an icon or row launches it; anywhere else opens the panel
  if (state !== 'idle') {
    const t = e.target.closest('[data-m]');
    if (t) return go(t);
    if (e.target.closest('#settings')) return window.orbit.send('openConfig');
  }
  if (state !== 'open') { e.preventDefault(); e.stopPropagation(); setState('open'); $('#q')?.focus(); return; }
  if (e.target.closest('#pin')) { pinned = !pinned; e.target.closest('#pin').setAttribute('aria-pressed', pinned); }
}, true);

function go(el) {
  window.orbit.send('launch', { module: el.dataset.m, index: Number(el.dataset.i) });
  if (!pinned) setState('idle');
}

/* search: filters shortcuts and list items, Enter launches the first hit */
function filter(q) {
  q = q.trim().toLowerCase();
  document.querySelectorAll('#scroll [data-name]').forEach((r) => { r.hidden = q && !r.dataset.name.includes(q); });
  // while searching, cards without a hit fold away (charts stay); search-only apps show up only as hits
  document.querySelectorAll('#scroll .mod').forEach((s) => {
    const searchable = s.querySelector('[data-name], [data-list]');
    if (!searchable) return;
    const hit = !!s.querySelector('[data-name]:not([hidden])');
    s.hidden = s.classList.contains('mod--hits') ? !q || !hit : !!q && !hit;
  });
}
document.addEventListener('input', (e) => { if (e.target.id === 'q') filter(e.target.value); });
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { if (!pinned) setState('idle'); return; }
  if (e.key === 'Enter' && e.target.id === 'q') {
    const hit = [...document.querySelectorAll('#scroll [data-m]')].find((r) => !r.closest('[hidden]'));
    if (hit) go(hit);
  }
});

/* ---------- moon on the logo: moves along the ring at ~20 fps, hidden behind the planet ---------- */
(function moon() {
  const moons = document.querySelectorAll('.logo .moon');
  const place = (a) => moons.forEach((m) => { m.setAttribute('cx', (14 + 12.5 * Math.cos(a)).toFixed(2)); m.setAttribute('cy', (14 + 3 * Math.sin(a)).toFixed(2)); });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return place(Math.PI * 0.75);
  const t0 = performance.now();
  setInterval(() => place(Math.PI + ((performance.now() - t0) / 9000) * 2 * Math.PI), 50);
})();

/* ---------- IPC from main ---------- */
function applyMargins(g) {
  if (!g) return;
  for (const k of ['top', 'bottom', 'edge']) document.documentElement.style.setProperty(`--${k}`, `${g[k]}px`);
}
window.orbit.on('config', (c) => { cfg = c; applyMargins(c.margins); render(); });
window.orbit.on('margins', (g) => { applyMargins(g); spread(); });
window.orbit.on('metrics', (data) => {
  for (const [k, v] of Object.entries(data)) {
    if (!v) continue;
    last[k] = v;
    (hist[k] ||= []).push(v.value);
    if (hist[k].length > 44) hist[k].shift();
    if (state !== 'idle') drawChart(k);
  }
  if (state !== 'idle') clock();
});
window.orbit.on('list', ({ id, items }) => renderList(id, items));
window.orbit.on('running', (names) => {
  const set = new Set(names);
  document.querySelectorAll('[data-proc]').forEach((el) => { el.hidden = !set.has(el.dataset.proc); });
});
window.orbit.on('blur', () => { if (!pinned) setState('idle'); });
window.orbit.on('toggle', () => {
  if (state === 'open') return setState('idle');
  setState('open');
  $('#q')?.focus();
});
addEventListener('resize', spread);
