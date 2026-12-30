// File: src/ui/isle/floor.js
// 星空の浮島の床（2026-12-28）：真上から見た島の床を、地図ごとに 1 度だけ 1 枚の絵に描く（島の外は透明）。毎コマは、遠近で貼るだけ（ui/view/isleView.js）
//   白い石の敷石・金の線の入った、みがいた道・星の火のまわりの丸い床絵・着く場所の羅針の星・星の花の花壇・水鏡・石の橋・建物の影・浸食の花びら
import { gpuCache } from '../gpuReset.js';
import { DECO } from '../../dungeon/tiles.js';
import { tileHash } from '../mapRealism.js';
import { heartPath } from '../camp3dKit.js';
import { tracePath } from './shape.js';

const TAU = Math.PI * 2;
/** 絵の細かさ（マスの 1 画素 → 絵の何画素か）。近くでも、線がぼやけないように */
export const FLOOR_K = 1.5;
const GOLD = '#d8b25c';
const INDIGO = '#3a3878';

const H = (x, y, n) => tileHash(x, y, 7300 + n);

/** 敷石 1 マス：少しずつちがう白・日の当たる側のふち・ときどき石の筋 */
function slab(g, x, y, T) {
  const X = x * T, Y = y * T;
  const v = Math.round((H(x, y, 1) - 0.5) * 12);
  g.fillStyle = H(x, y, 7) < 0.2 ? `rgb(${212 + v},${194 + v},${202 + v})` : `rgb(${206 + v},${199 + v},${204 + v})`;   // ときどき、うす桃色の石
  g.fillRect(X, Y, T, T);
  // 2 つに割れた石もまぜる（同じ四角ばかりに見えないように）
  const cut = H(x, y, 2);
  g.fillStyle = 'rgba(104,92,128,0.55)';
  if (cut < 0.22) g.fillRect(X + T / 2 - 0.8, Y, 1.6, T);
  else if (cut < 0.44) g.fillRect(X, Y + T / 2 - 0.8, T, 1.6);
  g.fillRect(X, Y, T, 1.4);
  g.fillRect(X, Y, 1.4, T);
  g.fillStyle = 'rgba(255,252,246,0.5)';
  g.fillRect(X + 1.6, Y + 1.6, T - 2, 1.4);
  g.fillRect(X + 1.6, Y + 1.6, 1.4, T - 2);
  if (H(x, y, 3) < 0.4) {
    g.strokeStyle = 'rgba(150,140,190,0.34)';
    g.lineWidth = 1;
    g.beginPath();
    let px = X + 6 + H(x, y, 4) * 20, py = Y + 6;
    g.moveTo(px, py);
    for (let i = 0; i < 5; i++) { px += 4 + H(x + i, y, 5) * 9; py += 6 + H(x, y + i, 6) * 7; g.lineTo(px, py); }
    g.stroke();
  }
}
/** 敷石の角の、小さなひし形の石 */
function cabochon(g, x, y, T) {
  const r = 5.4;
  g.fillStyle = '#8d86bd';
  g.beginPath(); g.moveTo(x * T, y * T - r); g.lineTo(x * T + r, y * T); g.lineTo(x * T, y * T + r); g.lineTo(x * T - r, y * T); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.45)';
  g.beginPath(); g.moveTo(x * T, y * T - r); g.lineTo(x * T + r, y * T); g.lineTo(x * T, y * T); g.closePath(); g.fill();
}
/** みがいた道 1 マス */
function pathTile(g, x, y, T, is) {
  const X = x * T, Y = y * T;
  const v = Math.round((H(x, y, 11) - 0.5) * 8);
  g.fillStyle = `rgb(${238 + v},${230 + v},${226 + v})`;
  g.fillRect(X, Y, T, T);
  g.fillStyle = 'rgba(140,124,150,0.42)';   // 半マスずらした細い目地
  const off = (y % 2) * (T / 2);
  g.fillRect(X, Y, T, 1.2);
  g.fillRect(X, Y + T / 2, T, 1.2);
  g.fillRect(X + ((off + 16) % T), Y, 1.2, T / 2);
  g.fillRect(X + ((off + 48) % T), Y + T / 2, 1.2, T / 2);
  // 金の線：道のふち
  const n = !is(x, y - 1), s = !is(x, y + 1), w = !is(x - 1, y), e = !is(x + 1, y);
  const a = 7, L = 2.6;
  g.fillStyle = GOLD;
  if (n) g.fillRect(X + (w ? a : 0), Y + a, T - (w ? a : 0) - (e ? a : 0), L);
  if (s) g.fillRect(X + (w ? a : 0), Y + T - a - L, T - (w ? a : 0) - (e ? a : 0), L);
  if (w) g.fillRect(X + a, Y + (n ? a : 0), L, T - (n ? a : 0) - (s ? a : 0));
  if (e) g.fillRect(X + T - a - L, Y + (n ? a : 0), L, T - (n ? a : 0) - (s ? a : 0));
  // 内がわの角
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    if (!is(x + dx, y) || !is(x, y + dy) || is(x + dx, y + dy)) continue;
    const cx = dx < 0 ? X : X + T - a - L, cy = dy < 0 ? Y : Y + T - a - L;
    g.fillRect(cx, dy < 0 ? Y + a : Y + T - a - L, a + L, L);
    g.fillRect(dx < 0 ? X + a : X + T - a - L, cy, L, a + L);
  }
}
function star4(g, x, y, r, r2, col, rot = 0) {
  g.fillStyle = col;
  g.beginPath();
  for (let i = 0; i < 8; i++) { const a = rot - Math.PI / 2 + (i / 8) * TAU, rr = i % 2 ? r2 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  g.closePath();
  g.fill();
}
/** 光と影の 2 色に割った、とがった星（羅針の星） */
function compass(g, x, y, r, n, inner, light, dark, rot = 0) {
  for (let i = 0; i < n; i++) {
    const a = rot - Math.PI / 2 + (i / n) * TAU, h = Math.PI / n;
    for (const [s, col] of [[-1, light], [1, dark]]) {
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      g.lineTo(x + Math.cos(a + h * s) * inner, y + Math.sin(a + h * s) * inner);
      g.closePath();
      g.fill();
    }
  }
}
function ringLine(g, x, y, r, w, col) {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
}
/** 星の火のまわりの、丸い床絵：夜空の輪と、火へ集まる星の光 */
function mosaic(g, cx, cy, R) {
  g.fillStyle = '#ddd3dc';
  g.beginPath(); g.arc(cx, cy, R, 0, TAU); g.fill();
  // 夜空の輪
  g.strokeStyle = INDIGO;
  g.lineWidth = 26;
  g.beginPath(); g.arc(cx, cy, R - 15, 0, TAU); g.stroke();
  for (let i = 0; i < 48; i++) {   // 輪の中の星
    const a = (i / 48) * TAU, r = R - 15 + (H(i, 3, 21) - 0.5) * 16;
    const s = 1.2 + 1.8 * H(i, 4, 21);
    if (i % 6 === 0) star4(g, cx + Math.cos(a) * (R - 15), cy + Math.sin(a) * (R - 15), 9, 3, '#ffe9b0', a + Math.PI / 2);
    else { g.fillStyle = i % 5 ? '#d8d4ff' : '#ffc8e4'; g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, s, 0, TAU); g.fill(); }
  }
  ringLine(g, cx, cy, R - 1.5, 3, GOLD);
  ringLine(g, cx, cy, R - 29, 2.6, GOLD);
  compass(g, cx, cy, R - 34, 16, 58, '#c9bdd4', '#ada0c6', Math.PI / 16);
  compass(g, cx, cy, R - 32, 8, 52, '#f2ebf0', '#8f83bc');
  g.fillStyle = '#ddd3dc';
  g.beginPath(); g.arc(cx, cy, 46, 0, TAU); g.fill();
  ringLine(g, cx, cy, 46, 2.4, GOLD);
  ringLine(g, cx, cy, 40, 1.2, '#a69bd4');
}
/** 着く場所の印：小さな羅針の星 */
function medallion(g, cx, cy) {
  g.fillStyle = INDIGO;
  g.beginPath(); g.arc(cx, cy, 27, 0, TAU); g.fill();
  ringLine(g, cx, cy, 27, 2.4, GOLD);
  ringLine(g, cx, cy, 21.5, 1, 'rgba(216,178,92,0.7)');
  compass(g, cx, cy, 25, 8, 8, '#cfc6ff', '#8f86d0', Math.PI / 8);
  compass(g, cx, cy, 26, 4, 8, '#fff8e0', '#e6c878');
}
/** 星の花の花壇：銀青の葉と、星の形の花（白・うす青・桃色）。となりの花壇とは、つながる */
function flowerBeds(g, map, T) {
  const is = (x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.deco[y * map.w + x] === DECO.FLOWER;
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
    if (!is(x, y)) continue;
    const X = x * T, Y = y * T;
    const l = is(x - 1, y) ? 0 : 7, r = is(x + 1, y) ? 0 : 7, t = is(x, y - 1) ? 0 : 7, b = is(x, y + 1) ? 0 : 7;
    const rr = (p, q) => (p && q ? 13 : 0);
    const box = (o, col) => { g.fillStyle = col; g.beginPath(); g.roundRect(X + (l ? l + o : 0), Y + (t ? t + o : 0), T - (l ? l + o : 0) - (r ? r + o : 0), T - (t ? t + o : 0) - (b ? b + o : 0), [rr(l, t), rr(r, t), rr(r, b), rr(l, b)]); g.fill(); };
    box(-3, '#a79fcb');
    box(-1, '#f7f3ff');
    box(3, '#1f4a58');
    g.save();
    g.beginPath(); g.rect(X + (l ? l + 2 : 0), Y + (t ? t + 2 : 0), T - (l ? l + 2 : 0) - (r ? r + 2 : 0), T - (t ? t + 2 : 0) - (b ? b + 2 : 0)); g.clip();
    for (let i = 0; i < 64; i++) {   // 葉
      const px = X + H(x * 70 + i, y, 31) * T, py = Y + H(x * 70 + i, y, 32) * T, a = H(x * 70 + i, y, 33) * TAU;
      g.strokeStyle = ['#2f7a78', '#4a9c8c', '#79bda4', '#29606c'][i % 4];
      g.lineWidth = 2.2;
      g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(a) * 7, py + Math.sin(a) * 5); g.stroke();
    }
    for (let i = 0; i < 9; i++) {   // 花
      const px = X + (0.14 + 0.72 * ((i % 3) + H(x * 9 + i, y, 34) * 0.9) / 3) * T, py = Y + (0.14 + 0.72 * (Math.floor(i / 3) + H(x * 9 + i, y, 35) * 0.9) / 3) * T;
      const s = 4.4 + 2.6 * H(x * 9 + i, y, 36);
      const c = [['#ffffff', '#ffe9a8'], ['#d4e4ff', '#ffffff'], ['#ffc6e2', '#fff2b8']][Math.floor(H(x * 9 + i, y, 37) * 3)];
      g.fillStyle = 'rgba(200,214,255,0.28)';
      g.beginPath(); g.arc(px, py, s * 1.7, 0, TAU); g.fill();
      g.fillStyle = c[0];
      g.beginPath();
      const rot = H(x * 9 + i, y, 38) * TAU;
      for (let j = 0; j < 10; j++) { const a = rot + (j / 10) * TAU, rj = j % 2 ? s * 0.5 : s; g.lineTo(px + Math.cos(a) * rj, py + Math.sin(a) * rj); }
      g.closePath(); g.fill();
      g.fillStyle = c[1];
      g.beginPath(); g.arc(px, py, s * 0.28, 0, TAU); g.fill();
    }
    g.restore();
  }
}
/** 水鏡（星をうつす、細長い池）の四角。動くきらめきは isleView が足す */
export function poolRect(map, T) {
  let x0 = Infinity, y0 = Infinity, x1 = -1, y1 = -1;
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (map.deco[y * map.w + x] === DECO.WATER) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return x1 < 0 ? null : { x: x0 * T + 6, y: y0 * T + 5, w: (x1 - x0 + 1) * T - 12, h: (y1 - y0 + 1) * T - 12 };
}
function pool(g, R, pinkK) {
  g.fillStyle = '#9d95c4';
  g.beginPath(); g.roundRect(R.x - 7, R.y - 7, R.w + 14, R.h + 14, 20); g.fill();
  g.fillStyle = '#faf7ff';
  g.beginPath(); g.roundRect(R.x - 5, R.y - 5, R.w + 10, R.h + 10, 18); g.fill();
  const gr = g.createLinearGradient(0, R.y, 0, R.y + R.h);
  gr.addColorStop(0, '#141a48');
  gr.addColorStop(1, pinkK > 0.3 ? '#8a4a92' : '#4a50a0');
  g.fillStyle = gr;
  g.beginPath(); g.roundRect(R.x, R.y, R.w, R.h, 14); g.fill();
  g.save(); g.clip();
  g.fillStyle = 'rgba(8,8,34,0.5)';
  g.fillRect(R.x, R.y, R.w, 7);   // 石のふちの影
  for (let i = 0; i < 90; i++) {
    const s = H(i, 1, 41) < 0.12 ? 1.9 : 0.9;
    g.fillStyle = i % 7 ? 'rgba(230,234,255,0.8)' : 'rgba(255,200,228,0.9)';
    g.beginPath(); g.arc(R.x + H(i, 2, 41) * R.w, R.y + 8 + H(i, 3, 41) * (R.h - 10), s, 0, TAU); g.fill();
  }
  g.restore();
}
/** 石の橋の上の面 */
function bridge(g, b) {
  const w = b.x1 - b.x0, h = b.y1 - b.y0;
  g.fillStyle = '#d9cfd6';
  g.fillRect(b.x0, b.y0, w, h);
  g.fillStyle = 'rgba(120,110,164,0.55)';
  const n = Math.round((b.vert ? h : w) / 16);
  for (let i = 1; i < n; i++) if (b.vert) g.fillRect(b.x0, b.y0 + (h * i) / n, w, 1.4); else g.fillRect(b.x0 + (w * i) / n, b.y0, 1.4, h);
  g.fillStyle = 'rgba(255,255,255,0.65)';
  for (let i = 0; i < n; i++) if (b.vert) g.fillRect(b.x0, b.y0 + (h * i) / n + 1.6, w, 1.2); else g.fillRect(b.x0 + (w * i) / n + 1.6, b.y0, 1.2, h);
  g.fillStyle = GOLD;
  if (b.vert) { g.fillRect(b.x0 + 7, b.y0, 2.2, h); g.fillRect(b.x1 - 9.2, b.y0, 2.2, h); } else { g.fillRect(b.x0, b.y0 + 7, w, 2.2); g.fillRect(b.x0, b.y1 - 9.2, w, 2.2); }
}
/** 建物・木の影（月は北の空：影は手前へ、少し西へ）。やわらかく */
function shadows(g, map, T) {
  g.save();
  if ('filter' in g) g.filter = `blur(${5 * FLOOR_K}px)`;
  g.fillStyle = 'rgba(46,36,104,0.34)';
  for (const s of map.camp?.structures ?? []) {
    const w = s.w ?? 1, h = s.h ?? 1;
    const X = s.x * T, Y = s.y * T;
    if (s.kind === 'boat') continue;
    if (s.kind === 'starTree') { g.beginPath(); g.ellipse(X + T * 0.4, Y + T * 0.95, 40, 24, 0, 0, TAU); g.fill(); continue; }
    if (s.kind === 'pavilion') { g.beginPath(); g.moveTo(X + 4, Y + 10); g.lineTo(X + w * T - 4, Y + 10); g.lineTo(X + w * T - 22, Y + h * T + 46); g.lineTo(X - 22, Y + h * T + 46); g.closePath(); g.fill(); continue; }
    if (s.kind === 'shrine') { g.fillRect(X - 6, Y + T * 0.7, w * T, 26); continue; }
    if (s.kind === 'station' || s.kind === 'starfire' || s.kind === 'lamp') { g.globalAlpha = 0.55; g.beginPath(); g.ellipse(X + (w * T) / 2 - 7, Y + h * T * 0.62 + 6, w * T * 0.36, 10, 0, 0, TAU); g.fill(); g.globalAlpha = 1; continue; }   // 足もとの、小さな影（2026-12-31）
    g.beginPath(); g.ellipse(X + (w * T) / 2 - 8, Y + h * T * 0.62 + 8, w * T * 0.44, 15, 0, 0, TAU); g.fill();
  }
  g.restore();
}
/** 浸食の花びらと、小さなハート（1〜） */
function petals(g, map, T, inv) {
  if (!inv) return;
  const n = [0, 70, 170, 300, 460][inv];
  for (let i = 0; i < n; i++) {
    const x = H(i, 1, 61) * map.w * T, y = H(i, 2, 61) * map.h * T;
    g.save();
    g.translate(x, y);
    g.rotate(H(i, 3, 61) * TAU);
    g.fillStyle = ['#ff9cc8', '#ffc4de', '#ff7ab4'][i % 3];
    if (i % 6 === 0) { heartPath(g, 0, 0, 4.4); g.fill(); } else { g.beginPath(); g.ellipse(0, 0, 4.4, 2.4, 0, 0, TAU); g.fill(); }
    g.restore();
  }
}

const cache = gpuCache(new Map());
let ver = 0;
/**
 * 島の床の絵（島の外は透明）。{ c, k, ver }：k 絵の細かさ・ver 絵の番号（同じなら、GPU へ送り直さない）
 *   S：島の形（shape.js）
 */
export function isleFloor(map, T, inv, S) {
  const key = `${inv}`;
  let e = cache.get(key);
  if (e && e.map === map) return e;
  const c = e?.c ?? document.createElement('canvas');
  c.width = map.w * T * FLOOR_K;
  c.height = map.h * T * FLOOR_K;
  const g = c.getContext('2d');
  g.setTransform(FLOOR_K, 0, 0, FLOOR_K, 0, 0);
  const isPath = (x, y) => { if (x < 0 || y < 0 || x >= map.w || y >= map.h) return false; const d = map.deco[y * map.w + x]; return d === DECO.PATH || d === DECO.BRIDGE; };
  g.save();
  g.beginPath(); tracePath(g, S); g.clip();
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) slab(g, x, y, T);
  for (let y = 1; y < map.h; y++) for (let x = 1; x < map.w; x++) if ((x + y) % 2 === 0) cabochon(g, x, y, T);
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (map.deco[y * map.w + x] === DECO.PATH) pathTile(g, x, y, T, isPath);
  const f = map.camp?.fire;
  if (f) mosaic(g, (f.x + 0.5) * T, (f.y + 0.5) * T, T * 2.32);
  const st = map.camp?.home;
  if (st) medallion(g, (st.x + 0.5) * T, (st.y + 0.5) * T);
  flowerBeds(g, map, T);
  const pr = poolRect(map, T);
  if (pr) pool(g, pr, inv / 4);
  shadows(g, map, T);
  // 島のふち：影の線・白い縁石・金の細い線
  g.lineJoin = 'round';
  for (const [w, col] of [[36, 'rgba(90,80,130,0.35)'], [28, '#978bae'], [25, '#efe8ea'], [5, '#bdb0c4']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); tracePath(g, S); g.stroke(); }
  g.restore();
  for (const b of S.bridges) bridge(g, b);
  g.save();
  g.globalCompositeOperation = 'source-atop';
  petals(g, map, T, inv);
  g.restore();
  e = { map, c, k: FLOOR_K, ver: ++ver };
  cache.clear();
  cache.set(key, e);
  return e;
}
