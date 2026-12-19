// File: src/ui/cleavageFx.js
// 谷間の魔女（2026-12-18。battle/girls/academy/cleavageWitch.js）の HUD の演出：
//   深い V のドレスの胸が、濃さの管を左右から挟んで、左下の 2 つのオーブに乗る（2026-12-20。管は、いちばん手前。置き方は ui/tubeBust.js）。
//   ターンがたつほど、深く沈んで、深く挟む（3 段）。レベルのオーブは、胸の下で、少しずつ沈む。
//   毎ターン、谷間が、むにゅっと締まって（オーブが少し細く）、オーブの光（Lv の粒）が、谷間へ吸いこまれていく。
//   終わると、ぷはっと浮かび上がる。そのあと しばらく、オーブは少し小さい（見た目だけ。'restore' で戻る）。
//   胸は、届いた絵（ui/chestArt.js の cleavage）。読みこめるまで・無いときは、色だけ合わせた仮の絵
import { PINK, Bits, ChestSway, clamp01, easeOut, hill, lerp, pill, rgba, wobble } from './academyParts.js';
import { tubeBustGeo, drawTubeBust } from './tubeBust.js';

const SINK = [0, 5, 9, 13];          // 深さごと：レベルのオーブが、胸の下で、沈む量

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
    this.pop = 0;          // 浮かび上がった瞬間（1 → 0）
    this.tease = 0;
    this.small = false;    // 浮かんだあと、少し小さい
    this.smallK = 0;
    this.bits = new Bits();
    this.sway = new ChestSway({ period: 1.0, lag: 0.14, k: 130, c: 7 });   // はさんだまま、こすり合わせるリズムと、遅れてついてくるゆれ
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.bits.length > 0 || this.pop > 0.01 || this.smallK > 0.01;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: cleavage。phase：on・deep・squeeze・tease・off・restore） */
  event({ phase, color = null, depth = null, left = null, lost = 0, small = 0 }) {
    if (color) this.color = color;
    if (left != null) this.left = left;
    if (phase === 'on') { this.on = true; this.depth = depth ?? 1; this.plop = 1; this.small = false; this.sway.kick(110); }
    else if (phase === 'deep') { this.depth = Math.max(this.depth, depth ?? this.depth + 1); this.plop = 0.7; }
    else if (phase === 'squeeze') {
      if (depth != null) this.depth = depth;
      this.squeezeT = 1;
      this.sway.kick(-90);   // 寄せた：ふるん、と持ち上がる
      this.left = Math.max(0, (left ?? this.left + 1) - 1);
      this.motes(6 + 3 * this.depth + Math.min(6, lost));
    } else if (phase === 'tease') this.tease = 1;
    else if (phase === 'off') { if (this.on) this.pop = 1; this.on = false; this.depth = 0; this.small = small > 0; }
    else if (phase === 'restore') this.small = false;
  }

  /** オーブの光の粒が、谷間へ吸いこまれていく */
  motes(n) {
    const a = this.at;
    if (!a) return;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = a.r * (0.2 + Math.random() * 0.5);
      const x = a.x + Math.cos(ang) * r;
      const y = a.y + Math.sin(ang) * r * 0.7 - a.r * 0.2;
      const life = 0.7 + Math.random() * 0.4;
      // 谷間（管を挟んでいる所）へ
      this.bits.add({ kind: i % 3 === 0 ? 'heart' : 'dot', x, y, vx: (a.cx - x) / life, vy: (a.top - a.r * 0.3 - y) / life, life, size: 2.4 + Math.random() * 2, delay: Math.random() * 0.25, color: i % 2 ? '#fff6c8' : PINK.soft });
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
    this.smallK = clamp01(this.smallK + (this.small && !this.on ? 2 : -1.2) * dt);
    this.bits.update(dt);
  }

  /** レベルのオーブの伸び縮み・ずれ（main.js が、ほかの演出の分と掛け合わせる） */
  squash(which) {
    if (which !== 'level') return { sx: 1, sy: 1, dx: 0, dy: 0 };
    const d = Math.min(3, Math.max(0, this.shown));
    const sink = lerp(SINK[Math.floor(d)], SINK[Math.min(3, Math.floor(d) + 1)], d - Math.floor(d)) * this.k;
    const sq = hill(1 - this.squeezeT) * (this.squeezeT > 0 ? 1 : 0);
    const small = 1 - 0.1 * this.smallK;
    const pop = this.pop > 0 ? wobble(1 - this.pop, 3) : 0;
    return {
      sx: (1 - 0.07 * sq * this.k - 0.03 * this.plop) * small * (1 + 0.04 * pop),
      sy: (1 + 0.06 * sq * this.k + 0.04 * this.plop) * small * (1 - 0.04 * pop),
      dx: 0,
      dy: sink + 3 * this.plop * this.k - 9 * pop
    };
  }

  /**
   * 管を左右から挟んで、2 つのオーブに乗る（ui/tubeBust.js）。深さが進むほど、深く沈んで、深く挟む。毎ターン、むにゅっと寄せる。
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: object, web?: object, tube?: object, join?: object, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web = null, tube = null, join = null, labelLeft = null, labelY = null }) {
    if (level && web && this.k > 0.01) {
      const G = tubeBustGeo({ tube, level, web });
      const { R } = G;
      this.at = { ...level, cx: G.cx, top: G.top };
      const a = easeOut(this.k);
      const d = Math.min(3, Math.max(0, this.shown));
      const sq = this.squeezeT > 0 ? hill(1 - this.squeezeT) : 0;
      const y = G.top - R * 0.5 + 4 * d * a + 3 * this.plop - 3 * sq - (1 - a) * 70 + Math.sin(this.t * 2.1) * 1.2;
      const J = this.sway.follow(y, R, y, R * 0.1, R * 0.14);   // 参考の動き：右は、少し遅れて、少し大きく
      const p = clamp01(Math.max(sq, (d / 3) * 0.6) * this.k);
      const wig = 2 * this.tease * Math.sin(this.t * 18);
      drawTubeBust(g, 'cleavage', { tube, join }, {
        G, y, alpha: this.k, color: this.color,
        dy: J.map((j, n) => j.dy + (n ? wig : -wig)),
        pinch: this.on ? J.map((j) => 0.25 + 0.2 * d / 3 + 0.25 * Math.max(0, j.wave) + 0.6 * sq) : 0,
        squeeze: p,
        lift: J.map((j) => 0.8 * Math.max(0, -j.wave) * (1 - p)),
        sx: J.map((j) => (1 - 0.05 * sq) * j.sx), sy: J.map((j) => (1 + 0.04 * sq) * j.sy), glossDy: J.map((j) => -j.lag * 0.3),
        hands: sq > 0.02 ? { grip: sq, alpha: clamp01(sq * 3) } : null   // 締めるあいだだけ、外から寄せる手
      });
    } else if (level) this.at = { ...level, cx: level.x + level.r, top: level.y - level.r };
    this.bits.draw(g);
    // 浮かび上がった瞬間：ぷはっ（小さな輪とハート）
    if (this.pop > 0.01 && level) {
      const k = 1 - this.pop;
      g.save();
      g.globalAlpha *= clamp01(this.pop * 1.4);
      g.strokeStyle = rgba(this.color, 0.8);
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(level.x, level.y - level.r * 0.75, level.r * (0.5 + 0.7 * k), level.r * (0.16 + 0.2 * k), 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `谷間の夜（あと ${this.left}・深さ ${Math.max(1, this.depth)}）`, color: this.color, font: this.font });
  }
}
