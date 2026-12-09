// File: src/core/shell.js
// アプリのウィンドウの操作（2026-12-09）：全画面の切り替え・ゲームの終了。マウスだけでもできるように。
//   exe（Electron）では electron/preload.cjs の gameShell を通して、ウィンドウごと全画面にする（Esc の一時停止で解けない）。
//   ブラウザ（npm run dev）では、ページの全画面を使う。終了はアプリのときだけ（ブラウザのタブは閉じられない）
const bridge = () => globalThis.gameShell ?? null;

/** アプリ（exe・npm run app）で動いているか。終了のボタンを出すかどうか */
export function isApp() {
  return Boolean(bridge());
}

export async function isFullscreen() {
  const b = bridge();
  if (b) return Boolean(await b.isFullscreen());
  return Boolean(globalThis.document?.fullscreenElement);
}

/** 全画面にする・やめる（アプリのときだけ。ブラウザは、クリックなしでは全画面にできない） */
export async function setFullscreen(on) {
  const b = bridge();
  if (b) return Boolean(await b.setFullscreen(on));
  return isFullscreen();
}

/** 全画面が変わったとき（F11・設定のどちらでも）に cb(true/false) を呼ぶ */
export function onFullscreenChange(cb) {
  const b = bridge();
  if (b) { b.onFullscreenChange(cb); return; }
  globalThis.document?.addEventListener('fullscreenchange', () => cb(Boolean(globalThis.document.fullscreenElement)));
}

/** 全画面を切り替える。切り替えたあとの状態（true＝全画面）を返す */
export async function toggleFullscreen() {
  const b = bridge();
  if (b) return Boolean(await b.toggleFullscreen());
  const doc = globalThis.document;
  if (!doc) return false;
  try {
    if (doc.fullscreenElement) await doc.exitFullscreen();
    else await doc.documentElement.requestFullscreen?.();
  } catch { /* ブラウザが許さないとき：そのまま */ }
  return Boolean(doc.fullscreenElement);
}

/** ゲームを終了する（アプリのときだけ。セーブはアプリ側でディスクへ書き出してから終わる） */
export function quitGame() {
  bridge()?.quit();
}
