// File: src/ui/glCanvas.js
// GPU（WebGL2）で描いた絵を、2D の画面へ渡す所（2026-12-27。glScene.js・glGround.js が使う）
//   前は、画面に出していない canvas へ描いて、そのまま drawImage で写していた。canvas のままだと、写すたびに、ブラウザが中身をまるごと写し直す
//   （1 回 0.4ms ほど。壁・床・置き物で、1 コマに 5〜20 回）。OffscreenCanvas なら、中身をそのまま「渡す」ことができ（transferToImageBitmap）、
//   写し直しが要らない（1 回 0.1〜0.15ms）。渡したあとの中身は空になるので、描く側は、毎回、はじめに消してから描く
const ATTRS = { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false };

export const glCanvasDebug = { give: true };   // 確かめ用：false で、前の写し方

/** GPU の絵を描く板。使えないときは null。返り値：{ cv, gl } */
export function makeGlCanvas() {
  if (typeof document === 'undefined') return null;
  if (typeof OffscreenCanvas !== 'undefined' && OffscreenCanvas.prototype.transferToImageBitmap) {
    const cv = new OffscreenCanvas(16, 16);
    const gl = cv.getContext('webgl2', ATTRS);
    if (gl) return { cv, gl };
  }
  const cv = document.createElement('canvas');
  const gl = cv.getContext('webgl2', { ...ATTRS, preserveDrawingBuffer: true });
  return gl ? { cv, gl } : null;
}

/** 描き終わった板の (sx, sy, sw, sh) を、g の (dx, dy, dw, dh) へ貼る */
export function pasteGl(g, cv, sx, sy, sw, sh, dx, dy, dw, dh) {
  if (!glCanvasDebug.give || !cv.transferToImageBitmap) { g.drawImage(cv, sx, sy, sw, sh, dx, dy, dw, dh); return; }
  const bm = cv.transferToImageBitmap();
  g.drawImage(bm, sx, sy, sw, sh, dx, dy, dw, dh);
  bm.close();
}
