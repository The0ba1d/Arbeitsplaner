// Desktop-Hülle für Steam: liefert die Spieldateien aus und verbindet das Spiel mit dem Steam-Client.
const { app, BrowserWindow, protocol, ipcMain, session } = require('electron');
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const { Steam, lobbyFrom } = require('./steam.cjs');

const APP_ID = require('./package.json').steamAppId, packed = path.join(__dirname, 'spiel'), ROOT = fs.existsSync(packed) ? packed : path.join(__dirname, '..');
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2' };
const steam = new Steam(APP_ID); let win = null, pending = lobbyFrom(process.argv);

if (!app.commandLine.hasSwitch('user-data-dir')) app.setPath('userData', path.join(app.getPath('appData'), 'Ebbe & Fund')); // Ordner heißt wie früher, sonst wären vorhandene Spielstände weg
if (app.isPackaged && APP_ID !== 480) try { if (require('steamworks.js').restartAppIfNecessary(APP_ID)) app.exit(0); } catch { /* ohne Steam weiter */ }
if (!app.requestSingleInstanceLock()) app.exit(0);
protocol.registerSchemesAsPrivileged([{ scheme: 'spiel', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion'); // verdecktes Fenster: Welt läuft weiter
try { require('steamworks.js').electronEnableSteamOverlay(); } catch (e) { console.error('Steam-Overlay:', e.message); }

function serve(req) {
  const name = decodeURIComponent(new URL(req.url).pathname), file = path.normalize(path.join(ROOT, name === '/' ? 'index.html' : name)), type = TYPE[path.extname(file)];
  if (!file.startsWith(ROOT + path.sep) || file.startsWith(path.join(ROOT, 'desktop')) || !type) return new Response('', { status: 404 });
  let data; try { data = fs.readFileSync(file); } catch { return new Response('', { status: 404 }); }
  const headers = { 'content-type': type };
  if (type.startsWith('text/html')) { const map = /<script type="importmap">([\s\S]*?)<\/script>/.exec(data.toString('utf8')), hash = map ? ` 'sha256-${crypto.createHash('sha256').update(map[1]).digest('base64')}'` : ''; headers['content-security-policy'] = `default-src 'none'; script-src 'self'${hash}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'`; }
  return new Response(data, { headers });
}
function open() {
  win = new BrowserWindow({ width: 1440, height: 860, minWidth: 900, minHeight: 560, backgroundColor: '#3a8fa8', title: 'Reel in the Moon', autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } });
  win.removeMenu(); win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('spiel://app/')) e.preventDefault(); });
  win.webContents.on('did-start-navigation', e => { if (e.isMainFrame && !e.isSameDocument) steam.leave(); });
  win.webContents.on('before-input-event', (e, k) => { if (k.type === 'keyDown' && k.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); } });
  win.loadURL('spiel://app/'); win.on('closed', () => { win = null; });
}
const tell = (...a) => { if (win && !win.isDestroyed()) win.webContents.send(...a); };
steam.onmsg = (id, s) => tell('msg', id, s); steam.onleft = id => tell('left', id); steam.onjoin = id => { tell('join', id); win?.show(); };
app.on('second-instance', (_, argv) => { const id = lobbyFrom(argv); if (win?.isMinimized()) win.restore(); win?.focus(); if (id) tell('join', id); });
ipcMain.handle('info', () => steam.info()); ipcMain.handle('create', (_, max) => steam.create(max)); ipcMain.handle('join', (_, id) => steam.join(id)); ipcMain.handle('pending', () => { const p = pending; pending = null; return p; });
ipcMain.handle('system', () => steam.system()); ipcMain.handle('tippen', (_, a, b) => steam.type(a, b)); ipcMain.handle('erfolge', (_, ids, read) => steam.achievements(ids, read));
ipcMain.handle('wolke-lesen', () => steam.cloudRead()); ipcMain.handle('wolke-schreiben', (_, t) => steam.cloudWrite(t)); ipcMain.on('wolke-loeschen', () => steam.cloudDelete());
ipcMain.on('leave', () => steam.leave()); ipcMain.on('invite', () => steam.invite()); ipcMain.on('send', (_, id, s, rel) => steam.send(id, s, rel)); ipcMain.on('fullscreen', () => win?.setFullScreen(!win.isFullScreen())); ipcMain.on('quit', () => app.quit());
app.whenReady().then(() => { protocol.handle('spiel', serve); session.defaultSession.setPermissionRequestHandler((_, what, ok) => ok(what === 'clipboard-sanitized-write')); steam.start(); open(); });
app.on('window-all-closed', () => app.quit()); app.on('will-quit', () => steam.stop());
