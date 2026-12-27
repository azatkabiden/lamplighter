// Shell for Windows and Linux: window, game files, saves. On Mac the game lives in its own, see shell/mac.
// Flags: --selftest [shot.png] opens a level, checks saving and the picture and exits with code 0 or 1.
import { app, BrowserWindow, dialog, ipcMain, Menu, protocol, screen } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickFolder, Store } from './store.js';

const here = path.dirname(fileURLToPath(import.meta.url)), root = fs.realpathSync(app.isPackaged ? path.join(process.resourcesPath, 'dist') : path.join(here, '../../dist'));
const TITLE = 'Lamplighter', HOME = 'game://app/', testAt = process.argv.indexOf('--selftest'), testing = testAt > 0;
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json', png: 'image/png', jpg: 'image/jpeg', svg: 'image/svg+xml', woff2: 'font/woff2', wasm: 'application/wasm' };

function savesFolder() {
  if (process.env.FONAR_SAVES) return path.resolve(process.env.FONAR_SAVES);
  if (testing) return path.join(app.getPath('temp'), `lamplighter-test-${process.pid}`);
  const linux = process.platform === 'linux', xdg = process.env.XDG_DATA_HOME ?? '';
  const base = !linux ? app.getPath('appData') : path.isAbsolute(xdg) ? xdg : path.join(app.getPath('home'), '.local/share');
  return pickFolder(path.join(base, linux ? 'lamplighter' : TITLE), path.join(base, linux ? 'fonarshchik' : 'Fonarshchik'));
}
const store = new Store(savesFolder());
// Browser cache lives apart from saves. The system also recognizes a second copy of the game by this folder.
app.setPath('userData', path.join(store.dir, 'browser'));
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('force_high_performance_gpu');
app.commandLine.appendSwitch('ignore-gpu-blocklist');
protocol.registerSchemesAsPrivileged([{ scheme: 'game', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);

/** @type {BrowserWindow} */
let win;
let saved = false, waiting = false, recovered = false, crashes = [];
// Messages of the shell itself follow the system language: the page and its settings may be the very thing that failed.
const say = (en, ru) => (app.getPreferredSystemLanguages()[0]?.startsWith('ru') ? ru : en);
const placeFile = path.join(store.dir, '.window.json');

const emit = (detail) => { if (win && !win.isDestroyed()) win.webContents.executeJavaScript(`dispatchEvent(new CustomEvent('host',{detail:${JSON.stringify(detail)}}))`).catch(() => {}); };

function serve(request) {
  const url = new URL(request.url), name = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html', full = path.resolve(root, name);
  if (url.host !== 'app' || !full.startsWith(root + path.sep)) return new Response('', { status: 404 });
  try { return new Response(fs.readFileSync(full), { headers: { 'Content-Type': TYPES[path.extname(full).slice(1).toLowerCase()] ?? 'application/octet-stream', 'Cache-Control': 'no-store' } }); } catch { return new Response('', { status: 404 }); }
}

function answer(m) {
  switch (m?.op) {
    case 'info': return { kind: 'desktop', version: 1, os: process.platform === 'win32' ? 'windows' : process.platform === 'darwin' ? 'macos' : 'linux', savesDir: store.dir, recovered, bot: null };
    case 'load': return store.load(m.key, m.backup ?? 0);
    case 'save': if (typeof m.text !== 'string') throw new Error('io'); store.save(m.key, m.text); return true;
    case 'remove': store.remove(m.key); return true;
    case 'backups': return store.backups(m.key);
    case 'fullscreen': win.setFullScreen(!!m.on); return !!m.on;
    case 'quit': setImmediate(finish); return true;
    default: throw new Error('badop');
  }
}

/** The page has written everything, or there is no waiting for it any longer. */
function finish() { saved = true; app.quit(); }

function place() {
  try {
    const p = JSON.parse(fs.readFileSync(placeFile, 'utf8')), area = screen.getDisplayMatching(p).workArea;
    const width = Math.min(p.width, area.width), height = Math.min(p.height, area.height);
    if (!(width >= 400 && height >= 300)) return {};
    return { width, height, x: Math.min(Math.max(p.x, area.x), area.x + area.width - width), y: Math.min(Math.max(p.y, area.y), area.y + area.height - height) };
  } catch { return {}; }
}

function open() {
  win = new BrowserWindow({
    width: 1440, height: 810, minWidth: 960, minHeight: 600, ...place(), title: TITLE, backgroundColor: '#0c101c', autoHideMenuBar: true, fullscreenable: true, show: !testing || process.platform === 'linux',
    icon: process.platform === 'linux' ? path.join(root, 'icon.png') : undefined,
    webPreferences: { preload: path.join(here, 'preload.cjs'), backgroundThrottling: false, spellcheck: false, devTools: !app.isPackaged || testing },
  });
  const page = win.webContents;
  win.on('page-title-updated', (e) => e.preventDefault());
  win.on('blur', () => emit({ type: 'blur' }));
  win.on('focus', () => emit({ type: 'focus' }));
  win.on('minimize', () => emit({ type: 'hidden', on: true }));
  win.on('restore', () => emit({ type: 'hidden', on: false }));
  win.on('enter-full-screen', () => emit({ type: 'fullscreen', on: true }));
  win.on('leave-full-screen', () => emit({ type: 'fullscreen', on: false }));
  win.on('close', (e) => {
    if (!testing) try { fs.mkdirSync(store.dir, { recursive: true }); fs.writeFileSync(placeFile, JSON.stringify(win.getNormalBounds())); } catch { /* window position is not worth an error */ }
    if (saved) return;
    e.preventDefault();
    if (waiting) return;
    waiting = true;
    emit({ type: 'before-quit' });
    setTimeout(finish, 3500);
  });
  page.on('before-input-event', (e, k) => {
    if (k.type !== 'keyDown' || k.isAutoRepeat || !(k.key === 'F11' || (k.key === 'Enter' && k.alt))) return;
    e.preventDefault();
    win.setFullScreen(!win.isFullScreen());
  });
  page.on('will-navigate', (e) => { if (!e.url.startsWith(HOME)) e.preventDefault(); });
  page.setWindowOpenHandler(() => ({ action: 'deny' }));
  page.on('render-process-gone', () => {
    if (saved || waiting) { finish(); return; }
    crashes = [...crashes.filter((t) => Date.now() - t < 60_000), Date.now()];
    if (crashes.length > 3 || testing) {
      if (testing) { console.error('the page crashed'); app.exit(1); return; }
      dialog.showErrorBox(say('The picture won\'t start', "Graphics won't start"), say('The game stopped several times in a row. Update your graphics driver. Your saves are safe: ', 'Игра несколько раз подряд остановилась. Обнови драйвер видеокарты. Сохранения целы: ') + store.dir);
      finish();
      return;
    }
    recovered = true;
    void page.loadURL(HOME);
  });
  if (testing) void selftest(page); else void page.loadURL(HOME);
}

async function selftest(page) {
  const shot = process.argv[testAt + 1], errors = [], sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
  page.setAudioMuted(true);
  page.on('console-message', (e) => { if (e.level === 'error') errors.push(e.message); });
  setTimeout(() => { console.error('did not finish in 4 minutes', errors); app.exit(1); }, 240_000);
  try {
    const ask = (m) => page.executeJavaScript(`fonarHost.postMessage(${JSON.stringify(m)})`);
    await page.loadURL(`${HOME}?level=1-1&quality=low&seed=3`);
    await ask({ op: 'save', key: 'slot3', text: 'é' });
    if ((await ask({ op: 'load', key: 'slot3' })) !== 'é') throw new Error('the save did not read back');
    await ask({ op: 'remove', key: 'slot3' });
    while (!(await page.executeJavaScript('!!window.__ready'))) await sleep(500);
    const image = await page.capturePage(), bitmap = image.toBitmap(), seen = new Set();
    for (let i = 0; i < bitmap.length; i += 4 * 997) seen.add((bitmap[i] >> 4) * 256 + (bitmap[i + 1] >> 4) * 16 + (bitmap[i + 2] >> 4));
    if (shot && !shot.startsWith('-')) fs.writeFileSync(shot, image.toPNG());
    const gpu = await page.executeJavaScript(`(() => { const gl = document.createElement('canvas').getContext('webgl2'), x = gl.getExtension('WEBGL_debug_renderer_info'); return gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER); })()`);
    console.log(`picture ${image.getSize().width}×${image.getSize().height}, ${seen.size} shades, drawn by ${gpu}`);
    if (seen.size < 40) throw new Error('the picture is empty');
    if (errors.length) throw new Error(errors.join('\n'));
    console.log('ok');
    app.exit(0);
  } catch (e) { console.error(e, errors); app.exit(1); }
}

if (!testing && !app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (!win) return; if (win.isMinimized()) win.restore(); win.focus(); });
  app.on('window-all-closed', () => app.quit());
  void app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('game', serve);
    // Writes are synchronous: order keeps itself, and the page waits for the reply without disturbing frames.
    ipcMain.handle('host', (_e, message) => answer(message));
    open();
  });
}
