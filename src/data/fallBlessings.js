// File: src/data/fallBlessings.js
// 堕ちるほど得るもの。堕ち度（corruption.js の段階 0〜5）に応じて、
//   ・拠点の報酬（雪辱ポイント）が増える
//   ・段階ごとの特別な能力（恩恵）
// 恩恵は「与えるダメージ」「脱出に必要なクリック数」には触れない。
import { corruptionState, bestFallLevel } from './corruption.js';
import { rareRpMul } from '../battle/rareSkill.js';

export function fallLevel(persistent) {
  return corruptionState(persistent).level;
}

// 段階ごとの恩恵（その段階以上で、ずっと効く）
export const FALL_BLESSINGS = [
  { level: 1, id: 'sweetBreath', name: '甘い呼吸', desc: '誘いを受け入れるたびに、我慢が 5% 戻る' },
  { level: 3, id: 'drownJoy', name: '溺れる悦び', desc: '吸われた経験値が、少しお金になる（1 階 40 G まで）' },
  { level: 4, id: 'sweetCoins', name: '甘い小銭', desc: '拾うお金 +30%' },
  { level: 5, id: 'fallenGrace', best: true, name: '堕落の祝福', desc: 'ステージの始めに、アイテムを 1 つもらえる' }
];

/** 堕ち度の代償・ずっと続く変化（段階ごと。lv はいまの段階） */
export function fallCosts(lv, B) {
  return [
    { name: '甘い世界', desc: 'BGM が甘く変わり、画面の縁が桃色に染まる', on: lv > 0 },
  ];
}

export function hasBlessing(persistent, id) {
  const b = FALL_BLESSINGS.find((x) => x.id === id);
  return Boolean(b) && (b.best ? bestFallLevel(persistent) : fallLevel(persistent)) >= b.level;
}

// 雪辱ポイントの倍率
export function fallRpMul(persistent, B) {
  return (1 + B.fall.rpPerLevel * fallLevel(persistent)) * rareRpMul(persistent, B);   // レアスキル「雪辱の誓い」も、ここで
}
