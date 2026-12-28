// Film Club desktop app (Windows + macOS).
// - Serves the built app from a private local address so streaming players accept it.
// - Blocks pop-up windows and ad redirects from players, and (optionally) ads and trackers.
// - Remembers the window's size and place, keeps the display awake only while a video plays, and follows
//   each system's conventions (macOS menu bar and Cmd shortcuts; Ctrl shortcuts, F11 and Alt+F4 on Windows).
// Player pages are shown as their sites allow: Film Club never removes a site's framing rules.
const { app, BrowserWindow, ipcMain, session, shell, net, Menu, webFrameMain, screen, powerSaveBlocker } = require('electron');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');

const DIST = path.join(__dirname, '..', 'dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };

let appOrigin = '';
let win = null;
const isMac = process.platform === 'darwin';

// Downloaded files that can be thrown away go to the system's cache folder
// (macOS: ~/Library/Caches/Film Club, Windows: %LOCALAPPDATA%\Film Club\Cache). Profiles and settings stay in
// the standard data folder (macOS: ~/Library/Application Support/Film Club, Windows: %APPDATA%\Film Club).
try {
  const cacheRoot = isMac ? path.join(app.getPath('cache'), 'Film Club') : process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Film Club', 'Cache') : null;
  if (cacheRoot) app.commandLine.appendSwitch('disk-cache-dir', cacheRoot);
} catch {}

// ---------- window size and place, remembered between launches ----------
const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');
function loadWindowState() {
  let st = null;
  try { st = JSON.parse(fs.readFileSync(stateFile(), 'utf8')); } catch {}
  const def = { width: 1440, height: 900 };
  if (!st || !st.width || !st.height) return def;
  // the display it was on may be gone (unplugged monitor): only reuse the place if it's still on a screen
  const visible = screen.getAllDisplays().some((d) => {
    const a = d.workArea;
    return st.x != null && st.x < a.x + a.width - 80 && st.x + st.width > a.x + 80 && st.y >= a.y - 20 && st.y < a.y + a.height - 80;
  });
  const work = screen.getPrimaryDisplay().workArea;
  const width = Math.min(st.width, work.width);
  const height = Math.min(st.height, work.height);
  return visible ? { ...st, width, height } : { width, height, maximized: st.maximized };
}
let saveT = null;
function saveWindowState() {
  if (!win || win.isDestroyed()) return;
  clearTimeout(saveT);
  saveT = setTimeout(() => {
    if (!win || win.isDestroyed()) return;
    const b = win.getNormalBounds ? win.getNormalBounds() : win.getBounds();
    try { fs.writeFileSync(stateFile(), JSON.stringify({ ...b, maximized: win.isMaximized() })); } catch {}
  }, 400);
}

// ---------- display sleep: blocked only while a video is playing ----------
let blocker = null;
function keepAwake(on) {
  if (on && blocker == null) blocker = powerSaveBlocker.start('prevent-display-sleep');
  if (!on && blocker != null) { try { powerSaveBlocker.stop(blocker); } catch {} blocker = null; }
}
const send = (ch, ...a) => { if (win && !win.isDestroyed()) win.webContents.send(ch, ...a); };

function serveDist() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, 'http://localhost');
      let file = path.normalize(path.join(DIST, decodeURIComponent(url.pathname)));
      if (!file.startsWith(DIST)) { res.writeHead(403); res.end(); return; }
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      fs.createReadStream(file).pipe(res);
    });
    // a fixed port keeps profiles (stored per address) between launches
    server.listen(47615, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`));
    server.on('error', () => server.listen(0, '127.0.0.1', () => resolve(`http://127.0.0.1:${server.address().port}`)));
  });
}

async function enableAdblock(ses) {
  try {
    const { ElectronBlocker } = require('@ghostery/adblocker-electron');
    const cacheFile = path.join(app.getPath('userData'), 'adblock-engine.bin');
    const blocker = await ElectronBlocker.fromPrebuiltAdsAndTracking(net.fetch.bind(net), {
      path: cacheFile,
      read: fs.promises.readFile,
      write: fs.promises.writeFile,
    });
    blocker.enableBlockingInSession(ses);
  } catch (e) {
    console.warn('Ad blocking unavailable:', e.message);
  }
}

function hardenSession(ses) {
  ses.setPermissionRequestHandler((_wc, permission, cb) => cb(['fullscreen', 'media'].includes(permission)));
}

function createWindow() {
  const ws = loadWindowState();
  win = new BrowserWindow({
    width: ws.width,
    height: ws.height,
    x: ws.x,
    y: ws.y,
    minWidth: 800,
    minHeight: 500,
    show: false,
    backgroundColor: '#141414',
    title: 'Film Club',
    titleBarStyle: isMac ? 'hiddenInset' : 'default',
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'build-resources', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      autoplayPolicy: 'no-user-gesture-required',
    },
  });
  if (ws.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.loadURL(appOrigin + '/');
  ['resize', 'move', 'maximize', 'unmaximize'].forEach((e) => win.on(e, saveWindowState));
  win.on('close', saveWindowState);
  win.on('closed', () => { keepAwake(false); win = null; });
  win.on('enter-full-screen', () => send('fullscreen-changed', true));
  win.on('leave-full-screen', () => send('fullscreen-changed', false));
  // a display was unplugged: bring the window back onto a screen that's still there
  screen.on('display-removed', () => {
    if (!win || win.isDestroyed()) return;
    const b = win.getBounds();
    const onScreen = screen.getAllDisplays().some((d) => { const a = d.workArea; return b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y < a.y + a.height - 80 && b.y + b.height > a.y; });
    if (!onScreen) win.center();
  });

  // Keys the system or the page can't handle themselves.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const mod = isMac ? input.meta : input.control;
    if (input.key === 'F11' || (isMac && input.key.toLowerCase() === 'f' && input.meta && input.control)) {
      win.setFullScreen(!win.isFullScreen()); event.preventDefault(); return;
    }
    if (!isMac && mod && input.key === ',') { send('command', 'settings'); event.preventDefault(); return; }
    if (!isMac && mod && input.key.toLowerCase() === 'f') { send('command', 'search'); event.preventDefault(); return; }
    if (input.key === 'Escape') {
      // Esc leaves full screen first (and nothing else), then works as Back
      if (win.isFullScreen()) { win.setFullScreen(false); event.preventDefault(); return; }
      send('app-back');
    }
  });
}

// macOS: the standard menu bar, with Settings (Cmd+,), Search (Cmd+F), Close (Cmd+W), Quit (Cmd+Q) and native full screen.
function macMenu() {
  return Menu.buildFromTemplate([
    { label: app.name, submenu: [
      { role: 'about' }, { type: 'separator' },
      { label: 'Settings…', accelerator: 'Cmd+,', click: () => send('command', 'settings') },
      { type: 'separator' }, { role: 'services' }, { type: 'separator' },
      { role: 'hide' }, { role: 'hideOthers' }, { role: 'unhide' }, { type: 'separator' }, { role: 'quit' },
    ] },
    { role: 'editMenu' },
    { label: 'View', submenu: [
      { label: 'Search', accelerator: 'Cmd+F', click: () => send('command', 'search') },
      { label: 'Home', accelerator: 'Cmd+Shift+H', click: () => send('command', 'home') },
      { type: 'separator' }, { role: 'togglefullscreen' },
    ] },
    { role: 'windowMenu' },
  ]);
}

// Film Club's player controls reach the site's video through this script, placed in every player frame.
const FRAME_BRIDGE = fs.readFileSync(path.join(__dirname, 'frame-bridge.js'), 'utf8');

app.on('web-contents-created', (_e, contents) => {
  contents.on('did-frame-finish-load', (_ev, isMainFrame, frameProcessId, frameRoutingId) => {
    if (isMainFrame) return;
    try {
      const frame = webFrameMain.fromId(frameProcessId, frameRoutingId);
      frame?.executeJavaScript(FRAME_BRIDGE).catch(() => {});
    } catch {}
  });
  // No pop-up windows, ever. Links meant for the browser go to the system browser.
  // (Film Club's own "Open in browser" button goes through IPC instead.)
  contents.setWindowOpenHandler(() => ({ action: 'deny' }));
  // Players sometimes try to send the whole app to an ad page: keep the app where it is.
  contents.on('will-navigate', (event, url) => {
    if (contents === win?.webContents && !url.startsWith(appOrigin)) event.preventDefault();
  });
  contents.on('will-frame-navigate', (event) => {
    if (event.isMainFrame && contents === win?.webContents && !event.url.startsWith(appOrigin)) event.preventDefault();
  });
});

ipcMain.handle('probe', async (_e, origin) => {
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 7000);
    const res = await net.fetch(origin + '/', { method: 'GET', signal: ctrl.signal, redirect: 'follow' });
    clearTimeout(t);
    return res.status < 500 || res.status === 503;
  } catch {
    return false;
  }
});
ipcMain.handle('open-external', (_e, url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); });
ipcMain.handle('fullscreen', (_e, on) => win?.setFullScreen(!!on));
ipcMain.handle('toggle-fullscreen', () => win?.setFullScreen(!win.isFullScreen()));
ipcMain.handle('keep-awake', (_e, on) => keepAwake(!!on));

app.whenReady().then(async () => {
  if (isMac) {
    Menu.setApplicationMenu(macMenu());
  } else {
    Menu.setApplicationMenu(null);
  }
  appOrigin = await serveDist();
  hardenSession(session.defaultSession);
  enableAdblock(session.defaultSession);
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { keepAwake(false); if (!isMac) app.quit(); });
// the system is going to sleep: no display lock is held
try { require('electron').powerMonitor.on('suspend', () => keepAwake(false)); } catch {}
