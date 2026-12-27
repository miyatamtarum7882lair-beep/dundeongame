// File: src/ui/cleavageFx.js
// 谷間の魔女（2026-12-18。battle/girls/academy/cleavageWitch.js）の HUD の演出：
//   深い V のドレスの胸が、濃さの管の下のほうを、左右から包む（置き方は ui/tubeBust.js。オーブには、さわらない。2026-12-20）。
//   ターンがたつほど、管が、谷間に深く沈む（3 段。胸が、管の上のほうまで包んで、見えている管が短くなる）。
//   毎ターン、谷間が、むにゅっと締まって、こすり上げ、谷間の上から、ハートが、管をのぼっていく（管の中身が、濃くなる）。
//   終わると、ぷはっと、管が谷間から出る。
//   胸は、届いた絵（ui/chestArt.js の cleavage）。読みこめるまで・無いときは、色だけ合わせた仮の絵
import { PINK, Bits, ChestSway, easeOut, hill, pill, rgba } from './academyParts.js';
import { tubeBustGeo, drawTubeBust } from './tubeBust.js';
import { clamp01 } from '../core/util.js';

const DEEP = 0.05;  // 深さ 1 つごとに、胸が、管の上のほうへ包む量（丸みの半径の何倍か。管は、もう上 1 割しか出ていないので、少しずつ）

export class CleavageFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;            // 胸が出ている度合い
    this.t = 0;
    this.color = '#ff7ad0';
    this.depth = 0;        // 目ざす深さ（1〜3）
    this.shown = 0;        // 見えている深さ（なめらかに）
    this.left = 0;
    this.squeezeT = 0;     // むにゅっ（1 → 0）
    this.plop = 0;         // 沈んだ瞬間（1 → 0）
    this.pop = 0;          // 谷間から出た瞬間（1 → 0）
    this.tease = 0;
    this.bits = new Bits();
    this.sway = new ChestSway({ period: 1.3, lag: 0.13, k: 85, c: 3.8, shape: 'press' });   // 2026-12-23：周期 1.0 → 1.3 秒（テンポを落とす）。lag 0.05 → 0.13：左右に小さな位相差   // 2026-12-22：柔らかく（減衰比 約 0.21）   // 2026-12-20（13）：左右は、ほぼ同時・下で長く押しつける形。   // はさんだまま、こすり合わせるリズムと、遅れてついてくるゆれ
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.bits.length > 0 || this.pop > 0.01;
  }

  /** 管を、はさんでいる（そのあいだ、管は小さくなる。ui/tubeBust.js の pinchTubeH） */
  pinching() {
    return this.on;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: cleavage。phase：on・deep・squeeze・tease・off） */
  event({ phase, color = null, depth = null, left = null }) {
    if (color) this.color = color;
    if (left != null) this.left = left;
    if (phase === 'on') { this.on = true; this.depth = depth ?? 1; this.plop = 1; this.sway.kick(110); }
    else if (phase === 'deep') { this.depth = Math.max(this.depth, depth ?? this.depth + 1); this.plop = 0.7; }
    else if (phase === 'squeeze') {
      if (depth != null) this.depth = depth;
      this.squeezeT = 1;
      this.sway.kick(-90);   // 寄せて、こすり上げた：ふるん、と持ち上がる
      this.left = Math.max(0, (left ?? this.left + 1) - 1);
      this.motes(5 + 3 * this.depth);
    } else if (phase === 'tease') this.tease = 1;
    else if (phase === 'off') { if (this.on) this.pop = 1; this.on = false; this.depth = 0; }
  }

  /** こすられて、濃くなる：谷間の上から、ハートが、管をのぼっていく */
  motes(n) {
    const a = this.at;
    if (!a) return;
    for (let i = 0; i < n; i++) {
      const life = 0.6 + Math.random() * 0.4;
      this.bits.add({ kind: i % 3 === 0 ? 'dot' : 'heart', delay: Math.random() * 0.25, x: a.cx + (Math.random() - 0.5) * a.tw * 0.7, y: a.out + Math.random() * 6, vx: (Math.random() - 0.5) * 14, vy: (a.tip - a.out - 6) / life, life, size: 2.4 + Math.random() * 2, color: i % 2 ? '#fff6c8' : PINK.soft });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.sway.tick(dt, this.on);
    this.k = clamp01(this.k + (this.on ? 3 : -3.5) * dt);
    this.shown += (this.depth - this.shown) * Math.min(1, dt * 5);
    this.squeezeT = Math.max(0, this.squeezeT - dt * 1.6);
    this.plop = Math.max(0, this.plop - dt * 2);
    this.pop = Math.max(0, this.pop - dt * 1.5);
    this.tease = Math.max(0, this.tease - dt * 1.4);
    this.bits.update(dt);
  }

  /**
   * 管の下のほうを、左右から包む（ui/tubeBust.js）。深さが進むほど、上のほうまで包む。毎ターン、むにゅっと寄せて、こすり上げる。
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: object, web?: object, tube?: object, join?: object, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web = null, tube = null, join = null, labelLeft = null, labelY = null }) {
    this.ring = null;
    if (level && web) {
      const G = tubeBustGeo({ tube, level, web });
      const { R } = G;
      const tipY = tube ? tube.y : G.rest - R * 2.4;
      const a = easeOut(this.k);
      const d = Math.min(3, Math.max(0, this.shown));
      const sq = this.squeezeT > 0 ? hill(1 - this.squeezeT) : 0;
      const y = G.rest + R * DEEP - R * DEEP * Math.max(0, d - 1) * a + 3 * this.plop - R * 0.12 * sq - (1 - a) * 70 + Math.sin(this.t * 2.1) * 1.2;
      this.at = { cx: G.cx, tw: G.tw, tip: tipY, out: Math.max(tipY + 8, y - R * 0.7) };
      this.ring = { x: G.cx, y: y - R * 0.6, r: R * 0.5 };
      if (this.k > 0.01) {
        const J = this.sway.follow(y, R, y, R * 0.14, R * 0.18);   // 参考の動き：右は、少し遅れて、少し大きく
        const p = clamp01(Math.max(sq, (d / 3) * 0.6) * this.k);
        const wig = 2 * this.tease * Math.sin(this.t * 18);
        drawTubeBust(g, 'cleavage', { tube, join }, {
          G, y, alpha: this.k, color: this.color, pattern: 'drape',
          dy: J.map((j, n) => j.dy + (n ? wig : -wig)),
          pinch: this.on ? J.map((j) => 0.35 + 0.25 * d / 3 + 0.2 * Math.max(0, j.wave) + 0.5 * sq) : 0,
          squeeze: p,
          press: J.map((j) => 0.9 * Math.max(0, j.wave) * (1 - p)),   // 2026-12-20（14）：下ろした拍の形・下で止まっているあいだの、沈みきった形
          deep: J.map((j) => j.deep * (1 - p)),
          wave: J.map((j) => j.wave), waveAt: (i, dl) => this.sway.waveLag(i ? 1 : -1, dl),   // 2026-12-25：帯変形用（符号付き波と、遅れ評価）
          lift: J.map((j) => 0.8 * Math.max(0, -j.wave) * (1 - p)),
          sx: J.map((j) => (1 - 0.05 * sq) * j.sx), sy: J.map((j) => (1 + 0.04 * sq) * j.sy), glossDy: J.map((j) => -j.lag * 0.3),
          hands: this.on ? { grip: J.map((j) => clamp01(Math.max(sq, 0.2 + 0.45 * Math.max(0, j.wave)))) } : null   // 外から寄せる手（2026-12-20（12）：はさんでいるあいだ、ずっと。押す拍と、締めるときに、指が沈む）
        });
      }
    }
    this.bits.draw(g);
    // 谷間から出た瞬間：ぷはっ（小さな輪）
    if (this.pop > 0.01 && this.ring) {
      const k = 1 - this.pop;
      const o = this.ring;
      g.save();
      g.globalAlpha *= clamp01(this.pop * 1.4);
      g.strokeStyle = rgba(this.color, 0.8);
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(o.x, o.y, o.r * (0.5 + 0.7 * k), o.r * (0.16 + 0.2 * k), 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `谷間の夜（あと ${this.left}・深さ ${Math.max(1, this.depth)}）`, color: this.color, font: this.font });
  }
}
