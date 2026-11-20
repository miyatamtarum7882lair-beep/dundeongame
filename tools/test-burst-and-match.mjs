// File: tools/test-burst-and-match.mjs
// 2026-11-20：敵が得た経験値と主人公が失った経験値をそろえる・暴発（ふつうの攻撃・濃さ・確率・吸い上げ 1 回・嘲笑・なめられ）・絶頂の溜め 3 秒
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const ev = { lost: 0, shown: [], logs: [], pulses: 0, release: 0 };
  exp.combat.on('heroExpDrained', (i) => { ev.lost += i.amount; });
  exp.combat.on('enemyExperience', (i) => { ev.shown.push(i.shown); });
  exp.combat.on('log', (kind, p) => ev.logs.push({ kind, p }));
  exp.combat.on('soloPulse', () => { ev.pulses += 1; });
  exp.combat.on('climaxRelease', () => { ev.release += 1; });
  return { save, exp, c: exp.combat, hero: exp.hero, ev };
}
const put = (t, id, dx = 1, dy = 0) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30);
const sum = (a) => a.reduce((s, x) => s + x, 0);

// ---- 敵が得た経験値 = 主人公が失った経験値 ----
{
  const t = setup();
  const e = put(t, 'kissDevil');
  // 経験値を吸われて、敵が得る
  const res = t.c.drainHeroExp(1);
  const shown = t.c.gainDrainExperience(e, res.units);
  assert.ok(shown > 0);
  assert.equal(t.ev.lost, shown, '主人公が失った量 = 敵が得た量（足りない分は、主人公から）');
  // MP だけ吸われた：敵が得た分を、主人公も失う
  t.ev.lost = 0;
  const shown2 = t.c.gainDrainExperience(e, 120);
  assert.equal(t.ev.lost, shown2, 'MP だけの吸い上げでも、そろう');
  // 誘いを受けた育ちなど：主人公の経験値は減らない
  t.ev.lost = 0;
  t.c.gainDrainExperience(e, 50, { fromHero: false });
  assert.equal(t.ev.lost, 0, '経験値の減らない育ち');
  // 弱さが深くて、多く失っていた：敵の得る量をそこまで増やす
  t.save.persistent.weak = { mouth: 300 };
  t.ev.lost = 0;
  t.c.drainAttr = 'mouth';
  const r3 = t.c.drainHeroExp(1);
  t.c.drainAttr = null;
  const before = t.ev.lost;
  const shown3 = t.c.gainDrainExperience(e, r3.units);
  assert.equal(t.ev.lost, before, '多く失っていれば、さらには吸わない');
  assert.equal(shown3, r3.lost, '敵の得る量を、失った量にそろえる');
}

// ---- 絶頂の溜め：3 秒 ----
{
  assert.equal(B.climax.chargeSec, 3);
  const t = setup();
  t.c.climax.startForced(4);
  t.c.climax.update(2.5);
  assert.equal(t.ev.release, 0, '3 秒たつまでは溜め');
  t.c.climax.update(0.6);
  assert.equal(t.ev.release, 1, '3 秒で、弾ける');
}

// ---- 暴発：濃さ ×10 以上で、ふつうの攻撃を受けると ----
{
  const t = setup();
  const e = put(t, 'kissDevil');
  const rnd = Math.random;
  Math.random = () => 0;
  t.save.currentRun.expDensity = 0;
  assert.equal(t.c.tryBurst(e, 'kissPeck'), false, '濃さが足りないうちは、暴発しない');
  t.save.currentRun.expDensity = (B.burst.minMul - 1) / B.expDensity.expPer + 50;
  assert.ok(t.c.densityExpMul() >= B.burst.minMul);
  assert.equal(t.c.tryBurst(e, 'kissTriple'), false, '必殺技では暴発しない（ふつうの攻撃だけ）');
  assert.equal(t.c.tryBurst(e, 'kissPeck'), true, 'ふつうの攻撃で暴発');
  Math.random = rnd;
  assert.equal(t.c.solo?.kind, 'burst');
  assert.equal(t.save.currentRun.mockTurns, B.burst.mockTurns, 'なめられ');
  assert.ok(t.ev.logs.some((l) => l.kind === 'burstMocked'));
  // 絶頂：吸い上げは 1 回だけ。MP は半分、余韻は 2 ターン
  for (let i = 0; i < 40 && t.c.climax.isClimax(); i++) t.c.climax.update(0.5);
  assert.equal(t.ev.pulses, 1, '暴発のドレインパルスは 1 回だけ');
  assert.equal(t.c.climax.afterglowLeft, B.burst.afterglowTurns, '余韻は 2 ターン');
  assert.equal(t.c.hs.mp, Math.round(t.c.hs.maxMp * B.solo.burstKeep.mp), 'MP は半分');
}

// ---- なめられ：焦らしが長く、焦らしの最中はもがいても抜けられない ----
{
  const t = setup();
  const e = put(t, 'kissDevil');
  const base = t.c.treeEdgeSecMul([e]);
  t.save.currentRun.mockTurns = 5;
  assert.ok(Math.abs(t.c.treeEdgeSecMul([e]) / base - B.burst.mockEdgeMul) < 1e-9, '焦らしが長い');
  t.c.startBound(e, 'kissHug');
  assert.ok(t.c.bound);
  t.c.startEdge();
  const p0 = t.c.bound.escapeProgress;
  for (let i = 0; i < 10; i++) t.c.struggle();
  assert.equal(t.c.bound.escapeProgress, p0, '焦らしの最中は、もがいても抜けられない');
  t.save.currentRun.mockTurns = 0;
  t.c.struggle();
  assert.ok(t.c.bound.escapeProgress > p0, 'なめられていなければ、もがける');
}

// ---- 溜めのあいだのデバフ・連続絶頂は、弾けた瞬間に見せる ----
{
  const t = setup();
  const e = put(t, 'peachGal');
  const texts = [];
  t.c.on('fx', (f) => { if (f.type === 'callout') texts.push(f.text); });
  t.save.currentRun.lastClimaxEndTurn = t.exp.turnCount;   // 解放されてすぐ：連続絶頂
  t.save.currentRun.climaxChain = 1;
  t.c.startBound(e, 'peachCushion', true, { answer: 'resist', drainMul: 1 });
  t.c.hs.mp = 0;
  assert.ok(t.c.climax.tryStart({ bound: true, mp: 0 }));
  assert.ok(!texts.some((x) => /連続絶頂/.test(x)), '溜めのあいだは、連続絶頂を見せない');
  assert.ok(!texts.some((x) => /刻まれた/.test(x)));
  t.c.climax.update(B.climax.chargeSec + 0.1);
  assert.ok(texts.some((x) => /連続絶頂 ×2/.test(x)), '弾けた瞬間に、連続絶頂');
  assert.ok(texts.some((x) => /刻まれた/.test(x)), '弾けた瞬間に、刻まれたデバフの一覧');
  assert.ok(texts.some((x) => /お尻に弱い/.test(x) || /堕ち度/.test(x)));
  assert.equal(t.c.climaxHold, null);
}

console.log('burst & exp match: ok');
