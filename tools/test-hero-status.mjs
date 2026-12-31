// 主人公のステータス（ui/heroStatus.js）：必要最低限の値と、装備を変えたときの比べ表の元になる値
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createBasicHeroSave } from './hero-baseline.mjs';
import { freshDreamHero } from '../src/core/storage.js';
import { makeArmor } from '../src/data/equipment.js';
import { snapshot, withChange, killsToNextSkill } from '../src/ui/heroStatus.js';

const save = createBasicHeroSave();
freshDreamHero(save);
save.persistent.resistances.bust = -20;
const now = snapshot(save, B);
assert.equal(now.armor, null);
assert.deepEqual(now.accessories, [], 'レリックは、はじめは無い（装飾品の枠は無くなった）');
assert.equal(now.resist.bust, -20);
assert.ok(now.dmgMin > 0 && now.dmgMin <= now.dmgMax);
  assert.equal(now.maxMana, save.currentRun.hero.maxMana);
assert.equal(now.maxMp, save.currentRun.hero.maxMp);

// 胸当てを着けると：胸の耐性が上がる。元の save は変わらない
save.persistent.equipment = { armor: null };
const after = snapshot(withChange(save, (s) => { s.persistent.equipment.armor = makeArmor('ironPlate'); }), B);
assert.equal(after.resist.bust, -20 + 10);
assert.equal(save.persistent.equipment.armor, null, '比べるだけ');
assert.equal(after.armor.name, '鉄の胸当て');

// 防具の最大MP：比べる表でも、着た分が出る
const robe = snapshot(withChange(save, (s) => { s.persistent.equipment.armor = makeArmor('prayerRobe'); }), B);
assert.equal(robe.maxMp, now.maxMp + Math.round(now.maxMp * 0.25));
assert.ok(robe.armor.text.includes('我慢の最大値 +25%'));

// 触れたがりの手袋：与えるダメージが上がり、手の耐性が下がる
const glove = snapshot(withChange(save, (s) => { s.persistent.equipment.armor = makeArmor('clingyGloves'); }), B);
assert.ok(glove.dmgMax > now.dmgMax);
assert.ok(glove.resist.hand < now.resist.hand);

// 砥石・武器の持ち替え
assert.ok(snapshot(withChange(save, (s) => { s.currentRun.hero.weaponPlus = 2; }), B).dmgMax > now.dmgMax);
assert.ok(snapshot(withChange(save, (s) => { s.currentRun.hero.weapon = 'spear'; }), B).weapon.startsWith(B.weapons.spear.name));

// 次の技能まで
save.currentRun.kills = 3;
assert.equal(killsToNextSkill(save, B), B.runSkills.everyKills - 3);

console.log('hero status: ok');

// 装飾品（data/relics.js）の効き目：射程・濃くなる量・倒したときの MP・耐性
{
  const hb = await import('../src/battle/heroBonus.js');
  const { RELICS } = await import('../src/data/relics.js');
  assert.ok(Object.keys(RELICS).length >= 25, '装飾品はたくさん');
  const s = createBasicHeroSave();
  freshDreamHero(s);
  s.currentRun.hero.weapon = 'bow';
  const r0 = hb.weaponRange(s, B);
  const d0 = hb.densityGainMul(s, B);
  const k0 = hb.killHealRate(s, B);
  const g0 = hb.resistBonus(s, B);
  s.currentRun.relics = [{ id: 'hawkMonocle' }, { id: 'coolFan' }];
  assert.equal(hb.weaponRange(s, B), r0 + 1, '鷹の目の片眼鏡');
  assert.ok(Math.abs(hb.densityGainMul(s, B) - d0 * 0.75) < 1e-9, '涼風の扇');
  s.currentRun.relics = [{ id: 'healEarring' }, { id: 'ironMaiden' }];
  assert.ok(Math.abs(hb.killHealRate(s, B) - (k0 + 0.05)) < 1e-9, '癒しの耳飾り');
  assert.equal(hb.resistBonus(s, B), g0 + 18, '鉄の処女');
  assert.ok(hb.relicEff(s).attackMul < 1, '代償：攻撃力');
}
console.log('relics: ok');
