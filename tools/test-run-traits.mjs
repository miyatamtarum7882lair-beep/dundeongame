// File: tools/test-run-traits.mjs
// 階の選択・8 枚の発動条件・ウェブとの関係を、実際の冒険と同じ処理で確かめる。
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { heroArena } from './hero-arena.mjs';
import { attackPower } from '../src/battle/heroBonus.js';
import { HERO_IDS, restoreHeroWeb } from '../src/data/heroNodes.js';
import { heroStars, heroMissing } from '../src/battle/heroWeb.js';
import { relicDef } from '../src/battle/relicSystem.js';
import { RUN_SKILLS, RUN_SKILLS_BY_ID, activeSkillIds, runSkillCandidates, skillParams } from '../src/data/runSkills.js';
import { importSaveText } from '../src/core/storage.js';

performance.now = () => 1000;
const traits = RUN_SKILLS.filter((s) => s.trait).map((s) => s.id);
assert.equal(traits.length, 8);
{
  const { c, exp, p, run, save } = heroArena();
  c.grantWeaponTechs();
  const slots = activeSkillIds(run);
  for (const id of traits) {
    assert.ok(runSkillCandidates(run, B, p).some((s) => s.id === id));
    assert.ok(!relicDef(id, B));
    run.runSkillOffer = [id];
    assert.ok(c.chooseRunSkill(id));
    assert.ok(!runSkillCandidates(run, B, p).some((s) => s.id === id));
    assert.ok(heroStars(run).includes('s:' + id));
  }
  assert.deepEqual(activeSkillIds(run), slots);
  const prev = c.closeHeroNode('s:scarPower');
  assert.ok(prev && !run.runSkills.scarPower);
  c.restoreSpilledNode(prev);
  assert.ok(run.runSkills.scarPower && !run.skillSlots.includes('scarPower'));
  assert.deepEqual(importSaveText(JSON.stringify(save)).currentRun.runSkills, run.runSkills);
  assert.ok(!exp.arena);
}
{
  const { c, exp, run, save } = heroArena();
  let copy;
  exp.on('floorKeep', () => { copy = importSaveText(JSON.stringify(save), { keepLevel: true }); });
  exp.descend();
  assert.equal(run.floor, 2);
  assert.equal(run.kills, 0);
  const options = run.runSkillOffer;
  assert.equal(options.length, 2);
  assert.ok(options.some((id) => RUN_SKILLS_BY_ID[id].active));
  const trait = options.find((id) => RUN_SKILLS_BY_ID[id].trait);
  assert.ok(trait);
  assert.deepEqual(copy.currentRun.runSkillOffer, options, '階の控えに同じ 2 枚');
  assert.ok(c.chooseRunSkill(trait));
  assert.equal(c.offerFloorSkill(2), null);
  assert.equal(run.runSkillOffer, null);
  exp.startFloor(2);
  assert.equal(run.runSkillOffer, null, '同じ階の再開では配らない');
}
{
  const { c, p, run } = heroArena();
  p.baseUpgrades.battleSense = p.baseUpgrades.skillOffer = 0;
  for (let i = 1; i < B.runSkills.everyKills; i++) assert.equal(c.runSkillOnKill(), null);
  const kills = c.runSkillOnKill();
  assert.equal(kills.length, 3);
  c.offerFloorSkill(2);
  assert.deepEqual(run.runSkillOffer, kills, '先の候補を上書きしない');
  c.chooseRunSkill(null);
  assert.equal(run.runSkillOffer.length, 2);
  c.chooseRunSkill(null);
  p.baseUpgrades.skillMemory = 0;
  assert.equal(c.offerFloorSkill(3), null);
}
{
  const { c, p, run, save } = heroArena();
  restoreHeroWeb(p);
  const base = attackPower(save, B);
  run.runSkills = { scarPower: 1, openSeat: 1 };
  const lose = (n) => { for (const id of HERO_IDS.filter((id) => !id.startsWith('r:')).slice(0, n)) p.heroWebLost[id] = { mode: 'absorb' }; };
  lose(29);
  assert.equal(heroMissing(p), 29);
  assert.equal(attackPower(save, B), base * 1.29);
  assert.equal(c.offerFloorSkill(2).length, 2);
  c.chooseRunSkill(null);
  lose(30);
  assert.equal(attackPower(save, B), base * 1.3);
  assert.equal(c.offerFloorSkill(3).length, 3);
  c.chooseRunSkill(null);
  assert.equal(c.offerRunSkill().length, B.runSkills.offer + 1 + p.baseUpgrades.skillOffer);
  p.heroWebLost = {};
  assert.equal(attackPower(save, B), base, '取り戻すと元の値');
}
{
  const { c, run, h, put } = heroArena();
  run.runSkills = { victoryMana: 1 };
  h.mana = 1;
  c.killEnemy(put(), 0);
  assert.equal(h.mana, 16);
  h.mana = h.maxMana - 1;
  c.killEnemy(put(), 0);
  assert.equal(h.mana, h.maxMana);
}
{
  const { c, run, h, put } = heroArena();
  run.runSkills = { fullBlade: 1 };
  const e = put();
  const old = Math.random;
  try {
    Math.random = () => 0.99;
    h.maxMana = 100;
    h.mana = 79;
    const normal = c.heroAttack(e, { noTouch: true }).dmg;
    h.mana = 80;
    const up = c.heroAttack(e, { noTouch: true }).dmg;
    assert.ok(Math.abs(up - normal * 1.4) <= 1, '8 割から威力が上がる');
  } finally { Math.random = old; }
}
{
  const { c, run, h, put } = heroArena();
  run.runSkills = { lastPush: 1, thunder: 1 };
  const e = put(), x = e.tx;
  h.maxMana = 200;
  h.mana = c.skillMana('thunder') + 41;
  assert.equal(c.heroSkill('thunder'), null);
  assert.equal(e.tx, x);
  h.mana = c.skillMana('thunder') + 40;
  assert.equal(c.heroSkill('thunder'), null);
  assert.equal(e.tx, x + 1);
}
{
  const { c, exp, run, h } = heroArena();
  run.runSkills = { alternate: 1, barrier: 1, heal: 1 };
  h.mana = h.maxMana = 1000;
  h.mp = 1;
  const heal = c.skillMana('heal'), barrier = c.skillMana('barrier');
  assert.equal(c.heroSkill('barrier'), null);
  exp.turnCount++;
  assert.equal(c.skillMana('barrier'), barrier);
  const next = skillParams(B, 'heal', 1, 0.7).mana;
  assert.ok(next < heal);
  assert.equal(c.skillMana('heal'), next);
  const mana = h.mana;
  assert.equal(c.heroSkill('heal'), null);
  assert.equal(h.mana, mana - next);
  exp.turnCount += 2;
  assert.equal(c.skillMana('barrier'), barrier, '間に別のターンが入ると元の消費');
}
{
  const { c, run, h } = heroArena();
  run.runSkills = { limitFin: 1 };
  c.finGain('weapon');
  run.limit = { since: 0 };
  c.finGain('weapon');
  c.finGain('skill', 4);
  assert.equal(c.finGauge(), 42);
  h.mp = 0;
  assert.ok(c.climax.tryStart({ bound: true, mp: 0 }));
  assert.equal(c.finGauge(), 82, '限界を抜ける瞬間も 2 倍');
  assert.ok(!run.limit);
}
{
  const { c, p, run } = heroArena();
  const base = c.evadeChance({ evade: 0.1 });
  run.runSkills = { lightStep: 1 };
  assert.equal(c.evadeChance({ evade: 0.1 }), base + 0.15);
  p.consumables.dreamMap = 1;
  assert.equal(c.evadeChance({ evade: 0.1 }), base);
  assert.ok(c.eco.useItem('dreamMap').ok);
  assert.equal(c.evadeChance({ evade: 0.1 }), base + 0.15);
}
console.log('冒険の常時スキル 8 枚と階の選択 OK');
