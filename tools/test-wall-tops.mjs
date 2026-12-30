// File: tools/test-wall-tops.mjs
// 壁・天井・床のつながり（2026-12-28。docs/map-look.md）：
//   1 部屋のあいだが真っ黒のマップが無い（どのマップにも、景色のテーマか、建物の屋根がある）
//   2 外の街区の屋根は、マップの外へもつづく  3 階段のとなりの壁の下のはしは、坂のとおり  4 庭園の階の上面は、通路の生け垣と同じ高さ
import assert from 'node:assert/strict';
import { TOUR } from './map-tour.mjs';
import { voidThemeOf } from '../src/ui/voidScenery.js';
import '../src/ui/voidStage1.js';
import '../src/ui/voidStage2.js';
import '../src/ui/voidStage3.js';
import '../src/ui/voidStage4.js';
import '../src/ui/voidStage5.js';
import { districtIndoor } from '../src/ui/districtView.js';
import { buildingAt } from '../src/ui/district3d.js';
import { floorAlong } from '../src/dungeon/levels.js';
import { HEDGE_H, gardenVoidH, gardenTopAt } from '../src/ui/garden3d.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';

let n = 0;
for (const [stage, list] of Object.entries(TOUR)) {
  if (stage === 'base' || stage === 'meadow') continue;   // 拠点は空・草原は森（ui/meadow3d.js がマップの外まで描く）
  for (const [id, , terrain = id] of list) {
    const map = { stageId: stage, terrain: terrain ?? id, boss: false };
    const town = ['district', 'east', 'academy', 'lagoon'].includes(stage);
    assert.ok(town && !districtIndoor(map.terrain) ? true : voidThemeOf(map), `${stage}:${id}：部屋のあいだの景色が無い（真っ黒になる）`);
    n++;
  }
}

// 小さなマップ：まん中に部屋、まわりは建物
const grid = (w, h, open) => {
  const map = { w, h, stageId: 'district', terrain: 'plaza', tiles: new Uint8Array(w * h).fill(TILE.WALL), deco: new Uint8Array(w * h), explored: new Uint8Array(w * h), edge: new Uint8Array(w * h), height: new Int8Array(w * h) };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (open(x, y)) { map.tiles[y * w + x] = TILE.FLOOR; map.explored[y * w + x] = 1; }
  map.tileAt = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? TILE.WALL : map.tiles[y * w + x]);
  map.decoAt = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : map.deco[y * w + x]);
  map.heightAt = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : map.height[y * w + x]);
  map.isWalkable = (x, y) => map.tileAt(x, y) !== TILE.WALL;
  return map;
};
const town = grid(12, 10, (x, y) => x > 1 && x < 10 && y > 1 && y < 8);
for (const [x, y] of [[5, 9], [5, 10], [5, 13], [-3, 5], [14, 5], [-2, 12]]) assert.equal(buildingAt(town, x, y, 'plaza'), true, `屋根がつづかない (${x},${y})`);
assert.equal(buildingAt(town, 5, 5, 'plaza'), false, '床の上に、建物は無い');
assert.equal(buildingAt(town, 5, 12, 'club'), false, '屋内は、部屋のあいだの上面のほうで描く');

// 階段：北が低い（地下へ）・平ら・高台・地下
const st = grid(6, 8, (x, y) => x > 1 && x < 4 && y > 0 && y < 7);
for (const x of [2, 3]) { st.height[5 * 6 + x] = 0; st.height[6 * 6 + x] = 0; st.height[1 * 6 + x] = 2; st.height[2 * 6 + x] = 1; st.deco[2 * 6 + x] = DECO.STEPS; }
assert.deepEqual(floorAlong(st, 2, 5), [0, 0]);
assert.deepEqual(floorAlong(st, 2, 1), [2, 2]);
const [a, b] = floorAlong(st, 2, 2);
assert.ok(a > b, `段は、北が高い：${a} ${b}`);
st.height[5 * 6 + 2] = -6;
assert.deepEqual(floorAlong(st, 2, 5), [0, 0], '地下の床のとなり：壁は、地面まで');

// 庭園
const exp = { mansion: { theme: 'garden' } };
assert.equal(gardenVoidH(exp), HEDGE_H.tall);
assert.equal(gardenVoidH({ mansion: { theme: 'hall' } }), null);
assert.equal(gardenTopAt(exp, town, -1, 3, 184), HEDGE_H.tall);
assert.ok(HEDGE_H.low < HEDGE_H.tall && HEDGE_H.tall < 184, '低い生け垣 < 通路の生け垣 < 塀');
console.log(`wall-tops: ok（${n} マップの景色・屋根のつづき・階段のとなり・庭園の高さ）`);
