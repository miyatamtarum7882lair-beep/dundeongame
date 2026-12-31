// File: src/ui/east/woods.js
// 竹林の小道・縁日の参道（2026-12-31）：壁のマスが、林・庵・社のどれかを、地図ごとに 1 回だけ調べて覚える
//   壁はどれも、これまでの建物と同じ「飾りの無い壁」（見通し・溶け方はそのまま）。絵だけを、ここの答えで描き分ける
import { TILE } from '../../dungeon/tiles.js';

export const WOODS = new Set(['bamboo', 'festival']);
const plans = new WeakMap();
/** { hutAt(x, y)：その壁マスの庵・shrineAt(x, y)：社か・roomOf(x, y)：庵の中のマスか・huts・shrine・stalls・stallAt(x, y) } */
export function woodsPlan(map) {
  let P = plans.get(map);
  if (P) return P;
  const D = map.district ?? {}, huts = D.bamboo?.huts ?? [], F = D.festival ?? null, shrine = F?.shrine ?? null, stalls = F?.stalls ?? [];
  const inBox = (q, x, y, m = 0) => x >= q.x + m && y >= q.y + m && x < q.x + q.w - m && y < q.y + q.h - m;
  P = {
    huts, shrine, stalls, F,
    hutAt: (x, y) => huts.find((q) => inBox(q, x, y)) ?? null,
    roomOf: (x, y) => huts.find((q) => inBox(q, x, y, 1)) ?? null,
    shrineAt: (x, y) => Boolean(shrine && inBox(shrine, x, y)),
    stallAt: (x, y) => stalls.find((q) => inBox(q, x, y)) ?? null
  };
  plans.set(map, P);
  return P;
}
/** 林の壁か（地図の外も林） */
export function groveAt(map, x, y) {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return true;
  const i = y * map.w + x;
  if (map.tiles[i] !== TILE.WALL || map.deco[i]) return false;
  const P = woodsPlan(map);
  return !P.hutAt(x, y) && !P.shrineAt(x, y);
}
/** マスの見え方：0 まだ・0.5 前に見た・1 見えている（地図の外は、ふちのマス） */
export const seenK = (map, x, y) => { const i = Math.max(0, Math.min(map.h - 1, y)) * map.w + Math.max(0, Math.min(map.w - 1, x)); return map.explored[i] ? (map.visible[i] ? 1 : 0.5) : 0; };
