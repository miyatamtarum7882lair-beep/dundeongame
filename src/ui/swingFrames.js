// File: src/ui/swingFrames.js
// 攻撃を、なめらかに見せるコマ（2026-12-31）：いまの 2 枚（構え・腕を伸ばした姿）の間と後に入る絵 <攻撃>_more があるときだけ、6 コマで見せる
//   構え → 踏み込み → 腕が半分 → 当たり → 振り抜き → 戻し。絵が無い子・無い向きは、いままでどおり 2 コマ
//   時刻は data/balance/battle.js の heroSwing：当たりのコマは、当たる時刻（数字・音・ヒットストップ）と同じ。絵は、いまある絵から tools/attack-more.mjs が作る
import { B } from '../data/balance.js';

/** 攻撃のはじまりから数えた、6 コマの始まる秒（wind：腕が出る秒。踏み込んでから振る技では、長い） */
export function moreTimes(wind) {
  const S = B.heroSwing, hit = wind + S.hit - S.wind;
  return [0, wind - S.more.step, wind, hit, hit + S.more.follow, hit + S.more.back];
}

/** いま見せるコマ。間の絵が無ければ null */
export function moreFrame(tags, action) {
  const more = tags[`${action.tag}_more`];
  if (!more) return null;
  const at = moreTimes(action.swing ?? B.heroSwing.wind).findLastIndex((sec) => action.elapsed >= sec - 1e-6);
  return at <= 0 ? tags[action.tag].from : Math.min(more.to, more.from + at - 1);
}
