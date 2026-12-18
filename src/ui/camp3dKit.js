// File: src/ui/camp3dKit.js
// 拠点の立体の絵（ui/camp3d.js・ui/baseFixtures3d.js）の共通の部品（2026-12-11）。
//   G(wx, wy, h)：ワールドの点（カメラを引いた）→ 画面 { x, y, s }。h は地面からの高さ（上が +）。G.camX：カメラのワールドの x
//   カメラは南（手前・+y）から見ている。光は東から（西の面は暗く）
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
export const TAU = Math.PI * 2;

export function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.9);
  g.bezierCurveTo(x - s * 1.25, y + s * 0.05, x - s * 0.75, y - s * 0.95, x, y - s * 0.35);
  g.bezierCurveTo(x + s * 0.75, y - s * 0.95, x + s * 1.25, y + s * 0.05, x, y + s * 0.9);
  g.closePath();
}
export function heart(g, p, s, fill) {
  g.fillStyle = fill;
  heartPath(g, p.x, p.y, s * p.s);
  g.fill();
}
export function poly(g, pts, fill, stroke = null, lw = 1) {
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); }
}
export function line(g, a, b, col, w) {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
}
export function polyline(g, pts, col, w, close = false) {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  if (close) g.closePath();
  g.stroke();
}
// 光のにじみ（2026-12-11 軽く）：色ごとに 1 度だけ丸いぼかしの絵を作り、あとは縮めて貼るだけ（毎コマ、グラデーションを作らない）
const GLOW_CACHE = gpuCache(new Map());
function glowSprite(rgb) {
  let c = GLOW_CACHE.get(rgb);
  if (c) return c;
  const R = 64;
  c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(R * 2, R * 2) : Object.assign(document.createElement('canvas'), { width: R * 2, height: R * 2 });
  const x = c.getContext('2d');
  const gr = x.createRadialGradient(R, R, 0, R, R, R);
  gr.addColorStop(0, `rgba(${rgb},1)`);
  gr.addColorStop(0.45, `rgba(${rgb},0.45)`);
  gr.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = gr;
  x.fillRect(0, 0, R * 2, R * 2);
  GLOW_CACHE.set(rgb, c);
  return c;
}
export function glowAt(g, x, y, r, rgb, a) {
  if (r <= 0.5 || a <= 0.004) return;
  const ga = g.globalAlpha;
  g.globalAlpha = ga * Math.min(1, a);
  g.drawImage(glowSprite(rgb), x - r, y - r, r * 2, r * 2);
  g.globalAlpha = ga;
}
/** 地面の明かり（横長のにじみ。足しあわせ） */
export function groundGlow(g, p, r, rgb, a, flat = 0.38) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.translate(p.x, p.y); g.scale(1, flat);
  glowAt(g, 0, 0, r * p.s, rgb, a);
  g.restore();
}
/** 宙の光（足しあわせ） */
export function airGlow(g, p, r, rgb, a) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  glowAt(g, p.x, p.y, r * p.s, rgb, a);
  g.restore();
}
/** 足もとの影（やわらかい楕円） */
export function footShadow(g, G, cx, cy, rx, ry, a = 0.32) {
  const p = G(cx, cy, 0);
  g.save();
  g.translate(p.x, p.y); g.scale(1, ry / rx * 0.55);
  glowAt(g, 0, 0, rx * p.s, '10,0,16', a * 1.4);
  g.restore();
}
/** 直方体（地面から h0〜h1）。見える面だけ：上・手前（南）・カメラ側の横 */
export function box(g, G, x0, y0, x1, y1, h0, h1, top, front, side) {
  const camX = G.camX0 ?? 0;
  if (side) {
    if (camX < x0) poly(g, [G(x0, y0, h0), G(x0, y1, h0), G(x0, y1, h1), G(x0, y0, h1)], side);
    if (camX > x1) poly(g, [G(x1, y0, h0), G(x1, y1, h0), G(x1, y1, h1), G(x1, y0, h1)], side);
  }
  if (top) poly(g, [G(x0, y0, h1), G(x1, y0, h1), G(x1, y1, h1), G(x0, y1, h1)], top);
  if (front) poly(g, [G(x0, y1, h0), G(x1, y1, h0), G(x1, y1, h1), G(x0, y1, h1)], front);
}
/** 縁取りつきの直方体（手前の面の上のふちに、細い明るい線） */
export function boxRim(g, G, x0, y0, x1, y1, h0, h1, top, front, side, rim) {
  box(g, G, x0, y0, x1, y1, h0, h1, top, front, side);
  if (rim) { const a = G(x0, y1, h1), b = G(x1, y1, h1); line(g, a, b, rim, Math.max(1, 1.6 * a.s)); }
}
/** 円の点（地面に平行な円。高さ h） */
export function ring(G, cx, cy, r, h, n = 20, a0 = 0) {
  return Array.from({ length: n }, (_, i) => { const a = a0 + (i / n) * TAU; return G(cx + Math.cos(a) * r, cy + Math.sin(a) * r, h); });
}
/** 円柱（または円すい台。r0：下・r1：上）。手前の胴と、上のふた */
export function cyl(g, G, cx, cy, r0, r1, h0, h1, side, top, n = 18) {
  const lo = [];
  const hi = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI;   // 0〜π：東 → 南（手前）→ 西
    lo.push(G(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, h0));
    hi.push(G(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1, h1));
  }
  if (side) {
    const p0 = G(cx, cy, h0);
    const grd = g.createLinearGradient(p0.x - r0 * p0.s, 0, p0.x + r0 * p0.s, 0);
    if (Array.isArray(side)) { grd.addColorStop(0, side[1]); grd.addColorStop(0.65, side[0]); grd.addColorStop(1, side[1]); }
    poly(g, [...lo, ...hi.reverse()], Array.isArray(side) ? grd : side);
  }
  if (top) poly(g, ring(G, cx, cy, r1, h1, n * 2), top);
}
/** 垂直の面（南を向いた板。y = yp）の上の点：u は東へ、h は上へ */
export function vp(G, cx, yp) {
  return (u, h) => G(cx + u, yp, h);
}
/** 縦の面の、角の丸い四角（南向き） */
export function vRect(g, V, u0, h0, u1, h1, fill, stroke = null, lw = 1) {
  poly(g, [V(u0, h0), V(u1, h0), V(u1, h1), V(u0, h1)], fill, stroke, lw);
}
/** 色を、灰色に寄せる（k：0〜1。色の抜けた、空いた場所） */
export function fade(hex, k) {
  if (!k || typeof hex !== 'string' || hex[0] !== '#') return hex;
  const n = parseInt(hex.slice(1, 7), 16);
  const r = (n >> 16) & 255, gg = (n >> 8) & 255, b = n & 255;
  const l = 0.3 * r + 0.59 * gg + 0.11 * b;
  const m = (c) => Math.round(c + (l * 0.8 + 20 - c) * k);
  return `rgb(${m(r)},${m(gg)},${m(b)})`;
}
/** 画面の点に、文字（ふち取り） */
export function label(g, p, text, size, color, stroke = 'rgba(20,8,24,0.85)') {
  g.font = `bold ${Math.max(7, Math.round(size * p.s))}px sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineWidth = Math.max(2, 3 * p.s);
  g.strokeStyle = stroke;
  g.strokeText(text, p.x, p.y);
  g.fillStyle = color;
  g.fillText(text, p.x, p.y);
}
/** ゆっくり立ちのぼるハートの粒（足しあわせ）。n 個 */
export function risingHearts(g, G, cx, cy, h0, n, time, { spread = 16, rise = 60, size = 3, rgb = '255,150,205', speed = 0.3, alpha = 0.7 } = {}) {
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < n; i++) {
    const u = (time * speed + i / n) % 1;
    const a = i * 2.39 + time * 0.4;
    const p = G(cx + Math.cos(a) * spread * (0.4 + 0.6 * u), cy + Math.sin(a) * spread * 0.5, h0 + u * rise);
    g.fillStyle = `rgba(${rgb},${((1 - u) * alpha).toFixed(2)})`;
    heartPath(g, p.x, p.y, (size * 0.6 + size * (1 - u)) * p.s);
    g.fill();
  }
  g.restore();
}
