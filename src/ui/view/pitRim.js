// File: src/ui/view/pitRim.js
// くぼみ・下りる段の、手前のふち（2026-12-31）：低い所の絵は、手前の地面に隠れる分を切って描く。
//   前は、1 マスごとに、そのマスのすぐ南で切っていた。南へ続くくぼみや、南へ下りる段では、まだ口が開いているのに切れて、
//   段が真っ黒な四角に・底のはしが黒い帯になっていた。いまは、同じ列で続く口の、いちばん手前のふちで切る
import { stairAt, inUnder } from '../../dungeon/levels.js';
import { TILE, DECO } from '../../dungeon/tiles.js';

/** 空に開いた低い所か：下りる段・くぼみ・裂け目・低い水。掘った地下（上に地面がある所）は入らない */
function mouth(map, x, y) {
  if (y < 0 || y >= map.h) return false;
  if ((stairAt(map, x, y)?.bot ?? 0) < 0) return true;
  const i = y * map.w + x;
  return map.height?.[i] < 0 && !inUnder(map, x, y) && (map.tiles[i] !== TILE.WALL || map.deco[i] === DECO.WATER);
}

/** そのマスの南のふちから、口のいちばん手前のふちまで、何マスか（0：すぐ南が、もう地面） */
export function rimRows(map, x, y) {
  let n = 0;
  while (mouth(map, x, y + n + 1)) n++;
  return n;
}

/**
 * 低い床・水を切る所（段ではないマス）。掘った地下では、同じ列で南へ続く低い所（床・水・段）の、いちばん手前まで：地上（段のいちばん上）から見ると、その先は地面の下
 *   2026-12-31：前は「南も低ければ切らない」で、北へ下りる口に立つと、足もとの床の上に、奥の地下の床が 1 枚はみ出していた
 */
export function lowRows(map, x, y) {
  if (!inUnder(map, x, y)) return rimRows(map, x, y);
  let n = 0;
  while (y + n + 1 < map.h && (map.height?.[(y + n + 1) * map.w + x] < 0 || (stairAt(map, x, y + n + 1)?.bot ?? 0) < 0)) n++;
  return n;
}
