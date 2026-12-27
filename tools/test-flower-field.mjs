// 2026-11-23：ステージ 2 の 4 つ目の地形「お花畑」と、階段を降りるときの地形選び（4 つから、くじで 2 つ）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { FloorMap } from '../src/dungeon/floorMap.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { pickTerrainChoices } from '../src/dungeon/meadowTerrains.js';
import { stageDungeon } from '../src/data/stages.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';

const SC = B.stages.meadow;
const D = stageDungeon(B, 'meadow');
const walkable = (g) => (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.tiles[y * g.w + x] !== TILE.WALL;

// ---- お花畑：一面の花・生け垣（通れないが、向こうは見える）・全部つながっている ----
let flowerShare = 0;
let hedgeN = 0;
for (let seed = 1; seed <= 15; seed++) {
  const g = generateFloor(seed * 104729, 2, B, {}, {}, null, 'meadow', null, { terrain: 'flowerField' });
  assert.equal(g.terrain, 'flowerField', '選んだ地形になる');
  const dist = bfsDistances(g.w, g.h, walkable(g), g.start.x, g.start.y);
  assert.ok(dist[g.stairs.y * g.w + g.stairs.x] > 0, `入口から階段まで行ける（seed ${seed}）`);
  let floor = 0;
  let flower = 0;
  for (let k = 0; k < g.tiles.length; k++) {
    if (g.tiles[k] !== TILE.WALL) {
      floor += 1;
      assert.ok(dist[k] >= 0, '床は、ぜんぶつながっている（生け垣で分断しない）');
      if (g.deco[k] === DECO.FLOWER) flower += 1;
    }
  }
  flowerShare += flower / floor;
  const hedges = [];
  for (let k = 0; k < g.tiles.length; k++) if (g.deco[k] === DECO.HEDGE) hedges.push(k);
  hedgeN += hedges.length;
  assert.ok(hedges.every((k) => g.tiles[k] === TILE.WALL), '生け垣は通れない');
  if (hedges.length) {
    const m = new FloorMap(g);
    const k = hedges[0];
    assert.equal(m.isOpaque(k % g.w, Math.floor(k / g.w)), false, '生け垣の向こうは見える');
  }
  assert.equal(g.deco.reduce((n, d, k) => n + (d === DECO.GRASS && g.tiles[k] !== TILE.WALL ? 1 : 0), 0), 0, '草むらは無い');
}
assert.ok(flowerShare / 15 >= 0.3, `花が多い（床の ${(100 * flowerShare / 15).toFixed(0)}%）`);
assert.ok(hedgeN / 15 >= 15, `生け垣がある（平均 ${(hedgeN / 15).toFixed(1)} マス）`);

// ---- 地形の候補：4 つから、重ならないように 2 つ。どれも出る ----
{
  assert.equal(Object.keys(SC.terrains).length, 4, '地形は 4 つ');
  const seen = {};
  for (let i = 0; i < 200; i++) {
    const o = pickTerrainChoices(SC.terrains, 2);
    assert.equal(o.length, 2);
    assert.notEqual(o[0], o[1], '重ならない');
    for (const id of o) seen[id] = (seen[id] ?? 0) + 1;
  }
  for (const id of Object.keys(SC.terrains)) assert.ok(seen[id] > 40, `${id} も候補に出る（${seen[id]}）`);
}

// ---- 階段を降りる：候補を見せて、選んだ地形の階になる。最後の階（ボスの庭園）は選ばない ----
function enter() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: null };
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  return { save, exp };
}
{
  const { exp } = enter();
  let got = null;
  exp.on('detour', (ev) => { got = ev; });
  exp.descend();
  assert.ok(got, '寄り道の画面が出る');
  assert.equal(got.terrains.length, 2, '地形の候補が 2 つ');
  const pickId = got.terrains[1];
  exp.resolveDetour(got.options[0], pickId);
  assert.equal(exp.save.currentRun.floor, 2);
  assert.equal(exp.map.terrain, pickId, '選んだ地形の階になる');
  assert.equal(exp.save.currentRun.nextTerrain, null, '選んだ地形は、その階だけ');
}
{
  // 候補に無い地形を選んでも、候補の 1 つ目
  const { exp } = enter();
  let got = null;
  exp.on('detour', (ev) => { got = ev; });
  exp.descend();
  const other = Object.keys(SC.terrains).find((id) => !got.terrains.includes(id));
  exp.resolveDetour(got.options[0], other);
  assert.equal(exp.map.terrain, got.terrains[0]);
}
{
  // 最後の階へ降りるとき：地形は選ばない（ボスの庭園）
  const { exp } = enter();
  assert.equal(exp.terrainOptions(D.floorsPerDungeon).length, 0, 'ボスの階は選ばない');
  assert.equal(exp.terrainOptions(2).length, 2);
}
{
  // 繁華街（2026-11-28）：5 つの街区から 2 つ。最後の階（カジノの館）は選ばない
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  assert.equal(exp.terrainOptions(2).length, 2);
  assert.equal(exp.terrainOptions(B.stages.district.dungeon.floorsPerDungeon).length, 0);
}

// ---- お花畑の花：1 歩ずつは弱い（草原の花より） ----
{
  const { exp } = enter();
  const c = exp.combat;
  exp.map.terrain = 'flowerField';
  const k = exp.map.tiles.findIndex((t, i) => t !== TILE.WALL);
  exp.map.deco[k] = DECO.FLOWER;
  const before = c.expDensity();
  c.flowerStep(k % exp.map.w, Math.floor(k / exp.map.w));
  const g1 = c.expDensity() - before;
  exp.map.terrain = 'meadow';
  const b2 = c.expDensity();
  c.flowerStep(k % exp.map.w, Math.floor(k / exp.map.w));
  const g2 = c.expDensity() - b2;
  assert.ok(g1 > 0 && g1 < g2, `お花畑の花は弱い（${g1} < ${g2}）`);
}
console.log('test-flower-field: ok');
