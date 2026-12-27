// File: electron/main.cjs
// game.exe（Electron）の入口：ビルドしたゲーム（dist/）を、ひとつのウィンドウで開く。
//   ・ゲームは app://game/ から読み込む（いつも同じ場所なので、セーブ＝localStorage が起動のたびに残る）
//   ・F11：全画面の切り替え（設定画面からも）／F12：開発者ツール・Ctrl+R：読み込み直し（npm run app で試すときだけ。exe では使えない）
//   ・exe でないとき（npm run app）は ?debug=1 を付けて開く：F3 のデバッグ表示が使える（src/core/debugFlag.js）
//   作り方：npm run exe（release/game-win32-x64/game.exe ができる）。試すだけなら npm run app
const { app, BrowserWindow, protocol, Menu, session, ipcMain } = require('electron');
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

// 2026-12-27：音の途中からの読み出し（Range）に応える。応えないと、長い録音の長さが分からず、毎回ちがう所から始める・くり返すことができない
async function serve(request) {
  const url = new URL(request.url);
  let rel = decodeURIComponent(url.pathname);
  if (rel === '/' || rel === '') rel = '/index.html';
  const file = path.normalize(path.join(ROOT, rel));
  // dist の外は読ませない
  if (!file.startsWith(ROOT)) return new Response('forbidden', { status: 403 });
  try {
    const body = await fs.promises.readFile(file);
    const size = body.length;
    const headers = { 'content-type': MIME[path.extname(file).toLowerCase()] ?? 'application/octet-stream', 'accept-ranges': 'bytes' };
    const m = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
    if (!m || (!m[1] && !m[2])) return new Response(body, { status: 200, headers: { ...headers, 'content-length': String(size) } });
    const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start > end) return new Response(null, { status: 416, headers: { ...headers, 'content-range': `bytes */${size}` } });
    return new Response(body.subarray(start, end + 1), { status: 206, headers: { ...headers, 'content-length': String(end - start + 1), 'content-range': `bytes ${start}-${end}/${size}` } });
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
      sandbox: true,
      preload: path.join(__dirname, 'preload.cjs')   // 全画面・終了の窓口（2026-12-09）
    }
  });
  win.setMenuBarVisibility(false);
  // 全画面が変わったら、ゲームに知らせる（次に起動したときも全画面で始めるため。2026-12-09）
  win.on('enter-full-screen', () => win.webContents.send('shell:fullscreen', true));
  win.on('leave-full-screen', () => win.webContents.send('shell:fullscreen', false));
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); event.preventDefault(); }
    else if (app.isPackaged) return;   // 2026-12-09：配った exe では、開発者ツール（セーブを書き換えられる）・読み込み直し（押し間違いで遊んでいる途中が飛ぶ）を使わせない
    else if (input.key === 'F12') { win.webContents.toggleDevTools(); event.preventDefault(); }
    else if (input.control && input.key.toLowerCase() === 'r') { win.webContents.reload(); event.preventDefault(); }
  });
  // 外へのリンクは開かない（ゲームの中だけ）
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.on('close', () => session.defaultSession.flushStorageData());
  // 念のため、ときどき書き出す（強制終了されても、直前のセーブが残るように）
  const timer = setInterval(() => session.defaultSession.flushStorageData(), 15000);
  win.on('closed', () => clearInterval(timer));
  win.loadURL(`${SCHEME}://${HOST}/index.html${app.isPackaged ? '' : '?debug=1'}`);
}

// ゲームの画面からの操作（electron/preload.cjs の gameShell）
ipcMain.handle('shell:toggleFullscreen', (e) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  if (!win) return false;
  const on = !win.isFullScreen();
  win.setFullScreen(on);
  return on;
});
ipcMain.handle('shell:setFullscreen', (e, on) => {
  const win = BrowserWindow.fromWebContents(e.sender);
  if (!win) return false;
  win.setFullScreen(Boolean(on));
  return Boolean(on);
});
ipcMain.handle('shell:isFullscreen', (e) => Boolean(BrowserWindow.fromWebContents(e.sender)?.isFullScreen()));
ipcMain.handle('shell:quit', async () => {
  await session.defaultSession.flushStorageData();
  app.quit();
});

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
