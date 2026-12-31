// File: src/battle/heroBlade.js
// Combat のメソッド群：主人公の刃（剣・槍）の演出を出す（2026-12-31。絵は ui/fx/blade.js・色と形は data/bladeLooks.js）
//   ・腕の動きに合わせる：heroSwing.wind 秒で腕が出て、刃が走りはじめ、heroSwing.hit 秒で当たる（前は、腕が出る前に当たっていた）
//   ・続けて振ると、下から・上からと、向きが入れ替わる。連撃の最後の一撃と、会心・とどめは大きい
import { BLADE_COLORS } from '../data/bladeLooks.js';

export const hasBlade = (weapon) => Object.hasOwn(BLADE_COLORS, weapon);

export const heroBladeMethods = {
  /** 主人公の腕が出るまで・当たるまでの秒（d：その一撃の、はじまり） */
  swingTimes(d = 0) {
    const S = this.B.heroSwing;
    return { out: d + S.wind, hit: d + S.hit, shot: d + S.shot };
  },

  /**
   * 刃を 1 振り。at 刃が走りはじめる秒・to 当たる所（ワールドの座標）・dx, dy 振る向き（−1〜1）
   *   shape 'cut' 三日月（剣）／'great' 大きな三日月／'wide' 薙ぎ払い／'whirl' ぐるりと 1 周／'pierce' 突き（槍）
   */
  blade({ at = 0, to, dx, dy, look = 'sword', shape = null, size = 1 }) {
    const n = (this.bladeCount = (this.bladeCount ?? -1) + 1);
    const e = { type: 'blade', delay: at, from: this.body(this.exp.hero), x: to.x, y: to.y, dx: Math.sign(dx), dy: Math.sign(dy), look, shape: shape ?? (look === 'spear' ? 'pierce' : 'cut'), size, flip: n % 2 === 0 };
    if (this.bladeHold) this.bladeHold.push(e);
    else this.fx(e);
  },

  /** 連撃の途中か、最後の一撃かは、叩いたあとに決まる：それまで、刃を出さずにためておく（同じ瞬間のうちに出す） */
  bladeGather() {
    if (!this.comboChain) this.bladeCount = -1;   // 新しい連撃は、いつも下から
    this.bladeHold = [];
  },

  bladeRelease(last = false) {
    const held = this.bladeHold ?? [];
    this.bladeHold = null;
    const end = held.at(-1);
    if (last && end) { end.size = Math.max(end.size, 1.1); if (end.shape === 'cut') end.shape = 'great'; else end.size = 1.5; end.look = 'finish'; }
    for (const e of held) this.fx(e);
  }
};
