// File: src/ui/academy/sun.js
// 日の「光の丸」を、日をふさぐ壁の上には写さない（2026-12-31。view/finishLayers.js の明かりの段から）
//   光の場（ui/atmosphere.js の drawLightField）は、日の丸のまわりを、画面の点として明るくする。校舎の壁の向こうに日があっても、壁の上に白い丸が出ていた
//   日の丸の 5 点（まん中と上下左右）から、手前の壁に当たらない点の割合を数えて、光の丸の濃さに掛ける。歩いて急に変わらないように、ゆっくり追いかける
import { viewZoom } from '../viewZoom.js';
import { isAcademy } from '../academy3d.js';

const AT = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]], SKY = { ty: -1 };   // SKY：どの行の壁も、日より手前
/** いまのコマの日・月（F.orb）を、見えている割合で弱めたもの。学園だけ（ほかのステージは、そのまま） */
export function orbSeen(view, F) {
  const O = F.orb;
  if (!O || !isAcademy(F.cityT) || !viewZoom.pickWall) return O;
  const free = AT.filter(([a, b]) => !viewZoom.pickWall(O.x + a * O.r, O.y + b * O.r, SKY)).length / AT.length;
  view._orbK = view._orbK == null || view._orbMap !== F.map ? free : view._orbK + (free - view._orbK) * 0.08;
  view._orbMap = F.map;
  return { ...O, k: O.k * view._orbK };
}
