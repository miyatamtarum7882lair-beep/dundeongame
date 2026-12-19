// File: src/ui/bustPressFx.js
// のしかかりの化学部長（2026-12-19。battle/girls/academy/pressChemist.js）の HUD の演出：
//   左下の 2 つのオーブの上に、つやのある黒いラテックスに包まれた大きな胸が、上から、ずっしりと乗る（管は、谷間の手前に立ったまま）。
//   段ごとに、少しずつ沈んで、2 つのオーブが、むにゅっと平たく押しつぶされ、オーブの外のふちと管の根もとから、雫が押し出される。
//   最後の段は、ぎゅうっと押しきる（大きな輪と、青いノードの雫）。そのあと、ふっと持ち上がって離れる。
//   誘いを断ると、胸が、オーブのすぐ上で、たぷんと揺れて、帰っていく（乗せない）。
//   胸は、届いた絵（ui/chestArt.js の press。2026-12-20）。読みこめるまで・無いときは、コードで描いた仮の絵。管が約 13cm：胸は、遠近で小さめ（2 つのオーブに、ちょうどまたがる幅）
import { PINK, NODE_BLUE, Bits, Jiggle, Stroke, clamp01, easeOut, pill, rgba, tubeCutout, wobble } from './academyParts.js';
import { chestArt, chestLayer, drawChestBase, drawChestBreast } from './chestArt.js';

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
    this.stroke = new Stroke({ period: 1.3, lag: 0.16 });   // 乗ったまま、ゆっくり体重をかけ直すリズム（2026-12-20）
    this.jig = new Jiggle();   // 胸のゆれ（体の動きに、遅れてついてくる。2026-12-19）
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
    if (phase === 'on') { this.on = true; this.stage = stage ?? 0; this.shown = 0; this.land = 1; this.peek = 0; this.jig.kick(150); }
    else if (phase === 'stage') {
      this.on = true;
      this.stage = stage ?? this.stage + 1;
      this.push = 1;
      this.final = Boolean(final);
      this.jig.kick(final ? 230 : 150);   // 体重をかけた：どむっ、と沈んで、たぷん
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
    this.jig.tick(dt);
    this.stroke.tick(dt, this.on);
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
    const cx = (level.x + web.x) / 2;
    const w = (web.x + web.r) - (level.x - level.r);
    const top = Math.min(level.y - level.r, web.y - web.r);
    this.at = { cx, w, top, level, web };
    const R = w * 0.285;                                  // 胸の丸み
    if (this.k > 0.01) {
      const peek = !this.on && this.peek > 0;
      const a = easeOut(this.k);
      const sink = 15 * this.weight();                    // 段ごとに沈む
      const hit = (this.land > 0 ? wobble(1 - this.land, 3) : 0) + (this.push > 0 ? wobble(1 - this.push, 2.6) * (this.final ? 1.4 : 1) : 0);
      const jig = peek ? Math.sin((PEEK - this.peek) * 9) * 5 * clamp01(this.peek / PEEK) : 0;
      const y = top - R * 0.5 + sink + 4 * Math.max(0, hit) - (1 - a) * 70 - (peek ? 26 : 0) + jig;
      g.save();
      tubeCutout(g, tube, join);
      const sL = this.stroke.at(-1) * R * 0.1;
      const sR = this.stroke.at(1) * R * 0.1;
      const J = this.jig.follow(y + sL, R, y + sR).map((j, i) => ({ ...j, dy: j.dy + (i ? sR : sL) }));
      this.drawBust(g, cx, y, R, a, hit, J);
      g.restore();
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

  /** 黒いラテックスの胸。(cx, cy)：2 つの胸のまん中。上（鎖骨から上）は、薄く消える。sq：つぶれ（＋で平たく） */
  drawBust(g, cx, cy, R, alpha, sq, J = null) {
    if (!(alpha > 0.01)) return;
    const flat = 1 - 0.09 * Math.max(0, sq) - 0.05 * this.weight();
    const wide = 1 + 0.06 * Math.max(0, sq) + 0.04 * this.weight();
    g.save();
    g.globalAlpha *= alpha;
    g.translate(cx, cy);
    g.scale(wide, flat);
    const art = chestArt('press');
    if (art) {   // 届いた絵（2026-12-20）：土台 → 左右の胸（乗っているあいだは、底が平たい形へ）
      drawChestBase(g, art, 0, R * 0.55, R * 4.5);
      const p = this.on ? clamp01(0.3 + 0.7 * this.weight() + 0.5 * Math.max(0, sq)) : 0;
      for (const s of [-1, 1]) {
        const j = J?.[s < 0 ? 0 : 1];
        drawChestBreast(g, art, s * R * 0.95, j?.dy ?? 0, R, s, { press: clamp01(p + 0.25 * this.stroke.at(s)), sx: j?.sx ?? 1, sy: j?.sy ?? 1, glow: rgba(this.color, 0.7), glossDy: -(j?.dy ?? 0) * 0.3 });
      }
      g.restore();
      return;
    }
    // 胸もとから上（薄く消える）
    const fade = g.createLinearGradient(0, -R * 2.0, 0, R * 0.2);
    fade.addColorStop(0, rgba(LATEX.mid, 0));
    fade.addColorStop(0.55, rgba(LATEX.mid, 0.9));
    fade.addColorStop(1, rgba(LATEX.shade, 1));
    g.fillStyle = fade;
    g.shadowColor = rgba(this.color, 0.7);
    g.shadowBlur = 12;
    g.beginPath();
    g.moveTo(-R * 1.2, -R * 2.0);
    g.bezierCurveTo(-R * 1.25, -R * 1.3, -R * 1.95, -R * 0.9, -R * 1.9, 0);
    g.lineTo(R * 1.9, 0);
    g.bezierCurveTo(R * 1.95, -R * 0.9, R * 1.25, -R * 1.3, R * 1.2, -R * 2.0);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    // 左右の胸（黒いつや）
    for (const s of [-1, 1]) {
      const bx = s * R * 0.95;
      const j = J?.[s < 0 ? 0 : 1];
      g.save();
      if (j) { g.translate(bx, j.dy); g.scale(j.sx, j.sy); g.translate(-bx, 0); }   // 遅れてゆれる（左右で、少しずれる）
      const gr = g.createRadialGradient(bx - R * 0.34, -R * 0.42, R * 0.06, bx, 0, R * 1.04);
      gr.addColorStop(0, LATEX.light);
      gr.addColorStop(0.3, LATEX.mid);
      gr.addColorStop(0.82, LATEX.shade);
      gr.addColorStop(1, LATEX.deep);
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(bx, 0, R, R * 1.02, 0, 0, Math.PI * 2);
      g.fill();
      // 彼女の色の、ふちの照り返し（下のふちと、上の外がわ）
      g.strokeStyle = rgba(this.color, 0.85);
      g.lineWidth = 1.8;
      g.beginPath();
      g.arc(bx, 0, R - 1, Math.PI * 0.12, Math.PI * 0.88);
      g.stroke();
      g.strokeStyle = rgba(this.color, 0.5);
      g.lineWidth = 1.4;
      g.beginPath();
      g.arc(bx, 0, R - 1, s < 0 ? Math.PI * 1.05 : Math.PI * 1.6, s < 0 ? Math.PI * 1.4 : Math.PI * 1.95);
      g.stroke();
      // ラテックスのつや：細長い白い帯と、小さな点
      g.strokeStyle = 'rgba(255, 255, 255, 0.82)';
      g.lineCap = 'round';
      g.lineWidth = R * 0.11;
      g.beginPath();
      g.arc(bx, 0, R * 0.7, -Math.PI * 0.9, -Math.PI * 0.58);
      g.stroke();
      g.fillStyle = 'rgba(255, 255, 255, 0.9)';
      g.beginPath();
      g.ellipse(bx - R * 0.02, -R * 0.74, R * 0.07, R * 0.045, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      g.lineWidth = R * 0.06;
      g.beginPath();
      g.arc(bx, 0, R * 0.82, Math.PI * 0.08, Math.PI * 0.32);
      g.stroke();
      g.restore();
    }
    // まん中のファスナー（胸もとから谷間へ）
    g.strokeStyle = 'rgba(210, 200, 225, 0.75)';
    g.lineWidth = 1.4;
    g.setLineDash?.([2, 2]);
    g.beginPath();
    g.moveTo(0, -R * 1.7);
    g.lineTo(0, -R * 0.62);
    g.stroke();
    g.setLineDash?.([]);
    g.fillStyle = 'rgba(230, 222, 240, 0.9)';
    g.beginPath();
    g.roundRect(-2.2, -R * 0.66, 4.4, 9, 2);
    g.fill();
    g.restore();
  }
}
