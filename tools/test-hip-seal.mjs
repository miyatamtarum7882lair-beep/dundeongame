// 2026-11-23：お尻お姉さんの「おしりでふういん♡」（スキルの封印。ウェブ「封印の道」で、長く・アイテムも・吸う量 ↑）と、構えの長さ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { enterStance, inStance, sealByHip } from '../src/battle/girls/hipOnee.js';
import { HO_TREE } from '../src/data/girlWebs3.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { addTreePoints } from '../src/battle/skillTree.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  Object.assign(save.currentRun.hero, { level: 3000, startLevel: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const put = (t, id, dx = 1) => { const p = t.exp.freeNear(t.hero.tx + dx, t.hero.ty); return t.exp.spawnEnemy(id, p.x, p.y, 30); };
const kit = GIRL_KITS.hipOnee;

assert.ok(ENEMIES_BY_ID.hipOnee.skills.includes('hoSeal'), '技を持っている');
assert.equal(SKILL_DEFS.hoSeal.category, 'special');
assert.ok(SKILL_DEFS.hoSeal.windupSe, '強い技なので、予告がある');
assert.equal(HO_TREE.branchNames.cruel, '封印の道');

// ---- 封印：スキルが使えない。turns ターンで解ける ----
{
  const t = setup();
  const e = put(t, 'hipOnee');
  t.save.currentRun.runSkills = { shockwave: 1 };
  t.save.currentRun.skillSlots = ['shockwave'];
  assert.equal(t.c.skillBlocked('shockwave'), null, 'はじめは使える');
  sealByHip(t.c, e);
  const turns = B.girls.hipOnee.seal.turns;
  assert.equal(t.c.heroSealed(), turns, `${turns} ターン封印`);
  assert.match(t.c.skillBlocked('shockwave'), /封印/, 'スキルが使えない');
  assert.equal(t.c.heroSkill('shockwave') != null, true, '使おうとしても、使えない');
  assert.equal(t.c.heroSealed({ items: true }), 0, 'ふだんは、アイテムは封印しない');
  t.save.persistent.consumables = { ...(t.save.persistent.consumables ?? {}), soothingIncense: 1 };
  assert.equal(t.c.eco.canUseItem('soothingIncense'), true, 'アイテムは使える');
  t.exp.turnCount += turns;
  assert.equal(t.c.heroSealed(), 0, '解ける');
  assert.equal(t.c.skillBlocked('shockwave'), null, 'また使える');
}
// ---- 技の重み：封印のあいだは使わない ----
{
  const t = setup();
  const e = put(t, 'hipOnee');
  t.save.currentRun.runSkills = { shockwave: 1 };
  t.save.currentRun.skillSlots = ['shockwave'];
  const acts = () => { const a = [{ skillId: 'hoSeal', category: 'special', weight: 1 }]; kit.weights.call(t.c, e, a, 2); return a[0].weight; };
  assert.ok(acts() > 1, 'スキルを持っていると、狙う');
  const withSkill = acts();
  t.save.currentRun.runSkills = {};
  t.save.currentRun.skillSlots = [];
  assert.ok(acts() > 1 && acts() < withSkill, 'スキルが無くても使う（少し控えめ）');
  t.save.currentRun.runSkills = { shockwave: 1 };
  t.save.currentRun.skillSlots = ['shockwave'];
  sealByHip(t.c, e);
  assert.equal(acts(), 0, '封印のあいだは、使わない');
}
// ---- 構え：2 ターンちょうど ----
{
  const t = setup();
  const e = put(t, 'hipOnee');
  enterStance(t.c, e);
  assert.equal(e.stanceMark.left, B.girls.hipOnee.stance.turns, `残り ${e.stanceMark.left}`);
  t.exp.turnCount += 1;
  assert.ok(inStance(t.c, e), '1 ターン目のあとも構えている');
  t.exp.turnCount += 1;
  assert.ok(!inStance(t.c, e), '2 ターンで解ける（前は 3 ターン続いていた）');
}
// ---- ウェブ「封印の道」：長い封印・道具も封印・鍵をかけたお尻 ----
{
  const t = setup();
  const e = put(t, 'hipOnee');
  addTreePoints(t.c.p, 'hipOnee', { charm: 0, cruel: 200, tease: 0 }, B);
  const d0 = kit.drainMul.call(t.c, e, 'hoBump');
  sealByHip(t.c, e);
  const S = B.girls.hipOnee.seal;
  assert.equal(t.c.heroSealed(), S.turns + S.turnsUp, '長い封印');
  assert.ok(t.c.heroSealed({ items: true }) > 0, '道具も封印');
  t.save.persistent.consumables = { ...(t.save.persistent.consumables ?? {}), soothingIncense: 1 };
  assert.equal(t.c.eco.canUseItem('soothingIncense'), false, 'アイテムが使えない');
  assert.match(t.c.eco.useItem('soothingIncense').message, /封印/);
  assert.ok(kit.drainMul.call(t.c, e, 'hoBump') > d0, '鍵をかけたお尻：封印のあいだ、吸う量が多い');
  // 冷たい笑み：断ると、封印（封印のあいだは重ねない）
  t.exp.turnCount += 20;
  kit.choice.call(t.c, e, 'hoAsk', 'resist');
  assert.ok(t.c.heroSealed() > 0, '冷たい笑み：断ると封印');
}
console.log('hip seal: ok');
