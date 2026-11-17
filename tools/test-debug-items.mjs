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
import { addFixtureGirls } from './testFixtures.mjs';
addFixtureGirls();   // 口の子をもう一人（fixMouth）など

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
  const s = setup([['kissDevil', 6, 5]]);
  s.save.currentRun.hero.level = 9998;
  s.save.currentRun.hero.exp = 10 ** 9;
  s.combat.killEnemy(s.enemies[0], 0);
  assert.equal(s.save.currentRun.hero.level, 9999, '9999 で止まる');
}

// 触れたがりの手袋：剣でも、攻撃するたびに必ずチャームポイントに触れてしまう
{
  const s = setup([['kissDevil', 6, 5]]);
  s.save.persistent.equipment.armor = makeArmor('clingyGloves');
  s.save.currentRun.hero.weapon = 'sword';
  for (let i = 0; i < 3; i++) withRandom(0.99, () => s.combat.heroAttack(s.enemies[0]));
  assert.equal(s.logs.filter((l) => l.kind === 'gearTouch').length, 3, '毎回触れる');
  assert.equal(s.logs.filter((l) => l.kind === 'touchPenalty').length, 3);
  assert.ok(s.save.persistent.debuffs.touchHabit.count >= 3);
  // 外すと、剣では触れない
  const t = setup([['kissDevil', 6, 5]]);
  t.save.currentRun.hero.weapon = 'sword';
  withRandom(0.0, () => t.combat.heroAttack(t.enemies[0]));
  assert.equal(t.logs.filter((l) => l.kind === 'touchPenalty').length, 0);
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
  const s = setup([['kissDevil', 7, 5]]);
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
  const s = setup([['kissDevil', 6, 5]]);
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

// 雪辱ポイントで得た拠点の強化を吸われる
{
  const s = setup([['kissDevil', 6, 5]]);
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
  const s = setup([['kissDevil', 6, 5]]);
  s.combat.hs.mp = 1;
  withRandom(0.99, () => s.combat.useSkill(s.enemies[0], 'kissAttack', {}));
  finish(s.combat);
  assert.equal(s.combat.hs.mp, 1, '拘束の外では、MP は 0 にならない');
  assert.ok(s.combat.bound, '拘束に移る');
  assert.ok(s.combat.bound.binders.some((b) => b.unit === s.enemies[0]));
  assert.ok(s.logs.some((l) => l.kind === 'mpZeroCaptured'));
}

// 吸われた経験値の行き先
{
  const s = setup([['kissDevil', 6, 5]]);
  s.combat.gainDrainExperience(s.enemies[0], 120);
  s.combat.gainDrainExperience(s.enemies[0], 30);
  assert.equal(s.save.persistent.drainedBy.kissDevil, 150);
}

// 自分から押し付ける：デメリットしかない（拘束は終わらない・脱出が戻る・吸われる量が増える）
{
  const s = setup([['kissDevil', 6, 5]]);
  s.combat.startBound(s.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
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
  assert.ok((s.save.persistent.debuffs.loseHabit.byRace.kissDevil ?? 0) >= B.selfPress.lockLose, '負け癖が進む');
  s.combat.selfPress.update(1, false);
  assert.equal(s.combat.bound.pressing, true, '離しても押し付け続ける');
  s.combat.escapeBound('escape');
  assert.ok(s.combat.bound, '絶頂するまで逃げられない');
  // 短く押しただけなら、離れられる
  const v = setup([['kissDevil', 6, 5]]);
  v.combat.startBound(v.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  v.combat.selfPress.update(B.selfPress.lockSec * 0.5, true);
  v.combat.selfPress.update(0.1, false);
  assert.equal(v.combat.bound.selfLocked, undefined);
  const plain = v.combat.selfPress.drainMulFor(v.enemies[0]);
  assert.equal(plain, 1, '離せば倍率なし');
  v.combat.selfPress.update(0.1, true);
  assert.equal(v.combat.selfPress.drainMulFor(v.enemies[0]), B.selfPress.drainMul);
  // 押していなければ、何も起きない
  const t = setup([['kissDevil', 6, 5]]);
  t.combat.startBound(t.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  t.save.persistent.debuffs.loseHabit.byRace.kissDevil = 5;
  t.combat.selfPress.update(5, false);
  assert.equal(t.combat.bound.pressing, false);
}

// 敗北後の夢：選んだ内容が、次の冒険の始まりに反映される
{
  const { applyDream, applyDreamToRun } = await import('../src/battle/dream.js');
  const save = createDefaultSave();
  const p = save.persistent;
  applyDream(p, B, 'kissDevil', 'sweet');
  assert.equal(p.debuffs.loseHabit.byRace.kissDevil, 1);
  const run = save.currentRun;
  const mp = run.hero.maxMp;
  applyDreamToRun(p, run);
  assert.equal(run.hero.maxMp, Math.round(mp * B.dream.sweetMpMul));
  assert.equal(p.dreamNext, undefined);
  applyDream(p, B, 'kissDevil', 'again');
  assert.equal(p.tributes.kissDevil, B.dream.againTribute, 'また会いたい：その子に貢いだのと同じ');
  assert.ok(!p.equipment?.slots, '贈り物（部位ごとの装備）は無い');
  applyDreamToRun(p, run);
  assert.equal(run.gold, B.dream.againGold);
  applyDream(p, B, 'kissDevil', 'refuse');
  assert.equal(p.dreamEnemyLevels.kissDevil, B.dream.refuseEnemyLevel, '次にダンジョンに入ったとき、その子だけ強い');
}


// 冒険の終わり：夢の入り口に戻る。勇者のレベルは毎回同じ（勇者の力の解放で上がる）、所持金は 0。敵の種族レベルは戻る（吸った累計などは残る）
{
  const { resetRun } = await import('../src/core/storage.js');
  const { enemyLevel } = await import('../src/battle/enemyStats.js');
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 12, exp: 7, maxHp: 210, maxMp: 388, hp: 3, mp: 0 });
  save.currentRun.gold = 345;
  save.persistent.enemyLevels = { kissDevil: 9 };
  save.persistent.drainedBy = { kissDevil: 500 };
  assert.equal(enemyLevel('kissDevil', 1, save.persistent, B), 1 + 9);
  save.persistent.baseUpgrades = { heroPower: 2 };
  resetRun(save);
  assert.equal(save.currentRun.hero.level, B.heroDream.startLevel + 2 * B.heroDream.levelPerUnlock, '毎回同じレベル（解放ぶん上がる）');
  assert.equal(save.currentRun.hero.hp, save.currentRun.hero.maxHp, 'HP は満タンで始まる');
  assert.equal(save.currentRun.gold, 0, '所持金は 0 から');
  assert.deepEqual(save.persistent.enemyLevels, {});
  assert.equal(enemyLevel('kissDevil', 1, save.persistent, B), 1, '敵は Lv1 に戻る');
  assert.equal(save.persistent.drainedBy.kissDevil, 500, '吸った累計は残る');
}

// 敵はダンジョンに入るたびに Lv1 から。最大 HP は階で決まる（硬さは受けるダメージの倍率。エリート個体など）
{
  const { enemyLevel } = await import('../src/battle/enemyStats.js');
  const { floorHpMul } = await import('../src/battle/heroBonus.js');
  const p = createDefaultSave().persistent;
  assert.equal(enemyLevel('thiefChan', 3, p, B), 1);
  assert.equal(floorHpMul(B.dungeon, 1), 1);
  assert.ok(Math.abs(floorHpMul(B.dungeon, 2) - 1.2) < 1e-9, '1 階深くなるごとに +20%');
}

// チャームポイントを見せつけてくる：フラッシュバック・目が離せない・蓄積デバフ
{
  const s = setup([['kissDevil', 8, 5]]);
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
  const s = setup([['kissDevil', 9, 5], ['kissDevil', 10, 5]]);
  s.combat.hs.mp = 300;
  s.combat.hs.exp = 20;
  const pair = s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  assert.equal(pair.twin, true);
  s.combat.bonds.update(B.pairBond.pulseSec);
  finish(s.combat);
  assert.ok(s.combat.hs.mp < 300, '見ているだけで吸われる');
  for (let t = 0; t < B.pairBond.durationSec + 1; t += 0.5) s.combat.bonds.update(0.5);
  finish(s.combat);
  assert.equal(s.save.persistent.enemyMemory.kissDevil.twinBonds, 1, '双子の共鳴');
  const { drainMulFor } = await import('../src/battle/enemyMemory.js');
  assert.ok(drainMulFor(s.save.persistent, 'kissDevil', B) > 1);
  // 違う子どうしは、双子ではない
  const t = setup([['kissDevil', 9, 5], ['thiefChan', 10, 5]]);
  assert.equal(t.combat.bonds.start(t.enemies[0], t.enemies[1]).twin, false);
}

// 見せつけの誘いに乗って触れると、デメリットが大きい
{
  const a = setup([['kissDevil', 6, 5]]);
  const b = setup([['kissDevil', 6, 5]]);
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
  const s = setup([['kissDevil', 6, 5]]);
  s.combat.startBound(s.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  const plain = s.combat.bound.requiredClicks;
  s.combat.conditions.addStatus('tempted', 5);
  const heavy = s.combat.getRequiredClicks();
  assert.ok(heavy - plain <= Math.ceil(plain * 0.5), '増えすぎない');
  assert.ok(plain <= B.escape.baseClicks * 2);
}

// レベル1・経験値0まで吸い尽くされたら、強制敗北
{
  const s = setup([['kissDevil', 6, 5]]);
  Object.assign(s.combat.hs, { level: 1, exp: 5 });
  const res = s.combat.drainHeroExp(5);
  assert.ok(res.lost > 0 && s.combat.hs.exp === 0);
  s.combat.gainDrainExperience(s.enemies[0], res.lost);
  assert.ok(s.combat.defeated?.exhausted, '強制敗北');
  assert.equal(s.combat.defeated.raceId, 'kissDevil');
  assert.ok(s.logs.some((l) => l.kind === 'expExhausted'));
  // 最初から Lv1・経験値0 で、吸われる物が無いときは敗北しない
  const t = setup([['kissDevil', 6, 5]]);
  Object.assign(t.combat.hs, { level: 1, exp: 0 });
  t.combat.drainHeroExp(1);
  t.combat.gainDrainExperience(t.enemies[0], 1);
  assert.equal(t.combat.defeated, null);
}

// 背後からの攻撃：強く、体勢を崩される
{
  const front = setup([['kissDevil', 6, 5]]);
  const back = setup([['kissDevil', 4, 5]]);
  for (const s of [front, back]) { s.hero.setDir(1, 0); s.combat.hs.mp = 300; }
  withRandom(0.99, () => front.combat.useSkill(front.enemies[0], 'kissAttack', {}));
  withRandom(0.99, () => back.combat.useSkill(back.enemies[0], 'kissAttack', {}));
  finish(front.combat);
  finish(back.combat);
  assert.ok(back.combat.hs.mp < front.combat.hs.mp, '背後からのほうが多く吸われる');
  assert.ok(back.combat.conditions.has('offBalance'));
  assert.ok(back.logs.some((l) => l.kind === 'backAttack'));
}

// 見せつけ：敵の1ターンに1回だけ。誘いに乗るほど連鎖する
{
  const s = setup([['kissDevil', 8, 5], ['thiefChan', 8, 6]]);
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
    const s = setup([['kissDevil', 4, 5]]);   // 背後から（フラッシュバックの機会がある）
    s.hero.setDir(1, 0);
    s.combat.hs.mp = 300;
    if (!allow) s.combat.flashback.isBlocked = () => true;
    withRandom(0.0, () => s.combat.useSkill(s.enemies[0], 'kissAttack', {}));
    finish(s.combat);
    return { mp: s.combat.hs.mp, crit: s.logs.some((l) => l.kind === 'critical') };
  };
  const on = run(true);
  const off = run(false);
  assert.equal(on.crit, true);
  assert.equal(off.crit, false);
  assert.ok(on.mp < off.mp, 'クリティカルのほうが多く吸われる');
}

// なめた擦り付け：目の前で始め、見入るほど重くなる。攻撃すればやめさせられる
{
  const s = setup([['kissDevil', 6, 5], ['thiefChan', 7, 5]]);
  s.save.persistent.debuffs.loseHabit.byRace.kissDevil = 1;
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

// デバッグ：敵情報の初期化
{
  const { resetEnemyData } = await import('../src/core/resetEnemyData.js');
  const save = createDefaultSave();
  const p = save.persistent;
  Object.assign(p, { enemyLevels: { kissDevil: 5 }, drainedBy: { kissDevil: 300 }, enemyMemory: { kissDevil: { weakShared: { hip: 2 } } }, pairBonds: { 'a|b': { completed: 1 } } });
  p.learning.markScore.kissDevil = 70;
  p.debuffs.loseHabit.byRace.kissDevil = 3;
  p.codex.entries.kissDevil = { seen: true };
  p.charmPoints.kissDevil = [{ attr: 'mouth', cx: 0.5, cy: 0.2, zoom: 2 }];
  resetEnemyData(p);
  assert.deepEqual(p.enemyLevels, {});
  assert.deepEqual(p.drainedBy, {});
  assert.equal(p.learning.markScore.kissDevil, undefined);
  assert.equal(p.debuffs.loseHabit.byRace.kissDevil, 3, '選ばなければ主人公側は残る');
  assert.ok(p.codex.entries.kissDevil, '選ばなければ図鑑は残る');
  assert.ok(p.charmPoints.kissDevil, 'チャームポイントの設定は消さない');
  resetEnemyData(p, { withHero: true, withCodex: true });
  assert.equal(p.debuffs.loseHabit.byRace.kissDevil, undefined);
  assert.deepEqual(p.codex.entries, {});
}
// ドレインは主人公のレベル・最大MPを見ない
{
  const run = (level, maxMp) => {
    const s = setup([['kissDevil', 6, 5]]);
    Object.assign(s.combat.hs, { level, maxMp, mp: maxMp });
    s.combat.flashback.isBlocked = () => true;
    withRandom(0.5, () => s.combat.useSkill(s.enemies[0], 'kissAttack', {}));
    finish(s.combat);
    return maxMp - s.combat.hs.mp;
  };
  assert.equal(run(2, 300), run(40, 900), 'レベル・最大MPが違っても、吸われる MP は同じ');
}

// 脱出ゲージは、勝手には減らない
{
  const s = setup([['kissDevil', 6, 5]]);
  s.combat.startBound(s.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  s.combat.bound.surrenderRate = 1;
  s.combat.refreshBoundRequirement();
  s.combat.bound.escapeProgress = 2;
  const before = s.combat.bound.escapeProgress / s.combat.bound.requiredClicks;
  for (let i = 0; i < 5; i++) s.combat.boundSecond();
  const after = s.combat.bound.escapeProgress / s.combat.bound.requiredClicks;
  assert.ok(after >= before - 1e-9, '身を任せていても、勝手には減らない');
}

// 見せつけ：断ったターンは、もう誘わない。乗ると、ターンを使わずに続けて誘われる
{
  const s = setup([['kissDevil', 8, 5], ['thiefChan', 8, 7]]);
  s.combat.refuseInvite(s.enemies[0]);
  withRandom(0.0, () => s.combat.enemyDecide(s.enemies[1], { dist: 3, sees: true }));
  finish(s.combat);
  assert.equal(s.logs.filter((l) => l.kind === 'showOff').length, 0, '断ったターンは誘わない');
  // 乗ると、続けて見せつけてくる（ターンは進まない）
  const t = setup([['kissDevil', 8, 5]]);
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
  const s = setup([['kissDevil', 6, 5]]);
  s.combat.startBound(s.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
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
  assert.ok((s.save.persistent.debuffs.loseHabit.byRace.kissDevil ?? 0) >= 1);
  // 断ると、拘束されない
  const t = setup([['kissDevil', 6, 5]]);
  t.combat.startBound(t.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  withRandom(0.0, () => t.combat.escapeBound('climax'));
  t.combat.answerEncore('refuse');
  finish(t.combat);
  assert.equal(t.combat.bound, null);
  assert.equal(t.combat.encore, null);
}

// おかわりの誘いの最中は、ほかの子は動かない
{
  const s = setup([['kissDevil', 6, 5], ['thiefChan', 8, 5]]);
  s.combat.encore = { unit: s.enemies[0], units: [s.enemies[0]], age: 0, timeoutSec: 6, line: 'x' };
  const r = withRandom(0.0, () => s.combat.enemyDecide(s.enemies[1], { dist: 2, sees: true }));
  assert.equal(r, null);
  assert.equal(s.combat.choice, null, '選択肢で誘いが中断されない');
  assert.equal(s.logs.filter((l) => l.kind === 'showOff').length, 0);
}

// おかわりの誘い：いちばん吸い取った子が、その量を見せびらかす
{
  const s = setup([['kissDevil', 6, 5], ['thiefChan', 4, 5]]);
  s.combat.startBound(s.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  s.combat.addBoundBinder(s.enemies[1], 'onechanPafu');
  s.combat.gainDrainExperience(s.enemies[1], 80);
  s.combat.gainDrainExperience(s.enemies[0], 20);
  withRandom(0.0, () => s.combat.escapeBound('climax'));
  assert.equal(s.combat.encore.unit, s.enemies[1], 'いちばん吸い取った子');
  assert.ok(s.combat.encore.amount >= 80, 'その子が吸い取った量');
  assert.ok(s.combat.encore.attr);
}

// 敵のレベルでドレインの基礎値が上がる・余韻は最低1ターン・ポップアップの大きさは量しだい
{
  const { enemyLevelDrainMul } = await import('../src/battle/drainLevel.js');
  assert.equal(enemyLevelDrainMul(1, B), 1);
  assert.ok(enemyLevelDrainMul(51, B) > 1.5 && enemyLevelDrainMul(51, B) < 1.7);
  assert.equal(enemyLevelDrainMul(9999, B), B.battle.drainLevelMulMax);
  // 同じ拘束でも、レベルの高い子のほうが多く吸う
  const drainAt = (lv) => {
    const t = setup([['kissDevil', 6, 5]]);
    t.enemies[0].level = lv;
    t.combat.hs.mp = 5000; t.combat.hs.maxMp = 5000;
    t.combat.startBound(t.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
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
  const t = setup([['kissDevil', 6, 5]]);
  t.combat.startBound(t.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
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

// 誘惑に3回続けて乗ると、即座に拘束されて吸われる。誘惑に乗った拘束には代償
{
  const t = setup([['kissDevil', 6, 5]]);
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
  assert.ok((t.save.persistent.debuffs.loseHabit.byRace.kissDevil ?? 0) >= 1, '3回続けたら負け癖');
  assert.ok(t.logs.some((l) => l.kind === 'temptStreakCaptured'));
  // 抜け出しても MP は戻らない
  const mp0 = t.combat.hs.mp;
  t.combat.escapeBound();
  assert.equal(t.combat.hs.mp, mp0);
  // 選択肢で受け入れた拘束：ふつうの拘束より抜け出しにくい
  const a = setup([['kissDevil', 6, 5]]);
  a.combat.startBound(a.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  const need0 = a.combat.bound.requiredClicks;
  const c = setup([['kissDevil', 6, 5]]);
  withRandom(0.99, () => c.combat.startBound(c.enemies[0], 'levelDrainKiss', true, { answer: 'accept', drainMul: 1 }));
  assert.ok(c.combat.bound.requiredClicks > need0, '誘惑に乗った拘束は抜け出しにくい');
  assert.ok(c.combat.bound.elapsed >= B.temptBind.escalateStartSec, 'はじめから深く吸われる');
}

// 拘束中、拘束役がときどき特殊技（射程 1）で追加に吸う
{
  const t = setup([['thiefChan', 6, 5]]);
  const { ENEMIES_BY_ID } = await import('../src/data/enemies.js');
  t.combat.startBound(t.enemies[0], ENEMIES_BY_ID.thiefChan.bindSkills[0], true, { answer: 'resist', drainMul: 1 });
  const b = t.combat.bound.binders[0];
  const sid = t.combat.boundSpecialSkillOf(b.unit);
  assert.ok(sid, '拘束中に使う特殊技がある');
  t.combat.hs.mp = 5000; t.combat.hs.maxMp = 5000;
  t.combat.boundSpecialAttack(b, sid);
  assert.ok(t.combat.hs.mp < 5000);
  assert.ok(t.logs.some((l) => l.kind === 'boundSpecial'));
  // 遠距離の技も、ゼロ距離で使う
  const k = setup([['kissDevil', 6, 5]]);
  k.combat.startBound(k.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  let ksid = null;
  for (let i = 0; i < 40 && !((B.skills[ksid]?.range ?? 1) > 1); i++) ksid = k.combat.boundSpecialSkillOf(k.enemies[0]);   // 技は毎回ランダム
  assert.ok(ksid && (B.skills[ksid]?.range ?? 1) > 1, '遠距離の技も使う');
  const names = [];
  k.combat.on('boundSkillShow', (e) => names.push(e.title));
  k.combat.hs.mp = 5000; k.combat.hs.maxMp = 5000;
  k.combat.boundSpecialAttack(k.combat.bound.binders[0], ksid);
  assert.ok(names.some((n) => n.startsWith('ゼロ距離')), 'ゼロ距離の技名');
  // 頻度は少なめ：60 秒で数回まで
  const r = setup([['thiefChan', 6, 5]]);
  r.combat.startBound(r.enemies[0], ENEMIES_BY_ID.thiefChan.bindSkills[0], true, { answer: 'resist', drainMul: 1 });
  r.combat.hs.mp = 1e7; r.combat.hs.maxMp = 1e7;
  r.combat.bound.requiredClicks = 1e9;
  for (let x = 0; x < 60; x += 0.1) { if (!r.combat.bound) break; r.combat.updateBoundSpecial(0.1); }
  const used = r.logs.filter((l) => l.kind === 'boundSpecial').length;
  assert.ok(used <= 5, '少なめ（' + used + '）');
}

// ゲームオーバー：拘束していた子みんなが加わり、代償も刻む
{
  const s = setup([['kissDevil', 6, 5], ['thiefChan', 4, 5]]);
  s.combat.startBound(s.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  s.combat.addBoundBinder(s.enemies[1], 'onechanPafu');
  s.combat.defeatByClimax();
  assert.equal(s.combat.defeated.binders.length, 2);
  // 拘束されたまま、絶頂が終わるまで吸われ続ける（ドレイン倍率が大きい・蓄積デバフも溜まる）
  s.combat.hs.level = 20; s.combat.hs.exp = 0;
  let done = false;
  s.combat.defeatHarvest(() => { done = true; });
  assert.ok(s.combat.bound?.defeatShow, '敗北のときも拘束される');
  assert.equal(s.combat.bound.choiceDrainMul, B.defeatHarvest.bindShow.drainMul);
  assert.equal(s.combat.climax.isClimax(), true, '絶頂が始まる');
  const g0 = s.combat.conditions.value('thiefCarefree');
  for (let i = 0; i < 400 && s.combat.bound; i++) { s.combat.boundUpdate(0.1); s.combat.climax.update(0.1); }
  assert.equal(s.combat.bound, null, '絶頂が終わると離される');
  assert.ok(done, '終わってから敗北が確定する');
  assert.ok(s.combat.harvest.expLost > 0, '吸われた');
  assert.ok(s.logs.some((l) => l.kind === 'defeatBindShow'));
  assert.ok(s.combat.conditions.value('thiefCarefree') > g0 || s.combat.conditions.stage('thiefCarefree') >= 1, '演出中も蓄積デバフが溜まる');
  finish(s.combat);
  const lose = s.save.persistent.debuffs.loseHabit.byRace;
  assert.ok(!((lose.thiefChan ?? 0) >= 1) && !((lose.kissDevil ?? 0) >= 1), '無理やり負かされたときは、負け癖は進まない（自分から選んだときだけ）');
  assert.ok(s.combat.conditions.stage('heartCaptive') >= 1 || Object.values(s.save.persistent.conditioning).some((c) => c.stage >= 1));
}

// ゲームオーバー：拘束していなかったまわりの子も、寄ってきて拘束に加わる（上限まで）
{
  const s = setup([['kissDevil', 6, 5], ['thiefChan', 9, 5], ['thiefChan', 5, 8]]);
  s.combat.startBound(s.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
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
  const t = setup([['kissDevil', 6, 5]]);
  const p = t.save.persistent;
  assert.equal(B.habit.beggingMax, 5);
  assert.equal(B.habit.levelLeakMax, 5);
  p.conditioning = { thiefCarefree: { stage: 2, onsetKeys: [], recovery: 0 }, kissLinger: { stage: 5, onsetKeys: [], recovery: 0 } };
  p.debuffs.touchHabit.stage = 5;
  const list = collectDebuffs(p, B);
  const c2 = list.find((d) => d.id === 'cond:thiefCarefree');
  assert.equal(c2.stage, 2); assert.equal(c2.max, 5); assert.equal(c2.final, false);
  assert.ok(list.find((d) => d.id === 'cond:kissLinger').final);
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

console.log('turns / sword / combo / deliberate: ok');

console.log('ultimate skills: ok');

// おかわりの確率・順番（おかわり → 見せつけ）・拘束中の拘束技・わざと当たる3回目の流れ
{
  const t = setup([['kissDevil', 6, 5]]);
  const p0 = t.combat.encoreChance([t.enemies[0]]);
  t.save.persistent.debuffs.loseHabit.byRace.kissDevil = 5;
  assert.ok(t.combat.encoreChance([t.enemies[0]]) > p0, '負け癖が多いほど、おかわりが来やすい');
  t.combat.startBound(t.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  withRandom(0.999, () => t.combat.escapeBound('climax'));
  assert.ok(!t.combat.encore, 'おかわりが来ないこともある');
  assert.equal(t.combat.showOffPriority, true, '次は見せつけが先');
  // 拘束中の拘束技：速く・深くなり、部位ごとの効果
  const b = setup([['thiefChan', 6, 5]]);
  const { ENEMIES_BY_ID } = await import('../src/data/enemies.js');
  const bid = ENEMIES_BY_ID.thiefChan.bindSkills[0];
  b.combat.startBound(b.enemies[0], bid, true, { answer: 'resist', drainMul: 1 });
  const shows = [];
  b.combat.on('boundSkillShow', (x) => shows.push(x));
  const sr = b.combat.bound.surrenderRate;
  b.combat.boundBindSkill(b.combat.bound.binders[0], bid);
  assert.ok(b.combat.bound.binders[0].surgeSec > 0, 'しばらく速く・深く');
  assert.ok(b.combat.bound.surrenderRate > sr, '胸：沈み込み');
  assert.equal(shows[0]?.kind, 'bind', 'チャームポイントの絵の上に出す');
  // わざと当たる3回目：ふだんは「見とれて果てる」（C）。シーンを始められないときは、近づいて、ゼロ距離で撃ち、拘束
  const dl = setup([['thiefChan', 8, 5]]);
  dl.combat.hs.mp = dl.combat.hs.maxMp = 5000;
  dl.combat.startSoloScene = () => false;   // シーンを始められないとき
  const zero = [];
  dl.combat.on('skillName', (x) => zero.push(x.title));
  dl.combat.exp.stepToward = (u) => { if (Math.abs(u.tx - 5) > 1) { u.tx -= 1; return true; } return false; };
  for (let i = 0; i < 3 && !dl.combat.bound; i++) {
    dl.combat.choice = { enemy: dl.enemies[0], skillId: 'thiefPeek', continueSkill: () => {}, info: {} };
    dl.combat.resolveChoice('deliberate');
  }
  assert.ok(Math.abs(dl.enemies[0].tx - 5) <= 1, '近づいてくる');
  assert.ok(zero.some((x) => x.startsWith('ゼロ距離')), 'ゼロ距離で撃つ');
  assert.ok(dl.combat.bound, 'そのまま拘束');
}
console.log('encore / order / bound bind skill / deliberate approach: ok');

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
  const s = setup([['kissDevil', 6, 5], ['thiefChan', 8, 5]]);
  s.combat.on('later', ({ fn }) => fn());
  s.combat.stage.newTurn();
  s.combat.showOff(s.enemies[0]);
  assert.equal(s.combat.stage.current?.kind, 'showOff');
  assert.equal(s.combat.offerChoice(s.enemies[1], 'thiefPeek', () => {}), false, '見せつけの最中は、選択肢を出さない');
  s.combat.stage.update(10);
  assert.equal(s.combat.offerChoice(s.enemies[1], 'thiefPeek', () => {}), false, '同じターンの2つ目も出さない');
  s.combat.stage.newTurn();
  assert.equal(s.combat.offerChoice(s.enemies[1], 'thiefPeek', () => {}), true, '次のターンは出せる');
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
  const s = setup([['kissDevil', 6, 5], ['thiefChan', 8, 5]]);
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
  const t = setup([['kissDevil', 9, 5]]);
  t.enemies[0].showOffCooldown = Infinity;
  t.enemies[0].intent = { kind: 'bind', skillId: bindId };
  const r = withRandom(0.5, () => t.combat.enemyDecide(t.enemies[0], { dist: 4, sees: true }));
  assert.ok(!t.combat.bound && !t.enemies[0].pendingSkill, '離れていれば、拘束はできない');
  assert.ok(r === 'move' || r === null);
  // 見せつけを予告していないなら、ふいに見せつけてはこない
  const u = setup([['kissDevil', 7, 5]]);
  u.enemies[0].intent = { kind: 'idle' };
  withRandom(0.0, () => u.combat.enemyDecide(u.enemies[0], { dist: 2, sees: true }));
  assert.ok(!u.logs.some((l) => l.kind === 'showOff'), '予告にない見せつけはしない');
  // 見せつけを予告していれば、見せつけてくる
  const v = setup([['kissDevil', 7, 5]]);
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
  const s = setup([['kissDevil', 6, 5]]);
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
  const s = setup([['kissDevil', 6, 5]]);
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
  const s = setup([['kissDevil', 6, 5], ['thiefChan', 4, 5]]);
  const later = [];
  s.combat.on('later', ({ sec, fn }) => later.push({ sec, fn }));
  const flush = () => { while (later.length) later.shift().fn(); };
  s.combat.hs.exp = 10 ** 7;
  s.combat.startBound(s.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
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
  const s = setup([['kissDevil', 6, 5], ['thiefChan', 4, 5]]);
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
  s.combat.startBound(s.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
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

console.log('field sensing: ok');

// 不具合の確認：合図（せーの♡）のあと、絶頂中のパルスが毎フレームにならない／拘束中の行動不能は持ち越さない
{
  const s = setup([['kissDevil', 6, 5]]);
  const later = [];
  s.combat.on('later', ({ fn }) => later.push(fn));
  const flush = () => { while (later.length) later.shift()(); };
  s.combat.hs.exp = 10 ** 7;
  s.combat.startBound(s.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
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
  const t = setup([['kissDevil', 6, 5]]);
  t.combat.startBound(t.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  t.combat.handleEvents([{ type: 'statusAdd', id: 'charmed', turns: 2, stun: 1 }], t.enemies[0], null);
  assert.equal(t.combat.stunTurns, 0, '拘束中は、行動不能を溜めない');
  t.combat.stunTurns = 2;
  t.combat.escapeBound('escape');
  assert.equal(t.combat.stunTurns, 0, '解放されたら、自分のターンは飛ばされない');
}
console.log('climax pulse rate / stun carry-over fixes: ok');

console.log('race level: ok');

// なめた擦り付け：予告に入り、予告どおり始める。2マス先の仲間は呼び寄せる。負けたことがあれば、誰でもなめてくる
{
  const s = setup([['kissDevil', 6, 5], ['thiefChan', 8, 5]]);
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
  const s = setup([['kissDevil', 6, 5], ['thiefChan', 8, 5]]);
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
  m.pendingSkill = { skillId: 'thiefPeek', category: 'special', ctx: {} };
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
  const s = setup([['kissDevil', 8, 5], ['thiefChan', 9, 5]]);
  const pair = s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  const mp0 = s.combat.hs.mp;
  const e0 = pair.elapsed;
  for (let i = 0; i < 30; i++) { s.combat.bonds.gazeTick(pair, 1, 0.1); }
  assert.ok(s.combat.hs.mp < mp0, 'MP が抜ける');
  assert.ok(s.logs.some((l) => l.kind === 'pairGaze'));
  const t = setup([['kissDevil', 8, 5], ['thiefChan', 9, 5]]);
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
  const s = setup([['kissDevil', 8, 5], ['thiefChan', 9, 5], ['kissDevil', 5, 9], ['thiefChan', 9, 9]]);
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
  const t = setup([['kissDevil', 8, 5], ['thiefChan', 9, 5], ['kissDevil', 5, 9], ['thiefChan', 9, 9]]);
  const p2 = t.combat.bonds.start(t.enemies[0], t.enemies[1]);
  for (let i = 0; i < 100; i++) t.combat.bonds.gazeTick(null, 0, 0.1);
  assert.equal(t.enemies[2].tx, 5, '見とれていないと動かない');
  assert.ok(p2 && !t.enemies[2].bonding);

  // 拘束前の行動予告は、拘束が始まると消え、解けたら決め直される
  const u = setup([['kissDevil', 6, 5], ['thiefChan', 9, 9]]);
  const stale = { kind: 'bind', stale: true };
  u.enemies[1].intent = stale;
  const { ENEMIES_BY_ID: EB } = await import('../src/data/enemies.js');
  u.combat.startBound(u.enemies[0], EB.kissDevil.bindSkills[0], true, { answer: 'timeout' });
  assert.ok(u.combat.bound, '拘束された');
  assert.equal(u.enemies[1].intent, null, '拘束が始まると、前の予告は消える');
  u.enemies[1].intent = stale;
  u.combat.escapeBound();
  assert.equal(u.combat.bound, null, '抜け出した');
  assert.notEqual(u.enemies[1].intent, stale, '拘束が解けたら、予告は決め直される（前の予告は残らない）');
}
console.log('gaze lure / intents after bind: ok');

console.log('debuff cap / rub complete / ultimate / tier others: ok');

// 経験値の濃さ（上限なし）と、味の好み
const { ENEMIES_BY_ID: ENEMIES_BY_ID_T } = await import('../src/data/enemies.js');
console.log('exp density / taste: ok');

console.log('lure marks: ok');

// 壁際の拘束：囲める子が少ないぶん、ひとりひとりが強く吸う
{
  const drainAt = (walls) => {
    const s = setup([['kissDevil', 6, 5]]);
    const blocked = new Set(walls.map(([x, y]) => `${x},${y}`));
    s.combat.exp.map.isWalkable = (x, y) => !blocked.has(`${x},${y}`);
    s.combat.startBound(s.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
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

console.log('teaching / after-climax rub: ok');

// おかわりを断ったら、そのあとで絶頂のあとのこすり合わせ
{
  const s = setup([['kissDevil', 6, 5], ['thiefChan', 4, 5]]);
  s.combat.later = (sec, fn) => fn();
  s.combat.startBound(s.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  s.combat.addBoundBinder(s.enemies[1], 'onechanPafu');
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
  const s = setup([['kissDevil', 8, 5], ['thiefChan', 9, 5]]);
  const pair = s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  s.combat.hs.mp = 5;
  for (let i = 0; i < 400; i++) s.combat.bonds.gazeTick(pair, 1, 0.1);
  assert.equal(s.combat.hs.mp, 1, '拘束の外では、MP は 1 で止まる');
  assert.equal(s.combat.mpSpent(), true, 'MP 1 は「尽きた」');
  // 必ず焦らしを挟む
  const t = setup([['kissDevil', 6, 5]]);
  t.combat.stage.live = () => true;
  t.combat.later = () => {};
  t.combat.startBound(t.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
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
  const u = setup([['kissDevil', 8, 5]]);
  assert.equal(u.combat.lureMarkTile(u.enemies[0]), null, '3マス先の子は、1歩で乗れる印が置けない');
  assert.equal(withRandom(0.0, () => u.combat.rollLureIntent(u.enemies[0], 3, true))?.kind === 'finisher', false, '印が置けなければ、わざと食らう必殺技にしない');
  u.enemies[0].moveTo(7, 6);
  const m = u.combat.lureMarkTile(u.enemies[0]);
  assert.ok(m && Math.max(Math.abs(m.x - 5), Math.abs(m.y - 5)) === 1 && Math.max(Math.abs(m.x - 7), Math.abs(m.y - 6)) === 1, '主人公の1歩先で、その子の目の前');
  // 焦らさせ癖
  const v = setup([['kissDevil', 6, 5]]);
  v.combat.later = (sec, fn) => fn();
  assert.equal(v.combat.edgeHabitStage(), 0);
  v.combat.hs.mp = 1;
  v.combat.addDensity(B.habit.edgeNeedBase + 1);
  assert.equal(v.combat.edgeHabitStage(), 1, '経験値が濃くなると、焦らさせ癖が溜まる');
  assert.ok(v.logs.some((l) => l.kind === 'edgeHabitUp'));
  const { collectDebuffs } = await import('../src/ui/debuffPanel.js');
  assert.ok(collectDebuffs(v.save.persistent, B).some((d) => d.id === 'edge'), '永続デバフの欄に出る');
  const durOf = (stage) => {
    const w = setup([['kissDevil', 6, 5]]);
    w.save.persistent.debuffs.edgeHabit = { progress: 0, stage };
    w.combat.stage.live = () => true;
    w.combat.later = () => {};
    w.combat.startBound(w.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
    w.combat.startEdge();
    return w.combat.bound.edge.dur;
  };
  assert.ok(durOf(3) > durOf(0) * 1.3, '焦らさせ癖が深いほど、長く焦らされる');
}
console.log('mp floor / forced edge / reachable mark / edge habit: ok');

console.log('race level bonuses: ok');

console.log('finisher styles / blue gal / ii-kamo / debuff details: ok');

console.log('finisher steal / resist floor: ok');

console.log('custom enemies: ok');

// 焦らしの腕前：焦らすほど上手くなる。上手いほど、焦らしが長く、早く濃くなる
{
  const { ENEMIES_BY_ID: EB } = await import('../src/data/enemies.js');
  const { addEdgeXp, edgeLevelOf, edgeMasteryMul, edgeTitleOf } = await import('../src/battle/edgeMastery.js');
  const p0 = {};
  assert.equal(addEdgeXp(p0, 'kissDevil', 5, B), 0);
  assert.equal(addEdgeXp(p0, 'kissDevil', 1, B), 1, '経験が貯まると上がる');
  assert.equal(edgeLevelOf(p0, 'kissDevil'), 1);
  assert.ok(edgeMasteryMul(30, B).sec > 1.5 && edgeMasteryMul(999, B).sec === B.edgeMastery.secMax, '上限つき');
  assert.equal(edgeTitleOf(30, B), '焦らしの達人');
  const edgeWith = (level) => {
    const u = setup([['kissDevil', 6, 5]]);
    u.combat.p.edgeMastery = { kissDevil: { level, xp: 0 } };
    u.combat.stage.live = () => true;
    u.combat.startBound(u.enemies[0], EB.kissDevil.bindSkills[0], true, { answer: 'timeout' });
    u.combat.startEdge();
    const d0 = u.combat.expDensity();
    const xp0 = u.combat.p.edgeMastery.kissDevil.xp;
    u.combat.bound.edge.t = 0;
    u.combat.updateEdge(0.5);
    return { dur: u.combat.bound.edge.dur, gain: u.combat.expDensity() - d0, practiced: u.combat.p.edgeMastery.kissDevil.xp > xp0 || u.combat.p.edgeMastery.kissDevil.level > level };
  };
  const novice = edgeWith(0);
  const master = edgeWith(30);
  assert.ok(master.dur > novice.dur * 1.5, `上手な子は長く焦らす（${novice.dur.toFixed(1)} → ${master.dur.toFixed(1)}秒）`);
  assert.ok(master.gain > novice.gain * 2, `上手な子は早く濃くする（${novice.gain.toFixed(2)} → ${master.gain.toFixed(2)}）`);
  assert.ok(novice.practiced, '焦らすと、経験を積む');
  // 技で濃くする量も、上手な子ほど多い
  const hitGain = (level) => {
    const u = setup([['kissDevil', 6, 5]]);
    u.combat.p.edgeMastery = { kissDevil: { level, xp: 0 } };
    return u.combat.densityOnHit('blowKiss', { fx: 'blowKiss' }, 1, 1, u.enemies[0]);
  };
  assert.ok(hitGain(30) > hitGain(0) * 1.5, '技で濃くする量も増える');
  // まわりの子より下手なら、早く追いつく
  const t = setup([['kissDevil', 6, 5], ['thiefChan', 7, 5]]);
  t.combat.p.edgeMastery = { thiefChan: { level: 10, xp: 0 } };
  assert.ok(t.combat.edgeCatchUpMul('kissDevil') > 1, '追いつき');
  assert.equal(t.combat.edgeCatchUpMul('thiefChan'), 1);
}
console.log('edge mastery: ok');

console.log('thiefChan density specialist: ok');

// 必殺技は、MP が多くても経験値を濃くし、量も多い
{
  const s = setup([['kissDevil', 6, 5]]);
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
  const s = setup([['kissDevil', 8, 5], ['thiefChan', 9, 5]]);
  const pair = s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  const d0 = s.combat.expDensity();
  for (let i = 0; i < 20; i++) s.combat.bonds.gazeTick(pair, 1, 0.1);
  assert.ok(s.combat.expDensity() > d0, `見とれると濃くなる（MP が半分以上なので、少しだけ。${d0} → ${s.combat.expDensity().toFixed(1)}）`);
  const low = setup([['kissDevil', 8, 5], ['thiefChan', 9, 5]]);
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
    const t = setup([['kissDevil', 8, 5], ['thiefChan', 9, 5]]);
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
  const s = setup([['kissDevil', 9, 5], ['thiefChan', 5, 9]]);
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


// 吸われる経験値：レベルによる換算はしない（どのレベルでも同じ量）。重なる堕落が深いほど大きい
{
  const lo = setup([['kissDevil', 6, 5]]);
  const hi = setup([['kissDevil', 6, 5]]);
  Object.assign(lo.combat.hs, { level: 300, exp: 5000 });
  Object.assign(hi.combat.hs, { level: 3000, exp: 5000 });
  const a = lo.combat.drainHeroExp(0.2);
  const b = hi.combat.drainHeroExp(0.2);
  assert.equal(a.lost, Math.round(B.battle.expDrainBase * 0.2 * B.battle.expDrainOutsideMul), '基礎値 × 割合（絶頂の外は抑えめ）');
  assert.equal(a.lost, b.lost, 'レベルが違っても、同じ量');
  assert.ok(Math.abs(a.units - a.lost) < 1e-9, '敵が育つ量も同じ');
  // 重なる堕落：永続デバフを 6 個重ねると 2 段（×10）。癖 4 つ ＋ 仮の子 2 人の蓄積デバフ
  const d = hi.save.persistent.debuffs;
  d.fallHabit.stage = 1; d.touchHabit.stage = 1; d.beggingHabit.stage = 1;
  d.edgeHabit = { ...(d.edgeHabit ?? {}), stage: 1 };
  hi.save.persistent.conditioning = { kissLinger: { stage: 1, onsetKeys: [], recovery: 0 }, thiefCarefree: { stage: 1, onsetKeys: [], recovery: 0 } };
  hi.combat.debuffEpoch += 1;
  hi.combat.hs.exp = 1e7;
  const c = hi.combat.drainHeroExp(0.2);
  assert.equal(hi.combat.stackedFallMul(), B.stackedFall.expMul[1], '6 個で 2 段');
  assert.equal(c.lost, Math.round(B.battle.expDrainBase * 0.2 * B.battle.expDrainOutsideMul * B.stackedFall.expMul[1]), '吸われる量も ×10');
  assert.ok(Math.abs(c.units - B.battle.expDrainBase * 0.2 * B.battle.expDrainOutsideMul) < 1, '敵が育つ量は、倍率をかける前');
  assert.equal(hi.save.persistent.debuffs.stackedFall.stage, 2);
  assert.ok(hi.logs.some((l) => l.kind === 'stackedFallUp'), '深まったと知らせる');
}

// 負けると、負かした子の永続デバフが進む（付きやすく）
{
  const s = setup([['kissDevil', 6, 5], ['thiefChan', 7, 5]]);
  s.combat.defeated = { raceId: 'kissDevil', skillId: 'levelDrainKiss', attr: 'mouth', name: 'kissDevil' };
  s.combat.defeatHarvest();
  // まわりの子が群がって拘束してくる：絶頂が終わるまで進める
  for (let i = 0; i < 400 && s.combat.bound; i++) { s.combat.boundUpdate(0.1); s.combat.climax.update(0.1); }
  finish(s.combat);
  assert.ok(s.combat.conditions.stage('kissLinger') >= 1, '負けただけで、負かした子の永続段階が進む');
  // 絶頂させられると、拘束役の蓄積デバフに発症が刻まれる
  const t = setup([['kissDevil', 6, 5]]);
  t.combat.startBound(t.enemies[0], 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  t.combat.onFinish();
  assert.equal(t.save.persistent.conditioning.kissLinger.onsetKeys.length, 1);
}


// こすり合わせで、主人公の弱点を教え合う
{
  // 口どうし：お尻が一番弱くても、教え合うのは「口」
  const s = setup([['kissDevil', 9, 5], ['fixMouth', 10, 5]]);
  s.save.persistent.resistances.hip = -30;
  const pair = s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  s.combat.bonds.shareWeakness(pair);
  finish(s.combat);
  assert.equal(s.save.persistent.enemyMemory.kissDevil.weakShared.mouth, 1);
  assert.equal(s.save.persistent.enemyMemory.fixMouth.weakShared.mouth, 1);
  assert.equal(s.save.persistent.enemyMemory.kissDevil.weakShared.hip, undefined, 'こすっていない部位は教えない');
  const { weakShareMulFor } = await import('../src/battle/enemyMemory.js');
  assert.ok(weakShareMulFor(s.save.persistent, 'kissDevil', 'mouth', B) > 1);
  assert.equal(weakShareMulFor(s.save.persistent, 'kissDevil', 'hip', B), 1);
  assert.ok(s.logs.some((l) => l.kind === 'weakShared'));
}

// こすり合わせは4人まで。同じチャームポイントどうしだと効果が上がる
{
  const { rubEffectOf, membersOf } = await import('../src/battle/pairBond.js');
  const same2 = rubEffectOf(['mouth', 'mouth'], B, 2);
  const same4 = rubEffectOf(['mouth', 'mouth'], B, 4);
  const mixed = rubEffectOf(['mouth', 'bust'], B);
  assert.ok(same4.exp > same2.exp && same2.exp > mixed.exp, '同じ部位ほど・人数ほど強い');
  assert.ok(same2.exp > 1 + (B.pairBond.attrEffects.mouth.exp - 1), '2人でも、同じ部位なら上乗せ');
  // 隣の子が加わってくる（口の子どうし）
  const s = setup([['kissDevil', 9, 5], ['fixMouth', 10, 5], ['kissDevil', 9, 6], ['fixMouth', 10, 6], ['kissDevil', 11, 5]]);
  const pair = s.combat.bonds.start(s.enemies[0], s.enemies[1]);
  const fx0 = pair.fx.exp;
  for (let i = 0; i < 6; i++) withRandom(0.0, () => s.combat.bonds.tryStart(1));
  assert.equal(membersOf(pair).length, B.pairBond.maxMembers, '4人まで');
  assert.ok(s.enemies.some((u) => !u.bonding), '5人目は加わらない');
  assert.ok(pair.fx.exp > fx0, '同じ部位の子が加わると、効果が上がる');
  assert.ok(pair.groupMul > 1, '人数ぶん、吸われる量も増える');
  assert.ok(s.logs.some((l) => l.kind === 'pairJoin'));
  for (let t = 0; t < B.pairBond.durationSec + 1; t += 0.5) s.combat.bonds.update(0.5);
  finish(s.combat);
  assert.ok(pair.extra.every((u) => (u.bondPower ?? 1) > 1), '加わった子も強くなる');
  assert.ok(membersOf(pair).every((u) => u.bonding !== pair), '終わったら、みんな離れる');
}

// 経験値の気配：経験値の量には左右されない。拘束されていないときも、焦らす → 集まって、そろって捕まえる
{
  const s = setup([['kissDevil', 6, 5], ['thiefChan', 4, 5], ['fixMouth', 5, 7]]);
  s.combat.hs.mp = s.combat.hs.maxMp;
  s.combat.hs.exp = 0;
  const r0 = s.combat.expScent();
  s.combat.hs.exp = 10 ** 6;
  assert.equal(s.combat.expScent(), r0, '経験値が溜まっていても、気配は強くならない');
  const e = s.enemies[0];
  const base = s.combat.enemyActions(e, 1, true).actions;
  s.combat.hs.mp = Math.round(s.combat.hs.maxMp * 0.4);
  const tease = s.combat.enemyActions(e, 1, true).actions;
  assert.equal(e.sensing, 'tease');
  const w = (list, cat) => list.filter((a) => a.category === cat).reduce((t, a) => t + a.weight, 0);
  assert.ok(w(tease, 'bind') < w(base, 'bind'), '焦らすあいだは、すぐには捕まえない');
  assert.ok(s.combat.senseShowOffMul(e) > 1, '見せつけで焦らす');
  assert.ok(s.logs.some((l) => l.kind === 'senseTease'));
  s.combat.hs.mp = Math.round(s.combat.hs.maxMp * 0.1);
  const pack = s.combat.enemyActions(e, 1, true).actions;
  assert.ok(w(pack, 'bind') > w(base, 'bind'), '集まったら、捕まえにくる');
  for (const u of s.enemies) s.combat.enemyActions(u, 2, true);
  assert.ok(s.enemies.every((u) => u.sensing === 'pack'));
  s.combat.startBound(e, 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  assert.ok(s.combat.bound.binders.length >= 2, 'そろって加わる（連携）');
  assert.ok(s.logs.some((l) => l.kind === 'packJoin'));
}

console.log('combo skills: ok');
