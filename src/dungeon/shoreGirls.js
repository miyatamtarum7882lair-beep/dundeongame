// File: src/dungeon/shoreGirls.js
// 水の都の「岸の子」を置く（2026-12-30。docs/new-girls-3/water-city.md）。どこに立つかは地図（lagoonTerrains.js の info.shores）・動きは battle/combatShoreBloom.js
//   水路 1 本に 1 人。顔ぶれは data/lagoonCast.js の LAGOON_SHORE から、同じ階では重ならないように、この冒険で出ていない子を先に
//   岸の子は、待たせる子（floorWaves.js）にも、帰す子（explore/spawns.js の trimFloorEnemies）にもしない：いないと、花が咲かず、近道が無い
import { LAGOON_SHORE, canShore } from '../data/lagoonCast.js';
import { chebyshev } from './gridMath.js';

/** 花の開く所か（橋の子の群れ・箱などを置かない） */
export const inBloom = (shores, x, y, r = 4) => Boolean(shores?.some((s) => chebyshev(s.cx, s.cy, x, y) <= r));

/** 階を作るとき（generate.js）：岸の子を、女の子の一覧に足す */
export function placeShoreGirls(F) {
  const shores = F.dist0?.info?.shores;
  if (!shores?.length) return;
  const { rnd, enemySpawns, enemySpawnWeights: W, runUsed = {} } = F;
  const here = new Set(enemySpawns.map((s) => s.species));
  const all = LAGOON_SHORE.filter(canShore), on = all.filter((id) => (W[id] ?? 1) > 0);
  const pool = on.length >= shores.length ? on : all;   // 特別な階で、出る子がしぼられていても、水路の数だけは、ちがう子を
  const used = new Set();
  for (const s of shores) {
    const rank = (id) => (used.has(id) ? 100 : 0) + (here.has(id) ? 10 : 0) + (runUsed[id] ?? 0) + rnd() * 0.9;
    const id = pool.map((sp) => [rank(sp), sp]).sort((a, b) => a[0] - b[0])[0][1];
    used.add(id);
    enemySpawns.push({ x: s.x, y: s.y, species: id, shore: { x: s.x, y: s.y, cx: s.cx, cy: s.cy, isle: s.isle } });
  }
}
