// File: tools/test-companion.mjs
// 2026-12-03：同行する仲間（battle/combatCompanion.js）：同行・加護と魔法・さらわれる・次の階の救出・戻らない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

function setup(join = ['priest', 'mage']) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000 });
  for (const id of join) save.persistent.companions[id].join = true;
  const exp = new Exploration(B, save);
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  c.companionsStartRun();
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  return { save, exp, c, hero: exp.hero, run: save.currentRun };
}
const unitOf = (t, id) => t.exp.units.find((u) => u.adv?.companion === id);
const drainOut = (t, a) => { for (let i = 0; i < 400 && t.exp.units.includes(a) && a.adv.binders.length; i++) t.c.adventurerUpdate(0.5); };

// ---- 同行：階の始まりに、主人公のそばに ----
{
  const t = setup();
  for (const id of ['priest', 'mage']) {
    const a = unitOf(t, id);
    assert.ok(a, `${id} がいる`);
    assert.ok(Math.max(Math.abs(a.tx - t.hero.tx), Math.abs(a.ty - t.hero.ty)) <= 3, `${id} は主人公のそば`);
    assert.equal(t.run.companions[id].status, 'ACTIVE');
  }
}
// 連れていかなければ、いない
{
  const t = setup([]);
  assert.ok(!unitOf(t, 'priest') && !unitOf(t, 'mage'));
}
// ---- 加護・魔法：一定ターンごと（攻撃はしない） ----
{
  const t = setup();
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const pr = unitOf(t, 'priest');
  const mg = unitOf(t, 'mage');
  for (const a of [pr, mg]) { a.moveTo(t.hero.tx + (a === pr ? 1 : -1), t.hero.ty); }
  for (let i = 0; i < Math.max(B.companions.priest.every, B.companions.mage.every); i++) { t.c.companionTurn(pr); t.c.companionTurn(mg); }
  const ids = t.c.buffs.entries().map((b) => b.id);
  assert.ok(ids.includes('priestWard'), '僧侶ちゃんの加護');
  assert.ok(ids.includes('mageMight'), '魔法使いちゃんの力の魔法');
  assert.ok(t.c.buffs.mult('drainTaken') < 1 && t.c.buffs.mult('damage') > 1);
}
// ---- さらわれる → 次の階で救出 ----
{
  const t = setup(['priest']);
  const a = unitOf(t, 'priest');
  const e = t.exp.spawnEnemy('bustSuccubus', a.tx + 1, a.ty, 30) ?? t.exp.spawnEnemy('bustSuccubus', a.tx - 1, a.ty, 30);
  assert.ok(e);
  assert.ok(t.c.adventurerBind(e, a, { force: true }), '捕まった');
  drainOut(t, a);
  assert.equal(t.run.companions.priest.status, 'ABDUCTED', 'さらわれた');
  assert.equal(t.run.companions.priest.by, 'bustSuccubus');
  assert.ok(!t.exp.units.includes(a) && !t.exp.units.includes(e), 'さらった子ごと消えた');
  // 次の階：どこかで吸われている
  t.save.currentRun.floor = 2;
  t.exp.startFloor(2);
  t.exp.map.isVisible = () => true;
  const a2 = unitOf(t, 'priest');
  assert.equal(t.run.companions.priest.status, 'RESCUE', '救出の階');
  assert.ok(a2 && a2.adv.binders.length === 1 && a2.adv.binders[0].speciesId === 'bustSuccubus', 'さらった子に吸われている');
  // さらった子を叩く → 放す → 取り戻した
  const cap = a2.adv.binders[0];
  cap.hp -= 1;
  t.c.adventurerCheckHolds();
  a2.adv.stun = 0;
  t.c.companionTurn(a2);
  assert.equal(t.run.companions.priest.status, 'ACTIVE', '取り戻した');
}
// ---- 救出できないまま階を降りる → 戻らない → 拠点では、もういない ----
{
  const t = setup(['mage']);
  const a = unitOf(t, 'mage');
  const e = t.exp.spawnEnemy('kissDevil', a.tx + 1, a.ty, 30) ?? t.exp.spawnEnemy('kissDevil', a.tx - 1, a.ty, 30);
  t.c.adventurerBind(e, a, { force: true });
  drainOut(t, a);
  t.save.currentRun.floor = 2;
  t.exp.startFloor(2);
  assert.equal(t.run.companions.mage.status, 'RESCUE');
  t.save.currentRun.floor = 3;
  t.exp.startFloor(3);
  assert.equal(t.run.companions.mage.status, 'LOST', '降りてしまった：戻らない');
  assert.ok(!unitOf(t, 'mage'));
  const r = t.c.companionsSettle();
  assert.deepEqual(r.lost, ['mage']);
  assert.equal(t.save.persistent.companions.mage.lost, true, '拠点に戻ったら、もういない');
  assert.equal(t.save.persistent.companions.priest.purifyReady, true, '僧侶ちゃんのお祈りの力が戻る');
  t.exp.startBase();
  assert.ok(!t.exp.units.some((u) => u.kind === 'buddy' && u.speciesId === 'mage'));
}
// ---- 救出の最中に、また吸い尽くされる → 戻らない ----
{
  const t = setup(['priest']);
  const a = unitOf(t, 'priest');
  const e = t.exp.spawnEnemy('kissDevil', a.tx + 1, a.ty, 30) ?? t.exp.spawnEnemy('kissDevil', a.tx - 1, a.ty, 30);
  t.c.adventurerBind(e, a, { force: true });
  drainOut(t, a);
  t.save.currentRun.floor = 2;
  t.exp.startFloor(2);
  const a2 = unitOf(t, 'priest');
  drainOut(t, a2);
  assert.equal(t.run.companions.priest.status, 'LOST', '救出が間に合わなかった');
}
console.log('companion: ok');
