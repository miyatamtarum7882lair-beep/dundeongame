// File: src/ui/lagoon/where.js
// 水の都の見た目：いまの地図（となりのマスを見て描く。置き物の下の床・葉・花の道）
import { TILE, DECO } from '../../dungeon/tiles.js';

export let M = null;
/** 毎フレーム、描く前に（ui/view/frame.js） */
export function lagoonFrame(map) { M = map; }

const WATER = new Set([DECO.LAKE, DECO.FLOATLAMP, DECO.BOAT]);
const inside = (m, x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h;
export const decoOf = (m, x, y) => (m && inside(m, x, y) ? m.deco[y * m.w + x] : DECO.LAKE);   // 地図の外は、ずっと水
export const floorOf = (m, x, y) => Boolean(m && inside(m, x, y) && m.tiles[y * m.w + x] !== TILE.WALL);
export const waterOf = (m, x, y) => !floorOf(m, x, y) && WATER.has(decoOf(m, x, y));

const DOM = new Set([DECO.DOMAIN, DECO.DOMDEEP, DECO.DOMPROP]), olds = new WeakMap();
/** 蜜室のマスの、開く前の姿（z.undo の 1 つ） */
function beforeDomain(m, i) {
  for (const z of m.domains ?? []) {
    let e = olds.get(z);
    if (!e || e.rev !== z.rev) olds.set(z, e = { rev: z.rev, at: new Map(z.undo.map((u) => [u.i, u])) });
    const u = e.at.get(i);
    if (u) return u;
  }
  return null;
}

/**
 * 水から見た、となりの陸の種類：0 水・1 石積み・2 舟の横腹・3 橋・4 睡蓮の葉・5 花びら
 */
const KIND = { [DECO.BOATDECK]: 2, [DECO.BRIDGE]: 3, [DECO.PLANK]: 3, [DECO.LILYPAD]: 4, [DECO.PETALBR]: 5 };
export function bankOf(m, x, y) {
  if (waterOf(m, x, y)) return 0;
  const d = decoOf(m, x, y), was = DOM.has(d) ? beforeDomain(m, y * m.w + x) : null;   // 蜜室の下：もとの岸（開いたとたんに、岸の石が増えたり消えたりしないように）
  if (was) return was.tile === TILE.WALL && WATER.has(was.deco) ? 0 : KIND[was.deco] ?? 1;
  if (floorOf(m, x, y)) return KIND[d] ?? 1;
  return KIND[underOf(m, x, y)] ?? 1;   // 舟の上の寝椅子などは、下の床で決める
}

/** 置き物の下の床：となりの床と同じ */
export function underOf(m, x, y) {
  for (const [dx, dy] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) if (floorOf(m, x + dx, y + dy)) { const d = decoOf(m, x + dx, y + dy); if (d && d !== DECO.BRIDGE && d !== DECO.PLANK && d !== DECO.PETALBR && d !== DECO.REDCARPET) return d; }
  return DECO.MARBLE;
}
