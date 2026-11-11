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

/** 持っている武器（剣・斧・槍）。{ id, plus } */
export function mainWeaponOf(save) {
  return save.currentRun.hero?.mainWeapon ?? { id: 'sword', plus: 0 };
}

/** 拳に着けているグローブ（無ければ null） */
export function gloveOf(save) {
  return save.currentRun.hero?.glove ?? null;
}

/** 武器の名前（+つき） */
export function weaponLabel(w, B) {
  if (!w) return '';
  return `${B.weapons[w.id]?.name ?? w.id}${w.plus ? ` +${w.plus}` : ''}`;
}

/** 'sword'（持っている武器）か 'fist' のときの、届く範囲の種類：sword / axe / spear / fist */
export function attackKindOf(save, weapon) {
  return weapon === 'fist' ? 'fist' : mainWeaponOf(save).id;
}

/** 連撃率（攻撃が当たったとき、もう一度自分のターンになる確率） */
export function comboRateFor(save, B, weapon) {
  const { up, rs, V, U } = parts(save, B);
  if (weapon === 'fist') {
    const gl = gloveOf(save);
    return Math.min(0.95, B.weapons.fist.comboRate + (gl ? B.weapons.glove.comboAdd : 0) + lv(rs, 'fistCombo') * V.fistCombo);
  }
  const base = B.weapons[mainWeaponOf(save).id]?.comboRate ?? 0;
  return Math.min(0.95, base + lv(up, 'swordForm') * U.swordForm + lv(rs, 'swordCombo') * V.swordCombo);
}

/** 1回の攻撃で削る割合（敵の最大HP比）。武器（+）・グローブ・技能「攻撃上限アップ」で上がる */
export function maxRateFor(save, B, weapon) {
  const { rs, V } = parts(save, B);
  const W = B.weapons;
  let base;
  if (weapon === 'fist') {
    const gl = gloveOf(save);
    base = gl ? W.glove.maxRate + W.plusRate * (gl.plus ?? 0) : W.fist.maxRate;
  } else {
    const m = mainWeaponOf(save);
    base = (W[m.id]?.maxRate ?? W.sword.maxRate) + W.plusRate * (m.plus ?? 0);
  }
  return base * (1 + lv(rs, 'attackCap') * V.attackCap);
}

/** 拳で触れてしまう確率の増減（マイナスで減る） */
export function touchChanceAdd(save, B) {
  const { up, rs, V, U } = parts(save, B);
  const gl = gloveOf(save) ? B.weapons.glove.touchAdd : 0;
  return gl - (lv(up, 'fistForm') * U.fistForm + lv(rs, 'steadyHand') * V.steadyHand);
}

/** 拠点に戻るたびに戻る、勇者のレベル（勇者の力の解放で上がる。上限は battle.heroLevelMax） */
export function heroStartLevel(persistent, B) {
  return heroDreamLevel(persistent, B);
}

/** 勇者の力の解放の段階 lv での開始レベル（上限 battle.heroLevelMax） */
export function heroDreamLevel(persistent, B, lv = persistent?.baseUpgrades?.heroPower ?? 0) {
  const D = B.heroDream;
  return Math.min(B.battle.heroLevelMax ?? 9999, D.startLevel + D.levelPerUnlock * lv);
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

/** 魔法の矢：使えるか・威力（敵の最大HP比）・射程・クールダウン（ターン）・あと何ターンで撃てるか */
export function magicOf(save, B) {
  const { rs, V } = parts(save, B);
  if (!lv(rs, 'magic')) return null;
  const k = lv(rs, 'magicPower');
  return { rate: V.magicRate * (1 + k * V.magicPower), range: V.magicRange + k, cooldown: B.runSkills.active.magic.cooldown, wait: Math.max(0, save.currentRun.skillCd?.magic ?? 0) };
}
