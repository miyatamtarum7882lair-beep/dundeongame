// File: src/ui/cellBox.js
// マスの絵が収まる四角（2026-12-19。2026-12-23 に ui/dungeonView.js から切り出し）。ui/glScene.js の glInBox に渡す。
//   四角の外へ描くと、GPU にためた壁や木が、その絵の上に貼られる（確かめ：glSceneDebug.checkBox・npm run smoke・tools/test-cell-box.mjs）
import { levelAt, stairAt } from '../dungeon/levels.js';

/**
 * マス（x, y）のまわりの箱を、画面に写した外形（[x0, y0, x1, y1]）
 *   左右 mx・奥 back・手前 front（マス）だけ広げ、高さ h0〜h1（px。床が 0。穴・地下は負）。cx, cy：カメラ（マスの絵のカメラ）
 */
export function cellBox(P, x, y, T, cx, cy, { mx = 1, back = 1, front = 1, h0 = 0, h1 = 0 } = {}) {
  const xa = (x - mx) * T - cx, xb = (x + 1 + mx) * T - cx, ya = (y - back) * T - cy, yb = (y + 1 + front) * T - cy;
  let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
  for (let i = 0; i < 8; i++) {
    const p = P.ground(i & 1 ? xb : xa, i & 2 ? yb : ya, i & 4 ? h1 : h0);
    if (p.x < bx0) bx0 = p.x;
    if (p.x > bx1) bx1 = p.x;
    if (p.y < by0) by0 = p.y;
    if (p.y > by1) by1 = p.y;
  }
  return [bx0, by0, bx1, by1];
}

/**
 * 段・高い所・穴の 1 マス（DungeonView.levelCell2D）の四角：そのマスのまわり 1 マス・上下 1 段ぶん。RH：1 段の高さ（px）
 *   2026-12-23：段は、下の段（bot）まで描く。地下への階段は 1 マスで 2 段下りるので、そのマスの高さだけで決めると、8 px まで外へ出ていた
 */
export function levelCellBox(P, map, x, y, T, cx, cy, RH) {
  const lv = levelAt(map, x, y);
  const st = stairAt(map, x, y);
  const lo = Math.min(0, lv, st?.top ?? lv, st?.bot ?? lv);
  const hi = Math.max(0, lv, st?.top ?? lv);
  return cellBox(P, x, y, T, cx, cy, { h0: (lo - 1) * RH, h1: (hi + 1) * RH });
}
