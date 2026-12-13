// Figma -> Driftboard audit. Read-only toward Figma and the boards; writes only a report folder.
// Usage: node figma-audit.mjs <workDir> [--boards <dir>] [--slides <dir>] [--team <id>] [--only k1,k2] [--hash]
//   workDir: holds figma-token.txt (never printed) and figma-inventory.csv; the report goes to <workDir>\audit\.
//   --boards: converted boards root (default E:\Driftboard\Figma boards or DRIFT_OUT).
//   --slides: folder with the Slides extraction (<key>.<n>.json) used to check rebuilt decks.
//   --team:   Figma team id; lists every project file so files missing from the inventory show up.
//   --hash:   also checks each image's bytes against its sha1 file name (reads every image; slow).
// For every file it reports: changed in Figma since conversion, layers with no Driftboard item,
// text missing from the board, missing/empty image files, duplicate boards, and Figma features
// the board can't carry (prototype links, comments...). Comments are saved to audit\comments\.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const WORK = process.argv[2] || path.join(process.env.USERPROFILE || '.', 'Documents', 'Driftboard Import');
const args = process.argv.slice(3);
const opt = k => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
const BOARDS = opt('--boards') || process.env.DRIFT_OUT || 'E:\\Driftboard\\Figma boards';
const SLIDES = opt('--slides');
const TEAM = opt('--team');
const ONLY = opt('--only') ? new Set(opt('--only').split(',')) : null;
const HASH = args.includes('--hash');
const API = process.env.FIGMA_API || 'https://api.figma.com';
const TOKEN = fs.readFileSync(path.join(WORK, 'figma-token.txt'), 'utf8').trim();
const OUTDIR = path.join(WORK, 'audit'); fs.mkdirSync(path.join(OUTDIR, 'comments'), { recursive: true });
const log = (...a) => console.log(a.join(' '));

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

// ---------- http ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(p, tries = 6) {
  for (let i = 0; i < tries; i++) {
    const r = await fetch(API + p, { headers: { 'X-Figma-Token': TOKEN } });
    if (r.ok) return r.json();
    if (r.status === 429 || r.status >= 500) {
      const ra = +(r.headers.get('retry-after') || 0);
      const wait = Math.min(Math.max(ra * 1000, 15000 * (i + 1)), 600000);
      log(`  ${r.status} on ${p.split('?')[0]}, waiting ${Math.round(wait / 1000)}s`);
      await sleep(wait); continue;
    }
    const e = new Error(`${r.status} ${(await r.text()).slice(0, 160)}`); e.status = r.status; throw e;
  }
  throw new Error('gave up after retries: ' + p);
}

// ---------- helpers shared with the converter ----------
function hashId(s) { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); }
const idOf = (fileKey, nodeId) => 'fg' + hashId(fileKey) + '_' + nodeId.replace(/[^0-9a-zA-Z]/g, '_');
const norm = s => (s || '').replace(/[\u200b\u2028\u2029]/g, '').replace(/\s+/g, ' ').trim();

// ---------- boards on disk ----------
function walkDir(dir, out = []) {
  let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return out; }
  for (const e of ents) { const p = path.join(dir, e.name); if (e.isDirectory()) { if (e.name !== 'assets') walkDir(p, out); } else if (e.name.endsWith('.driftboard.json')) out.push(p); }
  return out;
}
const boardFiles = walkDir(BOARDS);
const byKey6 = new Map();
for (const p of boardFiles) { const m = path.basename(p).match(/\[([0-9A-Za-z]{6})\]\.driftboard\.json$/); if (m) { if (!byKey6.has(m[1])) byKey6.set(m[1], []); byKey6.get(m[1]).push(p); } }

function boardItems(b) {
  const files = b.files || [];
  const items = files.flatMap(f => [...(f.items || []), ...(f.pages || []).flatMap(p => p.items || []), ...(f.slides || []).flatMap(s => s.items || [])]);
  return { files, items };
}
function boardText(items, files) {
  const parts = [];
  for (const f of files) { parts.push(f.name); for (const s of f.slides || []) parts.push(s.notes); }
  for (const it of items) {
    parts.push(it.text, it.name, it.title, it.url);
    for (const r of it.runs || []) parts.push(r.text);
    for (const row of it.cells || []) for (const c of row || []) { parts.push(c && c.text); for (const r of (c && c.runs) || []) parts.push(r.text); }
    if (it.ov) for (const o of Object.values(it.ov)) parts.push(o && o.text);
  }
  return norm(parts.filter(Boolean).join('\n')).toLowerCase();
}

// ---------- Figma document scan ----------
const EMITS = /^(STICKY|SHAPE_WITH_TEXT|CONNECTOR|TABLE|RECTANGLE|ELLIPSE|SECTION|VECTOR|LINE|STAR|REGULAR_POLYGON|BOOLEAN_OPERATION|HIGHLIGHT|WASHI_TAPE|STAMP|WIDGET|EMBED|LINK_UNFURL|MEDIA|CODE_BLOCK)$/;
const CONTAINER = /^(CANVAS|SECTION|FRAME|COMPONENT|COMPONENT_SET|INSTANCE|GROUP|TABLE|SLOT)$/;
function scanDoc(doc, key, ids, corpus, rendered) {
  const r = { pages: 0, layers: 0, texts: 0, images: 0, missingLayers: [], missingText: [], features: {} };
  const feat = k => r.features[k] = (r.features[k] || 0) + 1;
  const visit = (n, page, hasAncestorItem, path) => {
    if (n.visible === false) return;
    const own = ids.has(idOf(key, n.id)) || ids.has(idOf(key, n.id) + '_fill');
    const covered = own || hasAncestorItem;
    const where = `${page} › ${path.slice(-2).join(' › ') || '(top)'}`;
    if (n.type !== 'DOCUMENT' && n.type !== 'CANVAS') r.layers++;
    // features Driftboard can't carry over, or that need checking by eye
    if (n.interactions && n.interactions.length) feat('prototype interactions');
    if (n.transitionNodeID) feat('prototype links');
    if (n.type === 'COMPONENT' || n.type === 'COMPONENT_SET') feat('components');
    if (n.type === 'INSTANCE') feat('instances');
    if (n.layoutMode && n.layoutMode !== 'NONE') feat('auto layout frames');
    if (n.boundVariables && Object.keys(n.boundVariables).length) feat('layers using variables');
    if (n.styles && Object.keys(n.styles).length) feat('layers using styles');
    if (n.type === 'TEXT' && /HYPERLINK|link/i.test(JSON.stringify(n.style && n.style.hyperlink || ''))) feat('text links');
    if (n.type === 'WIDGET' || n.type === 'EMBED' || n.type === 'LINK_UNFURL' || n.type === 'MEDIA') feat(n.type.toLowerCase().replace('_', ' ') + 's (became pictures)');
    if ((n.fills || []).some(p => p.visible !== false && p.type === 'VIDEO')) feat('videos (became pictures)');
    if ((n.fills || []).some(p => p.visible !== false && p.type === 'IMAGE')) { r.images++; if (!covered) r.missingLayers.push({ id: n.id, type: n.type, name: n.name, where, why: 'image' }); }
    // text
    const txt = n.type === 'TEXT' || n.type === 'STICKY' || n.type === 'SHAPE_WITH_TEXT' || n.type === 'CONNECTOR' || n.type === 'TABLE_CELL' ? n.characters : null;
    if (txt && norm(txt)) {
      r.texts++;
      if (!hasAncestorItem && !rendered.has(idOf(key, n.id))) { // text inside a rendered picture is drawn in the picture
        const lines = txt.split('\n').map(s => norm(s).toLowerCase()).filter(Boolean);
        const lost = lines.filter(l => !corpus.includes(l));
        if (lost.length) r.missingText.push({ id: n.id, where, text: lost.join(' / ').slice(0, 160) });
      }
    }
    if (EMITS.test(n.type) && !covered && !(n.fills || []).some(p => p.visible !== false && p.type === 'IMAGE')) r.missingLayers.push({ id: n.id, type: n.type, name: n.name, where });
    const coverKids = hasAncestorItem || (own && (!CONTAINER.test(n.type) || rendered.has(idOf(key, n.id))));
    for (const c of n.children || []) visit(c, page, coverKids, n.type === 'CANVAS' ? [] : [...path, n.name]);
  };
  for (const p of doc.document.children || []) { if ((p.children || []).length) r.pages++; visit(p, p.name, false, []); }
  return r;
}

// a rendered item (picture) has the node's own id; its children then live inside the picture
// pictures and linked instances: the layers inside them are drawn from the picture / the main component
function renderedIds(items) { return new Set(items.filter(i => i.type === 'image' || i.instanceOf).map(i => i.id)); }

function checkAssets(boardPath, items) {
  const dir = path.dirname(boardPath); const res = { images: 0, missing: [], empty: [], bad: [] }; const seen = new Set();
  for (const it of items) for (const src of [it.src, it.image].filter(s => typeof s === 'string' && s.startsWith('assets/'))) {
    res.images++; if (seen.has(src)) continue; seen.add(src);
    const p = path.join(dir, src); let st; try { st = fs.statSync(p); } catch { res.missing.push(src); continue; }
    if (!st.size) { res.empty.push(src); continue; }
    if (HASH) { const want = path.basename(src).split('.')[0]; const got = crypto.createHash('sha1').update(fs.readFileSync(p)).digest('hex'); if (want.length === 40 && got !== want) res.bad.push(src); }
  }
  for (const it of items) if (it.type === 'image' && !it.src) res.missing.push(`(no src) ${it.id}`);
  return res;
}

// ---------- slides: compare the rebuilt deck with the extraction ----------
function slidesExtract(key) {
  if (!SLIDES) return null;
  const parts = fs.readdirSync(SLIDES).filter(f => f.startsWith(key + '.') && /^\w+\.\d+\.json$/.test(f)).sort((a, b) => +a.split('.')[1] - +b.split('.')[1]);
  if (!parts.length) return null;
  const slides = parts.flatMap(f => JSON.parse(fs.readFileSync(path.join(SLIDES, f), 'utf8')).slides || []);
  return slides;
}

// ---------- main ----------
const report = []; const t0 = Date.now();
let teamFiles = null;
if (TEAM) {
  try {
    teamFiles = [];
    const projects = (await api(`/v1/teams/${TEAM}/projects`)).projects || [];
    for (const p of projects) for (const f of (await api(`/v1/projects/${p.id}/files`)).files || []) teamFiles.push({ project: p.name, key: f.key, name: f.name, last_modified: f.last_modified });
  } catch (e) { log('team listing failed: ' + e.message); teamFiles = null; }
}
const lm = new Map((teamFiles || []).map(f => [f.key, f.last_modified]));

for (const f of inv) {
  if (ONLY && !ONLY.has(f.key)) continue;
  const row = { project: f.project, name: f.name, type: f.type, key: f.key, link: f.link, problems: [], notes: [] };
  report.push(row);
  log(`· ${f.project} / ${f.name} (${f.type})`);
  const paths = byKey6.get(f.key.slice(0, 6)) || [];
  row.boards = paths.map(p => path.relative(BOARDS, p));
  if (!paths.length) { row.problems.push('no Driftboard board file found'); continue; }
  if (paths.length > 1) row.problems.push(`${paths.length} copies of this board on disk: ${row.boards.join(' | ')}`);
  const newest = paths.map(p => ({ p, t: fs.statSync(p).mtimeMs })).sort((a, b) => b.t - a.t)[0].p;
  let board; try { board = JSON.parse(fs.readFileSync(newest, 'utf8')); } catch (e) { row.problems.push('board file unreadable: ' + e.message); continue; }
  const { files, items } = boardItems(board);
  row.boardItems = items.length;
  const a = checkAssets(newest, items); row.boardImages = a.images;
  if (a.missing.length) row.problems.push(`${a.missing.length} image file(s) missing: ${a.missing.slice(0, 5).join(', ')}`);
  if (a.empty.length) row.problems.push(`${a.empty.length} image file(s) empty`);
  if (a.bad.length) row.problems.push(`${a.bad.length} image file(s) damaged (bytes don't match)`);
  const boardUpdated = Math.max(...files.map(x => x.updated || 0));
  row.converted = boardUpdated ? new Date(boardUpdated).toISOString() : null;

  if (f.type === 'Figma Make' || f.type === 'Buzz') {
    row.notes.push(`${f.type} file: Driftboard only has a preview picture and a link. Its real content stays in Figma.`);
  }
  // comments (all types the API accepts)
  try {
    const cm = (await api(`/v1/files/${f.key}/comments`)).comments || [];
    row.comments = cm.length;
    if (cm.length) { fs.writeFileSync(path.join(OUTDIR, 'comments', `${f.key}.json`), JSON.stringify({ file: f.name, link: f.link, comments: cm }, null, 1)); row.notes.push(`${cm.length} comment(s) in Figma (Driftboard has no comments; saved to audit\\comments\\${f.key}.json)`); }
  } catch (e) { row.comments = null; }

  if (f.type === 'Slides') {
    const ex = slidesExtract(f.key);
    const deck = files[0] || {}; const bslides = deck.slides || [];
    if (ex) {
      row.figmaSlides = ex.length;
      if (ex.length !== bslides.length) row.problems.push(`deck has ${bslides.length} slides, extraction has ${ex.length}`);
      const corpus = boardText(items, files);
      const lost = [];
      ex.forEach((s, i) => (s.items || []).forEach(it => { for (const l of String(it.text || '').split('\n').map(x => norm(x).toLowerCase()).filter(Boolean)) if (!corpus.includes(l)) lost.push(`slide ${i + 1}: ${l.slice(0, 80)}`); }));
      if (lost.length) row.problems.push(`${lost.length} text line(s) from the extraction not in the deck: ${lost.slice(0, 6).join(' | ')}`);
      const exImgs = ex.reduce((n, s) => n + (s.items || []).filter(it => it.type === 'image').length, 0);
      row.figmaImages = exImgs;
      const bImgs = bslides.reduce((n, s) => n + (s.items || []).filter(it => it.type === 'image').length, 0);
      if (bImgs < exImgs) row.problems.push(`deck has ${bImgs} pictures, extraction has ${exImgs}`);
    } else row.notes.push('Slides deck: no extraction folder given, only images were checked');
    try { const meta = await api(`/v1/files/${f.key}/meta`); const t = meta.file?.last_touched_at || meta.last_touched_at; if (t) { row.figmaModified = t; } } catch { }
    if (!row.figmaModified && lm.has(f.key)) row.figmaModified = lm.get(f.key);
    if (row.figmaModified && Date.parse(row.figmaModified) > Date.parse('2026-12-07T23:59:59Z')) row.problems.push(`deck changed in Figma on ${row.figmaModified.slice(0, 10)}, after it was extracted (Dec 7)`);
    continue;
  }
  if (f.type === 'Figma Make' || f.type === 'Buzz') continue;

  let doc;
  try { doc = await api(`/v1/files/${f.key}`); }
  catch (e) { row.problems.push('Figma file could not be read: ' + e.message); continue; }
  row.figmaModified = doc.lastModified;
  if (Date.parse(doc.lastModified) > boardUpdated + 60000) row.problems.push(`changed in Figma on ${doc.lastModified.slice(0, 10)}, after this board was made (${row.converted ? row.converted.slice(0, 10) : '?'})`);
  const ids = new Set(items.map(i => i.id));
  const corpus = boardText(items, files);
  const s = scanDoc(doc, f.key, ids, corpus, renderedIds(items));
  Object.assign(row, { figmaPages: s.pages, figmaLayers: s.layers, figmaTexts: s.texts, figmaImages: s.images, features: s.features });
  const boardPages = files.reduce((t, x) => t + (x.pages ? x.pages.length : 1), 0);
  if (s.pages && boardPages !== s.pages) row.problems.push(`Figma has ${s.pages} page(s) with content, Driftboard has ${boardPages}`);
  if (s.missingLayers.length) row.problems.push(`${s.missingLayers.length} Figma layer(s) with no Driftboard item, e.g. ${s.missingLayers.slice(0, 5).map(m => `${m.type} "${(m.name || '').slice(0, 30)}" (${m.id}, ${m.where})`).join('; ')}`);
  if (s.missingText.length) row.problems.push(`${s.missingText.length} text layer(s) whose words are not on the board, e.g. ${s.missingText.slice(0, 5).map(m => `"${m.text}" (${m.id})`).join('; ')}`);
  row.missing = { layers: s.missingLayers, text: s.missingText };
  const fx = s.features;
  if (fx['prototype interactions'] || fx['prototype links']) row.notes.push(`${(fx['prototype interactions'] || 0) + (fx['prototype links'] || 0)} prototype interaction(s): Driftboard has no prototyping, so these clicks/flows are not carried over`);
  const bc = { comp: items.filter(i => i.component).length, inst: items.filter(i => i.instanceOf).length, al: items.filter(i => i.layout).length, sty: items.filter(i => i.fillStyle || i.strokeStyle || i.inkStyle || i.textStyle).length };
  if (fx.components || fx.instances) row.notes.push(`components: ${bc.comp} of ${fx.components || 0} are components in Driftboard; instances: ${bc.inst} of ${fx.instances || 0} are linked (the rest are exact plain copies)`);
  if (fx['auto layout frames']) row.notes.push(`auto layout: ${bc.al} of ${fx['auto layout frames']} frames re-flow in Driftboard (the rest keep fixed positions)`);
  if (fx['layers using styles']) row.notes.push(`styles: ${bc.sty} of ${fx['layers using styles']} styled layers are linked to a Driftboard style`);
  if (fx['layers using variables']) row.notes.push(`${fx['layers using variables']} layer(s) use variables: came over as plain values`);
  for (const k of Object.keys(fx).filter(k => /became pictures/.test(k))) row.notes.push(`${fx[k]} ${k}`);
}

// files in Figma that the inventory doesn't list
const extra = teamFiles ? teamFiles.filter(t => !inv.some(f => f.key === t.key)) : null;
// boards on disk that match no inventory file
const orphan = boardFiles.filter(p => { const m = path.basename(p).match(/\[([0-9A-Za-z]{6})\]/); return !m || !inv.some(f => f.key.startsWith(m[1])); });

fs.writeFileSync(path.join(OUTDIR, 'audit.json'), JSON.stringify({ when: new Date().toISOString(), boards: BOARDS, files: report, notInInventory: extra, orphanBoards: orphan }, null, 1));
const md = [];
const bad = report.filter(r => r.problems.length);
md.push(`# Figma → Driftboard audit (${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC)`, '');
md.push(`${report.length} Figma files checked against ${boardFiles.length} board files in ${BOARDS}. ${bad.length} file(s) have problems. Took ${Math.round((Date.now() - t0) / 60000)} min.`, '');
if (extra) md.push(extra.length ? `**${extra.length} Figma file(s) are not in the inventory (never converted):**\n` + extra.map(e => `- ${e.project} / ${e.name} (edited ${String(e.last_modified).slice(0, 10)}) https://www.figma.com/file/${e.key}`).join('\n') + '\n' : 'Every file in your team projects is in the inventory. (Drafts can only be checked by hand.)\n');
if (orphan.length) md.push(`Board files on disk that match no Figma file: ${orphan.map(p => path.relative(BOARDS, p)).join(', ')}`, '');
md.push('## Problems', '');
for (const r of bad) { md.push(`### ${r.project} / ${r.name} (${r.type})`, r.link); for (const p of r.problems) md.push(`- ${p}`); md.push(''); }
if (!bad.length) md.push('None.', '');
md.push('## Things Driftboard does not carry over (by file)', '');
for (const r of report.filter(r => r.notes.length)) { md.push(`- **${r.project} / ${r.name}**: ${r.notes.join('; ')}`); }
md.push('', '## Every file', '', '| Project | File | Type | Figma layers | Board items | Figma images | Board images | Edited in Figma | Converted | Status |', '|---|---|---|---|---|---|---|---|---|---|');
for (const r of report) md.push(`| ${r.project} | ${r.name} | ${r.type} | ${r.figmaLayers ?? r.figmaSlides ?? ''} | ${r.boardItems ?? ''} | ${r.figmaImages ?? ''} | ${r.boardImages ?? ''} | ${(r.figmaModified || '').slice(0, 10)} | ${(r.converted || '').slice(0, 10)} | ${r.problems.length ? '⚠ ' + r.problems.length : 'OK'} |`);
fs.writeFileSync(path.join(OUTDIR, 'audit-report.md'), md.join('\n'));
log(`done: ${report.length} checked, ${bad.length} with problems. Report: ${path.join(OUTDIR, 'audit-report.md')}`);
