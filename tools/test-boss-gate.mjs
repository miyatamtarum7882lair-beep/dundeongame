// File: tools/test-boss-gate.mjs
// ボスが出口を守る（2026-12-28。src/dungeon/explore/bossGate.js）
//   ボスのいるステージの最後の階は、ボスを倒すまで階段が無い。倒すと、決まった場所に現れる。ボスのいないステージは、前のまま
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { healShare } from '../src/battle/enemyStats.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';

const WITH_BOSS = ['meadow', 'district', 'mansion', 'brothel', 'academy'];
const NO_BOSS = ['dungeon', 'east'];

function lastFloor(stageId, seed, { detour = null } = {}) {
  const save = createDefaultSave();
  Object.assign(save.currentRun, { stageId, seed, detour });
  Object.assign(save.currentRun.hero, { level: 5000, hpLevel: 5000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  const logs = [];
  exp.on('log', (kind) => logs.push(kind));
  exp.combat.on('log', (kind) => logs.push(kind));
  const opened = [];
  exp.on('bossGateOpen', (e) => opened.push(e));
  exp.startFloor(B.stages[stageId].dungeon?.floorsPerDungeon ?? B.dungeon.floorsPerDungeon);
  return { exp, save, logs, opened };
}
const stairs = (exp) => exp.map.tiles.reduce((n, t) => n + (t === TILE.STAIRS ? 1 : 0), 0);

for (const id of WITH_BOSS) {
  const spots = new Set();
  for (let i = 0; i < 6; i++) {
    const { exp, logs, opened } = lastFloor(id, 31 + i * 97, { detour: i % 2 ? 'quiet' : null });
    const G = exp.bossGate;
    const boss = exp.gateBoss();
    assert.ok(boss, `${id}：ボスがいる（静かな回廊でも、消えない）`);
    assert.ok(G && !G.open && exp.bossGateShut(), `${id}：出口は、まだ無い`);
    assert.equal(stairs(exp), 0, `${id}：どこにも階段が無い`);
    assert.equal(exp.map.stairs, null);
    assert.ok(logs.includes('bossGateShut'), `${id}：倒すと階段が出る、と知らせる`);

    // 場所：玉座のあるステージは玉座のそば、無いカジノは、いつも同じマス
    const seat = exp.map.bossSpot;
    if (seat) assert.ok(Math.max(Math.abs(G.x - seat.x), Math.abs(G.y - seat.y)) <= 4, `${id}：玉座のそば（${G.x - seat.x},${G.y - seat.y}）`);
    else spots.add(`${G.x},${G.y}`);
    const d = bfsDistances(exp.map.w, exp.map.h, (x, y) => exp.map.isWalkable(x, y), exp.hero.tx, exp.hero.ty);
    assert.ok(d[G.y * exp.map.w + G.x] >= 0, `${id}：歩いて行ける`);

    // 倒すまでは、階段の気配・首輪・道しるべでも、分からない
    exp.revealStairs(null);
    exp.revealStairs('guide');
    exp.revealWholeMap();
    assert.equal(exp.stairsRevealed, false, `${id}：無い階段の場所は、出さない`);
    // ほかの子を倒しても、開かない
    const other = exp.units.find((u) => u.kind === 'enemy' && !u.boss);
    if (other) exp.removeUnit(other);
    exp.tickBossGate();
    assert.ok(exp.bossGateShut(), `${id}：ほかの子では、開かない`);

    // ボスを倒す（戦いの決まりどおりに。経験値・雪辱ポイントなども動く）
    boss.hp = 0;
    exp.combat.killEnemy(boss, 0);
    assert.ok(G.open && !exp.bossGateShut(), `${id}：倒すと開く`);
    assert.equal(stairs(exp), 1);
    assert.equal(exp.map.tileAt(G.x, G.y), TILE.STAIRS);
    assert.equal(exp.map.decoAt(G.x, G.y), DECO.NONE);
    assert.deepEqual(exp.map.stairs, { x: G.x, y: G.y });
    assert.ok(exp.stairsRevealed && exp.map.explored[G.y * exp.map.w + G.x], `${id}：地図に出る`);
    assert.ok(!exp.floorTraps.some((t) => t.x === G.x && t.y === G.y), `${id}：階段の下に罠が無い`);
    assert.equal(opened.length, 1, `${id}：知らせは 1 回`);
    exp.tickBossGate();
    assert.equal(opened.length, 1);
  }
  if (spots.size) assert.equal(spots.size, 1, `${id}：いつも同じ場所（${[...spots].join(' / ')}）`);
}

// 上に乗って降りると、クリア
{
  const { exp } = lastFloor('meadow', 5);
  let cleared = false;
  exp.on('dungeonClear', () => { cleared = true; });
  const G = exp.bossGate;
  exp.hero.moveTo(G.x, G.y);
  exp.refresh();
  assert.equal(exp.onStairs, false, 'まだ、ただの床');
  exp.combat.killEnemy(exp.gateBoss(), 0);
  assert.equal(exp.onStairs, true, '出てくる所に立っていたら、そのまま乗っている');
  exp.descend();
  assert.ok(cleared, 'ボスを倒して、出口から出た');
}

// 倒す以外の形でボスがいなくなっても、閉じこめられない
{
  const { exp } = lastFloor('mansion', 8);
  exp.units = exp.units.filter((u) => !u.boss);
  exp.tickBossGate();
  assert.ok(!exp.bossGateShut() && stairs(exp) === 1);
}

// ボスのいないステージの最後の階・ボスのいる階より前は、はじめから階段がある
for (const id of NO_BOSS) {
  const { exp } = lastFloor(id, 3);
  assert.equal(exp.bossGate, null, `${id}：ボスはいない`);
  assert.equal(stairs(exp), 1);
}
{
  const { exp } = lastFloor('meadow', 3);
  assert.ok(exp.bossGate);
  exp.startFloor(1);
  assert.equal(exp.bossGate, null, '前の階のものは、残らない');
  assert.equal(stairs(exp), 1);
}

// ボスとの勝負の形（balance.bossFloor）：待ち合わせの場所・人数・息をととのえる・追っ手と挟み撃ちが無い
for (const id of WITH_BOSS) {
  const { exp } = lastFloor(id, 77);
  const C = exp.bossFloorCfg();
  const boss = exp.gateBoss(), G = exp.bossGate, h = exp.hero;
  assert.equal(exp.ambushes.length, 0, `${id}：挟み撃ちの通路は無い`);
  assert.equal(exp.waveQueue.length, 0, `${id}：あとから来る子は、待っていない`);
  const others = exp.units.filter((u) => u.kind === 'enemy' && !u.boss && !u.companionOf && !u.elite);
  assert.ok(others.length <= C.guards + 2, `${id}：まわりの子は少ない（${others.length} 人・上限 ${C.guards}）`);
  // 遠いあいだは、自分の場所で待つ（離れていたら、戻る）
  if (Math.max(Math.abs(h.tx - G.seat.x), Math.abs(h.ty - G.seat.y)) > C.wakeRange) {
    assert.equal(exp.bossSeatTurn(boss), true, `${id}：遠いあいだは、待つ`);
    assert.equal(G.met, false);
  }
  let met = 0;
  exp.on('bossMet', () => { met += 1; });
  h.tx = G.seat.x;   // 近くに来た（歩ける所かどうかは、ここでは見ない）
  h.ty = G.seat.y + 3;
  assert.equal(exp.bossSeatTurn(boss), false, `${id}：近づくと、戦いはじめる`);
  exp.bossSeatTurn(boss);
  assert.equal(met, 1, `${id}：知らせは 1 回`);
  // 回復は、ふつうの子より少ない（HP がふつうの子の何倍もあるので、割合のままだと、減らした分がもどってしまう）
  assert.equal(healShare(boss, B), B.enemy.bossHealMul);
  assert.equal(healShare({ boss: false }, B), 1);
  exp.combat.killEnemy(boss, 0);
  assert.equal(exp.bossFloorCfg().maxEnemies, 0, `${id}：倒したあとは、援軍が来ない`);
}

// 地図の印：分身とまぎれているあいだは、本物を示さない
{
  const { exp } = lastFloor('meadow', 9);
  const boss = exp.gateBoss();
  assert.ok(exp.bossMarkShown(boss), 'ボスの居場所は、地図に出る');
  Object.assign(boss, { masked: true, himeAct: 2 });
  assert.ok(!exp.bossMarkShown(boss), '仮面舞踏会：出ない');
  boss.himeAct = 3;
  assert.ok(exp.bossMarkShown(boss), '終幕：また出る');
}

// 息をととのえる：我慢が減ったまま・限界のまま来ても、満タンから。ボスのいない階では、そのまま
{
  const start = (floor, forced = false) => {
    const save = createDefaultSave();
    Object.assign(save.currentRun, { stageId: 'meadow', seed: 12, limit: { since: 0, budget: 0, spillT: 1, holdT: 1, begs: 0, begged: false }, pursuer: { speciesId: 'hipOnee', level: 10, name: 'お尻お姉さん', drained: 50, elite: null, forced } });
    Object.assign(save.currentRun.hero, { level: 5000, hpLevel: 5000, mp: 200, maxMp: 800 });
    const exp = new Exploration(B, save);
    exp.startFloor(floor);
    return { exp, run: save.currentRun };
  };
  const last = B.stages.meadow.dungeon.floorsPerDungeon;
  const a = start(last);
  assert.ok(a.run.hero.mp === a.run.hero.maxMp && !a.run.limit, 'ボスの階：我慢が満タン・限界が解ける');
  assert.equal(a.exp.pendingPursuer, null, 'ボスの階：匂いを追ってくる子は来ない');
  assert.ok(start(last, true).exp.pendingPursuer, '「かならず追ってくる」子は、ボスの階でも来る');
  const b = start(1);
  assert.ok(b.run.hero.mp < b.run.hero.maxMp && b.run.limit, 'ふつうの階：そのまま');
  assert.ok(b.exp.pendingPursuer, 'ふつうの階：追ってくる');
}

console.log('test-boss-gate: ok');
