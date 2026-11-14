// HP は絶頂のときだけ減る・絶頂の瞬間の吸い上げ・敗北の搾取・敵どうしの絆とユナイト攻撃・保存
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave, newRunHero, saveSchema } from '../src/data/saveSchema.js';
import { migrate, deepMerge } from '../src/core/storage.js';
import { Combat } from '../src/battle/combat.js';
import { Unit } from '../src/dungeon/unit.js';
import { rubAttrsOf, uniteNameOf } from '../src/battle/pairBond.js';
import { collectDebuffs } from '../src/ui/debuffPanel.js';
import { generateArena } from '../src/dungeon/generate.js';
import { conditionOfRace } from '../src/battle/economy.js';

function setup(specs = [['kitten', 6, 5]]) {
  const hero = new Unit({ id: 1, kind: 'hero', speciesId: 'hero', name: '主人公', tx: 5, ty: 5 });
  const enemies = specs.map(([raceId, tx, ty], i) => new Unit({ id: 2 + i, kind: 'enemy', speciesId: raceId, name: raceId, tx, ty, level: 1, maxHp: 60 }));
  const units = [hero, ...enemies];
  const walk = (x, y) => x >= 0 && y >= 0 && x < 30 && y < 30;
  const exp = {
    hero, units, walk, turnCount: 0, map: { isWalkable: walk, isVisible: () => true },
    unitAt: (x, y) => units.find((u) => u.tx === x && u.ty === y) ?? null, refresh: () => {},
    removeUnit: (u) => units.splice(units.indexOf(u), 1),
    stepToward: () => false
  };
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000 });
  const combat = new Combat(B, save, exp);
  const logs = [];
  combat.on('log', (kind, params) => logs.push({ kind, ...params }));
  return { combat, save, hero, enemies, exp, logs };
}
const finish = (c) => { for (let i = 0; i < 300 && c.director.busy(); i++) c.director.update(0.1); };
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

// 絶頂以外では HP が減らない（打撃は MP を奪う）
{
  const { combat, enemies } = setup();
  const hs = combat.hs;
  const hp = hs.hp;
  const mp = hs.mp;
  for (let i = 0; i < 5; i++) {
    withRandom(0.99, () => combat.useSkill(enemies[0], 'kittenTouch', {}));
    finish(combat);
  }
  assert.equal(hs.hp, hp, 'HP は減らない');
  assert.ok(hs.mp < mp, '代わりに MP が減る');
}

// レベルが下がっても最大HPは減らず、上がり直しても二重に増えない
{
  const { combat } = setup();
  const hs = combat.hs;
  const maxHp = hs.maxHp;
  combat.drainHeroExp(3);
  assert.ok(hs.level < 1000);
  assert.equal(hs.maxHp, maxHp);
}

// 絶頂の瞬間に、まとめて大きく吸い上げる。拘束役は経験値を得る
{
  const { combat, enemies, logs } = setup();
  combat.startBound(enemies[0], 'kittenKissHold', true, { answer: 'accept', drainMul: 1 });
  assert.ok(combat.bound);
  combat.hs.mp = 0;
  const level = combat.hs.level;
  const enemyExp = enemies[0].exp;
  combat.checkClimaxStart();
  assert.ok(combat.climax.isClimax());
  assert.ok(logs.some((l) => l.kind === 'climaxStartDrain' && l.amount > 0), '絶頂の瞬間の吸い上げ');
  assert.ok(combat.hs.level < level || combat.hs.exp >= 0);
  assert.ok(enemies[0].exp > enemyExp || enemies[0].level > 1, '拘束役が経験値を得る');
}

// 敵のレベルが上がっても、レベル上昇だけのログは流さない（ポップアップは大きめに1回）
{
  const { combat, enemies, logs } = setup();
  const pops = [];
  combat.on('fx', (e) => { if (e.type === 'callout' && String(e.text).startsWith('Lv UP')) pops.push(e); });
  combat.gainDrainExperience(enemies[0], 5000);
  assert.equal(logs.filter((l) => l.kind === 'enemyLevelUp').length, 0);
  assert.ok(enemies[0].level > 2);
  assert.equal(pops.length, 1);
  assert.ok(pops[0].size >= 30, '大きめ');
}

// 敵どうしの絆：durationSec 秒で、能力上昇 → 部位の技の強化（負け癖は共有しない） → 完遂（ユナイト攻撃が使える）
{
  const { combat, save, enemies, logs } = setup([['kitten', 9, 5], ['mikuGirl', 10, 5]]);
  const [a, b] = enemies;
  save.persistent.debuffs.loseHabit.byRace.kitten = 3;
  const pair = combat.bonds.start(a, b);
  assert.deepEqual(pair.attrs, ['mouth', 'mouth'], '口どうしはキス');
  for (let t = 0; t < B.pairBond.stages[0] + 0.5; t += 0.5) combat.bonds.update(0.5);
  assert.ok(a.level >= 1 + B.pairBond.levelGain, '能力上昇（見せつけの吸収で、さらに上がることもある）');
  for (let t = 0; t < 10; t += 0.5) combat.bonds.update(0.5);
  assert.ok(!(save.persistent.debuffs.loseHabit.byRace.mikuGirl > 0), '負け癖は共有しない（手を出された子だけにつく）');
  assert.ok(logs.some((l) => l.kind === 'pairStage2'));
  for (let t = 0; t < 12; t += 0.5) combat.bonds.update(0.5);
  assert.equal(a.bondPartner, b);
  assert.equal(b.bondPartner, a);
  assert.equal(save.persistent.pairBonds['kitten|mikuGirl'].completed, 1, '絆は永続で記録');
  assert.equal(combat.bonds.active.length, 0);
  // ユナイト攻撃：隣にいる二人が、同時に吸って、二人がかりで拘束する
  a.moveTo(6, 5);
  b.moveTo(6, 6);
  combat.hs.maxMp = 99999; combat.hs.mp = 99999;   // MP が残っていれば、二人がかりの拘束へ（尽きたら、二人のシーン：test-solo-scene.mjs）
  const mp = combat.hs.mp;
  withRandom(0.01, () => combat.enemyDecide(a, { dist: 1, sees: true }));
  assert.ok(logs.some((l) => l.kind === 'uniteAttack'));
  assert.ok(combat.hs.mp < mp);
  assert.ok(combat.bound, '二人がかりで拘束');
  assert.equal(combat.bound.binders.length, 2);
  assert.ok(combat.bound.binders.every((x) => x.unite));
}

// こすり合わせ中に攻撃すると止まる。強化はそのまま
{
  const { combat, enemies } = setup([['blondeBunny', 6, 5], ['powerBunny', 7, 5]]);
  const pair = combat.bonds.start(enemies[0], enemies[1]);
  assert.deepEqual(pair.attrs, ['bust', 'bust']);
  for (let t = 0; t < 11; t += 0.5) combat.bonds.update(0.5);
  combat.heroAttack(enemies[0]);
  assert.equal(combat.bonds.active.length, 0, '中断');
  assert.equal(enemies[1].bondPower, B.pairBond.powerMul, '強化は残る');
  assert.equal(enemies[1].bondPartner, undefined);
}
assert.equal(uniteNameOf(rubAttrsOf('demonicChinaGirl', 'kitten')).includes('サンドイッチ'), true);

// 敗北の搾取：まわりの敵が吸い尽くし、癖を刻む。回想に載る
{
  const { combat, save, enemies } = setup([['kitten', 6, 5], ['mikuGirl', 5, 6]]);
  combat.defeated = { raceId: 'kitten', skillId: 'kittenKissHold', attr: 'mouth', name: 'kitten' };
  const resist = save.persistent.resistances.mouth;
  let recap = null;
  combat.on('defeatRecap', (r) => { recap = r; });
  // 拘束していた子がいなくても、まわりの子（拘束の技を持つ子）が群がって拘束してくる
  assert.equal(withRandom(0.01, () => combat.defeatHarvest()), -1, '拘束の演出');
  assert.ok(combat.bound?.defeatShow, '敗北の拘束');
  assert.equal(combat.bound.binders.length, 2, 'まわりの二人とも');
  for (let i = 0; i < 400 && combat.bound; i++) combat.climax.update?.(0.1);
  if (combat.bound) combat.endDefeatShow();
  assert.ok(save.persistent.resistances.mouth < resist);
  assert.ok(enemies[1].exp > 0 || enemies[1].level > 1);
  combat.finalizeDefeat();
  assert.ok(recap.harvest && recap.harvest.debuffs.length > 0);
  assert.equal(save.persistent.codex.entries.kitten.defeatsBySkill.kittenKissHold, 1, '図鑑：その技で負けた回数');
}

// 負け癖と耐性は、永続デバフの欄には出さない
{
  const save = createDefaultSave();
  save.persistent.debuffs.loseHabit.byRace.kitten = 4;
  save.persistent.resistances.mouth = -20;
  save.persistent.debuffs.fallHabit.stage = 1;
  const ids = collectDebuffs(save.persistent, B).map((d) => d.id);
  assert.ok(!ids.some((id) => id.startsWith('lose:') || id.startsWith('res_')));
  assert.ok(ids.includes('fall'));
}

// 新しいランの主人公：開始レベルは渡したもの（勇者の力の解放で決まる）。デバッグ設定の開始レベルは、もう効かない
{
  assert.equal(saveSchema.currentRun.hero.level, 1);
  const save = createDefaultSave();
  save.persistent.debugSettings.startLevel = 5000;
  save.persistent.debugSettings.priestCompanion = false;
  const hero = newRunHero(save.persistent, B.battle.levelUp, 20);
  assert.equal(hero.level, 20, 'デバッグの開始レベルではなく、渡したレベル');
  assert.equal(hero.maxHp, saveSchema.currentRun.hero.maxHp + 19 * B.battle.levelUp.hp);
  // 古い保存：ラン側にあったデバッグ設定を、永続側へ移す
  const old = { version: 12, currentRun: { debugOptions: { priestCompanion: false, enemySpawnWeights: { kitten: 2 } }, hero: { level: 20 } }, persistent: {} };
  const merged = deepMerge(saveSchema, migrate(old));
  assert.equal(merged.persistent.debugSettings.priestCompanion, false);
  assert.equal(merged.persistent.debugSettings.enemySpawnWeights.kitten, 2);
  assert.equal(merged.currentRun.hero.level, 20, '途中のランのレベルはそのまま');
}

// 模擬戦のアリーナ：ひと部屋。敵は二人ずつ隣り合う
{
  const gen = generateArena(4);
  assert.equal(gen.enemySpawns.length, 4);
  const [a, b] = gen.enemySpawns;
  assert.equal(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)), 1);
}

// ---- お金・装備・アイテム・商人・拠点 ----
{
  // 敵からの贈り物（呪いの装備）は無くなった：古いセーブに残っていても外れる
  const { combat, save } = setup([['blondeBunny', 6, 5]]);
  const p = save.persistent;
  p.equipment = { slots: { bust: { kind: 'gift', id: 'gift:blondeBunny:bust', slot: 'bust', raceId: 'blondeBunny', name: 'x', level: 2 } }, bag: [{ kind: 'gift', id: 'g' }] };
  const eco = combat.eco;
  void eco.p;   // 読み込み直し（ensureEconomy）
  assert.equal(p.equipment.slots, undefined, '前の部位ごとの装備・贈り物は消える');
  assert.equal(p.equipment.bag, undefined);
  assert.equal(p.equipment.armor, null);
  assert.equal(eco.forceGift, undefined);
  assert.equal(eco.drainMulFrom('blondeBunny'), 1);
  // 貢いだ額で、その子に吸われやすくなる
  p.tributes.blondeBunny = 500;
  assert.ok(Math.abs(eco.drainMulFrom('blondeBunny') - (1 + 500 * B.tribute.drainPerGold)) < 1e-9);
}
{
  // 防具：覆っている部位の耐性が上がり、そこを責められるたびに溶かされる
  const { combat, save, enemies, logs } = setup([['blondeBunny', 6, 5]]);
  const eco = combat.eco;
  save.currentRun.gold = 1000;
  const { makeArmor } = await import('../src/data/equipment.js');
  eco.equipPicked(makeArmor('chainMail'));
  assert.equal(eco.resistanceOf('bust'), 10);
  assert.equal(eco.resistanceOf('hip'), 10);
  assert.equal(eco.resistanceOf('mouth'), 0);
  const mail = save.persistent.equipment.armor;
  eco.wearGear([{ attr: 'mouth', unit: enemies[0] }]);
  assert.equal(mail.dur, mail.maxDur, '覆っていない部位では溶けない');
  for (let i = 0; i < mail.maxDur; i++) eco.wearGear([{ attr: 'bust', unit: enemies[0] }]);
  assert.equal(save.persistent.equipment.armor, null, '溶かされて無くなる');
  // 防具によっては最大MPが増える：着ている間だけ。着替える・溶けると戻る
  {
    const hs = combat.hs;
    const bare = hs.maxMp;
    hs.mp = bare;
    eco.equipPicked(makeArmor('prayerRobe'));
    assert.equal(hs.maxMp, bare + Math.round(bare * 0.25), '祈りの法衣：最大MP +25%');
    assert.equal(hs.mp, hs.maxMp, '増えた分だけ MP も入る');
    eco.equipPicked(makeArmor('nunHabit'));
    assert.equal(hs.maxMp, bare + Math.round(bare * 0.12), '着替えると、その防具の分に');
    eco.equipPicked(makeArmor('ironPlate'));
    assert.equal(hs.maxMp, bare, 'MP の増えない防具なら元どおり');
    assert.ok(hs.mp <= hs.maxMp);
    eco.equipPicked(makeArmor('starCape'));
    const cape = save.persistent.equipment.armor;
    for (let i = 0; i < cape.maxDur; i++) eco.wearGear([{ attr: 'hip', unit: enemies[0] }]);
    assert.equal(hs.maxMp, bare, '溶けたら戻る');
  }
  assert.ok(logs.some((l) => l.kind === 'gearMelted'));
  // 行商ちゃんは味方：堕ち度が上がっても値上がりしない
  const base = eco.price(100);
  save.persistent.runFall = 5;
  assert.equal(eco.price(100), base);
  assert.ok(typeof eco.dealLoseHabit === 'undefined', '負け癖の取引は無い');
  // アイテム
  eco.buyItem('manaVial', 'gold');
  combat.hs.mp = 0;
  assert.ok(eco.useItem('manaVial').ok);
  assert.ok(combat.hs.mp > 0);
}
{
  // 盗む技：お金とアイテムを盗まれ、商人ちゃんの店で買い戻せる
  const { combat, save, enemies, logs } = setup([['thiefGirl', 6, 5]]);
  save.currentRun.gold = 200;
  save.persistent.consumables.manaVial = 1;
  withRandom(0.01, () => combat.eco.steal(enemies[0], 'heartjackMaster'));
  assert.ok(save.currentRun.gold < 200);
  // シーフちゃんは盗品を持ったまま（倒せば取り返せる）。階を移ると、行商ちゃんの買い戻しに並ぶ
  assert.equal(combat.lootOf(enemies[0]).length, 1);
  combat.resetFence();
  assert.equal(save.persistent.stolenItems.length, 1);
  assert.ok(logs.some((l) => l.kind === 'goldStolen'));
  // 貢ぐ：その子が強くなる
  save.currentRun.gold = 300;
  combat.eco.tribute(enemies[0]);
  assert.ok(save.persistent.tributes.thiefGirl > 0);
  assert.ok(combat.eco.drainMulFrom('thiefGirl') > 1);
}
{
  // 拠点：最大MP・所持金・お守り
  const save = createDefaultSave();
  save.persistent.baseUpgrades = { maxMp: 2, maxHp: 1 };
  save.currentRun.hero = newRunHero(save.persistent, B.battle.levelUp);
  const { combat: c2 } = setup([]);
  c2.save.persistent.baseUpgrades = { maxMp: 2, maxHp: 1 };
  c2.save.currentRun.hero = save.currentRun.hero;
  c2.eco.applyBaseStats();
  assert.equal(c2.save.currentRun.hero.maxMp, saveSchema.currentRun.hero.maxMp + 2 * B.baseUpgradeValues.maxMp, '魔力の器');
  assert.equal(c2.save.currentRun.hero.maxHp, saveSchema.currentRun.hero.maxHp + 10, '体力の器');
  c2.eco.applyBaseStats();
  assert.equal(c2.save.currentRun.hero.maxMp, saveSchema.currentRun.hero.maxMp + 2 * B.baseUpgradeValues.maxMp, '二重には増えない');
  c2.save.persistent.baseUpgrades.maxMp = 3;
  c2.eco.applyBaseStats();
  assert.equal(c2.save.currentRun.hero.maxMp, saveSchema.currentRun.hero.maxMp + 3 * B.baseUpgradeValues.maxMp, '買い足した分だけ増える');
}


// 拘束で吸われている間も、その子専用の蓄積デバフが進み、発症すれば永続段階へ近づく
{
  const { combat, save, enemies } = setup([['kitten', 6, 5]]);
  const condId = conditionOfRace('kitten');
  combat.startBound(enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  const before = save.currentRun.heroStatus.gauges[condId] ?? 0;
  for (let i = 0; i < 25; i++) {
    combat.hs.mp = combat.hs.maxMp;
    combat.boundPulse(1.2);
  }
  assert.ok((save.currentRun.heroStatus.gauges[condId] ?? 0) > before, '拘束の吸収で、その子の蓄積デバフが進む');
  assert.ok(save.persistent.conditioning[condId]?.onsetKeys.length > 0 || save.persistent.conditioning[condId]?.stage > 0, '発症して、永続段階へ近づく');
}

// 余韻中でも、蓄積デバフは進む
{
  const { combat, save, enemies } = setup([['kitten', 6, 5]]);
  combat.climax.afterglowLeft = 5;
  const condId = conditionOfRace('kitten');
  withRandom(0.99, () => combat.useSkill(enemies[0], 'kittenTease', {}));
  finish(combat);
  combat.bindCondGain(enemies[0], 'kittenKissHold', 1);
  assert.ok((save.currentRun.heroStatus.gauges[condId] ?? 0) > 0, '余韻中も進む');
}

// 拘束攻撃を受けると、その子専用の蓄積デバフが進む
{
  const { combat, save, enemies } = setup([['mikuGirl', 6, 5], ['kitten', 4, 5]]);
  combat.startBound(enemies[0], 'mikuBegKiss', true, { answer: 'resist', drainMul: 1 });
  assert.ok((save.currentRun.heroStatus.gauges[conditionOfRace('mikuGirl')] ?? 0) >= B.conditioning.bindHitGain);
  combat.addBoundBinder(enemies[1], 'kittenKissHold');
  assert.ok((save.currentRun.heroStatus.gauges[conditionOfRace('kitten')] ?? 0) >= B.conditioning.bindHitGain, '加わった子のぶんも進む');
}

// 離れた所からの誘惑を受け入れると、強く効き、自分から歩み寄って拘束される
{
  const near = setup([['mikuGirl', 9, 5]]);
  const mp0 = near.combat.hs.mp;
  withRandom(0.99, () => near.combat.useSkill(near.enemies[0], 'mikuBlowKiss', { choiceResolved: true, choiceAnswer: 'accept', choiceDrainMul: 1 }));
  finish(near.combat);
  assert.ok(near.combat.hs.mp < mp0);
  assert.ok(near.logs.some((l) => l.kind === 'rangedAccept'));
  assert.equal(Math.max(Math.abs(near.hero.tx - 9), Math.abs(near.hero.ty - 5)), 1, '自分から隣まで歩いていく');
  assert.ok(near.combat.bound, 'そのまま拘束される');
  assert.ok(near.combat.bound.surrenderRate >= B.temptation.rangedAccept.surrender);
}

console.log('features: all checks passed');
