// File: src/data/bindPatterns.js
// 拘束中のドレインの「リズム」。拘束技ごとに、吸う間隔と1回の量、演出が違う。
//   間隔が長いほど1回の量が多い（毎秒あたりも少し多め）。短い間隔は、継続的に吸い続ける
//   口のキス拘束   vacuum   0.4 秒ごとに吸い続ける（バキュームキス）
//   胸             squeeze / smother  ゆっくり押しつぶす
//   手             stroke   なでるように
//   尻             heavy（多い）/ grind  重く、間をおいて
//   足             rhythm（多い。電気あんま）/ stomp  一定間隔で小刻みに
//   それ以外       steady   基本の間隔
// skills.js の bindPattern で技ごとに指定できる（無ければ部位と技IDから決まる）
import { SKILL_DEFS } from './skills.js';
import { isKissBind } from './kissSounds.js';

export const BIND_PATTERNS = {
  steady: { everySec: 1.2, amountMul: 1.0, label: '' },
  vacuum: { everySec: 0.4, amountMul: 1.05, label: 'ちゅうぅ……' },
  squeeze: { everySec: 2.4, amountMul: 1.2, label: 'むぎゅっ' },
  smother: { everySec: 3.2, amountMul: 1.3, label: 'むにゅぅ……' },
  stroke: { everySec: 1.6, amountMul: 1.05, label: 'すりっ' },
  heavy: { everySec: 3.6, amountMul: 1.35, label: 'ずしっ♡' },
  grind: { everySec: 2.0, amountMul: 1.1, label: 'ぐりぐり' },
  rhythm: { everySec: 0.6, amountMul: 0.95, label: 'ぶるぶる' },
  stomp: { everySec: 3.0, amountMul: 1.3, label: 'ぎゅうっ' }
};

// 技IDから、同じ部位でも違いが出るように決める（毎回同じ結果）
function hash(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

export function bindPatternIdFor(skillId, attr) {
  const def = SKILL_DEFS[skillId];
  if (def?.bindPattern && BIND_PATTERNS[def.bindPattern]) return def.bindPattern;
  const r = hash(skillId ?? '');
  const a = def?.attr ?? attr;
  if (a === 'mouth') return isKissBind(skillId) ? 'vacuum' : 'steady';
  if (a === 'bust') return r < 0.6 ? 'squeeze' : 'smother';
  if (a === 'hand') return 'stroke';
  if (a === 'hip') return r < 0.75 ? 'heavy' : 'grind';
  if (a === 'foot') return r < 0.75 ? 'rhythm' : 'stomp';
  return 'steady';
}

export function bindPatternFor(skillId, attr) {
  const id = bindPatternIdFor(skillId, attr);
  return { id, ...BIND_PATTERNS[id] };
}
