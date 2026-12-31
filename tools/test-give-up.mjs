// File: tools/test-give-up.mjs
// 「あきらめる」と、冒険の終わり（2026-12-31。battle/combatGiveUp.js・combatGirls.baseReset）
//   ・始まらない所（ボス戦の前のセーフティルーム・その子のシーンの最中）では、理由を返し、何も払わない
//     前は「あきらめられなかった」と出るのに、我慢が 8% になり、堕ち度が最大になっていた
//   ・始まる所では、いままでどおり、払って、もがけない拘束になる
//   ・蜜室の中で冒険が終わっても、その子のウェブが「ぜんぶ開いた」まま、次の冒険に残らない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { corruptionState } from '../src/data/corruption.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { treeEffects, webFieldOf } from '../src/battle/skillTree.js';
import { room } from './domain-fixture.mjs';

function start(stageId, floor, { haven = false } = {}) {
  const save = createDefaultSave();
  Object.assign(save.currentRun, { stageId, seed: 3 });
  Object.assign(save.currentRun.hero, { level: 3000, mp: 1000, maxMp: 1000 });
  const exp = new Exploration(B, save), c = exp.combat;
  if (haven) exp.startHaven(floor); else exp.startFloor(floor);
  c.later = () => {};
  const state = () => ({ mp: save.currentRun.hero.mp, fall: corruptionState(save.persistent).level, gaveUp: Boolean(save.currentRun.gaveUp), keep: c.rpKeep ?? null, girls: exp.units.filter((u) => u.kind === 'enemy').length });
  return { save, exp, c, state };
}

{ // セーフティルーム：女の子がいない
  const t = start('mansion', 5, { haven: true }), before = t.state();
  assert.ok(t.exp.haven);
  assert.equal(typeof t.c.giveUpBlocked(), 'string');
  assert.equal(t.c.giveUp(), false);
  assert.deepEqual(t.state(), before);
}
{ // その子のシーンの最中：捕まらないので、始まらない
  const t = start('dungeon', 2), before = t.state();
  t.c.solo = { phase: 'scene' };
  assert.equal(typeof t.c.giveUpBlocked(), 'string');
  assert.equal(t.c.giveUp(), false);
  assert.deepEqual(t.state(), before);
}
{ // まわりに立てる所が無く、だれも来られない
  const t = start('dungeon', 2), before = t.state();
  t.c.giveUpGather = () => [];
  assert.equal(t.c.giveUp(), false);
  assert.deepEqual(t.state(), before);
}
{ // ふつうの階
  const t = start('dungeon', 2), before = t.state();
  assert.equal(t.c.giveUpBlocked(), null);
  assert.equal(t.c.giveUp(), true);
  const now = t.state();
  assert.ok(t.c.bound?.giveUp && t.c.bound.selfLocked);
  assert.ok(now.mp < before.mp && now.fall > before.fall && now.gaveUp && now.keep);
}
{ // 蜜室の中で終わった冒険
  const t = room('peachGal', { half: 8, w: 41 }), { c, e, exp } = t;
  Object.assign(e, { noticed: true, domainLearned: true });
  assert.ok(c.girlDomainOpen(e));
  exp.refresh();
  assert.ok(webFieldOf(c.p, 'peachGal') != null && treeEffects(c.p, 'peachGal', B).length > 0, '中では、ぜんぶ開いている');
  c.baseReset();
  assert.equal(webFieldOf(c.p, 'peachGal'), null);
  assert.equal(treeEffects(c.p, 'peachGal', B).length, 0);
}
console.log('OK');
