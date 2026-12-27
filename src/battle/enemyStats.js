// File: src/battle/enemyStats.js

// ダンジョンに入るたびに Lv1 から。この冒険で吸って上がった分（persistent.enemyLevels。ダンジョンに入るときに消える）だけを足す
// 敵の最大 HP は、その階で決まる（enemy.hpBase × 階の増え幅。exploration.spawnEnemy）。レベルでは増えない。
//   硬さは受けるダメージの倍率（battle/combatElite.js）
export function enemyLevel(raceId, floor, persistent, B) {
  const base = 1;
  const raceBonus = persistent.enemyLevels?.[raceId] ?? 0;
  // 冒険のたびに戻る種族レベル（この冒険で吸って上がった分）だけを足す。育った能力・負け癖などは、レベル以外で効く
  return base + raceBonus;
}

/** 回復の量の倍率：ボスは、最大 HP が大きい分だけ「何割か戻る」が大きくなりすぎるので、少なくする（2026-12-28） */
export const healShare = (u, B) => (u.boss ? B.enemy.bossHealMul ?? 1 : 1);

/** 敵のレベルが n 上がった：最大 HP は変わらない（倒すまでの手数は、階で決まる）。上がった分だけ、少し回復する */
export function enemyLevelUp(u, n, B) {
  if (!(n > 0)) return;
  u.level += n;
  const rate = Math.min(B.enemy.levelUpHealCap ?? Infinity, (B.enemy.levelUpHeal ?? 0) * n);   // 一気に育っても、回復は levelUpHealCap まで
  u.hp = Math.min(u.maxHp, u.hp + Math.round(u.maxHp * rate * healShare(u, B)));
}

/** EXP needed for the next absorbed-experience level. */
export function enemyExpNeeded(level, B) {
  const E = B.enemy;
  return Math.max(1, E.expBase + E.expPerLevel * Math.max(0, level - 1));
}
