// File: src/battle/heroBonus.js
// 主人公の強さの上乗せを、1か所で計算する。
//   ・拠点の強化（雪辱ポイント。persistent.baseUpgrades。data/shopCatalog.js の BASE_UPGRADES）
//   ・その冒険だけの技能（currentRun.runSkills。data/runSkills.js）
//   ・持っていった武器（currentRun.hero.weapon。data/weapons.js）、拾った武器（hero.weaponItem。data/equipment.js）と、砥石の +（hero.weaponPlus）
//   ・着けている装身具（currentRun.relics。data/relics.js。呪いを含む）
// ステータスの一覧（gameMenu）も、ここの値をそのまま出す。
import { WEAPON_IDS } from '../data/weapons.js';
import { skillParams } from '../data/runSkills.js';
import { relicsOf, RELICS } from '../data/relics.js';
import { weaponItemEff } from '../data/equipment.js';
import { trainAtkMul } from './heroTrain.js';

const lv = (o, id) => o?.[id] ?? 0;

function parts(save, B) {
  const p = save.persistent;
  const run = save.currentRun;
  return { up: p.baseUpgrades ?? {}, rs: run.runSkills ?? {}, V: B.runSkills.values, U: B.baseUpgradeValues };
}

/** 武器が手もとに無い（気まぐれ猫に奪われている・シーフに盗まれた／売られた素の武器） */
export function weaponGone(save) {
  const h = save.currentRun?.hero;
  return h?.stolenBy != null || Boolean(h?.weaponLost) || Boolean(h?.weaponDropped);   // weaponDropped：奪われた武器が床に落ちている（2026-12-01）
}

/** 持っている武器の id（sword / fist / spear / bow / staff） */
export function heroWeapon(save) {
  if (weaponGone(save)) return 'fist';   // 奪われている・盗まれた：素手
  const id = save.currentRun.hero?.weapon;
  return WEAPON_IDS.includes(id) ? id : 'sword';
}

/** 砥石で上げた +（その冒険だけ） */
export function weaponPlusOf(save) {
  if (weaponGone(save)) return 0;
  return Math.max(0, save.currentRun.hero?.weaponPlus ?? 0);
}

/** 拾って持っている武器（種類が合っているときだけ） */
export function weaponItemOf(save) {
  const it = save.currentRun.hero?.weaponItem;
  if (weaponGone(save)) return null;
  return it && it.type === heroWeapon(save) ? it : null;
}

/** 武器の名前（+つき） */
export function weaponLabel(save, B) {
  const id = heroWeapon(save);
  if (weaponGone(save)) return '素手（武器を奪われた）';
  const plus = weaponPlusOf(save);
  return `${weaponItemOf(save)?.name ?? B.weapons[id]?.name ?? id}${plus ? ` +${plus}` : ''}`;
}

/** 装身具の効き目を合わせたもの（掛け算のものは積、足し算のものは和、フラグは どれか） */
export function relicEff(save) {
  const out = {
    attackMul: 1, comboAdd: 0, noCombo: false, expMul: 1, drainMul: 1, touchAny: 0, killDensity: 0, spawnMul: 1, stairsAtStart: false, pursuerAlways: false, debuffMul: 1,
    killHeal: 0, resistAll: 0, goldMul: 1, rangeAdd: 0, densityMul: 1, firstStrike: 1, eliteMul: 1, lowMpAttack: 1, skillCdMul: 1, climaxHpMul: 1,
    // 武器の効果（data/equipment.js の WEAPON_ITEMS の eff）
    touchAdd: 0, touchDamage: 0, chainAdd: 0, comboMaxAdd: 0, farMulAdd: 0, pushAdd: 0, nearMulAdd: 0, splashAdd: 0
  };
  // ニヤけ顔の淫魔の「背後の結界」：封印されている間は、装飾品が効かない
  const sealed = (save.currentRun?.heroStatus?.statuses ?? []).some((s) => s.id === 'relicSealed');
  for (const r of sealed ? [] : relicsOf(save.currentRun)) {
    const e = RELICS[r.id].eff ?? {};
    for (const k of ['attackMul', 'expMul', 'drainMul', 'spawnMul', 'debuffMul', 'goldMul', 'densityMul', 'firstStrike', 'eliteMul', 'lowMpAttack', 'skillCdMul', 'climaxHpMul']) if (e[k]) out[k] *= e[k];
    for (const k of ['comboAdd', 'touchAny', 'killDensity', 'killHeal', 'resistAll', 'rangeAdd']) if (e[k]) out[k] += e[k];
    for (const k of ['noCombo', 'stairsAtStart', 'pursuerAlways']) if (e[k]) out[k] = true;
  }
  // 拾った武器の効果（封印されても、武器は効く）
  const w = weaponItemEff(weaponItemOf(save));
  for (const k of ['attackMul', 'expMul', 'drainMul', 'goldMul', 'densityMul', 'firstStrike', 'eliteMul', 'lowMpAttack']) if (w[k]) out[k] *= w[k];
  for (const k of ['comboAdd', 'killHeal', 'resistAll', 'rangeAdd', 'touchAdd', 'touchDamage', 'chainAdd', 'comboMaxAdd', 'farMulAdd', 'pushAdd', 'nearMulAdd', 'splashAdd']) if (w[k]) out[k] += w[k];
  return out;
}

/** 勇者のウェブの周のごほうび（回り終えた周のうち、いちばん上。balance.heroWebLaps.rewards） */
export function lapRewardOf(p, B) {
  const done = Math.max(0, Math.min(B.heroWebLaps?.max ?? 1, p?.heroWebLapsDone ?? 0));
  for (let k = done; k >= 2; k--) if (B.heroWebLaps?.rewards?.[k]) return B.heroWebLaps.rewards[k];
  return null;
}

/** 武器の能力「◯の攻撃力 +」の段 */
const EDGE = { sword: 'swordEdge', fist: 'fistPower', spear: 'spearEdge', bow: 'bowPower', staff: 'staffPower' };

/**
 * 攻撃力の内訳。total：1 回の攻撃力（この rollMin〜100% が入る）
 *   base 武器 ＋ plus 砥石 → × skill 技能（攻撃上限アップ・武器の能力）× relic 装身具
 */
export function attackBreakdown(save, B) {
  const { rs, V } = parts(save, B);
  const W = B.weapons;
  const id = heroWeapon(save);
  const bare = weaponGone(save) ? 0.6 : 1;   // 奪われて素手
  const base = ((W[id]?.attack ?? W.sword.attack) + (weaponItemOf(save)?.atk ?? 0)) * bare;
  const plus = W.plusAttack * weaponPlusOf(save);
  const skill = (1 + lv(rs, 'attackCap') * V.attackCap) * (1 + lv(rs, EDGE[id]) * (V[EDGE[id]] ?? 0));
  const relic = relicEff(save).attackMul;
  const train = trainAtkMul(save.persistent ?? {}, B);   // 鍛錬（2026-12-12）
  return { weapon: id, base, plus, skill, relic, train, total: (base + plus) * skill * relic * train };
}

/** 1 回の攻撃力（敵の HP は enemy.hpBase ×階の増え幅） */
export function attackPower(save, B) {
  return attackBreakdown(save, B).total;
}

/** 連撃率（攻撃が当たったとき、もう一度自分のターンになる確率） */
export function comboRateFor(save, B) {
  const { rs, V } = parts(save, B);
  const rel = relicEff(save);
  if (rel.noCombo) return 0;
  const id = heroWeapon(save);
  let rate = (B.weapons[id]?.comboRate ?? 0) + rel.comboAdd;
  if (id === 'sword') rate += lv(rs, 'swordCombo') * V.swordCombo;
  if (id === 'fist') rate += lv(rs, 'fistCombo') * V.fistCombo;
  if (id === 'bow') rate += lv(rs, 'bowRapid') * V.bowRapid;
  return Math.min(0.95, Math.max(0, rate));
}

/** 連撃が続けて起こる上限（剣の能力「連撃の極意」で増える） */
export function comboMaxFor(save, B) {
  const { rs, V } = parts(save, B);
  return B.turn.comboMax + (heroWeapon(save) === 'sword' ? lv(rs, 'swordChain') * V.swordChain : 0) + relicEff(save).comboMaxAdd;
}

/** 拳で触れてしまう確率の増減（マイナスで減る。技能「触れない拳」） */
export function touchChanceAdd(save, B) {
  const { rs, V } = parts(save, B);
  return -(lv(rs, 'steadyHand') * V.steadyHand) + relicEff(save).touchAdd;   // 武器（絹の手袋・罪深いナックル など）
}

/** 拳で、チャームポイントに触れてしまう確率（拳でなければ null）。extra：その子の基本のさわり率など（battle/touchRate.js）
 *   extra を省くと「ふつう」の部位の値（目安） */
export function fistTouchRate(save, B, extra = null) {
  if (heroWeapon(save) !== 'fist') return null;
  return Math.max(0, Math.min(1, touchChanceAdd(save, B) + (extra ?? B.touch.tierRate.mid)));
}

/** 拳のさわり率の幅（いちばん低い部位〜高い部位）。拳でなければ null */
export function fistTouchRange(save, B) {
  if (heroWeapon(save) !== 'fist') return null;
  const add = touchChanceAdd(save, B);
  const R = B.touch.tierRate;
  return { min: Math.max(0, R.low + add), max: Math.max(0, Math.min(1, R.high + add)) };
}

/** 弓・杖の射程 */
export function weaponRange(save, B) {
  const { rs, V } = parts(save, B);
  const id = heroWeapon(save);
  const base = B.weapons[id]?.range ?? 1;
  const add = id === 'bow' || id === 'staff' ? relicEff(save).rangeAdd : 0;   // 鷹の目の片眼鏡
  return base + (id === 'bow' ? lv(rs, 'bowRange') * V.bowRange : 0) + add;
}

/** 杖：当たった子のまわりへの威力 */
export function staffSplashMul(save, B) {
  const { rs, V } = parts(save, B);
  return B.weapons.staff.splashMul + lv(rs, 'staffSplash') * V.staffSplash + lv(rs, 'staffThrift') * V.staffThrift + relicEff(save).splashAdd;   // 魔力の節約：2026-11-27 から、まわりへの威力
}

/** 槍：2 マス先の威力と、押し返す確率 */
export function spearFar(save, B) {
  const { rs, V } = parts(save, B);
  const S = B.weapons.spear;
  const rel = relicEff(save);
  return { mul: S.farMul + lv(rs, 'spearReach') * V.spearReach + rel.farMulAdd, push: Math.min(1, S.pushChance + lv(rs, 'spearPush') * V.spearPush + rel.pushAdd) };
}

/** 拠点に戻るたびに戻る、勇者のレベル（勇者の力の解放で上がる。上限は battle.heroLevelMax） */
export function heroStartLevel(persistent, B) {
  return heroDreamLevel(persistent, B);
}

/** 勇者の力の解放の段階 lv での開始レベル（上限 battle.heroLevelMax） */
export function heroDreamLevel(persistent, B, lvl = persistent?.baseUpgrades?.heroPower ?? 0) {
  const D = B.heroDream;
  const lapAdd = lapRewardOf(persistent, B)?.startLevel ?? 0;   // 勇者のウェブの周のごほうび（2026-11-29）
  const deep = (B.baseUpgradeValues?.dreamDepth ?? 0) * (persistent?.baseUpgrades?.dreamDepth ?? 0);   // 深層「夢の深み」（2026-12-07）
  return Math.min(B.battle.heroLevelMax ?? 9999, D.startLevel + D.levelPerUnlock * lvl + lapAdd + deep);
}

/** 倒したときの経験値の倍率 */
export function expGainMul(save, B) {
  const { up, rs, V, U } = parts(save, B);
  return (1 + lv(up, 'expBonus') * U.expBonus) * relicEff(save).expMul;
}

/** 吸われる MP の倍率 */
export function drainTakenMul(save, B) {
  const { rs, V } = parts(save, B);
  const fall = Math.max(0, Math.min(5, save.persistent?.runFall ?? 0));   // 堕ち度：深いほど、多く吸われる
  const ward = Math.max(0.5, 1 - (B.baseUpgradeValues?.patienceWard ?? 0) * lv(save.persistent?.baseUpgrades ?? {}, 'patienceWard'));   // 深層「我慢の耐え」（2026-12-07）
  return Math.max(0.2, (1 - lv(rs, 'drainGuard') * V.drainGuard) * relicEff(save).drainMul * (lapRewardOf(save.persistent, B)?.drainMul ?? 1) * ward) * (1 + (B.fall?.mpPerLevel ?? 0) * fall);
}

/** 経験値が濃くなる量の倍率 */
export function densityGainMul(save, B) {
  const { rs, V } = parts(save, B);
  return Math.max(0.2, (1 - lv(rs, 'coolHead') * V.coolHead) * relicEff(save).densityMul);   // 涼風の扇・蜜壺のペンダント
}

/** チャームポイントの耐性の上乗せ（吸われる量にだけ。脱出には入れない） */
export function resistBonus(save, B) {
  const { rs, V } = parts(save, B);
  return lv(rs, 'heartGuard') * V.heartGuard + relicEff(save).resistAll;   // 守りのブローチ・鉄の処女・双子の指輪
}

/** 敵を倒したときの MP の回復（最大MP比） */
export function killHealRate(save, B) {
  const { rs, V } = parts(save, B);
  return lv(rs, 'killHeal') * V.killHeal + relicEff(save).killHeal;   // 癒しの耳飾り・血の聖杯
}

/** 敵の HP（その階）：hpBase ×（1 + 増え幅 ×（階 − 1））× ステージの倍率 hpMul（2026-12-06） */
export function floorHpMul(dcfg, floor) {
  return (1 + (dcfg?.hpPerFloor ?? 0.2) * Math.max(0, (floor ?? 1) - 1)) * (dcfg?.hpMul ?? 1);
}
