// File: src/ui/life/gloss.js
// 磨いた床の映りこみ（2026-12-31）：大理石・寄せ木・ガラスのタイルの床に、立っている子の姿が、足もとから手前へ、うすくさかさに映る
//   水面の映りこみ（mirror.js）と同じ描き方で、床のマスだけに。濃さは data/mapLife.js の gloss（0〜0.24）。足もとから離れるほど薄い
import { TILE, DECO } from '../../dungeon/tiles.js';
import { stairAt } from '../../dungeon/levels.js';
import { persp } from '../perspective.js';

/** つやの無い床：草・土・砂・苔・畳・絨毯・水たまり（水たまりは、それ自身が映す）・段 */
const DULL = new Set([DECO.CARPET, DECO.GRASS, DECO.FLOWER, DECO.PATH, DECO.STEAM, DECO.PUDDLE, DECO.VINE, DECO.STEPS, DECO.LADDER, DECO.BED, DECO.DOOR, DECO.ROOMDOOR,
  DECO.TATAMI, DECO.GRAVEL, DECO.STONES, DECO.SAND, DECO.PETALS, DECO.MOSS, DECO.BLOOM, DECO.GROUND, DECO.TRACK, DECO.REDCARPET, DECO.CLASSFLOOR, DECO.LILYPAD, DECO.PETALBR, DECO.BOATDECK]);
/** 水の都だけ、つやの無い床：大輪の花の上（花びらには映らない）・橋の板 */
const PETAL = new Set([DECO.DOMAIN, DECO.DOMDEEP, DECO.DOMPROP, DECO.PLANK]);
const shiny = (map, x, y) => {
  const i = y * map.w + x;
  return map.tiles[i] !== TILE.WALL && map.explored[i] && map.visible[i] && !map.height?.[i] && !DULL.has(map.deco[i]) && !(map.district?.lagoon && PETAL.has(map.deco[i])) && !stairAt(map, x, y);
};

/** units：映る子の一覧（view/mapRows.js の drawReflections が作る） */
export function drawFloorGloss(F, k, units) {
  const { g, map, T, camX, camYt } = F;
  if (F.under || !units.length) return;
  const near = units.filter((d) => Math.abs(d.hf) < 1);
  if (!near.length) return;
  const G = (x, y) => persp.ground(x * T - camX, y * T - camYt);
  g.save();
  g.beginPath();
  let any = false;
  const done = new Set();
  for (const d of near) {   // 足もとの下の 3 行だけ（姿の映る所）
    const cx = Math.round((d.fx + camX) / T - 0.5), cy = Math.floor((d.fy + camYt) / T);
    for (let y = cy; y <= Math.min(map.h - 1, cy + 2); y++) for (let x = Math.max(0, cx - 1); x <= Math.min(map.w - 1, cx + 1); x++) {
      const key = y * map.w + x;
      if (y < 0 || done.has(key) || !shiny(map, x, y)) continue;
      done.add(key);
      const q = [G(x, y), G(x + 1, y), G(x + 1, y + 1), G(x, y + 1)];
      if (q.some((p) => p.z != null && p.z <= 1)) continue;
      q.forEach((p, n) => { if (n) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); });
      g.closePath();
      any = true;
    }
  }
  if (!any) { g.restore(); return; }
  g.clip();
  near.sort((a, b) => a.fy - b.fy);
  for (const d of near) {
    const q = persp.ground(d.fx, d.fy, 0);
    if (q.z != null && q.z <= 1) continue;
    g.save();
    g.globalAlpha *= k * F.farFade(Math.floor((d.fy + camYt) / T));
    g.translate(q.x, q.y);
    g.scale(q.s, -q.s * 0.9);
    g.translate(-q.x, -q.y);
    d.v.x = q.x; d.v.y = q.y;
    d.v.noShadow = true;
    try { d.v.draw(g); } finally { d.v.noShadow = false; }
    g.restore();
  }
  g.restore();
}
