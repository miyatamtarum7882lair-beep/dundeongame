// File: src/battle/drainLevel.js
// 敵のレベルによる、ドレインの基礎値の伸び。Lv1 で ×1、1 レベルごとに B.battle.drainPerEnemyLevel ずつ増える（上限あり）
export function enemyLevelDrainMul(level, B) {
  const per = B.battle.drainPerEnemyLevel ?? 0;
  const cap = B.battle.drainLevelMulMax ?? Infinity;
  return Math.min(cap, 1 + per * Math.max(0, (level ?? 1) - 1));
}

/** 何人かで吸うとき：平均のレベルで */
export function unitsLevelDrainMul(units, B) {
  if (!units?.length) return 1;
  return units.reduce((s, u) => s + enemyLevelDrainMul(u.level, B), 0) / units.length;
}
