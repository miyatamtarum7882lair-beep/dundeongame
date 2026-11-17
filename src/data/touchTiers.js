// File: src/data/touchTiers.js
// 拳で殴ったとき、チャームポイントに触れてしまう確率の段階（敵ごと・チャームポイントごと）。
//   low（低い）・mid（ふつう）・high（高い）。確率そのものは balance.js の touch.tierRate
//   胸・尻は高め（少なくとも mid）、手・足はふつう、口は低め。その子のその部位が、とても柔らかい（95 以上）と 1 段上、硬め（70 未満）と 1 段下
//   ここに無い子・部位は、TOUCH_TIER_DEFAULT（部位ごと）
//   書き換えて調整してよい（battle/touchRate.js が読む）
export const TOUCH_TIER_DEFAULT = { bust: 'high', hip: 'high', hand: 'mid', foot: 'mid', mouth: 'low' };

export const TOUCH_TIERS = {};
