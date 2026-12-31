// File: tools/test-forced-gear.mjs
// 2026-12-01：付けられ物（デメリット装備。battle/combatGear.js・data/forcedGear.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { relicEff } from '../src/battle/heroBonus.js';
import { relicCandidates, relicRpValue } from '../src/battle/relicSystem.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 6; y < exp.map.h - 6 && !s; y++) for (let x = 6; x < exp.map.w - 6 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}

// ---- 付ける技が当たると付けられる。損しかない（攻撃力が下がる）。重ねは 2 つまで ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('milkMama', t.hero.tx + 1, t.hero.ty, 30);
  const a0 = relicEff(t.save).attackMul;
  assert.equal(withRandom(0.9, () => t.c.gearOnSkill(e, 'mmHold')), false, '確率で外れることもある');
  assert.ok(withRandom(0.1, () => t.c.gearOnSkill(e, 'mmHold')), '付けられた');
  assert.equal(t.c.gearCount('bib'), 1);
  assert.ok(relicEff(t.save).attackMul < a0, '攻撃力が下がる');
  assert.equal(withRandom(0.1, () => t.c.gearOnSkill(e, 'mmPat')), false, 'ほかの技では付けない');
  withRandom(0.1, () => t.c.gearOnSkill(e, 'mmHold'));
  assert.equal(withRandom(0.1, () => t.c.gearOnSkill(e, 'mmHold')), false, '同じ物は 2 つまで');
  assert.equal(relicRpValue(t.run, B), 0, '付けられ物は、雪辱ポイントにならない');
  assert.ok(!relicCandidates(t.run, B, 30).some((id) => id === 'bib'), '宝箱には出ない');
  // 付けた子を倒すと、全部外れる
  t.c.gearOnKill(e);
  assert.equal(t.c.gearList().length, 0, '倒すと外れる');
}
// ---- 首輪とリード：付けた子から離れられない ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('tamer', t.hero.tx, t.hero.ty + 1, 30);
  t.c.gearPut(e, 'collarLeash');
  e.moveTo(t.hero.tx - 5, t.hero.ty);
  t.exp.refresh();
  assert.equal(t.c.gearMoveCheck(1, 0), 'wait', '遠ざかる向きへは行けない（リードに引かれて止まる）');
  assert.equal(t.c.gearMoveCheck(-1, 0), null, '近づく向きへは行ける');
  assert.equal(t.c.gearCount('collarLeash'), 1, '付いたまま');
}
// ---- リードを持った子は、付いてくる（2026-12-31：高台から降りない子が付けると、どこへも行けなくなっていた） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('tamer', t.hero.tx, t.hero.ty + 1, 30);
  Object.assign(e, { perch: true, sniper: true, noticed: false });
  t.c.gearPut(e, 'collarLeash');
  assert.ok(!e.perch && !e.sniper && e.noticed && e.lured, '高台の子も、降りて付いてくる');
  e.moveTo(t.hero.tx - 5, t.hero.ty);
  t.exp.refresh();
  Object.assign(e, { noticed: false, lured: false });
  t.exp.travel = { tx: t.hero.tx + 4, ty: t.hero.ty };
  assert.equal(t.c.gearMoveCheck(1, 0), 'wait');
  assert.equal(t.exp.travel, null, 'クリックで歩いている途中なら、そこで止まる');
  assert.ok(e.noticed && e.lured, 'リードが張ると、気づいて寄ってくる');
  for (let i = 0; i < 6; i++) t.exp.stepToward(e);
  assert.ok(Math.abs(e.tx - t.hero.tx) < 5, '寄ってこられる');
  assert.equal(t.c.gearMoveCheck(1, 0), null, '寄ってきたら、また歩ける');
}
// ---- 運ばれて遠く離れた・来られない所にいる：リードは、手から離れる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('tamer', t.hero.tx, t.hero.ty + 1, 30);
  t.c.gearPut(e, 'collarLeash');
  e.tx = t.hero.tx - B.forcedGear.leashSlip - 1;
  assert.equal(t.c.gearMoveCheck(1, 0), null, '遠くからは、止められない');
  assert.equal(t.c.gearCount('collarLeash'), 0, '首輪も外れる');
  e.tx = t.hero.tx - 5; e.ty = t.hero.ty;
  t.c.gearPut(e, 'collarLeash');
  t.exp.heroDist[e.ty * t.exp.map.w + e.tx] = -1;   // 歩ける道が無い
  assert.equal(t.c.gearMoveCheck(1, 0), null, '来られない子のリードは、張らない');
  assert.equal(t.c.gearCount('collarLeash'), 0);
}
// ---- 太もものガーター：足がもつれる／金の足輪：鈴が鳴る ----
{
  const t = setup();
  const s = t.exp.spawnEnemy('skirtMaid', t.hero.tx + 2, t.hero.ty, 30);
  const v = t.exp.spawnEnemy('veilDancer', t.hero.tx - 2, t.hero.ty, 30);
  t.c.gearPut(s, 'thighGarter');
  assert.equal(withRandom(0.05, () => t.c.gearMoveCheck(0, 1)), 'wait', '足がもつれる');
  assert.equal(withRandom(0.9, () => t.c.gearMoveCheck(0, 1)), null);
  assert.equal(t.c.bellOn(), false);
  t.c.gearPut(v, 'goldAnklet');
  assert.ok(t.c.bellOn(), '金の足輪：歩くと鈴が鳴る');
}
// ---- その子で果てたあと、付けて帰る。階を 2 つ抜けると、ゆるんで外れる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('milkMama', t.hero.tx + 1, t.hero.ty, 30);
  t.c.climaxBy = e;
  t.c.gearClimaxStart();
  t.c.gearClimaxEnd();
  assert.equal(t.c.gearCount('bib'), 1, '果てたあと、付けられた');
  t.run.floor = (t.run.floor ?? 1) + 2;
  t.c.gearOnFloor();
  assert.equal(t.c.gearList().length, 0, '2 階抜けると、ゆるむ');
}
console.log('test-forced-gear: ok');
