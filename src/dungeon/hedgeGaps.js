// File: src/dungeon/hedgeGaps.js
// 薄い壁を、ところどころ「すき間から向こうが見える」壁に：生け垣・根と蔦・金網
import { TILE, DECO } from './tiles.js';

/**
 * 淫魔城の上の階の吹き抜け（2026-12-05）：いちばん大きな広間のまん中を、VOID（壁。見通しは通す）に。
 *   まわり 2 マスは回廊として歩ける。まん中の行は、1 マスの橋（西と東を結ぶ）
 */
/**
 * 城門前の生け垣のすき間（2026-12-05）：厚さ 1〜3 マスの壁で、両がわが床のところを、ところどころ低い生け垣（DECO.HEDGE。見通しは通す・通れない）に
 */
const HEDGE_GAP = { chance: 0.32, maxThick: 3 };
/** ステージ 1 の根と蔦の格子（2026-12-10。数値は仮） */
export const ROOT_GAP = { chance: 0.22, maxThick: 2 };
/** ステージ 2 の森の茨の茂み（2026-12-10。数値は仮） */
export const VINE_GAP = { chance: 0.25, maxThick: 2 };
/** ステージ 3 の外の街区の金網のフェンス（2026-12-10。数値は仮） */
export const FENCE_GAP = { chance: 0.3, maxThick: 2 };
export const FENCE_TERRAINS = new Set(['plaza', 'rain', 'slum']);
export function hedgeGaps({ w, h, tiles, deco, rnd, chance = HEDGE_GAP.chance, maxThick = HEDGE_GAP.maxThick, height = null, min = 0 }) {
  const at = (x, y) => y * w + x;
  // 2026-12-18：地下（ほら穴・地下水路）の柱・壁と、地下と地上のあいだの壁は、帳にしない（height：高さ 0 の所だけ）
  const flat = (x, y) => !height || !height[at(x, y)];
  const floor = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && tiles[at(x, y)] !== TILE.WALL && flat(x, y);
  const plainWall = (x, y) => x > 0 && y > 0 && x < w - 1 && y < h - 1 && tiles[at(x, y)] === TILE.WALL && deco[at(x, y)] === DECO.NONE && flat(x, y);
  const used = new Uint8Array(w * h);
  const put = ({ x, y, dx, dy, k }) => { for (let i = 0; i < k; i++) { deco[at(x + dx * i, y + dy * i)] = DECO.HEDGE; used[at(x + dx * i, y + dy * i)] = 1; } };
  const skipped = [];
  let made = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      if (!floor(x - dx, y - dy) || !plainWall(x, y)) continue;
      let k = 0;
      while (k < maxThick && plainWall(x + dx * k, y + dy * k)) k++;
      if (!k || !floor(x + dx * k, y + dy * k)) continue;
      // となりに、もうすき間があれば作らない（すき間は、ところどころ）
      if (used[at(x - dy, y - dx)] || used[at(x + dy, y + dx)]) continue;
      if (rnd() >= chance) { skipped.push({ x, y, dx, dy, k }); continue; }
      put({ x, y, dx, dy, k });
      made++;
    }
  }
  // 2026-12-22：薄い壁が少ない間取り（厚い壁で部屋が分かれた城門前）では、1 つもできないことがあった。min までは、残った所から作る
  while (made < min && skipped.length) {
    const c = skipped.splice(Math.floor(rnd() * skipped.length), 1)[0];
    const cells = Array.from({ length: c.k }, (_, i) => [c.x + c.dx * i, c.y + c.dy * i]);
    if (cells.some(([x, y]) => used[at(x, y)] || !plainWall(x, y))) continue;
    put(c);
    made++;
  }
}
