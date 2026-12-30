// File: src/ui/lagoon/floors.js
// 水の都の床（真上から。2026-12-30）：月の色の切り石・市場と通りの敷石・芝と花・舟の板・水辺の家の寄せ木・温室のタイル・白い橋・花びらの道
//   マスごとに 1 回だけ描いて覚える（ui/view/floorLayer.js の tileSlot）。水ぎわのふち石は shore.js の lagoonEdge
import { DECO } from '../../dungeon/tiles.js';
import { hash } from '../cellHash.js';
import { decoHeart } from '../drawKit.js';
import { box, fade } from '../relief/paintKit.js';
import { decoOf, floorOf } from './where.js';
import { stillCell } from './water.js';
import { paintLeaves } from './shore.js';
import { paintSteps, stepRow } from './steps.js';

const petalDots = (g, px, py, T, x, y, n, k = 0) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = ['rgba(255,176,208,0.9)', 'rgba(255,226,238,0.9)', 'rgba(244,150,190,0.85)'][Math.floor(hash(x, y, 360 + i + k) * 3)];
    g.beginPath(); g.ellipse(px + 5 + hash(x, y, 370 + i + k) * (T - 10), py + 5 + hash(x, y, 380 + i + k) * (T - 10), 2.8, 1.6, hash(x, y, 390 + i + k) * 3, 0, Math.PI * 2); g.fill();
  }
};

/** 月の色の切り石：大きな石を、行ごとに半分ずらす。細い石目 */
function marble(g, T, x, y, tone = ['#a9a2c4', '#b1aacb', '#a39cbf'], line = '#77709a') {
  const px = x * T, py = y * T;
  box(g, line, px, py, T, T);
  for (let r = 0; r < 2; r++) {
    const off = ((y * 2 + r) % 2) * (T / 2), yy = py + r * (T / 2);
    for (let c = -1; c < 2; c++) {
      const x0 = Math.max(px, px + c * T + off + 1), x1 = Math.min(px + T, px + (c + 1) * T + off - 1);
      if (x1 <= x0) continue;
      const id = Math.floor((x * T + c * T + off) / T * 2);
      box(g, tone[Math.floor(hash(id, y * 2 + r, 7) * tone.length)], x0, yy + 1, x1 - x0, T / 2 - 2);
      box(g, 'rgba(255,252,255,0.26)', x0, yy + 1, x1 - x0, 1.4);
      box(g, 'rgba(58,48,104,0.2)', x0, yy + T / 2 - 3, x1 - x0, 2);
    }
  }
  if (hash(x, y, 8) < 0.42) {   // 石目
    g.strokeStyle = hash(x, y, 9) < 0.4 ? 'rgba(255,206,226,0.34)' : 'rgba(118,108,160,0.36)'; g.lineWidth = 1.2; g.beginPath();
    const a = hash(x, y, 10) * T * 0.6, r = hash(x, y, 11) < 0.5 ? 0 : T / 2;
    g.moveTo(px + a, py + r + 3); g.lineTo(px + a + 9, py + r + 12); g.lineTo(px + a + 7, py + r + 19); g.lineTo(px + a + 18, py + r + T / 2 - 4); g.stroke();
  }
  if (hash(x, y, 12) < 0.16) petalDots(g, px, py, T, x, y, 2);
}
/** 市場の広場：うす桃と白の、ななめの敷石 */
function diamonds(g, T, x, y) {
  const px = x * T, py = y * T, s = T / 2;
  box(g, '#8d7fa6', px, py, T, T);
  for (let r = 0; r <= 2; r++) for (let c = 0; c <= 2; c++) for (const o of [0, 1]) {
    const cx = px + (c + o * 0.5) * s, cy = py + (r + o * 0.5) * s;
    if (cx > px + T || cy > py + T) continue;
    g.fillStyle = o ? '#c9a0bd' : '#b9b0cf';
    g.beginPath(); g.moveTo(cx, cy - s / 2 + 1); g.lineTo(cx + s / 2 - 1, cy); g.lineTo(cx, cy + s / 2 - 1); g.lineTo(cx - s / 2 + 1, cy); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,250,255,0.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx - s / 2 + 1, cy); g.lineTo(cx, cy - s / 2 + 1); g.lineTo(cx + s / 2 - 1, cy); g.stroke();
  }
  if (hash(x, y, 13) < 0.1) decoHeart(g, px + s, py + s, 5, 'rgba(236,120,168,0.7)');
}
/** 運河の通り：扇の形に並べた小石（薔薇と灰） */
function scallops(g, T, x, y) {
  const px = x * T, py = y * T, s = T / 2;
  box(g, '#6e6388', px, py, T, T);
  for (let r = 4; r >= -1; r--) for (let c = -1; c < 3; c++) {
    const cx = px + c * s + (r % 2 ? s / 2 : 0), cy = py + r * (s / 2) + s * 0.55;
    for (const [q, col] of [[1, hash(x * 2 + c, y * 4 + r, 14) < 0.5 ? '#b498b6' : '#ac90ae'], [0.72, '#a18fb4'], [0.44, '#c3a7c0'], [0.18, '#e0b2ca']]) {
      g.fillStyle = 'rgba(62,48,96,0.75)'; g.beginPath(); g.arc(cx, cy, (s / 2) * q, Math.PI, Math.PI * 2); g.fill();
      g.fillStyle = col; g.beginPath(); g.arc(cx, cy, (s / 2) * q - 1.3, Math.PI, Math.PI * 2); g.fill();
    }
  }
}
/** 噴水の宮の広場：青みの白と、金の点の寄せ石 */
function mosaic(g, T, x, y) {
  const px = x * T, py = y * T;
  box(g, '#837ca6', px, py, T, T);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const q = T / 4, e = (r + c + (x + y) * 4) % 2; box(g, e ? '#b8b9d9' : '#a6abd0', px + c * q + 0.8, py + r * q + 0.8, q - 1.6, q - 1.6); box(g, 'rgba(255,255,255,0.2)', px + c * q + 0.8, py + r * q + 0.8, q - 1.6, 1); }
  const c = px + T / 2, d = py + T / 2;
  if ((x + y) % 2 === 0) {   // 花の形の寄せ石
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.fillStyle = '#efd6e6'; g.beginPath(); g.ellipse(c + Math.cos(a) * 11, d + Math.sin(a) * 11, 9, 5, a, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(120,100,160,0.55)'; g.lineWidth = 1; g.stroke(); }
    g.fillStyle = '#e4c06a'; g.beginPath(); g.arc(c, d, 5, 0, Math.PI * 2); g.fill();
  }
}
/** 芝：夜の青みどり。小さな白い花 */
function lawn(g, T, x, y, bloom = 0.35) {
  const px = x * T, py = y * T;
  box(g, (x + y) % 2 ? '#4f8578' : '#4b8073', px, py, T, T);
  for (let i = 0; i < 26; i++) { const a = px + hash(x, y, 200 + i) * (T - 3), b = py + 4 + hash(x, y, 230 + i) * (T - 8); g.fillStyle = i % 3 === 0 ? 'rgba(140,196,164,0.42)' : i % 3 === 1 ? 'rgba(20,46,58,0.34)' : 'rgba(94,152,130,0.45)'; g.fillRect(a, b, 1.6, 3 + (i % 3)); }
  if (hash(x, y, 260) < bloom) for (let i = 0; i < 3; i++) {
    const a = px + 8 + hash(x, y, 262 + i) * (T - 16), b = py + 8 + hash(x, y, 266 + i) * (T - 16), c = ['#fff6fb', '#ffc6dd', '#e6d6ff'][Math.floor(hash(x, y, 270 + i) * 3)];
    g.fillStyle = 'rgba(14,34,44,0.4)'; g.fillRect(a - 1, b + 3, 4, 1.4);
    g.fillStyle = c; for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) g.fillRect(a + dx - 1, b + dy - 1, 2.4, 2.4);
    g.fillStyle = '#ffe08a'; g.fillRect(a - 0.8, b - 0.8, 2, 2);
  }
}
/** 花のじゅうたん */
function blooms(g, T, x, y) {
  const px = x * T, py = y * T;
  lawn(g, T, x, y, 0);
  for (let i = 0; i < 15; i++) {
    const a = px + 6 + hash(x, y, 280 + i) * (T - 12), b = py + 6 + ((i + hash(x, y, 296 + i)) / 15) * (T - 12), q = 3.4 + 2 * hash(x, y, 312 + i), c = [['#ffb8d4', '#e77aa8'], ['#fff0f7', '#e8b4d0'], ['#dcc6ff', '#a684e0']][Math.floor(hash(Math.floor(x / 2), Math.floor(y / 2) + i % 2, 330) * 3)];
    g.fillStyle = 'rgba(16,30,48,0.4)'; g.beginPath(); g.ellipse(a + 1, b + 3, q, q * 0.6, 0, 0, Math.PI * 2); g.fill();
    for (let k = 0; k < 5; k++) { const t = (k / 5) * 6.283 + i; g.fillStyle = k % 2 ? c[0] : c[1]; g.beginPath(); g.ellipse(a + Math.cos(t) * q * 0.55, b + Math.sin(t) * q * 0.45, q * 0.55, q * 0.42, t, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ffe9a6'; g.fillRect(a - 1, b - 1, 2, 2);
  }
}
/** 白い舟の板：横の板。ところどころ金の釘 */
function deck(g, T, x, y, raft) {
  const px = x * T, py = y * T, n = 5, cols = raft ? ['#9d8598', '#a68ea0', '#947d92'] : ['#b9a0ac', '#c2a9b4', '#b098a6'];
  box(g, '#5a4468', px, py, T, T);
  for (let i = 0; i < n; i++) {
    const yy = py + (i * T) / n, h = T / n, seam = px + Math.floor(hash(x, y * n + i, 420) * T);
    box(g, cols[Math.floor(hash(Math.floor((x * T + i * 37) / 150), y * n + i, 421) * 3)], px, yy + 1, T, h - 1.6);
    box(g, 'rgba(255,244,250,0.26)', px, yy + 1, T, 1.2);
    box(g, 'rgba(66,40,84,0.18)', px, yy + h - 3, T, 1.8);
    if (hash(x, y * n + i, 422) < 0.32) { box(g, 'rgba(70,46,88,0.7)', seam, yy + 1, 1.2, h - 2); box(g, '#e2c070', seam - 4, yy + h / 2, 1.8, 1.8); box(g, '#e2c070', seam + 4, yy + h / 2, 1.8, 1.8); }
  }
}
/** 水辺の家の中：白と桃の寄せ木と、レースの敷物 */
function parlor(g, T, x, y) {
  const px = x * T, py = y * T, q = T / 2;
  box(g, '#8a6a84', px, py, T, T);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
    const e = (r + c) % 2; box(g, e ? '#e6c9d8' : '#d8a9c1', px + c * q + 0.7, py + r * q + 0.7, q - 1.4, q - 1.4);
    g.fillStyle = 'rgba(110,70,110,0.16)'; for (let k = 1; k < 4; k++) if (e) g.fillRect(px + c * q + k * (q / 4), py + r * q + 1, 1, q - 2); else g.fillRect(px + c * q + 1, py + r * q + k * (q / 4), q - 2, 1);
    box(g, 'rgba(255,255,255,0.24)', px + c * q + 1, py + r * q + 1, q - 2, 1);
  }
}
/** 桃色のじゅうたん（舟の客間・御殿の前庭）：となりに続かない辺に、白いレースのふち */
function carpet(g, m, T, x, y) {
  const px = x * T, py = y * T, on = (dx, dy) => decoOf(m, x + dx, y + dy) === DECO.REDCARPET;
  box(g, '#c25a86', px, py, T, T);
  for (let i = 0; i < 18; i++) box(g, i % 2 ? 'rgba(255,190,214,0.14)' : 'rgba(80,14,54,0.12)', px + hash(x, y, 440 + i) * (T - 4), py + hash(x, y, 460 + i) * (T - 2), 4, 1.6);
  if ((x + y) % 2 === 0) decoHeart(g, px + T / 2, py + T / 2, 7, 'rgba(255,206,224,0.42)');
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
    if (on(dx, dy)) continue;
    const v = dx !== 0, a = dx > 0 ? px + T - 9 : px, b = dy > 0 ? py + T - 9 : py;
    box(g, '#f6e3ee', a, b, v ? 9 : T, v ? T : 9); box(g, '#e8c66a', dx < 0 ? px + 9 : dx > 0 ? px + T - 10.4 : px, dy < 0 ? py + 9 : dy > 0 ? py + T - 10.4 : py, v ? 1.4 : T, v ? T : 1.4);
    g.fillStyle = 'rgba(196,104,146,0.6)'; for (let k = 0; k < 8; k++) { g.beginPath(); g.arc(v ? a + 4.5 : px + (k + 0.5) * (T / 8), v ? py + (k + 0.5) * (T / 8) : b + 4.5, 1.5, 0, Math.PI * 2); g.fill(); }
  }
}
/** 温室の床：白とうす緑の、小さな六角タイル */
function hexes(g, T, x, y) {
  const px = x * T, py = y * T, w = T / 4, h = T / 4;
  box(g, '#7f8fae', px, py, T, T);
  for (let r = -1; r <= 4; r++) for (let c = -1; c <= 4; c++) {
    const cx = px + (c + (r % 2 ? 0.5 : 0) + 0.25) * w, cy = py + (r + 0.5) * h, k = hash(x * 4 + c, y * 4 + r, 480);
    g.fillStyle = k < 0.16 ? '#a9d2c6' : k < 0.24 ? '#e7b9d0' : k < 0.6 ? '#c3c9e2' : '#bac1dc';
    g.beginPath(); g.moveTo(cx - w / 2 + 0.7, cy - h * 0.24); g.lineTo(cx, cy - h * 0.6 + 0.9); g.lineTo(cx + w / 2 - 0.7, cy - h * 0.24); g.lineTo(cx + w / 2 - 0.7, cy + h * 0.24); g.lineTo(cx, cy + h * 0.6 - 0.9); g.lineTo(cx - w / 2 + 0.7, cy + h * 0.24); g.closePath(); g.fill();
  }
  box(g, 'rgba(255,255,255,0.07)', px, py, T, T / 2);
}
/** 橋：白い板。渡る向きと直角に並ぶ */
function bridge(g, m, T, x, y, d) {
  const px = x * T, py = y * T, same = (dx, dy) => decoOf(m, x + dx, y + dy) === d && floorOf(m, x + dx, y + dy);
  let w = 1, h = 1;
  for (let k = 1; k < 6 && same(k, 0); k++) w++;
  for (let k = 1; k < 6 && same(-k, 0); k++) w++;
  for (let k = 1; k < 6 && same(0, k); k++) h++;
  for (let k = 1; k < 6 && same(0, -k); k++) h++;
  const ns = h >= w, n = 6, plank = d === DECO.PLANK, cols = plank ? ['#a98a86', '#b2938e', '#9f817e'] : ['#d3cbe4', '#dad3ea', '#cbc3de'];
  box(g, plank ? '#4e3850' : '#5f5684', px, py, T, T);
  for (let i = 0; i < n; i++) {
    const o = (i * T) / n, q = T / n, c = cols[Math.floor(hash(ns ? 0 : x * n + i, ns ? y * n + i : 0, 600) * 3)];
    if (ns) { box(g, c, px, py + o + 0.8, T, q - 1.8); box(g, 'rgba(255,255,255,0.4)', px, py + o + 0.8, T, 1.1); } else { box(g, c, px + o + 0.8, py, q - 1.8, T); box(g, 'rgba(255,255,255,0.4)', px + o + 0.8, py, 1.1, T); }
  }
  if (!plank && hash(x, y, 610) < 0.24) petalDots(g, px, py, T, x, y, 2, 30);
}

const PAVE = { floatMarket: diamonds, canalRow: scallops, fountainCourt: mosaic };
const PALE = [['#bdb6d6', '#c5bedc', '#b7b0d1'], '#8a83ab'];

/** 床 1 マス（真上から）。水の都の床を描いたら true */
export function drawLagoonFloor(g, m, T, x, y, deco, terrain) {
  const px = x * T, py = y * T;
  switch (deco) {
    case DECO.PAVE: (PAVE[terrain] ?? ((a, b, c, d) => marble(a, b, c, d, ...PALE)))(g, T, x, y); break;
    case DECO.MOSS: lawn(g, T, x, y); break;
    case DECO.PETALS: blooms(g, T, x, y); break;
    case DECO.LILYPAD: stillCell(g, T, x, y); paintLeaves(g, m, T, x, y); break;
    case DECO.PETALBR: stillCell(g, T, x, y); break;   // 花は、あとで上から（flower.js の paintFlower）
    case DECO.BOATDECK: deck(g, T, x, y, terrain === 'floatMarket'); break;
    case DECO.PARLOR: parlor(g, T, x, y); break;
    case DECO.REDCARPET: carpet(g, m, T, x, y); break;
    case DECO.TILEF: hexes(g, T, x, y); break;
    case DECO.BRIDGE: case DECO.PLANK: bridge(g, m, T, x, y, deco); break;
    default: marble(g, T, x, y); break;
  }
  if (stepRow(m, y)) paintSteps(g, m, T, x, y, deco);   // 石段の行（2026-12-30）
  if (deco !== DECO.PETALBR && deco !== DECO.LILYPAD && !floorOf(m, x, y - 1) && decoOf(m, x, y - 1) === DECO.NONE) fade(g, px, py, T, 16, 'rgba(20,12,50,0.45)', 'rgba(20,12,50,0)');   // 建物の足もとの影
  return true;
}
