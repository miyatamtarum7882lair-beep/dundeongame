// File: src/ui/bustPressFx.js
// のしかかりの化学部長（2026-12-19。battle/girls/academy/pressChemist.js）の HUD の演出：
//   つやのある黒いラテックスに包まれた大きな胸が、上から降りてきて、濃さの管を左右から挟み、左下の 2 つのオーブに、ずっしりと乗る（管は、いちばん手前。置き方は ui/tubeBust.js）。
//   段ごとに、少しずつ沈んで、2 つのオーブが、むにゅっと平たく押しつぶされ、オーブの外のふちと管の根もとから、雫が押し出される。
//   最後の段は、ぎゅうっと押しきる（大きな輪と、青いノードの雫）。そのあと、ふっと持ち上がって離れる。
//   誘いを断ると、胸が、オーブのすぐ上で、たぷんと揺れて、帰っていく（乗せない）。
//   胸は、届いた絵（ui/chestArt.js の press。2026-12-20）。読みこめるまで・無いときは、色だけ合わせた仮の絵。管が約 13cm：胸は、遠近で小さめ（2 つのオーブに、ちょうどまたがる幅）
import { PINK, NODE_BLUE, Bits, ChestSway, clamp01, easeOut, pill, rgba, wobble } from './academyParts.js';
import { tubeBustGeo, drawTubeBust } from './tubeBust.js';

const LATEX = { light: '#9585aa', mid: '#3b2d49', shade: '#1d1626', deep: '#0c0911' };
const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };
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
    this.shown = 0;        // 沈みぐあい（段へ、なめらかに）
    this.land = 0;         // 乗った瞬間（1 → 0）
    this.push = 0;         // 体重をかけた瞬間（1 → 0）
    this.final = false;
    this.peek = 0;         // 乗せずに、揺らすだけ（PEEK → 0）
    this.bits = new Bits();
    this.sway = new ChestSway({ period: 1.3, lag: 0.16 });   // 乗ったまま、ゆっくり体重をかけ直すリズムと、遅れてついてくるゆれ
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.bits.length > 0 || this.push > 0.01;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: bustPress。phase：on・stage・tease・off） */
  event({ phase, color = null, stage = null, max = null, final = false, nodes = 0 }) {
    if (color) this.color = color;
    if (max != null && max > 0) this.max = max;
    if (phase === 'on') { this.on = true; this.stage = stage ?? 0; this.shown = 0; this.land = 1; this.peek = 0; this.sway.kick(150); }
    else if (phase === 'stage') {
      this.on = true;
      this.stage = stage ?? this.stage + 1;
      this.push = 1;
      this.final = Boolean(final);
      this.sway.kick(final ? 230 : 150);   // 体重をかけた：どむっ、と沈んで、たぷん
      this.squirt(final ? 12 : 3 + 2 * this.stage, nodes);
    } else if (phase === 'tease') { if (!this.on) this.peek = PEEK; }
    else if (phase === 'off') { this.on = false; this.stage = 0; }
  }

  /** 押し出される雫：オーブの外のふちと、管の根もとから */
  squirt(n, nodes = 0) {
    const A = this.at;
    if (!A) return;
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1;
      const o = side < 0 ? A.level : A.web;
      const mid = i % 5 === 4;   // ときどき、管の根もとから
      const a = mid ? -Math.PI / 2 + (Math.random() - 0.5) * 0.9 : (side < 0 ? Math.PI : 0) - side * (0.25 + Math.random() * 0.7);
      const sp = 70 + Math.random() * 120;
      this.bits.add({
        kind: i % 4 === 3 ? 'heart' : 'drop',
        x: mid ? A.cx + (Math.random() - 0.5) * 16 : o.x + side * o.r * 0.92,
        y: mid ? A.top + 2 : o.y - o.r * (0.25 + Math.random() * 0.35),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40, g: 430, life: 0.7 + Math.random() * 0.4, size: 2.8 + Math.random() * 2.4, color: i % 3 ? '#fff6fb' : PINK.soft
      });
    }
    for (let i = 0; i < nodes; i++) {
      this.bits.add({ kind: 'dot', x: A.web.x + A.web.r * 0.8, y: A.web.y - A.web.r * 0.5, vx: 90 + Math.random() * 60, vy: -150 - Math.random() * 50, g: 420, life: 1.0, size: 4.5, color: NODE_BLUE });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.sway.tick(dt, this.on);
    this.peek = Math.max(0, this.peek - dt);
    this.k = clamp01(this.k + (this.on || this.peek > 0 ? 4 : -2.6) * dt);
    this.shown += (this.stage - this.shown) * Math.min(1, dt * 6);
    this.land = Math.max(0, this.land - dt * 2.2);
    this.push = Math.max(0, this.push - dt * 1.8);
    this.bits.update(dt);
  }

  /** 体重のかかりぐあい 0〜1 */
  weight() {
    return clamp01(this.shown / Math.max(1, this.max));
  }

  /** 2 つのオーブ：乗られて、段ごとに平たくなる。体重をかけた瞬間、むにゅっ */
  squash() {
    if (!this.on && this.push <= 0.01) return ONE;
    const rest = this.on ? 0.035 * easeOut(this.k) + 0.085 * this.weight() : 0;
    const hit = (this.land > 0 ? 0.07 * wobble(1 - this.land, 3) : 0) + (this.push > 0 ? (this.final ? 0.12 : 0.07) * wobble(1 - this.push, 2.6) : 0);
    const press = rest + hit;
    return { sx: 1 + press * 0.55, sy: 1 - press, dx: 0, dy: 20 * rest + 6 * Math.max(0, hit) };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, web: { x: number, y: number, r: number }, tube?: object, join?: object, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web, tube = null, join = null, labelLeft = null, labelY = null }) {
    if (!level || !web) return;
    const G = tubeBustGeo({ tube, level, web });
    const { cx, w, top, R } = G;
    this.at = { cx, w, top, level, web };
    if (this.k > 0.01) {
      const peek = !this.on && this.peek > 0;
      const a = easeOut(this.k);
      const sink = 15 * this.weight();                    // 段ごとに沈む
      const hit = (this.land > 0 ? wobble(1 - this.land, 3) : 0) + (this.push > 0 ? wobble(1 - this.push, 2.6) * (this.final ? 1.4 : 1) : 0);
      const jig = peek ? Math.sin((PEEK - this.peek) * 9) * 5 * clamp01(this.peek / PEEK) : 0;
      const y = top - R * 0.5 + sink + 4 * Math.max(0, hit) - (1 - a) * 70 - (peek ? 26 : 0) + jig;
      // 管を左右から挟んで、2 つのオーブに乗る（ui/tubeBust.js）。乗っているあいだ、段ごとに、深く挟む。体重をかけ直す拍で、底がつぶれる
      const J = this.sway.follow(y, R, y, R * 0.1);
      const p = this.on ? clamp01(0.3 + 0.7 * this.weight() + 0.5 * Math.max(0, hit)) : 0;
      const flat = 1 - 0.09 * Math.max(0, hit) - 0.05 * this.weight();
      const wide = 1 + 0.06 * Math.max(0, hit) + 0.04 * this.weight();
      drawTubeBust(g, 'press', { tube, join }, {
        G, y, alpha: a, color: this.color, skin: LATEX,
        dy: J.map((j) => j.dy),
        pinch: J.map((j) => (this.on ? 0.35 + 0.5 * this.weight() + 0.3 * Math.max(0, j.wave) + 0.4 * Math.max(0, hit) : 0)),
        press: J.map((j) => clamp01(p + 0.25 * j.wave)),
        lift: J.map((j) => (this.on ? 0.9 * Math.max(0, -j.wave) * (1 - p) : 0)),
        sx: J.map((j) => j.sx * wide), sy: J.map((j) => j.sy * flat), glossDy: J.map((j) => -j.dy * 0.3),
        hands: this.on ? { grip: J.map((j) => clamp01(p * 0.6 + 0.5 * Math.max(0, j.wave))) } : null
      });
      // 体重をかけた瞬間の、桃色の輪
      if (this.push > 0.02) {
        const u = 1 - this.push;
        g.save();
        g.globalAlpha *= (1 - u) * 0.8;
        g.strokeStyle = rgba(this.color, 0.9);
        g.lineWidth = this.final ? 3 : 2;
        g.beginPath();
        g.ellipse(cx, top + 8, w * (0.3 + 0.36 * u), 7 + (this.final ? 20 : 12) * u, 0, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
    }
    this.bits.draw(g);
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `乳圧 ${this.stage}/${this.max} 段`, color: this.color, font: this.font });
  }
}
