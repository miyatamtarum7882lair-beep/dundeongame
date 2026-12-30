// File: src/dungeon/hearths.js
// 暖炉の場所（2026-12-31）：大食堂と酒場の、北の壁のまん中（幅 3 マス分の、飾りの無い壁）。絵は ui/fireplace3d.js、火の音（hearth）の出どころは ambienceSpots.js
//   前は、暖炉の火の音がするのに、火がどこにも無かった。壁の飾りだけなので、歩ける所は変わらない。乱数は使わない
import { DECO, TILE } from './tiles.js';

/** rooms：部屋の四角の一覧。返り値：[{ x, y }]（壁のマス。南がわの面に暖炉が付く） */
export function hearthSpots(map, rooms) {
  const at = (x, y) => (x < 0 || y < 0 || x >= map.w || y >= map.h ? -1 : y * map.w + x);
  const wall = (x, y) => { const i = at(x, y); return i < 0 || (map.tiles[i] === TILE.WALL && !map.deco[i]); };
  const open = (x, y) => { const i = at(x, y); return i >= 0 && map.tiles[i] !== TILE.WALL && !map.height?.[i] && !map.columns?.has(i); };
  const out = [];
  for (const r of rooms) {
    if (r.w < 5 || r.h < 4) continue;
    const y = r.y - 1, c = r.x + (r.w >> 1);
    for (const d of [0, 1, -1, 2, -2, 3, -3]) {
      const x = c + d;
      if (x - 1 < r.x || x + 1 >= r.x + r.w || y < 1) continue;
      if (![-1, 0, 1].every((k) => wall(x + k, y) && wall(x + k, y - 1) && open(x + k, r.y))) continue;
      out.push({ x, y });
      break;
    }
  }
  return out;
}
const drums = new WeakMap();
const mix = (x, y) => { let h = Math.imul(x + 7, 374761393) ^ Math.imul(y + 3, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/**
 * 火をたいているドラム缶（2026-12-31）：スラムの、がらくたの山のうち 4 つまで。暗い路地の目じるし。絵は ui/life/drum.js、火の音（campfire）の出どころは ambienceSpots.js
 *   がらくたは、もともと壁（歩けない）なので、歩ける所は変わらない
 */
export function drumSpots(map) {
  if (map?.terrain !== 'slum' || !map.deco) return [];
  let out = drums.get(map);
  if (out) return out;
  drums.set(map, out = []);
  const all = [];
  for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
    const i = y * map.w + x;
    if (map.deco[i] === DECO.JUNK && map.tiles[i + map.w] === TILE.FLOOR && !(map.height?.[i + map.w])) all.push({ x, y, u: mix(x, y) });
  }
  for (const q of all.sort((a, b) => a.u - b.u)) if (out.length < 4 && out.every((p) => Math.hypot(p.x - q.x, p.y - q.y) >= 12)) out.push(q);
  return out;
}
export const isDrum = (map, x, y) => drumSpots(map).some((q) => q.x === x && q.y === y);
/** そのマスの壁に、暖炉（とその両わき）が掛かるか：燭台・窓・鏡を置かない */
export const nearHearth = (map, x, y) => Boolean(map.hearths?.some((h) => h.y === y && Math.abs(h.x - x) <= 1));
