// File: src/ui/life/mirror.js
// 広い水面の映りこみ（2026-12-31）：川・堀・湯船・池・海に、岸に立つ子と、奥の木がさかさに映る。水たまり（ui/realism/puddles.js）には、前から映っていた
//   水のマスを、画面の上で 1 つの形にして切り抜き、その中へ、さかさの絵を描く。表は data/mapLife.js の mirror（濃さ 0〜0.6）
import { TILE } from '../../dungeon/tiles.js';
import { persp } from '../perspective.js';
import { WATERS } from '../atmosphere.js';
import { drawTreeMirror, treeAt } from '../meadow3d.js';
import { eastOrbOnWater, lakeClip } from '../east/water.js';
import { isLagoon } from '../lagoon3d.js';
import { BANK } from '../lagoon/shore.js';
import { bankOf } from '../lagoon/where.js';
import { stepRow } from '../landProfile.js';
import { hasCanal } from '../terrains/canal.js';
import { inBasin } from '../terrains/meadowLook.js';
import { riverEdges } from './river.js';

export const waterAt = (map, x, y) => {
  if (x < 0 || y < 0 || x >= map.w || y >= map.h) return false;
  const i = y * map.w + x;
  return map.tiles[i] === TILE.WALL && WATERS.has(map.deco[i]) && map.explored[i] && !(map.height?.[i] < 0);
};
/** その足もとの手前 3 マスに、水があるか */
const nearWater = (map, x, y) => { for (let dy = 0; dy <= 3; dy++) for (const dx of [0, -1, 1]) if (waterAt(map, x + dx, y + dy)) return true; return false; };

/** units：映る子の一覧（view/mapRows.js の drawReflections が作る） */
export function drawWaterMirror(F, k, units) {
  const { g, map, T, camX, camYt, time, xa, xb, ya, yb, RH } = F;
  if (F.under) return;
  let any = false;
  const G = (x, y) => persp.ground(x * T - camX, y * T - camYt);
  const cut = isLagoon(F.cityT) ? (x, y) => { const k = bankOf(map, x, y - 1); return k && k < 4 ? BANK / T : 0; }   // 水の都：奥の岸の石の面の高さ（マス）
    : hasCanal(map) ? (x, y) => (riverEdges(map, x, y) & 1 ? (map.terrain === 'aqueduct' ? 27 : 23) / 64 : 0) : (x, y) => (inBasin(map, x, y) && riverEdges(map, x, y) & 1 ? 27 / 64 : 0);   // 地下水路・洞の泉・遺跡の泉も（2026-12-31。石の面に、頭が映っていた）
  g.save();
  g.beginPath();
  for (let y = Math.max(0, ya); y <= Math.min(map.h - 1, yb); y++) for (let x = Math.max(0, xa); x <= Math.min(map.w - 1, xb); x++) {
    if (!waterAt(map, x, y) || stepRow(map, y)) continue;
    const x0 = x, c = cut(x, y);
    while (x < Math.min(map.w - 1, xb) && waterAt(map, x + 1, y) && cut(x + 1, y) === c) x++;
    const q = [G(x0, y + c), G(x + 1, y + c), G(x + 1, y + 1), G(x0, y + 1)];
    if (q.some((p) => p.z != null && p.z <= 1)) continue;
    q.forEach((p, n) => { if (n) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); });
    g.closePath();
    any = true;
  }
  if (!any) { g.restore(); return; }
  lakeClip(g, F);   // 湖のほとりは、まだ見ていない湖と地図の外の水も
  g.clip();
  eastOrbOnWater(F);   // 東洋の町の池と湖に、月（日）が映る（2026-12-31。ui/east/water.js）
  if (F.meadow) for (let y = Math.max(0, ya - 2); y <= Math.min(map.h - 1, yb); y++) for (let x = xa; x <= xb; x++) {
    if (treeAt(map, x, y) && nearWater(map, x, y + 1)) drawTreeMirror(g, x, y, T, persp, { x: camX, y: camYt }, k * 0.62 * F.farFade(y), time);
  }
  const near = units.filter((d) => Math.abs(d.hf) < RH * 1.5 && nearWater(map, Math.round((d.fx + camX) / T - 0.5), Math.round((d.fy + camYt) / T - 0.9)));
  near.sort((a, b) => a.fy - b.fy);
  for (const d of near) {
    const q = persp.ground(d.fx, d.fy, -d.hf);
    if (q.z != null && q.z <= 1) continue;
    g.save();
    g.globalAlpha *= k;
    g.translate(q.x + Math.sin(time * 2.1 + d.fx * 0.03) * 1.3 * q.s, q.y);
    g.scale(q.s, -q.s * 0.94);
    g.translate(-q.x, -q.y);
    d.v.x = q.x; d.v.y = q.y;
    d.v.noShadow = true;
    try { d.v.draw(g); } finally { d.v.noShadow = false; }
    g.restore();
  }
  g.restore();
}
