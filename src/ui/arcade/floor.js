// File: src/ui/arcade/floor.js
// アーケード通りの床（2026-12-31。真上から。ui/view/floorLayer.js が、マスごとに 1 回だけ描いて覚える）
//   ARCADE 通り：明るい敷石に、桃色のひし形。両はしは濃い色のふち石と、白い線。大通りのまん中と十字路に、ハートの丸い模様
//   SHOPIN 店の中：店ごとの色の、市松のタイルか、板の床。口のマスには、靴ふきの敷物
import { DECO } from '../../dungeon/tiles.js';
import { hash } from '../cellHash.js';
import { heart } from '../drawKit.js';
import { shopAt } from './fronts.js';
import { shopOfKind } from './wares.js';

const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const STONE = ['#b9a5a6', '#c2aeac', '#b09c9f', '#c8b5b0'];
const WOOD = new Set(['book', 'tea', 'record', 'hat']);

/** まん中の丸い模様（中心 cx, cy・半径 R。マスの四角の中だけ） */
function medallion(g, px, py, T, cx, cy, R) {
  const dx = Math.max(px - cx, 0, cx - px - T), dy = Math.max(py - cy, 0, cy - py - T);
  if (dx * dx + dy * dy > R * R) return;
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  const ring = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill(); };
  ring(R, '#7d6480'); ring(R * 0.95, '#ead9cd'); ring(R * 0.88, '#c98fa2'); ring(R * 0.72, '#ead9cd'); ring(R * 0.68, '#a07a94');
  for (let k = 0; k < 16; k++) { const a = (k * Math.PI) / 8; g.fillStyle = k % 2 ? '#ead9cd' : '#d8a2ae'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R * 0.64, a, a + Math.PI / 8); g.closePath(); g.fill(); }
  ring(R * 0.4, '#7d6480'); ring(R * 0.36, '#f2e2d8');
  g.fillStyle = '#d8567f'; heart(g, cx, cy, R * 0.2);
  g.strokeStyle = 'rgba(70,40,76,0.35)'; g.lineWidth = 1; for (const r of [0.95, 0.88, 0.72, 0.4]) { g.beginPath(); g.arc(cx, cy, R * r, 0, Math.PI * 2); g.stroke(); }
  g.restore();
}

function street(g, map, T, x, y) {
  const px = x * T, py = y * T, h = T / 2, A = map.district?.arcade ?? { ax0: -9, ax1: -9, streets: [], streetH: 4 };
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const k = hash(x * 2 + i, y * 2 + j, 111), qx = px + i * h, qy = py + j * h;
    box(g, STONE[Math.floor(k * 4)], qx, qy, h, h);
    box(g, 'rgba(255,248,240,0.24)', qx + 1, qy + 1, h - 2, 1.4); box(g, 'rgba(70,40,76,0.2)', qx + 1, qy + h - 2.4, h - 2, 1.4);
    for (let n = 0; n < 3; n++) box(g, n % 2 ? 'rgba(255,250,244,0.14)' : 'rgba(80,46,84,0.1)', qx + 3 + hash(qx, n, 112) * (h - 8), qy + 3 + hash(qy, n, 113) * (h - 6), 3, 1.4);
  }
  g.fillStyle = 'rgba(74,44,80,0.34)'; g.fillRect(px, py, T, 1.4); g.fillRect(px, py, 1.4, T); g.fillRect(px + h, py, 1.2, T); g.fillRect(px, py + h, T, 1.2);
  const inAve = x >= A.ax0 && x <= A.ax1, sy = A.streets.find((s) => y >= s && y < s + A.streetH), inSt = sy != null;
  if ((x + y) % 2 === 0) { const c = hash(x, y, 114) < 0.7 ? '#d79aa8' : '#9c84b0'; g.fillStyle = c; g.beginPath(); g.moveTo(px + h, py + h - 10); g.lineTo(px + h + 10, py + h); g.lineTo(px + h, py + h + 10); g.lineTo(px + h - 10, py + h); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,250,244,0.5)'; g.lineWidth = 1; g.stroke(); }
  // ふち石：建物に沿って。十字路では切る
  const edge = (side) => {
    const v = side === 'w' || side === 'e', a = side === 'w' || side === 'n' ? 0 : 1;
    for (let k = 0; k < 4; k++) { const o = (k * T) / 4, c = ['#76617f', '#6c5876', '#7f6a88'][Math.floor(hash(x * 4 + (v ? 0 : k), y * 4 + (v ? k : 0), 115) * 3)]; if (v) { box(g, c, a ? px + T - 20 : px, py + o, 20, T / 4 - 1); box(g, 'rgba(255,240,250,0.18)', a ? px + T - 20 : px, py + o, 20, 1.2); } else { box(g, c, px + o, a ? py + T - 20 : py, T / 4 - 1, 20); box(g, 'rgba(255,240,250,0.18)', px + o, a ? py + T - 20 : py, T / 4 - 1, 1.2); } }
    if (v) { box(g, '#efe2d6', a ? px + T - 25 : px + 21, py, 4, T); box(g, 'rgba(70,40,76,0.3)', a ? px + T - 21 : px + 20, py, 1, T); } else { box(g, '#efe2d6', px, a ? py + T - 25 : py + 21, T, 4); box(g, 'rgba(70,40,76,0.3)', px, a ? py + T - 21 : py + 20, T, 1); }
  };
  if (inAve && !inSt) { if (x === A.ax0) edge('w'); if (x === A.ax1) edge('e'); }
  else if (inSt && !inAve) { if (y === sy) edge('n'); if (y === sy + A.streetH - 1) edge('s'); }
  const mx = ((A.ax0 + A.ax1 + 1) / 2) * T;
  if (inAve) {
    for (const s of A.streets) medallion(g, px, py, T, mx, (s + A.streetH / 2) * T, T * 1.86);
    if (!A.streets.some((s) => y > s - 4 && y < s + A.streetH + 3)) { const c = Math.round((y - A.top) / 7) * 7 + A.top; medallion(g, px, py, T, mx, (c + 0.5) * T, T * 0.92); }
  }
}

function shop(g, map, T, x, y) {
  const s = shopAt(map, x, y), S = shopOfKind(s?.kind), px = x * T, py = y * T, [a, b] = S.floor;
  if (WOOD.has(s?.kind)) for (let r = 0; r < 5; r++) {
    const o = (r * T) / 5, h = T / 5, k = hash(x, y * 5 + r, 121), cut = Math.floor(hash(x >> 1, y * 5 + r, 122) * T);
    box(g, k < 0.5 ? a : b, px, py + o, T, h); box(g, 'rgba(40,18,10,0.4)', px, py + o + h - 1.2, T, 1.2); box(g, 'rgba(255,230,190,0.12)', px, py + o, T, 1);
    if (x & 1) box(g, 'rgba(40,18,10,0.4)', px + cut, py + o, 1.2, h);
    for (let n = 0; n < 2; n++) box(g, 'rgba(60,28,14,0.16)', px + hash(x, n + r * 3, 123) * (T - 16), py + o + 3 + n * 4, 14, 1);
  } else for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const h = T / 2, qx = px + i * h, qy = py + j * h;
    box(g, (i + j) % 2 ? a : b, qx, qy, h, h); box(g, 'rgba(255,255,255,0.2)', qx + 1, qy + 1, h - 2, 1.4); box(g, 'rgba(90,40,70,0.24)', qx, qy + h - 1.2, h, 1.2); box(g, 'rgba(90,40,70,0.2)', qx + h - 1.2, qy, 1.2, h);
  }
  const d = s?.doors.find((q) => q.x === x && q.y === y);
  if (d) {   // 口：敷居と、靴ふき
    const v = d.side === 'avenue';
    if (v) { box(g, '#8a7690', px, py, T, 5); box(g, '#8a7690', px, py + T - 5, T, 5); } else { box(g, 'rgba(40,16,40,0.24)', px, py, T, 6); box(g, '#cbb8c8', px, d.y > s.y ? py + T - 7 : py, T, 7); box(g, 'rgba(60,30,60,0.4)', px, d.y > s.y ? py + T - 8 : py + 7, T, 1.2); }
    box(g, S.sign, px + 6, py + 14, T - 12, T - 28); box(g, 'rgba(255,255,255,0.24)', px + 6, py + 14, T - 12, 1.6); g.strokeStyle = S.ink; g.globalAlpha = 0.6; g.lineWidth = 1.4; g.strokeRect(px + 9.5, py + 17.5, T - 19, T - 35); g.globalAlpha = 1; g.fillStyle = S.ink; heart(g, px + T / 2, py + T / 2, 6);
  }
}

/** 通り・店の中の床。描いたら true */
export function drawArcadeFloor(g, map, T, x, y, deco) {
  if (!deco) deco = [DECO.SHOPIN, DECO.ARCADE].find((d) => [[0, 1], [1, 0], [-1, 0], [0, -1]].filter(([dx, dy]) => map.decoAt?.(x + dx, y + dy) === d).length >= 2) ?? deco;   // 出口・賭けの場所（種類の無い床）：まわりと同じ床
  if (deco === DECO.ARCADE) { street(g, map, T, x, y); return true; }
  if (deco === DECO.SHOPIN) { shop(g, map, T, x, y); return true; }
  return false;
}
