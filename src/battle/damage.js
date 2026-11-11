// File: src/battle/damage.js
import { clamp } from '../core/util.js';

// ダメージ率。レベル差と乱数（±10%）を掛けて、minRate〜maxRate に収める
export function rollRate(base, minRate, maxRate, levelDiff, B, rng = Math.random) {
  const mul = clamp(1 + B.battle.levelDiffRate * levelDiff, 0.5, 1.8);
  const rand = 0.9 + rng() * 0.2;
  return clamp(base * mul * rand, minRate, maxRate);
}

export function calcDamage(maxHp, rate) {
  return Math.max(1, Math.round(maxHp * rate));
}

export function expNeeded(level, B) {
  const E = B.battle.exp;
  return Math.max(1, Math.round(E.need + E.needPerLevel * (level - 1)));
}

/** 釣り合いの単位（balance.battle.exp.feel）→ 主人公の本物の経験値、の倍率。レベルが高いほど大きい */
export function expScale(level, B) {
  const F = B.battle.exp.feel;
  if (!F) return 1;
  const feel = Math.max(1, F.need + F.needPerLevel * (Math.max(1, level) - 1));
  return expNeeded(level, B) / feel;
}

export function expReward(enemyLevel, B) {
  const E = B.battle.exp;
  return Math.round(E.base + E.perEnemyLevel * enemyLevel);
}