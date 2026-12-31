// File: src/ui/easeLid.js
// 絵の切り替わりをやわらげる、まぶた（2026-12-31。利用者の 3 本めの参考の動画「笑顔の前に目を細める」から）。
//   かわいいポーズ（1 枚の絵）へ、ぱっと替わる前に、立ったまま目を細める。替わったあとは、細めた目から開く。終わって、立ち姿に戻るときも同じ。
//   ゆっくり始まって、ゆっくり終わる（スムーズステップ）。目の枠が無い絵（はじめから目をつぶっている・後ろ姿）は、ui/spriteLife.js が何も重ねない
import { LID, LID_POSE } from './spriteLife.js';

const smooth = (t) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u); };
const NARROW = LID_POSE[LID.low].k;   // 細めた目の、まぶたの下がり（つぶりきらない）

/** 目を細めていく途中の段。t：0（開）〜1（細めきった） */
export function closing(t) {
  const k = smooth(t) * NARROW;
  return k < 0.15 ? LID.open : k < 0.58 ? LID.half : LID.low;
}

/** 細めた目を開いていく途中の段。t：0〜1 */
export function opening(t) {
  if (t >= 1) return LID.open;
  const k = (1 - smooth(t)) * NARROW;
  return k > 0.58 ? LID.rise : k > 0.15 ? LID.riseHalf : LID.wide;
}

/** 2 つの段の、つぶっているほう（まばたきと重なったとき） */
export const lower = (a, b) => ((LID_POSE[a]?.k ?? -1) >= (LID_POSE[b]?.k ?? -1) ? a : b);
