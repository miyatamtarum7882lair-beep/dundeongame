// レベル上限1000・触れたがりの手袋・アイテムを奪われて使われる・左右の拘束絵の位置
import assert from 'node:assert/strict';
import { B as B0 } from '../src/data/balance.js';
// この確認は、以前の「自分の番に見せつけてくる」動き（showOff.proactive）で行う。見せつけ返しは test-counter.mjs
const B = { ...B0, temptation: { ...B0.temptation, choiceSkills: null }, showOff: { ...B0.showOff, proactive: true }, counter: { ...B0.counter, enabled: false } };
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Combat } from '../src/battle/combat.js';
import { Unit } from '../src/dungeon/unit.js';
import { makeArmor } from '../src/data/equipment.js';
import { placementFor } from '../src/ui/boundCharmMath.js';
import { kissKindOf, isKissBind, KISS_SE } from '../src/data/kissSounds.js';

function setup(specs) {
  const hero = new Unit({ id: 1, kind: 'hero', speciesId: 'hero', name: '主人公', tx: 5, ty: 5 });
  const enemies = specs.map(([raceId, tx, ty], i) => new Unit({ id: 2 + i, kind: 'enemy', speciesId: raceId, name: raceId, tx, ty, level: 1, maxHp: 600 }));
  const units = [hero, ...enemies];
  const walk = (x, y) => x >= 0 && y >= 0 && x < 30 && y < 30;
  const exp = {
    hero, units, walk, turnCount: 0, map: { isWalkable: walk, isVisible: () => true },
    unitAt: (x, y) => units.find((u) => u.tx === x && u.ty === y) ?? null, refresh: () => {}, removeUnit: (u) => units.splice(units.indexOf(u), 1), stepToward: () => false,
    enemyDist: (e) => Math.max(Math.abs(e.tx - hero.tx), Math.abs(e.ty - hero.ty))
  };
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000 });
  const combat = new Combat(B, save, exp);
  const logs = [];
  combat.on('log', (kind, params) => logs.push({ kind, ...params }));
  return { combat, save, hero, enemies, logs };
}
const finish = (c) => { for (let i = 0; i < 300 && c.director.busy(); i++) c.director.update(0.1); };
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

// レベルの上限は 9999
{
  assert.equal(B.battle.heroLevelMax, 9999);
  assert.equal(B.debug.heroLevelMax, 9999);
  const s = setup([['kitten', 6, 5]]);
  s.save.currentRun.hero.level = 9998;
  s.save.currentRun.hero.exp = 10 ** 9;
  s.combat.killEnemy(s.enemies[0], 0);
  assert.equal(s.save.currentRun.hero.level, 9999, '9999 で止まる');
}

// 触れたがりの手袋：剣でも、攻撃するたびに必ずチャームポイントに触れてしまう
{
  const s = setup([['kitten', 6, 5]]);
  s.save.persistent.equipment.armor = makeArmor('clingyGloves');
  s.save.currentRun.hero.weapon = 'sword';
  for (let i = 0; i < 3; i++) withRandom(0.99, () => s.combat.heroAttack(s.enemies[0]));
  assert.equal(s.logs.filter((l) => l.kind === 'gearTouch').length, 3, '毎回触れる');
  assert.equal(s.logs.filter((l) => l.kind === 'touchPenalty').length, 3);
  assert.ok(s.save.persistent.debuffs.touchHabit.count >= 3);
  // 外すと、剣では触れない
  const t = setup([['kitten', 6, 5]]);
  t.save.currentRun.hero.weapon = 'sword';
  withRandom(0.0, () => t.combat.heroAttack(t.enemies[0]));
  assert.equal(t.logs.filter((l) => l.kind === 'touchPenalty').length, 0);
}

// ポーチを漁られる：シーフ系の子だけ。盗んだ物は持ったまま（取り返すクエストが始まる）
{
  // シーフ以外は漁らない
  const k = setup([['kitten', 6, 5]]);
  k.save.persistent.consumables.manaVial = 1;
  assert.equal(k.combat.eco.canSnatch(k.enemies[0]), false, 'シーフ以外は、ポーチを漁らない');
  assert.equal(k.combat.eco.snatchAndUse(k.enemies[0]), null);
  assert.equal(k.save.persistent.consumables.manaVial, 1);
  // シーフ：予告「ポーチを狙っている」で漁る → 盗品として持つ・クエスト
  const s = setup([['thiefGirl', 6, 5]]);
  s.save.persistent.consumables.manaVial = 1;
  s.enemies[0].showOffCooldown = Infinity;
  s.enemies[0].intent = { kind: 'snatch' };
  const res = withRandom(0.0, () => s.combat.enemyDecide(s.enemies[0], { dist: 1, sees: true }));
  finish(s.combat);
  assert.equal(res, null);
  assert.equal(s.save.persistent.consumables.manaVial, 0, '盗まれた');
  assert.equal(s.combat.lootOf(s.enemies[0])[0]?.id, 'manaVial', '盗品として持っている（その場では使わない）');
  assert.ok(s.logs.some((l) => l.kind === 'itemSnatched'));
  const q = s.save.currentRun.quests?.[0];
  assert.ok(q && q.state === 'active' && q.items.length === 1, 'クエストが始まる');
  // 同じ子は、しばらく漁らない
  s.save.persistent.consumables.soothingIncense = 1;
  assert.equal(s.combat.eco.snatchAndUse(s.enemies[0]), null);
  // 倒すと取り返して、クエスト達成
  s.combat.killEnemy(s.enemies[0], 0);
  assert.equal(s.save.persistent.consumables.manaVial, 1);
  assert.equal(s.save.currentRun.quests[0].state, 'done');
  // 何も持っていなければ漁られない
  const u = setup([['thiefGirl', 6, 5]]);
  assert.equal(u.combat.eco.snatchAndUse(u.enemies[0]), null);
}

// 左右から拘束されたときの絵は、少し外側
{
  const C = B.charm;
  const cfg = { anchorX: C.anchorX, anchorY: C.anchorY, offsetPx: C.offsetPx, sideOffsetPx: C.sideOffsetPx, sizePx: C.sizePx };
  assert.equal(placementFor('right', cfg).x + C.sizePx / 2 - C.anchorX, C.sideOffsetPx);
  assert.ok(C.sideOffsetPx > 310);
}

// 見つめてしまう：カーソルを乗せ続けると目が離せなくなり、その子の蓄積デバフが進む
{
  const s = setup([['kitten', 7, 5]]);
  const e = s.enemies[0];
  const G = B.gaze;
  s.combat.gaze.update(G.startSec * 0.5, e);
  assert.equal(s.combat.conditions.has('gazeLocked'), false, 'まだ平気');
  s.combat.gaze.update(G.startSec * 0.6, e);
  assert.ok(s.combat.conditions.has('gazeLocked'), '目が離せない');
  const before = Object.values(s.save.currentRun.heroStatus.gauges).reduce((a, b) => a + b, 0);
  for (let i = 0; i < 4; i++) s.combat.gaze.update(G.tickSec, e);
  const after = Object.values(s.save.currentRun.heroStatus.gauges).reduce((a, b) => a + b, 0);
  assert.ok(after > before, '見つめるほど蓄積デバフが進む');
  assert.ok(s.combat.gaze.intensity() > 0.5);
  // 目を離すと止まる
  s.combat.gaze.update(0.1, null);
  assert.equal(s.combat.gaze.target, null);
  const g2 = Object.values(s.save.currentRun.heroStatus.gauges).reduce((a, b) => a + b, 0);
  s.combat.gaze.update(5, null);
  assert.equal(Object.values(s.save.currentRun.heroStatus.gauges).reduce((a, b) => a + b, 0), g2);
}

// チャームポイントに触れる：MP・経験値を吸われ、耐性が永続で下がり、癖が進む
{
  const s = setup([['kitten', 6, 5]]);
  s.combat.hs.mp = 300;
  s.combat.hs.exp = 20;
  const resist = s.save.persistent.resistances.mouth;
  const touch = s.save.persistent.debuffs.touchHabit.count;
  const r = s.combat.gaze.touch(s.enemies[0], 'mouth');
  finish(s.combat);
  assert.ok(r.mp > 0 && s.combat.hs.mp < 300, 'MP を吸われる');
  assert.ok(r.exp > 0, '経験値を吸われる');
  // フラッシュバックが出ていれば（クリティカル）、代償が大きい
  const cm = s.logs.some((l) => l.kind === 'critical') ? B.critical.touchMul : 1;
  assert.equal(cm > 1, true, '触れた瞬間のフラッシュバックはクリティカル');
  assert.equal(s.save.persistent.resistances.mouth, resist - Math.round(B.charmTouch.resistDrop * cm));
  assert.equal(s.save.persistent.debuffs.touchHabit.count, touch + Math.round(B.charmTouch.touchHabitGain * cm));
  assert.ok(s.combat.conditions.has('charmed'));
  assert.ok(s.logs.some((l) => l.kind === 'charmTouched'));
}

// キス攻撃の音の分類・こすり合わせの時間
{
  assert.equal(kissKindOf('kissAttack'), 'kiss');
  assert.equal(kissKindOf('drainBerochu'), 'vacuum');
  assert.equal(kissKindOf('pinkBreath'), null);
  assert.ok(isKissBind('kittenKissHold') && !isKissBind('peachBreathHold'));
  assert.ok(KISS_SE.has('vacuumKiss') && KISS_SE.has('kittenKissHold'));
  assert.equal(B.pairBond.durationSec, 20);
  assert.equal(B.pairBond.pulseSec, 4);
  assert.ok(B.pairBond.stages.every((t) => t < 20));
}

// 雪辱ポイントで得た拠点の強化を吸われる
{
  const s = setup([['kitten', 6, 5]]);
  s.save.persistent.baseUpgrades = { maxMp: 2 };
  const mp = s.combat.hs.maxMp;
  const r = s.combat.eco.drainBaseUpgrade(s.enemies[0]);
  finish(s.combat);
  assert.equal(r.id, 'maxMp');
  assert.equal(s.save.persistent.baseUpgrades.maxMp, 1);
  assert.equal(s.combat.hs.maxMp, mp - B.baseUpgradeValues.maxMp);
  assert.ok(s.logs.some((l) => l.kind === 'baseUpgradeDrained'));
  s.save.persistent.baseUpgrades = {};
  assert.equal(s.combat.eco.drainBaseUpgrade(s.enemies[0]), null, '何も無ければ吸われない');
}

// 拘束技以外で MP が尽きる（拘束されていなければ 1 で止まる）と、その子に拘束される
{
  const s = setup([['kitten', 6, 5]]);
  s.combat.hs.mp = 1;
  withRandom(0.99, () => s.combat.useSkill(s.enemies[0], 'kittenTouch', {}));
  finish(s.combat);
  assert.equal(s.combat.hs.mp, 1, '拘束の外では、MP は 0 にならない');
  assert.ok(s.combat.bound, '拘束に移る');
  assert.ok(s.combat.bound.binders.some((b) => b.unit === s.enemies[0]));
  assert.ok(s.logs.some((l) => l.kind === 'mpZeroCaptured'));
}

// 吸われた経験値の行き先
{
  const s = setup([['kitten', 6, 5]]);
  s.combat.gainDrainExperience(s.enemies[0], 120);
  s.combat.gainDrainExperience(s.enemies[0], 30);
  assert.equal(s.save.persistent.drainedBy.kitten, 150);
}

// 自分から押し付ける：デメリットしかない（拘束は終わらない・脱出が戻る・吸われる量が増える）
{
  const s = setup([['kitten', 6, 5]]);
  s.combat.startBound(s.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  s.combat.bound.escapeProgress = s.combat.bound.requiredClicks * 0.5;
  assert.equal(s.combat.selfPress.drainMulFor(s.enemies[0]), 1, '押していなければ倍率なし');
  for (let i = 0; i < 40; i++) s.combat.selfPress.update(0.5, true);
  finish(s.combat);
  assert.ok(s.combat.bound, '拘束は早く終わらない');
  assert.equal(s.combat.bound.pressing, true);
  assert.ok(s.combat.bound.escapeProgress < s.combat.bound.requiredClicks * 0.5, '脱出の進みが戻る');
  // 押し付け続けると、離れられなくなる（絶頂するまで）
  assert.equal(s.combat.bound.selfLocked, true);
  assert.equal(s.combat.selfPress.drainMulFor(s.enemies[0]), B.selfPress.drainMul * B.selfPress.lockedDrainMul);
  assert.ok((s.save.persistent.debuffs.loseHabit.byRace.kitten ?? 0) >= B.selfPress.lockLose, '負け癖が進む');
  s.combat.selfPress.update(1, false);
  assert.equal(s.combat.bound.pressing, true, '離しても押し付け続ける');
  s.combat.escapeBound('escape');
  assert.ok(s.combat.bound, '絶頂するまで逃げられない');
  // 短く押しただけなら、離れられる
  const v = setup([['kitten', 6, 5]]);
  v.combat.startBound(v.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  v.combat.selfPress.update(B.selfPress.lockSec * 0.5, true);
  v.combat.selfPress.update(0.1, false);
  assert.equal(v.combat.bound.selfLocked, undefined);
  const plain = v.combat.selfPress.drainMulFor(v.enemies[0]);
  assert.equal(plain, 1, '離せば倍率なし');
  v.combat.selfPress.update(0.1, true);
  assert.equal(v.combat.selfPress.drainMulFor(v.enemies[0]), B.selfPress.drainMul);
  // 押していなければ、何も起きない
  const t = setup([['kitten', 6, 5]]);
  t.combat.startBound(t.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  t.save.persistent.debuffs.loseHabit.byRace.kitten = 5;
  t.combat.selfPress.update(5, false);
  assert.equal(t.combat.bound.pressing, false);
}

// 敗北後の夢：選んだ内容が、次の冒険の始まりに反映される
{
  const { applyDream, applyDreamToRun } = await import('../src/battle/dream.js');
  const save = createDefaultSave();
  const p = save.persistent;
  applyDream(p, B, 'kitten', 'sweet');
  assert.equal(p.debuffs.loseHabit.byRace.kitten, 1);
  const run = save.currentRun;
  const mp = run.hero.maxMp;
  applyDreamToRun(p, run);
  assert.equal(run.hero.maxMp, Math.round(mp * B.dream.sweetMpMul));
  assert.equal(p.dreamNext, undefined);
  applyDream(p, B, 'kitten', 'again');
  assert.equal(p.tributes.kitten, B.dream.againTribute, 'また会いたい：その子に貢いだのと同じ');
  assert.ok(!p.equipment?.slots, '贈り物（部位ごとの装備）は無い');
  applyDreamToRun(p, run);
  assert.equal(run.gold, B.dream.againGold);
  applyDream(p, B, 'kitten', 'refuse');
  assert.equal(p.dreamEnemyLevels.kitten, B.dream.refuseEnemyLevel, '次にダンジョンに入ったとき、その子だけ強い');
}


// 冒険の終わり：夢の入り口に戻る。勇者のレベルは毎回同じ（勇者の力の解放で上がる）、所持金は 0。敵の種族レベルは戻る（吸った累計などは残る）
{
  const { resetRun } = await import('../src/core/storage.js');
  const { enemyLevel } = await import('../src/battle/enemyStats.js');
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 12, exp: 7, maxHp: 210, maxMp: 388, hp: 3, mp: 0 });
  save.currentRun.gold = 345;
  save.persistent.enemyLevels = { kitten: 9 };
  save.persistent.drainedBy = { kitten: 500 };
  assert.equal(enemyLevel('kitten', 1, save.persistent, B), 1 + 9);
  save.persistent.baseUpgrades = { heroPower: 2 };
  resetRun(save);
  assert.equal(save.currentRun.hero.level, B.heroDream.startLevel + 2 * B.heroDream.levelPerUnlock, '毎回同じレベル（解放ぶん上がる）');
  assert.equal(save.currentRun.hero.hp, save.currentRun.hero.maxHp, 'HP は満タンで始まる');
  assert.equal(save.currentRun.gold, 0, '所持金は 0 から');
  assert.deepEqual(save.persistent.enemyLevels, {});
  assert.equal(enemyLevel('kitten', 1, save.persistent, B), 1, '敵は Lv1 に戻る');
  assert.equal(save.persistent.drainedBy.kitten, 500, '吸った累計は残る');
}

// こすり合わせで、主人公の弱点を教え合う
{
  // 口どうし：お尻が一番弱くても、教え合うのは「口」
  const s = setup([['kitten', 9, 5], ['mikuGirl', 10, 5]]);
  s.save.persistent.resistances.hip = -30;
  const pair = s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  s.combat.bonds.shareWeakness(pair);
  finish(s.combat);
  assert.equal(s.save.persistent.enemyMemory.kitten.weakShared.mouth, 1);
  assert.equal(s.save.persistent.enemyMemory.mikuGirl.weakShared.mouth, 1);
  assert.equal(s.save.persistent.enemyMemory.kitten.weakShared.hip, undefined, 'こすっていない部位は教えない');
  const { weakShareMulFor } = await import('../src/battle/enemyMemory.js');
  assert.ok(weakShareMulFor(s.save.persistent, 'kitten', 'mouth', B) > 1);
  assert.equal(weakShareMulFor(s.save.persistent, 'kitten', 'hip', B), 1);
  // 足どうし：足の弱点を教え合う。台詞も足のもの
  const f2 = setup([['darkSister', 9, 5], ['pamperingLady', 10, 5]]);
  f2.save.persistent.resistances.mouth = -50;
  const fp = f2.combat.bonds.start(f2.enemies[0], f2.enemies[1]);
  assert.deepEqual(fp.attrs, ['foot', 'foot']);
  assert.ok(fp.speed > 1, '脚どうしは早い');
  f2.combat.bonds.shareWeakness(fp);
  finish(f2.combat);
  assert.equal(f2.save.persistent.enemyMemory.darkSister.weakShared.foot, 1);
  assert.equal(f2.save.persistent.enemyMemory.darkSister.weakShared.mouth, undefined);
  assert.ok(!f2.logs.some((l) => l.kind === 'speak' && /唇|キス/.test(JSON.stringify(l))), '足どうしで口の話をしない');
  // 恋人つなぎ（手どうし）は、1回で2段覚える
  const h2 = setup([['demonicChinaGirl', 9, 5], ['jiangshiGirl', 10, 5]]);
  const hp2 = h2.combat.bonds.start(h2.enemies[0], h2.enemies[1]);
  h2.combat.bonds.shareWeakness(hp2);
  finish(h2.combat);
  const hw = h2.save.persistent.enemyMemory.demonicChinaGirl.weakShared;
  assert.ok((hw.bust ?? 0) + (hw.hand ?? 0) >= 1);
  assert.ok(s.logs.some((l) => l.kind === 'weakShared'));
}

// 拘束のリズム：拘束技ごとに間隔が違い、パルスごとにポップアップが出る
{
  const { bindPatternIdFor, BIND_PATTERNS } = await import('../src/data/bindPatterns.js');
  assert.equal(bindPatternIdFor('kittenKissHold', 'mouth'), 'vacuum');
  assert.equal(bindPatternIdFor('peachBreathHold', 'mouth'), 'steady');
  const { SKILL_DEFS } = await import('../src/data/skills.js');
  const ids = (attr) => Object.keys(SKILL_DEFS).filter((id) => SKILL_DEFS[id].category === 'bind' && SKILL_DEFS[id].attr === attr);
  const hip = ids('hip').map((id) => bindPatternIdFor(id, 'hip'));
  const foot = ids('foot').map((id) => bindPatternIdFor(id, 'foot'));
  assert.ok(hip.filter((x) => x === 'heavy').length >= hip.length / 2, '尻は重く間をおく子が多い');
  assert.ok(foot.filter((x) => x === 'rhythm').length >= foot.length / 2, '足は一定間隔の子が多い');
  assert.ok(BIND_PATTERNS.heavy.everySec > BIND_PATTERNS.rhythm.everySec && BIND_PATTERNS.heavy.amountMul > BIND_PATTERNS.rhythm.amountMul);
  // 口のキス拘束は、短い間隔で吸い続ける
  const s = setup([['kitten', 6, 5]]);
  const pops = [];
  s.combat.on('bindDrainPopup', (e) => pops.push(e));
  s.combat.startBound(s.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  const mp0 = s.combat.hs.mp;
  for (let i = 0; i < 30; i++) s.combat.boundUpdate(0.1);
  assert.ok(s.combat.hs.mp < mp0);
  assert.ok(pops.length >= 2 && pops.every((e) => e.unit === s.enemies[0]), 'パルスごとのポップアップ');
  // 自分から押し付けると、パルスが速くなる
  const t = setup([['kitten', 6, 5]]);
  t.combat.startBound(t.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  t.combat.bound.pressing = true;
  const b = t.combat.bound.binders[0];
  b.pulseTimer = 0;
  t.combat.boundUpdate(0.1);
  assert.ok(Math.abs(b.pulseTimer - 0.1 * B.selfPress.pulseRateMul) < 1e-9);
}

// 敵はダンジョンに入るたびに Lv1 から。最大 HP は階で決まる（硬さは受けるダメージの倍率。エリート個体など）
{
  const { enemyLevel } = await import('../src/battle/enemyStats.js');
  const { floorHpMul } = await import('../src/battle/heroBonus.js');
  const p = createDefaultSave().persistent;
  assert.equal(enemyLevel('pinkSuccubus', 3, p, B), 1);
  assert.equal(floorHpMul(B.dungeon, 1), 1);
  assert.ok(Math.abs(floorHpMul(B.dungeon, 2) - 1.2) < 1e-9, '1 階深くなるごとに +20%');
}

// チャームポイントを見せつけてくる：フラッシュバック・目が離せない・蓄積デバフ
{
  const s = setup([['kitten', 8, 5]]);
  const flashes = [];
  s.combat.on('flashbackStart', (e) => flashes.push(e));
  s.combat.hs.mp = 300;
  withRandom(0.0, () => s.combat.enemyDecide(s.enemies[0], { dist: 3, sees: true }));
  finish(s.combat);
  assert.ok(s.logs.some((l) => l.kind === 'showOff'), '見せつけた');
  assert.ok(s.combat.conditions.has('gazeLocked'));
  assert.ok(s.combat.hs.mp < 300);
  assert.ok(flashes.length >= 1, 'フラッシュバック');
  // しばらくは見せつけない
  const n = s.logs.filter((l) => l.kind === 'showOff').length;
  withRandom(0.0, () => s.combat.enemyDecide(s.enemies[0], { dist: 3, sees: true }));
  finish(s.combat);
  assert.equal(s.logs.filter((l) => l.kind === 'showOff').length, n);
}

// こすり合わせ：同じ子どうしが起こりやすい。見ているだけで吸われ、双子の共鳴が残る
{
  assert.ok(B.pairBond.sameSpeciesMul > B.pairBond.relatedMul && B.pairBond.otherMul < 1);
  const s = setup([['kitten', 9, 5], ['kitten', 10, 5]]);
  s.combat.hs.mp = 300;
  s.combat.hs.exp = 20;
  const pair = s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  assert.equal(pair.twin, true);
  s.combat.bonds.update(B.pairBond.pulseSec);
  finish(s.combat);
  assert.ok(s.combat.hs.mp < 300, '見ているだけで吸われる');
  for (let t = 0; t < B.pairBond.durationSec + 1; t += 0.5) s.combat.bonds.update(0.5);
  finish(s.combat);
  assert.equal(s.save.persistent.enemyMemory.kitten.twinBonds, 1, '双子の共鳴');
  const { drainMulFor } = await import('../src/battle/enemyMemory.js');
  assert.ok(drainMulFor(s.save.persistent, 'kitten', B) > 1);
  // 違う子どうしは、双子ではない
  const t = setup([['kitten', 9, 5], ['mikuGirl', 10, 5]]);
  assert.equal(t.combat.bonds.start(t.enemies[0], t.enemies[1]).twin, false);
}

// 見せつけの誘いに乗って触れると、デメリットが大きい
{
  const a = setup([['kitten', 6, 5]]);
  const b = setup([['kitten', 6, 5]]);
  for (const s of [a, b]) { s.combat.hs.mp = 300; s.combat.hs.exp = 25; }
  const ra = a.combat.gaze.touch(a.enemies[0], 'mouth');
  const rb = b.combat.gaze.touch(b.enemies[0], 'mouth', { invited: true });
  finish(a.combat);
  finish(b.combat);
  assert.ok(rb.mp > ra.mp, 'MP を多く吸われる');
  assert.ok(b.save.persistent.resistances.mouth < a.save.persistent.resistances.mouth, '耐性も大きく下がる');
  assert.ok(b.logs.some((l) => l.kind === 'showOffTouched'));
}

// 脱出：デバフで増える分は弱められる
{
  const s = setup([['kitten', 6, 5]]);
  s.combat.startBound(s.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  const plain = s.combat.bound.requiredClicks;
  s.combat.conditions.addStatus('tempted', 5);
  const heavy = s.combat.getRequiredClicks();
  assert.ok(heavy - plain <= Math.ceil(plain * 0.5), '増えすぎない');
  assert.ok(plain <= B.escape.baseClicks * 2);
}

// レベル1・経験値0まで吸い尽くされたら、強制敗北
{
  const s = setup([['kitten', 6, 5]]);
  Object.assign(s.combat.hs, { level: 1, exp: 5 });
  const res = s.combat.drainHeroExp(5);
  assert.ok(res.lost > 0 && s.combat.hs.exp === 0);
  s.combat.gainDrainExperience(s.enemies[0], res.lost);
  assert.ok(s.combat.defeated?.exhausted, '強制敗北');
  assert.equal(s.combat.defeated.raceId, 'kitten');
  assert.ok(s.logs.some((l) => l.kind === 'expExhausted'));
  // 最初から Lv1・経験値0 で、吸われる物が無いときは敗北しない
  const t = setup([['kitten', 6, 5]]);
  Object.assign(t.combat.hs, { level: 1, exp: 0 });
  t.combat.drainHeroExp(1);
  t.combat.gainDrainExperience(t.enemies[0], 1);
  assert.equal(t.combat.defeated, null);
}

// 背後からの攻撃：強く、体勢を崩される
{
  const front = setup([['kitten', 6, 5]]);
  const back = setup([['kitten', 4, 5]]);
  for (const s of [front, back]) { s.hero.setDir(1, 0); s.combat.hs.mp = 300; }
  withRandom(0.99, () => front.combat.useSkill(front.enemies[0], 'kittenTouch', {}));
  withRandom(0.99, () => back.combat.useSkill(back.enemies[0], 'kittenTouch', {}));
  finish(front.combat);
  finish(back.combat);
  assert.ok(back.combat.hs.mp < front.combat.hs.mp, '背後からのほうが多く吸われる');
  assert.ok(back.combat.conditions.has('offBalance'));
  assert.ok(back.logs.some((l) => l.kind === 'backAttack'));
}

// 見せつけ：敵の1ターンに1回だけ。誘いに乗るほど連鎖する
{
  const s = setup([['kitten', 8, 5], ['mikuGirl', 8, 6]]);
  withRandom(0.0, () => s.combat.enemyDecide(s.enemies[0], { dist: 3, sees: true }));
  withRandom(0.0, () => s.combat.enemyDecide(s.enemies[1], { dist: 3, sees: true }));
  finish(s.combat);
  assert.equal(s.logs.filter((l) => l.kind === 'showOff').length, 1, '1ターンに1回');
  s.combat.gaze.touch(s.enemies[0], 'mouth', { invited: true });
  s.combat.gaze.touch(s.enemies[0], 'mouth', { invited: true });
  finish(s.combat);
  assert.equal(s.save.currentRun.inviteChain, 2);
}

// フラッシュバックが出た技はクリティカル：同じ技でも強い
{
  const run = (allow) => {
    const s = setup([['kitten', 4, 5]]);   // 背後から（フラッシュバックの機会がある）
    s.hero.setDir(1, 0);
    s.combat.hs.mp = 300;
    if (!allow) s.combat.flashback.isBlocked = () => true;
    withRandom(0.0, () => s.combat.useSkill(s.enemies[0], 'kittenTouch', {}));
    finish(s.combat);
    return { mp: s.combat.hs.mp, crit: s.logs.some((l) => l.kind === 'critical') };
  };
  const on = run(true);
  const off = run(false);
  assert.equal(on.crit, true);
  assert.equal(off.crit, false);
  assert.ok(on.mp < off.mp, 'クリティカルのほうが多く吸われる');
}

// 同じチャームポイントで何人にも拘束されると、その部位に大きな強化（部位がばらばらなら何も起きない）
{
  // 口・胸：ばらばら → 何も起きない
  const mixed = setup([['kitten', 6, 5], ['blondeBunny', 4, 5]]);
  mixed.combat.startBound(mixed.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  mixed.combat.addBoundBinder(mixed.enemies[1], 'pafuHold');
  assert.equal(mixed.combat.charmTierOf().tier, null);
  // 胸・胸：二重責め
  const two = setup([['angelGirl', 6, 5], ['blondeBunny', 4, 5]]);
  two.combat.startBound(two.enemies[0], 'angelHug', true, { answer: 'resist', drainMul: 1 });
  two.combat.addBoundBinder(two.enemies[1], 'pafuHold');
  const ct = two.combat.charmTierOf();
  assert.equal(ct.attr, 'bust');
  assert.equal(ct.count, 2);
  assert.equal(ct.tier?.name, 'おっぱいサンド');
  assert.ok(ct.tier.drainMul > 1 && B.charmTiers.every((t) => !t || t.drainMul <= 2), '吸われる量は最大 2 倍');
  assert.ok(two.logs.some((l) => l.kind === 'charmTier'));
  assert.ok(two.combat.conditions.has('doubleSoaked'));
  // 胸で責められているとき、胸の拘束技を持つ子は胸で加わる
  const join = setup([['angelGirl', 6, 5], ['blondeBunny', 4, 5]]);
  join.combat.startBound(join.enemies[0], 'angelHug', true, { answer: 'resist', drainMul: 1 });
  withRandom(0.0, () => join.combat.tryUnite(join.enemies[1]));
  assert.equal(join.combat.bound.binders[1]?.attr, 'bust');
  assert.ok(!Combat.prototype.getRequiredClicks.toString().includes('charmTier'), '脱出の回数には影響しない');
}

// なめた擦り付け：目の前で始め、見入るほど重くなる。攻撃すればやめさせられる
{
  const s = setup([['kitten', 6, 5], ['mikuGirl', 7, 5]]);
  s.save.persistent.debuffs.loseHabit.byRace.kitten = 1;
  s.combat.hs.mp = 300;
  s.enemies[0].showOffCooldown = Infinity;
  withRandom(0.0, () => s.combat.enemyDecide(s.enemies[0], { dist: 1, sees: true }));
  const pair = s.combat.bonds.active[0];
  assert.ok(pair?.mock, '目の前でこすり合わせ始めた');
  s.combat.bonds.update(B.pairBond.pulseSec);
  const mp1 = 300 - s.combat.hs.mp;
  s.combat.bonds.update(B.pairBond.pulseSec);
  const mp2 = 300 - s.combat.hs.mp - mp1;
  assert.ok(mp2 > mp1, '見入るほど、多く吸われる');
  s.combat.bonds.interrupt(s.enemies[0]);
  assert.equal(s.combat.bonds.active.length, 0, '攻撃すればやめさせられる');
}

// 重ね責めの、部位ごとの効果
{
  const bindTwo = (a, sa, b, sb) => {
    const s = setup([[a, 6, 5], [b, 4, 5]]);
    s.combat.startBound(s.enemies[0], sa, true, { answer: 'resist', drainMul: 1 });
    s.combat.addBoundBinder(s.enemies[1], sb);
    return s;
  };
  // 口：唇の封印。触れたときに深く吸われる
  const touchMp = (two) => {
    const m = two ? bindTwo('kitten', 'kittenKissHold', 'mikuGirl', 'mikuBegKiss') : setup([['kitten', 6, 5]]);
    if (!two) m.combat.startBound(m.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
    m.combat.hs.mp = 5000; m.combat.hs.maxMp = 5000;
    m.combat.bound.isBackBind = false;
    m.hero.dir = { dx: Math.sign(m.enemies[0].tx - m.hero.tx), dy: Math.sign(m.enemies[0].ty - m.hero.ty) };
    return withRandom(0.99, () => { m.combat.boundTouch(m.enemies[0]); return 5000 - m.combat.hs.mp; });
  };
  assert.ok(touchMp(true) > touchMp(false), '唇を重ねられていると深く吸われる');
  // 胸：甘えが満ちると、勝手に押し付けてしまう
  const b = bindTwo('angelGirl', 'angelHug', 'blondeBunny', 'pafuHold');
  b.combat.hs.mp = 999;
  b.combat.hs.maxMp = 999;
  for (let i = 0; i < 12; i++) b.combat.boundPulse(1.2);
  b.combat.selfPress.update(0.1, false);
  assert.equal(b.combat.bound.pressing, true, '勝手に押し付けている');
  // 手：解放後、攻撃のたびに触れてしまう
  const h = bindTwo('kitten', 'kittenKissHold', 'mikuGirl', 'mikuBegKiss');
  h.combat.bound.binders.forEach((x) => { x.attr = 'hand'; });
  h.combat.boundPulse(1.2);
  h.combat.escapeBound();
  assert.ok(h.combat.conditions.has('handLed'));
  // 尻：解放後、腰が抜けて立てない
  const hip = bindTwo('thiefGirl', 'thiefHold', 'velvetBunny', 'velvetPress');
  hip.combat.boundPulse(1.2);
  hip.combat.escapeBound();
  assert.ok(hip.combat.stunTurns > 0, '立てない');
  // 足：解放後、歩くたびに足がもつれる
  const f = bindTwo('darkSister', 'sinShackle', 'dreamLady', 'lapPillow');
  f.combat.boundPulse(1.2);
  f.combat.escapeBound();
  assert.ok(f.combat.conditions.has('footTamed'));
  assert.equal(withRandom(0.0, () => f.combat.stumbleCheck()), true);
}

// 吸われる経験値：レベルによる換算はしない（どのレベルでも同じ量）。重なる堕落が深いほど大きい
{
  const lo = setup([['kitten', 6, 5]]);
  const hi = setup([['kitten', 6, 5]]);
  Object.assign(lo.combat.hs, { level: 300, exp: 5000 });
  Object.assign(hi.combat.hs, { level: 3000, exp: 5000 });
  const a = lo.combat.drainHeroExp(0.2);
  const b = hi.combat.drainHeroExp(0.2);
  assert.equal(a.lost, Math.round(B.battle.expDrainBase * 0.2 * B.battle.expDrainOutsideMul), '基礎値 × 割合（絶頂の外は抑えめ）');
  assert.equal(a.lost, b.lost, 'レベルが違っても、同じ量');
  assert.ok(Math.abs(a.units - a.lost) < 1e-9, '敵が育つ量も同じ');
  // 重なる堕落：永続デバフを 6 個重ねると 2 段（×10）
  const d = hi.save.persistent.debuffs;
  d.fallHabit.stage = 1; d.touchHabit.stage = 1; d.beggingHabit.stage = 1;
  hi.save.persistent.conditioning = { temptHabit: { stage: 1, onsetKeys: [], recovery: 0 }, pinkDrunk: { stage: 1, onsetKeys: [], recovery: 0 }, whisperWeak: { stage: 1, onsetKeys: [], recovery: 0 } };
  hi.combat.debuffEpoch += 1;
  hi.combat.hs.exp = 1e7;
  const c = hi.combat.drainHeroExp(0.2);
  assert.equal(hi.combat.stackedFallMul(), B.stackedFall.expMul[1], '6 個で 2 段');
  assert.equal(c.lost, Math.round(B.battle.expDrainBase * 0.2 * B.battle.expDrainOutsideMul * B.stackedFall.expMul[1]), '吸われる量も ×10');
  assert.ok(Math.abs(c.units - B.battle.expDrainBase * 0.2 * B.battle.expDrainOutsideMul) < 1, '敵が育つ量は、倍率をかける前');
  assert.equal(hi.save.persistent.debuffs.stackedFall.stage, 2);
  assert.ok(hi.logs.some((l) => l.kind === 'stackedFallUp'), '深まったと知らせる');
}

// デバッグ：敵情報の初期化
{
  const { resetEnemyData } = await import('../src/core/resetEnemyData.js');
  const save = createDefaultSave();
  const p = save.persistent;
  Object.assign(p, { enemyLevels: { kitten: 5 }, drainedBy: { kitten: 300 }, enemyMemory: { kitten: { weakShared: { hip: 2 } } }, pairBonds: { 'a|b': { completed: 1 } } });
  p.learning.markScore.kitten = 70;
  p.debuffs.loseHabit.byRace.kitten = 3;
  p.codex.entries.kitten = { seen: true };
  p.charmPoints.kitten = [{ attr: 'mouth', cx: 0.5, cy: 0.2, zoom: 2 }];
  resetEnemyData(p);
  assert.deepEqual(p.enemyLevels, {});
  assert.deepEqual(p.drainedBy, {});
  assert.equal(p.learning.markScore.kitten, undefined);
  assert.equal(p.debuffs.loseHabit.byRace.kitten, 3, '選ばなければ主人公側は残る');
  assert.ok(p.codex.entries.kitten, '選ばなければ図鑑は残る');
  assert.ok(p.charmPoints.kitten, 'チャームポイントの設定は消さない');
  resetEnemyData(p, { withHero: true, withCodex: true });
  assert.equal(p.debuffs.loseHabit.byRace.kitten, undefined);
  assert.deepEqual(p.codex.entries, {});
}
// デバッグ：チャームポイントの位置以外の敵情報を、すべて初期化
{
  const { resetEnemyData } = await import('../src/core/resetEnemyData.js');
  const save = createDefaultSave();
  const p = save.persistent;
  Object.assign(p, { enemyLevels: { kitten: 5 }, awakened: { sig_kitten: true }, feats: { sig_kitten: 2 }, events: { catAttach: { n: 1 } }, spawnSeen: { kitten: 9 }, lured: { kitten: { finisher: 3 } }, stolenItems: [{ id: 'manaVial', raceId: 'thiefGirl' }], characterProfiles: { kitten: { cx: 0.4 } } });
  p.debuffs.loseHabit.byRace.kitten = 3;
  p.debuffs.duoMarks = { a: 2 };
  p.codex.entries.kitten = { seen: true };
  p.charmPoints.kitten = [{ attr: 'mouth', cx: 0.5, cy: 0.2, zoom: 2 }];
  p.rp = 120;
  const done = resetEnemyData(p, { everything: true });
  for (const k of ['enemyLevels', 'awakened', 'feats', 'events', 'spawnSeen', 'lured']) assert.deepEqual(p[k], {}, k + ' を消した');
  assert.deepEqual(p.stolenItems, []);
  assert.deepEqual(p.debuffs.duoMarks, {});
  assert.equal(p.debuffs.loseHabit.byRace.kitten, undefined);
  assert.deepEqual(p.codex.entries, {});
  assert.deepEqual(p.charmPoints.kitten, [{ attr: 'mouth', cx: 0.5, cy: 0.2, zoom: 2 }], 'チャームポイントの位置は残す');
  assert.ok(p.characterProfiles.kitten, '一枚絵の見せ方は残す');
  assert.equal(p.rp, 120, '主人公の進み具合は残す');
  assert.ok(done.includes('目覚めた力'));
}

// ドレインは主人公のレベル・最大MPを見ない
{
  const run = (level, maxMp) => {
    const s = setup([['kitten', 6, 5]]);
    Object.assign(s.combat.hs, { level, maxMp, mp: maxMp });
    s.combat.flashback.isBlocked = () => true;
    withRandom(0.5, () => s.combat.useSkill(s.enemies[0], 'kittenTouch', {}));
    finish(s.combat);
    return maxMp - s.combat.hs.mp;
  };
  assert.equal(run(2, 300), run(40, 900), 'レベル・最大MPが違っても、吸われる MP は同じ');
}

// 脱出ゲージは、勝手には減らない
{
  const s = setup([['kitten', 6, 5]]);
  s.combat.startBound(s.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  s.combat.bound.surrenderRate = 1;
  s.combat.refreshBoundRequirement();
  s.combat.bound.escapeProgress = 2;
  const before = s.combat.bound.escapeProgress / s.combat.bound.requiredClicks;
  for (let i = 0; i < 5; i++) s.combat.boundSecond();
  const after = s.combat.bound.escapeProgress / s.combat.bound.requiredClicks;
  assert.ok(after >= before - 1e-9, '身を任せていても、勝手には減らない');
}

// 負けると、負かした子の永続デバフが進む（付きやすく）
{
  const s = setup([['kitten', 6, 5], ['mikuGirl', 7, 5]]);
  s.combat.defeated = { raceId: 'kitten', skillId: 'kittenKissHold', attr: 'mouth', name: 'kitten' };
  s.combat.defeatHarvest();
  // まわりの子が群がって拘束してくる：絶頂が終わるまで進める
  for (let i = 0; i < 400 && s.combat.bound; i++) { s.combat.boundUpdate(0.1); s.combat.climax.update(0.1); }
  finish(s.combat);
  assert.ok(s.combat.conditions.stage('temptHabit') >= 1, '負けただけで、負かした子の永続段階が進む');
  // 絶頂させられると、拘束役の蓄積デバフに発症が刻まれる
  const t = setup([['kitten', 6, 5]]);
  t.combat.startBound(t.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  t.combat.onFinish();
  assert.equal(t.save.persistent.conditioning.temptHabit.onsetKeys.length, 1);
}

// 見せつけ：断ったターンは、もう誘わない。乗ると、ターンを使わずに続けて誘われる
{
  const s = setup([['kitten', 8, 5], ['mikuGirl', 8, 7]]);
  s.combat.refuseInvite(s.enemies[0]);
  withRandom(0.0, () => s.combat.enemyDecide(s.enemies[1], { dist: 3, sees: true }));
  finish(s.combat);
  assert.equal(s.logs.filter((l) => l.kind === 'showOff').length, 0, '断ったターンは誘わない');
  // 乗ると、続けて見せつけてくる（ターンは進まない）
  const t = setup([['kitten', 8, 5]]);
  const turn = t.combat.exp.turnCount;
  t.combat.gaze.touch(t.enemies[0], 'mouth', { invited: true });
  t.combat.continueInvite(t.enemies[0]);
  finish(t.combat);
  assert.equal(t.logs.filter((l) => l.kind === 'showOff').length, 1, '続けて見せつけてきた');
  assert.equal(t.combat.exp.turnCount, turn);
  assert.equal(t.save.currentRun.inviteChain, 1);
}

// 絶頂のあと：解放した子はこちらを向いたまま、おかわりに誘ってくる
{
  const s = setup([['kitten', 6, 5]]);
  s.combat.startBound(s.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  s.combat.climax.afterglowLeft = 5;
  s.combat.hs.mp = 200;
  withRandom(0.0, () => s.combat.escapeBound('climax'));   // おかわりは確率（負け癖などで上がる）
  const e = s.enemies[0];
  assert.equal(Math.sign(s.hero.tx - e.tx), e.dir.dx, 'こちらを向いている');
  assert.ok(s.combat.encore, 'おかわりの誘い');
  s.combat.answerEncore('accept');
  finish(s.combat);
  assert.ok(s.combat.bound, 'もう一度拘束される');
  assert.equal(s.combat.climax.afterglowLeft, 0, '余韻の守りを捨てる');
  assert.ok(s.combat.hs.mp <= Math.round(200 * B.encore.mpKeep) + 1);
  assert.ok((s.save.persistent.debuffs.loseHabit.byRace.kitten ?? 0) >= 1);
  // 断ると、拘束されない
  const t = setup([['kitten', 6, 5]]);
  t.combat.startBound(t.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  withRandom(0.0, () => t.combat.escapeBound('climax'));
  t.combat.answerEncore('refuse');
  finish(t.combat);
  assert.equal(t.combat.bound, null);
  assert.equal(t.combat.encore, null);
}

// 拘束が長引くほど、吸われる量がエスカレートする
{
  const s = setup([['thiefGirl', 6, 5]]);
  s.combat.startBound(s.enemies[0], 'thiefHold', true, { answer: 'resist', drainMul: 1 });
  s.combat.hs.mp = 999;
  s.combat.hs.maxMp = 999;
  const pulse = () => { const before = s.combat.hs.mp; s.combat.boundPulse(1.2); return before - s.combat.hs.mp; };
  const early = pulse();
  s.combat.bound.elapsed = 30;
  const late = pulse();
  assert.ok(late > early * 1.5, '長引くほど多く吸われる');
  assert.equal(s.combat.bindEscalation(), Math.min(B.bound.escalateMax, 1 + B.bound.escalatePerSec * 30));
}

// おかわりの誘いの最中は、ほかの子は動かない
{
  const s = setup([['kitten', 6, 5], ['mikuGirl', 8, 5]]);
  s.combat.encore = { unit: s.enemies[0], units: [s.enemies[0]], age: 0, timeoutSec: 6, line: 'x' };
  const r = withRandom(0.0, () => s.combat.enemyDecide(s.enemies[1], { dist: 2, sees: true }));
  assert.equal(r, null);
  assert.equal(s.combat.choice, null, '選択肢で誘いが中断されない');
  assert.equal(s.logs.filter((l) => l.kind === 'showOff').length, 0);
}

// おかわりの誘い：いちばん吸い取った子が、その量を見せびらかす
{
  const s = setup([['kitten', 6, 5], ['mikuGirl', 4, 5]]);
  s.combat.startBound(s.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  s.combat.addBoundBinder(s.enemies[1], 'mikuBegKiss');
  s.combat.gainDrainExperience(s.enemies[1], 80);
  s.combat.gainDrainExperience(s.enemies[0], 20);
  withRandom(0.0, () => s.combat.escapeBound('climax'));
  assert.equal(s.combat.encore.unit, s.enemies[1], 'いちばん吸い取った子');
  assert.ok(s.combat.encore.amount >= 80, 'その子が吸い取った量');
  assert.ok(s.combat.encore.attr);
}

// 敵の永続能力：種族レベル 50 ごとに覚え、きっかけで段が上がる（ゲームをまたいで残る）
{
  const { addLifetimeLevels, growPerk, perkLevel, PERKS } = await import('../src/battle/enemyPerks.js');
  const save = createDefaultSave();
  const p = save.persistent;
  let ev = addLifetimeLevels(p, 'kitten', 48, ['mouth'], B);   // 種族レベルは 1 から：1 + 48 = 49
  assert.equal(ev.length, 0);
  ev = addLifetimeLevels(p, 'kitten', 1, ['mouth'], B);
  assert.equal(ev.length, 1, '50 で1つ覚える');
  addLifetimeLevels(p, 'kitten', 300, ['mouth'], B);   // 種族レベル 350（1000 からは追加の枠）
  assert.equal(p.enemyPerks.kitten.slots.length, B.enemyPerks.maxSlots, '最大 5 枠');
  for (let k = 0; k < 100; k++) growPerk(p, 'kitten', ['mouth'], B);
  assert.ok(p.enemyPerks.kitten.slots.every((x) => x.level <= B.enemyPerks.maxLevel && x.level === 10), '10 段で最大');
  assert.ok(Object.keys(PERKS).length >= 40, '40 種類');
  { const { perkText } = await import('../src/battle/enemyPerks.js'); for (const id of Object.keys(PERKS)) assert.ok(!/NaN|undefined/.test(perkText(id, 10)), id); assert.equal(perkText('escapeTax', 10).endsWith('-80%'), true); assert.ok(!PERKS.supple && !PERKS.clingyArms && !PERKS.evadeSeal, '消した能力'); assert.equal(perkText('gazeChain', 10).endsWith('+2'), true); }
  // 部位による傾き：胸の子は、胸に合う能力を覚えやすい
  let bustBias = 0;
  for (let k = 0; k < 200; k++) {
    const q = createDefaultSave().persistent;
    const [e1] = addLifetimeLevels(q, 'x', 50, ['bust'], B);
    if (PERKS[e1.id].bias.includes('bust')) bustBias++;
  }
  assert.ok(bustBias > 100, '胸に合う能力が多い（' + bustBias + '/200）');
  // 戦闘中：種族レベルが上がると覚え、絶頂させると段が上がる
  const t = setup([['kitten', 6, 5]]);
  t.save.persistent.enemyPerks = { kitten: { lifetimeLevels: 49, slots: [] } };
  t.combat.raceGain(t.enemies[0], 100);
  assert.ok(t.save.persistent.enemyPerks.kitten.slots.length >= 1);
  assert.ok(t.logs.some((l) => l.kind === 'perkNew'));
  const lv0 = t.save.persistent.enemyPerks.kitten.slots[0].level;
  t.combat.startBound(t.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  t.combat.onFinish();
  assert.equal(t.save.persistent.enemyPerks.kitten.slots[0].level, lv0 + 1, '絶頂させると強くなる');
}

// 追加枠：こすり合わせを完遂すると、お互いに能力を1つ渡す。いっぱいなら、どれかが上がる
{
  const { giftPerk, perkLevel, migratePerkIds } = await import('../src/battle/enemyPerks.js');
  const save = createDefaultSave();
  const p = save.persistent;
  p.enemyPerks = { kitten: { lifetimeLevels: 100, slots: [{ id: 'expHunger', level: 6 }, { id: 'touchLure', level: 2 }] }, darkSister: { lifetimeLevels: 50, slots: [{ id: 'tracker', level: 3 }] } };
  const ev = giftPerk(p, 'kitten', 'darkSister', ['foot'], B);
  assert.equal(ev[0].kind, 'perkGift');
  assert.equal(p.enemyPerks.darkSister.bonusSlots.length, 1);
  assert.equal(p.enemyPerks.darkSister.slots.length, 1, 'ふつうの枠は増えない');
  assert.equal(perkLevel(p, 'darkSister', ev[0].id), ev[0].level, '追加枠の能力も効く');
  // 追加枠を5つ埋めたら、あとは段が上がる
  p.enemyPerks.darkSister.bonusSlots = ['sweetSuction', 'manaHunger', 'meltSkin', 'suctionSkin', 'heartbeatSync'].map((id) => ({ id, level: 1, from: 'x' }));
  const before = [...p.enemyPerks.darkSister.slots, ...p.enemyPerks.darkSister.bonusSlots].reduce((a, s2) => a + s2.level, 0);
  const ev2 = giftPerk(p, 'kitten', 'darkSister', ['foot'], B);
  assert.equal(ev2[0].kind, 'perkUp');
  assert.equal(p.enemyPerks.darkSister.bonusSlots.length, B.enemyPerks.bonusSlots);
  const after = [...p.enemyPerks.darkSister.slots, ...p.enemyPerks.darkSister.bonusSlots].reduce((a, s2) => a + s2.level, 0);
  assert.equal(after, before + 1);
  // 50 レベルごとの枠は、追加枠と別
  const { addLifetimeLevels } = await import('../src/battle/enemyPerks.js');
  addLifetimeLevels(p, 'darkSister', 400, ['foot'], B);
  assert.equal(p.enemyPerks.darkSister.slots.length, B.enemyPerks.maxSlots);
  // 古いセーブ：消した能力は置き換わる
  const old = { enemyPerks: { a: { lifetimeLevels: 50, slots: [{ id: 'supple', level: 4 }] } } };
  migratePerkIds(old);
  assert.equal(old.enemyPerks.a.slots[0].id, 'rubShow');
  assert.equal(old.enemyPerks.a.slots[0].level, 4);
  // 戦闘中：完遂すると受け渡しが起こる
  const s = setup([['kitten', 9, 5], ['darkSister', 10, 5]]);
  s.save.persistent.enemyPerks = { kitten: { lifetimeLevels: 50, slots: [{ id: 'expHunger', level: 3 }] }, darkSister: { lifetimeLevels: 50, slots: [{ id: 'tracker', level: 2 }] } };
  s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  for (let t = 0; t < B.pairBond.durationSec + 1; t += 0.5) s.combat.bonds.update(0.5);
  finish(s.combat);
  assert.equal(s.save.persistent.enemyPerks.darkSister.bonusSlots[0]?.id, 'expHunger');
  assert.equal(s.save.persistent.enemyPerks.kitten.bonusSlots[0]?.id, 'tracker');
  assert.ok(s.logs.some((l) => l.kind === 'perkGift'));
}

// 敵のレベルでドレインの基礎値が上がる・余韻は最低1ターン・ポップアップの大きさは量しだい
{
  const { enemyLevelDrainMul } = await import('../src/battle/drainLevel.js');
  assert.equal(enemyLevelDrainMul(1, B), 1);
  assert.ok(enemyLevelDrainMul(51, B) > 1.5 && enemyLevelDrainMul(51, B) < 1.7);
  assert.equal(enemyLevelDrainMul(9999, B), B.battle.drainLevelMulMax);
  // 同じ拘束でも、レベルの高い子のほうが多く吸う
  const drainAt = (lv) => {
    const t = setup([['kitten', 6, 5]]);
    t.enemies[0].level = lv;
    t.combat.hs.mp = 5000; t.combat.hs.maxMp = 5000;
    t.combat.startBound(t.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
    const before = t.combat.hs.mp;
    t.combat.boundPulse(1);
    return before - t.combat.hs.mp;
  };
  assert.ok(drainAt(60) > drainAt(1) * 1.4, 'レベルが高いほど吸う');

  // 余韻：行動不能で勝手に過ぎるターンだけでは終わらない
  const { ClimaxController } = await import('../src/battle/climaxController.js');
  const cc = Object.create(ClimaxController.prototype);
  cc.afterglowLeft = 1; cc.afterglowActed = 0; cc.emit = () => {};
  cc.onHeroTurnEnd({ voluntary: false });
  cc.onHeroTurnEnd({ voluntary: false });
  assert.equal(cc.afterglowLeft, 1, '自分で動くまでは残る');
  cc.onHeroTurnEnd({ voluntary: true });
  assert.equal(cc.afterglowLeft, 0, '1ターン動いたら終わる');

  // ポップアップ：少量は小さく、多いほど大きい（いつも最大にはならない）
  const { expPopupStyle } = await import('../src/ui/expPopupStyle.js');
  // 基準は「主人公が次のレベルに上がるのに必要な経験値」に対する割合
  const { expNeeded } = await import('../src/battle/damage.js');
  const low = B.expPopup.smallRatio / B.expPopup.bigRatio;
  const sz = (a, lv) => expPopupStyle(a, expNeeded(lv, B) * B.expPopup.bigRatio, { minPx: 36, maxPx: 92, lowRatio: low }).size;
  const need = expNeeded(10, B);
  assert.ok(sz(need * 0.02, 10) < sz(need * 0.1, 10) && sz(need * 0.1, 10) < sz(need * 0.3, 10));
  assert.equal(sz(need * B.expPopup.bigRatio, 10), 92, '必要経験値の半分で最大');
  assert.equal(sz(need * 0.001, 10), 36);
  // （夢の中の勇者は 1 レベルの経験値が一律なので、レベルでの見え方の違いは無い）
}

// 拘束中に、拘束役のチャームポイントへ触れる。背後の子には届かない
{
  const t = setup([['kitten', 6, 5]]);
  t.combat.startBound(t.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  t.combat.hs.mp = 5000; t.combat.hs.maxMp = 5000;
  // 背後から
  t.combat.bound.isBackBind = true;
  assert.equal(t.combat.boundTouch(t.enemies[0]), false, '背面拘束には触れられない');
  // 正面から
  t.combat.bound.isBackBind = false;
  t.hero.dir = { dx: Math.sign(t.enemies[0].tx - t.hero.tx), dy: Math.sign(t.enemies[0].ty - t.hero.ty) };
  t.combat.bound.escapeProgress = t.combat.bound.requiredClicks * 0.5;
  const ep = t.combat.bound.escapeProgress;
  assert.equal(withRandom(0.99, () => t.combat.boundTouch(t.enemies[0])), true);
  assert.ok(t.combat.hs.mp < 5000, '吸われる');
  assert.ok(t.combat.bound.escapeProgress < ep, '脱出が遠のく');
  assert.ok(t.logs.some((l) => l.kind === 'boundTouched'));
  assert.equal(t.combat.boundTouch(t.enemies[0]), false, '続けてはすぐ触れない');
  t.combat.boundUpdate(B.boundTouch.cooldownSec + 0.01);
  assert.equal(t.combat.canBoundTouch(t.enemies[0]), true);
  // 背中側にいる子（主人公が反対を向いている）にも届かない
  t.hero.dir = { dx: -t.hero.dir.dx || 1, dy: -t.hero.dir.dy };
  if ((t.enemies[0].tx - t.hero.tx) * t.hero.dir.dx + (t.enemies[0].ty - t.hero.ty) * t.hero.dir.dy < 0) {
    assert.equal(t.combat.boundTouchReachable(t.enemies[0]), false);
  }
  // おねだりは無くなった
  assert.equal(typeof t.combat.answerBindRequest, 'undefined');
}

// 柔らかさでパルスの間隔は変えない（間隔の短い子がいるため）。柔らかさは1回の吸い上げの波形で見せる
{
  const { softRhythm, softHearts } = await import('../src/battle/softness.js');
  const P = { id: 'squeeze', everySec: 2.4, amountMul: 1.2 };
  const firm = softRhythm(P, 0, B);
  const mid = softRhythm(P, 50, B);
  const melt = softRhythm(P, 100, B);
  assert.ok(firm.everySec === 2.4 && mid.everySec === 2.4 && melt.everySec === 2.4, 'パルスの間隔は柔らかさで変えない');
  {
    const { suckWave, suckWaveDur } = await import('../src/ui/boundCharmMath.js');
    assert.ok(suckWaveDur(1) > suckWaveDur(0), '柔らかいほど、長くふくらむ');
    const peak = (sv) => Math.max(...Array.from({ length: 60 }, (_, i) => suckWave(i * 0.015, sv).sx));
    assert.ok(peak(1) > peak(0), '柔らかいほど、大きくふくらむ');
    assert.ok(suckWave(0.3, 1).sy < suckWave(0.3, 1).sx, 'とろける子は横に広がる');
    assert.deepEqual(suckWave(0.5, 1, 0.3), { sx: 1, sy: 1 }, '前の間隔の中に収める（短い子でも重ならない）');
  }
  for (const r of [firm, mid, melt]) assert.ok(Math.abs(r.amountMul / r.everySec - 1.2 / 2.4) < 1e-9, '1秒あたりの量は同じ');
  assert.equal(melt.trickle, true, '柔らかく間隔が長いと、追加の小さな吸収');
  assert.equal(softRhythm({ id: 'vacuum', everySec: 0.4, amountMul: 1 }, 100, B).trickle, false, '短い間隔の子には付けない');
  assert.equal(firm.trickle, false);
  assert.deepEqual([0, 30, 60, 90].map((v) => softHearts(v, B)), [0, 1, 2, 3]);
  // 拘束中：とろける子は、吸ったあと少し遅れて小さく吸う。合計は分けるだけ
  const t = setup([['blondeBunny', 6, 5]]);
  t.combat.startBound(t.enemies[0], t.combat.constructor.name && (await import('../src/data/enemies.js')).ENEMIES_BY_ID.blondeBunny.bindSkills[0], true, { answer: 'resist', drainMul: 1 });
  t.combat.hs.mp = 99999; t.combat.hs.maxMp = 99999;
  const b = t.combat.bound.binders[0];
  const P2 = t.combat.binderPattern(b);
  const pops = [];
  t.combat.on('bindDrainPopup', (e) => pops.push(e));
  const step = 0.05;
  for (let x = 0; x < P2.everySec * 3; x += step) t.combat.boundUpdate(step);
  if (P2.trickle) assert.ok(pops.length >= 4, '本体と追加の吸収（' + pops.length + '）');
  assert.ok(pops.every((e) => e.soft > 0.5), 'ポップアップに柔らかさ');
}

// 誘惑に3回続けて乗ると、即座に拘束されて吸われる。誘惑に乗った拘束には代償
{
  const t = setup([['kitten', 6, 5]]);
  t.combat.hs.mp = 3000; t.combat.hs.maxMp = 3000;
  t.combat.noteTempted(t.enemies[0]);
  t.combat.noteTempted(t.enemies[0]);
  assert.equal(t.combat.bound, null, '2回ではまだ');
  t.combat.refuseInvite(t.enemies[0]);
  t.combat.noteTempted(t.enemies[0]);
  t.combat.noteTempted(t.enemies[0]);
  assert.equal(t.combat.bound, null, '断ると数え直し');
  t.combat.noteTempted(t.enemies[0]);
  assert.ok(t.combat.bound, '3回続けて乗ると、そのまま拘束');
  assert.equal(t.combat.bound.tempted, true);
  assert.ok(t.combat.bound.choiceDrainMul >= B.temptStreak.drainMul, '深く吸われる');
  assert.ok(t.combat.bound.temptEscapeMul > 1 && t.combat.bound.noEscapeMp);
  assert.ok((t.save.persistent.debuffs.loseHabit.byRace.kitten ?? 0) >= 1, '3回続けたら負け癖');
  assert.ok(t.logs.some((l) => l.kind === 'temptStreakCaptured'));
  // 抜け出しても MP は戻らない
  const mp0 = t.combat.hs.mp;
  t.combat.escapeBound();
  assert.equal(t.combat.hs.mp, mp0);
  // 選択肢で受け入れた拘束：ふつうの拘束より抜け出しにくい
  const a = setup([['kitten', 6, 5]]);
  a.combat.startBound(a.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  const need0 = a.combat.bound.requiredClicks;
  const c = setup([['kitten', 6, 5]]);
  withRandom(0.99, () => c.combat.startBound(c.enemies[0], 'kittenKissHold', true, { answer: 'accept', drainMul: 1 }));
  assert.ok(c.combat.bound.requiredClicks > need0, '誘惑に乗った拘束は抜け出しにくい');
  assert.ok(c.combat.bound.elapsed >= B.temptBind.escalateStartSec, 'はじめから深く吸われる');
}

// 永続段階 V：すべての蓄積デバフに、その子ならではの名前。見えている間 MP が流れ込み、見せつけが来やすい
{
  const { CONDITIONS, STAGE5_NAMES, condStageLabel } = await import('../src/data/conditioning.js');
  assert.equal(B.conditioning.maxStage, 5);
  const names = Object.keys(CONDITIONS).map((id) => STAGE5_NAMES[id]);
  assert.ok(names.every(Boolean), 'すべての蓄積デバフに V の名前');
  assert.equal(new Set(names).size, names.length, '名前はすべて違う');
  assert.ok(condStageLabel('temptHabit', 5).includes(STAGE5_NAMES.temptHabit));
  assert.equal(condStageLabel('temptHabit', 2), '誘惑癖 II');
  // IV から、発症2回で V に
  const t = setup([['kitten', 6, 5]]);
  t.save.persistent.conditioning = { temptHabit: { stage: 4, onsetKeys: [], recovery: 0 } };
  t.combat.handleEvents(t.combat.conditions.markOnset('temptHabit', 'a'), t.enemies[0], null);
  t.combat.handleEvents(t.combat.conditions.markOnset('temptHabit', 'b'), t.enemies[0], null);
  assert.equal(t.save.persistent.conditioning.temptHabit.stage, 5);
  assert.ok(t.logs.some((l) => l.kind === 'condStage5'));
  // 見えている間、毎ターン MP が流れ込む
  t.combat.hs.mp = 500;
  t.combat.stage5Turn();
  assert.ok(t.combat.hs.mp < 500, '虜の刻印：MP が流れ込む');
  // 永続デバフ欄にも出る
  const { collectDebuffs } = await import('../src/ui/debuffPanel.js'); assert.ok(collectDebuffs(t.save.persistent, B).some((d) => d.label.includes(STAGE5_NAMES.temptHabit)));
}

// 拘束中、拘束役がときどき特殊技（射程 1）で追加に吸う
{
  const t = setup([['blondeBunny', 6, 5]]);
  const { ENEMIES_BY_ID } = await import('../src/data/enemies.js');
  t.combat.startBound(t.enemies[0], ENEMIES_BY_ID.blondeBunny.bindSkills[0], true, { answer: 'resist', drainMul: 1 });
  const b = t.combat.bound.binders[0];
  const sid = t.combat.boundSpecialSkillOf(b.unit);
  assert.ok(sid, '拘束中に使う特殊技がある');
  t.combat.hs.mp = 5000; t.combat.hs.maxMp = 5000;
  t.combat.boundSpecialAttack(b, sid);
  assert.ok(t.combat.hs.mp < 5000);
  assert.ok(t.logs.some((l) => l.kind === 'boundSpecial'));
  // 遠距離の技も、ゼロ距離で使う
  const k = setup([['kitten', 6, 5]]);
  k.combat.startBound(k.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  const ksid = k.combat.boundSpecialSkillOf(k.enemies[0]);
  assert.ok(ksid && (B.skills[ksid]?.range ?? 1) > 1, '遠距離の技も使う');
  const names = [];
  k.combat.on('boundSkillShow', (e) => names.push(e.title));
  k.combat.hs.mp = 5000; k.combat.hs.maxMp = 5000;
  k.combat.boundSpecialAttack(k.combat.bound.binders[0], ksid);
  assert.ok(names.some((n) => n.startsWith('ゼロ距離')), 'ゼロ距離の技名');
  // 頻度は少なめ：60 秒で数回まで
  const r = setup([['blondeBunny', 6, 5]]);
  r.combat.startBound(r.enemies[0], ENEMIES_BY_ID.blondeBunny.bindSkills[0], true, { answer: 'resist', drainMul: 1 });
  r.combat.hs.mp = 1e7; r.combat.hs.maxMp = 1e7;
  r.combat.bound.requiredClicks = 1e9;
  for (let x = 0; x < 60; x += 0.1) { if (!r.combat.bound) break; r.combat.updateBoundSpecial(0.1); }
  const used = r.logs.filter((l) => l.kind === 'boundSpecial').length;
  assert.ok(used <= 5, '少なめ（' + used + '）');
}

// 柔らかさ：柔らかいほどクリティカルが出やすく、強い
{
  const { softCrit, getSoftness } = await import('../src/battle/softness.js');
  const hi = softCrit('blondeBunny', 'bust', B);
  const lo = softCrit('kitten', 'mouth', B);
  assert.ok(getSoftness('blondeBunny', 'bust', B) > getSoftness('kitten', 'mouth', B));
  assert.ok(hi.chance > lo.chance && hi.power > lo.power);
  const p = createDefaultSave().persistent;
  p.enemyPerks = { kitten: { lifetimeLevels: 50, slots: [{ id: 'meltSkin', level: 5 }] } };
  assert.equal(getSoftness('kitten', 'mouth', B, p), getSoftness('kitten', 'mouth', B) + 20, '蕩ける柔肌で柔らかくなる');
}

// ゲームオーバー：拘束していた子みんなが加わり、代償も刻む
{
  const s = setup([['kitten', 6, 5], ['mikuGirl', 4, 5]]);
  s.combat.startBound(s.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  s.combat.addBoundBinder(s.enemies[1], 'mikuBegKiss');
  s.combat.defeatByClimax();
  assert.equal(s.combat.defeated.binders.length, 2);
  // 拘束されたまま、絶頂が終わるまで吸われ続ける（ドレイン倍率が大きい・蓄積デバフも溜まる）
  s.combat.hs.level = 20; s.combat.hs.exp = 0;
  let done = false;
  s.combat.defeatHarvest(() => { done = true; });
  assert.ok(s.combat.bound?.defeatShow, '敗北のときも拘束される');
  assert.equal(s.combat.bound.choiceDrainMul, B.defeatHarvest.bindShow.drainMul);
  assert.equal(s.combat.climax.isClimax(), true, '絶頂が始まる');
  const g0 = s.combat.conditions.value('temptHabit');
  for (let i = 0; i < 400 && s.combat.bound; i++) { s.combat.boundUpdate(0.1); s.combat.climax.update(0.1); }
  assert.equal(s.combat.bound, null, '絶頂が終わると離される');
  assert.ok(done, '終わってから敗北が確定する');
  assert.ok(s.combat.harvest.expLost > 0, '吸われた');
  assert.ok(s.logs.some((l) => l.kind === 'defeatBindShow'));
  assert.ok(s.combat.conditions.value('temptHabit') > g0 || s.combat.conditions.stage('temptHabit') >= 1, '演出中も蓄積デバフが溜まる');
  finish(s.combat);
  const lose = s.save.persistent.debuffs.loseHabit.byRace;
  assert.ok(!((lose.mikuGirl ?? 0) >= 1) && !((lose.kitten ?? 0) >= 1), '無理やり負かされたときは、負け癖は進まない（自分から選んだときだけ）');
  assert.ok(s.combat.conditions.stage('heartCaptive') >= 1 || Object.values(s.save.persistent.conditioning).some((c) => c.stage >= 1));
}

// ゲームオーバー：拘束していなかったまわりの子も、寄ってきて拘束に加わる（上限まで）
{
  const s = setup([['kitten', 6, 5], ['mikuGirl', 9, 5], ['pinkFox', 5, 8]]);
  s.combat.startBound(s.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  s.combat.defeatByClimax();
  s.combat.defeatHarvest(() => {});
  const units = s.combat.bound.binders.map((b) => b.unit);
  assert.ok(units.includes(s.enemies[1]) && units.includes(s.enemies[2]), 'まわりの子も加わる');
  const hero = s.combat.exp.hero;
  assert.ok(units.every((u) => Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) <= 1), 'みんな隣へ寄ってくる');
  assert.ok(units.length <= B.bound.maxBinders);
  for (let i = 0; i < 400 && s.combat.bound; i++) { s.combat.boundUpdate(0.1); s.combat.climax.update(0.1); }
  assert.equal(s.combat.bound, null);
}

console.log('debug items / gloves / snatch / gaze / touch / kiss / rp drain / mp0 capture / drainedBy / selfPress / dream / run carry / weak share: all checks passed');

// 永続デバフ欄：段階の数だけハートを重ねる。5段階目は特別。汎用デバフも5段階・レベル漏れ癖
{
  const { collectDebuffs, HABIT_STAGE5_NAMES } = await import('../src/ui/debuffPanel.js');
  const t = setup([['kitten', 6, 5]]);
  const p = t.save.persistent;
  assert.equal(B.habit.beggingMax, 5);
  assert.equal(B.habit.levelLeakMax, 5);
  p.conditioning = { temptHabit: { stage: 2, onsetKeys: [], recovery: 0 }, pinkDrunk: { stage: 5, onsetKeys: [], recovery: 0 } };
  p.debuffs.touchHabit.stage = 5;
  const list = collectDebuffs(p, B);
  const c2 = list.find((d) => d.id === 'cond:temptHabit');
  assert.equal(c2.stage, 2); assert.equal(c2.max, 5); assert.equal(c2.final, false);
  assert.ok(list.find((d) => d.id === 'cond:pinkDrunk').final);
  const touch = list.find((d) => d.id === 'touch');
  assert.ok(touch.final && touch.label.includes(HABIT_STAGE5_NAMES.touch));
  assert.ok(list[0].final, '最終段階が先に並ぶ');
  // レベル漏れ癖：レベルが下がるたびに溜まり、欄に出る
  t.combat.hs.level = 200; t.combat.hs.exp = 0;
  for (let i = 0; i < 30; i++) t.combat.drainHeroExp(500);   // 絶頂の外は 1 回 2 段（上限）× 30 回 ＝ 60 段
  assert.ok(p.debuffs.levelLeakHabit.stage >= 1, 'レベル漏れ癖 ' + JSON.stringify(p.debuffs.levelLeakHabit));
  assert.ok(collectDebuffs(p, B).some((d) => d.id === 'levelLeak'));
  assert.ok(t.logs.some((l) => l.kind === 'levelLeakUp'));
}
console.log('debuff panel stages: ok');

// 剣は 3 マス・拳は 1 マス。連撃。わざと当たる。選択肢の説明
{
  const t = setup([['kitten', 6, 5], ['mikuGirl', 6, 4], ['pinkFox', 6, 6]]);
  t.hero.dir = { dx: 1, dy: 0 };
  const tiles = t.combat.attackTiles(1, 0).map((x) => `${x.tx - t.hero.tx},${x.ty - t.hero.ty}`).sort();
  assert.deepEqual(tiles, ['1,-1', '1,0', '1,1'].sort(), '剣は正面と斜め前の 3 マス');
  assert.equal(t.combat.attackTiles(1, 1).length, 3);
  t.combat.hs.weapon = 'fist';
  assert.equal(t.combat.attackTiles(1, 0).length, 1);
  t.combat.hs.weapon = 'sword';
  if (t.enemies.every((e) => Math.abs(e.tx - t.hero.tx) <= 1 && Math.abs(e.ty - t.hero.ty) <= 1)) {
    const hp0 = t.enemies.map((e) => e.hp);
    t.combat.hs.weapon = 'sword';
    withRandom(0.99, () => t.combat.heroAttackDir(Math.sign(t.enemies[0].tx - t.hero.tx), 0));
    assert.ok(t.enemies.filter((e, i) => e.hp < hp0[i]).length >= 2, '3 マスまとめて斬る');
  }
  // 連撃：拳は 50%。拳は、触れてしまっても止まらない
  assert.equal(B.weapons.sword.comboRate, 0.10);
  assert.equal(B.weapons.fist.comboRate, 0.50);
  const c = setup([['kitten', 6, 5], ['mikuGirl', 9, 9]]);
  c.combat.hs.weapon = 'fist';
  const dx = Math.sign(c.enemies[0].tx - c.hero.tx), dy = Math.sign(c.enemies[0].ty - c.hero.ty);
  c.enemies[0].hp = c.enemies[0].maxHp = 99999;
  let r = withRandom(0.4, () => c.combat.heroAttackDir(dx, dy));   // 0.4 < 触れる確率? → 触れたら連撃なし
  if (c.combat.touchedOnAttack) assert.ok(r.hits > 0, '拳は、触れても連撃の判定は続く');
  r = withRandom(0.45, () => { const m = Math.random; return c.combat.heroAttackDir(dx, dy); });
  // 選択肢：説明と、わざと当たる
  const ch = setup([['mikuGirl', 9, 5]]);
  const notes = ch.combat.choiceNotes(ch.enemies[0], 'mikuBlowKiss');
  assert.ok(notes.accept.includes('ふらふら'), '離れた所からの技を受け入れると、寄っていってしまう');
  assert.ok(notes.deliberate, 'わざと当たる選択肢');
  assert.ok(notes.skill.length > 0 && notes.resist.length > 0);
  assert.equal(ch.combat.canDeliberate('mikuBlowKiss'), true);
  assert.equal(ch.combat.canDeliberate('pafuHold'), false);
  // わざと当たる3回で、触れられてもいないのに果てる（C・見とれて果てる。拘束はされない）
  const dl = setup([['mikuGirl', 7, 5]]);
  dl.combat.hs.mp = 5000; dl.combat.hs.maxMp = 5000;
  for (let i = 0; i < 3 && !dl.combat.solo; i++) {
    dl.combat.choice = { enemy: dl.enemies[0], skillId: 'mikuBlowKiss', continueSkill: () => {}, info: {} };
    dl.combat.resolveChoice('deliberate');
  }
  assert.ok(dl.logs.some((l) => l.kind === 'soloGazeStart'), '3回わざと当たると、見とれて果てる');
  assert.equal(dl.combat.bound, null, '拘束はされない');
}
console.log('turns / sword / combo / deliberate: ok');

// 最上位技：全39体に1つずつ。上位技が「改」＋レベルで使ってくる。特別な帯・演出・受けたあと
{
  const { ULTIMATES, ULTIMATE_BY_RACE } = await import('../src/data/ultimateSkills.js');
  const { ENEMIES } = await import('../src/data/enemies.js');
  const { SKILL_DEFS } = await import('../src/data/skills.js');
  const { DEFEAT_SKILLS } = await import('../src/data/defeatSkills.js');
  const { SKILL_STAGES } = await import('../src/data/skillStages.js');
  assert.equal(ULTIMATES.length, ENEMIES.filter((e) => !e.kitFrom).length, '全員に1つ（技を借りている子は、最上位技も借りる）');
  for (const e of ENEMIES) {
    const u = ULTIMATE_BY_RACE[e.id];
    assert.ok(u, e.id);
    assert.ok(SKILL_DEFS[u.id]?.ultimate && DEFEAT_SKILLS[u.id]?.name && SKILL_STAGES[u.id] && B.skills[u.id], u.id);
  }
  assert.equal(new Set(ULTIMATES.map((u) => u.name)).size, ULTIMATES.length, '名前はすべて違う');
  const t = setup([['kitten', 6, 5]]);
  const e = t.enemies[0];
  e.advancedSkill = 'kittenFullTemptation';
  e.advancedSkillUnlocked = true;
  assert.equal(t.combat.ultimateReady(e), false, 'はじめは使わない');
  const { evoState } = await import('../src/battle/skillEvolution.js');
  evoState(t.save.persistent, 'kitten', 'kittenFullTemptation').evolved = true;
  e.level = B.ultimate.minLevel - 1;
  assert.equal(t.combat.ultimateReady(e), false, 'レベルが足りない');
  e.level = B.ultimate.minLevel;
  assert.equal(t.combat.ultimateReady(e), true, '上位技・改＋レベルで使う');
  assert.ok(t.logs.some((l) => l.kind === 'ultimateUnlocked'));
  // 使う：特別な帯・吸われる・受けたあと魅了
  const names = [];
  t.combat.on('skillName', (x) => names.push(x));
  t.combat.hs.mp = 5000; t.combat.hs.maxMp = 5000;
  withRandom(0.99, () => t.combat.useSkill(e, 'ult_kitten', { choiceResolved: true }));
  finish(t.combat);
  assert.ok(names.some((x) => x.ultimate && x.title.includes('永遠支配')), '最上位技の帯');
  assert.ok(t.combat.hs.mp < 5000, '吸われる');
  assert.ok(t.combat.conditions.has('charmed') || t.combat.bound, '受けたあと、魅了か拘束');
  // 上位技は使うと「改」になる
  const a = setup([['kitten', 6, 5]]);
  for (let i = 0; i < B.ultimate.advancedEvolveUses + 1; i++) { a.combat.hs.mp = a.combat.hs.maxMp = 9999; withRandom(0.99, () => a.combat.useSkill(a.enemies[0], 'kittenFullTemptation', { choiceResolved: true })); finish(a.combat); }
  const { isEvolved } = await import('../src/battle/skillEvolution.js');
  assert.ok(isEvolved(a.save.persistent, 'kitten', 'kittenFullTemptation'), '上位技が改になる');
}
console.log('ultimate skills: ok');

// おかわりの確率・順番（おかわり → 見せつけ）・拘束中の拘束技・わざと当たる3回目の流れ
{
  const t = setup([['kitten', 6, 5]]);
  const p0 = t.combat.encoreChance([t.enemies[0]]);
  t.save.persistent.debuffs.loseHabit.byRace.kitten = 5;
  assert.ok(t.combat.encoreChance([t.enemies[0]]) > p0, '負け癖が多いほど、おかわりが来やすい');
  t.combat.startBound(t.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  withRandom(0.999, () => t.combat.escapeBound('climax'));
  assert.ok(!t.combat.encore, 'おかわりが来ないこともある');
  assert.equal(t.combat.showOffPriority, true, '次は見せつけが先');
  // 拘束中の拘束技：速く・深くなり、部位ごとの効果
  const b = setup([['blondeBunny', 6, 5]]);
  const { ENEMIES_BY_ID } = await import('../src/data/enemies.js');
  const bid = ENEMIES_BY_ID.blondeBunny.bindSkills[0];
  b.combat.startBound(b.enemies[0], bid, true, { answer: 'resist', drainMul: 1 });
  const shows = [];
  b.combat.on('boundSkillShow', (x) => shows.push(x));
  const sr = b.combat.bound.surrenderRate;
  b.combat.boundBindSkill(b.combat.bound.binders[0], bid);
  assert.ok(b.combat.bound.binders[0].surgeSec > 0, 'しばらく速く・深く');
  assert.ok(b.combat.bound.surrenderRate > sr, '胸：沈み込み');
  assert.equal(shows[0]?.kind, 'bind', 'チャームポイントの絵の上に出す');
  // わざと当たる3回目：ふだんは「見とれて果てる」（C）。シーンを始められないときは、近づいて、ゼロ距離で撃ち、拘束
  const dl = setup([['mikuGirl', 8, 5]]);
  dl.combat.hs.mp = dl.combat.hs.maxMp = 5000;
  dl.combat.startSoloScene = () => false;   // シーンを始められないとき
  const zero = [];
  dl.combat.on('skillName', (x) => zero.push(x.title));
  dl.combat.exp.stepToward = (u) => { if (Math.abs(u.tx - 5) > 1) { u.tx -= 1; return true; } return false; };
  for (let i = 0; i < 3 && !dl.combat.bound; i++) {
    dl.combat.choice = { enemy: dl.enemies[0], skillId: 'mikuBlowKiss', continueSkill: () => {}, info: {} };
    dl.combat.resolveChoice('deliberate');
  }
  assert.ok(Math.abs(dl.enemies[0].tx - 5) <= 1, '近づいてくる');
  assert.ok(zero.some((x) => x.startsWith('ゼロ距離')), 'ゼロ距離で撃つ');
  assert.ok(dl.combat.bound, 'そのまま拘束');
}
console.log('encore / order / bound bind skill / deliberate approach: ok');

// こすり合わせは4人まで。同じチャームポイントどうしだと効果が上がる
{
  const { rubEffectOf, membersOf } = await import('../src/battle/pairBond.js');
  // 口どうし（同じ部位）は、人数が増えるほど効果が強い。違う部位どうしは半分
  const same2 = rubEffectOf(['mouth', 'mouth'], B, 2);
  const same4 = rubEffectOf(['mouth', 'mouth'], B, 4);
  const mixed = rubEffectOf(['mouth', 'bust'], B);
  assert.ok(same4.exp > same2.exp && same2.exp > mixed.exp, '同じ部位ほど・人数ほど強い');
  assert.ok(same2.exp > 1 + (B.pairBond.attrEffects.mouth.exp - 1), '2人でも、同じ部位なら上乗せ');
  // 隣の子が加わってくる（口の子どうし：キトゥン・ミク・リボン・キスハンター）
  const s = setup([['kitten', 9, 5], ['mikuGirl', 10, 5], ['blackRibbon', 9, 6], ['kissHunter', 10, 6], ['pleadingBunny', 11, 5]]);
  const pair = s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  const fx0 = pair.fx.exp;
  for (let i = 0; i < 6; i++) withRandom(0.0, () => s.combat.bonds.tryStart(1));
  assert.equal(membersOf(pair).length, B.pairBond.maxMembers, '4人まで');
  assert.ok(s.enemies.some((u) => !u.bonding), '5人目は加わらない');
  assert.ok(pair.fx.exp > fx0, '同じ部位の子が加わると、効果が上がる');
  assert.ok(pair.groupMul > 1, '人数ぶん、吸われる量も増える');
  assert.ok(s.logs.some((l) => l.kind === 'pairJoin'));
  // 加わった子も、完遂で強くなる
  for (let t = 0; t < B.pairBond.durationSec + 1; t += 0.5) s.combat.bonds.update(0.5);
  finish(s.combat);
  assert.ok(pair.extra.every((u) => (u.bondPower ?? 1) > 1), '加わった子も強くなる');
  // （裏で新しい組が自然にできることはあるので、この組から離れたかを見る）
  assert.ok(membersOf(pair).every((u) => u.bonding !== pair), '終わったら、みんな離れる');
}
console.log('group rub (4 members, same charm bonus): ok');

// 大きな演出は1つずつ：舞台・1ターンの回数・優先度つきの順番待ち
{
  const { ShowStage } = await import('../src/battle/showStage.js');
  const st = new ShowStage(B);
  assert.ok(!st.busy() && st.canStart('showOff'));
  st.begin('showOff', { sec: 1 });
  assert.ok(st.busy(), '見せつけの間は、舞台がふさがる');
  assert.ok(!st.canStart('choice'), '選択肢は、見せつけの後ろ');
  assert.ok(st.canStart('encore'), 'おかわりは割り込める');
  const ran = [];
  st.request('choice', () => ran.push('choice'));
  st.request('encore', () => { ran.push('encore'); st.begin('encore', { hold: true }); });
  st.request('showOff', () => ran.push('stale'), { valid: () => false });
  st.update(1.01);
  assert.ok(st.busy(), '終わったあと、ひと呼吸おく');
  st.update(B.showStage.gapSec + 0.01);
  assert.deepEqual(ran, ['encore'], '優先度の高いおかわりから。状況が変わったものは捨てる');
  st.end('encore');
  st.update(B.showStage.gapSec + 0.01);
  st.update(0.01);
  assert.deepEqual(ran, ['encore', 'choice'], '空いたら、次が出る');
  // 1ターンに上がれる大きな演出は perTurn 回まで。おかわり・誘いの連鎖は数えない
  st.newTurn();
  st.update(5);
  st.begin('showOff', { sec: 0.1 });
  st.update(1);
  assert.ok(!st.canStart('choice'), '同じターンに2つ目は出ない');
  assert.ok(st.canStart('invite'), '誘いの連鎖は続けられる');
  st.newTurn();
  assert.ok(st.canStart('choice'), '次のターンなら出る');
  st.begin('ultimate', { hold: true });
  st.update(B.showStage.maxSec + 0.1);
  assert.ok(st.current === null, '何があっても maxSec で降りる');
  st.request('choice', () => ran.push('x'));
  st.clear();
  st.update(5);
  assert.ok(!ran.includes('x'), '敗北などで取りやめ');
  // 戦闘の中：見せつけたターンは、ほかの子は選択肢を出さない
  const s = setup([['kitten', 6, 5], ['mikuGirl', 8, 5]]);
  s.combat.on('later', ({ fn }) => fn());
  s.combat.stage.newTurn();
  s.combat.showOff(s.enemies[0]);
  assert.equal(s.combat.stage.current?.kind, 'showOff');
  assert.equal(s.combat.offerChoice(s.enemies[1], 'mikuBlowKiss', () => {}), false, '見せつけの最中は、選択肢を出さない');
  s.combat.stage.update(10);
  assert.equal(s.combat.offerChoice(s.enemies[1], 'mikuBlowKiss', () => {}), false, '同じターンの2つ目も出さない');
  s.combat.stage.newTurn();
  assert.equal(s.combat.offerChoice(s.enemies[1], 'mikuBlowKiss', () => {}), true, '次のターンは出せる');
  assert.equal(s.combat.stage.current?.kind, 'choice');
  s.combat.resolveChoice('resist');
  assert.notEqual(s.combat.stage.current?.kind, 'choice', '答えたら舞台を降りる');
}
console.log('show stage (one big show at a time): ok');
{
  const { ShowStage } = await import('../src/battle/showStage.js');
  const st = new ShowStage(B);
  st.begin('encore', { hold: true });
  assert.ok(st.busy() && !st.blocksPhase(), 'おかわりの答えを待つ間、敵のフェーズは止めない');
  st.begin('showOff', { sec: 1 });
  assert.ok(st.blocksPhase());
}

// 行動予告：頭上に出した行動を、実際にそのとおり行う。届かなくなったら、ほかの行動に変わる
{
  const s = setup([['kitten', 6, 5], ['mikuGirl', 8, 5]]);
  s.combat.exp.enemyDist = (u) => Math.max(Math.abs(u.tx - 5), Math.abs(u.ty - 5));
  for (const e of s.enemies) e.showOffCooldown = Infinity;
  for (let i = 0; i < 20; i++) {
    s.combat.planIntents();
    assert.ok(s.enemies.every((e) => e.intent && e.intent.kind), '見えている敵には、予告がつく');
  }
  // 拘束を予告：隣にいれば、そのとおり拘束を構える
  const bindId = s.combat.enemyActions(s.enemies[0], 1, true).actions.find((a) => a.category === 'bind').skillId;
  s.enemies[0].intent = { kind: 'bind', skillId: bindId };
  withRandom(0.99, () => s.combat.enemyDecide(s.enemies[0], { dist: 1, sees: true }));
  assert.ok(s.enemies[0].pendingSkill?.skillId === bindId || s.combat.bound, '予告どおり拘束にくる');
  assert.equal(s.enemies[0].intent, null, '予告は使い切る');
  // 構えている技は、次の予告にそのまま出る
  s.combat.planIntents();
  if (s.enemies[0].pendingSkill) assert.ok(s.enemies[0].intent?.pending && s.enemies[0].intent.kind === 'bind', '構え中の技が予告に出る');
  // 拘束の予告でも、離れていれば近づくだけ
  const t = setup([['kitten', 9, 5]]);
  t.enemies[0].showOffCooldown = Infinity;
  t.enemies[0].intent = { kind: 'bind', skillId: bindId };
  const r = withRandom(0.5, () => t.combat.enemyDecide(t.enemies[0], { dist: 4, sees: true }));
  assert.ok(!t.combat.bound && !t.enemies[0].pendingSkill, '離れていれば、拘束はできない');
  assert.ok(r === 'move' || r === null);
  // 見せつけを予告していないなら、ふいに見せつけてはこない
  const u = setup([['kitten', 7, 5]]);
  u.enemies[0].intent = { kind: 'idle' };
  withRandom(0.0, () => u.combat.enemyDecide(u.enemies[0], { dist: 2, sees: true }));
  assert.ok(!u.logs.some((l) => l.kind === 'showOff'), '予告にない見せつけはしない');
  // 見せつけを予告していれば、見せつけてくる
  const v = setup([['kitten', 7, 5]]);
  v.enemies[0].intent = { kind: 'showOff' };
  let shown = 0;
  v.combat.showOff = () => { shown += 1; };
  withRandom(0.99, () => v.combat.enemyDecide(v.enemies[0], { dist: 2, sees: true }));
  assert.equal(shown, 1, '予告どおり見せつけ');
}
console.log('intent telegraph: ok');

// 堕ちるほど得るもの：雪辱ポイントの倍率・恩恵・交換所
{
  const { fallLevel, fallRpMul, hasBlessing, FALL_EXCHANGE, doExchange } = await import('../src/data/fallBlessings.js');
  const s = setup([['kitten', 6, 5]]);
  const p = s.save.persistent;
  const rp0 = s.combat.eco.rpForDefeat(3, 2);
  assert.equal(fallLevel(p), 0);
  p.runFall = 5;   // 堕ち度を上げる（絶頂で 1 段ずつ）
  assert.equal(fallLevel(p), 5, '堕落');
  assert.ok(s.combat.eco.rpForDefeat(3, 2) > rp0, '堕ちるほど雪辱ポイントが増える');
  assert.ok(fallRpMul(p, B) > 1.5);
  assert.ok(hasBlessing(p, 'sweetBreath') && hasBlessing(p, 'fallenGrace'));
  // 甘い呼吸：誘いに乗ると MP が戻る
  s.combat.hs.mp = 10;
  s.combat.sweetBreath();
  assert.ok(s.combat.hs.mp > 10);
  // 溺れる悦び：吸われると所持金
  const g0 = s.save.currentRun.gold ?? 0;
  s.save.currentRun.hero.exp = 100000;
  for (let i = 0; i < 20; i++) s.combat.drainHeroExp(5);
  assert.ok((s.save.currentRun.gold ?? 0) > g0, '吸われた分が所持金に');
  // 交換所
  p.rp = 1000;
  const kit = FALL_EXCHANGE.find((e) => e.level === 5);
  assert.equal(doExchange(s.save, kit), null);
  assert.ok(p.consumables.charmAmulet >= 1 && p.rp === 1000 - kit.cost);
  p.runFall = 0;
  p.maxFall = 0;
  assert.ok(doExchange(s.save, kit), '堕ち度が足りないと交換できない');
  p.maxFall = 5;
  assert.equal(hasBlessing(p, 'fallenGrace'), true, '一度でも堕落まで堕ちていれば、入口の祝福');
  assert.equal(hasBlessing(p, 'sweetBreath'), false, 'ほかの恩恵は、いまの段で');
}
console.log('fall blessings: ok');

// 強さの設定：吸われる量・演出の頻度・拘束の長さ（脱出のクリック数は変わらない）
{
  const s = setup([['kitten', 6, 5]]);
  s.combat.hs.exp = 100000000;   // レベルをまたがない量（Lv1000 の 1 回は十数万）
  const before = s.combat.hs.exp;
  s.combat.drainHeroExp(5);
  const base = before - s.combat.hs.exp;
  s.save.settings.tuning.drainMul = 2;
  const b2 = s.combat.hs.exp;
  s.combat.drainHeroExp(5);
  assert.ok(b2 - s.combat.hs.exp >= base * 1.8, '吸われる量の倍率');
  s.save.settings.tuning.showFreq = 'high';
  assert.ok(s.combat.stage.perTurn() >= 2, '演出が多め：1ターンに2つまで');
  s.save.settings.tuning.showFreq = 'low';
  assert.equal(s.combat.stage.perTurn(), 1);
  const clicks = s.combat.getRequiredClicks.toString();
  assert.ok(!clicks.includes('tuning'), '脱出のクリック数には触れない');
}
console.log('tuning settings: ok');

// 絶頂の搾り取り：感じ取って吸うのを止め、ためのあと全員が技を繰り出す。最初の一撃で絶頂し、絶頂中も技を重ねる
{
  const s = setup([['kitten', 6, 5], ['mikuGirl', 4, 5]]);
  const later = [];
  s.combat.on('later', ({ sec, fn }) => later.push({ sec, fn }));
  const flush = () => { while (later.length) later.shift().fn(); };
  s.combat.hs.exp = 10 ** 7;
  s.combat.startBound(s.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  flush();
  if (s.combat.bound.binders.length < 2) s.combat.addBoundBinder(s.enemies[1], s.combat.bound.binders[0].skillId);
  flush();
  const shows = [];
  const ses = [];
  s.combat.on('boundSkillShow', (x) => shows.push(x.kind));
  s.combat.on('se', (x) => ses.push(x.id));
  s.combat.bound.edged = true;   // 焦らしは済んで、合図のあと
  s.combat.bound.edge = { phase: 'cue', t: 0 };
  s.combat.hs.mp = 0;
  s.combat.checkClimaxStart();
  assert.ok(s.combat.bound.squeeze?.phase === 'sense', '絶頂を感じ取る');
  assert.ok(!s.combat.climax.isClimax(), 'まだ絶頂していない（ためている）');
  const exp0 = s.combat.hs.exp;
  s.combat.boundUpdate(0.5);
  flush();
  assert.equal(s.combat.hs.exp, exp0, 'ためている間は、吸わない');
  // ためが終わると、最初の一撃で絶頂
  s.combat.boundUpdate(B.squeeze.senseSec);
  flush();
  assert.ok(s.combat.climax.isClimax(), '最初の一撃で絶頂');
  assert.ok(s.combat.hs.exp < exp0, '技を食らった瞬間に吸われる');
  for (let i = 0; i < 6; i++) { s.combat.boundUpdate(0.5); flush(); }
  const n = s.combat.bound?.binders.length ?? 0;
  assert.ok(shows.filter((k) => k === 'squeeze').length >= Math.min(2, n) + 1, '全員が技を繰り出し、絶頂中も重ねる');
  assert.ok(s.logs.some((l) => l.kind === 'squeezeSense') && s.logs.some((l) => l.kind === 'squeezeStrike'));
  // 絶頂中の一撃でレベルが1下がると、射精音を1回
  if (s.combat.bound && s.combat.climax.isClimax()) {
    s.combat.hs.exp = 0;
    s.combat.lastLevelDownSeAt = -Infinity;
    const lv0 = s.combat.hs.level;
    s.combat.squeezeStrike(s.combat.bound.binders[0], { during: true });
    assert.ok(s.combat.hs.level < lv0, 'レベルが下がった');
    assert.equal(ses.filter((x) => x === 'climaxLevelDown').length >= 1, true, '絶頂中にレベルが下がると、射精音');
  }
}
console.log('climax squeeze: ok');

// 経験値を嗅ぐ：匂い・焦らし（寸止めで凝縮）・連携（交代と合図）
{
  const s = setup([['kitten', 6, 5], ['mikuGirl', 4, 5]]);
  const later = [];
  s.combat.on('later', ({ fn }) => later.push(fn));
  const flush = () => { while (later.length) later.shift()(); };
  // 匂い：MP が減るほど強く、届く距離が伸びる
  s.combat.hs.mp = s.combat.hs.maxMp;
  s.combat.hs.exp = 0;
  const far0 = s.combat.scentRange();
  s.combat.hs.mp = Math.round(s.combat.hs.maxMp * 0.1);
  assert.ok(s.combat.scentRange() > far0, '絶頂が近いほど、匂いが遠くまで届く');
  const e = s.enemies[0];
  s.combat.sniffed(e);
  s.combat.sniffed(e);
  assert.equal(s.logs.filter((l) => l.kind === 'expScent').length, 1, '嗅ぎつけたのは、その階で1回だけ出す');
  // 焦らし
  s.combat.hs.mp = s.combat.hs.maxMp;
  s.combat.hs.exp = 10 ** 7;
  s.combat.startBound(s.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  flush();
  if (s.combat.bound.binders.length < 2) s.combat.addBoundBinder(s.enemies[1], s.combat.bound.binders[0].skillId);
  flush();
  s.combat.hs.mp = Math.round(s.combat.hs.maxMp * B.scent.edgeAt) - 1;
  s.combat.boundUpdate(0.05);
  flush();
  assert.ok(s.combat.bound.edge?.phase === 'edge', 'MP が少なくなると、焦らし始める');
  const shows = [];
  s.combat.on('boundSkillShow', (x) => shows.push(x.kind));
  // 焦らしている間は絶頂しない（寸止め）。凝縮が溜まる
  const n = s.combat.bound.binders.length;
  const dur = B.scent.edgeSec + B.scent.edgeSecPerBinder * (n - 1);
  for (let t = 0; t < dur - 0.3; t += 0.1) {
    s.combat.boundUpdate(0.1);
    flush();
    assert.ok(s.combat.hs.mp >= 1 && !s.combat.climax.isClimax(), '焦らしの間は、MP が尽きない');
  }
  assert.ok(s.combat.bound.condense > 0.3, '経験値が凝縮していく');
  if (n >= 2) assert.ok(shows.includes('edge'), '焦らし役を交代する（連携）');
  // 合図：そろって吸い、絶頂 → 搾り取りに凝縮が乗る
  for (let i = 0; i < 80 && !s.combat.climax.isClimax(); i++) { s.combat.boundUpdate(0.1); flush(); }
  assert.ok(s.logs.some((l) => l.kind === 'edgeCue'), 'せーの♡');
  assert.ok(s.combat.climax.isClimax(), '合図のあと、絶頂させる');
  assert.ok(s.combat.condenseMul() > 1.3, '凝縮した分を、搾り取りで上乗せ');
}
console.log('exp scent / edging: ok');

// 経験値の気配：経験値の量には左右されない。拘束されていないときも、焦らす → 集まって、そろって捕まえる
{
  const s = setup([['kitten', 6, 5], ['mikuGirl', 4, 5], ['blackRibbon', 5, 7]]);
  s.combat.hs.mp = s.combat.hs.maxMp;
  s.combat.hs.exp = 0;
  const r0 = s.combat.expScent();
  s.combat.hs.exp = 10 ** 6;
  assert.equal(s.combat.expScent(), r0, '経験値が溜まっていても、気配は強くならない');
  // 焦らす：拘束は選ばれにくく、特殊技は選ばれやすい
  const e = s.enemies[0];
  const base = s.combat.enemyActions(e, 1, true).actions;
  s.combat.hs.mp = Math.round(s.combat.hs.maxMp * 0.4);
  const tease = s.combat.enemyActions(e, 1, true).actions;
  assert.equal(e.sensing, 'tease');
  const w = (list, cat) => list.filter((a) => a.category === cat).reduce((t, a) => t + a.weight, 0);
  assert.ok(w(tease, 'bind') < w(base, 'bind'), '焦らすあいだは、すぐには捕まえない');
  assert.ok(s.combat.senseShowOffMul(e) > 1, '見せつけで焦らす');
  assert.ok(s.logs.some((l) => l.kind === 'senseTease'));
  // 集まる：拘束が選ばれやすい。誰かが捕まえると、まわりの子もそろって加わる
  s.combat.hs.mp = Math.round(s.combat.hs.maxMp * 0.1);
  const pack = s.combat.enemyActions(e, 1, true).actions;
  assert.ok(w(pack, 'bind') > w(base, 'bind'), '集まったら、捕まえにくる');
  for (const u of s.enemies) s.combat.enemyActions(u, 2, true);
  assert.ok(s.enemies.every((u) => u.sensing === 'pack'));
  s.combat.startBound(e, 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  assert.ok(s.combat.bound.binders.length >= 2, 'そろって加わる（連携）');
  assert.ok(s.logs.some((l) => l.kind === 'packJoin'));
  // 感じ方は子によって違う
  const { senseKindOf } = await import('../src/battle/combatScent.js');
  const tags = new Set(['kitten', 'mikuGirl', 'blackRibbon', 'kissHunter', 'pinkFox', 'pleadingBunny', 'blondeBunny'].map((id) => senseKindOf(id).tag));
  assert.ok(tags.size >= 3, '嗅ぐだけでなく、肌で感じる・味わう……');
}
console.log('field sensing: ok');

// 不具合の確認：合図（せーの♡）のあと、絶頂中のパルスが毎フレームにならない／拘束中の行動不能は持ち越さない
{
  const s = setup([['kitten', 6, 5]]);
  const later = [];
  s.combat.on('later', ({ fn }) => later.push(fn));
  const flush = () => { while (later.length) later.shift()(); };
  s.combat.hs.exp = 10 ** 7;
  s.combat.startBound(s.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  flush();
  s.combat.hs.mp = Math.round(s.combat.hs.maxMp * B.scent.edgeAt) - 1;
  for (let i = 0; i < 1500 && !s.combat.climax.isClimax(); i++) { s.combat.boundUpdate(1 / 60); flush(); }
  assert.ok(s.combat.climax.isClimax(), '絶頂した');
  let pops = 0;
  s.combat.on('bindDrainPopup', (x) => { if (x.pattern !== 'squeeze') pops += 1; });
  const b = s.combat.bound.binders[0];
  const every = s.combat.binderPattern(b).everySec;
  for (let i = 0; i < 120 && s.combat.climax.isClimax(); i++) { s.combat.boundUpdate(1 / 60); flush(); }
  assert.ok(pops <= Math.ceil(2 / every) + 1, `絶頂中のパルスは、いつものリズム（2秒で ${pops} 回）`);
  // 拘束中に付いた行動不能は、解放後のターンへ持ち越さない
  const t = setup([['kitten', 6, 5]]);
  t.combat.startBound(t.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  t.combat.handleEvents([{ type: 'statusAdd', id: 'charmed', turns: 2, stun: 1 }], t.enemies[0], null);
  assert.equal(t.combat.stunTurns, 0, '拘束中は、行動不能を溜めない');
  t.combat.stunTurns = 2;
  t.combat.escapeBound('escape');
  assert.equal(t.combat.stunTurns, 0, '解放されたら、自分のターンは飛ばされない');
}
console.log('climax pulse rate / stun carry-over fixes: ok');

// 種族レベル：保存され、きっかけごとに上がり、50 ごとに枠・100 で最上位技・上限 1000
{
  const { raceLevelOf, RACE_LEVEL_MAX, raceSlotCount } = await import('../src/battle/enemyPerks.js');
  const s = setup([['kitten', 6, 5], ['mikuGirl', 4, 5]]);
  const p = s.save.persistent;
  const e = s.enemies[0];
  assert.equal(raceLevelOf(p, 'kitten'), 1, '種族レベルは 1 から');
  // 前の「累計で上がったレベル」を引き継ぐ
  const q = createDefaultSave().persistent;
  q.enemyPerks = { kitten: { lifetimeLevels: 73, slots: [] } };
  const { perkState } = await import('../src/battle/enemyPerks.js');
  assert.equal(perkState(q, 'kitten').raceLevel, 73, '引き継ぎ');
  // きっかけ：誘惑が成功した・絶頂させた・吸った経験値・こすり合わせ・ゲームオーバー
  const ups = [];
  s.combat.on('raceLevelUp', (x) => ups.push(x));
  const lvAt = () => raceLevelOf(p, 'kitten');
  let lv = lvAt();
  s.combat.choice = { enemy: e, skillId: 'kittenDare', continueSkill: () => {}, info: {} };
  s.combat.resolveChoice('accept');
  assert.ok(lvAt() > lv || p.enemyPerks.kitten.raceExp > 0, '誘惑が成功すると上がる');
  lv = lvAt();
  s.combat.startBound(e, 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  s.combat.onClimaxEvent('climaxStart', { count: 1 });
  assert.ok(lvAt() > lv, '絶頂させると上がる');
  assert.ok(ups.some((x) => x.bound), '拘束中は、チャームポイントの絵の上に出す');
  lv = lvAt();
  s.combat.hs.level = 10;
  s.combat.gainDrainExperience(e, 5000);
  assert.ok(lvAt() > lv, '吸った経験値の累計で上がる');
  s.combat.escapeBound('escape');
  lv = raceLevelOf(p, 'mikuGirl');
  const pair = s.combat.bonds.start(s.enemies[1], e);
  s.combat.bonds.complete(pair);
  assert.ok(raceLevelOf(p, 'mikuGirl') > lv, 'こすり合わせを完遂すると上がる');
  lv = lvAt();
  s.combat.defeated = { raceId: 'kitten', skillId: 'kittenKissHold', attr: 'mouth', name: 'kitten' };
  s.combat.finalizeDefeat();
  assert.ok(lvAt() > lv, 'ゲームオーバーで上がる');
  // 100 で最上位技（ほかの条件なし）
  s.combat.raceGain(e, 10 ** 5);
  assert.ok(raceLevelOf(p, 'kitten') >= 100);
  assert.ok(s.logs.some((l) => l.kind === 'raceUltimate'), '最上位技がひらいた');
  e.advancedSkillUnlocked = false;
  assert.ok(s.combat.ultimateReady(e), '種族レベル 100 なら、上位技・改がなくても使える');
  assert.equal(p.enemyPerks.kitten.slots.length, raceSlotCount(raceLevelOf(p, 'kitten'), B), '50 ごとに枠');
  // 上限 1000
  s.combat.raceGain(e, 10 ** 9);
  assert.equal(raceLevelOf(p, 'kitten'), RACE_LEVEL_MAX, '上限 9999');
  assert.equal(RACE_LEVEL_MAX, 9999);
  assert.equal(p.enemyPerks.kitten.slots.length, B.enemyPerks.maxSlots + B.raceLevel.extraSlotsAt.length, '9999 で枠は 9 つ');
  // 保存される（persistent の中）
  assert.equal(JSON.parse(JSON.stringify(s.save)).persistent.enemyPerks.kitten.raceLevel, RACE_LEVEL_MAX);
}
console.log('race level: ok');

// なめた擦り付け：予告に入り、予告どおり始める。2マス先の仲間は呼び寄せる。負けたことがあれば、誰でもなめてくる
{
  const s = setup([['kitten', 6, 5], ['mikuGirl', 8, 5]]);
  s.combat.exp.enemyDist = (u) => Math.max(Math.abs(u.tx - 5), Math.abs(u.ty - 5));
  const e = s.enemies[0];
  assert.equal(s.combat.mockRubReady(e, 1, true), false, '初対面で、負けたこともなければ、なめない');
  s.save.persistent.stats.defeatCount = 1;
  assert.equal(s.combat.mockRubReady(e, 1, true), true, '負けたことがあれば、なめてくる');
  // 予告に入る
  let planned = 0;
  for (let i = 0; i < 200; i++) { const it = s.combat.rollIntent(e); if (it?.kind === 'mockRub') planned += 1; }
  assert.ok(planned > 20, `予告に入る（${planned}/200）`);
  // 予告どおり始める。2マス先の子を呼び寄せる
  e.intent = { kind: 'mockRub' };
  withRandom(0.99, () => s.combat.enemyDecide(e, { dist: 1, sees: true }));
  assert.equal(s.combat.bonds.active.length, 1, '目の前で、こすり合わせを始めた');
  assert.equal(Math.max(Math.abs(s.enemies[1].tx - e.tx), Math.abs(s.enemies[1].ty - e.ty)), 1, '仲間を隣まで呼び寄せた');
}
// こすり合わせさせられる側にも「こすり合わせ」の予告が出る。技を構えている子は相方にしない
{
  const s = setup([['kitten', 6, 5], ['mikuGirl', 8, 5]]);
  s.combat.exp.enemyDist = (u) => Math.max(Math.abs(u.tx - 5), Math.abs(u.ty - 5));
  s.save.persistent.stats.defeatCount = 1;
  const [e, m] = s.enemies;
  let it = null;
  for (let i = 0; i < 200 && it?.kind !== 'mockRub'; i++) it = s.combat.rollIntent(e);
  assert.equal(it.kind, 'mockRub');
  assert.equal(it.partnerId, m.id, '相方が決まっている');
  // 予告の仕上げ：相方の札
  e.intent = it;
  const orig = s.combat.rollIntent;
  s.combat.rollIntent = (u) => (u === e ? it : { kind: 'finisher' });
  s.combat.planIntents();
  s.combat.rollIntent = orig;
  assert.equal(e.intent?.kind, 'mockRub', '予告はそのまま');
  assert.equal(m.intent?.kind, 'mockRubPartner', 'させられる側にも、こすり合わせの札');
  // 技を構えている子は、相方にしない
  m.pendingSkill = { skillId: 'mikuBlowKiss', category: 'special', ctx: {} };
  assert.equal(s.combat.mockRubPartner(e, false), null, '構えている子は選ばない');
  m.pendingSkill = null;
  // 必殺技を予告している子は、裏のこすり合わせに巻き込まれない
  m.intent = { kind: 'finisher' };
  assert.equal(s.combat.bonds.eligible(m), false);
}
console.log('mock rub: ok');

// こすり合わせに見とれる：カーソルを合わせ続けると拡大し、MP が抜け、早く進み、蓄積デバフが溜まる
{
  const { PairBondView } = await import('../src/ui/pairBondView.js');
  const v = new PairBondView({ loadPortrait: async () => null, getPoint: () => ({}), getCharmCfg: () => ({}), fontFamily: 'x', cfg: B.pairBond.view });
  const fake = {};
  v.hits = [{ pair: fake, x: 100, y: 100, r: 60 }];
  assert.equal(v.updateGaze(0.3, 100, 100, true), null, 'すぐには見とれない');
  assert.equal(v.zoomOf(fake), 1, 'まだ拡大しない');
  for (let i = 0; i < 20; i++) v.updateGaze(0.1, 100, 100, true);
  assert.ok(v.zoomOf(fake) > 1.5, 'しばらく合わせると拡大する');
  const gz = v.updateGaze(0.1, 100, 100, true);
  assert.ok(gz && gz.pair === fake && gz.k > 0, '見とれている');
  for (let i = 0; i < 20; i++) v.updateGaze(0.1, 500, 500, true);
  assert.equal(v.zoomOf(fake), 1, '離すと戻る');
  // デメリット
  const s = setup([['kitten', 8, 5], ['mikuGirl', 9, 5]]);
  const pair = s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  const mp0 = s.combat.hs.mp;
  const e0 = pair.elapsed;
  for (let i = 0; i < 30; i++) { s.combat.bonds.gazeTick(pair, 1, 0.1); }
  assert.ok(s.combat.hs.mp < mp0, 'MP が抜ける');
  assert.ok(s.logs.some((l) => l.kind === 'pairGaze'));
  const t = setup([['kitten', 8, 5], ['mikuGirl', 9, 5]]);
  const p2 = t.combat.bonds.start(t.enemies[0], t.enemies[1]);
  const rem0 = t.combat.bonds.remainingSec(p2);
  t.combat.bonds.gazeTick(p2, 1, 0.1);
  assert.ok(t.combat.bonds.remainingSec(p2) >= rem0 + B.pairBond.gaze.addSec - 0.5, '見とれると、こすり合わせが10秒長くなる');
  t.combat.bonds.gazeTick(p2, 1, 0.1);
  assert.ok(t.combat.bonds.remainingSec(p2) < rem0 + B.pairBond.gaze.addSec * 2 - 1, '10秒が足されるのは、はじめて見とれたときだけ');
  assert.ok(e0 >= 0);
}
console.log('rub gaze: ok');

// 見とれている隙に、ほかの子たちが寄ってきて、こすり合わせを始める／拘束が解けたら、行動予告は決め直す
{
  const s = setup([['kitten', 8, 5], ['mikuGirl', 9, 5], ['kitten', 5, 9], ['mikuGirl', 9, 9]]);
  s.combat.later = (sec, fn) => fn();
  const pair = s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  const [c, d] = [s.enemies[2], s.enemies[3]];
  const d0 = Math.max(Math.abs(c.tx - d.tx), Math.abs(c.ty - d.ty));
  let steps = 0;
  for (let i = 0; i < 200 && !c.bonding; i++) { s.combat.bonds.gazeTick(pair, 1, 0.1); }
  steps = d0;
  assert.ok(c.bonding && c.bonding === d.bonding && c.bonding !== pair, `ほかの二人が寄ってきて、こすり合わせを始めた（はじめ ${steps} マス）`);
  assert.equal(Math.max(Math.abs(c.tx - d.tx), Math.abs(c.ty - d.ty)), 1, '隣り合っている');
  assert.ok(c.bonding.mock, 'なめた擦り付け（攻撃すればやめさせられる）');
  // 見とれていなければ、寄ってこない
  const t = setup([['kitten', 8, 5], ['mikuGirl', 9, 5], ['kitten', 5, 9], ['mikuGirl', 9, 9]]);
  const p2 = t.combat.bonds.start(t.enemies[0], t.enemies[1]);
  for (let i = 0; i < 100; i++) t.combat.bonds.gazeTick(null, 0, 0.1);
  assert.equal(t.enemies[2].tx, 5, '見とれていないと動かない');
  assert.ok(p2 && !t.enemies[2].bonding);

  // 拘束前の行動予告は、拘束が始まると消え、解けたら決め直される
  const u = setup([['kitten', 6, 5], ['mikuGirl', 9, 9]]);
  const stale = { kind: 'bind', stale: true };
  u.enemies[1].intent = stale;
  const { ENEMIES_BY_ID: EB } = await import('../src/data/enemies.js');
  u.combat.startBound(u.enemies[0], EB.kitten.bindSkills[0], true, { answer: 'timeout' });
  assert.ok(u.combat.bound, '拘束された');
  assert.equal(u.enemies[1].intent, null, '拘束が始まると、前の予告は消える');
  u.enemies[1].intent = stale;
  u.combat.escapeBound();
  assert.equal(u.combat.bound, null, '抜け出した');
  assert.notEqual(u.enemies[1].intent, stale, '拘束が解けたら、予告は決め直される（前の予告は残らない）');
}
console.log('gaze lure / intents after bind: ok');

// 永続デバフに上限は無い／完遂の高揚／最上位技の強化／重ね責めはほかの部位の子にも
{
  const { collectDebuffs } = await import('../src/ui/debuffPanel.js');
  const save = createDefaultSave();
  const p = save.persistent;
  const { CONDITIONS } = await import('../src/data/conditioning.js');
  p.conditioning ??= {};
  for (const id of Object.keys(CONDITIONS).slice(0, 12)) p.conditioning[id] = { ...(p.conditioning[id] ?? {}), stage: 2 };
  assert.ok(collectDebuffs(p, B).length > 8, `永続デバフは 8 個を超えても出る（${collectDebuffs(p, B).length} 個）`);
  // 完遂：レベル・HP・高揚
  const s = setup([['kitten', 8, 5], ['mikuGirl', 9, 5]]);
  const pair = s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  s.enemies[0].hp = 10;
  const lv0 = s.enemies[0].level;
  s.combat.bonds.complete(pair);
  assert.ok(s.enemies[0].level > lv0, '完遂でレベルが上がる');
  assert.ok(s.enemies[0].hp > 10 && s.enemies[0].hp < s.enemies[0].maxHp, '完遂で HP が少し回復');
  assert.ok(s.enemies[0].bondFeverUntil > s.combat.exp.turnCount, '完遂の高揚');
  assert.ok(s.enemies[0].bondPower >= B.pairBond.completePowerMul);
  // 最上位技
  const { ULTIMATE_SKILL_NUMS } = await import('../src/data/ultimateSkills.js');
  const anyUlt = Object.values(ULTIMATE_SKILL_NUMS)[0];
  assert.ok(anyUlt.mpRate >= 1 && anyUlt.expRate >= 0.5, '最上位技の吸う量');
  // 重ね責め：ほかの部位の子も上がる
  const t = setup([['kitten', 6, 5]]);
  const tier = { drainMul: 1.5 };
  assert.equal(t.combat.charmTierDrainMul({ attr: 'mouth' }, { tier, attr: 'mouth' }), 1.5);
  const other = t.combat.charmTierDrainMul({ attr: 'bust' }, { tier, attr: 'mouth' });
  assert.ok(other > 1 && other < 1.5, `ほかの部位の子も、吸う量が上がる（×${other}）`);
  assert.equal(t.combat.charmTierDrainMul({ attr: 'bust' }, { tier: null, attr: 'mouth' }), 1);
}
console.log('debuff cap / rub complete / ultimate / tier others: ok');

// 経験値の濃さ（上限なし）と、味の好み
const { ENEMIES_BY_ID: ENEMIES_BY_ID_T } = await import('../src/data/enemies.js');
{
  const { SKILL_DEFS: SD } = await import('../src/data/skills.js');
  const { tasteOf, tasteExpMul } = await import('../src/data/expTaste.js');
  const s = setup([['kitten', 6, 5]]);
  const c = s.combat;
  c.hs.mp = c.hs.maxMp;
  assert.equal(c.densityOnHit('kissAttack', SD.kissAttack, 1, c.hs.mp), 0, 'MP が多いときは濃くならない');
  const low = Math.floor(c.hs.maxMp * 0.25);
  const g1 = c.densityOnHit('kittenTouch', { category: 'attack', fx: 'hit' }, 1, low);
  const gKiss = c.densityOnHit('kissAttack', SD.kissAttack, 1, low);
  const gPafu = c.densityOnHit('pafuAttack', SD.pafuAttack, 1, low);
  const gBlow = c.densityOnHit('blowKiss', SD.blowKiss, 1, low);
  assert.ok(g1 > 0, 'MP 30% 以下で技を受けると濃くなる');
  assert.ok(gKiss > g1 * 2 && gPafu > g1 * 2 && gBlow > gKiss, `キス・ぱふぱふ・投げキッスは、特に濃くなる（${g1.toFixed(1)} / ${gKiss.toFixed(1)} / ${gPafu.toFixed(1)} / ${gBlow.toFixed(1)}）`);
  assert.ok(c.densityOnHit('blowKiss', SD.blowKiss, 1, 0) > gBlow, 'MP が少ないほど、さらに濃くなる');
  // 上限なし（MP が半分以上だと、ほとんど濃くならない）
  c.hs.mp = 1;
  c.addDensity(100000);
  assert.ok(c.expDensity() > 100000, '濃さに上限は無い');
  assert.ok(c.densityExpMul() > 1000, '濃いほど、吸われる経験値が多い');
  // 吸われる量
  const t = setup([['kitten', 6, 5]]);
  t.save.currentRun.hero.exp = 10 ** 9; t.combat.hs.exp = 10 ** 9;
  const a = t.combat.drainHeroExp(1).lost;
  t.combat.hs.mp = 1;
  t.combat.addDensity(100);
  const b = t.combat.drainHeroExp(1).lost;
  assert.equal(b, a, '濃さは、ふだんのドレインには掛からない');
  t.combat.openClimaxPool();          // 絶頂した瞬間の濃さを溜めに
  t.combat.climax.phase = 'climax';   // 絶頂の最中だけ、濃さの分だけ多く吸われる
  const c3 = t.combat.drainHeroExp(1).lost;
  t.combat.climax.phase = 'none';
  assert.ok(c3 >= a * 1.9, `絶頂のとき、濃さ 100 で ×2（${a} → ${c3}）`);
  // 絶頂で搾り出される
  t.combat.densityClimaxSpend();
  assert.ok(t.combat.expDensity() < 100 * 0.5, '絶頂で、ほとんど搾り出される');
  // 味の好み：濃いめ好きは濃いほど、あっさり好きは薄いほどおいしい
  const rich = tasteOf('kitten');
  const fresh = tasteOf('mikuGirl');
  assert.equal(rich.id, 'rich');
  assert.equal(fresh.id, 'fresh');
  assert.ok(tasteExpMul(B, rich, 300) > tasteExpMul(B, rich, 0), '濃いめ好き：濃いほどよく吸う');
  assert.ok(tasteExpMul(B, fresh, 0) > tasteExpMul(B, fresh, 300), 'あっさり好き：薄いうちほどよく吸う');
  // 焦らし方：濃いめ好きは長く、あっさり好きは短い。寸止めの間も濃くなる
  const edgeOf = (race) => {
    const u = setup([[race, 6, 5]]);
    u.combat.stage.live = () => true;
    u.combat.startBound(u.enemies[0], ENEMIES_BY_ID_T[race].bindSkills[0], true, { answer: 'timeout' });
    u.combat.startEdge();
    const d0 = u.combat.expDensity();
    u.combat.bound.edge.t = 0;
    u.combat.updateEdge(0.5);
    return { dur: u.combat.bound.edge.dur, gain: u.combat.expDensity() - d0 };
  };
  const er = edgeOf('kitten');
  const ef = edgeOf('mikuGirl');
  assert.ok(er.dur > ef.dur * 2, `濃いめ好きは長く焦らし、あっさり好きはすぐ（${er.dur.toFixed(1)}秒 / ${ef.dur.toFixed(1)}秒）`);
  assert.ok(er.gain > 0, '寸止めの間も、経験値が濃くなる');
}
console.log('exp density / taste: ok');

// 誘いの印：必殺技・後ろを向いて♡（自分から乗ると強く食らう・その子は出しやすくなる）
{
  const { perkState } = await import('../src/battle/enemyPerks.js');
  const L = B.lure;
  const fin0 = L.finisherChance;
  // 必殺技：普通に食らう／自分から食らいに行く
  const mpLossOf = (lure) => {
    const s = setup([['kitten', 7, 5]]);
    s.combat.later = (sec, fn) => fn();
    const e = s.enemies[0];
    const it = withRandom(0.0, () => s.combat.rollLureIntent(e, 2, true));
    assert.equal(it?.kind, 'finisher', '必殺技を予告する');
    assert.ok(it.mark && Math.max(Math.abs(it.mark.x - e.tx), Math.abs(it.mark.y - e.ty)) === 1, '目の前のマスに印');
    e.intent = it;
    s.hero.moveTo(it.mark.x, it.mark.y);
    if (lure) s.combat.heroSteppedOn(it.mark.x, it.mark.y);
    assert.equal(Boolean(it.volunteered), lure);
    const mp0 = s.combat.hs.mp;
    withRandom(0.5, () => s.combat.enemyDecide(e, { dist: 1, sees: true }));
    finish(s.combat);
    return { lost: mp0 - s.combat.hs.mp, s };
  };
  const plain = mpLossOf(false);
  const lured = mpLossOf(true);
  assert.ok(lured.lost > plain.lost * 2, `自分から食らいに行くと、ずっと強い（MP -${plain.lost} → -${lured.lost}）`);
  assert.ok(lured.s.logs.some((l) => l.kind === 'lureFinisher'));
  assert.ok(lured.s.combat.lureFreqMul('kitten', 'finisher') > 1, 'その子は、必殺技を出しやすくなる');
  // 後ろを向いて♡：後ろから技を当てたくて、背中を向けてとお願いしてくる
  const { SKILL_DEFS: SD } = await import('../src/data/skills.js');
  const backLoss = (turn) => {
    const s = setup([['kitten', 6, 5]]);
    s.combat.later = (sec, fn) => fn();
    s.combat.finisherSkillOf = () => null;
    const e = s.enemies[0];
    s.hero.setDir(1, 0);   // その子のほうを向いている
    const it = withRandom(0.0, () => s.combat.rollLureIntent(e, 1, true));
    assert.equal(it?.kind, 'backTease', '後ろを向いて♡とお願いしてくる');
    assert.ok(it.skillId && SD[it.skillId]?.category !== 'bind', '後ろから当てたい技がある（拘束ではない）');
    e.intent = it;
    if (turn) {
      s.hero.setDir(-1, 0);   // 背中を向ける
      s.combat.heroFaced();
      assert.ok(it.volunteered, '自分から背中を向けた');
    }
    const mp0 = s.combat.hs.mp;
    withRandom(0.5, () => s.combat.enemyDecide(e, { dist: 1, sees: true }));
    finish(s.combat);
    assert.equal(s.combat.bound, null, 'お尻で拘束はしない');
    return { lost: mp0 - s.combat.hs.mp, s };
  };
  const front = backLoss(false);
  const back = backLoss(true);
  assert.ok(back.lost > front.lost * 2, `背中を向けると、後ろからとても強く受ける（MP -${front.lost} → -${back.lost}）`);
  assert.ok(back.s.logs.some((l) => l.kind === 'lureBack'));
  assert.ok(back.s.combat.lureFreqMul('kitten', 'back') > 1, 'その子は、お願いしてきやすくなる');
  // 向き直したら、取り消し
  {
    const s = setup([['kitten', 6, 5]]);
    s.combat.finisherSkillOf = () => null;
    const e = s.enemies[0];
    s.hero.setDir(1, 0);
    e.intent = withRandom(0.0, () => s.combat.rollLureIntent(e, 1, true));
    s.hero.setDir(-1, 0); s.combat.heroFaced();
    s.hero.setDir(1, 0); s.combat.heroFaced();
    assert.equal(e.intent.volunteered, false, '向き直せば、取り消せる');
    // もう背中側にいる子は、お願いしない
    s.hero.setDir(-1, 0);
    assert.equal(withRandom(0.0, () => s.combat.rollLureIntent(e, 1, true)), null, 'すでに背中側なら、お願いしない');
  }
}
console.log('lure marks: ok');

// 壁際の拘束：囲める子が少ないぶん、ひとりひとりが強く吸う
{
  const drainAt = (walls) => {
    const s = setup([['kitten', 6, 5]]);
    const blocked = new Set(walls.map(([x, y]) => `${x},${y}`));
    s.combat.exp.map.isWalkable = (x, y) => !blocked.has(`${x},${y}`);
    s.combat.startBound(s.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
    return s;
  };
  const open = drainAt([]);
  const corner = drainAt([[5, 4], [4, 5]]);
  assert.equal(open.combat.bound.wall.sides, 0);
  assert.equal(corner.combat.bound.wall.sides, 2, '壁に面している方向');
  assert.ok(corner.combat.wallBindMul() > 1.5, `壁の隅では吸う量が上がる（×${corner.combat.wallBindMul().toFixed(2)}）`);
  assert.equal(open.combat.wallBindMul(), 1, '開けた場所では、そのまま');
  assert.ok(corner.logs.some((l) => l.kind === 'wallBind'));
  assert.equal(corner.combat.bound.requiredClicks, open.combat.bound.requiredClicks, '抜け出しのクリック数は変えない');
}
console.log('wall bind: ok');

// 教え合い：追いつき（種族レベルだけ）・拘束中に教える・絶頂のあとのこすり合わせで経験値を分け合う
{
  const { perkState } = await import('../src/battle/enemyPerks.js');
  const s = setup([['kitten', 6, 5], ['mikuGirl', 4, 5]]);
  s.combat.later = (sec, fn) => fn();
  perkState(s.save.persistent, 'kitten').raceLevel = 80;
  perkState(s.save.persistent, 'mikuGirl').raceLevel = 1;
  assert.ok(s.combat.teachCatchUpMul('mikuGirl') > 3, `種族レベルが低い子は、伸びが速い（×${s.combat.teachCatchUpMul('mikuGirl').toFixed(1)}）`);
  assert.equal(s.combat.teachCatchUpMul('kitten'), 1, '高い子は、そのまま');
  // 負け癖の追いつき
  s.save.persistent.debuffs.loseHabit.byRace.kitten = 4;
  s.save.persistent.debuffs.loseHabit.byRace.mikuGirl = 0;
  withRandom(0.0, () => { s.save.persistent.debuffs.loseHabit.byRace.mikuGirl = 1; s.combat.emit('log', 'loseHabitUp', { name: s.enemies[1].name, stage: 1 }); });
  assert.equal(s.save.persistent.debuffs.loseHabit.byRace.mikuGirl, 1, '負け癖は、まわりの子に追いつかない（手を出した子だけ上がる）');
  // 拘束中に教える
  const [k, m] = s.enemies;
  s.combat.startBound(k, ENEMIES_BY_ID_T.kitten.bindSkills[0], true, { answer: 'timeout' });
  s.combat.addBoundBinder(m, ENEMIES_BY_ID_T.mikuGirl.bindSkills[0]);
  const lv0 = s.save.persistent.enemyPerks.mikuGirl.raceLevel;
  s.combat.updateTeachBind(5);
  const jb = s.combat.bound.binders.find((b) => b.unit === m);
  assert.ok(jb.taughtMul > 1, '教わった子は、吸う量が上がる');
  assert.ok(s.save.persistent.enemyPerks.mikuGirl.raceLevel > lv0, '教わった子の種族レベルが伸びる');
  assert.ok(s.logs.some((l) => l.kind === 'teachBind'));
  // 絶頂のあと：二人でこすり合わせ、吸った経験値を分け合う
  s.combat.bound.taken = new Map([[k, 500], [m, 300]]);
  const exp0 = m.exp + m.level * 1e6;
  const drained0 = s.save.persistent.drainedBy?.mikuGirl ?? 0;
  withRandom(0.99, () => s.combat.escapeBound('climax'));
  const pair = s.combat.bonds.active.find((pr) => pr.afterglow);
  assert.ok(pair && k.bonding === pair && m.bonding === pair, '絶頂のあと、拘束していた二人がこすり合わせる');
  assert.equal(Math.max(Math.abs(k.tx - m.tx), Math.abs(k.ty - m.ty)), 1, '反対側にいても、歩み寄って隣り合う');
  assert.ok(pair.afterShare.given > 0, '吸った経験値を分け合った');
  assert.ok(m.exp + m.level * 1e6 > exp0, '相方の吸った分をもらった');
  assert.equal(s.save.persistent.drainedBy?.mikuGirl ?? 0, drained0, '分けてもらった分は、吸った累計に数えない');
  assert.ok(s.logs.some((l) => l.kind === 'afterRubStart'));
}
console.log('teaching / after-climax rub: ok');

// おかわりを断ったら、そのあとで絶頂のあとのこすり合わせ
{
  const s = setup([['kitten', 6, 5], ['mikuGirl', 4, 5]]);
  s.combat.later = (sec, fn) => fn();
  s.combat.startBound(s.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  s.combat.addBoundBinder(s.enemies[1], 'mikuBegKiss');
  withRandom(0.0, () => s.combat.escapeBound('climax'));
  assert.ok(s.combat.encore, 'おかわりの誘いが先');
  assert.ok(!s.combat.bonds.active.some((p) => p.afterglow), 'おかわりの間は、まだこすり合わせない');
  s.combat.answerEncore('refuse');
  assert.ok(s.combat.bonds.active.some((p) => p.afterglow), '断ったら、二人でこすり合わせて分け合う');
}
console.log('encore refuse → after rub: ok');

// 拘束の外では MP は 1 より下がらない／拘束されたら必ず焦らしを挟む／必殺技の印は1歩で乗れるマスだけ／焦らさせ癖
{
  // MP の下限
  const s = setup([['kitten', 8, 5], ['mikuGirl', 9, 5]]);
  const pair = s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  s.combat.hs.mp = 5;
  for (let i = 0; i < 400; i++) s.combat.bonds.gazeTick(pair, 1, 0.1);
  assert.equal(s.combat.hs.mp, 1, '拘束の外では、MP は 1 で止まる');
  assert.equal(s.combat.mpSpent(), true, 'MP 1 は「尽きた」');
  // 必ず焦らしを挟む
  const t = setup([['kitten', 6, 5]]);
  t.combat.stage.live = () => true;
  t.combat.later = () => {};
  t.combat.startBound(t.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  assert.equal(t.combat.mpFloor(), 0, '拘束中は 0 まで');
  t.combat.hs.mp = 0;
  t.combat.checkClimaxStart();
  assert.ok(!t.combat.climax.isClimax() && !t.combat.bound.squeeze, 'MP 0 でも、すぐには絶頂しない');
  assert.equal(t.combat.bound.edge?.phase, 'edge', 'まず焦らす');
  assert.equal(t.combat.hs.mp, 1, '寸止め（MP 1）');
  t.combat.hs.mp = 0;
  t.combat.checkClimaxStart();
  assert.ok(!t.combat.bound.squeeze && t.combat.hs.mp === 1, '焦らしの最中は、絶頂させない');
  t.combat.edgeCue();
  t.combat.hs.mp = 0;
  t.combat.checkClimaxStart();
  assert.equal(t.combat.bound.squeeze?.phase, 'sense', '合図のあと、はじめて絶頂へ');
  assert.equal(t.combat.bound.edge, null);
  t.combat.checkClimaxStart();
  assert.ok(!t.combat.bound.edge && t.combat.hs.mp === 0, '搾り取りに入ったら、もう一度焦らしには戻らない');
  // 必殺技の印：1歩で乗れるマスだけ
  const u = setup([['kitten', 8, 5]]);
  assert.equal(u.combat.lureMarkTile(u.enemies[0]), null, '3マス先の子は、1歩で乗れる印が置けない');
  assert.equal(withRandom(0.0, () => u.combat.rollLureIntent(u.enemies[0], 3, true))?.kind === 'finisher', false, '印が置けなければ、わざと食らう必殺技にしない');
  u.enemies[0].moveTo(7, 6);
  const m = u.combat.lureMarkTile(u.enemies[0]);
  assert.ok(m && Math.max(Math.abs(m.x - 5), Math.abs(m.y - 5)) === 1 && Math.max(Math.abs(m.x - 7), Math.abs(m.y - 6)) === 1, '主人公の1歩先で、その子の目の前');
  // 焦らさせ癖
  const v = setup([['kitten', 6, 5]]);
  v.combat.later = (sec, fn) => fn();
  assert.equal(v.combat.edgeHabitStage(), 0);
  v.combat.hs.mp = 1;
  v.combat.addDensity(B.habit.edgeNeedBase + 1);
  assert.equal(v.combat.edgeHabitStage(), 1, '経験値が濃くなると、焦らさせ癖が溜まる');
  assert.ok(v.logs.some((l) => l.kind === 'edgeHabitUp'));
  const { collectDebuffs } = await import('../src/ui/debuffPanel.js');
  assert.ok(collectDebuffs(v.save.persistent, B).some((d) => d.id === 'edge'), '永続デバフの欄に出る');
  const durOf = (stage) => {
    const w = setup([['kitten', 6, 5]]);
    w.save.persistent.debuffs.edgeHabit = { progress: 0, stage };
    w.combat.stage.live = () => true;
    w.combat.later = () => {};
    w.combat.startBound(w.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
    w.combat.startEdge();
    return w.combat.bound.edge.dur;
  };
  assert.ok(durOf(3) > durOf(0) * 1.3, '焦らさせ癖が深いほど、長く焦らされる');
}
console.log('mp floor / forced edge / reachable mark / edge habit: ok');

// 種族レベルの恩恵（上限 9999・HP は変えない）：吸う力・段の上限・追加の枠
{
  const { raceDrainMul, perkMaxLevel, raceSlotCount, perkMul, perkState, growPerk } = await import('../src/battle/enemyPerks.js');
  assert.ok(Math.abs(raceDrainMul(100, B) - 1.2) < 0.01 && Math.abs(raceDrainMul(9999, B) - 3.0) < 0.01, '吸う力：100 で ×1.2、9999 で ×3.0');
  assert.equal(perkMaxLevel(1, B), 10);
  assert.equal(perkMaxLevel(9999, B), 29, '段の上限：9999 で 29 段');
  assert.equal(raceSlotCount(250, B), 5);
  assert.equal(raceSlotCount(1000, B), 6, '1000 で 6 枠');
  // 吸う力は、実際の吸い取り（魔力喰らい・経験値喰らいの倍率）に乗る。HP は変わらない
  const s = setup([['kitten', 6, 5]]);
  const p = s.save.persistent;
  const m0 = perkMul(p, 'kitten', 'manaHunger');
  const hp0 = s.enemies[0].maxHp;
  perkState(p, 'kitten').raceLevel = 2500;
  assert.ok(perkMul(p, 'kitten', 'manaHunger') > m0 * 1.9 && perkMul(p, 'kitten', 'expHunger') > 1.9, '種族レベルが高いほど、よく吸う');
  assert.equal(s.enemies[0].maxHp, hp0, 'HP は変わらない');
  // 段の上限が上がる
  perkState(p, 'kitten').slots = [{ id: 'manaHunger', level: 10 }];
  for (let i = 0; i < 50; i++) growPerk(p, 'kitten', ['mouth'], B);
  assert.equal(p.enemyPerks.kitten.slots[0].level, perkMaxLevel(2500, B), '段が 10 を超えて上がる');
}
console.log('race level bonuses: ok');

// 必殺技は敵ごとに違う／青髪ギャルは足・胸／いいカモはすり寄る／永続デバフの詳細
{
  const { finisherStyleOf, finisherStage } = await import('../src/data/finisherStyles.js');
  const { SKILL_DEFS: SD } = await import('../src/data/skills.js');
  const kiss = finisherStyleOf('kitten', SD.kittenBlowKiss);
  const hip = finisherStyleOf('pinkFox', { attr: 'hip' });
  const foot = finisherStyleOf('darkSister', { attr: 'foot' });
  assert.ok(new Set([kiss.key, hip.key, foot.key]).size === 3, `部位で型が変わる（${kiss.label}・${hip.label}・${foot.label}）`);
  assert.ok(new Set([kiss.hits, hip.hits, foot.hits]).size >= 2, '攻撃回数も違う');
  const st = finisherStage({ flashSec: 0, durationSec: 1, hits: { count: 1, startSec: 0.3, endSec: 0.3 }, perHit: { hp: 1, mp: 1, exp: 1 }, fx: [], se: [] }, foot);
  assert.equal(st.hits.count, foot.hits);
  assert.ok(Math.abs(st.perHit.mp * st.hits.count - 1) < 1e-9, '吸う量は回数で割る（合計は同じ）');
  // 自分から食らいに行くと、その型の回数で当たり、一枚絵のカットイン（ultimate）が出る
  const s = setup([['kitten', 7, 5]]);
  s.combat.later = (sec, fn) => fn();
  const names = [];
  s.combat.on('skillName', (x) => names.push(x));
  const e = s.enemies[0];
  const it = withRandom(0.0, () => s.combat.rollLureIntent(e, 2, true));
  e.intent = it;
  s.hero.moveTo(it.mark.x, it.mark.y);
  s.combat.heroSteppedOn(it.mark.x, it.mark.y);
  withRandom(0.5, () => s.combat.enemyDecide(e, { dist: 1, sees: true }));
  assert.ok(names.some((n) => n.ultimate && n.raceId === 'kitten' && /必殺技/.test(n.title)), '必殺技のカットイン（一枚絵）');
  // 青髪ギャル
  const { charmAttrsOf } = await import('../src/data/charmAttrs.js');
  assert.deepEqual(charmAttrsOf('blueHairGal'), ['bust', 'foot'], '青髪ギャルは胸・足');
  // いいカモ
  const { MARK_TIER_NAMES } = await import('../src/battle/learning.js');
  assert.equal(MARK_TIER_NAMES.knowing, 'いいカモ');
  const k = setup([['kitten', 15, 5]]);
  assert.equal(k.combat.kamoAware(k.enemies[0], 10), false, 'ふつうの子は、見えないと気づかない');
  k.save.persistent.markScore = k.save.persistent.markScore ?? {};
  const { applyMarkEvent } = await import('../src/battle/learning.js');
  for (let i = 0; i < 20; i++) applyMarkEvent(k.save.persistent, 'kitten', 'betrayalDefeat', B);
  assert.equal(k.combat.isKamo(k.enemies[0]), true);
  assert.equal(k.combat.kamoAware(k.enemies[0], 10), true, 'いいカモなら、見えなくても居場所が分かる');
  const acts = [{ category: 'bind', weight: 1 }, { category: 'attack', weight: 1 }];
  k.combat.kamoWeights(k.enemies[0], acts);
  assert.ok(acts[0].weight > 1 && acts[1].weight === 1, '搾り取り（拘束）を選びやすい');
  // 永続デバフの詳細
  const { collectDebuffs } = await import('../src/ui/debuffPanel.js');
  const q = createDefaultSave().persistent;
  q.conditioning = { temptHabit: { stage: 2, onsetKeys: [] } };
  q.debuffs.edgeHabit = { progress: 10, stage: 1 };
  const list = collectDebuffs(q, B);
  const cond = list.find((d) => d.id === 'cond:temptHabit');
  assert.ok(cond.desc.length >= 3 && cond.desc.some((l) => /小悪魔キトゥン/.test(l)) && !cond.desc.some((l) => /防ぎ方/.test(l)), '蓄積デバフの詳細（防ぎ方は出さない）');
  assert.ok(list.find((d) => d.id === 'edge').desc.some((l) => /次の段まで/.test(l)), '焦らさせ癖の詳細');
}
console.log('finisher styles / blue gal / ii-kamo / debuff details: ok');

// 必殺技の吸い取り：雪辱ポイント・拠点の加護・耐性・レベル5 を吸い取って、その子の力にする／耐性の下限 -999
{
  const mk = () => {
    const s = setup([['kitten', 6, 5]]);
    s.combat.later = (sec, fn) => fn();
    const ses = [];
    s.combat.on('se', (x) => ses.push(x.id));
    return { ...s, ses };
  };
  // 雪辱ポイント
  let s = mk();
  s.save.persistent.rp = 40;
  const { raceLevelOf, perkState } = await import('../src/battle/enemyPerks.js');
  s.combat.stealDo(s.enemies[0], 'rp', 0);
  assert.equal(s.save.persistent.rp, 30, '雪辱ポイントを吸われる（25%）');
  assert.ok(s.logs.some((l) => l.kind === 'finisherSteal'));
  assert.ok(s.ses.includes('demonAbsorb'), '悪魔のような音');
  // 耐性：下がって、その子の永続能力が深まる
  s = mk();
  perkState(s.save.persistent, 'kitten').slots = [{ id: 'manaHunger', level: 1 }];
  const r0 = s.save.persistent.resistances.mouth;
  s.combat.stealDo(s.enemies[0], 'resist', 0);
  assert.equal(s.save.persistent.resistances.mouth, r0 - B.lure.steal.resist, '耐性を吸われる');
  assert.equal(s.save.persistent.enemyPerks.kitten.slots[0].level, 2, '吸った子の永続能力が深まる');
  // レベル5
  s = mk();
  s.combat.hs.level = 1000; s.combat.hs.exp = 3;
  const lv0 = s.enemies[0].level;
  s.combat.stealDo(s.enemies[0], 'levels', 0);
  assert.equal(s.combat.hs.level, 1000 - B.lure.steal.levels, 'レベルを吸われる');
  assert.ok(s.enemies[0].level > lv0, '吸った子が、その経験値で強くなる');
  // 必殺技の最後で、1つ（ときどき2つ）吸われる
  s = mk();
  s.save.persistent.rp = 10;
  s.combat.hs.level = 20;
  const took = withRandom(0.0, () => s.combat.finisherSteal(s.enemies[0]));
  assert.ok(took.length >= 1, `何かを吸い取られる（${took.join('・')}）`);
  assert.ok(s.ses.includes('demonSteal'));
  // 耐性の下限 -999。脱出のクリック数は -80 で頭打ち
  assert.equal(B.resist.floor, -999);
  const clicksAt = (res) => {
    const t = setup([['kitten', 6, 5]]);
    t.save.persistent.resistances.mouth = res;
    t.combat.startBound(t.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
    return t.combat.bound.requiredClicks;
  };
  assert.equal(clicksAt(-999), clicksAt(-80), '脱出のクリック数は変わらない');
}
console.log('finisher steal / resist floor: ok');

// 追加キャラ4体：チャームポイント・台詞・蓄積デバフ・イライラの「解消」
{
  const { charmAttrsOf } = await import('../src/data/charmAttrs.js');
  const { ENEMY_DIALOGUE } = await import('../src/data/enemyDialogue.js');
  const { CONDITIONS } = await import('../src/data/conditioning.js');
  assert.deepEqual(charmAttrsOf('amaamaOtete'), ['hand']);
  assert.deepEqual(charmAttrsOf('muniMuni'), ['bust']);
  assert.deepEqual(new Set(charmAttrsOf('cosplayer')), new Set(['hand', 'mouth', 'bust', 'foot']));
  assert.deepEqual(charmAttrsOf('chapatsuJD'), ['bust']);
  assert.deepEqual(new Set(charmAttrsOf('majo')), new Set(['mouth', 'bust']));
  assert.deepEqual(new Set(charmAttrsOf('odoriko')), new Set(['hip', 'foot']));
  assert.deepEqual(new Set(charmAttrsOf('teisatu')), new Set(['bust', 'foot']));
  assert.deepEqual(charmAttrsOf('tia'), ['bust']);
  assert.deepEqual(charmAttrsOf('yellowHip'), ['hip']);
  for (const id of ['amaamaOtete', 'muniMuni', 'cosplayer', 'chapatsuJD', 'majo', 'odoriko', 'teisatu', 'tia', 'yellowHip']) {
    const d = ENEMY_DIALOGUE[id];
    assert.ok(d?.choice && d.speech && d.lines.bind && d.lines.defeat, `${id}: 台詞`);
    assert.ok(Object.values(CONDITIONS).some((c) => c.source === id), `${id}: 蓄積デバフ`);
  }
  // イライラしていると、「解消」で大きく吸われる
  const lossWith = (fretful) => {
    const s = setup([['cosplayer', 6, 5]]);
    if (fretful) s.combat.conditions.addStatus('fretful', 3);
    const mp0 = s.combat.hs.mp;
    withRandom(0.99, () => s.combat.useSkill(s.enemies[0], 'ventRelief', { choiceResolved: true, choiceAnswer: 'accept' }));
    finish(s.combat);
    return mp0 - s.combat.hs.mp;
  };
  const calm = lossWith(false);
  const fret = lossWith(true);
  assert.ok(fret > calm * 2, `イライラしていると、解消で大きく吸われる（MP -${calm} → -${fret}）`);
  // 第2弾：その子の技でかかる状態のとき、決め技が大きく吸う
  for (const [id, skillId, status] of [['majo', 'lickSpellBreath', 'manaLeak'], ['odoriko', 'bellyRollGrind', 'gazeLocked'], ['teisatu', 'bodyCheckPress', 'obedient'], ['tia', 'zeroDistancePafu', 'careless'], ['yellowHip', 'expressHipDrop', 'cornered']]) {
    const loss = (on) => {
      const s = setup([[id, 6, 5]]);
      if (on) s.combat.conditions.addStatus(status, 3);
      const mp0 = s.combat.hs.mp;
      withRandom(0.99, () => s.combat.useSkill(s.enemies[0], skillId, { choiceResolved: true, choiceAnswer: 'accept' }));
      finish(s.combat);
      return mp0 - s.combat.hs.mp;
    };
    const off = loss(false), on = loss(true);
    assert.ok(on > off * 1.6, `${id}: ${status} のとき ${skillId} が大きく吸う（MP -${off} → -${on}）`);
  }
}
console.log('custom enemies: ok');

// 焦らしの腕前：焦らすほど上手くなる。上手いほど、焦らしが長く、早く濃くなる
{
  const { ENEMIES_BY_ID: EB } = await import('../src/data/enemies.js');
  const { addEdgeXp, edgeLevelOf, edgeMasteryMul, edgeTitleOf } = await import('../src/battle/edgeMastery.js');
  const p0 = {};
  assert.equal(addEdgeXp(p0, 'kitten', 5, B), 0);
  assert.equal(addEdgeXp(p0, 'kitten', 1, B), 1, '経験が貯まると上がる');
  assert.equal(edgeLevelOf(p0, 'kitten'), 1);
  assert.ok(edgeMasteryMul(30, B).sec > 1.5 && edgeMasteryMul(999, B).sec === B.edgeMastery.secMax, '上限つき');
  assert.equal(edgeTitleOf(30, B), '焦らしの達人');
  const edgeWith = (level) => {
    const u = setup([['kitten', 6, 5]]);
    u.combat.p.edgeMastery = { kitten: { level, xp: 0 } };
    u.combat.stage.live = () => true;
    u.combat.startBound(u.enemies[0], EB.kitten.bindSkills[0], true, { answer: 'timeout' });
    u.combat.startEdge();
    const d0 = u.combat.expDensity();
    const xp0 = u.combat.p.edgeMastery.kitten.xp;
    u.combat.bound.edge.t = 0;
    u.combat.updateEdge(0.5);
    return { dur: u.combat.bound.edge.dur, gain: u.combat.expDensity() - d0, practiced: u.combat.p.edgeMastery.kitten.xp > xp0 || u.combat.p.edgeMastery.kitten.level > level };
  };
  const novice = edgeWith(0);
  const master = edgeWith(30);
  assert.ok(master.dur > novice.dur * 1.5, `上手な子は長く焦らす（${novice.dur.toFixed(1)} → ${master.dur.toFixed(1)}秒）`);
  assert.ok(master.gain > novice.gain * 2, `上手な子は早く濃くする（${novice.gain.toFixed(2)} → ${master.gain.toFixed(2)}）`);
  assert.ok(novice.practiced, '焦らすと、経験を積む');
  // 技で濃くする量も、上手な子ほど多い
  const hitGain = (level) => {
    const u = setup([['kitten', 6, 5]]);
    u.combat.p.edgeMastery = { kitten: { level, xp: 0 } };
    return u.combat.densityOnHit('kittenBlowKiss', { fx: 'blowKiss' }, 1, 1, u.enemies[0]);
  };
  assert.ok(hitGain(30) > hitGain(0) * 1.5, '技で濃くする量も増える');
  // まわりの子より下手なら、早く追いつく
  const t = setup([['kitten', 6, 5], ['mikuGirl', 7, 5]]);
  t.combat.p.edgeMastery = { mikuGirl: { level: 10, xp: 0 } };
  assert.ok(t.combat.edgeCatchUpMul('kitten') > 1, '追いつき');
  assert.equal(t.combat.edgeCatchUpMul('mikuGirl'), 1);
}
console.log('edge mastery: ok');

// わるい猫コスプレイヤー：経験値を濃くする専門。必殺技は、一気に煮詰める
{
  const { tasteOf: tasteOfC } = await import('../src/data/expTaste.js');
  const { finisherStyleOf } = await import('../src/data/finisherStyles.js');
  const { SKILL_DEFS: SD } = await import('../src/data/skills.js');
  assert.equal(tasteOfC('cosplayer').id, 'rich', '濃いめ好き');
  assert.equal(finisherStyleOf('cosplayer', SD.wholeBodySnare).key, 'densityBrew', '必殺技は煮詰めの型');
  // その子だけの必殺技：全員に型があり、演出が通しで動く（型ごとに違う fx の並び）
  {
    const { ENEMIES } = await import('../src/data/enemies.js');
    const { FINISHER_MOTIFS, playFinisherHit } = await import('../src/battle/finisherFx.js');
    const seqs = new Set();
    for (const en of ENEMIES) {
      const style = finisherStyleOf(en.id, { attr: en.attr === 'all' ? 'bust' : en.attr });
      assert.ok(FINISHER_MOTIFS[style.motif], `${en.id} の型 ${style.motif}`);
      const out = [];
      const fake = {
        exp: { hero: { tx: 5, ty: 5 } }, fx: (o) => out.push(o.type), emit: () => {},
        theme: () => ({ main: '#ff7ac0', glow: '#ffd6ec' }), body: () => ({ x: 100, y: 100 }), head: () => ({ y: 60 })
      };
      const pl = { e: { tx: 6, ty: 5 }, lureStyle: style };
      for (let i = 0; i < style.hits; i++) playFinisherHit(fake, pl, i, style.hits);
      assert.ok(out.length >= style.hits, `${en.id}：演出が出る`);
      seqs.add(out.join(','));
    }
    assert.ok(seqs.size >= 40, `演出が子ごとに違う（${seqs.size} 通り）`);
    const labels = ENEMIES.map((en) => finisherStyleOf(en.id, { attr: en.attr }).label);
    assert.ok(new Set(labels).size >= ENEMIES.length - 1, '必殺技の名前も子ごと');
  }
  // MP が満タンでも、技で濃くする（ほかの子は濃くしない）
  const fullHit = (race, skillId) => {
    const s = setup([[race, 6, 5]]);
    return s.combat.densityOnHit(skillId, SD[skillId], 1, s.combat.hs.maxMp, s.enemies[0]);
  };
  assert.ok(fullHit('cosplayer', 'toeTeasePoke') > 0, 'MP が満タンでも濃くする');
  assert.equal(fullHit('kitten', 'kittenBlowKiss'), 0, 'ふつうの子は、MP が多いと濃くしない');
  // 必殺技：一気に煮詰めて、経験値をよく吸う。イライラしているとさらに
  const brew = (fret) => {
    const s = setup([['cosplayer', 6, 5]]);
    s.save.currentRun.expDensity = 50;
    if (fret) s.combat.conditions.addStatus('fretful', 3);
    withRandom(0.99, () => s.combat.useSkill(s.enemies[0], 'wholeBodySnare', {}));
    finish(s.combat);
    return s.combat.expDensity();
  };
  const calm = brew(false);
  assert.ok(calm > 50 + 40, `必殺技で一気に煮詰まる（50 → ${calm.toFixed(0)}）`);
  assert.ok(brew(true) > calm, 'イライラしていると、さらに煮詰まる');
}
console.log('cosplayer density specialist: ok');

// 必殺技は、MP が多くても経験値を濃くし、量も多い
{
  const s = setup([['kitten', 6, 5]]);
  const def = { fx: 'kiss', category: 'special' };
  const full = s.combat.hs.maxMp;
  assert.equal(s.combat.densityOnHit('x', def, 1, full, s.enemies[0]), 0, 'ふつうの技は、MP が多いと濃くしない');
  assert.ok(s.combat.densityOnHit('x', def, 1, full, s.enemies[0], { finisher: true }) > 0, '必殺技は、MP が多くても濃くする');
  const low = Math.floor(full * 0.2);
  const normal = s.combat.densityOnHit('x', def, 1, low, s.enemies[0]);
  const fin = s.combat.densityOnHit('x', def, 1, low, s.enemies[0], { finisher: true });
  assert.ok(fin >= normal * B.expDensity.finisherMul, `必殺技は ×finisherMul 以上（${normal.toFixed(1)} → ${fin.toFixed(1)}）`);
  assert.equal(B.battle.mpDrainBase, 140);   // 技で MP が尽きると果てるので、さらに緩やかに
}
console.log('finisher density / gentler mp: ok');

// 擦り付け合いに見とれる：経験値が濃くなり、見とれ癖（永続）が溜まる
{
  const s = setup([['kitten', 8, 5], ['mikuGirl', 9, 5]]);
  const pair = s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  const d0 = s.combat.expDensity();
  for (let i = 0; i < 20; i++) s.combat.bonds.gazeTick(pair, 1, 0.1);
  assert.ok(s.combat.expDensity() > d0, `見とれると濃くなる（MP が半分以上なので、少しだけ。${d0} → ${s.combat.expDensity().toFixed(1)}）`);
  const low = setup([['kitten', 8, 5], ['mikuGirl', 9, 5]]);
  const lp = low.combat.bonds.start(low.enemies[0], low.enemies[1]);
  low.combat.hs.mp = Math.round(low.combat.hs.maxMp * 0.3);
  for (let i = 0; i < 20; i++) low.combat.bonds.gazeTick(lp, 1, 0.1);
  assert.ok(low.combat.expDensity() > (s.combat.expDensity() - d0) * 4, 'MP が少ないと、ずっと濃くなる');
  for (let i = 0; i < 100; i++) s.combat.bonds.gazeTick(pair, 1, 0.1);
  assert.ok(s.combat.rubGazeStage() >= 1, '見とれ癖が刻まれる');
  assert.ok(s.logs.some((l) => l.kind === 'rubGazeHabitUp'));
  const { collectDebuffs } = await import('../src/ui/debuffPanel.js');
  assert.ok(collectDebuffs(s.save.persistent, B).some((x) => x.id === 'rubGaze'), '永続デバフの欄に出る');
  // 見とれ癖が深いほど、よく濃くなる
  const gain = (stage) => {
    const t = setup([['kitten', 8, 5], ['mikuGirl', 9, 5]]);
    t.save.persistent.debuffs.rubGazeHabit = { progress: 0, stage };
    const pr = t.combat.bonds.start(t.enemies[0], t.enemies[1]);
    const before = t.combat.expDensity();
    t.combat.bonds.gazeTick(pr, 1, 0.5);
    return t.combat.expDensity() - before;
  };
  assert.ok(gain(4) > gain(0) * 1.8, '見とれ癖が深いほど、濃くなりやすい');
}
console.log('rub gaze density / habit: ok');

// あきらめる：HP 1 で拘束され、もがけず、思いっきり濃くされる → 焦らし → 絶頂で敗北
{
  const s = setup([['kitten', 9, 5], ['mikuGirl', 5, 9]]);
  s.combat.stage.live = () => true;
  const waves = [];
  s.combat.later = (sec, fn) => waves.push(fn);
  assert.equal(s.combat.giveUpBlocked(), null);
  assert.ok(s.combat.giveUp(), 'あきらめた');
  assert.equal(s.combat.hs.hp, 1, 'HP 1');
  assert.ok(s.combat.bound?.giveUp && s.combat.bound.selfLocked, 'もがけない拘束');
  assert.equal(s.combat.bound.binders.length, 2, '近くの子が寄ってきて、みんなで拘束');
  assert.ok(s.combat.bound.binders.every((b) => Math.max(Math.abs(b.unit.tx - 5), Math.abs(b.unit.ty - 5)) === 1), '隣へ');
  const d0 = s.combat.expDensity();
  for (const fn of waves.splice(0)) fn();
  assert.ok(s.combat.expDensity() > d0 + B.giveUp.densityFlat * B.giveUp.densityWaves, `思いっきり濃くされる（${d0} → ${s.combat.expDensity().toFixed(0)}）`);
  assert.ok(s.combat.giveUpBlocked(), '二度はあきらめられない');
  // MP が尽きる → まず焦らし → 合図 → 搾り取り → 絶頂で HP が尽きて敗北
  s.combat.hs.mp = 0;
  s.combat.checkClimaxStart();
  assert.equal(s.combat.bound.edge?.phase, 'edge', 'まず焦らされる');
  const dEdge = s.combat.expDensity();
  s.combat.bound.edge.t = 0;
  s.combat.updateEdge(0.5);
  assert.ok(s.combat.expDensity() - dEdge > B.expDensity.edgePerSec * 0.5 * 2, '焦らしの間も、とても速く濃くなる');
  s.combat.edgeCue();
  s.combat.hs.mp = 0;
  for (let i = 0; i < 400 && !s.combat.defeated; i++) {
    s.combat.hs.mp = 0;
    s.combat.checkClimaxStart();
    s.combat.updateSqueeze?.(0.1);
    s.combat.climax.update?.(0.1);
  }
  assert.ok(s.combat.defeated, '絶頂で倒れる（敗北）');
}
console.log('give up: ok');

// 組み合わせ技：固有 ＞ まとまり ＞ 汎用。必殺技なみの連撃のあと、連携拘束で「せーの♡」
{
  const { COMBOS, GENERIC_COMBOS, GROUP_COMBOS } = await import('../src/data/comboSkills.js');
  const { ENEMIES: EN, ENEMIES_BY_ID: EB } = await import('../src/data/enemies.js');
  const { STATUSES } = await import('../src/data/conditioning.js');
  // 堕ちた冒険者（npcOnly）は、まだ固有の組み合わせ技が無い（汎用の組み合わせ技を使う）
  for (const e of EN.filter((x) => !x.npcOnly)) assert.ok(COMBOS.some((c) => c.members.includes(e.id)), `${e.id}: 固有の組み合わせ技がない`);
  for (const c of [...COMBOS, ...Object.values(GENERIC_COMBOS), ...Object.values(GROUP_COMBOS)]) {
    for (const m of c.members ?? []) assert.ok(EB[m], `${c.name}: ${m} がいない`);
    if (c.status) assert.ok(STATUSES[c.status.id], `${c.name}: 状態 ${c.status.id}`);
    assert.ok(c.intro.length === 2 && c.texts.length >= 4 && c.chant.length >= 2 && c.finish, c.name);
  }
  assert.equal(new Set(COMBOS.map((c) => c.members.slice().sort().join('|'))).size, COMBOS.length, '同じ二人の固有技は一つ');
  const s = setup([['majo', 6, 5], ['cosplayer', 5, 6]]);
  const k = s.combat.comboOf(s.enemies[0], s.enemies[1]);
  assert.equal(k.kind, 'unique');
  assert.equal(k.a.speciesId, 'cosplayer', '言い手の順に並べ直す');
  assert.equal(setup([['blondeMaid', 6, 5], ['assertiveMaid', 5, 6]]).combat.comboOf(...setup([['blondeMaid', 6, 5], ['assertiveMaid', 5, 6]]).enemies).kind, 'group');
  assert.equal(setup([['kitten', 6, 5], ['velvetBunny', 5, 6]]).combat.comboOf(...setup([['kitten', 6, 5], ['velvetBunny', 5, 6]]).enemies).kind, 'generic');
  // 連撃：MP が満タンでも濃くなり、二人がかりの連携拘束になる
  const mp0 = s.combat.hs.mp;
  const d0 = s.combat.expDensity();
  s.combat.comboAttack(s.enemies[0], s.enemies[1]);
  assert.ok(s.combat.hs.mp < mp0, '吸われる');
  assert.ok(s.combat.expDensity() > d0 + 30, `MP が多くても、たっぷり濃くなる（+${(s.combat.expDensity() - d0).toFixed(0)}）`);
  assert.ok(s.logs.some((l) => l.kind === 'comboFinish'));
  assert.equal(s.combat.bound?.binders.length, 2, '二人がかりで拘束');
  assert.ok(s.combat.bound.combo, '連携拘束');
  // 「せーの♡」：二人そろって吸う
  s.combat.bound.edge = null;
  s.combat.bound.edged = true;
  s.combat.hs.mp = s.combat.hs.maxMp;
  const mp1 = s.combat.hs.mp;
  s.combat.updateComboBind(B.combo.chantFirstSec + 0.01);
  assert.ok(s.combat.hs.mp < mp1, 'せーの♡で吸う');
  assert.equal(s.combat.bound.combo.count, 1);
  // 焦らしの間は、吸わずに煮詰める
  s.combat.bound.edge = { phase: 'edge', t: 0, dur: 99, role: 0, roleT: 0, lineT: 9, taste: { id: 'rich' } };
  const mp2 = s.combat.hs.mp;
  const d2 = s.combat.expDensity();
  s.combat.updateComboBind(B.combo.chantEverySec + 0.01);
  assert.equal(s.combat.hs.mp, mp2, '焦らしの間は吸わない');
  assert.ok(s.combat.expDensity() > d2, '二人で煮詰める');
  // 拘束中に絆の相方が加わると、組み合わせ技になる
  const j = setup([['kitten', 6, 5], ['mikuGirl', 4, 5]]);
  j.enemies[0].bondPartner = j.enemies[1];
  j.enemies[1].bondPartner = j.enemies[0];
  j.combat.startBound(j.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  j.combat.tryUnite(j.enemies[1]);
  assert.ok(j.combat.bound.combo, '加わったら連携拘束');
  assert.ok(j.logs.some((l) => l.kind === 'uniteAttack'));
}
console.log('combo skills: ok');
