// File: src/ui/dungeon3d.js
// ステージ 1（桃色の地下迷宮）と拠点を、立体的に描く（2026-12-02）。
//   壁：上面（天板）を RISE だけ持ち上げ、手前の面（レンガの壁面）を見せる。奥の行のキャラは、壁の後ろに隠れる
//     （キャラが壁のすぐ後ろにいるときは、その壁を半透明にして、見失わないようにする）
//   床：面取りした敷石。石ごとの濃淡・すき間・欠け
//   燭台：手前の面に、ところどころ桃色の炎。床に、ゆらめく光だまり
//   部屋の飾り：湯船（一段低い水面と縁石）・本棚（背の高い棚）・鉄格子（床から立つ）・回廊の手すり（石の欄干）・上がる階段・下り階段（出口）
//   重い絵は、マスごとの決まった模様を何通りか 1 度だけ作って、使い回す
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { canvasOf } from './drawKit.js';
import { TILE, DECO } from '../dungeon/tiles.js';

export const RISE = 76;   // 壁の高さ（上面を持ち上げる量・手前の面の高さ。ワールドの量。傾きで画面では約 0.78 倍。2026-12-02：高くした）

const cache = gpuCache(new Map());
export function cached(key, w, h, paint) {
  let c = cache.get(key);
  if (!c) {
    c = canvasOf(w, h);
    paint(c.getContext('2d'));
    cache.set(key, c);
  }
  return c;
}
export const rgb = (r, g, b, k = 0) => `rgb(${Math.max(0, Math.min(255, Math.round(r + k)))},${Math.max(0, Math.min(255, Math.round(g + k)))},${Math.max(0, Math.min(255, Math.round(b + k * 1.1)))})`;

// 色（桃色がかった紫の石）
export const FLOOR = { r: 58, g: 49, b: 80 };
export const CAP = { r: 50, g: 40, b: 68 };   // 2026-12-03：上面を真っ黒にしない（石の天板）
export const FACE_TOP = { r: 98, g: 80, b: 134 };
export const FACE_BOT = { r: 44, g: 35, b: 66 };

/** 壁（見えないもの・水を除く）か */
export function solidAt(map, x, y) {
  if (map.tileAt(x, y) !== TILE.WALL) return false;
  const d = map.decoAt?.(x, y);
  if (map.openDeco?.has(d)) return false;   // 淫魔城の置き物・吹き抜け
  return d !== DECO.WATER && d !== DECO.BARS && d !== DECO.RAIL && d !== DECO.TABLE && d !== DECO.DOMPROP;
}

/** 地下の物（格子・仕切り・樽）のマスか：地上の壁からは、床の下（そちらの側にも、壁の面を描く。2026-12-28） */
export const sunkAt = (map, x, y) => Boolean(map.height && x >= 0 && y >= 0 && x < map.w && y < map.h && map.height[y * map.w + x] < 0);

// ---------------- 下り階段（出口） ----------------

/** 地下水路（2026-12-31）：水だけに面した壁か（水の落ちる口・水路のはし）。床に面した壁と同じように、面を描く */
export const overWater = (map, x, y) => map.terrain === 'aqueduct' && map.tileAt(x, y) === TILE.WALL && map.decoAt?.(x, y) === DECO.WATER;
