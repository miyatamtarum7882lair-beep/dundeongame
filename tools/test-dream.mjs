// 夢魔の夢（勇者のレベル・攻撃の割合・触れたらダメージ無し・床のお金と装備・行商ちゃんの品ぞろえ・入るときのスキル）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { resetRun, freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { attackPower, heroStartLevel } from '../src/battle/heroBonus.js';
import { RUN_SKILLS_BY_ID } from '../src/data/runSkills.js';
import { makeFloorPickups, rollWeapon } from '../src/battle/pickups.js';

function enter() {
  const save = createDefaultSave();
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: null };
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  const r = Math.random;
  let first = true;
  Math.random = () => { if (first) { first = false; return 0.999; } return r(); };
  try {
    exp.startFloor(1);
  } finally {
    Math.random = r;
  }
  return { save, exp, c: exp.combat };
}
const withRandom = (v, fn) => { const r = Math.random; Math.random = typeof v === 'function' ? v : () => v; try { return fn(); } finally { Math.random = r; } };

// 夢の入り口：勇者は毎回同じレベル。勇者の力の解放で上がる。所持金は 0
{
  const save = createDefaultSave();
  resetRun(save);
  assert.equal(save.currentRun.hero.level, B.heroDream.startLevel);
  save.persistent.baseUpgrades = { heroPower: 3 };
  save.currentRun.gold = 500;
  resetRun(save);
  assert.equal(save.currentRun.hero.level, B.heroDream.startLevel + 3 * B.heroDream.levelPerUnlock);
  assert.equal(heroStartLevel(save.persistent, B), save.currentRun.hero.level);
  assert.equal(save.currentRun.gold, 0);
}

// 攻撃：レベル差を見ない。攻撃力は剣 35・拳 55（敵の HP は 100 × 階の増え幅）。拳で触れてしまうと、ダメージは無い
{
  const { exp, c, save } = enter();
  const hero = exp.hero;
  for (const u of exp.units.filter((x) => x.kind === 'enemy')) exp.removeUnit(u);
  const e = exp.spawnEnemy('kitten', hero.tx + 1, hero.ty);
  assert.equal(e.maxHp, B.enemy.hpBase, '1 階の敵の HP は 100');
  const hit = (weapon, level, touchRoll) => {
    e.hp = e.maxHp = 1000;
    c.hs.weapon = weapon;
    c.hs.level = level;
    withRandom((() => { let i = 0; return () => (i++ === 0 ? touchRoll : 0.999); })(), () => c.heroAttack(e));
    return 1000 - e.hp;
  };
  const a = hit('sword', 1000, 0.999);
  const b = hit('sword', 1, 0.999);
  assert.equal(a, b, 'レベル差は関係ない');
  assert.ok(Math.abs(a - B.weapons.sword.attack) <= 1, `剣は 35（${a}）`);
  assert.equal(B.weapons.fist.touchChance, 0.10, '触れてしまう確率は基本 10%');
  const f = withRandom(0.999, () => { e.hp = 1000; c.hs.weapon = 'fist'; c.heroAttack(e); return 1000 - e.hp; });
  assert.ok(Math.abs(f - B.weapons.fist.attack) <= 1, `拳は 55（${f}）`);
  const touched = withRandom(0, () => { e.hp = 1000; c.hs.weapon = 'fist'; c.heroAttack(e); return 1000 - e.hp; });
  assert.equal(touched, 0, 'チャームポイントに触れたら、ダメージは無い');
  // 砥石の + で、攻撃力が上がる
  save.currentRun.hero.weapon = 'sword';
  const s0 = attackPower(save, B);
  save.currentRun.hero.weaponPlus = 2;
  assert.equal(attackPower(save, B), s0 + 2 * B.weapons.plusAttack);
  save.currentRun.hero.weaponPlus = 0;
  // 届く範囲：剣 3 マス・槍は 3 マス＋正面 2 マス先・拳 1 マス
  assert.equal(c.attackTiles(1, 0).length, 3);
  save.currentRun.hero.weapon = 'spear';
  const sp = c.attackTiles(1, 0);
  assert.equal(sp.length, 4);
  assert.ok(sp.some((t) => t.tx === hero.tx + 2 && t.ty === hero.ty), '正面 2 マス先');
  save.currentRun.hero.weapon = 'fist';
  assert.equal(c.attackTiles(1, 0).length, 1);
  save.currentRun.hero.weapon = 'sword';
}

// 床のお金：拾うと所持金。終わったら雪辱ポイントに換わる
{
  const { exp, save } = enter();
  assert.ok(exp.pickups.filter((p) => p.kind === 'gold').length >= B.pickups.gold.min, 'お金が落ちている');
  const pk = exp.pickups.find((p) => p.kind === 'gold');
  exp.checkPickup(pk.x, pk.y);
  assert.equal(save.currentRun.gold, pk.amount);
  assert.ok(!exp.pickups.includes(pk));
  save.currentRun.gold = 52;
  const rp0 = save.persistent.rp ?? 0;
  const got = exp.cashOutGold('clear');
  assert.equal(got, Math.floor(52 / B.pickups.goldPerRp));
  assert.equal(save.persistent.rp, rp0 + got);
  assert.equal(save.currentRun.gold, 0);
  // 敵を倒しても、お金は落とさない
  assert.equal(B.economy.killGold.base, 0);
}

// 床の物：砥石（いまの武器 +）・部位の装備
{
  const { exp, save } = enter();
  const hero = exp.hero;
  const seen = [];
  exp.on('pickupEquip', (p) => seen.push(p));
  const pk = { x: hero.tx, y: hero.ty, kind: 'weapon', item: { id: 'whetstone', plus: 2 } };
  exp.pickups.push(pk);
  exp.checkPickup(hero.tx, hero.ty);
  assert.equal(seen[0], pk, '調べる画面が出る');
  exp.resolvePickup(pk, 'equip');
  assert.equal(save.currentRun.hero.weaponPlus, 2, '砥石で +2');
  assert.ok(!exp.pickups.includes(pk), '使った砥石は消える');
  const g = { x: hero.tx, y: hero.ty, kind: 'gear', item: { kind: 'gear', id: 'ironPlate', slot: 'bust', name: '鉄の胸当て', resist: 8, dur: 24, maxDur: 24 } };
  exp.pickups.push(g);
  exp.resolvePickup(g, 'equip');
  assert.equal(save.persistent.equipment.slots.bust.id, 'ironPlate');
  for (let i = 0; i < 50; i++) {
    const w = rollWeapon(B);
    assert.equal(w.id, 'whetstone');
    assert.ok(w.plus >= 1, '砥石は +1 以上');
  }
  const many = Array.from({ length: 40 }, () => makeFloorPickups(exp, { start: { x: hero.tx, y: hero.ty } }, 3, B)).flat();
  assert.ok(many.some((p) => p.kind !== 'gold'), 'ときどき装備も');
}

// 行商ちゃん：5 枠（道具 2・回復・永続デバフの解除・スキル）
{
  const { c, save } = enter();
  save.persistent.debuffs.touchHabit = { count: 9, stage: 3 };
  const stock = c.eco.merchantStock();
  assert.equal(stock.length, 5);
  assert.deepEqual(stock.map((s) => s.kind), ['item', 'item', 'heal', 'cure', 'skill']);
  assert.notEqual(stock[0].id, stock[1].id);
  assert.equal(c.eco.merchantStock(), stock, '同じ階では同じ品ぞろえ');
  save.currentRun.gold = 9999;
  c.hs.mp = 1;
  save.currentRun.expDensity = 300;
  assert.ok(c.eco.buyStock(2, 'gold').ok);
  assert.equal(c.hs.mp, c.hs.maxMp);
  assert.equal(save.currentRun.expDensity, 0, '濃さも戻る');
  assert.equal(c.eco.buyStock(2, 'gold').ok, false, '売り切れ');
  const cure = stock[3];
  assert.ok(c.eco.buyStock(3, 'gold').ok);
  if (cure.id === 'touch') assert.equal(save.persistent.debuffs.touchHabit.stage, 2, '1 段浅くなる');
  const sk = stock[4].id;
  assert.ok(c.eco.buyStock(4, 'gold').ok);
  assert.equal(save.currentRun.runSkills[sk], 1, 'スキルを覚える');
}

// ダンジョンに入るとき、ランダムなスキルを 1 つ
{
  const { c, save } = enter();
  const id = c.grantEntrySkill();
  assert.ok(RUN_SKILLS_BY_ID[id].active);
  assert.equal(save.currentRun.runSkills[id], 1);
  assert.deepEqual(c.skillSlotIds(), [id]);
}
console.log('dream / weapons / pickups / merchant stock: ok');

// 負けても、お金は貢がされずに雪辱ポイントへ。部位の装備は冒険ごとに無くなる（贈り物＝呪いは残る）
{
  const save = createDefaultSave();
  save.persistent.equipment = { slots: { mouth: null, hand: null, bust: { kind: 'gear', id: 'ironPlate', slot: 'bust', name: 'x', resist: 8, dur: 5, maxDur: 24 }, hip: { kind: 'gift', id: 'g', slot: 'hip', raceId: 'kitten', name: 'y', level: 1 }, foot: null }, bag: [{ kind: 'gear', id: 'sturdyBoots' }] };
  resetRun(save);
  assert.equal(save.persistent.equipment.slots.bust, null, '装備は無くなる');
  assert.equal(save.persistent.equipment.slots.hip.kind, 'gift', '呪いは残る');
  assert.equal(save.persistent.equipment.bag.length, 0);
  const { GEAR } = await import('../src/data/shopCatalog.js');
  const { rollGear } = await import('../src/battle/pickups.js');
  for (let i = 0; i < 200; i++) assert.ok(!GEAR[rollGear().id].touchAlways, '触れたがりの手袋は出ない');
  const fs = await import('node:fs');
  const src = fs.readFileSync(new URL('../src/battle/combatDefeat.js', import.meta.url), 'utf8');
  assert.ok(!/p\.tributes\[d\.raceId\]/.test(src), '負けても所持金は貢がされない');
}

// 行商ちゃん：吸われたレベルの半分を呼び戻す（階ごとに 1 回）。経験値では払えない
{
  const { c, save } = enter();
  save.currentRun.entryHero = { level: 1000, exp: 0 };
  c.hs.level = 800;
  save.currentRun.gold = 500;
  const r = c.eco.restoreInfo();
  assert.equal(r.lost, 200);
  assert.equal(r.n, 100);
  assert.ok(c.eco.restoreLevels().ok);
  assert.equal(c.hs.level, 900);
  assert.equal(save.currentRun.gold, 500 - r.price);
  assert.equal(c.eco.restoreLevels().ok, false, 'この階では 1 回だけ');
  const lv = c.hs.level;
  save.currentRun.gold = 0;
  assert.equal(c.eco.pay(100, 'exp').ok, false, '経験値では払えない');
  assert.equal(c.hs.level, lv);
}
console.log('defeat gold / gear per run / merchant ally: ok');
