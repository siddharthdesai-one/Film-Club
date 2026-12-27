// Film Club desktop app (Windows + macOS).
// - Serves the built app from a private local address so streaming players accept it.
// - Blocks pop-up windows and ad redirects from players, and (optionally) ads and trackers.
// - Lets FMHY websites open inside Film Club's player even if they normally refuse to be framed.
const { app, BrowserWindow, ipcMain, session, shell, net, Menu, webFrameMain } = require('electron');
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');

const DIST = path.join(__dirname, '..', 'dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };

let appOrigin = '';
let win = null;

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
  // Allow FMHY sites to display inside Film Club's player frame.
  ses.webRequest.onHeadersReceived((details, cb) => {
    if (details.resourceType !== 'subFrame') return cb({});
    const headers = { ...details.responseHeaders };
    for (const k of Object.keys(headers)) {
      const lk = k.toLowerCase();
      if (lk === 'x-frame-options') delete headers[k];
      if (lk === 'content-security-policy') headers[k] = headers[k].map((v) => v.replace(/frame-ancestors[^;]*;?/gi, ''));
    }
    cb({ responseHeaders: headers });
  });
  ses.setPermissionRequestHandler((_wc, permission, cb) => cb(['fullscreen', 'media'].includes(permission)));
}

function createWindow() {
  const isMac = process.platform === 'darwin';
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 800,
    minHeight: 500,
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
  win.loadURL(appOrigin + '/');

  // Escape / Backspace while the video player has focus still reach Film Club.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11' || (isMac && input.key === 'f' && input.meta && input.control)) {
      win.setFullScreen(!win.isFullScreen()); event.preventDefault();
    }
    if (input.key === 'Escape') {
      if (win.isFullScreen()) win.setFullScreen(false);
      else win.webContents.send('app-back');
    }
  });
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

app.whenReady().then(async () => {
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' }]));
  } else {
    Menu.setApplicationMenu(null);
  }
  appOrigin = await serveDist();
  hardenSession(session.defaultSession);
  enableAdblock(session.defaultSession);
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
