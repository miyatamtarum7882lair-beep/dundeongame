// File: src/ui/arcade/fronts.js
// アーケード通りの壁の絵（2026-12-31）：店の正面（2 階建て）・大通りに面した横・裏道の壁・店の中の壁・大通りの北の突きあたり
//   正面は、店 1 軒ぶんを 1 枚に描いてから、マスごとに切り分ける（看板の字が、柱のあいだで切れないように）
//   どの絵も、壁の高さぶん（64 × 236 を 1.5 倍の細かさで）。絵に .whole を付けて、2 段に重ねない（ui/district3d.js の drawBoxGL）
//   閉まった店は、シャッターに絵。人の大きさの戸や、入れそうな暗い口は描かない（本当に入れる口は、床が続いている）
import { DECO, TILE } from '../../dungeon/tiles.js';
import { gpuCache } from '../gpuReset.js';
import { canvasOf, heart } from '../drawKit.js';
import { hash } from '../cellHash.js';
import { fade, grain } from '../relief/paintKit.js';
import { shopOfKind, drawWare } from './wares.js';

const T = 64, H = 236, SC = 1.5;
export const LINTEL = 112;   // 店の口の上の壁の、下のはしの高さ
const SIGN = 84, BELT = 124, SILL = 208;   // 絵の中の高さ（上から）：看板の上・看板の下・腰壁の上
const FONT = '"Hiragino Maru Gothic ProN","Yu Gothic UI","Yu Gothic","Meiryo",sans-serif';
const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const at = (map, x, y) => (x >= 0 && y >= 0 && x < map.w && y < map.h ? y * map.w + x : -1);
const floorDeco = (map, x, y) => { const i = at(map, x, y); if (i < 0) return -1; if (map.tiles[i] !== TILE.WALL) return map.deco[i]; const d = map.deco[i]; return d === DECO.SHOPSHELF || d === DECO.GACHA || d === DECO.COUNTER ? under(map, x, y) : -1; };
/** 置き物の下の床（棚・カウンターは店の中・機械は通り） */
function under(map, x, y) {
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const i = at(map, x + dx, y + dy); if (i >= 0 && map.tiles[i] !== TILE.WALL) return map.deco[i]; }
  return map.deco[at(map, x, y)] === DECO.GACHA ? DECO.ARCADE : DECO.SHOPIN;
}
export { floorDeco };

const grids = new WeakMap();
/** マス → 店の番号＋1（中と、まわりの壁。あいだの壁は、左の店のもの） */
function shopGrid(map) {
  let G = grids.get(map);
  if (G) return G;
  G = new Int16Array(map.w * map.h);
  (map.district?.shops ?? []).forEach((s, k) => { for (let y = s.y - 1; y <= s.y + s.h; y++) for (let x = s.x - 1; x <= s.x + s.w; x++) { const i = at(map, x, y); if (i >= 0 && (!G[i] || (x >= s.x && x < s.x + s.w))) G[i] = k + 1; } });
  grids.set(map, G);
  return G;
}
export function shopAt(map, x, y) {
  const i = at(map, x, y), k = i < 0 ? 0 : shopGrid(map)[i];
  return k ? map.district.shops[k - 1] : null;
}

const cache = gpuCache(new Map());
const whole = (c) => { c.whole = true; return c; };
/** 1 マスぶんの絵 */
function one(key, paint) {
  let c = cache.get(key);
  if (c) return c;
  c = whole(canvasOf(T * SC, H * SC));
  const g = c.getContext('2d');
  g.scale(SC, SC);
  paint(g);
  cache.set(key, c);
  return c;
}
/** n マスぶんを 1 枚に描いて、マスごとに切った絵の並び */
function many(key, n, paint) {
  let list = cache.get(key);
  if (list) return list;
  const big = canvasOf(n * T * SC, H * SC), g = big.getContext('2d');
  g.scale(SC, SC);
  paint(g, n * T);
  list = [];
  for (let k = 0; k < n; k++) { const c = whole(canvasOf(T * SC, H * SC)); c.getContext('2d').drawImage(big, -k * T * SC, 0); list.push(c); }
  cache.set(key, list);
  return list;
}

// ---------------- 部品 ----------------
/** 2 階の壁：タイル・漆喰・板張りの 3 通り */
function upperWall(g, W, S, v) {
  box(g, S.wall, 0, 0, W, SIGN);
  if (v === 0) for (let y = 0; y < SIGN; y += 7) for (let x = -((y / 7) % 2) * 7; x < W; x += 14) { box(g, 'rgba(60,30,60,0.13)', x, y, 14, 1); box(g, 'rgba(60,30,60,0.1)', x, y, 1, 7); if (hash(x, y, 81) < 0.12) box(g, 'rgba(255,255,255,0.16)', x + 1, y + 1, 13, 6); }
  else if (v === 1) { grain(g, W, SIGN, Math.round(W * 0.9), 83, 0.2, 0.06); for (let x = 0; x < W; x += T) { box(g, 'rgba(255,255,255,0.22)', x + 2, 8, 1.2, 70); box(g, 'rgba(60,30,60,0.16)', x + 60, 8, 1.2, 70); } }
  else for (let y = 0; y < SIGN; y += 9) { box(g, 'rgba(50,24,50,0.2)', 0, y, W, 1.2); box(g, 'rgba(255,255,255,0.16)', 0, y + 1.2, W, 1); }
  fade(g, 0, 0, W, 26, 'rgba(30,14,40,0.4)', 'rgba(30,14,40,0)');   // 屋根のかげ
  box(g, S.trim, 0, 0, W, 5); box(g, 'rgba(255,255,255,0.28)', 0, 5, W, 1.2);
}
/** 2 階の窓 1 つ。lit：灯っている（中に品の影） */
function upperWindow(g, x, S, kind, k, lit) {
  const y = 20, w = 38, h = 48, x0 = x + 13;
  box(g, 'rgba(40,16,46,0.3)', x0 - 2, y + 2, w + 7, h + 5);
  box(g, S.trim, x0 - 3, y - 3, w + 6, h + 6); box(g, 'rgba(255,255,255,0.3)', x0 - 3, y - 3, w + 6, 1.4);
  const gr = g.createLinearGradient(0, y, 0, y + h);
  if (lit) { gr.addColorStop(0, '#fff0c4'); gr.addColorStop(1, '#ffbe7c'); } else { gr.addColorStop(0, '#5b557e'); gr.addColorStop(1, '#3b3558'); }
  g.fillStyle = gr; g.fillRect(x0, y, w, h);
  if (lit) {
    g.save(); g.globalAlpha = 0.42; drawWare(g, kind, x0 + w / 2, y + h - 1, 24, k); g.restore();
    for (const [cx, d] of [[x0, 1], [x0 + w, -1]]) { g.fillStyle = 'rgba(255,244,238,0.9)'; g.beginPath(); g.moveTo(cx, y); g.lineTo(cx + d * 14, y); g.quadraticCurveTo(cx + d * 10, y + 22, cx + d * 2, y + 36); g.lineTo(cx, y + h); g.closePath(); g.fill(); box(g, 'rgba(220,120,150,0.55)', d > 0 ? cx : cx - 6, y + 32, 6, 2.4); }
  } else { g.fillStyle = 'rgba(214,220,255,0.18)'; g.beginPath(); g.moveTo(x0 + 6, y); g.lineTo(x0 + 16, y); g.lineTo(x0 + 4, y + h); g.lineTo(x0, y + h); g.lineTo(x0, y + 22); g.closePath(); g.fill(); }
  box(g, S.trim, x0 + w / 2 - 1, y, 2, h); box(g, S.trim, x0, y + 16, w, 1.8);
  box(g, '#efe4e0', x0 - 5, y + h + 2, w + 10, 3.4); box(g, 'rgba(50,20,50,0.35)', x0 - 5, y + h + 5.4, w + 10, 1.6);
  if (hash(k, 3, 86) < 0.55) for (let i = 0; i < 7; i++) { const fx = x0 + 1 + i * 6; g.fillStyle = '#5d8c52'; g.beginPath(); g.arc(fx, y + h - 0.5, 3.4, 0, 7); g.fill(); g.fillStyle = ['#ff7fae', '#fff0f4', '#ffb0c8'][(i + k) % 3]; g.beginPath(); g.arc(fx + 1, y + h - 3, 2, 0, 7); g.fill(); }
}
/** 看板：店 1 軒ぶんの幅に、名前と、両わきの品の絵 */
function signBoard(g, W, S, kind, text = true) {
  box(g, S.wall, 0, SIGN, W, BELT - SIGN);
  box(g, 'rgba(30,10,40,0.4)', 3, SIGN + 4, W - 4, BELT - SIGN - 2);
  box(g, S.sign, 2, SIGN + 1, W - 4, BELT - SIGN - 5);
  const gr = g.createLinearGradient(0, SIGN, 0, BELT); gr.addColorStop(0, 'rgba(255,255,255,0.26)'); gr.addColorStop(0.5, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(30,0,30,0.28)');
  g.fillStyle = gr; g.fillRect(2, SIGN + 1, W - 4, BELT - SIGN - 5);
  g.strokeStyle = S.ink; g.globalAlpha = 0.75; g.lineWidth = 1.4; g.strokeRect(6, SIGN + 5, W - 12, BELT - SIGN - 13); g.globalAlpha = 1;
  const cy = SIGN + 18.5;
  if (!text) { g.fillStyle = S.ink; g.beginPath(); g.arc(W / 2, cy, 12, 0, 7); g.fill(); drawWare(g, kind, W / 2, cy + 9, 18, 1); return; }
  g.font = `bold 25px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const tw = g.measureText(S.name).width, sp = Math.min(16, (W - 100 - tw) / Math.max(1, S.name.length));
  const chars = [...S.name], full = tw + sp * (chars.length - 1);
  let x = W / 2 - full / 2;
  for (const ch of chars) { const w = g.measureText(ch).width; g.fillStyle = 'rgba(40,0,30,0.5)'; g.fillText(ch, x + w / 2 + 1.2, cy + 2); g.fillStyle = S.ink; g.fillText(ch, x + w / 2, cy + 0.6); x += w + sp; }
  for (const d of [-1, 1]) { const ix = W / 2 + d * (full / 2 + 24); g.fillStyle = 'rgba(255,250,240,0.92)'; g.beginPath(); g.arc(ix, cy, 12.5, 0, 7); g.fill(); drawWare(g, kind, ix, cy + 9.5, 19, d + 2); }
}
/** 飾り窓 1 マス */
function showWindow(g, x, S, kind, k) {
  const y = BELT + 8, h = SILL - y;
  box(g, S.trim, x, BELT, T, H - BELT);
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#fff3d0'); gr.addColorStop(0.55, '#ffdca4'); gr.addColorStop(1, '#e6a878');
  g.fillStyle = gr; g.fillRect(x + 4, y, T - 8, h);
  box(g, 'rgba(120,50,60,0.16)', x + 4, y, 5, h); box(g, 'rgba(120,50,60,0.1)', x + T - 9, y, 5, h);
  for (const lx of [x + 20, x + 44]) { const l = g.createRadialGradient(lx, y + 2, 1, lx, y + 2, 22); l.addColorStop(0, 'rgba(255,255,240,0.95)'); l.addColorStop(1, 'rgba(255,240,200,0)'); g.fillStyle = l; g.fillRect(x + 4, y, T - 8, 26); }
  box(g, '#c9966a', x + 4, y + 36, T - 8, 3); box(g, 'rgba(255,255,255,0.55)', x + 4, y + 36, T - 8, 1); box(g, 'rgba(90,30,40,0.3)', x + 4, y + 39, T - 8, 3);
  for (let i = 0; i < 3; i++) drawWare(g, kind, x + 14 + i * 18, y + 36, 21 + 3 * hash(k, i, 87), k + i * 3);
  for (let i = 0; i < 2; i++) drawWare(g, kind, x + 20 + i * 25, y + h - 1, 29, k + 5 + i * 2);
  g.fillStyle = 'rgba(255,255,255,0.2)'; g.beginPath(); g.moveTo(x + 8, y); g.lineTo(x + 22, y); g.lineTo(x + 10, y + h); g.lineTo(x + 4, y + h); g.lineTo(x + 4, y + 26); g.closePath(); g.fill();
  box(g, 'rgba(255,255,255,0.35)', x, BELT + 5, T, 1.2); box(g, 'rgba(255,255,255,0.16)', x + 1, y, 1.2, h);
  // 腰壁：タイル
  box(g, S.trim, x, SILL, T, H - SILL); box(g, '#efe2dc', x, SILL - 2, T, 3.4);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) { box(g, 'rgba(255,240,240,0.16)', x + 2 + c * 15.6, SILL + 4 + r * 11, 13.6, 9); box(g, 'rgba(255,255,255,0.2)', x + 2 + c * 15.6, SILL + 4 + r * 11, 13.6, 1); }
}
/** シャッター：n マスぶんの面に、大きな絵 1 つ */
function shutter(g, x, w, S, kind, v) {
  box(g, S.trim, x, BELT, w, H - BELT);
  const y = BELT + 10, h = H - 6 - y, tone = ['#b9b2c6', '#c8b6bc', '#a9b6bc'][v % 3];
  box(g, '#6a6478', x + 4, BELT + 3, w - 8, 8); box(g, 'rgba(255,255,255,0.3)', x + 4, BELT + 3, w - 8, 1.4);   // 巻き取りの箱
  box(g, tone, x + 6, y, w - 12, h);
  g.save(); g.beginPath(); g.rect(x + 6, y, w - 12, h); g.clip();
  const cx = x + w / 2, cy = y + h * 0.52, R = Math.min(w * 0.3, 42);
  g.globalAlpha = 0.75;
  g.fillStyle = S.sign; g.beginPath(); g.arc(cx, cy, R, 0, 7); g.fill();
  g.fillStyle = S.ink; g.beginPath(); g.arc(cx, cy, R * 0.86, 0, 7); g.fill();
  drawWare(g, kind, cx, cy + R * 0.6, R * 1.24, v + 1);
  for (const d of [-1, 1]) if (w > 150) { g.fillStyle = S.sign; heart(g, cx + d * R * 1.5, cy + 2, 7); g.globalAlpha = 0.4; g.fillRect(cx + d * R * 1.9 - 12, cy - 1, 24, 2.4); g.globalAlpha = 0.75; }
  g.restore();
  for (let r = 0; r < h; r += 5) { box(g, 'rgba(30,16,46,0.3)', x + 6, y + r + 3.6, w - 12, 1.4); box(g, 'rgba(255,255,255,0.26)', x + 6, y + r, w - 12, 1); }
  fade(g, x + 6, y, w - 12, 16, 'rgba(30,10,40,0.5)', 'rgba(30,10,40,0)');
  box(g, '#7c7688', x + 6, H - 13, w - 12, 5); box(g, 'rgba(255,255,255,0.4)', x + 6, H - 13, w - 12, 1); box(g, '#3a3448', cx - 5, H - 12, 10, 3);
  if (v % 2) { const px = x + w - 30, py = y + 26; box(g, 'rgba(30,10,40,0.25)', px + 1.5, py + 1.5, 15, 19); box(g, '#fff6e6', px, py, 15, 19); for (let r = 0; r < 4; r++) box(g, 'rgba(170,60,90,0.75)', px + 3, py + 4 + r * 3.6, 9 - (r % 2) * 3, 1.4); }
  box(g, '#4a4456', x, H - 6, w, 6);
}
const footShade = (g, W) => { fade(g, 0, H - 20, W, 20, 'rgba(20,6,30,0)', 'rgba(20,6,30,0.42)'); fade(g, 0, BELT - 3, W, 26, 'rgba(24,6,34,0.52)', 'rgba(24,6,34,0)'); };

/** 店 1 軒の正面（n マス）。open：開いている店・doors：口の列（その列は、上だけ使う）・gap：路地の左の列（無ければ -1。両わきに、閉まった小さな店） */
function paintFront(g, W, n, kind, open, doors, v, gap = -1) {
  const S = shopOfKind(kind);
  upperWall(g, W, S, v % 3);
  for (let u = 0; u < n; u++) upperWindow(g, u * T, S, kind, u * 3 + v, open ? hash(u, v, 88) < 0.75 : hash(u, v, 88) < 0.25);
  if (open) for (let u = 0; u < n; u++) showWindow(g, u * T, S, kind, u * 4 + v);
  else if (gap < 0) { const m = n > 5 ? 2 : 1, w = W / m; for (let k = 0; k < m; k++) shutter(g, k * w, w, S, kind, v + k); }
  if (gap >= 0) {
    for (const [a, b] of [[0, gap], [gap + 2, n]]) if (b > a) { shutter(g, a * T, (b - a) * T, S, kind, v + a); footShade(g, W); g.save(); g.translate(a * T, 0); signBoard(g, (b - a) * T, S, kind, b - a > 2); g.restore(); }
    return;
  }
  footShade(g, W);
  signBoard(g, W, S, kind);
  for (const u of doors) { box(g, S.trim, u * T, BELT - 2, T, 6); box(g, 'rgba(255,230,180,0.5)', u * T, BELT + 3, T, 1.4); }   // 口の上のふち
}
/** 店と店のあいだの柱：石の柱に、鉢と貼り紙 */
const pier = (tone, v) => one(`arcPier:${tone}:${v}`, (g) => {
  const base = ['#a99ab0', '#b3a08e', '#93a0ae'][tone % 3];
  box(g, base, 0, 0, T, H); grain(g, T, H, 130, 91 + v, 0.16, 0.12);
  for (let r = 0; r < 9; r++) { const y = r * 27; box(g, 'rgba(40,20,50,0.4)', 0, y + 25.6, T, 1.4); box(g, 'rgba(255,255,255,0.24)', 0, y, T, 1.2); box(g, 'rgba(40,20,50,0.28)', r % 2 ? 20 : 43, y, 1.2, 26); }
  box(g, 'rgba(255,255,255,0.14)', 6, 0, 4, H); box(g, 'rgba(30,10,40,0.2)', T - 9, 0, 9, H);
  fade(g, 0, 0, T, 30, 'rgba(30,14,40,0.45)', 'rgba(30,14,40,0)');
  if (v < 4) {   // 貼り紙
    const S = shopOfKind(['cake', 'record', 'dress', 'toy'][v % 4]);
    box(g, 'rgba(30,10,40,0.35)', 15, 141, 36, 50); box(g, '#fff4e8', 13, 138, 36, 50); box(g, S.sign, 15.4, 140.4, 31, 22); drawWare(g, ['cake', 'record', 'dress', 'toy'][v % 4], 31, 161, 18, v);
    for (let r = 0; r < 4; r++) box(g, r ? 'rgba(90,40,80,0.45)' : S.sign, 18, 167 + r * 4.6, 26 - r * 4, 2);
  }
  box(g, '#5a5068', 0, 214, T, 22); box(g, 'rgba(255,255,255,0.3)', 0, 214, T, 1.6); footShade(g, T);
});

/** 裏道の壁：配管・計器・小さな窓・換気の羽根 */
const back = (v) => one(`arcBack:${v}`, (g) => {
  box(g, ['#6b6076', '#74645f', '#5d6474'][v % 3], 0, 0, T, H); grain(g, T, H, 220, 93 + v, 0.1, 0.16);
  for (let y = 0; y < 118; y += 8) box(g, 'rgba(24,12,34,0.2)', 0, y, T, 1.2);
  for (let y = 118; y < H; y += 9) for (let x = -((y / 9) % 2) * 9; x < T; x += 18) { box(g, 'rgba(24,12,34,0.34)', x, y, 18, 1.2); box(g, 'rgba(24,12,34,0.26)', x, y, 1.2, 9); }
  box(g, '#48405a', 0, 112, T, 6); box(g, 'rgba(255,255,255,0.16)', 0, 112, T, 1.2);
  const pipe = (x, w, c) => { box(g, 'rgba(14,6,22,0.4)', x + w, 0, 3, H); box(g, c, x, 0, w, H); box(g, 'rgba(255,255,255,0.28)', x + 1, 0, 1.4, H); for (const y of [38, 126, 200]) box(g, '#3a3346', x - 1.5, y, w + 3, 4); };
  if (v % 4 !== 2) pipe(v % 2 ? 52 : 6, 6, '#8b8298');
  if (v % 4 === 0) { box(g, 'rgba(14,6,22,0.45)', 22, 34, 32, 36); box(g, '#2c2540', 20, 30, 32, 36); const l = g.createLinearGradient(0, 30, 0, 66); l.addColorStop(0, '#ffdf9e'); l.addColorStop(1, '#e8945c'); g.fillStyle = l; g.fillRect(22.5, 32.5, 27, 31); for (let k = 0; k < 4; k++) box(g, '#2c2540', 24 + k * 7, 32, 1.4, 32); box(g, '#9a90a8', 18, 66, 36, 3); }
  else if (v % 4 === 1) { box(g, 'rgba(14,6,22,0.4)', 9, 140, 34, 30); box(g, '#9aa0ae', 6, 136, 34, 30); box(g, 'rgba(255,255,255,0.35)', 6, 136, 34, 1.6); g.fillStyle = '#4a4e5e'; g.beginPath(); g.arc(19, 151, 11, 0, 7); g.fill(); g.strokeStyle = '#7d8292'; g.lineWidth = 1.2; for (let k = 0; k < 6; k++) { const a = k * 1.047; g.beginPath(); g.moveTo(19, 151); g.lineTo(19 + Math.cos(a) * 10, 151 + Math.sin(a) * 10); g.stroke(); } for (let k = 0; k < 4; k++) box(g, '#6a6f80', 33, 142 + k * 5, 5, 1.6); }
  else if (v % 4 === 2) { box(g, 'rgba(14,6,22,0.4)', 14, 152, 20, 26); box(g, '#a7a2b4', 12, 149, 20, 26); g.fillStyle = '#efeaf2'; g.beginPath(); g.arc(22, 158, 6, 0, 7); g.fill(); box(g, '#c04a5a', 21.4, 153.6, 1.2, 5); box(g, '#5a5468', 14, 168, 16, 1.6); g.strokeStyle = '#2f2840'; g.lineWidth = 2; g.beginPath(); g.moveTo(22, 175); g.lineTo(22, 206); g.lineTo(T, 206); g.stroke(); box(g, '#ffd0de', 40, 146, 15, 20); box(g, '#c2456f', 42, 148, 11, 9); }
  else { box(g, '#443c56', 18, 40, 30, 24); for (let k = 0; k < 5; k++) { box(g, '#877e98', 20, 42.5 + k * 4.4, 26, 2.4); } }
  fade(g, 0, H - 46, T, 46, 'rgba(18,6,28,0)', 'rgba(18,6,28,0.5)'); fade(g, 0, 0, T, 24, 'rgba(18,6,28,0.4)', 'rgba(18,6,28,0)');
});

/** 店の中の壁：品の棚・額・姿見 */
const inner = (kind, v, post) => one(`arcIn:${kind}:${v}:${post ? 1 : 0}`, (g) => {
  const S = shopOfKind(kind);
  box(g, S.paper, 0, 0, T, H);
  for (let y = 26; y < 200; y += 17) for (let x = ((y / 17) % 2 ? 8 : 24); x < T + 8; x += 32) { g.fillStyle = 'rgba(200,90,130,0.13)'; heart(g, x, y, 4); }
  const up = g.createLinearGradient(0, 0, 0, 74); up.addColorStop(0, 'rgba(60,26,60,0.6)'); up.addColorStop(1, 'rgba(60,26,60,0)'); g.fillStyle = up; g.fillRect(0, 0, T, 74);
  box(g, S.trim, 0, 0, T, 9); box(g, '#f4e6da', 0, 60, T, 5); box(g, 'rgba(70,30,60,0.3)', 0, 65, T, 2);
  if (v === 0) {   // 棚 4 段
    box(g, 'rgba(60,20,50,0.32)', 3, 76, T, 158); box(g, S.trim, 1, 72, 62, 162); box(g, '#ffe6bc', 4, 75, 56, 150);
    for (let r = 0; r < 4; r++) { const y = 110 + r * 37; fade(g, 4, y - 35, 56, 12, 'rgba(120,50,50,0.34)', 'rgba(120,50,50,0)'); box(g, '#b07a52', 4, y, 56, 3.6); box(g, 'rgba(255,240,210,0.6)', 4, y, 56, 1); for (let c = 0; c < 3; c++) drawWare(g, kind, 14 + c * 18, y, 25, r * 5 + c * 2); }
    box(g, S.trim, 1, 225, 62, 11); box(g, 'rgba(255,255,255,0.2)', 1, 72, 62, 1.4); box(g, S.trim, 1, 72, 3, 162);
  } else {
    box(g, S.trim, 0, 192, T, 44); box(g, '#f4e6da', 0, 189, T, 4); for (let k = 0; k < 4; k++) { box(g, 'rgba(255,255,255,0.13)', 3 + k * 15.6, 198, 12.6, 32); box(g, 'rgba(0,0,0,0.2)', 3 + k * 15.6, 228, 12.6, 2); }
    if (v === 1) { box(g, 'rgba(60,20,50,0.3)', 13, 92, 42, 58); box(g, '#caa04a', 10, 88, 42, 58); box(g, '#fff8ee', 13, 91, 36, 52); g.fillStyle = S.sign; g.beginPath(); g.arc(31, 115, 15, 0, 7); g.fill(); drawWare(g, kind, 31, 125, 21, 3); box(g, S.sign, 20, 134, 22, 2.4); }
    else { for (let r = 0; r < 2; r++) { const y = 122 + r * 44; box(g, 'rgba(60,20,50,0.28)', 7, y + 3, 54, 4); box(g, '#b07a52', 5, y, 54, 4); box(g, 'rgba(255,240,210,0.6)', 5, y, 54, 1); for (let c = 0; c < 2; c++) drawWare(g, kind, 19 + c * 26, y, 29, r * 3 + c + 1); } }
  }
  if (post) { box(g, S.trim, 0, 0, 6, H); box(g, 'rgba(255,255,255,0.22)', 0, 0, 1.4, H); }
  fade(g, 0, H - 24, T, 24, 'rgba(30,8,30,0)', 'rgba(30,8,30,0.4)');
});

/** 大通りの北の突きあたり（6 マス）：色硝子の大窓と時計。足もとは、花の植わった石の台（通れない） */
const END_N = 6;
const endWall = () => many('arcEnd', END_N, (g, W) => {
  box(g, '#8f7f9c', 0, 0, W, H); grain(g, W, H, 700, 97, 0.14, 0.12);
  for (let y = 0; y < H; y += 24) { box(g, 'rgba(40,20,54,0.32)', 0, y, W, 1.4); for (let x = (y / 24) % 2 ? 0 : 24; x < W; x += 48) box(g, 'rgba(40,20,54,0.24)', x, y, 1.2, 24); }
  const cx = W / 2, cy = 116, R = 100;
  g.fillStyle = '#4c3a62'; g.beginPath(); g.arc(cx, cy, R + 8, Math.PI, 0); g.lineTo(cx + R + 8, 196); g.lineTo(cx - R - 8, 196); g.closePath(); g.fill();
  g.save(); g.beginPath(); g.arc(cx, cy, R, Math.PI, 0); g.lineTo(cx + R, 190); g.lineTo(cx - R, 190); g.closePath(); g.clip();
  const cols = ['#ff9cc4', '#ffd58c', '#c6a2ff', '#8fd6de', '#ffb48e', '#ff7fae'];
  for (let k = 0; k < 14; k++) { const a0 = Math.PI + (k * Math.PI) / 14, a1 = Math.PI + ((k + 1) * Math.PI) / 14; g.fillStyle = cols[k % 6]; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, a0, a1); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,0.34)'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R * 0.62, a0, a1); g.closePath(); g.fill(); }
  for (let k = 0; k < 8; k++) { box(g, cols[(k * 2 + 1) % 6], cx - R + k * 25, cy, 25, 74); box(g, 'rgba(255,255,255,0.3)', cx - R + k * 25 + 4, cy + 8, 17, 58); g.fillStyle = 'rgba(255,90,150,0.75)'; heart(g, cx - R + k * 25 + 12.5, cy + 36, 7); }
  g.strokeStyle = '#4c3a62'; g.lineWidth = 3; for (let k = 0; k <= 14; k++) { const a = Math.PI + (k * Math.PI) / 14; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); g.stroke(); }
  for (let k = 0; k <= 8; k++) { g.beginPath(); g.moveTo(cx - R + k * 25, cy); g.lineTo(cx - R + k * 25, 190); g.stroke(); }
  g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.stroke(); g.beginPath(); g.arc(cx, cy, R * 0.62, Math.PI, 0); g.stroke();
  g.restore();
  g.fillStyle = '#d8b25e'; g.beginPath(); g.arc(cx, cy - 6, 34, 0, 7); g.fill(); g.fillStyle = '#fffaf0'; g.beginPath(); g.arc(cx, cy - 6, 29, 0, 7); g.fill();
  for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 6; box(g, '#8a3a5a', cx + Math.cos(a) * 24 - 1.2, cy - 6 + Math.sin(a) * 24 - 1.2, 2.4, 2.4); }
  g.strokeStyle = '#5a2440'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx, cy - 6); g.lineTo(cx + 12, cy - 16); g.moveTo(cx, cy - 6); g.lineTo(cx - 5, cy - 26); g.stroke(); g.fillStyle = '#ff5f92'; heart(g, cx, cy - 6, 4);
  for (const d of [-1, 1]) { const x = cx + d * 152; box(g, '#b9a8c4', x - 14, 10, 28, 184); box(g, 'rgba(255,255,255,0.3)', x - 14, 10, 4, 184); box(g, 'rgba(40,16,54,0.3)', x + 6, 10, 8, 184); box(g, '#d8b25e', x - 17, 22, 34, 6); }
  // 花の台
  box(g, '#6c5a80', 0, 196, W, 40); box(g, '#c8b8d0', 0, 194, W, 5); for (let x = 0; x < W; x += 32) { box(g, 'rgba(40,16,54,0.3)', x, 199, 1.4, 37); box(g, 'rgba(255,255,255,0.14)', x + 2, 201, 28, 1.2); }
  for (let k = 0; k < 64; k++) { const x = k * 6.1, h = hash(k, 5, 98); g.fillStyle = '#4f8450'; g.beginPath(); g.arc(x, 194 - 3 * h, 5.4, 0, 7); g.fill(); } for (let k = 0; k < 52; k++) { const h = hash(k, 6, 98); g.fillStyle = ['#ff7fae', '#fff0f4', '#ffd36b', '#c9a0ff'][k % 4]; g.beginPath(); g.arc(k * 7.5 + 2, 191 - 6 * h, 2.8, 0, 7); g.fill(); }
  footShade(g, W);
});

const bigV = (s) => (s.x * 7 + s.y * 3) % 6, tone = (s) => (s ? s.x + s.y : 0) % 3;
/**
 * 壁 1 マスの面の絵。side：0 南（正面）・-1 西・1 東
 */
export function arcadeFace(map, x, y, side = 0) {
  const fx = Math.max(0, Math.min(map.w - 1, x)), fy = Math.max(0, Math.min(map.h - 1, y));
  const d = floorDeco(map, fx + side, fy + (side ? 0 : 1)), s = shopAt(map, fx, fy), A = map.district?.arcade;
  if (d === DECO.SHOPIN) { const q = shopAt(map, fx + side, fy + (side ? 0 : 1)) ?? s; return inner(q?.kind ?? 'book', side ? 1 + ((fy & 1)) : hash(fx, fy, 101) < 0.62 ? 0 : 1 + (fx & 1), !side && fx % 3 === 0); }
  if (d === DECO.ROAD || d < 0 && !side && fy !== 1) return back(Math.floor(hash(fx, fy, 102) * 12));
  if (!side) {
    if (fy === 1 && A && fx >= A.ax0 && fx <= A.ax1) return endWall()[Math.min(END_N - 1, fx - A.ax0)];
    if (s && s.y + s.h === fy && fx >= s.x && fx < s.x + s.w) return frontOf(s)[fx - s.x];
    return pier(tone(s), Math.floor(hash(fx, fy, 103) * 7));
  }
  // 大通り・通りのはしに面した横：看板と飾り窓を 1 マスずつ
  if (!s || (fy - s.y + 1) % (s.h + 1) === 0) return pier(tone(s), Math.floor(hash(fx, fy, 104) * 7));
  return one(`arcSide:${s.kind}:${s.open ? 1 : 0}:${fy & 1}`, (g) => { const S = shopOfKind(s.kind); upperWall(g, T, S, 1); upperWindow(g, 0, S, s.kind, fy & 1, s.open); if (s.open) showWindow(g, 0, S, s.kind, 3 + (fy & 1)); else shutter(g, 0, T, S, s.kind, fy & 1); footShade(g, T); signBoard(g, T, S, s.kind, false); });
}
/** 店の正面の絵の並び（口の上の壁にも使う。ui/arcade/roof.js） */
export function frontOf(s) {
  const doors = s.doors.filter((q) => q.side === 'front').map((q) => q.x - s.x), v = bigV(s);
  const gap = s.gap ? s.gapX - s.x : -1;
  return many(`arcFr:${s.kind}:${s.w}:${s.open ? doors.join('.') : `x${gap}`}:${v}`, s.w, (g, W) => paintFront(g, W, s.w, s.kind, s.open, doors, v, gap));
}
/** 店の中から見た、口の上の壁 */
export const innerOf = (s, x) => inner(s.kind, 1 + (x & 1), false);
