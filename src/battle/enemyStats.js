// File: src/battle/enemyStats.js
import { ENEMIES_BY_ID } from '../data/enemies.js';

// ダンジョンに入るたびに Lv1 から。この冒険で吸って上がった分（persistent.enemyLevels。ダンジョンに入るときに消える）だけを足す
// 階や格の強さは、レベルではなく HP の倍率（enemyMaxHp）で出す
export function enemyLevel(raceId, floor, persistent, B) {
  const base = 1;
  const raceBonus = persistent.enemyLevels?.[raceId] ?? 0;
  // 冒険のたびに戻る種族レベル（この冒険で吸って上がった分）だけを足す。育った能力・負け癖などは、レベル以外で効く
  return base + raceBonus;
}

export function enemyMaxHp(level, B, rank = 'basic', floor = 1) {
  const E = B.enemy;
  const mul = (E.rankHpMul?.[rank] ?? 1) * (1 + (E.floorHpPerFloor ?? 0) * Math.max(0, floor - 1));
  return Math.round((E.baseHp + E.hpPerLevel * (level - 1)) * mul);
}

/** EXP needed for the next absorbed-experience level. */
export function enemyExpNeeded(level, B) {
  const E = B.enemy;
  return Math.max(1, E.expBase + E.expPerLevel * Math.max(0, level - 1));
}
