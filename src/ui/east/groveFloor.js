// File: src/ui/east/groveFloor.js
// 竹林の小道・縁日の参道の、床（真上から。2026-12-31）
//   落ち葉の土・杉の葉の土・参道のわきの砂利は、4 マスでつながる 1 枚の絵（マスの境目が見えない）
//   石畳：竹林は、大きさのちがう自然の石（ふちの石は、ところどころ抜けて、落ち葉に消える）／参道は、切り石を互い違いに
//   石段の行（data の land。地面がほんとうに上がる）：参道は切り石の段・林の道は丸太で留めた土の段。蹴上げの帯の描き方は ui/lagoon/steps.js と同じ
import { DECO, TILE } from '../../dungeon/tiles.js';
import { stepRow } from '../../dungeon/landRows.js';
import { hash } from '../cellHash.js';
import { canvasOf } from '../drawKit.js';
import { gpuCache } from '../gpuReset.js';
import { RISER, riserTops } from '../landProfile.js';

const N = 256, TAU = Math.PI * 2;
const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const vfade = (g, x, y, w, h, a, b) => { const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x, y, w, h); };
const hfade = (g, x, y, w, h, a, b) => { const q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x, y, w, h); };
const sheets = gpuCache(new Map()), pats = gpuCache(new Map());
/** くり返しても切れ目の出ない、256 角の絵 */
function sheet(id, draw) {
  let c = sheets.get(id);
  if (c) return c;
  sheets.set(id, c = canvasOf(N, N));
  const g = c.getContext('2d');
  draw(g, (x, y, r, fn) => { for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) if (x + ox > -r && x + ox < N + r && y + oy > -r && y + oy < N + r) { g.save(); g.translate(x + ox, y + oy); fn(g); g.restore(); } });
  return c;
}
function fill(g, id, draw, px, py, w, h) { const src = sheet(id, draw); let p = pats.get(id); if (!p) pats.set(id, p = g.createPattern(src, 'repeat')); g.fillStyle = p; g.fillRect(px, py, w, h); }
const rn = (k, s) => hash(k, s, 1231);
const leaf = (g, len, wide) => { g.beginPath(); g.moveTo(-len / 2, 0); g.quadraticCurveTo(0, -wide, len / 2, 0); g.quadraticCurveTo(0, wide, -len / 2, 0); g.fill(); };
const blotch = (put, n, seed, rMin, rMax, rgb, a) => { for (let k = 0; k < n; k++) { const r = rMin + (rMax - rMin) * rn(k, seed + 2); put(rn(k, seed) * N, rn(k, seed + 1) * N, r, (g) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, `rgba(${rgb},${a})`); q.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = q; g.fillRect(-r, -r, r * 2, r * 2); }); } };

/** 竹の落ち葉の土：うす茶の細い葉が、幾重にも */
const litter = (g, put) => {
  box(g, '#4e4b36', 0, 0, N, N);
  blotch(put, 16, 1, 30, 62, '30,34,24', 0.42); blotch(put, 14, 5, 26, 54, '96,116,66', 0.34);
  const cols = ['#5d5a40', '#77704a', '#91855a', '#a8996a', '#66704a', '#c2b07c', '#837a50'];
  for (let k = 0; k < 760; k++) { const c = cols[Math.floor(rn(k, 12) * (k > 520 ? 7 : 5))], l = 8 + 9 * rn(k, 13), a = rn(k, 14) * TAU; put(rn(k, 10) * N, rn(k, 11) * N, 14, (q) => { q.rotate(a); q.globalAlpha = 0.55 + 0.4 * rn(k, 15); q.fillStyle = 'rgba(20,20,12,0.4)'; q.translate(0.8, 1.2); leaf(q, l, 1.9); q.translate(-0.8, -1.2); q.fillStyle = c; leaf(q, l, 1.7); }); }
  for (let k = 0; k < 26; k++) { const a = rn(k, 22) * TAU; put(rn(k, 20) * N, rn(k, 21) * N, 14, (q) => { q.rotate(a); q.fillStyle = '#7fa85c'; leaf(q, 13, 2.2); q.fillStyle = 'rgba(226,246,190,0.6)'; q.fillRect(-4, -0.4, 8, 0.8); }); }   // 落ちたばかりの、青い葉
};
/** 杉の葉の土：赤茶の細い葉と、こけ */
const needles = (g, put) => {
  box(g, '#554439', 0, 0, N, N);
  blotch(put, 15, 31, 30, 60, '22,16,16', 0.42); blotch(put, 13, 35, 22, 48, '88,108,62', 0.4);
  for (let k = 0; k < 900; k++) { const a = rn(k, 42) * TAU, l = 6 + 6 * rn(k, 43); put(rn(k, 40) * N, rn(k, 41) * N, 10, (q) => { q.rotate(a); q.fillStyle = ['rgba(116,82,60,0.75)', 'rgba(84,60,46,0.8)', 'rgba(150,108,76,0.6)', 'rgba(62,46,38,0.8)'][k % 4]; q.fillRect(-l / 2, -0.7, l, 1.4); }); }
  for (let k = 0; k < 40; k++) put(rn(k, 50) * N, rn(k, 51) * N, 8, (q) => { q.fillStyle = 'rgba(20,12,10,0.5)'; q.beginPath(); q.ellipse(1, 1.4, 4, 2.6, 0, 0, TAU); q.fill(); q.fillStyle = k % 3 ? '#7a6e66' : '#94887c'; q.beginPath(); q.ellipse(0, 0, 3.6, 2.4, 0, 0, TAU); q.fill(); q.fillStyle = 'rgba(255,240,220,0.3)'; q.fillRect(-2, -1.6, 2.6, 0.9); });
};
/** 参道のわき：踏みならした土と、小石 */
const grit = (g, put) => {
  box(g, '#7c6e63', 0, 0, N, N);
  blotch(put, 14, 61, 30, 60, '48,36,40', 0.26); blotch(put, 12, 65, 26, 50, '178,152,126', 0.26);
  for (let k = 0; k < 520; k++) { const r = 1.2 + 2 * rn(k, 72); put(rn(k, 70) * N, rn(k, 71) * N, 6, (q) => { q.fillStyle = 'rgba(34,22,28,0.4)'; q.beginPath(); q.ellipse(0.7, 1, r, r * 0.74, 0, 0, TAU); q.fill(); q.fillStyle = ['#94867a', '#a89a8c', '#857669', '#b9ab9b'][k % 4]; q.beginPath(); q.ellipse(0, 0, r, r * 0.7, 0, 0, TAU); q.fill(); }); }
  for (let k = 0; k < 20; k++) { const a = rn(k, 82) * TAU; put(rn(k, 80) * N, rn(k, 81) * N, 8, (q) => { q.rotate(a); q.fillStyle = k % 2 ? 'rgba(255,170,196,0.7)' : 'rgba(255,226,170,0.6)'; q.fillRect(-2.4, -1.2, 4.8, 2.4); }); }   // 紙ふぶきの、残り
};

/** 自然石の石畳：格子の角をずらした、四角の石。世界の座標で決まるので、マスの境目で切れない */
const PITCH = 64 / 3;
function flagstones(g, map, T, x, y) {
  const px = x * T, py = y * T, s = T / 3, on = (dx, dy) => { const d = map.decoAt?.(x + dx, y + dy); return d === DECO.SANDO || d === DECO.TATAMI || d === DECO.PLANK; };
  const pt = (i, j) => [(i + (hash(i, j, 1241) - 0.5) * 0.52) * s, (j + (hash(i, j, 1242) - 0.5) * 0.52) * s];
  const open = [on(-1, 0), on(1, 0), on(0, -1), on(0, 1)];
  g.save(); g.beginPath(); g.rect(px, py, T, T); g.clip();
  for (let j = y * 3 - 1; j <= y * 3 + 3; j++) for (let i = x * 3 - 1; i <= x * 3 + 3; i++) {
    const p = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], cx = (p[0][0] + p[1][0] + p[2][0] + p[3][0]) / 4, cy = (p[0][1] + p[1][1] + p[2][1] + p[3][1]) / 4, u = hash(i, j, 1243);
    const out = (!open[0] && cx < px + s * 0.8) || (!open[1] && cx > px + T - s * 0.8) || (!open[2] && cy < py + s * 0.8) || (!open[3] && cy > py + T - s * 0.8);
    if (out && u < 0.46) continue;
    const q = p.map(([a, b]) => [cx + (a - cx) * 0.86, cy + (b - cy) * 0.86]);
    const path = (dx, dy, k = 1) => { g.beginPath(); for (let n = 0; n < 4; n++) { const a = q[n], b = q[(n + 1) % 4], z = q[(n + 3) % 4], f = 0.22, t = (m, w) => [cx + (a[0] + (m[0] - a[0]) * w - cx) * k + dx, cy + (a[1] + (m[1] - a[1]) * w - cy) * k + dy]; const [sx, sy] = t(z, f), [ex, ey] = t(b, f); if (n) g.lineTo(sx, sy); else g.moveTo(sx, sy); g.quadraticCurveTo(cx + (a[0] - cx) * k + dx, cy + (a[1] - cy) * k + dy, ex, ey); } g.closePath(); g.fill(); };
    g.fillStyle = 'rgba(18,24,18,0.62)'; path(1.4, 2.2, 1.04);
    g.fillStyle = ['#8f948c', '#a0a59a', '#7e847d', '#aeb0a2', '#949b92'][Math.floor(hash(j, i, 1244) * 5)]; path(0, 0);
    g.fillStyle = 'rgba(255,255,240,0.2)'; path(-1, -1.4, 0.74);
    for (let k = 0; k < 4; k++) box(g, k % 2 ? 'rgba(255,255,255,0.14)' : 'rgba(40,50,44,0.2)', cx - s * 0.34 + hash(i, j + k, 1245) * s * 0.56, cy - s * 0.3 + hash(j, i + k, 1246) * s * 0.52, 2 + 3 * hash(k, i, 1247), 1.1);
    if (u > 0.72) { g.fillStyle = 'rgba(104,140,78,0.55)'; g.beginPath(); g.ellipse(cx + s * 0.24, cy + s * 0.26, s * 0.2, s * 0.11, u * 3, 0, TAU); g.fill(); }   // こけ
  }
  for (let k = 0; k < 4; k++) if (hash(x * 7 + k, y, 1248) < 0.5) { g.save(); g.translate(px + hash(x, y * 3 + k, 1249) * T, py + hash(y, x * 3 + k, 1250) * T); g.rotate(hash(x + k, y, 1251) * TAU); g.fillStyle = 'rgba(20,20,12,0.35)'; leaf(g, 13, 2); g.fillStyle = k % 2 ? '#c8b67e' : '#9ab66a'; g.translate(-0.7, -1); leaf(g, 12, 1.8); g.restore(); }
  g.restore();
}
/** 参道の切り石（64×32 を互い違い。はしは、細い縁石） */
function cutStones(g, map, T, x, y) {
  const px = x * T, py = y * T, on = (dx) => map.decoAt?.(x + dx, y) === DECO.SANDO;
  box(g, '#5f5760', px, py, T, T);
  for (let r = 0; r < 2; r++) {
    const off = (y * 2 + r) % 2 ? T / 2 : 0;
    for (let n = 0; n < 2; n++) {
      const a = Math.max(px, px + n * T - off), b = Math.min(px + T, px + (n + 1) * T - off), id = x * 2 + n * 2 - (off ? 1 : 0), u = hash(id, y * 2 + r, 1261);
      if (b <= a) continue;
      const l = px + n * T - off > px - 1, rr = px + (n + 1) * T - off < px + T + 1, X = a + (l ? 1 : 0), w = b - a - (l ? 1 : 0) - (rr ? 1 : 0), Y = py + r * (T / 2) + 1, h = T / 2 - 2;
      box(g, u < 0.3 ? '#a89e9c' : u < 0.6 ? '#b3a9a4' : u < 0.85 ? '#9d9393' : '#bdb2aa', X, Y, w, h);
      box(g, 'rgba(255,246,232,0.4)', X, Y, w, 1.4); box(g, 'rgba(50,36,48,0.26)', X, Y + h - 2, w, 2);
      for (let k = 0; k < 5; k++) box(g, k % 2 ? 'rgba(255,250,240,0.13)' : 'rgba(60,46,56,0.13)', X + hash(id, k + y * 9, 1262) * Math.max(1, w - 12), Y + 3 + hash(k, id + y * 5 + r, 1263) * (h - 8), 5 + 7 * hash(id + k, r, 1264), 1.4);
      if (u > 0.9) { g.strokeStyle = 'rgba(60,46,56,0.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X + w * 0.3, Y); g.lineTo(X + w * 0.42, Y + h * 0.5); g.lineTo(X + w * 0.36, Y + h); g.stroke(); }
    }
  }
  for (const s of [-1, 1]) if (!on(s)) { const a = s < 0 ? px : px + T - 9; box(g, '#847a80', a, py, 9, T); box(g, 'rgba(255,246,232,0.42)', s < 0 ? a : a + 7.4, py, 1.6, T); box(g, 'rgba(40,28,40,0.5)', s < 0 ? a + 8 : a, py, 1.2, T); box(g, 'rgba(40,28,40,0.35)', a, py + T - 1, 9, 1.4); }
}
/** 石段の行：踏み面のふちの光・立った面・その下の影 */
function steps(g, map, T, x, y, stone) {
  const px = x * T, py = y * T;
  if (stone) { box(g, '#aaa09c', px, py, T, T); for (let k = 0; k < 8; k++) box(g, k % 2 ? 'rgba(255,248,236,0.16)' : 'rgba(60,46,56,0.13)', px + hash(x, y, 1270 + k) * (T - 12), py + hash(y, x, 1280 + k) * (T - 3), 12, 1.4); }
  for (const [k, t0] of riserTops(T).entries()) {
    const t = py + t0;
    if (stone) {
      box(g, '#8b8187', px, t, T, RISER); vfade(g, px, t + RISER * 0.3, T, RISER * 0.7, 'rgba(0,0,0,0)', '#574d59');
      for (const q of (k + y + x) % 2 ? [0.5] : [0.02, 0.98]) box(g, 'rgba(44,32,46,0.5)', px + T * q - 0.8, t - 11, 1.6, RISER + 11);
      box(g, '#ece2d6', px, t - 4, T, 4); box(g, 'rgba(90,76,84,0.45)', px, t - 5, T, 1);
    } else {   // 丸太の土留め
      box(g, '#6b4a34', px, t, T, RISER); vfade(g, px, t, T, RISER, 'rgba(255,214,164,0.28)', 'rgba(20,8,8,0.6)');
      box(g, '#b08a60', px, t - 3.4, T, 3.4); box(g, 'rgba(255,232,190,0.5)', px, t - 3.4, T, 1);
      for (const q of [0.12, 0.88]) box(g, 'rgba(40,22,14,0.55)', px + T * q, t - 3.4, 3, RISER + 3.4);
    }
    vfade(g, px, t + RISER, T, 11, 'rgba(24,14,24,0.46)', 'rgba(24,14,24,0)');
  }
}

/** 土の境目：参道のわきの小石が、林の土へ、でこぼこにこぼれる（まっすぐな線で切れると、四角い穴に見えた）。へこみは世界の座標で決まるので、マスの境目でつながる */
function spill(g, map, T, x, y) {
  const px = x * T, py = y * T, n = 5, edge = [[0, -1], [0, 1], [-1, 0], [1, 0]].filter(([dx, dy]) => map.decoAt?.(x + dx, y + dy) === DECO.GRAVEL);
  if (!edge.length) return;
  g.save(); g.beginPath(); g.rect(px, py, T, T); g.clip();
  fill(g, 'grit', grit, px, py, 0, 0);   // 塗りの柄だけ決める
  g.beginPath();
  for (const [dx, dy] of edge) {
    const at = (k) => { const d = 5 + 21 * hash((dy ? x : y) * n + k, dy ? y + (dy > 0) : x + (dx > 0), dy ? 1291 : 1292), q = (k / n) * T; return dy ? [px + q, dy < 0 ? py + d : py + T - d] : [dx < 0 ? px + d : px + T - d, py + q]; };
    const far = dy ? (dy < 0 ? py - 2 : py + T + 2) : dx < 0 ? px - 2 : px + T + 2, P = Array.from({ length: n + 3 }, (_, k) => at(k - 1));
    g.moveTo(...(dy ? [P[0][0], far] : [far, P[0][1]])); g.lineTo(...P[0]);
    for (let k = 1; k < P.length - 1; k++) g.quadraticCurveTo(...P[k], (P[k][0] + P[k + 1][0]) / 2, (P[k][1] + P[k + 1][1]) / 2);
    g.lineTo(...P.at(-1)); g.lineTo(...(dy ? [P.at(-1)[0], far] : [far, P.at(-1)[1]])); g.closePath();
  }
  g.fill();
  g.restore();
}

/** 床 1 マス。描いたら true（畳・縁側は、東洋の町の絵へ） */
export function drawGroveFloor(g, map, T, x, y, deco, terrain) {
  const px = x * T, py = y * T, fest = terrain === 'festival', soil = () => (fest ? fill(g, 'needles', needles, px, py, T, T) : fill(g, 'litter', litter, px, py, T, T));
  const step = stepRow(map, y);
  switch (deco) {
    case DECO.SANDO: if (fest) { if (step) steps(g, map, T, x, y, true); else cutStones(g, map, T, x, y); } else { soil(); flagstones(g, map, T, x, y); } break;
    case DECO.GRAVEL: fill(g, 'grit', grit, px, py, T, T); if (step) steps(g, map, T, x, y, false); break;
    case DECO.GROVE: case DECO.NONE: case undefined: soil(); if (fest && !step) spill(g, map, T, x, y); if (step) steps(g, map, T, x, y, false); break;
    default: return false;
  }
  // 林・家の足もとの影
  const wall = (dx, dy) => { const X = x + dx, Y = y + dy; return X >= 0 && Y >= 0 && X < map.w && Y < map.h && map.tiles[Y * map.w + X] === TILE.WALL && !map.deco[Y * map.w + X]; };
  if (wall(0, -1)) vfade(g, px, py, T, 22, 'rgba(6,10,14,0.55)', 'rgba(6,10,14,0)');
  if (wall(-1, 0)) hfade(g, px, py, 16, T, 'rgba(6,10,14,0.42)', 'rgba(6,10,14,0)');
  if (wall(1, 0)) hfade(g, px + T - 16, py, 16, T, 'rgba(6,10,14,0)', 'rgba(6,10,14,0.42)');
  return true;
}
