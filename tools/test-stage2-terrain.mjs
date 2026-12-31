// File: tools/test-stage2-terrain.mjs
// 2026-11-21：ステージ 2 の地形（dungeon/meadowTerrains.js）。草原・森・川辺のくじ・行き止まり・川と橋・最後の階のボスの庭園
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { FloorMap } from '../src/dungeon/floorMap.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { openAround8, BOSS_GARDEN } from '../src/dungeon/meadowTerrains.js';
import { stageDungeon } from '../src/data/stages.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';

const D = stageDungeon(B, 'meadow');
const last = D.floorsPerDungeon;
const walkable = (g) => (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.tiles[y * g.w + x] !== TILE.WALL;

// ---- ふつうの階：3 つの地形が、くじで出る。どの階も、入口から階段まで行ける ----
// 2026-12-31：風車の丘・苔むした遺跡も（形は、test-windmill.mjs・test-ruins.mjs）
const seen = { meadow: 0, forest: 0, riverside: 0, flowerField: 0, windmill: 0, ruins: 0 };
const deadByTerrain = { meadow: [], forest: [], riverside: [], flowerField: [], windmill: [], ruins: [] };
let grassMax = 0;
const bridgeN = [];
for (let seed = 1; seed <= 90; seed++) {
  const floor = 1 + (seed % (last - 1));
  const g = generateFloor(seed * 7919, floor, B, {}, {}, null, 'meadow');
  assert.ok(g.terrain in seen, `地形（${g.terrain}）`);
  seen[g.terrain] += 1;
  const dist = bfsDistances(g.w, g.h, walkable(g), g.start.x, g.start.y);
  assert.ok(dist[g.stairs.y * g.w + g.stairs.x] > 0, `${g.terrain}：入口から階段まで行ける（seed ${seed}）`);
  for (const s of g.enemySpawns) assert.ok(dist[s.y * g.w + s.x] >= 0, `${g.terrain}：敵の場所に行ける`);
  // 行き止まり：奥は、まわり 8 マスで通れるのが 2 つ以下。行ける場所
  for (const d of g.deadEnds) {
    assert.ok(openAround8(g.tiles, g.w, g.h, d.x, d.y) <= B.girls.hipThief.wall.deadAt, `${g.terrain}：本当の行き止まり`);
    assert.ok(dist[d.y * g.w + d.x] >= 0, `${g.terrain}：行き止まりに行ける`);
  }
  deadByTerrain[g.terrain].push(g.deadEnds.length);
  const grass = g.deco.reduce((n, d, k) => n + (d === DECO.GRASS && g.tiles[k] !== TILE.WALL ? 1 : 0), 0);
  if (g.terrain === 'windmill') assert.ok(grass > 20, `風車の丘：麦畑がある（${grass}）`);
  else if (g.terrain !== 'meadow') assert.equal(grass, 0, `${g.terrain}：草むらは無い`);
  else grassMax = Math.max(grassMax, grass);
  // 川辺：川は通れない。見通しは通す。橋がある
  if (g.terrain === 'riverside') {
    const water = [];
    for (let k = 0; k < g.tiles.length; k++) if (g.deco[k] === DECO.WATER) water.push(k);
    assert.ok(water.length > 20, '川がある');
    assert.ok(water.every((k) => g.tiles[k] === TILE.WALL), '川は通れない');
    const m = new FloorMap(g);
    const k = water[0];
    assert.equal(m.isOpaque(k % g.w, Math.floor(k / g.w)), false, '川の向こうは見える');
    // 橋：川が野原を分けないときは無いこともある（前から 5% ほど。入口から階段へは、上で必ず行けると確かめている）
    bridgeN.push(g.bridges.length);
    for (const b of g.bridges) assert.equal(g.deco[b.y * g.w + b.x], DECO.BRIDGE, '橋は床');
  }
}
for (const [t, n] of Object.entries(seen)) assert.ok(n >= 5, `${t} も出る（${n} 回）`);
const avg = (a) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
assert.ok(avg(deadByTerrain.meadow) >= 2, `草原に行き止まり（平均 ${avg(deadByTerrain.meadow).toFixed(1)}）`);
assert.ok(avg(deadByTerrain.forest) >= 8, `森は行き止まりが多い（平均 ${avg(deadByTerrain.forest).toFixed(1)}）`);
assert.ok(bridgeN.reduce((a, b) => a + b, 0) / bridgeN.length >= 2, '橋は、たいてい 2〜3 本');
assert.ok(grassMax <= 30, `草原の草むらは小さく、少しだけ（最大 ${grassMax} マス）`);

// ---- 森：幅 2〜3 の獣道（1 マス幅の迷路ではない）。木立で見通しが少し悪い ----
{
  let narrow = 0;
  let floorN = 0;
  for (let seed = 1; seed <= 60 && floorN < 1; seed++) {
    const g = generateFloor(seed * 104729, 2, B, {}, {}, null, 'meadow');
    if (g.terrain !== 'forest') continue;
    for (let y = 1; y < g.h - 1; y++) for (let x = 1; x < g.w - 1; x++) {
      if (g.tiles[y * g.w + x] === TILE.WALL) continue;
      floorN += 1;
      if (openAround8(g.tiles, g.w, g.h, x, y) <= 3) narrow += 1;
    }
    assert.ok(narrow / floorN < 0.12, `森の道は 2〜3 マス幅（細いマスは ${Math.round((narrow / floorN) * 100)}%。くぼみだけ）`);
    // 木立：まわりが床の中に、1 本だけの木（見通しをさえぎる）
    let trees = 0;
    for (let y = 2; y < g.h - 2; y++) for (let x = 2; x < g.w - 2; x++) if (g.tiles[y * g.w + x] === TILE.WALL && openAround8(g.tiles, g.w, g.h, x, y) >= 7) trees += 1;
    assert.ok(trees >= 3, `木が立っている（${trees} 本）`);
    const m = new FloorMap(g);
    assert.ok(trees > 0 && m.isOpaque !== undefined);
    assert.ok(g.dcfg.fovRadius < D.fovRadius, '森は見通しが悪い');
  }
  assert.ok(floorN > 0, '森の階が出た');
}

// ---- 最後の階：決まった形のボスの庭園 ----
{
  const g1 = generateFloor(11, last, B, {}, {}, null, 'meadow');
  const g2 = generateFloor(987654, last, B, {}, {}, null, 'meadow');
  assert.equal(g1.terrain, 'boss');
  assert.ok(g1.boss && g1.bossSpot, '玉座の場所');
  assert.deepEqual([g1.start, g1.stairs, g1.bossSpot], [g2.start, g2.stairs, g2.bossSpot], 'いつも同じ形');
  assert.ok(g1.tiles.every((t, k) => t === g2.tiles[k]), '地形も同じ');
  assert.equal(g1.enemySpawns.length, 0, 'ふつうの子はいない');
  const dist = bfsDistances(g1.w, g1.h, walkable(g1), g1.start.x, g1.start.y);
  assert.ok(dist[g1.stairs.y * g1.w + g1.stairs.x] > 0 && dist[g1.bossSpot.y * g1.w + g1.bossSpot.x] > 0, '入口から玉座・階段まで行ける（橋を渡って）');
  assert.ok(g1.deco.some((d) => d === DECO.WATER) && g1.deco.some((d) => d === DECO.BRIDGE), '堀と橋');
  assert.equal(BOSS_GARDEN.length, 28);
  assert.ok(g1.dcfg.reinforce.maxEnemies === 0, '援軍は来ない');
  // 探索：玉座におひめさま。冒険者・行商・罠はいない
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  const exp = new Exploration(B, save);
  exp.startFloor(last);
  const enemies = exp.units.filter((u) => u.kind === 'enemy');
  assert.equal(enemies.length, 1, 'おひめさまだけ');
  assert.ok(enemies[0].boss && enemies[0].tx === exp.map.bossSpot.x && enemies[0].ty === exp.map.bossSpot.y, '玉座に、おひめさま（本体）');
  assert.ok(!exp.units.some((u) => u.kind === 'adventurer' || u.kind === 'npc'), '冒険者・行商はいない');
  assert.equal(exp.floorTraps.length, 0, '罠は無い');
}

// ---- お尻シーフは、行き止まりで待ち伏せ ----
{
  let checked = 0;
  for (let seed = 1; seed <= 30 && checked < 3; seed++) {
    const save = createDefaultSave();
    save.currentRun.stageId = 'meadow';
    save.currentRun.seed = seed * 31337;
    save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), enemySpawnWeights: { hipThief: 1, nekoMaid: 0, soleImp: 0, sexyBunny: 0, traineeSuccubus: 0, bustOnee: 0, hipOnee: 0, nigiIdol: 0, thighBunny: 0, princess: 0 } };
    const exp = new Exploration(B, save);
    exp.startFloor(2);
    if (!exp.map.deadEnds.length) continue;
    const thieves = exp.units.filter((u) => u.kind === 'enemy' && u.speciesId === 'hipThief' && !u.teaSeat);   // お茶会の席の子は、座って待つ（2026-12-04）
    const lurk = thieves.filter((u) => u.lurking);
    if (!thieves.length) continue;
    // 待ち伏せできる行き止まり（入口から enemyMinDistance 以上・ほかの子がいない）が無い階は、確かめない（2026-12-04：ときどき落ちていた）
    const dist = bfsDistances(exp.map.w, exp.map.h, exp.walk, exp.hero.tx, exp.hero.ty);
    const free = exp.map.deadEnds.filter((d) => dist[d.y * exp.map.w + d.x] >= (exp.dcfg.enemyMinDistance ?? 6) && !exp.units.some((u) => u.tx === d.x && u.ty === d.y && u.speciesId !== 'hipThief'));
    if (!free.length) continue;
    assert.ok(lurk.length >= 1, '行き止まりで待ち伏せ');
    for (const u of lurk) assert.ok(exp.map.deadEnds.some((d) => d.x === u.tx && d.y === u.ty), '行き止まりの奥にいる');
    checked += 1;
  }
  assert.ok(checked >= 1, 'お尻シーフの階を確かめた');
}

console.log('stage2 terrain: ok');
