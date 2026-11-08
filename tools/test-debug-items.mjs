// レベル上限1000・触れたがりの手袋・アイテムを奪われて使われる・左右の拘束絵の位置
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Combat } from '../src/battle/combat.js';
import { Unit } from '../src/dungeon/unit.js';
import { makeGear } from '../src/battle/economy.js';
import { placementFor } from '../src/ui/boundCharmMath.js';
import { kissKindOf, isKissBind, KISS_SE } from '../src/data/kissSounds.js';

function setup(specs) {
  const hero = new Unit({ id: 1, kind: 'hero', speciesId: 'hero', name: '主人公', tx: 5, ty: 5 });
  const enemies = specs.map(([raceId, tx, ty], i) => new Unit({ id: 2 + i, kind: 'enemy', speciesId: raceId, name: raceId, tx, ty, level: 1, maxHp: 600 }));
  const units = [hero, ...enemies];
  const walk = (x, y) => x >= 0 && y >= 0 && x < 30 && y < 30;
  const exp = {
    hero, units, walk, turnCount: 0, map: { isWalkable: walk, isVisible: () => true },
    unitAt: (x, y) => units.find((u) => u.tx === x && u.ty === y) ?? null, refresh: () => {}, removeUnit: (u) => units.splice(units.indexOf(u), 1), stepToward: () => false
  };
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 20, hpLevel: 20 });
  const combat = new Combat(B, save, exp);
  const logs = [];
  combat.on('log', (kind, params) => logs.push({ kind, ...params }));
  return { combat, save, hero, enemies, logs };
}
const finish = (c) => { for (let i = 0; i < 300 && c.director.busy(); i++) c.director.update(0.1); };
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

// レベルの上限は 1000
{
  assert.equal(B.battle.heroLevelMax, 1000);
  assert.equal(B.debug.heroLevelMax, 1000);
  const s = setup([['kitten', 6, 5]]);
  s.save.currentRun.hero.level = 999;
  s.save.currentRun.hero.exp = 10 ** 9;
  s.combat.killEnemy(s.enemies[0], 0);
  assert.equal(s.save.currentRun.hero.level, 1000, '1000 で止まる');
}

// 触れたがりの手袋：剣でも、攻撃するたびに必ずチャームポイントに触れてしまう
{
  const s = setup([['kitten', 6, 5]]);
  s.save.persistent.equipment.slots.hand = makeGear('clingyGloves');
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

// アイテムを奪われて、その場で使われる
{
  const s = setup([['kitten', 6, 5]]);
  s.save.persistent.consumables.manaVial = 1;
  s.combat.hs.mp = 200;
  s.enemies[0].hp = 100;
  s.enemies[0].showOffCooldown = Infinity;   // 見せつけは、この確認では起こさない
  const res = withRandom(0.0, () => s.combat.enemyDecide(s.enemies[0], { dist: 1, sees: true }));
  finish(s.combat);
  assert.equal(res, null);
  assert.equal(s.save.persistent.consumables.manaVial, 0, '奪われた');
  assert.ok(s.combat.hs.mp < 200, '口移しで MP を吸われた');
  assert.ok(s.enemies[0].hp > 100, '敵が回復した');
  assert.ok(s.logs.some((l) => l.kind === 'itemSnatched'));
  // 同じ敵は、しばらく漁らない
  s.save.persistent.consumables.soothingIncense = 1;
  assert.equal(s.combat.eco.snatchAndUse(s.enemies[0]), null);
  // ほかのアイテムも、それぞれ使われる
  for (const id of ['soothingIncense', 'purifyingDrop', 'lurePerfume', 'charmAmulet']) {
    const t = setup([['mikuGirl', 6, 5]]);
    t.save.persistent.consumables[id] = 1;
    const r = t.combat.eco.snatchAndUse(t.enemies[0]);
    finish(t.combat);
    assert.equal(r?.id, id);
    assert.equal(t.save.persistent.consumables[id], 0);
  }
  // 何も持っていなければ漁られない
  const u = setup([['kitten', 6, 5]]);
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
  assert.equal(s.combat.hs.maxMp, mp - 20);
  assert.ok(s.logs.some((l) => l.kind === 'baseUpgradeDrained'));
  s.save.persistent.baseUpgrades = {};
  assert.equal(s.combat.eco.drainBaseUpgrade(s.enemies[0]), null, '何も無ければ吸われない');
}

// 拘束技以外で MP が 0 になると、その子に拘束される
{
  const s = setup([['kitten', 6, 5]]);
  s.combat.hs.mp = 1;
  withRandom(0.99, () => s.combat.useSkill(s.enemies[0], 'kittenTouch', {}));
  finish(s.combat);
  assert.equal(s.combat.hs.mp, 0);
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
  // 贈り物を着けていると、もっと重い
  const u = setup([['kitten', 6, 5]]);
  u.save.persistent.equipment.slots.mouth = { kind: 'gift', id: 'gift:kitten:mouth', slot: 'mouth', raceId: 'kitten', name: 'x', level: 2 };
  u.combat.startBound(u.enemies[0], 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  u.combat.selfPress.update(0.1, true);
  assert.ok(u.combat.selfPress.drainMulFor(u.enemies[0]) > plain, '贈り物で吸われる量がさらに増える');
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
  assert.equal(p.equipment.slots.mouth?.kind, 'gift');
  applyDreamToRun(p, run);
  assert.equal(run.gold, B.dream.againGold);
  applyDream(p, B, 'kitten', 'refuse');
  assert.equal(p.dreamEnemyLevels.kitten, B.dream.refuseEnemyLevel, '次にダンジョンに入ったとき、その子だけ強い');
}


// 冒険の終わり：主人公のレベル・所持金は引き継ぎ、敵の種族レベルは戻る（吸った累計などは残る）
{
  const { resetRun } = await import('../src/core/storage.js');
  const { enemyLevel } = await import('../src/battle/enemyStats.js');
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 12, exp: 7, maxHp: 210, maxMp: 388, hp: 3, mp: 0 });
  save.currentRun.gold = 345;
  save.persistent.enemyLevels = { kitten: 9 };
  save.persistent.drainedBy = { kitten: 500 };
  assert.equal(enemyLevel('kitten', 1, save.persistent, B), 1 + 9);
  resetRun(save);
  assert.equal(save.currentRun.hero.level, 12);
  assert.equal(save.currentRun.hero.maxMp, 388);
  assert.equal(save.currentRun.hero.hp, 210, 'HP は満タンで始まる');
  assert.equal(save.currentRun.gold, 345);
  assert.deepEqual(save.persistent.enemyLevels, {});
  assert.equal(enemyLevel('kitten', 1, save.persistent, B), 1, '敵は Lv1 に戻る');
  assert.equal(save.persistent.drainedBy.kitten, 500, '吸った累計は残る');
}

// こすり合わせで、主人公の弱点を教え合う
{
  const s = setup([['kitten', 9, 5], ['mikuGirl', 10, 5]]);
  s.save.persistent.resistances.hip = -30;
  const pair = s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  s.combat.bonds.shareWeakness(pair);
  finish(s.combat);
  assert.equal(s.save.persistent.enemyMemory.kitten.weakShared.hip, 1);
  assert.equal(s.save.persistent.enemyMemory.mikuGirl.weakShared.hip, 1);
  const { weakShareMulFor } = await import('../src/battle/enemyMemory.js');
  assert.ok(weakShareMulFor(s.save.persistent, 'kitten', 'hip', B) > 1);
  assert.equal(weakShareMulFor(s.save.persistent, 'kitten', 'mouth', B), 1);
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

// 敵はダンジョンに入るたびに Lv1 から。格の強さは HP
{
  const { enemyLevel, enemyMaxHp } = await import('../src/battle/enemyStats.js');
  const p = createDefaultSave().persistent;
  assert.equal(enemyLevel('pinkSuccubus', 3, p, B), 1);
  assert.ok(enemyMaxHp(1, B, 'elite', 1) > enemyMaxHp(1, B, 'basic', 1));
  assert.ok(enemyMaxHp(1, B, 'basic', 3) > enemyMaxHp(1, B, 'basic', 1));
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
  // 口：断れない
  const m = bindTwo('kitten', 'kittenKissHold', 'mikuGirl', 'mikuBegKiss');
  m.combat.bound.request = { unit: m.enemies[0], line: 'x', age: 0, timeoutSec: 9 };
  const answers = [];
  m.combat.on('bindRequestEnd', (e) => answers.push(e.answer));
  m.combat.answerBindRequest('refuse');
  assert.equal(answers[0], 'accept', '唇をふさがれて断れない');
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

// 吸われる経験値は基礎値から（主人公のレベルに比例しない）
{
  const lo = setup([['kitten', 6, 5]]);
  const hi = setup([['kitten', 6, 5]]);
  Object.assign(lo.combat.hs, { level: 3, exp: 50 });
  Object.assign(hi.combat.hs, { level: 30, exp: 50 });
  const a = lo.combat.drainHeroExp(0.2).lost;
  const b = hi.combat.drainHeroExp(0.2).lost;
  assert.equal(a, Math.round(B.battle.expDrainBase * 0.2));
  assert.equal(a, b, 'レベルが違っても、同じ量');
}

console.log('debug items / gloves / snatch / gaze / touch / kiss / rp drain / mp0 capture / drainedBy / selfPress / dream / run carry / weak share: all checks passed');
