// その冒険だけの技能（10体ごと）・魔法の矢・拠点の強化・堕ち度のアイテム・もちもちおしりのお姉さん
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Combat } from '../src/battle/combat.js';
import { Unit } from '../src/dungeon/unit.js';
import { RUN_SKILLS, runSkillCandidates } from '../src/data/runSkills.js';
import { comboRateFor, maxRateFor, touchChanceAdd, expGainMul, drainTakenMul, densityGainMul } from '../src/battle/heroBonus.js';
import { corruptionPoints, corruptionState, shiftCorruption, corruptionBreakdown } from '../src/data/corruption.js';
import { BASE_UPGRADES, ITEMS } from '../src/data/shopCatalog.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { ENEMY_DIALOGUE } from '../src/data/enemyDialogue.js';
import { DEFEAT_SKILLS } from '../src/data/defeatSkills.js';

function setup(specs = [['kitten', 6, 5]]) {
  const hero = new Unit({ id: 1, kind: 'hero', speciesId: 'hero', name: '主人公', tx: 5, ty: 5 });
  const enemies = specs.map(([raceId, tx, ty], i) => new Unit({ id: 2 + i, kind: 'enemy', speciesId: raceId, name: raceId, tx, ty, level: 1, maxHp: 100 }));
  const units = [hero, ...enemies];
  const walk = (x, y) => x >= 0 && y >= 0 && x < 30 && y < 30;
  const exp = {
    hero, units, walk, turnCount: 0, map: { isWalkable: walk, isVisible: () => true },
    unitAt: (x, y) => units.find((u) => u.tx === x && u.ty === y) ?? null, refresh: () => {}, removeUnit: (u) => units.splice(units.indexOf(u), 1), stepToward: () => false,
    enemyDist: (e) => Math.max(Math.abs(e.tx - hero.tx), Math.abs(e.ty - hero.ty))
  };
  const save = createDefaultSave();
  const combat = new Combat(B, save, exp);
  const logs = [];
  combat.on('log', (kind) => logs.push(kind));
  return { combat, save, hero, enemies, logs, exp };
}

// 10体倒すごとに、技能を選べる（選ばないこともできる）
{
  const s = setup(Array.from({ length: 21 }, (_, i) => ['kitten', 6 + (i % 5), 5 + Math.floor(i / 5)]));
  const offers = [];
  s.combat.on('runSkillOffer', (o) => offers.push(o));
  for (let i = 0; i < 9; i++) s.combat.killEnemy(s.enemies[i], 0);
  assert.equal(offers.length, 0);
  s.combat.killEnemy(s.enemies[9], 0);
  assert.equal(offers.length, 1, '10体目で選べる');
  assert.equal(offers[0].options.length, B.runSkills.offer);
  assert.equal(new Set(offers[0].options).size, offers[0].options.length, '同じ技能は並ばない');
  assert.ok(s.combat.chooseRunSkill(offers[0].options[0]));
  assert.equal(s.save.currentRun.runSkills[offers[0].options[0]], 1);
  for (let i = 10; i < 20; i++) s.combat.killEnemy(s.enemies[i], 0);
  assert.equal(offers.length, 2, '20体目でも');
  assert.equal(s.combat.chooseRunSkill(null), false, '選ばない');
  assert.ok(s.logs.includes('runSkillSkip'));
}

// 技能の効き目
{
  const s = setup();
  const run = s.save.currentRun;
  const base = comboRateFor(s.save, B, 'sword');
  run.runSkills = { swordCombo: 1, fistCombo: 1, attackCap: 1, drainGuard: 1, coolHead: 1, expBoost: 1, steadyHand: 1 };
  assert.ok(Math.abs(comboRateFor(s.save, B, 'sword') - (base + B.runSkills.values.swordCombo)) < 1e-9, '剣の連撃率 +20%');
  assert.ok(maxRateFor(s.save, B, 'sword') > B.weapons.sword.maxRate, '攻撃上限アップ');
  assert.ok(touchChanceAdd(s.save, B) < 0);
  assert.ok(expGainMul(s.save, B) > 1 && drainTakenMul(s.save, B) < 1 && densityGainMul(s.save, B) < 1);
  run.expDensity = 0;
  s.combat.addDensity(100);
  assert.equal(run.expDensity, 100 * densityGainMul(s.save, B), '濃くなりにくい');
  // 取り戻す：入ったときより下がったときだけ選べる
  run.entryHero = { level: 5, exp: 10, hpLevel: 5, maxHp: 100, maxMp: 300 };
  run.hero.level = 5;
  run.hero.exp = 10;
  assert.ok(!runSkillCandidates(run).some((x) => x.id === 'levelRestore'));
  run.hero.level = 3;
  assert.ok(runSkillCandidates(run).some((x) => x.id === 'levelRestore'));
  run.runSkillOffer = ['levelRestore'];
  s.combat.chooseRunSkill('levelRestore');
  assert.equal(run.hero.level, 5, 'レベルが戻る');
  assert.ok(!runSkillCandidates(run).some((x) => x.id === 'levelRestore'), '一度きり');
  // 魔力の泉：その冒険だけ最大MPが増える
  const mp0 = run.hero.maxMp;
  run.runSkillOffer = ['mpUp'];
  s.combat.chooseRunSkill('mpUp');
  assert.equal(run.hero.maxMp, mp0 + B.runSkills.values.mpUp);
  assert.equal(run.hero.tempMaxMp, B.runSkills.values.mpUp);
  assert.ok(RUN_SKILLS.every((x) => x.desc(B.runSkills.values).length > 4), '説明文');
}

// 魔法の矢：覚えるまで使えない。覚えたら、離れた敵を撃てる（MP を使う）
{
  const s = setup([['kitten', 9, 5]]);
  assert.ok(s.combat.magicBlocked());
  s.save.currentRun.runSkills = { magic: 1 };
  assert.equal(s.combat.magicBlocked(), null);
  const mp0 = s.combat.hs.mp;
  const hp0 = s.enemies[0].hp;
  assert.equal(s.combat.heroMagic(), null);
  assert.ok(s.enemies[0].hp < hp0, '当たった');
  assert.ok(s.combat.hs.mp < mp0, 'MP を使う');
  const far = setup([['kitten', 20, 5]]);
  far.save.currentRun.runSkills = { magic: 1 };
  assert.ok(far.combat.magicBlocked(), '遠すぎると撃てない');
}

// 拠点の強化：上限が増え、新しい強化がある
{
  assert.ok(Object.keys(BASE_UPGRADES).length >= 10);
  assert.ok(BASE_UPGRADES.maxMp.max >= 10);
  const s = setup();
  const base = comboRateFor(s.save, B, 'sword');
  s.save.persistent.baseUpgrades = { swordForm: 2, fistForm: 1, expBonus: 1 };
  assert.ok(comboRateFor(s.save, B, 'sword') > base);
  assert.ok(touchChanceAdd(s.save, B) < 0 && expGainMul(s.save, B) > 1);
  s.save.persistent.baseUpgrades.startVial = 2;
  s.save.persistent.consumables.manaVial = 0;
  s.combat.eco.applyNewRun();
  assert.equal(s.save.persistent.consumables.manaVial, 2, '小瓶の持ち込み');
}

// 堕ち度：内訳・アイテムで上げ下げ（0 より下にはならない）
{
  const s = setup();
  const p = s.save.persistent;
  p.stats.defeatCount = 3;
  const pts0 = corruptionPoints(p);
  assert.equal(pts0, 9);
  assert.ok(corruptionBreakdown(p).some((r) => r.label === '敗北した' && r.pts === 9));
  p.consumables.fallNectar = 1;
  s.combat.hs.mp = 10;
  assert.ok(s.combat.eco.useItem('fallNectar').ok);
  assert.equal(corruptionPoints(p), pts0 + B.fallItems.nectarPts, '堕落の蜜で上がる');
  assert.ok(s.combat.hs.mp > 10, '甘さで MP が戻る');
  assert.equal(corruptionState(p).level, 2);
  p.consumables.purityWater = 3;
  for (let i = 0; i < 3; i++) s.combat.eco.useItem('purityWater');
  assert.equal(corruptionPoints(p), 0, '清めの聖水で下がる（0 まで）');
  p.stats.defeatCount = 4;
  assert.equal(corruptionPoints(p), 3, '下げすぎた分は持ち越さない');
  assert.equal(shiftCorruption(p, 5), 5);
  assert.ok(ITEMS.fallNectar && ITEMS.purityWater);
}

// もちもちおしりのお姉さん：宅配の要素がない
{
  const text = JSON.stringify([ENEMIES_BY_ID.yellowHip, ENEMY_DIALOGUE.yellowHip, ...['hipBumpDelivery', 'parcelHipHold', 'signHereOffer', 'expressHipDrop', 'cashOnDeliveryHip'].map((id) => DEFEAT_SKILLS[id])]);
  for (const w of ['配達', '宅配', 'お届け', '受領', 'サイン']) assert.ok(!text.includes(w), `「${w}」が残っている`);
  assert.equal(ENEMIES_BY_ID.yellowHip.name, 'もちもちおしりのお姉さん');
}
console.log('run skills / base upgrades / corruption items: ok');
