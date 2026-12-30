// Turns the folders in this repository into the library Moss & Moon reads.
// Runs by itself on GitHub after every change. If something is wrong it stops
// here, says why, and the last good library stays live.
import fs from 'node:fs';
import path from 'node:path';

const OUT = '_site';
const problems = [];
const slug = (s) => s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const words = (s) => { const t = s.replace(/[-_\s]+/g, ' ').trim(); return t.charAt(0).toUpperCase() + t.slice(1); };
const visible = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir, { withFileTypes: true }) : [])
  .filter((e) => !/^[._]/.test(e.name)).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }));
const taken = new Map();

function publish(from, to) {
  if (taken.has(to)) return problems.push(`"${from}" and "${taken.get(to)}" have the same name. Rename the newer one.`);
  taken.set(to, from);
  fs.mkdirSync(path.dirname(path.join(OUT, to)), { recursive: true });
  fs.copyFileSync(from, path.join(OUT, to));
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT);

// retired.txt: one sticker per line, as folder/file-name.ext. Hidden from the tray.
const retired = new Set((fs.existsSync('retired.txt') ? fs.readFileSync('retired.txt', 'utf8') : '')
  .split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
  .map((l) => l.split('/').map((p) => { const e = path.extname(p); return slug(path.basename(p, e)) + e.toLowerCase(); }).join('/')));

const groups = [], stickers = [];
for (const folder of visible('stickers').filter((e) => e.isDirectory())) {
  const group = slug(folder.name);
  if (!group) { problems.push(`The folder "stickers/${folder.name}" needs letters or numbers in its name.`); continue; }
  let any = false;
  for (const file of visible(path.join('stickers', folder.name)).filter((e) => e.isFile() && !/\.(txt|md)$/i.test(e.name))) {
    const from = path.join('stickers', folder.name, file.name);
    const ext = path.extname(file.name).toLowerCase();
    const pixelArt = /[ ._-]pixel$/i.test(path.basename(file.name, path.extname(file.name)));
    const name = path.basename(file.name, path.extname(file.name)).replace(/[ ._-]pixel$/i, '');
    if (!['.svg', '.png', '.webp'].includes(ext)) { problems.push(`"${from}" should be a PNG, SVG or WebP image.`); continue; }
    if (!slug(name)) { problems.push(`"${from}" needs letters or numbers in its name.`); continue; }
    if (fs.statSync(from).size > 1_000_000) { problems.push(`"${from}" is over 1 MB. Save a smaller copy; 600 pixels wide is plenty.`); continue; }
    if (ext === '.svg' && /<script|<foreignObject|\son\w+\s*=|javascript:/i.test(fs.readFileSync(from, 'utf8'))) { problems.push(`"${from}" contains code, not only a drawing. Export it again as a plain SVG or a PNG.`); continue; }
    const id = `${group}/${slug(name)}${ext}`;
    publish(from, `stickers/${id}`);
    if (retired.has(id)) continue;
    any = true;
    stickers.push({ file: id, label: words(name), pixelArt });
  }
  if (any) groups.push({ id: group, label: words(folder.name) });
}

const THEMES = { 'story & field': 'folklore', 'craft & glass': 'craft', 'post & kitchen': 'post-kitchen' };
const kits = [];
for (const folder of visible('kits').filter((e) => e.isDirectory())) {
  const dir = path.join('kits', folder.name), id = slug(folder.name), files = visible(dir).filter((e) => e.isFile()).map((e) => e.name);
  const find = (re) => files.find((f) => re.test(f));
  const cover = find(/^cover\.(png|jpe?g|webp)$/i), digital = find(/^digital\.pdf$/i), print = find(/^print\.pdf$/i), info = find(/^details\.txt$/i);
  const details = {};
  if (info) {
    let last = '';
    for (const line of fs.readFileSync(path.join(dir, info), 'utf8').split(/\r?\n/)) {
      if (line.trim().startsWith('#')) continue;
      const m = line.match(/^(Title|Tagline|Description|Highlight|Pages|Theme|Colors|Layout|Border|Archived)\s*:\s*(.*)$/i);
      if (m) details[(last = m[1].toLowerCase())] = m[2].trim();
      else if (last && line.trim()) details[last] += ` ${line.trim()}`;
    }
    if (/^(true|yes|1)$/i.test(details.archived || '')) continue;
  }
  const missing = [!cover && 'cover.png', !(digital || print) && 'digital.pdf or print.pdf', !info && 'details.txt'].filter(Boolean);
  if (missing.length) { problems.push(`The kit "${folder.name}" is missing ${missing.join(' and ')}.`); continue; }
  if (!details.title) { problems.push(`The kit "${folder.name}" needs a "Title:" line in details.txt.`); continue; }
  const put = (file) => { if (!file) return undefined; const to = `kits/${id}/${file.toLowerCase()}`; publish(path.join(dir, file), to); return to; };
  const theme = details.theme || '';
  kits.push({
    id, title: details.title, tagline: details.tagline, description: details.description, highlight: details.highlight,
    pages: parseInt(details.pages, 10) || undefined, theme: THEMES[theme.toLowerCase()] || theme || undefined,
    colors: (details.colors || '').match(/#[0-9a-f]{6}\b/gi) || undefined,
    layout: details.layout ? slug(details.layout) : undefined, border: details.border ? slug(details.border) : undefined,
    cover: put(cover), digital: put(digital), print: put(print),
  });
}

// Optional overrides.json + overrides/kits/<id>/ replacement assets for built-in kits & stickers.
const overrides = { hiddenKits: [], hiddenStickers: [], kitOrder: [], kitOverrides: {}, stickerOverrides: {} };
if (fs.existsSync('overrides.json')) {
  try {
    const raw = JSON.parse(fs.readFileSync('overrides.json', 'utf8'));
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      problems.push('overrides.json must be a JSON object.');
    } else {
      const strList = (val) => (Array.isArray(val) ? val.filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim()) : []);
      overrides.hiddenKits = strList(raw.hiddenKits);
      overrides.hiddenStickers = strList(raw.hiddenStickers);
      overrides.kitOrder = strList(raw.kitOrder);
      if (raw.kitOverrides && typeof raw.kitOverrides === 'object' && !Array.isArray(raw.kitOverrides)) {
        for (const [k, v] of Object.entries(raw.kitOverrides)) {
          if (k.trim() && v && typeof v === 'object' && !Array.isArray(v)) overrides.kitOverrides[k.trim()] = v;
        }
      }
      if (raw.stickerOverrides && typeof raw.stickerOverrides === 'object' && !Array.isArray(raw.stickerOverrides)) {
        for (const [k, v] of Object.entries(raw.stickerOverrides)) {
          if (k.trim() && v && typeof v === 'object' && !Array.isArray(v)) overrides.stickerOverrides[k.trim()] = v;
        }
      }
    }
  } catch (err) {
    problems.push(`overrides.json could not be read: ${err instanceof Error ? err.message : String(err)}`);
  }
}
for (const folder of visible(path.join('overrides', 'kits')).filter((e) => e.isDirectory())) {
  const dir = path.join('overrides', 'kits', folder.name);
  for (const file of visible(dir).filter((e) => e.isFile())) {
    const ext = path.extname(file.name).toLowerCase();
    if (!['.png', '.jpg', '.jpeg', '.webp', '.pdf'].includes(ext)) continue;
    publish(path.join(dir, file.name), `overrides/kits/${folder.name}/${file.name.toLowerCase()}`);
  }
}

// Saved pages find a sticker by its file name, so a live one must not vanish.
if (process.env.LIVE_LIBRARY) {
  try {
    const live = await fetch(process.env.LIVE_LIBRARY, { cache: 'no-store' });
    for (const { file } of live.ok ? (await live.json()).stickers : [])
      if (!taken.has(`stickers/${file}`))
        problems.push(`The sticker "${file}" was renamed or deleted, but people's saved pages may still use it. Put it back. To hide it from the tray instead, keep the file and add its name to retired.txt.`);
  } catch { console.log('No earlier library to compare with, which is normal the first time.'); }
}

if (problems.length) {
  console.error(`Nothing was published. Please fix:\n\n${problems.map((p) => `  - ${p}`).join('\n')}\n`);
  if (process.env.GITHUB_ACTIONS) for (const p of problems) console.log(`::error::${p}`);
  process.exit(1);
}
fs.writeFileSync(path.join(OUT, 'library.json'), JSON.stringify({ groups, stickers, kits, overrides }, null, 2));
console.log(`Ready: ${stickers.length} stickers in ${groups.length} groups, and ${kits.length} planner kits.`);
