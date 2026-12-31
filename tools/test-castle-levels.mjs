// 淫魔城の作り直し（2026-12-05）：6 階層・10 枚。下の階の大階段（西・東。幅 5・10 段を歩いて上る。見張り）・上の階は下の階と同じ間取りで、吹き抜けがたくさん（下の階が見え、下の子は動いている）・行き来しても階が残る
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { climbOk, levelAt, stairAt } from '../src/dungeon/levels.js';
import { CASTLE_FLOOR_ORDER, CASTLE_TIERS, castleLevelOf, brothelFloorOf } from '../src/data/brothelFloors.js';
import { stairsVerb } from '../src/data/stages.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';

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

// 大階段を上りきる・下りきる（踊り場に立つ）
const stepHall = (exp, x, y) => { warpHero(exp, x, y); exp.castleStepHall(x, y); exp.busySec = 0; exp.castleTick(); };

for (let rep = 0; rep < 4; rep++) {
  // ---- 下の階：西と東の大階段（幅 5・10 段）。どちらにも見張り。どちらも行ける ----
  const { exp, run } = setup(2);
  const L = exp.castleLv;
  assert.equal(L.level, 'lower');
  assert.equal(L.halls.length, 2, '大階段は 2 つ');
  const [west, east] = L.halls;
  assert.ok(west.x1 < east.x0 && west.side === 'west' && east.side === 'east');
  const m = exp.map;
  for (const sh of L.halls) {
    assert.equal(sh.x1 - sh.x0 + 1, 5, '幅 5 マス');
    assert.equal(sh.yBot - sh.yTop - 1, 10, '10 段');
    for (let x = sh.x0; x <= sh.x1; x++) {
      assert.equal(levelAt(m, x, sh.yBot), 0, '下の踊り場は床の高さ');
      assert.equal(levelAt(m, x, sh.yTop), 10, '上の踊り場は 10 段上');
      for (let y = sh.yBot; y > sh.yTop; y--) assert.ok(climbOk(m, x, y, x, y - 1), `${x},${y} から 1 段上れる`);
      for (let y = sh.yTop + 1; y < sh.yBot; y++) assert.ok(stairAt(m, x, y), '段');
    }
    assert.ok(!climbOk(m, sh.cx, sh.yTop + 2, sh.cx, sh.yTop), '段を飛ばして上の踊り場へは行けない');
  }
  assert.ok(!m.tiles.some((t) => t === TILE.STAIRS), '下の階に、出口の階段は無い');
  const dist = bfsDistances(m.w, m.h, (x, y) => m.isWalkable(x, y), exp.hero.tx, exp.hero.ty);
  for (const sh of L.halls) assert.ok(dist[sh.yBot * m.w + sh.cx] >= 0, '大階段の下へ行ける');
  const watchers = exp.units.filter((u) => u.watchPost);
  assert.equal(watchers.length, 2, '見張りは 1 人ずつ');
  assert.equal(watchers.filter((u) => u.watchPost.strong).length, 1, '片方は、もっと強い');
  assert.ok(watchers.every((u) => u.name.startsWith('見張り・') && u.elite), '見張りはエリート');

  // 見張りがいると、段へ踏み出せない
  const foot = { x: west.x0 === west.cx ? west.x1 : west.x0, y: west.yBot };
  warpHero(exp, foot.x, foot.y);
  assert.ok(exp.castleStairGuard(foot.x, foot.y, foot.x, foot.y - 1), '見張りがいると、通せんぼ');
  // 見張りを倒すと、段へ。上りきると、上の階の同じマス
  for (const u of watchers) exp.removeUnit(u);
  exp.combat.bound = null;
  assert.ok(!exp.castleStairGuard(foot.x, foot.y, foot.x, foot.y - 1));
  const kept = exp.units.filter((u) => u.kind === 'enemy').map((u) => u.id).sort();
  stepHall(exp, foot.x, west.yTop);
  assert.equal(run.floor, 3, '上の階へ');
  assert.equal(exp.castleLv.level, 'upper');
  assert.deepEqual([exp.hero.tx, exp.hero.ty], [foot.x, west.yTop], '上りきったマスに、そのまま出る');
  const um = exp.map;
  assert.equal(levelAt(um, foot.x, west.yTop), 0, '上の階では、床の高さ');
  assert.equal(levelAt(um, foot.x, west.yBot), -10, '上の階からは、下りる段');
  assert.ok(um.deco.some((d) => d === DECO.VOID), '吹き抜けがある');
  assert.ok(exp.castleCache[2], '下の階は、しまってある');
  assert.equal(um.tileAt(um.stairs.x, um.stairs.y), TILE.STAIRS, '次の階層への階段');
  const up = bfsDistances(um.w, um.h, (x, y) => um.isWalkable(x, y), exp.hero.tx, exp.hero.ty);
  assert.ok(up[um.stairs.y * um.w + um.stairs.x] >= 0, '次の階段へ行ける（西からでも）');
  assert.ok(up[east.yTop * um.w + east.cx] >= 0, '東の大階段の上へも行ける');
  assert.ok(!('pits' in exp.castleLv), '落とし穴は、やめた');
  // 上の階は、下の階と同じ間取り：柱・大階段の位置がそろう。吹き抜けがたくさん
  const lm = exp.castleCache[2].f.map;
  assert.ok(exp.castleLv.atrium.length >= 3, '吹き抜けがたくさん');
  let pillars = 0;
  for (const r of um.rooms) for (const q of r.pillars ?? []) {
    pillars++;
    assert.equal(lm.tileAt(q.x, q.y), TILE.WALL, '下の階の柱');
    assert.equal(um.tileAt(q.x, q.y), TILE.WALL, '上の階の、同じ所の柱');
  }
  assert.ok(pillars > 0, '柱がある');
  for (const A of exp.castleLv.atrium) {
    let under = 0;
    for (let y = A.y0; y <= A.y1; y++) for (let x = A.x0; x <= A.x1; x++) if (um.decoAt(x, y) === DECO.VOID && lm.isWalkable(x, y)) under++;
    assert.ok(under > 0, '吹き抜けの下は、下の階の部屋の床');
  }
  // 上の階にいるあいだも、下の階の子は動く
  const below = exp.castleBelow();
  assert.ok(below && below.map === lm, '下の階を読みこんでいる');
  const before = below.units.map((u) => u.tx * 1000 + u.ty).join();
  for (let k = 0; k < 6; k++) exp.castleBelowTurn();
  assert.notEqual(below.units.map((u) => u.tx * 1000 + u.ty).join(), before, '下の階の子が動いた');
  assert.ok(below.units.every((u) => lm.isWalkable(u.tx, u.ty)), '下の階の床の上');

  // 上の階で段を下りきると、下の階の階段の下
  stepHall(exp, east.cx, east.yBot);
  assert.equal(run.floor, 2, '下りきって、下の階へ');
  assert.ok(Math.abs(exp.hero.tx - east.cx) + Math.abs(exp.hero.ty - east.yBot) <= 3, '階段の下に出る（ふさがっていれば、となり）');
  stepHall(exp, east.cx, east.yTop);
  assert.equal(run.floor, 3);
  assert.equal(exp.map, um, '同じ上の階');

  // ---- 吹き抜けの縁から押されて、真下へ。下の階はそのまま（見張りがいない・子の顔ぶれも同じ） ----
  const pit = (() => { for (let y = 1; y < um.h - 1; y++) for (let x = 1; x < um.w - 1; x++) if (um.tileAt(x, y) === TILE.FLOOR && !exp.unitAt(x, y) && um.decoAt(x, y - 1) === DECO.VOID) return { x, y }; return null; })();
  assert.ok(pit, '吹き抜けの縁');
  warpHero(exp, pit.x, pit.y);
  exp.castlePending = { reason: 'push' };
  exp.busySec = 0;
  exp.castleTick();
  assert.equal(run.floor, 2, '落ちて、下の階へ');
  assert.equal(exp.castleLv.level, 'lower');
  assert.ok(!exp.units.some((u) => u.watchPost), '倒した見張りは、もどってこない');
  assert.deepEqual(exp.units.filter((u) => u.kind === 'enemy').map((u) => u.id).sort(), kept, '下の階の子は、そのまま');
  assert.ok(Math.abs(exp.hero.tx - pit.x) + Math.abs(exp.hero.ty - pit.y) <= 4, '真下に落ちる（同じ間取り）');
  assert.ok(exp.castleCache[3], '上の階は、しまってある');

  // ---- もう一度上ると、同じ上の階 ----
  stepHall(exp, east.cx, east.yTop);
  assert.equal(run.floor, 3);
  assert.equal(exp.map, um, '同じ上の階');
  assert.ok(exp.hero.tx > exp.map.w / 2, '東の大階段から上ると、東がわ');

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
  const hugger = exp.castlePending.by;
  exp.busySec = 0;
  exp.castleTick();
  assert.equal(run.floor, 2, '縁から落とされた');
  assert.ok(girl && exp.units.includes(hugger), '抱きついた子も、一緒に下の階へ');
  assert.ok(Math.max(Math.abs(hugger.tx - exp.hero.tx), Math.abs(hugger.ty - exp.hero.ty)) <= 3, 'そばにいる');

  // ---- 上の階の奥の階段で、次の階層へ（しまってあった階は忘れる） ----
  stepHall(exp, west.cx, west.yTop);
  assert.equal(run.floor, 3);
  warpHero(exp, exp.map.stairs.x, exp.map.stairs.y);
  exp.descend();
  if (exp.save.currentRun.floor === 3) exp.descend();   // 階段番のエリート（一度だけ引き止める）
  assert.equal(run.floor, 4, '第 3 階層へ');
  assert.equal(exp.castleLv.level, 'lower');
  assert.deepEqual(Object.keys(exp.castleCache), [], '前の階層は、忘れる');
}

// ---- 角の置き物：となりの壁は、床に面した壁（黒くならない） ----
{
  let n = 0;
  for (let f = 2; f <= 9; f++) {
  const { exp } = setup(f);
  const m = exp.map;
  for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
    const i = y * m.w + x;
    if (m.tiles[i] !== TILE.WALL || !m.openDeco?.has(m.deco[i])) continue;
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [-1, -1], [1, -1]]) {
      const k = (y + dy) * m.w + x + dx;
      if (m.tiles[k] === TILE.WALL && !m.openDeco.has(m.deco[k])) { assert.equal(m.edge[k], 1, '置き物のとなりの壁は描く'); n++; }
    }
  }
  }
  assert.ok(n > 0, '置き物が壁ぎわにある');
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

// ---- 続きから上の階で始める：下の階を先に作って、読みこんでおく ----
{
  const { exp, run } = setup(5);
  assert.equal(run.floor, 5);
  assert.equal(exp.castleLv.level, 'upper');
  assert.ok(exp.castleCache[4], '下の階を、先に作った');
  assert.ok(exp.castleBelow()?.units.some((u) => u.kind === 'enemy'), '下の階の子がいる');
  assert.ok(exp.castleCache[4].units.some((u) => u.watchPost), '下の階には見張りもいる');
  assert.ok(exp.units.includes(exp.hero) && exp.hero.tx === exp.hero.tx, '主人公は上の階');
  stepHall(exp, exp.castleLv.halls[0].cx, exp.castleLv.halls[0].yBot);
  assert.equal(run.floor, 4, '大階段を下りると、先に作った下の階');
}

// ---- 城門前：生け垣のすき間（見通しは通る） ----
{
  const { exp } = setup(1);
  assert.ok(exp.map.deco.some((d, k) => d === DECO.HEDGE && exp.map.tiles[k] === TILE.WALL), '生け垣のすき間がある');
  assert.ok((exp.map.dcfg?.fovRadius ?? 0) >= 14, '城門前は見通しがよい');
}

// ---- 城の主の声：はじめて来た階だけ ----
{
  const { exp, run } = setup(2);
  assert.ok(run.castleVoiced.servants);
}
// ---- ふみ出す瞬間に、大階段から来た子が、そのマスに着いた：重ならずに、その場で止まる（2026-12-31。自動プレイの見張りが見つけた） ----
{
  const { exp } = setup(2);
  const hero = exp.hero, girl = exp.units.find((u) => u.kind === 'enemy' && !u.watchPost);
  exp.units = [hero];
  const dir = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => exp.moveWalled(dx, dy) === undefined);
  const nx = hero.tx + dir[0], ny = hero.ty + dir[1], from = [hero.tx, hero.ty], turn = exp.turnCount;
  exp.castleCrossTurn = () => { if (!exp.units.includes(girl)) { Object.assign(girl, { tx: nx, ty: ny, fromX: nx, fromY: ny }); exp.units.push(girl); } };
  exp.enemiesAct = () => {};
  exp.moveHindered = () => null;
  assert.equal(exp.doMove(...dir, false), true, 'ターンは進む');
  assert.deepEqual([hero.tx, hero.ty], from, '主人公は、その場で止まる');
  assert.equal(exp.turnCount, turn + 1);
}
console.log('castle levels: ok');
