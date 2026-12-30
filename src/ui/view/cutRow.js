// File: src/ui/view/cutRow.js
// 溶けた壁の、切り口（2026-12-28）：主人公より手前の行の壁は、主人公のまわりだけ溶ける（ui/wallMelt.js）。主人公の行の壁は溶けない。
//   壁は箱の上面と、床に面した側しか描かないので、壁のかたまりの中は空。前は、溶けた所から中がのぞけて、上面だけが宙に浮き、
//   その下に、奥の地面・夕焼けのもや・となりの壁の切れはしが見えた。
//   溶ける行と溶けない行の境目に、中のつまった面を 1 枚立てる。歩いているあいだは、行のあいだで入れ替わる（穴の効き方と同じ式）
import { persp } from '../perspective.js';
import { glFx, glQuad } from '../glScene.js';
import { clamp01 } from '../../core/util.js';
import { dropFace, seenDist, voidCapAt, voidThemeOf } from '../voidScenery.js';
import { buildingAt, furnOf } from '../district3d.js';
import { mansionTallAt } from '../mansion3d.js';
import { gardenTopAt } from '../garden3d.js';
import { castlePropAt } from '../castle3d.js';
import { isLagoon, lagoonGlass } from '../lagoon3d.js';
import { TILE, DECO } from '../../dungeon/tiles.js';

const FAR = 4;   // 見た所から何マスまで、部屋のあいだの上面があるか（ui/voidScenery.js の R）

/** (x, y) → 中のつまった壁の、上面の高さ（0：床・置き物・まだ描いていない所） */
function massTop(view, F) {
  const { map, exp, PC, WH, mansion, brothel, city, cityT, wallHs } = F;
  if (F.outdoorCity) return (x, y) => (buildingAt(map, x, y, cityT) ? wallHs : 0);
  const H = view.voidWH(map, PC, WH, mansion, brothel, exp);
  return (x, y) => {
    const cx = Math.max(0, Math.min(map.w - 1, x)), cy = Math.max(0, Math.min(map.h - 1, y)), out = Math.max(Math.abs(x - cx), Math.abs(y - cy)), i = cy * map.w + cx;
    if (seenDist(map, cx, cy) + out > FAR) return 0;
    if (out) return H;
    const d = map.deco[i];
    if (map.tiles[i] !== TILE.WALL || map.height?.[i] < 0) return 0;
    if (mansion ? d && !mansionTallAt(map, exp, x, y) : city ? furnOf(d) || d === DECO.HEDGE || d === DECO.DOMPROP : d && d !== DECO.SHELF && d !== DECO.MIRROR) return 0;
    if (brothel && castlePropAt(map, x, y)) return 0;
    if (!map.explored[i] || !map.edge[i]) return H;
    return mansion ? gardenTopAt(exp, map, x, y, wallHs) : city ? wallHs : F.topAt?.(x, y) ?? H;
  };
}

/** 1 行ぶん（その行の壁のあと、キャラの前に） */
export function drawCutRow(view, F, y) {
  const hp = view.heroPos;
  if (!hp || !F.gl || F.meadow || F.isle || F.cellarK > 0.5) return;
  const a = clamp01(y + 1 - hp.y) - clamp01(y - hp.y);
  if (a <= 0.01) return;
  const { map, T, camX, camYt } = F, top = F.massTop ??= massTop(view, F), art = voidThemeOf(map), wy = (y + 1) * T - camYt;
  const lag = isLagoon(F.cityT);
  if (lag && lagoonGlass(F.cityT)) return;   // 硝子の温室：ガラスは、中がつまっていない
  const hi = lag ? [0.42, 0.38, 0.54, a] : [0.085, 0.06, 0.13, a], lo = lag ? [0.27, 0.24, 0.4, a] : [0.045, 0.03, 0.075, a];   // 外の街区の建物：中は暗い（水の都の白い家は、漆喰の色）
  glFx(y, 0, F.farFog(y));
  for (let x = F.xa; x <= F.xb; x++) {
    const h = Math.min(top(x, y), top(x, y + 1));   // となりより高い分は、壁の側で面を描いてある
    if (!h) continue;
    const x0 = x * T - camX;
    if (art) dropFace(persp, voidCapAt(map, x, y, T), x0, wy, x0 + T, wy, h, T, 0.5, a);
    else glQuad(null, persp.ground(x0, wy, h), persp.ground(x0 + T, wy, h), persp.ground(x0 + T, wy, 0), persp.ground(x0, wy, 0), 0, 0, 0, 0, [hi, hi, lo, lo]);
  }
  glFx();
}
