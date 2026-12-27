// File: src/ui/hipSwayFx.js
// 腰振りの舞姫（2026-12-18。battle/girls/academy/hipSwayDancer.js）の HUD の演出：
//   濃さの管の右で、お尻（後ろ姿・腰の金の鎖とコイン）が、ゆらり、ゆらりと揺れる。管は、底を支点に、振り子のように揺れて、
//   揺れの端にくるたび、管の先から、とろみの雫が振り出される（決めの一振りは、青いノードの雫も）。
//   画面は揺らさない（揺れるのは、お尻と管だけ）。主人公は覆わない（HUD の左下のまとまりの中）。
//   体は、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：お尻は、遠近で小さめ（幅 150 ほど）
import { SKIN, PINK, NODE_BLUE, Bits, hill, pill, rgba } from './academyParts.js';
import { clamp01 } from '../core/util.js';

const GOLD = '#ffd36b';
const GOLD_DARK = '#b8802a';
const SWING_SEC = 1.0;      // ひと振りの長さ
const MAX_ANGLE = 0.2;      // 管の揺れ（ラジアン）

export class HipSwayFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;            // 出ている度合い
    this.t = 0;
    this.left = 0;
    this.color = '#ff7ab0';
    this.swing = null;     // { t, side, final, shot }
    this.hip = 0;          // お尻の横のずれ（−1〜1。＋が右）
    this.angle = 0;        // 管の揺れ（振り子）
    this.angleV = 0;
    this.jiggle = 0;       // ほっぺの、ぷるん
    this.jiggleV = 0;
    this.pause = 0;        // くいっと止まっている残り
    this.soloT = 0;        // その場かぎりの ひと振り：出ている残り
    this.bits = new Bits();
    this.tip = null;       // 管の先（描いたときの場所）
  }

  active() {
    return this.k > 0.01 || this.bits.length > 0 || Math.abs(this.angle) > 0.002;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: hipSway。phase：on・tick・swing・pause・off） */
  event({ phase, color = null, left = null, side = 1, final = false, solo = false }) {
    if (color) this.color = color;
    if (left != null) this.left = left;
    if (phase === 'on') { this.on = true; this.pause = 0; }
    else if (phase === 'swing') {
      this.swing = { t: 0, side: side >= 0 ? 1 : -1, final: Boolean(final), shot: false };
      this.pause = 0;
      if (solo) this.soloT = 1.6;
    } else if (phase === 'pause') this.pause = 1.2;
    else if (phase === 'off') { this.on = false; this.swing = null; }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.soloT = Math.max(0, this.soloT - dt);
    this.pause = Math.max(0, this.pause - dt);
    const show = this.on || this.soloT > 0;
    this.k = clamp01(this.k + (show ? 3.2 : -3.2) * dt);
    // お尻の揺れ：ゆらり、ゆらり（止められているあいだは、止まる）。ひと振りのあいだは、大きく
    let want = this.pause > 0 || !show ? 0 : 0.3 * Math.sin(this.t * 3.2);
    if (this.swing) {
      const s = this.swing;
      s.t += dt;
      const u = s.t / SWING_SEC;
      want = s.side * hill(u) * (s.final ? 1 : 0.8);
      if (!s.shot && u >= 0.5) { s.shot = true; this.shoot(s); }
      if (u >= 1) this.swing = null;
    }
    this.hip += (want - this.hip) * Math.min(1, dt * 12);
    // 管：お尻に合わせて揺れる振り子（ばね。少し遅れて、行きすぎて、戻る）
    const target = this.hip * MAX_ANGLE;
    this.angleV += ((target - this.angle) * 70 - this.angleV * 7) * dt;
    this.angle += this.angleV * dt;
    if (!show && !this.swing && Math.abs(this.angle) < 0.004 && Math.abs(this.angleV) < 0.02) { this.angle = 0; this.angleV = 0; }
    // ほっぺの、ぷるん（お尻の動きに、遅れてついてくる）
    this.jiggleV += ((this.hip - this.jiggle) * 120 - this.jiggleV * 9) * dt;
    this.jiggle += this.jiggleV * dt;
    this.bits.update(dt);
  }

  /** 揺れの端：管の先から、雫が振り出される */
  shoot({ side, final }) {
    const p = this.tip;
    if (!p) return;
    const n = final ? 7 : 4;
    for (let i = 0; i < n; i++) {
      const sp = 120 + Math.random() * 120;
      const a = -Math.PI / 2 + side * (0.5 + Math.random() * 0.7);
      this.bits.add({ kind: 'drop', x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 520, life: 0.9 + Math.random() * 0.3, size: 3 + Math.random() * 2.2, delay: i * 0.03, color: '#fff6fb' });
    }
    for (let i = 0; i < (final ? 5 : 2); i++) {
      const a = -Math.PI / 2 + side * (0.2 + Math.random() * 0.9);
      this.bits.add({ kind: 'heart', x: p.x, y: p.y, vx: Math.cos(a) * 70, vy: Math.sin(a) * 90, g: 60, life: 0.9, size: 3.4, color: i % 2 ? PINK.main : PINK.soft });
    }
    if (final) for (let i = 0; i < 2; i++) {   // 決めの一振り：ウェブのノードの雫も
      const a = -Math.PI / 2 + side * (0.6 + 0.3 * i);
      this.bits.add({ kind: 'drop', x: p.x, y: p.y, vx: Math.cos(a) * 190, vy: Math.sin(a) * 190, g: 520, life: 1.1, size: 4.2, delay: 0.05 * i, color: NODE_BLUE });
    }
  }

  /** 管の揺れ（src/app：densityGauge.draw の swing・管に付く ほかの演出の回転） */
  tubeSwing() {
    return this.angle;
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ tube: { x: number, y: number, w: number, h: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { tube, labelLeft = null, labelY = null }) {
    if (!tube) return;
    // 管の先（揺れた先）
    const px = tube.x + tube.w / 2;
    const py = tube.y + tube.h;
    this.tip = { x: px + Math.sin(this.angle) * tube.h, y: py - Math.cos(this.angle) * tube.h };
    if (this.k > 0.01) this.drawHips(g, tube);
    this.bits.draw(g);
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `腰振り（あと ${this.left}）`, color: this.color, font: this.font });
  }

  /** お尻（後ろ姿）。管の右。腰の金の鎖とコイン */
  drawHips(g, tube) {
    const W = 150;                         // お尻の幅
    const cx = tube.x + tube.w + 30 + W / 2 + this.hip * 22;
    const cy = tube.y + tube.h * 0.46;
    const r = W * 0.29;                    // ほっぺの丸み
    const tilt = this.hip * 0.12;
    const j = this.jiggle - this.hip;      // 遅れのぶん（ぷるん）
    g.save();
    g.globalAlpha *= this.k;
    g.translate(cx, cy - 70);
    g.rotate(tilt);
    g.translate(-cx, -(cy - 70));
    // 影の輪郭（からだ全体）：腰 → お尻 → 太もも（上と下は、薄く消える）
    const body = () => {
      g.beginPath();
      g.moveTo(cx - W * 0.27, cy - 92);
      g.bezierCurveTo(cx - W * 0.3, cy - 60, cx - W * 0.56, cy - 34, cx - W * 0.52, cy + 6);
      g.bezierCurveTo(cx - W * 0.5, cy + 44, cx - W * 0.4, cy + 70, cx - W * 0.36, cy + 104);
      g.lineTo(cx - W * 0.04, cy + 104);
      g.bezierCurveTo(cx - W * 0.03, cy + 70, cx - W * 0.01, cy + 50, cx, cy + 40);
      g.bezierCurveTo(cx + W * 0.01, cy + 50, cx + W * 0.03, cy + 70, cx + W * 0.04, cy + 104);
      g.lineTo(cx + W * 0.36, cy + 104);
      g.bezierCurveTo(cx + W * 0.4, cy + 70, cx + W * 0.5, cy + 44, cx + W * 0.52, cy + 6);
      g.bezierCurveTo(cx + W * 0.56, cy - 34, cx + W * 0.3, cy - 60, cx + W * 0.27, cy - 92);
      g.closePath();
    };
    const fade = g.createLinearGradient(0, cy - 92, 0, cy + 104);
    fade.addColorStop(0, rgba(SKIN.mid, 0));
    fade.addColorStop(0.16, rgba(SKIN.mid, 1));
    fade.addColorStop(0.74, rgba(SKIN.shade, 1));
    fade.addColorStop(1, rgba(SKIN.shade, 0));
    body();
    g.shadowColor = rgba(this.color, 0.7);
    g.shadowBlur = 14;
    g.fillStyle = fade;
    g.fill();
    g.shadowBlur = 0;
    g.save();
    body();
    g.clip();
    // ほっぺ（2 つの丸み。ぷるんと遅れて揺れる）
    for (const s of [-1, 1]) {
      const bx = cx + s * W * 0.245 + j * 7;
      const by = cy + 8 + Math.abs(j) * 3 * s * Math.sign(j || 1);
      const gr = g.createRadialGradient(bx - r * 0.3, by - r * 0.4, r * 0.1, bx, by, r * 1.12);
      gr.addColorStop(0, SKIN.light);
      gr.addColorStop(0.5, SKIN.mid);
      gr.addColorStop(0.9, SKIN.shade);
      gr.addColorStop(1, rgba(SKIN.deep, 0.9));
      g.fillStyle = gr;
      g.beginPath();
      g.ellipse(bx, by, r * (1 + 0.05 * Math.abs(j)), r * 1.06, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255, 255, 255, 0.5)';
      g.beginPath();
      g.ellipse(bx - r * 0.32, by - r * 0.46, r * 0.24, r * 0.12, -0.6, 0, Math.PI * 2);
      g.fill();
    }
    // 割れ目と、下の丸みの影
    g.strokeStyle = SKIN.line;
    g.lineWidth = 1.6;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx + j * 2, cy - 26);
    g.quadraticCurveTo(cx + j * 5, cy + 10, cx, cy + 40);
    g.stroke();
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(cx + s * W * 0.245 + j * 7, cy + 8, r * 1.0, s > 0 ? 0.25 : Math.PI - 1.2, s > 0 ? 1.2 : Math.PI - 0.25);
      g.stroke();
    }
    // 細い桃色の下着（T の字）
    g.strokeStyle = this.color;
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(cx - W * 0.5, cy - 30);
    g.quadraticCurveTo(cx, cy - 14, cx + W * 0.5, cy - 30);
    g.moveTo(cx, cy - 20);
    g.lineTo(cx + j * 3, cy + 4);
    g.stroke();
    g.restore();
    // 腰の金の鎖と、コイン（揺れに遅れて、しゃらん）
    const chain = (t) => ({ x: cx + (t - 0.5) * W * 1.06, y: cy - 40 + Math.sin(t * Math.PI) * 15 });
    g.strokeStyle = GOLD;
    g.lineWidth = 2;
    g.shadowColor = 'rgba(255, 211, 107, 0.8)';
    g.shadowBlur = 5;
    g.beginPath();
    for (let i = 0; i <= 16; i++) { const p = chain(i / 16); if (i === 0) g.moveTo(p.x, p.y); else g.lineTo(p.x, p.y); }
    g.stroke();
    g.shadowBlur = 0;
    for (let i = 1; i <= 7; i++) {
      const p = chain(i / 8);
      const sw = -this.jiggle * 0.6 + Math.sin(this.t * 5 + i) * 0.08;
      const len = 7 + (i % 2) * 4;
      const ex = p.x + Math.sin(sw) * len;
      const ey = p.y + Math.cos(sw) * len;
      g.strokeStyle = GOLD_DARK;
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(ex, ey);
      g.stroke();
      g.fillStyle = GOLD;
      g.beginPath();
      g.arc(ex, ey + 3, 3.2, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    // まん中のハートの飾り
    { const p = chain(0.5); g.fillStyle = PINK.hot; g.beginPath(); g.arc(p.x, p.y, 3.4, 0, Math.PI * 2); g.fill(); g.strokeStyle = GOLD; g.lineWidth = 1.2; g.stroke(); }
    g.restore();
    // 管に当たる側の、やわらかい光（お尻が管に寄ったとき）
    if (this.hip < -0.2) {
      const a = clamp01((-this.hip - 0.2) / 0.6) * this.k;
      const gx = tube.x + tube.w + 6;
      const gy = cy - 6;
      const gl = g.createRadialGradient(gx, gy, 2, gx, gy, 34);
      gl.addColorStop(0, rgba(PINK.pale, 0.6 * a));
      gl.addColorStop(1, rgba(PINK.pale, 0));
      g.fillStyle = gl;
      g.beginPath();
      g.arc(gx, gy, 34, 0, Math.PI * 2);
      g.fill();
    }
  }
}
