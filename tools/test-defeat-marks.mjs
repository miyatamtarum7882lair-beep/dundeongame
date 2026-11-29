// File: tools/test-defeat-marks.mjs
// 2026-11-27：負けの証（data/defeatMarks.js・battle/defeatMarks.js。docs/stage3/design.md 4 章）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { DEFEAT_MARKS, markIdOfGirl } from '../src/data/defeatMarks.js';
import { addMark, markStacks, markMul, markAdd, easeMark, listMarks, heroTitle, heroRelations } from '../src/battle/defeatMarks.js';
import { listPermanentDebuffs, easePermanentDebuff } from '../src/battle/permanentDebuffs.js';
import { eraseMarkStep, eraseMarkCost } from '../src/battle/webTrade.js';
import { collectDebuffs } from '../src/ui/debuffPanel.js';

// ---- 台帳 ----
{
  const p = createDefaultSave().persistent;
  assert.equal(markMul(p, 'maxMp'), 1, '証が無ければ 1');
  assert.ok(addMark(p, 'witchSuccubus'));
  assert.equal(addMark(p, 'witchSuccubus'), null, '重ならない証は、二度は刻まれない');
  assert.equal(markMul(p, 'maxMp'), DEFEAT_MARKS.witchSuccubus.debuff.mul);
  addMark(p, 'kissBunny', 3);
  assert.equal(markStacks(p, 'kissBunny'), 3);
  assert.ok(Math.abs(markMul(p, 'mouthDrain') - (1 + 0.05 * 3)) < 1e-9, '唇の跡：1 つごとに +5%');
  addMark(p, 'kissBunny', 10);
  assert.equal(markStacks(p, 'kissBunny'), DEFEAT_MARKS.kissBunny.maxStacks, '上限まで');
  addMark(p, 'shrinkWitch');
  assert.equal(markAdd(p, 'shrinkTurns'), 2);
  addMark(p, 'twins');
  addMark(p, 'loveBunny');
  assert.equal(heroTitle(p), '双子のしつけ済み', '肩書き');
  assert.deepEqual(heroRelations(p), ['彼女：両想いのバニー'], '関係');
  assert.equal(markIdOfGirl('twinDevil'), 'twins', '双子は、どちらでも同じ証');
  assert.ok(easeMark(p, 'kissBunny', 1));
  assert.equal(markStacks(p, 'kissBunny'), 4);
  assert.ok(easeMark(p, 'loveBunny', Infinity));
  assert.equal(heroRelations(p).length, 0);
}

// ---- 永続デバフの台帳・欄・祭壇 ----
{
  const save = createDefaultSave();
  const p = save.persistent;
  addMark(p, 'hypnoSister');
  const list = listPermanentDebuffs(p, B);
  assert.ok(list.some((d) => d.id === 'mark:hypnoSister' && d.kind === 'mark'), '台帳に証');
  assert.ok(collectDebuffs(p, B).some((d) => d.id === 'mark:hypnoSister' && d.special), '永続デバフの欄に、特別な枠で');
  assert.ok(easePermanentDebuff(p, B, 'mark:hypnoSister', 1), '行商ちゃんの癖ほどきでも、消せる');
  assert.equal(listMarks(p).length, 0);
  addMark(p, 'gooGirl', 2);
  p.rp = eraseMarkCost(B) - 1;
  assert.equal(eraseMarkStep(p, 'gooGirl', B).ok, false, '雪辱ポイントが足りない');
  p.rp = eraseMarkCost(B) * 2;
  const r = eraseMarkStep(p, 'gooGirl', B);
  assert.ok(r.ok && r.after === 1 && p.rp === eraseMarkCost(B), '1 つ消して、ポイントを払う');
}

// ---- 戦闘の中で刻む：大きな文字・ログ・保存 ----
{
  const save = createDefaultSave();
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  const fx = [];
  const logs = [];
  let persisted = 0;
  exp.combat.on('fx', (f) => fx.push(f));
  exp.combat.on('log', (k, d) => logs.push([k, d]));
  exp.combat.on('persist', () => { persisted += 1; });
  const ev = exp.combat.gainMark('meltBunny');
  assert.ok(ev && ev.after === 1);
  assert.ok(fx.some((f) => f.type === 'callout' && String(f.text).startsWith('負けの証')), '大きな文字');
  assert.ok(persisted > 0, '保存');
  assert.equal(exp.combat.markMul('melt'), DEFEAT_MARKS.meltBunny.debuff.mul);   // 2026-11-29：とろけ癖
  assert.equal(exp.combat.gainMark('meltBunny'), null, '二度目は何も起きない');
}

console.log('test-defeat-marks: ok');
