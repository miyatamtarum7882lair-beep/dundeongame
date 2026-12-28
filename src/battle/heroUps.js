// File: src/battle/heroUps.js
// 勇者のウェブの外周（2026-11-29。data/heroWeb.js の outer・data/shopCatalog.js）の効き目。
//   拠点の強化の段（persistent.baseUpgrades）× balance.baseUpgradeValues。外周のレアスキルは rareOn（冒険で持っているもの）
import { rareOn } from './rareSkill.js';
import { lapRewardOf } from './heroBonus.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';

export const lv = (p, id) => p?.baseUpgrades?.[id] ?? 0;
const per = (B, id) => B.baseUpgradeValues?.[id] ?? 0;

/** 攻撃のダメージ（攻めの心得・先手の極意） */
export function heroAttackUpMul(save, B, enemy) {
  const p = save.persistent;
  let m = (1 + per(B, 'attackUp') * lv(p, 'attackUp')) * (lapRewardOf(p, B)?.attackMul ?? 1) * heroEliteHuntMul(p, B, enemy);   // 周のごほうび（2026-11-29）・狩りの心得（深層）
  if (enemy && enemy.hp >= enemy.maxHp && rareOn(save, 'rareFirst')) m *= B.rareSkills.firstMul ?? 1;
  return m;
}

/** エリート・強敵へのダメージ（狩りの心得。深層 2026-12-07） */
export function heroEliteHuntMul(p, B, enemy) {
  if (!enemy || !(enemy.elite || enemy.boss || ENEMIES_BY_ID[enemy.speciesId]?.strong)) return 1;
  return 1 + per(B, 'eliteHunt') * lv(p, 'eliteHunt');
}

/** 要石「勇者の覚醒」：会心か（true なら、ダメージ × heroWebDeep.bladeMul） */
export function heroKeyBladeCrit(p, B) {
  return lv(p, 'keyBlade') > 0 && Math.random() < (B.heroWebDeep?.bladeChance ?? 0);
}

/** 自然に戻る HP・我慢の倍率（癒しの息吹） */
export function heroRegenMul(p, B) {
  return 1 + per(B, 'regenUp') * lv(p, 'regenUp');
}

/** 気付けの小瓶で戻る我慢の倍率（小瓶の心得） */
export function heroVialMul(p, B) {
  return 1 + per(B, 'vialUp') * lv(p, 'vialUp');
}

/** 吸われる我慢の倍率（我慢の耐え） */
export function heroPatienceMul(p, B) {
  // 2026-12-16：吸われる量を減らすノードはやめた（段が残っていても効かない）
  void p; void B;
  return 1;
}

/**
 * 守りの道（2026-12-29。docs/defense.md）：足す分と、倍率
 *   up いつも・guard 身構えているあいだ・last 我慢が少ないとき・win 敵を倒したあと（足す）／gear 防具の倍率・keep 傷んだ防具に残る割合・steady 一時状態で下がる分の倍率・fit 装身具で下がる分の倍率
 */
export function heroDefUps(p, B) {
  const v = (id) => per(B, id) * lv(p, id);
  return {
    up: v('defUp'), guard: v('defGuard'), last: v('defLast'), win: v('defWin'), gear: 1 + v('defGear'),
    keep: Math.min(1, B.defense.wornKeep + v('defMend')), steady: Math.max(0, 1 - v('defSteady')), fit: lv(p, 'defFit') > 0 ? per(B, 'defFit') : 1
  };
}

/** 一時状態のターンを、いくつ減らすか（惑わされぬ心） */
export function heroStatusWard(p, B) {
  return Math.round(per(B, 'statusWard') * lv(p, 'statusWard'));
}

/** 技能・レリックの候補の追加（技能の目利き・宝の目利き） */
export function heroOfferPlus(p, B, id) {
  return Math.round(per(B, id) * lv(p, id));
}

/** 入るときのレベルの追加（夢の深み） */
export function heroDreamDepthLevel(p, B) {
  return per(B, 'dreamDepth') * lv(p, 'dreamDepth');
}

/** 果て終わったあとの余韻の追加ターン（要石「鋼の心」） */
export function heroAfterglowAdd(p, B) {
  return lv(p, 'keyHeart') > 0 ? B.heroWebDeep?.heartAfterglow ?? 0 : 0;
}

/** 階を降りたとき（要石「旅の極意」・深層の橋「階の癒し」「静かな足取り」）：{ mp, hp, quiet }（割合・ターン） */
export function heroFloorGifts(p, B) {
  const D = B.heroWebDeep ?? {};
  return { mp: lv(p, 'keyRoad') > 0 ? D.roadMp ?? 0 : 0, hp: lv(p, 'floorMend') > 0 ? D.mendHp ?? 0 : 0, quiet: lv(p, 'quietStep') > 0 ? D.quietTurns ?? 0 : 0 };
}

/** 拘束されているあいだに吸われる経験値（拘束の耐え）。抜け出すのに要る回数は変えない */
export function heroBindDrainMul(p, B) {
  // 2026-12-16：吸われる量を減らすノードはやめた（段が残っていても効かない）
  void p; void B;
  return 1;
}

/** 抜け出したあと、捕まらないターン（解き放ち。ふだんは 1） */
export function heroEscapeInvulnTurns(save, B) {
  return (rareOn(save, 'rareBreak') ? B.rareSkills.breakTurns ?? 1 : 1) + per(B, 'escapeGrace') * lv(save.persistent, 'escapeGrace');   // 深層の橋「抜け出しの間合い」
}

/** 絶頂で失う HP（果ての耐え） */
export function heroClimaxHpMul(p, B) {
  // 2026-12-16：やめた（段が残っていても効かない）
  void p; void B;
  return 1;
}

/** 永続デバフ「◯◯に弱い」の溜まり方（弱さの壁） */
export function heroWeakGainMul(p, B) {
  return Math.max(0.3, 1 - per(B, 'heartWard') * lv(p, 'heartWard'));
}

/** 経験値の濃くなり方（濃さの手綱） */
export function heroDensityMul(p, B) {
  // 2026-12-16：吸われる量を減らすノードはやめた（段が残っていても効かない）
  void p; void B;
  return 1;
}

/** まき散らし：1 つぶんごとに、こぼれない確率（こぼれ止め）／量の倍率（こぼれぬ器） */
export function heroSpillSkipChance(p, B) {
  // 2026-12-16：やめた（段が残っていても効かない）
  void p; void B;
  return 0;
}
export function heroSpillLocked(save) {
  return rareOn(save, 'rareSpillLock');
}

/** 拾い戻しの手（2026-11-30：効果はなくした。拾い戻せるのは、そのマスに乗ったときだけ）。いつも 0 */
export function heroReclaimRange() {
  return 0;
}

/** 拾うお金（金運・黄金の夢） */
export function heroGoldMul(save, B) {
  return (1 + per(B, 'goldSense') * lv(save.persistent, 'goldSense')) * (rareOn(save, 'rareGoldRush') ? B.rareSkills.goldMul ?? 1 : 1);
}

/** 持ち帰りから換わる雪辱ポイント（雪辱の心得） */
export function heroRpMul(p, B) {
  return 1 + per(B, 'rpBonus') * lv(p, 'rpBonus');
}

/** 組み合わせ技で吸われる量（組み破り） */
export function heroComboMul(save, B) {
  return rareOn(save, 'rareComboBreak') ? B.rareSkills.comboMul ?? 1 : 1;
}
