// File: src/ui/boxGL.js
// GPU の面でためる、色の箱・線・影（2026-12-27。ui/glScene.js）
//   部屋の置き物（ui/room3dKit.js の box・shadowEllipse）を、壁といっしょに GPU へためるとき用。2D と同じ引数の並び
//   K：{ alpha, tint }（濃さと、掛ける色。見えていない所は暗く）
import { glQuad } from './glScene.js';
import { gpuCache } from './gpuReset.js';
import { rgba01 } from './pitGL.js';

const cache = gpuCache(new Map());
const paint = (text, { alpha = 1, tint = null } = {}) => { const c = rgba01(text); return tint ? [c[0] * tint[0], c[1] * tint[1], c[2] * tint[2], c[3] * alpha] : [c[0], c[1], c[2], c[3] * alpha]; };

/** 色の面（4 点。P.ground の返す点） */
export const faceGL = (a, b, c, d, col, K) => glQuad(null, a, b, c, d, 0, 0, 0, 0, paint(col, K));

/** 箱（x0..x1 × y0..y1 × h0..h1）：見える面だけ（横・手前・上）。色が null の面は描かない */
export function boxGL(P, x0, y0, x1, y1, h0, h1, top, front, side, sideDark = side, K = {}) {
  const G = (x, y, h) => P.ground(x, y, h);
  if (P.tx < x0 && side) faceGL(G(x0, y0, h1), G(x0, y1, h1), G(x0, y1, h0), G(x0, y0, h0), side, K);
  if (P.tx > x1 && sideDark) faceGL(G(x1, y0, h1), G(x1, y1, h1), G(x1, y1, h0), G(x1, y0, h0), sideDark, K);
  if (front) faceGL(G(x0, y1, h1), G(x1, y1, h1), G(x1, y1, h0), G(x0, y1, h0), front, K);
  if (top) faceGL(G(x0, y0, h1), G(x1, y0, h1), G(x1, y1, h1), G(x0, y1, h1), top, K);
}

/** 画面の上の線（a → b。{ x, y }）。w：太さ（画面の論理ピクセル） */
export function lineGL(a, b, w, col, K) {
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = (-dy / l) * (w / 2), ny = (dx / l) * (w / 2);
  glQuad(null, { x: a.x + nx, y: a.y + ny }, { x: b.x + nx, y: b.y + ny }, { x: b.x - nx, y: b.y - ny }, { x: a.x - nx, y: a.y - ny }, 0, 0, 0, 0, paint(col, K));
}

function disc() {
  let c = cache.get('disc');
  if (c) return c;
  c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.beginPath(); g.arc(48, 48, 47, 0, Math.PI * 2); g.fill();
  cache.set('disc', c);
  return c;
}
/** 画面の上の、一色の楕円（中心 x, y・半径 rx, ry） */
export function ovalGL(x, y, rx, ry, col, K) {
  glQuad(disc(), { x: x - rx, y: y - ry }, { x: x + rx, y: y - ry }, { x: x + rx, y: y + ry }, { x: x - rx, y: y + ry }, 0, 0, 96, 96, paint(col, K));
}
/** 足もとの影（room3dKit の shadowEllipse と同じ） */
export function shadowGL(P, cx, cy, rx, ry, a = 0.3, K) {
  const q = P.ground(cx, cy);
  ovalGL(q.x, q.y, rx * q.s, ry * q.s, `rgba(20,8,14,${a})`, K);
}

/** 画面の上に、まっすぐ貼る絵（左上 x, y・大きさ w × h） */
export function artGL(img, x, y, w, h, { alpha = 1, tint = null } = {}) {
  const t = tint ?? [1, 1, 1];
  return glQuad(img, { x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }, 0, 0, img.width, img.height, [t[0], t[1], t[2], alpha]);
}
