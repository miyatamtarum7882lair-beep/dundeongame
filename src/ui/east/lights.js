// File: src/ui/east/lights.js
// 東洋の町で足した灯り（2026-12-31）を、光の場へ渡す：提灯の綱・七輪・桟橋の灯り・小舟の灯り（ui/lampSources.js の lampLights から）
import { streetSpans } from '../street3d.js';
import { domainCovers } from '../domain/cover.js';
import { stringLights } from './strings.js';
import { fixtureLights } from './fixtures.js';
import { farShoreGlow } from './farShore.js';
import { fairLights } from './stalls.js';
import { WOODS } from './woods.js';

const cache = new WeakMap();
function lightsOf(map, terrain) {
  let L = cache.get(map);
  if (!L) cache.set(map, L = [...stringLights(map, terrain, streetSpans(map, terrain)), ...fixtureLights(map, terrain), ...(WOODS.has(terrain) ? fairLights(map) : [])]);
  return L;
}
/** out へ足す。at(wx, wy, h)：画面の点・pool：床の光だまり・dimOf(x, y)：遠くと、溶けた壁の弱まり */
export function eastLights(out, map, terrain, { T, xa, xb, ya, yb, at, pool, k, time, dimOf, hero }) {
  if (terrain === 'lakeside' && hero && hero.y - (map.district?.shore ?? 0) < 8) farShoreGlow(out);   // 向こう岸の灯り：浜と桟橋にいるときだけ（町の中では、家の壁ごしに光って見えるので）
  for (const L of lightsOf(map, terrain)) {
    const x = Math.floor(L.x), y = Math.min(map.h - 1, Math.floor(L.y)), i = y * map.w + x;
    if (L.x < xa - 2 || L.x > xb + 3 || L.y < ya - 2 || L.y > yb + 2 || !map.explored[i] || domainCovers(map, x, y)) continue;
    const v = (map.visible[i] ? 1 : 0.62) * dimOf(x, y);
    if (v < 0.03) continue;
    const f = L.slow == null ? 1 : 1 + 0.05 * Math.sin(time * 1.4 + L.slow * 9) + 0.02 * Math.sin(time * 2.3 + L.slow * 4), q = at(L.x * T, L.y * T, L.h);
    out.push({ x: q.x, y: q.y, r: T * 1.15 * q.s * k * f, i: 0.7 * L.i * v, col: L.col, glow: 0.16 * L.i * v });
    pool(L.x * T, (L.y + 0.25) * T, L.r, L.col, L.i * 0.62 * v, 0.06 * L.i * v, f);
  }
}
