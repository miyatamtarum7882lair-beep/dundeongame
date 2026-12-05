// 淫魔城の作り直し（2026-12-05）：6 階層・10 枚。下の階の大階段（西・東。見張り）・上の階の吹き抜けと落とし穴・行き来しても階が残る
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE, DECO } from '../src/dungeon/generate.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { CASTLE_FLOOR_ORDER, CASTLE_TIERS, castleLevelOf, brothelFloorOf } from '../src/data/brothelFloors.js';
import { stairsVerb } from '../src/data/stages.js';

assert.equal(B.stages.brothel.dungeon.floorsPerDungeon, 10, '10 枚');
assert.equal(CASTLE_FLOOR_ORDER.length, 10);
assert.equal(CASTLE_TIERS.length, 6, '6 階層');
assert.deepEqual(CASTLE_FLOOR_ORDER.map((f) => f.id), ['gate', 'servants', 'academy', 'greatHall', 'gallery', 'milkery', 'overlook', 'corridor', 'mirrorHall', 'throne']);
assert.equal(stairsVerb('brothel'), '上る', '淫魔城は上る');
assert.equal(stairsVerb('dungeon'), '降りる');
for (let f = 2; f <= 9; f++) {
  const L = castleLevelOf({}, f);
  assert.equal(L.level, f % 2 === 0 ? 'lower' : 'upper', `${f} 階`);
  assert.equal(castleLevelOf({}, L.pair).pair, f, '下と上は、たがいに');
}
assert.equal(castleLevelOf({}, 1).level, 'single');
assert.equal(brothelFloorOf({ brothelTop: 10 }, 10).id, 'throne');

function setup(floor) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  save.currentRun.floor = floor;
  save.currentRun.brothelTop = 10;
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.combat.on('later', ({ fn }) => fn());
  exp.startFloor(floor);
  return { save, exp, run: save.currentRun };
}
const warpHero = (exp, x, y) => { exp.hero.tx = x; exp.hero.ty = y; exp.hero.fromX = x; exp.hero.fromY = y; exp.refresh(); };

for (let rep = 0; rep < 4; rep++) {
  // ---- 下の階：西と東の大階段。どちらにも見張り。どちらも行ける ----
  const { exp, run } = setup(2);
  const L = exp.castleLv;
  assert.equal(L.level, 'lower');
  assert.equal(L.grand.length, 2, '大階段は 2 つ');
  const [west, east] = L.grand;
  assert.ok(west.x < east.x && west.side === 'west' && east.side === 'east');
  for (const g of L.grand) assert.equal(exp.map.tileAt(g.x, g.y), TILE.STAIRS, '大階段のマス');
  const dist = bfsDistances(exp.map.w, exp.map.h, (x, y) => exp.map.isWalkable(x, y), exp.hero.tx, exp.hero.ty);
  for (const g of L.grand) assert.ok(dist[g.y * exp.map.w + g.x] >= 0, '大階段へ行ける');
  const watchers = exp.units.filter((u) => u.watchPost);
  assert.equal(watchers.length, 2, '見張りは 1 人ずつ');
  assert.equal(watchers.filter((u) => u.watchPost.strong).length, 1, '片方は、もっと強い');
  assert.ok(watchers.every((u) => u.name.startsWith('見張り・') && u.elite), '見張りはエリート');

  // 見張りがいると、上れない
  warpHero(exp, west.x, west.y);
  exp.descend();
  assert.equal(run.floor, 2, '見張りがいると、通せんぼ');
  // 見張りを倒すと、上れる
  for (const u of watchers) exp.removeUnit(u);
  exp.combat.bound = null;
  const kept = exp.units.filter((u) => u.kind === 'enemy').map((u) => u.id).sort();
  warpHero(exp, west.x, west.y);
  exp.descend();
  assert.equal(run.floor, 3, '上の階へ');
  assert.equal(exp.castleLv.level, 'upper');
  assert.ok(exp.map.deco.some((d) => d === DECO.VOID), '吹き抜けがある');
  assert.ok(exp.hero.tx < exp.map.w / 2, '西の大階段から上ると、上の階の西がわ');
  assert.ok(exp.castleCache[2], '下の階は、しまってある');
  assert.equal(exp.map.tileAt(exp.map.stairs.x, exp.map.stairs.y), TILE.STAIRS, '次の階層への階段');
  const up = bfsDistances(exp.map.w, exp.map.h, (x, y) => exp.map.isWalkable(x, y), exp.hero.tx, exp.hero.ty);
  assert.ok(up[exp.map.stairs.y * exp.map.w + exp.map.stairs.x] >= 0, '次の階段へ行ける（西からでも）');
  assert.ok(exp.castleLv.pits.length >= 3, '落とし穴');

  // ---- 落とし穴：真下の階へ。下の階はそのまま（見張りがいない・子の顔ぶれも同じ） ----
  const upperMap = exp.map;
  const pit = exp.castleLv.pits[0];
  warpHero(exp, pit.x, pit.y);
  exp.castleStepPit(pit.x, pit.y);
  exp.busySec = 0;
  exp.castleTick();
  assert.equal(run.floor, 2, '落ちて、下の階へ');
  assert.equal(exp.castleLv.level, 'lower');
  assert.ok(!exp.units.some((u) => u.watchPost), '倒した見張りは、もどってこない');
  assert.deepEqual(exp.units.filter((u) => u.kind === 'enemy').map((u) => u.id).sort(), kept, '下の階の子は、そのまま');
  assert.ok(Math.abs(exp.hero.tx - pit.x) + Math.abs(exp.hero.ty - pit.y) < 30, '真下のあたりに落ちる');
  assert.ok(exp.castleCache[3], '上の階は、しまってある');

  // ---- もう一度上ると、同じ上の階（ふさがった落とし穴は、もうない） ----
  warpHero(exp, east.x, east.y);
  exp.descend();
  assert.equal(run.floor, 3);
  assert.equal(exp.map, upperMap, '同じ上の階');
  assert.ok(exp.hero.tx > exp.map.w / 2, '東の大階段から上ると、東がわ');
  assert.ok(!exp.castleLv.pits.some((p) => p.x === pit.x && p.y === pit.y), '落ちた穴は、ふさがる');

  // ---- 吹き抜けの縁で果てる → 抱きついた子と一緒に落ちる ----
  let edge = null;
  for (let y = 1; y < exp.map.h - 1 && !edge; y++) for (let x = 1; x < exp.map.w - 1 && !edge; x++) {
    if (exp.map.tileAt(x, y) !== TILE.FLOOR || exp.unitAt(x, y)) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => exp.map.decoAt(x + dx, y + dy) === DECO.VOID)) edge = { x, y };
  }
  assert.ok(edge, '吹き抜けの縁');
  warpHero(exp, edge.x, edge.y);
  const spot = exp.castleFreeNear(edge.x, edge.y);
  const girl = exp.spawnEnemy(exp.units.find((u) => u.kind === 'enemy')?.speciesId ?? 'bellGirl', spot.x, spot.y);
  const rnd = Math.random;
  Math.random = () => 0.1;   // 落とされる・抱きつき
  try { exp.castleClimaxFall(); } finally { Math.random = rnd; }
  assert.equal(exp.castlePending?.reason, 'hug');
  exp.busySec = 0;
  exp.castleTick();
  assert.equal(run.floor, 2, '縁から落とされた');
  assert.ok(exp.units.includes(girl), '抱きついた子も、一緒に下の階へ');
  assert.ok(Math.max(Math.abs(girl.tx - exp.hero.tx), Math.abs(girl.ty - exp.hero.ty)) <= 3, 'そばにいる');

  // ---- 上の階の奥の階段で、次の階層へ（しまってあった階は忘れる） ----
  warpHero(exp, east.x, east.y);
  exp.descend();
  assert.equal(run.floor, 3);
  warpHero(exp, exp.map.stairs.x, exp.map.stairs.y);
  exp.descend();
  if (exp.pendingDetour) exp.resolveDetour(exp.pendingDetour.options[0]?.id ?? null);
  assert.equal(run.floor, 4, '第 3 階層へ');
  assert.equal(exp.castleLv.level, 'lower');
  assert.deepEqual(Object.keys(exp.castleCache), [], '前の階層は、忘れる');
}

// ---- 城門前（1 枚。庭）と、最上階 ----
{
  const { exp } = setup(1);
  assert.equal(exp.castleLv.level, 'single');
  assert.ok(!exp.map.deco.some((d) => d === DECO.VOID));
  assert.ok(exp.brothel.castle.rooms.every((r) => r.kind === 'garden'), '城門前は庭');
  const t = setup(10);
  assert.ok(t.exp.units.some((u) => u.boss), '最上階に、城の主');
}

// ---- 城の主の声：はじめて来た階だけ ----
{
  const { exp, run } = setup(2);
  assert.ok(run.castleVoiced.servants);
}
console.log('castle levels: ok');
