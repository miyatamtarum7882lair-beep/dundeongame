// File: src/battle/enemyStats.js
import { ENEMIES_BY_ID } from '../data/enemies.js';

// ダンジョンに入るたびに Lv1 から。この冒険で吸って上がった分（persistent.enemyLevels。ダンジョンに入るときに消える）だけを足す
// 敵の最大 HP はレベルで上がる（enemyMaxHp）。硬さは受けるダメージの倍率（battle/combatElite.js）
export function enemyLevel(raceId, floor, persistent, B) {
  const base = 1;
  const raceBonus = persistent.enemyLevels?.[raceId] ?? 0;
  // 冒険のたびに戻る種族レベル（この冒険で吸って上がった分）だけを足す。育った能力・負け癖などは、レベル以外で効く
  return base + raceBonus;
}

/** 敵の最大 HP：レベルで上がる（主人公の攻撃は最大 HP の割合で入るので、硬さは受けるダメージの倍率で。battle/combatElite.js） */
export function enemyMaxHp(level, B) {
  return B.enemy.baseHp + B.enemy.hpPerLevel * Math.max(0, level - 1);
}

/** 敵のレベルが n 上がった：最大 HP も上がり、増えた分だけ HP も増える */
export function enemyLevelUp(u, n, B) {
  if (!(n > 0)) return;
  u.level += n;
  const add = B.enemy.hpPerLevel * n;
  u.maxHp += add;
  u.hp = Math.min(u.maxHp, u.hp + add);
}

/** EXP needed for the next absorbed-experience level. */
export function enemyExpNeeded(level, B) {
  const E = B.enemy;
  return Math.max(1, E.expBase + E.expPerLevel * Math.max(0, level - 1));
}
