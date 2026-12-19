// Figma -> Driftboard converter. Runs on a PC with Node 18+.
// Usage: node figma-to-driftboard.mjs <workDir> [--only key1,key2] [--limit N]
// workDir must contain figma-token.txt (never printed) and figma-inventory.csv.
// Writes <workDir>/Driftboard boards/<Project>/<File>.driftboard.json (driftboard v3) and a log.
import fs from 'node:fs';
import path from 'node:path';

const WORK = process.argv[2] || path.join(process.env.USERPROFILE || '.', 'Documents', 'Driftboard Import');
const args = process.argv.slice(3);
const ONLY = (() => { const i = args.indexOf('--only'); return i >= 0 ? new Set(args[i + 1].split(',')) : null; })();
const LIMIT = (() => { const i = args.indexOf('--limit'); return i >= 0 ? +args[i + 1] : Infinity; })();
const FORCE = args.includes('--force') || args.includes('--affected') || args.includes('--design');
const DESIGN_ONLY = args.includes('--design'); // re-convert only Figma Design files (components, auto layout, pages, styles)
const AFFECTED = args.includes('--affected'); // re-convert only boards that use clipping, masks, per-corner radii, crops, blends or nested frames
const TOKEN = fs.readFileSync(path.join(WORK, 'figma-token.txt'), 'utf8').trim();
const OUT = process.env.DRIFT_OUT || path.join(WORK, 'Driftboard boards');
fs.mkdirSync(OUT, { recursive: true });
const LOG = fs.createWriteStream(path.join(WORK, 'convert-log.txt'), { flags: 'a' });
const log = (...a) => { const s = a.join(' '); console.log(s); LOG.write(s + '\n'); };


// ---------- inventory ----------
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
// boards Molly moved to other folders stay there on every re-run: <workDir>/project-overrides.json = { "<fileKey>": "<folder name>" }
{ let ov = {}; try { ov = JSON.parse(fs.readFileSync(path.join(WORK, 'project-overrides.json'), 'utf8')); } catch { }
  for (const f of inv) if (ov[f.key]) f.project = ov[f.key]; }

// ---------- http ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(p, tries = 6) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch('https://api.figma.com' + p, { headers: { 'X-Figma-Token': TOKEN } });
    if (r.ok) return r.json();
    if (r.status === 429 || r.status >= 500) {
      const ra = +(r.headers.get('retry-after') || 0);
      const wait = Math.min(Math.max(ra * 1000, 15000 * (i + 1)), 600000);
      log(`  ${r.status} on ${p.split('?')[0]}, waiting ${Math.round(wait / 1000)}s`);
      await sleep(wait); continue;
    }
    throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`);
  }
  throw new Error('gave up after retries: ' + p);
}
// an item that came with no size takes it from its rendered PNG (exported at `scale`)
// recenter: the item holds the node's layout box; the render adds a margin (shadow), so grow it around the centre
function sizeFromRender(item, buf, scale, recenter) {
  if (item.w > 0 && item.h > 0 && !recenter) return;
  if (!(buf[0] === 0x89 && buf[1] === 0x50 && buf.length > 24)) return;
  const W = buf.readUInt32BE(16), H = buf.readUInt32BE(20); if (!W || !H) return;
  const w = R(W / scale), h = R(H / scale);
  if (recenter && item.w > 0 && item.h > 0) { item.x = R(item.x - (w - item.w) / 2); item.y = R(item.y - (h - item.h) / 2); }
  item.w = w; item.h = h;
}
async function fetchBytes(url) {
  for (let i = 0; i < 4; i++) {
    try { const r = await fetch(url); if (r.ok) return { buf: Buffer.from(await r.arrayBuffer()), mime: r.headers.get('content-type') || '' }; }
    catch (e) { }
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
// ---------- assets (original bytes, never resized) ----------
import crypto from 'node:crypto';
const EXT = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg' };
function saveAsset(dir, got) {
  const mime = sniff(got.buf, got.mime); const ext = EXT[mime] || 'bin';
  const name = crypto.createHash('sha1').update(got.buf).digest('hex') + '.' + ext;
  const adir = path.join(dir, 'assets'); fs.mkdirSync(adir, { recursive: true });
  const fp = path.join(adir, name); if (!fs.existsSync(fp)) fs.writeFileSync(fp, got.buf);
  return 'assets/' + name;
}

// ---------- helpers ----------
const R = n => Math.round(n * 10) / 10;
const hex = c => '#' + [c.r, c.g, c.b].map(v => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
const vis = arr => (arr || []).filter(p => p.visible !== false);
function solid(paints) { const s = vis(paints).filter(p => p.type === 'SOLID').pop(); return s ? hex(s.color) : null; }
function imagePaint(paints) { return vis(paints).filter(p => p.type === 'IMAGE').pop() || null; }
const hasGradient = paints => vis(paints).some(p => /GRADIENT/.test(p.type));
const isRotated = n => n.relativeTransform && Math.abs(n.relativeTransform[0][1]) > 0.01;
const bb0 = n => n.absoluteBoundingBox || { x: 0, y: 0, width: 0, height: 0 };
const rotDeg = n => n.relativeTransform ? Math.round(Math.atan2(n.relativeTransform[1][0], n.relativeTransform[0][0]) * 1800 / Math.PI) / 10 : 0;
// unrotated box: centre of the rotated bounding box with the node's own size
const bb = n => { const b = bb0(n); if (!isRotated(n) || !n.size) return b; const cx = b.x + b.width / 2, cy = b.y + b.height / 2; return { x: cx - n.size.x / 2, y: cy - n.size.y / 2, width: n.size.x, height: n.size.y }; };
function gradient(paints) {
  const g = vis(paints).filter(p => /GRADIENT_(LINEAR|RADIAL)/.test(p.type)).pop(); if (!g) return null;
  const stops = (g.gradientStops || []).map(s => ({ at: Math.round(s.position * 1000) / 1000, color: hex(s.color) + ((s.color.a ?? 1) < 1 ? Math.round(s.color.a * 255).toString(16).padStart(2, '0') : '') }));
  const h = g.gradientHandlePositions || [];
  if (g.type === 'GRADIENT_LINEAR' && h.length >= 2) { // Driftboard angle: 0 = left to right, 90 = top to bottom. Stops are remapped onto the box's full span along that angle.
    const ang = Math.atan2(h[1].y - h[0].y, h[1].x - h[0].x); const dx = Math.cos(ang), dy = Math.sin(ang);
    const proj = (x, y) => (x - 0.5) * dx + (y - 0.5) * dy; // app axis: unit length through the centre (SVG objectBoundingBox, rotated)
    const a = proj(h[0].x, h[0].y), b = proj(h[1].x, h[1].y);
    const map = t => Math.round(Math.min(1, Math.max(0, a + (b - a) * t + 0.5)) * 1000) / 1000;
    return { type: 'linear', angle: Math.round((ang * 180 / Math.PI + 360) % 360), stops: stops.map(s => ({ ...s, at: map(s.at) })) }; }
  if (g.type === 'GRADIENT_RADIAL' && h.length >= 2) return { type: 'radial', cx: R(h[0].x), cy: R(h[0].y), r: R(Math.hypot(h[1].x - h[0].x, h[1].y - h[0].y)), stops };
  return { type: 'linear', angle: 180, stops };
}
function effects(n, o) {
  const fx = (n.effects || []).filter(e => e.visible !== false);
  const sh = fx.filter(e => e.type === 'DROP_SHADOW').map(e => ({ x: R(e.offset?.x || 0), y: R(e.offset?.y || 0), blur: R(e.radius || 0), color: hex(e.color) + Math.round((e.color?.a ?? 1) * 255).toString(16).padStart(2, '0') }));
  if (sh.length) o.shadow = sh;
  const bl = fx.find(e => e.type === 'LAYER_BLUR'); if (bl) o.blur = R(bl.radius);
  return fx.some(e => e.type === 'INNER_SHADOW' || e.type === 'BACKGROUND_BLUR');
}
// ---------- custom shapes: vectors, boolean shapes, stars, polygons, lines -> editable 'vector' items ----------
const VECTORISH = /^(VECTOR|LINE|STAR|REGULAR_POLYGON|BOOLEAN_OPERATION|HIGHLIGHT)$/;
// one visible solid paint -> #rrggbb or #rrggbbaa (paint opacity x colour alpha); anything else -> null
function paintColor(paints) { const v = vis(paints); if (v.length !== 1 || v[0].type !== 'SOLID') return null; const p = v[0]; const a = (p.opacity ?? 1) * (p.color.a ?? 1); return hex(p.color) + (a < 0.999 ? Math.round(a * 255).toString(16).padStart(2, '0') : ''); }
// conservative bounds of SVG path data (control points included); Figma writes absolute M/L/C/Q/Z (H/V handled too)
function pathBounds(list) {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const g of list) { const toks = String(g.path || '').match(/[A-Za-z]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi) || []; let cmd = 'M', k = 0;
    for (const t of toks) { if (/[A-Za-z]/.test(t)) { cmd = t.toUpperCase(); k = 0; continue; } const v = +t;
      if (cmd === 'H') { a = Math.min(a, v); c = Math.max(c, v); } else if (cmd === 'V') { b = Math.min(b, v); d = Math.max(d, v); }
      else if (cmd !== 'A') { if (k % 2 === 0) { a = Math.min(a, v); c = Math.max(c, v); } else { b = Math.min(b, v); d = Math.max(d, v); } k++; } } }
  return isFinite(a) ? { x: a, y: b, w: c - a, h: d - b } : null;
}
const geo = list => (list || []).filter(g => g && g.path).map(g => { const o = { d: g.path }; if (g.windingRule === 'EVENODD') o.rule = 'evenodd'; return o; });
const CAP = c => ({ NONE: 'none', ARROW_LINES: 'arrow', ARROW_EQUILATERAL: 'triangle', TRIANGLE_FILLED: 'triangle', CIRCLE_FILLED: 'circle', DIAMOND_FILLED: 'diamond', LINE_ARROW: 'arrow', TRIANGLE_ARROW: 'triangle' })[c || 'NONE'] || 'arrow';
// rich text runs from characterStyleOverrides
function runsOf(chars, ov, table, base, baseInk) {
  if (!ov || !ov.length || !chars) return null;
  const st = i => (ov[i] && table[ov[i]]) ? { ...base, ...table[ov[i]] } : base;
  const key = s => JSON.stringify([s.fontSize, s.fontWeight, s.italic, s.textDecoration, s.fontFamily, s.hyperlink?.url, s.fills ? solid(s.fills) : null]);
  const runs = []; let a = 0;
  for (let i = 1; i <= chars.length; i++) if (i === chars.length || key(st(i)) !== key(st(a))) {
    const s = st(a); const r = { text: chars.slice(a, i) };
    if ((s.fontWeight || 400) !== (base.fontWeight || 400)) r.weight = s.fontWeight || 400; if (s.italic) r.italic = true;
    if (s.fontFamily && s.fontFamily !== base.fontFamily) r.font = s.fontFamily;
    if (s.textDecoration === 'UNDERLINE') r.underline = true; if (s.textDecoration === 'STRIKETHROUGH') r.strike = true;
    const ink = s.fills ? solid(s.fills) : null; if (ink && ink !== baseInk) r.ink = ink;
    if (s.fontSize && s.fontSize !== base.fontSize) r.fs = R(s.fontSize);
    if (s.hyperlink?.url) r.link = s.hyperlink.url;
    runs.push(r); a = i;
  }
  return runs.length > 1 || Object.keys(runs[0]).length > 1 ? runs : null;
}
// per-corner radii: Figma REST gives rectangleCornerRadii [tl,tr,br,bl] when they differ
function radiiOf(n, o) {
  const rr = n.rectangleCornerRadii;
  if (Array.isArray(rr) && rr.length === 4 && new Set(rr.map(R)).size > 1) { o.radii = rr.map(R); return; }
  const r = typeof n.cornerRadius === 'number' ? n.cornerRadius : (Array.isArray(rr) ? rr[0] : 0);
  if (r) o.r = R(r);
}
const BLEND = { MULTIPLY: 'multiply', SCREEN: 'screen', OVERLAY: 'overlay', DARKEN: 'darken', LIGHTEN: 'lighten', COLOR_DODGE: 'color-dodge', COLOR_BURN: 'color-burn', HARD_LIGHT: 'hard-light', SOFT_LIGHT: 'soft-light', DIFFERENCE: 'difference', EXCLUSION: 'exclusion', HUE: 'hue', SATURATION: 'saturation', COLOR: 'color', LUMINOSITY: 'luminosity' };
// REST reports a cropped image fill as scaleMode STRETCH with an imageTransform (the plugin API calls it CROP)
const isCrop = im => !!im && (im.scaleMode === 'CROP' || (im.scaleMode === 'STRETCH' && !!im.imageTransform));
// crop region of the source image (0-1 fractions) from a CROP fill's imageTransform; null if rotated/skewed
function cropOf(im) {
  const t = im.imageTransform; if (!t) return null;
  const [[a, b, tx], [c, d, ty]] = t;
  if (Math.abs(b) > 0.001 || Math.abs(c) > 0.001 || a <= 0 || d <= 0) return null;
  if (Math.abs(a - 1) < 0.001 && Math.abs(d - 1) < 0.001 && Math.abs(tx) < 0.001 && Math.abs(ty) < 0.001) return null;
  const f = v => Math.round(v * 1e5) / 1e5;
  return { x: f(tx), y: f(ty), w: f(a), h: f(d) };
}
// does this file use anything the first conversion got wrong?
function needsRedo(doc) {
  let hit = false;
  const visit = (n, parent) => {
    if (hit || !n) return;
    if (n.isMask) hit = true;
    if (/^(VECTOR|LINE|STAR|REGULAR_POLYGON|BOOLEAN_OPERATION|HIGHLIGHT|WASHI_TAPE|STAMP|WIDGET|EMBED|LINK_UNFURL|MEDIA)$/.test(n.type) || (n.effects || []).some(e => e.visible !== false)) hit = true; // rendered items: placed at exact render bounds
    if ((n.type === 'TEXT' || n.type === 'STICKY' || n.type === 'SHAPE_WITH_TEXT' || n.type === 'TABLE_CELL') && n.style && n.style.fontFamily) hit = true; if ((n.type === 'STICKY' || n.type === 'SHAPE_WITH_TEXT') && n.characters && !(n.style && n.style.fontFamily)) hit = true; // FigJam text style (round 2) // fonts (Driftboard 1.7)
    if (n.blendMode && BLEND[n.blendMode]) hit = true;
    const rr = n.rectangleCornerRadii; if (Array.isArray(rr) && new Set(rr).size > 1) hit = true;
    const im = vis(n.fills).find(p => p.type === 'IMAGE');
    if (im && (n.type === 'ELLIPSE' || isCrop(im) || (n.type !== 'RECTANGLE' && (n.cornerRadius || rr)))) hit = true;
    const kids = n.children || [];
    if (n.clipsContent && n.absoluteBoundingBox) { const b = n.absoluteBoundingBox; if (kids.some(k => { const c = k.absoluteBoundingBox; return c && (c.x < b.x - 0.5 || c.y < b.y - 0.5 || c.x + c.width > b.x + b.width + 0.5 || c.y + c.height > b.y + b.height + 0.5); })) hit = true; }
    let sawNonFrame = false;
    for (const k of kids) { if (k.type === 'FRAME' || k.type === 'COMPONENT' || k.type === 'INSTANCE') { if (sawNonFrame && n.type !== 'CANVAS') hit = true; } else sawNonFrame = true; }
    kids.forEach(k => visit(k, n));
  };
  visit(doc.document, null);
  return hit;
}

// Figma laid this text out without soft wraps: keep it on the same lines (browsers render some fonts ~1% wider)
function noSoftWraps(o, lhPx) {
  if (o.autosize === 'width') return true;
  const lh = lhPx || (o.lh > 0 ? o.lh : o.lhp ? (o.lhp > 4 ? o.lhp / 100 : o.lhp) * (o.fs || 16) : 1.2 * (o.fs || 16));
  const hard = String(o.text || '').split('\n').length;
  return o.h > 0 && lh > 0 && Math.round(o.h / lh) <= hard;
}
// FigJam stickies and shapes: REST omits their text style; sizes come from a Plugin API scan (all were Inter Medium, 150%, -1.1%)
let VARS = {}; try { VARS = JSON.parse(fs.readFileSync(path.join(path.dirname(process.argv[1]), 'variables.patch.json'), 'utf8')); } catch { } // {fileKey: {variableId: 'Collection/name'}} read with the plugin API (the REST variables API needs Enterprise)
// embeds and link previews come from REST with no geometry: tools/embeds.patch.json = { fileKey: { nodeId: [x, y, w, h] } } (absolute canvas bounds, read via the plugin API)
let EMBEDS = {}; try { EMBEDS = JSON.parse(fs.readFileSync(path.join(path.dirname(process.argv[1]), 'embeds.patch.json'), 'utf8')); } catch { }
let FJTEXT = {}; try { FJTEXT = JSON.parse(fs.readFileSync(path.join(path.dirname(process.argv[1]), 'figjam-text.patch.json'), 'utf8')); } catch { }
function figjamText(fileKey, n, o) {
  if (n.style && n.style.fontFamily) return;
  const fsz = FJTEXT[fileKey] && FJTEXT[fileKey][n.id]; if (!fsz && !n.characters) return;
  const f = fsz || 16; o.fs = Math.round(f * 100) / 100; o.font = 'Inter'; o.weight = 500; o.lhp = 150; o.ls = Math.round(-0.011 * f * 100) / 100;
}
function slug(s) { return (s || 'Untitled').replace(/[<>:"/\\|?*\x00-\x1f]/g, '_').replace(/\s+/g, ' ').trim().slice(0, 80) || 'Untitled'; }
function hashId(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); }
const idOf = (fileKey, nodeId) => 'fg' + hashId(fileKey) + '_' + nodeId.replace(/[^0-9a-zA-Z]/g, '_');

function textStyle(style, o) {
  if (!style) return;
  if (style.fontSize) o.fs = R(style.fontSize);
  if (style.fontFamily) o.font = style.fontFamily;
  if (style.fontWeight && style.fontWeight !== 400) o.weight = style.fontWeight;
  if (style.italic) o.italic = true;
  if (style.textAlignHorizontal) o.align = { LEFT: 'left', CENTER: 'center', RIGHT: 'right', JUSTIFIED: 'left' }[style.textAlignHorizontal] || 'left';
  if (style.textAlignVertical) o.valign = { TOP: 'top', CENTER: 'middle', BOTTOM: 'bottom' }[style.textAlignVertical];
  // line height, letter spacing, case, paragraph spacing (Driftboard 1.7.1)
  if (style.lineHeightUnit === 'PIXELS' && style.lineHeightPx) o.lh = R(style.lineHeightPx);
  else if (style.lineHeightUnit === 'FONT_SIZE_%' && style.lineHeightPercentFontSize) o.lhp = R(style.lineHeightPercentFontSize);
  else if (style.lineHeightUnit === 'INTRINSIC_%' && (!style.lineHeightPercent || Math.abs(style.lineHeightPercent - 100) < 0.5)) o.lh = 'normal';
  else if (style.lineHeightUnit === 'INTRINSIC_%' && style.lineHeightPx) o.lh = R(style.lineHeightPx);
  if (style.letterSpacing) o.ls = Math.round(style.letterSpacing * 100) / 100;
  const tc = { UPPER: 'upper', LOWER: 'lower', TITLE: 'title' }[style.textCase]; if (tc) o.case = tc;
  if (style.paragraphSpacing) o.ps = R(style.paragraphSpacing);
  const ar = { WIDTH_AND_HEIGHT: 'width', HEIGHT: 'height', NONE: 'none', TRUNCATE: 'none' }[style.textAutoResize]; if (ar) o.autosize = ar;
}

// Splits a TEXT node with mixed styles into one item per line-group when the style changes by line.
function textItems(n, mk) {
  const chars = n.characters || '';
  const ov = n.characterStyleOverrides || [];
  const table = n.styleOverrideTable || {};
  const baseInk = solid(n.fills) || '#1f1d1a';
  const styleAt = i => { const k = ov[i]; return k && table[k] ? { ...n.style, ...table[k] } : n.style; };
  const inkAt = i => { const k = ov[i]; const f = k && table[k] && table[k].fills; return (f && solid(f)) || baseInk; };
  const sig = i => { const s = styleAt(i); return [s.fontSize, s.fontWeight, s.italic, inkAt(i)].join('|'); };
  const lines = []; let start = 0;
  for (let i = 0; i <= chars.length; i++) if (i === chars.length || chars[i] === '\n') { lines.push([start, i]); start = i + 1; }
  // dominant signature per line
  const lineSig = lines.map(([a, b]) => { const c = {}; for (let i = a; i < Math.max(b, a + 1); i++) { const s = sig(Math.min(i, chars.length - 1)); c[s] = (c[s] || 0) + 1; } return Object.entries(c).sort((x, y) => y[1] - x[1])[0]?.[0] ?? sig(0); });
  const box = bb(n);
  const mkItem = (text, i0, y, h) => { const o = mk('text', { x: box.x, y, w: box.width, h }); o.text = text; textStyle(styleAt(i0), o); o.ink = inkAt(i0); return o; };
  if (chars.length === 0) return [];
  if (new Set(lineSig).size <= 1) return [mkItem(chars, 0, box.y, box.height)];
  // group consecutive lines with same signature
  const groups = [];
  lines.forEach(([a, b], li) => { const g = groups[groups.length - 1]; if (g && g.sig === lineSig[li]) { g.b = b; } else groups.push({ a, b, sig: lineSig[li] }); });
  let y = box.y; const items = [];
  for (const g of groups) {
    const s = styleAt(g.a); const nl = chars.slice(g.a, g.b).split('\n').length;
    const lh = s.lineHeightPx || (s.fontSize || 16) * 1.25;
    items.push(mkItem(chars.slice(g.a, g.b), g.a, R(y), R(lh * nl)));
    y += lh * nl;
  }
  return items;
}

// ---------- conversion ----------
function convertNodes(roots, ctx, origin = { x: 0, y: 0 }) {
  const items = []; const { fileKey, kind } = ctx;
  const st = { parent: null, maskBy: null, flip: false };
  const mk = (type, box, n) => { const o = { id: idOf(fileKey, n ? n.id : ctx.nextId()), type, x: R(box.x - origin.x), y: R(box.y - origin.y), w: R(box.width ?? box.w), h: R(box.height ?? box.h) }; if (n && n.opacity !== undefined && n.opacity < 1) o.op = R(n.opacity); if (n && isRotated(n)) o.rot = rotDeg(n); if (ctx.group) o.g = ctx.group; if (n && n.locked) o.locked = true; if (st.parent) o.parent = st.parent; if (st.maskBy) o.maskBy = st.maskBy; if (n && BLEND[n.blendMode]) o.blend = BLEND[n.blendMode]; if (n && flipOf(n)) { o.flipX = true; const t = n.relativeTransform; if (t) { const r = Math.round(Math.atan2(-t[1][0], -t[0][0]) * 1800 / Math.PI) / 10; if (Math.abs(r) > 0.05 && Math.abs(r - 360) > 0.05) o.rot = (r + 360) % 360; else delete o.rot; } } if (n && n.strokeAlign && vis(n.strokes).length && n.type !== 'TEXT') o.strokeAlign = n.strokeAlign.toLowerCase(); if (n && n.id && ctx.nodes) ctx.nodes.set(o.id, n); return o; };
  // walk children; a mask child clips the siblings above it (later in the list) until the parent ends
  const detNeg = n => { const t = n && n.relativeTransform; return !!t && (t[0][0] * t[1][1] - t[0][1] * t[1][0]) < 0; };
  const flipOf = n => st.flip !== detNeg(n); // mirrored once overall (own transform x ancestors)
  const kids = (n, parentId) => {
    const saved = { parent: st.parent, maskBy: st.maskBy, flip: st.flip };
    if (parentId) st.parent = parentId; if (n.relativeTransform) st.flip = flipOf(n);
    for (const c of (n.children || [])) {
      if (c.visible === false) continue;
      if (c.isMask) { st.maskBy = saved.maskBy; st.maskBy = emitMask(c) || saved.maskBy; continue; }
      walk(c);
    }
    st.parent = saved.parent; st.maskBy = saved.maskBy; st.flip = saved.flip;
  };
  const emitMask = c => {
    const before = items.length; const im = imagePaint(c.fills);
    if ((c.type === 'RECTANGLE' || c.type === 'ELLIPSE') && !im && !isRotated(c)) { const o = mk(c.type === 'ELLIPSE' ? 'ellipse' : 'rect', bb(c), c); o.fill = '#000000'; o.stroke = 'none'; if (c.type !== 'ELLIPSE') radiiOf(c, o); items.push(o); }
    else if ((c.type === 'RECTANGLE' || c.type === 'ELLIPSE') && im) walk({ ...c, isMask: false });
    else if (VECTORISH.test(c.type) && vectorItem(c)) { const v = vectorItem(c); if (v.fill === 'none') v.stroke = '#000000'; else { v.fill = '#000000'; if (v.stroke !== 'none') v.stroke = '#000000'; } items.push(v); }
    else raster(c, 'mask shapes were rendered as images', /VECTOR|BOOLEAN|STAR|REGULAR_POLYGON|LINE/.test(c.type) ? 'svg' : 'png');
    const m = items[before]; if (!m) return null;
    items.length = before + 1; m.mask = true; delete m.maskBy; if (st.maskBy) m.maskBy = st.maskBy;
    if (c.maskType === 'LUMINANCE') m.maskType = 'luminance'; else if (c.maskType === 'VECTOR') m.maskType = 'vector';
    ctx.note('masks kept as masks');
    return m.id;
  };
  // exported renders cover the node's render bounds (strokes, shadows, rotation included), so place them there exactly
  // REST can send embeds and link previews with empty bounds: fall back to size + transform (a page child's transform is absolute), then to the PNG's own size (see sizeFromRender)
  const geomOf = n => { const t = n.relativeTransform, sz = n.size; if (!t || !sz || !(sz.x > 0 && sz.y > 0)) return null; const p = ctx.parentOf && ctx.parentOf.get(n.id); const pb = p && p.absoluteBoundingBox; return { x: t[0][2] + (pb ? pb.x : 0), y: t[1][2] + (pb ? pb.y : 0), width: sz.x, height: sz.y }; };
  const patched = n => { const g = EMBEDS[fileKey] && EMBEDS[fileKey][n.id]; return g ? { x: g[0], y: g[1], width: g[2], height: g[3] } : null; };
  const raster = (n, why, fmt) => { const rb = n.absoluteRenderBounds, b0 = bb(n); const pg = !(b0.width > 0 && b0.height > 0) && !(rb && rb.width > 0) ? patched(n) : null;
    const o = mk('image', rb && rb.width > 0 && rb.height > 0 ? rb : b0.width > 0 && b0.height > 0 ? b0 : (pg || geomOf(n) || b0), n); if (pg) ctx.recenter.add(o); if (rb) delete o.rot; delete o.flipX; /* the render is already rotated and mirrored */ o.src = null; ctx.rasters.push({ nodeId: n.id, item: o, fmt: fmt || 'png' }); ctx.note(why); items.push(o); };
  // a custom shape as an editable vector: fill geometry painted with the fill, outlined stroke geometry painted with the stroke colour.
  // Returns the item, or null when it needs a rendered image (image/multiple/angular fills, gradient strokes, inner shadows...).
  const vectorItem = n => {
    const fg = geo(n.fillGeometry), sg = geo(n.strokeGeometry), fv = vis(n.fills), sv = vis(n.strokes);
    if (!fg.length && !sg.length) return null;
    let fill = 'none', stroke = 'none';
    if (fv.length && fg.length) { fill = fv.length === 1 && /GRADIENT_(LINEAR|RADIAL)/.test(fv[0].type) && (fv[0].opacity ?? 1) >= 0.999 ? gradient(fv) : paintColor(fv); if (!fill) return null; }
    if (sv.length && sg.length) { stroke = paintColor(sv); if (!stroke) return null; }
    if (fill === 'none' && stroke === 'none') return null;
    const box = bb(n), size = n.size || { x: box.width, y: box.height };
    let vx = 0, vy = 0, vw = size.x, vh = size.y, ox = 0, oy = 0;
    if (vw < 0.5 || vh < 0.5) { // straight lines and flat strokes: size the box from the drawn geometry on the flat axis
      const pb = pathBounds([...(n.fillGeometry || []), ...(n.strokeGeometry || [])]); if (!pb) return null;
      if (vw < 0.5) { vx = pb.x; vw = Math.max(pb.w, 0.5); ox = pb.x; }
      if (vh < 0.5) { vy = pb.y; vh = Math.max(pb.h, 0.5); oy = pb.y; }
    }
    let vb = box;
    if (ox || oy || vw !== size.x || vh !== size.y) { // centre of the geometry box, carried through the node's transform
      const b0 = bb0(n), t = n.relativeTransform || [[1, 0, 0], [0, 1, 0]], ddx = vx + vw / 2 - size.x / 2, ddy = vy + vh / 2 - size.y / 2;
      const cx = b0.x + b0.width / 2 + t[0][0] * ddx + t[0][1] * ddy, cy = b0.y + b0.height / 2 + t[1][0] * ddx + t[1][1] * ddy;
      vb = { x: cx - vw / 2, y: cy - vh / 2, width: vw, height: vh };
    }
    const o = mk('vector', vb, n);
    delete o.strokeAlign;
    if (effects(n, o)) return null;
    o.vw = Math.round(vw * 1e4) / 1e4; o.vh = Math.round(vh * 1e4) / 1e4; if (vx) o.vx = vx; if (vy) o.vy = vy;
    o.w = Math.max(o.w, 0.1); o.h = Math.max(o.h, 0.1);
    if (fill !== 'none') o.paths = fg; o.fill = fill;
    if (stroke !== 'none') { o.outline = sg; o.stroke = stroke; o.sw = typeof n.strokeWeight === 'number' ? n.strokeWeight : 1; } else o.stroke = 'none';
    if (n.name && !/^(Vector|Line|Star|Polygon|Union|Subtract|Intersect|Exclude)( \d+)?$/.test(n.name)) o.name = n.name;
    return o;
  };
  const walk = n => {
    if (n.visible === false) return;
    const T = n.type; const box = bb(n);
    if (T === 'SECTION') {
      const o = mk('frame', box, n); o.name = n.name; o.fill = solid(n.fills) || '#FFFFFF';
      if (n.strokes && solid(n.strokes)) { o.stroke = solid(n.strokes); o.sw = n.strokeWeight || 1; }
      items.push(o); kids(n, o.id); return;
    }
    { const exoticFx = (n.effects || []).some(e => e.visible !== false && !/^(DROP_SHADOW|INNER_SHADOW|LAYER_BLUR|BACKGROUND_BLUR)$/.test(e.type));
      const exoticFill = [...vis(n.fills), ...vis(n.strokes)].some(p => !/^(SOLID|IMAGE|GRADIENT_LINEAR|GRADIENT_RADIAL|GRADIENT_ANGULAR|GRADIENT_DIAMOND|EMOJI|VIDEO)$/.test(p.type));
      if ((exoticFx || exoticFill) && T !== 'SECTION') { raster(n, 'shader, noise, texture and other special effects were rendered as images'); return; } }
    if (VECTORISH.test(T)) { const v = vectorItem(n); if (v) { items.push(v); ctx.note('custom shapes and pen strokes kept as editable vectors'); return; } }
    if (T === 'GROUP') { const outer = !ctx.group; if (outer) ctx.group = idOf(fileKey, n.id); kids(n); if (outer) ctx.group = null; return; }
    const ROTATABLE = new Set(['STICKY', 'SHAPE_WITH_TEXT', 'TEXT', 'RECTANGLE', 'ELLIPSE']);
    if (isRotated(n) && T !== 'CONNECTOR' && T !== 'GROUP' && !ROTATABLE.has(T)) { raster(n, 'rotated frames and vectors became images'); return; }
    if (T === 'STICKY') {
      const o = mk('sticky', box, n); o.fill = solid(n.fills) || '#FFF3A0'; o.text = n.characters || '';
      { const runs = runsOf(o.text, n.characterStyleOverrides, n.styleOverrideTable || {}, n.style || {}, null); if (runs) o.runs = runs; }
      if (n.style) { textStyle(n.style, o); delete o.align; delete o.valign; } else figjamText(fileKey, n, o);
      items.push(o); return;
    }
    if (T === 'SHAPE_WITH_TEXT') {
      const map = { SQUARE: 'rect', ROUNDED_RECTANGLE: 'rect', ELLIPSE: 'ellipse', DIAMOND: 'diamond', TRIANGLE_UP: 'triangle', TRIANGLE_DOWN: 'triangleDown', STAR: 'star', HEXAGON: 'hexagon', PARALLELOGRAM_RIGHT: 'parallelogram', PARALLELOGRAM_LEFT: 'parallelogram', ARROW_RIGHT: 'arrowRight', ARROW_LEFT: 'arrowLeft', CHEVRON: 'chevron', PENTAGON: 'polygon', OCTAGON: 'polygon', PLUS: 'plus', TRAPEZOID: 'trapezoid', ENG_DATABASE: 'cylinder', ENG_QUEUE: 'queue', ENG_FILE: 'file', ENG_FOLDER: 'folder', PREDEFINED_PROCESS: 'process', SHIELD: 'shield', DOCUMENT_SINGLE: 'document', DOCUMENT_MULTIPLE: 'documents', MANUAL_INPUT: 'manualInput', SUMMING_JUNCTION: 'junction', OR: 'or', SPEECH_BUBBLE: 'speech', INTERNAL_STORAGE: 'storage' };
      if (!map[n.shapeType]) { raster(n, `${n.shapeType.toLowerCase().replace(/_/g, ' ')} shapes became images`); return; }
      const o = mk(map[n.shapeType], box, n);
      if (n.shapeType === 'PARALLELOGRAM_LEFT') o.skew = -0.2;
      if (n.shapeType === 'PENTAGON') o.sides = 5; if (n.shapeType === 'OCTAGON') o.sides = 8; if (n.shapeType === 'ROUNDED_RECTANGLE') o.r = R(n.cornerRadius || 16);
      o.fill = solid(n.fills) || 'none'; o.stroke = solid(n.strokes) || 'none'; o.sw = n.strokeWeight || 1;
      o.text = n.characters || ''; textStyle(n.style, o); figjamText(fileKey, n, o); o.valign = o.valign || 'middle'; o.align = o.align || 'center';
      { const runs = runsOf(o.text, n.characterStyleOverrides, n.styleOverrideTable || {}, n.style || {}, null); if (runs) o.runs = runs; }
      if (n.style && n.style.fills) o.ink = solid(n.style.fills) || undefined;
      items.push(o); return;
    }
    if (T === 'TEXT') {
      const o = mk('text', box, n); o.text = n.characters || ''; textStyle(n.style, o); o.ink = solid(n.fills) || '#1f1d1a';
      const runs = runsOf(o.text, n.characterStyleOverrides, n.styleOverrideTable || {}, n.style || {}, o.ink); if (runs) o.runs = runs;
      { const dec = (n.style || {}).textDecoration; if ((dec === 'UNDERLINE' || dec === 'STRIKETHROUGH') && o.text) { o.runs = (o.runs || [{ text: o.text }]).map(r => ({ ...r, ...(dec === 'UNDERLINE' ? { underline: r.underline ?? true } : { strike: r.strike ?? true }) })); } }
      if (Array.isArray(n.lineTypes) && n.lineTypes.some(t => t !== 'NONE')) o.lines = n.lineTypes.map((t, i) => t === 'NONE' ? null : { list: t === 'ORDERED' ? 'number' : 'bullet', indent: Math.max(0, ((n.lineIndentations || [])[i] || 1) - 1) });
      if (noSoftWraps(o, n.style && n.style.lineHeightPx)) o.nowrap = true;
      if (hasGradient(n.fills)) ctx.note('gradient text became solid'); items.push(o); return;
    }
    if (T === 'CONNECTOR') {
      const end = e => e.endpointNodeId ? { id: idOf(fileKey, e.endpointNodeId) } : { x: R(e.position.x - origin.x), y: R(e.position.y - origin.y) };
      const o = { id: idOf(fileKey, n.id), type: 'connector', from: end(n.connectorStart || {}), to: end(n.connectorEnd || {}), stroke: solid(n.strokes) || '#1f1d1a', sw: n.strokeWeight || 2, text: n.characters || '' };
      if (n.strokeDashes && n.strokeDashes.length) o.dash = n.strokeDashes.map(R);
      o.route = { ELBOWED: 'elbow', CURVED: 'curved' }[n.connectorLineType] || 'straight';
      o.startHead = CAP(n.connectorStartStrokeCap); o.endHead = CAP(n.connectorEndStrokeCap || 'NONE');
      if (o.endHead === 'none') o.head = false;
      ctx.connectors.push(o); items.push(o); return;
    }
    if (T === 'TABLE') {
      const cells = []; const grab = c => { if (c.type === 'TABLE_CELL') cells.push(c); else (c.children || []).forEach(grab); }; (n.children || []).forEach(grab);
      if (!cells.length) { raster(n, 'a table became an image'); return; }
      const xs = [...new Set(cells.map(c => R(bb0(c).x)))].sort((a, b) => a - b), ys = [...new Set(cells.map(c => R(bb0(c).y)))].sort((a, b) => a - b);
      const o = mk('table', box, n); o.rows = ys.length; o.cols = xs.length; o.colW = xs.map(() => 0); o.rowH = ys.map(() => 0);
      o.cells = ys.map(() => xs.map(() => ({ text: '' }))); o.header = false; o.stroke = solid(n.strokes) || '#C9C4BA';
      for (const c of cells) { const b = bb0(c); const ri = ys.indexOf(R(b.y)), ci = xs.indexOf(R(b.x)); o.colW[ci] = Math.max(o.colW[ci], R(b.width)); o.rowH[ri] = Math.max(o.rowH[ri], R(b.height));
        const cell = { text: c.characters || '' }; const f = solid(c.fills); if (f) cell.fill = f; const st = {}; textStyle(c.style, st); for (const k of ['font', 'weight', 'italic', 'fs']) if (st[k] !== undefined) cell[k] = st[k]; if (st.align) cell.align = st.align;
        const runs = runsOf(cell.text, c.characterStyleOverrides, c.styleOverrideTable || {}, c.style || {}, null); if (runs) cell.runs = runs; o.cells[ri][ci] = cell; }
      items.push(o); return;
    }
    const isBox = T === 'RECTANGLE' || T === 'ELLIPSE' || T === 'FRAME' || T === 'COMPONENT' || T === 'INSTANCE' || T === 'COMPONENT_SET' || T === 'SLOT'; // SLOT: a component slot, a frame that holds the instance's own content
    if (isBox) {
      const fancy = (n.effects || []).some(e => e.visible !== false) || hasGradient(n.fills) || hasGradient(n.strokes) || vis(n.fills).filter(p => p.type !== 'SOLID' && p.type !== 'IMAGE').length;
      const im = imagePaint(n.fills);
      const frameLike = T !== 'RECTANGLE' && T !== 'ELLIPSE';
      if (fancy && !frameLike && !im) {
        const o = mk(T === 'ELLIPSE' ? 'ellipse' : 'rect', box, n); const g = gradient(n.fills); o.fill = g || solid(n.fills) || 'none'; o.stroke = solid(n.strokes) || 'none'; o.sw = typeof n.strokeWeight === 'number' ? n.strokeWeight : 1;
        if (T !== 'ELLIPSE') radiiOf(n, o);
        const hard = effects(n, o) || vis(n.fills).some(p => /ANGULAR|DIAMOND|VIDEO|EMOJI/.test(p.type)) || hasGradient(n.strokes);
        if (hard) { items.push(o); items.pop(); raster(n, 'inner shadows, masks and unusual fills became images', 'png'); return; }
        items.push(o); return;
      }
      if (im && !frameLike && !isRotated(n) && !(im.rotation) && (im.scaleMode === 'FILL' || im.scaleMode === 'FIT' || im.scaleMode === 'STRETCH' || isCrop(im))) {
        const crop = isCrop(im) ? cropOf(im) : null;
        if (isCrop(im) && im.imageTransform && !crop && !(Math.abs(im.imageTransform[0][0] - 1) < 0.001 && Math.abs(im.imageTransform[1][1] - 1) < 0.001)) { raster(n, 'rotated image crops were baked as rendered'); return; }
        const o = mk('image', box, n); o.src = null;
        if (crop) o.crop = crop; else if (im.scaleMode === 'FILL') o.fit = 'cover'; else if (im.scaleMode === 'FIT') o.fit = 'contain';
        if (T === 'ELLIPSE') o.shape = 'ellipse'; else radiiOf(n, o);
        if (typeof im.opacity === 'number' && im.opacity < 1) o.op = R((o.op ?? 1) * im.opacity);
        const sk = solid(n.strokes); if (sk && n.strokeWeight) { o.stroke = sk; o.sw = n.strokeWeight; }
        effects(n, o);
        if (im.filters && Object.values(im.filters).some(v => v)) ctx.note('image colour adjustments were left off (originals kept)');
        ctx.images.push({ ref: im.imageRef, item: o }); items.push(o); return;
      }
      if (im && !frameLike) { raster(n, 'rotated or tiled images were baked as rendered'); return; }
      // frame / rect / ellipse
      let type = T === 'ELLIPSE' ? 'ellipse' : frameLike ? 'frame' : 'rect';
      if (type === 'frame' && kind === 'jam' && !solid(n.fills) && !im && !n.clipsContent) { kids(n); return; } // transparent FigJam frames act like groups
      if (type === 'frame' && (fancy || im)) {
        // background of a frame with image/gradient/shadow: rasterize just its fill by exporting the frame without children is not possible; export whole frame as image underlay
        const o = mk('frame', box, n); o.name = n.name; o.fill = gradient(n.fills) || solid(n.fills) || (im ? 'none' : '#FFFFFF'); radiiOf(n, o); effects(n, o);
        if (solid(n.strokes)) { o.stroke = solid(n.strokes); o.sw = typeof n.strokeWeight === 'number' ? n.strokeWeight : 1; }
        if (n.clipsContent) o.clip = true;
        items.push(o);
        if (im) { const saved = st.parent; st.parent = o.id; const u = mk('image', box, null); st.parent = saved; u.id = o.id + '_fill'; u.src = null; delete u.blend;
          const crop = isCrop(im) ? cropOf(im) : null; if (crop) u.crop = crop; else if (im.scaleMode === 'FIT') u.fit = 'contain'; else if (im.scaleMode !== 'STRETCH') u.fit = 'cover';
          if (o.radii) u.radii = o.radii; else if (o.r) u.r = o.r; ctx.images.push({ ref: im.imageRef, item: u }); items.push(u); }
        kids(n, o.id); return;
      }
      const o = mk(type, box, n);
      if (type === 'frame') { o.name = n.name; }
      o.fill = solid(n.fills) || (type === 'frame' && vis(n.fills).length ? '#FFFFFF' : 'none'); // a frame with no fill is see-through in Figma
      o.stroke = solid(n.strokes) || 'none'; o.sw = typeof n.strokeWeight === 'number' ? n.strokeWeight : 1;
      if (type !== 'ellipse') radiiOf(n, o);
      if (type === 'frame' && n.clipsContent) o.clip = true;
      items.push(o);
      if (frameLike) kids(n, o.id);
      return;
    }
    if (T === 'VECTOR' || T === 'LINE' || T === 'STAR' || T === 'REGULAR_POLYGON' || T === 'BOOLEAN_OPERATION' || T === 'HIGHLIGHT' || T === 'WASHI_TAPE') { raster(n, 'vectors, pen strokes and icons became SVG images', 'svg'); return; }
    if (T === 'CODE_BLOCK' && (n.code || n.characters)) { const o = mk('code', box, n); o.text = n.code || n.characters; o.lang = (n.codeLanguage || '').toLowerCase(); items.push(o); return; }
    // STAMP, WIDGET, EMBED, LINK_UNFURL, MEDIA, etc.
    raster(n, `${T.toLowerCase().replace(/_/g, ' ')} became an image`, 'png');
  };
  kids({ children: roots });
  return items;
}

// ---------- Figma Design structure: components, instances, auto layout, constraints, styles ----------
// Everything here is added only when Driftboard will draw it exactly where Figma does; otherwise the flat copy stays.
const OV_KEYS = ['text', 'runs', 'ink', 'fill', 'stroke', 'src', 'hidden', 'fs', 'weight', 'bold', 'italic', 'font', 'crop', 'fit'];
const INST_LOOK = ['fill', 'stroke', 'sw', 'r', 'radii', 'op', 'shadow', 'blur', 'strokeAlign', 'dash', 'clip', 'blend'];
const CONH = { RIGHT: 'right', LEFT_RIGHT: 'leftright', CENTER: 'center', SCALE: 'scale' }, CONV = { BOTTOM: 'bottom', TOP_BOTTOM: 'topbottom', CENTER: 'center', SCALE: 'scale' };
const near = (a, b) => Math.abs(a - b) <= 0.6;
const same = (a, b) => { if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 0.01; return JSON.stringify(a) === JSON.stringify(b); };
// Driftboard's auto layout (web/app.js hugSize/placeKids), run on plain boxes
function simLayout(fr, L, ks) {
  const hz = L.dir !== 'v', P = Array.isArray(L.pad) ? { t: L.pad[0], r: L.pad[1], b: L.pad[2], l: L.pad[3] } : { t: L.pad, r: L.pad, b: L.pad, l: L.pad };
  const box = { ...fr.box }; let gap = L.gap; const mA = hz ? 'w' : 'h', cA = hz ? 'h' : 'w', mX = hz ? 'x' : 'y', cX = hz ? 'y' : 'x';
  const flow = ks.filter(k => !k.abs), out = new Map(ks.map(k => [k, { ...k.box }]));
  const sz = (k, ax) => (ax === 'w' ? k.sizeW : k.sizeH) || 'fixed';
  if (L.wrap) {
    const rowsOf = () => { const max = Math.max(1, box.w - P.l - P.r); const rows = []; let row = null; for (const k of flow) { const b = k.box; if (!row || (row.items.length && row.w + gap + b.w > max + .5)) { row = { items: [], w: 0, h: 0 }; rows.push(row); } row.w += (row.items.length ? gap : 0) + b.w; row.h = Math.max(row.h, b.h); row.items.push(k); } return rows; };
    let rows = rowsOf(); const rg = L.rgap ?? gap;
    if (fr.sizeH === 'hug') box.h = Math.max(1, rows.reduce((t, r) => t + r.h, 0) + rg * Math.max(0, rows.length - 1) + P.t + P.b);
    let y = box.y + P.t; const iw = box.w - P.l - P.r;
    for (const r of rows) { let x = box.x + P.l; const free = iw - r.w; if (L.justify === 'center') x += free / 2; else if (L.justify === 'end') x += free; const g = L.justify === 'between' && r.items.length > 1 ? gap + free / (r.items.length - 1) : gap;
      for (const k of r.items) { const b = k.box; const nb = { ...b, x }; if (sz(k, 'h') === 'fill') nb.h = r.h; let c = y; if (L.align === 'center') c += (r.h - nb.h) / 2; else if (L.align === 'end') c += r.h - nb.h; nb.y = c; out.set(k, nb); x += b.w + g; } y += r.h + rg; }
    return { box, out };
  }
  const pw = P.l + P.r, ph = P.t + P.b;
  if (fr.sizeW === 'hug' || fr.sizeH === 'hug') { let main = 0, cross = 0; for (const k of flow) { main += k.box[mA]; cross = Math.max(cross, k.box[cA]); } main += (L.justify === 'between' ? 0 : gap) * Math.max(0, flow.length - 1);
    if ((hz ? fr.sizeW : fr.sizeH) === 'hug') box[mA] = Math.max(1, main + (hz ? pw : ph)); if ((hz ? fr.sizeH : fr.sizeW) === 'hug') box[cA] = Math.max(1, cross + (hz ? ph : pw)); }
  if (!flow.length) return { box, out };
  const inner = { x: box.x + P.l, y: box.y + P.t, w: Math.max(0, box.w - pw), h: Math.max(0, box.h - ph) };
  const fills = flow.filter(k => sz(k, mA) === 'fill'); const fixedMain = flow.reduce((t, k) => t + (sz(k, mA) === 'fill' ? 0 : k.box[mA]), 0);
  let lead = 0, each = 0;
  if (fills.length) each = Math.max(1, (inner[mA] - fixedMain - gap * (flow.length - 1)) / fills.length);
  else if (L.justify === 'between' && flow.length > 1) gap = Math.max(0, (inner[mA] - fixedMain) / (flow.length - 1));
  else { const free = inner[mA] - fixedMain - gap * (flow.length - 1); if (L.justify === 'center') lead = free / 2; else if (L.justify === 'end') lead = free; }
  let pos = inner[mX] + lead;
  for (const k of flow) { const nb = { ...k.box }; if (sz(k, mA) === 'fill') nb[mA] = each; if (sz(k, cA) === 'fill') nb[cA] = inner[cA];
    nb[mX] = pos; let c = inner[cX]; if (L.align === 'center') c += (inner[cA] - nb[cA]) / 2; else if (L.align === 'end') c += inner[cA] - nb[cA]; nb[cX] = c; out.set(k, nb); pos += nb[mA] + gap; }
  return { box, out };
}
function structure(outFiles, ctx, doc) {
  const st = { 'components kept as components': 0, 'instances kept as linked instances': 0, 'instances left as plain copies (they differ from their component in ways Driftboard can\'t express)': 0, 'auto layout kept': 0, 'auto layout left as fixed positions (Driftboard would place things differently)': 0, 'constraints kept': 0, 'shared styles kept': 0, 'colour variables kept as styles': 0, 'prototype links kept': 0, 'scrolling frames kept': 0, 'layers fixed while scrolling': 0 };
  const lists = outFiles.map(o => o.items);
  const where = new Map(); lists.forEach(L => L.forEach(it => where.set(it.id, { it, L })));
  const nodeOf = id => ctx.nodes.get(id);
  const idFor = nid => idOf(ctx.fileKey, nid);
  const sizing = v => ({ FIXED: 'fixed', HUG: 'hug', FILL: 'fill' })[v];
  // components, variants, constraints, sizing
  for (const L of lists) for (const it of L) {
    const n = nodeOf(it.id); if (!n) continue;
    if (n.type === 'COMPONENT' && it.type === 'frame') { it.component = true; st['components kept as components']++;
      const par = ctx.parentOf.get(n.id); if (par && par.type === 'COMPONENT_SET') { it.set = idFor(par.id); it.vname = n.name.split(',').map(s => s.split('=').pop().trim()).join(', '); } }
    const par = ctx.parentOf.get(n.id);
    if (par && /^(FRAME|COMPONENT|INSTANCE|COMPONENT_SET|SLOT)$/.test(par.type) && (!par.layoutMode || par.layoutMode === 'NONE') && n.constraints) {
      const h = CONH[n.constraints.horizontal], v = CONV[n.constraints.vertical]; if (h || v) { it.con = { ...(h ? { h } : {}), ...(v ? { v } : {}) }; st['constraints kept']++; } }
  }
  // auto layout: only where Driftboard's layout lands every child exactly where Figma has it
  const alFrames = [];
  for (const L of lists) for (const it of L) { const n = nodeOf(it.id); if (it.type === 'frame' && n && (n.layoutMode === 'HORIZONTAL' || n.layoutMode === 'VERTICAL')) alFrames.push({ it, n }); }
  for (const { it, n } of alFrames) {
    const fail = () => { st['auto layout left as fixed positions (Driftboard would place things differently)']++; };
    if (n.counterAxisAlignItems === 'BASELINE' || n.strokesIncludedInLayout || n.layoutWrap === 'WRAP' && n.layoutMode !== 'HORIZONTAL' || n.counterAxisAlignContent === 'SPACE_BETWEEN' || it.rot) { fail(); continue; }
    const pl = n.paddingLeft || 0, pr = n.paddingRight || 0, pt = n.paddingTop || 0, pb = n.paddingBottom || 0;
    const Lay = { dir: n.layoutMode === 'VERTICAL' ? 'v' : 'h', gap: n.itemSpacing || 0, pad: pl === pr && pr === pt && pt === pb ? pl : [pt, pr, pb, pl],
      align: { CENTER: 'center', MAX: 'end' }[n.counterAxisAlignItems] || 'start', justify: { CENTER: 'center', MAX: 'end', SPACE_BETWEEN: 'between' }[n.primaryAxisAlignItems] || 'start' };
    if (n.layoutWrap === 'WRAP') { Lay.wrap = true; if (n.counterAxisSpacing != null && n.counterAxisSpacing !== Lay.gap) Lay.rgap = n.counterAxisSpacing; }
    const hz = Lay.dir === 'h';
    const fsW = sizing(n.layoutSizingHorizontal) || (hz ? (n.primaryAxisSizingMode === 'AUTO' ? 'hug' : 'fixed') : (n.counterAxisSizingMode === 'AUTO' ? 'hug' : 'fixed'));
    const fsH = sizing(n.layoutSizingVertical) || (hz ? (n.counterAxisSizingMode === 'AUTO' ? 'hug' : 'fixed') : (n.primaryAxisSizingMode === 'AUTO' ? 'hug' : 'fixed'));
    const ks = []; let ok = true;
    for (const c of (n.children || [])) { if (c.visible === false) continue; const w = where.get(idFor(c.id)); if (!w || w.it.rot || w.it.type === 'connector' || c.type === 'GROUP') { ok = false; break; }
      const k = w.it; const abs = c.layoutPositioning === 'ABSOLUTE';
      let sw = sizing(c.layoutSizingHorizontal) || 'fixed', sh = sizing(c.layoutSizingVertical) || 'fixed';
      if (!c.layoutSizingHorizontal) { if (c.layoutGrow === 1) { if (hz) sw = 'fill'; else sh = 'fill'; } if (c.layoutAlign === 'STRETCH') { if (hz) sh = 'fill'; else sw = 'fill'; } }
      const canHug = k.type === 'frame' && (nodeOf(k.id)?.layoutMode || '').match(/HORIZONTAL|VERTICAL/);
      if (sw === 'hug' && !canHug) sw = 'fixed'; if (sh === 'hug' && !canHug) sh = 'fixed';
      if (abs) { sw = 'fixed'; sh = 'fixed'; }
      ks.push({ k, abs, sizeW: sw, sizeH: sh, box: { x: k.x, y: k.y, w: k.w, h: k.h } }); }
    if (!ok) { fail(); continue; }
    const fr = { box: { x: it.x, y: it.y, w: it.w, h: it.h }, sizeW: fsW, sizeH: fsH };
    const sim = simLayout(fr, Lay, ks);
    const good = near(sim.box.w, it.w) && near(sim.box.h, it.h) && ks.every(k => { const b = sim.out.get(k); return near(b.x, k.box.x) && near(b.y, k.box.y) && near(b.w, k.box.w) && near(b.h, k.box.h); });
    if (!good) { fail(); continue; }
    it.layout = Lay; it.kids = ks.map(k => k.k.id); if (fsW !== 'fixed') it.sizeW = fsW; if (fsH !== 'fixed') it.sizeH = fsH;
    for (const k of ks) { if (k.abs) k.k.abs = true; if (k.sizeW !== 'fixed') k.k.sizeW = k.sizeW; if (k.sizeH !== 'fixed') k.k.sizeH = k.sizeH; delete k.k.con; }
    st['auto layout kept']++;
  }
  // instances: link to their main component when the instance is the component plus changes Driftboard can express
  const descOf = (L, fid) => { const kids = new Map(); for (const i of L) if (i.parent) { if (!kids.has(i.parent)) kids.set(i.parent, []); kids.get(i.parent).push(i); }
    const out = []; const walk = id => { for (const c of kids.get(id) || []) { out.push(c); walk(c.id); } }; walk(fid); return out; };
  const insts = [];
  for (const L of lists) for (const it of L) { const n = nodeOf(it.id); if (it.type === 'frame' && n && n.type === 'INSTANCE' && n.componentId) insts.push({ it, n, L }); }
  const depth = x => (x.n.id.match(/;/g) || []).length * 100 + (() => { let d = 0, p = x.it.parent; while (p && d < 99) { d++; p = where.get(p)?.it.parent; } return d; })();
  insts.sort((a, b) => depth(b) - depth(a));
  for (const { it, n, L } of insts) {
    const fail = (why) => { if (process.env.DRIFT_DEBUG) log('   instance', n.id, 'kept flat:', why || ''); st['instances left as plain copies (they differ from their component in ways Driftboard can\'t express)']++; };
    const mw = where.get(idFor(n.componentId)); const m = mw && mw.it;
    if (!m || m.type !== 'frame' || !m.component || m.id === it.id || it.rot || m.rot) { fail('no local main component'); continue; }
    const resized = !near(m.w, it.w) || !near(m.h, it.h);
    if (resized && !m.layout) { fail('resized, and its component has no auto layout'); continue; }
    const pre = (n.id.startsWith('I') ? n.id : 'I' + n.id) + ';';
    const D = descOf(L, it.id), MD = descOf(mw.L, m.id);
    const idMap = new Map([[it.id, m.id]]);
    let ok = true;
    for (const d of D) { let base = d.id, suf = ''; if (base.endsWith('_fill')) { base = base.slice(0, -5); suf = '_fill'; }
      const nn = nodeOf(base); if (!nn || !nn.id.startsWith(pre)) { ok = false; break; } const rest = nn.id.slice(pre.length); idMap.set(d.id, idFor(rest.includes(';') ? 'I' + rest : rest) + suf); }
    if (!ok) { fail(); continue; }
    const mById = new Map(MD.map(x => [x.id, x])); const dx = it.x - m.x, dy = it.y - m.y; const ov = {}; const seen = new Set();
    // where Driftboard will draw each of the main's layers inside this instance
    const exp = new Map(); for (const x of MD) exp.set(x.id, { x: x.x + dx, y: x.y + dy, w: x.w, h: x.h });
    if (resized) {
      const flow = (m.kids || []).map(id => mById.get(id)).filter(Boolean).map(k => ({ k, abs: !!k.abs, sizeW: k.sizeW, sizeH: k.sizeH, box: { x: k.x + dx, y: k.y + dy, w: k.w, h: k.h } }));
      const sim = simLayout({ box: { x: it.x, y: it.y, w: it.w, h: it.h }, sizeW: m.sizeW, sizeH: m.sizeH }, m.layout, flow);
      if (!near(sim.box.w, it.w) || !near(sim.box.h, it.h)) { fail('hug size differs'); continue; }
      const top = new Map(); for (const f of flow) top.set(f.k.id, f);
      const topOf = x => { let p = x; for (let i = 0; i < 50 && p; i++) { if (top.has(p.id)) return top.get(p.id); p = mById.get(p.parent); } return null; };
      let bad = false;
      for (const x of MD) { const t = topOf(x); if (!t) continue; const b = sim.out.get(t); if (x === t.k) { exp.set(x.id, b); continue; }
        if (!near(b.w, t.box.w) || !near(b.h, t.box.h)) { bad = true; break; } exp.set(x.id, { x: x.x + dx + b.x - t.box.x, y: x.y + dy + b.y - t.box.y, w: x.w, h: x.h }); }
      if (bad) { fail('a resized layer inside has its own layers'); continue; }
    }
    const remap = v => idMap.get(v) || v;
    for (const d of D) {
      const mm = mById.get(idMap.get(d.id)); if (!mm || mm.type !== d.type || d.type === 'connector') { ok = false; break; } seen.add(mm.id);
      const e = exp.get(mm.id); if (!near(d.x, e.x) || !near(d.y, e.y) || !near(d.w, e.w) || !near(d.h, e.h)) { if (process.env.DRIFT_DEBUG) log('   moved', d.id, JSON.stringify(e)); ok = false; break; }
      const c = { ...d, id: mm.id, x: mm.x, y: mm.y, w: mm.w, h: mm.h }; for (const k of ['parent', 'maskBy', 'g']) if (c[k]) c[k] = remap(c[k]); if (c.kids) c.kids = c.kids.map(remap);
      const keys = new Set([...Object.keys(c), ...Object.keys(mm)]); const o = {};
      for (const k of keys) { if (k === 'x' || k === 'y' || k === 'w' || k === 'h') { if (!near(c[k] ?? 0, mm[k] ?? 0)) { ok = false; break; } continue; }
        if (same(c[k], mm[k])) continue;
        if (/^(sizeW|sizeH|abs|con|kids|layout)$/.test(k)) continue; // how the main lays things out; the boxes were checked above
        if (OV_KEYS.includes(k) && c[k] !== undefined) { o[k] = c[k]; continue; }
        if (k === 'runs' && c.runs === undefined && o.text !== undefined) continue; // plain text override drops the main's runs
        if (k === 'runs' && c.runs === undefined && c.text !== mm.text) continue;
        if (process.env.DRIFT_DEBUG) log('   differs', d.id, k, JSON.stringify(c[k]), JSON.stringify(mm[k]));
        ok = false; break; }
      if (!ok) break;
      if (o.runs === undefined && mm.runs && c.runs === undefined && o.text === undefined) { ok = false; break; }
      if (d.type === 'text' && (o.text !== undefined || o.fs !== undefined || o.font !== undefined || o.weight !== undefined)) o.h = d.h; // keep Figma's height for the changed text
      if (Object.keys(o).length) ov[mm.id] = o;
    }
    if (!ok) { fail(); continue; }
    for (const mm of MD) if (!seen.has(mm.id) && mm.type !== 'connector') ov[mm.id] = { ...(ov[mm.id] || {}), hidden: true };
    for (const k of INST_LOOK) if (k !== 'clip' && m[k] !== undefined && it[k] === undefined) { ok = false; break; }
    if (!ok) { fail(); continue; }
    const drop = new Set(D.map(d => d.id)); for (let i = L.length - 1; i >= 0; i--) if (drop.has(L[i].id)) L.splice(i, 1);
    it.instanceOf = m.id; if (Object.keys(ov).length) it.ov = ov; if (!it.clip) it.clip = false; delete it.layout; delete it.kids; delete it.component;
    for (const k of INST_LOOK) if (k !== 'clip' && same(it[k], m[k])) delete it[k];
    for (const w of [...where.keys()]) if (drop.has(w)) where.delete(w);
    st['instances kept as linked instances']++;
  }
  // a layout frame's kids that were folded into an instance are gone: drop them from the list
  for (const L of lists) for (const it of L) if (it.kids) it.kids = it.kids.filter(id => where.has(id));
  // shared colour and text styles
  const S = doc.styles || {}; const colors = new Map(), texts = new Map();
  const cs = (sid, v) => { if (typeof v !== 'string' || !/^#[0-9a-f]{6,8}$/i.test(v) || !S[sid]) return null; const id = 'st_' + hashId(sid); if (!colors.has(id)) colors.set(id, { id, name: S[sid].name, value: v }); return id; };
  for (const L of lists) for (const it of L) { const n = nodeOf(it.id); if (!n || !n.styles) continue; const sy = n.styles;
    if (sy.fill) { const id = n.type === 'TEXT' ? cs(sy.fill, it.ink) : cs(sy.fill, it.fill); if (id) { if (n.type === 'TEXT') it.inkStyle = id; else it.fillStyle = id; st['shared styles kept']++; } }
    if (sy.stroke) { const id = cs(sy.stroke, it.stroke); if (id) { it.strokeStyle = id; st['shared styles kept']++; } }
    if (sy.text && it.type === 'text' && S[sy.text]) { const id = 'st_' + hashId(sy.text); if (!texts.has(id)) { const t = { id, name: S[sy.text].name }; for (const k of ['font', 'weight', 'fs', 'lh', 'lhp', 'ls', 'italic', 'case']) if (it[k] !== undefined) t[k] = it[k]; texts.set(id, t); } it.textStyle = id; st['shared styles kept']++; }
  }
  // colour variables: Driftboard has no variables, so each becomes a colour style with the variable's name
  const VV = VARS[ctx.fileKey] || {};
  const vs = (vid, v) => { const name = VV[vid]; if (!name || typeof v !== 'string' || !/^#[0-9a-f]{6,8}$/i.test(v)) return null; const id = 'sv_' + hashId(vid); if (!colors.has(id)) colors.set(id, { id, name, value: v }); return id; };
  for (const L of lists) for (const it of L) { const n = nodeOf(it.id); const bv = n && n.boundVariables; if (!bv) continue;
    const fv = (bv.fills || [])[0], sv = (bv.strokes || [])[0];
    if (fv && fv.id) { if (n.type === 'TEXT') { if (!it.inkStyle) { const id = vs(fv.id, it.ink); if (id) { it.inkStyle = id; st['colour variables kept as styles']++; } } } else if (!it.fillStyle) { const id = vs(fv.id, it.fill); if (id) { it.fillStyle = id; st['colour variables kept as styles']++; } } }
    if (sv && sv.id && !it.strokeStyle) { const id = vs(sv.id, it.stroke); if (id) { it.strokeStyle = id; st['colour variables kept as styles']++; } } }
  // prototype links: Figma's own records (Driftboard 1.18 plays them), plus scrolling frames and layers fixed while scrolling
  const SCROLL = { VERTICAL_SCROLLING: 'v', HORIZONTAL_SCROLLING: 'h', HORIZONTAL_AND_VERTICAL_SCROLLING: 'both' };
  for (const L of lists) for (const it of L) { const n = nodeOf(it.id); if (!n) continue;
    let ix = n.interactions && n.interactions.length ? n.interactions : null;
    if (!ix && n.transitionNodeID) ix = [{ trigger: { type: 'ON_CLICK' }, actions: [{ type: 'NODE', destinationId: n.transitionNodeID, navigation: 'NAVIGATE', transition: n.transitionDuration ? { type: 'DISSOLVE', duration: n.transitionDuration > 20 ? n.transitionDuration / 1000 : n.transitionDuration } : null }] }];
    const mapAct = a => { if (!a || typeof a !== 'object') return a; const o = { ...a }; if (o.destinationId) o.destinationId = idFor(o.destinationId); if (Array.isArray(o.conditionalBlocks)) o.conditionalBlocks = o.conditionalBlocks.map(b => ({ ...b, actions: (b.actions || []).map(mapAct) })); return o; };
    if (ix) { it.proto = ix.map(x => ({ trigger: x.trigger, actions: (x.actions || []).map(mapAct) })); st['prototype links kept']++; }
    if (it.type === 'frame' && SCROLL[n.overflowDirection]) { it.scroll = SCROLL[n.overflowDirection]; st['scrolling frames kept']++;
      // a top-level frame taller than the page's prototype device scrolls inside a device-sized screen
      const pg = ctx.parentOf.get(n.id); const dev = pg && pg.type === 'CANVAS' && pg.prototypeDevice; const ds = dev && dev.type !== 'NONE' && dev.size;
      if (ds && ds.width > 0 && ds.height > 0 && it.scroll !== 'h') { const vh = Math.round(ds.height * it.w / ds.width); if (it.h > vh + 1) it.vp = [Math.round(it.w), vh]; } }
    if (n.scrollBehavior === 'FIXED' || n.isFixed) { it.pin = true; st['layers fixed while scrolling']++; } }
  if (colors.size || texts.size) outFiles[0].styles = { colors: [...colors.values()], texts: [...texts.values()] };
  return st;
}

// ---------- per file ----------
async function convertFile(f, folderId, dir) {
  const doc = await api(`/v1/files/${f.key}?geometry=paths`);
  if (AFFECTED && !needsRedo(doc)) return { unchanged: true };
  const editor = doc.editorType || f.type;
  const parentOf = new Map(); (function pm(n) { for (const c of n.children || []) { parentOf.set(c.id, n); pm(c); } })(doc.document);
  const kind = /slides/.test(editor) ? 'present' : /figjam|whiteboard/.test(editor) ? 'jam' : 'design';
  const notes = {};
  let n = 0;
  const ctx = { dir, fileKey: f.key, kind, nodes: new Map(), parentOf, images: [], rasters: [], recenter: new Set(), raw: [], connectors: [], note: s => notes[s] = (notes[s] || 0) + 1, nextId: () => 'gen' + (n++) };
  const outFiles = [];
  const pages = (doc.document.children || []).filter(p => (p.children || []).length);
  const updated = Date.parse(doc.lastModified) || Date.now();
  if (kind === 'present') {
    const slides = [];
    const collect = node => { if (node.type === 'SLIDE') slides.push(node); else (node.children || []).forEach(collect); };
    pages.forEach(collect);
    const file = { id: 'fg' + f.key, kind, name: f.name, folder: folderId, updated, view: null, cur: 0, zorder: 'list', slides: [] };
    for (const s of slides) {
      const o = bb(s); const items = convertNodes(s.children || [], ctx, { x: o.x, y: o.y });
      file.slides.push({ id: idOf(f.key, s.id), items, bg: solid(s.fills) || '#FFFFFF', notes: s.speakerNotes || '' });
      if (imagePaint(s.fills)) { const u = { id: idOf(f.key, s.id + 'bg'), type: 'image', x: 0, y: 0, w: o.width, h: o.height, fit: 'cover', src: null }; ctx.images.push({ ref: imagePaint(s.fills).imageRef, item: u }); file.slides.at(-1).items.unshift(u); }
    }
    if (!file.slides.length) file.slides.push({ id: 'fg' + f.key + 's0', items: [], bg: '#FFFFFF', notes: '' });
    outFiles.push(file);
  } else {
    for (const p of pages) {
      const items = convertNodes(p.children || [], ctx);
      const name = pages.length > 1 ? `${f.name} — ${p.name}` : f.name;
      outFiles.push({ id: 'fg' + f.key + (pages.length > 1 ? '_' + p.id.replace(/\W/g, '_') : ''), kind, name, folder: folderId, updated, view: null, ...(kind === 'design' ? { zorder: 'list' } : {}), items });
    }
    if (!outFiles.length) outFiles.push({ id: 'fg' + f.key, kind, name: f.name, folder: folderId, updated, view: null, items: [] });
  }
  if (kind === 'design') {
    const st = structure(outFiles, ctx, doc);
    for (const [k, v] of Object.entries(st)) if (v) ctx.note(`${k}: ${v}`);
    if (outFiles.length > 1) { // one file with pages, like Figma (replaces the one-board-per-page boards of earlier conversions)
      const flows = p => (p.flowStartingPoints || []).length ? { flows: p.flowStartingPoints.map(x => ({ name: x.name, start: idOf(f.key, x.nodeId) })) } : {};
      const pg = pages.map((p, i) => ({ id: 'pg_' + p.id.replace(/\W/g, '_'), name: p.name, ...flows(p), ...(i ? { items: outFiles[i].items } : {}) }));
      const one = { id: 'fg' + f.key, kind, name: f.name, folder: folderId, updated, view: null, zorder: 'list', page: 0, pages: pg, items: outFiles[0].items, replaces: outFiles.map(o => o.id) };
      if (outFiles[0].styles) one.styles = outFiles[0].styles;
      outFiles.length = 0; outFiles.push(one);
    }
    else if (pages[0] && (pages[0].flowStartingPoints || []).length) outFiles[0].flows = pages[0].flowStartingPoints.map(x => ({ name: x.name, start: idOf(f.key, x.nodeId) }));
    const live = new Set(outFiles.flatMap(o => [...(o.items || []), ...(o.pages || []).flatMap(p => p.items || [])]));
    ctx.images = ctx.images.filter(x => live.has(x.item)); ctx.rasters = ctx.rasters.filter(x => live.has(x.item));
  }
  // drop connector endpoints that point at items we didn't produce
  const ids = new Set(outFiles.flatMap(o => [...(o.items || []), ...(o.pages || []).flatMap(p => p.items || []), ...(o.slides || []).flatMap(s => s.items)].map(i => i.id)));
  for (const c of ctx.connectors) for (const k of ['from', 'to']) if (c[k].id && !ids.has(c[k].id)) { c[k] = { x: 0, y: 0 }; ctx.note('some connector ends lost their attachment'); }

  // image fills
  if (ctx.images.length) {
    const fills = (await api(`/v1/files/${f.key}/images`)).meta?.images || {};
    const cache = {};
    for (const { ref, item } of ctx.images) {
      if (!(ref in cache)) { const url = fills[ref]; cache[ref] = url ? await fetchBytes(url) : null; }
      if (cache[ref]) ctx.raw.push({ item, got: cache[ref] }); else ctx.note('some images could not be downloaded');
    }
  }
  // rendered exports
  for (const fmt of ['svg', 'png']) {
    const list = ctx.rasters.filter(r => r.fmt === fmt);
    for (let i = 0; i < list.length; i += 50) {
      const chunk = list.slice(i, i + 50);
      const q = fmt === 'png' ? '&scale=4' : '&svg_outline_text=false';
      let urls = {};
      try { urls = (await api(`/v1/images/${f.key}?ids=${encodeURIComponent(chunk.map(c => c.nodeId).join(','))}&format=${fmt}${q}`)).images || {}; }
      catch (e) { log('  export failed: ' + e.message); }
      for (const r of chunk) { const u = urls[r.nodeId]; const got = u ? await fetchBytes(u) : null; if (got) { if (fmt === 'png') sizeFromRender(r.item, got.buf, 4, ctx.recenter.has(r.item)); ctx.raw.push({ item: r.item, got }); } else ctx.note('some items could not be rendered'); }
    }
  }
  // save every image at its original resolution as a separate file next to the board
  let assetBytes = 0; const seen = new Set();
  for (const { item, got } of ctx.raw) { item.src = saveAsset(ctx.dir, got); if (!seen.has(item.src)) { seen.add(item.src); assetBytes += got.buf.length; } }
  ctx.assetBytes = assetBytes;
  // remove images that failed
  for (const o of outFiles) { if (o.items) o.items = o.items.filter(i => i.type !== 'image' || i.src); if (o.pages) o.pages.forEach(p => { if (p.items) p.items = p.items.filter(i => i.type !== 'image' || i.src); }); if (o.slides) o.slides.forEach(s => s.items = s.items.filter(i => i.type !== 'image' || i.src)); }
  return { files: outFiles, notes, kind, assetBytes: ctx.assetBytes };
}

// thumbnail-only fallback for Make/Buzz and files the API can't read
async function thumbFile(f, folderId, why, dir) {
  let src = null;
  try { const meta = await api(`/v1/files/${f.key}/meta`); const u = meta.file?.thumbnail_url || meta.thumbnail_url; if (u) { const g = await fetchBytes(u); if (g) src = saveAsset(dir, g); } } catch { }
  const items = [{ id: 'fg' + f.key + '_t', type: 'text', x: 0, y: -80, w: 900, h: 40, fs: 28, bold: true, ink: '#1f1d1a', text: f.name }, { id: 'fg' + f.key + '_l', type: 'text', x: 0, y: -36, w: 900, h: 24, fs: 16, ink: '#5b5750', text: `${why}. Original: ${f.link}` }];
  if (src) items.push({ id: 'fg' + f.key + '_i', type: 'image', x: 0, y: 0, w: 800, h: 600, fit: 'contain', src }); // thumbnails come in any shape: show all of it, never stretched
  return { files: [{ id: 'fg' + f.key, kind: 'jam', name: f.name, folder: folderId, updated: Date.now(), view: null, items }], notes: { [why]: 1 }, kind: 'jam' };
}

// writes JSON piece by piece so huge boards never become one giant string
function writeStream(target, folders, files) {
  const fd = fs.openSync(target + '.part', 'w'); let n = 0; const w = t => { fs.writeSync(fd, t); n += Buffer.byteLength(t); };
  w('{"driftboard":3,"folders":' + JSON.stringify(folders) + ',"files":[');
  files.forEach((file, fi) => {
    const { items, slides, ...head } = file; const h = JSON.stringify(head);
    w((fi ? ',' : '') + h.slice(0, -1) + (h.length > 2 ? ',' : ''));
    const list = (arr) => { w('['); arr.forEach((it, i) => w((i ? ',' : '') + JSON.stringify(it))); w(']'); };
    if (items) { w('"items":'); list(items); }
    else { w('"slides":['); slides.forEach((s, si) => { const { items: si_items, ...sh } = s; const t = JSON.stringify(sh); w((si ? ',' : '') + t.slice(0, -1) + (t.length > 2 ? ',' : '') + '"items":'); list(si_items); w('}'); }); w(']'); }
    w('}');
  });
  w(']}'); fs.closeSync(fd); fs.renameSync(target + '.part', target); return n;
}

// ---------- main ----------
const ROOT = { id: 'figma-root', name: 'From Figma', parent: null };
const projects = [...new Set(inv.map(f => f.project))];
const folders = [ROOT, ...projects.map(p => ({ id: 'figma-' + hashId(p), name: p, parent: ROOT.id }))];
const folderOf = p => 'figma-' + hashId(p);
const summary = []; let unchangedN = 0;
let done = 0;
for (const f of inv) {
  if (ONLY && !ONLY.has(f.key)) continue;
  if (done >= LIMIT) break;
  const dir = path.join(OUT, slug(f.project)); fs.mkdirSync(dir, { recursive: true });
  const target = path.join(dir, `${slug(f.name)} [${f.key.slice(0, 6)}].driftboard.json`);
  if (!FORCE && fs.existsSync(target)) { log(`skip (already done): ${f.project} / ${f.name}`); continue; }
  if (DESIGN_ONLY && (f.type !== 'Design' || !fs.existsSync(target))) { continue; }
  if (AFFECTED && (f.type === 'Slides' || f.type === 'Figma Make' || f.type === 'Buzz' || !fs.existsSync(target))) { log(`skip (not re-converted here): ${f.project} / ${f.name}`); continue; }
  log(`→ ${f.project} / ${f.name} (${f.type})`);
  let res;
  try {
    if (f.type === 'Figma Make' || f.type === 'Buzz') res = await thumbFile(f, folderOf(f.project), `${f.type} files can't be converted, so this is a preview only`, dir);
    else res = await convertFile(f, folderOf(f.project), dir);
  } catch (e) {
    log(`  failed: ${e.message}`);
    if (AFFECTED) { summary.push({ project: f.project, name: f.name, type: f.type, key: f.key, status: 'failed', error: e.message, kept: 'existing board kept' }); continue; }
    try { res = await thumbFile(f, folderOf(f.project), 'Conversion failed, so this is a preview only', dir); } catch { summary.push({ ...f, status: 'failed', error: e.message }); continue; }
  }
  if (res.unchanged) { log('  unchanged: nothing in this file needed the update'); unchangedN++; continue; }
  let bytes;
  try { bytes = writeStream(target, folders, res.files); }
  catch (e) { log(`  failed to write: ${e.message}`); summary.push({ project: f.project, name: f.name, type: f.type, key: f.key, status: 'failed', error: 'write: ' + e.message }); continue; }
  const count = res.files.reduce((a, o) => a + (o.items ? o.items.length + (o.pages || []).reduce((b, p) => b + (p.items || []).length, 0) : o.slides.reduce((b, s) => b + s.items.length, 0)), 0);
  log(`  ok: ${res.files.length} board(s), ${count} items, ${(bytes / 1048576).toFixed(1)} MB JSON + ${((res.assetBytes || 0) / 1048576).toFixed(1)} MB images; notes: ${Object.keys(res.notes).join('; ') || 'none'}`);
  summary.push({ project: f.project, name: f.name, type: f.type, key: f.key, status: 'ok', boards: res.files.length, items: count, mb: +(bytes / 1048576).toFixed(1), imageMb: +((res.assetBytes || 0) / 1048576).toFixed(1), notes: Object.keys(res.notes).join('; ') });
  done++;
}
const sumPath = path.join(WORK, 'convert-summary-full.json');
let prev = []; try { prev = JSON.parse(fs.readFileSync(sumPath, 'utf8')); } catch { }
const byKey = new Map(prev.map(s => [s.key, s])); summary.forEach(s => byKey.set(s.key, s));
fs.writeFileSync(sumPath, JSON.stringify([...byKey.values()], null, 1));
log(`done: ${summary.filter(s => s.status === 'ok').length} converted, ${unchangedN} unchanged, ${summary.filter(s => s.status !== 'ok').length} failed this run`);
