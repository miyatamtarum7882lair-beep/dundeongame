// File: src/battle/stackedFall.js
// 永続デバフ「重なる堕落」：ほかの永続デバフの数に応じて深まる（balance.stackedFall）。
//   深いほど、一度に吸われる経験値が大きくなる（レベルによる換算の代わり。堕ちているほど、一度に何万も）
//   数えるのは、永続デバフの欄に並ぶもの（癖・蓄積デバフの永続段階）。重なる堕落そのものは数えない
import { collectDebuffs } from '../ui/debuffPanel.js';

/** いくつ重なっているか、何段か、吸われる経験値の倍率、次の段まで */
export function stackedFallInfo(persistent, B, list = null) {
  const S = B.stackedFall;
  const all = list ?? collectDebuffs(persistent, { ...B, debuffPanel: { ...B.debuffPanel, maxRows: Infinity } });
  const count = all.filter((d) => d.id !== 'stackedFall' && !d.id.startsWith('resonance:')).length;   // 系統の共鳴は数えない
  const stage = S.at.filter((n) => count >= n).length;
  return {
    count,
    stage,
    max: S.at.length,
    mul: stage > 0 ? S.expMul[stage - 1] : 1,
    next: S.at[stage] ?? null
  };
}
