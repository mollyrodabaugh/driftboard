// Driftboard desktop shell (Electron).
const { app, BrowserWindow, protocol, net, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { pathToFileURL } = require('url');

// Serve the app from app://driftboard/ so storage (IndexedDB) has a stable origin.
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }]);
const ROOT = path.join(__dirname, 'app');
const crypto = require('crypto');

// ---- Automatic updates of the app's pages (index.html, app.js, app.css, icons) ----
// The feed is a manifest in a public GitHub repo: { version, minShell, files: { "app.js": "<sha256>", ... } }.
// New files are downloaded to <userData>/web/<version>/, checked against their hashes, and used from the next start.
const FEED = process.env.DRIFT_FEED || 'https://raw.githubusercontent.com/mollyrodabaugh/driftboard/main/web/';
const BUNDLED_WEB = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'version.json'), 'utf8')).version; } catch { return app.getVersion(); } })();
const vnum = v => String(v || '0').split('.').map(n => parseInt(n, 10) || 0);
const newer = (a, b) => { const x = vnum(a), y = vnum(b); for (let i = 0; i < 3; i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); } return false; };
let webRoot = ROOT, webVersion = BUNDLED_WEB, pendingUpdate = null;

// Library location: boards and images live in Chromium's IndexedDB inside userData. A pointer file in the
// default folder (%APPDATA%\Driftboard\library.json) can move userData elsewhere, e.g. E:\Driftboard\Library.
const DEFAULT_UD = app.getPath('userData');
const pointerPath = path.join(DEFAULT_UD, 'library.json');
const readPointer = () => { try { return JSON.parse(fs.readFileSync(pointerPath, 'utf8')); } catch { return {}; } };
const writePointer = (p) => { fs.mkdirSync(DEFAULT_UD, { recursive: true }); fs.writeFileSync(pointerPath, JSON.stringify(p)); };
const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
let libNote = null;
(function useLibrary() {
  const ptr = readPointer();
  if (!ptr.path) return;
  const target = ptr.path;
  try {
    fs.mkdirSync(target, { recursive: true });
    if (ptr.migrateFrom && !same(ptr.migrateFrom, target)) {
      const src = path.join(ptr.migrateFrom, 'IndexedDB'), dst = path.join(target, 'IndexedDB');
      if (fs.existsSync(src) && !fs.existsSync(dst)) {
        Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 2000); // let the previous instance finish closing its storage
        try { fs.cpSync(src, dst, { recursive: true }); }
        catch (e) { try { fs.rmSync(dst, { recursive: true, force: true }); } catch {} throw e; }
        libNote = { moved: true, from: ptr.migrateFrom, to: target };
      } else libNote = { moved: false, to: target, existing: fs.existsSync(dst) };
      writePointer({ path: target });
    }
    app.setPath('userData', target);
  } catch (e) {
    const back = ptr.migrateFrom && !same(ptr.migrateFrom, DEFAULT_UD) ? ptr.migrateFrom : null;
    try { writePointer(back ? { path: back } : {}); } catch {}
    if (back) app.setPath('userData', back);
    libNote = { error: `Driftboard couldn't use the library folder ${target} (${e.message}). It is using ${back || DEFAULT_UD} instead.` };
  }
})();

if (!app.requestSingleInstanceLock()) { app.quit(); }
let win;

function createWindow() {
  const state = loadState();
  win = new BrowserWindow({
    width: state.width || 1400, height: state.height || 900, x: state.x, y: state.y,
    minWidth: 480, minHeight: 400, backgroundColor: '#f6f4ef', title: 'Driftboard',
    icon: path.join(ROOT, 'icons', 'icon-512.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, spellcheck: true }
  });
  if (state.maximized) win.maximize();
  win.loadURL('app://driftboard/index.html');
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url === 'about:blank' || url === '') return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: '#1c1b19', icon: path.join(ROOT, 'icons', 'icon-512.png') } };
    if (/^https?:/.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://')) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url); } });
  const persist = () => { if (!win || win.isDestroyed()) return; const b = win.getNormalBounds(); saveState({ ...b, maximized: win.isMaximized() }); };
  win.on('close', persist);
}

const statePath = () => path.join(app.getPath('userData'), 'window.json');
function loadState() { try { return JSON.parse(fs.readFileSync(statePath(), 'utf8')); } catch { return {}; } }
function saveState(s) { try { fs.writeFileSync(statePath(), JSON.stringify(s)); } catch {} }

// PDF export: render the page HTML off-screen and print it with the page sizes it declares.
ipcMain.handle('save-pdf', async (_e, html, name) => {
  const { canceled, filePath } = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), name), filters: [{ name: 'PDF', extensions: ['pdf'] }] });
  if (canceled || !filePath) return false;
  const tmp = path.join(os.tmpdir(), 'driftboard-pdf-' + Date.now() + '.html');
  fs.writeFileSync(tmp, html);
  const w = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
  try {
    await w.loadURL(pathToFileURL(tmp).href);
    await new Promise(r => setTimeout(r, 300));
    const pdf = await w.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, margins: { marginType: 'none' } });
    fs.writeFileSync(filePath, pdf);
    shell.showItemInFolder(filePath);
    return true;
  } finally { w.destroy(); fs.rm(tmp, () => {}); }
});

ipcMain.handle('library-get', () => app.getPath('userData'));
ipcMain.handle('library-choose', async () => {
  const cur = app.getPath('userData');
  const { canceled, filePaths } = await dialog.showOpenDialog(win, { title: 'Choose a folder for your Driftboard library', defaultPath: cur, properties: ['openDirectory', 'createDirectory'] });
  if (canceled || !filePaths[0] || same(filePaths[0], cur)) return false;
  writePointer({ path: filePaths[0], migrateFrom: cur });
  app.relaunch(); app.quit();
  return true;
});
function showLibNote() {
  if (!libNote) return;
  const n = libNote; libNote = null;
  if (n.error) { dialog.showMessageBox(win, { type: 'warning', message: 'Library folder unavailable', detail: n.error }); return; }
  if (n.moved) {
    dialog.showMessageBox(win, { type: 'info', message: 'Library moved', detail: `Your boards and images are now stored in:\n${n.to}\n\nThe old copy is still in:\n${n.from}\n\nCheck that everything is there, then you can delete the old copy to free space.`, buttons: ['Keep old copy for now', 'Delete old copy'], defaultId: 0, cancelId: 0 })
      .then(r => { if (r.response === 1) { try { fs.rmSync(path.join(n.from, 'IndexedDB'), { recursive: true, force: true }); } catch (e) { dialog.showMessageBox(win, { type: 'warning', message: 'Could not delete the old copy', detail: e.message }); } } });
  } else dialog.showMessageBox(win, { type: 'info', message: 'Library location changed', detail: `Driftboard now uses:\n${n.to}` + (n.existing ? '\n\nThat folder already had a library, so it was opened as is. Your previous library was left where it was.' : '') });
}

const webDir = () => path.join(app.getPath('userData'), 'web');
function pickWebRoot() {
  try {
    const cur = JSON.parse(fs.readFileSync(path.join(webDir(), 'current.json'), 'utf8'));
    const dir = path.join(webDir(), cur.version);
    if (newer(cur.version, BUNDLED_WEB) && fs.existsSync(path.join(dir, 'index.html'))) { webRoot = dir; webVersion = cur.version; }
    // tidy older downloads
    for (const d of fs.readdirSync(webDir())) if (d !== cur.version && d !== 'current.json') fs.rmSync(path.join(webDir(), d), { recursive: true, force: true });
  } catch {}
}
// Checks run at start, every 15 minutes, when the window gets focus, and when the page asks (throttled).
let checking = null, lastCheck = 0;
function checkForUpdate(manual) {
  if (checking) return manual ? checking.then(() => checkForUpdate(true)) : checking;
  lastCheck = Date.now();
  checking = doCheck(manual).finally(() => { checking = null; });
  return checking;
}
const checkSoon = (minGap) => { if (Date.now() - lastCheck >= minGap) checkForUpdate(false); };
const tellPending = () => { if (pendingUpdate && win && !win.isDestroyed()) win.webContents.send('update-ready', pendingUpdate, ''); };
async function doCheck(manual) {
  try {
    const r = await net.fetch(FEED + 'manifest.json?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error('update feed answered ' + r.status);
    const m = await r.json();
    const have = pendingUpdate || webVersion;
    if (!newer(m.version, have)) { if (manual) dialog.showMessageBox(win, { type: 'info', message: 'Driftboard is up to date', detail: `Version ${have}` }); return; }
    if (m.minShell && newer(m.minShell, app.getVersion())) {
      if (manual || !checkForUpdate.toldShell) dialog.showMessageBox(win, { type: 'info', message: `Driftboard ${m.version} needs a one-time reinstall`, detail: m.shellNote || 'This update changes the desktop app itself. Download the new installer once; after that updates are automatic again.' });
      checkForUpdate.toldShell = true; return;
    }
    const dir = path.join(webDir(), m.version), tmp = dir + '.part';
    fs.rmSync(tmp, { recursive: true, force: true });
    for (const [name, hash] of Object.entries(m.files || {})) {
      if (name.includes('..') || path.isAbsolute(name)) throw new Error('bad file name in update');
      const fr = await net.fetch(FEED + name.split('/').map(encodeURIComponent).join('/') + '?v=' + m.version, { cache: 'no-store' });
      if (!fr.ok) throw new Error(`could not download ${name} (${fr.status})`);
      const buf = Buffer.from(await fr.arrayBuffer());
      if (crypto.createHash('sha256').update(buf).digest('hex') !== hash) throw new Error(`${name} failed its check`);
      const out = path.join(tmp, name); fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, buf);
    }
    if (!fs.existsSync(path.join(tmp, 'index.html'))) throw new Error('update has no index.html');
    fs.rmSync(dir, { recursive: true, force: true }); fs.renameSync(tmp, dir);
    fs.writeFileSync(path.join(webDir(), 'current.json'), JSON.stringify({ version: m.version }));
    pendingUpdate = m.version;
    if (win && !win.isDestroyed()) win.webContents.send('update-ready', m.version, m.notes || '');
  } catch (e) {
    if (manual) dialog.showMessageBox(win, { type: 'warning', message: 'Could not check for updates', detail: e.message });
    else console.warn('update check failed', e.message);
  }
}
// Native folder import: list a folder (no file contents pass through IPC; the page fetches each file via app://driftboard/__import/...)
const importRoots = new Map();
function listImport(root) {
  root = path.resolve(root);
  const token = crypto.randomBytes(8).toString('hex'); importRoots.set(token, root);
  const files = [];
  const walk = (dir, rel) => { let ents; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const e of ents) { const r = rel ? rel + '/' + e.name : e.name; if (e.isDirectory()) walk(path.join(dir, e.name), r); else if (e.isFile()) files.push(r); } };
  walk(root, '');
  return { token, name: path.basename(root), root, files };
}
ipcMain.handle('import-pick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choose a folder of Driftboard files to import', defaultPath: fs.existsSync('E:\\Driftboard') ? 'E:\\Driftboard' : app.getPath('documents'), properties: ['openDirectory'] });
  if (r.canceled || !r.filePaths[0]) return null;
  return listImport(r.filePaths[0]);
});
ipcMain.handle('import-list', (_e, root) => fs.existsSync(root) ? listImport(root) : null);
// Fetch a picture or video for the page when the site won't serve it to the app's page (no CORS, or a CDN that only
// serves its own site, like Midjourney's). Tries as the site itself first, then plainly.
ipcMain.handle('fetch-url', async (_e, url) => {
  let u; try { u = new URL(url); } catch { return { ok: false, error: 'bad url' }; }
  if (!/^https?:$/.test(u.protocol)) return { ok: false, error: 'bad url' };
  const site = /(^|\.)midjourney\.com$/i.test(u.hostname) ? 'https://www.midjourney.com' : u.origin;
  let last = '';
  for (const headers of [{ Origin: site, Referer: site + '/' }, { Referer: site + '/' }, {}]) {
    try {
      const r = await net.fetch(u.href, { headers, bypassCustomProtocolHandlers: true });
      if (r.ok) return { ok: true, status: r.status, type: r.headers.get('content-type') || '', buf: new Uint8Array(await r.arrayBuffer()) };
      last = 'HTTP ' + r.status;
    } catch (e) { last = String((e && e.message) || e); }
  }
  return { ok: false, error: last };
});
ipcMain.handle('restart-app', () => { app.relaunch(); app.quit(); });
ipcMain.handle('update-check', () => { checkSoon(60 * 1000); return pendingUpdate; });
ipcMain.handle('app-version', () => ({ shell: app.getVersion(), web: webVersion, pending: pendingUpdate }));

app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  pickWebRoot();
  protocol.handle('app', (req) => {
    const u = new URL(req.url);
    let p = decodeURIComponent(u.pathname);
    if (p === '/' || p === '') p = '/index.html';
    // files from a folder the user picked for import: app://driftboard/__import/<token>/<relative path>
    const im = p.match(/^\/__import\/([0-9a-f]{16})\/(.+)$/);
    if (im) {
      const root = importRoots.get(im[1]);
      if (!root) return new Response('Not found', { status: 404 });
      const f = path.normalize(path.join(root, im[2]));
      if (!f.startsWith(root + path.sep)) return new Response('Not found', { status: 404 });
      return net.fetch(pathToFileURL(f).href);
    }
    let file = path.normalize(path.join(webRoot, p));
    if (!file.startsWith(webRoot)) return new Response('Not found', { status: 404 });
    if (webRoot !== ROOT && !fs.existsSync(file)) file = path.normalize(path.join(ROOT, p));
    if (!file.startsWith(webRoot) && !file.startsWith(ROOT)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).href);
  });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { label: 'File', submenu: [{ label: 'Check for updates…', click: () => checkForUpdate(true) }, { label: 'Library location…', click: () => { if (win) win.webContents.executeJavaScript("document.getElementById('libLoc').click()"); } }, { type: 'separator' }, { role: 'quit' }] },
    { label: 'Edit', submenu: [{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }, { role: 'selectAll' }] },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'togglefullscreen' }] },
    { label: 'Help', submenu: [{ label: `Driftboard ${app.getVersion()}`, enabled: false }, { label: 'Check for updates…', click: () => checkForUpdate(true) }] }
  ]));
  createWindow();
  win.webContents.once('did-finish-load', () => { setTimeout(showLibNote, 800); setTimeout(() => checkForUpdate(false), 1500); });
  win.webContents.on('did-finish-load', tellPending); // a reloaded page still hears about a downloaded update
  win.on('focus', () => checkSoon(2 * 60 * 1000));
  setInterval(() => checkForUpdate(false), 15 * 60 * 1000);
});
app.on('window-all-closed', () => app.quit());
