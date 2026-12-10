// Builds Driftboard "present" files for Figma Slides decks from structure JSON
// (extracted with slides-extract2.js via the Figma plugin API) plus images
// downloaded at full resolution from the Figma REST API.
// Usage: node slides-build.mjs <workDir> <slidesDir> [--only key1,key2]
// workDir holds figma-token.txt (never printed) and figma-inventory.csv.
// Output: $DRIFT_OUT (or <workDir>/Driftboard boards)/<Project>/<Deck> [key6].driftboard.json + assets/
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const WORK = process.argv[2];
const SLIDES = process.argv[3];
if (!WORK || !SLIDES) { console.error('usage: node slides-build.mjs <workDir> <slidesDir> [--only k1,k2]'); process.exit(1); }
const args = process.argv.slice(4);
const ONLY = (() => { const i = args.indexOf('--only'); return i >= 0 ? new Set(args[i + 1].split(',')) : null; })();
const TOKEN = fs.readFileSync(path.join(WORK, 'figma-token.txt'), 'utf8').trim();
const OUT = process.env.DRIFT_OUT || path.join(WORK, 'Driftboard boards');
const LOG = fs.createWriteStream(path.join(WORK, 'slides-log.txt'), { flags: 'a' });
const log = (...a) => { const s = a.join(' '); console.log(s); LOG.write(s + '\n'); };

function parseCsv(t) {
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur.replace(/\r$/, '')); rows.push(row); row = []; cur = ''; }
    else cur += c;
  }
  if (cur || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
const inv = parseCsv(fs.readFileSync(path.join(WORK, 'figma-inventory.csv'), 'utf8')).slice(1).filter(r => r.length >= 5)
  .map(([project, name, type, edited, link]) => ({ project, name, type, edited, key: link.split('/').pop(), link }));

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(p, tries = 6) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch('https://api.figma.com' + p, { headers: { 'X-Figma-Token': TOKEN } });
    if (r.ok) return r.json();
    if (r.status === 429 || r.status >= 500) {
      const ra = +(r.headers.get('retry-after') || 0);
      const wait = Math.min(Math.max(ra * 1000, 15000 * (i + 1)), 600000);
      log(`  ${r.status} on ${p.split('?')[0]}, waiting ${Math.round(wait / 1000)}s`); await sleep(wait); continue;
    }
    throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`);
  }
  throw new Error('gave up after retries: ' + p);
}
async function fetchBytes(url) {
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(url); if (r.ok) return { buf: Buffer.from(await r.arrayBuffer()), mime: r.headers.get('content-type') || '' }; } catch { }
    await sleep(2000 * (i + 1));
  }
  return null;
}
function sniff(buf, mime) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return 'image/png';
  if (buf[0] === 0xff && buf[1] === 0xd8) return 'image/jpeg';
  if (buf.slice(0, 3).toString() === 'GIF') return 'image/gif';
  if (buf.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  if (/svg/.test(mime) || buf.slice(0, 200).toString().includes('<svg')) return 'image/svg+xml';
  return mime || 'application/octet-stream';
}
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg' };
function saveAsset(dir, got) { // original bytes, never resized
  const mime = sniff(got.buf, got.mime); const ext = EXT[mime] || 'bin';
  const name = crypto.createHash('sha1').update(got.buf).digest('hex') + '.' + ext;
  const adir = path.join(dir, 'assets'); fs.mkdirSync(adir, { recursive: true });
  const fp = path.join(adir, name); if (!fs.existsSync(fp)) fs.writeFileSync(fp, got.buf);
  return 'assets/' + name;
}
// pixel size of png/jpeg/gif/webp
function dims(buf) {
  try {
    if (buf[0] === 0x89 && buf[1] === 0x50) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
    if (buf.slice(0, 3).toString() === 'GIF') return { w: buf.readUInt16LE(6), h: buf.readUInt16LE(8) };
    if (buf.slice(8, 12).toString() === 'WEBP') {
      const t = buf.slice(12, 16).toString();
      if (t === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
      if (t === 'VP8L') { const b = buf.readUInt32LE(21); return { w: 1 + (b & 0x3fff), h: 1 + ((b >> 14) & 0x3fff) }; }
      if (t === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
    }
    if (buf[0] === 0xff && buf[1] === 0xd8) {
      let i = 2;
      while (i < buf.length) {
        if (buf[i] !== 0xff) { i++; continue; }
        const m = buf[i + 1];
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
        i += 2 + buf.readUInt16BE(i + 2);
      }
    }
  } catch { }
  return null;
}
function slug(s) { return (s || 'Untitled').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Untitled'; }
function hashId(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); }
let FONTS = {}; try { FONTS = JSON.parse(fs.readFileSync(path.join(process.argv[3] || 'slides', 'fonts.patch.json'), 'utf8')); } catch { }
// "Family|Style" -> {font, weight, italic}
function fontOf(fs_) {
  const [font, style = 'Regular'] = fs_.split('|'); const st = style.toLowerCase().replace(/[\s_-]/g, '');
  const w = /thin|hairline/.test(st) ? 100 : /(extra|ultra)light/.test(st) ? 200 : /light/.test(st) ? 300 : /medium/.test(st) ? 500 : /(semi|demi)bold/.test(st) ? 600 : /(extra|ultra)bold/.test(st) ? 800 : /black|heavy/.test(st) ? 900 : /bold/.test(st) ? 700 : 400;
  const o = { font, weight: w }; if (/italic|oblique/.test(st)) o.italic = true; return o;
}
function applyFonts(it, spec, fams) {
  const segs = (Array.isArray(spec) ? spec : [[Infinity, spec]]).map(([len, i]) => ({ len, ...fontOf(fams[i]) }));
  const setF = (o, f, base) => { delete o.bold; if (!base || f.font !== base.font) o.font = f.font; else delete o.font; if (!base || f.weight !== base.weight) { if (f.weight !== 400 || base) o.weight = f.weight; } else delete o.weight; if (f.italic) o.italic = true; else if (base && base.italic) o.italic = false; else delete o.italic; };
  // most common font across the text becomes the item's font
  const tally = new Map(); for (const g of segs) { const k = JSON.stringify([g.font, g.weight, !!g.italic]); tally.set(k, (tally.get(k) || 0) + (isFinite(g.len) ? g.len : 1e9)); }
  const [bf, bw, bi] = JSON.parse([...tally.entries()].sort((a, b) => b[1] - a[1])[0][0]); const base = { font: bf, weight: bw, italic: bi };
  delete it.ff; setF(it, base, null); if (!base.italic) delete it.italic;
  if (segs.length === 1) { if (it.runs) for (const r of it.runs) { delete r.bold; delete r.font; delete r.italic; } return; }
  const at = pos => { let a = 0; for (const g of segs) { if (pos < a + g.len) return g; a += g.len; } return segs[segs.length - 1]; };
  let runs = it.runs;
  if (!runs) { runs = []; let a = 0; for (const g of segs) { runs.push({ text: (it.text || '').slice(a, a + g.len) }); a += g.len; } }
  // split runs at font boundaries
  const cuts = []; { let a = 0; for (const g of segs) { a += g.len; cuts.push(a); } }
  const out = []; let pos = 0;
  for (const r of runs) { let t = r.text || ''; while (t.length) { const next = cuts.find(c => c > pos); const n = Math.min(t.length, next ? next - pos : t.length); out.push({ ...r, text: t.slice(0, n), __p: pos }); pos += n; t = t.slice(n); } }
  for (const r of out) { const f = at(r.__p); delete r.__p; setF(r, f, base); }
  it.runs = out.filter(r => r.text.length);
}
let TEXTM = {}; try { TEXTM = JSON.parse(fs.readFileSync(path.join(process.argv[3] || 'slides', 'text.patch.json'), 'utf8')); } catch { }
// [lh, ls, textCase, paragraphSpacing, autoResize, valign] from Figma -> Driftboard 1.7.1 text fields
function applyTextMetrics(it, m) {
  const [lh, ls, tc, ps, ar, va] = m;
  if (lh[0] === 'px') it.lh = lh[1]; else if (lh[0] === '%') it.lhp = lh[1]; else it.lh = 'normal';
  if (ls) it.ls = ls;
  const c = { UPPER: 'upper', LOWER: 'lower', TITLE: 'title' }[tc]; if (c) it.case = c;
  if (ps) it.ps = ps;
  const a = { WIDTH_AND_HEIGHT: 'width', HEIGHT: 'height', NONE: 'none', TRUNCATE: 'none' }[ar]; if (a) it.autosize = a;
  const v = { CENTER: 'middle', BOTTOM: 'bottom' }[va]; if (v) it.valign = v;
}
let DECO = {}; try { DECO = JSON.parse(fs.readFileSync(path.join(process.argv[3] || 'slides', 'deco.patch.json'), 'utf8')); } catch { }
// underline/strike ranges and bullet/number lists: segs = [[start, end, 'U'|'S'|'N', 'U'|'O'|'N', indent]]
function applyDeco(it, segs) {
  const text = it.text || '';
  if (segs.some(g => g[2] !== 'N')) {
    let runs = it.runs || [{ text }];
    const cuts = [...new Set(segs.flatMap(g => [g[0], g[1]]))].sort((a, b) => a - b);
    const out = []; let pos = 0;
    for (const r of runs) { let t = r.text || ''; while (t.length) { const next = cuts.find(c => c > pos); const n = Math.min(t.length, next ? next - pos : t.length); out.push({ ...r, text: t.slice(0, n), __p: pos }); pos += n; t = t.slice(n); } }
    for (const r of out) { const g = segs.find(g => r.__p >= g[0] && r.__p < g[1]); delete r.__p; if (g && g[2] === 'U') r.underline = true; if (g && g[2] === 'S') r.strike = true; }
    it.runs = out.filter(r => r.text.length);
  }
  if (segs.some(g => g[3] !== 'N')) {
    let pos = 0; const lines = text.split('\n').map(l => { const g = segs.find(g => pos >= g[0] && pos < Math.max(g[1], g[0] + 1)); pos += l.length + 1; return g && g[3] !== 'N' ? { list: g[3] === 'O' ? 'number' : 'bullet', indent: Math.max(0, (g[4] || 1) - 1) } : null; });
    if (lines.some(Boolean)) it.lines = lines;
  }
}
// Figma gradientTransform (node -> gradient space) to a Driftboard full-box linear gradient (0 = left to right, 90 = top to bottom)
function figmaLinear(gp) {
  const [[a, b, c], [d, e, f]] = gp.t; const det = a * e - b * d; if (!det) return null;
  const inv = (gx, gy) => [(e * (gx - c) - b * (gy - f)) / det, (-d * (gx - c) + a * (gy - f)) / det];
  const p0 = inv(0, 0.5), p1 = inv(1, 0.5); const ang = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); const dx = Math.cos(ang), dy = Math.sin(ang);
  const proj = p => (p[0] - 0.5) * dx + (p[1] - 0.5) * dy; const A = proj(p0), B = proj(p1);
  const hex2 = (h, al) => h + (al < 1 ? Math.round(al * 255).toString(16).padStart(2, '0') : '');
  return { type: 'linear', angle: Math.round((ang * 180 / Math.PI + 360) % 360), stops: gp.stops.map(([at, col, al]) => ({ at: Math.round(Math.min(1, Math.max(0, A + (B - A) * at + 0.5)) * 1000) / 1000, color: hex2(col, al) })) };
}
let RB = {}; try { RB = JSON.parse(fs.readFileSync(path.join(process.argv[3] || 'slides', 'rbounds.patch.json'), 'utf8')); } catch { }
let SHAPETEXT = {}; try { SHAPETEXT = JSON.parse(fs.readFileSync(path.join(process.argv[3] || 'slides', 'shapetext.patch.json'), 'utf8')); } catch { }
let PAINTOP = {}; try { PAINTOP = JSON.parse(fs.readFileSync(path.join(process.argv[3] || 'slides', 'paintop.patch.json'), 'utf8')); } catch { }
const withAlpha = (c, a) => /^#[0-9a-f]{6}$/i.test(c || '') ? c + Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, '0') : c;
let AXES = {}; try { AXES = JSON.parse(fs.readFileSync(path.join(process.argv[3] || 'slides', 'axes.patch.json'), 'utf8')); } catch { }
let VECS = {}; try { VECS = JSON.parse(fs.readFileSync(path.join(process.argv[3] || 'slides', 'vectors.patch.json'), 'utf8')); } catch { }
let FLIPS = {}; try { FLIPS = JSON.parse(fs.readFileSync(path.join(process.argv[3] || 'slides', 'flips.patch.json'), 'utf8')); } catch { }

// Figma laid this text out without soft wraps: keep it on the same lines (browsers render some fonts ~1% wider)
function noSoftWraps(o, lhPx) {
  if (o.autosize === 'width') return true;
  const lh = lhPx || (o.lh > 0 ? o.lh : o.lhp ? (o.lhp > 4 ? o.lhp / 100 : o.lhp) * (o.fs || 16) : 1.2 * (o.fs || 16));
  const hard = String(o.text || '').split('\n').length;
  return o.h > 0 && lh > 0 && Math.round(o.h / lh) <= hard;
}
let CROPS = {}; try { CROPS = JSON.parse(fs.readFileSync(path.join(process.argv[3] || 'slides', 'crops.patch.json'), 'utf8')); } catch { }
const idOf = (fileKey, nodeId) => 'fg' + hashId(fileKey) + '_' + nodeId.replace(/[^0-9a-zA-Z]/g, '_');

function writeStream(target, folders, files) {
  const fd = fs.openSync(target + '.part', 'w'); let n = 0; const w = t => { fs.writeSync(fd, t); n += Buffer.byteLength(t); };
  w('{"driftboard":3,"folders":' + JSON.stringify(folders) + ',"files":[');
  files.forEach((file, fi) => {
    const { slides, ...head } = file; const h = JSON.stringify(head);
    w((fi ? ',' : '') + h.slice(0, -1) + ',"slides":[');
    slides.forEach((s, si) => { const { items, ...sh } = s; const t = JSON.stringify(sh); w((si ? ',' : '') + t.slice(0, -1) + ',"items":['); items.forEach((it, i) => w((i ? ',' : '') + JSON.stringify(it))); w(']}'); });
    w(']}');
  });
  w(']}'); fs.closeSync(fd); fs.renameSync(target + '.part', target); return n;
}

// ---------- load structure chunks ----------
const chunks = {};
for (const f of fs.readdirSync(SLIDES).filter(f => /^[0-9A-Za-z]+\.\d+\.json$/.test(f))) {
  const [key, idx] = f.split('.'); (chunks[key] ||= []).push({ idx: +idx, d: JSON.parse(fs.readFileSync(path.join(SLIDES, f), 'utf8')) });
}

const ROOT = { id: 'figma-root', name: 'From Figma', parent: null };
const projects = [...new Set(inv.map(f => f.project))];
const folders = [ROOT, ...projects.map(p => ({ id: 'figma-' + hashId(p), name: p, parent: ROOT.id }))];
const summary = [];

for (const key of Object.keys(chunks)) {
  if (ONLY && !ONLY.has(key)) continue;
  const f = inv.find(x => x.key === key) || { project: 'Drafts', name: key, key, link: 'https://www.figma.com/slides/' + key };
  log(`→ ${f.project} / ${f.name} (Slides)`);
  const notes = {}; const note = s => notes[s] = (notes[s] || 0) + 1;
  try {
    const parts = chunks[key].sort((a, b) => a.idx - b.idx);
    const raw = parts.flatMap(p => p.d.slides);
    const expected = parts[0].d.total;
    if (raw.length !== expected) note(`only ${raw.length} of ${expected} slides were read`);
    const dir = path.join(OUT, slug(f.project)); fs.mkdirSync(dir, { recursive: true });
    const fills = [], rasters = [];
    const crops = new Map((CROPS[key] || []).map(e => [e.n, e]));
    const nodeOf = src => src.n || src.nid || (() => { const m = String(src.id || '').match(new RegExp('^fg' + key.slice(0, 6) + '_(\\d+)_(\\d+)$')); return m ? m[1] + ':' + m[2] : null; })();
    const slides = raw.map((s, si) => {
      const sid = s.id || idOf(key, s.n);
      const items = [];
      const bgg = DECO[key] && DECO[key].bg && DECO[key].bg[s.n || (String(s.id || '').match(/_(\d+)_(\d+)$/) || []).slice(1).join(':')];
      if (bgg) for (const gp of [].concat(bgg)) { const g = figmaLinear(gp); if (g) items.push({ id: sid + '_bgfill', type: 'rect', x: 0, y: 0, w: 1920, h: 1080, fill: g, stroke: 'none', ...(gp.o < 1 ? { op: gp.o } : {}) }); }
      if (s.bgImg && s.bgImg.ref) { const it = { id: sid + '_bg', type: 'image', x: 0, y: 0, w: 1920, h: 1080, fit: 'cover' }; items.push(it); fills.push({ ref: s.bgImg.ref, it, fit: 'cover' }); }
      for (const src of s.items) {
        const it = { ...src };
        it.id = src.id || idOf(key, src.n);
        if (it.g) it.g = 'fg' + hashId(key) + '_' + it.g;
        if (it.parent) it.parent = idOf(key, it.parent);
        if (it.maskBy) it.maskBy = idOf(key, it.maskBy);
        if (it.mask) it.mask = true;
        if (it.clip) it.clip = true;
        const nodeId = src.nid || (src.rs ? src.n : null);
        delete it.n; delete it.rs; delete it.nid; delete it.ref;
        const fp = FONTS[key] && FONTS[key].t[nodeOf(src)];
        if (fp !== undefined && 'text' in it && it.type !== 'image') applyFonts(it, fp, FONTS[key].f);
        else if (it.ff) { it.font = it.ff; delete it.ff; } // family captured at extraction (e.g. shapes with text)
        const tm = TEXTM[key] && TEXTM[key].t[nodeOf(src)];
        if (tm !== undefined && it.type === 'text') applyTextMetrics(it, TEXTM[key].s[tm]);
        if (it.type === 'text' && noSoftWraps(it)) it.nowrap = true;
        const dp = DECO[key] && DECO[key].t[nodeOf(src)];
        if (dp && 'text' in it && it.type !== 'image') applyDeco(it, dp);
        const stx = SHAPETEXT[key] && SHAPETEXT[key][nodeOf(src)];
        if (stx && it.type !== 'text' && it.text) { if (stx.lhp) it.lhp = stx.lhp; if (stx.ls) it.ls = stx.ls; } // shape-with-text line height / letter spacing
        const po = PAINTOP[key] && PAINTOP[key][nodeOf(src)];
        if (po && !src.rs) { // fill paint opacity (separate from layer opacity)
          if (po.t === 'I' && it.type === 'image') it.op = Math.round((it.op ?? 1) * po.op * 1000) / 1000;
          else if (po.t === 'S' && it.type === 'text') it.ink = withAlpha(it.ink, po.op);
          else if (po.t === 'S' && it.fill && it.fill !== 'none') it.fill = withAlpha(it.fill, po.op);
        }
        const ax = AXES[key] && AXES[key][nodeOf(src)];
        if (ax && it.type === 'text') { if (ax.weight) it.weight = ax.weight; if (ax.wdth) it.axes = { ...(it.axes || {}), wdth: ax.wdth }; } // custom variable-font axes (fitted to Figma's rendered widths)
        const fl = FLIPS[key] && FLIPS[key][nodeOf(src)];
        if (fl && !src.rs && !src.nid) { [it.x, it.y, it.w, it.h] = fl; if (fl[4]) it.rot = fl[4]; else delete it.rot; it.flipX = true; } // mirrored layer: true box + flip
        const vp = src.rs && VECS[key] && VECS[key][nodeOf(src)];
        if (vp) { // custom shape: editable vector from Figma's path data instead of a rendered picture
          for (const k of ['src', 'fit', 'rot', 'crop', 'shape', 'strokeAlign']) delete it[k];
          Object.assign(it, JSON.parse(JSON.stringify(vp)), { type: 'vector' }); note('custom shapes kept as editable vectors'); items.push(it); continue;
        }
        const cp = crops.get(nodeOf(src));
        if (cp) { // Figma CROP fill: keep the original image and draw just the cropped region (no re-render)
          it.type = 'image'; delete it.fit; delete it.rot; delete it.src;
          it.crop = { x: cp.c[0], y: cp.c[1], w: cp.c[2], h: cp.c[3] };
          if (cp.r) it.r = cp.r; if (cp.rr) it.radii = cp.rr; if (cp.e) it.shape = 'ellipse';
          if (cp.s) { it.stroke = cp.s; it.sw = cp.sw; it.strokeAlign = cp.sa; } if (cp.po) it.op = Math.round((it.op ?? 1) * cp.po * 100) / 100;
          fills.push({ ref: cp.ref, it, fit: 'crop' }); items.push(it); continue;
        }
        if (it.type === 'image') {
          if (nodeId) { const rb = RB[key] && RB[key][nodeId]; if (rb) { [it.x, it.y, it.w, it.h] = rb; delete it.rot; it.__exact = true; } rasters.push({ nodeId, it }); }
          else if (src.ref) { const fit = src.crop ? 'crop' : src.fit === 'contain' ? 'contain' : 'cover'; if (fit === 'crop') delete it.fit; else it.fit = fit; fills.push({ ref: src.ref, it, fit }); }
        }
        items.push(it);
      }
      return { id: sid, bg: s.bg || '#ffffff', notes: s.notes || '', items };
    });
    if (!slides.length) slides.push({ id: 'fg' + key + 's0', bg: '#ffffff', notes: '', items: [] });

    let assetBytes = 0; const seen = new Set();
    const put = (it, got) => { it.src = saveAsset(dir, got); if (!seen.has(it.src)) { seen.add(it.src); assetBytes += got.buf.length; } };
    // image fills: original uploaded bytes
    if (fills.length) {
      const urls = (await api(`/v1/files/${key}/images`)).meta?.images || {};
      const cache = {};
      for (const { ref, it, fit } of fills) {
        if (!(ref in cache)) cache[ref] = urls[ref] ? await fetchBytes(urls[ref]) : null;
        const got = cache[ref]; if (!got) { note('some images could not be downloaded'); continue; }
        put(it, got);
        if (fit === 'contain' && !parts[0].d.v) { // (v1/v2 only) shrink the box to the image's aspect, centred, so nothing is stretched
          const d = dims(got.buf);
          if (d && d.w && d.h) { const s = Math.min(it.w / d.w, it.h / d.h); const nw = d.w * s, nh = d.h * s; it.x = Math.round((it.x + (it.w - nw) / 2) * 10) / 10; it.y = Math.round((it.y + (it.h - nh) / 2) * 10) / 10; it.w = Math.round(nw * 10) / 10; it.h = Math.round(nh * 10) / 10; }
        }
      }
    }
    // rendered nodes (masked/cropped images, vectors, lines, components): PNG at 4x
    for (let i = 0; i < rasters.length; i += 40) {
      const chunk = rasters.slice(i, i + 40);
      let urls = {};
      try { urls = (await api(`/v1/images/${key}?ids=${encodeURIComponent(chunk.map(c => c.nodeId).join(','))}&format=png&scale=4`)).images || {}; }
      catch (e) { log('  render failed: ' + e.message); }
      for (const { nodeId, it } of chunk) {
        const u = urls[nodeId]; const got = u ? await fetchBytes(u) : null;
        if (!got) { note('some items could not be rendered'); continue; }
        put(it, got);
        // exact Figma render bounds when known; otherwise size the box from the pixels around the centre
        const d = dims(got.buf);
        if (it.__exact) { delete it.__exact; continue; }
        if (d && d.w && d.h) {
          const rad = (it.rot || 0) * Math.PI / 180, c = Math.abs(Math.cos(rad)), sn = Math.abs(Math.sin(rad));
          const aw = it.w * c + it.h * sn, ah = it.w * sn + it.h * c;
          const eff = aw >= ah ? (aw > 0.5 ? d.w / aw : 4) : (ah > 0.5 ? d.h / ah : 4);
          const cx = it.x + it.w / 2, cy = it.y + it.h / 2, nw = d.w / eff, nh = d.h / eff;
          it.x = Math.round((cx - nw / 2) * 10) / 10; it.y = Math.round((cy - nh / 2) * 10) / 10; it.w = Math.round(nw * 10) / 10; it.h = Math.round(nh * 10) / 10;
        }
        delete it.rot;
      }
    }
    for (const s of slides) s.items = s.items.filter(i => i.type !== 'image' || i.src);
    const file = { id: 'fg' + key, kind: 'present', name: f.name, folder: 'figma-' + hashId(f.project), updated: Date.now(), view: null, cur: 0, zorder: 'list', slides };
    const target = path.join(dir, `${slug(f.name)} [${key.slice(0, 6)}].driftboard.json`);
    const bytes = writeStream(target, folders, [file]);
    const count = slides.reduce((a, s) => a + s.items.length, 0);
    log(`  ok: ${slides.length} slides, ${count} items, ${(bytes / 1048576).toFixed(2)} MB JSON + ${(assetBytes / 1048576).toFixed(1)} MB images; notes: ${Object.keys(notes).join('; ') || 'none'}`);
    summary.push({ project: f.project, name: f.name, key, status: 'ok', slides: slides.length, items: count, imageMb: +(assetBytes / 1048576).toFixed(1), notes: Object.keys(notes).join('; ') });
  } catch (e) {
    log('  failed: ' + e.message);
    summary.push({ project: f.project, name: f.name, key, status: 'failed', error: e.message });
  }
}
fs.writeFileSync(path.join(WORK, 'slides-summary.json'), JSON.stringify(summary, null, 1));
log(`done: ${summary.filter(s => s.status === 'ok').length} decks built, ${summary.filter(s => s.status !== 'ok').length} failed`);
