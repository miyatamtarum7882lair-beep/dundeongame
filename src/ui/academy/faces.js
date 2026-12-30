// File: src/ui/academy/faces.js
// サキュバス学園の見た目：置き物の手前の面
import { tableKind, pianoBlock, benchVertical, lockerKind } from './caps.js';
import { hash } from '../cellHash.js';
import { dAt } from './where.js';
import { DECO } from '../../dungeon/tiles.js';
import { decoHeart } from '../drawKit.js';

const legs = (g, T, px, py, top, col = '#9a9cac', w = 5, inset = 2) => { g.fillStyle = col; g.fillRect(px + inset, py + top, w, T - top); g.fillRect(px + T - inset - w, py + top, w, T - top); };

function sdeskFace(g, T, px, py) {
  g.fillStyle = '#a8824e'; g.fillRect(px, py, T, T * 0.2);
  g.fillStyle = 'rgba(255,240,210,0.3)'; g.fillRect(px, py, T, 3);
  g.fillStyle = '#7a5a34'; g.fillRect(px, py + T * 0.2, T, T * 0.06);
  g.fillStyle = '#4c3a28'; g.fillRect(px + T * 0.12, py + T * 0.26, T * 0.76, T * 0.2);   // 物入れ
  legs(g, T, px, py, T * 0.2);
}
function cafeFace(g, T, px, py) {
  g.fillStyle = '#ffd6e4'; g.fillRect(px + 2, py, T - 4, T * 0.46);
  g.fillStyle = 'rgba(255,130,170,0.4)'; for (let k = 0; k < 4; k++) g.fillRect(px + 2 + k * ((T - 4) / 4), py, (T - 4) / 8, T * 0.46);
  g.fillStyle = '#ffffff'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(px + 2 + (k + 0.5) * ((T - 4) / 6), py + T * 0.46, (T - 4) / 12, 0, Math.PI); g.fill(); }
  g.fillStyle = '#8a8c98'; g.fillRect(px + T * 0.44, py + T * 0.46, T * 0.12, T * 0.46);
  g.fillRect(px + T * 0.26, py + T * 0.9, T * 0.48, T * 0.1);
}
function tableFace(g, T, px, py, x, y, terrain) {
  const kind = tableKind(x, y, terrain);
  if (kind === 'dining') {   // 幕板と脚
    g.fillStyle = '#b8a078'; g.fillRect(px, py, T, T * 0.2);
    g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(px, py, T, 3);
    legs(g, T, px, py, T * 0.2, '#8a8c98', 6, 3);
    return;
  }
  if (kind === 'lab' || kind === 'kitchen') {
    g.fillStyle = kind === 'lab' ? '#d8dce4' : '#aeb2be'; g.fillRect(px, py, T, T);
    g.fillStyle = kind === 'lab' ? '#2a2c34' : '#8a8e9c'; g.fillRect(px, py, T, T * 0.12);
    g.fillStyle = 'rgba(40,50,70,0.3)'; g.fillRect(px + T / 2 - 1, py + T * 0.16, 2, T * 0.8); g.fillRect(px, py + T * 0.16, 2, T * 0.8);
    g.fillStyle = '#7a8090'; g.fillRect(px + T * 0.38, py + T * 0.3, T * 0.06, T * 0.2); g.fillRect(px + T * 0.56, py + T * 0.3, T * 0.06, T * 0.2);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px, py + T * 0.9, T, T * 0.1);
    return;
  }
  const base = kind === 'tea' ? '#34181a' : kind === 'reading' ? '#4a2e1e' : kind === 'office' ? '#8a6a48' : '#6e4526';
  g.fillStyle = base; g.fillRect(px, py, T, T);
  g.fillStyle = 'rgba(255,230,200,0.22)'; g.fillRect(px, py, T, 4);
  g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(px + 5, py + T * 0.2, T - 10, T * 0.62);
  g.fillStyle = base; g.fillRect(px + 8, py + T * 0.26, T - 16, T * 0.5);
  if (kind === 'tea') { g.fillStyle = '#d8b04a'; g.fillRect(px, py + T * 0.1, T, 3); }
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px, py + T * 0.9, T, T * 0.1);
}
function bedFace(g, T, px, py, x, y) {
  g.fillStyle = hash(x, y, 1080) < 0.6 ? '#f4a8c2' : '#a8d8d0'; g.fillRect(px, py, T, T * 0.5);
  g.fillStyle = 'rgba(0,0,0,0.1)'; g.fillRect(px, py + T * 0.42, T, T * 0.08);
  g.fillStyle = '#e4e0ea'; g.fillRect(px, py + T * 0.5, T, T * 0.18);
  g.fillStyle = '#b8b4c4'; for (let k = 0; k < 5; k++) g.fillRect(px + 3 + k * ((T - 10) / 4), py + T * 0.5, 4, T * 0.5);
  g.fillRect(px, py + T * 0.66, T, 4);
}
function vaultFace(g, T, px, py) {
  g.fillStyle = '#ece4d0';
  g.beginPath(); g.moveTo(px + T * 0.16, py); g.lineTo(px + T * 0.84, py); g.lineTo(px + T * 0.86, py + T * 0.14); g.lineTo(px + T * 0.14, py + T * 0.14); g.closePath(); g.fill();
  for (let i = 0; i < 4; i++) {
    const y0 = T * (0.14 + 0.215 * i), y1 = T * (0.14 + 0.215 * (i + 1));
    const m0 = T * (0.14 - 0.045 * i), m1 = T * (0.14 - 0.045 * (i + 1));
    g.fillStyle = i % 2 ? '#bc8e4e' : '#caa05c';
    g.beginPath(); g.moveTo(px + m0, py + y0); g.lineTo(px + T - m0, py + y0); g.lineTo(px + T - Math.max(0, m1), py + y1); g.lineTo(px + Math.max(0, m1), py + y1); g.closePath(); g.fill();
    g.fillStyle = 'rgba(60,36,12,0.5)'; g.fillRect(px + m0, py + y0, T - m0 * 2, 2);
    g.fillStyle = '#fff6e4'; g.fillRect(px + T / 2 - 4, py + y0 + (y1 - y0) * 0.3, 8, (y1 - y0) * 0.45);
  }
}
function pianoFace(g, T, px, py, x, y) {
  if (dAt(x, y + 1) === DECO.GPIANO) return;   // 奥の列：手前の列にかくれる
  const b = pianoBlock(x, y);
  const X = px - b.ox * T, W = b.bw * T;
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  g.fillStyle = '#15131b'; g.fillRect(X + W * 0.03, py, W * 0.94, T * 0.34);
  // 手前の面は、黒い胴と金の帯だけ（鍵盤は、上面の手前のふちに描いてある。ここにも描くと、鍵盤が 2 段に見えた）
  g.fillStyle = '#c8a040'; g.fillRect(X + W * 0.03, py + T * 0.05, W * 0.94, 2);
  g.fillStyle = 'rgba(255,255,255,0.14)'; g.fillRect(X + W * 0.03, py + T * 0.18, W * 0.94, 3);
  // 脚（両はし）と、ペダル（まん中）
  const lw = T * 0.09;
  g.fillStyle = '#15131b'; g.fillRect(X + W * 0.05, py + T * 0.34, lw, T * 0.66); g.fillRect(X + W * 0.95 - lw, py + T * 0.34, lw, T * 0.66);
  g.fillStyle = '#c8a040'; g.fillRect(X + W * 0.5 - T * 0.03, py + T * 0.34, T * 0.06, T * 0.56); g.fillRect(X + W * 0.5 - T * 0.1, py + T * 0.9, T * 0.2, T * 0.06);
  g.restore();
}
function counterFace(g, T, px, py, x, y, terrain) {
  if (terrain === 'bookMusic') {   // 図書館：腰板だけ
    g.fillStyle = '#6a452e'; g.fillRect(px, py, T, T); g.fillStyle = '#a5754e'; g.fillRect(px, py, T, T * 0.08);
    for (const q of [0.08, 0.54]) { g.fillStyle = 'rgba(20,8,4,0.4)'; g.fillRect(px + T * q, py + T * 0.2, T * 0.38, T * 0.62); g.fillStyle = '#7c5438'; g.fillRect(px + T * (q + 0.03), py + T * 0.24, T * 0.32, T * 0.54); }
    g.fillStyle = 'rgba(0,0,0,0.34)'; g.fillRect(px, py + T * 0.92, T, T * 0.08);
    return;
  }
  g.fillStyle = '#8a5a38'; g.fillRect(px, py, T, T);
  g.fillStyle = '#eadfc8'; g.fillRect(px, py, T, T * 0.08);
  for (let k = 0; k < 4; k++) { g.fillStyle = k % 2 ? '#ffffff' : '#ff9fc0'; g.fillRect(px + k * (T / 4), py + T * 0.08, T / 4, T * 0.26); }
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(px, py + T * 0.34, T, 3);
  g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(px + 5, py + T * 0.44, T - 10, T * 0.42);
  g.fillStyle = '#7a4c2e'; g.fillRect(px + 8, py + T * 0.48, T - 16, T * 0.34);
  if (hash(x, y, 1170) < 0.5) { g.fillStyle = '#fff8e8'; g.fillRect(px + T * 0.3, py + T * 0.52, T * 0.4, T * 0.2); decoHeart(g, px + T / 2, py + T * 0.62, T * 0.06, '#ff6f9f'); }
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px, py + T * 0.92, T, T * 0.08);
}
function flowerFace(g, T, px, py, x, y) {
  g.fillStyle = '#5a3a30'; g.fillRect(px, py, T, T);
  for (let r = 0; r < 2; r++) for (let c = -1; c < 4; c++) {
    const bx = px + c * (T / 3) + (r % 2) * (T / 6);
    const x0 = Math.max(px, bx + 1), x1 = Math.min(px + T, bx + T / 3 - 1);
    if (x1 <= x0) continue;
    g.fillStyle = hash(x * 4 + c, y * 2 + r, 1180) < 0.5 ? '#9a5e4c' : '#8a5444';
    g.fillRect(x0, py + r * (T / 2) + 2, x1 - x0, T / 2 - 4);
  }
}
function benchFace(g, T, px, py, x, y) {
  g.fillStyle = '#8a6238'; g.fillRect(px, py, T, T * 0.32);
  g.fillStyle = 'rgba(255,235,200,0.25)'; g.fillRect(px, py, T, 4);
  const endW = dAt(x - 1, y) !== DECO.BENCH, endE = dAt(x + 1, y) !== DECO.BENCH;
  g.fillStyle = '#5a3c24';
  if (endW || benchVertical(x, y)) g.fillRect(px + 3, py + T * 0.32, 6, T * 0.68);
  if (endE || benchVertical(x, y)) g.fillRect(px + T - 9, py + T * 0.32, 6, T * 0.68);
}
function presFace(g, T, px, py, x, y) {
  g.fillStyle = '#3e1614'; g.fillRect(px, py, T, T);
  g.fillStyle = '#d8b04a'; g.fillRect(px, py, T, 4); g.fillRect(px, py + T * 0.86, T, 3);
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(px + 5, py + T * 0.16, T - 10, T * 0.6);
  g.fillStyle = '#4c1c1a'; g.fillRect(px + 8, py + T * 0.21, T - 16, T * 0.5);
  const mid = dAt(x - 1, y) === DECO.PRESDESK && dAt(x + 1, y) === DECO.PRESDESK && dAt(x - 2, y) === DECO.PRESDESK && dAt(x + 2, y) === DECO.PRESDESK;
  if (mid) { decoHeart(g, px + T / 2, py + T * 0.45, T * 0.2, '#d8b04a'); decoHeart(g, px + T / 2, py + T * 0.45, T * 0.13, '#ff5f95'); }
  else { g.fillStyle = 'rgba(216,176,74,0.5)'; g.fillRect(px + 12, py + T * 0.26, T - 24, 2); g.fillRect(px + 12, py + T * 0.64, T - 24, 2); }
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(px, py + T * 0.92, T, T * 0.08);
}
function lockerFace(g, T, px, py, x, y, terrain) {
  const kind = lockerKind(x, y, terrain);
  if (kind === 'medicine') {   // 白い薬品棚：上はガラス戸（びん）・下は引き戸
    g.fillStyle = '#e2e5ec'; g.fillRect(px, py, T, T);
    g.fillStyle = '#2c3a4a'; g.fillRect(px + 4, py + 5, T - 8, T * 0.56);
    for (let r = 0; r < 2; r++) {
      g.fillStyle = '#c8ccd6'; g.fillRect(px + 4, py + 5 + (r + 1) * (T * 0.28) - 3, T - 8, 3);
      for (let k = 0; k < 5; k++) {
        const bh = T * (0.12 + 0.1 * hash(x * 5 + k, y * 2 + r, 1190));
        g.fillStyle = ['#ff8fb8', '#8fc8ff', '#b0e8a0', '#ffd880', '#c8a0ff', '#f4f4f8'][Math.floor(hash(x * 5 + k, y * 2 + r, 1191) * 6)];
        g.fillRect(px + 8 + k * ((T - 16) / 5), py + 5 + (r + 1) * (T * 0.28) - 3 - bh, (T - 16) / 5 - 3, bh);
      }
    }
    g.fillStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.moveTo(px + 6, py + T * 0.5); g.lineTo(px + T * 0.4, py + 6); g.lineTo(px + T * 0.52, py + 6); g.lineTo(px + T * 0.18, py + T * 0.58); g.closePath(); g.fill();
    g.fillStyle = '#b8bcc8'; g.fillRect(px + T / 2 - 1, py + T * 0.66, 2, T * 0.3); g.fillRect(px + T * 0.4, py + T * 0.78, 4, 6); g.fillRect(px + T * 0.56, py + T * 0.78, 4, 6);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(px, py + T * 0.95, T, T * 0.05);
    return;
  }
  if (kind === 'goods') {   // 商品棚：パン・お菓子の箱・飲みもの
    g.fillStyle = '#5a3a24'; g.fillRect(px, py, T, T);
    for (let r = 0; r < 3; r++) {
      const sy = py + 4 + r * (T * 0.32);
      g.fillStyle = '#2a1a12'; g.fillRect(px + 3, sy, T - 6, T * 0.26);
      g.fillStyle = '#8a5e3a'; g.fillRect(px, sy + T * 0.26, T, 4);
      for (let k = 0; k < 4; k++) {
        const v = hash(x * 4 + k, y * 3 + r, 1200);
        const bw = (T - 12) / 4 - 2, bx = px + 6 + k * ((T - 12) / 4), bh = T * (0.14 + 0.1 * v);
        if (r === 0) { g.fillStyle = v < 0.5 ? '#e8b060' : '#d89848'; g.beginPath(); g.ellipse(bx + bw / 2, sy + T * 0.26 - bh / 2, bw / 2, bh / 2, 0, 0, Math.PI * 2); g.fill(); }
        else { g.fillStyle = ['#ff8fb8', '#ffd060', '#8fc8ff', '#c8a0ff', '#f0f0f4', '#ff9f70'][Math.floor(v * 6)]; g.fillRect(bx, sy + T * 0.26 - bh, bw, bh); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(bx, sy + T * 0.26 - bh + 3, bw, 3); }
      }
    }
    return;
  }
  // ロッカー：1 マスに 2 枚の扉
  g.fillStyle = '#56627a'; g.fillRect(px, py, T, T);
  for (let k = 0; k < 2; k++) {
    const dx = px + 2 + k * (T / 2);
    g.fillStyle = k ? '#7886a0' : '#7c8aa4'; g.fillRect(dx, py + 3, T / 2 - 4, T - 8);
    g.fillStyle = 'rgba(255,255,255,0.16)'; g.fillRect(dx, py + 3, 2, T - 8);
    g.fillStyle = '#3e4a60'; for (let i = 0; i < 3; i++) g.fillRect(dx + 6, py + 9 + i * 4, T / 2 - 16, 2);
    g.fillStyle = '#d8dce6'; g.fillRect(dx + T / 2 - 12, py + T * 0.5, 4, 8);
    g.fillStyle = '#f4f0e8'; g.fillRect(dx + 6, py + T * 0.32, T / 2 - 18, 5);
    if (hash(x * 2 + k, y, 1210) < 0.22) decoHeart(g, dx + T * 0.14, py + T * 0.68, T * 0.06, '#ff7fa8');
  }
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(px, py + T - 5, T, 5);
}
const SPINES = ['#7a2438', '#2c3e6a', '#2e5a40', '#b8923a', '#c86a8a', '#e8dcc0', '#5a3a6a', '#8a4a2a'];
function bookFace(g, T, px, py, x, y) {
  g.fillStyle = '#34201a'; g.fillRect(px, py, T, T);
  const sh = (T - 6) / 3;
  for (let r = 0; r < 3; r++) {
    const sy = py + 3 + r * sh;
    g.fillStyle = '#1e120e'; g.fillRect(px + 2, sy, T - 4, sh - 4);
    let bx = px + 3;
    let i = 0;
    while (bx < px + T - 6) {
      const v = hash(x * 16 + i, y * 3 + r, 1220);
      const bw = 4 + Math.floor(v * 5);
      const bh = (sh - 6) * (0.68 + 0.3 * hash(x * 16 + i, y * 3 + r, 1221));
      if (v > 0.07) {
        g.fillStyle = SPINES[Math.floor(hash(x * 16 + i, y * 3 + r, 1222) * SPINES.length)];
        g.fillRect(bx, sy + sh - 4 - bh, Math.min(bw, px + T - 3 - bx), bh);
        g.fillStyle = 'rgba(255,230,180,0.45)'; g.fillRect(bx + 1, sy + sh - 4 - bh + 3, Math.max(1, Math.min(bw, px + T - 3 - bx) - 2), 2);
      }
      bx += bw + 1;
      i += 1;
    }
    g.fillStyle = '#5a3a26'; g.fillRect(px, sy + sh - 4, T, 4);
  }
}
export const FRONTS = {
  [DECO.SDESK]: sdeskFace, [DECO.CAFETBL]: cafeFace, [DECO.TDESK]: tableFace, [DECO.SICKBED]: bedFace, [DECO.VAULT]: vaultFace, [DECO.GPIANO]: pianoFace,
  [DECO.KCOUNTER]: counterFace, [DECO.FLOWERBED]: flowerFace, [DECO.BENCH]: benchFace, [DECO.PRESDESK]: presFace, [DECO.LOCKER]: lockerFace, [DECO.BOOKCASE]: bookFace
};
