// File: src/ui/recoil.js
// 叩かれた子が、すぐ反撃するとき：のけぞりを見せてから、攻撃の姿に替える（2026-12-31）
//   しくみの上では、主人公の番と女の子の番が、同じ瞬間に始まる。前は、攻撃の姿が一瞬出てから、のけぞっていた
//   ずらすのは、姿だけ。当たりの時刻・数字・音・番の長さは、変えない（data/balance/battle.js の heroSwing.recoil）
import { B } from '../data/balance.js';

/** 自分からする姿。stop（続く姿をやめる）も、同じだけ待たせる：始まる前に、やめてしまわないように */
const OWN = /^(attack|skill|charm|cast|bind_|stop)/;

/**
 * 'anim' の知らせを、あと何秒待ってから見せるか。view：その子の見た目（due 当たる時刻を覚える）・now ゲームの中の時刻
 *   順番に当たるスキルで、当たるのがずっと先なら、待たない（弓と杖も：反撃のほうが、先に届く）。ほんとうに拘束している姿は、ここを通らない（dungeonView.holdPose）
 */
export function recoilWait(view, now, { tag, delay = 0 }) {
  if (tag === 'hit') { view.due = now + delay; return delay; }
  const S = B.heroSwing, left = (view.due ?? -Infinity) - now;   // 当たるまで（マイナスは、当たってから）
  if (!OWN.test(tag) || left > S.hit + S.dash + 0.01 || left + S.recoil <= delay) return delay;
  return left + S.recoil;
}
