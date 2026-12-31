// File: src/ui/tubeMotion.js
// 管の底を動かさずに伸び縮みさせる。オーブだけを寄せ、ウェブや左右の枝の継ぎ目には触れない。
import { B } from '../data/balance.js';
import { clamp01 } from '../core/util.js';

const T = B.tubeGauge;
const smooth = (t) => t * t * (3 - 2 * t);

// mp は我慢。限界では mp が最大に戻るので、割合を見る前に大きいほうに決める。
export function tubeScale(ratio, limit = false) {
  return limit || ratio <= T.largeAt ? { w: T.largeW, h: T.largeH } : { w: 1, h: 1 };
}

export class TubeMotion {
  constructor() {
    this.reset();
  }

  reset() {
    this.size = this.start = this.target = this.travel = 0;
    this.elapsed = T.resizeSec;
    this.hitAge = T.reboundSec;
    this.strength = 0;
    this.returnFrom = 0;
    this.returnAge = T.returnSec;
  }

  update(dt, { ratio, limit, pct, drop = 0 }) {
    const goal = tubeScale(ratio, limit).w > 1 ? 1 : 0;
    if (goal !== this.target) {
      // 回復で向きが変わっても、いま見えている太さから動く。
      this.start = this.size;
      this.target = goal;
      this.elapsed = 0;
    }
    this.elapsed = Math.min(T.resizeSec, this.elapsed + dt);
    const u = this.elapsed / T.resizeSec;
    this.size = this.start + (goal - this.start) * smooth(u);

    // 連続した小さな増加には追従し、とどめなどで一気に進んだときだけ速度を抑える。
    if (limit) {
      const step = dt / T.approachSec;
      this.travel += Math.max(-step, Math.min(step, pct / 100 - this.travel));
      this.returnFrom = this.travel;
      this.returnAge = 0;
    } else if (this.travel > 0) {
      this.returnAge += dt;
      this.travel = this.returnFrom * (1 - smooth(clamp01(this.returnAge / T.returnSec)));
    }

    // 縦に縮むぶん横へ逃がす。時刻から直接求め、コマ数の差で弾みが増えないようにする。
    if (drop > 0) {
      this.strength = Math.min(1, 0.24 + drop * 4);
      this.hitAge = 0;
    }
    this.hitAge += dt;
    const age = clamp01(this.hitAge / T.reboundSec);
    const impact = this.strength * Math.sin(age * 3 * Math.PI) * (1 - age) ** 3;
    const bend = 0.12 * impact + 0.05 * (goal - this.start) * Math.sin(2 * Math.PI * u) * Math.sin(Math.PI * u);
    return {
      w: (1 + (T.largeW - 1) * this.size) * (1 + bend),
      h: (1 + (T.largeH - 1) * this.size) / Math.sqrt(1 + bend),
      size: this.size, approach: this.travel, bend
    };
  }
}

// 管の左下の丸みとオーブの輪の最短距離を使う。管の幅が変わっても縁の外で止める。
export function orbOffset({ x, y, r }, tubeX, bottom, width, approach) {
  const dx = tubeX - width / 2 + T.corner - x;
  const dy = bottom - T.corner - y;
  const distance = Math.hypot(dx, dy);
  const contact = r + T.corner + T.rim + T.stroke / 2 + T.gap;
  const k = clamp01(approach) * Math.max(0, distance - contact) / Math.max(1, distance);
  return { dx: dx * k, dy: dy * k };
}
