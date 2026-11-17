// File: src/data/awakenings.js
// 目覚めた力：その敵だけの能力が、より厄介になる（永続。persistent.awakened[id] = true）。
//   目覚めるきっかけ
//     fence … 盗品の闇取引：その子に盗まれた物を、行商ちゃんに売られる（battle/combatFence.js）
//     event … イベントを達成する（data/events.js。イベントの id と同じ id）
//     feat  … 看板の攻めを、主人公に決める（battle/combatSignature.js の sigFeat）
//   目覚めた子を倒す・その子の誘惑をはねのけると、雪辱ポイントを多めにもらえる（balance.js の awaken）
//   also：同じ力を持つ、もう一人（双子）
//   数値は balance.js の awaken。処理は battle/combatEvents.js（と、それぞれの子の仕組みの中）

export const AWAKENINGS = {};

/** その種族の、目覚めている力 */
export function awakeningsOf(p, speciesId) {
  return Object.entries(AWAKENINGS).filter(([id, a]) => (a.enemy === speciesId || a.also?.includes(speciesId)) && p?.awakened?.[id]).map(([id, a]) => ({ id, ...a }));
}
