// File: src/ui/terrains/mill.js
// 風車（2026-12-31。風車の丘）：しっくいの塔・木の回り縁・赤い三角屋根・ゆっくり回る 4 枚の羽根。2×2 マスの柱（map.columns の mill）として持つ
//   塔は、手前の左のマスが 1 つだけ描く（ui/relief/columns.js から）。羽根は、手前（南）を向いて回る
import { glQuad } from '../glScene.js';
import { art } from '../dungeonRealism.js';
import { footShade } from '../relief/columnArt.js';
import { latheGL, withK } from '../relief/shapes.js';
import { prismGL } from '../relief/bars.js';
import { tileHash } from '../mapRealism.js';

const sheet = (key, w, h, paint, s = 2) => art(key, w * s, h * s, (g) => { g.scale(s, s); paint(g); });
const heart = (g, x, y, s) => { g.beginPath(); g.moveTo(x, y + s * 0.9); g.bezierCurveTo(x - s * 1.25, y, x - s * 0.8, y - s, x, y - s * 0.35); g.bezierCurveTo(x + s * 0.8, y - s, x + s * 1.25, y, x, y + s * 0.9); g.closePath(); g.fill(); };
/** 塔の壁（1 周の 1/3 ぶん）：しっくい・ひび・足もとの石 */
const wallImg = () => sheet('mill:wall', 96, 130, (g) => {
  const r = (k) => tileHash(k, 3, 8601);
  g.fillStyle = '#f2e8d6'; g.fillRect(0, 0, 96, 130);
  for (let k = 0; k < 60; k++) { g.fillStyle = k % 2 ? 'rgba(150,120,90,0.09)' : 'rgba(255,255,255,0.3)'; g.beginPath(); g.ellipse(r(k) * 96, r(k + 70) * 130, 4 + 9 * r(k + 140), 2 + 5 * r(k + 210), 0, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = 'rgba(120,96,74,0.4)'; g.lineWidth = 0.8;
  for (let k = 0; k < 4; k++) { let x = r(k + 300) * 96, y = r(k + 310) * 80; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (r(k * 9 + j + 320) - 0.5) * 14; y += 6 + 8 * r(k * 7 + j + 350); g.lineTo(x, y); } g.stroke(); }
  for (let y = 130, k = 0; y > 104; k++) { y -= 9; for (let x = k % 2 ? -8 : 0; x < 96; x += 16) { g.fillStyle = ['#a89a84', '#988a76', '#b6a890'][(x + k * 3 + 99) % 3]; g.fillRect(x + 0.5, y + 0.5, 15, 8); g.fillStyle = 'rgba(255,255,240,0.3)'; g.fillRect(x + 0.5, y + 0.5, 15, 1); } }
  for (let k = 0; k < 8; k++) { g.fillStyle = 'rgba(104,150,74,0.6)'; g.beginPath(); g.ellipse(r(k + 400) * 96, 127 - 10 * r(k + 410), 5, 3, 0, 0, Math.PI * 2); g.fill(); }
});
const roofImg = () => sheet('mill:roof', 96, 64, (g) => {
  g.fillStyle = '#a8432f'; g.fillRect(0, 0, 96, 64);
  for (let y = 0, k = 0; y < 64; y += 8, k++) for (let x = k % 2 ? -5 : 0; x < 96; x += 10) { g.fillStyle = ['#c65a40', '#b54c36', '#d46a4c'][Math.floor(tileHash(x + 9, k, 8611) * 3)]; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 9.4, y); g.lineTo(x + 9.4, y + 5); g.quadraticCurveTo(x + 4.7, y + 9, x, y + 5); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,220,200,0.25)'; g.fillRect(x, y, 9.4, 1); }
});
const doorImg = () => sheet('mill:door', 26, 44, (g) => {
  g.fillStyle = '#6a4a30'; g.beginPath(); g.moveTo(0, 44); g.lineTo(0, 13); g.quadraticCurveTo(13, -9, 26, 13); g.lineTo(26, 44); g.closePath(); g.fill();
  g.fillStyle = '#9a6c42'; g.beginPath(); g.moveTo(3, 44); g.lineTo(3, 14); g.quadraticCurveTo(13, -4, 23, 14); g.lineTo(23, 44); g.closePath(); g.fill();
  g.fillStyle = 'rgba(50,28,14,0.5)'; for (const x of [8, 13, 18]) g.fillRect(x, 6, 0.9, 38);
  g.fillStyle = '#3a3030'; g.fillRect(3, 18, 20, 2); g.fillRect(3, 35, 20, 2); g.fillStyle = '#e8b850'; g.beginPath(); g.arc(19, 28, 1.7, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ff8cc0'; heart(g, 13, 13, 3.4);
});
const windowImg = () => sheet('mill:window', 18, 20, (g) => { g.fillStyle = '#7a5434'; g.fillRect(0, 0, 18, 20); g.fillStyle = '#ffd890'; g.fillRect(2.4, 2.4, 13.2, 15); g.fillStyle = '#7a5434'; g.fillRect(8.3, 2, 1.5, 16); g.fillRect(2, 9, 14, 1.5); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(3.4, 3.4, 3, 4); });
/** 羽根 1 枚：木の格子に、桃色のしまの布 */
const sailImg = () => sheet('mill:sail', 24, 96, (g) => {
  g.fillStyle = 'rgba(255,248,236,0.96)'; g.fillRect(6, 10, 17, 84);
  for (let y = 10; y < 94; y += 14) { g.fillStyle = '#ffb4d2'; g.fillRect(6, y, 17, 6); }
  g.fillStyle = '#8a6440'; for (let y = 10; y <= 94; y += 12) g.fillRect(4, Math.min(92.5, y), 20, 1.6); g.fillRect(22, 10, 1.8, 84); g.fillRect(13.6, 10, 1, 84);
  g.fillStyle = '#6a4a2e'; g.fillRect(2, 0, 4, 96); g.fillStyle = 'rgba(255,230,190,0.4)'; g.fillRect(2, 0, 1, 96);
});

/** (cx, cy)：2×2 マスのまん中（ワールド − カメラ）・h0：床の高さ */
export function millGL(P, cx, cy, h0, st, K, time, v = 0) {
  if (P.ground(cx, cy, h0).z <= 24) return;
  const sh = footShade(), e = 104, G = (dx, dy, h = 0.4) => P.ground(cx + dx, cy + dy, h0 + h), W = [1, 1, 1];
  glQuad(sh, G(-e, -e * 0.8), G(e, -e * 0.8), G(e, e), G(-e, e), 0, 0, sh.width, sh.height, [1, 1, 1, 0.8 * K.alpha]);
  const at = (h) => ({ h: h0 + h, r: h < 12 ? 57 : 54 - 15 * ((h - 12) / 138) });
  latheGL(P, cx, cy, [{ h: h0, r: 59 }, { h: h0 + 11, r: 58 }, { h: h0 + 13, r: 54 }], { seg: 18, col: (j) => [[0.42, 0.38, 0.33], [0.66, 0.61, 0.53], [0.72, 0.67, 0.58]][j] }, K);
  latheGL(P, cx, cy, [at(12), at(58), at(104), at(150)], { seg: 18, img: wallImg(), wrap: 3, col: () => W }, { ...K });
  // 丸い塔の面に、戸と窓を貼る（少しずつ曲げて）
  const patch = (img, a, w, h, y0) => {
    const n = 4, r = (hh) => at(hh).r + 0.8, da = w / r(y0) / n, iw = img.width, ih = img.height;
    for (let k = 0; k < n; k++) {
      const a0 = a + (n / 2 - k) * da, a1 = a0 - da, p = (aa, hh) => P.ground(cx + Math.cos(aa) * r(hh), cy + Math.sin(aa) * r(hh), h0 + hh), q = [p(a0, y0 + h), p(a1, y0 + h), p(a1, y0), p(a0, y0)], l = 0.76 + 0.24 * Math.sin((a0 + a1) / 2);
      if ((q[1].x - q[0].x) * (q[2].y - q[0].y) - (q[1].y - q[0].y) * (q[2].x - q[0].x) > 0) glQuad(img, ...q, (k / n) * iw, 0, ((k + 1) / n) * iw, ih, withK([l, l, l], K));
    }
  };
  const S = Math.PI / 2;
  patch(doorImg(), S - 0.62, 27, 46, 12);
  patch(windowImg(), S + 0.72, 18, 20, 44); patch(windowImg(), S - 0.72, 15, 17, 106); patch(windowImg(), S + 0.9, 15, 17, 106); patch(windowImg(), S + 2.4, 15, 17, 90); patch(windowImg(), S - 2.4, 15, 17, 70);
  // 木の回り縁と手すり
  const wood = (k) => [0.62 * k, 0.44 * k, 0.28 * k], R = 62;
  latheGL(P, cx, cy, [{ h: h0 + 74, r: 48 }, { h: h0 + 80, r: R }, { h: h0 + 84, r: R }, { h: h0 + 84.5, r: 45 }], { seg: 18, col: (j) => [wood(0.6), wood(0.8), wood(1), wood(1.2)][j] }, K);
  for (let k = 0; k < 18; k++) { const a = (k / 18) * Math.PI * 2, x = cx + Math.cos(a) * (R - 3), y = cy + Math.sin(a) * (R - 3); if (Math.sin(a) > -0.35) prismGL(P, { x, y, h: h0 + 84 }, { x, y, h: h0 + 98 }, 1.2, 1.2, '#8a6440', {}, K); }
  latheGL(P, cx, cy, [{ h: h0 + 97, r: R - 1.5 }, { h: h0 + 100, r: R - 1.5 }], { seg: 18, col: () => wood(1.15) }, K);
  // 屋根
  latheGL(P, cx, cy, [{ h: h0 + 146, r: 40 }, { h: h0 + 150, r: 47 }, { h: h0 + 153, r: 47 }], { seg: 18, col: (j) => [wood(0.5), wood(0.7), wood(0.9)][j] }, K);
  latheGL(P, cx, cy, [{ h: h0 + 152, r: 47 }, { h: h0 + 178, r: 31 }, { h: h0 + 204, r: 13 }, { h: h0 + 218, r: 2 }], { seg: 18, img: roofImg(), wrap: 3, col: () => W }, K);
  latheGL(P, cx, cy, [{ h: h0 + 216, r: 3.4 }, { h: h0 + 221, r: 5 }, { h: h0 + 226, r: 3.6 }, { h: h0 + 232, r: 0.6 }], { seg: 8, col: () => [0.98, 0.5, 0.72] }, K);
  // 羽根：軸と 4 枚（ゆっくり）
  const hy = 57, hh = 142, spin = time * 0.42 + v * 0.7, img = sailImg(), F = (a, b) => P.ground(cx + a, cy + hy, h0 + hh + b);
  prismGL(P, { x: cx, y: cy + 40, h: h0 + hh - 3.5 }, { x: cx, y: cy + hy - 1, h: h0 + hh + 3.5 }, 4, 4, '#5e4228', {}, K);
  for (let k = 0; k < 4; k++) {
    const a = spin + (k * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a), p = (u, w) => F(c * u - s * w, s * u + c * w), l = 0.88 + 0.12 * s;   // u：軸から外へ・w：よこ
    glQuad(img, p(94, -3), p(94, 21), p(2, 21), p(2, -3), 0, 0, img.width, img.height, withK([l, l, l], K));
  }
  const hub = Array.from({ length: 8 }, (_, k) => F(Math.cos((k / 8) * Math.PI * 2) * 7, Math.sin((k / 8) * Math.PI * 2) * 7)), hc = withK([0.42, 0.28, 0.17], K);
  glQuad(null, hub[0], hub[1], hub[2], hub[3], 0, 0, 0, 0, hc); glQuad(null, hub[0], hub[3], hub[4], hub[7], 0, 0, 0, 0, hc); glQuad(null, hub[4], hub[5], hub[6], hub[7], 0, 0, 0, 0, hc);
}
