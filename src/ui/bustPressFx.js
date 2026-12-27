// File: src/ui/bustPressFx.js
// のしかかりの化学部長（2026-12-19。battle/girls/academy/pressChemist.js）の HUD の演出：
//   つやのある黒いラテックスに包まれた大きな胸が、上から降りてきて、濃さの管の下のほうを、左右から包む（置き方は ui/tubeBust.js。オーブには、乗せない。2026-12-20）。
//   はさんだ所の管は、胸に隠れる。はさんでいない上のほうは、そのまま見える。胸は、管を包んだまま、上下にこすり上げる。
//   段ごとに、こする幅が大きく・速くなって、谷間の上から、ハートが、管をのぼっていく（管の中身が、濃くなる）。
//   最後の段は、ぎゅうっと、しごききる（大きな輪）。そのあと、ふっと持ち上がって離れる。
//   誘いを断ると、胸が、管の両わきで、たぷんと揺れて、帰っていく（はさまない）。
//   胸は、届いた絵（ui/chestArt.js の press）。読みこめるまで・無いときは、色だけ合わせた仮の絵
import { PINK, Bits, ChestSway, easeOut, pill, rgba, wobble } from './academyParts.js';
import { tubeBustGeo, drawTubeBust } from './tubeBust.js';
import { clamp01 } from '../core/util.js';

const LATEX = { light: '#9585aa', mid: '#3b2d49', shade: '#1d1626', deep: '#0c0911' };
const PEEK = 1.4;

export class BustPressFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;            // 見えぐあい
    this.t = 0;
    this.color = '#ff5f8f';
    this.stage = 0;
    this.max = 3;
    this.shown = 0;        // こする強さ（段へ、なめらかに）
    this.land = 0;         // はさんだ瞬間（1 → 0）
    this.push = 0;         // 1 段強くした瞬間（1 → 0）
    this.final = false;
    this.peek = 0;         // はさまずに、揺らすだけ（PEEK → 0）
    this.bits = new Bits();
    this.sway = new ChestSway({ period: 1.3, lag: 0.12, shape: 'press' });   // 2026-12-23：周期 1.0 → 1.3 秒（テンポを落とす）。lag 0.04 → 0.12：左右に小さな位相差を入れて、同時の単調さを減らす   // 2026-12-20（13）：左右は、ほぼ同時（測ると、ひとりの左右の胸は、ずれ 0）。すとんと下ろして、下で長く押しつける形。   // 2026-12-20（12）：1.2 → 1.0 秒（参考用です の動画は、まん中が 0.8 秒。段が進むと、ここから 1.5 倍まで速くなる）。   // はさんだまま、こすり上げるリズム（右が少し遅れる）と、遅れてついてくるゆれ
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.bits.length > 0 || this.push > 0.01;
  }

  /** 管を、はさんでいる（そのあいだ、管は小さくなる。ui/tubeBust.js の pinchTubeH） */
  pinching() {
    return this.on;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: bustPress。phase：on・stage・tease・off） */
  event({ phase, color = null, stage = null, max = null, final = false }) {
    if (color) this.color = color;
    if (max != null && max > 0) this.max = max;
    if (phase === 'on') { this.on = true; this.stage = stage ?? 0; this.shown = 0; this.land = 1; this.peek = 0; this.sway.kick(150); }
    else if (phase === 'stage') {
      this.on = true;
      this.stage = stage ?? this.stage + 1;
      this.push = 1;
      this.final = Boolean(final);
      this.sway.kick(final ? -230 : -150);   // 強くこすり上げた：ぐいっ、と上がって、たぷん
      this.rise(final ? 14 : 4 + 2 * this.stage);
    } else if (phase === 'tease') { if (!this.on) this.peek = PEEK; }
    else if (phase === 'off') { this.on = false; this.stage = 0; }
  }

  /** こすられて、濃くなる：谷間の上から、ハートが、管をのぼっていく */
  rise(n) {
    const A = this.at;
    if (!A) return;
    for (let i = 0; i < n; i++) {
      const life = 0.6 + Math.random() * 0.4;
      this.bits.add({
        kind: i % 3 === 2 ? 'dot' : 'heart', delay: i * 0.04,
        x: A.cx + (Math.random() - 0.5) * A.tw * 0.7, y: A.out + Math.random() * 6,
        vx: (Math.random() - 0.5) * 16, vy: (A.tip - A.out - 6) / life, life, size: 2.8 + Math.random() * 2.4, color: i % 3 ? '#fff6fb' : PINK.soft
      });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.sway.tick(dt, this.on, 1 + 0.8 * this.weight());   // 2026-12-20（13）：いちばん速いとき 1 往復 0.56 秒（測った、中盤の速さ 0.4〜0.57 秒）。   // 段が進むほど、速く
    this.peek = Math.max(0, this.peek - dt);
    this.k = clamp01(this.k + (this.on || this.peek > 0 ? 4 : -2.6) * dt);
    this.shown += (this.stage - this.shown) * Math.min(1, dt * 6);
    this.land = Math.max(0, this.land - dt * 2.2);
    this.push = Math.max(0, this.push - dt * 1.8);
    this.bits.update(dt);
  }

  /** こする強さ 0〜1 */
  weight() {
    return clamp01(this.shown / Math.max(1, this.max));
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, web: { x: number, y: number, r: number }, tube?: object, join?: object, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web, tube = null, join = null, labelLeft = null, labelY = null }) {
    if (!level || !web) return;
    const G = tubeBustGeo({ tube, level, web });
    const { cx, w, R } = G;
    const tipY = tube ? tube.y : G.rest - R * 2.4;
    this.at = { cx, tw: G.tw, tip: tipY, out: Math.max(tipY + 8, G.rest - R * 0.7) };
    if (this.k > 0.01) {
      const peek = !this.on && this.peek > 0;
      const a = easeOut(this.k);
      const wt = this.weight();
      const hit = (this.land > 0 ? wobble(1 - this.land, 3) : 0) + (this.push > 0 ? wobble(1 - this.push, 2.6) * (this.final ? 1.4 : 1) : 0);
      const jig = peek ? Math.sin((PEEK - this.peek) * 9) * 5 * clamp01(this.peek / PEEK) : 0;
      const y = G.rest - 5 * Math.max(0, hit) - (1 - a) * 70 - (peek ? 26 : 0) + jig;
      // 管の下のほうを包んで、こすり上げる（ui/tubeBust.js）。段ごとに、こする幅が大きい。上がる拍で、持ち上げた形・下がる拍で、底がつぶれた形
      const amp = R * (0.12 + 0.12 * wt);
      const J = this.sway.follow(y, R, y, amp, amp * 1.15);
      const p = this.on ? clamp01(0.35 + 0.65 * wt + 0.4 * Math.max(0, hit)) : 0;
      drawTubeBust(g, 'press', { tube, join }, {
        G, y, alpha: a, color: this.color, skin: LATEX, pattern: 'press',
        dy: J.map((j) => j.dy),
        pinch: J.map((j) => (this.on ? 0.4 + 0.4 * wt + 0.2 * Math.max(0, j.wave) + 0.3 * Math.max(0, hit) : 0)),
        press: J.map((j) => clamp01(Math.max(0, j.wave) * (0.6 + 0.4 * wt))),   // 2026-12-20（14）：下ろした拍は、こすり下ろした形へ、しっかり替える（前は、半分まで）
        deep: J.map((j) => j.deep),
        wave: J.map((j) => j.wave), waveAt: (i, dl) => this.sway.waveLag(i ? 1 : -1, dl),   // 2026-12-25：帯変形用（符号付き波と、遅れ評価）
        squeeze: p,
        lift: J.map((j) => (this.on ? 0.9 * Math.max(0, -j.wave) * (1 - 0.5 * p) : 0)),
        sx: J.map((j) => j.sx * (1 - 0.04 * p)), sy: J.map((j) => j.sy * (1 + 0.03 * p)), glossDy: J.map((j) => -j.lag * 0.3),
        hands: this.on ? { grip: J.map((j) => clamp01(p * 0.6 + 0.5 * Math.max(0, -j.wave))) } : null
      });
      // 1 段強くした瞬間の、桃色の輪（谷間）
      if (this.push > 0.02) {
        const u = 1 - this.push;
        g.save();
        g.globalAlpha *= (1 - u) * 0.8;
        g.strokeStyle = rgba(this.color, 0.9);
        g.lineWidth = this.final ? 3 : 2;
        g.beginPath();
        g.ellipse(cx, y - R * 0.2, w * (0.12 + 0.3 * u), 7 + (this.final ? 20 : 12) * u, 0, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
    }
    this.bits.draw(g);
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `乳圧 ${this.stage}/${this.max} 段`, color: this.color, font: this.font });
  }
}
