// File: src/battle/touchRate.js
// 拳で殴ったとき、チャームポイントに触れてしまう確率（さわり率）。
//   その子のチャームポイントごとの段階（data/touchTiers.js：low / mid / high）の確率（balance.js の touch.tierRate）を平均したものが、その子の基本のさわり率
//   触れてしまったときに、どの部位に触れたかは、段階の高い部位ほど選ばれやすい（胸・尻は高め）
//   ここに、技能・武器・装飾品（heroBonus.touchChanceAdd）・永続能力「触れたら最後」・相乗効果「柔らかさ自慢」が足される（combatHero.js）
import { TOUCH_TIERS, TOUCH_TIER_DEFAULT } from '../data/touchTiers.js';
import { charmAttrsOf } from '../data/charmAttrs.js';
import { ENEMIES_BY_ID } from '../data/enemies.js';

export const TOUCH_TIER_NAMES = { low: '低い', mid: 'ふつう', high: '高い' };

/** その子の、その部位の段階 */
export function touchTierOf(raceId, attr) {
  return TOUCH_TIERS[raceId]?.[attr] ?? TOUCH_TIER_DEFAULT[attr] ?? 'mid';
}

/** その子のチャームポイントごとの段階と確率 [{ attr, tier, rate }] */
export function touchProfile(raceId, B) {
  let attrs = charmAttrsOf(raceId).filter((a) => a !== 'all');
  if (!attrs.length) {
    const a = ENEMIES_BY_ID[raceId]?.attr;
    attrs = [a && a !== 'all' ? a : 'mouth'];
  }
  return attrs.map((attr) => {
    const tier = touchTierOf(raceId, attr);
    return { attr, tier, rate: B.touch.tierRate[tier] ?? B.touch.tierRate.mid };
  });
}

/** その子の基本のさわり率（チャームポイントの確率の平均） */
export function baseTouchRate(raceId, B) {
  const list = touchProfile(raceId, B);
  return list.reduce((s, x) => s + x.rate, 0) / list.length;
}

/** 触れてしまった部位（段階の高い部位ほど選ばれやすい） */
export function pickTouchAttr(raceId, B, rnd = Math.random) {
  const list = touchProfile(raceId, B);
  let r = rnd() * list.reduce((s, x) => s + x.rate, 0);
  for (const x of list) if ((r -= x.rate) < 0) return x.attr;
  return list[list.length - 1].attr;
}
