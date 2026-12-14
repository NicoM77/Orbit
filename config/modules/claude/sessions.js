// Shows the most recent local Claude Code sessions (~/.claude/projects/*/*.jsonl).
// Reads only file stats and the last 64 KB of each file, so it stays cheap.
const fs = require('fs/promises');
const path = require('path');
const os = require('os');

const ROOT = path.join(os.homedir(), '.claude', 'projects');
const DAY = 24 * 3600e3;

async function tail(file, size, bytes = 65536) {
  const fh = await fs.open(file, 'r');
  try {
    const start = Math.max(0, size - bytes);
    const buf = Buffer.alloc(size - start);
    await fh.read(buf, 0, buf.length, start);
    return buf.toString('utf8');
  } finally {
    await fh.close();
  }
}

async function recent() {
  const out = [];
  for (const dir of await fs.readdir(ROOT).catch(() => [])) {
    for (const f of await fs.readdir(path.join(ROOT, dir)).catch(() => [])) {
      if (!f.endsWith('.jsonl')) continue;
      const p = path.join(ROOT, dir, f);
      const s = await fs.stat(p).catch(() => null);
      if (s && Date.now() - s.mtimeMs < DAY) out.push({ p, s });
    }
  }
  return out.sort((a, b) => b.s.mtimeMs - a.s.mtimeMs);
}

module.exports = async ({ module }) => {
  const files = (await recent()).slice(0, module.max || 4);
  return Promise.all(files.map(async ({ p, s }) => {
    const lines = (await tail(p, s.size)).split('\n');
    let title, cwd, role, stop;
    for (let i = lines.length - 1; i >= 0 && !(title && cwd && role); i--) {
      let o;
      try { o = JSON.parse(lines[i]); } catch { continue; }
      if (!title && /title|summary/.test(o.type)) title = o.customTitle || o.aiTitle || o.title || o.summary;
      if (!cwd && o.cwd) cwd = o.cwd;
      if (!role && (o.type === 'assistant' || o.type === 'user')) { role = o.type; stop = o.message?.stop_reason; }
    }
    const age = Date.now() - s.mtimeMs;
    const busy = age < 20e3 || (age < 120e3 && (role === 'user' || stop === 'tool_use'));
    const state = busy ? 'running' : role === 'assistant' && stop === 'end_turn' && age < 3600e3 ? 'waiting' : 'done';
    return {
      title: title || path.basename(cwd || path.dirname(p)),
      subtitle: { running: 'Arbeitet …', waiting: 'Wartet auf dich', done: 'Ruht' }[state],
      state,
      time: s.mtimeMs,
      target: `claude://resume?session=${path.basename(p, '.jsonl')}`, // opens the chat in the Claude app
    };
  }));
};
