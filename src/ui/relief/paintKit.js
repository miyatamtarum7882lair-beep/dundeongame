// File: src/ui/relief/paintKit.js
// 高台の面・ふち石・段の絵を描く、小さな筆（2026-12-27）
import { tileHash } from '../mapRealism.js';

export const box = (g, col, x, y, w, h) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
/** 面取り：上と左に光、下と右に陰 */
export function bevel(g, x, y, w, h, light = 0.22, dark = 0.4) {
  box(g, `rgba(255,244,250,${light})`, x, y, w, 1);
  box(g, `rgba(255,244,250,${light * 0.5})`, x, y, 1, h);
  box(g, `rgba(10,0,18,${dark})`, x, y + h - 1, w, 1);
  box(g, `rgba(10,0,18,${dark * 0.6})`, x + w - 1, y, 1, h);
}
/** 縦のぼかし */
export function fade(g, x, y, w, h, a, b) {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, a);
  gr.addColorStop(1, b);
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
}
/** 左右のはしでつながるように、x と x ± T に描く（r：絵の半分の幅） */
export const wrap = (T, x, r, fn) => { fn(x); if (x - r < 0) fn(x + T); if (x + r > T) fn(x - T); };
export function smallHeart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s);
  g.bezierCurveTo(x - s * 1.5, y - s * 0.2, x - s * 0.7, y - s * 1.2, x, y - s * 0.4);
  g.bezierCurveTo(x + s * 0.7, y - s * 1.2, x + s * 1.5, y - s * 0.2, x, y + s);
  g.fill();
}
/** ざらつき（n 個。明るい点と暗い点） */
export function grain(g, T, H, n, seed, light = 0.1, dark = 0.14) {
  for (let k = 0; k < n; k++) box(g, k % 2 ? `rgba(255,255,255,${light})` : `rgba(10,0,18,${dark})`, tileHash(k, seed, 9311) * T, tileHash(seed, k, 9312) * H, 2, 1);
}
