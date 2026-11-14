// 武器：落ちているのは、いま持っている種類だけ。種類ごとに 7 本、それぞれの効果。拳の「さわり率」
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { WEAPON_ITEMS, makeWeaponItem } from '../src/data/equipment.js';
import { WEAPON_IDS } from '../src/data/weapons.js';
import { rollWeaponItem, makeFloorPickups } from '../src/battle/pickups.js';
import { relicEff, comboMaxFor, fistTouchRate, staffMpCost, spearFar, attackPower } from '../src/battle/heroBonus.js';

// ---- 種類ごとに 7 本。名前・説明つき。効果の名前は、知っているものだけ ----
const KNOWN = new Set(['attackMul', 'comboAdd', 'comboMaxAdd', 'chainAdd', 'firstStrike', 'eliteMul', 'lowMpAttack', 'killHeal', 'touchAdd', 'touchDamage',
  'farMulAdd', 'pushAdd', 'nearMulAdd', 'rangeAdd', 'splashAdd', 'mpCostMul', 'resistAll', 'drainMul', 'densityMul', 'expMul', 'goldMul']);
for (const type of WEAPON_IDS) {
  const list = Object.values(WEAPON_ITEMS).filter((w) => w.type === type);
  assert.equal(list.length, 7, `${type}：7 本`);
  assert.ok([1, 2, 3].every((t) => list.some((w) => w.tier === t)), `${type}：★1〜★3 がそろう`);
  for (const w of list) {
    assert.ok(w.name && w.desc, `${w.name}：説明`);
    for (const k of Object.keys(w.eff ?? {})) assert.ok(KNOWN.has(k), `${w.name}：効果 ${k}`);
  }
}
assert.equal(new Set(Object.values(WEAPON_ITEMS).map((w) => w.name)).size, Object.keys(WEAPON_ITEMS).length, '名前はすべて違う');

// ---- 落ちている武器は、いま持っている種類だけ ----
for (const type of WEAPON_IDS) {
  for (let f = 1; f <= 7; f++) for (let i = 0; i < 20; i++) assert.equal(rollWeaponItem({}, f, Math.random, type).type, type);
}
{
  const save = createDefaultSave();
  save.persistent.baseUpgrades = { unlockBow: 1, unlockFist: 1, unlockSpear: 1, unlockStaff: 1 };
  save.currentRun.hero.weapon = 'bow';
  const exp = new Exploration(B, save);
  exp.startFloor(3);
  exp.floorBoost = { equip: true };
  const seen = new Set();
  for (let i = 0; i < 300; i++) for (const pk of makeFloorPickups(exp, { start: exp.map.start, rooms: exp.map.rooms, stageId: null }, 3, B)) if (pk.kind === 'weaponItem') seen.add(pk.item.type);
  assert.deepEqual([...seen], ['bow'], '弓を持っているなら、落ちているのは弓だけ');
}

function withWeapon(type, id = null) {
  const save = createDefaultSave();
  save.currentRun.hero.weapon = type;
  save.currentRun.hero.weaponItem = id ? makeWeaponItem(id) : null;
  return save;
}

// ---- 効果 ----
assert.equal(comboMaxFor(withWeapon('sword', 'twinEdge'), B), comboMaxFor(withWeapon('sword'), B) + 1, '双刃の剣：連撃の上限 +1');
assert.ok(relicEff(withWeapon('sword', 'chainSaber')).chainAdd > 0, '連鎖のサーベル');
assert.ok(fistTouchRate(withWeapon('fist', 'silkGlove'), B) < fistTouchRate(withWeapon('fist'), B), '絹の手袋：さわり率が下がる');
assert.ok(fistTouchRate(withWeapon('fist', 'sinfulKnuckle'), B) > fistTouchRate(withWeapon('fist'), B), '罪深いナックル：さわり率が上がる');
assert.equal(fistTouchRate(withWeapon('sword'), B), null, '拳でなければ、さわり率は無い');
assert.equal(relicEff(withWeapon('fist', 'catPawMitt')).touchDamage, 0.5, '肉球ミトン');
{
  const s0 = withWeapon('staff');
  const s1 = withWeapon('staff', 'thriftWand');
  for (const s of [s0, s1]) Object.assign(s.currentRun.hero, { maxMp: 1000, mp: 1000 });
  assert.ok(staffMpCost(s1, B) < staffMpCost(s0, B), '節約の小杖：MP が減る');
}
assert.ok(spearFar(withWeapon('spear', 'hookSpear'), B).push > spearFar(withWeapon('spear'), B).push, '鉤槍：押し返しやすい');
assert.ok(relicEff(withWeapon('bow', 'eagleBow')).rangeAdd === 2, '鷹の目の弓：射程 +2');
assert.ok(attackPower(withWeapon('fist', 'sinfulKnuckle'), B) > attackPower(withWeapon('fist', 'leatherKnuckle'), B));
// 種類の違う武器を持っていても、効果は出ない（いまの種類の武器だけ）
assert.equal(relicEff({ currentRun: { hero: { weapon: 'sword', weaponItem: makeWeaponItem('eagleBow') } } }).rangeAdd, 0);
// 装飾品が封印されても、武器の効果は残る
{
  const s = withWeapon('bow', 'eagleBow');
  s.currentRun.heroStatus = { gauges: {}, statuses: [{ id: 'relicSealed', turns: 3 }], grace: {}, quiet: {} };
  assert.equal(relicEff(s).rangeAdd, 2);
}

// ---- 拳：頭上のさわり率は、その子の柔らかさで変わる。触れても肉球ミトンならダメージが入る ----
{
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800, weapon: 'fist' });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const c = exp.combat;
  const e = exp.spawnEnemy('blondeBunny', exp.hero.tx + 1, exp.hero.ty, 10);
  const r = c.touchRateFor(e);
  assert.ok(r > 0 && r <= 1, 'その子へのさわり率');
  save.currentRun.hero.weaponItem = makeWeaponItem('catPawMitt');
  c.rollTouch = () => true;   // 必ず触れてしまう
  const hp0 = e.hp;
  const res = c.heroAttack(e, {});
  assert.ok(res.touched && e.hp < hp0, '触れてしまっても、ダメージが入る');
  save.currentRun.hero.weaponItem = makeWeaponItem('leatherKnuckle');
  const hp1 = e.hp;
  const res2 = c.heroAttack(e, {});
  assert.ok(res2.touched && e.hp === hp1, 'ふつうのナックルなら、触れたときのダメージは無い');
}

console.log('weapons: ok');
