// Read-only scan of converted boards for images that will look wrong in Driftboard:
//  - zero-size items (REST sent an embed / link preview with empty bounds)
//  - plain images (no crop, no fit) whose box aspect differs from the picture's own aspect (a Figma crop that was read as a stretch)
// Usage: node find-distorted.mjs "<boards dir>" [--tol 0.03]
// Prints one line per flagged board, then a JSON line: {"keys":[...figma file keys...]}
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2] || 'E:\\Driftboard\\Figma boards';
const ti = process.argv.indexOf('--tol'); const TOL = ti > 0 ? +process.argv[ti + 1] : 0.03;

function imageSize(buf) {
  if (buf[0] === 0x89 && buf[1] === 0x50) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  if (buf.slice(0, 3).toString() === 'GIF') return { w: buf.readUInt16LE(6), h: buf.readUInt16LE(8) };
  if (buf.slice(8, 12).toString() === 'WEBP') {
    const k = buf.slice(12, 16).toString();
    if (k === 'VP8X') return { w: 1 + buf.readUIntLE(24, 3), h: 1 + buf.readUIntLE(27, 3) };
    if (k === 'VP8L') { const b = buf.readUInt32LE(21); return { w: 1 + (b & 0x3fff), h: 1 + ((b >> 14) & 0x3fff) }; }
    if (k === 'VP8 ') return { w: buf.readUInt16LE(26) & 0x3fff, h: buf.readUInt16LE(28) & 0x3fff };
  }
  if (buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const m = buf[i + 1];
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
        let w = buf.readUInt16BE(i + 7), h = buf.readUInt16BE(i + 5);
        return { w, h, jpeg: true };
      }
      i += 2 + buf.readUInt16BE(i + 2);
    }
  }
  return null; // svg or unknown: skip
}
// JPEG EXIF orientation 5-8 swaps width and height when shown
function jpegRotated(buf) {
  const i = buf.indexOf(Buffer.from('Exif\0\0')); if (i < 0 || i > 65536) return false;
  const t = i + 6, le = buf.slice(t, t + 2).toString() === 'II';
  const u16 = o => le ? buf.readUInt16LE(o) : buf.readUInt16BE(o), u32 = o => le ? buf.readUInt32LE(o) : buf.readUInt32BE(o);
  try { const ifd = t + u32(t + 4), n = u16(ifd); for (let k = 0; k < n; k++) { const e = ifd + 2 + k * 12; if (u16(e) === 0x0112) return u16(e + 8) >= 5; } } catch { }
  return false;
}

const sizeCache = new Map();
function assetSize(dir, src) {
  const fp = path.join(dir, src); if (sizeCache.has(fp)) return sizeCache.get(fp);
  let s = null;
  try { const fd = fs.openSync(fp, 'r'); const buf = Buffer.alloc(262144); const n = fs.readSync(fd, buf, 0, buf.length, 0); fs.closeSync(fd);
    s = imageSize(buf.subarray(0, n)); if (s && s.jpeg && jpegRotated(buf.subarray(0, n))) s = { w: s.h, h: s.w }; } catch { }
  sizeCache.set(fp, s); return s;
}
function* walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'assets') yield* walk(p); } else if (e.name.endsWith('.driftboard.json')) yield p; } }

const keys = new Set(); let boards = 0;
for (const fp of walk(root)) {
  boards++;
  let doc; try { doc = JSON.parse(fs.readFileSync(fp, 'utf8')); } catch { console.log('unreadable: ' + fp); continue; }
  const files = doc.files || [doc];
  let zero = 0, stretched = 0, key = null;
  for (const f of files) {
    if (f.kind === 'present') continue; // Slides decks are rebuilt by slides-build, not this converter
    const m = /^fg([A-Za-z0-9]{22,})/.exec(f.id || ''); if (m) key = key || m[1];
    const lists = [f.items || [], ...(f.pages || []).map(p => p.items || [])];
    for (const items of lists) for (const it of items) {
      if (it.type !== 'image' || !it.src) continue;
      if (!(it.w > 0) || !(it.h > 0)) { zero++; continue; }
      if (it.crop || it.fit || it.rot) continue;
      const s = assetSize(path.dirname(fp), it.src); if (!s || !s.w || !s.h) continue;
      const r = (it.w / it.h) / (s.w / s.h); if (Math.abs(r - 1) > TOL) stretched++;
    }
  }
  if ((zero || stretched) && key) { keys.add(key); console.log(`${path.relative(root, fp)}: ${stretched} stretched, ${zero} zero-size`); }
}
console.log(`scanned ${boards} boards, flagged ${keys.size}`);
console.log(JSON.stringify({ keys: [...keys] }));
