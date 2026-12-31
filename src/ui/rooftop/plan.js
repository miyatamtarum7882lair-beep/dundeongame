// File: src/ui/rooftop/plan.js
// 屋上のネオン（2026-12-31）：地図から、谷のまわりの形を 1 回だけ調べて覚える（谷の絵 valley.js・ふちの塀 edge.js・床 floor.js で使う）
//   open 谷か渡り板（下に通りが見える所）・solid 屋上（置き物の立つマスも）／far 奥のビルの、こちらを向いた壁・west／east 左右のビルの壁
import { TILE, DECO } from '../../dungeon/tiles.js';
import { hash } from '../cellHash.js';

export const DEPTH = 330;   // 谷の深さ（見た目だけ）
/** ネオンの色：桃・水色・紫・金。屋上ごとに 1 色 */
export const NEON = [
  { c: '#ff79c6', rgb: '255,121,198', f: [1, 0.47, 0.78] },
  { c: '#6fd6ff', rgb: '111,214,255', f: [0.44, 0.84, 1] },
  { c: '#b48aff', rgb: '180,138,255', f: [0.7, 0.54, 1] },
  { c: '#ffcf7a', rgb: '255,207,122', f: [1, 0.81, 0.48] }
];
const plans = new WeakMap();
export function roofPlan(map) {
  let p = plans.get(map);
  if (p) return p;
  const { w, h } = map, R = map.district?.rooftop ?? { roofs: [], planks: [], avenue: [0, 0] };
  const inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const gap = (x, y) => !inside(x, y) || (map.tiles[y * w + x] === TILE.WALL && map.deco[y * w + x] === DECO.ROOFGAP);
  const board = new Map();
  for (const q of R.planks) for (let y = q.y; y < q.y + q.h; y++) for (let x = q.x; x < q.x + q.w; x++) board.set(y * w + x, q);
  const plankAt = (x, y) => (inside(x, y) ? board.get(y * w + x) ?? null : null);
  const open = (x, y) => gap(x, y) || Boolean(plankAt(x, y));
  const solid = (x, y) => !open(x, y);
  const roofAt = (x, y) => R.roofs.find((r) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h) ?? null;
  const far = [], sides = [];
  for (let y = 0; y <= h; y++) for (let x = 0; x < w; x++) if (open(x, y) && solid(x, y - 1)) { const x0 = x, r = roofAt(x, y - 1); while (x + 1 < w && open(x + 1, y) && solid(x + 1, y - 1) && roofAt(x + 1, y - 1) === r) x++; far.push({ y, x0, x1: x + 1, r }); }
  for (const [d, dir] of [[-1, 'west'], [1, 'east']]) for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (open(x, y) && solid(x + d, y)) { const y0 = y, r = roofAt(x + d, y); while (y + 1 < h && open(x, y + 1) && solid(x + d, y + 1) && roofAt(x + d, y + 1) === r) y++; sides.push({ x: d < 0 ? x : x + 1, y0, y1: y + 1, dir, r }); }
  for (const o of far) { const n = o.x1 - o.x0; if (o.r && n >= 5 && o.y < h && hash(o.x0, o.y, 957) < 0.62) o.sign = { x: o.x0 + 1 + Math.floor(hash(o.y, o.x0, 958) * (n - 4)), v: Math.floor(hash(o.x1, o.y, 959) * 5) }; }   // 壁の大きなネオン看板
  // 地図の外の、低いビル（屋上より低い。上の面が見える）
  const boxes = [];
  for (let by = -17; by < h + 6; by += 7) for (let bx = -20; bx < w + 20; bx += 9) {
    const k = hash(bx, by, 951), bw = 5 + Math.floor(hash(bx, by, 952) * 3), bh = 4 + Math.floor(hash(bx, by, 953) * 2), x0 = bx + Math.floor(hash(bx, by, 954) * 2), y0 = by + Math.floor(hash(bx, by, 955) * 2);
    if (x0 + bw > -1 && x0 < w + 1 && y0 + bh > -1 && y0 < h + 1) continue;
    boxes.push({ x0, y0, x1: x0 + bw, y1: y0 + bh, top: -44 - Math.floor(k * 4) * 46, style: Math.floor(hash(by, bx, 956) * 5), n: Math.floor(k * 97) });
  }
  p = { R, gap, open, solid, plankAt, roofAt, far, sides, boxes, tone: (r) => NEON[(r?.tone ?? 0) % NEON.length], order: null };
  p.order = [...far.map((o) => ({ k: o.y, t: 0, o })), ...sides.map((o) => ({ k: o.y0 + 0.01, t: 1, o })), ...boxes.map((o) => ({ k: o.y1, t: 2, o }))].sort((a, b) => a.k - b.k);
  plans.set(map, p);
  return p;
}
