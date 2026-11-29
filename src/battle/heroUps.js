// File: src/battle/heroUps.js
// 勇者のウェブの外周（2026-11-29。data/heroWeb.js の outer・data/shopCatalog.js）の効き目。
//   拠点の強化の段（persistent.baseUpgrades）× balance.baseUpgradeValues。外周のレアスキルは rareOn（冒険で持っているもの）
import { rareOn } from './rareSkill.js';
import { lapRewardOf } from './heroBonus.js';

const lv = (p, id) => p?.baseUpgrades?.[id] ?? 0;
const per = (B, id) => B.baseUpgradeValues?.[id] ?? 0;

/** 攻撃のダメージ（攻めの心得・先手の極意） */
export function heroAttackUpMul(save, B, enemy) {
  const p = save.persistent;
  let m = (1 + per(B, 'attackUp') * lv(p, 'attackUp')) * (lapRewardOf(p, B)?.attackMul ?? 1);   // 周のごほうび（2026-11-29）
  if (enemy && enemy.hp >= enemy.maxHp && rareOn(save, 'rareFirst')) m *= B.rareSkills.firstMul ?? 1;
  return m;
}

/** 拘束されているあいだに吸われる経験値（拘束の耐え）。抜け出すのに要る回数は変えない */
export function heroBindDrainMul(p, B) {
  return Math.max(0.5, 1 - per(B, 'bindGuard') * lv(p, 'bindGuard'));
}

/** 抜け出したあと、捕まらないターン（解き放ち。ふだんは 1） */
export function heroEscapeInvulnTurns(save, B) {
  return rareOn(save, 'rareBreak') ? B.rareSkills.breakTurns ?? 1 : 1;
}

/** 絶頂で失う HP（果ての耐え） */
export function heroClimaxHpMul(p, B) {
  return Math.max(0.3, 1 - per(B, 'climaxGuard') * lv(p, 'climaxGuard'));
}

/** 永続デバフ「◯◯に弱い」の溜まり方（弱さの壁） */
export function heroWeakGainMul(p, B) {
  return Math.max(0.3, 1 - per(B, 'heartWard') * lv(p, 'heartWard'));
}

/** 経験値の濃くなり方（濃さの手綱） */
export function heroDensityMul(p, B) {
  return Math.max(0.4, 1 - per(B, 'densityCool') * lv(p, 'densityCool'));
}

/** まき散らし：1 つぶんごとに、こぼれない確率（こぼれ止め）／量の倍率（こぼれぬ器） */
export function heroSpillSkipChance(p, B) {
  return Math.min(0.8, per(B, 'spillGuard') * lv(p, 'spillGuard'));
}
export function heroSpillLocked(save) {
  return rareOn(save, 'rareSpillLock');
}

/** 拾い戻しの手：まわりのこぼれも拾い戻すマス数（0 なら、踏んだマスだけ） */
export function heroReclaimRange(p) {
  return lv(p, 'reclaim') > 0 ? 1 : 0;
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
