// File: src/battle/rewardPoints.js
import { heroRpMul } from './heroUps.js';
import { rareEquipped } from './rareSkill.js';
import { fallRpMul } from '../data/fallBlessings.js';

/** ポイントの倍率と、着けているレアスキル。負けの場面では、ウェブが空になる前に控えておく（combat.keepRpTerms） */
export function rpTerms(persistent, B) {
  return { cash: heroRpMul(persistent, B), fall: fallRpMul(persistent, B), rare: rareEquipped(persistent) };
}

// 途中で閉じても獲得分は残し、結果には今回増えた分だけを両替も含めて一度に出す。
export function earnRp({ persistent, currentRun }, amount) {
  if (!(amount > 0)) return;
  persistent.rp = (persistent.rp ?? 0) + amount;
  currentRun.earnedRp = (currentRun.earnedRp ?? 0) + amount;
}
