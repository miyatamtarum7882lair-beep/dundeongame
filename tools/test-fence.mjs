// 盗品の闇取引（battle/combatFence.js）：シーフ系の子が装備を盗み、行商ちゃんに売って強くなる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { WEAPON_ITEMS, ARMORS } from '../src/data/equipment.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';

for (const id of B.fence.thieves) assert.ok(ENEMIES_BY_ID[id], `シーフ ${id}`);
for (const id of Object.keys(B.fence.gearChance)) assert.ok(SKILL_DEFS[id], `盗む技 ${id}`);

function setup({ merchant = true } = {}) {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(3);
  exp.map.isVisible = () => true;
  exp.map.isWalkable = () => true;
  exp.walk = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.merchant = null;
  if (merchant) exp.merchant = exp.spawn({ kind: 'npc', speciesId: 'merchant', name: '行商ちゃん', spriteId: 'gyousyoumaid', color: '#ffd36b' }, exp.hero.tx + 6, exp.hero.ty);
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs, run: save.currentRun };
}
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const put = (t, sp, dx, dy) => {
  t.exp.noTwin = true;
  try { return t.exp.spawnEnemy(sp, t.hero.tx + dx, t.hero.ty + dy, 10); } finally { t.exp.noTwin = false; }
};
const giveWeapon = (t) => { t.c.eco.equipPicked({ ...WEAPON_ITEMS.roseRapier, id: 'roseRapier', kind: 'weapon' }); };

// ---- 盗む → 持っている → 倒せば取り返せる ----
{
  const t = setup({ merchant: false });
  giveWeapon(t);
  const e = put(t, 'thiefGirl', 1, 0);
  const loot = withRandom(0, () => t.c.fenceSteal(e, 'heartjackMaster'));
  assert.equal(loot.kind, 'weapon', '武器を盗まれた');
  assert.equal(t.run.hero.weaponItem, null, '素の武器に戻る');
  assert.equal(t.c.lootOf(e).length, 1);
  assert.equal(t.c.fenceAct(e), false, '行商ちゃんがいなければ、ふつうに動く');
  t.c.killEnemy(e, 0);
  assert.equal(t.run.hero.weaponItem?.name, WEAPON_ITEMS.roseRapier.name, '倒すと取り返す');
  assert.equal((t.run.loot ?? []).length, 0);
}
// 盗まない子・確率の無い技
{
  const t = setup();
  giveWeapon(t);
  const k = put(t, 'kitten', 1, 0);
  assert.equal(withRandom(0, () => t.c.fenceSteal(k, 'heartjackMaster')), null, 'シーフ以外は盗まない');
  const e = put(t, 'thiefGirl', -1, 0);
  assert.equal(withRandom(0, () => t.c.fenceSteal(e, 'thiefSlip')), null, '装備を盗む技ではない');
}
// アイテム：シーフ系は持ったまま（economy.steal）
{
  const t = setup({ merchant: false });
  t.save.persistent.consumables.manaVial = 1;
  const e = put(t, 'thiefGirl', 1, 0);
  const n0 = t.save.persistent.stolenItems.length;
  withRandom(0, () => t.c.eco.steal(e, 'heartjackMaster'));
  assert.equal(t.save.persistent.consumables.manaVial, 0);
  assert.equal(t.save.persistent.stolenItems.length, n0, '買い戻しにはまだ並ばない');
  assert.equal(t.c.lootOf(e)[0]?.kind, 'item');
  t.c.killEnemy(e, 0);
  assert.equal(t.save.persistent.consumables.manaVial, 1, '取り返す');
}

// ---- 行商ちゃんへ走る → 売る → 強くなる。売られた物は、買い戻しに並ぶ ----
{
  const t = setup();
  giveWeapon(t);
  t.save.persistent.equipment.armor = { ...ARMORS.ironPlate, id: 'ironPlate', kind: 'armor' };
  t.run.relicBag = [{ id: 'cravingBlade', known: true }];
  const e = put(t, 'mercenary', 1, 0);
  for (let i = 0; i < 40 && t.c.lootOf(e).length < 3; i++) withRandom(i / 40, () => t.c.fenceSteal(e, 'grandHeistHug'));
  t.c.fenceHold(e, { kind: 'item', id: 'manaVial' });
  const kinds = new Set(t.c.lootOf(e).map((l) => l.kind));
  assert.ok(kinds.has('weapon') || kinds.has('armor') || kinds.has('relic'));
  e.hp = 1;
  const se = [];
  t.c.on('se', (x) => se.push(x.id));
  const d0 = chebyshev(e.tx, e.ty, t.exp.merchant.tx, t.exp.merchant.ty);
  assert.ok(t.c.fenceAct(e), '行商ちゃんのほうへ');
  assert.ok(chebyshev(e.tx, e.ty, t.exp.merchant.tx, t.exp.merchant.ty) < d0);
  for (let i = 0; i < 20 && t.c.lootOf(e).length; i++) t.c.fenceAct(e);
  assert.equal(t.c.lootOf(e).length, 0, '売った');
  assert.equal(e.hp, e.maxHp, '売った子は全回復');
  assert.ok(t.save.persistent.awakened?.fence_mercenary, '盗賊お姉さんの力が目覚めた（永続）');
  assert.ok(se.includes('awakenUnlock'), '目覚めの特別な音');
  assert.ok(t.logs.some((l) => l.kind === 'w10' && l.p.text.includes('売ってしまった')));
  // 買い戻し
  const gear = t.run.fencedGear;
  assert.ok(gear.length >= 1);
  t.run.gold = 10000;
  const n = gear.length;
  const g = gear[0];
  assert.ok(t.c.eco.buyBackGear(0).ok);
  assert.equal(gear.length, n - 1);
  if (g.kind === 'weapon') assert.ok(t.run.hero.weaponItem);
  if (g.kind === 'armor') assert.ok(t.save.persistent.equipment.armor);
  if (g.kind === 'relic') assert.ok([...(t.run.relics ?? []), ...(t.run.relicBag ?? [])].some((r) => r.id === g.id));
  assert.ok(t.save.persistent.stolenItems.some((s) => s.id === 'manaVial'), 'アイテムは、ふだんの買い戻しへ');
}
// 気まぐれ猫が奪った武器も、売られる
{
  const t = setup();
  giveWeapon(t);
  const cat = put(t, 'whimCat', 1, 0);
  t.run.hero.stolenBy = cat.id;
  for (let i = 0; i < 20 && t.run.hero.stolenBy != null; i++) t.c.fenceAct(cat);
  assert.equal(t.run.hero.stolenBy, undefined);
  assert.equal(t.run.hero.weaponItem, null, '素の武器に戻る');
  assert.ok(t.save.persistent.awakened?.fence_whimCat, '気まぐれの本性');
  assert.equal(t.run.fencedGear[0].kind, 'weapon');
}
// 目覚めた盗賊：その子だけの盗みが、より厄介に（ステージをまたいで残る）
{
  const t = setup({ merchant: false });
  t.save.persistent.awakened = { fence_thiefGirl: true, fence_mercenary: true };
  t.save.persistent.consumables.manaVial = 3;
  t.run.gold = 1000;
  const e = put(t, 'thiefGirl', 1, 0);
  withRandom(0.99, () => t.c.eco.steal(e, 'heartThief'));
  assert.equal(t.c.lootOf(e).length, 1, '大怪盗の手口：アイテムを必ず盗む');
  assert.equal(1000 - t.run.gold, Math.round(1000 * B.economy.steal.heartThief.gold * B.awaken.thiefGold), 'お金 ×2');
  // 根こそぎの盗賊：雪辱ポイントを盗む量 ×2
  const t2 = setup({ merchant: false });
  t2.save.persistent.rp = 1000;
  const m = put(t2, 'mercenary', 1, 0);
  const plain = Math.round(1000 * B.traits.thief.rpPct);
  const { thiefSteal } = await import('../src/battle/enemyTraits.js');
  assert.equal(thiefSteal(t2.c, m, 1), plain, '目覚める前');
  t2.save.persistent.awakened = { fence_mercenary: true };
  m.loot = 0;
  assert.ok(thiefSteal(t2.c, m, 1) > plain * 1.8, '目覚めたあと ×2');
}
// 階を移ると、持ち逃げされた物は買い戻しへ
{
  const t = setup();
  giveWeapon(t);
  const e = put(t, 'thiefGirl', 1, 0);
  withRandom(0, () => t.c.fenceSteal(e, 'heartjackMaster'));
  t.c.resetFence();
  assert.equal((t.run.loot ?? []).length, 0);
  assert.equal(t.run.fencedGear.length, 1);
}
// 素の武器（拾った武器が無い）も盗まれる：素手になり、売られたら買い戻すまで素手
{
  const t = setup();
  assert.equal(t.run.hero.weaponItem ?? null, null);
  const e = put(t, 'thiefGirl', 1, 0);
  t.save.persistent.equipment.armor = null;
  const loot = withRandom(0, () => t.c.fenceSteal(e, 'heartjackMaster'));
  assert.equal(loot.kind, 'weapon');
  assert.ok(loot.item.plain && t.run.hero.weaponLost, '素の武器を盗まれた');
  const { heroWeapon } = await import('../src/battle/heroBonus.js');
  assert.equal(heroWeapon(t.save), 'fist', '素手');
  for (let i = 0; i < 20 && t.c.lootOf(e).length; i++) t.c.fenceAct(e);
  assert.equal(t.c.lootOf(e).length, 0, '売られた');
  assert.ok(t.run.hero.weaponLost, '売られても素手のまま');
  t.run.gold = 1000;
  const i = t.run.fencedGear.findIndex((g) => g.item?.plain);
  assert.ok(t.c.eco.buyBackGear(i).ok);
  assert.ok(!t.run.hero.weaponLost && heroWeapon(t.save) !== 'fist', '買い戻すと、また戦える');
}
// 気まぐれ猫が奪った素の武器も、売りに行く
{
  const t = setup();
  const cat = put(t, 'whimCat', 1, 0);
  t.run.hero.stolenBy = cat.id;
  assert.ok(t.c.fenceCarrying(cat), '素の武器でも、行商ちゃんへ向かう');
  for (let i = 0; i < 20 && t.run.hero.stolenBy != null; i++) t.c.fenceAct(cat);
  assert.equal(t.run.hero.stolenBy, undefined);
  assert.ok(t.run.hero.weaponLost && t.run.fencedGear.some((g) => g.item?.plain));
}
// 逃げ足：1 ターンに 2 歩
{
  const t = setup();
  const e = put(t, 'thiefGirl', 2, 2);
  t.c.fenceHold(e, { kind: 'item', id: 'manaVial' });
  const m = t.exp.merchant;
  const d0 = Math.max(Math.abs(e.tx - m.tx), Math.abs(e.ty - m.ty));
  t.c.fenceAct(e);
  assert.equal(Math.max(Math.abs(e.tx - m.tx), Math.abs(e.ty - m.ty)), d0 - B.fence.steps);
}
console.log('fence: ok');
