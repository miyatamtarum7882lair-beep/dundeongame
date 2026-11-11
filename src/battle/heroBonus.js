// File: src/battle/heroBonus.js
// 主人公の強さの上乗せを、1か所で計算する。
//   ・拠点の強化（雪辱ポイント。persistent.baseUpgrades。data/shopCatalog.js の BASE_UPGRADES）
//   ・その冒険だけの技能（currentRun.runSkills。data/runSkills.js）
// ステータスの一覧（gameMenu）も、ここの値をそのまま出す。
const lv = (o, id) => o?.[id] ?? 0;

function parts(save, B) {
  const p = save.persistent;
  const run = save.currentRun;
  return { up: p.baseUpgrades ?? {}, rs: run.runSkills ?? {}, V: B.runSkills.values, U: B.baseUpgradeValues };
}

/** 連撃率（攻撃が当たったとき、もう一度自分のターンになる確率） */
export function comboRateFor(save, B, weapon) {
  const { up, rs, V, U } = parts(save, B);
  const base = B.weapons[weapon].comboRate ?? 0;
  if (weapon === 'fist') return Math.min(0.95, base + lv(rs, 'fistCombo') * V.fistCombo);
  return Math.min(0.95, base + lv(up, 'swordForm') * U.swordForm + lv(rs, 'swordCombo') * V.swordCombo);
}

/** 1回の攻撃のダメージの上限（敵の最大HP比） */
export function maxRateFor(save, B, weapon) {
  const { rs, V } = parts(save, B);
  return B.weapons[weapon].maxRate * (1 + lv(rs, 'attackCap') * V.attackCap);
}

/** 拳で触れてしまう確率の増減（マイナスで減る） */
export function touchChanceAdd(save, B) {
  const { up, rs, V, U } = parts(save, B);
  return -(lv(up, 'fistForm') * U.fistForm + lv(rs, 'steadyHand') * V.steadyHand);
}

/** 倒したときの経験値の倍率 */
export function expGainMul(save, B) {
  const { up, rs, V, U } = parts(save, B);
  return (1 + lv(up, 'expBonus') * U.expBonus) * (1 + lv(rs, 'expBoost') * V.expBoost);
}

/** 吸われる MP の倍率 */
export function drainTakenMul(save, B) {
  const { rs, V } = parts(save, B);
  return Math.max(0.2, 1 - lv(rs, 'drainGuard') * V.drainGuard);
}

/** 経験値が濃くなる量の倍率 */
export function densityGainMul(save, B) {
  const { rs, V } = parts(save, B);
  return Math.max(0.2, 1 - lv(rs, 'coolHead') * V.coolHead);
}

/** チャームポイントの耐性の上乗せ（吸われる量にだけ。脱出には入れない） */
export function resistBonus(save, B) {
  const { rs, V } = parts(save, B);
  return lv(rs, 'heartGuard') * V.heartGuard;
}

/** 敵を倒したときの MP の回復（最大MP比） */
export function killHealRate(save, B) {
  const { rs, V } = parts(save, B);
  return lv(rs, 'killHeal') * V.killHeal;
}

/** 魔法の矢：使えるか・威力（敵の最大HP比）・射程・MP */
export function magicOf(save, B) {
  const { rs, V } = parts(save, B);
  if (!lv(rs, 'magic')) return null;
  const k = lv(rs, 'magicPower');
  return { rate: V.magicRate * (1 + k * V.magicPower), range: V.magicRange + k, mpCost: V.magicMpCost };
}
