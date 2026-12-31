'use strict';
/* Driftboard: a personal Jam / Design / Present app. Everything is stored on this device (IndexedDB). */

/* ---------- constants ---------- */
const FILLS=['#FFE58A','#FFC9A0','#FFB8CF','#BDE8B4','#B3D7FF','#D9C9FF','#ECE9E3','#FFFFFF'];
const INKS=['#1f1d1a','#e0533d','#2f6fe4','#2e9b57','#e8901f','#8a52e0'];
const SLIDE={w:1920,h:1080};
const HL_INKS=['#FFE14D','#9EF08A','#FF9EC8','#8FD3FF','#FFB870','#C9A8FF'];
const WASHI=['#F7C6C6','#F9DE9C','#BFE3C0','#BCD8F2','#D9C8F0','#F3C7A8'];
const SECTION_FILLS=['#FFF3C4','#FFE4D1','#FFE0EA','#DFF3DA','#DCEBFF','#ECE3FF','#EFEDE8','#FFFFFF'];
const SECTION_INK={'#FFF3C4':'#8a6a00','#FFE4D1':'#9a4a1c','#FFE0EA':'#9c2f5a','#DFF3DA':'#2f6b2a','#DCEBFF':'#2752a8','#ECE3FF':'#5b3aa6','#EFEDE8':'#5b574f','#FFFFFF':'#5b574f'};
const FRAME_PRESETS=[['Phone',390,844],['Tablet',834,1194],['Laptop',1280,800],['Desktop',1440,1024],['Slide 16:9',1920,1080],['Square post',1080,1080],['A4 page',595,842]];
const NS='http://www.w3.org/2000/svg';
const $=s=>document.querySelector(s);
const stage=$('#stage'),world=$('#world'),overlay=$('#overlay'),grid=$('#grid'),editor=$('#editor');
const uid=()=>Math.random().toString(36).slice(2,10)+Date.now().toString(36).slice(-4);
const safeUrl=u=>{u=String(u||'').trim();if(!/^[a-z][a-z0-9+.-]*:/i.test(u))u='https://'+u;return /^(https?|mailto):/i.test(u)?u:'about:blank'};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const isTouchDevice=matchMedia('(pointer:coarse)').matches;
const narrow=()=>innerWidth<=760;

const TOOLS={
  select:['Select (V)','<path d="M5 3l13 8-6 1.5L9 19z"/>'],
  hand:['Hand (H)','<path d="M8 13V5.5a1.5 1.5 0 013 0V12M11 11.5V4a1.5 1.5 0 013 0v8M14 11.5V5.5a1.5 1.5 0 013 0V14c0 4-2.5 7-6 7-2.5 0-4-1-5.5-3L3 14.5a1.5 1.5 0 012.3-2L8 15"/>'],
  section:['Section (X)','<rect x="3" y="6" width="18" height="14" rx="2"/><path d="M3 6V5a1 1 0 011-1h6l1 2"/>'],
  table:['Table','<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 4v16M15 4v16"/>'],
  highlighter:['Highlighter (Shift+B)','<path d="M9 14l-4 4v2h4l4-4"/><path d="M9 14l7-9 4 4-9 7z"/><path d="M4 21h16" opacity=".5"/>'],
  washi:['Washi tape (W)','<path d="M3 15l14-10 4 5-14 10z"/><path d="M8 12l3 4M12 9l3 4" opacity=".6"/>'],
  eraser:['Eraser (E)','<path d="M8 20h12"/><path d="M5 15l9-10 6 6-9 9H9z"/><path d="M9 11l6 6"/>'],
  link:['Link card (K)','<path d="M10 14a4 4 0 006 0l3-3a4 4 0 00-6-6l-1 1"/><path d="M14 10a4 4 0 00-6 0l-3 3a4 4 0 006 6l1-1"/>'],
  frame:['Frame (F)','<path d="M7 3v18M17 3v18M3 7h18M3 17h18"/>'],
  sticky:['Sticky note (S)','<path d="M4 4h16v10l-6 6H4z"/><path d="M14 20v-6h6"/>'],
  rect:['Rectangle (R)','<rect x="4" y="5" width="16" height="14" rx="2"/>'],
  ellipse:['Ellipse (O)','<ellipse cx="12" cy="12" rx="8.5" ry="7"/>'],
  diamond:['Diamond (D)','<path d="M12 3l9 9-9 9-9-9z"/>'],
  text:['Text (T)','<path d="M5 6V4h14v2M12 4v16M9 20h6"/>'],
  path:['Pen (P): click for corners, drag for curves','<path d="M12 3l6 9-6 9-6-9z"/><circle cx="12" cy="12" r="1.6"/><path d="M12 21v-7"/>'],
  pen:['Marker (B)','<path d="M4 20c3-1 4-3 6-6s5-8 8-9 2 3-1 6-7 5-9 6"/>'],
  connector:['Connector / arrow (L)','<circle cx="5" cy="19" r="2"/><path d="M6.5 17.5L18 6"/><path d="M12 5h7v7"/>'],
  image:['Image','<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>'],
  video:['Video','<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9.2v5.6l4.8-2.8z"/>'],
};
const MODE_TOOLS={
  jam:['select','hand','|','section','sticky','rect','ellipse','diamond','text','table','connector','|','pen','highlighter','washi','eraser','|','link','image','video'],
  design:['select','hand','|','frame','rect','ellipse','text','path','pen','connector','image','video'],
  present:['select','hand','|','text','rect','ellipse','diamond','connector','path','pen','image','video','sticky'],
};
const KEYMAP={p:'path',w:'washi',e:'eraser',k:'link',x:'section',v:'select',h:'hand',f:'frame',s:'sticky',n:'sticky',r:'rect',o:'ellipse',d:'diamond',t:'text',b:'pen',l:'connector'};
const KIND_LABEL={jam:['Boards','New board','Untitled board'],design:['Design files','New design file','Untitled design'],present:['Decks','New deck','Untitled deck']};
const HELP={
  jam:'Hold Space and drag to pan (or use two fingers). Drag a box over several things to select them: Tidy up and Arrange line them up, and a corner of the box scales them all together (add Alt to scale from the middle). Pinch or Ctrl/⌘+scroll to zoom. Double-click empty space for a sticky. Double-click or double-tap anything to edit its text. Sections (X) group things: drag a section by its name tab and everything inside moves with it; pick its colour below. Group: Ctrl/⌘+G (Shift to ungroup). Lock: Ctrl/⌘+Shift+L. Ctrl/⌘+\' toggles the dot grid. Paste a web address to make a link card. To crop a selected image, hold Ctrl/⌘ and drag an edge or corner (add Alt for both sides); Ctrl/⌘-drag the picture itself to slide it inside the crop. Keys: V select, H hand, X section, B pen, Shift+B highlighter, W washi tape, E eraser, K link, S sticky, R rect, O ellipse, D diamond, T text, L connector, ⌘D duplicate, Delete removes.',
  design:'Prototype: switch the right panel to Prototype (Shift+E), select a layer and drag its blue ⊕ onto a frame to link them, then press ▶ Play (Ctrl/⌘+Enter). Pen (P): click to place corners, drag to pull out curves, click the first point to close the shape, Enter or Esc to finish. Double-click a vector (or press Enter) to edit its points. Constraints (right panel) say how layers follow their frame when it is resized; hold Ctrl/⌘ to resize a frame alone. Double-click inside an instance to change its text, colours or images. Draw a Frame (F) to make an artboard; things inside it move with it. Click a frame tool once for a phone-sized frame, or pick a preset in the inspector. To crop a selected image, hold Ctrl/⌘ and drag an edge or corner (add Alt for both sides); Ctrl/⌘-drag the picture itself to slide it inside the crop. Hold Shift while resizing to keep proportions. Alt-drag duplicates. Select several layers and drag a corner of their box to scale them together, or use Tidy up in the right panel. Arrow keys nudge (Shift = 10). Things snap to edges and centres of other layers.',
  present:'Each slide is 1920×1080. Add slides in the left panel. Press Present (or P) to play full screen; use arrow keys, click or swipe to move between slides, Esc to stop. To crop a selected image, hold Ctrl/⌘ and drag an edge or corner (add Alt for both sides); Ctrl/⌘-drag the picture itself to slide it inside the crop. Export the deck as a PDF from the menu.',
};

/* ---------- storage ---------- */
const DB={
  db:null,
  open(){return new Promise((res,rej)=>{const r=indexedDB.open('driftboard',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>{this.db=r.result;res()};r.onerror=()=>rej(r.error)})},
  get(k){return new Promise((res,rej)=>{const r=this.db.transaction('kv').objectStore('kv').get(k);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})},
  getMany(ks){return new Promise((res,rej)=>{const out=new Array(ks.length);if(!ks.length)return res(out);const t=this.db.transaction('kv');const st=t.objectStore('kv');ks.forEach((k,i)=>{st.get(k).onsuccess=e=>{out[i]=e.target.result}});t.oncomplete=()=>res(out);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)})},
  keys(prefix){return new Promise((res,rej)=>{if(!this.db)return res([]);const r=this.db.transaction('kv').objectStore('kv').getAllKeys(IDBKeyRange.bound(prefix,prefix+'\uffff'));r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)})},
  set(k,v){return this.batch([[k,v]])},
  batch(puts,dels=[]){return new Promise((res,rej)=>{if(!this.db)return res();const t=this.db.transaction('kv','readwrite');const st=t.objectStore('kv');for(const [k,v] of puts)st.put(v,k);for(const k of dels)st.delete(k);// a key or an IDBKeyRange
t.oncomplete=()=>res();t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error||new Error('storage full?'))})}
};


/* ---------- image assets ----------
   Images are stored once each as Blobs (key 'asset:<sha1>.<ext>', original bytes, never downscaled).
   Items point at them with src 'assets/<sha1>.<ext>'. data: and https: srcs still work as before. */
const ASSET_RE=/^assets\/([^\/?#]+)$/;
const EXT_TYPE={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',gif:'image/gif',webp:'image/webp',svg:'image/svg+xml',avif:'image/avif',bmp:'image/bmp',ico:'image/x-icon',mp4:'video/mp4',m4v:'video/mp4',webm:'video/webm',mov:'video/quicktime',ogv:'video/ogg',mkv:'video/x-matroska'};
const TYPE_EXT={'image/png':'png','image/jpeg':'jpg','image/gif':'gif','image/webp':'webp','image/svg+xml':'svg','image/avif':'avif','image/bmp':'bmp','image/x-icon':'ico','video/mp4':'mp4','video/webm':'webm','video/quicktime':'mov','video/ogg':'ogv','video/x-matroska':'mkv','video/x-m4v':'m4v'};
const VIDEO_RE=/\.(mp4|m4v|webm|mov|ogv|mkv)$/i;
const knownAssets=new Set(),assetURL=new Map(),assetLoads=new Map(),urlToAsset=new Map();let noAssets=false;
const isAsset=v=>typeof v==='string'&&ASSET_RE.test(v);
function loadAsset(n){if(assetURL.has(n))return Promise.resolve(assetURL.get(n));if(!assetLoads.has(n))assetLoads.set(n,DB.get('asset:'+n).then(b=>{if(!b)return'';const u=URL.createObjectURL(b);assetURL.set(n,u);urlToAsset.set(u,n);assetsArrived();return u}).catch(()=>''));return assetLoads.get(n)}
let arriveT=0;function assetsArrived(){if(arriveT)return;arriveT=setTimeout(()=>{arriveT=0;if(file&&S.active!=='home'){render();refreshSlideThumbs()}if($('#player').classList.contains('show'))showPlay(0)},30)}
/* Far-zoom previews. Each raster image gets two small copies, made once off the main thread and kept in IndexedDB:
   'mini:<name>' (≤192px) for images a few dozen px on screen, 'thumb:<name>' (≤1024px) for mid sizes.
   Up close, in the player and in exports the original file is used. Previews never replace the original. */
const THUMB=1024,THUMB_AT=900,MINI=192,MINI_AT=150;let lodZ=0;
const prevURL={thumb:new Map(),mini:new Map()};const prevHave={thumb:null,mini:null};
const prevQ=[];const prevJobs=new Map();let prevRunning=0;const PREV_PAR=Math.max(2,Math.min(6,(navigator.hardwareConcurrency||4)-2));
// worker: decode once, then post each size as soon as it is ready (smallest first). JPEG sources stay JPEG (no alpha, much faster to encode).
const PREV_WORKER=`self.onmessage=async e=>{const {id,blob,sizes}=e.data;try{const bm=await createImageBitmap(blob);const W=bm.width,H=bm.height;const jpg=/jpe?g/.test(blob.type);
  for(const s of sizes){const k=s/Math.max(W,H);if(k>=1){self.postMessage({id,s,b:'orig'});continue}const w=Math.max(1,Math.round(W*k)),h=Math.max(1,Math.round(H*k));
    const r=await createImageBitmap(bm,{resizeWidth:w,resizeHeight:h,resizeQuality:'high'});const c=new OffscreenCanvas(w,h);c.getContext('2d').drawImage(r,0,0);r.close();
    self.postMessage({id,s,b:await c.convertToBlob(jpg?{type:'image/jpeg',quality:.88}:{type:'image/webp',quality:s<=256?.8:.9})})}bm.close();self.postMessage({id,done:true})}catch(err){self.postMessage({id,err:String(err&&err.message||err)})}}`;
let prevWorkers=null;
function prevWorker(){if(prevWorkers===null){prevWorkers=[];try{if(typeof OffscreenCanvas!=='undefined'){const u=URL.createObjectURL(new Blob([PREV_WORKER],{type:'text/javascript'}));for(let i=0;i<PREV_PAR;i++){const w=new Worker(u);w.busy=false;w.cb=new Map();w.onmessage=e=>{const f=w.cb.get(e.data.id);if(f)f(e.data)};w.onerror=()=>{w.dead=true;prevWorkers.splice(prevWorkers.indexOf(w)>>>0,1);for(const f of [...w.cb.values()])f({err:'worker'});w.cb.clear()};prevWorkers.push(w)}}}catch(e){prevWorkers=[]}}
  return prevWorkers.find(w=>!w.busy)||null}
// shrink one blob to the given sizes (smallest first); onSize(size, Blob|'orig') is called as each one is ready
async function shrinkBlob(blob,sizes,onSize){const w=prevWorker();sizes=[...sizes].sort((a,b)=>a-b);
  if(w){w.busy=true;const id=Math.random().toString(36).slice(2);
    try{await new Promise((res,rej)=>{if(w.dead)return rej(new Error('worker'));let ch=Promise.resolve();w.cb.set(id,d=>{if(d.err){w.cb.delete(id);rej(new Error(d.err))}else if(d.done){w.cb.delete(id);ch.then(res,rej)}else ch=ch.then(()=>onSize(d.s,d.b))});w.postMessage({id,blob,sizes})})}
    catch(e){if(!w.dead)throw e;return shrinkBlob(blob,sizes,onSize)}finally{w.busy=false}return}
  const bm=await createImageBitmap(blob);const jpg=/jpe?g/.test(blob.type);
  try{for(const s of sizes){const k=s/Math.max(bm.width,bm.height);if(k>=1){await onSize(s,'orig');continue}const c=document.createElement('canvas');c.width=Math.max(1,Math.round(bm.width*k));c.height=Math.max(1,Math.round(bm.height*k));
    const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(bm,0,0,c.width,c.height);await onSize(s,await new Promise(r=>c.toBlob(b=>r(b||'orig'),jpg?'image/jpeg':'image/webp',jpg?.88:s<=256?.8:.9)))}}finally{bm.close()}}
const prevKey=(tier,n)=>tier+':'+n;
let haveP=null;const haveWait=new Set();
function loadHave(){return haveP||(haveP=loadHave0())}
async function loadHave0(){if(!prevHave.thumb){const [a,b]=await Promise.all([DB.keys('thumb:'),DB.keys('mini:')]);prevHave.thumb=new Set(a.map(k=>k.slice(6)));prevHave.mini=new Set(b.map(k=>k.slice(5)))}}
// make (or read) the previews of asset n; resolves when both tiers are known
function ensurePreview(n,urgent,tier){if(!prevHave.mini){if(!haveWait.has(n)){haveWait.add(n);loadHave().then(()=>{haveWait.delete(n);ensurePreview(n,urgent,tier)})}return loadHave()}
  if(prevHave.mini&&prevHave.mini.has(n)&&prevHave.thumb.has(n)&&!prevJobs.has(n)){const j={n,urgent:true,only:tier};j.p=runPrev(j).catch(()=>{}).finally(()=>prevJobs.delete(n));prevJobs.set(n,j);return j.p}
  let j=prevJobs.get(n);if(j){if(urgent&&!j.urgent){j.urgent=true;const i=prevQ.indexOf(j);if(i>=0){prevQ.splice(i,1);prevQ.push(j)}}return j.p}
  j={n,urgent:!!urgent};j.p=new Promise(r=>j.done=r);prevJobs.set(n,j);if(urgent)prevQ.push(j);else prevQ.unshift(j);pumpPrev();return j.p}
function pumpPrev(){while(prevRunning<PREV_PAR&&prevQ.length){const j=prevQ.pop();prevRunning++;runPrev(j).catch(e=>{console.warn('preview failed',j.n,e);prevURL.thumb.set(j.n,null);prevURL.mini.set(j.n,null)}).finally(()=>{prevRunning--;j.done();pumpPrev()})}}
async function runPrev(j){const n=j.n;await loadHave();
  const urlFor=async(tier,b)=>b==='orig'?await loadAsset(n):URL.createObjectURL(b);
  let need=[];for(const t of j.only?[j.only]:['mini','thumb'])if(!prevURL[t].has(n)){if(prevHave[t].has(n)){const b=await DB.get(prevKey(t,n));if(b){prevURL[t].set(n,await urlFor(t,b));continue}}need.push(t)}
  if(need.length){// shrink from the existing 1024 preview when only the mini is missing, else from the original
    let src=null;if(need.length===1&&need[0]==='mini'){const tb=await DB.get(prevKey('thumb',n));if(tb&&tb!=='orig')src=tb}
    if(!src)src=await DB.get('asset:'+n);if(!src){need.forEach(t=>prevURL[t].set(n,null));return}
    await shrinkBlob(src,need.map(t=>t==='mini'?MINI:THUMB),async(size,b)=>{const t=size===MINI?'mini':'thumb';prevURL[t].set(n,await urlFor(t,b));assetsArrived();
      await DB.batch([[prevKey(t,n),b]]);prevHave[t].add(n)})}
  assetsArrived()}
// queue previews for every image of a board in the background, so zooming out later is instant
let prefetchT=0;
function prefetchPreviews(f){clearTimeout(prefetchT);prefetchT=setTimeout(async()=>{await loadHave();const ns=new Set();imageRefs(f,(it,k)=>{const v=it[k];if(isAsset(v)){const n=v.slice(7);if(!/\.(svg|gif)$/.test(n)&&!VIDEO_RE.test(n)&&!(prevHave.mini.has(n)&&prevHave.thumb.has(n)))ns.add(n)}});
  for(const n of ns)ensurePreview(n,false)},1500)}
// the href to draw for a src ('' while an asset is still loading or is missing). px = drawn size on screen, 0 = full quality
let thumbImgs=null;// asset name → data: URL of its mini preview, while a Home card is being drawn
let missSrc=0;
function srcOf(v,px){const u=srcOf0(v,px);if(!u&&v)missSrc++;return u}
function srcOf0(v,px){if(!v)return'';if(!isAsset(v))return v;if(noAssets)return thumbImgs&&thumbImgs.get(v.slice(7))||'';const n=v.slice(7);
  const m=prevURL.mini.get(n),t=prevURL.thumb.get(n),o=assetURL.get(n);
  if(px&&px<THUMB_AT&&!/\.(svg|gif)$/.test(n)){
    const tier=px<MINI_AT?'mini':'thumb';if((tier==='mini'?m:t)===undefined)ensurePreview(n,true,tier);
    if(px<MINI_AT)return m||t||o||'';
    return t||o||(t===null?(loadAsset(n),''):m||'')}
  return o||(loadAsset(n),t||m||'')}
async function sha1Hex(buf){const d=await crypto.subtle.digest('SHA-1',buf);return[...new Uint8Array(d)].map(b=>b.toString(16).padStart(2,'0')).join('')}
// store a Blob as an asset (de-duplicated); returns its src 'assets/<name>'
async function storeAsset(blob,nameHint){const base=(nameHint||'').split('/').pop().toLowerCase();const hx=base.split('.').pop();
  let ext=EXT_TYPE[hx]?hx:TYPE_EXT[blob.type]||'bin';if(ext==='jpeg')ext='jpg';
  const name=/^[0-9a-f]{40}\.[a-z0-9]+$/.test(base)?base:(await sha1Hex(await blob.arrayBuffer()))+'.'+ext;
  if(!knownAssets.has(name)){const type=EXT_TYPE[ext]||blob.type||'application/octet-stream';if(blob.type!==type)blob=new Blob([blob],{type});await DB.batch([['asset:'+name,blob]]);knownAssets.add(name)}freshAssets.add(name);
  return'assets/'+name}
async function dataToAsset(v){return storeAsset(await (await fetch(v)).blob())}
function itemLists(f){return f.slides?f.slides.map(s=>s.items):[f.items||[],...(f.pages||[]).filter((p,i)=>i!==(f.page||0)&&Array.isArray(p.items)).map(p=>p.items)]}
function imageRefs(f,fn){for(const list of itemLists(f))for(const it of list){if(it.type==='image')fn(it,'src');else if(it.type==='link'&&it.image)fn(it,'image');else if(it.type==='video'){fn(it,'src');if(it.poster)fn(it,'poster')}}}
// move data: images into the asset store, and resolve relative paths with lookup(path) -> Blob|null. Returns how many could not be found.
async function internalize(f,lookup,onImage){let missing=0,changed=false;const jobs=[];imageRefs(f,(it,k)=>jobs.push([it,k]));
  for(const [it,k] of jobs){const v=it[k];if(!v||typeof v!=='string')continue;
    try{if(v.startsWith('data:')){it[k]=await dataToAsset(v);changed=true}
      else if(isAsset(v)&&/^[0-9a-f]{40}\.[a-z0-9]+$/.test(v.slice(7))&&knownAssets.has(v.slice(7))){}
      else if(!/^(https?:|blob:)/i.test(v)){const b=lookup?await lookup(v):null;if(b){const nv=await storeAsset(b,v);if(nv!==v){it[k]=nv;changed=true}else knownAssets.add(nv.slice(7))}else if(!(isAsset(v)&&knownAssets.has(v.slice(7))))missing++}}
    catch(e){console.warn('image not stored',e);missing++}
    if(onImage)onImage()}
  return{missing,changed}}
// remove folders (from the given set, or all if none given) that hold no files at any depth
function pruneEmptyFolders(only){const used=new Set();for(const f of S.files){let id=f.folder,n=0;while(id&&n++<50){used.add(id);const fo=folderById(id);id=fo&&fo.parent}}
  const before=S.folders.length;S.folders=S.folders.filter(fo=>used.has(fo.id)||(only&&!only.has(fo.id)));if(homeView.folder&&!folderById(homeView.folder))homeView.folder=null;return before-S.folders.length}
function contentHash(f){const t=JSON.stringify(f.pages?[f.pages.map((p,i)=>i===(f.page||0)?f.items:(p.items||null)),f.slides||null]:[f.items||null,f.slides||null]);let h=0x811c9dc5;for(let i=0;i<t.length;i++){h^=t.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)+':'+t.length}
function blobToDataURL(b){return new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);r.readAsDataURL(b)})}
// make sure every asset used by a file is loaded (for exports)
async function ensureAssets(f){const ns=new Set();imageRefs(f,(it,k)=>{if(isAsset(it[k]))ns.add(it[k].slice(7))});await Promise.all([...ns].map(loadAsset))}
// swap object URLs in exported markup for data: URLs so the export stands alone
async function inlineAssets(str){const urls=[...new Set(str.match(/blob:[^"'\s)<>]+/g)||[])];for(const u of urls){const n=urlToAsset.get(u);if(!n)continue;const b=await DB.get('asset:'+n);if(b)str=str.split(u).join(await blobToDataURL(b))}return str}
/* Asset upkeep: drop stored images that no board uses any more. Each board's save also writes a small 'refs:<id>' record
   (the images and fonts it uses, and whether it still holds embedded data: images), so this check reads those small records
   instead of every board's content. A board without one (saved by an older version) is read once, on its own, to make it. */
const freshAssets=new Set();let upkeepP=null,boardFonts=new Set();
function refsOf(f){const a=new Set();let d=false;imageRefs(f,(it,k)=>{const v=it[k];if(isAsset(v))a.add(v.slice(7));else if(typeof v==='string'&&v.startsWith('data:'))d=true});
  const fo=new Set();for(const list of itemLists(f))for(const i of list){const add=t=>{if(t&&t.font)fo.add(t.font)};add(i);(i.runs||[]).forEach(add);if(i.cells)i.cells.forEach(r=>r.forEach(c=>{add(c);(c.runs||[]).forEach(add)}))}
  return{a:[...a],d,fo:[...fo]}}
function gcAssets(){if(!upkeepP)upkeepP=assetUpkeep().catch(e=>console.warn('asset upkeep',e)).finally(()=>{upkeepP=null});return upkeepP}
async function assetUpkeep(){freshAssets.clear();const used=new Set(),fonts=new Set();let ok=true;
  const files=[...S.files];const recs=await DB.getMany(files.map(f=>'refs:'+f.id));
  for(let i=0;i<files.length;i++){const f=files[i];if(!S.files.includes(f))continue;let r=recs[i];
    if(!lazyFiles.has(f)){r=refsOf(f)}
    else if(!r){const c=await loadBody(f.id,true).catch(e=>{console.warn('board',f.name,e);return null});if(!c){ok=false;continue}
      r=refsOf(c);if(lazyFiles.has(f))await DB.batch([['refs:'+f.id,r]]).catch(()=>{});await new Promise(res=>setTimeout(res,30))}
    if(r.d){// embedded data: images (older boards): move them into the asset store
      bodyHold++;try{await ensureBody(f);const x=await internalize(f,null);if(x.changed){dirtyIds.add(f.id);await persist();thumbCache.clear()}r=refsOf(f)}finally{bodyHold--}}
    r.a.forEach(n=>used.add(n));(r.fo||[]).forEach(n=>fonts.add(n))}
  boardFonts=fonts;if(!ok)return;
  // boards edited while this ran, and images that undo/redo could bring back, count as used too
  for(const f of S.files)if(!lazyFiles.has(f))refsOf(f).a.forEach(n=>used.add(n));
  for(const h of histMap.values())for(const sn of [...h.h,...h.f]){const L=typeof sn==='string'?JSON.parse(sn):sn.items;imageRefs({items:L},(it,k)=>{if(isAsset(it[k]))used.add(it[k].slice(7))})}
  const keys=await DB.keys('asset:');keys.forEach(k=>knownAssets.add(k.slice(6)));const keep=n=>used.has(n)||freshAssets.has(n);const dead=keys.filter(k=>!keep(k.slice(6)));
  const deadT=[...(await DB.keys('thumb:')).filter(k=>!keep(k.slice(6))),...(await DB.keys('mini:')).filter(k=>!keep(k.slice(5)))];
  if(dead.length||deadT.length){await DB.batch([],[...dead,...deadT]);dead.forEach(k=>knownAssets.delete(k.slice(6)))}}
/* --- zip (backups with an assets/ folder) --- */
const CRC_T=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u8){let c=~0;for(let i=0;i<u8.length;i++)c=CRC_T[(c^u8[i])&255]^(c>>>8);return(~c)>>>0}
async function makeZip(entries){const parts=[],cd=[];let off=0,cdSize=0;const te=new TextEncoder();
  for(const e of entries){const len=e.blob.size;const crc=crc32(new Uint8Array(await e.blob.arrayBuffer()));const nm=te.encode(e.name);
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,0x21,true);h.setUint32(14,crc,true);h.setUint32(18,len,true);h.setUint32(22,len,true);h.setUint16(26,nm.length,true);
    parts.push(h,nm,e.blob);
    const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(14,0x21,true);c.setUint32(16,crc,true);c.setUint32(20,len,true);c.setUint32(24,len,true);c.setUint16(28,nm.length,true);c.setUint32(42,off,true);
    cd.push(c,nm);cdSize+=46+nm.length;off+=30+nm.length+len;if(off>0xfffffff0)throw new Error('backup is over 4 GB; back up folders separately')}
  const z=new DataView(new ArrayBuffer(22));z.setUint32(0,0x06054b50,true);z.setUint16(8,entries.length,true);z.setUint16(10,entries.length,true);z.setUint32(12,cdSize,true);z.setUint32(16,off,true);
  return new Blob([...parts,...cd,z],{type:'application/zip'})}
async function readZip(file){const size=file.size,tl=Math.min(size,65557);const tail=new DataView(await file.slice(size-tl).arrayBuffer());
  let e=-1;for(let i=tl-22;i>=0;i--)if(tail.getUint32(i,true)===0x06054b50){e=i;break}if(e<0)throw new Error('not a zip file');
  let n=tail.getUint16(e+10,true),cdSize=tail.getUint32(e+12,true),cdOff=tail.getUint32(e+16,true);
  if((cdOff===0xffffffff||n===0xffff)&&e>=20&&tail.getUint32(e-20,true)===0x07064b50){const z64=Number(tail.getBigUint64(e-12,true));const d=new DataView(await file.slice(z64,z64+56).arrayBuffer());n=Number(d.getBigUint64(32,true));cdSize=Number(d.getBigUint64(40,true));cdOff=Number(d.getBigUint64(48,true))}
  const cd=new DataView(await file.slice(cdOff,cdOff+cdSize).arrayBuffer());const td=new TextDecoder();const map=new Map();let p=0;
  for(let k=0;k<n&&p+46<=cd.byteLength;k++){if(cd.getUint32(p,true)!==0x02014b50)break;const method=cd.getUint16(p+10,true);let cs=cd.getUint32(p+20,true),us=cd.getUint32(p+24,true);const nl=cd.getUint16(p+28,true),el=cd.getUint16(p+30,true),cl=cd.getUint16(p+32,true);let lho=cd.getUint32(p+42,true);
    const name=td.decode(new Uint8Array(cd.buffer,p+46,nl));let x=p+46+nl;const xe=x+el;
    while(x+4<=xe){const id=cd.getUint16(x,true),sz=cd.getUint16(x+2,true);if(id===1){let q=x+4;if(us===0xffffffff){us=Number(cd.getBigUint64(q,true));q+=8}if(cs===0xffffffff){cs=Number(cd.getBigUint64(q,true));q+=8}if(lho===0xffffffff){lho=Number(cd.getBigUint64(q,true))}}x+=4+sz}
    p=xe+cl;if(!name.endsWith('/'))map.set(name.replace(/\\/g,'/'),{method,cs,lho})}
  const get=async ent=>{const h=new DataView(await file.slice(ent.lho,ent.lho+30).arrayBuffer());const st=ent.lho+30+h.getUint16(26,true)+h.getUint16(28,true);const raw=file.slice(st,st+ent.cs);
    if(ent.method===0)return raw;if(ent.method===8)return new Response(raw.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();throw new Error('unsupported zip compression')};
  return{names:[...map.keys()],get:async nm=>{const ent=map.get(nm);return ent?get(ent):null}}}
function normPath(p){const out=[];for(const s of p.split('/')){if(!s||s==='.')continue;if(s==='..')out.pop();else out.push(s)}return out.join('/')}

/* ---------- state ---------- */
let S={v:2,files:[],last:{},mode:'jam'};
let file=null;            // current file
let ctx=null;             // object holding .items (file, or current slide)
let view={x:0,y:0,z:1};   // screen = world*z + (x,y)
let mode='jam',tool='select',sel=new Set(),clip=null,guides=[];
const histMap=new Map();
const H=()=>{const hk=ctx===file&&file&&file.pages?ctx.id+':p'+(file.page||0):ctx.id;let h=histMap.get(hk);if(!h){h={h:[],f:[]};histMap.set(hk,h)}return h};
const items=()=>ctx.items;

function newFile(kind,name){
  const f={id:uid(),kind,name:name||KIND_LABEL[kind][2],items:[],view:null,updated:Date.now()};
  if(kind==='present'){f.slides=[newSlide()];f.cur=0;delete f.items}
  return f}
function newSlide(){return{id:uid(),items:[],bg:'#ffffff'}}
let saveT=null;
function save(){if(!file||S.active==='home')return;dirtyIds.add(file.id);if(!act)applyLayouts();file.updated=Date.now();file.view={...view};clearTimeout(saveT);saveT=setTimeout(persist,300)}
// Storage: one small 'meta' record (folders, tabs, file list) plus one record per file's content, so big boards save quickly.
const savedIds=new Set(),dirtyIds=new Set();const META_KEYS=['id','kind','name','folder','updated','view'];
// panning/zooming only touches the small 'meta' record, not the board itself
function saveView(){if(!file||S.active==='home')return;file.view={...view};clearTimeout(saveT);saveT=setTimeout(persist,500)}
/* Big boards are stored in parts: the board record holds everything but `items`, which go in 'items:<id>:<00000>' records of
   1,000 items each. A save rewrites only the parts whose items changed (checked against copies of what was last written),
   so an edit on a 120 MB board writes kilobytes instead of the whole board. Small boards keep everything in one record. */
const PART=1000,PART_MIN=3000;const savedParts=new Map();
const partKey=(id,i)=>'items:'+id+':'+String(i).padStart(5,'0');
const partsFrom=(id,i)=>IDBKeyRange.bound(partKey(id,i),'items:'+id+':￿');
function bodyPuts(f,puts,dels,done){const c={};for(const k in f)if(!META_KEYS.includes(k))c[k]=f[k];const L=f.items;puts.push(['refs:'+f.id,refsOf(f)]);
  if(!Array.isArray(L)||L.length<PART_MIN){puts.push(['file:'+f.id,c]);dels.push(partsFrom(f.id,0));done.push(()=>savedParts.delete(f.id));return}
  delete c.items;const n=Math.ceil(L.length/PART);c.itemParts=n;const old=savedParts.get(f.id)||[],now=[];
  for(let i=0;i<n;i++){const part=L.slice(i*PART,(i+1)*PART),o=old[i];
    if(o&&o.length===part.length&&part.every((it,j)=>sameItem(it,o[j]))){now.push(o);continue}
    puts.push([partKey(f.id,i),part]);now.push(part.map(cpItem))}
  dels.push(partsFrom(f.id,n));puts.push(['file:'+f.id,c]);done.push(()=>savedParts.set(f.id,now))}
function persist(){S.mode=mode;
  const meta={v:3,pruned151:S.pruned151,folders:S.folders,open:S.open,active:S.active,grid:S.grid,rulers:S.rulers,last:S.last,mode:S.mode,files:S.files.map(f=>{const m={};META_KEYS.forEach(k=>m[k]=f[k]);if(f.importHash)m.importHash=f.importHash;return m})};
  const puts=[['meta',meta]];const ids=new Set(),dels=[],done=[],wrote=[];
  for(const f of S.files){ids.add(f.id);if(lazyFiles.has(f))continue;if(!savedIds.has(f.id)||dirtyIds.has(f.id)){bodyPuts(f,puts,dels,done);wrote.push(f.id)}}
  const gone=[...savedIds].filter(id=>!ids.has(id));for(const id of gone)dels.push('file:'+id,'bthumb:'+id,'refs:'+id,partsFrom(id,0));
  dirtyIds.clear();persisting++;
  return DB.batch(puts,dels).finally(()=>{persisting--}).then(()=>{wrote.forEach(id=>savedIds.add(id));done.forEach(fn=>fn());gone.forEach(id=>{savedIds.delete(id);savedParts.delete(id)})}).catch(e=>{wrote.forEach(id=>dirtyIds.add(id));toast('Could not save: '+e.message)})}
// a board's stored content (its parts put back together), or null
async function loadBody(id,peek){const c=await DB.get('file:'+id);if(!c)return null;
  if(c.itemParts){const ks=[];for(let i=0;i<c.itemParts;i++)ks.push(partKey(id,i));const parts=await DB.getMany(ks);
    if(parts.some(x=>!Array.isArray(x)))throw new Error('part of this board is missing from storage');
    c.items=[].concat(...parts);if(!peek)savedParts.set(id,parts.map(x=>x.map(cpItem)));delete c.itemParts}
  return c}
/* Start-up reads only the board list and the board that was open. Other boards' content loads in the background right
   after, one at a time, or at once when something needs it (opening, its Home card, export, import). */
const lazyFiles=new Set(),bodyLoads=new Map();let allBodiesP=null;
function ensureBody(f){if(!lazyFiles.has(f))return Promise.resolve(f);let p=bodyLoads.get(f);
  if(!p){p=loadBody(f.id).then(c=>{if(c){for(const k in c)if(!META_KEYS.includes(k))f[k]=c[k]}else if(f.kind==='present')f.slides=[newSlide()];else f.items=[];lazyFiles.delete(f);bodyLoads.delete(f);normalizeFile(f);bodyUsed.set(f,Date.now());releaseLater();return f},e=>{bodyLoads.delete(f);throw e});bodyLoads.set(f,p)}
  return p}
function allBodies(){if(!lazyFiles.size)return Promise.resolve();if(!allBodiesP)allBodiesP=(async()=>{for(const f of [...lazyFiles]){try{await ensureBody(f)}catch(e){console.warn('board',f.name,e)}await new Promise(r=>setTimeout(r,0))}allBodiesP=null;if(lazyFiles.size)throw new Error('Some boards could not be read from storage')})();return allBodiesP}
/* Boards that aren't open in a tab are let go from memory a minute after they were last needed (a Home card, an export,
   an import), and read back from storage when needed again. Only saved, unchanged boards are let go. */
const RELEASE_MS=60000;const bodyUsed=new WeakMap();let bodyHold=0,persisting=0,releaseT=0;
function releaseLater(){clearTimeout(releaseT);releaseT=setTimeout(releaseBodies,RELEASE_MS)}
function releaseBodies(){releaseT=0;if(bodyHold||persisting||allBodiesP||upkeepP||bodyLoads.size){releaseLater();return}
  let later=false,gone=0;
  for(const f of S.files){if(!canRelease(f))continue;if(Date.now()-(bodyUsed.get(f)||0)<RELEASE_MS){later=true;continue}dropBody(f);gone++}
  if(gone)snapIdx=new Map();if(later)releaseLater()}
function canRelease(f){return!lazyFiles.has(f)&&!S.open.includes(f.id)&&S.active!==f.id&&!(f===file&&S.active!=='home')&&!dirtyIds.has(f.id)&&savedIds.has(f.id)&&!bodyLoads.has(f)}
function dropBody(f){if(f.slides)f.slides.forEach(sl=>histMap.delete(sl.id));for(const k of [...histMap.keys()])if(k===f.id||k.startsWith(f.id+':p'))histMap.delete(k);
  unstash(f);for(const k of Object.keys(f))if(!META_KEYS.includes(k)&&k!=='importHash')delete f[k];savedParts.delete(f.id);lazyFiles.add(f);
  if(f===file){// the last board shown before Home: clear what the canvas still held of it
    ctx=null;drawn=null;for(const v of wNodes.values())v.el.remove();wNodes.clear();instCache.clear();sel.clear()}}
async function loadState(){const meta=await DB.get('meta');
  if(meta&&meta.files){const files=[];const first=meta.active&&meta.active!=='home'?meta.active:null;
    for(const m of meta.files){if(m.view===undefined)delete m.view;const f={...m};files.push(f);savedIds.add(m.id);if(m.id!==first)lazyFiles.add(f)}
    const a=files.find(f=>f.id===first);if(a){const c=await loadBody(a.id).catch(e=>{console.warn(e);return null});if(c){for(const k in c)if(!META_KEYS.includes(k))a[k]=c[k]}else lazyFiles.add(a)}
    return{v:3,pruned151:meta.pruned151,folders:meta.folders||[],open:meta.open||[],active:meta.active,grid:meta.grid,rulers:meta.rulers,last:meta.last||{},mode:meta.mode,files}}
  const st=await DB.get('state');
  if(st&&st.files&&st.files.length){st._legacy=true;return st}
  if(st&&st.boards&&st.boards.length)return{v:2,files:st.boards.map(b=>({...b,kind:'jam'})),last:{jam:st.current},mode:'jam',_legacy:true};
  return null}
/* Undo history. A snapshot is a list of item copies. Copies share their strings with the board (strings never change in
   place) and an unchanged item reuses its copy from the previous snapshot, so a step on a huge board stores and costs
   only what changed. (It used to JSON.stringify every item, 120 MB on the biggest boards, on each edit and click.) */
let snapIdx=new Map();
function cpItem(v){if(v===null||typeof v!=='object')return typeof v==='number'&&!isFinite(v)?null:v;
  if(Array.isArray(v)){const a=new Array(v.length);for(let i=0;i<v.length;i++){const x=v[i];a[i]=x===undefined||typeof x==='function'?null:cpItem(x)}return a}
  const o={};for(const k in v){const x=v[k];if(x!==undefined&&typeof x!=='function')o[k]=cpItem(x)}return o}
function sameItem(a,b){if(a===b)return true;if(!a||!b||typeof a!=='object'||typeof b!=='object')return typeof a==='number'&&typeof b==='number'?false:(a==null&&b==null);
  if(Array.isArray(a)!==Array.isArray(b))return false;
  if(Array.isArray(a)){if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(!sameItem(a[i],b[i]))return false;return true}
  let n=0;for(const k in a){const x=a[k];if(x===undefined||typeof x==='function')continue;n++;if(!sameItem(x,b[k]))return false}
  for(const k in b){const x=b[k];if(x!==undefined&&typeof x!=='function')n--}return n===0}
function snapOf(){const L=ctx.items,out=new Array(L.length),idx=new Map();
  for(let i=0;i<L.length;i++){const it=L[i],p=it&&snapIdx.get(it.id);const c=p&&sameItem(it,p)?p:cpItem(it);out[i]=c;if(c&&c.id!=null)idx.set(c.id,c)}
  snapIdx=idx;return{items:out}}
function fromSnap(sn){if(typeof sn==='string')return JSON.parse(sn);const idx=new Map();for(const c of sn.items)if(c&&c.id!=null)idx.set(c.id,c);snapIdx=idx;return sn.items.map(cpItem)}
function snapIs(sn){if(typeof sn==='string')return sn===JSON.stringify(ctx.items);const L=ctx.items,A=sn.items;if(L.length!==A.length)return false;for(let i=0;i<L.length;i++)if(!sameItem(L[i],A[i]))return false;return true}
function snapshot(){const h=H();h.h.push(snapOf());if(h.h.length>200)h.h.shift();h.f=[];updUndo()}
function dropSnapshotIfSame(){const h=H();if(h.h.length&&snapIs(h.h[h.h.length-1]))h.h.pop();updUndo()}
function undo(){const h=H();if(!h.h.length)return;h.f.push(snapOf());ctx.items=fromSnap(h.h.pop());sel.clear();render();save();updUndo()}
function redo(){const h=H();if(!h.f.length)return;h.h.push(snapOf());ctx.items=fromSnap(h.f.pop());sel.clear();render();save();updUndo()}
function updUndo(){if(!ctx)return;const h=H();$('#undoBtn').disabled=!h.h.length;$('#redoBtn').disabled=!h.f.length}
// id lookup: an index per item list, rebuilt only when it turns out stale (lists are mutated in place)
const idIndex=new WeakMap();
function reindex(L){const m=new Map();for(let i=0;i<L.length;i++)if(!m.has(L[i].id))m.set(L[i].id,i);idIndex.set(L,m);return m}
function byId(id){const L=ctx.items;let m=idIndex.get(L)||reindex(L);let i=m.get(id);if(i!==undefined){const it=L[i];if(it&&it.id===id)return it;m=reindex(L);i=m.get(id);return i===undefined?undefined:L[i]}
  for(let j=0;j<L.length;j++)if(L[j].id===id){reindex(L);return L[j]}return undefined}
/* ---------- pages (design files): the current page's layers are file.items; the others wait in file.pages[i].items ---------- */
function pageItems(i){return i===(file.page||0)?file.items:(file.pages[i].items||[])}
function gotoPage(i){if(!file||!file.pages)return;i=Math.max(0,Math.min(file.pages.length-1,i));const cur=file.page||0;if(i===cur)return;endEdit();
  const P=file.pages;P[cur].items=file.items;P[cur].view={...view};file.items=P[i].items||[];delete P[i].items;file.page=i;ctx=file;file.items.forEach(normalizeItem);
  sel.clear();isel=null;instCache.clear();lastLeftKey=lastRightKey='';if(P[i].view)view={...P[i].view};else requestAnimationFrame(fit);updUndo();save();render()}
function addPage(){if(!file)return;if(!file.pages)file.pages=[{id:'pg0',name:'Page 1'}];file.page=file.page||0;file.pages.push({id:uid(),name:'Page '+(file.pages.length+1),items:[]});gotoPage(file.pages.length-1)}
async function renamePage(i){const p=file.pages&&file.pages[i];if(!p)return;const n=await ask('Page name',p.name||'');if(n==null||!n.trim())return;p.name=n.trim();lastLeftKey='';save();render()}
function deletePage(i){if(!file.pages||file.pages.length<2)return;const p=file.pages[i];if(!confirm(`Delete the page “${p.name}” and everything on it?`))return;
  if(i===(file.page||0)){gotoPage(i===0?1:i-1)}const cur=file.pages[file.page];file.pages.splice(i,1);file.page=file.pages.indexOf(cur);if(file.pages.length===1){file.items=file.items;delete file.pages;delete file.page}lastLeftKey='';save();render()}
// a component may live on another page of the file: find it and the list it lives in
function compFind(id){if(!id)return null;const m=byId(id);if(m)return{m,list:ctx.items};if(!file||!file.pages||(ctx!==file&&!ctx._proto))return null;
  for(let i=0;i<file.pages.length;i++){if(i===(file.page||0))continue;const L=file.pages[i].items;if(!L)continue;const it=withItems(L,()=>byId(id));if(it)return{m:it,list:L,page:i}}return null}
const mainOf=inst=>{const r=compFind(inst.instanceOf);return r?r.m:undefined};
function allComponents(){const out=ctx.items.filter(i=>i.component&&i.type==='frame');if(file&&file.pages&&ctx===file)file.pages.forEach((p,i)=>{if(i!==(file.page||0)&&p.items)for(const it of p.items)if(it.component&&it.type==='frame')out.push(it)});return out}
function withItems(list,fn){const o=ctx;ctx={id:'_tmp',items:list};try{return fn()}finally{ctx=o}}

/* ---------- geometry ---------- */
const toW=(sx,sy)=>({x:(sx-view.x)/view.z,y:(sy-view.y)/view.z});
const toS=(wx,wy)=>({x:wx*view.z+view.x,y:wy*view.z+view.y});
function bbox(it){
  if(it.type==='pen'){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(let i=0;i<it.pts.length;i+=2){a=Math.min(a,it.pts[i]);b=Math.min(b,it.pts[i+1]);c=Math.max(c,it.pts[i]);d=Math.max(d,it.pts[i+1])}const p=(it.sw||3)/2*(it.washi?0.7:1);return{x:it.x+a-p,y:it.y+b-p,w:c-a+p*2,h:d-b+p*2}}
  if(it.type==='connector'){const [p,q]=connEnds(it);return{x:Math.min(p.x,q.x),y:Math.min(p.y,q.y),w:Math.abs(p.x-q.x),h:Math.abs(p.y-q.y)}}
  return{x:it.x,y:it.y,w:it.w,h:it.h}
}
// bounds of what is actually drawn: hidden items and mask shapes left out, items clipped to their clipping frames
function shownBounds(list){return withItems(list,()=>{let a=1e9,b=1e9,c=-1e9,d=-1e9,n=0;
  for(const it of list){if(it.hidden||it.mask)continue;let r=bbox(it);
    if(it.parent)for(const fid of ancestorsClip(it)){const f=byId(fid);if(!f)continue;const q=bbox(f);const x0=Math.max(r.x,q.x),y0=Math.max(r.y,q.y),x1=Math.min(r.x+r.w,q.x+q.w),y1=Math.min(r.y+r.h,q.y+q.h);r={x:x0,y:y0,w:x1-x0,h:y1-y0}}
    if(!(r.w>=0&&r.h>=0))continue;n++;a=Math.min(a,r.x);b=Math.min(b,r.y);c=Math.max(c,r.x+r.w);d=Math.max(d,r.y+r.h)}
  return n?{x:a,y:b,w:c-a,h:d-b}:list.length?union(list):null})}
function union(list){let a=1e9,b=1e9,c=-1e9,d=-1e9;for(const it of list){const r=bbox(it);a=Math.min(a,r.x);b=Math.min(b,r.y);c=Math.max(c,r.x+r.w);d=Math.max(d,r.y+r.h)}return list.length?{x:a,y:b,w:c-a,h:d-b}:null}
const inside=(r,f)=>r.x>=f.x-.5&&r.y>=f.y-.5&&r.x+r.w<=f.x+f.w+.5&&r.y+r.h<=f.y+f.h+.5;
function anchor(ref,toward){
  if(ref&&ref.id){const it=byId(ref.id);if(!it)return null;const b=bbox(it);const cx=b.x+b.w/2,cy=b.y+b.h/2;let dx=toward.x-cx,dy=toward.y-cy;if(!dx&&!dy)return{x:cx,y:cy};
    const pad=mode==='jam'?6:2;let t;
    if(it.type==='ellipse'){const rx=b.w/2+pad,ry=b.h/2+pad;t=1/Math.sqrt((dx*dx)/(rx*rx)+(dy*dy)/(ry*ry))}
    else if(it.type==='diamond'){const rx=b.w/2+pad,ry=b.h/2+pad;t=1/(Math.abs(dx)/rx+Math.abs(dy)/ry)}
    else{const hw=b.w/2+pad,hh=b.h/2+pad;t=Math.min(dx?hw/Math.abs(dx):1e9,dy?hh/Math.abs(dy):1e9)}
    return{x:cx+dx*t,y:cy+dy*t}}
  return{x:ref.x,y:ref.y}
}
function center(ref){if(ref&&ref.id){const it=byId(ref.id);if(!it)return{x:0,y:0};const b=bbox(it);return{x:b.x+b.w/2,y:b.y+b.h/2}}return ref}
function connEnds(c){const a=center(c.from),b=center(c.to);return[anchor(c.from,b)||a,anchor(c.to,a)||b]}
function smoothPath(p){if(p.length<4)return'';let d=`M${p[0]},${p[1]}`;if(p.length===4)return d+`L${p[2]},${p[3]}`;for(let i=2;i<p.length-2;i+=2){const mx=(p[i]+p[i+2])/2,my=(p[i+1]+p[i+3])/2;d+=`Q${p[i]},${p[i+1]} ${mx},${my}`}return d+`L${p[p.length-2]},${p[p.length-1]}`}
function framesContaining(it){const b=bbox(it);return ctx.items.filter(f=>f.type==='frame'&&f.id!==it.id&&inside(b,bbox(f)))}
function childrenOf(fr,seen){if(fr.layout&&fr.kids){seen=seen||new Set([fr.id]);const out=[];for(const id of fr.kids){const k=byId(id);if(!k||seen.has(id))continue;seen.add(id);out.push(k);if(k.type==='frame')for(const c of childrenOf(k,seen))out.push(c)}return out}
  const fb=bbox(fr);return ctx.items.filter(i=>i.id!==fr.id&&i.type!=='connector'&&(inside(bbox(i),fb)||(i.parent&&hasAncestor(i,fr.id))))}
// direct children: inside fr and not inside a smaller frame that is itself inside fr
function directKids(fr){const all=childrenOf(fr);const frames=all.filter(i=>i.type==='frame');return all.filter(i=>!frames.some(f=>f.id!==i.id&&inside(bbox(i),bbox(f))&&bbox(f).w*bbox(f).h<bbox(fr).w*bbox(fr).h))}

/* ---------- corners, stroke alignment, clipping frames and masks ---------- */
function radiiOf(it,def){if(Array.isArray(it.radii)&&it.radii.length===4)return it.radii.map(v=>Math.max(0,+v||0));const r=it.r??def??0;return r?[r,r,r,r]:null}
function rrPath(x,y,w,h,rd){if(!rd||!rd.some(v=>v>0))return`M${x},${y}H${x+w}V${y+h}H${x}Z`;const m=Math.min(w,h)/2;const [a,b,c,d]=rd.map(v=>Math.min(Math.max(0,v),m));
  return`M${x+a},${y}H${x+w-b}${b?`A${b},${b} 0 0 1 ${x+w},${y+b}`:''}V${y+h-c}${c?`A${c},${c} 0 0 1 ${x+w-c},${y+h}`:''}H${x+d}${d?`A${d},${d} 0 0 1 ${x},${y+h-d}`:''}V${y+a}${a?`A${a},${a} 0 0 1 ${x+a},${y}`:''}Z`}
// outline of an item's box shape (rect with radii, or ellipse), optionally grown by g (negative = shrink)
function boxShapePath(it,ellipse,rd,g=0){const x=it.x-g,y=it.y-g,w=Math.max(0,it.w+2*g),h=Math.max(0,it.h+2*g);
  if(ellipse){const rx=w/2,ry=h/2,cx=x+rx,cy=y+ry;return`M${cx-rx},${cy}A${rx},${ry} 0 1 0 ${cx+rx},${cy}A${rx},${ry} 0 1 0 ${cx-rx},${cy}Z`}
  return rrPath(x,y,w,h,rd&&rd.map(v=>v?Math.max(0,v+g):0))}
// fill + stroke for a box shape, honouring strokeAlign inside/outside
function boxShapeSVG(it,ellipse,rd,fill,strokeDef){const st=strokeAttr(it,strokeDef);const sw=+it.sw||(it.stroke&&it.stroke!=='none'?1:0);
  if(!it.strokeAlign||it.strokeAlign==='center'||!sw||!it.stroke||it.stroke==='none')return`<path d="${boxShapePath(it,ellipse,rd)}" fill="${fill}" ${st}/>`;
  const g=it.strokeAlign==='inside'?-sw/2:sw/2;return`<path d="${boxShapePath(it,ellipse,rd)}" fill="${fill}" stroke="none"/><path d="${boxShapePath(it,ellipse,rd,g)}" fill="none" ${st}/>`}
let zFile=null;
function ancestorsClip(it){const out=[];let p=it.parent,n=0;while(p&&n++<40){const f=byId(p);if(!f)break;if(f.type==='frame'&&f.clip)out.push(f.id);p=f.parent}return out}
function clipMaskDefs(list){let d='';for(const f of list){if(f.type==='frame'&&f.clip)d+=`<clipPath id="fc${f.id}" clipPathUnits="userSpaceOnUse"><path d="${boxShapePath(f,false,radiiOf(f))}"/></clipPath>`;
    if(f.mask){let body;const geo=['frame','vector',...ALLSHAPES].includes(f.type);
      if(geo&&f.maskType!=='luminance'){const c={...f,fill:'#000',stroke:f.type==='vector'&&!(f.paths||[]).length?'#000':'none',text:'',runs:null,op:1,mask:false,maskBy:null,shadow:null,blur:0};body=itemSVG(c)}
      else body=itemSVG({...f,mask:false,maskBy:null});
      if(f.maskBy&&f.maskBy!==f.id){const m2=byId(f.maskBy);if(m2&&m2.mask)body=`<g mask="url(#mk${m2.id})">${body}</g>`}
      d+=`<mask id="mk${f.id}" maskUnits="userSpaceOnUse" x="-1e7" y="-1e7" width="2e7" height="2e7" style="mask-type:${f.maskType==='luminance'?'luminance':'alpha'}">${body.replace(/ data-id="[^"]*"/g,'')}</mask>`}}
  return d?`<defs>${d}</defs>`:''}
// draw a list: defs for clips/masks, then each item wrapped in its masks and clipping frames
function renderItems(list){return clipMaskDefs(list)+order(list).map(itemWrapped).join('')}
function itemWrapped(it){if(it.mask||it.hidden)return'';let h=itemSVG(it);if(!h)return'';
  if(it.maskBy){const m=byId(it.maskBy);if(m&&m.mask)h=`<g mask="url(#mk${m.id})">${h}</g>`}
  if(it.parent)for(const fid of ancestorsClip(it))h=`<g clip-path="url(#fc${fid})">${h}</g>`;
  return h}
function hasAncestor(it,fid){let p=it.parent,n=0;while(p&&n++<40){if(p===fid)return true;const f=byId(p);if(!f)return false;p=f.parent}return false}
/* ---------- auto layout (Figma-style: per-axis Fixed / Hug / Fill, wrap, space between, absolute items) ---------- */
// Resizing of an item on one axis ('w' or 'h'): explicit sizeW/sizeH wins; older files used layout.hug / layout.fill.
function sizing(it,ax,par){const own=ax==='w'?it.sizeW:it.sizeH;if(own==='hug'&&!(it.layout||it.instanceOf))return'fixed';if(own)return own;
  if(it.layout&&it.layout.hug)return'hug';if(it.instanceOf){const m=mainOf(it);if(m&&m.layout&&sizing(m,ax)==='hug')return'hug'}
  if(par&&par.layout&&par.layout.fill&&(par.layout.dir==='h'?ax==='h':ax==='w')&&it.type!=='text'&&it.type!=='pen')return'fill';return'fixed'}
const layoutParentOf=it=>ctx.items.find(f=>f.type==='frame'&&f.layout&&f.kids&&f.kids.includes(it.id)&&f.id!==it.id);
const flowKids=f=>(f.kids||[]).map(byId).filter(k=>k&&!k.hidden&&!k.abs&&k.type!=='connector');
function applyLayouts(){if(!ctx||mode==='jam')return;syncInstanceSizes();layoutAll();syncInstanceSizes()}
function layoutAll(){const frames=ctx.items.filter(f=>f.type==='frame'&&f.layout&&!f.instanceOf);if(!frames.length)return;
  const lp=new Map();for(const f of frames){f.kids=(f.kids||[]).filter(id=>id!==f.id&&byId(id));for(const id of f.kids)lp.set(id,f)}
  const D=new Map();for(const f of frames){let d=0,p=lp.get(f.id);while(p&&d<40){d++;p=lp.get(p.id)}D.set(f.id,d)}
  for(const f of [...frames].sort((a,b)=>D.get(b.id)-D.get(a.id)))hugSize(f);
  for(const f of [...frames].sort((a,b)=>D.get(a.id)-D.get(b.id)))placeKids(f)}
// rows of a wrapping horizontal layout
// padding: a number (all sides) or [top, right, bottom, left] like Figma's per-side padding
function padOf(L){const p=L&&L.pad;if(Array.isArray(p)){const [t,r,b,l]=p.map(v=>+v||0);return{t,r,b,l}}const v=+p||0;return{t:v,r:v,b:v,l:v}}
function wrapRows(f,ks){const P=padOf(f.layout),gap=+f.layout.gap||0,max=Math.max(1,f.w-P.l-P.r);const rows=[];let row=null;
  for(const k of ks){const b=bbox(k);if(!row||(row.items.length&&row.w+gap+b.w>max+.5)){row={items:[],w:0,h:0};rows.push(row)}row.w+=(row.items.length?gap:0)+b.w;row.h=Math.max(row.h,b.h);row.items.push(k)}return rows}
function hugSize(f){const L=f.layout,hz=L.dir!=='v',P=padOf(L),gap=+L.gap||0,ks=flowKids(f);const sw=sizing(f,'w'),sh=sizing(f,'h');if(sw!=='hug'&&sh!=='hug')return;
  if(L.wrap&&hz){if(sh==='hug'){const rows=wrapRows(f,ks);const rg=L.rgap??gap;f.h=Math.max(1,rows.reduce((t,r)=>t+r.h,0)+rg*Math.max(0,rows.length-1)+P.t+P.b)}return}
  const mA=hz?'w':'h',cA=hz?'h':'w';let main=0,cross=0;
  // a Fill layer inside a Hug frame counts at its current size (Figma treats it as Hug/Fixed there)
  for(const k of ks){const b=bbox(k);main+=b[mA];cross=Math.max(cross,b[cA])}
  main+=(L.justify==='between'?0:gap)*Math.max(0,ks.length-1);
  const pw=P.l+P.r,ph=P.t+P.b;if(sizing(f,mA)==='hug')f[mA]=Math.max(1,main+(hz?pw:ph));if(sizing(f,cA)==='hug')f[cA]=Math.max(1,cross+(hz?ph:pw))}
function placeKids(f){const L=f.layout,hz=L.dir!=='v',P=padOf(L),ks=flowKids(f);if(!ks.length)return;let gap=+L.gap||0;
  const inner={x:f.x+P.l,y:f.y+P.t,w:Math.max(0,f.w-P.l-P.r),h:Math.max(0,f.h-P.t-P.b)};const mA=hz?'w':'h',cA=hz?'h':'w',mX=hz?'x':'y',cX=hz?'y':'x';
  const crossPos=(cs,box)=>{let c=box[cX];if(L.align==='center')c+=(box[cA]-cs)/2;else if(L.align==='end')c+=box[cA]-cs;return c};
  if(L.wrap&&hz){const rows=wrapRows(f,ks);const rg=L.rgap??gap;let y=inner.y;
    for(const r of rows){let x=inner.x;const free=inner.w-r.w;if(L.justify==='center')x+=free/2;else if(L.justify==='end')x+=free;
      const g=L.justify==='between'&&r.items.length>1?gap+free/(r.items.length-1):gap;
      for(const k of r.items){const b=bbox(k);const nb={...b,x};if(sizing(k,'h',f)==='fill')nb.h=r.h;nb.y=crossPos(nb.h,{y,h:r.h});setBox(k,nb);x+=b.w+g}y+=r.h+rg}return}
  const fills=ks.filter(k=>sizing(k,mA,f)==='fill');const fixedMain=ks.reduce((t,k)=>t+(sizing(k,mA,f)==='fill'?0:bbox(k)[mA]),0);
  let lead=0,each=0;
  if(fills.length)each=Math.max(1,(inner[mA]-fixedMain-gap*(ks.length-1))/fills.length);
  else if(L.justify==='between'&&ks.length>1)gap=Math.max(0,(inner[mA]-fixedMain)/(ks.length-1));
  else{const free=inner[mA]-fixedMain-gap*(ks.length-1);if(L.justify==='center')lead=free/2;else if(L.justify==='end')lead=free}
  let pos=inner[mX]+lead;
  for(const k of ks){const b=bbox(k);const nb={...b};if(sizing(k,mA,f)==='fill')nb[mA]=each;if(sizing(k,cA,f)==='fill')nb[cA]=inner[cA];
    nb[mX]=pos;nb[cX]=crossPos(nb[cA],inner);setBox(k,nb);pos+=bbox(k)[mA]+gap}}
// Put an item in a new box. Frames without auto layout carry their children along by their constraints.
function setSizing(it,ax,v){if(it.layout&&it.layout.hug){it.sizeW=it.sizeW||'hug';it.sizeH=it.sizeH||'hug';delete it.layout.hug}it[ax==='w'?'sizeW':'sizeH']=v}
function setBox(it,nb){const b=bbox(it);const same=Math.abs(nb.w-b.w)<1e-6&&Math.abs(nb.h-b.h)<1e-6;
  if(same||['pen','connector','emoji','table','link'].includes(it.type)){const dx=nb.x-b.x,dy=nb.y-b.y;if(dx||dy)moveBy(it,dx,dy);return}
  if(it.type==='frame'&&!it.instanceOf){resizeFrame(it,nb);return}
  it.x=nb.x;it.y=nb.y;it.w=Math.max(1,nb.w);it.h=Math.max(1,nb.h);if(it.type==='text'&&Math.abs(nb.w-b.w)>1e-6)fitText(it)}
/* ---------- constraints: how a layer follows its frame when the frame is resized ---------- */
const CON_H=[['left','Left'],['right','Right'],['leftright','Left & right'],['center','Center'],['scale','Scale']];
const CON_V=[['top','Top'],['bottom','Bottom'],['topbottom','Top & bottom'],['center','Center'],['scale','Scale']];
function conAxis(m,k0,ks,o0,os,n0,ns){const s=k0-o0,e=(o0+os)-(k0+ks);
  if(m==='right'||m==='bottom')return[n0+ns-e-ks,ks];
  if(m==='leftright'||m==='topbottom')return[n0+s,Math.max(1,ns-s-e)];
  if(m==='center')return[n0+ns/2+(k0+ks/2-(o0+os/2))-ks/2,ks];
  if(m==='scale'){const r=os>0?ns/os:1;return[n0+s*r,ks*r]}
  return[n0+s,ks]}
function conBox(it,kb,ob,nb){const c=it.con||{};const [x,w]=conAxis(c.h,kb.x,kb.w,ob.x,ob.w,nb.x,nb.w),[y,h]=conAxis(c.v,kb.y,kb.h,ob.y,ob.h,nb.y,nb.h);return{x,y,w,h}}
// the layers a frame carries when it is resized, with their boxes at the start (nested frames carry their own)
function kidTree(f){const t=new Map();const walk=fr=>{if(t.has(fr.id))return;const ks=(fr.layout?(fr.kids||[]).map(byId).filter(k=>k&&k.abs):directKids(fr)).filter(k=>k.type!=='connector'&&k.id!==fr.id);
    t.set(fr.id,ks.map(k=>[k,{...bbox(k)}]));for(const k of ks)if(k.type==='frame'&&!k.instanceOf)walk(k)};walk(f);return t}
function placeTree(fr,ob,nb,tree){fr.x=nb.x;fr.y=nb.y;fr.w=Math.max(1,nb.w);fr.h=Math.max(1,nb.h);
  for(const [k,kb] of tree.get(fr.id)||[]){const n=conBox(k,kb,ob,nb);
    if(k.type==='frame'&&tree.has(k.id))placeTree(k,kb,n,tree);else setBox(k,n)}}
function resizeFrame(f,nb){placeTree(f,{...bbox(f)},nb,kidTree(f))}
/* ---------- instances: overrides, resizing by constraints / auto layout, variants ---------- */
// Visual properties an instance can set on its own frame; anything it leaves unset comes from the main component.
const INST_LOOK=['fill','stroke','sw','r','radii','op','shadow','blur','strokeAlign','dash','clip','blend'];
// Properties an override can change on a layer inside an instance.
const OV_KEYS=['text','runs','ink','fill','stroke','src','hidden','fs','weight','bold','italic','font','crop','fit'];
function instLook(inst){const m=mainOf(inst);const o={};if(m)for(const k of INST_LOOK)if(m[k]!==undefined)o[k]=m[k];for(const k of INST_LOOK)if(inst[k]!==undefined)o[k]=inst[k];return o}
const instCache=new Map();
/* The instance's layers: copies of the main component's layers, moved onto the instance, with its overrides applied,
   then fitted to the instance's size by the main's auto layout or by each layer's constraints. Ids stay the main's. */
function instanceTree(inst){const cf=compFind(inst.instanceOf);const m=cf&&cf.m;if(!m||m.id===inst.id)return null;
  const sub=(cf.list===ctx.items?childrenOf(m):withItems(cf.list,()=>childrenOf(m))).filter(k=>k.id!==inst.id);const ed=editing&&editing._ov&&editing._ov.inst===inst.id?editing._ov.kid:'';
  const key=JSON.stringify([inst.x,inst.y,inst.w,inst.h,inst.ov||0,m,sub,ed,mode]);const c=instCache.get(inst.id);if(c&&c.key===key)return c.t;
  const kids=sub.map(clone);const ov=inst.ov||{};
  for(const k of kids){const o=ov[k.id];if(o){for(const p of OV_KEYS)if(o[p]!==undefined)k[p]=o[p];if(o.text!==undefined&&o.runs===undefined)delete k.runs;
      if(o.h!==undefined)k.h=o.h;else if(k.type==='text'&&(o.text!==undefined||o.fs!==undefined||o.font!==undefined||o.weight!==undefined))try{fitText(k)}catch(e){}}
    if(k.id===ed)k.text=''}
  const fr={...clone(m),id:m.id};delete fr.component;
  const t=withItems([fr,...kids],()=>{const dx=inst.x-m.x,dy=inst.y-m.y;
    if(m.layout){for(const k of kids)if(k.type!=='connector'){k.x+=dx;k.y+=dy}fr.x=inst.x;fr.y=inst.y;if(sizing(fr,'w')!=='hug')fr.w=inst.w;if(sizing(fr,'h')!=='hug')fr.h=inst.h;layoutAll()}
    else{placeTree(fr,{...bbox(m)},{x:inst.x,y:inst.y,w:inst.w,h:inst.h},kidTree(fr));layoutAll()}
    return{fr,kids}});
  instCache.set(inst.id,{key,t});if(instCache.size>2000)instCache.clear();return t}
// an instance whose main hugs its contents takes the size its own contents need
function syncInstanceSizes(){for(const it of ctx.items){if(!it.instanceOf)continue;const sw=sizing(it,'w'),sh=sizing(it,'h');if(sw!=='hug'&&sh!=='hug')continue;
    const t=instanceTree(it);if(!t)continue;if(sw==='hug')it.w=t.fr.w;if(sh==='hug')it.h=t.fr.h}}
const GLOBAL_IDS=new Set(['ah','ahc','ahd','ahb','sh','sh2','slideClip','dots']);
function instanceInner(it){const t=instanceTree(it);if(!t)return'';const L=ctx.items;
  let h=withItems([...t.kids,t.fr,...L],()=>clipMaskDefs([t.fr])+renderItems(t.kids));
  h=h.replace(/ data-id="[^"]*"/g,'').replace(/ id="([^"]+)"/g,(s,x)=>GLOBAL_IDS.has(x)?s:` id="${x}~${it.id}"`).replace(/url\(#([^)]+)\)/g,(s,x)=>GLOBAL_IDS.has(x)?s:`url(#${x}~${it.id})`);
  return h}
// a layer inside an instance, as it is drawn (null if the main no longer has it)
function instKid(inst,kid){const t=instanceTree(inst);return t&&t.kids.find(k=>k.id===kid)||null}
// the layer of an instance under a world point (topmost, smallest wins over frames)
function instKidAt(inst,w){const t=instanceTree(inst);if(!t)return null;const hits=t.kids.filter(k=>!k.hidden&&k.type!=='connector'&&(()=>{const b=bbox(k);return w.x>=b.x&&w.x<=b.x+b.w&&w.y>=b.y&&w.y<=b.y+b.h})());
  const nonFrame=hits.filter(k=>k.type!=='frame');return(nonFrame.length?nonFrame:hits).pop()||null}
// selection inside an instance: {inst, kid}
let isel=null;
function iselValid(){if(!isel)return null;const inst=byId(isel.inst);if(!inst||!inst.instanceOf||sel.size!==1||!sel.has(inst.id)||!instKid(inst,isel.kid)){isel=null;return null}return inst}
function setOv(inst,kid,k,v){inst.ov=inst.ov||{};const o=inst.ov[kid]=inst.ov[kid]||{};if(v===undefined)delete o[k];else o[k]=v;if(k==='text')delete o.runs;if(!Object.keys(o).length)delete inst.ov[kid];if(!Object.keys(inst.ov).length)delete inst.ov}
// match layers between two components by name (and order among same-named layers), like Figma does when swapping
function layerKeys(m){const seen={};const out=new Map();for(const k of childrenOf(m)){const n=k.type+':'+layerName(k);seen[n]=(seen[n]||0)+1;out.set(k.id,n+'#'+seen[n])}return out}
function swapInstance(inst,toId){const from=mainOf(inst),to=(compFind(toId)||{}).m;if(!to||!to.component||to.id===inst.instanceOf)return;
  if(inst.ov&&from){const a=layerKeys(from),b=layerKeys(to);const rev=new Map([...b].map(([id,k])=>[k,id]));const nov={};for(const [id,o] of Object.entries(inst.ov)){const nid=rev.get(a.get(id));if(nid)nov[nid]=o}inst.ov=Object.keys(nov).length?nov:undefined;if(!inst.ov)delete inst.ov}
  const wasSize=from&&Math.abs(inst.w-from.w)<.5&&Math.abs(inst.h-from.h)<.5;inst.instanceOf=to.id;if(wasSize||!from){inst.w=to.w;inst.h=to.h}if(!inst.name||(from&&inst.name===from.name))inst.name=to.name}
const compLabel=c=>(c.name||'Component')+(c.vname?' · '+c.vname:'');
function setMembers(c){return c&&c.set?ctx.items.filter(i=>i.component&&i.set===c.set):c?[c]:[]}
function addVariant(m){const src=withFrameKids([m]);const set=setMembers(m);const r=union(set);const dy=Math.round(r.y+r.h+40-m.y);
  const copies=copyItems(src,0,dy);const nm=copies[src.filter(i=>i.type!=='connector').indexOf(m)];
  if(!m.set)m.set=uid();if(!m.vname)m.vname='Default';nm.set=m.set;nm.component=true;nm.vname='Variant '+(set.length+1);nm.name=m.name;
  ctx.items.push(...copies);return nm}
function relayoutMembership(moved){if(mode==='jam')return;const frames=ctx.items.filter(f=>f.type==='frame'&&f.layout);if(!frames.length)return;
  for(const it of moved){if(it.type==='connector')continue;const b=bbox(it);const cx=b.x+b.w/2,cy=b.y+b.h/2;
    const host=frames.filter(f=>f.id!==it.id&&!childrenOf(it).some(c=>c.id===f.id)&&cx>=f.x&&cx<=f.x+f.w&&cy>=f.y&&cy<=f.y+f.h).sort((a,b)=>a.w*a.h-b.w*b.h)[0];
    for(const f of frames){if(f!==host&&f.kids)f.kids=f.kids.filter(id=>id!==it.id)}
    if(host){const hz=host.layout.dir==='h';const others=host.kids.filter(id=>id!==it.id);let idx=others.length;for(let i=0;i<others.length;i++){const ob=bbox(byId(others[i]));if(hz?cx<ob.x+ob.w/2:cy<ob.y+ob.h/2){idx=i;break}}others.splice(idx,0,it.id);host.kids=others}}}

/* ---------- rendering ---------- */
const defFs=it=>it.fs||({sticky:20,text:mode==='present'?64:mode==='design'?18:24}[it.type]||(mode==='present'?36:18));
// Figma-style typography: lh (px) or lhp (multiplier ≤4, else percent), ls letter spacing px, case, autosize, overflow
function typoCSS(it){let c='';if(it.lh==='normal')c+='line-height:normal;';else if(+it.lh>0)c+=`line-height:${+it.lh}px;`;else if(+it.lhp>0)c+=`line-height:${+it.lhp<=4?+it.lhp:+it.lhp/100};`;
  if(it.ls)c+=`letter-spacing:${+it.ls}px;`;const tt={upper:'uppercase',lower:'lowercase',title:'capitalize'}[it.case];if(tt)c+=`text-transform:${tt};`;
  if(it.autosize==='width'||it.nowrap)c+='white-space:pre;';if(it.nowrap)c+=`overflow:visible;align-items:${{left:'flex-start',right:'flex-end',center:'center'}[it.align]||(it.type==='text'?'flex-start':'center')};`;
  if(it.font&&!FONTS[it.font])c+=it.axes?'font-optical-sizing:auto;':'font-optical-sizing:none;';if(it.overflow==='visible')c+='overflow:visible;';else if(it.overflow==='hidden')c+='overflow:hidden;';return c}
// one HTML string per \n-separated line (keeps rich-text runs)
function lineHTMLs(it){if(it.runs&&it.runs.length){const out=[[]];for(const r of it.runs){const parts=String(r.text??'').split('\n');parts.forEach((t,i)=>{if(i)out.push([]);if(t)out[out.length-1].push({...r,text:t})})}return out.map(seg=>seg.length?runsHTML(seg):'')}
  return String(it.text??'').split('\n').map(esc)}
// lines:[{list:'bullet'|'number',indent}|null] (one per line) and ps paragraph spacing → block per line with hanging indent
function paraHTML(it){const hasLists=Array.isArray(it.lines)&&it.lines.some(Boolean);const txt=String(it.text??'');
  if(!hasLists&&(!(+it.ps>0)||!txt.includes('\n')))return it.runs&&it.runs.length?'<span>'+runsHTML(it.runs)+'</span>':esc(txt);
  const ls=lineHTMLs(it);const counters=[];
  return ls.map((h,i)=>{const L=hasLists?it.lines[i]:null;const ind=Math.max(0,+(L&&L.indent)||0);let st=`flex-shrink:0;${i<ls.length-1&&+it.ps>0?`margin-bottom:${+it.ps}px;`:''}`;
    if(L&&(L.list==='bullet'||L.list==='number')){counters.length=ind+1;let mark='•';if(L.list==='number'){counters[ind]=(counters[ind]||0)+1;mark=counters[ind]+'.'}else counters[ind]=0;
      return`<div style="${st}position:relative;padding-left:${(ind+1)*1.5}em"><span style="position:absolute;left:${ind*1.5}em;width:1.3em;text-align:right">${mark}</span>${h||'&#8203;'}</div>`}
    counters.length=0;return`<div style="${st}${ind?`padding-left:${ind*1.5}em;`:''}">${h||'&#8203;'}</div>`}).join('')}
const inscribed=it=>{const k=it.type==='diamond'?.5:Math.SQRT1_2,w=it.w*k,h=it.h*k;return{x:it.x+(it.w-w)/2,y:it.y+(it.h-h)/2,w,h}};
function greekText(it,box,fs){const t=it.text==null?'':String(it.text);if(!t.trim())return'';
  const lh=fs*1.35,cw=fs*.5,W=Math.max(box.w,1),per=it.nowrap?1e9:Math.max(1,Math.floor(W/cw)),al=it.align||'left';
  let y=box.y,h='',n=0;const yMax=box.y+Math.max(box.h,lh)+lh*.5;
  for(const para of t.split('\n')){let rem=para.trim().length;if(!rem){y+=lh;continue}
    while(rem>0&&y<yMax&&n<60){const k=Math.min(rem,per);rem-=k;const w=Math.min(W,k*cw);const x=al==='center'?box.x+(W-w)/2:al==='right'?box.x+W-w:box.x;
      h+=`M${x} ${y+lh*.3}h${w}v${lh*.4}h${-w}z`;y+=lh;n++}
    if(y>=yMax||n>=60)break}
  const ink=it.ink||(it.runs||[]).map(r=>r.ink).find(Boolean)||'#1f1d1a';
  return h?`<path d="${h}" fill="${esc(ink)}" opacity=".3"/>`:''}
function textBlock(it,cls,fs,box){box=box||it;const al=it.align?`text-align:${it.align};`:'';const va=it.valign?`justify-content:${{top:'flex-start',middle:'center',bottom:'flex-end'}[it.valign]};`:'';
  // far zoom: text under ~1px tall is drawn as faint bars, one per line (laying out thousands of unreadable text boxes was slow)
  if(lodZ&&cls==='plain'&&Math.max(fs,...(it.runs||[]).map(r=>+r.fs||0))*lodZ<1.2)return greekText(it,box,fs);
  const ff=fontCSS(it);
  return`<foreignObject x="${box.x}" y="${box.y}" width="${Math.max(box.w,1)}" height="${Math.max(box.h,1)}" style="overflow:visible"><div xmlns="http://www.w3.org/1999/xhtml" class="txt ${cls}" style="font-size:${fs}px;${it.italic?'font-style:italic;':''}${al}${va}${ff}${typoCSS(it)}color:${it.ink||'#1f1d1a'}">${it.nowrap?`<div style="flex-shrink:0;white-space:pre">${paraHTML(it)}</div>`:paraHTML(it)}</div></foreignObject>`}
const FONTS={serif:"Georgia,'Times New Roman',serif",mono:'ui-monospace,Menlo,Consolas,monospace'};
/* ---------- fonts: any family name + weight 100–900 ---------- */
const TEXTY=i=>i.text!=null||['text','sticky','table','code',...ALLSHAPES].includes(i.type);
document.addEventListener('click',e=>{const b=e.target.closest('[data-fontpick]');if(!b)return;e.preventDefault();e.stopPropagation();const its=[...sel].map(byId).filter(Boolean).filter(TEXTY);if(!its.length)return;fontPicker(b,its[0].font,f=>setFont(its,f))},true);
document.addEventListener('change',e=>{const s=e.target.closest('[data-jshape]');if(!s||!ALLSHAPES.includes(s.value))return;const its=[...sel].map(byId).filter(i=>i&&ALLSHAPES.includes(i.type));if(!its.length)return;snapshot();its.forEach(i=>i.type=s.value);save();render()},true);
document.addEventListener('change',e=>{const s=e.target.closest('[data-weight]');if(!s)return;const its=[...sel].map(byId).filter(Boolean).filter(TEXTY);if(its.length)setWeight(its,s.value)},true);
const WEB_FONTS=['Inter','Roboto','Open Sans','Lato','Montserrat','Poppins','Nunito','Raleway','Work Sans','DM Sans','Manrope','Space Grotesk','IBM Plex Sans','Source Sans 3','Rubik','Karla','Outfit','Plus Jakarta Sans','Figtree','Playfair Display','Merriweather','Lora','DM Serif Display','Libre Baskerville','Fraunces','Bebas Neue','Oswald','Archivo Black','Caveat','Patrick Hand','Permanent Marker','Kalam','Gochi Hand','Shadows Into Light','Indie Flower','Architects Daughter','JetBrains Mono','IBM Plex Mono','Fira Code','Space Mono','Roboto Mono'];
const GENERIC=new Set(['serif','sans-serif','monospace','cursive','system-ui']);
let localFonts=null;const fontRequested=new Set();
const fontStack=f=>!f?'':FONTS[f]||`'${String(f).replace(/["'\\<>;]/g,'')}',-apple-system,'Segoe UI',Roboto,sans-serif`;
const weightOf=t=>+t.weight||(t.bold?700:0);
// family + weight + italic as CSS
function fontCSS(t){const w=weightOf(t);if(t.font)ensureFont(t.font);return(t.font?`font-family:${fontStack(t.font)};`:'')+(w?`font-weight:${w};`:t.bold===false?'font-weight:400;':'')+axesCSS(t.axes)}
// fonts not installed on this computer are fetched once from Google Fonts (when online)
// Google Fonts axes for a family, read from the google/fonts repo (cached). Used to request every variable axis,
// otherwise css2 pins unrequested axes (wdth, opsz, …) to their defaults.
async function gfAxes(f){const key='gfx:'+f;try{const c=localStorage.getItem(key);if(c)return JSON.parse(c)}catch(e){}
  const slug=f.toLowerCase().replace(/[^a-z0-9]/g,'');let info=null;
  for(const lic of['ofl','apache','ufl']){try{const r=await fetch(`https://raw.githubusercontent.com/google/fonts/main/${lic}/${slug}/METADATA.pb`);if(!r.ok)continue;const t=await r.text();
      const axes=[...t.matchAll(/axes\s*\{\s*tag:\s*"([A-Za-z]{4})"\s*min_value:\s*(-?[\d.]+)\s*max_value:\s*(-?[\d.]+)/g)].map(m=>({tag:m[1],min:+m[2],max:+m[3]}));
      info={axes,italic:/style:\s*"italic"/.test(t)};break}catch(e){}}
  try{localStorage.setItem(key,JSON.stringify(info||{axes:[],italic:true,none:true}))}catch(e){}return info}
function gfUrl(f,info){const fam=encodeURIComponent(f).replace(/%20/g,'+');
  if(!info||!info.axes||!info.axes.length)return null;
  const ax=[...info.axes].sort((a,b)=>{const la=a.tag===a.tag.toLowerCase(),lb=b.tag===b.tag.toLowerCase();if(la!==lb)return la?-1:1;return a.tag<b.tag?-1:a.tag>b.tag?1:0});
  const rng=ax.map(a=>a.min===a.max?String(a.min):`${a.min}..${a.max}`).join(',');const tags=ax.map(a=>a.tag).join(',');
  return`https://fonts.googleapis.com/css2?family=${fam}:${info.italic?'ital,':''}${tags}@${info.italic?`0,${rng};1,${rng}`:rng}&display=swap`}
// family → promise of the Google Fonts stylesheet URL that loaded for it (null: installed locally, or not found)
const fontSheet=new Map();
function ensureFont(f){if(!f||FONTS[f]||GENERIC.has(f)||fontRequested.has(f))return;fontRequested.add(f);
  let done;fontSheet.set(f,new Promise(r=>done=r));
  const fam=encodeURIComponent(f).replace(/%20/g,'+');
  const add=(urls)=>{const u=urls.shift();if(!u)return done(null);const l=document.createElement('link');l.rel='stylesheet';l.href=u;l.onerror=()=>{l.remove();add(urls)};
    l.onload=()=>{done(u);document.fonts&&document.fonts.ready.then(()=>{refitTexts();render();refreshSlideThumbs(true)})};document.head.appendChild(l)};
  const go=async()=>{if(localFonts&&localFonts.has&&localFonts.has(f))return done(null);let full=null;try{full=gfUrl(f,await gfAxes(f))}catch(e){}
    add([full,`https://fonts.googleapis.com/css2?family=${fam}:ital,wght@0,100..900;1,100..900&display=swap`,`https://fonts.googleapis.com/css2?family=${fam}&display=swap`].filter(Boolean))};
  setTimeout(go,0)}
// font-variation-settings from axes:{wdth:66.5,…}
function axesCSS(a){if(!a||typeof a!=='object')return'';const p=Object.entries(a).filter(([k,v])=>/^[A-Za-z]{4}$/.test(k)&&isFinite(+v)).map(([k,v])=>`'${k}' ${+v}`);return p.length?`font-variation-settings:${p.join(',')};`:''}
async function loadLocalFonts(){if(localFonts)return localFonts;localFonts=new Set();try{if(window.queryLocalFonts){const fs=await queryLocalFonts();fs.forEach(x=>localFonts.add(x.family))}}catch(e){}localFonts.list=[...localFonts].sort((a,b)=>a.localeCompare(b));localFonts.lower=new Set(localFonts.list.map(x=>x.toLowerCase()));localFonts.has=x=>localFonts.lower.has(String(x).toLowerCase());return localFonts}
function refitTexts(){if(!ctx)return;let ch=false;for(const i of ctx.items)if(i.type==='text'&&i.font&&(!i.autosize||i.autosize==='height')){const h=i.h;fitText(i);if(i.h!==h)ch=true}if(ch)render()}
function usedFonts(){const set=new Set([...boardFonts].filter(n=>!FONTS[n]));const add=t=>{if(t&&t.font&&!FONTS[t.font])set.add(t.font)};for(const f of S.files)for(const list of itemLists(f))for(const i of list){add(i);(i.runs||[]).forEach(add);if(i.cells)i.cells.forEach(r=>r.forEach(c=>{add(c);(c.runs||[]).forEach(add)}))}return[...set].sort((a,b)=>a.localeCompare(b))}
const WEIGHTS=[[100,'Thin'],[200,'Extra light'],[300,'Light'],[400,'Regular'],[500,'Medium'],[600,'Semibold'],[700,'Bold'],[800,'Extra bold'],[900,'Black']];
// font picker popup: In your boards / On this computer / Web fonts, with search
async function fontPicker(anchor,cur,done){await loadLocalFonts();let pk=$('#fontPick');if(pk)pk.remove();pk=document.createElement('div');pk.id='fontPick';document.body.appendChild(pk);
  const r=anchor.getBoundingClientRect();pk.style.left=Math.max(8,Math.min(innerWidth-300,r.left))+'px';const below=r.bottom+8;if(below+360<innerHeight)pk.style.top=below+'px';else pk.style.bottom=(innerHeight-r.top+8)+'px';
  const used=usedFonts(),loc=localFonts.list||[];
  const draw=q=>{q=(q||'').toLowerCase();const m=x=>!q||x.toLowerCase().includes(q);
    const sec=(t,arr)=>{arr=arr.filter(m);if(!arr.length)return'';return`<h6>${t}</h6>`+arr.slice(0,400).map(f=>`<button data-fp="${esc(f)}" class="${f===cur?'on':''}" style="font-family:${esc(fontStack(f))}">${esc(f)}</button>`).join('')};
    pk.querySelector('.fpl').innerHTML=`<button data-fp="" class="${!cur?'on':''}">Default (Sans)</button><button data-fp="serif" class="${cur==='serif'?'on':''}" style="font-family:${FONTS.serif}">Serif</button><button data-fp="mono" class="${cur==='mono'?'on':''}" style="font-family:${FONTS.mono}">Mono</button>`+sec('In your boards',used)+sec('On this computer',loc)+sec('Web fonts',WEB_FONTS.filter(f=>!localFonts.has(f)))+(q&&!used.concat(loc,WEB_FONTS).some(x=>x.toLowerCase()===q)?`<h6>Other</h6><button data-fp="${esc(q.replace(/\b\w/g,c=>c.toUpperCase()))}">Use “${esc(q)}” (web font)</button>`:'')};
  pk.innerHTML=`<input placeholder="Search fonts" spellcheck="false"><div class="fpl"></div>`;draw('');const inp=pk.querySelector('input');inp.oninput=()=>draw(inp.value);setTimeout(()=>inp.focus(),0);
  pk.onclick=e=>{const b=e.target.closest('[data-fp]');if(!b)return;done(b.dataset.fp||undefined);pk.remove()};
  const off=e=>{if(!pk.contains(e.target)&&e.target!==anchor){pk.remove();removeEventListener('pointerdown',off,true)}};setTimeout(()=>addEventListener('pointerdown',off,true),0);
  inp.onkeydown=e=>{if(e.key==='Escape')pk.remove()}}
function setFont(its,f){snapshot();its.forEach(i=>{i.font=f;delete i.textStyle;if(i.runs)i.runs.forEach(r=>delete r.font);if(i.type==='text')fitText(i)});if(f)ensureFont(f);save();render()}
function setWeight(its,w){snapshot();its.forEach(i=>{i.weight=+w;delete i.textStyle;i.bold=+w>=600;if(i.runs)i.runs.forEach(r=>{delete r.weight;delete r.bold});if(i.type==='text')fitText(i)});save();render()}
const fontLabel=f=>!f?'Sans':f==='serif'?'Serif':f==='mono'?'Mono':f;
function runsHTML(runs){return runs.map(r=>{let st='';if(r.weight)st+=`font-weight:${+r.weight};`;else if(r.bold)st+='font-weight:700;';else if(r.bold===false)st+='font-weight:400;';if(r.font)ensureFont(r.font);if(r.axes)st+=axesCSS(r.axes);if(r.italic)st+='font-style:italic;';const dec=[r.underline&&'underline',r.strike&&'line-through'].filter(Boolean).join(' ');if(dec)st+=`text-decoration:${dec};`;if(r.ink)st+=`color:${r.ink};`;if(r.fs)st+=`font-size:${+r.fs}px;`;if(r.font)st+=`font-family:${esc(fontStack(r.font))};`;const t=esc(r.text);return r.link?`<a href="${esc(safeUrl(r.link))}" style="color:inherit;${st}">${t}</a>`:`<span style="${st}">${t}</span>`}).join('')}
function dashAttr(it,sw){if(!it.dash)return'';return`stroke-dasharray="${Array.isArray(it.dash)?it.dash.join(' '):`${sw*3} ${sw*2}`}"`}
function strokeAttr(it,def){const s=it.stroke===undefined?def:it.stroke;if(!s||s==='none')return'';const sw=it.sw??2;return`stroke="${s}" stroke-width="${sw}" ${dashAttr(it,sw)}`}
const fillOf=(it,def)=>it.fill&&typeof it.fill==='object'?`url(#gr${it.id})`:(it.fill||def);
let instDepth=0;
function fxDefs(it){let d='';const f=it.fill;
  if(f&&typeof f==='object'&&f.stops){const stops=f.stops.map(s=>`<stop offset="${+s.at||0}" stop-color="${esc(s.color)}"/>`).join('');
    d+=f.type==='radial'?`<radialGradient id="gr${it.id}" cx="${f.cx??.5}" cy="${f.cy??.5}" r="${f.r??.5}">${stops}</radialGradient>`:`<linearGradient id="gr${it.id}" gradientTransform="rotate(${+f.angle||0} .5 .5)">${stops}</linearGradient>`}
  const sh=Array.isArray(it.shadow)?it.shadow:it.shadow?[it.shadow]:[];
  // far zoom: a shadow or blur smaller than half a screen pixel can't be seen, and each filter is costly to draw
  if(lodZ&&(sh.length||it.blur)&&Math.max(+it.blur||0,...sh.map(s=>Math.abs(+s.x||0)+Math.abs(+s.y||0)+(+s.blur||0)+Math.abs(+s.spread||0)))*lodZ<.5)return d;
  if(sh.length||it.blur){let p='',m='',mi='';sh.forEach((s,i)=>{const c=esc(s.color||'rgba(0,0,0,.25)'),bl=(+s.blur||0)/2,dx=+s.x||0,dy=+s.y||0;
      if(s.inner){p+=`<feFlood flood-color="${c}" result="if${i}"/><feComposite in="if${i}" in2="SourceAlpha" operator="out" result="io${i}"/><feOffset in="io${i}" dx="${dx}" dy="${dy}" result="ix${i}"/><feGaussianBlur in="ix${i}" stdDeviation="${bl}" result="ib${i}"/><feComposite in="ib${i}" in2="SourceAlpha" operator="in" result="s${i}"/>`;mi+=`<feMergeNode in="s${i}"/>`}
      else{p+=`<feGaussianBlur in="SourceAlpha" stdDeviation="${bl}" result="b${i}"/><feOffset in="b${i}" dx="${dx}" dy="${dy}" result="o${i}"/><feFlood flood-color="${c}"/><feComposite in2="o${i}" operator="in" result="s${i}"/>`;m+=`<feMergeNode in="s${i}"/>`}});
    p+=`<feMerge result="all">${m}<feMergeNode in="SourceGraphic"/>${mi}</feMerge>`;if(it.blur)p+=`<feGaussianBlur in="all" stdDeviation="${(+it.blur)/2}"/>`;
    d+=`<filter id="fx${it.id}" x="-50%" y="-50%" width="200%" height="200%">${p}</filter>`}
  return d}
const BLENDS=new Set(['multiply','screen','overlay','darken','lighten','color-dodge','color-burn','hard-light','soft-light','difference','exclusion','hue','saturation','color','luminosity','plus-lighter']);
function itemSVG(it){const inner=itemSVG0(it);const defs=fxDefs(it);const hasFx=defs.includes('<filter');const bl=it.blend&&BLENDS.has(it.blend)?it.blend:'';const fl=it.flipX||it.flipY;if(!defs&&!it.rot&&!bl&&!fl)return inner;
  const b=bbox(it),cx=b.x+b.w/2,cy=b.y+b.h/2;let tf=it.rot?`rotate(${+it.rot} ${cx} ${cy})`:'';if(fl)tf+=` translate(${cx} ${cy}) scale(${it.flipX?-1:1} ${it.flipY?-1:1}) translate(${-cx} ${-cy})`;
  return`<g${tf?` transform="${tf.trim()}"`:''}${hasFx?` filter="url(#fx${it.id})"`:''}${bl?` style="mix-blend-mode:${bl}"`:''}>${defs?`<defs>${defs}</defs>`:''}${inner}</g>`}
const SHAPES=['triangle','triangleDown','star','polygon','hexagon','parallelogram','trapezoid','arrowRight','arrowLeft','chevron','plus','cylinder','queue','file','folder','document','documents','process','storage','manualInput','shield','speech','junction','or'];
const SHAPE_NAMES={rect:'Rectangle',ellipse:'Ellipse',diamond:'Diamond',triangle:'Triangle',triangleDown:'Triangle down',star:'Star',polygon:'Polygon',hexagon:'Hexagon',parallelogram:'Parallelogram',trapezoid:'Trapezoid',arrowRight:'Arrow right',arrowLeft:'Arrow left',chevron:'Chevron',plus:'Plus',cylinder:'Database',queue:'Queue',file:'File',folder:'Folder',document:'Document',documents:'Documents',process:'Predefined process',storage:'Internal storage',manualInput:'Manual input',shield:'Shield',speech:'Speech bubble',junction:'Summing junction',or:'Or',vector:'Vector'};
const ALLSHAPES=['rect','ellipse','diamond',...SHAPES];
const shapeSelect=(cur,attr='data-k="stype"')=>`<select ${attr}>${ALLSHAPES.map(t=>`<option value="${t}" ${cur===t?'selected':''}>${SHAPE_NAMES[t]}</option>`).join('')}</select>`;
const ellD=(x,y,w,h)=>`M${x},${y+h/2}A${w/2},${h/2} 0 1 0 ${x+w},${y+h/2}A${w/2},${h/2} 0 1 0 ${x},${y+h/2}Z`;
const cylRy=it=>Math.min(it.h*.12,it.w*.25),queRx=it=>Math.min(it.w*.12,it.h*.25),foldK=it=>Math.min(it.w,it.h)*.22,docsO=it=>Math.min(it.w,it.h)*.07;
// details drawn on top of a shape as lines only (no fill)
function shapeDeco(it){const {x,y,w,h}=it;switch(it.type){
    case'cylinder':{const r=cylRy(it);return`M${x},${y+r}A${w/2},${r} 0 0 0 ${x+w},${y+r}`}
    case'queue':{const r=queRx(it);return`M${x+w-r},${y}A${r},${h/2} 0 0 0 ${x+w-r},${y+h}`}
    case'file':{const k=foldK(it);return`M${x+w-k},${y}V${y+k}H${x+w}`}
    case'process':return`M${x+w*.1},${y}V${y+h}M${x+w*.9},${y}V${y+h}`;
    case'storage':return`M${x+w*.14},${y}V${y+h}M${x},${y+h*.18}H${x+w}`;
    case'junction':{const cx=x+w/2,cy=y+h/2,dx=w/2*Math.SQRT1_2,dy=h/2*Math.SQRT1_2;return`M${cx-dx},${cy-dy}L${cx+dx},${cy+dy}M${cx+dx},${cy-dy}L${cx-dx},${cy+dy}`}
    case'or':return`M${x+w/2},${y}V${y+h}M${x},${y+h/2}H${x+w}`}
  return''}
// sheets drawn behind the main outline (same fill and stroke)
function shapeUnder(it){if(it.type!=='documents')return[];const o=docsO(it);return[2,1].map(k=>shapePath({...it,type:'document',x:it.x+o*k,y:it.y,w:it.w-o*2,h:it.h-o*2}))}
function shapeIns(it){const {x,y,w,h}=it;switch(it.type){
    case'triangle':return{x:x+w*.2,y:y+h*.35,w:w*.6,h:h*.6};
    case'triangleDown':return{x:x+w*.2,y:y+h*.05,w:w*.6,h:h*.6};
    case'star':return{x:x+w*.25,y:y+h*.28,w:w*.5,h:h*.5};
    case'plus':return{x:x+w*.04,y:y+h/3,w:w*.92,h:h/3};
    case'junction':case'or':return inscribed({...it,type:'ellipse'});
    case'cylinder':{const r=cylRy(it);return{x:x+w*.08,y:y+r*2,w:w*.84,h:h-r*3}}
    case'queue':{const r=queRx(it);return{x:x+r,y,w:w-r*3,h}}
    case'folder':{const t=Math.min(h*.16,24);return{x:x+w*.08,y:y+t,w:w*.84,h:h-t}}
    case'document':return{x:x+w*.08,y,w:w*.84,h:h*.86};
    case'documents':{const o=docsO(it);return{x:x+w*.08,y:y+o*2,w:w*.84-o*2,h:(h-o*2)*.86}}
    case'process':return{x:x+w*.12,y,w:w*.76,h};
    case'storage':return{x:x+w*.16,y:y+h*.18,w:w*.8,h:h*.82};
    case'manualInput':return{x:x+w*.08,y:y+h*.2,w:w*.84,h:h*.8};
    case'shield':return{x:x+w*.12,y,w:w*.76,h:h*.75};
    case'speech':return{x:x+w*.08,y,w:w*.84,h:h*.8};
    case'file':case'trapezoid':return{x:x+w*.1,y,w:w*.8,h}}
  return{x:x+w*.12,y,w:w*.76,h}}

function shapePath(it){const {x,y,w,h}=it;const P=pts=>'M'+pts.map(p=>p[0].toFixed(2)+','+p[1].toFixed(2)).join('L')+'Z';
  switch(it.type){
    case'triangle':return P([[x+w/2,y],[x+w,y+h],[x,y+h]]);
    case'triangleDown':return P([[x,y],[x+w,y],[x+w/2,y+h]]);
    case'trapezoid':{const k=Math.min(w*.2,h*.6);return P([[x+k,y],[x+w-k,y],[x+w,y+h],[x,y+h]])}
    case'manualInput':return P([[x,y+h*.2],[x+w,y],[x+w,y+h],[x,y+h]]);
    case'plus':{const a=w/3,b=h/3;return P([[x+a,y],[x+2*a,y],[x+2*a,y+b],[x+w,y+b],[x+w,y+2*b],[x+2*a,y+2*b],[x+2*a,y+h],[x+a,y+h],[x+a,y+2*b],[x,y+2*b],[x,y+b],[x+a,y+b]])}
    case'file':{const k=foldK(it);return P([[x,y],[x+w-k,y],[x+w,y+k],[x+w,y+h],[x,y+h]])}
    case'folder':{const t=Math.min(h*.16,24),tw=Math.min(w*.4,w-t);return P([[x,y],[x+tw,y],[x+tw+t,y+t],[x+w,y+t],[x+w,y+h],[x,y+h]])}
    case'process':case'storage':return P([[x,y],[x+w,y],[x+w,y+h],[x,y+h]]);
    case'junction':case'or':return ellD(x,y,w,h);
    case'cylinder':{const r=cylRy(it);return`M${x},${y+r}A${w/2},${r} 0 0 1 ${x+w},${y+r}V${y+h-r}A${w/2},${r} 0 0 1 ${x},${y+h-r}Z`}
    case'queue':{const r=queRx(it);return`M${x+r},${y}H${x+w-r}A${r},${h/2} 0 0 1 ${x+w-r},${y+h}H${x+r}A${r},${h/2} 0 0 1 ${x+r},${y}Z`}
    case'document':return`M${x},${y}H${x+w}V${y+h*.86}C${x+w*.75},${y+h*.68} ${x+w*.5},${y+h*1.04} ${x},${y+h*.88}Z`;
    case'documents':{const o=docsO(it);return shapePath({...it,type:'document',x,y:y+o*2,w:w-o*2,h:h-o*2})}
    case'shield':return`M${x},${y}H${x+w}V${y+h*.45}C${x+w},${y+h*.75} ${x+w*.72},${y+h*.9} ${x+w/2},${y+h}C${x+w*.28},${y+h*.9} ${x},${y+h*.75} ${x},${y+h*.45}Z`;
    case'speech':{const bh=h*.8,r=Math.min(w,bh)*.12;return`M${x+r},${y}H${x+w-r}Q${x+w},${y} ${x+w},${y+r}V${y+bh-r}Q${x+w},${y+bh} ${x+w-r},${y+bh}H${x+w*.34}L${x+w*.14},${y+h}L${x+w*.18},${y+bh}H${x+r}Q${x},${y+bh} ${x},${y+bh-r}V${y+r}Q${x},${y} ${x+r},${y}Z`}
    case'hexagon':return P([[x+w*.25,y],[x+w*.75,y],[x+w,y+h/2],[x+w*.75,y+h],[x+w*.25,y+h],[x,y+h/2]]);
    case'parallelogram':{const k=w*(it.skew??.2);return P([[x+k,y],[x+w,y],[x+w-k,y+h],[x,y+h]])}
    case'arrowRight':{const hw=Math.min(w*.4,h);return P([[x,y+h*.28],[x+w-hw,y+h*.28],[x+w-hw,y],[x+w,y+h/2],[x+w-hw,y+h],[x+w-hw,y+h*.72],[x,y+h*.72]])}
    case'arrowLeft':{const hw=Math.min(w*.4,h);return P([[x+w,y+h*.28],[x+hw,y+h*.28],[x+hw,y],[x,y+h/2],[x+hw,y+h],[x+hw,y+h*.72],[x+w,y+h*.72]])}
    case'chevron':{const k=Math.min(w*.35,h*.5);return P([[x,y],[x+w-k,y],[x+w,y+h/2],[x+w-k,y+h],[x,y+h],[x+k,y+h/2]])}
    case'polygon':case'star':{const n=Math.max(3,Math.round(it.type==='star'?(it.points||5):(it.sides||6)));const cx=x+w/2,cy=y+h/2,pts=[];const tot=it.type==='star'?n*2:n;for(let i=0;i<tot;i++){const a=-Math.PI/2+i*2*Math.PI/tot;const r=it.type==='star'&&i%2?(it.inner??.45):1;pts.push([cx+Math.cos(a)*w/2*r,cy+Math.sin(a)*h/2*r])}return P(pts)}}}
function connPath(it,p,q){const dx=q.x-p.x,dy=q.y-p.y;
  if(it.route==='elbow'){if(Math.abs(dx)>=Math.abs(dy)){const mx=p.x+dx/2;return`M${p.x},${p.y}H${mx}V${q.y}H${q.x}`}const my=p.y+dy/2;return`M${p.x},${p.y}V${my}H${q.x}V${q.y}`}
  if(it.route==='curved'){if(Math.abs(dx)>=Math.abs(dy))return`M${p.x},${p.y}C${p.x+dx/2},${p.y} ${q.x-dx/2},${q.y} ${q.x},${q.y}`;return`M${p.x},${p.y}C${p.x},${p.y+dy/2} ${q.x},${q.y-dy/2} ${q.x},${q.y}`}
  return`M${p.x},${p.y}L${q.x},${q.y}`}
const HEADM={arrow:'ah',triangle:'ah',circle:'ahc',diamond:'ahd',bar:'ahb'};
function tableDims(it){it.colW=it.colW||[];it.rowH=it.rowH||[];const cols=it.cols||it.colW.length||1,rows=it.rows||it.rowH.length||1;while(it.colW.length<cols)it.colW.push(140);while(it.rowH.length<rows)it.rowH.push(44);it.colW.length=cols;it.rowH.length=rows;it.cols=cols;it.rows=rows;it.cells=it.cells||[];for(let r=0;r<rows;r++){it.cells[r]=it.cells[r]||[];for(let c=0;c<cols;c++)it.cells[r][c]=it.cells[r][c]||{text:''}}it.cells.length=rows;it.cells.forEach(row=>row.length=cols);it.w=it.colW.reduce((a,b)=>a+b,0);it.h=it.rowH.reduce((a,b)=>a+b,0)}
function cellAt(it,w){let x=it.x,c=-1,r=-1;for(let i=0;i<it.colW.length;i++){if(w.x>=x&&w.x<x+it.colW[i]){c=i;break}x+=it.colW[i]}let y=it.y;for(let i=0;i<it.rowH.length;i++){if(w.y>=y&&w.y<y+it.rowH[i]){r=i;break}y+=it.rowH[i]}return r<0||c<0?null:{r,c}}
function cellBox(it,r,c){let x=it.x,y=it.y;for(let i=0;i<c;i++)x+=it.colW[i];for(let i=0;i<r;i++)y+=it.rowH[i];return{x,y,w:it.colW[c],h:it.rowH[r]}}
function normalizeItem(it){if(it.proto!=null&&!Array.isArray(it.proto))delete it.proto;if(it.type==='text'&&!(it.h>0)){if(!(it.w>0))it.w=300;try{fitText(it)}catch(e){it.h=(it.fs||24)*1.3}}if(!['pen','connector'].includes(it.type)){if(!(+it.w>=0))it.w=100;if(!(+it.h>=0))it.h=100}if(it.runs&&it.text==null)it.text=it.runs.map(r=>r.text).join('');if(it.type==='table')tableDims(it);if(it.type==='emoji'){const s=it.size||it.w||64;it.size=s;it.w=it.h=s}if(it.type==='code'&&!it.w){it.w=480;it.h=200}}
function normalizeFile(f){if(Array.isArray(f.pages)){if(!f.pages.length)delete f.pages;else{f.page=Math.max(0,Math.min(f.pages.length-1,f.page|0));f.pages.forEach((p,i)=>{if(!p.id)p.id='pg'+i;if(i!==f.page&&Array.isArray(p.items))p.items.forEach(normalizeItem)});if(Array.isArray(f.pages[f.page].items)&&!(f.items||[]).length)f.items=f.pages[f.page].items;delete f.pages[f.page].items}}(f.items||[]).forEach(normalizeItem);(f.slides||[]).forEach(s=>s.items.forEach(normalizeItem))}
function itemSVG0(it){
  const id=`data-id="${it.id}"`,hidden=editing&&editing.id===it.id,op=it.op!=null&&it.op<1?` opacity="${it.op}"`:'';
  const jamStroke=mode==='jam'?'#1f1d1a':'none';
  const hasText=it.text&&!hidden;
  switch(it.type){
    case'frame':{let inner='';if(it.instanceOf&&instDepth<4){const m=mainOf(it);if(m){it={...it,...instLook(it)};instDepth++;try{const cl=it.clip!==false;inner=`${cl?`<clipPath id="ic${it.id}" clipPathUnits="userSpaceOnUse"><path d="${boxShapePath(it,false,radiiOf(it))}"/></clipPath>`:''}<g ${cl?`clip-path="url(#ic${it.id})"`:''} style="pointer-events:none">${instanceInner(it)}</g>`}finally{instDepth--}}}
      if(mode==='jam'){const ink=SECTION_INK[it.fill]||'#5b574f';const own=it.stroke&&it.stroke!=='none';return`<g ${id}${op}><rect x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}" rx="${it.r??16}" fill="${fillOf(it,'#EFEDE8')}" stroke="${own?esc(it.stroke):ink}" stroke-opacity="${own?1:.25}" stroke-width="${own?(+it.sw||1):1.5/(view.z||1)}" ${own?dashAttr(it,+it.sw||1):''}/></g>`}
      return`<g ${id}${op}>${boxShapeSVG(it,false,radiiOf(it),fillOf(it,'#fff'),'none')}${inner}</g>`}
    case'sticky':return`<g ${id}${op}><rect x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}" rx="4" fill="${fillOf(it,'#FFE58A')}" filter="url(#sh)"/>${hasText?textBlock(it,'sticky',defFs(it)):''}</g>`;
    case'rect':return`<g ${id}${op}>${(it.radii||it.strokeAlign)?boxShapeSVG(it,false,radiiOf(it,mode==='jam'?10:0),fillOf(it,'none'),jamStroke):`<rect x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}" rx="${it.r??(mode==='jam'?10:0)}" fill="${fillOf(it,'none')}" ${strokeAttr(it,jamStroke)}/>`}${hasText?textBlock(it,'',defFs(it)):''}</g>`;
    case'ellipse':if(it.strokeAlign&&it.strokeAlign!=='center')return`<g ${id}${op}>${boxShapeSVG(it,true,null,fillOf(it,'none'),jamStroke)}${hasText?textBlock(it,'inset',defFs(it),inscribed(it)):''}</g>`;return`<g ${id}${op}><ellipse cx="${it.x+it.w/2}" cy="${it.y+it.h/2}" rx="${it.w/2}" ry="${it.h/2}" fill="${fillOf(it,'none')}" ${strokeAttr(it,jamStroke)}/>${hasText?textBlock(it,'inset',defFs(it),inscribed(it)):''}</g>`;
    case'diamond':{const cx=it.x+it.w/2,cy=it.y+it.h/2;return`<g ${id}${op}><path d="M${cx},${it.y}L${it.x+it.w},${cy}L${cx},${it.y+it.h}L${it.x},${cy}Z" fill="${fillOf(it,'none')}" ${strokeAttr(it,jamStroke)} stroke-linejoin="round"/>${hasText?textBlock(it,'inset',defFs(it),inscribed(it)):''}</g>`}
    case'vector':{const vw=+it.vw||0,vh=+it.vh||0,sx=vw>0?it.w/vw:1,sy=vh>0?it.h/vh:1,ks=Math.sqrt(Math.abs(sx*sy))||1;
      const tf=`translate(${it.x-(+it.vx||0)*sx} ${it.y-(+it.vy||0)*sy}) scale(${sx} ${sy})`,F=fillOf(it,'none'),S=it.stroke&&it.stroke!=='none'?esc(it.stroke):'';
      const rule=p=>p.rule==='evenodd'?' fill-rule="evenodd"':'';let g='';
      // far zoom: detailed paths are thinned to about a screen pixel (see vecLod)
      const tol=lodZ?.6/(lodZ*ks):0,D=p=>tol>=.5?lodD(p,tol):p.d;
      if(lodZ&&Math.max(it.w,it.h)*lodZ<.35&&!sel.has(it.id))return'';
      for(const p of it.paths||[])g+=`<path d="${esc(D(p))}"${rule(p)} fill="${F}"${!it.outline&&S&&it.sw?` stroke="${S}" stroke-width="${(+it.sw)/ks}" stroke-linejoin="round"`:''}/>`;
      if(S){const hair=tol>=.5&&(+it.sw||0)*lodZ<.15;
        for(const p of it.outline||[])g+=hair?`<path d="${esc(D(p))}" fill="none" stroke="${S}" stroke-width="${1/(lodZ*ks)}" stroke-opacity="${Math.min(1,Math.max(.05,(+it.sw||1)*lodZ*1.5)).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`:`<path d="${esc(D(p))}"${rule(p)} fill="${S}" stroke="transparent" stroke-width="${10/ks}"/>`}
      return`<g ${id}${op}><g transform="${tf}">${g}</g></g>`}
    case'triangle':case'triangleDown':case'star':case'polygon':case'hexagon':case'parallelogram':case'trapezoid':case'arrowRight':case'arrowLeft':case'chevron':case'plus':case'cylinder':case'queue':case'file':case'folder':case'document':case'documents':case'process':case'storage':case'manualInput':case'shield':case'speech':case'junction':case'or':{
      const F=fillOf(it,'none'),S=strokeAttr(it,jamStroke),deco=shapeDeco(it);
      return`<g ${id}${op}>${shapeUnder(it).map(d=>`<path d="${d}" fill="${F}" ${S} stroke-linejoin="round"/>`).join('')}<path d="${shapePath(it)}" fill="${F}" ${S} stroke-linejoin="round"/>${deco?`<path d="${deco}" fill="none" ${S||`stroke="${esc(it.stroke&&it.stroke!=='none'?it.stroke:'#1f1d1a')}" stroke-opacity=".35" stroke-width="1"`}/>`:''}${hasText?textBlock(it,'',defFs(it),shapeIns(it)):''}</g>`}
    case'table':{if(!it.colW)tableDims(it);let g=`<rect x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}" rx="${it.r??6}" fill="${fillOf(it,'#fff')}" stroke="${it.stroke||'#cfc9bd'}" stroke-width="1.2"/>`;let y=it.y;
      for(let r=0;r<it.rows;r++){let x=it.x;for(let c=0;c<it.cols;c++){const cell=it.cells[r][c]||{};const cw=it.colW[c],ch=it.rowH[r];if(cell.fill)g+=`<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="${esc(cell.fill)}"/>`;
          const ed=hidden&&editCell&&editCell.r===r&&editCell.c===c;if(!ed&&(cell.text||cell.runs))g+=textBlock({...cell,text:cell.text??(cell.runs||[]).map(x=>x.text).join(''),align:cell.align||'left',ink:cell.ink||it.ink,bold:cell.bold??(r===0&&it.header!==false)},'',cell.fs||it.fs||14,{x:x+8,y,w:cw-16,h:ch});x+=cw}y+=it.rowH[r]}
      let lines='';let x=it.x;for(let c=0;c<it.cols-1;c++){x+=it.colW[c];lines+=`M${x},${it.y}V${it.y+it.h}`}y=it.y;for(let r=0;r<it.rows-1;r++){y+=it.rowH[r];lines+=`M${it.x},${y}H${it.x+it.w}`}
      return`<g ${id}${op}>${g}<path d="${lines}" stroke="${it.stroke||'#cfc9bd'}" stroke-width="1"/></g>`}
    case'emoji':return`<g ${id}${op}><rect x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}" fill="transparent"/><text x="${it.x+it.w/2}" y="${it.y+it.h*.84}" font-size="${it.h*.86}" text-anchor="middle" style="font-family:'Segoe UI Emoji','Apple Color Emoji','Noto Color Emoji',sans-serif">${esc(it.emoji||'⭐')}</text></g>`;
    case'code':return`<g ${id}${op}><rect x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}" rx="10" fill="${fillOf(it,'#1f2230')}"/><text x="${it.x+14}" y="${it.y+22}" font-size="12" fill="#8b90a8" font-family="ui-monospace,Menlo,Consolas,monospace">${esc(it.lang||'code')}</text>${hidden?'':`<foreignObject x="${it.x+14}" y="${it.y+34}" width="${Math.max(1,it.w-28)}" height="${Math.max(1,it.h-44)}"><div xmlns="http://www.w3.org/1999/xhtml" style="font:${it.fs||14}px/1.5 ui-monospace,Menlo,Consolas,monospace;color:#e6e8f2;white-space:pre;overflow:hidden;pointer-events:none">${esc(it.text)}</div></foreignObject>`}</g>`;
    case'text':return`<g ${id}${op}><rect x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}" fill="transparent"/>${hidden?'':textBlock(it,'plain',defFs(it))}</g>`;
    case'image':{const ell=it.shape==='ellipse',rd=ell?null:radiiOf(it);const needClip=ell||rd||it.crop;const cp=needClip?boxShapePath(it,ell,rd):'';
      const h=srcOf(it.src,lodZ?Math.max(it.w,it.h)*lodZ*(devicePixelRatio||1)/(it.crop?Math.max(.01,Math.min(it.crop.w||1,it.crop.h||1)):1):0);
      let img;if(!h)img=`<path d="${cp||`M${it.x},${it.y}h${it.w}v${it.h}h${-it.w}Z`}" fill="#e9e5dc"/>`;
      else if(it.crop){const c=it.crop,cw=Math.max(1e-4,+c.w||1),ch=Math.max(1e-4,+c.h||1),W=it.w/cw,H=it.h/ch;img=`<image href="${esc(h)}" x="${it.x-(+c.x||0)*W}" y="${it.y-(+c.y||0)*H}" width="${W}" height="${H}" preserveAspectRatio="none"/>`}
      else img=`<image href="${esc(h)}" x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}" preserveAspectRatio="${it.fit==='cover'?'xMidYMid slice':it.fit==='contain'?'xMidYMid meet':'none'}"/>`;
      const border=it.stroke&&it.stroke!=='none'&&(+it.sw||1)?(()=>{const sw=+it.sw||1;const g=it.strokeAlign==='inside'?-sw/2:it.strokeAlign==='outside'?sw/2:0;return`<path d="${boxShapePath(it,ell,rd,g)}" fill="none" ${strokeAttr(it,'none')}/>`})():'';
      return`<g ${id}${op}>${needClip?`<clipPath id="c${it.id}" clipPathUnits="userSpaceOnUse"><path d="${cp}"/></clipPath><g clip-path="url(#c${it.id})">${img}</g>`:img}${border}</g>`}
    case'video':return videoSVG(it,id,op);
    case'link':{const u=safeUrl(it.url);let host='';try{host=new URL(u).hostname.replace(/^www\./,'')}catch(e){host=it.url||''}const ch=(host[0]||'?').toUpperCase();const hue=[...host].reduce((a,c)=>a+c.charCodeAt(0),0)%360;
      return`<g ${id}${op}><rect x="${it.x}" y="${it.y}" width="${it.w}" height="${it.h}" rx="12" fill="#fff" stroke="#1f1d1a" stroke-opacity=".12" filter="url(#sh)"/>${it.image?`<clipPath id="lc${it.id}"><rect x="${it.x+10}" y="${it.y+10}" width="${it.h-20}" height="${it.h-20}" rx="8"/></clipPath><image href="${esc(srcOf(it.image,lodZ?it.h*lodZ*(devicePixelRatio||1):0))}" x="${it.x+10}" y="${it.y+10}" width="${it.h-20}" height="${it.h-20}" preserveAspectRatio="xMidYMid slice" clip-path="url(#lc${it.id})"/>`:`<rect x="${it.x+14}" y="${it.y+(it.h-44)/2}" width="44" height="44" rx="10" fill="hsl(${hue},55%,88%)"/><text x="${it.x+36}" y="${it.y+it.h/2+8}" text-anchor="middle" font-size="22" font-weight="700" fill="hsl(${hue},45%,32%)" font-family="-apple-system,Segoe UI,Roboto,sans-serif">${esc(ch)}</text>`}<foreignObject x="${it.x+(it.image?it.h:70)}" y="${it.y+10}" width="${Math.max(10,it.w-(it.image?it.h+14:84))}" height="${it.h-20}"><div xmlns="http://www.w3.org/1999/xhtml" style="height:100%;display:flex;flex-direction:column;justify-content:center;font-family:-apple-system,Segoe UI,Roboto,sans-serif;pointer-events:none;overflow:hidden"><div style="font-weight:600;font-size:15px;color:#1f1d1a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(it.title||host)}</div><div style="font-size:12.5px;color:#77736b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">↗ ${esc(host)}</div></div></foreignObject></g>`}
    case'pen':{const d=smoothPath(it.pts);
      if(it.washi)return`<g ${id}${op} transform="translate(${it.x},${it.y})"><path d="${d}" fill="none" stroke="${it.stroke}" stroke-opacity=".85" stroke-width="${it.sw}" stroke-linecap="butt"/><path d="${d}" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="${it.sw}" stroke-dasharray="3 9" stroke-linecap="butt"/><path d="${d}" fill="none" stroke="#000" stroke-opacity=".06" stroke-width="${it.sw*.12}" transform="translate(0,${it.sw*.38})"/></g>`;
      if(it.hl)return`<g ${id}${op} transform="translate(${it.x},${it.y})"><path d="${d}" fill="none" stroke="${it.stroke}" stroke-opacity=".45" stroke-width="${it.sw}" stroke-linecap="round" stroke-linejoin="round" style="mix-blend-mode:multiply"/></g>`;
      return`<g ${id}${op} transform="translate(${it.x},${it.y})"><path d="${d}" fill="none" stroke="transparent" stroke-width="${Math.max(16,it.sw+12)}" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${it.stroke}" stroke-width="${it.sw}" stroke-linecap="round" stroke-linejoin="round"/></g>`}
    case'connector':{const [p,q]=connEnds(it);const mid={x:(p.x+q.x)/2,y:(p.y+q.y)/2};const eh=it.endHead||(it.head===false?'none':'arrow'),sh=it.startHead||'none';const sw=it.sw||2.5;
      const marks=`${HEADM[eh]?`marker-end="url(#${HEADM[eh]})"`:''} ${HEADM[sh]?`marker-start="url(#${HEADM[sh]})"`:''}`;const d=connPath(it,p,q);
      return`<g ${id}${op}><path d="${d}" fill="none" stroke="transparent" stroke-width="18"/><path d="${d}" fill="none" stroke="${it.stroke}" stroke-width="${sw}" stroke-linejoin="round" ${it.dash?`stroke-dasharray="${Array.isArray(it.dash)?it.dash.join(' '):'8 6'}"`:''} ${marks}/>${hasText?`<foreignObject x="${mid.x-80}" y="${mid.y-16}" width="160" height="32" style="overflow:visible"><div xmlns="http://www.w3.org/1999/xhtml" class="txt" style="padding:0;font-size:14px"><span style="background:#f6f4ef;padding:2px 6px;border-radius:4px">${esc(it.text)}</span></div></foreignObject>`:''}</g>`}
  }
  return'';
}
/* ---------- far-zoom detail for vector paths ----------
   Pen strokes imported from FigJam carry their outline as huge path data (one board had 115 MB of it).
   When zoomed out, each path is drawn from a thinned copy with points about a screen pixel apart, made once per
   path and zoom step and kept in memory. Exports and close-up views always use the full path. */
const lodCache=new WeakMap();
function lodD(p,tol){const d=p.d;if(typeof d!=='string'||d.length<600)return d;
  const step=Math.pow(2,Math.floor(Math.log2(tol)));let c=lodCache.get(p);if(!c){c=new Map();lodCache.set(p,c)}
  let r=c.get(step);if(r===undefined){r=thinPath(d,step);if(r==null||r.length>=d.length*.9)r=d;c.set(step,r)}return r}
// returns thinned d (string) or null if the path uses commands we don't simplify
function thinPath(d,t){const n=d.length;let i=0;const t2=t*t;
  const dec=t>=8?0:t>=0.8?1:t>=.08?2:3;const m=Math.pow(10,dec);const R=v=>Math.round(v*m)/m;
  let out='',cmd='',lx=0,ly=0,kx=0,ky=0,sx=0,sy=0,sub='',cnt=0,minx=0,maxx=0,miny=0,maxy=0;
  const nums=[];
  function num(){while(i<n){const c=d.charCodeAt(i);if(c===32||c===44||c===10||c===13||c===9)i++;else break}
    if(i>=n)return NaN;const c=d.charCodeAt(i);if(!(c===45||c===43||c===46||(c>=48&&c<=57)))return NaN;
    const s=i;i++;let seenDot=c===46,seenE=false;while(i<n){const k=d.charCodeAt(i);if(k>=48&&k<=57)i++;else if(k===46&&!seenDot&&!seenE){seenDot=true;i++}else if((k===101||k===69)&&!seenE){seenE=true;i++;const q=d.charCodeAt(i);if(q===45||q===43)i++}else break}
    return +d.slice(s,i)}
  function flush(close){if(!sub)return;if(cnt>1||close)out+=sub+(close?'Z':'');else out+=sub+`L${R(kx)} ${R(ky)}`;sub='';cnt=0}
  function keep(x,y,c){const dx=x-kx,dy=y-ky;if(dx*dx+dy*dy<t2)return;kx=x;ky=y;cnt++;
    sub+=c?`C${R(c[0])} ${R(c[1])} ${R(c[2])} ${R(c[3])} ${R(x)} ${R(y)}`:`L${R(x)} ${R(y)}`}
  while(i<n){const c=d.charCodeAt(i);
    if(c===32||c===44||c===10||c===13||c===9){i++;continue}
    if((c>=65&&c<=90)||(c>=97&&c<=122)){cmd=d[i];i++;
      if(cmd==='Z'||cmd==='z'){flush(true);lx=sx;ly=sy;kx=sx;ky=sy;continue}
      if('MLCQ'.indexOf(cmd)<0)return null;}
    else if(!cmd)return null;
    if(cmd==='M'){const x=num(),y=num();if(isNaN(y))return null;flush(false);sx=lx=kx=x;sy=ly=ky=y;sub=`M${R(x)} ${R(y)}`;cnt=0;cmd='L';continue}
    if(cmd==='L'){const x=num(),y=num();if(isNaN(y))return null;keep(x,y);lx=x;ly=y;continue}
    if(cmd==='C'){const a=num(),b=num(),e=num(),f=num(),x=num(),y=num();if(isNaN(y))return null;
      const dx=x-kx,dy=y-ky;if(dx*dx+dy*dy>=16*t2)keep(x,y,[a,b,e,f]);else keep(x,y);lx=x;ly=y;continue}
    if(cmd==='Q'){const a=num(),b=num(),x=num(),y=num();if(isNaN(y))return null;
      const dx=x-kx,dy=y-ky;if(dx*dx+dy*dy>=16*t2)keep(x,y,[kx+2/3*(a-kx),ky+2/3*(b-ky),x+2/3*(a-x),y+2/3*(b-y)]);else keep(x,y);lx=x;ly=y;continue}
    return null}
  flush(false);return out}

// Section title ink: the preset fills keep their tinted ink; any other colour gets light or dark text by contrast.
function solidOf(f){if(f&&typeof f==='object'){const st=f.stops||[];return st.length?st[Math.floor(st.length/2)].color:null}return f}
function rgbOf(c){if(typeof c!=='string')return null;c=c.trim();let m=c.match(/^#([0-9a-f]{3,8})$/i);
  if(m){let h=m[1];if(h.length<6)h=h.split('').map(x=>x+x).join('');return[0,2,4].map(i=>parseInt(h.slice(i,i+2),16))}
  m=c.match(/^rgba?\(\s*([\d.]+)[ ,]+([\d.]+)[ ,]+([\d.]+)/i);return m?[+m[1],+m[2],+m[3]]:null}
function lumOf(rgb){const [r,g,b]=rgb.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*r+.7152*g+.0722*b}
function sectionInk(it){const f=solidOf(it.fill)||'#EFEDE8';const k=typeof f==='string'?f.toUpperCase():f;if(SECTION_INK[k])return SECTION_INK[k];
  const rgb=rgbOf(f);if(!rgb)return'#5b574f';const L=lumOf(rgb);
  // pick whichever of white / near-black reads better on this fill
  return(1.05)/(L+.05)>=(L+.05)/(.03+.05)?'#ffffff':'#2b2925'}
// u = world units per label pixel: 1/z for the live screen layer, 1 for exports.
function sectionLabelAt(it,x,y,w,fs,u){const nm=it.name||'Section';const lw=Math.min(Math.max(w,fs*3),nm.length*fs*.58+fs*1.6),lh=fs*1.9;const ink=sectionInk(it);const max=Math.max(1,Math.floor((lw-fs*1.6)/(fs*.58)));
  const bg=solidOf(it.fill)||'#EFEDE8';
  return`<g data-id="${it.id}" style="cursor:move"><rect data-flabel="${it.id}" x="${x}" y="${y-lh-6*u}" width="${lw}" height="${lh}" rx="${lh/2}" fill="${esc(bg)}" stroke="${ink}" stroke-opacity=".35" stroke-width="${1.2*u}"/><text data-flabel="${it.id}" x="${x+fs*.8}" y="${y-6*u-lh/2+fs*.36}" font-size="${fs}" font-weight="600" fill="${ink}" font-family="-apple-system,Segoe UI,Roboto,sans-serif">${esc(nm.length>max?nm.slice(0,Math.max(1,max-1))+'…':nm)}</text></g>`}
function sectionLabel(it,z){const fs=Math.min(48,Math.max(12,15/z));return sectionLabelAt(it,it.x,it.y,it.w,fs,1/z)}
/* Live section titles are drawn in screen space and re-placed every frame, so they stay pinned to their section
   while zooming instead of scaling with the board and jumping when the zoom settles. */
let labelsHTML='';
const zoomLabel=()=>{const p=view.z*100;return(p<1?p.toFixed(1):Math.round(p))+'%'};
function drawLabels(){const el=$('#labels');let h='';
  if(mode==='jam'&&ctx&&Math.min(48*view.z,Math.max(12*view.z,15))>=4){const z=view.z,fs=Math.min(48*z,Math.max(12*z,15)),W=innerWidth,Hh=innerHeight;
    for(const it of ctx.items){if(it.type!=="frame"||it.hidden)continue;const p=toS(it.x,it.y),w=it.w*z;
      if(p.x>W||p.x+Math.max(w,fs*3)<0||p.y-fs*2.2>Hh||p.y+it.h*z<0)continue;h+=sectionLabelAt(it,p.x,p.y,w,fs,1)}}
  if(h!==labelsHTML){labelsHTML=h;el.innerHTML=h}}
const labelsSVG=(list,z)=>mode==='jam'?list.filter(i=>i.type==='frame'&&!i.hidden).map(i=>sectionLabel(i,z)).join(''):'';
function order(list){
  const zf=zFile||file;if(mode!=='jam'&&zf&&zf.zorder==='list')return list.slice();
  if(mode==='jam')return[...list.filter(i=>i.type==='frame'),...list.filter(i=>i.type!=='connector'&&i.type!=='frame'),...list.filter(i=>i.type==='connector')];
  return[...list.filter(i=>i.type==='frame'),...list.filter(i=>i.type!=='frame')]}
function sceneSVG(list){return withItems(list,()=>renderItems(list)+labelsSVG(list,1))}
/* Rendering is incremental: each item is its own <g> in #world, re-parsed only when its markup changes.
   Big boards draw only what is near the screen. render() = content changed; renderView() = only the camera moved. */
let rq=0,sceneDirty=true,zoomT=0,drawn=null;
const CULL_MIN=300;
function render(){sceneDirty=true;schedule()}
function renderView(){schedule()}
function schedule(){if(rq)return;rq=requestAnimationFrame(()=>{rq=0;if(sceneDirty||!covered())draw();else drawView()})}
function viewRect(m){const z=view.z,w=innerWidth/z,h=innerHeight/z,x=-view.x/z,y=-view.y/z;return{x:x-w*m,y:y-h*m,x2:x+w*(1+m),y2:y+h*(1+m)}}
function covered(){if(!drawn||drawn.ctx!==ctx)return false;if(!drawn.r)return true;const v=viewRect(0),r=drawn.r;return v.x>=r.x&&v.y>=r.y&&v.x2<=r.x2&&v.y2<=r.y2}
function nearView(it,r){let b;try{b=bbox(it)}catch(e){return true}if(!b||!isFinite(b.x+b.y+b.w+b.h))return true;
  const p=Math.max(b.w,b.h)*(it.text!=null||it.runs||it.type==='connector'||it.type==='table'?1:.5)+60;return b.x-p<r.x2&&b.x+b.w+p>r.x&&b.y-p<r.y2&&b.y+b.h+p>r.y}
const wNodes=new Map();
/* Switching tabs keeps what was drawn: the board you leave keeps its canvas nodes (for the last few boards), and coming
   back puts them back as they were instead of drawing every item again. */
const sceneStash=new Map();let sceneFast=null;const STASH_MAX=4;
function stashScene(){if(!ctx||!file||!drawn||drawn.ctx!==ctx||!wNodes.size||sceneDirty)return;const frag=document.createDocumentFragment();
  for(const n of [...world.childNodes])if(n.__dk)frag.appendChild(n);else n.remove();
  sceneStash.delete(ctx);sceneStash.set(ctx,{frag,nodes:[...wNodes],drawn,items:ctx.items,upd:file.updated,file});wNodes.clear();drawn=null;
  while(sceneStash.size>STASH_MAX)sceneStash.delete(sceneStash.keys().next().value)}
function restoreScene(){const st=sceneStash.get(ctx);if(!st)return;sceneStash.delete(ctx);if(st.items!==ctx.items||st.upd!==file.updated||st.file!==file)return;
  for(const v of wNodes.values())v.el.remove();wNodes.clear();for(const [k,v] of st.nodes)wNodes.set(k,v);world.prepend(st.frag);drawn=st.drawn;sceneFast=ctx}
function unstash(f){for(const [k,st] of [...sceneStash])if(st.file===f)sceneStash.delete(k)}
function patchWorld(entries){const keep=new Set();for(const e of entries)keep.add(e[0]);
  for(const [k,v] of wNodes)if(!keep.has(k)){v.el.remove();wNodes.delete(k)}
  for(const n of [...world.childNodes])if(!n.__dk)n.remove();
  let ref=world.firstChild;
  for(const [k,h] of entries){let v=wNodes.get(k);
    if(!v){const el=document.createElementNS(NS,'g');el.__dk=k;el.innerHTML=h;v={el,h};wNodes.set(k,v)}
    else if(v.h!==h){const el=document.createElementNS(NS,'g');el.__dk=k;el.innerHTML=h;if(ref===v.el)ref=el;v.el.replaceWith(el);v.el=el;v.h=h}
    if(v.el===ref)ref=ref.nextSibling;else world.insertBefore(v.el,ref)}}
function sceneEntries(pre){const L=ctx.items;const cull=mode!=='present'&&L.length>CULL_MIN;const r=cull?viewRect(.6):null;
  const out=[];const seen=new Set();if(pre)out.push(['~pre',pre]);const defs=clipMaskDefs(L);if(defs)out.push(['~defs',defs]);
  for(const it of order(L)){if(r&&!nearView(it,r))continue;const h=itemWrapped(it);if(!h)continue;let k=it.id;if(seen.has(k)){let n=2;while(seen.has(k+'#'+n))n++;k+='#'+n}seen.add(k);out.push([k,h])}
  return{out,r}}
function drawView(){
  world.setAttribute('transform',`translate(${view.x},${view.y}) scale(${view.z})`);
  const g=$('#dots');const s=24*view.z;g.setAttribute('width',s);g.setAttribute('height',s);g.setAttribute('patternTransform',`translate(${view.x%s},${view.y%s})`);
  g.firstElementChild.setAttribute('r',Math.max(.6,Math.min(1.4,1.1*view.z)));
  grid.style.opacity=(mode!=='jam'||view.z<.35||S.grid===false)?0:1;
  drawLabels();drawOverlay();$('#zoomPct').textContent=zoomLabel();
  // zoom changes previews and label sizes: redraw once the zooming settles
  if(drawn&&drawn.z!==view.z){clearTimeout(zoomT);zoomT=setTimeout(render,160)}}
function draw(){
  if(!ctx)return;sceneDirty=false;clearTimeout(zoomT);
  world.setAttribute('transform',`translate(${view.x},${view.y}) scale(${view.z})`);
  const g=$('#dots');const s=24*view.z;g.setAttribute('width',s);g.setAttribute('height',s);g.setAttribute('patternTransform',`translate(${view.x%s},${view.y%s})`);
  g.firstElementChild.setAttribute('r',Math.max(.6,Math.min(1.4,1.1*view.z)));
  grid.style.opacity=(mode!=='jam'||view.z<.35||S.grid===false)?0:1;$('#gridBtn').classList.toggle('on',S.grid!==false)
  let pre='';
  if(mode==='present')pre=`<rect x="0" y="0" width="${SLIDE.w}" height="${SLIDE.h}" fill="${ctx.bg||'#fff'}" filter="url(#sh2)"/><clipPath id="slideClip"><rect width="${SLIDE.w}" height="${SLIDE.h}"/></clipPath>`;
  const fast=sceneFast===ctx&&covered()&&drawn.z===view.z;sceneFast=null;
  if(!fast){lodZ=view.z;liveDraw=true;try{const sc=sceneEntries(pre);patchWorld(sc.out);drawn={ctx,z:view.z,r:sc.r}}finally{lodZ=0;liveDraw=false}}
  mountVideos();
  drawLabels();drawOverlay();
  $('#zoomPct').textContent=zoomLabel();
  renderProps();renderSides();
}
function drawOverlay(){
  drawCropGhost();
  let h='';
  // frame name labels
  const allFr=mode==='design'?ctx.items.filter(f=>f.type==='frame'):[];
  for(const f of allFr){const fb=bbox(f);if(allFr.some(o=>o!==f&&o.id!==f.id&&inside(fb,bbox(o))))continue;const p=toS(f.x,f.y);const col=f.component||f.instanceOf?'#8a52e0':sel.has(f.id)?'#3b6df0':'#77736b';h+=`<text data-flabel="${f.id}" x="${p.x}" y="${p.y-7}" font-size="12" fill="${col}" style="cursor:default">${f.component?'❖ ':f.instanceOf?'◇ ':''}${esc(f.name||'Frame')}${f.layout?' ⇶':''}</text>`}
  const ids=[...sel].filter(byId);
  for(const id of ids){const it=byId(id);if(vedit&&vedit.id===id)continue;
    if(it.type==='connector'){const [p,q]=connEnds(it).map(v=>toS(v.x,v.y));h+=`<line x1="${p.x}" y1="${p.y}" x2="${q.x}" y2="${q.y}" stroke="#3b6df0" stroke-width="2" opacity=".5"/>`;
      for(const [k,v] of [['from',p],['to',q]])h+=`<circle data-end="${k}" data-cid="${id}" cx="${v.x}" cy="${v.y}" r="${isTouchDevice?10:7}" fill="#fff" stroke="#3b6df0" stroke-width="2"/>`;continue}
    const b=bbox(it),p=toS(b.x,b.y);h+=`<rect x="${p.x-(mode==='jam'?4:0)}" y="${p.y-(mode==='jam'?4:0)}" width="${b.w*view.z+(mode==='jam'?8:0)}" height="${b.h*view.z+(mode==='jam'?8:0)}" fill="none" stroke="#3b6df0" stroke-width="1.5" rx="${mode==='jam'?4:0}" pointer-events="none"/>`}
  if(ids.length===1&&!veditItem()){const it=byId(ids[0]);if(it.type!=='connector'&&it.type!=='pen'&&!it.locked){const b=bbox(it),p=toS(b.x,b.y),W=b.w*view.z,Hh=b.h*view.z,o=mode==='jam'?4:0;
    const hs=isTouchDevice?10:5;
    const hds=[['nw',p.x-o,p.y-o],['ne',p.x+W+o,p.y-o],['sw',p.x-o,p.y+Hh+o],['se',p.x+W+o,p.y+Hh+o]];
    if(mode!=='jam'&&W>40&&Hh>40)hds.push(['n',p.x+W/2,p.y],['s',p.x+W/2,p.y+Hh],['w',p.x,p.y+Hh/2],['e',p.x+W,p.y+Hh/2]);
    const cur={nw:'nwse',se:'nwse',ne:'nesw',sw:'nesw',n:'ns',s:'ns',e:'ew',w:'ew'};
    for(const [k,x,y] of hds)h+=`<rect data-handle="${k}" x="${x-hs}" y="${y-hs}" width="${hs*2}" height="${hs*2}" rx="${mode==='jam'?3:1}" fill="#fff" stroke="#3b6df0" stroke-width="1.5" style="cursor:${cur[k]}-resize"/>`;
    if(mode!=='jam'&&act&&(act.kind==='move'||act.kind==='resize')){h+=`<g font-size="11" fill="#fff"><rect x="${p.x+W/2-38}" y="${p.y+Hh+10}" width="76" height="18" rx="4" fill="#3b6df0"/><text x="${p.x+W/2}" y="${p.y+Hh+23}" text-anchor="middle">${Math.round(b.w)} × ${Math.round(b.h)}</text></g>`}
  }}
  {const bb=ids.length>1&&scaleBox();if(bb){const p=toS(bb.x,bb.y),o=mode==='jam'?10:3,x=p.x-o,y=p.y-o,W=bb.w*view.z+2*o,Hh=bb.h*view.z+2*o,hs=isTouchDevice?10:5;
    h+=`<rect data-selbox x="${x}" y="${y}" width="${W}" height="${Hh}" fill="none" stroke="#3b6df0" stroke-width="1" pointer-events="none"/>`;
    if(!(act&&act.kind==='marq'))for(const [k,hx,hy] of [['nw',x,y],['ne',x+W,y],['sw',x,y+Hh],['se',x+W,y+Hh]])h+=`<rect data-handle="${k}" x="${hx-hs}" y="${hy-hs}" width="${hs*2}" height="${hs*2}" rx="${mode==='jam'?3:1}" fill="#fff" stroke="#3b6df0" stroke-width="1.5" style="cursor:${k==='nw'||k==='se'?'nwse':'nesw'}-resize"/>`;
    if(act&&act.kind==='scale'&&act.moved)h+=`<g font-size="11" fill="#fff" pointer-events="none"><rect x="${x+W/2-48}" y="${y+Hh+10}" width="96" height="18" rx="4" fill="#3b6df0"/><text x="${x+W/2}" y="${y+Hh+23}" text-anchor="middle">${Math.round(bb.w)} × ${Math.round(bb.h)}</text></g>`}}
  {const inst=iselValid();const k=inst&&instKid(inst,isel.kid);if(k){const b=bbox(k),p=toS(b.x,b.y);h+=`<rect x="${p.x}" y="${p.y}" width="${b.w*view.z}" height="${b.h*view.z}" fill="none" stroke="#8a52e0" stroke-width="2" pointer-events="none"/><text pointer-events="none"  x="${p.x}" y="${p.y+b.h*view.z+15}" font-size="11" fill="#8a52e0">◇ ${esc(layerName(k))}</text>`}}
  for(const id of ids){const it=byId(id);if(it.locked){const b=bbox(it),p=toS(b.x+b.w,b.y);h+=`<g transform="translate(${p.x-6},${p.y-22})"><rect width="20" height="20" rx="6" fill="#3b6df0"/><path d="M6 9V7a4 4 0 018 0v2" fill="none" stroke="#fff" stroke-width="1.6"/><rect x="5" y="9" width="10" height="7" rx="1.5" fill="#fff"/></g>`}}
  for(const gd of guides){if(gd.x!=null){const x=toS(gd.x,0).x;h+=`<line x1="${x}" y1="0" x2="${x}" y2="${innerHeight}" stroke="#f0447a" stroke-width="1"/>`}else{const y=toS(0,gd.y).y;h+=`<line x1="0" y1="${y}" x2="${innerWidth}" y2="${y}" stroke="#f0447a" stroke-width="1"/>`}}
  if(marq){const a=toS(marq.x0,marq.y0),b=toS(marq.x1,marq.y1);h+=`<rect x="${Math.min(a.x,b.x)}" y="${Math.min(a.y,b.y)}" width="${Math.abs(a.x-b.x)}" height="${Math.abs(a.y-b.y)}" fill="rgba(59,109,240,.08)" stroke="#3b6df0" stroke-width="1"/>`}
  if(draft){if(draft.type==='connector'){const a=toS(draft.p.x,draft.p.y),b=toS(draft.q.x,draft.q.y);h+=`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#3b6df0" stroke-width="2" stroke-dasharray="6 4"/>`;if(draft.hover){const hb=bbox(byId(draft.hover)),hp=toS(hb.x,hb.y);h+=`<rect x="${hp.x-6}" y="${hp.y-6}" width="${hb.w*view.z+12}" height="${hb.h*view.z+12}" rx="8" fill="none" stroke="#3b6df0" stroke-width="2" stroke-dasharray="4 3"/>`}}
    else if(draft.type==='pen'){h+=`<g transform="translate(${view.x},${view.y}) scale(${view.z})"><path d="${smoothPath(draft.pts)}" fill="none" stroke="${draft.stroke}" stroke-opacity="${draft.hl?.45:draft.washi?.85:1}" stroke-linecap="${draft.washi?'butt':'round'}" stroke-width="${draft.sw}" stroke-linecap="round" stroke-linejoin="round"/></g>`}
    else{const a=toS(draft.x,draft.y);h+=`<rect x="${a.x}" y="${a.y}" width="${draft.w*view.z}" height="${draft.h*view.z}" rx="${mode==='jam'?6:0}" fill="rgba(59,109,240,.06)" stroke="#3b6df0" stroke-width="1.5" stroke-dasharray="5 4"/>`}}
  h+=vecOverlay();h+=protoOverlay();
  h=guidesSVG()+h+measureSVG()+rulerSVG();
  overlay.innerHTML=h;
}

/* ---------- vector paths: the Pen tool (P) and point editing ----------
   An editable vector keeps subs:[{nodes:[{x,y,ix?,iy?,ox?,oy?}],closed}] in its path space (vx,vy,vw,vh);
   ix/iy and ox/oy are the in and out handles (absent = sharp corner). `paths` is rebuilt from subs on every edit. */
const hIn=n=>n.ix!=null?{x:n.ix,y:n.iy}:{x:n.x,y:n.y};
const hOut=n=>n.ox!=null?{x:n.ox,y:n.oy}:{x:n.x,y:n.y};
const r3=v=>Math.round(v*1000)/1000;
function segsOf(s){const N=s.nodes,out=[];const n=s.closed?N.length:N.length-1;for(let i=0;i<n;i++)out.push([N[i],N[(i+1)%N.length],i]);return out}
const isLine=(a,b)=>a.ox==null&&b.ix==null;
function subsD(subs,P=p=>p){let d='';for(const s of subs){const N=s.nodes;if(!N.length)continue;const f=P(N[0]);d+=`M${r3(f.x)},${r3(f.y)}`;
    for(const [a,b] of segsOf(s)){const q=P(b);if(isLine(a,b))d+=`L${r3(q.x)},${r3(q.y)}`;else{const c1=P(hOut(a)),c2=P(hIn(b));d+=`C${r3(c1.x)},${r3(c1.y)} ${r3(c2.x)},${r3(c2.y)} ${r3(q.x)},${r3(q.y)}`}}
    if(s.closed)d+='Z'}return d}
function cubicExt(p0,p1,p2,p3){let mn=Math.min(p0,p3),mx=Math.max(p0,p3);const a=-p0+3*p1-3*p2+p3,b=2*(p0-2*p1+p2),c=p1-p0;const ts=[];
  if(Math.abs(a)<1e-12){if(Math.abs(b)>1e-12)ts.push(-c/b)}else{const D=b*b-4*a*c;if(D>=0){const r=Math.sqrt(D);ts.push((-b+r)/(2*a),(-b-r)/(2*a))}}
  for(const t of ts)if(t>0&&t<1){const u=1-t,v=u*u*u*p0+3*u*u*t*p1+3*u*t*t*p2+t*t*t*p3;mn=Math.min(mn,v);mx=Math.max(mx,v)}return[mn,mx]}
function subsBounds(subs){let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity;
  for(const s of subs){for(const n of s.nodes){x0=Math.min(x0,n.x);y0=Math.min(y0,n.y);x1=Math.max(x1,n.x);y1=Math.max(y1,n.y)}
    for(const [a,b] of segsOf(s)){if(isLine(a,b))continue;const p=hOut(a),q=hIn(b);const ex=cubicExt(a.x,p.x,q.x,b.x),ey=cubicExt(a.y,p.y,q.y,b.y);x0=Math.min(x0,ex[0]);x1=Math.max(x1,ex[1]);y0=Math.min(y0,ey[0]);y1=Math.max(y1,ey[1])}}
  return isFinite(x0)?{x0,y0,x1,y1}:null}
// SVG arc → cubic Béziers (SVG spec, appendix F.6)
function arcCubics(x1,y1,rx,ry,phi,fa,fs,x2,y2){rx=Math.abs(rx);ry=Math.abs(ry);if(!rx||!ry||(x1===x2&&y1===y2))return[[x1,y1,x2,y2,x2,y2]];const r=phi*Math.PI/180,cs=Math.cos(r),sn=Math.sin(r);
  const dx=(x1-x2)/2,dy=(y1-y2)/2,xp=cs*dx+sn*dy,yp=-sn*dx+cs*dy;const L=xp*xp/(rx*rx)+yp*yp/(ry*ry);if(L>1){rx*=Math.sqrt(L);ry*=Math.sqrt(L)}
  let co=Math.sqrt(Math.max(0,(rx*rx*ry*ry-rx*rx*yp*yp-ry*ry*xp*xp)/(rx*rx*yp*yp+ry*ry*xp*xp)));if(!!+fa===!!+fs)co=-co;
  const cxp=co*rx*yp/ry,cyp=-co*ry*xp/rx,cx=cs*cxp-sn*cyp+(x1+x2)/2,cy=sn*cxp+cs*cyp+(y1+y2)/2;const ang=(ux,uy,vx,vy)=>Math.atan2(ux*vy-uy*vx,ux*vx+uy*vy);
  const t1=ang(1,0,(xp-cxp)/rx,(yp-cyp)/ry);let dt=ang((xp-cxp)/rx,(yp-cyp)/ry,(-xp-cxp)/rx,(-yp-cyp)/ry);if(!+fs&&dt>0)dt-=2*Math.PI;else if(+fs&&dt<0)dt+=2*Math.PI;
  const n=Math.max(1,Math.ceil(Math.abs(dt)/(Math.PI/2)-1e-9)),st=dt/n,k=4/3*Math.tan(st/4);
  const P=t=>{const ex=Math.cos(t)*rx,ey=Math.sin(t)*ry;return[cs*ex-sn*ey+cx,sn*ex+cs*ey+cy]},Dv=t=>{const ex=-Math.sin(t)*rx,ey=Math.cos(t)*ry;return[cs*ex-sn*ey,sn*ex+cs*ey]};
  const out=[];for(let i=0;i<n;i++){const a=t1+i*st,b=a+st,p0=P(a),p3=P(b),d0=Dv(a),d3=Dv(b);out.push([p0[0]+k*d0[0],p0[1]+k*d0[1],p3[0]-k*d3[0],p3[1]-k*d3[1],p3[0],p3[1]])}
  out[n-1][4]=x2;out[n-1][5]=y2;return out}
function parseD(d){const T=String(d||'').match(/[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g)||[];let i=0,cmd='',x=0,y=0,sx=0,sy=0,lc=null,lq=null,cur=null;const subs=[];
  const isCmd=t=>/^[a-zA-Z]$/.test(t),num=()=>+T[i++];
  const start=(px,py)=>{cur={nodes:[{x:px,y:py}],closed:false};subs.push(cur);sx=px;sy=py};
  const lineTo=(px,py)=>{if(!cur)start(x,y);cur.nodes.push({x:px,y:py})};
  const curveTo=(a,b,c,e,px,py)=>{if(!cur)start(x,y);const l=cur.nodes[cur.nodes.length-1];l.ox=a;l.oy=b;cur.nodes.push({x:px,y:py,ix:c,iy:e})};
  while(i<T.length){if(isCmd(T[i]))cmd=T[i++];else if(!cmd||/z/i.test(cmd)){i++;continue}
    const rel=cmd!==cmd.toUpperCase(),C=cmd.toUpperCase(),ox=rel?x:0,oy=rel?y:0;if(C!=='Z'&&i>=T.length)break;
    switch(C){
      case'M':{const px=num()+ox,py=num()+oy;start(px,py);x=px;y=py;cmd=rel?'l':'L';lc=lq=null;break}
      case'L':{const px=num()+ox,py=num()+oy;lineTo(px,py);x=px;y=py;lc=lq=null;break}
      case'H':{const px=num()+ox;lineTo(px,y);x=px;lc=lq=null;break}
      case'V':{const py=num()+oy;lineTo(x,py);y=py;lc=lq=null;break}
      case'C':{const a=num()+ox,b=num()+oy,c=num()+ox,e=num()+oy,px=num()+ox,py=num()+oy;curveTo(a,b,c,e,px,py);lc={x:c,y:e};lq=null;x=px;y=py;break}
      case'S':{const r=lc?{x:2*x-lc.x,y:2*y-lc.y}:{x,y};const c=num()+ox,e=num()+oy,px=num()+ox,py=num()+oy;curveTo(r.x,r.y,c,e,px,py);lc={x:c,y:e};lq=null;x=px;y=py;break}
      case'Q':case'T':{let qx,qy;if(C==='Q'){qx=num()+ox;qy=num()+oy}else{qx=lq?2*x-lq.x:x;qy=lq?2*y-lq.y:y}const px=num()+ox,py=num()+oy;
        curveTo(x+2/3*(qx-x),y+2/3*(qy-y),px+2/3*(qx-px),py+2/3*(qy-py),px,py);lq={x:qx,y:qy};lc=null;x=px;y=py;break}
      case'A':{const rx=num(),ry=num(),ph=num(),fa=num(),fs=num(),px=num()+ox,py=num()+oy;for(const c of arcCubics(x,y,rx,ry,ph,fa,fs,px,py))curveTo(...c);x=px;y=py;lc=lq=null;break}
      case'Z':{if(cur){cur.closed=true;const N=cur.nodes;if(N.length>1){const l=N[N.length-1];if(Math.abs(l.x-N[0].x)<1e-6&&Math.abs(l.y-N[0].y)<1e-6){if(l.ix!=null){N[0].ix=l.ix;N[0].iy=l.iy}N.pop()}}}x=sx;y=sy;cur=null;lc=lq=null;break}
      default:i++}}
  return subs.filter(s=>s.nodes.length>1||(s.nodes.length===1&&false))}
// path space ↔ world, through the box scale, flips and rotation (the same transform the renderer uses)
function vecM(it){const vw=+it.vw||0,vh=+it.vh||0,sx=vw>0?it.w/vw:1,sy=vh>0?it.h/vh:1,a=(+it.rot||0)*Math.PI/180;
  return{sx:sx||1,sy:sy||1,vx:+it.vx||0,vy:+it.vy||0,x:it.x,y:it.y,cx:it.x+it.w/2,cy:it.y+it.h/2,c:Math.cos(a),s:Math.sin(a),fx:it.flipX?-1:1,fy:it.flipY?-1:1}}
function v2w(m,p){let x=(m.x+(p.x-m.vx)*m.sx-m.cx)*m.fx,y=(m.y+(p.y-m.vy)*m.sy-m.cy)*m.fy;return{x:m.cx+x*m.c-y*m.s,y:m.cy+x*m.s+y*m.c}}
function w2v(m,p){const X=p.x-m.cx,Y=p.y-m.cy;const x=(X*m.c+Y*m.s)*m.fx,y=(-X*m.s+Y*m.c)*m.fy;return{x:(x+m.cx-m.x)/m.sx+m.vx,y:(y+m.cy-m.y)/m.sy+m.vy}}
// rebuild paths from subs and refit the box around the nodes, without moving anything on screen
function writeVec(it){const subs=it.subs||[];const b=subsBounds(subs);if(!b)return;const m=vecM(it);const c0={x:it.x+it.w/2,y:it.y+it.h/2};
  const bw=Math.max(b.x1-b.x0,.01),bh=Math.max(b.y1-b.y0,.01);
  it.x=it.x+(b.x0-m.vx)*m.sx;it.y=it.y+(b.y0-m.vy)*m.sy;it.vx=b.x0;it.vy=b.y0;it.vw=bw;it.vh=bh;it.w=bw*m.sx;it.h=bh*m.sy;
  if(it.rot||it.flipX||it.flipY){const dx=c0.x-(it.x+it.w/2),dy=c0.y-(it.y+it.h/2);const fx=dx*m.fx,fy=dy*m.fy;it.x+=dx-(fx*m.c-fy*m.s);it.y+=dy-(fx*m.s+fy*m.c)}
  const rule=it.paths&&it.paths[0]&&it.paths[0].rule;it.paths=[rule?{d:subsD(subs),rule}:{d:subsD(subs)}];delete it.outline}
const POINT_SHAPES=['rect','ellipse','diamond',...SHAPES];
const canEditPoints=it=>it&&!it.locked&&(it.type==='vector'||(POINT_SHAPES.includes(it.type)&&!String(it.text||'').trim()&&!(it.runs&&it.runs.length)));
// make an item point-editable: vectors get subs from their path data, shapes become vectors
function toEditable(it){if(it.type==='vector'&&Array.isArray(it.subs)&&it.subs.length)return true;
  if(it.type==='vector'){let ps=(it.paths||[]).filter(p=>p&&p.d);if(!ps.length&&(it.outline||[]).length){ps=it.outline;it.fill=it.stroke;it.stroke='none'}
    const subs=ps.flatMap(p=>parseD(p.d));if(!subs.length)return false;if(!(+it.vw>0)){it.vw=it.w||1;it.vh=it.h||1}it.subs=subs;writeVec(it);return true}
  if(!POINT_SHAPES.includes(it.type))return false;
  const d=it.type==='rect'?rrPath(it.x,it.y,it.w,it.h,radiiOf(it)):it.type==='ellipse'?ellD(it.x,it.y,it.w,it.h):it.type==='diamond'?`M${it.x+it.w/2},${it.y}L${it.x+it.w},${it.y+it.h/2}L${it.x+it.w/2},${it.y+it.h}L${it.x},${it.y+it.h/2}Z`:shapePath(it);
  const subs=parseD(d);if(!subs.length)return false;const stroke=it.stroke;
  it.type='vector';it.vx=it.x;it.vy=it.y;it.vw=it.w;it.vh=it.h;it.subs=subs;it.paths=[];if(stroke===undefined)it.stroke='none';if(it.stroke&&it.stroke!=='none'&&!it.sw)it.sw=2;
  for(const k of['text','runs','r','radii','points','sides','inner','skew','align','valign','ink','fs'])delete it[k];writeVec(it);return true}
let vedit=null;   // point editing: {id, sel:Set('sub:node')}
function veditItem(){if(!vedit)return null;const it=byId(vedit.id);if(!it||it.type!=='vector'||!it.subs){vedit=null;return null}return it}
function enterVedit(it){if(!canEditPoints(it)){toast('This layer has no points to edit');return}if(!toEditable(it)){toast('Could not read this shape’s points');return}
  endEdit();sel=new Set([it.id]);isel=null;vedit={id:it.id,sel:new Set()};setTool('select');toast('Editing points: drag points or handles, click a line to add a point, double-click a point to round or sharpen it, Delete removes, Esc when done')}
function exitVedit(){if(!vedit)return;vedit=null;render()}
const nodeAt=(it,k)=>{const [s,n]=k.split(':').map(Number);return it.subs[s]&&it.subs[s].nodes[n]};
function moveNodes(it,keys,dx,dy){for(const k of keys){const n=nodeAt(it,k);if(!n)continue;n.x+=dx;n.y+=dy;if(n.ix!=null){n.ix+=dx;n.iy+=dy}if(n.ox!=null){n.ox+=dx;n.oy+=dy}}}
function delNodes(it,keys){const by=new Map();for(const k of keys){const [s,n]=k.split(':').map(Number);if(!by.has(s))by.set(s,new Set());by.get(s).add(n)}
  it.subs=it.subs.map((s,si)=>{const del=by.get(si);if(!del)return s;return{...s,nodes:s.nodes.filter((_,i)=>!del.has(i))}}).filter(s=>s.nodes.length>1).map(s=>s.nodes.length<3?{...s,closed:false}:s);
  if(!it.subs.length){ctx.items=ctx.items.filter(i=>i!==it);sel.delete(it.id);vedit=null;return}writeVec(it)}
function toggleSmooth(it,k){const [si,ni]=k.split(':').map(Number);const s=it.subs[si],n=s&&s.nodes[ni];if(!n)return;
  if(n.ix!=null||n.ox!=null){delete n.ix;delete n.iy;delete n.ox;delete n.oy}
  else{const N=s.nodes,p=N[(ni-1+N.length)%N.length],q=N[(ni+1)%N.length];const first=!s.closed&&ni===0,last=!s.closed&&ni===N.length-1;
    const a=first?n:p,b=last?n:q;let dx=b.x-a.x,dy=b.y-a.y;const l=Math.hypot(dx,dy)||1;dx/=l;dy/=l;
    const li=first?0:Math.hypot(n.x-p.x,n.y-p.y)/3,lo=last?0:Math.hypot(q.x-n.x,q.y-n.y)/3;
    if(li){n.ix=n.x-dx*li;n.iy=n.y-dy*li}if(lo){n.ox=n.x+dx*lo;n.oy=n.y+dy*lo}}
  writeVec(it)}
// nearest point on the path (screen pixels), for adding a point by clicking a line
function segAt(it,sx,sy){const m=vecM(it);let best=null;
  it.subs.forEach((s,si)=>{for(const [a,b,i] of segsOf(s)){const p=hOut(a),q=hIn(b);for(let k=1;k<40;k++){const t=k/40,u=1-t;
      const pt={x:u*u*u*a.x+3*u*u*t*p.x+3*u*t*t*q.x+t*t*t*b.x,y:u*u*u*a.y+3*u*u*t*p.y+3*u*t*t*q.y+t*t*t*b.y};const w=v2w(m,pt),S=toS(w.x,w.y);const d=Math.hypot(S.x-sx,S.y-sy);
      if(d<7&&(!best||d<best.d))best={d,si,i,t}}}});return best}
function splitSeg(it,g){const s=it.subs[g.si],N=s.nodes,a=N[g.i],b=N[(g.i+1)%N.length],t=g.t;const L=(p,q)=>({x:p.x+(q.x-p.x)*t,y:p.y+(q.y-p.y)*t});
  let n;if(isLine(a,b))n=L(a,b);else{const p1=hOut(a),p2=hIn(b);const A=L(a,p1),B=L(p1,p2),C=L(p2,b),D=L(A,B),E=L(B,C),F=L(D,E);a.ox=A.x;a.oy=A.y;b.ix=C.x;b.iy=C.y;n={x:F.x,y:F.y,ix:D.x,iy:D.y,ox:E.x,oy:E.y}}
  N.splice(g.i+1,0,n);return g.si+':'+(g.i+1)}
// the Pen tool: click for corners, drag for curves, click the first point to close, Enter/Esc to finish
let pdraw=null;
function penDown(e,w){if(mode!=='jam')w={x:Math.round(w.x),y:Math.round(w.y)};if(!pdraw)pdraw={nodes:[],hover:w};const N=pdraw.nodes;
  if(N.length>=2){const f=toS(N[0].x,N[0].y);if(Math.hypot(f.x-e.clientX,f.y-e.clientY)<9){act={kind:'pclose',w0:w};return}}
  if(N.length){const l=N[N.length-1],ls=toS(l.x,l.y);if(Math.hypot(ls.x-e.clientX,ls.y-e.clientY)<4){finishPen(false);return}if(e.shiftKey)w=snap45(l,w)}
  const n={x:w.x,y:w.y};N.push(n);act={kind:'pnode',n,w0:w};render()}
function snap45(a,w){const dx=w.x-a.x,dy=w.y-a.y,ang=Math.round(Math.atan2(dy,dx)/(Math.PI/4))*(Math.PI/4),l=Math.hypot(dx,dy);return{x:a.x+Math.cos(ang)*l,y:a.y+Math.sin(ang)*l}}
function penDrag(n,w){n.ox=w.x;n.oy=w.y;n.ix=2*n.x-w.x;n.iy=2*n.y-w.y}
function finishPen(closed){const d=pdraw;pdraw=null;if(!d||d.nodes.length<2){render();return}snapshot();
  const it={id:uid(),type:'vector',name:'Vector',x:0,y:0,w:1,h:1,vx:0,vy:0,vw:1,vh:1,subs:[{nodes:d.nodes,closed:!!closed}],paths:[],fill:'none',stroke:mode==='jam'?lastInk:autoInk(),sw:2};
  writeVec(it);ctx.items.push(it);relayoutMembership([it]);sel=new Set([it.id]);setTool('select');save();render()}
// pointer down while editing points: a point, a handle, a line (adds a point), the shape itself, or elsewhere (stops editing)
function veditDown(e,w){const it=veditItem();if(!it)return false;const t=e.target.dataset||{};
  if(t.vn){const k=t.vn;if(e.shiftKey){if(vedit.sel.has(k))vedit.sel.delete(k);else vedit.sel.add(k)}else if(!vedit.sel.has(k))vedit.sel=new Set([k]);act={kind:'vnode',it,w0:w,orig:clone(it.subs),snap:snapOf(),moved:false};render();return true}
  if(t.vh){const [si,ni,wh]=t.vh.split(',');act={kind:'vhandle',it,k:si+':'+ni,wh,snap:snapOf(),moved:false};return true}
  const g=segAt(it,e.clientX,e.clientY);if(g){snapshot();const k=splitSeg(it,g);writeVec(it);vedit.sel=new Set([k]);act={kind:'vnode',it,w0:w,orig:clone(it.subs),snap:null,moved:false};save();render();return true}
  const hit=hitItem(e);if(hit&&hit.id===it.id){if(!e.shiftKey)vedit.sel=new Set();render();return true}
  vedit=null;return false}
function vecOverlay(){let h='';
  const it=veditItem();if(it){const m=vecM(it);const P=p=>{const w=v2w(m,p);return toS(w.x,w.y)};
    h+=`<path d="${subsD(it.subs,P)}" fill="none" stroke="#3b6df0" stroke-width="1.5" pointer-events="none"/>`;const hs=isTouchDevice?7:4;
    it.subs.forEach((s,si)=>s.nodes.forEach((n,ni)=>{const k=si+':'+ni;if(!vedit.sel.has(k))return;const c=P(n);
      for(const [wh,hx,hy] of [['in',n.ix,n.iy],['out',n.ox,n.oy]])if(hx!=null){const q=P({x:hx,y:hy});h+=`<line x1="${c.x}" y1="${c.y}" x2="${q.x}" y2="${q.y}" stroke="#3b6df0" stroke-width="1" pointer-events="none"/><circle data-vh="${si},${ni},${wh}" cx="${q.x}" cy="${q.y}" r="${hs}" fill="#fff" stroke="#3b6df0" stroke-width="1.5" style="cursor:move"/>`}}));
    it.subs.forEach((s,si)=>s.nodes.forEach((n,ni)=>{const k=si+':'+ni,c=P(n),on=vedit.sel.has(k);h+=`<rect data-vn="${k}" x="${c.x-hs}" y="${c.y-hs}" width="${hs*2}" height="${hs*2}" ${n.ix!=null||n.ox!=null?`rx="${hs}"`:''} fill="${on?'#3b6df0':'#fff'}" stroke="#3b6df0" stroke-width="1.5" style="cursor:move"/>`}))}
  if(pdraw&&pdraw.nodes.length){const N=pdraw.nodes,P=p=>toS(p.x,p.y);const stroke=mode==='jam'?lastInk:autoInk();
    h+=`<path d="${subsD([{nodes:N,closed:false}],P)}" fill="none" stroke="${stroke==='#ffffff'?'#3b6df0':stroke}" stroke-width="${Math.max(1,2*view.z)}"/>`;
    if(pdraw.hover&&!act){const l=N[N.length-1],a=P(l),b=P(pdraw.hover),o=P(hOut(l));h+=`<path d="M${a.x},${a.y}${l.ox!=null?`Q${o.x},${o.y} ${b.x},${b.y}`:`L${b.x},${b.y}`}" fill="none" stroke="#3b6df0" stroke-width="1" stroke-dasharray="4 3"/>`}
    const last=N[N.length-1];for(const [wh,hx,hy] of [['in',last.ix,last.iy],['out',last.ox,last.oy]])if(hx!=null){const c=P(last),q=P({x:hx,y:hy});h+=`<line x1="${c.x}" y1="${c.y}" x2="${q.x}" y2="${q.y}" stroke="#3b6df0"/><circle cx="${q.x}" cy="${q.y}" r="3.5" fill="#fff" stroke="#3b6df0"/>`}
    N.forEach((n,i)=>{const c=P(n);const big=i===0&&N.length>=2;h+=`<rect x="${c.x-(big?5:4)}" y="${c.y-(big?5:4)}" width="${big?10:8}" height="${big?10:8}" fill="#fff" stroke="#3b6df0" stroke-width="1.5"/>`})}
  return h}

/* ---------- boolean operations: union, subtract, intersect, exclude (Figma's Alt+Shift+U/S/I/E) ----------
   Shapes are turned into world-space polygons (curves flattened finely), combined with polygon-clipping,
   and the result becomes one editable vector that keeps the bottom layer's look. */
const BOOL_OPS={union:'Union',subtract:'Subtract',intersect:'Intersect',exclude:'Exclude'};
const canBool=it=>it&&!it.locked&&(it.type==='vector'||POINT_SHAPES.includes(it.type));
function flatSub(s,P,tol){const out=[];const N=s.nodes;if(!N.length)return out;const push=p=>{const w=P(p);const l=out[out.length-1];if(!l||Math.abs(l[0]-w.x)>1e-9||Math.abs(l[1]-w.y)>1e-9)out.push([w.x,w.y])};
  push(N[0]);for(const [a,b] of segsOf(s)){if(isLine(a,b)){push(b);continue}const p=hOut(a),q=hIn(b);const A=P(a),B=P(b),Pp=P(p),Q=P(q);
    const len=Math.hypot(Pp.x-A.x,Pp.y-A.y)+Math.hypot(Q.x-Pp.x,Q.y-Pp.y)+Math.hypot(B.x-Q.x,B.y-Q.y);const n=Math.max(4,Math.min(96,Math.ceil(len/tol)));
    for(let k=1;k<=n;k++){const t=k/n,u=1-t;push({x:u*u*u*a.x+3*u*u*t*p.x+3*u*t*t*q.x+t*t*t*b.x,y:u*u*u*a.y+3*u*u*t*p.y+3*u*t*t*q.y+t*t*t*b.y})}}
  if(out.length>1){const f=out[0],l=out[out.length-1];if(Math.abs(f[0]-l[0])<1e-9&&Math.abs(f[1]-l[1])<1e-9)out.pop()}return out}
const ringArea=r=>{let a=0;for(let i=0;i<r.length;i++){const p=r[i],q=r[(i+1)%r.length];a+=p[0]*q[1]-q[0]*p[1]}return a/2};
// an item's filled area as a polygon-clipping MultiPolygon in world space
function itemRegion(it){const c=clone(it);if(!toEditable(c))return null;const m=vecM(c);const P=p=>v2w(m,p);const b=bbox(it);const tol=Math.max(.25,Math.max(b.w,b.h)/400);
  const rings=c.subs.map(s=>flatSub(s,P,tol)).filter(r=>r.length>=3&&Math.abs(ringArea(r))>1e-9);if(!rings.length)return null;
  const PC=window.polygonClipping;const polys=rings.map(r=>[[...r,r[0]]]);
  // even-odd shapes, or shapes whose rings turn both ways (holes drawn in reverse), combine by xor; the rest by union
  const signs=new Set(rings.map(r=>Math.sign(ringArea(r))));const rule=(c.paths&&c.paths[0]&&c.paths[0].rule)||it.rule;
  return polys.length===1?[polys[0]]:(rule==='evenodd'||signs.size>1?PC.xor(...polys):PC.union(...polys))}
// drop points that lie on the straight line between their neighbours
function simplifyRing(r){const out=[];const n=r.length;for(let i=0;i<n;i++){const a=r[(i-1+n)%n],b=r[i],c=r[(i+1)%n];const cr=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);const L=Math.hypot(c[0]-a[0],c[1]-a[1])||1;if(Math.abs(cr)/L>1e-3)out.push(b)}return out.length>=3?out:r}
function booleanOp(op,its){const PC=window.polygonClipping;if(!PC){toast('Combining shapes needs vendor/polygon-clipping.min.js');return null}
  its=its.filter(canBool);if(its.length<2){toast('Select two or more shapes to combine');return null}
  const L=ctx.items;its.sort((a,b)=>L.indexOf(a)-L.indexOf(b));const regs=its.map(itemRegion);if(regs.some(r=>!r)){toast('One of these layers has no shape to combine');return null}
  let res;try{res=op==='union'?PC.union(...regs):op==='subtract'?PC.difference(regs[0],...regs.slice(1)):op==='intersect'?PC.intersection(...regs):PC.xor(...regs)}catch(e){toast('Could not combine these shapes: '+e.message);return null}
  const rings=[];for(const poly of res)for(const ring of poly){const r=ring.slice(0,-1);if(r.length>=3)rings.push(simplifyRing(r))}
  const base=its[0];const keep=['fill','stroke','sw','op','shadow','blur','blend','dash','strokeAlign','fillStyle','strokeStyle','maskBy','parent','g'];
  const it={id:uid(),type:'vector',name:BOOL_OPS[op],x:0,y:0,w:1,h:1,vx:0,vy:0,vw:1,vh:1,paths:[{d:'',rule:'evenodd'}]};for(const k of keep)if(base[k]!==undefined)it[k]=clone(base[k]);
  if(it.fill===undefined)it.fill=mode==='jam'?'#ffffff':'#D9D9D9';if(it.stroke===undefined)it.stroke=mode==='jam'?'#1f1d1a':'none';
  if(!rings.length){ctx.items=L.filter(i=>!its.includes(i));sel.clear();toast('Nothing is left after '+BOOL_OPS[op].toLowerCase());return null}
  it.subs=rings.map(r=>({nodes:r.map(p=>({x:p[0],y:p[1]})),closed:true}));writeVec(it);
  const at=L.indexOf(base);const gone=new Set(its.map(i=>i.id));ctx.items=L.filter(i=>!gone.has(i.id));ctx.items.splice(Math.min(at,ctx.items.length),0,it);
  for(const f of ctx.items)if(f.kids&&f.kids.some(id=>gone.has(id))){const i0=f.kids.findIndex(id=>gone.has(id));f.kids=f.kids.filter(id=>!gone.has(id));f.kids.splice(i0,0,it.id)}
  sel=new Set([it.id]);return it}
/* ---------- shared colour and text styles (per file) ----------
   file.styles = {colors:[{id,name,value}], texts:[{id,name,font,weight,fs,lh,lhp,ls,italic,case}]}.
   Items point at a style with fillStyle / strokeStyle / inkStyle / textStyle and also keep the value itself,
   so exports and older versions still draw them. Editing a style updates every item that uses it;
   changing the property directly on an item unlinks it, like Figma. */
const TEXT_STYLE_KEYS=['font','weight','fs','lh','lhp','ls','italic','case'];
const COLOR_REF={fill:'fillStyle',stroke:'strokeStyle',ink:'inkStyle'};
function stylesOf(f){f=f||file;if(!f)return{colors:[],texts:[]};const s=f.styles||(f.styles={});s.colors=s.colors||[];s.texts=s.texts||[];return s}
const colorStyle=id=>stylesOf().colors.find(c=>c.id===id);
const textStyle=id=>stylesOf().texts.find(t=>t.id===id);
function fileItemLists(f){f=f||file;return f?itemLists(f):[]}
function unlink(it,key){if(COLOR_REF[key])delete it[COLOR_REF[key]];else if(TEXT_STYLE_KEYS.includes(key)||key==='bold')delete it.textStyle}
function setColorStyle(its,key,id){const c=colorStyle(id);if(!c)return;for(const i of its){i[key]=clone(c.value);i[COLOR_REF[key]]=id}}
function textStyleProps(t,it){for(const k of TEXT_STYLE_KEYS){if(t[k]===undefined||t[k]===null||t[k]==='')delete it[k];else it[k]=t[k]}it.bold=(+t.weight||400)>=600;if(it.runs)it.runs.forEach(r=>{for(const k of['font','weight','fs','italic','bold'])delete r[k]});if(t.font)ensureFont(t.font)}
function setTextStyle(its,id){const t=textStyle(id);if(!t)return;for(const i of its){textStyleProps(t,i);i.textStyle=id;if(i.type==='text')fitText(i)}}
// push style values into every item of the file that uses them
function syncStyles(f){f=f||file;const st=stylesOf(f);const C=new Map(st.colors.map(c=>[c.id,c])),T=new Map(st.texts.map(t=>[t.id,t]));
  for(const L of fileItemLists(f))for(const it of L){
    for(const [k,r] of Object.entries(COLOR_REF))if(it[r]){const c=C.get(it[r]);if(c)it[k]=clone(c.value);else delete it[r]}
    if(it.textStyle){const t=T.get(it.textStyle);if(t){textStyleProps(t,it);if(it.type==='text')try{withItems(L,()=>fitText(it))}catch(e){}}else delete it.textStyle}}}
function newColorStyle(value,name){const st=stylesOf();const c={id:uid(),name:name||('Colour '+(st.colors.length+1)),value:clone(value)};st.colors.push(c);return c}
function newTextStyle(from,name){const st=stylesOf();const t={id:uid(),name:name||('Text '+(st.texts.length+1))};for(const k of TEXT_STYLE_KEYS){const v=k==='fs'?defFs(from):k==='weight'?(weightOf(from)||400):from[k];if(v!==undefined&&v!==null&&v!=='')t[k]=v}st.texts.push(t);return t}
const swatchHTML=v=>{const s=typeof v==='object'&&v?`linear-gradient(90deg,${(v.stops||[]).map(x=>x.color).join(',')||'#ccc'})`:(v&&v!=='none'?v:'transparent');return`<span class="swatch" style="background:${esc(s)}"></span>`};
// menu of colour styles for one property of the selection
function colorStyleMenu(anchor,key){const its=selList().filter(i=>key==='ink'?TEXTY(i):(key in i)||key==='fill'||key==='stroke');if(!its.length)return;const st=stylesOf();const cur=its[0][COLOR_REF[key]];
  ctxMenu(anchor,[...st.colors.map(c=>({label:`${swatchHTML(c.value)} ${esc(c.name)}`,on:cur===c.id,fn:()=>edit(()=>setColorStyle(its,key,c.id))})),st.colors.length&&{sep:true},
    {label:'Create colour style from this…',fn:async()=>{const v=its[0][key];if(v==null||v==='none'){toast('Pick a colour first');return}const n=await ask('Colour style name',(st.colors.length?'':'Primary'));if(n==null)return;edit(()=>{const c=newColorStyle(v,n.trim()||undefined);setColorStyle(its,key,c.id)});toast('Colour style created')}},
    cur&&{label:'Unlink style',fn:()=>edit(()=>its.forEach(i=>delete i[COLOR_REF[key]]))}])}
function textStyleMenu(anchor){const its=selList().filter(TEXTY);if(!its.length)return;const st=stylesOf();const cur=its[0].textStyle;
  ctxMenu(anchor,[...st.texts.map(t=>({label:`<span style="font-family:${esc(fontStack(t.font||''))};font-weight:${+t.weight||400}">${esc(t.name)}</span> <span style="color:#8a867d">${+t.fs||''}</span>`,on:cur===t.id,fn:()=>edit(()=>setTextStyle(its,t.id))})),st.texts.length&&{sep:true},
    {label:'Create text style from this…',fn:async()=>{const n=await ask('Text style name',st.texts.length?'':'Heading');if(n==null)return;edit(()=>{const t=newTextStyle(its[0],n.trim()||undefined);setTextStyle(its,t.id)});toast('Text style created')}},
    cur&&{label:'Unlink style',fn:()=>edit(()=>its.forEach(i=>delete i.textStyle))}])}
// the Styles panel shown when nothing is selected
function stylesPanelHTML(){const st=stylesOf();let h=`<div class="sec"><h5>Colour styles <span><button data-act="cs-new" title="New colour style">＋</button></span></h5>`;
  if(!st.colors.length)h+=`<div class="empty" style="font-size:12px">Save colours you reuse. Select a layer and click ◆ next to its colour, or add one here.</div>`;
  for(const c of st.colors){const solid=typeof c.value==='string';h+=`<div class="row stylerow">${solid?`<input type="color" data-k="cs-val:${c.id}" value="${hex(c.value)}" title="Change colour everywhere it is used">`:swatchHTML(c.value)}<div class="fld"><input data-k="cs-name:${c.id}" value="${esc(c.name)}"></div><button data-act="cs-del:${c.id}" title="Delete style (layers keep their colour)">✕</button></div>`}
  h+=`</div><div class="sec"><h5>Text styles <span><button data-act="ts-new" title="New text style">＋</button></span></h5>`;
  if(!st.texts.length)h+=`<div class="empty" style="font-size:12px">Save type settings you reuse (font, weight, size, line height, letter spacing). Select text and click Style in its Text section, or add one here.</div>`;
  for(const t of st.texts){h+=`<div class="tstyle"><div class="row"><div class="fld"><input data-k="ts-name:${t.id}" value="${esc(t.name)}" style="font-family:${esc(fontStack(t.font||''))};font-weight:${+t.weight||400};${t.italic?'font-style:italic;':''}"></div><button data-act="ts-del:${t.id}" title="Delete style (text keeps its look)">✕</button></div>
    <div class="row"><div class="fld"><button data-tsfont="${t.id}" class="fontbtn" style="width:100%;justify-content:space-between;font-family:${esc(fontStack(t.font||''))}">${esc(fontLabel(t.font))} ▾</button></div><div class="fld"><select data-k="ts-weight:${t.id}">${WEIGHTS.map(([w,n])=>`<option value="${w}" ${(+t.weight||400)===w?'selected':''}>${n}</option>`).join('')}</select></div></div>
    <div class="row">${fld('Aa',`ts-fs:${t.id}`,t.fs||16,'number','min="1" title="Size"')}${fld('↕',`ts-lh:${t.id}`,t.lhp?Math.round((+t.lhp<=4?+t.lhp*100:+t.lhp)):'', 'number','placeholder="auto" title="Line height %"')}${fld('↔',`ts-ls:${t.id}`,t.ls||0,'number','step="0.1" title="Letter spacing (px)"')}</div></div>`}
  return h+'</div>'}
function styleInput(k,v){const [kind,id]=k.split(':');const st=stylesOf();
  if(kind==='cs-val'||kind==='cs-name'){const c=st.colors.find(x=>x.id===id);if(!c)return;if(kind==='cs-val')c.value=v;else c.name=v.trim()||c.name}
  else{const t=st.texts.find(x=>x.id===id);if(!t)return;if(kind==='ts-name')t.name=v.trim()||t.name;else if(kind==='ts-weight')t.weight=+v;
    else{const n=parseFloat(v);if(kind==='ts-fs'&&n>0)t.fs=n;else if(kind==='ts-lh'){delete t.lh;if(n>0)t.lhp=n;else delete t.lhp}else if(kind==='ts-ls')t.ls=isNaN(n)?0:n}}
  syncStyles()}
function styleAct(a){const st=stylesOf();const [kind,id]=a.split(':');
  if(kind==='cs-new'){const one=selList()[0];newColorStyle(one&&one.fill&&one.fill!=='none'?one.fill:'#3b6df0')}
  else if(kind==='ts-new'){const one=selList().find(TEXTY);newTextStyle(one||{type:'text',fs:mode==='present'?64:18,weight:400})}
  else if(kind==='cs-del'){st.colors=st.colors.filter(c=>c.id!==id);syncStyles()}
  else if(kind==='ts-del'){st.texts=st.texts.filter(t=>t.id!==id);syncStyles()}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-tsfont]');if(!b)return;e.preventDefault();e.stopPropagation();const t=textStyle(b.dataset.tsfont);if(!t)return;fontPicker(b,t.font,f=>edit(()=>{t.font=f||undefined;if(!t.font)delete t.font;syncStyles()}))},true);
/* ---------- fill, stroke and effect controls (Figma's Fill / Stroke / Effects panels) ---------- */
// colours with alpha: '#rrggbb' + alpha 0..1 ↔ '#rrggbbaa' (rgba() from imports is read too)
function alphaOf(c){if(typeof c!=='string')return 1;let m=c.match(/^#([0-9a-f]{8})$/i);if(m)return parseInt(m[1].slice(6),16)/255;m=c.match(/^#([0-9a-f]{4})$/i);if(m)return parseInt(m[1][3]+m[1][3],16)/255;
  m=c.match(/^rgba\([^)]*?[, ]\s*([\d.]+%?)\s*\)$/i);if(m)return m[1].endsWith('%')?parseFloat(m[1])/100:+m[1];return 1}
function solidHex(c){if(typeof c!=='string'||c==='none')return'#ffffff';if(/^#[0-9a-f]{8}$/i.test(c))return c.slice(0,7);if(/^#[0-9a-f]{4}$/i.test(c))return hex('#'+c.slice(1,4));const rgb=rgbOf(c);if(rgb&&!c.startsWith('#'))return'#'+rgb.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');return hex(c)}
function withAlpha(c,a){const h=solidHex(c);a=Math.max(0,Math.min(1,a));return a>=.999?h:h+Math.round(a*255).toString(16).padStart(2,'0')}
const pct=a=>Math.round(a*100);
// a colour row with alpha %, the style link (◆) and the eyedropper
function colorRow2(label,key,val,ref,opts={}){const none=val==null||val==='none';const st=ref&&colorStyle(ref);
  const tools=`${opts.noStyle?'':`<button data-stylepick="${key}" title="${st?'Change colour style':'Colour styles'}" class="${st?'on':''}">◆</button>`}${opts.noEye?'':`<button data-act="eyedrop-${key}" title="Pick a colour from the screen (I)">⌖</button>`}`;
  if(st)return`<div class="row"><label>${label}</label><button data-stylepick="${key}" class="stylechip" title="Linked to a colour style">${swatchHTML(st.value)}<span>${esc(st.name)}</span></button><button data-act="unlink-${key}" title="Unlink from style">⛓</button></div>`;
  return`<div class="row"><label>${label}</label><div class="fld"><input type="color" data-k="${key}" value="${solidHex(val)}"><input data-k="${key}" data-hex="1" value="${none?'None':esc(solidHex(val))}"></div>${none?'':`<div class="fld" style="max-width:62px"><input data-k="${key}-a" type="number" min="0" max="100" value="${pct(alphaOf(val))}" title="Opacity of this colour (%)"></div>`}<button data-act="clear-${key}" title="${none?'Add':'Remove'} ${label.toLowerCase()}" style="min-width:26px">${none?'+':'−'}</button>${none?'':tools}</div>`}
function fillSecHTML(it){const f=it.fill;const g=f&&typeof f==='object'&&f.stops?f:null;const type=g?(g.type==='radial'?'radial':'linear'):'solid';
  let h=`<div class="sec"><h5>Fill</h5><div class="row"><label>Type</label><div class="fld"><select data-k="ftype">${[['solid','Solid'],['linear','Linear gradient'],['radial','Radial gradient']].map(([v,n])=>`<option value="${v}" ${type===v?'selected':''}>${n}</option>`).join('')}</select></div></div>`;
  if(!g)h+=colorRow2('Colour','fill',f||'none',it.fillStyle);
  else{if(it.fillStyle&&colorStyle(it.fillStyle))h+=colorRow2('Style','fill',f,it.fillStyle);
    h+=`<div class="gbar" style="background:linear-gradient(90deg,${g.stops.map(s=>`${esc(s.color)} ${pct(+s.at||0)}%`).join(',')})"></div>`;
    if(type==='linear')h+=`<div class="row">${fld('∠','gangle',+g.angle||0,'number','title="Angle (degrees)"')}<button data-act="gflip" title="Reverse the gradient">⇄</button>${it.fillStyle?'':`<button data-stylepick="fill" title="Colour styles">◆</button>`}</div>`;
    else h+=`<div class="row">${fld('X','gcx',pct(g.cx??.5),'number','title="Centre X %"')}${fld('Y','gcy',pct(g.cy??.5),'number','title="Centre Y %"')}${fld('R','gr',pct(g.r??.5),'number','title="Radius %"')}</div>`;
    g.stops.forEach((s,i)=>{h+=`<div class="row stop"><input type="color" data-k="gs-c:${i}" value="${solidHex(s.color)}">${fld('',`gs-p:${i}`,pct(+s.at||0),'number','min="0" max="100" title="Position %"')}${fld('',`gs-a:${i}`,pct(alphaOf(s.color)),'number','min="0" max="100" title="Opacity %"')}<button data-act="gs-del:${i}" title="Remove stop" ${g.stops.length<=2?'disabled':''}>−</button></div>`});
    h+=`<div class="btnrow"><button data-act="gs-add">＋ Stop</button></div>`}
  return h+'</div>'}
const ALIGNABLE=['rect','ellipse','frame','image','video'];
function strokeSecHTML(its){const s0=its[0];const sv=s0.stroke===undefined?(mode==='jam'?'#1f1d1a':'none'):s0.stroke;const none=!sv||sv==='none';
  let h=`<div class="sec"><h5>Stroke</h5>${colorRow2('Colour','stroke',sv,s0.strokeStyle)}`;
  if(!none){if(!(s0.type==='vector'&&s0.outline))h+=`<div class="row">${fld('W','sw',s0.sw??(s0.type==='connector'?2.5:s0.type==='pen'?3:2),'number','min="0" step="0.5" title="Weight"')}${ALIGNABLE.includes(s0.type)?`<div class="fld"><select data-k="salign" title="Stroke position">${[['center','Center'],['inside','Inside'],['outside','Outside']].map(([v,n])=>`<option value="${v}" ${(s0.strokeAlign||'center')===v?'selected':''}>${n}</option>`).join('')}</select></div>`:''}</div>`;
    if(s0.type!=='connector')h+=`<div class="btnrow"><button data-act="sdash" class="${s0.dash?'on':''}">Dashed</button>${s0.dash?fld('','dashpat',Array.isArray(s0.dash)?s0.dash.join(' '):'','text','placeholder="e.g. 6 4" title="Dash and gap lengths"'):''}</div>`}
  if(its.some(i=>i.type==='connector')){const c0=its.find(i=>i.type==='connector');h+=`<div class="btnrow"><button data-act="dash" class="${c0.dash?'on':''}">Dashed</button><button data-act="route">${{elbow:'Elbow',curved:'Curved'}[c0.route]||'Straight'}</button><button data-act="heads">Arrowheads ⇄</button></div>`}
  return h+'</div>'}
const shadowsOf=it=>Array.isArray(it.shadow)?it.shadow:it.shadow?[it.shadow]:[];
function effectsSecHTML(it){const sh=shadowsOf(it);let h=`<div class="sec"><h5>Effects <span><button data-act="fx-add" title="Add a shadow">＋</button></span></h5>`;
  sh.forEach((s,i)=>{h+=`<div class="fxrow"><div class="row"><div class="fld"><select data-k="fx-type:${i}">${[['drop','Drop shadow'],['inner','Inner shadow']].map(([v,n])=>`<option value="${v}" ${(s.inner?'inner':'drop')===v?'selected':''}>${n}</option>`).join('')}</select></div><button data-act="fx-del:${i}" title="Remove">−</button></div>
    <div class="row">${fld('X',`fx-x:${i}`,+s.x||0)}${fld('Y',`fx-y:${i}`,+s.y||0)}${fld('Blur',`fx-blur:${i}`,+s.blur||0,'number','min="0"')}</div>
    <div class="row"><input type="color" data-k="fx-c:${i}" value="${solidHex(s.color||'#000000')}">${fld('α',`fx-a:${i}`,pct(s.color?alphaOf(s.color):.25),'number','min="0" max="100" title="Opacity %"')}</div></div>`});
  h+=`<div class="row">${fld('Blur','blur',+it.blur||0,'number','min="0" title="Layer blur"')}<div class="fld"><select data-k="blend" title="Blend mode"><option value="">Normal</option>${[...BLENDS].map(b=>`<option value="${b}" ${it.blend===b?'selected':''}>${b[0].toUpperCase()+b.slice(1).replace('-',' ')}</option>`).join('')}</select></div></div>`;
  return h+'</div>'}
const CORNERABLE=['rect','frame','image'];
function cornersHTML(one){const look=one.instanceOf?{...one,...instLook(one)}:one;const rd=Array.isArray(look.radii)&&look.radii.length===4?look.radii:null;
  if(!rd)return`<div class="row">${fld('◜','r',look.r??(mode==='jam'&&one.type==='rect'?10:0),'number','min="0" title="Corner radius"')}<button data-act="radii" title="Different radius on each corner">⌜⌟</button>${fld('%','op',Math.round((one.op??1)*100),'number','min="0" max="100" title="Opacity"')}</div>`;
  const c=i=>fld(['◜','◝','◞','◟'][i],`rad:${i}`,+rd[i]||0,'number','min="0" title="'+['Top left','Top right','Bottom right','Bottom left'][i]+' radius"');
  return`<div class="row">${c(0)}${c(1)}<button data-act="radii" class="on" title="One radius for all corners">⌜⌟</button></div><div class="row">${c(3)}${c(2)}<span style="min-width:34px"></span></div><div class="row">${fld('%','op',Math.round((one.op??1)*100),'number','min="0" max="100" title="Opacity"')}</div>`}
// apply an input from these panels to the selected items; returns true if handled
function fxInput(k,v,it,inp){const n=parseFloat(v);
  if(k==='fill-a'||k==='stroke-a'||k==='ink-a'){const key=k.slice(0,-2);if(isNaN(n)||typeof it[key]!=='string'||it[key]==='none')return true;it[key]=withAlpha(it[key],n/100);unlink(it,key);return true}
  if(k==='ftype'){const f=it.fill;const g=f&&typeof f==='object'?f:null;unlink(it,'fill');if(v==='solid'){it.fill=g?(g.stops[0]&&g.stops[0].color)||'#D9D9D9':f}else{const base=g?g.stops:[{at:0,color:typeof f==='string'&&f!=='none'?f:'#D9D9D9'},{at:1,color:'#ffffff'}];it.fill={type:v,stops:clone(base),...(v==='linear'?{angle:g&&g.angle||0}:{cx:.5,cy:.5,r:.5})}}return true}
  const g=it.fill&&typeof it.fill==='object'&&it.fill.stops?it.fill:null;
  if(g&&(k==='gangle'||k==='gcx'||k==='gcy'||k==='gr')){if(isNaN(n))return true;unlink(it,'fill');if(k==='gangle')g.angle=n;else g[k.slice(1)]=Math.max(0,n/100);return true}
  if(g&&/^gs-[cpa]:/.test(k)){const i=+k.split(':')[1],s=g.stops[i];if(!s)return true;unlink(it,'fill');if(k[3]==='c')s.color=withAlpha(v,alphaOf(s.color));else if(k[3]==='p'){if(!isNaN(n))s.at=Math.max(0,Math.min(1,n/100));g.stops.sort((a,b)=>a.at-b.at)}else if(!isNaN(n))s.color=withAlpha(s.color,n/100);return true}
  if(k==='salign'){if(v==='center')delete it.strokeAlign;else it.strokeAlign=v;return true}
  if(k==='dashpat'){const a=v.split(/[\s,]+/).map(Number).filter(x=>x>0);it.dash=a.length?a:true;return true}
  if(k==='blur'){if(!isNaN(n)){if(n>0)it.blur=n;else delete it.blur}return true}
  if(k==='blend'){if(v)it.blend=v;else delete it.blend;return true}
  if(k.startsWith('rad:')){const i=+k.slice(4);if(isNaN(n))return true;const rd=Array.isArray(it.radii)?it.radii.slice():[0,0,0,0];rd[i]=Math.max(0,n);it.radii=rd;return true}
  if(k.startsWith('fx-')){const [p,i]=k.slice(3).split(':');const sh=shadowsOf(it).map(clone);const s=sh[+i];if(!s)return true;
    if(p==='type'){if(v==='inner')s.inner=true;else delete s.inner}else if(p==='c')s.color=withAlpha(v,s.color?alphaOf(s.color):.25);else if(p==='a'){if(!isNaN(n))s.color=withAlpha(s.color||'#000000',n/100)}else if(!isNaN(n))s[p]=p==='blur'?Math.max(0,n):n;
    it.shadow=sh;return true}
  return false}
function fxAct(a,its){
  if(a==='gs-add'||a.startsWith('gs-del:')||a==='gflip'){for(const it of its){const g=it.fill&&typeof it.fill==='object'&&it.fill.stops?it.fill:null;if(!g)continue;unlink(it,'fill');
      if(a==='gflip')g.stops=g.stops.map(s=>({...s,at:1-(+s.at||0)})).reverse();
      else if(a==='gs-add'){let bi=0,bw=-1;for(let i=0;i<g.stops.length-1;i++){const w=g.stops[i+1].at-g.stops[i].at;if(w>bw){bw=w;bi=i}}const s0=g.stops[bi],s1=g.stops[bi+1]||s0;g.stops.splice(bi+1,0,{at:(s0.at+s1.at)/2,color:s0.color})}
      else if(g.stops.length>2)g.stops.splice(+a.split(':')[1],1)}return true}
  if(a==='fx-add'){its.forEach(i=>{i.shadow=[...shadowsOf(i),{x:0,y:4,blur:12,color:'#00000040'}]});return true}
  if(a.startsWith('fx-del:')){const k=+a.split(':')[1];its.forEach(i=>{const sh=shadowsOf(i).filter((_,j)=>j!==k);if(sh.length)i.shadow=sh;else delete i.shadow});return true}
  if(a==='radii'){its.forEach(i=>{if(Array.isArray(i.radii)&&i.radii.length===4){i.r=+i.radii[0]||0;delete i.radii}else{const r=+(i.instanceOf?instLook(i).r:i.r)||0;i.radii=[r,r,r,r]}});return true}
  if(a.startsWith('unlink-')){const k=a.slice(7);its.forEach(i=>delete i[COLOR_REF[k]]);return true}
  if(a.startsWith('eyedrop-')){eyedrop(a.slice(8));return true}
  return false}
/* ---------- eyedropper (I) ---------- */
async function eyedrop(key){if(!window.EyeDropper){toast('Picking colours from the screen needs Chrome, Edge or the desktop app');return}
  const its=selList().filter(i=>!i.locked);let r;try{r=await new EyeDropper().open()}catch(e){return}const c=r&&r.sRGBHex;if(!c)return;
  edit(()=>{for(const i of its){let k=key;if(k==='auto')k=i.type==='text'?'ink':i.type==='pen'||i.type==='connector'?'stroke':'fill';
    if(k==='ink'&&!TEXTY(i))continue;if(k==='fill'&&!('fill' in i)&&!['frame','table','code','vector',...ALLSHAPES].includes(i.type))continue;
    i[k]=c;unlink(i,k)}});toast('Picked '+c)}
/* ---------- rulers (Shift+R) and guides ---------- */
const RUL=20;
function rulerBox(){const B=document.body.classList;let l=0,r=innerWidth;const L=$('#left'),Rr=$('#right');
  if(B.contains('left-open')&&L){const b=L.getBoundingClientRect();if(b.width&&b.right<innerWidth/2)l=b.right+6}if(B.contains('right-open')&&Rr){const b=Rr.getBoundingClientRect();if(b.width&&b.left>innerWidth/2)r=b.left-6}
  return{l,r,t:48,b:innerHeight}}
const rulersOn=()=>mode!=='jam'&&!!S.rulers&&!!ctx;
function niceStep(px){const w=px/view.z;const p=Math.pow(10,Math.floor(Math.log10(w)));for(const m of[1,2,5,10])if(m*p>=w)return m*p;return 10*p}
function rulerSVG(){if(!rulersOn())return'';const B=rulerBox(),z=view.z;const major=niceStep(64),minor=(major/5)*z>=6?major/5:major/2;let h='';
  const fmt=v=>{const r=Math.round(v*100)/100;return Math.abs(r)>=10000?Math.round(r/1000)+'k':String(r)};
  const S2=[...sel].map(byId).filter(i=>i&&i.type!=='connector');const sb=S2.length?union(S2):null;
  // top ruler (x)
  h+=`<g class="ruler"><rect data-ruler="y" x="${B.l}" y="${B.t}" width="${B.r-B.l}" height="${RUL}" fill="#f7f6f3" stroke="#e2dfd8"/>`;
  if(sb){const a=toS(sb.x,0).x,b=toS(sb.x+sb.w,0).x;h+=`<rect x="${Math.max(B.l,a)}" y="${B.t}" width="${Math.max(0,Math.min(B.r,b)-Math.max(B.l,a))}" height="${RUL}" fill="#3b6df0" opacity=".14" pointer-events="none"/>`}
  let d='',t='';const x0=toW(B.l,0).x,x1=toW(B.r,0).x;for(let v=Math.ceil(x0/minor)*minor;v<=x1;v+=minor){const sx=toS(v,0).x;const M=Math.abs(v/major-Math.round(v/major))<1e-6;d+=`M${sx},${B.t+RUL}v${M?-9:-4}`;if(M&&sx>B.l+RUL+2)t+=`<text x="${sx+3}" y="${B.t+9}">${fmt(v)}</text>`}
  h+=`<path d="${d}" stroke="#a9a59c" pointer-events="none"/><g font-size="9" fill="#77736b" pointer-events="none">${t}</g>`;
  // left ruler (y)
  h+=`<rect data-ruler="x" x="${B.l}" y="${B.t}" width="${RUL}" height="${B.b-B.t}" fill="#f7f6f3" stroke="#e2dfd8"/>`;
  if(sb){const a=toS(0,sb.y).y,b=toS(0,sb.y+sb.h).y;h+=`<rect x="${B.l}" y="${Math.max(B.t+RUL,a)}" width="${RUL}" height="${Math.max(0,Math.min(B.b,b)-Math.max(B.t+RUL,a))}" fill="#3b6df0" opacity=".14" pointer-events="none"/>`}
  d='';t='';const y0=toW(0,B.t+RUL).y,y1=toW(0,B.b).y;for(let v=Math.ceil(y0/minor)*minor;v<=y1;v+=minor){const sy=toS(0,v).y;const M=Math.abs(v/major-Math.round(v/major))<1e-6;d+=`M${B.l+RUL},${sy}h${M?-9:-4}`;if(M)t+=`<text transform="translate(${B.l+9} ${sy-3}) rotate(-90)">${fmt(v)}</text>`}
  h+=`<path d="${d}" stroke="#a9a59c" pointer-events="none"/><g font-size="9" fill="#77736b" pointer-events="none">${t}</g><rect x="${B.l}" y="${B.t}" width="${RUL}" height="${RUL}" fill="#f7f6f3" stroke="#e2dfd8" pointer-events="none"/></g>`;
  return h}
const guidesOf=()=>ctx&&mode!=='jam'?(ctx.guides||[]):[];
function guidesSVG(){let h='';guidesOf().forEach((g,i)=>{if(g.x!=null){const x=toS(g.x,0).x;h+=`<line x1="${x}" y1="0" x2="${x}" y2="${innerHeight}" stroke="#ff3b6b" stroke-width="1" pointer-events="none"/><line data-guide="${i}" x1="${x}" y1="0" x2="${x}" y2="${innerHeight}" stroke="transparent" stroke-width="7" style="cursor:ew-resize"/>`}
    else{const y=toS(0,g.y).y;h+=`<line x1="0" y1="${y}" x2="${innerWidth}" y2="${y}" stroke="#ff3b6b" stroke-width="1" pointer-events="none"/><line data-guide="${i}" x1="0" y1="${y}" x2="${innerWidth}" y2="${y}" stroke="transparent" stroke-width="7" style="cursor:ns-resize"/>`}});
  if(act&&act.kind==='guide'&&act.i>=0){const g=guidesOf()[act.i];if(g){const v=g.x!=null?g.x:g.y,p=g.x!=null?toS(g.x,0):toS(0,g.y);h+=`<g pointer-events="none"><rect x="${(g.x!=null?p.x:rulerBox().l+RUL)+6}" y="${(g.x!=null?rulerBox().t+RUL:p.y)+6}" width="44" height="16" rx="3" fill="#ff3b6b"/><text x="${(g.x!=null?p.x:rulerBox().l+RUL)+28}" y="${(g.x!=null?rulerBox().t+RUL:p.y)+18}" font-size="11" fill="#fff" text-anchor="middle">${Math.round(v*10)/10}</text></g>`}}
  return h}
function toggleRulers(){S.rulers=!S.rulers;persist();render();toast(S.rulers?'Rulers on. Drag from a ruler to add a guide; drag a guide back to remove it.':'Rulers off')}
function guideDown(e){const t=e.target.dataset||{};if(t.ruler&&rulersOn()){act={kind:'guide',axis:t.ruler,i:-1};return true}
  if(t.guide!=null){const g=guidesOf()[+t.guide];if(!g)return false;act={kind:'guide',axis:g.x!=null?'x':'y',i:+t.guide};return true}return false}
function guideMove(e,w){if(!ctx.guides)ctx.guides=[];if(act.i<0){act.i=ctx.guides.push({[act.axis]:0})-1}const v=w[act.axis];ctx.guides[act.i]={[act.axis]:mode==='jam'?v:Math.round(v)};drawOverlay()}
function guideUp(e,a){if(a.i<0)return;const B=rulerBox();const over=a.axis==='y'?e.clientY<B.t+RUL:e.clientX<B.l+RUL;if(over)ctx.guides.splice(a.i,1);save()}
/* ---------- Alt-hover distances (Figma red measurements) ---------- */
let altDown=false,measureId=null;
function measureSVG(){if(!altDown||mode==='jam'||!ctx||act)return'';const its=[...sel].map(byId).filter(i=>i&&i.type!=='connector');if(!its.length)return'';const A=union(its);
  let B=null,T=measureId&&!sel.has(measureId)?byId(measureId):null;if(T&&T.type!=='connector')B=bbox(T);
  if(!B){const fr=ctx.items.filter(f=>f.type==='frame'&&!sel.has(f.id)&&inside(A,bbox(f))).sort((a,b)=>a.w*a.h-b.w*b.h)[0];if(fr)B=bbox(fr);else if(mode==='present')B={x:0,y:0,...SLIDE}}
  if(!B)return'';const red='#f24822';let h='';const P=(x,y)=>toS(x,y);
  const rectOut=r=>{const p=P(r.x,r.y);return`<rect x="${p.x}" y="${p.y}" width="${r.w*view.z}" height="${r.h*view.z}" fill="none" stroke="${red}" stroke-width="1"/>`};
  const label=(x,y,v)=>{const s=String(Math.round(v*100)/100);const w=s.length*6.4+10;return`<rect x="${x-w/2}" y="${y-9}" width="${w}" height="18" rx="3" fill="${red}"/><text x="${x}" y="${y+4}" font-size="11" fill="#fff" text-anchor="middle">${s}</text>`};
  const hline=(x0,x1,y)=>{if(x1-x0<=.01)return'';const a=P(x0,y),b=P(x1,y);return`<path d="M${a.x},${a.y}H${b.x}M${a.x},${a.y-4}v8M${b.x},${b.y-4}v8" stroke="${red}" fill="none"/>`+label((a.x+b.x)/2,a.y-12,x1-x0)};
  const vline=(y0,y1,x)=>{if(y1-y0<=.01)return'';const a=P(x,y0),b=P(x,y1);return`<path d="M${a.x},${a.y}V${b.y}M${a.x-4},${a.y}h8M${b.x-4},${b.y}h8" stroke="${red}" fill="none"/>`+label(a.x+(String(Math.round((y1-y0)*100)/100).length*3.2+14),(a.y+b.y)/2,y1-y0)};
  const dashed=(x0,y0,x1,y1)=>{const a=P(x0,y0),b=P(x1,y1);return`<path d="M${a.x},${a.y}L${b.x},${b.y}" stroke="${red}" stroke-dasharray="3 3" fill="none"/>`};
  const ax2=A.x+A.w,ay2=A.y+A.h,bx2=B.x+B.w,by2=B.y+B.h,acx=A.x+A.w/2,acy=A.y+A.h/2;
  h+=rectOut(B);
  if(inside(A,B)){h+=hline(B.x,A.x,acy)+hline(ax2,bx2,acy)+vline(B.y,A.y,acx)+vline(ay2,by2,acx)}
  else if(inside(B,A)){const bcx=B.x+B.w/2,bcy=B.y+B.h/2;h+=hline(A.x,B.x,bcy)+hline(bx2,ax2,bcy)+vline(A.y,B.y,bcx)+vline(by2,ay2,bcx)}
  else{const oy0=Math.max(A.y,B.y),oy1=Math.min(ay2,by2),ox0=Math.max(A.x,B.x),ox1=Math.min(ax2,bx2);
    const yy=oy1>oy0?(oy0+oy1)/2:acy,xx=ox1>ox0?(ox0+ox1)/2:acx;
    if(B.x>=ax2){h+=hline(ax2,B.x,yy);if(!(oy1>oy0))h+=dashed(B.x,yy,B.x,yy<B.y?B.y:by2)}
    else if(bx2<=A.x){h+=hline(bx2,A.x,yy);if(!(oy1>oy0))h+=dashed(bx2,yy,bx2,yy<B.y?B.y:by2)}
    if(B.y>=ay2){h+=vline(ay2,B.y,xx);if(!(ox1>ox0))h+=dashed(xx,B.y,xx<B.x?B.x:bx2,B.y)}
    else if(by2<=A.y){h+=vline(by2,A.y,xx);if(!(ox1>ox0))h+=dashed(xx,by2,xx<B.x?B.x:bx2,by2)}
    // overlapping: distances between matching edges
    if(ox1>ox0&&oy1>oy0){h+=hline(Math.min(A.x,B.x),Math.max(A.x,B.x),yy)+hline(Math.min(ax2,bx2),Math.max(ax2,bx2),yy)+vline(Math.min(A.y,B.y),Math.max(A.y,B.y),xx)+vline(Math.min(ay2,by2),Math.max(ay2,by2),xx)}}
  return`<g pointer-events="none">${h}</g>`}
addEventListener('keydown',e=>{if(e.key==='Alt'&&S.active!=='home'&&mode!=='jam'){if(!altDown){altDown=true;if(ctx)drawOverlay()}e.preventDefault()}});
addEventListener('keyup',e=>{if(e.key==='Alt'&&altDown){altDown=false;e.preventDefault();if(ctx)drawOverlay()}});
addEventListener('blur',()=>{if(altDown){altDown=false;if(ctx)drawOverlay()}});

/* ---------- jam floating properties bar ---------- */
let lastHl=HL_INKS[0],lastWashi=WASHI[0];
let lastFill={sticky:FILLS[0],rect:FILLS[4],ellipse:FILLS[3],diamond:FILLS[2]},lastInk=INKS[0];
function renderProps(){
  const p=$('#props');const its=[...sel].map(byId).filter(Boolean);
  if(mode!=='jam'||!its.length||editing||(act&&act.kind!=='pan')){p.classList.remove('show');p.innerHTML='';return}
  let h='';const types=new Set(its.map(i=>i.type));
  const hasFill=its.some(i=>'fill' in i),hasInk=its.some(i=>i.type==='pen'||i.type==='connector'||i.type==='text'||(i.type==='vector'&&i.stroke&&i.stroke!=='none'));
  const allSec=its.every(i=>i.type==='frame');
  const allHl=its.every(i=>i.type==='pen'&&i.hl),allWashi=its.every(i=>i.type==='pen'&&i.washi);
  if(allHl||allWashi){const cur=its[0].stroke;h+=(allHl?HL_INKS:WASHI).map(c=>`<span class="sw ${c===cur?'on':''}" data-ink="${c}" style="background:${c}"></span>`).join('')+'<div class="sep"></div>'+propsTail(its);p.innerHTML=h;p.classList.add('show');return}
  if(hasFill){const cur=its.find(i=>i.fill)?.fill;h+=(allSec?SECTION_FILLS:FILLS).map(c=>`<span class="sw ${c===cur?'on':''}" data-fill="${c}" style="background:${c}"></span>`).join('')}
  if(hasInk){if(h)h+='<div class="sep"></div>';const cur=its.find(i=>i.type==='text')?.ink||its.find(i=>i.stroke)?.stroke;h+=INKS.map(c=>`<span class="sw ${c===cur?'on':''}" data-ink="${c}" style="background:${c}"></span>`).join('')}
  h+='<div class="sep"></div>';
  if(its.some(i=>['sticky','rect','ellipse','diamond','text'].includes(i.type)))h+=`<button data-act="smaller" title="Smaller text">A−</button><button data-act="bigger" title="Bigger text">A+</button><button data-act="bold" title="Bold"><b>B</b></button><button data-fontpick title="Font" class="fontbtn" style="font-family:${esc(fontStack(its.find(i=>i.text!=null||i.type==='text')?.font||''))}">${esc(fontLabel(its.find(i=>i.text!=null||i.type==='text')?.font))} ▾</button><select data-weight title="Weight">${WEIGHTS.map(([w,n])=>`<option value="${w}" ${(weightOf(its[0])||400)===w?'selected':''}>${n}</option>`).join('')}</select>`;
  {const sh=its.filter(i=>ALLSHAPES.includes(i.type));if(sh.length&&sh.length===its.length)h+=`<span class="shapepick" title="Shape">${shapeSelect(sh.every(i=>i.type===sh[0].type)?sh[0].type:'','data-jshape')}</span>`}
  if(types.has('connector'))h+=`<button data-act="dash" title="Dashed line">┄</button>`;
  if(its.length===1&&its[0].type==='table')h+=`<button data-act="trow+" title="Add row">+ Row</button><button data-act="tcol+" title="Add column">+ Col</button><button data-act="trow-" title="Remove last row">− Row</button><button data-act="tcol-" title="Remove last column">− Col</button>`;
  if(types.has('connector'))h+=`<button data-act="route" title="Line style: straight, elbow, curved">${{elbow:'⌐ Elbow',curved:'∿ Curved'}[its.find(i=>i.type==='connector').route]||'╱ Straight'}</button><button data-act="heads" title="Arrowheads">⇄</button>`;
  if(its.length===1&&its[0].type==='link')h+=`<button data-act="openlink" title="Open in browser">Open ↗</button><button data-act="editlink" title="Change the address or title">Edit</button>`;
  if(allSec&&its.length===1)h+=`<button data-act="rename" title="Rename section">Rename</button>`;
  if(its.length>1&&unitsOf(its).length>1)h+=`<button data-act="arr-tidy" title="Line these up neatly (${ALT+MOD}T)">Tidy up</button><button data-arrange title="Grid, row, column, spacing and align">Arrange ▾</button>`;
  if(!allSec&&its.length>1)h+=`<button data-act="jsection" title="Put these in a section">Section</button>`;
  h+=propsTail(its);
  p.innerHTML=h;p.classList.add('show');
}
function propsTail(its){let h='';
  const grouped=its.length>1&&its.every(i=>i.g&&i.g===its[0].g);
  if(its.length>1)h+=grouped?`<button data-act="ungroup" title="Ungroup (Ctrl/⌘+Shift+G)">Ungroup</button>`:`<button data-act="group" title="Group (Ctrl/⌘+G)">Group</button>`;
  const locked=its.every(i=>i.locked);
  h+=`<button data-act="lock" class="${locked?'on':''}" title="${locked?'Unlock':'Lock'} (Ctrl/⌘+Shift+L)"><svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 ${locked?'0v3':'-1'}"/></svg></button>`;
  h+=`<button data-act="front" title="Bring to front"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 4H6a2 2 0 00-2 2v10"/></svg></button>`;
  h+=`<button data-act="dup" title="Duplicate"><svg viewBox="0 0 24 24"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M4 16V6a2 2 0 012-2h10"/></svg></button>`;
  h+=`<button data-act="del" title="Delete"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button>`;
  return h}
$('#props').addEventListener('pointerdown',e=>{if(e.target.closest('select')){e.stopPropagation();return}e.stopPropagation();e.preventDefault();
  const t=e.target.closest('[data-fill],[data-ink],[data-act]');if(!t)return;const its=[...sel].map(byId).filter(Boolean);snapshot();
  if(t.dataset.fill){its.forEach(i=>{if('fill' in i){i.fill=t.dataset.fill;delete i.fillStyle;lastFill[i.type==='frame'?'section':i.type]=i.fill}})}
  else if(t.dataset.ink){const c=t.dataset.ink;if(its.every(i=>i.hl))lastHl=c;else if(its.every(i=>i.washi))lastWashi=c;else lastInk=c;its.forEach(i=>{if(i.type==='text'){i.ink=c;delete i.inkStyle}else{i.stroke=c;delete i.strokeStyle}})}
  else doAct(t.dataset.act,its);
  save();render();
});
$('#props').addEventListener('click',e=>{const b=e.target.closest('[data-arrange]');if(b)ctxMenu(b,arrangeItems())});
function doAct(a,its){
  if(a==='del')delSel();
  else if(a==='dup')dupSel();
  else if(a==='front')ctx.items=[...ctx.items.filter(i=>!sel.has(i.id)),...its];
  else if(a==='back')ctx.items=[...its,...ctx.items.filter(i=>!sel.has(i.id))];
  else if(a==='forward'||a==='backward'){const L=ctx.items;const idx=its.map(i=>L.indexOf(i)).sort((x,y)=>a==='forward'?y-x:x-y);for(const i of idx){const j=a==='forward'?i+1:i-1;if(j<0||j>=L.length||sel.has(L[j].id))continue;[L[i],L[j]]=[L[j],L[i]]}}
  else if(a==='bigger'||a==='smaller')its.forEach(i=>{delete i.textStyle;i.fs=Math.max(6,Math.min(400,Math.round(defFs(i)*(a==='bigger'?1.2:1/1.2))));if(i.type==='text')fitText(i)});
  else if(a==='bold')its.forEach(i=>{delete i.textStyle;const on=(weightOf(i)||400)>=600;i.weight=on?400:700;i.bold=!on;if(i.type==='text')fitText(i)});
  else if(a==='italic')its.forEach(i=>{delete i.textStyle;i.italic=!i.italic});
  else if(a==='dash')its.forEach(i=>{if(i.type==='connector')i.dash=!i.dash});
  else if(a==='sdash')its.forEach(i=>{if(i.type!=='connector')i.dash=!i.dash});
  else if(a==='head')its.forEach(i=>{if(i.type==='connector')i.head=i.head===false});
  else if(a.startsWith('al-'))alignSel(a.slice(3),its);
  else if(a.startsWith('arr-'))arrangeSel(a.slice(4),its);
  else if(a==='trow+'||a==='tcol+'||a==='trow-'||a==='tcol-'){its.filter(i=>i.type==='table').forEach(t=>{if(a==='trow+'){t.rows++;t.rowH.push(t.rowH[t.rowH.length-1]||44)}if(a==='tcol+'){t.cols++;t.colW.push(t.colW[t.colW.length-1]||140)}if(a==='trow-'&&t.rows>1){t.rows--;t.rowH.pop();t.cells.pop()}if(a==='tcol-'&&t.cols>1){t.cols--;t.colW.pop();t.cells.forEach(r=>r.pop())}tableDims(t)})}
  else if(a==='route')its.forEach(i=>{if(i.type==='connector')i.route={undefined:'elbow',straight:'elbow',elbow:'curved',curved:'straight'}[i.route]});
  else if(a==='heads')its.forEach(i=>{if(i.type!=='connector')return;const e=i.endHead||(i.head===false?'none':'arrow'),s0=i.startHead||'none';const seq=[['none','arrow'],['arrow','arrow'],['none','none'],['arrow','none']];const k=seq.findIndex(x=>x[0]===s0&&x[1]===e);const n=seq[(k+1)%seq.length];i.startHead=n[0];i.endHead=n[1];delete i.head});
  else if(a==='shadow')its.forEach(i=>{if(i.shadow)delete i.shadow;else i.shadow=[{x:0,y:6,blur:18,color:'rgba(0,0,0,.18)'}]});
  else if(a==='group')groupSel();
  else if(a==='ungroup')ungroupSel();
  else if(a==='lock')toggleLock();
  else if(a==='openlink')openLink(its[0]);
  else if(a==='editlink'){const l=its[0];(async()=>{const u=await ask('Link address',l.url);if(u&&u.trim()){const v=safeUrl(u.trim());if(v!=='about:blank')l.url=v}const t=await ask('Title shown on the card (leave empty for the site name)',l.title||'');if(t!=null)l.title=t.trim();save();render()})()}
  else if(a==='rename'){const f=its[0];ask('Section name',f.name||'Section').then(n=>{if(n!=null){f.name=n.trim()||'Section';save();render()}})}
  else if(a==='jsection'){const r=union(its.filter(i=>i.type!=='connector'));if(!r)return;const pad=48;const f={id:uid(),type:'frame',name:'Section',x:r.x-pad,y:r.y-pad,w:r.w+pad*2,h:r.h+pad*2,fill:lastFill.section||SECTION_FILLS[6]};ctx.items.splice(0,0,f);sel=new Set([f.id])}
  else if(a==='wrap'||a==='wrap-layout'||(a==='component'&&!(its.length===1&&its[0].type==='frame'))){const all=withFrameKids(its.filter(i=>i.type!=='connector'));const r=union(all);if(!r)return;const pad=a==='wrap-layout'?16:0;
    const f={id:uid(),type:'frame',name:a==='component'?'Component':'Frame',x:Math.round(r.x-pad),y:Math.round(r.y-pad),w:Math.round(r.w+pad*2),h:Math.round(r.h+pad*2),fill:a==='wrap'||a==='component'?'#ffffff':'#ffffff'};
    if(a==='component')f.component=true;
    if(a==='wrap-layout'){const hz=r.w>r.h;f.layout={dir:hz?'h':'v',gap:12,pad:16,align:'start',hug:true};f.kids=its.filter(i=>i.type!=='connector').sort((x,y)=>hz?bbox(x).x-bbox(y).x:bbox(x).y-bbox(y).y).map(i=>i.id)}
    const first=Math.min(...all.map(i=>ctx.items.indexOf(i)));ctx.items.splice(first,0,f);sel=new Set([f.id])}
  else if(a==='component'){its[0].component=true;if(!its[0].name||/^Frame/.test(its[0].name))its[0].name='Component'}
  else if(a==='uncomponent')its.forEach(i=>delete i.component);
  else if(a==='instance'){const src=its[0];const m=src.instanceOf?mainOf(src):src;if(!m)return;const n={id:uid(),type:'frame',instanceOf:m.id,name:m.name||'Component',x:src.x+src.w+60,y:src.y,w:src.instanceOf?src.w:m.w,h:src.instanceOf?src.h:m.h};if(src.instanceOf&&src.ov)n.ov=clone(src.ov);ctx.items.push(n);sel=new Set([n.id])}
  else if(a==='detach'){const inst=its[0];const m=mainOf(inst);if(!m)return;const t=instanceTree(inst);if(!t)return;const look=instLook(inst);
    // the layers as the instance shows them (overrides and resizing included) become real layers
    const copies=copyItems(t.kids,0,0);const map=new Map(t.kids.filter(k=>k.type!=='connector').map((k,i)=>[k.id,copies[i]]));
    for(const c of copies){delete c.component;delete c.set;delete c.vname;if(c.parent===m.id)c.parent=inst.id}
    delete inst.instanceOf;delete inst.ov;Object.assign(inst,look);if(m.layout){inst.layout=clone(m.layout);inst.kids=(m.kids||[]).map(id=>map.get(id)?.id).filter(Boolean);for(const k of['sizeW','sizeH'])if(m[k])inst[k]=m[k]}
    ctx.items.splice(ctx.items.indexOf(inst)+1,0,...copies);isel=null}
  else if(a==='vedit'){if(its[0])enterVedit(its[0])}
  else if(a==='variant'){const m=its[0];if(!m||!m.component)return;const v=addVariant(m);sel=new Set([v.id])}
  else if(a==='resetov'){its.forEach(i=>{delete i.ov;for(const k of INST_LOOK)delete i[k]});isel=null}
  else if(a==='resetkid'){const inst=iselValid();if(inst&&inst.ov){delete inst.ov[isel.kid];if(!Object.keys(inst.ov).length)delete inst.ov}}
  else if(a==='ovhide'){const inst=iselValid();if(inst){const k=instKid(inst,isel.kid);setOv(inst,isel.kid,'hidden',k&&k.hidden?(byId(isel.kid)&&byId(isel.kid).hidden?false:undefined):true)}}
  else if(a==='ovimg'){const inst=iselValid();if(inst){const kid=isel.kid;pickImage(async f=>{let src;try{src=await storeAsset(f,f.name)}catch(e){toast('Could not read that image');return}edit(()=>{setOv(inst,kid,'src',src);setOv(inst,kid,'crop',null);const o=inst.ov[kid];if(o)o.fit='cover'})})}}
  else if(a.startsWith('ljust-'))its.forEach(f=>{if(f.layout)f.layout.justify=a.slice(6)});
  else if(a==='lwrap')its.forEach(f=>{if(f.layout){f.layout.wrap=!f.layout.wrap;if(f.layout.wrap)f.layout.dir='h'}});
  else if(a==='abs')its.forEach(i=>{if(i.abs)delete i.abs;else i.abs=true});
  else if(a==='gomain'){const cf=compFind(its[0].instanceOf);if(cf){if(cf.page!==undefined)gotoPage(cf.page);sel=new Set([cf.m.id]);fitRect(bbox(cf.m),2,true)}}
  else if(a==='layout-on'){const f=its[0];const kids=directKids(f).filter(i=>i.type!=='connector');const xs=kids.map(k=>bbox(k));const spreadX=Math.max(0,...xs.map(b=>b.x))-Math.min(0,...xs.map(b=>b.x));const hz=kids.length>1&&(Math.max(...xs.map(b=>b.x))-Math.min(...xs.map(b=>b.x)))>(Math.max(...xs.map(b=>b.y))-Math.min(...xs.map(b=>b.y)));
    f.layout={dir:hz?'h':'v',gap:12,pad:16,align:'start',hug:false};f.kids=kids.sort((x,y)=>hz?bbox(x).x-bbox(y).x:bbox(x).y-bbox(y).y).map(k=>k.id)}
  else if(a==='layout-off'){its.forEach(f=>{delete f.layout;delete f.kids})}
  else if(a.startsWith('ldir-'))its.forEach(f=>{if(f.layout)f.layout.dir=a.slice(5)});
  else if(a.startsWith('lal-'))its.forEach(f=>{if(f.layout)f.layout.align=a.slice(4)});
  else if(a==='lhug')its.forEach(f=>{if(f.layout)f.layout.hug=!f.layout.hug});
  else if(a==='lfill')its.forEach(f=>{if(f.layout)f.layout.fill=!f.layout.fill});
  else if(a.startsWith('ta-'))its.forEach(i=>i.align=a.slice(3));
  else if(a.startsWith('va-'))its.forEach(i=>i.valign=a.slice(3));
}

/* ---------- align, distribute and arrange ----------
   Works on units: a group moves as one piece, and a frame or section carries what is inside it.
   When the whole selection is a single group, its members are arranged inside it. */
function shiftItem(it,dx,dy){if(it.type==='connector'){for(const k of['from','to'])if(!it[k].id)it[k]={x:it[k].x+dx,y:it[k].y+dy}}else{it.x+=dx;it.y+=dy}}
function unitsOf(its){its=its.filter(i=>!i.locked);const carried=new Set();for(const f of its)if(f.type==='frame'&&!carried.has(f.id))for(const c of childrenOf(f))if(c.id!==f.id)carried.add(c.id);
  its=its.filter(i=>!carried.has(i.id));const oneGroup=its.every(i=>i.g&&i.g===its[0].g);const by=new Map();
  for(const i of its){if(i.type==='connector'&&(oneGroup||!i.g))continue;const k=i.g&&!oneGroup?'g:'+i.g:i.id;by.has(k)?by.get(k).push(i):by.set(k,[i])}
  const out=[];for(const l of by.values()){const solid=l.filter(i=>i.type!=='connector');if(solid.length)out.push({b:union(solid),all:withFrameKids(l)})}return out}
function placeUnit(u,x,y){if(mode!=='jam'){x=Math.round(x);y=Math.round(y)}const dx=x-u.b.x,dy=y-u.b.y;if(!dx&&!dy)return;for(const i of u.all)shiftItem(i,dx,dy);u.b={...u.b,x,y}}
function alignSel(k,its){const us=unitsOf(its);if(!us.length)return;
  let r;if(us.length===1){const one=its.filter(i=>i.type!=='connector');const fr=one.length===1&&framesContaining(one[0]).pop();r=fr?bbox(fr):mode==='present'?{x:0,y:0,...SLIDE}:null;if(!r)return}
  else{const a=us.map(u=>u.b),x=Math.min(...a.map(b=>b.x)),y=Math.min(...a.map(b=>b.y));r={x,y,w:Math.max(...a.map(b=>b.x+b.w))-x,h:Math.max(...a.map(b=>b.y+b.h))-y}}
  if(k==='dh'||k==='dv'){if(us.length<3)return;const [p,d]=k==='dh'?['x','w']:['y','h'];const s=[...us].sort((a,b)=>a.b[p]-b.b[p]);const gap=(r[d]-s.reduce((t,u)=>t+u.b[d],0))/(s.length-1);let pos=r[p];
    for(const u of s){const n=pos;pos+=u.b[d]+gap;placeUnit(u,p==='x'?n:u.b.x,p==='y'?n:u.b.y)}return}
  for(const u of us){const b=u.b;
    placeUnit(u,k==='l'?r.x:k==='c'?r.x+(r.w-b.w)/2:k==='r'?r.x+r.w-b.w:b.x,k==='t'?r.y:k==='m'?r.y+(r.h-b.h)/2:k==='b'?r.y+r.h-b.h:b.y)}}
// the rows the units already roughly sit in, top to bottom, each left to right
function unitRows(us){const rows=[];for(const u of [...us].sort((a,b)=>a.b.y-b.b.y||a.b.x-b.b.x)){const row=rows.find(r=>{const s=r[0].b;return Math.min(s.y+s.h,u.b.y+u.b.h)-Math.max(s.y,u.b.y)>Math.min(s.h,u.b.h)/2});row?row.push(u):rows.push([u])}
  for(const r of rows)r.sort((a,b)=>a.b.x-b.b.x);return rows}
const median=a=>a.length?[...a].sort((x,y)=>x-y)[a.length>>1]:0;
let lastArr=null;   // the last arrangement, so More / Less space can redo it with another gap
/* kind: 'tidy' (keep the rough rows, or a grid when things are piled up), 'row', 'col', 'grid', 'more', 'less' */
function arrangeSel(kind,its){const us=unitsOf(its);if(us.length<2){toast('Select two or more items to arrange');return}
  const rows=unitRows(us),flat=rows.flat(),key=flat.map(u=>u.all[0].id).sort().join();const auto=Math.max(8,Math.round(median(us.map(u=>Math.min(u.b.w,u.b.h)))*.12));let gap=auto;
  if(kind==='more'||kind==='less'){const same=lastArr&&lastArr.key===key&&lastArr.ctx===ctx?lastArr:null;
    if(same)gap=same.gap;else{const gs=[];for(const r of rows)for(let i=1;i<r.length;i++)gs.push(r[i].b.x-r[i-1].b.x-r[i-1].b.w);for(let i=1;i<rows.length;i++)gs.push(Math.min(...rows[i].map(u=>u.b.y))-Math.max(...rows[i-1].map(u=>u.b.y+u.b.h)));const g=median(gs);gap=g>=0?g:auto}
    const step=Math.max(4,Math.round(auto/2));gap=kind==='more'?Math.max(gap+step,Math.round(gap*1.5)):Math.max(0,Math.min(gap-step,Math.round(gap/1.5)));kind=same?same.kind:'tidy'}
  let piled=0;for(const r of rows)for(let i=1;i<r.length;i++){const a=r[i-1].b,b=r[i].b;if(a.x+a.w-b.x>Math.min(a.w,b.w)/2)piled++}
  let lines;
  if(kind==='row')lines=[flat];else if(kind==='col')lines=flat.map(u=>[u]);
  else if(kind==='tidy'&&piled*3<=us.length)lines=rows;
  else{const n=flat.length,w=median(us.map(u=>u.b.w))||1,h=median(us.map(u=>u.b.h))||1,cols=Math.max(1,Math.min(n,Math.round(Math.sqrt(n*1.2*h/w))));kind='grid';lines=[];for(let i=0;i<n;i+=cols)lines.push(flat.slice(i,i+cols))}
  const x0=Math.min(...us.map(u=>u.b.x));let y=Math.min(...us.map(u=>u.b.y));
  const colW=[];if(kind==='grid')for(const l of lines)l.forEach((u,i)=>colW[i]=Math.max(colW[i]||0,u.b.w));
  for(const l of lines){let x=x0;const h=Math.max(...l.map(u=>u.b.h));l.forEach((u,i)=>{const w=u.b.w;placeUnit(u,x,y);x+=(kind==='grid'?colW[i]:w)+gap});y+=h+gap}
  lastArr={key,ctx,kind,gap}}
const arrangeItems=()=>{const n=unitsOf(selList()).length;return[
  {label:'Tidy up',hint:ALT+MOD+'T',fn:doEdit('arr-tidy')},{label:'Grid',fn:doEdit('arr-grid')},{label:'Row',fn:doEdit('arr-row')},{label:'Column',fn:doEdit('arr-col')},{sep:true},
  {label:'More space',fn:doEdit('arr-more')},{label:'Less space',fn:doEdit('arr-less')},{sep:true},
  ...[['l','Align left'],['c','Align centre'],['r','Align right'],['t','Align top'],['m','Align middle'],['b','Align bottom']].map(([k,label])=>({label,fn:doEdit('al-'+k)})),{sep:true},
  {label:'Space evenly across',disabled:n<3,fn:doEdit('al-dh')},{label:'Space evenly down',disabled:n<3,fn:doEdit('al-dv')}]};

/* ---------- scaling several items together ----------
   A drag on a corner of the selection's box scales everything in proportion: boxes, text, lines, corners and the gaps between. */
function scaleBox(){if(sel.size<2||veditItem())return null;const its=selList().filter(i=>!i.locked);if(its.length<2)return null;const r=union(its.filter(i=>i.type!=='connector'||!(i.from.id||i.to.id)));return r&&(r.w>0||r.h>0)?r:null}
function scaleDown(h,w){const bb=scaleBox();if(!bb)return;const its=withFrameKids(selList().filter(i=>!i.locked)).filter(i=>!i.locked);
  act={kind:'scale',h,bb,w0:w,orig:its.map(i=>[i.id,clone(i),defFs(i)]),snap:snapOf(),moved:false}}
function scaleMove(e,a,w){const b=a.bb,cx=a.h.includes('w')?b.x:b.x+b.w,cy=a.h.includes('n')?b.y:b.y+b.h;
  const px=e.altKey?b.x+b.w/2:2*b.x+b.w-cx,py=e.altKey?b.y+b.h/2:2*b.y+b.h-cy;const dx=cx-px,dy=cy-py;
  if(!a.moved){if(Math.hypot(w.x-a.w0.x,w.y-a.w0.y)*view.z<3)return;a.moved=true;H().h.push(a.snap);H().f=[];updUndo()}
  const s=Math.max(.01,8/Math.max(b.w,b.h),1+((w.x-a.w0.x)*dx+(w.y-a.w0.y)*dy)/(dx*dx+dy*dy));
  for(const [id,o,fs] of a.orig){const it=byId(id);if(it)scaleItem(it,o,s,px,py,fs)}
  if(mode==='design')applyLayouts();render()}
// set `it` to its original `o` scaled by s around (px,py); fs is the text size it was drawn at
function scaleItem(it,o,s,px,py,fs){const q=v=>Math.round(v*s*1000)/1000,X=v=>px+(v-px)*s,Y=v=>py+(v-py)*s;
  const mul=(t,f,keys)=>{for(const k of keys)if(typeof f[k]==='number')t[k]=q(f[k])};
  const type=(t,f)=>{mul(t,f,['fs','lh','ls','ps']);if(Array.isArray(f.runs))t.runs=f.runs.map(r=>{const n={...r};mul(n,r,['fs','lh','ls']);return n})};
  type(it,o);mul(it,o,['sw','r','blur']);
  if(Array.isArray(o.radii))it.radii=o.radii.map(v=>q(+v||0));if(Array.isArray(o.dash))it.dash=o.dash.map(q);
  if(o.shadow){const f=v=>{const n={...v};mul(n,v,['x','y','blur']);return n};it.shadow=Array.isArray(o.shadow)?o.shadow.map(f):f(o.shadow)}
  if(o.type==='connector'){if(!('sw' in o))it.sw=q(2.5);for(const k of['from','to'])if(!o[k].id)it[k]={x:X(o[k].x),y:Y(o[k].y)};return}
  it.x=X(o.x);it.y=Y(o.y);
  if(o.type==='pen'){it.pts=o.pts.map(q);if(!('sw' in o))it.sw=q(3);return}
  mul(it,o,['w','h','size']);
  if(o.type==='table'){it.colW=o.colW.map(q);it.rowH=o.rowH.map(q);it.fs=q(o.fs||14);it.cells=o.cells.map(r=>r.map(c=>{const n={...c};type(n,c);return n}));tableDims(it)}
  else if(o.type==='code')it.fs=q(o.fs||14);
  else if(!o.fs&&(o.type==='text'||o.type==='sticky'||o.text||o.runs))it.fs=q(fs);
  if(o.layout){it.layout={...o.layout};mul(it.layout,o.layout,['gap','rgap','pad']);if(Array.isArray(o.layout.pad))it.layout.pad=o.layout.pad.map(v=>q(+v||0))}}
function moveBy(it,dx,dy){if(it.type==='connector'){for(const k of['from','to'])if(!it[k].id){it[k].x+=dx;it[k].y+=dy}return}it.x+=dx;it.y+=dy;if(it.type==='frame')for(const c of childrenOf({...it,x:it.x-dx,y:it.y-dy}))if(c.id!==it.id){c.x+=dx;c.y+=dy}}

/* ---------- side panels (design / present) ---------- */
let leftOpen=!narrow(),rightOpen=!narrow();
function applySides(){document.body.classList.toggle('left-open',mode!=='jam'&&leftOpen);document.body.classList.toggle('right-open',mode!=='jam'&&rightOpen);$('#leftToggle').classList.toggle('on',leftOpen);$('#rightToggle').classList.toggle('on',rightOpen)}
$('#leftToggle').onclick=()=>{leftOpen=!leftOpen;if(narrow()&&leftOpen)rightOpen=false;applySides();render()};
$('#rightToggle').onclick=()=>{rightOpen=!rightOpen;if(narrow()&&rightOpen)leftOpen=false;applySides();render()};
let lastLeftKey='',lastRightKey='';
function renderSides(){
  if(mode==='jam')return;
  // left: layers (design) or slides (present)
  // the layer list and slide thumbnails catch up when a drag ends
  if(leftOpen&&!(act&&act.kind!=='pan')){
    if(mode==='design'){const key=JSON.stringify([ctx.items.map(i=>[i.id,i.type,i.name,i.text,i.x,i.y,i.w,i.h,i.ov?1:0]),[...sel],isel]);if(key!==lastLeftKey){lastLeftKey=key;slidesPanelOf=null;$('#left').innerHTML=layersHTML()}}
    else{const key=JSON.stringify([file.slides.map(s=>s.id),file.cur,ctx.items,ctx.bg]);if(key!==lastLeftKey){lastLeftKey=key;updateSlidesPanel()}}
  }
  if(rightOpen&&!($('#right').contains(document.activeElement)&&/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))){const its=[...sel].map(byId).filter(Boolean);const key=JSON.stringify([its,ctx.bg,mode,iselValid()&&isel,mode==='design'&&protoTab&&topFrames().map(f=>[f.id,f.name,f.start])]);if(key!==lastRightKey){lastRightKey=key;$('#right').innerHTML=inspectorHTML(its)}}
}
const LICON={component:'<path d="M12 3l4 4-4 4-4-4zM12 13l4 4-4 4-4-4zM7 8l4 4-4 4-4-4zM17 8l4 4-4 4-4-4z"/>',frame:'<path d="M7 3v18M17 3v18M3 7h18M3 17h18"/>',rect:'<rect x="4" y="5" width="16" height="14"/>',ellipse:'<ellipse cx="12" cy="12" rx="8" ry="7"/>',diamond:'<path d="M12 3l9 9-9 9-9-9z"/>',text:'<path d="M5 6V4h14v2M12 4v16"/>',pen:'<path d="M4 20c4-2 6-10 16-16"/>',connector:'<path d="M5 19L19 5M12 5h7v7"/>',image:'<rect x="3" y="4" width="18" height="16"/><path d="M21 16l-5-5-9 9"/>',video:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M10 9.2v5.6l4.8-2.8z"/>',sticky:'<path d="M4 4h16v10l-6 6H4z"/>'};
const layerName=i=>i.name||(i.text?String(i.text).split('\n')[0].slice(0,40):({table:'Table',emoji:i.emoji||'Stamp',code:'Code',link:'Link',triangle:'Triangle',star:'Star',polygon:'Polygon',hexagon:'Hexagon',parallelogram:'Parallelogram',arrowRight:'Arrow',arrowLeft:'Arrow',chevron:'Chevron',frame:'Frame',rect:'Rectangle',ellipse:'Ellipse',diamond:'Diamond',text:'Text',pen:'Drawing',connector:'Arrow',image:'Image',video:'Video',sticky:'Sticky'}[i.type]||SHAPE_NAMES[i.type]));
function layersHTML(){
  const L=ctx.items;const parent=new Map();
  const frames=L.filter(i=>i.type==='frame');
  const fbs=frames.map(f=>[f,bbox(f)]).sort((a,b)=>a[1].w*a[1].h-b[1].w*b[1].h);
  for(const i of L){if(i.type==='connector')continue;const b=bbox(i);for(const [f,fb] of fbs){if(f.id!==i.id&&inside(b,fb)){parent.set(i.id,f.id);break}}}
  for(const f of frames)if(f.layout&&f.kids)for(const id of f.kids)parent.set(id,f.id);
  const groups=new Map();for(const i of order(L)){const k=parent.get(i.id);let a=groups.get(k);if(!a)groups.set(k,a=[]);a.push(i)}
  const kids=id=>{const p=id&&byId(id);if(p&&p.layout&&p.kids)return p.kids.map(byId).filter(Boolean);return(groups.get(id)||[]).slice().reverse()};
  const pg=file.pages||[{id:'pg0',name:'Page 1'}],cp=file.page||0;
  let h=`<div class="sec pages"><h5>Pages <span><button data-pageadd title="Add a page">＋</button></span></h5>${pg.map((p,i)=>`<div class="layer ${i===cp?'on':''}" data-page="${i}" title="Double-click to rename"><span>${esc(p.name||'Page '+(i+1))}</span></div>`).join('')}</div><div class="sec"><h5>Layers</h5>`;
  const walk=(list,d)=>{for(const i of list){h+=`<div class="layer ${sel.has(i.id)?'on':''}${i.hidden?' hid':''}" data-layer="${i.id}" style="--d:${d}${i.component||i.instanceOf?';color:#8a52e0':''}"><svg viewBox="0 0 24 24">${LICON[i.component||i.instanceOf?'component':i.type]||''}</svg><span>${esc(layerName(i))}</span></div>`;if(i.instanceOf){const m=byId(i.instanceOf);if(m)walkInst(kids(m.id),d+1,i);else{const t=instanceTree(i);if(t)walkInst(t.kids.filter(k=>!t.kids.some(o=>o.type==='frame'&&o.id!==k.id&&((o.kids||[]).includes(k.id)))),d+1,i)}}if(i.type==='frame')walk(kids(i.id),d+1)}};
  const walkInst=(list,d,inst)=>{for(const i of list){if(i.type==='connector')continue;const on=isel&&isel.inst===inst.id&&isel.kid===i.id;const ov=inst.ov&&inst.ov[i.id];h+=`<div class="layer ${on?'on':''}" data-ilayer="${inst.id}|${i.id}" style="--d:${d};color:#8a52e0;opacity:.85" title="Layer inside the instance${ov?' (changed)':''}"><svg viewBox="0 0 24 24">${LICON[i.type]||''}</svg><span>${esc(layerName(i))}${ov?' •':''}</span></div>`;if(i.type==='frame'&&!i.instanceOf&&d<12)walkInst(kids(i.id),d+1,inst)}};
  walk(kids(undefined),0);
  if(!L.length)h+='<div class="empty">Nothing here yet. Press F and drag to draw a frame, then add shapes, text and images inside it.</div>';
  return h+'</div>'}
// only the current slide can change while it is open, so only its thumbnail is redrawn
let slidesPanelOf=null;
/* Slide thumbnails are drawn at their small on-screen size (images use their small previews, never the full originals),
   only once they scroll into view, and again when a preview they were waiting for arrives. */

function slideThumbZ(){const el=$('#left .slide svg');const w=el&&el.clientWidth||200;return w/SLIDE.w}
function slideThumbInner(s){const o=lodZ;lodZ=slideThumbZ();try{return`<rect width="${SLIDE.w}" height="${SLIDE.h}" fill="${s.bg||'#fff'}"/>${sceneSVG(s.items)}`}finally{lodZ=o}}
function fillSlideThumb(svg,s){missSrc=0;const h=slideThumbInner(s);if(svg.__h!==h){svg.innerHTML=h;svg.__h=h}if(missSrc)svg.dataset.miss='1';else delete svg.dataset.miss;delete svg.dataset.lazy}
let slideIO=null;
function watchSlideThumbs(L){if(!('IntersectionObserver' in window)){L.querySelectorAll('svg[data-lazy]').forEach(svg=>{const s=slideOfThumb(svg);if(s)fillSlideThumb(svg,s)});return}
  if(!slideIO)slideIO=new IntersectionObserver(es=>{for(const e of es){if(!e.isIntersecting)continue;const svg=e.target;slideIO.unobserve(svg);const s=slideOfThumb(svg);if(s)fillSlideThumb(svg,s)}},{root:$('#left'),rootMargin:'600px 0px'});
  slideIO.disconnect();L.querySelectorAll('svg[data-lazy]').forEach(svg=>slideIO.observe(svg))}
function slideOfThumb(svg){if(mode!=='present'||!file||!file.slides)return null;const el=svg.closest('[data-sid]');return el&&file.slides.find(s=>s.id===el.dataset.sid)}
// a preview arrived: redraw the thumbnails that were still missing a picture
function refreshSlideThumbs(all){if(mode!=='present'||!file||S.active==='home')return;$('#left').querySelectorAll(all?'.slide svg:not([data-lazy])':'svg[data-miss]').forEach(svg=>{const s=slideOfThumb(svg);if(s)fillSlideThumb(svg,s)})}
function updateSlidesPanel(){const L=$('#left');const els=[...L.querySelectorAll('[data-slide]')];
  if(slidesPanelOf!==file||els.length!==file.slides.length||els.some((el,i)=>el.dataset.sid!==file.slides[i].id)){L.innerHTML=slidesHTML();slidesPanelOf=file;watchSlideThumbs(L);return}
  els.forEach((el,i)=>el.classList.toggle('on',i===file.cur));const s=file.slides[file.cur];const svg=els[file.cur]&&els[file.cur].querySelector('svg');
  if(svg)fillSlideThumb(svg,s)}
function slidesHTML(){
  let h=`<div class="sec"><h5>Slides <span><button data-sact="add" title="New slide"><svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></button></span></h5>`;
  file.slides.forEach((s,i)=>{h+=`<div class="slide ${i===file.cur?'on':''}" data-slide="${i}" data-sid="${esc(s.id)}"><span class="n">${i+1}</span><svg viewBox="0 0 ${SLIDE.w} ${SLIDE.h}" data-lazy="1"><rect width="${SLIDE.w}" height="${SLIDE.h}" fill="${esc(s.bg||'#fff')}"/></svg></div>`});
  h+=`</div><div class="btnrow"><button data-sact="up" title="Move slide up">↑</button><button data-sact="down" title="Move slide down">↓</button><button data-sact="dup" title="Duplicate slide">Duplicate</button><button data-sact="del" title="Delete slide">Delete</button></div>`;
  return h}
$('#left').addEventListener('click',e=>{{const pa=e.target.closest('[data-pageadd]');if(pa){addPage();return}const pe=e.target.closest('[data-page]');if(pe){gotoPage(+pe.dataset.page);return}}
  const il=e.target.closest('[data-ilayer]');if(il){const [a,b]=il.dataset.ilayer.split('|');sel=new Set([a]);isel={inst:a,kid:b};render();return}
  const l=e.target.closest('[data-layer]');if(l){const id=l.dataset.layer;if(e.shiftKey||e.metaKey){sel.has(id)?sel.delete(id):sel.add(id)}else sel=new Set([id]);render();return}
  const s=e.target.closest('[data-slide]');if(s){gotoSlide(+s.dataset.slide);return}
  const a=e.target.closest('[data-sact]');if(a)slideAct(a.dataset.sact);
});
$('#left').addEventListener('dblclick',e=>{{const pe=e.target.closest('[data-page]');if(pe){if(!file.pages){file.pages=[{id:'pg0',name:'Page 1'}];file.page=0}renamePage(+pe.dataset.page);return}}const l=e.target.closest('[data-layer]');if(l){const it=byId(l.dataset.layer);ask('Layer name',layerName(it)).then(n=>{if(n!=null){snapshot();it.name=n.trim()||undefined;save();render()}})}});
// changing slide isn't an edit: it saves which slide is open without marking the deck as changed (that redrew its Home card)
function gotoSlide(i){endEdit();file.cur=Math.max(0,Math.min(file.slides.length-1,i));ctx=file.slides[file.cur];sel.clear();updUndo();dirtyIds.add(file.id);saveView();render()}
function slideAct(a){const i=file.cur,L=file.slides;
  if(a==='add'){L.splice(i+1,0,{...newSlide(),bg:L[i]?.bg||'#fff'});gotoSlide(i+1)}
  if(a==='dup'){const c=clone(L[i]);c.id=uid();const map={};c.items.forEach(it=>{const n=uid();map[it.id]=n;it.id=n});c.items.forEach(it=>{if(it.type==='connector')for(const k of['from','to'])if(it[k].id)it[k].id=map[it[k].id]});L.splice(i+1,0,c);gotoSlide(i+1)}
  if(a==='del'){if(L.length===1){L[0]=newSlide();gotoSlide(0);return}if(L[i].items.length&&!confirm('Delete this slide?'))return;L.splice(i,1);gotoSlide(Math.min(i,L.length-1))}
  if(a==='up'&&i>0){[L[i-1],L[i]]=[L[i],L[i-1]];file.cur=i-1;save();render()}
  if(a==='down'&&i<L.length-1){[L[i+1],L[i]]=[L[i],L[i+1]];file.cur=i+1;save();render()}
}

/* ---------- inspector ---------- */
function frameExtras(f){let h='';
  if(f.instanceOf){const m=mainOf(f);const comps=allComponents();const own=f.ov||INST_LOOK.some(k=>f[k]!==undefined);
    h+=`<div class="row"><label>Instance</label><div class="fld"><select data-k="swap" title="Swap to another component or variant">${m?'':'<option>(deleted)</option>'}${comps.map(c=>`<option value="${c.id}" ${c.id===f.instanceOf?'selected':''}>◇ ${esc(compLabel(c))}</option>`).join('')}</select></div></div>
    <div class="btnrow"><button data-act="gomain" ${m?'':'disabled'}>Go to main</button><button data-act="detach" ${m?'':'disabled'}>Detach</button><button data-act="instance" ${m?'':'disabled'}>New instance</button>${own?'<button data-act="resetov" title="Undo every change made on this instance">Reset all changes</button>':''}</div>
    <div class="empty" style="font-size:12px">Double-click a layer inside the instance to change its text, colours, image or visibility.</div>`}
  else if(f.component){const set=setMembers(f);h+=`<div class="row"><label>Component</label><span style="color:#8a52e0">❖ main${set.length>1?` · ${set.length} variants`:''}</span></div>`;
    if(f.set)h+=`<div class="row"><label>Variant</label>${fld('','vname',f.vname||'','text','placeholder="e.g. Hover"')}</div>`;
    h+=`<div class="btnrow"><button data-act="instance">New instance</button><button data-act="variant" title="Copy this component as another variant of it">＋ Add variant</button><button data-act="uncomponent">Unmake</button></div>`}
  else h+=`<div class="btnrow"><button data-act="component">❖ Make component</button></div>`;
  return h}
function layoutHTML(f){if(f.instanceOf)return'';const L=f.layout;
  if(!L)return`<div class="sec"><h5>Auto layout</h5><div class="btnrow"><button data-act="layout-on">⇶ Add auto layout</button></div></div>`;
  const b=(a,lbl,on,t)=>`<button data-act="${a}" class="${on?'on':''}" title="${t||''}">${lbl}</button>`;const j=L.justify||'start',hz=L.dir!=='v';
  return`<div class="sec"><h5>Auto layout <span>${b('layout-off','✕',0,'Remove auto layout')}</span></h5>
   <div class="btnrow">${b('ldir-v','↓ Vertical',L.dir==='v')}${b('ldir-h','→ Horizontal',hz&&!L.wrap)}${b('lwrap','↵ Wrap',L.wrap,'Horizontal, wrapping onto new rows')}</div>
   <div class="row">${fld('↔','lgap',L.gap,'number','title="Gap between items"'+(j==='between'?' disabled':''))}${fld('▢','lpad',Array.isArray(L.pad)?'':L.pad,'number','title="Padding (all sides)"'+(Array.isArray(L.pad)?' placeholder="Mixed"':''))}</div>
   <div class="row">${(()=>{const P=padOf(L);return[['T','padT',P.t,'Top padding'],['R','padR',P.r,'Right padding'],['B','padB',P.b,'Bottom padding'],['L','padL',P.l,'Left padding']].map(([a,k,v,t])=>fld(a,k,v,'number',`title="${t}"`)).join('')})()}</div>
   <div class="btnrow"><span style="color:var(--muted);align-self:center;width:44px" title="Along the ${hz?'row':'column'}">Spread</span>${b('ljust-start',hz?'⇤':'⤒',j==='start','Packed at the start')}${b('ljust-center','↔',j==='center','Packed in the centre')}${b('ljust-end',hz?'⇥':'⤓',j==='end','Packed at the end')}${b('ljust-between','⇹',j==='between','Space between (auto gap)')}</div>
   <div class="btnrow"><span style="color:var(--muted);align-self:center;width:44px" title="Across the ${hz?'row':'column'}">Align</span>${b('lal-start',hz?'Top':'Left',(L.align||'start')==='start')}${b('lal-center','Centre',L.align==='center')}${b('lal-end',hz?'Bottom':'Right',L.align==='end')}</div></div>`}
// Resizing (Fixed / Hug / Fill) for auto layout frames, instances and the layers inside auto layout
function resizingHTML(it){const par=layoutParentOf(it);const canHug=!!(it.layout||it.instanceOf);if(!canHug&&!(par&&!it.abs))return'';
  const opt=ax=>{const cur=sizing(it,ax,par);return`<div class="fld"><b>${ax.toUpperCase()}</b><select data-k="size${ax.toUpperCase()}">${[['fixed','Fixed'],canHug&&['hug','Hug'],par&&!it.abs&&['fill','Fill']].filter(Boolean).map(([v,n])=>`<option value="${v}" ${cur===v?'selected':''}>${n}</option>`).join('')}</select></div>`};
  return`<div class="sec"><h5>Resizing</h5><div class="row">${opt('w')}${opt('h')}</div>${par?`<div class="btnrow"><button data-act="abs" class="${it.abs?'on':''}" title="Keep this layer where you put it; auto layout skips it">Ignore auto layout</button></div>`:''}</div>`}
// Constraints for layers in a frame without auto layout
function constraintsHTML(it){if(mode!=='design'||it.type==='connector')return'';const par=layoutParentOf(it);if(par&&!it.abs)return'';if(!framesContaining(it).length)return'';
  const c=it.con||{};const sel_=(k,list,cur)=>`<select data-k="${k}">${list.map(([v,n])=>`<option value="${v}" ${cur===v?'selected':''}>${n}</option>`).join('')}</select>`;
  return`<div class="sec"><h5>Constraints</h5><div class="row"><label>↔</label><div class="fld">${sel_('conH',CON_H,c.h||'left')}</div></div><div class="row"><label>↕</label><div class="fld">${sel_('conV',CON_V,c.v||'top')}</div></div><div class="empty" style="font-size:12px">How this layer follows its frame when the frame is resized. Hold Ctrl/⌘ while resizing a frame to leave its layers alone.</div></div>`}
// editing one layer inside an instance (overrides)
function overrideHTML(inst){const k=instKid(inst,isel.kid);if(!k)return'';const main=byId(isel.kid);const o=(inst.ov||{})[isel.kid]||{};const n=Object.keys(o).length;
  let h=`<div class="sec"><h5>◇ ${esc(layerName(k))} <span style="font-weight:400;color:var(--muted)">in ${esc(inst.name||'instance')}</span></h5>`;
  if(k.type==='text'||(k.text!=null&&['rect','ellipse','diamond','sticky',...SHAPES].includes(k.type)))h+=`<div class="row"><label>Text</label></div><textarea data-k="ov-text" rows="3">${esc(k.text||'')}</textarea>${colorRow('Text colour','ov-ink',k.ink||'#1f1d1a')}<div class="row"><label>Size</label>${fld('','ov-fs',defFs(k),'number','min="4"')}</div>`;
  if(['frame','sticky','table','code',...ALLSHAPES].includes(k.type)||(k.type==='vector'&&(k.paths||[]).length))h+=colorRow('Fill','ov-fill',k.fill||'none');
  if(['frame','pen','vector',...ALLSHAPES].includes(k.type))h+=colorRow('Stroke','ov-stroke',k.stroke||'none');
  if(k.type==='image')h+=`<div class="btnrow"><button data-act="ovimg">Replace image…</button></div>`;
  h+=`<div class="btnrow"><button data-act="ovhide">${k.hidden?'Show layer':'Hide layer'}</button>${n?`<button data-act="resetkid" title="Use the main component's version of this layer">Reset${main?'':' (deleted)'}</button>`:''}</div></div>`;
  return h}
const num=v=>Math.round(v*100)/100;
const hex=c=>(!c||typeof c!=='string'||c==='none'||c==='transparent'||c[0]!=='#')?'#ffffff':(c.length===4?'#'+[...c.slice(1)].map(x=>x+x).join(''):c.slice(0,7));
const fld=(lbl,key,val,type='number',extra='')=>`<div class="fld"><b>${lbl}</b><input data-k="${key}" type="${type}" value="${esc(val)}" ${extra}></div>`;
function colorRow(label,key,val){const none=!val||val==='none';return`<div class="row"><label>${label}</label><div class="fld"><input type="color" data-k="${key}" value="${hex(val)}"><input data-k="${key}" data-hex="1" value="${none?'None':esc(val)}"></div><button data-act="clear-${key}" title="Remove ${label.toLowerCase()}" style="min-width:30px;height:30px">${none?'+':'−'}</button></div>`}
function inspectorHTML(its){
  let h='';
  if(mode==='design'){if(protoTab)return protoTabsHTML()+protoHTML(its);h=protoTabsHTML()}
  if(!its.length){
    if(mode==='present'){h+=`<div class="sec"><h5>Slide ${file.cur+1}</h5>${colorRow('Background','bg',ctx.bg||'#ffffff')}<div class="row"><label>Transition</label><div class="fld"><select data-k="trans">${[['','None'],['fade','Fade'],['slide','Slide in'],['zoom','Zoom'],['rise','Rise']].map(([v,n])=>`<option value="${v}" ${(ctx.trans||'')===v?'selected':''}>${n}</option>`).join('')}</select></div></div><div class="btnrow"><button data-act="trans-all">Use this transition on all slides</button></div></div>`;
      h+=`<div class="sec"><h5>Speaker notes</h5><textarea data-k="notes" placeholder="Notes only you see while presenting">${esc(ctx.notes||'')}</textarea></div>`;
      h+=`<div class="sec"><h5>Slide size</h5><div class="empty">1920 × 1080 (16:9)</div></div>`}
    else h+=`<div class="sec"><h5>Design</h5><div class="empty">Select a layer to edit its size, colour, stroke, corners and text. Select two or more to align them.</div></div>`;
    h+=stylesPanelHTML();
    h+=`<div class="sec"><h5>Shortcuts</h5><div class="empty" style="font-size:12px">${HELP[mode]}</div></div>`;
    return h}
  const one=its.length===1?its[0]:null;
  if(one&&iselValid())return overrideHTML(one)+`<div class="btnrow"><button data-act="isel-exit">← Back to ${esc(one.name||'instance')}</button></div>`;
  h+=`<div class="sec"><h5>Align</h5><div class="btnrow">${[['l','⇤','Align left'],['c','↔','Align centre'],['r','⇥','Align right'],['t','⤒','Align top'],['m','↕','Align middle'],['b','⤓','Align bottom'],['dh','⋯','Distribute horizontally'],['dv','⋮','Distribute vertically']].map(([k,s,t])=>`<button data-act="al-${k}" title="${t}">${s}</button>`).join('')}</div>${its.length>1?`<div class="btnrow">${[['tidy','Tidy up'],['grid','Grid'],['row','Row'],['col','Column'],['less','− Space'],['more','+ Space']].map(([k,t])=>`<button data-act="arr-${k}">${t}</button>`).join('')}</div>`:''}</div>`;
  if(one&&one.type!=='connector'){const b=bbox(one);
    h+=`<div class="sec"><h5>${esc(layerName(one))}</h5>`;
    if(one.type==='frame'){h+=frameExtras(one);h+=`<div class="row"><label>Name</label>${fld('','name',one.name||'Frame','text')}</div><div class="row"><label>Preset</label><div class="fld"><select data-k="preset"><option value="">Choose a size…</option>${FRAME_PRESETS.map((p,i)=>`<option value="${i}">${p[0]} ${p[1]}×${p[2]}</option>`).join('')}</select></div></div>`}
    h+=`<div class="row">${fld('X','x',num(b.x))}${fld('Y','y',num(b.y))}</div>`;
    if(one.type!=='pen')h+=`<div class="row">${fld('W','w',num(b.w))}${fld('H','h',num(b.h))}</div>`;
    if(ALLSHAPES.includes(one.type))h+=`<div class="row"><label>Shape</label><div class="fld">${shapeSelect(one.type)}</div></div>`;
    if(one.type==='star'||one.type==='polygon')h+=`<div class="row">${fld(one.type==='star'?'✦':'⬡',one.type==='star'?'points':'sides',one.type==='star'?(one.points||5):(one.sides||6),'number','min="3" max="24"')}</div>`;
    if(mode!=='jam'&&canEditPoints(one))h+=`<div class="btnrow"><button data-act="vedit" title="Move, add and round the points of this shape (Enter)">✎ Edit points</button></div>`;
    h+=`<div class="row">${fld('↻','rot',one.rot||0,'number','title="Rotation (degrees)"')}<button data-act="shadow" class="${one.shadow?'on':''}" style="height:32px">Shadow</button></div>`;
    if(CORNERABLE.includes(one.type))h+=cornersHTML(one);
    else h+=`<div class="row">${fld('%','op',Math.round((one.op??1)*100),'number','min="0" max="100" title="Opacity"')}</div>`;
    h+='</div>'}
  else if(!one||one.type!=='connector')h+=`<div class="sec"><h5>${its.length} selected</h5></div>`;
  if(one&&one.type==='frame'&&mode==='design')h+=layoutHTML(one);
  if(one&&mode==='design'){h+=resizingHTML(one);h+=constraintsHTML(one)}
  if(one&&one.type!=='frame'&&mode==='design')h+=`<div class="btnrow"><button data-act="wrap">Frame selection</button><button data-act="component">❖ Make component</button></div>`;
  if(!one&&mode==='design'&&its.length>1)h+=`<div class="btnrow"><button data-act="wrap">Frame selection</button><button data-act="wrap-layout">⇶ Wrap in auto layout</button><button data-act="component">❖ Make component</button></div>`;
  const fillable=its.filter(i=>['frame','sticky','table','code',...ALLSHAPES].includes(i.type)||(i.type==='vector'&&(i.paths||[]).length));
  const strokable=its.filter(i=>['frame','pen','connector','table','vector',...ALLSHAPES].includes(i.type));
  const lk=i=>i.instanceOf?{...i,...instLook(i)}:i;
  if(fillable.length)h+=fillSecHTML(lk(fillable[0]));
  if(strokable.length)h+=strokeSecHTML(strokable.map(lk));
  if(mode!=='jam'&&its.some(i=>i.type!=='connector'))h+=effectsSecHTML(lk(its.find(i=>i.type!=='connector')));
  if(mode!=='jam'&&its.filter(canBool).length>=2)h+=`<div class="sec"><h5>Combine shapes</h5><div class="btnrow">${Object.entries(BOOL_OPS).map(([k,n])=>`<button data-act="bool-${k}" title="${n} (Alt+Shift+${n[0]})">${{union:'◧ ',subtract:'◨ ',intersect:'◩ ',exclude:'◪ '}[k]}${n}</button>`).join('')}</div></div>`;
  const texty=its.filter(i=>['text','rect','ellipse','diamond','sticky',...SHAPES].includes(i.type));
  if(texty.length){const t=texty[0];const ts=t.textStyle&&textStyle(t.textStyle);h+=`<div class="sec"><h5>Text</h5>${mode!=='jam'?`<div class="row"><label>Style</label><button data-tstylepick class="stylechip ${ts?'on':''}" title="Text styles">${ts?esc(ts.name):'None'} ▾</button>${ts?'<button data-act="tunlink" title="Unlink from style">⛓</button>':''}</div>`:''}${colorRow2('Colour','ink',t.ink||'#1f1d1a',t.inkStyle)}<div class="row"><label>Size</label>${fld('','fs',defFs(t),'number','min="4"')}</div>
    <div class="row"><label>Font</label><div class="fld"><button data-fontpick class="fontbtn" style="width:100%;justify-content:space-between;font-family:${esc(fontStack(t.font||''))}">${esc(fontLabel(t.font))} ▾</button></div></div>
    <div class="row"><label>Weight</label><div class="fld"><select data-weight>${WEIGHTS.map(([w,n])=>`<option value="${w}" ${(weightOf(t)||400)===w?'selected':''}>${n}</option>`).join('')}</select></div></div>
    <div class="btnrow"><button data-act="bold" class="${t.bold?'on':''}"><b>B</b></button><button data-act="italic" class="${t.italic?'on':''}"><i>I</i></button><div class="sep"></div><button data-act="ta-left">≡⇤</button><button data-act="ta-center">≡</button><button data-act="ta-right">⇥≡</button>${t.type!=='text'?`<div class="sep"></div><button data-act="va-top" title="Top">⤒</button><button data-act="va-middle" title="Middle">↕</button><button data-act="va-bottom" title="Bottom">⤓</button>`:''}</div></div>`}
  if(its.some(i=>i.type==='image'))h+=`<div class="sec"><h5>Image</h5><div class="btnrow"><button data-act="fit">Toggle crop to fill</button></div><div class="empty" style="font-size:12px">Hold ${MOD==='⌘'?'⌘':'Ctrl'} and drag an edge or corner to crop. Hold it and drag the picture to slide it inside the crop.</div></div>`;
  h+=`<div class="sec"><h5>Arrange</h5><div class="btnrow"><button data-act="front" title="Bring to front">Front</button><button data-act="forward" title="Bring forward">↑</button><button data-act="backward" title="Send backward">↓</button><button data-act="back" title="Send to back">Back</button></div><div class="btnrow"><button data-act="dup">Duplicate</button><button data-act="del">Delete</button></div></div>`;
  return h}
$('#right').addEventListener('click',e=>{const sp=e.target.closest('[data-stylepick]');if(sp){colorStyleMenu(sp,sp.dataset.stylepick);return}const tp=e.target.closest('[data-tstylepick]');if(tp){textStyleMenu(tp);return}
  const b=e.target.closest('[data-act]');if(!b)return;const its=[...sel].map(byId).filter(Boolean);const a=b.dataset.act;if(a.startsWith('eyedrop-')){eyedrop(a.slice(8));return}snapshot();
  if(/^(cs|ts)-(new|del)/.test(a))styleAct(a);
  else if(a==='tunlink')its.forEach(i=>delete i.textStyle);
  else if(fxAct(a,its)){}
  else if(a.startsWith('bool-'))booleanOp(a.slice(5),its);
  else
  if(a==='trans-all'){file.slides.forEach(s=>s.trans=ctx.trans);toast('Transition applied to all slides')}
  else if(a.startsWith('clear-ov-')){const inst=iselValid();if(inst){const p=a.slice(9);const k=instKid(inst,isel.kid);const cur=k&&k[p];setOv(inst,isel.kid,p,cur&&cur!=='none'?'none':(p==='fill'?'#D9D9D9':'#1f1d1a'))}}
  else if(a==='isel-exit'){isel=null}
  else if(a.startsWith('clear-')){const k=a.slice(6);if(k==='bg'){ctx.bg='#ffffff'}else its.forEach(i=>{const cur=k==='stroke'&&i.stroke===undefined?(mode==='jam'?'#1f1d1a':'none'):i[k];if(k==='ink')return;unlink(i,k);i[k]=(cur&&cur!=='none')?'none':(k==='fill'?'#D9D9D9':'#1f1d1a')})}
  else if(a==='fit')its.forEach(i=>{if(i.type==='image')i.fit=i.fit==='cover'?undefined:'cover'});
  else doAct(a,its);
  dropSnapshotIfSame();lastRightKey='';save();render()});
function inspInput(e,commit){const inp=e.target;const k=inp.dataset.k;if(!k)return;const its=[...sel].map(byId).filter(Boolean);
  let v=inp.value;
  if(inp.dataset.hex){v=v.trim();if(!/^#?([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(v))return;if(v[0]!=='#')v='#'+v}
  if(commit)snapshot();
  if(/^(cs|ts)-/.test(k)){styleInput(k,v)}
  else if(k==='bg'){ctx.bg=v}
  else if(k==='notes'){ctx.notes=v}
  else if(k==='trans'){ctx.trans=v||undefined}
  else if(k==='preset'){if(v==='')return;const p=FRAME_PRESETS[+v];its.forEach(i=>{setBox(i,{x:i.x,y:i.y,w:p[1],h:p[2]});if(i.layout||i.instanceOf){setSizing(i,'w','fixed');setSizing(i,'h','fixed')}if(!i.name||i.name==='Frame')i.name=p[0]})}
  else if(k.startsWith('ov-')){const inst=iselValid();if(!inst)return;const p=k.slice(3);let val=v;if(p==='fs'){val=parseFloat(v);if(!(val>=1))return}setOv(inst,isel.kid,p,val)}
  else if(k==='swap'){its.forEach(i=>{if(i.instanceOf)swapInstance(i,v)});isel=null}
  else for(const it of its){
    if(fxInput(k,v,it,inp))continue;
    if(['fill','stroke','ink'].includes(k)&&inp.type==='color'&&typeof it[k]==='string')v=withAlpha(v,alphaOf(it[k]));
    if(['fill','stroke','ink','fs','font'].includes(k))unlink(it,k);
    if(['x','y','w','h'].includes(k)){const n=parseFloat(v);if(isNaN(n))continue;const b=bbox(it);if(k==='x')moveBy(it,n-b.x,0);else if(k==='y')moveBy(it,0,n-b.y);
      else if(it.type==='frame'&&mode==='design'){setBox(it,{...b,[k]:Math.max(1,n)});if((it.layout||it.instanceOf)&&sizing(it,k)==='hug')setSizing(it,k,'fixed')}
      else if(it.type!=='pen'){it[k]=Math.max(1,n);if(it.type==='text'&&k==='w')fitText(it)}}
    else if(k==='op'){const n=parseFloat(v);if(!isNaN(n))it.op=Math.max(0,Math.min(1,n/100))}
    else if(['r','sw','fs'].includes(k)){const n=parseFloat(v);if(!isNaN(n)){it[k]=Math.max(k==='fs'?4:0,n);if(k==='fs'&&it.type==='text')fitText(it)}}
    else if(k==='name')it.name=v;
    else if(k==='vname')it.vname=v.trim()||undefined;
    else if(k==='conH'||k==='conV'){const c=it.con={...(it.con||{})};c[k==='conH'?'h':'v']=v;if(c.h==='left'||!c.h)delete c.h;if(c.v==='top'||!c.v)delete c.v;if(!c.h&&!c.v)delete it.con}
    else if(k==='sizeW'||k==='sizeH')setSizing(it,k==='sizeW'?'w':'h',v);
    else if(k==='rot'){const n=parseFloat(v);if(!isNaN(n))it.rot=((n%360)+360)%360||undefined}
    else if(k==='points'||k==='sides'){const n=parseInt(v);if(n>=3)it[k]=Math.min(24,n)}
    else if(k==='stype'){if(ALLSHAPES.includes(it.type)&&ALLSHAPES.includes(v))it.type=v}
    else if((k==='lgap'||k==='lpad')&&it.layout){const n=parseFloat(v);if(!isNaN(n))it.layout[k==='lgap'?'gap':'pad']=Math.max(0,n)}
    else if(/^pad[TRBL]$/.test(k)&&it.layout){const n=parseFloat(v);if(!isNaN(n)){const P=padOf(it.layout);P['TRBL'.indexOf(k[3])>=0?'trbl'['TRBL'.indexOf(k[3])]:'t']=Math.max(0,n);it.layout.pad=P.t===P.r&&P.r===P.b&&P.b===P.l?P.t:[P.t,P.r,P.b,P.l]}}
    else if(k==='font'){it.font=v||undefined;if(it.type==='text')fitText(it)}
    else if(k==='fill'){if('fill' in it||['frame','table','code',...ALLSHAPES].includes(it.type))it.fill=v}
    else if(k==='stroke'){if(['frame','pen','connector','table','vector',...ALLSHAPES].includes(it.type))it.stroke=v}
    else if(k==='ink')it.ink=v;
  }
  if(commit){dropSnapshotIfSame();save()}
  render()}
$('#right').addEventListener('input',e=>{if(e.target.dataset.k==='notes'){ctx.notes=e.target.value;save();return}if(e.target.type==='color'||e.target.tagName==='SELECT'){inspInput(e,false)}});
$('#right').addEventListener('change',e=>{inspInput(e,true);lastRightKey='';if(e.target.type!=='color'){e.target.blur()}render()});
$('#right').addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter')e.target.blur();if(e.key==='ArrowUp'||e.key==='ArrowDown'){}});
$('#right').addEventListener('focusout',()=>setTimeout(()=>{lastRightKey='';render()},0));

/* ---------- item ops ---------- */
function delSel(){if(!sel.size)return;const lockedN=[...sel].filter(id=>byId(id)?.locked).length;if(lockedN)toast(lockedN+' locked item'+(lockedN>1?'s':'')+' kept. Unlock to delete.');const ids=new Set([...sel].filter(id=>!byId(id)?.locked));ctx.items=ctx.items.filter(i=>!ids.has(i.id)&&!(i.type==='connector'&&((i.from.id&&ids.has(i.from.id))||(i.to.id&&ids.has(i.to.id)))));sel.clear()}
function copyItems(its,dx,dy){const map={};const out=[];const gmap={};const regroup=n=>{if(n.g){n.g=gmap[n.g]||(gmap[n.g]=uid())}delete n.locked;return n};
  for(const i of its)if(i.type!=='connector'){const n=regroup(clone(i));n.id=uid();map[i.id]=n.id;n.x+=dx;n.y+=dy;out.push(n)}
  for(const n of out){for(const k of['parent','maskBy'])if(n[k]){if(map[n[k]])n[k]=map[n[k]];else delete n[k]}if(n.kids)n.kids=n.kids.map(id=>map[id]).filter(Boolean)}
  for(const i of its)if(i.type==='connector'){const n=clone(i);n.id=uid();for(const k of['from','to']){if(n[k].id){if(map[n[k].id])n[k].id=map[n[k].id];else{const c=center(i[k]);n[k]={x:c.x+dx,y:c.y+dy}}}else{n[k].x+=dx;n[k].y+=dy}}out.push(n)}
  return out}
function withFrameKids(its){const out=[...its];const ids=new Set(its.map(i=>i.id));for(const i of its)if(i.type==='frame')for(const c of childrenOf(i))if(!ids.has(c.id)){ids.add(c.id);out.push(c)}
  // keep original stacking order
  return ctx.items.filter(i=>ids.has(i.id))}
function dupInPlace(dx=0,dy=0){const src=withFrameKids([...sel].map(byId).filter(Boolean));const n=copyItems(src.filter(i=>i.type!=='connector').concat(src.filter(i=>i.type==='connector')),dx,dy);const ordered=src.filter(i=>i.type!=='connector').concat(src.filter(i=>i.type==='connector'));ctx.items.push(...n);sel=new Set(n.filter((_,k)=>sel.has(ordered[k].id)).map(i=>i.id))}
function dupSel(){const its=withFrameKids([...sel].map(byId).filter(Boolean));const fr=its.filter(i=>i.type==='frame');dupInPlace(fr.length?union(fr).w+80:24,fr.length?0:24)}
function measureText(it){const d=document.createElement('div');d.className='txt plain';d.style.cssText=`position:absolute;visibility:hidden;width:${it.w}px;font-size:${defFs(it)}px;${fontCSS(it)}${it.italic?'font-style:italic;':''}${typoCSS(it)}height:auto`;if((it.runs&&it.runs.length)||(+it.ps>0&&String(it.text||'').includes('\n'))||(Array.isArray(it.lines)&&it.lines.some(Boolean)))d.innerHTML=paraHTML(it)+'​';else d.textContent=(it.text||' ')+'​';document.body.appendChild(d);const h=d.scrollHeight;d.remove();return h}
function fitText(it){if(it.autosize==='none'&&it.h>0)return;const cy=it.y+(it.h||0)/2;it.h=Math.max(measureText(it),defFs(it)*1.3);if(it.rot)it.y=cy-it.h/2}

/* ---------- text editing ---------- */
let editing=null;
let editCell=null;
function startEdit(it,at){if(it&&it.locked){toast('Unlock it to edit');return}
  if(it&&it.type==='link'){openLink(it);return}
  if(it&&it.type==='video'){toggleVideo(it);return}
  if(!it||['pen','image','frame','emoji'].includes(it.type)){if(it&&it.type==='frame'){ask(mode==='jam'?'Section name':'Frame name',it.name||(mode==='jam'?'Section':'Frame')).then(n=>{if(n!=null){snapshot();it.name=n;save();render()}})}return}
  editing=it;snapshot();
  sel=new Set([it.id]);
  if(it.type==='table'){editCell=(at&&cellAt(it,at))||{r:0,c:0};editor.value=it.cells[editCell.r][editCell.c].text||''}else{editCell=null;editor.value=it.text||''}
  placeEditor();editor.style.display='block';render();
  editor.focus();
  setTimeout(()=>{editor.focus();editor.setSelectionRange(editor.value.length,editor.value.length)},0);
}
function placeEditor(){if(!editing)return;const it=editing;const z=view.z;
  if(it.type==='table'&&editCell){const b=cellBox(it,editCell.r,editCell.c);const p=toS(b.x,b.y);const fs=(it.fs||14)*z;Object.assign(editor.style,{left:p.x+'px',top:p.y+'px',width:b.w*z+'px',height:b.h*z+'px',fontSize:fs+'px',padding:`${Math.max(0,(b.h*z-fs*1.3)/2)}px ${8*z}px`,textAlign:'left',background:'#fff',fontWeight:editCell.r===0&&it.header!==false?'700':'400',fontStyle:'normal',fontFamily:'',color:it.ink||'#1f1d1a'});return}
  if(it.type==='code'){const p=toS(it.x+14,it.y+34);const fs=(it.fs||14)*z;Object.assign(editor.style,{left:p.x+'px',top:p.y+'px',width:(it.w-28)*z+'px',height:Math.max(20,(it.h-44)*z)+'px',fontSize:fs+'px',padding:'0',textAlign:'left',background:'#1f2230',color:'#e6e8f2',fontFamily:'ui-monospace,Menlo,Consolas,monospace',fontWeight:'400',fontStyle:'normal',lineHeight:'1.5'});return}
  editor.style.lineHeight='';
  if(it.type==='connector'){const [p,q]=connEnds(it);const m=toS((p.x+q.x)/2,(p.y+q.y)/2);Object.assign(editor.style,{left:m.x-90+'px',top:m.y-16+'px',width:'180px',height:'32px',fontSize:'14px',textAlign:'center',padding:'4px',background:'#fff',fontWeight:'400',fontStyle:'normal',fontFamily:''});return}
  let b=bbox(it);if(it.type==='diamond'||it.type==='ellipse')b=inscribed({...it,...b});const p=toS(b.x,b.y);const fs=defFs(it)*z;
  const pad=it.type==='sticky'?14*z:it.type==='text'?0:(it.type==='ellipse'||it.type==='diamond')?0:10*z;
  const ta=it.align||((it.type==='sticky'||it.type==='text')?'left':'center');
  Object.assign(editor.style,{left:p.x+'px',top:p.y+'px',width:Math.max(b.w*z,40)+'px',height:Math.max(b.h*z,fs*1.4)+'px',fontSize:fs+'px',fontWeight:String(weightOf(it)||400),fontStyle:it.italic?'italic':'normal',fontFamily:it.font?fontStack(it.font):'',lineHeight:it.lh==='normal'?'normal':+it.lh>0?(it.lh*z)+'px':+it.lhp>0?String(+it.lhp<=4?+it.lhp:+it.lhp/100):'',letterSpacing:it.ls?(it.ls*z)+'px':'',textTransform:{upper:'uppercase',lower:'lowercase',title:'capitalize'}[it.case]||'',padding:pad+'px',textAlign:ta,background:it.type==='sticky'?it.fill:(it.fill&&it.fill!=='none'?it.fill:'rgba(255,255,255,.9)'),color:it.ink||'#1f1d1a'});
  if(!['sticky','text'].includes(it.type)&&(!it.valign||it.valign==='middle')){const lines=editor.value.split('\n').length;editor.style.paddingTop=Math.max(pad,(b.h*z-lines*fs*1.3)/2)+'px'}
}
function startOvEdit(inst,kid){const k=instKid(inst,kid);if(!k||k.text==null)return;endEdit();snapshot();editing={...clone(k),id:'_ov',_ov:{inst:inst.id,kid}};editCell=null;editor.value=k.text||'';placeEditor();editor.style.display='block';render();editor.focus();setTimeout(()=>{editor.focus();editor.setSelectionRange(editor.value.length,editor.value.length)},0)}
editor.addEventListener('input',()=>{if(!editing)return;
  if(editing._ov){const inst=byId(editing._ov.inst);if(!inst)return;setOv(inst,editing._ov.kid,'text',editor.value);applyLayouts();const k=instKid(inst,editing._ov.kid);if(k)Object.assign(editing,{x:k.x,y:k.y,w:k.w,h:k.h});placeEditor();render();save();return}if(editing.type==='table'&&editCell){const cell=editing.cells[editCell.r][editCell.c];cell.text=editor.value;delete cell.runs;render();save();return}editing.text=editor.value;delete editing.runs;if(editing.type==='code'){const n=editor.value.split('\n').length;editing.h=Math.max(editing.h,n*(editing.fs||14)*1.5+52)}if(editing.type==='text')fitText(editing);placeEditor();render();save()});
function endEdit(){if(!editing)return;const it=editing;editing=null;editor.style.display='none';editor.blur();
  if(it.type==='text'&&!String(it.text||'').trim()){ctx.items=ctx.items.filter(i=>i!==it);sel.delete(it.id)}
  dropSnapshotIfSame();save();render()}
editor.addEventListener('blur',()=>setTimeout(()=>{if(document.activeElement!==editor)endEdit()},0));
editor.addEventListener('keydown',e=>{e.stopPropagation();if(editing&&editing.type==='code'&&e.key==='Tab'){e.preventDefault();const s0=editor.selectionStart;editor.setRangeText('  ',s0,editor.selectionEnd,'end');editor.dispatchEvent(new Event('input'));return}
  if(editing&&editing.type==='table'&&editCell&&(e.key==='Tab'||(e.key==='Enter'&&!e.shiftKey))){e.preventDefault();const it=editing;let {r,c}=editCell;if(e.key==='Tab'){c+=e.shiftKey?-1:1;if(c>=it.cols){c=0;r++}if(c<0){c=it.cols-1;r--}}else r++;if(r>=it.rows){it.rows++;tableDims(it)}if(r<0)r=0;editCell={r,c};editor.value=it.cells[r][c].text||'';placeEditor();render();return}if(e.key==='Escape'||(e.key==='Enter'&&(e.metaKey||e.ctrlKey))){e.preventDefault();endEdit()}});

/* ---------- toolbar ---------- */
function buildTools(){$('#tools').innerHTML=MODE_TOOLS[mode].map(t=>t==='|'?'<div class="sep"></div>':`<button data-tool="${t}" title="${TOOLS[t][0]}" class="${t==='hand'?'hide-sm':''}"><svg viewBox="0 0 24 24">${TOOLS[t][1]}</svg></button>`).join('');setTool(tool)}
$('#tools').addEventListener('click',e=>{const b=e.target.closest('[data-tool]');if(!b)return;endEdit();if(b.dataset.tool==='image'){$('#imgIn').click();return}if(b.dataset.tool==='video'){$('#vidIn').click();return}setTool(b.dataset.tool)});
function setTool(t){if(!MODE_TOOLS[mode].includes(t))t='select';if(pdraw&&t!=='path')finishPen(false);if(t!=='select'&&vedit)vedit=null;tool=t;document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===t));stage.style.cursor=t==='hand'?'grab':t==='select'?'default':'crosshair'}

/* ---------- eraser, links, groups, lock ---------- */
function eraseAt(x,y){for(const el of document.elementsFromPoint(x,y)){const g=el.closest&&el.closest('#world [data-id]');if(!g)continue;const it=byId(g.dataset.id);if(it&&(it.type==='pen'||(it.type==='vector'&&!(it.paths||[]).length))&&!it.locked){ctx.items=ctx.items.filter(i=>i!==it);sel.delete(it.id);act&&(act.hit=true);render()}}}
function addLink(u,at){const url=safeUrl(u);if(url==='about:blank'){toast('That doesn’t look like a web link');return}snapshot();const it={id:uid(),type:'link',url,title:'',x:at.x-170,y:at.y-46,w:340,h:92};ctx.items.push(it);sel=new Set([it.id]);save();render()}
function openLink(it){const u=safeUrl(it.url);if(u!=='about:blank')window.open(u,'_blank','noopener')}
function expandGroups(set){const gs=new Set();for(const id of set){const it=byId(id);if(it&&it.g)gs.add(it.g)}if(!gs.size)return set;const out=new Set(set);for(const it of ctx.items)if(it.g&&gs.has(it.g))out.add(it.id);return out}
function groupSel(){const its=[...sel].map(byId).filter(Boolean);if(its.length<2)return;const g=uid();its.forEach(i=>i.g=g);toast('Grouped')}
function ungroupSel(){[...sel].map(byId).filter(Boolean).forEach(i=>delete i.g);toast('Ungrouped')}
function toggleLock(){const its=[...sel].map(byId).filter(Boolean);if(!its.length)return;const lock=!its.every(i=>i.locked);its.forEach(i=>{if(lock)i.locked=true;else delete i.locked});toast(lock?'Locked':'Unlocked')}

/* ---------- snapping ---------- */
function snapTargets(exclude){const xs=[],ys=[];for(const i of ctx.items){if(exclude.has(i.id)||i.type==='connector')continue;const b=bbox(i);xs.push(b.x,b.x+b.w/2,b.x+b.w);ys.push(b.y,b.y+b.h/2,b.y+b.h)}
  if(mode==='present'){xs.push(0,SLIDE.w/2,SLIDE.w);ys.push(0,SLIDE.h/2,SLIDE.h)}for(const g of guidesOf()){if(g.x!=null)xs.push(g.x);else if(g.y!=null)ys.push(g.y)}return{xs,ys}}
function snap1(vals,targets){const tol=6/view.z;let best=null;for(const v of vals)for(const t of targets){const d=t-v;if(Math.abs(d)<=tol&&(!best||Math.abs(d)<Math.abs(best.d)))best={d,t}}return best}

/* ---------- cropping (Ctrl/⌘-drag) ----------
   With one image selected, Ctrl/⌘-drag an edge or corner to crop it, or its middle to slide the picture inside the crop.
   The picture never scales: only the box and `crop` change. Everything here works in the image's own space
   (rotation and flips undone around its centre), so a drag follows the pointer however the image is turned. */
const natSizes=new Map();
function cropTarget(){if(sel.size!==1||tool!=='select'||editing)return null;const it=byId([...sel][0]);return it&&it.type==='image'&&!it.locked&&!it.hidden&&it.src?it:null}
function boxFrame(it){const a=(+it.rot||0)*Math.PI/180;return{cx:it.x+it.w/2,cy:it.y+it.h/2,c:Math.cos(a),s:Math.sin(a),fx:it.flipX?-1:1,fy:it.flipY?-1:1}}
function toLocal(f,p){const dx=p.x-f.cx,dy=p.y-f.cy;return{x:f.cx+(dx*f.c+dy*f.s)*f.fx,y:f.cy+(dy*f.c-dx*f.s)*f.fy}}
function fromLocal(f,p){const dx=(p.x-f.cx)*f.fx,dy=(p.y-f.cy)*f.fy;return{x:f.cx+dx*f.c-dy*f.s,y:f.cy+dx*f.s+dy*f.c}}
// which edges of the image are under the pointer: 'n', 'se', … ('' = the middle, null = outside)
function cropHit(it,w){const p=toLocal(boxFrame(it),w),out=8/view.z,ix=Math.min(out,it.w/4),iy=Math.min(out,it.h/4);
  const l=p.x-it.x,r=it.x+it.w-p.x,t=p.y-it.y,b=it.y+it.h-p.y;if(Math.min(l,r,t,b)<-out)return null;
  return(t<=iy?'n':b<=iy?'s':'')+(l<=ix?'w':r<=ix?'e':'')}
const flipHandle=(it,h)=>[...h].map(k=>it.flipX&&k==='e'?'w':it.flipX&&k==='w'?'e':it.flipY&&k==='n'?'s':it.flipY&&k==='s'?'n':k).join('');
function cropCursor(it,h){if(!h)return'grab';const v={x:(h.includes('e')?1:h.includes('w')?-1:0)*(it.flipX?-1:1),y:(h.includes('s')?1:h.includes('n')?-1:0)*(it.flipY?-1:1)};
  const a=Math.atan2(v.y,v.x)*180/Math.PI+(+it.rot||0);return['ew','nwse','ns','nesw'][((Math.round(a/45)%4)+4)%4]+'-resize'}
// where the whole picture sits, in the image's own space; n = the picture's pixel size (only 'cover' and 'contain' need it)
const needsNat=it=>!it.crop&&(it.fit==='cover'||it.fit==='contain');
function picRect(it,n){const c=it.crop;if(c){const W=it.w/Math.max(1e-4,+c.w||1),H=it.h/Math.max(1e-4,+c.h||1);return{x:it.x-(+c.x||0)*W,y:it.y-(+c.y||0)*H,w:W,h:H}}
  if(needsNat(it)&&n&&n.w&&n.h){const k=Math[it.fit==='cover'?'max':'min'](it.w/n.w,it.h/n.h),W=n.w*k,H=n.h*k;return{x:it.x+(it.w-W)/2,y:it.y+(it.h-H)/2,w:W,h:H}}
  return{x:it.x,y:it.y,w:it.w,h:it.h}}
// show the part `b` of the picture `pic`, both in the space of frame f
function setCrop(it,f,pic,b){const c=fromLocal(f,{x:b.x+b.w/2,y:b.y+b.h/2});it.x=c.x-b.w/2;it.y=c.y-b.h/2;it.w=b.w;it.h=b.h;
  const cr={x:(b.x-pic.x)/pic.w,y:(b.y-pic.y)/pic.h,w:b.w/pic.w,h:b.h/pic.h};
  if(Math.abs(cr.x)<1e-6&&Math.abs(cr.y)<1e-6&&Math.abs(cr.w-1)<1e-6&&Math.abs(cr.h-1)<1e-6)delete it.crop;else it.crop=cr}
function resetCrop(it){const pic=picRect(it);setCrop(it,boxFrame(it),pic,pic)}
function cropDown(e,w){const it=cropTarget();if(!it)return false;const hd=e.target.dataset&&e.target.dataset.handle;
  let h=cropHit(it,w);if(hd&&!h)h=it.rot?null:flipHandle(it,hd);if(h==null||(!h&&hitItem(e)!==it))return false;
  const f=boxFrame(it),a=act={kind:'crop',h,it,f,start:{x:it.x,y:it.y,w:it.w,h:it.h},p0:toLocal(f,w),w0:w,pic:null,snap:snapOf(),moved:false,ctx};
  const n=needsNat(it)?natSizes.get(it.src):{};if(n)a.pic=picRect(it,n);
  else naturalSize(it).then(n=>{natSizes.set(it.src,n);if(ctx!==a.ctx||byId(it.id)!==it||a.off)return;a.pic=picRect(it,n);if(a.last){cropMove(a.last,a);if(a.done){guides=[];if(a.moved)save();render()}}}).catch(()=>toast('Could not read that image'));
  stage.style.cursor=h?cropCursor(it,h):'grabbing';return true}
function cropMove(e,a){const w=toW(e.clientX,e.clientY);
  if(!a.moved&&!a.last&&Math.hypot(w.x-a.w0.x,w.y-a.w0.y)*view.z<3)return;
  a.last={clientX:e.clientX,clientY:e.clientY,altKey:e.altKey};
  if(!a.pic)return;
  const {it,f,h,start:s,pic}=a;guides=[];
  if(!a.moved){a.moved=true;H().h.push(a.snap);H().f=[];updUndo();
    if(mode==='design')for(const [ax,ks] of [['w','ew'],['h','ns']])if([...ks].some(k=>h.includes(k))&&sizing(it,ax)==='fill')setSizing(it,ax,'fixed')}
  const p=toLocal(f,w),dx=p.x-a.p0.x,dy=p.y-a.p0.y,cl=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
  if(!h){ // slide the picture, keeping the box filled
    const x=cl(pic.x+dx,Math.min(s.x,s.x+s.w-pic.w),Math.max(s.x,s.x+s.w-pic.w)),y=cl(pic.y+dy,Math.min(s.y,s.y+s.h-pic.h),Math.max(s.y,s.y+s.h-pic.h));
    setCrop(it,f,{...pic,x,y},s);render();return}
  const alt=e.altKey,t=mode!=='jam'&&!it.rot&&!alt?a.targets||(a.targets=snapTargets(new Set([it.id]))):null;
  // one axis: move an edge by d, never past the picture's own edge or the opposite side
  const axis=(x,w0,px,pw,d,lo,ts,g,c,fl)=>{const min=Math.min(w0,mode==='jam'?20:2);let a0=x,a1=x+w0;const L=Math.min(px,a0),R=Math.max(px+pw,a1);let v=(lo?a0:a1)+d;
    if(mode!=='jam'&&!it.rot){let wv=Math.round(c+(v-c)*fl);const sn=ts&&snap1([wv],ts);if(sn)wv=sn.t;v=c+(wv-c)*fl;if(sn&&v>=L&&v<=R)guides.push({[g]:sn.t})}
    if(alt){const D=cl(lo?a0-v:v-a1,(min-w0)/2,Math.min(a0-L,R-a1));return[a0-D,w0+2*D]}
    if(lo)a0=cl(v,L,a1-min);else a1=cl(v,a0+min,R);return[a0,a1-a0]};
  const b={...s};
  if(/[ew]/.test(h))[b.x,b.w]=axis(s.x,s.w,pic.x,pic.w,dx,h.includes('w'),t&&t.xs,'x',f.cx,f.fx);
  if(/[ns]/.test(h))[b.y,b.h]=axis(s.y,s.h,pic.y,pic.h,dy,h.includes('n'),t&&t.ys,'y',f.cy,f.fy);
  setCrop(it,f,pic,b);render()}
// while cropping, the hidden part of the picture shows faintly around the box. One lasting <image>, so it doesn't flicker.
let ghostImg=null;
function drawCropGhost(){const g=$('#cropGhost'),it=act&&act.kind==='crop'&&act.pic?act.it:null;
  if(!it){if(ghostImg){g.innerHTML='';ghostImg=null}return}
  if(!ghostImg){g.innerHTML='<g><image preserveAspectRatio="none" opacity=".35"/><rect fill="none" stroke="#3b6df0" vector-effect="non-scaling-stroke" stroke-dasharray="4 3"/></g>';ghostImg=g.firstChild}
  const r=picRect(it,natSizes.get(it.src)),f=boxFrame(it),href=srcOf(it.src,Math.max(r.w,r.h)*view.z*(devicePixelRatio||1));
  g.setAttribute('transform',`translate(${view.x},${view.y}) scale(${view.z})`);
  ghostImg.setAttribute('transform',`rotate(${+it.rot||0} ${f.cx} ${f.cy}) translate(${f.cx} ${f.cy}) scale(${f.fx} ${f.fy}) translate(${-f.cx} ${-f.cy})`);
  for(const el of ghostImg.children)for(const [k,v] of [['x',r.x],['y',r.y],['width',r.w],['height',r.h]])el.setAttribute(k,v);
  const im=ghostImg.firstChild;if(href&&im.getAttribute('href')!==href)im.setAttribute('href',href)}

/* ---------- pointer handling ---------- */
const ptrs=new Map();let act=null,marq=null,draft=null,pinch=null,space=false,lastTap={t:0,id:null};
function hitItem(e){let t=e.target;if(t&&(!t.isConnected||t===stage)&&e.clientX!=null)t=document.elementFromPoint(e.clientX,e.clientY)||t;e={target:t};const g=t.closest&&t.closest('#world [data-id]');if(g)return byId(g.dataset.id);const fl=e.target.dataset&&e.target.dataset.flabel;return fl?byId(fl):null}
function itemAtWorld(w,exclude){for(const it of [...order(ctx.items)].reverse()){if(it.type==='connector'||it.type==='pen'||it.id===exclude)continue;const b=bbox(it);if(w.x>=b.x&&w.x<=b.x+b.w&&w.y>=b.y&&w.y<=b.y+b.h)return it}return null}
stage.addEventListener('pointerdown',e=>{
  if(editing)endEdit();
  $('#menu').classList.remove('show');
  if(document.activeElement&&document.activeElement!==document.body&&document.activeElement.blur)document.activeElement.blur();
  stage.setPointerCapture(e.pointerId);stopZoom();
  ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(ptrs.size===2){
    if(act)act.off=true;
    if(act&&act.snap&&act.moved){ctx.items=fromSnap(act.snap);H().h.pop();updUndo()}
    act=null;marq=null;draft=null;guides=[];
    const [a,b]=[...ptrs.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),cx:(a.x+b.x)/2,cy:(a.y+b.y)/2,view:{...view}};render();return}
  if(ptrs.size>2)return;
  const w=toW(e.clientX,e.clientY);
  const isTouch=e.pointerType==='touch';
  clearTimeout(lpT);if(isTouch&&tool==='select'&&ptrs.size===1&&e.button!==2){const sx=e.clientX,sy=e.clientY,pid=e.pointerId,tg=e.target;lpT=setTimeout(()=>{const p=ptrs.get(pid);if(!p||ptrs.size!==1||Math.hypot(p.x-sx,p.y-sy)>10||(act&&act.moved)||pinch)return;act=null;marq=null;ptrs.delete(pid);lpAt=Date.now();openCanvasMenu(sx,sy,{target:tg})},550)}
  if(e.button===1||space||tool==='hand'){act={kind:'pan',sx:e.clientX,sy:e.clientY,v:{...view}};stage.classList.add('panning');return}
  if(e.button===2)return;
  if(guideDown(e))return;
  if(tool==='path'){penDown(e,w);return}
  if(vedit&&tool==='select'&&veditDown(e,w))return;
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&cropDown(e,w)){drawOverlay();return}
  const hd=e.target.dataset&&e.target.dataset.handle;
  if(hd&&sel.size>1){scaleDown(hd,w);return}
  if(hd){const it=byId([...sel][0]);act={kind:'resize',h:hd,it,start:{...bbox(it)},tree:mode==='design'&&it.type==='frame'&&!it.instanceOf?kidTree(it):null,fs0:defFs(it),tcol:it.colW&&it.colW.slice(),trow:it.rowH&&it.rowH.slice(),snap:snapOf(),moved:false};return}
  {const pl=e.target.closest&&e.target.closest('[data-plink]');const it=pl&&byId(pl.dataset.plink);if(it){act={kind:'plink',it,w,hover:null};drawOverlay();return}}
  const endH=e.target.dataset&&e.target.dataset.end;
  if(endH){const c=byId(e.target.dataset.cid);snapshot();act={kind:'connEnd',c,end:endH};return}
  if(tool==='select'){
    let it=hitItem(e);if(it&&mode==='jam'&&it.type==='frame'&&!(e.target.dataset&&e.target.dataset.flabel)&&!sel.has(it.id))it=null;
    if(it){
      const now=Date.now();
      if(lastTap.id===it.id&&now-lastTap.t<350&&isTouch){lastTap={t:0,id:null};startEdit(it);return}
      lastTap={t:now,id:it.id};
      if(isel&&isel.inst===it.id){const k=instKidAt(it,w);if(k)isel.kid=k.id}
      const grp=expandGroups(new Set([it.id]));
      if(e.shiftKey||e.metaKey||e.ctrlKey){if(sel.has(it.id))grp.forEach(id=>sel.delete(id));else grp.forEach(id=>sel.add(id))}else if(!sel.has(it.id))sel=grp;
      if(e.altKey){snapshot();dupInPlace()}
      const moving=withFrameKids([...sel].map(byId).filter(i=>i&&!i.locked)).filter(i=>!i.locked);
      const ex=new Set(moving.map(i=>i.id));
      act={kind:'move',w0:w,orig:moving.map(i=>[i.id,clone(i)]),bb:union(moving.filter(i=>i.type!=='connector'))||{x:0,y:0,w:0,h:0},targets:mode!=='jam'?snapTargets(ex):null,snap:snapOf(),moved:false};render();return}
    lastTap={t:0,id:null};
    if(isTouch){const tapSel=new Set(sel);act={kind:'pan',sx:e.clientX,sy:e.clientY,v:{...view},tap:true,clearSel:!e.shiftKey};return}
    if(!e.shiftKey)sel.clear();marq={x0:w.x,y0:w.y,x1:w.x,y1:w.y};act={kind:'marq',base:new Set(sel)};render();return}
  if(tool==='pen'){draft={type:'pen',pts:[w.x,w.y],stroke:mode==='jam'?lastInk:autoInk(),sw:mode==='present'?6:3};act={kind:'pen'};render();return}
  if(tool==='highlighter'){draft={type:'pen',hl:true,pts:[w.x,w.y],stroke:lastHl,sw:22};act={kind:'pen'};render();return}
  if(tool==='washi'){draft={type:'pen',washi:true,pts:[w.x,w.y,w.x,w.y],stroke:lastWashi,sw:30};act={kind:'washi'};render();return}
  if(tool==='table'){snapshot();const t={id:uid(),type:'table',x:w.x,y:w.y,rows:3,cols:3,colW:[160,160,160],rowH:[44,44,44],cells:[[{text:'Column 1'},{text:'Column 2'},{text:'Column 3'}]],fill:'#fff'};tableDims(t);t.cells[0].forEach(c=>c.fill='#EFEDE8');t.x-=t.w/2;t.y-=t.h/2;ctx.items.push(t);sel=new Set([t.id]);setTool('select');save();render();return}
  if(tool==='eraser'){snapshot();act={kind:'erase',hit:false};eraseAt(e.clientX,e.clientY);return}
  if(tool==='link'){draft=null;setTool('select');ask('Paste a link (web address)','https://').then(u=>{if(u&&u.trim()&&u.trim()!=='https://')addLink(u.trim(),w)});return}
  if(tool==='connector'){const it=itemAtWorld(w);const useIt=it&&it.type!=='frame'?it:null;draft={type:'connector',from:useIt?{id:useIt.id}:{x:w.x,y:w.y},p:useIt?center({id:useIt.id}):w,q:w,hover:null};act={kind:'conn'};render();return}
  draft={type:tool,x:w.x,y:w.y,w:0,h:0,x0:w.x,y0:w.y};act={kind:'create'};render();
});
stage.addEventListener('pointermove',e=>{
  if(!ptrs.has(e.pointerId)){if(mode!=='jam'&&ctx){const al=e.altKey,mid=al&&sel.size?((hitItem(e)||{}).id||null):null;if(al!==altDown||mid!==measureId){altDown=al;measureId=mid;drawOverlay()}}if(pdraw&&tool==='path'){let w=toW(e.clientX,e.clientY);const N=pdraw.nodes;if(e.shiftKey&&N.length)w=snap45(N[N.length-1],w);pdraw.hover=w;drawOverlay()}hoverCursor(e);return}
  ptrs.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pinch&&ptrs.size>=2){const [a,b]=[...ptrs.values()];const d=Math.hypot(a.x-b.x,a.y-b.y),cx=(a.x+b.x)/2,cy=(a.y+b.y)/2;
    const z=clampZ(pinch.view.z*d/pinch.d);const wx=(pinch.cx-pinch.view.x)/pinch.view.z,wy=(pinch.cy-pinch.view.y)/pinch.view.z;
    view={x:cx-wx*z,y:cy-wy*z,z};renderView();placeEditor();return}
  if(!act)return;
  const w=toW(e.clientX,e.clientY);
  switch(act.kind){
    case'pan':{const dx=e.clientX-act.sx,dy=e.clientY-act.sy;if(Math.abs(dx)+Math.abs(dy)>4)act.tap=false;view={...view,x:act.v.x+dx,y:act.v.y+dy};renderView();placeEditor();break}
    case'move':{let dx=w.x-act.w0.x,dy=w.y-act.w0.y;if(!act.moved&&Math.hypot(dx,dy)*view.z<3)break;if(!act.moved){act.moved=true;H().h.push(act.snap);H().f=[];updUndo()}
      guides=[];
      if(act.targets&&!e.altKey){const b=act.bb;const sx=snap1([b.x+dx,b.x+b.w/2+dx,b.x+b.w+dx],act.targets.xs);if(sx){dx+=sx.d;guides.push({x:sx.t})}const sy=snap1([b.y+dy,b.y+b.h/2+dy,b.y+b.h+dy],act.targets.ys);if(sy){dy+=sy.d;guides.push({y:sy.t})}}
      if(mode!=='jam'){dx=Math.round(dx);dy=Math.round(dy)}
      for(const [id,o] of act.orig){const it=byId(id);if(!it)continue;if(it.type==='connector'){for(const k of['from','to'])if(!o[k].id){it[k]={x:o[k].x+dx,y:o[k].y+dy}}}else{it.x=o.x+dx;it.y=o.y+dy}}render();break}
    case'resize':{const s=act.start,it=act.it;if(!act.moved){act.moved=true;H().h.push(act.snap);H().f=[];updUndo()}
      let x0=s.x,y0=s.y,x1=s.x+s.w,y1=s.y+s.h;const h=act.h;guides=[];
      let wx=mode==='jam'?w.x:Math.round(w.x),wy=mode==='jam'?w.y:Math.round(w.y);
      if(mode!=='jam'&&!e.altKey){const t=act.targets||(act.targets=snapTargets(new Set([it.id])));const sx=snap1([wx],t.xs);if(sx){wx+=sx.d;guides.push({x:sx.t})}const sy=snap1([wy],t.ys);if(sy){wy+=sy.d;guides.push({y:sy.t})}}
      if(h.includes('w'))x0=wx;if(h.includes('e'))x1=wx;if(h.includes('n'))y0=wy;if(h.includes('s'))y1=wy;
      const keep=((it.type==='image'&&mode==='jam')||it.type==='video')!==!!e.shiftKey;
      if(keep&&h.length===2){const r=s.w/s.h;const nw=Math.abs(x1-x0);const nh=nw/r;if(h.includes('n'))y0=y1-nh;else y1=y0+nh}
      const min=mode==='jam'?20:2;it.x=Math.min(x0,x1);it.y=Math.min(y0,y1);it.w=Math.max(min,Math.abs(x1-x0));it.h=Math.max(min,Math.abs(y1-y0));
      if(it.type==='table'){it.colW=act.tcol.map(v=>Math.max(30,v*it.w/s.w));it.rowH=act.trow.map(v=>Math.max(24,v*it.h/s.h));tableDims(it)}
      if(it.type==='emoji'){const z2=Math.max(it.w,it.h);it.w=it.h=it.size=z2}
      if(it.type==='text'){if(h.length===2&&mode!=='jam'){it.fs=Math.max(4,Math.round(act.fs0*it.w/s.w))}fitText(it)}
      if(mode==='design'){
        // dragging a Hug side makes that side Fixed, like Figma
        if(it.layout||it.instanceOf){if((h.includes('e')||h.includes('w'))&&sizing(it,'w')==='hug')setSizing(it,'w','fixed');if((h.includes('n')||h.includes('s'))&&sizing(it,'h')==='hug')setSizing(it,'h','fixed')}
        // layers follow their constraints; Ctrl/⌘ resizes the frame alone
        if(act.tree){const nb={x:it.x,y:it.y,w:it.w,h:it.h};if(e.ctrlKey||e.metaKey){placeTree(it,s,s,act.tree);Object.assign(it,nb)}else placeTree(it,s,nb,act.tree)}
        applyLayouts()}
      render();break}
    case'scale':scaleMove(e,act,w);break;
    case'crop':cropMove(e,act);break;
    case'plink':{act.w=w;const f=protoFrameAt(w);act.hover=f&&f!==act.it&&f!==topFrameOf(act.it)?f.id:null;drawOverlay();break}
    case'connEnd':{const t=itemAtWorld(w);act.c[act.end]=t&&t.type!=='frame'?{id:t.id}:{x:w.x,y:w.y};if(t&&act.c[act.end==='from'?'to':'from'].id===t.id)act.c[act.end]={x:w.x,y:w.y};render();break}
    case'marq':{marq.x1=w.x;marq.y1=w.y;const r={x:Math.min(marq.x0,marq.x1),y:Math.min(marq.y0,marq.y1),x2:Math.max(marq.x0,marq.x1),y2:Math.max(marq.y0,marq.y1)};
      sel=new Set(act.base);for(const it of ctx.items){if(it.hidden)continue;const b=bbox(it);if(it.type==='frame'){if(b.x>=r.x&&b.y>=r.y&&b.x+b.w<=r.x2&&b.y+b.h<=r.y2)sel.add(it.id);continue}if(!it.locked&&b.x<r.x2&&b.x+b.w>r.x&&b.y<r.y2&&b.y+b.h>r.y)sel.add(it.id)}sel=expandGroups(sel);render();break}
    case'guide':guideMove(e,w);break;
    case'pnode':case'pclose':{const n=act.kind==='pnode'?act.n:pdraw&&pdraw.nodes[0];if(n&&Math.hypot(w.x-act.w0.x,w.y-act.w0.y)*view.z>3){act.dragged=true;penDrag(n,mode!=='jam'?{x:Math.round(w.x),y:Math.round(w.y)}:w)}render();break}
    case'vnode':{const it=act.it;const dx=w.x-act.w0.x,dy=w.y-act.w0.y;if(!act.moved&&Math.hypot(dx,dy)*view.z<2)break;if(!act.moved){act.moved=true;if(act.snap){H().h.push(act.snap);H().f=[];updUndo()}}
      const m=vecM(it),a=w2v(m,act.w0),b=w2v(m,w);it.subs=clone(act.orig);moveNodes(it,vedit?vedit.sel:[],b.x-a.x,b.y-a.y);writeVec(it);render();break}
    case'vhandle':{const it=act.it;if(!act.moved){act.moved=true;H().h.push(act.snap);H().f=[];updUndo()}const m=vecM(it),p=w2v(m,w),n=nodeAt(it,act.k);if(!n)break;const o=act.wh==='in'?'o':'i',me=act.wh==='in'?'i':'o';
      n[me+'x']=p.x;n[me+'y']=p.y;if(!e.altKey&&n[o+'x']!=null){const L=Math.hypot(n[o+'x']-n.x,n[o+'y']-n.y),dx=p.x-n.x,dy=p.y-n.y,l=Math.hypot(dx,dy)||1;n[o+'x']=n.x-dx/l*L;n[o+'y']=n.y-dy/l*L}
      writeVec(it);render();break}
    case'washi':{let x=w.x,y=w.y;if(e.shiftKey){const dx=x-draft.pts[0],dy=y-draft.pts[1];const a=Math.round(Math.atan2(dy,dx)/(Math.PI/12))*(Math.PI/12),l=Math.hypot(dx,dy);x=draft.pts[0]+Math.cos(a)*l;y=draft.pts[1]+Math.sin(a)*l}draft.pts[2]=x;draft.pts[3]=y;render();break}
    case'erase':{eraseAt(e.clientX,e.clientY);break}
    case'pen':{const p=draft.pts;const lx=p[p.length-2],ly=p[p.length-1];if(Math.hypot(w.x-lx,w.y-ly)*view.z>2){p.push(w.x,w.y);render()}break}
    case'conn':{const it=itemAtWorld(w,draft.from.id);const ok=it&&it.type!=='frame';draft.hover=ok?it.id:null;draft.q=ok?center({id:it.id}):w;render();break}
    case'create':{let x=w.x,y=w.y;if(e.shiftKey){const s=Math.max(Math.abs(x-draft.x0),Math.abs(y-draft.y0));x=draft.x0+Math.sign(x-draft.x0||1)*s;y=draft.y0+Math.sign(y-draft.y0||1)*s}
      draft.x=Math.min(draft.x0,x);draft.y=Math.min(draft.y0,y);draft.w=Math.abs(x-draft.x0);draft.h=Math.abs(y-draft.y0);render();break}
  }
});
let frameCount=0;
function endPtr(e){
  clearTimeout(lpT);
  if(!ptrs.has(e.pointerId))return;ptrs.delete(e.pointerId);
  if(pinch){if(ptrs.size<2){pinch=null;saveView()}if(ptrs.size===1){const [p]=[...ptrs.values()];act={kind:'pan',sx:p.x,sy:p.y,v:{...view}}}else act=null;return}
  if(!act)return;const a=act;act=null;stage.classList.remove('panning');guides=[];
  switch(a.kind){
    case'pan':saveView();if(a.tap&&a.clearSel&&sel.size){sel.clear();break}renderView();return;
    case'move':if(a.moved){const mv=[...sel].map(byId).filter(Boolean);for(const it of mv){if(it.parent){const p=byId(it.parent);if(p&&!sel.has(p.id)){const b=bbox(it),f=bbox(p);if(b.x>f.x+f.w||b.x+b.w<f.x||b.y>f.y+f.h||b.y+b.h<f.y)delete it.parent}}}relayoutMembership(mv);save()}else if(!e.shiftKey&&!e.metaKey&&!e.ctrlKey&&sel.size>1){const it=hitItem(e);if(it)sel=new Set([it.id])}break;
    case'resize':case'connEnd':save();break;
    case'scale':if(a.moved)save();break;
    case'crop':a.done=true;hoverCursor(e);if(a.moved)save();else if(!a.h&&!a.last&&hitItem(e)===a.it)sel.delete(a.it.id);break;   // a plain Ctrl-click still deselects
    case'pnode':break;
    case'pclose':finishPen(true);break;
    case'guide':guideUp(e,a);break;
    case'vnode':case'vhandle':if(a.moved)save();break;
    case'marq':marq=null;break;
    case'washi':
    case'pen':{if(a.kind==='washi'&&Math.hypot(draft.pts[2]-draft.pts[0],draft.pts[3]-draft.pts[1])*view.z<6){draft.pts[2]=draft.pts[0]+160;draft.pts[3]=draft.pts[1]}
      if(draft.pts.length===2)draft.pts.push(draft.pts[0]+.1,draft.pts[1]+.1);const ox=draft.pts[0],oy=draft.pts[1];snapshot();const pi={id:uid(),type:'pen',x:ox,y:oy,pts:draft.pts.map((v,i)=>v-(i%2?oy:ox)),stroke:draft.stroke,sw:draft.sw};if(draft.hl)pi.hl=true;if(draft.washi)pi.washi=true;ctx.items.push(pi);save();draft=null;break}
    case'erase':{if(!a.hit){H().h.pop();updUndo()}save();break}
    case'conn':{const w=draft.q;const to=draft.hover?{id:draft.hover}:{x:w.x,y:w.y};const p=center(draft.from),q=center(to);
      if(Math.hypot(p.x-q.x,p.y-q.y)>10){snapshot();const c={id:uid(),type:'connector',from:draft.from,to,stroke:mode==='jam'?lastInk:autoInk(),text:''};if(mode!=='jam')c.sw=mode==='present'?5:2;ctx.items.push(c);sel=new Set([c.id]);save()}
      draft=null;setTool('select');break}
    case'create':createFromDraft();break;
    case'plink':protoLinkDone(a);break;
  }
  render();
}
function createFromDraft(){
  const t=draft.type;const small=draft.w*view.z<10&&draft.h*view.z<10;let it;
  const P=mode==='present';
  const D={section:[640,420],sticky:[200,200],rect:P?[480,280]:[200,120],ellipse:P?[360,280]:[180,120],diamond:[180,140],text:[P?900:260,32],frame:[390,844]};
  let x=draft.x,y=draft.y,w=draft.w,h=draft.h;if(small){[w,h]=D[t];x=draft.x0-(t==='text'||t==='frame'?0:w/2);y=draft.y0-(t==='text'?16:t==='frame'?0:h/2)}
  if(t==='sticky'&&!small){const s=Math.max(w,h,60);w=h=s}
  snapshot();
  if(t==='section'){if(small){x=draft.x0-w/2;y=draft.y0-h/2}it={id:uid(),type:'frame',x,y,w:Math.max(w,120),h:Math.max(h,80),fill:lastFill.section||SECTION_FILLS[6],name:'Section '+(ctx.items.filter(i=>i.type==='frame').length+1)};ctx.items.splice(0,0,it);draft=null;setTool('select');sel=new Set([it.id]);render();save();setTimeout(()=>startEdit(it),30);return}
  it={id:uid(),type:t,x,y,w:Math.max(w,mode==='jam'?30:4),h:Math.max(h,mode==='jam'?24:4)};
  if(t!=='frame'&&t!=='image')it.text='';
  if(mode==='jam'){if(t!=='text')it.fill=lastFill[t]}
  else{
    if(t==='frame'){it.fill='#ffffff';it.name=small?'Phone':'Frame '+(ctx.items.filter(i=>i.type==='frame').length+1)}
    else if(t==='sticky')it.fill=lastFill.sticky;
    else if(t!=='text'){it.fill=P?'#B3D7FF':'#D9D9D9';it.stroke='none'}
  }
  if(mode!=='jam'){it.x=Math.round(it.x);it.y=Math.round(it.y);it.w=Math.round(it.w);it.h=Math.round(it.h)}
  if(t==='text'){it.fs=defFs(it);it.ink=mode==='jam'?lastInk:autoInk();it.w=small?D.text[0]:Math.max(w,60);fitText(it)}
  ctx.items.push(it);draft=null;setTool('select');sel=new Set([it.id]);render();
  if(t==='sticky'||t==='text')startEdit(it);save()}
stage.addEventListener('pointerup',endPtr);stage.addEventListener('pointercancel',endPtr);
stage.addEventListener('dblclick',e=>{const it=hitItem(e);const tgt=document.elementFromPoint(e.clientX,e.clientY)||e.target;e={clientX:e.clientX,clientY:e.clientY,target:tgt};
  if(it&&it.type==='video'&&tool==='select'){toggleVideo(it);return}
  // double-click into an instance selects the layer under the cursor; again on text edits it
  if(vedit&&tool==='select'){const vn=e.target.dataset&&e.target.dataset.vn;const vi=veditItem();if(vi&&vn){edit(()=>toggleSmooth(vi,vn))}return}
  if(it&&tool==='select'&&it.type==='vector'&&!it.locked&&mode!=='jam'){edit(()=>enterVedit(it));return}
  if(it&&it.instanceOf&&tool==='select'&&mode!=='jam'){const k=instKidAt(it,toW(e.clientX,e.clientY));if(k){if(isel&&isel.inst===it.id&&isel.kid===k.id&&k.text!=null)startOvEdit(it,k.id);else{sel=new Set([it.id]);isel={inst:it.id,kid:k.id};render()}}return}
  if(it&&tool==='select'){
    // in design, double-click on a frame drills into the child under the cursor
    if(it.type==='frame'&&!(e.target.dataset&&e.target.dataset.flabel)){if(mode!=='jam')return}else{startEdit(it,toW(e.clientX,e.clientY));return}
    startEdit(it);return}
  if((!it||it.type==='frame')&&tool==='select'&&mode==='jam'){const w=toW(e.clientX,e.clientY);snapshot();const s={id:uid(),type:'sticky',x:w.x-100,y:w.y-100,w:200,h:200,fill:lastFill.sticky,text:''};ctx.items.push(s);sel=new Set([s.id]);startEdit(s);save()}});
function hoverCursor(e){if(tool!=='select'||space)return;
  if((e.ctrlKey||e.metaKey)&&!e.shiftKey){const it=cropTarget(),h=it&&cropHit(it,toW(e.clientX,e.clientY));if(h||(h===''&&hitItem(e)===it)){stage.style.cursor=cropCursor(it,h);return}}
  stage.style.cursor=(e.target.dataset&&e.target.dataset.handle)?'':hitItem(e)?'move':'default'}
const ZMIN=.002;   // 0.2%: far enough to see a whole imported board
const clampZ=z=>Math.max(ZMIN,Math.min(8,z));
// Instant zoom: for pinches and trackpads, which already move in tiny continuous steps.
function zoomAt(z,cx,cy){stopZoom();z=clampZ(z);const w=toW(cx,cy);view={x:cx-w.x*z,y:cy-w.y*z,z};renderView();placeEditor();saveView()}
/* Smooth zoom: mouse-wheel notches, the +/- buttons and keys set a target zoom, and each frame eases toward it
   around an anchor point (so quick notches add up into one glide instead of jumps). fitRect(...,true) glides the whole view. */
const ZOOM_TAU=75;   // ms; ~95% of the way there in ~3×TAU
let zA=null,zRaf=0;
function stopZoom(){zA=null}
function zoomTo(z,cx,cy){const tz=clampZ(z);if(zA&&zA.tz){zA.tz=tz;zA.cx=cx;zA.cy=cy}else{zA={tz,cx,cy,t:performance.now()};zoomTick()}}
function zoomBy(f,cx,cy){zoomTo((zA&&zA.tz?zA.tz:view.z)*f,cx,cy)}
function glideTo(v,dur=320){const cx=innerWidth/2,cy=innerHeight/2;zA={from:{...view,w:toW(cx,cy)},to:{...v,w:{x:(cx-v.x)/v.z,y:(cy-v.y)/v.z}},cx,cy,t0:performance.now(),dur};zoomTick()}
function zoomTick(){if(!zRaf)zRaf=requestAnimationFrame(zoomStep)}
function zoomStep(now){zRaf=0;if(!zA)return;
  if(zA.tz){const dt=Math.min(50,Math.max(0,now-zA.t));zA.t=now;
    const lz=Math.log(view.z),lt=Math.log(zA.tz);let nz=Math.exp(lz+(lt-lz)*(1-Math.exp(-dt/ZOOM_TAU)));
    const done=Math.abs(lt-Math.log(nz))<.003;if(done)nz=zA.tz;
    const w=toW(zA.cx,zA.cy);view={x:zA.cx-w.x*nz,y:zA.cy-w.y*nz,z:nz};if(done)zA=null}
  else{const p=Math.min(1,(now-zA.t0)/zA.dur),k=p<.5?4*p*p*p:1-Math.pow(-2*p+2,3)/2,a=zA.from,b=zA.to;
    const z=Math.exp(Math.log(a.z)+(Math.log(b.z)-Math.log(a.z))*k),wx=a.w.x+(b.w.x-a.w.x)*k,wy=a.w.y+(b.w.y-a.w.y)*k;
    view=p>=1?{x:b.x,y:b.y,z:b.z}:{x:zA.cx-wx*z,y:zA.cy-wy*z,z};if(p>=1)zA=null}
  renderView();placeEditor();if(zA)zoomTick();else saveView()}
stage.addEventListener('wheel',e=>{e.preventDefault();
  if(e.ctrlKey||e.metaKey){const d=e.deltaY*(e.deltaMode===1?33:e.deltaMode===2?800:1);
    // trackpad pinch (small pixel deltas): follow the fingers directly; mouse notches: glide
    if(e.deltaMode===0&&Math.abs(e.deltaY)<40&&!(zA&&zA.tz))zoomAt(view.z*Math.exp(-d*0.01),e.clientX,e.clientY);
    else zoomBy(Math.exp(-d*0.0022),e.clientX,e.clientY)}
  else{if(zA&&!zA.tz)stopZoom();view={...view,x:view.x-e.deltaX,y:view.y-e.deltaY};renderView();placeEditor();saveView()}},{passive:false});
let gz=1;stage.addEventListener('gesturestart',e=>{e.preventDefault();gz=view.z});stage.addEventListener('gesturechange',e=>{e.preventDefault();zoomAt(gz*e.scale,e.clientX,e.clientY)});
document.addEventListener('gesturestart',e=>e.preventDefault());

function toggleGrid(){S.grid=S.grid===false;render();persist();toast(S.grid?'Dot grid on':'Dot grid off')}
$('#gridBtn').onclick=toggleGrid;
$('#zoomIn').onclick=()=>zoomBy(1.25,innerWidth/2,innerHeight/2);
$('#zoomOut').onclick=()=>zoomBy(1/1.25,innerWidth/2,innerHeight/2);
$('#zoomPct').onclick=()=>fit(true);
function visibleArea(){const cs=getComputedStyle(document.body);const L=parseFloat(cs.getPropertyValue('--leftW'))||0,R=parseFloat(cs.getPropertyValue('--rightW'))||0;return{x:L+12,y:60,w:innerWidth-L-R-24,h:innerHeight-60-80}}
function fitRect(r,maxZ,anim){const a=visibleArea();const pad=narrow()?16:48;const z=clampZ(Math.min((a.w-pad*2)/Math.max(r.w,1),(a.h-pad*2)/Math.max(r.h,1),maxZ));const v={z,x:a.x+a.w/2-(r.x+r.w/2)*z,y:a.y+a.h/2-(r.y+r.h/2)*z};
  if(anim){glideTo(v);return}stopZoom();view=v;render();save()}
function fit(anim){anim=anim===true;if(mode==='present')return fitRect({x:0,y:0,...SLIDE},4,anim);const r=shownBounds(ctx.items);if(!r){stopZoom();view={x:innerWidth/2,y:innerHeight/2,z:1};render();return}fitRect(r,mode==='jam'?1.5:2,anim)}

/* ---------- keyboard ---------- */
addEventListener('keydown',e=>{
  if($('#player').classList.contains('show')){playKey(e);return}
  if(proto){protoKey(e);return}
  if(editing||['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
  if(S.active==='home'||$('#modal').classList.contains('show'))return;
  const m=e.metaKey||e.ctrlKey,k=e.key.toLowerCase();
  if(e.code==='Space'&&!space){space=true;stage.style.cursor='grab';e.preventDefault();return}
  if(m&&k==='z'){e.preventDefault();e.shiftKey?redo():undo();return}
  if(m&&k==='y'){e.preventDefault();redo();return}
  if(m&&e.key==='Enter'&&mode==='design'){e.preventDefault();protoPlay();return}
  if(!m&&!e.altKey&&e.shiftKey&&e.code==='KeyE'&&mode==='design'){e.preventDefault();setProtoTab(!protoTab);return}
  if(m&&k==='a'){e.preventDefault();sel=new Set(ctx.items.filter(i=>!i.hidden).map(i=>i.id));render();return}
  if(m&&k==='d'){e.preventDefault();snapshot();dupSel();save();render();return}
  if(m&&k==='g'&&!e.altKey){e.preventDefault();snapshot();e.shiftKey?ungroupSel():groupSel();save();render();return}
  if(m&&e.shiftKey&&k==='l'){e.preventDefault();snapshot();toggleLock();save();render();return}
  if(m&&k==="'"){e.preventDefault();toggleGrid();return}
  if(!m&&e.shiftKey&&k==='b'&&mode==='jam'){setTool('highlighter');return}
  if(m&&(k==='='||k==='+')){e.preventDefault();zoomBy(1.25,innerWidth/2,innerHeight/2);return}
  if(m&&k==='-'){e.preventDefault();zoomBy(1/1.25,innerWidth/2,innerHeight/2);return}
  if(m&&k==='0'){e.preventDefault();zoomTo(1,innerWidth/2,innerHeight/2);return}
  if(m&&k===']'){e.preventDefault();snapshot();doAct(e.altKey?'front':'forward',[...sel].map(byId).filter(Boolean));save();render();return}
  if(m&&k==='['){e.preventDefault();snapshot();doAct(e.altKey?'back':'backward',[...sel].map(byId).filter(Boolean));save();render();return}
  if(e.shiftKey&&k==='!'||e.shiftKey&&e.code==='Digit1'){fit(true);return}
  if(e.shiftKey&&e.code==='Digit2'&&!m){if(sel.size)zoomToSel();return}
  if(m&&e.altKey&&e.code==='KeyC'){e.preventDefault();if(sel.size)copyProps();return}
  if(m&&e.altKey&&e.code==='KeyV'){e.preventDefault();if(sel.size)pasteProps();return}
  if(m&&e.altKey&&e.code==='KeyG'&&mode!=='jam'){e.preventDefault();if(sel.size)doEdit('wrap')();return}
  if(m&&e.altKey&&e.code==='KeyT'){e.preventDefault();if(sel.size>1)doEdit('arr-tidy')();return}
  if(m&&e.altKey&&e.code==='KeyM'){e.preventDefault();useAsMask();return}
  if(m&&e.altKey&&e.code==='KeyK'&&mode==='design'){e.preventDefault();const its=selList();if(its.length)doEdit('component')();return}
  if(m&&e.altKey&&e.code==='KeyB'&&mode==='design'){e.preventDefault();const its=selList();if(its.length===1&&its[0].instanceOf)doEdit('detach')();return}
  if(m&&e.shiftKey&&e.code==='KeyH'){e.preventDefault();toggleHide();return}
  if(m&&e.shiftKey&&e.code==='KeyC'&&sel.size){e.preventDefault();copyAsPng();return}
  if(m&&e.shiftKey&&e.code==='KeyR'&&sel.size&&clip){e.preventDefault();pasteHere(centerW(),true);return}
  if(m&&!e.shiftKey&&!e.altKey&&(k==='b'||k==='i')&&sel.size){const its=selList().filter(i=>i.type!=='connector'&&TEXTY(i));if(its.length){e.preventDefault();edit(()=>doAct(k==='b'?'bold':'italic',its))}return}
  if(!m&&e.shiftKey&&!e.altKey&&e.code==='KeyR'&&mode!=='jam'){e.preventDefault();toggleRulers();return}
  if(!m&&e.shiftKey&&e.altKey&&mode!=='jam'&&sel.size>1){const op={KeyU:'union',KeyS:'subtract',KeyI:'intersect',KeyE:'exclude'}[e.code];if(op){e.preventDefault();edit(()=>booleanOp(op,selList()));return}}
  if(!m&&!e.shiftKey&&!e.altKey&&e.code==='KeyI'&&mode!=='jam'&&sel.size){e.preventDefault();eyedrop('auto');return}
  if(!m&&e.shiftKey&&!e.altKey&&(e.code==='KeyH'||e.code==='KeyV')&&sel.size){e.preventDefault();flipSel(e.code==='KeyH'?'x':'y');return}
  if(!m&&e.shiftKey&&!e.altKey&&e.code==='KeyA'&&mode==='design'&&sel.size){e.preventDefault();const its=selList();doEdit(its.length===1&&its[0].type==='frame'?(its[0].layout?'layout-off':'layout-on'):'wrap-layout')();return}
  if(pdraw&&!m&&(k==='enter'||k==='escape')){e.preventDefault();finishPen(false);return}
  if(veditItem()&&!m){const it=veditItem();
    if(k==='escape'||k==='enter'){e.preventDefault();exitVedit();return}
    if((k==='delete'||k==='backspace')&&vedit.sel.size){e.preventDefault();edit(()=>{delNodes(it,vedit.sel);if(vedit)vedit.sel=new Set()});return}
    if(k.startsWith('arrow')&&vedit.sel.size){e.preventDefault();const d=e.shiftKey?10:1;const dx=k==='arrowleft'?-d:k==='arrowright'?d:0,dy=k==='arrowup'?-d:k==='arrowdown'?d:0;edit(()=>{const mm=vecM(it),c=v2w(mm,{x:0,y:0}),a=w2v(mm,c),b=w2v(mm,{x:c.x+dx,y:c.y+dy});moveNodes(it,vedit.sel,b.x-a.x,b.y-a.y);writeVec(it)});return}
    if(k==='a'&&(e.metaKey||e.ctrlKey)){}}
  if(m)return;
  if(k==='delete'||k==='backspace'){if(sel.size){e.preventDefault();snapshot();delSel();save();render()}return}
  if(k==='escape'){if(iselValid()){isel=null;render();return}sel.clear();setTool('select');render();return}
  if(k==='enter'&&sel.size===1&&mode!=='jam'&&canEditPoints(byId([...sel][0]))&&byId([...sel][0]).type==='vector'){e.preventDefault();edit(()=>enterVedit(byId([...sel][0])));return}
  if(k==='enter'&&sel.size===1){e.preventDefault();const inst=iselValid();if(inst){startOvEdit(inst,isel.kid);return}const one=byId([...sel][0]);if(one&&one.instanceOf&&mode!=='jam'){const t=instanceTree(one);const k0=t&&t.kids.find(k=>k.type!=='connector'&&!k.hidden);if(k0){isel={inst:one.id,kid:k0.id};render()}return}startEdit(one);return}
  if(k.startsWith('arrow')){
    if(!sel.size&&mode==='present'){if(k==='arrowdown'||k==='arrowright')gotoSlide(file.cur+1);if(k==='arrowup'||k==='arrowleft')gotoSlide(file.cur-1);e.preventDefault();return}
    if(sel.size){e.preventDefault();snapshot();const d=e.shiftKey?10:1;const dx=k==='arrowleft'?-d:k==='arrowright'?d:0,dy=k==='arrowup'?-d:k==='arrowdown'?d:0;for(const id of sel){const it=byId(id);if(it&&!it.locked)moveBy(it,dx,dy)}save();render()}return}
  if(k==='p'&&mode==='present'){play();return}
  if(KEYMAP[k])setTool(KEYMAP[k]);
});
addEventListener('keyup',e=>{if(e.code==='Space'){space=false;setTool(tool)}});

/* ---------- clipboard ---------- */
const CLIP_MARK='__driftboard_clip__';
// Next to the original when that spot is on screen. On another board, or when it's out of view, in the middle of the
// screen: the old position there is usually far away, so the paste looked like it did nothing.
let clipFile=null;
function pasteClip(){let dx=32,dy=32;const r=union(clip.filter(i=>i.type!=='connector'))||union(clip);
  if(r){const a=visibleArea(),p=toW(a.x,a.y),W=a.w/view.z,Hh=a.h/view.z,ov=(p0,l0,p1,l1)=>Math.max(0,Math.min(p0+l0,p1+l1)-Math.max(p0,p1))/Math.max(1e-6,Math.min(l0,l1));
    if((clipFile!==file.id&&mode!=='present')||ov(r.x+dx,r.w,p.x,W)<.5||ov(r.y+dy,r.h,p.y,Hh)<.5){const c=centerW();dx=Math.round(c.x-(r.x+r.w/2));dy=Math.round(c.y-(r.y+r.h/2))}}
  const n=copyItems(clip,dx,dy);snapshot();ctx.items.push(...n);sel=new Set(n.map(i=>i.id));clip=clone(n);clipFile=file.id;save();render();
  // zoomed so far out that the paste would be a speck: go to it
  if(r&&Math.max(r.w,r.h)*view.z<24)fitRect({x:r.x+dx,y:r.y+dy,w:r.w,h:r.h},1,true)}
// Copying one image also puts the picture itself on the system clipboard, so it pastes into other apps. A private
// format next to it (other apps never see it) tells our own paste to bring back the item, with its size, crop and style.
const CLIP_TYPE='web application/x-driftboard';let clipId='';
function clipImage(quiet){clipId=uid();clipFile=file.id;const id=clipId,it=clip.length===1&&clip[0].type==='image'?clip[0]:null;
  if(!it||!navigator.clipboard?.write||!window.ClipboardItem?.supports?.(CLIP_TYPE))return false;
  const png=imagePng(it,true).then(b=>{if(id!==clipId)throw new Error('replaced');return b});
  navigator.clipboard.write([new ClipboardItem({'image/png':png,[CLIP_TYPE]:new Blob([id],{type:CLIP_TYPE})})])
    .then(()=>{if(!quiet)toast('Image copied')},e=>{if(id===clipId)toast('Copied inside Driftboard only: '+(e.message||e))});return true}
async function clipIsOurs(items){try{for(const ci of items||await navigator.clipboard.read())if(ci.types.includes(CLIP_TYPE))return!!clip&&await(await ci.getType(CLIP_TYPE)).text()===clipId}catch(e){}return false}
addEventListener('copy',e=>{if(editing||!sel.size||['INPUT','TEXTAREA'].includes(e.target.tagName))return;clip=clone(withFrameKids([...sel].map(byId).filter(Boolean)));e.clipboardData.setData('text/plain',CLIP_MARK);e.preventDefault();clipImage()});
addEventListener('cut',e=>{if(editing||!sel.size||['INPUT','TEXTAREA'].includes(e.target.tagName))return;clip=clone(withFrameKids([...sel].map(byId).filter(Boolean)));e.clipboardData.setData('text/plain',CLIP_MARK);e.preventDefault();clipImage();snapshot();delSel();save();render()});
addEventListener('paste',e=>{if(editing||['INPUT','TEXTAREA'].includes(e.target.tagName))return;const its=[...(e.clipboardData?.items||[])];const img=its.find(i=>i.type.startsWith('image/'));const vid=its.find(i=>i.kind==='file'&&i.type.startsWith('video/'));
  if(vid){e.preventDefault();addVideoFile(vid.getAsFile(),centerW());return}
  if(img){e.preventDefault();const f=img.getAsFile();if(clip&&clip.length===1&&clip[0].type==='image')clipIsOurs().then(y=>y?pasteClip():addImageFile(f,centerW()));else addImageFile(f,centerW());return}
  const txt=e.clipboardData?.getData('text/plain');
  if(clip&&clip.length&&(!txt||txt===CLIP_MARK)){e.preventDefault();pasteClip();return}
  if(txt&&mode==='jam'&&/^\s*https?:\/\/\S+\s*$/i.test(txt)){e.preventDefault();addLink(txt.trim(),centerW());return}
  if(txt&&txt!==CLIP_MARK){e.preventDefault();const c=centerW();snapshot();let it;
    if(mode==='jam')it={id:uid(),type:'sticky',x:c.x-100,y:c.y-100,w:200,h:200,fill:lastFill.sticky,text:txt.slice(0,4000)};
    else{it={id:uid(),type:'text',x:c.x-200,y:c.y-20,w:400,h:30,text:txt.slice(0,4000),ink:autoInk()};it.fs=defFs(it);fitText(it)}
    ctx.items.push(it);sel=new Set([it.id]);save();render()}});
/* ---------- canvas right-click menu (Figma-style) ---------- */
const MOD=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘':'Ctrl+',ALT=MOD==='⌘'?'⌥':'Alt+',SHIFT=MOD==='⌘'?'⇧':'Shift+';
const selList=()=>[...sel].map(byId).filter(Boolean);
function edit(fn){snapshot();fn();save();render()}
function textOf(it){if(it.type==='table')return(it.cells||[]).map(r=>(r||[]).map(c=>c?(c.runs?c.runs.map(x=>x.text||'').join(''):c.text||''):'').join('\t')).join('\n');
  if(Array.isArray(it.runs)&&it.runs.length)return it.runs.map(x=>x.text||'').join('');return it.text||''}
function copySel(cut){if(!sel.size)return;clip=clone(withFrameKids(selList()));const pic=clipImage(cut);if(!pic)navigator.clipboard?.writeText(CLIP_MARK).catch(()=>{});if(cut)edit(delSel);else if(!pic)toast('Copied')}
function pasteClipAt(w,replace){if(!clip||!clip.length)return false;snapshot();let at=w;
  if(replace){const its=selList();const r=union(its.filter(i=>i.type!=='connector'));if(r)at={x:r.x+r.w/2,y:r.y+r.h/2};delSel()}
  const r=union(clip.filter(i=>i.type!=='connector'))||union(clip);const dx=r?Math.round(at.x-(r.x+r.w/2)):32,dy=r?Math.round(at.y-(r.y+r.h/2)):32;
  const n=copyItems(clip,dx,dy);ctx.items.push(...n);sel=new Set(n.map(i=>i.id));save();render();return true}
function pasteTextAt(txt,c){snapshot();let it;
  if(mode==='jam'&&/^\s*https?:\/\/\S+\s*$/i.test(txt)){H().h.pop();addLink(txt.trim(),c);return}
  if(mode==='jam')it={id:uid(),type:'sticky',x:c.x-100,y:c.y-100,w:200,h:200,fill:lastFill.sticky,text:txt.slice(0,4000)};
  else{it={id:uid(),type:'text',x:c.x-200,y:c.y-20,w:400,h:30,text:txt.slice(0,4000),ink:autoInk()};it.fs=defFs(it);fitText(it)}
  ctx.items.push(it);sel=new Set([it.id]);save();render()}
// "Paste here": the system clipboard if it holds an image or other text, else Driftboard's own copied items
async function pasteHere(w,replace){let txt=null;
  try{if(navigator.clipboard&&navigator.clipboard.read){const cis=await navigator.clipboard.read();if(await clipIsOurs(cis)&&pasteClipAt(w,replace))return;for(const ci of cis){const t=ci.types.find(x=>x.startsWith('image/'));
      if(t&&!replace){const b=await ci.getType(t);addImageFile(new File([b],'pasted.'+(TYPE_EXT[t]||'png'),{type:t}),w);return}
      if(ci.types.includes('text/plain'))txt=await(await ci.getType('text/plain')).text()}}
    else txt=await navigator.clipboard.readText()}catch(e){try{txt=await navigator.clipboard.readText()}catch(e2){}}
  if((txt==null||txt===CLIP_MARK)&&pasteClipAt(w,replace))return;
  if(txt&&txt!==CLIP_MARK&&!replace){pasteTextAt(txt,w);return}
  if(clip&&pasteClipAt(w,replace))return;
  toast(txt==null&&!clip?'Use '+MOD+'V to paste (the browser blocked reading the clipboard)':'Nothing to paste')}
function writeClip(type,data,msg){if(!navigator.clipboard)return toast('Copying is not available here');
  const p=type==='text/plain'?navigator.clipboard.writeText(data):navigator.clipboard.write([new ClipboardItem({[type]:data})]);
  p.then(()=>toast(msg),e=>toast('Could not copy: '+(e.message||e)))}
async function pngBlobOf(list,r,bg){const scale=Math.min(2,4000/Math.max(r.w,r.h));await ensureAssets(file);const svg=await inlineAssets(svgDoc(list,r,bg,scale));
  return new Promise((res,rej)=>{const img=new Image();img.onload=()=>{const c=document.createElement('canvas');c.width=Math.round(r.w*scale);c.height=Math.round(r.h*scale);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    try{c.toBlob(b=>b?res(b):rej(Object.assign(new Error('PNG blocked'),{svg})),'image/png')}catch(err){rej(Object.assign(err,{svg}))}};
    img.onerror=()=>rej(Object.assign(new Error('Could not draw'),{svg}));img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)})}
const selExportList=()=>{const list=withFrameKids(selList());return{list,r:union(list)}};
function copyAsPng(){const{list,r}=selExportList();if(!r)return;writeClip('image/png',pngBlobOf(list,r,null),'Copied as PNG')}
async function copyAsSvg(){const{list,r}=selExportList();if(!r)return;await ensureAssets(file);writeClip('text/plain',await inlineAssets(svgDoc(list,r,null,1)),'Copied as SVG code')}
function exportSel(kind){const{list,r}=selExportList();if(!r)return;const its=selList();const name=fname(its.length===1?layerName(its[0]):file.name);
  if(kind==='png')return exportPngOf(list,r,null,name);
  ensureAssets(file).then(async()=>{if(kind==='svg')download(name+'.svg',new Blob([await inlineAssets(svgDoc(list,r,null,1))],{type:'image/svg+xml'}));
    else{const R={x:Math.floor(r.x),y:Math.floor(r.y),w:Math.ceil(r.w),h:Math.ceil(r.h)};exportPdfPages([{w:R.w,h:R.h,svg:window.driftNative?await inlineAssets(svgDoc(list,R,'#ffffff',1)):svgDoc(list,R,'#ffffff',1)}],name)}})}
// images: always the original bytes, never a downscaled copy
async function imageBlob(it){if(isAsset(it.src)){const b=await DB.get('asset:'+it.src.slice(7));if(b)return b;throw new Error('image not found')}return(await fetch(it.src)).blob()}
// full-size PNG of an image; cropped=true keeps only the part that shows, still at the source's resolution
async function imagePng(it,cropped){const b=await imageBlob(it),c=cropped&&it.crop,fx=cropped&&it.flipX,fy=cropped&&it.flipY;if(b.type==='image/png'&&!c&&!fx&&!fy)return b;
  let im,W,H;try{im=await createImageBitmap(b);W=im.width;H=im.height}catch(e){const u=URL.createObjectURL(b);im=new Image();im.src=u;try{await im.decode()}finally{URL.revokeObjectURL(u)}W=im.naturalWidth||Math.round(it.w);H=im.naturalHeight||Math.round(it.h)}
  const k={x:+c?.x||0,y:+c?.y||0,w:+c?.w||1,h:+c?.h||1},cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(W*k.w));cv.height=Math.max(1,Math.round(H*k.h));const g=cv.getContext('2d');
  if(fx||fy){g.translate(fx?cv.width:0,fy?cv.height:0);g.scale(fx?-1:1,fy?-1:1)}g.drawImage(im,-Math.round(W*k.x),-Math.round(H*k.y),W,H);
  return new Promise((res,rej)=>cv.toBlob(x=>x?res(x):rej(new Error('PNG blocked')),'image/png'))}
function copyImage(it){writeClip('image/png',imagePng(it),'Image copied (full size)')}
async function saveImage(it){try{const b=await imageBlob(it);download(fname(it.name||file.name||'image')+'.'+(TYPE_EXT[b.type]||'png'),b)}catch(e){toast('Could not save the image: '+e.message)}}
async function naturalSize(it){const u=isAsset(it.src)?await loadAsset(it.src.slice(7)):it.src;const img=new Image();await new Promise((res,rej)=>{img.onload=res;img.onerror=rej;img.src=u});return{w:img.naturalWidth,h:img.naturalHeight}}
async function resetImageSize(it){try{const n=await naturalSize(it);const c=it.crop||{w:1,h:1};edit(()=>{it.w=Math.max(1,Math.round(n.w*c.w));it.h=Math.max(1,Math.round(n.h*c.h))})}catch(e){toast('Could not read that image')}}
function pickImage(cb){const inp=document.createElement('input');inp.type='file';inp.accept='image/*';inp.onchange=()=>{const f=inp.files&&inp.files[0];if(f)cb(f)};inp.click()}
function replaceImage(it){pickImage(async f=>{let src;try{src=await storeAsset(f,f.name)}catch(e){toast('Could not read that image');return}
  const old={...it};it.src=src;let n=null;try{n=await naturalSize(it)}catch(e){}Object.assign(it,old);
  edit(()=>{it.src=src;delete it.crop;if(n&&!it.fit&&Math.abs(n.w/n.h-it.w/it.h)>.01)it.fit='cover'})})}
function flipSel(axis){const its=withFrameKids(selList()).filter(i=>!i.locked);if(!its.length)return;const r=union(its.filter(i=>i.type!=='connector'))||union(its);const k=axis==='x'?'flipX':'flipY';
  edit(()=>{for(const it of its){if(it.type==='connector'){for(const e of['from','to'])if(!it[e].id){if(axis==='x')it[e].x=2*r.x+r.w-it[e].x;else it[e].y=2*r.y+r.h-it[e].y}continue}
    const b=bbox(it);if(axis==='x')it.x+=(2*r.x+r.w-(b.x+b.w))-b.x;else it.y+=(2*r.y+r.h-(b.y+b.h))-b.y;
    if(it.type==='frame'||it.type==='table')continue;if(it[k])delete it[k];else it[k]=true;if(it.rot)it.rot=-it.rot}})}
function toggleHide(){const its=selList();if(!its.length)return;const hide=!its.every(i=>i.hidden);edit(()=>{for(const i of withFrameKids(its)){if(hide)i.hidden=true;else delete i.hidden}});toast(hide?'Hidden. Right-click the canvas to show hidden items again.':'Shown')}
function showAllHidden(){edit(()=>ctx.items.forEach(i=>delete i.hidden))}
let propClip=null;
const STYLE_KEYS=['fill','stroke','sw','dash','op','r','radii','shadow','blur','blend','strokeAlign','ink','font','weight','bold','italic','fs','lh','lhp','ls','case','align','valign','ps'];
const STYLE_TOGGLES=new Set(['dash','shadow','blur','blend','bold','italic','radii','case','ls','op']);
function copyProps(){const it=selList()[0];if(!it)return;propClip={};for(const k of STYLE_KEYS)if(it[k]!==undefined)propClip[k]=clone(it[k]);toast('Properties copied')}
function pasteProps(){if(!propClip)return toast('Copy properties first');const its=selList().filter(i=>!i.locked);if(!its.length)return;
  edit(()=>{for(const it of its){for(const k of STYLE_KEYS){if(k==='fill'&&(it.type==='pen'||it.type==='connector'))continue;if(k in propClip)it[k]=clone(propClip[k]);else if(STYLE_TOGGLES.has(k))delete it[k]}if(it.type==='text')fitText(it)}})}
function useAsMask(){const its=selList().filter(i=>i.type!=='connector');if(its.length<2)return;const L=ctx.items;const m=its.reduce((a,b)=>L.indexOf(b)<L.indexOf(a)?b:a);
  edit(()=>{m.mask=true;for(const i of withFrameKids(its))if(i.id!==m.id)i.maskBy=m.id})}
function removeMask(mid){edit(()=>{const m=byId(mid);if(m)delete m.mask;ctx.items.forEach(i=>{if(i.maskBy===mid)delete i.maskBy})})}
async function renameSel(it){const n=await ask(it.type==='frame'&&mode==='jam'?'Section name':'Name',layerName(it));if(n==null)return;edit(()=>{if(it.type==='frame'&&mode==='jam')it.name=n.trim()||'Section';else if(n.trim())it.name=n.trim();else delete it.name})}
const zoomToSel=()=>{const r=union(selList());if(r)fitRect(r,8,true)};
const doEdit=a=>()=>edit(()=>doAct(a,selList()));

function itemMenu(w){const its=selList();if(!its.length)return[];const one=its.length===1?its[0]:null;const t=one&&one.type;
  const allLocked=its.every(i=>i.locked),allHidden=its.every(i=>i.hidden);const grouped=its.length>1&&its.every(i=>i.g&&i.g===its[0].g);
  const texty=its.filter(i=>i.type!=='connector'&&TEXTY(i));const txt=texty.map(textOf).filter(Boolean).join('\n\n');
  const frames=its.filter(i=>i.type==='frame'),nonConn=its.filter(i=>i.type!=='connector');
  const maskId=(one&&one.mask&&one.id)||its.map(i=>i.maskBy).find(id=>id&&byId(id)&&byId(id).mask);
  const D=mode==='design',J=mode==='jam';
  return[
    {label:'Copy',hint:MOD+'C',fn:()=>copySel()},
    {label:'Cut',hint:MOD+'X',fn:()=>copySel(true),disabled:allLocked},
    {label:'Paste here',fn:()=>pasteHere(w)},
    clip&&{label:'Paste to replace',hint:SHIFT+MOD+'R',fn:()=>pasteHere(w,true)},
    {label:'Copy as',sub:[{label:'Copy as PNG',hint:SHIFT+MOD+'C',fn:copyAsPng},{label:'Copy as SVG',fn:copyAsSvg},txt&&{label:'Copy as text',fn:()=>writeClip('text/plain',txt,'Text copied')},one&&t==='link'&&{label:'Copy link',fn:()=>writeClip('text/plain',one.url,'Link copied')}]},
    {label:'Duplicate',hint:MOD+'D',fn:doEdit('dup')},
    {label:'Delete',hint:'Del',fn:()=>edit(delSel),disabled:allLocked},
    {sep:true},
    // what this kind of item can do
    one&&TEXTY(one)&&{label:t==='connector'?'Edit label':t==='table'?'Edit table':t==='code'?'Edit code':'Edit text',hint:'Enter',fn:()=>startEdit(one)},
    texty.length&&{label:'Text',sub:[{label:'Bold',hint:MOD+'B',on:texty.every(i=>(weightOf(i)||400)>=600),fn:doEdit('bold')},{label:'Italic',hint:MOD+'I',on:texty.every(i=>i.italic),fn:doEdit('italic')},{sep:true},
      {label:'Bigger',fn:doEdit('bigger')},{label:'Smaller',fn:doEdit('smaller')},{sep:true},
      ...['left','center','right'].map(a=>({label:'Align '+a,on:texty.every(i=>(i.align||(i.type==='text'?'left':'center'))===a),fn:doEdit('ta-'+a)})),{sep:true},
      ...['top','middle','bottom'].map(a=>({label:'Align '+a,on:texty.every(i=>(i.valign||(i.type==='text'?'top':'middle'))===a),fn:doEdit('va-'+a)})),{sep:true},
      {label:'Font…',fn:()=>{renderProps();const b=$('#props.show [data-fontpick]')||$('#right [data-fontpick]');if(b)b.click();else toast('Pick the font in the panel on the right')}}]},
    !J&&its.filter(canBool).length>1&&{label:'Combine shapes',sub:Object.entries(BOOL_OPS).map(([k,n])=>({label:n,hint:ALT+SHIFT+n[0],fn:()=>edit(()=>booleanOp(k,selList()))}))},
    !J&&one&&canEditPoints(one)&&{label:'Edit points',hint:t==='vector'?'Enter':'',fn:()=>edit(()=>enterVedit(one))},
    one&&t==='video'&&{label:vidPlaying(one)?'Pause':'Play',hint:'Double-click',fn:()=>toggleVideo(one)},
    one&&t==='video'&&{label:'Loop',on:!!one.loop,fn:()=>edit(()=>{one.loop=!one.loop||undefined})},
    one&&t==='video'&&{label:'Start muted',on:!!one.muted,fn:()=>edit(()=>{one.muted=!one.muted||undefined})},
    one&&t==='video'&&{label:'Play automatically in presentations',on:!!one.autoplay,fn:()=>edit(()=>{one.autoplay=!one.autoplay||undefined})},
    one&&t==='video'&&{label:'Use current frame as cover',fn:()=>videoCoverFromNow(one)},
    one&&t==='video'&&{label:'Replace video…',fn:()=>replaceVideo(one)},
    one&&t==='video'&&{label:'Save video…',fn:()=>saveImage(one)},
    one&&t==='video'&&one.vw&&{label:'Reset to original size',fn:()=>resetVideoSize(one)},
    one&&t==='video'&&{label:'Video fit',sub:[['','Fit (show all)'],['cover','Fill (crop to box)'],['fill','Stretch']].map(([v,l])=>({label:l,on:(one.fit||'')===v,fn:()=>edit(()=>{one.fit=v||undefined})}))},
    one&&t==='image'&&{label:'Replace image…',fn:()=>replaceImage(one)},
    one&&t==='image'&&{label:'Copy image',fn:()=>copyImage(one)},
    one&&t==='image'&&{label:'Save image…',fn:()=>saveImage(one)},
    one&&t==='image'&&{label:'Reset to original size',fn:()=>resetImageSize(one)},
    one&&t==='image'&&one.crop&&{label:'Reset crop',fn:()=>edit(()=>resetCrop(one))},
    one&&t==='image'&&{label:'Image fit',sub:[['','Stretch'],['cover','Fill (crop to box)'],['contain','Fit (show all)']].map(([v,l])=>({label:l,on:(one.fit||'')===v&&!one.crop,fn:()=>edit(()=>{delete one.crop;if(v)one.fit=v;else delete one.fit})}))},
    one&&t==='link'&&{label:'Open link',fn:()=>openLink(one)},
    one&&t==='link'&&{label:'Edit link…',fn:doEdit('editlink')},
    its.some(i=>i.type==='connector')&&{label:'Line',sub:[...[['straight','Straight'],['elbow','Elbow'],['curved','Curved']].map(([v,l])=>({label:l,on:its.filter(i=>i.type==='connector').every(i=>(i.route||'straight')===v),fn:()=>edit(()=>its.forEach(i=>{if(i.type==='connector')i.route=v}))})),{sep:true},{label:'Change arrowheads',fn:doEdit('heads')},{label:'Dashed',on:its.filter(i=>i.type==='connector').every(i=>i.dash),fn:doEdit('dash')}]},
    one&&t==='frame'&&{label:J?'Select everything in section':'Select contents',fn:()=>{const k=withFrameKids([one]).filter(i=>i.id!==one.id&&!i.locked);if(k.length){sel=new Set(k.map(i=>i.id));render()}}},
    D&&one&&t==='frame'&&!one.instanceOf&&(one.layout?{label:'Remove auto layout',fn:doEdit('layout-off')}:{label:'Add auto layout',hint:SHIFT+'A',fn:doEdit('layout-on')}),
    D&&one&&t==='frame'&&!one.instanceOf&&(one.component?{label:'Create instance',fn:doEdit('instance')}:{label:'Create component',hint:ALT+MOD+'K',fn:doEdit('component')}),
    D&&one&&one.instanceOf&&{label:'Go to main component',fn:doEdit('gomain')},
    D&&one&&one.instanceOf&&{label:'Detach instance',hint:ALT+MOD+'B',fn:doEdit('detach')},
    {sep:true},
    {label:'Bring to front',hint:ALT+MOD+']',fn:doEdit('front')},
    {label:'Bring forward',hint:MOD+']',fn:doEdit('forward')},
    {label:'Send backward',hint:MOD+'[',fn:doEdit('backward')},
    {label:'Send to back',hint:ALT+MOD+'[',fn:doEdit('back')},
    {sep:true},
    its.length>1&&unitsOf(its).length>1&&{label:'Arrange',sub:arrangeItems()},
    its.length>1&&(grouped?{label:'Ungroup',hint:SHIFT+MOD+'G',fn:doEdit('ungroup')}:{label:'Group selection',hint:MOD+'G',fn:doEdit('group')}),
    nonConn.length&&!J&&{label:'Frame selection',hint:ALT+MOD+'G',fn:doEdit('wrap')},
    nonConn.length&&D&&!(one&&t==='frame')&&{label:'Add auto layout',hint:SHIFT+'A',fn:doEdit('wrap-layout')},
    J&&!frames.length&&{label:'Wrap in section',fn:doEdit('jsection')},
    {sep:true},
    {label:'Flip horizontal',hint:SHIFT+'H',fn:()=>flipSel('x')},
    {label:'Flip vertical',hint:SHIFT+'V',fn:()=>flipSel('y')},
    {sep:true},
    maskId?{label:'Remove mask',fn:()=>removeMask(maskId)}:nonConn.length>1&&{label:'Use as mask',hint:ALT+MOD+'M',fn:useAsMask},
    {sep:true},
    {label:allHidden?'Show':'Hide',hint:SHIFT+MOD+'H',fn:toggleHide},
    {label:allLocked?'Unlock':'Lock',hint:SHIFT+MOD+'L',fn:()=>edit(toggleLock)},
    one&&{label:'Rename…',fn:()=>renameSel(one)},
    {sep:true},
    {label:'Copy properties',hint:ALT+MOD+'C',fn:copyProps},
    {label:'Paste properties',hint:ALT+MOD+'V',fn:pasteProps,disabled:!propClip},
    {sep:true},
    {label:'Export selection',sub:[{label:'PNG',fn:()=>exportSel('png')},{label:'SVG',fn:()=>exportSel('svg')},{label:'PDF',fn:()=>exportSel('pdf')}]},
    {label:'Zoom to selection',hint:SHIFT+'2',fn:zoomToSel},
  ]}
function canvasMenu(w){const hidden=ctx.items.filter(i=>i.hidden).length;return[
  {label:'Paste here',hint:MOD+'V',fn:()=>pasteHere(w)},
  {label:'Add image here…',fn:()=>pickImage(f=>addImageFile(f,w))},
  {sep:true},
  {label:'Select all',hint:MOD+'A',fn:()=>{sel=new Set(ctx.items.filter(i=>!i.locked&&!i.hidden).map(i=>i.id));render()}},
  hidden&&{label:`Show hidden items (${hidden})`,fn:showAllHidden},
  {sep:true},
  {label:'Zoom to fit',hint:SHIFT+'1',fn:()=>fit(true)},
  {label:'Zoom to 100%',hint:MOD+'0',fn:()=>zoomTo(1,innerWidth/2,innerHeight/2)},
  mode!=='present'&&{label:'Dot grid',hint:MOD+"'",on:S.grid!==false,fn:toggleGrid},
  mode!=='jam'&&{label:'Rulers',hint:SHIFT+'R',on:!!S.rulers,fn:toggleRulers},
  mode!=='jam'&&(ctx.guides||[]).length&&{label:'Remove all guides',fn:()=>{ctx.guides=[];save();render()}},
  mode==='present'&&{sep:true},
  mode==='present'&&{label:'Play from this slide',hint:'P',fn:play},
]}
let lpT=0,lpAt=0;
function openCanvasMenu(x,y,e){if(editing)endEdit();const w=toW(x,y);
  let tg=e&&e.target;if(!tg||tg===stage||!tg.isConnected)tg=document.elementFromPoint(x,y)||stage;
  let it=hitItem({target:tg,clientX:x,clientY:y});
  if(it&&mode==='jam'&&it.type==='frame'&&!(tg.dataset&&tg.dataset.flabel)&&!sel.has(it.id))it=null;
  if(it){if(!sel.has(it.id))sel=expandGroups(new Set([it.id]))}else sel.clear();
  setTool('select');render();ctxMenu({x,y},it?itemMenu(w):canvasMenu(w))}
stage.addEventListener('contextmenu',e=>{e.preventDefault();clearTimeout(lpT);if(Date.now()-lpAt<1000)return;if(act&&act.moved)return;act=null;marq=null;draft=null;openCanvasMenu(e.clientX,e.clientY,e)});
$('#left').addEventListener('contextmenu',e=>{{const pe=e.target.closest('[data-page]');if(pe){e.preventDefault();const i=+pe.dataset.page;ctxMenu({x:e.clientX,y:e.clientY},[{label:'Rename page',fn:()=>{if(!file.pages){file.pages=[{id:'pg0',name:'Page 1'}];file.page=0}renamePage(i)}},{label:'Add page',fn:addPage},file.pages&&file.pages.length>1&&{label:'Delete page',fn:()=>deletePage(i)}].filter(Boolean));return}}const l=e.target.closest('[data-layer]');if(!l)return;e.preventDefault();const id=l.dataset.layer;if(!sel.has(id))sel=new Set([id]);render();ctxMenu({x:e.clientX,y:e.clientY},itemMenu(centerW()))});
function autoInk(){if(mode!=='present')return'#1f1d1a';const c=hex(ctx.bg||'#ffffff');const r=parseInt(c.slice(1,3),16),g=parseInt(c.slice(3,5),16),b=parseInt(c.slice(5,7),16);return(0.299*r+0.587*g+0.114*b)<140?'#ffffff':'#1f1d1a'}
const centerW=()=>{const a=visibleArea();return toW(a.x+a.w/2,a.y+a.h/2)};

/* ---------- images ---------- */
$('#imgIn').onchange=e=>{const fs=[...e.target.files];if(fs.length)placeMedia(fs.map(f=>({file:f})),centerW());e.target.value=''};
$('#vidIn').onchange=e=>{const fs=[...e.target.files];if(fs.length)placeMedia(fs.map(f=>({file:f})),centerW());e.target.value=''};
/* Drop anything onto an open board: any number of images and videos from File Explorer (laid out in a grid),
   and images or videos dragged out of a web page — the file itself when the browser hands it over, else fetched from
   its address. A site that doesn't allow a copy leaves the picture/video loading from the web; a plain web link
   becomes a link card. Driftboard .json/.zip files still import. */
const isImageFile=f=>!!f&&(/^image\//.test(f.type||'')||/\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)$/i.test(f.name||''));
const IMG_URL_RE=/\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)$/i;
const boardOpen=()=>!!(S.active!=='home'&&file&&ctx);
const dropTypes=e=>[...((e.dataTransfer&&e.dataTransfer.types)||[])];
let innerDrag=false;document.addEventListener('dragstart',()=>{innerDrag=true});document.addEventListener('dragend',()=>{innerDrag=false});
const outsideDrag=e=>{if(innerDrag)return false;const t=dropTypes(e);return t.length>0};
const inField=e=>!!(e.target&&e.target.closest&&e.target.closest('input,textarea,select,[contenteditable="true"]'));
document.addEventListener('dragover',e=>{if(!boardOpen()||inField(e)||!outsideDrag(e))return;e.preventDefault();e.dataTransfer.dropEffect='copy';document.body.classList.add('dropping')});
document.addEventListener('dragleave',e=>{if(!e.relatedTarget||e.relatedTarget===document.documentElement)document.body.classList.remove('dropping')});
document.addEventListener('drop',e=>{document.body.classList.remove('dropping');if(!boardOpen()||inField(e)||!outsideDrag(e))return;e.preventDefault();
  const r=stage.getBoundingClientRect(),onStage=e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom;
  dropOnBoard(e.dataTransfer,onStage?toW(e.clientX,e.clientY):centerW())});
// the dragged picture or video in a page fragment (largest srcset candidate wins)
function mediaFromHtml(html,base){if(!html)return null;let d;try{d=new DOMParser().parseFromString(html,'text/html')}catch(e){return null}
  const abs=u=>{try{return new URL(u,base||undefined).href}catch(e){return /^(https?:|data:|blob:)/i.test(u)?u:''}};
  const v=d.querySelector('video');if(v){const s=v.getAttribute('src')||(v.querySelector('source[src]')||{getAttribute:()=>''}).getAttribute('src');if(s&&abs(s))return{url:abs(s),kind:'video'}}
  const im=d.querySelector('img');if(im){let s=im.getAttribute('src')||'';const ss=im.getAttribute('srcset');
    if(ss){let best=0;for(const c of ss.split(/,\s+/)){const [u,wd]=c.trim().split(/\s+/);const n=parseFloat(wd)||1;if(u&&n>=best){best=n;s=u}}}
    if(s&&abs(s))return{url:abs(s),kind:'image'}}
  return null}
const kindOfUrl=u=>{if(/^https:\/\/cdn\.midjourney\.com\/video\//i.test(u))return'video';if(/^data:image\//i.test(u))return'image';if(/^data:video\//i.test(u))return'video';let p=u;try{p=new URL(u).pathname}catch(e){}return VIDEO_RE.test(p)?'video':IMG_URL_RE.test(p)?'image':''};
async function dropOnBoard(dt,at){const files=[...(dt.files||[])];
  const media=files.filter(f=>isImageFile(f)||isVideoFile(f));
  if(!media.length&&files.some(f=>/\.(json|zip)$/i.test(f.name)))return importFiles(files);
  if(media.length){if(media.length<files.length)toast(`Skipped ${files.length-media.length} file(s) that aren't images or videos`);return placeMedia(media.map(f=>({file:f})),at)}
  if(files.length){toast('Only images, videos and Driftboard files can be dropped here');return}
  const uri=(dt.getData('text/uri-list')||'').split(/\r?\n/).map(s=>s.trim()).find(s=>s&&!s.startsWith('#'))||'';
  const txt=(dt.getData('text/plain')||'').trim();
  let list=[];const m=mediaFromHtml(dt.getData('text/html'),uri);if(m)list.push(m);
  if(!list.length)list=payloadMedia(dt);
  if(!list.length){const u=uri||(/^(https?:|data:)\S+$/i.test(txt)?txt:'');if(u)list.push({url:u,kind:kindOfUrl(u)})}
  if(!list.length){toast("Couldn't find a picture or video in that drag");console.warn('drop: nothing usable',[...dt.types]);return}
  return placeMedia(list.map(x=>({...x,url:fullSizeUrl(x.url)})),at)}
// sites that drag their own data (Midjourney sends {"url":"https://cdn.midjourney.com/<job>/0_0.png",…} as application/json/internal):
// any picture or video address found in the drag's other data
function payloadMedia(dt){const out=[],seen=new Set();
  const add=(u,k)=>{if(typeof u!=='string'||!/^https?:\/\//i.test(u)||seen.has(u))return;const kind=k||kindOfUrl(u);if(!kind)return;seen.add(u);out.push({url:u,kind})};
  const walk=(v,d)=>{if(d>6||v==null)return;if(typeof v==='string'){add(v);return}if(Array.isArray(v)){v.forEach(x=>walk(x,d+1));return}
    if(typeof v==='object'){const k=/video/i.test(v.type||'')?'video':/image/i.test(v.type||'')?'image':'';for(const key of ['url','src','video_url','videoUrl','image_url','imageUrl','full','original'])if(typeof v[key]==='string'&&/^https?:/i.test(v[key]))add(v[key],kindOfUrl(v[key])||k);
      for(const x of Object.values(v))walk(x,d+1)}};
  for(const t of dt.types){if(t==='Files'||t==='text/html'||t==='text/uri-list')continue;let s='';try{s=dt.getData(t)}catch(e){}if(!s||s.length>2e6)continue;
    let j;try{j=JSON.parse(s)}catch(e){j=undefined}if(j!==undefined)walk(j,0);else(s.match(/https?:\/\/[^\s"'<>]+/g)||[]).forEach(u=>add(u))}
  return out}
// prefer the original over a site's preview size (Midjourney: 0_1_640_N.webp → 0_1.png)
function fullSizeUrl(u){const m=/^(https:\/\/cdn\.midjourney\.com\/[0-9a-f-]{36}\/)(\d+_\d+)_\d+_N\.(?:webp|png|jpe?g)(?:\?.*)?$/i.exec(u||'');return m?m[1]+m[2]+'.png':u}
function imgSize(url){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>res({w:im.naturalWidth||400,h:im.naturalHeight||300});im.onerror=()=>rej(new Error('image'));im.src=url})}
const urlName=u=>{try{return decodeURIComponent(new URL(u).pathname.split('/').pop())||''}catch(e){return''}};
// turn one dropped/picked thing into the fields of a new item ({type,src,w,h,…}), or a link card ({type:'link'})
async function mediaItem(x){
  if(x.file){const f=x.file;
    if(isVideoFile(f)&&!isImageFile(f)){const {src,meta}=await readVideo(f);const o={type:'video',src,w:meta.w,h:meta.h,vw:meta.w,vh:meta.h};if(meta.poster)o.poster=meta.poster;if(meta.dur)o.dur=Math.round(meta.dur*100)/100;return o}
    const src=await storeAsset(f,f.name);let s;try{s=await imgSize(await loadAsset(src.slice(7)))}catch(e){throw new Error('Could not read '+(f.name||'that image'))}return{type:'image',src,w:s.w,h:s.h}}
  const url=x.url;let blob=null;
  try{const r=await fetch(url,{mode:'cors',credentials:'omit'});if(r.ok)blob=await r.blob()}catch(e){}
  if(!blob&&/^https?:/i.test(url)&&window.driftNative&&driftNative.fetchUrl){try{const r=await driftNative.fetchUrl(url);if(r&&r.ok)blob=new Blob([r.buf],{type:(r.type||'').split(';')[0].trim()})}catch(e){console.warn('native fetch',e)}}
  if(blob){const ty=blob.type||'';const nm=urlName(url);
    if(/^video\//.test(ty)||(!/^image\//.test(ty)&&x.kind==='video'))return mediaItem({file:new File([blob],VIDEO_RE.test(nm)?nm:'video.'+(TYPE_EXT[ty]||'mp4'),{type:ty||'video/mp4'})});
    if(/^image\//.test(ty)||x.kind==='image')return mediaItem({file:new File([blob],IMG_URL_RE.test(nm)?nm:'image.'+(TYPE_EXT[ty]||'png'),{type:ty||'image/png'})});
    if(/^https?:/i.test(url))return{type:'link',url}}
  // the site doesn't allow a copy: show it straight from the web
  if(/^blob:/i.test(url))throw new Error("That page didn't hand over the file");
  if(x.kind!=='video'){try{const s=await imgSize(url);return{type:'image',src:url,w:s.w,h:s.h,live:true}}catch(e){}}
  if(x.kind!=='image'){try{const meta=await probeVideo(url);const o={type:'video',src:url,w:meta.w,h:meta.h,vw:meta.w,vh:meta.h,live:true};if(meta.dur)o.dur=Math.round(meta.dur*100)/100;return o}catch(e){}}
  if(/^https:\/\/[^\/]*midjourney\.com\//i.test(url))throw new Error(window.driftNative?(driftNative.fetchUrl?'Midjourney refused the download':'Install desktop 1.7 to drop Midjourney pictures'):'Midjourney only lets the desktop app copy its pictures');
  if(/^https?:/i.test(url))return{type:'link',url};
  throw new Error('Could not get that '+(x.kind||'item'))}
// add images/videos (files or web addresses) centred on `at`, in a grid when there are several
async function placeMedia(list,at){if(!list.length)return;const many=list.length>1;
  const vids_=list.filter(x=>x.file?isVideoFile(x.file)&&!isImageFile(x.file):x.kind==='video').length;
  toast(many?`Adding ${list.length} items…`:vids_?'Adding video…':'Adding image…');
  const got=[];let bad=0,live=0,lastErr='';
  for(const x of list){try{got.push(await mediaItem(x))}catch(e){bad++;lastErr=e.message||''}}
  if(!got.length){toast(lastErr||'Could not add that');return}
  const items=[];const gap=mode==='jam'?24:20;
  const sized=got.filter(o=>o.type!=='link').map(o=>{const maxW=mode==='present'?(many?480:960):o.type==='video'?640:480;const w=Math.max(1,o.w||400),h=Math.max(1,o.h||300);const dw=Math.min(w,maxW);return{o,w:dw,h:dw*h/w}});
  const cols=Math.max(1,Math.ceil(Math.sqrt(sized.length*1.5)));const rows=[];for(let i=0;i<sized.length;i+=cols)rows.push(sized.slice(i,i+cols));
  const rowW=r=>r.reduce((a,b)=>a+b.w,0)+gap*(r.length-1),rowH=r=>Math.max(...r.map(b=>b.h));
  const totH=rows.reduce((a,r)=>a+rowH(r),0)+gap*Math.max(0,rows.length-1);let y=at.y-totH/2;
  for(const r of rows){let x=at.x-rowW(r)/2;const rh=rowH(r);for(const b of r){const {live:lv,...o}=b.o;if(lv)live++;items.push({id:uid(),...o,x,y:y+(rh-b.h)/2,w:b.w,h:b.h});x+=b.w+gap}y+=rh+gap}
  for(const o of got.filter(o=>o.type==='link')){const url=safeUrl(o.url);if(url==='about:blank')continue;items.push({id:uid(),type:'link',url,title:'',x:at.x-170,y:y,w:340,h:92});y+=92+gap}
  if(!items.length){toast(lastErr||'Could not add that');return}
  snapshot();ctx.items.push(...items);sel=new Set(items.map(i=>i.id));setTool('select');save();render();
  const msg=[];if(bad)msg.push(`${bad} couldn't be added${lastErr?' ('+lastErr+')':''}`);if(live)msg.push(live>1?`${live} load from the web (those sites don't allow saving a copy)`:"It loads from the web (that site doesn't allow saving a copy)");
  toast(msg.length?msg.join('. '):many?`Added ${items.length} items`:items[0].type==='video'?'Video added. Press play, or double-click it':items[0].type==='link'?'Link added':'Image added')}
function addImageFile(f,at){if(f)return placeMedia([{file:f}],at)}

/* ---------- videos ----------
   A video item plays right on the board. Its file is stored like an image (original bytes, 'assets/<sha1>.mp4'), and
   `poster` is a still frame (an image asset) drawn far zoomed out, on Home cards and in exports.
   On the live canvas each video is one lasting <video> (kept in `vids`) that is moved into its item's
   <foreignObject data-vslot> after every draw, so moving, resizing or restyling never restarts playback. */
let liveDraw=false,playDraw=false;
const vids=new Map();
const isVideoFile=f=>!!f&&(/^video\//.test(f.type||'')||VIDEO_RE.test(f.name||''));
const fmtT=t=>{t=Math.max(0,t||0);const h=Math.floor(t/3600),m=Math.floor(t/60)%60,s=Math.floor(t%60);return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s).padStart(2,'0')};
const VI={play:'<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>',pause:'<svg viewBox="0 0 24 24"><path d="M6.5 5h4v14h-4zM13.5 5h4v14h-4z" fill="currentColor"/></svg>',
  vol:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11"/></svg>',
  mute:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M16 9.5l5 5M21 9.5l-5 5"/></svg>',
  fs:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>'};
const vidFit=it=>it.fit==='cover'?'cover':it.fit==='fill'?'fill':'contain';
const vidU=it=>Math.max(12,Math.min(44,Math.min(it.w,it.h*16/9)*.065));// control size, in board units
function videoSVG(it,id,op){const {x,y,w,h}=it;
  const border=it.stroke&&it.stroke!=='none'&&(+it.sw||1)?(()=>{const sw=+it.sw||1;const g=it.strokeAlign==='inside'?-sw/2:it.strokeAlign==='outside'?sw/2:0;return`<path d="${boxShapePath(it,false,null,g)}" fill="none" ${strokeAttr(it,'none')}/>`})():'';
  const bg=`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#111"/>`;
  if(playDraw){const u=srcOf(it.src);const p=it.poster?srcOf(it.poster):'';
    return`<g ${id}${op}>${bg}${u?`<foreignObject x="${x}" y="${y}" width="${w}" height="${h}"><video xmlns="http://www.w3.org/1999/xhtml" src="${esc(u)}"${p?` poster="${esc(p)}"`:''} controls="" playsinline="" preload="auto"${it.loop?' loop=""':''}${it.muted?' muted=""':''}${it.autoplay?' data-auto="1"':''} style="width:100%;height:100%;display:block;background:#000;object-fit:${vidFit(it)}"></video></foreignObject>`:''}${border}</g>`}
  const px=Math.max(w,h)*(lodZ||1)*(devicePixelRatio||1);
  if(liveDraw&&!noAssets&&px>=60)return`<g ${id}${op}>${bg}<foreignObject data-vslot="${it.id}" x="${x}" y="${y}" width="${w}" height="${h}"></foreignObject>${border}</g>`;
  // a still: the cover frame with a play badge (far zoom, Home cards, exports, presenter view)
  const ph=it.poster?srcOf(it.poster,lodZ?px:0):'';const r=Math.max(4,Math.min(w,h)*.11),cx=x+w/2,cy=y+h/2;
  return`<g ${id}${op}>${bg}${ph?`<image href="${esc(ph)}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="${it.fit==='cover'?'xMidYMid slice':it.fit==='fill'?'none':'xMidYMid meet'}"/>`:''}<circle cx="${cx}" cy="${cy}" r="${r}" fill="#000" fill-opacity=".55"/><path d="M${cx-r*.32},${cy-r*.48}L${cx+r*.52},${cy}L${cx-r*.32},${cy+r*.48}Z" fill="#fff"/>${border}</g>`}
function vidFor(it){let o=vids.get(it.id);if(o)return o;
  const wrap=document.createElement('div');wrap.className='vwrap';
  wrap.innerHTML=`<video playsinline preload="metadata"></video><button class="vbig" data-v="play" tabindex="-1" title="Play">${VI.play}</button><div class="vbar"><button data-v="play" tabindex="-1" title="Play / pause">${VI.play}</button><div class="vtrack" data-v="seek"><div class="vrail"><div class="vfill"></div></div></div><span class="vtime">0:00</span><button data-v="mute" tabindex="-1" title="Mute">${VI.vol}</button><button data-v="fs" tabindex="-1" title="Full screen">${VI.fs}</button></div>`;
  const v=wrap.firstChild,fill=wrap.querySelector('.vfill'),time=wrap.querySelector('.vtime');
  o={id:it.id,wrap,v,src:'',poster:null,muted:null};vids.set(it.id,o);
  const tick=()=>{const d=isFinite(v.duration)?v.duration:0;fill.style.width=(d?v.currentTime/d*100:0)+'%';time.textContent=d?fmtT(v.currentTime)+' / '+fmtT(d):fmtT(v.currentTime)};
  const sync=()=>{wrap.classList.toggle('playing',!v.paused);wrap.querySelectorAll('[data-v=play]').forEach(b=>b.innerHTML=v.paused?VI.play:VI.pause);wrap.querySelector('[data-v=mute]').innerHTML=v.muted?VI.mute:VI.vol;tick()};
  ['play','pause','ended','volumechange','loadedmetadata','emptied'].forEach(t=>v.addEventListener(t,sync));v.addEventListener('timeupdate',tick);
  v.addEventListener('error',()=>{if(v.getAttribute('src'))toast("This video can't be played here. MP4 (H.264) or WebM work best.")});
  // the controls answer the pointer themselves; everything else on the video selects and drags it like any item
  for(const t of ['pointerdown','pointermove','pointerup','mousedown','touchstart','click','dblclick','contextmenu'])wrap.addEventListener(t,e=>{if(e.target.closest('[data-v]'))e.stopPropagation()});
  wrap.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-v]');if(!b)return;e.preventDefault();const a=b.dataset.v;
    if(a==='play')playPause(o);
    else if(a==='mute')v.muted=!v.muted;
    else if(a==='fs'){const r=v.requestFullscreen||v.webkitRequestFullscreen;if(r)Promise.resolve(r.call(v)).catch(()=>{})}
    else if(a==='seek'){const at=ev=>{const r=b.getBoundingClientRect();const d=isFinite(v.duration)?v.duration:0;if(d&&r.width)v.currentTime=Math.max(0,Math.min(1,(ev.clientX-r.left)/r.width))*d;tick()};
      at(e);try{b.setPointerCapture(e.pointerId)}catch(_){}const mv=ev=>{ev.stopPropagation();at(ev)};b.addEventListener('pointermove',mv);
      const up=()=>{b.removeEventListener('pointermove',mv);b.removeEventListener('pointerup',up);b.removeEventListener('pointercancel',up)};b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up)}});
  return o}
document.addEventListener('fullscreenchange',()=>{for(const o of vids.values())o.v.controls=document.fullscreenElement===o.v});
// after each draw: put every on-screen video into its slot; videos no longer drawn are stopped and let go
function mountVideos(){const seen=new Set();
  for(const fo of world.querySelectorAll('foreignObject[data-vslot]')){const it=byId(fo.dataset.vslot);if(!it||it.type!=='video'||seen.has(it.id))continue;seen.add(it.id);const o=vidFor(it),v=o.v;
    const u=srcOf(it.src);if(u&&o.src!==u){o.src=u;v.src=u}
    const p=it.poster?srcOf(it.poster):'';if(p!==o.poster){o.poster=p;if(p)v.poster=p;else v.removeAttribute('poster')}
    v.loop=!!it.loop;if(o.muted!==!!it.muted){o.muted=!!it.muted;v.muted=o.muted}
    v.style.objectFit=vidFit(it);o.wrap.style.setProperty('--u',vidU(it)+'px');o.wrap.classList.toggle('sel',sel.has(it.id));
    if(o.wrap.parentNode!==fo)fo.appendChild(o.wrap)}
  for(const [id,o] of vids)if(!seen.has(id)){o.v.pause();o.v.removeAttribute('src');o.v.load();o.wrap.remove();vids.delete(id)}}
function pauseVideos(){for(const o of vids.values())o.v.pause()}
function playPause(o){const v=o.v;if(v.paused){if(v.ended)v.currentTime=0;v.play().catch(e=>{if(e&&e.name!=='AbortError')toast('Could not play this video: '+e.message)})}else v.pause()}
const vidPlaying=it=>{const o=vids.get(it.id);return!!o&&!o.v.paused};
function toggleVideo(it){const o=vids.get(it.id);if(!o){toast('Zoom in to play this video');return}playPause(o)}
// the presentation player gets plain <video controls>; clicks on them don't change slides
function playerVideos(svg){for(const v of svg.querySelectorAll('video')){if(v.dataset.auto)v.play().catch(()=>{});v.addEventListener('click',e=>e.stopPropagation())}}
// a still of the frame on screen, kept as an image asset
async function frameAsset(v){const c=document.createElement('canvas');c.width=v.videoWidth;c.height=v.videoHeight;c.getContext('2d').drawImage(v,0,0,c.width,c.height);
  const b=await new Promise(r=>c.toBlob(r,'image/webp',.9));if(!b)throw new Error('no frame');return storeAsset(b,'cover.webp')}
// read size and length, and grab a cover frame a little way in
function probeVideo(url){return new Promise((res,rej)=>{
  const bad="This video can't be played here. MP4 (H.264) or WebM work best.";if(!url)return rej(new Error('Could not read that video'));
  const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';let done=false;
  const fail=m=>{if(done)return;done=true;clearTimeout(t);v.removeAttribute('src');v.load();rej(new Error(m||bad))};const t=setTimeout(()=>fail(),30000);
  v.onerror=()=>fail();
  v.onloadedmetadata=()=>{if(!v.videoWidth)return fail("This video's picture can't be shown here (it may be HEVC / H.265). MP4 (H.264) or WebM work best.");const d=isFinite(v.duration)?v.duration:0;v.currentTime=Math.min(d*.1,1)||0};
  v.onseeked=async()=>{if(done)return;done=true;clearTimeout(t);let poster=null;try{poster=await frameAsset(v)}catch(e){console.warn('video cover',e)}
    const d=isFinite(v.duration)?v.duration:0;res({w:v.videoWidth,h:v.videoHeight,dur:d,poster});v.removeAttribute('src');v.load()};
  v.src=url})}
async function readVideo(f){const src=await storeAsset(f,f.name||('video.'+(TYPE_EXT[f.type]||'mp4')));return{src,meta:await probeVideo(await loadAsset(src.slice(7)))}}
function addVideoFile(f,at){if(f)return placeMedia([{file:f}],at)}
function replaceVideo(it){const inp=document.createElement('input');inp.type='file';inp.accept='video/*,.mp4,.m4v,.webm,.mov,.ogv,.mkv';
  inp.onchange=async()=>{const f=inp.files[0];if(!f)return;toast('Replacing video…');let r;try{r=await readVideo(f)}catch(e){toast(e.message||'Could not read that video');return}
    edit(()=>{const {src,meta}=r;it.src=src;it.vw=meta.w;it.vh=meta.h;if(meta.poster)it.poster=meta.poster;else delete it.poster;if(meta.dur)it.dur=Math.round(meta.dur*100)/100;it.h=it.w*meta.h/meta.w})};inp.click()}
function resetVideoSize(it){if(!it.vw||!it.vh)return;edit(()=>{const cx=it.x+it.w/2,cy=it.y+it.h/2;it.w=it.vw;it.h=it.vh;it.x=cx-it.w/2;it.y=cy-it.h/2})}
async function videoCoverFromNow(it){const o=vids.get(it.id);if(!o||!o.v.videoWidth){toast('Zoom in and play the video to pick a frame');return}
  try{const p=await frameAsset(o.v);edit(()=>{it.poster=p});toast('Cover updated')}catch(e){toast('Could not grab that frame')}}

/* ---------- open files, tabs & home ---------- */
const KIND_NAME={jam:'Jam',design:'Design',present:'Deck'};
const FOLDER_SVG='<svg class="fi" viewBox="0 0 24 24"><path d="M3 6a1 1 0 011-1h5l2 2h9a1 1 0 011 1v10a1 1 0 01-1 1H4a1 1 0 01-1-1z"/></svg>';
let homeView={folder:null,filter:'all',sort:'updated'};const homeSel=new Set();let homeShown=[],homeAnchor=null;
function selFiles(){return[...homeSel].map(id=>S.files.find(f=>f.id===id)).filter(Boolean)}
function deleteFiles(ids){const fs=ids.map(id=>S.files.find(f=>f.id===id)).filter(Boolean);if(!fs.length)return;
  if(!confirm(fs.length===1?`Delete “${fs[0].name}”? This can't be undone.`:`Delete ${fs.length} boards? This can't be undone.\n\n${fs.slice(0,8).map(f=>'• '+f.name).join('\n')}${fs.length>8?'\n…':''}`))return;
  const gone=new Set(fs.map(f=>f.id));S.files=S.files.filter(f=>!gone.has(f.id));S.open=S.open.filter(x=>!gone.has(x));gone.forEach(id=>homeSel.delete(id));
  if(gone.has(S.active)){file=null;const next=S.open[S.open.length-1];if(next)openFile(next);else goHome()}else{renderTabs();if(S.active==='home')renderHome()}persist();toast(fs.length===1?'Deleted':`Deleted ${fs.length} boards`)}
function moveFiles(ids){const fs=ids.map(id=>S.files.find(f=>f.id===id)).filter(Boolean);if(!fs.length)return;pickFolder(fs.length===1?fs[0].folder||null:null,to=>{fs.forEach(f=>f.folder=to);homeSel.clear();persist();renderHome();toast(fs.length===1?'Moved':`Moved ${fs.length} boards`)},fs.length===1?fs[0].id:null)}
function selCtx(anchor){const n=homeSel.size;ctxMenu(anchor,[{label:`Move ${n} boards to folder…`,fn:()=>moveFiles([...homeSel])},{label:`Download ${n} boards`,fn:()=>{const fs=selFiles();exportBundle('driftboard-'+fs.length+'-boards',{driftboard:3,files:fs},fs)}},{label:'Clear selection',fn:()=>{homeSel.clear();renderHome()}},{label:`Delete ${n} boards`,danger:true,fn:()=>deleteFiles([...homeSel])}])}
function setBodyMode(){pauseVideos();document.body.className=(S.active==='home'?'home ':'has-file ')+'mode-'+mode+(window.driftNative?' native':'');applySides()}
function openFile(id){{const f0=S.files.find(x=>x.id===id);if(f0&&lazyFiles.has(f0)){ensureBody(f0).then(()=>openFile(id),e=>toast('Could not open “'+f0.name+'”: '+e.message));return}}
  endEdit();stopZoom();if(file&&S.active!=='home')file.view={...view};const f=S.files.find(x=>x.id===id);if(!f)return;if(f!==file||S.active==='home')stashScene();file=f;normalizeFile(f);
  if(!S.open.includes(id))S.open.push(id);S.active=id;
  mode=file.kind;setBodyMode();buildTools();
  if(mode==='present'){file.cur=Math.min(file.cur||0,file.slides.length-1)}
  ctx=mode==='present'?file.slides[file.cur||0]:file;
  sel.clear();updUndo();lastLeftKey=lastRightKey='';
  document.title=file.name+' · Driftboard';
  if(file.view)view={...file.view};else{view={x:innerWidth/2,y:innerHeight/2,z:1};requestAnimationFrame(fit)}
  restoreScene();
  // opening only touches the small 'meta' record: re-saving a big board here took seconds and made its Home card redraw
  renderTabs();applyLayouts();persist();render();prefetchPreviews(file)}
function goHome(){endEdit();stopZoom();if(file&&S.active!=='home'){file.view={...view};stashScene()}S.active='home';setBodyMode();document.title='Driftboard';renderTabs();renderHome();persist()}
function closeTab(id){const i=S.open.indexOf(id);if(i<0)return;{const f=S.files.find(x=>x.id===id);if(f){bodyUsed.set(f,Date.now());unstash(f)}releaseLater()}if(S.active===id&&file){file.view={...view}}S.open.splice(i,1);
  if(S.active===id){const next=S.open[i]||S.open[i-1];if(next)openFile(next);else goHome()}else renderTabs();persist()}
function renderTabs(){$('#homeBtn').classList.toggle('on',S.active==='home');
  $('#tabstrip').innerHTML=S.open.map(id=>{const f=S.files.find(x=>x.id===id);if(!f)return'';return`<div class="tab ${S.active===id?'on':''}" data-tab="${id}" title="${esc(f.name)}"><span class="dot k-${f.kind}"></span><span class="nm">${esc(f.name)}</span><button class="x" data-close="${id}" title="Close tab">×</button></div>`}).join('');
  const on=$('#tabstrip .tab.on');if(on)on.scrollIntoView({block:'nearest',inline:'nearest'})}
// The Home button always lands on the top level of Home, from a board, a folder, Recent or a kind filter
$('#homeBtn').onclick=()=>{homeView.folder=null;homeView.filter='all';homeSel.clear();homeAnchor=null;ctxClose();$('#menu').classList.remove('show');goHome();const hm=$('#homeMain');if(hm)hm.scrollTop=0};
$('#tabstrip').addEventListener('click',e=>{const x=e.target.closest('[data-close]');if(x){e.stopPropagation();closeTab(x.dataset.close);return}const t=e.target.closest('[data-tab]');if(t&&t.dataset.tab!==S.active)openFile(t.dataset.tab)});
$('#tabstrip').addEventListener('auxclick',e=>{const t=e.target.closest('[data-tab]');if(t&&e.button===1)closeTab(t.dataset.tab)});
$('#tabstrip').addEventListener('dblclick',e=>{const t=e.target.closest('[data-tab]');if(t&&t.dataset.tab===S.active&&!e.target.closest('[data-close]'))renameFile()});

// folders
const folderById=id=>S.folders.find(f=>f.id===id);
const subfolders=id=>S.folders.filter(f=>(f.parent||null)===(id||null)).sort((a,b)=>a.name.localeCompare(b.name));
function folderPath(id){const p=[];let f=folderById(id);while(f){p.unshift(f);f=folderById(f.parent)}return p}
function isInside(id,ancestor){let f=folderById(id);while(f){if(f.id===ancestor)return true;f=folderById(f.parent)}return false}
function countIn(id){return S.files.filter(f=>(f.folder||null)===id).length+S.folders.filter(f=>f.parent===id).length}
async function newFolder(parent){const n=await ask('Folder name','New folder');if(!n||!n.trim())return;S.folders.push({id:uid(),name:n.trim(),parent:parent||null});persist();renderHome()}
function deleteFolder(id){const f=folderById(id);if(!f)return;if(!confirm(`Delete the folder “${f.name}”? Anything inside it moves up to ${f.parent?'“'+folderById(f.parent).name+'”':'Home'}.`))return;
  S.files.forEach(x=>{if(x.folder===id)x.folder=f.parent||null});S.folders.forEach(x=>{if(x.parent===id)x.parent=f.parent||null});S.folders=S.folders.filter(x=>x!==f);if(homeView.folder===id)homeView.folder=f.parent||null;persist();renderHome()}
async function renameFolder(id){const f=folderById(id);const n=await ask('Folder name',f.name);if(n&&n.trim()){f.name=n.trim();persist();renderHome()}}

// thumbnails (cached by last edit time)
const thumbCache=new Map();
// Home card previews: each board is drawn once into a small picture (kept in IndexedDB as 'bthumb:<id>'),
// so Home shows plain <img>s instead of thousands of live SVG nodes per card.
const TH_W=640,TH_H=400;let thumbCss=null;const thumbQ=[],thumbQd=new Set();let thumbBusy=false;
// Card pictures include the board's images (from their small 'mini:' previews). Until those exist the card is drawn
// without them, and it is redrawn once the previews are made in the background.
const THUMB_IMG_MAX=1500,TH_VER=2;
// a card picture is redrawn when the board is edited, re-imported with new content, or the way cards are drawn changes
const thumbKey=f=>f.id+':'+f.updated+':'+(f.importHash||'')+':'+TH_VER;
function thumbSVG(f){const key=thumbKey(f);if(thumbCache.has(key))return`<img data-tid="${f.id}" src="${thumbCache.get(key)}" alt="" draggable="false">`;
  queueThumb(f);return`<img data-tid="${f.id}" data-thumb="${f.id}" alt="" draggable="false" style="visibility:hidden">`}
function queueThumb(f){if(!thumbQd.has(f.id)){thumbQd.add(f.id);thumbQ.push(f)}if(!thumbBusy)setTimeout(thumbWork,0)}
// what a card shows: the first slide, or everything drawn on the board (hidden layers and clipped-away overflow left out)
function thumbPlan(f){let vb=null,list;
  if(f.kind==='present'){const s=f.slides&&f.slides[0];if(!s)return null;list=s.items;vb={x:0,y:0,w:SLIDE.w,h:SLIDE.h}}
  else{list=f.items||[];const r=shownBounds(list);if(r){const pad=Math.max(r.w,r.h)*.06+10;vb={x:r.x-pad,y:r.y-pad,w:r.w+pad*2,h:r.h+pad*2}}}
  if(!vb||!(vb.w>0&&vb.h>0))return null;const sc=Math.min(TH_W/vb.w,TH_H/vb.h);
  return{vb,list,sc,W:Math.max(1,Math.round(vb.w*sc)),H:Math.max(1,Math.round(vb.h*sc))}}
// the images a card needs, with the size each is drawn at on the card (px). Specks too small to see are skipped,
// and very busy boards keep only their largest images.
function thumbImages(f,sc){const px=new Map();
  imageRefs(f,(it,k)=>{const v=it[k];if(!isAsset(v)||it.hidden)return;const n=v.slice(7);if(VIDEO_RE.test(n))return;
    const c=k==='src'&&it.crop?Math.max(.01,Math.min(+it.crop.w||1,+it.crop.h||1)):1;const p=Math.max(+it.w||0,+it.h||0)*sc/c;if(p>(px.get(n)||0))px.set(n,p)});
  let ras=[],vec=[];for(const[n,p]of px){if(p<1.5)continue;(/\.(svg|gif)$/.test(n)?vec:ras).push({n,px:p})}
  if(ras.length>THUMB_IMG_MAX)ras=ras.sort((a,b)=>b.px-a.px).slice(0,THUMB_IMG_MAX);return{ras,vec}}
const thumbUpgrading=new Set();
function upgradeThumbLater(f,names){if(thumbUpgrading.has(f.id))return;thumbUpgrading.add(f.id);
  Promise.all(names.map(n=>ensurePreview(n,false))).then(()=>{thumbUpgrading.delete(f.id);if(!S.files.includes(f))return;thumbCache.delete(thumbKey(f));queueThumb(f)})}
// fonts for a card: an <img> of an SVG can't use the page's web fonts, so the board's Google fonts are embedded
const fontEmbeds=new Map();
function fontsOf(f){const set=new Set();const add=t=>{if(t&&t.font&&!FONTS[t.font]&&!GENERIC.has(t.font))set.add(t.font)};
  for(const list of itemLists(f))for(const i of list){if(i.hidden)continue;add(i);(i.runs||[]).forEach(add);if(i.cells)i.cells.forEach(r=>r.forEach(c=>{add(c);(c.runs||[]).forEach(add)}))}return[...set]}
function fontEmbed(fam){if(fontEmbeds.has(fam))return fontEmbeds.get(fam);
  const p=(async()=>{ensureFont(fam);const w=fontSheet.get(fam);if(!w)return'';
    const url=await Promise.race([w,new Promise(r=>setTimeout(()=>r(undefined),8000))]);if(url===undefined){fontEmbeds.delete(fam);return''}if(!url)return'';
    const css=await(await fetch(url)).text();let out='';
    for(const m of css.matchAll(/(?:\/\*\s*([\w-]+)\s*\*\/\s*)?@font-face\s*\{([^}]*)\}/g)){if(m[1]&&m[1]!=='latin'&&m[1]!=='latin-ext')continue;let body=m[2];
      for(const u of [...new Set(body.match(/https:[^)'"\s]+/g)||[])]){const r=await fetch(u);if(!r.ok)throw new Error('font '+r.status);body=body.split(u).join(await blobToDataURL(await r.blob()))}
      out+=`@font-face{${body}}`}
    return out})().catch(e=>{console.warn('card font',fam,e);fontEmbeds.delete(fam);return''});
  fontEmbeds.set(fam,p);return p}
async function thumbFontCss(f){const fams=fontsOf(f);if(!fams.length)return'';if(window.driftNative&&!localFonts)await loadLocalFonts();
  return(await Promise.all(fams.map(fontEmbed))).join('')}
function boardSVG(f,plan,css){const m=mode;mode=f.kind;noAssets=true;zFile=f;lodZ=plan.sc;// card scale: far-zoom detail (thinned paths)
  try{const{vb,W,H,list}=plan;const body=(f.kind==='present'?`<rect width="${SLIDE.w}" height="${SLIDE.h}" fill="${f.slides[0].bg||'#fff'}"/>`:'')+sceneSVG(list);
    if(thumbCss==null)thumbCss=exportCss();
    return{W,H,svg:`<svg xmlns="${NS}" width="${W}" height="${H}" viewBox="${vb.x} ${vb.y} ${vb.w} ${vb.h}"><style>${css||''}${thumbCss}</style>${$('#stage defs').outerHTML}${body}</svg>`}}
  finally{mode=m;noAssets=false;zFile=null;lodZ=0}}
async function makeBoardThumb(f){if(lazyFiles.has(f)){const rec=await DB.get('bthumb:'+f.id).catch(()=>null);if(rec&&rec.k===thumbKey(f)&&rec.b&&(rec.img||rec.n===0))return URL.createObjectURL(rec.b)}
  const was=lazyFiles.has(f);bodyHold++;try{return await makeBoardThumb0(f)}finally{bodyHold--;bodyUsed.set(f,Date.now());
    // read only to draw its card: let it go again right away, so drawing many cards never holds many boards
    if(was&&!bodyHold&&!persisting&&canRelease(f))dropBody(f);else releaseLater()}}
async function makeBoardThumb0(f){await ensureBody(f);const key=thumbKey(f);await loadHave();
  const plan=thumbPlan(f);if(!plan)return'';const{ras,vec}=thumbImages(f,plan.sc);const names=ras.map(x=>x.n);const ready=names.every(n=>prevHave.mini.has(n));
  const rec=await DB.get('bthumb:'+f.id).catch(()=>null);
  if(rec&&rec.k===key&&rec.b&&(rec.img||!names.length||!ready)){if(!rec.img&&names.length)upgradeThumbLater(f,names);else if(rec.n===undefined)DB.batch([['bthumb:'+f.id,{...rec,n:names.length}]]).catch(()=>{});return URL.createObjectURL(rec.b)}
  let img=false;const imgs=new Map();
  if(names.length&&ready){// the 1024 preview for images drawn bigger than the small one, else the small one
    const keys=ras.map(x=>(x.px>MINI*1.1&&prevHave.thumb.has(x.n)?'thumb:':'mini:')+x.n);const bs=await DB.getMany(keys);
    for(let i=0;i<names.length;i++){let b=bs[i];if(b==='orig')b=await DB.get('asset:'+names[i]);if(b)imgs.set(names[i],await blobToDataURL(b))}img=true}
  else if(names.length)upgradeThumbLater(f,names);
  if(vec.length){const bs=await DB.getMany(vec.map(x=>'asset:'+x.n));for(let i=0;i<vec.length;i++){const b=bs[i];if(b&&b.size<=4e6)imgs.set(vec[i].n,await blobToDataURL(b))}}
  const css=await thumbFontCss(f);
  thumbImgs=imgs;let d;try{d=boardSVG(f,plan,css)}finally{thumbImgs=null}const im=new Image();im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(d.svg);await im.decode();
  const c=document.createElement('canvas');c.width=d.W;c.height=d.H;c.getContext('2d').drawImage(im,0,0,d.W,d.H);
  const b=await new Promise(r=>c.toBlob(r,'image/webp',.85));if(!b)return'';if(thumbKey(f)===key)DB.batch([['bthumb:'+f.id,{k:key,u:f.updated,b,img,n:names.length}]]).catch(()=>{});return URL.createObjectURL(b)}
async function thumbWork(){if(thumbBusy)return;thumbBusy=true;
  try{while(thumbQ.length){// cards on screen first
      let i=thumbQ.findIndex(f=>{const el=document.querySelector(`img[data-thumb="${f.id}"]`);if(!el)return false;const r=el.getBoundingClientRect();return r.bottom>0&&r.top<innerHeight});if(i<0)i=0;
      const f=thumbQ.splice(i,1)[0];thumbQd.delete(f.id);if(!S.files.includes(f))continue;const key=thumbKey(f);if(thumbCache.has(key))continue;
      let u='';try{u=await makeBoardThumb(f)}catch(e){console.warn('preview',f.name,e)}
      for(const k of [...thumbCache.keys()])if(k.startsWith(f.id+':')){const o=thumbCache.get(k);if(o)URL.revokeObjectURL(o);thumbCache.delete(k)}
      thumbCache.set(key,u);
      for(const el of document.querySelectorAll(`img[data-tid="${f.id}"]`)){if(u){el.src=u;el.style.visibility=''}el.removeAttribute('data-thumb')}
      await new Promise(r=>setTimeout(r,0))}}
  finally{thumbBusy=false}}
function ago(t){const s=(Date.now()-t)/1000;if(s<60)return'just now';if(s<3600)return Math.floor(s/60)+' min ago';if(s<86400)return Math.floor(s/3600)+' h ago';if(s<86400*7)return Math.floor(s/86400)+' d ago';return new Date(t).toLocaleDateString()}
function renderHome(){
  // sidebar
  let h=`<div class="brand"><img src="icons/icon-192.png" alt="">Driftboard</div>`;
  const nav=(k,label,dot)=>`<button class="nav ${homeView.filter===k&&(k==='recent'||homeView.folder===null)?'on':''}" data-nav="${k}"${k==='all'?' data-droptop':''}>${dot?`<span class="dot k-${dot}"></span>`:''}${label}</button>`;
  h+=nav('recent','🕘 Recent')+nav('all','⌂ All files')+nav('jam','Jams','jam')+nav('design','Designs','design')+nav('present','Decks','present');
  h+=`<div class="navh" data-droptop>Folders <button data-newfolder="" title="New folder">＋</button></div><div class="tree" data-droptop>`;
  const walk=(pid,d)=>{for(const f of subfolders(pid)){h+=`<button class="nav ${homeView.folder===f.id&&homeView.filter!=='recent'?'on':''}" data-folder="${f.id}" draggable="true" data-dragfolder="${f.id}" style="--d:${d}">📁 <span style="overflow:hidden;text-overflow:ellipsis">${esc(f.name)}</span></button>`;walk(f.id,d+1)}};
  walk(null,0);if(!S.folders.length)h+=`<div class="emptyhome" style="padding:4px 10px;font-size:13px">No folders yet</div>`;else h+=`<div class="treehint">Drag folders to nest them. Drop here for top level.</div>`;
  h+=`</div><div class="navh">Data</div><button class="nav" data-hact="import">Open files or backup…</button><button class="nav" data-hact="importdir">Import a folder…</button><button class="nav" data-hact="backup">Back up everything</button><button class="nav only-native" data-hact="libloc">Library location…</button>`;
  $('#homeSide').innerHTML=h;
  // main
  const recent=homeView.filter==='recent';
  let m='<div class="crumbs">';
  if(recent)m+='<button>Recent</button>';
  else{m+=`<button data-folder="">${homeView.filter==='all'?'All files':{jam:'Jams',design:'Designs',present:'Decks'}[homeView.filter]}</button>`;for(const f of folderPath(homeView.folder))m+=`<span class="sl">/</span><button data-folder="${f.id}">${esc(f.name)}</button>`}
  m+='</div>';
  m+=`<div class="newrow"><button class="newbtn" data-new="jam"><span class="sq k-jam">✎</span>New Jam</button><button class="newbtn" data-new="design"><span class="sq k-design">#</span>New Design</button><button class="newbtn" data-new="present"><span class="sq k-present">▶</span>New Deck</button>${recent?'':`<button class="newbtn ghost" data-newfolder="${homeView.folder||''}"><span class="sq" style="background:#e9e4da;color:#6d675c">📁</span>New folder</button>`}</div>`;
  let files=S.files.filter(f=>recent||homeView.filter==='all'||f.kind===homeView.filter);
  if(!recent)files=files.filter(f=>(f.folder||null)===homeView.folder);
  files.sort(recent||homeView.sort==='updated'?(a,b)=>b.updated-a.updated:(a,b)=>a.name.localeCompare(b.name));
  if(recent)files=files.slice(0,24);
  if(!recent){const fs=subfolders(homeView.folder);if(fs.length){m+=`<div class="sect">Folders</div><div class="grid">`+fs.map(f=>`<div class="card folder" data-folder="${f.id}" data-dropfolder="${f.id}" draggable="true" data-dragfolder="${f.id}">${FOLDER_SVG}<div class="t"><b>${esc(f.name)}</b><small>${countIn(f.id)} item${countIn(f.id)===1?'':'s'}</small></div><button class="more" data-fmore="${f.id}" title="Folder options">⋯</button></div>`).join('')+'</div>'}}
  m+=`<div class="sect">${recent?'Recently edited':'Files'}${recent?'':` <select data-sort><option value="updated" ${homeView.sort==='updated'?'selected':''}>Last edited</option><option value="name" ${homeView.sort==='name'?'selected':''}>Name</option></select>`}</div>`;
  for(const id of [...homeSel])if(!S.files.some(f=>f.id===id))homeSel.delete(id);
  if(homeSel.size)m+=`<div class="selbar"><b>${homeSel.size} selected</b><button data-sact="all">Select all here</button><button data-sact="move">Move to folder…</button><button data-sact="download">Download</button><button data-sact="delete" class="danger">Delete</button><button data-sact="clear">Clear</button></div>`;
  else if(files.length>1)m+=`<div class="selhint">Tip: Ctrl+click (or Shift+click) boards to select several, then right-click for options.</div>`;
  homeShown=files.map(f=>f.id);
  if(files.length)m+='<div class="grid">'+files.map(f=>{const fp=f.folder?folderById(f.folder):null;return`<div class="card${homeSel.has(f.id)?' sel':''}" data-open="${f.id}" draggable="true" data-dragfile="${f.id}"><div class="th">${thumbSVG(f)}</div><div class="meta"><span class="dot k-${f.kind}"></span><div class="t"><b>${esc(f.name)}</b><small>${KIND_NAME[f.kind]} · ${ago(f.updated)}${recent&&fp?' · 📁 '+esc(fp.name):''}</small></div></div><button class="more" data-more="${f.id}" title="Options">⋯</button></div>`}).join('')+'</div>';
  else m+=`<div class="emptyhome">${recent?'Nothing yet. Make a Jam, Design or Deck above.':'This folder is empty. Make something above, or drag files onto a folder to move them.'}</div>`;
  $('#homeMain').innerHTML=m}
function homeClick(e){
  const g=k=>e.target.closest(`[data-${k}]`);let t;
  if(t=g('more')){e.stopPropagation();fileCtx(t.dataset.more,t);return}
  if(t=g('fmore')){e.stopPropagation();folderCtx(t.dataset.fmore,t);return}
  if(t=g('newfolder')){newFolder(t.dataset.newfolder||homeView.folder);return}
  if(t=g('new')){const f=t.dataset.new==='jam'||t.dataset.new==='design'||t.dataset.new==='present'?newFile(t.dataset.new):null;f.folder=homeView.filter==='recent'?null:homeView.folder;S.files.push(f);openFile(f.id);setTimeout(renameFile,50);return}
  if(t=g('sact')){const a=t.dataset.sact;if(a==='all'){homeShown.forEach(id=>homeSel.add(id));renderHome()}else if(a==='clear'){homeSel.clear();renderHome()}else if(a==='delete')deleteFiles([...homeSel]);else if(a==='move')moveFiles([...homeSel]);else if(a==='download'){const fs=selFiles();exportBundle('driftboard-'+fs.length+'-boards',{driftboard:3,files:fs},fs)}return}
  if(t=g('open')){const id=t.dataset.open;
    if(e.shiftKey&&homeAnchor&&homeShown.includes(homeAnchor)){const a=homeShown.indexOf(homeAnchor),b=homeShown.indexOf(id);homeShown.slice(Math.min(a,b),Math.max(a,b)+1).forEach(x=>homeSel.add(x));renderHome();return}
    if(e.ctrlKey||e.metaKey||e.shiftKey||homeSel.size){homeSel.has(id)?homeSel.delete(id):homeSel.add(id);homeAnchor=id;renderHome();return}
    openFile(id);return}
  if(t=g('nav')){homeView.filter=t.dataset.nav;homeView.folder=null;renderHome();return}
  if(t=g('folder')){if(homeView.filter==='recent')homeView.filter='all';homeView.folder=t.dataset.folder||null;renderHome();return}
  if(t=g('hact')){const a=t.dataset.hact;if(a==='import')$('#fileIn').click();else if(a==='importdir')startFolderImport();else if(a==='libloc')$('#libLoc').click();else backupAll();return}}
$('#home').addEventListener('click',homeClick);
$('#home').addEventListener('change',e=>{if(e.target.matches('[data-sort]')){homeView.sort=e.target.value;renderHome()}});
$('#home').addEventListener('contextmenu',e=>{const at={getBoundingClientRect:()=>({left:e.clientX,bottom:e.clientY,top:e.clientY,right:e.clientX})};const c=e.target.closest('[data-open]');const f=e.target.closest('.folder[data-folder],.tree [data-folder]');
  if(c){e.preventDefault();if(homeSel.size>1&&homeSel.has(c.dataset.open))selCtx(at);else fileCtx(c.dataset.open,at)}else if(f&&f.dataset.folder){e.preventDefault();folderCtx(f.dataset.folder,at)}});
addEventListener('keydown',e=>{if(S.active!=='home'||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName))return;if((e.key==='Delete'||e.key==='Backspace')&&homeSel.size){e.preventDefault();deleteFiles([...homeSel])}else if(e.key==='Escape'&&homeSel.size){homeSel.clear();renderHome()}else if((e.ctrlKey||e.metaKey)&&e.key==='a'&&homeShown.length){e.preventDefault();homeShown.forEach(id=>homeSel.add(id));renderHome()}});
// drag a file card onto a folder (card or sidebar) to move it; drag a folder onto another folder to nest it, or onto "Folders"/the empty sidebar/"All files" to put it at the top level
let dragId=null,dragFolder=null;
function homeDropAt(e){const d=e.target.closest('[data-dropfolder],.tree [data-folder],.crumbs [data-folder],[data-droptop]');if(!d)return null;
  const to=d.hasAttribute('data-droptop')?null:(d.dataset.dropfolder||d.dataset.folder||null);
  if(dragFolder){if(to&&isInside(to,dragFolder))return null;if((folderById(dragFolder)?.parent||null)===to)return null}
  return{d,to}}
function clearDrop(){document.querySelectorAll('.drop').forEach(x=>x.classList.remove('drop'))}
$('#home').addEventListener('dragstart',e=>{const fo=e.target.closest('[data-dragfolder]');if(fo){dragFolder=fo.dataset.dragfolder;dragId=null;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',folderById(dragFolder)?.name||'');$('#home').classList.add('dragfolder');return}
  const c=e.target.closest('[data-dragfile]');if(c){dragId=c.dataset.dragfile;dragFolder=null;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',dragId)}});
$('#home').addEventListener('dragover',e=>{if(!dragId&&!dragFolder)return;const t=homeDropAt(e);clearDrop();if(t){e.preventDefault();e.dataTransfer.dropEffect='move';t.d.classList.add('drop')}});
$('#home').addEventListener('dragleave',e=>{const d=e.target.closest('.drop');if(d&&!d.contains(e.relatedTarget))d.classList.remove('drop')});
$('#home').addEventListener('drop',e=>{if(dragId||dragFolder){const t=homeDropAt(e);if(t){e.preventDefault();e.stopPropagation();
    if(dragFolder){const fo=folderById(dragFolder);if(fo){fo.parent=t.to;persist();toast(`Moved “${fo.name}” to `+(t.to?'“'+folderById(t.to).name+'”':'top level'))}}
    else{const f=S.files.find(x=>x.id===dragId);if(f){f.folder=t.to;persist();toast('Moved to '+(t.to?folderById(t.to).name:'top level'))}}}
    dragId=dragFolder=null;$('#home').classList.remove('dragfolder');clearDrop();renderHome();return}
  const all=[...(e.dataTransfer?.files||[])];if(all.some(f=>/\.(json|zip)$/i.test(f.name))){e.preventDefault();importFiles(all)}});
$('#home').addEventListener('dragover',e=>{if(e.dataTransfer&&[...e.dataTransfer.types].includes('Files'))e.preventDefault()});
$('#home').addEventListener('dragend',()=>{dragId=dragFolder=null;$('#home').classList.remove('dragfolder');clearDrop()});

// In-app text prompt. window.prompt() does nothing in the desktop (Electron) app, so every name/link question goes through this.
function ask(label,def=''){return new Promise(res=>{const ov=document.createElement('div');ov.className='askOv';
  ov.innerHTML=`<form class="askBox"><label></label><input type="text" spellcheck="false"><div class="acts"><button type="button" data-no>Cancel</button><button type="submit" class="pri">OK</button></div></form>`;
  ov.querySelector('label').textContent=label;const inp=ov.querySelector('input');inp.value=def==null?'':def;
  const key=e=>{if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();done(null)}else if(ov.contains(e.target))e.stopPropagation()};
  const done=v=>{removeEventListener('keydown',key,true);ov.remove();res(v)};
  ov.querySelector('form').onsubmit=e=>{e.preventDefault();done(inp.value)};ov.querySelector('[data-no]').onclick=()=>done(null);
  ov.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.target===ov)done(null)});
  addEventListener('keydown',key,true);ov.addEventListener('keydown',e=>e.stopPropagation());
  document.body.appendChild(ov);setTimeout(()=>{inp.focus();inp.select()},0)})}
// small context menu + folder picker
/* ---------- right-click menus (Home and canvas) ----------
   items: {label, fn, hint, danger, disabled, on (check mark), sub:[items]} or {sep:true}; falsy entries are skipped.
   anchor: an element (menu opens under it) or a point {x,y}. */
function ctxClean(items){const out=[];for(const it of items){if(!it)continue;if(it.sep){if(out.length&&!out[out.length-1].sep)out.push(it);continue}if(it.sub){it.sub=ctxClean(it.sub);if(!it.sub.length)continue}out.push(it)}while(out.length&&out[out.length-1].sep)out.pop();return out}
function ctxBuild(m,items){m.innerHTML=items.map((it,i)=>it.sep?'<div class="csep"></div>':`<button data-ci="${i}" class="${it.sub?'hasSub':''}" ${it.disabled?'disabled':''} ${it.danger?'style="color:#c0392b"':''}><span class="ck">${it.on?'✓':''}</span><span class="cl">${it.label}</span><span class="ch">${it.sub?'›':esc(it.hint||'')}</span></button>`).join('')}
function ctxPlace(m,x,y,alt){m.style.maxHeight=(innerHeight-16)+'px';const w=m.offsetWidth,h=m.offsetHeight;
  if(x+w>innerWidth-8)x=alt!=null?alt-w:innerWidth-8-w;m.style.left=Math.max(8,x)+'px';m.style.top=Math.max(8,Math.min(y,innerHeight-8-h))+'px'}
function ctxClose(){$('#ctxMenu')?.classList.remove('show');$('#ctxSub')?.classList.remove('show')}
function ctxMenu(anchor,items){items=ctxClean(items);if(!items.length)return;
  let m=$('#ctxMenu');if(!m){m=document.createElement('div');m.id='ctxMenu';m.className='cmenu';document.body.appendChild(m)}
  let s=$('#ctxSub');if(!s){s=document.createElement('div');s.id='ctxSub';s.className='cmenu';document.body.appendChild(s)}
  s.classList.remove('show');ctxBuild(m,items);m.classList.add('show');
  if(anchor&&anchor.getBoundingClientRect){const r=anchor.getBoundingClientRect();ctxPlace(m,r.left,r.bottom+4)}else ctxPlace(m,anchor.x+2,anchor.y+2);
  let subOf=-1;
  const openSub=b=>{const i=+b.dataset.ci;if(subOf===i&&s.classList.contains('show'))return;subOf=i;const sub=items[i].sub;ctxBuild(s,sub);s.classList.add('show');const r=b.getBoundingClientRect();ctxPlace(s,r.right+2,r.top-6,r.left-2);
    s.onclick=e=>{const c=e.target.closest('[data-ci]');if(c&&!c.disabled){ctxClose();sub[+c.dataset.ci].fn()}}};
  m.onclick=e=>{const b=e.target.closest('[data-ci]');if(!b||b.disabled)return;const it=items[+b.dataset.ci];if(it.sub){openSub(b);return}ctxClose();it.fn()};
  m.onpointerover=e=>{const b=e.target.closest('[data-ci]');if(!b||e.pointerType==='touch')return;if(items[+b.dataset.ci].sub)openSub(b);else{s.classList.remove('show');subOf=-1}}}
addEventListener('pointerdown',e=>{if(!e.target.closest||!e.target.closest('.cmenu'))ctxClose()},true);
addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#ctxMenu.show')){ctxClose();e.stopImmediatePropagation()}},true);
addEventListener('blur',ctxClose);addEventListener('resize',ctxClose);addEventListener('wheel',e=>{if(!e.target.closest||!e.target.closest('.cmenu'))ctxClose()},{passive:true,capture:true});
function fileCtx(id,anchor){const f=S.files.find(x=>x.id===id);ctxMenu(anchor,[
  {label:'Open',fn:()=>openFile(id)},
  {label:'Rename',fn:async()=>{const n=await ask('Name',f.name);if(n&&n.trim()){f.name=n.trim();persist();renderHome();renderTabs()}}},
  {label:'Move to folder…',fn:()=>moveFiles([id])},
  {label:'Duplicate',fn:async()=>{await ensureBody(f);const c=clone(f);c.id=uid();c.name=f.name+' copy';c.updated=Date.now();S.files.push(c);persist();renderHome()}},
  {label:'Download as file',fn:()=>exportBundle(fname(f.name)+'.driftboard',{driftboard:3,files:[f]},[f])},
  {label:homeSel.has(id)?'Unselect':'Select',fn:()=>{homeSel.has(id)?homeSel.delete(id):homeSel.add(id);renderHome()}},
  {label:'Delete',danger:true,fn:()=>deleteFileById(id)}])}
function folderCtx(id,anchor){ctxMenu(anchor,[{label:'Open',fn:()=>{homeView.filter=homeView.filter==='recent'?'all':homeView.filter;homeView.folder=id;renderHome()}},{label:'Rename',fn:()=>renameFolder(id)},{label:'New folder inside',fn:()=>newFolder(id)},
  {label:'Move to folder…',fn:()=>pickFolder(folderById(id).parent||null,to=>{if(to===id||isInside(to,id)){toast("A folder can't go inside itself");return}folderById(id).parent=to;persist();renderHome()},null,id)},{label:'Delete folder (keep its boards)',danger:true,fn:()=>deleteFolder(id)},{label:'Delete folder and everything in it',danger:true,fn:()=>deleteFolderDeep(id)}])}
function deleteFolderDeep(id){const fo=folderById(id);if(!fo)return;const ids=new Set([id]);let grew=true;while(grew){grew=false;for(const x of S.folders)if(x.parent&&ids.has(x.parent)&&!ids.has(x.id)){ids.add(x.id);grew=true}}
  const fs=S.files.filter(f=>f.folder&&ids.has(f.folder));
  if(!confirm(`Delete the folder “${fo.name}”${ids.size>1?`, its ${ids.size-1} subfolder${ids.size===2?'':'s'}`:''} and the ${fs.length} board${fs.length===1?'':'s'} inside? This can't be undone.`))return;
  const gone=new Set(fs.map(f=>f.id));S.files=S.files.filter(f=>!gone.has(f.id));S.open=S.open.filter(x=>!gone.has(x));S.folders=S.folders.filter(x=>!ids.has(x.id));
  if(homeView.folder&&ids.has(homeView.folder))homeView.folder=fo.parent||null;if(gone.has(S.active)){file=null;goHome()}else{renderTabs();renderHome()}persist();toast(`Deleted “${fo.name}”`)}
function pickFolder(current,done,fileId,folderId){let chosen=current;
  const draw=()=>{let h=`<h3>Move to folder</h3><div class="tree"><button class="nav ${chosen===null?'on':''}" data-pick="">⌂ Top level</button>`;
    const walk=(pid,d)=>{for(const f of subfolders(pid)){if(folderId&&(f.id===folderId))continue;h+=`<button class="nav ${chosen===f.id?'on':''}" data-pick="${f.id}" style="--d:${d+1}">📁 ${esc(f.name)}</button>`;walk(f.id,d+1)}};walk(null,0);
    h+=`</div><div class="acts"><button data-mact="new">New folder</button><button data-mact="cancel">Cancel</button><button class="pri" data-mact="ok">Move here</button></div>`;$('#modalBox').innerHTML=h};
  draw();$('#modal').classList.add('show');
  $('#modalBox').onclick=async e=>{const p=e.target.closest('[data-pick]');if(p){chosen=p.dataset.pick||null;draw();return}const a=e.target.closest('[data-mact]');if(!a)return;
    if(a.dataset.mact==='new'){const n=await ask('Folder name','New folder');if(n&&n.trim()){const nf={id:uid(),name:n.trim(),parent:chosen};S.folders.push(nf);chosen=nf.id;persist();draw()}return}
    $('#modal').classList.remove('show');if(a.dataset.mact==='ok')done(chosen)}}
$('#modal').addEventListener('pointerdown',e=>{if(e.target.id==='modal')$('#modal').classList.remove('show')});

function deleteFileById(id){deleteFiles([id])}

// file menu (⋯ in the top bar)
$('#menuBtn').onclick=e=>{e.stopPropagation();renderMenu();$('#menu').classList.toggle('show')};
function renderMenu(){$('#menuTitle').textContent=file.name;$('#lblPng').textContent=mode==='present'?'Export this slide as PNG':mode==='design'?'Export frames as PNG':'Export as PNG';$('#lblSvg').textContent=mode==='present'?'Export this slide as SVG':mode==='design'?'Export frames as SVG':'Export as SVG';$('#lblPdf').textContent=mode==='present'?'Export deck as PDF':mode==='design'?'Export frames as PDF':'Export as PDF';$('#helpText').textContent=HELP[mode]}
async function renameFile(){if(!file)return;const f=file;const n=await ask('Name',f.name);if(n&&n.trim()&&file===f){file.name=n.trim();document.title=file.name+' · Driftboard';save();renderTabs()}}
$('#renameFile').onclick=()=>{$('#menu').classList.remove('show');renameFile()};
$('#moveFile').onclick=()=>{$('#menu').classList.remove('show');const f=file;pickFolder(f.folder||null,to=>{f.folder=to;persist();toast('Moved to '+(to?folderById(to).name:'top level'))},f.id)};
$('#dupFile').onclick=()=>{const f=clone(file);f.id=uid();f.name=file.name+' copy';S.files.push(f);openFile(f.id);$('#menu').classList.remove('show');toast('Duplicated')};
$('#deleteFile').onclick=()=>{$('#menu').classList.remove('show');deleteFileById(file.id)};

/* ---------- import / export ---------- */
function download(name,blob){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
const fname=s=>s.replace(/[^\w\- ]+/g,'').trim()||'driftboard';
$('#exportJson').onclick=()=>{exportBundle(fname(file.name)+'.driftboard',{driftboard:3,files:[file]},[file]);$('#menu').classList.remove('show')};
// JSON alone when there are no stored images; otherwise a .zip holding the JSON plus an assets/ folder of original image files.
async function exportBundle(base,data,files){bodyHold++;try{return await exportBundle0(base,data,files)}finally{bodyHold--;files.forEach(f=>bodyUsed.set(f,Date.now()));releaseLater()}}
async function exportBundle0(base,data,files){await Promise.all(files.map(ensureBody));const ns=new Set();files.forEach(f=>imageRefs(f,(it,k)=>{if(isAsset(it[k]))ns.add(it[k].slice(7))}));
  const json=new Blob([JSON.stringify(data)],{type:'application/json'});if(!ns.size){download(base+'.json',json);return}
  toast('Packing '+ns.size+' image'+(ns.size===1?'':'s')+'…');const entries=[{name:base+'.json',blob:json}];let lost=0;
  for(const nm of ns){const b=await DB.get('asset:'+nm);if(b)entries.push({name:'assets/'+nm,blob:b});else lost++}
  try{download(base+'.zip',await makeZip(entries));toast(lost?`Saved (${lost} image${lost===1?' was':'s were'} already missing)`:'Saved')}catch(e){toast('Backup failed: '+e.message)}}
function backupAll(){return exportBundle('driftboard-backup-'+new Date().toISOString().slice(0,10),{driftboard:3,files:S.files,folders:S.folders},S.files)}
$('#exportAll').onclick=()=>{backupAll();$('#menu').classList.remove('show')};
$('#libLoc').onclick=async()=>{closeMenu();if(!window.driftNative||!driftNative.chooseLibrary)return;const cur=await driftNative.getLibrary();
  if(!confirm(`Your library (all boards and images) is stored in:\n${cur}\n\nChoose a new folder? Driftboard will copy your library there and restart. If the folder already holds a Driftboard library, that one is opened instead.`))return;
  clearTimeout(saveT);await persist();await driftNative.chooseLibrary()};
$('#importJson').onclick=()=>{$('#fileIn').click();$('#menu').classList.remove('show')};
$('#fileIn').onchange=e=>{const fs=[...e.target.files];e.target.value='';if(fs.length)importFiles(fs)};
$('#dirIn').addEventListener('cancel',()=>{if(IP.el&&!IP.el.querySelector('#ipClose')){IP.el.remove();IP.el=null}});
$('#dirIn').onchange=e=>{const fs=[...e.target.files];e.target.value='';if(fs.some(f=>/\.(json|zip)$/i.test(f.name)))importFiles(fs,true);else toast('No Driftboard files in that folder')};
// find or make a folder by name under parent (used to mirror a picked folder's subfolders)
function ensureFolderPath(parts,parent){for(const n of parts){let f=S.folders.find(x=>x.name===n&&(x.parent||null)===(parent||null));if(!f){f={id:uid(),name:n,parent:parent||null};S.folders.push(f)}parent=f.id}return parent||null}
// list: picked files. .json files are boards; .zip files are backups (board json + assets/); anything else is an image that boards may point at by relative path.
// Desktop: list the folder natively (fast for many GB) and read each file only when needed
async function importNativeFolder(info){if(!info)return;const base=`app://driftboard/__import/${info.token}/`;
  const vf=info.files.map(rel=>{const url=base+rel.split('/').map(encodeURIComponent).join('/');const name=rel.split('/').pop();
    return{name,webkitRelativePath:info.name+'/'+rel,text:async()=>{const r=await fetch(url);if(!r.ok)throw new Error('could not read '+name);return r.text()},blob:async()=>{const r=await fetch(url);if(!r.ok)throw new Error('could not read '+name);return r.blob()}}});
  if(!vf.some(f=>/\.(json|zip)$/i.test(f.name))){ipShow('<b>Nothing imported</b><div>No Driftboard files (.json or .zip) were found in that folder.</div>',true);return}
  return importFiles(vf,true)}
async function importFolderPath(root){const info=await driftNative.listImportFolder(root);if(!info){toast('Folder not found: '+root);return}return importNativeFolder(info)}
function startFolderImport(){if(window.driftNative&&driftNative.pickImportFolder){ipShow('<b>Choose a folder…</b><div class="ipSub">Listing a big folder can take a few seconds.</div>');driftNative.pickImportFolder().then(info=>{if(!info){if(IP.el){IP.el.remove();IP.el=null}return}importNativeFolder(info)}).catch(e=>ipShow('<b>Import failed</b><div class="ipErr">'+esc(e.message)+'</div>',true));return}
  $('#dirIn').click();setTimeout(()=>{if(!IP.el)ipShow('<b>Reading the folder…</b><div class="ipSub">A big folder can take a minute to list before the import starts.</div>')},1200)}
/* import progress panel (bottom right) */
const IP={el:null,start:0};
function ipShow(html,done){let el=IP.el;if(!el){el=IP.el=document.createElement('div');el.id='impPanel';document.body.appendChild(el)}el.innerHTML=html+(done?`<div class="ipBtns"><button id="ipClose">Close</button></div>`:'');if(done)$('#ipClose').onclick=()=>{el.remove();IP.el=null}}
const ipTime=ms=>{const s=Math.round(ms/1000);return s<60?s+' s':Math.floor(s/60)+' min '+(s%60)+' s'};
function ipProgress(st){const pct=st.total?Math.round(st.i/st.total*100):0;const el=Date.now()-IP.start;const eta=st.i>0&&st.i<st.total?` · about ${ipTime(el/st.i*(st.total-st.i))} left`:'';
  ipShow(`<b>Importing boards</b><div class="ipBar"><i style="width:${pct}%"></i></div><div>${st.i} of ${st.total} boards (${pct}%)${eta}</div><div class="ipCur">${esc(st.cur||'')}${st.imgs?` · image ${st.img} of ${st.imgs}`:''}</div><div class="ipSub">${st.n} added${st.replaced?`, ${st.replaced} updated`:''}${st.bad?`, ${st.bad} failed`:''}${st.missing?`, ${st.missing} images not found`:''} · ${st.stored} images stored</div><div class="ipSub">You can keep working while this runs. Don't close Driftboard.</div>`)}
// list: picked files. .json files are boards; .zip files are backups (board json + assets/); anything else is an image that boards may point at by relative path.
async function importFiles(list,fromDir){bodyHold++;try{return await importFiles0(list,fromDir)}finally{bodyHold--;S.files.forEach(f=>bodyUsed.set(f,Date.now()));releaseLater()}}
async function importFiles0(list,fromDir){await allBodies().catch(e=>toast(e.message));IP.start=Date.now();const st={i:0,total:0,n:0,skip:0,replaced:0,kept:0,bad:0,missing:0,stored:0,cur:'Reading files…',img:0,imgs:0};const badNames=[];let lastId=null;const madeFolders=new Set();
  ipProgress(st);
  const rel=f=>normPath(f.webkitRelativePath||f.name);const byPath=new Map(),byName=new Map();
  for(const f of list){byPath.set(rel(f),f);byName.set(f.name.toLowerCase(),f)}
  const boards=[];
  for(const f of list){const r=rel(f);const dir=r.includes('/')?r.slice(0,r.lastIndexOf('/')):'';
    if(/\.json$/i.test(f.name))boards.push({f,dir,text:()=>f.text(),lookup:async v=>{const x=byPath.get(normPath(dir+'/'+v))||byName.get(v.split('/').pop().toLowerCase());return x?(x.blob?await x.blob():x):null},dirParts:fromDir?dir.split('/').filter(Boolean):[]});
    else if(/\.zip$/i.test(f.name)){try{const z=await readZip(f.blob?await f.blob():f);for(const nm of z.names.filter(x=>/\.json$/i.test(x))){const d=nm.includes('/')?nm.slice(0,nm.lastIndexOf('/')):'';
        boards.push({f:{name:nm},text:async()=>(await z.get(nm)).text(),lookup:v=>z.get(normPath(d+'/'+v)),dirParts:[]})}}catch(e){st.bad++;badNames.push(f.name);console.warn('zip failed',f.name,e)}}}
  st.total=boards.length;
  if(!boards.length){ipShow(`<b>Nothing imported</b><div>${st.bad?'That file could not be read.':'No Driftboard files (.json or .zip) were found there.'}</div>`,true);return}
  for(let i=0;i<boards.length;i++){const B=boards[i];st.i=i;st.cur=B.f.name.split('/').pop().replace(/\.driftboard\.json$|\.json$/i,'');st.img=0;st.imgs=0;ipProgress(st);
    try{const d=JSON.parse(await B.text());let arr=d.files||(d.boards?d.boards.map(b=>({...b,kind:'jam'})):d.board?[{...d.board,kind:'jam'}]:null);if(!arr||!arr.length)throw new Error('not a Driftboard file');
      for(const fo of (d.folders||[]))if(!folderById(fo.id))S.folders.push({...fo});
      let dirFolder;const getDirFolder=()=>{if(dirFolder===undefined){const before=new Set(S.folders.map(x=>x.id));dirFolder=B.dirParts.length?ensureFolderPath(B.dirParts,homeView.folder):null;S.folders.forEach(x=>{if(!before.has(x.id))madeFolders.add(x.id)})}return dirFolder};
      for(const b of arr){const reps=Array.isArray(b.replaces)?b.replaces:[];delete b.replaces;
        // same id as a board already here: replace it if it hasn't been edited since it was imported, otherwise keep both
        const ex=b.id?S.files.find(x=>x.id===b.id):null;let replaceAt=-1;
        if(ex){if(!ex.importHash||contentHash(ex)===ex.importHash)replaceAt=S.files.indexOf(ex);else{b.id=uid();b.name=(b.name||'Untitled')+' (re-imported)';st.kept++}}
        if(!b.kind)b.kind='jam';normalizeFile(b);st.cur=b.name||st.cur;
        let cnt=0;imageRefs(b,()=>cnt++);st.imgs=cnt;st.img=0;let lastDraw=0;
        const r=await internalize(b,B.lookup,()=>{st.img++;st.stored++;const t=Date.now();if(t-lastDraw>250){lastDraw=t;ipProgress(st)}});
        st.missing+=r.missing;st.stored-=r.missing;
        if(b.folder&&!folderById(b.folder))b.folder=null;if(!b.folder)b.folder=getDirFolder();
        if(!b.id)b.id=uid();b.importHash=contentHash(b);
        if(replaceAt>=0){if(!B.dirParts.length)b.folder=ex.folder;S.files[replaceAt]=b;dirtyIds.add(b.id);histMap.delete(b.id);(ex.slides||[]).forEach(sl=>histMap.delete(sl.id));if(file===ex)st.reopen=b.id;st.replaced++}
        else{S.files.push(b);st.n++}lastId=b.id
        // boards this one supersedes (e.g. one board per Figma page, now pages of one file): drop them unless edited here
        for(const rid of reps){const o=S.files.find(x=>x.id===rid);if(!o||o===b)continue;if(o.importHash&&contentHash(o)!==o.importHash)continue;
          S.files.splice(S.files.indexOf(o),1);S.open=S.open.filter(x=>x!==rid);if(S.active===rid)S.active='home';histMap.delete(rid);st.merged=(st.merged||0)+1}}
      await persist();if(S.active==='home')renderHome()}catch(err){st.bad++;badNames.push(B.f.name.split('/').pop());console.warn('import failed',B.f.name,err)}}
  st.i=boards.length;
  const took=ipTime(Date.now()-IP.start);
  ipShow(`<b>${st.bad?'Import finished with problems':'Import finished'}</b><div class="ipBar"><i style="width:100%"></i></div><div>${st.n} board${st.n===1?'':'s'} added${st.replaced?`, ${st.replaced} updated to the new version`:''} in ${took}.</div>${st.kept?`<div class="ipSub">${st.kept} board${st.kept===1?' was':'s were'} edited in Driftboard since the last import, so the new version was added next to ${st.kept===1?'it':'them'} as “(re-imported)”.</div>`:''}<div class="ipSub">${st.stored} images stored${st.missing?`, ${st.missing} images not found (shown as grey boxes)`:''}.</div>${st.bad?`<div class="ipErr">${st.bad} could not be read:<br>${badNames.slice(0,12).map(esc).join('<br>')}${badNames.length>12?'<br>…':''}</div>`:''}`,true);
  pruneEmptyFolders(madeFolders);persist();
  const clean=!st.bad&&!st.missing&&!st.kept;if(clean){const el=IP.el;setTimeout(()=>{if(IP.el===el&&el){el.remove();IP.el=null}},boards.length===1?1500:8000)}
  gcAssets().catch(()=>{});
  if(st.reopen){openFile(st.reopen)}else if(st.n===1&&!st.bad&&!st.replaced&&boards.length===1)openFile(lastId);else goHome()}
function exportCss(){return[...document.styleSheets].flatMap(s=>{try{return[...s.cssRules]}catch(e){return[]}}).filter(x=>x.selectorText&&x.selectorText.startsWith('.txt')).map(x=>x.cssText).join('')+'.txt{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif}'}
function svgDoc(list,r,bg,scale){const defs=$('#stage defs').outerHTML;return`<svg xmlns="${NS}" width="${r.w*scale}" height="${r.h*scale}" viewBox="${r.x} ${r.y} ${r.w} ${r.h}"><style>${exportCss()}</style>${defs}${bg?`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${bg}"/>`:''}${sceneSVG(list)}</svg>`}
async function exportPngOf(list,r,bg,name){try{download(name+'.png',await pngBlobOf(list,r,bg))}catch(e){if(e.svg)fallbackSvg(e.svg,name);else toast('Export failed: '+e.message)}}
function fallbackSvg(svg,name){download(name+'.svg',new Blob([svg],{type:'image/svg+xml'}));toast('Saved as SVG (this browser blocked PNG export)')}
// What to export: design = selected top-level frames, else every top-level frame, else everything; present = slides; jam = selection or everything.
function exportTargets(){
  if(mode==='present')return file.slides.map((s,i)=>({name:fname(file.name)+'-'+(i+1),list:s.items,r:{x:0,y:0,...SLIDE},bg:s.bg||'#fff'}));
  const selIts=[...sel].map(byId).filter(Boolean);
  if(mode==='design'){let frames=selIts.filter(i=>i.type==='frame');if(!frames.length&&!selIts.length)frames=ctx.items.filter(f=>f.type==='frame'&&!framesContaining(f).length);
    if(frames.length)return frames.map(f=>({name:fname(f.name||'frame'),list:withFrameKids([f]),r:bbox(f),bg:null}))}
  const list=selIts.length?withFrameKids(selIts):ctx.items;const r=selIts.length?union(list):shownBounds(list);if(!r)return[];const pad=mode==='jam'?40:0;
  return[{name:fname(file.name),list,r:{x:r.x-pad,y:r.y-pad,w:r.w+pad*2,h:r.h+pad*2},bg:mode==='jam'?'#f6f4ef':null}]}
function closeMenu(){$('#menu').classList.remove('show')}
$('#exportPng').onclick=()=>{closeMenu();let t=exportTargets();if(mode==='present')t=[t[file.cur]];if(!t.length)return toast('Nothing to export');t.forEach((x,i)=>setTimeout(()=>exportPngOf(x.list,x.r,x.bg,x.name),i*400))};
$('#exportSvg').onclick=()=>{closeMenu();let t=exportTargets();if(mode==='present')t=[t[file.cur]];if(!t.length)return toast('Nothing to export');ensureAssets(file).then(()=>t.forEach((x,i)=>setTimeout(async()=>download(x.name+'.svg',new Blob([await inlineAssets(svgDoc(x.list,x.r,x.bg,1))],{type:'image/svg+xml'})),i*400)))};
$('#exportPdf').onclick=async()=>{closeMenu();const t=exportTargets();if(!t.length)return toast('Nothing to export');await ensureAssets(file);
  const pages=[];for(const x of t)pages.push({w:Math.round(x.r.w),h:Math.round(x.r.h),svg:window.driftNative?await inlineAssets(svgDoc(x.list,x.r,x.bg||'#ffffff',1)):svgDoc(x.list,x.r,x.bg||'#ffffff',1)});
  exportPdfPages(pages,fname(file.name))};
function pdfHtml(pages){const css=pages.map((p,i)=>`@page p${i}{size:${p.w}px ${p.h}px;margin:0}.pg${i}{page:p${i};width:${p.w}px;height:${p.h}px}`).join('');
  return`<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#fff}.pg{overflow:hidden;break-after:page;page-break-after:always}.pg:last-child{break-after:auto;page-break-after:auto}.pg svg{display:block;width:100%;height:100%}${css}</style></head><body>${pages.map((p,i)=>`<div class="pg pg${i}">${p.svg}</div>`).join('')}</body></html>`}
async function exportPdfPages(pages,name){
  if(window.driftNative&&window.driftNative.savePdf){toast('Making PDF…');try{const ok=await window.driftNative.savePdf(pdfHtml(pages),name+'.pdf');if(ok)toast('PDF saved')}catch(e){toast('PDF export failed: '+e.message)}return}
  const html=pdfHtml(pages);const st=html.match(/<style>([\s\S]*?)<\/style>/)[1];
  $('#printArea').innerHTML=`<style>@media print{${st}}</style>`+html.replace(/^[\s\S]*<body>/,'').replace(/<\/body>[\s\S]*$/,'');
  toast('Choose “Save as PDF” in the print dialog');setTimeout(()=>window.print(),300)}

/* ---------- presenter ---------- */
let playIdx=0,swipe=null,presWin=null,playStart=0;
function play(){endEdit();playIdx=file.cur||0;playStart=Date.now();$('#player').classList.add('show');showPlay(0);const el=$('#player');if(el.requestFullscreen)el.requestFullscreen().catch(()=>{});else if(el.webkitRequestFullscreen)el.webkitRequestFullscreen();$('#playBar').classList.add('show');setTimeout(()=>$('#playBar').classList.remove('show'),1800)}
function slideSVGInner(s){return $('#stage defs').outerHTML+`<style>${exportCss()}</style><rect width="${SLIDE.w}" height="${SLIDE.h}" fill="${s.bg||'#fff'}"/><g clip-path="url(#pc${s.id})"><clipPath id="pc${s.id}"><rect width="${SLIDE.w}" height="${SLIDE.h}"/></clipPath>${sceneSVG(s.items)}</g>`}
function showPlay(dir){const s=file.slides[playIdx];const svg=$('#playSvg');playDraw=true;try{svg.innerHTML=slideSVGInner(s)}finally{playDraw=false}playerVideos(svg);
  svg.classList.remove('tr-fade','tr-slide','tr-slide-back','tr-zoom','tr-rise');void svg.getBoundingClientRect();
  if(dir&&s.trans)svg.classList.add('tr-'+(s.trans==='slide'&&dir<0?'slide-back':s.trans));
  $('#playNum').textContent=`${playIdx+1} / ${file.slides.length}`;$('#playNotes').textContent=s.notes||'(no notes for this slide)';updatePresenter();warmSlides()}
// load and decode the full images of the next and previous slides while this one is up, so stepping shows them at once
let warmImgs=[];
function warmSlides(){const keep=[];for(const j of [playIdx+1,playIdx-1,playIdx+2]){const s=file.slides[j];if(!s)continue;
  for(const it of s.items){const v=it.type==='image'?it.src:it.type==='link'?it.image:null;if(!isAsset(v)||VIDEO_RE.test(v))continue;const n=v.slice(7);
    const im=new Image();keep.push(im);loadAsset(n).then(u=>{if(u&&warmImgs.includes(im)){im.src=u;im.decode().catch(()=>{})}})}}warmImgs=keep}
function stopPlay(){warmImgs=[];$('#player').classList.remove('show');$('#playSvg').querySelectorAll('video').forEach(v=>v.pause());if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});if(presWin&&!presWin.closed)presWin.close();presWin=null;gotoSlide(playIdx)}
function step(d){const n=Math.max(0,Math.min(file.slides.length-1,playIdx+d));if(n===playIdx)return;const dir=n>playIdx?1:-1;playIdx=n;showPlay(Math.abs(d)>1?0:dir)}
function playKey(e){const k=e.key;if(['ArrowRight','ArrowDown',' ','PageDown','Enter'].includes(k)){e.preventDefault();step(1)}else if(['ArrowLeft','ArrowUp','PageUp','Backspace'].includes(k)){e.preventDefault();step(-1)}else if(k==='Escape'){stopPlay()}else if(k==='Home')step(-1e9);else if(k==='End')step(1e9);else if(k==='n'||k==='N')$('#playNotes').classList.toggle('show')}
$('#playNotesBtn').onclick=e=>{e.stopPropagation();$('#playNotes').classList.toggle('show')};
$('#playPresenter').onclick=e=>{e.stopPropagation();openPresenter()};
function openPresenter(){presWin=window.open('','driftboard-presenter','width=1000,height=640');if(!presWin){toast('Allow pop-ups to open presenter view');return}
  presWin.document.open();presWin.document.write(`<!DOCTYPE html><html><head><title>Presenter view · Driftboard</title><style>body{margin:0;font-family:-apple-system,Segoe UI,Roboto,sans-serif;background:#1c1b19;color:#eee;display:grid;grid-template-columns:3fr 2fr;grid-template-rows:auto 1fr auto;gap:14px;padding:16px;height:100vh;box-sizing:border-box}h3{margin:0 0 6px;font-size:12px;color:#999;text-transform:uppercase;letter-spacing:.06em}#cur svg,#next svg{width:100%;aspect-ratio:16/9;display:block;border-radius:6px;background:#fff}#notes{grid-column:1/3;font-size:22px;line-height:1.5;white-space:pre-wrap;overflow:auto;background:#262522;border-radius:10px;padding:14px 18px}#bar{grid-column:1/3;display:flex;gap:10px;align-items:center}button{font:inherit;font-size:16px;background:#33312d;color:#fff;border:0;border-radius:8px;padding:10px 18px;cursor:pointer}#clock{margin-left:auto;font-size:28px;font-variant-numeric:tabular-nums}#num{font-size:18px}</style></head><body><div><h3>Current</h3><div id="cur"></div></div><div><h3>Next</h3><div id="next"></div></div><div id="notes"></div><div id="bar"><button id="p">‹ Previous</button><button id="n">Next ›</button><span id="num"></span><span id="clock">0:00</span></div></body></html>`);presWin.document.close();
  const d=presWin.document;d.getElementById('p').onclick=()=>step(-1);d.getElementById('n').onclick=()=>step(1);
  d.addEventListener('keydown',e=>playKey(e));
  clearInterval(openPresenter.t);openPresenter.t=setInterval(()=>{if(!presWin||presWin.closed){clearInterval(openPresenter.t);return}const s=Math.floor((Date.now()-playStart)/1000);presWin.document.getElementById('clock').textContent=Math.floor(s/60)+':'+String(s%60).padStart(2,'0')},1000);
  updatePresenter()}
function updatePresenter(){if(!presWin||presWin.closed)return;const d=presWin.document;const s=file.slides[playIdx],nx=file.slides[playIdx+1];
  d.getElementById('cur').innerHTML=`<svg xmlns="${NS}" viewBox="0 0 ${SLIDE.w} ${SLIDE.h}">${slideSVGInner(s)}</svg>`;
  d.getElementById('next').innerHTML=nx?`<svg xmlns="${NS}" viewBox="0 0 ${SLIDE.w} ${SLIDE.h}">${slideSVGInner(nx)}</svg>`:'<div style="color:#888;padding:20px">End of deck</div>';
  d.getElementById('notes').textContent=s.notes||'No notes for this slide.';d.getElementById('num').textContent=`Slide ${playIdx+1} of ${file.slides.length}`}
$('#playPrev').onclick=e=>{e.stopPropagation();step(-1)};$('#playNext').onclick=e=>{e.stopPropagation();step(1)};$('#playExit').onclick=e=>{e.stopPropagation();stopPlay()};
$('#player').addEventListener('pointerdown',e=>{if(e.target.closest('#playBar,video'))return;swipe={x:e.clientX,y:e.clientY,t:Date.now()}});
$('#player').addEventListener('pointerup',e=>{if(!swipe||e.target.closest('#playBar,video'))return;const dx=e.clientX-swipe.x;swipe=null;if(Math.abs(dx)>50)step(dx<0?1:-1);else{step(e.clientX<innerWidth*0.25?-1:1)}$('#playBar').classList.add('show');clearTimeout(play.t);play.t=setTimeout(()=>$('#playBar').classList.remove('show'),1800)});
document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement&&$('#player').classList.contains('show')){/* leave player open; Esc already handled */}});
$('#playBtn').onclick=play;

/* ---------- prototyping (Design) ----------
   item.proto=[{on,do,to,url,tr,dir,dur,wait}] links a layer to a frame; frame.start='Flow 1' marks a flow's starting frame.
   Boards converted from Figma keep Figma's own interactions ({trigger, actions}) and file/page `flows`: ixs() and startOf() read both.
   frame.scroll='v'|'h'|'both' scrolls its overflow in Play (vp=[w,h]: visible size of a top-level frame); child.pin=true stays put while it scrolls.
   Prototype tab (Shift+E) edits them and draws the links on the canvas; Play (Ctrl/⌘+Enter) runs them full window. See FORMAT.md. */
let protoTab=localStorage.getItem('drift:protoTab')==='1',proto=null;
const P_ON=[['click','On click'],['hover','While hovering'],['enter','Mouse enter'],['delay','After delay']];
const P_DO=[['go','Navigate to'],['overlay','Open overlay'],['swap','Swap overlay'],['scroll','Scroll to'],['back','Back'],['close','Close overlay'],['url','Open link']];
const P_TR=[['instant','Instant'],['dissolve','Dissolve'],['smart','Smart animate'],['move','Move in'],['moveout','Move out'],['push','Push'],['slide','Slide in'],['slideout','Slide out']];
const P_DIR=[['left','←','Move left'],['right','→','Move right'],['up','↑','Move up'],['down','↓','Move down']];
const P_SCROLL=[['','No scrolling'],['v','Vertical'],['h','Horizontal'],['both','Both directions']];
const P_TOFRAME=d=>d==='go'||d==='overlay'||d==='swap';
const P_ANIM=d=>P_TOFRAME(d);
// Figma's interaction records → Driftboard's (one entry per action)
const F_ON={ON_CLICK:'click',ON_PRESS:'click',ON_DRAG:'click',MOUSE_DOWN:'click',MOUSE_UP:'click',ON_HOVER:'hover',MOUSE_ENTER:'enter',AFTER_TIMEOUT:'delay'};
const F_TR={DISSOLVE:'dissolve',SMART_ANIMATE:'smart',SCROLL_ANIMATE:'smart',MOVE_IN:'move',MOVE_OUT:'moveout',PUSH:'push',SLIDE_IN:'slide',SLIDE_OUT:'slideout'};
const F_DIR={LEFT:'left',RIGHT:'right',TOP:'up',BOTTOM:'down'};
const F_NAV={NAVIGATE:'go',OVERLAY:'overlay',SWAP:'swap',SCROLL_TO:'scroll'};
const msOf=(v,def)=>v==null||!isFinite(+v)?def:+v<20?Math.round(+v*1000):Math.round(+v);// Figma gives seconds (REST) or ms (plugin)
// a Figma node id inside a converted board: the converter prefixed ids per file ('fg<hash>_1_23'), so borrow the prefix of the layer that links
function mapFig(it,d){if(!d||/^fg[0-9a-z]+_/.test(d))return d;const m=/^(fg[0-9a-z]+_)/.exec(it&&it.id||'');return m?m[1]+String(d).replace(/[^0-9a-zA-Z]/g,'_'):d}
function figAct(a,on,it,t){if(!a)return null;const o={on};if(on==='delay')o.wait=msOf(t&&t.timeout,800);
  if(a.type==='BACK')o.do='back';else if(a.type==='CLOSE')o.do='close';else if(a.type==='URL'){if(!a.url)return null;o.do='url';o.url=a.url}
  else if(a.type==='NODE'){if(!a.destinationId)return null;const tr=a.transition;
    if(a.navigation==='CHANGE_TO'){o.do='change';o.to=mapFig(it,a.destinationId);o.tr=tr&&F_TR[tr.type]||'instant';if(tr&&tr.duration!=null)o.dur=msOf(tr.duration,300);return o}
    o.do=F_NAV[a.navigation||'NAVIGATE'];if(!o.do)return null;o.to=mapFig(it,a.destinationId);
    if(P_ANIM(o.do)){o.tr=tr&&F_TR[tr.type]||'instant';if(tr&&F_DIR[tr.direction])o.dir=F_DIR[tr.direction];if(tr&&tr.duration!=null)o.dur=msOf(tr.duration,300)}}
  else if(a.type==='SET_VARIABLE'||a.type==='CONDITIONAL'){o.do='logic';o.act=a}// Figma variables: played by protoLogic, not editable here
  else return null;return o}
function figIx(x,it){const t=x.trigger||{},on=F_ON[t.type];if(!on)return[];
  const acts=x.actions||(x.action?[x.action]:[]);return acts.map(a=>figAct(a,on,it,t)).filter(Boolean)}
const ixMemo=new WeakMap();
function ixs(it){const P=it&&it.proto;if(!Array.isArray(P)||!P.length)return[];if(!P.some(x=>x&&x.trigger))return P.filter(Boolean);
  let c=ixMemo.get(P);if(!c){c=P.flatMap(x=>!x?[]:x.trigger?figIx(x,it):[x]);ixMemo.set(P,c)}return c}
// an instance with no interactions of its own uses its main component's, like Figma
function ixsOf(it){const L=ixs(it);if(L.length||!it||!it.instanceOf)return L;const cf=compFind(it.instanceOf);return cf&&cf.m&&cf.m!==it?ixs(cf.m):[]}
// every frame a link can lead to, including the ones inside Figma's if/else blocks
function protoDests(it){const out=[];const walk=(a,dash)=>{if(!a)return;if(a.type==='NODE'&&a.destinationId&&a.navigation!=='CHANGE_TO'&&a.navigation!=='SCROLL_TO')out.push({to:mapFig(it,a.destinationId),dash});for(const b of a.conditionalBlocks||[])for(const c of b.actions||[])walk(c,true)};
  for(const ix of ixs(it)){if(ix.do==='logic')walk(ix.act,true);else if(P_TOFRAME(ix.do||'go')&&ix.to)out.push({to:ix.to,dash:ix.do!=='go'})}return out}
function protoMut(it){const L=ixs(it).map(x=>({...x}));it.proto=L;return L}// editing a Figma record turns it into Driftboard's own
const flowsList=()=>{const o=file&&file.pages?file.pages[file.page||0]:file;return o&&Array.isArray(o.flows)?o.flows:[]};
const startOf=f=>f.start||(flowsList().find(x=>x&&x.start===f.id)||{}).name||'';
function dropFlow(f){const o=file.pages?file.pages[file.page||0]:file;if(Array.isArray(o.flows)){o.flows=o.flows.filter(x=>x&&x.start!==f.id);if(!o.flows.length)delete o.flows}}
function setProtoTab(on){protoTab=!!on;localStorage.setItem('drift:protoTab',protoTab?'1':'0');lastRightKey='';render()}
// top-level frames of this page = the screens a prototype moves between (cached briefly: pointer moves re-render often)
let topCache=null;
function topFrames(){const L=ctx.items,now=performance.now();if(topCache&&topCache.L===L&&topCache.n===L.length&&now-topCache.t<400)return topCache.out;
  const frs=L.filter(f=>f.type==='frame'&&!f.hidden);const bs=new Map(frs.map(f=>[f,bbox(f)]));
  const out=frs.filter(f=>!f.parent&&!frs.some(o=>o!==f&&bs.get(o).w*bs.get(o).h>=bs.get(f).w*bs.get(f).h&&inside(bs.get(f),bs.get(o))));
  topCache={L,n:L.length,t:now,out};return out}
const topFrameOf=it=>it&&topFrames().find(f=>f===it||inside(bbox(it),bbox(f))||hasAncestor(it,f.id));
const pointIn=(w,b)=>w.x>=b.x&&w.x<=b.x+b.w&&w.y>=b.y&&w.y<=b.y+b.h;
function protoFrameAt(w){let best=null,ba=Infinity;for(const f of topFrames()){const b=bbox(f);if(pointIn(w,b)&&b.w*b.h<ba){best=f;ba=b.w*b.h}}return best}
// the frames an item sits in, nearest first
function framesAround(it){return ctx.items.filter(f=>f.type==='frame'&&f!==it&&(hasAncestor(it,f.id)||inside(bbox(it),bbox(f)))).sort((a,b)=>bbox(a).w*bbox(a).h-bbox(b).w*bbox(b).h)}

/* inspector: Design | Prototype tabs */
const protoTabsHTML=()=>`<div class="ptabs"><button data-ptab="0" class="${protoTab?'':'on'}">Design</button><button data-ptab="1" class="${protoTab?'on':''}">Prototype</button></div>`;
const pSelect=(k,opts,v,n)=>`<select data-pk="${k}"${n!=null?` data-n="${n}"`:''}>${opts.map(([a,b])=>`<option value="${esc(a)}" ${v===a?'selected':''}>${esc(b)}</option>`).join('')}</select>`;
function protoHTML(its){const tops=topFrames();let h='';
  if(!its.length){const flows=tops.filter(startOf);
    h+=`<div class="sec"><h5>Flows</h5>${flows.length?flows.map(f=>`<div class="row pflow"><button data-pact="play" data-fid="${f.id}" title="Play this flow">▶</button><span class="pname">${esc(startOf(f))}</span><span class="pmuted">${esc(f.name||'Frame')}</span></div>`).join(''):'<div class="empty">No starting points yet. Select a frame and press “Add starting point”, or just press ▶ Play to start from the first frame.</div>'}</div>`;
    h+=`<div class="sec"><h5>How to prototype</h5><div class="empty" style="font-size:12px">Select a button or any layer, then drag the blue ⊕ on its right edge onto another frame. That makes a click link. Change what starts it, where it goes and how it animates here. Smart animate moves layers with the same name from one frame to the next. Select a frame to make its overflow scroll. ▶ Play (Ctrl/⌘+Enter) tries it out: click your hotspots, ← or Backspace goes back, R restarts, H shows hotspots, Esc closes. Shift+E switches between Design and Prototype.</div></div>`;
    return h}
  if(its.length>1)return`<div class="sec"><h5>${its.length} selected</h5><div class="empty">Select one layer to add interactions.</div></div>`;
  const it=its[0];
  if(it.type==='connector')return'<div class="sec"><div class="empty">Arrows can’t have interactions. Pick a shape, text, image or frame.</div></div>';
  const top=tops.includes(it);
  if(top){const st=startOf(it);h+=`<div class="sec"><h5>Flow starting point</h5>${st?`<div class="row"><label>Name</label><div class="fld"><input data-pk="start" value="${esc(st)}"></div><button data-pact="unstart" title="Remove starting point">✕</button></div>`:''}<div class="btnrow">${st?'':'<button data-pact="start">＋ Add starting point</button>'}<button data-pact="play" data-fid="${it.id}">▶ Play from here</button></div></div>`}
  if(it.type==='frame'){h+=`<div class="sec"><h5>Scrolling</h5><div class="row"><label>Overflow</label><div class="fld">${pSelect('scroll',P_SCROLL,it.scroll||'')}</div></div>`;
    if(it.scroll&&top)h+=`<div class="row"><label>Screen</label><div class="fld"><b>W</b><input type="number" min="1" data-pk="vpw" value="${it.vp?it.vp[0]:''}" placeholder="${num(it.w)}"></div><div class="fld"><b>H</b><input type="number" min="1" data-pk="vph" value="${it.vp?it.vp[1]:''}" placeholder="${num(it.h)}"></div></div><div class="empty" style="font-size:12px;padding-top:2px">Leave the screen size empty to scroll whatever spills past the frame’s edges. Set a smaller screen to scroll a tall frame inside it.</div>`;
    else if(it.scroll)h+='<div class="empty" style="font-size:12px;padding-top:2px">Layers that spill past this frame’s edges scroll in Play.</div>';
    h+='</div>'}
  if(framesAround(it).some(f=>f.scroll))h+=`<div class="sec"><h5>When scrolling</h5><div class="btnrow"><button data-pact="pin" class="${it.pin?'on':''}">📌 Stay in place</button></div></div>`;
  const L=ixs(it);
  h+=`<div class="sec"><h5>Interactions <button data-pact="add" title="Add interaction">＋</button></h5>`;
  if(!L.length)h+='<div class="empty">None yet. Press ＋, or drag the blue ⊕ on the canvas onto a frame.</div>';
  L.forEach((ix,n)=>h+=protoRowHTML(ix,n,tops,it));
  return h+'</div>'}
function protoRowHTML(ix,n,tops,it){
  const d=ix.do||'go',tr=ix.tr||'instant';
  if(d==='logic'||d==='change'){const on=(P_ON.find(x=>x[0]===(ix.on||'click'))||P_ON[0])[1];const what=d==='change'?'Change to “'+esc(layerName(byId(ix.to)||{type:'frame',name:'another variant'}))+'”':ix.act.type==='CONDITIONAL'?'If / else on variables (from Figma)':'Set a variable (from Figma)';
    return`<div class="pix"><div class="row"><label>When</label><div class="fld">${on}</div><button data-pact="del" data-n="${n}" title="Remove this interaction">✕</button></div><div class="row"><label>Do</label><div class="fld" title="Plays in ▶ Play. Edit it in Figma, or remove it here.">${what}</div></div></div>`}
  let h=`<div class="pix"><div class="row"><label>When</label><div class="fld">${pSelect('on',P_ON,ix.on||'click',n)}</div><button data-pact="del" data-n="${n}" title="Remove this interaction">✕</button></div>`;
  if(ix.on==='delay')h+=`<div class="row"><label>Wait</label><div class="fld"><input type="number" min="0" step="100" data-pk="wait" data-n="${n}" value="${ix.wait??800}"><b style="width:auto">ms</b></div></div>`;
  h+=`<div class="row"><label>Do</label><div class="fld">${pSelect('do',P_DO,d,n)}</div></div>`;
  if(P_TOFRAME(d)){const gone=ix.to&&!tops.some(f=>f.id===ix.to);
    h+=`<div class="row"><label>To</label><div class="fld"><select data-pk="to" data-n="${n}"><option value="">Choose a frame…</option>${gone?`<option value="${esc(ix.to)}" selected>(frame was deleted)</option>`:''}${tops.filter(f=>f!==it).map(f=>`<option value="${f.id}" ${ix.to===f.id?'selected':''}>${esc(f.name||'Frame')}</option>`).join('')}</select></div></div>`;
    h+=`<div class="row"><label>Animate</label><div class="fld">${pSelect('tr',P_TR,tr,n)}</div></div>`;
    if(tr!=='instant')h+=`<div class="row"><label></label>${tr==='dissolve'||tr==='smart'?'':`<div class="pdirs">${P_DIR.map(([v,a,t])=>`<button data-pact="dir" data-n="${n}" data-v="${v}" class="${(ix.dir||'left')===v?'on':''}" title="${t}">${a}</button>`).join('')}</div>`}<div class="fld" style="flex:0 0 84px"><input type="number" min="0" max="10000" step="50" data-pk="dur" data-n="${n}" value="${ix.dur??300}" title="Duration"><b style="width:auto">ms</b></div></div>`}
  if(d==='scroll'){const tf=topFrameOf(it);const cand=tf?withFrameKids([tf]).filter(i=>i!==tf&&i!==it&&!i.hidden):[];
    h+=`<div class="row"><label>To</label><div class="fld"><select data-pk="to" data-n="${n}"><option value="">Choose a layer…</option>${cand.map(i=>`<option value="${i.id}" ${ix.to===i.id?'selected':''}>${esc(layerName(i))}</option>`).join('')}</select></div></div>`}
  if(d==='url')h+=`<div class="row"><label>Link</label><div class="fld"><input data-pk="url" data-n="${n}" value="${esc(ix.url||'')}" placeholder="https://…"></div></div>`;
  return h+'</div>'}
$('#right').addEventListener('click',e=>{const t=e.target.closest('[data-ptab]');if(t){setProtoTab(t.dataset.ptab==='1');return}
  const b=e.target.closest('[data-pact]');if(!b)return;const a=b.dataset.pact;
  if(a==='play'){protoPlay(byId(b.dataset.fid));return}
  const it=selList()[0];if(!it)return;snapshot();const n=+b.dataset.n;
  if(a==='add')protoMut(it).push({on:'click',do:'go',tr:'instant'});
  else if(a==='del'){const L=protoMut(it);L.splice(n,1);if(!L.length)delete it.proto}
  else if(a==='dir'){const L=protoMut(it);if(L[n])L[n].dir=b.dataset.v}
  else if(a==='start'){const used=new Set(topFrames().map(startOf).filter(Boolean));let k=1;while(used.has('Flow '+k))k++;it.start='Flow '+k}
  else if(a==='unstart'){delete it.start;dropFlow(it)}
  else if(a==='pin'){if(it.pin)delete it.pin;else it.pin=true}
  dropSnapshotIfSame();lastRightKey='';save();render()});
$('#right').addEventListener('change',e=>{const el=e.target,k=el.dataset.pk;if(!k)return;const it=selList()[0];if(!it)return;snapshot();
  if(k==='start'){if(el.value.trim()){it.start=el.value.trim();dropFlow(it)}}
  else if(k==='scroll'){if(el.value)it.scroll=el.value;else{delete it.scroll;delete it.vp}}
  else if(k==='vpw'||k==='vph'){const v=Math.round(+el.value)||0;const vp=it.vp?it.vp.slice():[0,0];vp[k==='vpw'?0:1]=v>0?v:0;if(!vp[0]&&!vp[1])delete it.vp;else it.vp=[vp[0]||Math.round(it.w),vp[1]||Math.round(it.h)]}
  else{const L=protoMut(it),ix=L[+el.dataset.n];if(ix){let v=el.value;
    if(k==='wait'||k==='dur')v=Math.max(0,Math.min(60000,Math.round(+v||0)));
    if(v==='')delete ix[k];else ix[k]=v;
    if(k==='do'){if(!P_TOFRAME(v)&&v!=='scroll')delete ix.to;else if(v==='scroll'||P_TOFRAME(v)!==P_TOFRAME(L[+el.dataset.n].do))delete ix.to;if(!P_ANIM(v)){delete ix.tr;delete ix.dir;delete ix.dur}else if(!ix.tr)ix.tr='instant';if(v!=='url')delete ix.url}
    if(k==='on'&&v!=='delay')delete ix.wait}}
  dropSnapshotIfSame();lastRightKey='';save();render()});

/* canvas: links, flow badges and the ⊕ handle (Prototype tab only) */
function protoCurve(a,b){// a,b screen rects: leave a from the side facing b, enter b on the side facing a
  const ac={x:a.x+a.w/2,y:a.y+a.h/2},bc={x:b.x+b.w/2,y:b.y+b.h/2};let p,q,n1,n2;
  if(b.x>=a.x+a.w||(b.x+b.w<=a.x)){const r=b.x>=a.x+a.w;p={x:r?a.x+a.w:a.x,y:ac.y};n1={x:r?1:-1,y:0};q={x:r?b.x:b.x+b.w,y:Math.max(b.y+12,Math.min(b.y+b.h-12,ac.y))};n2={x:r?-1:1,y:0}}
  else{const dn=bc.y>ac.y;p={x:ac.x,y:dn?a.y+a.h:a.y};n1={x:0,y:dn?1:-1};q={x:Math.max(b.x+12,Math.min(b.x+b.w-12,ac.x)),y:dn?b.y:b.y+b.h};n2={x:0,y:dn?-1:1}}
  return{p,q,n2,d:protoD(p,n1,q,n2)}}
function protoD(p,n1,q,n2){const k=Math.max(30,Math.hypot(q.x-p.x,q.y-p.y)/2.5);return`M${p.x},${p.y} C${p.x+n1.x*k},${p.y+n1.y*k} ${q.x+n2.x*k},${q.y+n2.y*k} ${q.x},${q.y}`}
function protoArrow(q,n,col){const ux=-n.x,uy=-n.y,px=-uy,py=ux;return`<path d="M${q.x},${q.y} L${q.x-ux*9+px*5},${q.y-uy*9+py*5} L${q.x-ux*9-px*5},${q.y-uy*9-py*5}z" fill="${col}"/>`}
function protoOverlay(){if(mode!=='design'||!protoTab)return'';let h='';const col='#3b6df0';
  const sr=it=>{const b=bbox(it),p=toS(b.x,b.y);return{x:p.x,y:p.y,w:b.w*view.z,h:b.h*view.z}};
  for(const f of topFrames()){const st=startOf(f);if(st){const p=toS(f.x,f.y),t=esc(st),w=t.length*6.6+30;h+=`<g pointer-events="none" transform="translate(${p.x},${p.y-46})"><rect width="${w}" height="20" rx="5" fill="${col}"/><path d="M8 5.5l7 4.5-7 4.5z" fill="#fff"/><text x="20" y="14" font-size="11.5" fill="#fff">${t}</text></g>`}}
  const hasSel=sel.size>0;
  for(const it of ctx.items){if(!it.proto||it.hidden)continue;const seen=new Set();for(const ds of protoDests(it)){if(seen.has(ds.to))continue;seen.add(ds.to);const f=byId(ds.to);if(!f||f===it||f.type!=='frame')continue;
    const on=sel.has(it.id),c=protoCurve(sr(it),sr(f));const o=hasSel&&!on?.35:1;
    h+=`<g pointer-events="none" opacity="${o}"><path d="${c.d}" fill="none" stroke="${col}" stroke-width="${on?2:1.5}"${ds.dash?' stroke-dasharray="6 4"':''}/><circle cx="${c.p.x}" cy="${c.p.y}" r="3.5" fill="${col}"/>${protoArrow(c.q,c.n2,col)}</g>`}}
  const one=sel.size===1&&byId([...sel][0]);
  if(act&&act.kind==='plink'){const a=sr(act.it),p={x:a.x+a.w,y:a.y+a.h/2},m=toS(act.w.x,act.w.y);const hv=act.hover&&byId(act.hover);
    if(hv){const r=sr(hv);h+=`<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="rgba(59,109,240,.06)" stroke="${col}" stroke-width="2" pointer-events="none"/>`;const c=protoCurve(a,r);h+=`<path d="${c.d}" fill="none" stroke="${col}" stroke-width="2" pointer-events="none"/>${protoArrow(c.q,c.n2,col)}`}
    else h+=`<path d="${protoD(p,{x:1,y:0},m,{x:m.x>p.x?-1:1,y:0})}" fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="5 4" pointer-events="none"/><circle cx="${m.x}" cy="${m.y}" r="4" fill="${col}" pointer-events="none"/>`}
  else if(one&&one.type!=='connector'&&!editing){const a=sr(one),x=a.x+a.w+(isTouchDevice?22:16),y=a.y+a.h/2,r=isTouchDevice?12:8;
    h+=`<g data-plink="${one.id}" style="cursor:crosshair"><title>Drag onto a frame to link</title><circle cx="${x}" cy="${y}" r="${r+6}" fill="transparent"/><circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${col}" stroke-width="2"/><path d="M${x-r/2},${y}h${r}M${x},${y-r/2}v${r}" stroke="${col}" stroke-width="2"/></g>`}
  return h}
function protoLinkDone(a){const f=a.hover&&byId(a.hover);if(!f)return;snapshot();const L=protoMut(a.it);
  const ix=L.find(x=>(x.on||'click')==='click'&&P_TOFRAME(x.do||'go'));if(ix)ix.to=f.id;else L.push({on:'click',do:'go',to:f.id,tr:'instant'});
  lastRightKey='';save();toast('Click “'+layerName(a.it)+'” → '+(f.name||'Frame'))}

/* the player */
function protoStartFrame(f){if(f&&f.type==='frame')return f;const t=topFrameOf(selList()[0]);if(t)return t;const tops=topFrames();
  return tops.find(startOf)||tops.slice().sort((a,b)=>a.y-b.y||a.x-b.x)[0]}
function protoPlay(f){if(mode!=='design'||proto)return;endEdit();f=protoStartFrame(f);if(!f){toast('Draw a frame first: a prototype plays your frames');return}
  pauseVideos();if(document.activeElement&&document.activeElement.blur)document.activeElement.blur();const el=document.createElement('div');el.id='proto';
  el.innerHTML=`<div class="pbar"><span class="ptitle"></span><button data-pp="back" title="Back (← or Backspace)">‹ Back</button><button data-pp="restart" title="Restart (R)">↺ Restart</button><button data-pp="hints" title="Always show hotspots (H)">Hotspots</button><button data-pp="full" title="Full screen (F)">⛶</button><button data-pp="exit" title="Close (Esc)">✕</button></div><div class="pview"><div class="pdev"></div></div>`;
  document.body.appendChild(el);
  proto={el,view:el.querySelector('.pview'),dev:el.querySelector('.pdev'),root:f,hist:[],cur:null,ovs:[],timers:[],hover:null,hov:null,vars:{},swaps:new Map(),hints:localStorage.getItem('drift:hints')==='1'};
  el.classList.toggle('hints',proto.hints);el.querySelector('[data-pp=hints]').classList.toggle('on',proto.hints);
  el.querySelector('.pbar').addEventListener('click',e=>{const b=e.target.closest('[data-pp]');if(!b)return;const a=b.dataset.pp;
    if(a==='back')protoBack();else if(a==='restart')protoRestart();else if(a==='hints')protoHints();else if(a==='full')protoFull();else protoStop()});
  proto.view.addEventListener('click',protoClick);proto.view.addEventListener('pointermove',protoMove);proto.view.addEventListener('pointerleave',()=>protoUnhover());
  addEventListener('resize',protoRelayout);
  protoShow(f,null,false,null)}
function protoStop(){if(!proto)return;protoClear();proto.el.querySelectorAll('video').forEach(v=>v.pause());proto.el.remove();removeEventListener('resize',protoRelayout);
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});proto=null}
function protoClear(){for(const t of proto.timers)clearTimeout(t);proto.timers=[];proto.hover=null;proto.hov=null}
const vpOf=f=>f.scroll&&Array.isArray(f.vp)&&f.vp[0]>0&&f.vp[1]>0?{x:f.x,y:f.y,w:+f.vp[0],h:+f.vp[1]}:{x:f.x,y:f.y,w:f.w,h:f.h};
function protoScale(f){const r=proto.view.getBoundingClientRect(),v=vpOf(f);return Math.min(1,(r.width-48)/v.w,(r.height-48)/v.h)||1}
// one svg of `list` showing world box r at scale s; hotspots are drawn inside it so they scroll along
// lookups see the whole page (main components, their layers) with this screen's stand-ins (swapped variants, scroll ghosts) on top
function protoSVGEl(list,r,s,extra){const box=document.createElement('div');let inner;const ov=new Map();for(const x of [...(extra||[]),...list])ov.set(x.id,x);
  const look=ctx.items.map(i=>ov.get(i.id)||i);const o=ctx;ctx={id:'_tmp',items:look,_proto:true};playDraw=true;
  try{inner=clipMaskDefs(list)+order(list).map(itemWrapped).join('')+labelsSVG(list,1)}finally{playDraw=false;ctx=o}
  let hot='';for(const it of list){if(it.hidden||!ixsOf(it).some(x=>x.on!=='delay'))continue;const b=bbox(it);hot+=`<rect class="phot" x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}"/>`}
  box.innerHTML=`<svg xmlns="${NS}" width="${r.w*s}" height="${r.h*s}" viewBox="${r.x} ${r.y} ${r.w} ${r.h}" preserveAspectRatio="none">${$('#stage defs').outerHTML}<style>${exportCss()}</style>${inner}<g pointer-events="none">${hot}</g></svg>`;
  const svg=box.firstElementChild;svg.__vb=r;svg.__s=s;return svg}
// a frame as it plays: a plain picture, or a scrolling box (with its pinned layers on top); scrolling frames inside it become their own boxes
const protoSw=x=>proto&&proto.swaps.has(x.id)?{...x,instanceOf:proto.swaps.get(x.id)}:x;// variants swapped while playing
function protoBox(fr,s,list0){const V=vpOf(fr);const all=(list0||withFrameKids([fr])).filter(i=>i!==fr).map(protoSw);
  const nested=all.filter(i=>i.type==='frame'&&i.scroll&&!all.some(o=>o!==i&&o.type==='frame'&&o.scroll&&hasAncestor(i,o.id)));
  const inN=new Set();const sub=new Map();for(const nf of nested){const k=withFrameKids([nf]);sub.set(nf,k);for(const c of k)inN.add(c.id)}
  const own=all.filter(i=>!inN.has(i.id));const host=document.createElement('div');host.className='pbox';
  Object.assign(host.style,{width:V.w*s+'px',height:V.h*s+'px'});
  const place=(el,x,y)=>{Object.assign(el.style,{position:'absolute',left:x+'px',top:y+'px'});return el};
  let content=host,C=V;
  if(!fr.scroll){host.appendChild(protoSVGEl([fr,...own],V,s))}
  else{// the frame's own fill stays put; everything else scrolls, except pinned layers
    const ext=shownBounds(own.filter(i=>!i.pin))||V;const hx=fr.scroll!=='v',vy=fr.scroll!=='h';
    C={x:V.x,y:V.y,w:hx?Math.max(V.w,ext.x+ext.w-V.x):V.w,h:vy?Math.max(V.h,ext.y+ext.h-V.y):V.h};
    const bg={...fr,w:V.w,h:V.h,scroll:null};host.appendChild(place(protoSVGEl([bg],V,s),0,0));
    const sc=document.createElement('div');sc.className='pscroll';Object.assign(sc.style,{width:V.w*s+'px',height:V.h*s+'px',overflowX:hx?'auto':'hidden',overflowY:vy?'auto':'hidden'});
    const ghost={...fr,clip:false,hidden:true};const lk=[ghost,...own];
    const inner=document.createElement('div');Object.assign(inner.style,{position:'relative',width:C.w*s+'px',height:C.h*s+'px'});
    inner.appendChild(protoSVGEl(own.filter(i=>!i.pin),C,s,lk));sc.appendChild(inner);place(sc,0,0);host.appendChild(sc);content=inner;
    const pins=own.filter(i=>i.pin);if(pins.length){const p=place(protoSVGEl(pins,V,s,lk),0,0);p.classList.add('ppin');host.appendChild(p)}}
  for(const nf of nested){const b=protoBox(nf,s,sub.get(nf));const nb=bbox(nf);place(b,(nb.x-C.x)*s,(nb.y-C.y)*s);(fr.scroll&&nf.pin?host:content).appendChild(b)}
  return host}
// base screens live in .pdev (the device: clips the transitions to the screen, like Figma); overlays float above it
function protoPlace(el,f,s,base){const r=proto.view.getBoundingClientRect(),V=vpOf(f),W=V.w*s,H=V.h*s;const R=f.radii||(f.r?[f.r,f.r,f.r,f.r]:null);
  Object.assign(el.style,{left:base?'0':(r.width-W)/2+'px',top:base?'0':(r.height-H)/2+'px',width:W+'px',height:H+'px',borderRadius:R?R.map(v=>(+v||0)*s+'px').join(' '):''});el.__s=s;
  if(base)Object.assign(proto.dev.style,{left:(r.width-W)/2+'px',top:(r.height-H)/2+'px',width:W+'px',height:H+'px',borderRadius:el.style.borderRadius})}
function protoLayer(f,s,base){const d=document.createElement('div');d.className='pscr';d.__f=f;protoPlace(d,f,s,base);d.appendChild(protoBox(f,s));playerVideos(d);return d}
function protoRelayout(){if(!proto||!proto.cur)return;const s=protoScale(proto.cur.f);for(const L of [proto.cur,...proto.ovs])L.s=s;protoRefresh()}
// redraw what's on screen in place (window resized, or a variant was swapped), keeping scroll positions
function protoRefresh(fade){for(const L of [proto.cur,...proto.ovs]){const old=L.el;const sc=[...old.querySelectorAll('.pscroll')].map(e=>[e.scrollLeft,e.scrollTop]);
  const el=protoLayer(L.f,L.s,L===proto.cur);if(old.classList.contains('pov'))el.classList.add('pov');if(old.style.pointerEvents)el.style.pointerEvents=old.style.pointerEvents;
  el.querySelectorAll('.pscroll').forEach((e,i)=>{if(sc[i])requestAnimationFrame(()=>{e.scrollLeft=sc[i][0];e.scrollTop=sc[i][1]})});
  if(fade>0){old.__gone=true;old.style.pointerEvents='none';old.after(el);el.animate([{opacity:0},{opacity:1}],{duration:fade});setTimeout(()=>old.remove(),fade)}else old.replaceWith(el);L.el=el}}
function protoAnim(nw,old,ix,back){const tr=ix&&ix.tr||'instant',dur=ix&&ix.dur!=null?+ix.dur:300;
  if(old){old.__gone=true;old.style.pointerEvents='none'}
  if(tr==='instant'||!(dur>0)){if(old)old.remove();return}
  if(tr==='smart'&&nw&&old){protoSmart(nw,old,dur);setTimeout(()=>old.remove(),dur);return}
  const box=(nw||old).parentElement===proto.dev?proto.dev:proto.view,W=box.clientWidth,H=box.clientHeight;const [dx,dy]={left:[1,0],right:[-1,0],up:[0,1],down:[0,-1]}[ix.dir||'left']||[1,0];
  const off=(k)=>`translate(${dx*k*W}px,${dy*k*H}px)`,o={duration:dur,easing:'cubic-bezier(.3,0,.2,1)'};
  const A=(el,kf)=>el&&el.animate(kf,o);
  // "out" transitions move the old screen away over the new one; going back plays every transition in reverse
  const out=tr==='moveout'||tr==='slideout';if(out&&old&&!back)old.style.zIndex=2;if(back&&!out&&old)old.style.zIndex=2;
  if(!back){if(tr==='dissolve'||tr==='smart')A(nw,[{opacity:0},{opacity:1}]);
    else if(tr==='moveout')A(old,[{transform:'none'},{transform:off(-1)}]);
    else if(tr==='slideout'){A(old,[{transform:'none'},{transform:off(-1)}]);A(nw,[{transform:off(.3),opacity:.5},{transform:'none',opacity:1}])}
    else A(nw,[{transform:off(1)},{transform:'none'}]);
    if(tr==='push')A(old,[{transform:'none'},{transform:off(-1)}]);else if(tr==='slide')A(old,[{transform:'none',opacity:1},{transform:off(-.3),opacity:.5}])}
  else{if(tr==='dissolve'||tr==='smart')A(old,[{opacity:1},{opacity:0}]);
    else if(tr==='moveout'){if(nw){nw.style.zIndex=2;A(nw,[{transform:off(-1)},{transform:'none'}])}}
    else if(tr==='slideout'){if(nw){nw.style.zIndex=2;A(nw,[{transform:off(-1)},{transform:'none'}])}A(old,[{transform:'none',opacity:1},{transform:off(.3),opacity:.5}])}
    else A(old,[{transform:'none'},{transform:off(1)}]);
    if(tr==='push')A(nw,[{transform:off(-1)},{transform:'none'}]);else if(tr==='slide')A(nw,[{transform:off(-.3),opacity:.5},{transform:'none',opacity:1}])}
  if(nw)setTimeout(()=>{nw.style.zIndex=''},dur);if(old)setTimeout(()=>old.remove(),dur)}
/* Smart animate: layers with the same name (and kind) in both frames glide from where they were to where they are;
   the rest of the old screen fades out over the new one, new layers fade in. */
function protoSmart(nw,old,dur){const fo=old.__f,fn=nw.__f,o={duration:dur,easing:'cubic-bezier(.3,0,.2,1)'};
  const key=i=>i.type+'|'+layerName(i);const pool=new Map();
  for(const i of withFrameKids([fo]))if(i!==fo&&!i.hidden){const k=key(i);if(!pool.has(k))pool.set(k,[]);pool.get(k).push(i)}
  const elOf=(L,id)=>L.querySelector(`[data-id="${CSS.escape(id)}"]`);
  const wrap=el=>{const g=document.createElementNS(NS,'g');el.replaceWith(g);g.appendChild(el);g.style.transformBox='view-box';g.style.transformOrigin='0 0';return g};
  const kids=withFrameKids([fn]).filter(i=>i!==fn&&!i.hidden);
  for(const n of kids){const el=elOf(nw,n.id);if(!el)continue;const m=(pool.get(key(n))||[]).shift();
    if(!m){wrap(el).animate([{opacity:0},{opacity:1}],o);continue}
    const oe=elOf(old,m.id);if(oe)oe.style.opacity=0;
    const a=bbox(m),b=bbox(n),fx=fn.x+(a.x-fo.x),fy=fn.y+(a.y-fo.y),kx=b.w>0?a.w/b.w:1,ky=b.h>0?a.h/b.h:1;
    if(Math.abs(fx-b.x)<.5&&Math.abs(fy-b.y)<.5&&Math.abs(kx-1)<.002&&Math.abs(ky-1)<.002&&(m.op??1)===(n.op??1))continue;
    wrap(el).animate([{transform:`translate(${fx-b.x*kx}px,${fy-b.y*ky}px) scale(${kx},${ky})`,opacity:(m.op??1)/((n.op??1)||1)},{transform:'translate(0px,0px) scale(1,1)',opacity:1}],o)}
  const fe=elOf(old,fo.id);if(fe)fe.style.opacity=0;old.style.zIndex=2;old.animate([{opacity:1},{opacity:0}],o)}
function protoShow(f,animIx,back,curIx){protoClear();for(const o of proto.ovs){o.el.remove();o.dim&&o.dim.remove()}proto.ovs=[];
  const s=protoScale(f),old=proto.cur&&proto.cur.el,el=protoLayer(f,s,true);
  if(back&&old)proto.dev.insertBefore(el,old);else proto.dev.appendChild(el);
  proto.cur={f,el,s,ix:curIx};protoAnim(el,old,animIx,back);protoArm(f);protoTitle()}
function protoTitle(){const t=proto.el.querySelector('.ptitle');const fl=startOf(proto.root);t.textContent=(fl?fl+' · ':'')+(proto.cur.f.name||'Frame');proto.el.querySelector('[data-pp=back]').disabled=!proto.hist.length&&!proto.ovs.length}
function protoArm(f){for(const it of withFrameKids([f]).map(protoSw))for(const ix of ixsOf(it))if(ix.on==='delay'){const at=proto.cur;proto.timers.push(setTimeout(()=>{if(proto&&proto.cur===at)protoRun(ix,null,it)},Math.max(0,ix.wait??800)))}}
// Figma variables: SET_VARIABLE and CONDITIONAL (if/else) blocks, with the usual maths and comparisons
function protoEval(v){if(v==null||typeof v!=='object')return v;const t=v.type;
  if(t==='VARIABLE_ALIAS'){const id=v.value&&v.value.id||v.id;return id in proto.vars?proto.vars[id]:{STRING:'',FLOAT:0,BOOLEAN:false}[v.resolvedType]}
  if(t==='EXPRESSION'){const e=v.value||{};const A=(e.expressionArguments||[]).map(protoEval),[x,y]=A,eq=(x===y||String(x)===String(y));
    switch(e.expressionFunction){case'ADDITION':return typeof x==='string'||typeof y==='string'?String(x??'')+String(y??''):(+x||0)+(+y||0);case'SUBTRACTION':return(+x||0)-(+y||0);
      case'MULTIPLICATION':return(+x||0)*(+y||0);case'DIVISION':return +y?(+x||0)/+y:0;case'EQUALS':return eq;case'NOT_EQUAL':return!eq;
      case'LESS_THAN':return +x<+y;case'LESS_THAN_OR_EQUAL':return +x<=+y;case'GREATER_THAN':return +x>+y;case'GREATER_THAN_OR_EQUAL':return +x>=+y;
      case'AND':return A.every(Boolean);case'OR':return A.some(Boolean);case'NOT':return!x;case'NEGATE':return-(+x||0);default:return undefined}}
  return v.value}
function protoLogic(a,it,how){if(!a)return;
  if(a.type==='SET_VARIABLE'){if(a.variableId)proto.vars[a.variableId]=protoEval(a.variableValue);return}
  if(a.type==='CONDITIONAL')for(const b of a.conditionalBlocks||[])if(!b.condition||protoEval(b.condition)){for(const c of b.actions||[]){const o=figAct(c,'click',it);if(o)protoRun(o,how,it)}break}}
function protoRun(ix,how,it){const d=ix.do||'go';
  if(d==='logic')return protoLogic(ix.act,it,how);
  if(d==='change'){if(!it||!byId(ix.to))return;const prev=proto.swaps.get(it.id);proto.swaps.set(it.id,ix.to);protoRefresh(ix.tr&&ix.tr!=='instant'?Math.min(+(ix.dur??300),400):0);if(how==='hover')proto.hovSwap={id:it.id,prev};return}
  if(d==='back')return protoBack();if(d==='close')return protoCloseOverlay();
  if(d==='url'){const u=safeUrl(ix.url);if(u!=='about:blank')window.open(u,'_blank','noopener');return}
  if(d==='scroll'){const L=proto.ovs.length?proto.ovs[proto.ovs.length-1].el:proto.cur.el;const el=ix.to&&L.querySelector(`[data-id="${CSS.escape(ix.to)}"]`);if(el)el.scrollIntoView({behavior:ix.tr==='instant'?'auto':'smooth',block:'start',inline:'start'});return}
  const f=ix.to&&byId(ix.to);if(!f||f.type!=='frame'){toast(ix.to?'That link goes to a frame that was deleted':'Pick a frame for this interaction first');return}
  if(d==='swap'&&proto.ovs.length){const o=proto.ovs.pop();o.el.remove();o.dim&&o.dim.remove();return protoOpenOverlay(f,{...ix,tr:'instant'},how)}
  if(d==='overlay'||d==='swap')return protoOpenOverlay(f,ix,how);
  proto.hist.push({f:proto.cur.f,ix:proto.cur.ix});protoShow(f,ix,false,ix)}
// an overlay opened by hovering has no backdrop and lets the pointer through, so leaving the trigger closes it
function protoOpenOverlay(f,ix,how){const el=protoLayer(f,proto.cur.s);el.classList.add('pov');let dim=null;
  if(how==='hover')el.style.pointerEvents='none';else{dim=document.createElement('div');dim.className='pdim';proto.view.appendChild(dim)}
  proto.view.appendChild(el);proto.ovs.push({f,el,dim,ix,s:proto.cur.s});const a=ix.tr==='smart'?{...ix,tr:'dissolve'}:ix;protoAnim(el,null,a,false);
  if(dim)dim.animate([{opacity:0},{opacity:1}],{duration:Math.max(1,+(ix.dur??300))});protoArm(f);protoTitle()}
function protoCloseOverlay(){const o=proto.ovs.pop();if(!o)return false;const ix=o.ix&&(o.ix.tr||'instant')!=='instant'?(o.ix.tr==='smart'?{...o.ix,tr:'dissolve'}:o.ix):null;protoAnim(null,o.el,ix,true);if(!ix)o.el.remove();
  if(o.dim){if(ix){o.dim.animate([{opacity:1},{opacity:0}],{duration:+(ix.dur??300)});setTimeout(()=>o.dim.remove(),+(ix.dur??300))}else o.dim.remove()}
  if(proto.hov&&proto.hov.ov===o)proto.hov=null;protoTitle();return true}
function protoBack(){if(protoCloseOverlay())return;const prev=proto.hist.pop();if(!prev)return;protoShow(prev.f,proto.cur.ix,true,prev.ix)}
function protoRestart(){proto.hist=[];proto.vars={};proto.swaps.clear();proto.hov=null;proto.cur&&proto.cur.el.remove();proto.cur=null;for(const o of proto.ovs){o.el.remove();o.dim&&o.dim.remove()}proto.ovs=[];protoShow(proto.root,null,false,null)}
function protoHints(){proto.hints=!proto.hints;localStorage.setItem('drift:hints',proto.hints?'1':'0');proto.el.classList.toggle('hints',proto.hints);proto.el.querySelector('[data-pp=hints]').classList.toggle('on',proto.hints)}
function protoFull(){if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else if(proto.el.requestFullscreen)proto.el.requestFullscreen().catch(()=>{})}
function protoFlash(){proto.el.classList.remove('flash');void proto.el.offsetWidth;proto.el.classList.add('flash');clearTimeout(protoFlash.t);protoFlash.t=setTimeout(()=>proto&&proto.el.classList.remove('flash'),700)}
// what was hit, then the frames around it (smallest first): the first one with a matching interaction wins, like Figma
function protoChain(L,e){const f=L.__f;const svg=e.target.closest&&e.target.closest('svg');let w;
  if(svg&&svg.__vb&&L.contains(svg)){const r=svg.getBoundingClientRect();w={x:svg.__vb.x+(e.clientX-r.left)/svg.__s,y:svg.__vb.y+(e.clientY-r.top)/svg.__s}}
  else{const r=L.getBoundingClientRect(),s=L.__s||1;w={x:f.x+(e.clientX-r.left)/s,y:f.y+(e.clientY-r.top)/s}}
  const list=withFrameKids([f]),ids=new Set(list.map(i=>i.id));let it=null;
  for(let t=e.target.closest&&e.target.closest('[data-id]');t&&L.contains(t);t=t.parentElement&&t.parentElement.closest('[data-id]'))if(ids.has(t.dataset.id)){it=byId(t.dataset.id);break}
  const chain=it?[it]:[];const ib=it&&bbox(it);
  for(const fr of list.filter(i=>i.type==='frame'&&i!==it&&!i.hidden&&(it?inside(ib,bbox(i))||hasAncestor(it,i.id):pointIn(w,bbox(i)))).sort((a,b)=>bbox(a).w*bbox(a).h-bbox(b).w*bbox(b).h))chain.push(fr);
  return chain}
const protoFind=(chain,on)=>{for(const c0 of chain){const c=protoSw(c0);const L=ixsOf(c).filter(x=>(x.on||'click')===on);if(L.length)return{it:c0,L}}return null};
function protoTop(e){const L=e.target.closest&&e.target.closest('.pscr');return L&&!L.__gone?L:null}
function protoClick(e){if(e.target.closest('video'))return;if(e.target.classList.contains('pdim')){protoCloseOverlay();return}
  const L=protoTop(e);const h=L&&protoFind(protoChain(L,e),'click');if(h)h.L.forEach(ix=>protoRun(ix,null,h.it));else protoFlash()}
function protoUnhover(){const h=proto&&proto.hov;if(!h)return;proto.hov=null;if(h.ov&&proto.ovs.includes(h.ov)){proto.ovs.splice(proto.ovs.indexOf(h.ov),1);proto.ovs.push(h.ov);protoCloseOverlay()}
  if(h.swap){if(h.swap.prev===undefined)proto.swaps.delete(h.swap.id);else proto.swaps.set(h.swap.id,h.swap.prev);protoRefresh(120)}}
function protoMove(e){const L=protoTop(e);const chain=L?protoChain(L,e):[];
  if(proto.hov&&!chain.includes(proto.hov.it))protoUnhover();
  const hv=protoFind(chain,'hover');if(hv&&!proto.hov){const n=proto.ovs.length;proto.hovSwap=null;hv.L.forEach(ix=>protoRun(ix,'hover',hv.it));proto.hov={it:hv.it,ov:proto.ovs.length>n?proto.ovs[proto.ovs.length-1]:null,swap:proto.hovSwap};if(!proto.hov.ov&&!proto.hov.swap)proto.hov=null}
  const h=protoFind(chain,'enter');const id=h?h.it.id:null;if(id===proto.hover)return;proto.hover=id;if(h)h.L.forEach(ix=>protoRun(ix,null,h.it))}
function protoKey(e){const k=e.key;if(['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName))return;
  if(k==='Escape'){e.preventDefault();if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});else protoStop()}
  else if(k==='ArrowLeft'||k==='Backspace'){e.preventDefault();protoBack()}
  else if(k==='r'||k==='R'){if(!e.metaKey&&!e.ctrlKey){e.preventDefault();protoRestart()}}
  else if(k==='h'||k==='H'){e.preventDefault();protoHints()}
  else if(k==='f'||k==='F'){e.preventDefault();protoFull()}}
$('#protoBtn').onclick=()=>protoPlay();

/* ---------- misc ---------- */
$('#undoBtn').onclick=undo;$('#redoBtn').onclick=redo;
let toastT;function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),2800)}
addEventListener('resize',()=>{render();placeEditor()});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&file){file.view={...view};persist()}});
addEventListener('pagehide',()=>{if(file){file.view={...view};persist()}});
addEventListener('pointerdown',e=>{if(!e.target.closest('#menu,#menuBtn'))$('#menu').classList.remove('show')},true);

/* ---------- starter content ---------- */
function starterFile(kind){
  const f=newFile(kind);
  if(kind==='jam'){f.name='My first board';
    f.items=[{id:uid(),type:'text',x:-330,y:-210,w:700,h:58,fs:44,bold:true,ink:'#1f1d1a',text:'Welcome to Driftboard'},
      {id:'w1',type:'sticky',x:-330,y:-100,w:200,h:200,fill:FILLS[0],text:'Double-click (or double-tap) me to edit'},
      {id:'w2',type:'sticky',x:-60,y:-100,w:200,h:200,fill:FILLS[3],text:'Drag empty space to pan. Pinch or ⌘/Ctrl+scroll to zoom.'},
      {id:'w3',type:'sticky',x:210,y:-100,w:200,h:200,fill:FILLS[4],text:'Delete these and make it yours'},
      {id:uid(),type:'connector',from:{id:'w1'},to:{id:'w2'},stroke:INKS[0],text:''},{id:uid(),type:'connector',from:{id:'w2'},to:{id:'w3'},stroke:INKS[0],text:''}]}
  if(kind==='design'){f.name='My first design';const fr={id:uid(),type:'frame',name:'Phone',x:0,y:0,w:390,h:844,fill:'#ffffff'};
    f.items=[fr,{id:uid(),type:'rect',x:24,y:72,w:342,h:200,r:20,fill:'#B3D7FF',stroke:'none'},
      {id:uid(),type:'text',x:24,y:300,w:342,h:40,fs:30,bold:true,ink:'#1f1d1a',text:'Hello, Design'},
      {id:uid(),type:'text',x:24,y:350,w:342,h:60,fs:16,ink:'#5b5750',text:'Frames are artboards. Select layers on the left; edit size, colour and text on the right.'},
      {id:uid(),type:'rect',x:24,y:760,w:342,h:52,r:26,fill:'#1f1d1a',stroke:'none',text:'Get started',ink:'#ffffff',fs:17,bold:true}];
    f.items.forEach(i=>{if(i.type==='text')withItems(f.items,()=>fitText(i))})}
  if(kind==='present'){f.name='My first deck';const s=f.slides[0];s.bg='#1f1d1a';
    s.items=[{id:uid(),type:'text',x:160,y:400,w:1600,h:120,fs:110,bold:true,ink:'#ffffff',text:'Your deck starts here'},
      {id:uid(),type:'text',x:164,y:560,w:1500,h:60,fs:40,ink:'#cfc9bf',text:'Add slides on the left. Press Present to play full screen.'},
      {id:uid(),type:'rect',x:160,y:360,w:120,h:12,r:6,fill:'#FFC9A0',stroke:'none'}];
    const s2=newSlide();s2.items=[{id:uid(),type:'text',x:160,y:140,w:1600,h:90,fs:72,bold:true,ink:'#1f1d1a',text:'A second slide'},{id:uid(),type:'text',x:160,y:280,w:1400,h:200,fs:40,ink:'#3d3a35',text:'- Shapes, text, images, arrows and pen\n- Align and snap to the slide edges\n- Export as PDF from the menu'}];f.slides.push(s2);
    const m=mode;mode='present';for(const sl of f.slides)for(const i of sl.items)if(i.type==='text')withItems(sl.items,()=>fitText(i));mode=m}
  return f}

/* ---------- boot ---------- */
if(window.driftNative)document.body.classList.add('native');
if(window.driftNative)loadLocalFonts().then(()=>{if(ctx)render()});
// desktop: an update was downloaded in the background; it applies on the next start
const UPD={shown:null,later:null};
function showUpdate(v){if(!v||UPD.later===v||UPD.shown===v&&$('#updBar'))return;UPD.shown=v;let bar=document.getElementById('updBar');if(!bar){bar=document.createElement('div');bar.id='updBar';document.body.appendChild(bar)}
  bar.innerHTML=`<span>Driftboard ${esc(v)} is ready.</span><button id="updNow">Restart now</button><button id="updLater">Later</button>`;
  $('#updNow').onclick=async()=>{clearTimeout(saveT);await persist();driftNative.restart()};$('#updLater').onclick=()=>{UPD.later=v;bar.remove()}}
// ask the shell whether an update is waiting (and, on 1.6+ shells, to look for a new one); runs at start, on focus and every few minutes
function pollUpdate(){if(!window.driftNative)return;const p=driftNative.checkUpdates?driftNative.checkUpdates():Promise.resolve();
  p.catch(()=>{}).then(()=>driftNative.versions&&driftNative.versions()).then(x=>{if(x&&x.pending)showUpdate(x.pending)}).catch(()=>{})}
if(window.driftNative){if(driftNative.onUpdateReady)driftNative.onUpdateReady(v=>showUpdate(v));
  pollUpdate();setInterval(pollUpdate,2*60*1000);addEventListener('focus',pollUpdate);document.addEventListener('visibilitychange',()=>{if(!document.hidden)pollUpdate()})}
(async()=>{
  try{await DB.open();const st=await loadState();if(st){S=st;if(st._legacy){delete S._legacy;await persist();await DB.batch([],['state'])}}
  }catch(e){toast('Storage unavailable: your work will not be saved')}
  S.last=S.last||{};S.folders=S.folders||[];S.open=(S.open||[]).filter(id=>S.files.find(f=>f.id===id));S.files.forEach(f=>{if(!lazyFiles.has(f))normalizeFile(f)});
  if(!S.files.length){S.files.push(starterFile('jam'),starterFile('design'),starterFile('present'))}
  if(S.active&&S.active!=='home'&&S.files.find(f=>f.id===S.active))openFile(S.active);else goHome();
  if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{});
  if(!S.pruned151){const roots=S.folders.filter(f=>!f.parent&&f.name==='Figma boards');const ids=new Set();const add=id=>{ids.add(id);S.folders.filter(x=>x.parent===id).forEach(x=>add(x.id))};roots.forEach(r=>add(r.id));
    if(ids.size&&pruneEmptyFolders(ids))renderHome&&S.active==='home'&&renderHome();S.pruned151=true;persist()}
  // move any embedded data: images into the asset store, then drop images nothing uses (only once every board is read)
  // tidy stored images a little after start, without reading every board into memory
  setTimeout(()=>gcAssets(),15000);
  if('serviceWorker' in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
})();
