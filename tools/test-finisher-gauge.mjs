// File: tools/test-finisher-gauge.mjs
// 命中判定からゲージまでを通す。必殺と武器技は当たりの処理を共有するので重複に注意。
import assert from 'node:assert/strict';
import { heroArena } from './hero-arena.mjs';
import { B } from '../src/data/balance.js';

performance.now = () => 1000;
{
  const { c, run, put } = heroArena();
  assert.equal(c.finNeed(), 100);
  for (let i = 0; i < 200; i++) c.finTurn();
  assert.equal(c.finGauge(), 0);
  assert.ok(c.finBlocked());
  assert.equal(c.heroAttackDir(1, 0).hits, 0);
  assert.equal(c.finGauge(), 0);
  const e = put();
  c.eliteDodges = () => true;
  assert.ok(c.heroAttack(e, { noTouch: true }).dodged);
  c.eliteDodges = () => false;
  e.foxCloneOf = 123;
  c.heroAttack(e, { noTouch: true });
  assert.equal(c.finGauge(), 0, '空振り・回避・分身は 0');
  delete e.foxCloneOf;
  c.heroAttack(e, { noTouch: true });
  assert.equal(c.finGauge(), 6);
  const se = [];
  c.on('se', (s) => se.push(s.id));
  run.finGauge = 99;
  c.heroAttack(e, { noTouch: true });
  c.heroAttack(e, { noTouch: true });
  assert.equal(se.filter((s) => s === 'ultimateCharge').length, 1);
  assert.equal(c.finGauge(), 100);
  const hp = e.hp;
  assert.equal(c.heroFinisher(), null);
  assert.ok(e.hp < hp);
  assert.equal(c.finGauge(), 0, '必殺で当てても増えない');
}
{
  const { c, run, put, h } = heroArena();
  run.runSkills = { thunder: 1, whirl: 1, barrier: 1 };
  h.maxMana = h.mana = 1000;
  assert.equal(c.heroSkill('barrier'), null);
  assert.equal(c.finGauge(), 0);
  const e = put();
  e.foxCloneOf = 99;
  assert.equal(c.heroSkill('thunder'), null);
  assert.equal(c.finGauge(), 0);
  delete e.foxCloneOf;
  assert.equal(c.heroSkill('thunder'), null);
  assert.equal(c.finGauge(), 4);
  put(-1, 0); put(0, 1); put(0, -1);
  assert.equal(c.heroSkill('whirl'), null);
  assert.equal(c.finGauge(), 16, '武器技は 4 人に当てても +12');
  c.coverFor = () => e;
  assert.equal(c.heroSkill('thunder'), null);
  assert.equal(c.finGauge(), 20, '同じ子に重ねて当てても +4');
}
{
  const { c, run, h, put, hero } = heroArena();
  h.weapon = 'fist';
  run.runSkills = { seiken: 1, hakkei: 1 };
  h.maxMana = h.mana = 1000;
  hero.setDir(1, 0);
  put();
  c.eliteDodges = () => false;
  assert.equal(c.heroSkill('seiken'), null);
  assert.equal(c.finGauge(), 4, '正拳は通常攻撃と同じ判定でもスキルの増え方');
  c.eliteDodges = () => true;
  assert.equal(c.heroSkill('hakkei'), null);
  assert.equal(c.finGauge(), 4, '回避された発勁');
}
{
  const { c, h, p, run } = heroArena();
  p.baseUpgrades.finCharge = 2;
  for (let i = 0; i < 5; i++) c.finGain('weapon');
  assert.equal(c.finGauge(), 33, '6 × 1.1 × 5');
  p.baseUpgrades.finCharge = 4;
  for (let i = 0; i < 5; i++) c.finGain('skill');
  assert.equal(c.finGauge(), 57, '4 × 1.2 × 5');
  const mana = h.mana;
  h.mp = 0;
  assert.ok(c.climax.tryStart({ bound: true, mp: 0 }));
  assert.equal(c.finGauge(), 77, '絶頂には溜めの呼吸が乗らない');
  assert.equal(h.mana, mana - Math.round(h.maxMana * B.mana.climaxRate));
  c.climax.update(100);
  assert.equal(run.climaxCount, 1);
  assert.equal(c.finGauge(), 77, '絶頂の終わりまで 1 回分だけ');
}
console.log('必殺ゲージ OK');
