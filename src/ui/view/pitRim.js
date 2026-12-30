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
