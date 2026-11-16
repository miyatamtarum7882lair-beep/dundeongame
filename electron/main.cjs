// File: electron/main.cjs
// game.exe（Electron）の入口：ビルドしたゲーム（dist/）を、ひとつのウィンドウで開く。
//   ・ゲームは app://game/ から読み込む（いつも同じ場所なので、セーブ＝localStorage が起動のたびに残る）
//   ・F11：全画面の切り替え／F12：開発者ツール／Ctrl+R：読み込み直し
//   作り方：npm run exe（release/game-win32-x64/game.exe ができる）。試すだけなら npm run app
const { app, BrowserWindow, protocol, Menu, session } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const SCHEME = 'app';
const HOST = 'game';
const ROOT = path.join(__dirname, '..', 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon',
  '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.m4a': 'audio/mp4', '.opus': 'audio/ogg',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf', '.txt': 'text/plain; charset=utf-8'
};

// fetch・ES モジュール・localStorage が、ふつうの Web ページと同じように使える場所にする
protocol.registerSchemesAsPrivileged([
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
]);

function serve(request) {
  const url = new URL(request.url);
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.normalize(path.join(ROOT, rel));
  // dist の外は読ませない
  if (!file.startsWith(ROOT)) return new Response('forbidden', { status: 403 });
  try {
    const body = fs.readFileSync(file);
    return new Response(body, { status: 200, headers: { 'content-type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream' } });
  } catch {
    return new Response('not found', { status: 404 });
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 720,
    useContentSize: true,
    backgroundColor: '#06050c',
    title: 'M_dangeon',
    autoHideMenuBar: true,
    webPreferences: {
      autoplayPolicy: 'no-user-gesture-required',   // BGM・SE を、クリックを待たずに鳴らせる
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });
  win.setMenuBarVisibility(false);
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); event.preventDefault(); }
    else if (input.key === 'F12') { win.webContents.toggleDevTools(); event.preventDefault(); }
    else if (input.control && input.key.toLowerCase() === 'r') { win.webContents.reload(); event.preventDefault(); }
  });
  // 外へのリンクは開かない（ゲームの中だけ）
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.on('close', () => session.defaultSession.flushStorageData());
  // 念のため、ときどき書き出す（強制終了されても、直前のセーブが残るように）
  const timer = setInterval(() => session.defaultSession.flushStorageData(), 15000);
  win.on('closed', () => clearInterval(timer));
  win.loadURL(`${SCHEME}://${HOST}/index.html`);
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  protocol.handle(SCHEME, serve);
  createWindow();
});

// 閉じるとき：セーブ（localStorage）を、確実にディスクへ書き出してから終わる
app.on('before-quit', () => session.defaultSession.flushStorageData());
app.on('window-all-closed', () => {
  session.defaultSession.flushStorageData();
  app.quit();
});
