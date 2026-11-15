// 余韻（MP の減り・堕ち度で短く）・分身の拘束・見とれた延長・冒険者を助ける表示
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { afterglowTurnsFor } from '../src/battle/climaxController.js';
import { ADVENTURERS } from '../src/data/adventurers.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(3);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.map.isWalkable = () => true;
  exp.walk = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.hazards = [];
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hero: exp.hero, p: save.persistent };
}
const put = (t, sp, dx, dy) => { t.exp.noTwin = true; try { return t.exp.spawnEnemy(sp, t.hero.tx + dx, t.hero.ty + dy, 10); } finally { t.exp.noTwin = false; } };
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

// ---- 余韻中は、敵に減らされる MP がかなり少ない ----
{
  const t = setup();
  assert.equal(t.c.afterglowCut(100), 100, 'ふだんはそのまま');
  t.c.climax.afterglowLeft = 3;
  assert.equal(t.c.afterglowCut(100), Math.round(100 * B.climax.afterglowDrainRate), '余韻中は少ない');
  assert.ok(B.climax.afterglowDrainRate <= 0.1);
  assert.equal(t.c.climax.drainScale(), B.climax.afterglowDrainRate, '技でも同じ');
}

// ---- 堕ち度が深いほど、余韻が短い ----
{
  const turnsAt = (fall) => {
    const t = setup();
    const cc = t.c.climax;
    const before = cc.getCount();
    cc.tryStart({ bound: true, mp: 0 });
    cc.phase = 'climax';
    t.p.runFall = fall;   // 絶頂でも堕ち度は進むので、終わる直前に決める
    cc.finish();
    return { got: cc.afterglowLeft, base: afterglowTurnsFor(before) };
  };
  const a = turnsAt(0);
  const b = turnsAt(3);
  const c = turnsAt(5);
  assert.equal(a.got, a.base, '堕ち度 0：ふつう');
  assert.ok(b.got < a.got && c.got <= b.got, `堕ち度で短く ${a.got} → ${b.got} → ${c.got}`);
  assert.ok(c.got >= B.climax.afterglowFallMin);
}

// ---- 分身：隣にいると、積極的に拘束してくる。消えると、その手もほどける ----
{
  const t = setup();
  const owner = put(t, 'lilacNeko', 4, 0);
  const n = t.c.spawnDecoys(owner, { n: 1, turns: 6, tell: 'none', look: 'clone', place: 'fixed', cellsOverride: [{ x: t.hero.tx + 1, y: t.hero.ty }] });
  assert.equal(n, 1);
  const d = t.c.decoysOf(owner)[0];
  // 選択肢は出さずに（拘束の技に選択肢があっても、画面が無いので抵抗として進む）
  t.c.offerChoice = () => false;
  withRandom(0, () => t.c.enemyDecide(d, { dist: 1, sees: true }));
  assert.ok(t.c.bound && t.c.bound.binders.some((b) => b.unit === d), '分身が拘束してきた');
  // 分身が消える：拘束もほどける
  t.c.decoyKilled(d, 0);
  assert.equal(t.c.bound, null, '抱きついていた分身が消えて、抜け出せた');
  // 離れている分身は、まっすぐ寄ってくる
  const n2 = t.c.spawnDecoys(owner, { n: 1, turns: 6, tell: 'none', look: 'clone', place: 'fixed', cellsOverride: [{ x: t.hero.tx + 3, y: t.hero.ty + 2 }] });
  assert.equal(n2, 1);
  const d2 = t.c.decoysOf(owner)[0];
  assert.equal(withRandom(0, () => t.c.enemyDecide(d2, { dist: 3, sees: true })), 'move');
}

// ---- 見とれて延びた秒数：二人がぐんぐん強くなる ----
{
  const t = setup();
  const a = put(t, 'kitten', 2, 0);
  const b = put(t, 'mikuGirl', 3, 0);
  const pb = t.c.bonds;
  const pair = pb.start(a, b);
  assert.ok(pair);
  const lv0 = a.level;
  const hp0 = a.maxHp;
  pb.gazeTick(pair, 1, 0.1);   // はじめて見とれた：+addSec
  assert.ok(pair.extraSec >= B.pairBond.gaze.addSec);
  pair.elapsed = B.pairBond.durationSec;   // ふつうの長さを超えた
  for (let i = 0; i < 4 * B.pairBond.gaze.overtime.beatSec * 10; i++) pb.overtimeTick(pair, 0.1);
  assert.ok(pair.overtimeBeats >= 3, `延長の拍 ${pair.overtimeBeats}`);
  assert.ok(a.level >= lv0 + 3 * B.pairBond.gaze.overtime.levelPerBeat, 'レベルがぐんと上がる');
  assert.ok(a.maxHp > hp0 * 1.3 && a.hp === a.maxHp, 'HP も増える');
  assert.ok(pair.overtimePower > 0.3, '完遂の強化も大きくなる');
}

// ---- 冒険者：助ける条件が足元に出る（狙われている／そばに来て／安心まで） ----
{
  const t = setup();
  t.exp.spawnAdventurer(ADVENTURERS[0], t.hero.tx + 1, t.hero.ty);
  const a = t.exp.units.find((u) => u.kind === 'adventurer');
  assert.ok(a, '冒険者');
  {
    a.adv.met = true;
    const g = put(t, 'kitten', 3, 0);
    t.exp.adventurersAct();
    assert.ok(a.adv.danger && a.adv.threatNear, '狙われている');
    t.exp.removeUnit(g);
    t.exp.adventurersAct();
    assert.ok(!a.adv.threatNear && a.adv.heroNear && a.adv.safe >= 1, '安心まで、あと少し');
  }
}
// ---- 溜め技：何の技か・届く範囲（床）が出る。届く範囲は広く、性能も高い ----
{
  const t = setup();
  const e = put(t, 'kissHunter', 3, 0);   // 範囲の無い技（範囲のある技は、範囲のほうが出る）
  const sk = (await import('../src/data/enemies.js')).ENEMIES_BY_ID.kissHunter.skills[0];
  e.intent = { kind: 'chargeUp', skillId: sk, step: 0, of: 2, range: t.c.chargeRangeOf(e, sk) };
  assert.equal(t.c.chargeRangeOf(e, sk), t.c.skillRangeOf(e, sk) + B.intentPlus.chargeUp.rangeAdd);
  e.charging = { skillId: sk, left: 2, dealt: 0, need: 999 };   // 溜めている
  t.c.planPlusIntents();
  assert.equal(e.telegraph?.kind, 'reach', '床に、届く範囲');
  assert.equal(e.telegraph.range, t.c.chargeRangeOf(e, sk));
  assert.ok(e.telegraph.tiles.some((x) => x.x === t.hero.tx && x.y === t.hero.ty), '主人公のいるマスも塗る');
  assert.equal(t.c.telegraphDodged(e, sk, {}), false, '届く範囲は、空振りの判定に使わない（距離で見る）');
  assert.ok(B.intentPlus.chargeUp.powerMul >= 5 && B.intentPlus.chargeUp.breakRate >= 0.4, '溜め技は強い・崩れにくい');
}

// ---- 味の好み：まだ濃くないうちは、MP が少なくても焦らす（あっさり好きは焦らさない） ----
{
  const { tasteOf } = await import('../src/data/expTaste.js');
  const { ENEMIES } = await import('../src/data/enemies.js');
  const rich = ENEMIES.find((x) => tasteOf(x.id).id === 'rich' && x.skills?.length);
  const fresh = ENEMIES.find((x) => tasteOf(x.id).id === 'fresh' && x.skills?.length);
  const t = setup();
  t.c.hs.mp = 5;   // MP はほとんど無い
  t.save.currentRun.expDensity = 0;
  const r = put(t, rich.id, 1, 0);
  const f = put(t, fresh.id, -1, 0);
  assert.equal(withRandom(0, () => t.c.tasteHolds(r)), true, '濃いめ好き：まだ薄いので焦らす');
  assert.equal(withRandom(0, () => t.c.tasteHolds(f)), false, 'あっさり好き：すぐ果てさせる');
  r.intent = { kind: 'special', skillId: rich.skills[0] };
  withRandom(0, () => t.c.markIntentEdge(r));
  assert.ok(r.intent.edge && r.intent.tasteEdge, '予告も焦らし（好み）');
  assert.equal(t.c.trySkillFinish(r, { edge: true, def: {}, skillId: rich.skills[0] }), false, 'とどめは刺さない');
  t.save.currentRun.expDensity = 999;
  assert.equal(withRandom(0, () => t.c.tasteHolds(r)), false, '濃くなったら、もう焦らさない');
}

// ---- 連続絶頂：解放されてから 12 ターン以内にまた絶頂すると ×N。吸われる量が増え、あの子たちが育つ ----
{
  const t = setup();
  const run = t.save.currentRun;
  run.lastClimaxEndTurn = t.exp.turnCount - 5;
  run.climaxChain = 1;
  assert.equal(t.c.climaxChainStart(), 2, '連続絶頂 ×2');
  assert.ok(Math.abs(t.c.climax.chainMul - (1 + B.climax.chainDrainPer)) < 1e-9);
  run.lastClimaxEndTurn = t.exp.turnCount - 3;
  assert.equal(t.c.climaxChainStart(), 3, '×3');
  run.lastClimaxEndTurn = t.exp.turnCount - (B.climax.chainTurns + 1);
  assert.equal(t.c.climaxChainStart(), 1, '間が空くと、途切れる');
  assert.equal(t.c.climax.chainMul, 1);
  assert.ok((t.p.stats.bestClimaxChain ?? 0) >= 3, 'いちばん長い連続を覚えておく');
}
console.log('afterglow / decoy bind / gaze overtime / rescue / charge / taste / chain: ok');
