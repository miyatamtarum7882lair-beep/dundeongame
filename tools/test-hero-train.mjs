// File: tools/test-hero-train.mjs
// 2026-12-12：鍛錬の作り直し（battle/heroTrain.js）。1 周に 1 回・武闘家ちゃんの型はいくつも上がる・柱はひとつ・耐性は -100〜100
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import * as T from '../src/battle/heroTrain.js';
import { attackPower } from '../src/battle/heroBonus.js';
import { baseTodo, baseNoticeOf } from '../src/battle/baseTodo.js';

// 1 周に 1 回
{
  const p = createDefaultSave().persistent;
  assert.ok(T.trainReady(p));
  const strike = T.MONK_COURSES.find((c) => c.id === 'strike');
  const got = T.applyTrain(p, B, strike.gain);
  assert.ok(got.length >= 3, `攻めの型は、いくつも上がる：${got.length}`);
  assert.ok(!T.trainReady(p), '鍛えたら、この周はもう鍛えられない');
  assert.equal(T.applyTrain(p, B, strike.gain).length, 0, '2 回目は何もしない');
  p.runCount += 1;
  assert.ok(T.trainReady(p), '冒険から戻ると、また');
}
// どの型も 2 つ以上の値が上がる・柱はひとつだけ
{
  for (const c of T.MONK_COURSES) {
    const p = createDefaultSave().persistent;
    assert.ok(T.previewGain(p, B, c.gain).length >= 2, `${c.name}：いくつも上がる`);
  }
  for (const c of T.pillarChoices(B)) {
    const p = createDefaultSave().persistent;
    assert.equal(T.previewGain(p, B, c.gain).length, 1, `柱の ${c.id}：ひとつだけ`);
  }
}
// 苦手つぶし：低い部位から
{
  const p = createDefaultSave().persistent;
  Object.assign(p.resistances, { mouth: 30, bust: -20, hip: 10, foot: -40, hand: 0 });
  T.applyTrain(p, B, T.MONK_COURSES.find((c) => c.id === 'weak').gain);
  assert.ok(p.resistances.foot > -40 && p.resistances.bust > -20 && p.resistances.mouth === 30, '低い 2 部位が上がる');
}
// 耐性は -100〜100
{
  const p = createDefaultSave().persistent;
  p.resistances.mouth = 97;
  T.applyTrain(p, B, { resist: { mouth: 20 } });
  assert.equal(p.resistances.mouth, 100);
  assert.equal(T.clampResist(-250), -100);
}
// 効き目：攻撃力・会心・振りほどく力・耐性（economy.resistanceOf は ±100 に収まる）
{
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  const c = exp.combat;
  const a0 = attackPower(save, B);
  T.setTrainLv(save.persistent, 'atk', 5);
  assert.ok(Math.abs(attackPower(save, B) / a0 - (1 + 5 * B.heroTrain.atk.per)) < 1e-9, '攻撃力');
  T.setTrainLv(save.persistent, 'critRate', 10);
  assert.ok(T.trainCritRate(save.persistent, B) > 0);
  T.setTrainLv(save.persistent, 'critMul', 3);
  assert.ok(T.critMulOf(save.persistent, B) > (B.heroWebDeep.bladeMul ?? 2));
  T.setTrainLv(save.persistent, 'escape', 999);
  assert.ok(T.trainEscapeMul(save.persistent, B) >= 1 - B.heroTrain.escape.cap - 1e-9, '振りほどく力には上限');
  save.persistent.resistances.bust = 100;
  save.persistent.baseUpgrades.resistAll = 30;
  assert.equal(c.eco.resistanceOf('bust'), 100, '合わせても +100 まで');
}
// 拠点の印：武闘家ちゃんがいれば稽古・いなければ柱
{
  const p = createDefaultSave().persistent;
  let todo = baseTodo(p, B);
  assert.equal(todo.train, 1);
  assert.equal(todo.trainBy, 'monk');
  assert.equal(baseNoticeOf(todo, { kind: 'buddy', speciesId: 'monk' }), '稽古できる');
  p.companions.monk.lost = true;
  todo = baseTodo(p, B);
  assert.equal(todo.trainBy, 'pillar');
  assert.equal(baseNoticeOf(todo, { kind: 'prop', prop: { kind: 'trainPillar' } }), '鍛えられる');
}
// デバッグの立て札「無制限」：何度でも・段の上限なし（耐性の ±100 はそのまま）
{
  const p = createDefaultSave().persistent;
  p.debugSettings.trainUnlimited = true;
  for (let i = 0; i < 200; i++) assert.ok(T.applyTrain(p, B, { atk: 1, resist: { bust: 5 } }).length > 0 || p.resistances.bust === 100);
  assert.equal(T.trainLv(p, 'atk'), 200, '上限を超えて伸びる');
  assert.ok(T.trainLv(p, 'atk') > B.heroTrain.atk.max);
  assert.equal(p.resistances.bust, 100, '耐性は +100 まで');
  assert.ok(T.trainReady(p));
  p.debugSettings.trainUnlimited = false;
  assert.ok(!T.trainReady(p), '無制限を外すと、この周はもう鍛えた');
}
console.log('test-hero-train: ok');
