// File: src/battle/drainLevel.js
// 敵のレベルによる、ドレインの基礎値の伸び。Lv1 で ×1、1 レベルごとに B.battle.drainPerEnemyLevel ずつ増える（上限あり）
export function enemyLevelDrainMul(level, B) {
  const per = B.battle.drainPerEnemyLevel ?? 0;
  const cap = B.battle.drainLevelMulMax ?? Infinity;
  return Math.min(cap, 1 + per * Math.max(0, (level ?? 1) - 1));
}

/**
 * 我慢の削り方の、敵のレベルによる伸び（2026-12-03）：なだらかに。はじめはゆるやかに上がり、max へ少しずつ近づく（経験値のドレインは enemyLevelDrainMul のまま）
 *   1 + (max − 1) × (1 − e^(−(Lv−1)/scale))。scale 260・max 3：Lv51 ×1.35・Lv168 ×1.95・Lv300 ×2.37・Lv600 ×2.80（前は Lv168 で ×3 に張りつき）
 */
export function enemyLevelMpMul(level, B) {
  const C = B.battle.mpLevelCurve;
  if (!C) return enemyLevelDrainMul(level, B);
  const x = Math.max(0, (level ?? 1) - 1);
  return 1 + ((C.max ?? 3) - 1) * (1 - Math.exp(-x / Math.max(1, C.scale ?? 260)));
}

/** 我慢の削り方の、スキルウェブの伸び（2026-12-03）：なだらかに。×m を 1 + ln(m)·soft に（×1.5→×1.41・×2→×1.69・×3→×2.10） */
export function softWebMul(m, B) {
  const k = B.battle.mpWebSoft ?? 0;
  if (!(m > 1) || !(k > 0)) return m;
  return 1 + Math.log(m) * k;
}

/** 何人かで吸うとき：平均のレベルで */
export function unitsLevelDrainMul(units, B) {
  if (!units?.length) return 1;
  return units.reduce((s, u) => s + enemyLevelDrainMul(u.level, B), 0) / units.length;
}
