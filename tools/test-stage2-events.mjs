// File: tools/test-stage2-events.mjs
// 2026-11-21：ステージ 2 のイベント。お尻シーフ「お尻を追いかけて」と、ボス戦「姫の舞踏会」（docs/stage2/design.md 11 章）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { choiceFor } from '../src/data/enemyDialogue.js';
import { weakMul } from '../src/battle/weakness.js';
import { treeState } from '../src/battle/skillTree.js';
import { clonesOf } from '../src/battle/girls/princess.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';

const kit = (id) => GIRL_KITS[id];
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));

/** 行き止まりのある階（ステージ 2）。敵は空にする。始まりから 14 歩までに、行き止まりがある階だけ（主人公が追わないと、彼女は、遠い所へ着く前に飽きる） */
function floorWithDeadEnds() {
  for (let seed = 1; seed < 80; seed++) {
    const save = createDefaultSave();
    save.currentRun.stageId = 'meadow';
    save.currentRun.seed = seed * 7717;
    save.currentRun.nextTerrain = 'forest';   // 行き止まりが、いちばん多い地形（2026-12-31：地形がふえると、くじで別の階になっていた）
    Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
    const exp = new Exploration(B, save);
    exp.startFloor(2);
    const far = bfsDistances(exp.map.w, exp.map.h, exp.walk, exp.hero.tx, exp.hero.ty);
    if (exp.map.deadEnds.length < 2 || !exp.map.deadEnds.some((d) => far[d.y * exp.map.w + d.x] >= 0 && far[d.y * exp.map.w + d.x] <= 14)) continue;
    exp.units = exp.units.filter((u) => u.kind === 'hero');
    exp.map.isVisible = () => true;
    exp.combat.on('later', ({ fn }) => fn());
    return { save, exp, c: exp.combat, hero: exp.hero };
  }
  throw new Error('行き止まりのある階が無い');
}

// ---- お尻シーフ「お尻を追いかけて」 ----
assert.ok(choiceFor('hipThief', 'hthHame')?.intro.includes('許して'), 'イベントの誘い「許して～♡」');
assert.ok(choiceFor('hipThief', 'hthAsk'), 'ふつうの誘いも、そのまま');
{
  const t = floorWithDeadEnds();
  const hero = t.hero;
  const spot = t.exp.freeNear(hero.tx, hero.ty);
  const e = t.exp.spawnEnemy('hipThief', spot.x, spot.y, 30);
  // 見つかると、お尻を見せて逃げ出す
  withRandom(0, () => kit('hipThief').act.call(t.c, e));
  assert.equal(e.hthEvent?.phase, 'flee', '逃げ出した');
  const target = e.hthEvent.target;
  assert.ok(t.exp.map.deadEnds.some((d) => d.x === target.x && d.y === target.y), '行き止まりへ');
  // 主人公は追わない（その場）。彼女は行き止まりへ着いて、待つ
  for (let i = 0; i < 200 && e.hthEvent.phase === 'flee'; i++) { t.exp.turnCount += 1; kit('hipThief').act.call(t.c, e); }
  assert.equal(e.hthEvent.phase, 'wait', '行き止まりの奥で待つ');
  assert.deepEqual({ x: e.tx, y: e.ty }, target);
  // 追いつめて、隣に立つ：「許して～♡」
  const mouth = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([dx, dy]) => ({ x: e.tx + dx, y: e.ty + dy })).find((p) => t.exp.map.isWalkable(p.x, p.y));
  hero.moveTo(mouth.x, mouth.y);
  let used = null;
  const useSkill = t.c.useSkill.bind(t.c);
  t.c.useSkill = (u, id, ctx) => { used = id; };
  kit('hipThief').act.call(t.c, e);
  assert.equal(used, 'hthHame', '追いつめると、イベント限定技（誘いつき）');
  // 断らなかった：入れ替えられて、奥へ
  kit('hipThief').choice.call(t.c, e, 'hthHame', 'timeout');
  assert.deepEqual({ x: hero.tx, y: hero.ty }, target, '入れ替えられて、行き止まりの奥へ');
  assert.equal(kit('hipThief').skillGate.call(t.c, e, 'hthHame', { accepted: false, timeout: true, resisted: false }), true, '黙っていたら、技は止まらない');
  assert.ok(t.c.mpSpent() === false && t.c.hs.mp <= t.c.mpFloor() + 1, '果てるところまで搾る（MP を尽きる寸前に）');
  // おしりでハメハメ：専用の永続デバフ・ウェブ・消える
  const w0 = weakMul(t.c.p, 'hipHame');
  const pts0 = Object.values(treeState(t.c.p, 'hipThief')?.pts ?? {}).reduce((a, b) => a + b, 0);
  kit('hipThief').skillHit.call(t.c, e, { skillId: 'hthHame' });
  assert.equal(e.hthEvent.phase, 'hame', '1 回目のあと、まだ続く');
  assert.ok(t.exp.units.includes(e), 'まだ消えない');
  // 2 回目・3 回目：果てる演出が終わったら、すぐ次（realtime）
  const rounds = [];
  t.c.useSkill = (u, id, ctx) => { rounds.push(id); kit('hipThief').skillGate.call(t.c, u, id, { timeout: true }); kit('hipThief').skillHit.call(t.c, u, { skillId: id }); };
  for (let i = 0; i < 10 && e.hthEvent?.phase !== 'done'; i++) kit('hipThief').realtime.call(t.c, 1);
  assert.deepEqual(rounds, ['hthHame', 'hthHame'], '3 回つづけて（あと 2 回）');
  assert.equal(e.hthRound, 3);
  assert.ok(t.c.strikePlan('hthHame', false, e).beats > B.girls.hipThief.event.roundBeats[0], '回を追うごとに、拍が多い');
  assert.ok(weakMul(t.c.p, 'hipHame') > w0, '「お尻にハメられ癖」がこびりつく');
  const pts1 = Object.values(treeState(t.c.p, 'hipThief')?.pts ?? {}).reduce((a, b) => a + b, 0);
  assert.ok(pts1 - pts0 >= 9 * 3 - 1, `ウェブが大きく進む（+${pts1 - pts0}）`);
  assert.ok(!t.exp.units.includes(e), 'イベントのあと、お尻シーフは消える');
  // 専用の永続デバフ：お尻の攻めで吸われる量。壁ぎわでは倍
  const open = t.c.weakDrainMul('hip');
  assert.ok(t.c.heroAtWall(), 'いまは行き止まりの奥');
  const walk = t.exp.map.isWalkable.bind(t.exp.map);
  t.exp.map.isWalkable = () => true;
  const field = t.c.weakDrainMul('hip');
  t.exp.map.isWalkable = walk;
  assert.ok(open > field, '壁ぎわ・行き止まりでは、さらに吸われる');
  // 1 階に 1 回
  const e2 = t.exp.spawnEnemy('hipThief', mouth.x, mouth.y + 0, 30) ?? t.exp.spawnEnemy('hipThief', t.exp.freeNear(hero.tx, hero.ty).x, t.exp.freeNear(hero.tx, hero.ty).y, 30);
  withRandom(0, () => kit('hipThief').act.call(t.c, e2));
  assert.ok(!e2.hthEvent, '同じ階では、もう起きない');
  t.c.useSkill = useSkill;
}
{
  // 断ると：技はやめて、すねて消える
  const t = floorWithDeadEnds();
  const spot = t.exp.freeNear(t.hero.tx, t.hero.ty);
  const e = t.exp.spawnEnemy('hipThief', spot.x, spot.y, 30);
  withRandom(0, () => kit('hipThief').act.call(t.c, e));
  const w0 = weakMul(t.c.p, 'hipHame');
  assert.equal(kit('hipThief').skillGate.call(t.c, e, 'hthHame', { resisted: true }), false, '断ると、技はやめる');
  assert.equal(weakMul(t.c.p, 'hipHame'), w0, '何もこびりつかない');
  assert.ok(!t.exp.units.includes(e), '断っても、イベントのあと消える');
}
{
  // 追いかけてこない：飽きて、イベントをやめる（消えない。ふつうに戻る）
  const t = floorWithDeadEnds();
  const spot = t.exp.freeNear(t.hero.tx, t.hero.ty);
  const e = t.exp.spawnEnemy('hipThief', spot.x, spot.y, 30);
  withRandom(0, () => kit('hipThief').act.call(t.c, e));
  assert.ok(e.hthEvent, '逃げ出した');
  t.hero.moveTo(e.tx + 30, e.ty);
  e.moveTo(t.hero.tx - 20, t.hero.ty);
  t.c.useSkill = () => {};
  for (let i = 0; i <= B.girls.hipThief.event.boredTurns + 1 && e.hthEvent; i++) kit('hipThief').act.call(t.c, e);
  assert.equal(e.hthEvent, null, '飽きて、イベントをやめる');
  assert.ok(t.exp.units.includes(e), '消えずに、ふつうに戻る');
}
{
  // ふつうの技の重みには、イベント限定技は出ない
  const t = floorWithDeadEnds();
  const e = t.exp.spawnEnemy('hipThief', t.exp.freeNear(t.hero.tx, t.hero.ty).x, t.exp.freeNear(t.hero.tx, t.hero.ty).y, 30);
  const acts = [{ skillId: 'hthHame', weight: 5 }];
  kit('hipThief').weights.call(t.c, e, acts, 1);
  assert.equal(acts[0].weight, 0, 'イベントでしか使わない');
}

// ---- ボス戦「姫の舞踏会」 ----
{
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  const last = exp.dcfg.floorsPerDungeon;
  save.currentRun.floor = last;
  exp.startFloor(last);
  exp.map.isVisible = () => true;
  const c = exp.combat;
  c.on('later', ({ fn }) => fn());
  const boss = exp.units.find((u) => u.boss);
  const A = B.girls.princess.ball;
  let used = [];
  c.useSkill = (u, id) => { used.push({ u, id }); };
  // 第一幕：玉座から動かず、分身を呼ぶ
  const throne = { x: boss.tx, y: boss.ty };
  kit('princess').act.call(c, boss);
  assert.equal(boss.himeAct, 1, '第一幕');
  for (let i = 0; i < 12; i++) { exp.turnCount += 1; kit('princess').act.call(c, boss); }
  assert.deepEqual({ x: boss.tx, y: boss.ty }, throne, '主人公が遠いうちは、玉座から動かない');
  assert.equal(clonesOf(c).length, A.max1, `分身を呼ぶ（${A.max1} 体まで）`);
  assert.ok(clonesOf(c).every((u) => u.decoyLook === 'ghost'), '第一幕の分身は、透けている');
  // 第二幕：HP 50% で、仮面舞踏会
  boss.hp = Math.floor(boss.maxHp * 0.45);
  kit('princess').damaged.call(c, boss);
  assert.equal(boss.himeAct, 2, '第二幕');
  assert.equal(clonesOf(c).length, A.max2, '分身がそろう');
  assert.ok(clonesOf(c).every((u) => u.decoyLook == null && u.name === boss.name), 'みな同じ姿・同じ名前');
  // 分身を叩いた：はずれ。その分身にキスされる
  const cl = clonesOf(c)[0];
  exp.hero.moveTo(cl.tx, cl.ty + 1 <= exp.map.h ? cl.ty + 1 : cl.ty - 1);
  if (!exp.map.isWalkable(exp.hero.tx, exp.hero.ty)) exp.hero.moveTo(exp.freeNear(cl.tx, cl.ty).x, exp.freeNear(cl.tx, cl.ty).y);
  used = [];
  kit('princess').damaged.call(c, cl);
  if (cheb(cl, exp.hero) <= 1) assert.ok(used.some((x) => x.u === cl && x.id === 'himeKiss'), 'はずれ♡：分身にキスされる');
  // 本物の王冠がきらめく（手がかり）
  let sparkled = false;
  c.on('fx', (f) => { if (f.type === 'callout' && f.text === 'きらっ') sparkled = true; });
  for (let i = 0; i < A.hintEvery + 1; i++) { exp.turnCount += 1; kit('princess').act.call(c, boss); }
  assert.ok(sparkled, '本物の王冠が、きらめく');
  // 終幕：HP 20% で、突進してバキュームキス
  boss.hp = Math.floor(boss.maxHp * 0.15);
  kit('princess').damaged.call(c, boss);
  assert.equal(boss.himeAct, 3, '終幕');
  exp.hero.moveTo(exp.map.start.x, exp.map.start.y);
  const d0 = cheb(boss, exp.hero);
  exp.turnCount += 1;
  kit('princess').act.call(c, boss);
  assert.ok(cheb(boss, exp.hero) < d0, '突進してくる');
  used = [];
  const p = exp.freeNear(boss.tx, boss.ty);
  exp.hero.moveTo(p.x, p.y);
  exp.turnCount += 10;
  kit('princess').act.call(c, boss);
  assert.ok(used.some((x) => x.id === 'himeVacuum'), '隣で、バキュームキス');
  const plain = c.strikePlan('himeVacuum', false, boss).beats;
  assert.ok(plain >= B.charmStrike.skillBeats + A.rushBeats, '終幕のバキュームキスは、長い');
  // 本体が倒れた：分身も消える
  kit('princess').killed.call(c, boss);
  assert.equal(clonesOf(c).length, 0, '分身も消える');
}

console.log('stage2 events: ok');
