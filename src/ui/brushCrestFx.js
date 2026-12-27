// File: src/ui/brushCrestFx.js
// 淫紋の書道教師（2026-12-18。battle/girls/academy/brushSensei.js）の HUD の演出：
//   濃さの管の上に、太い筆が、淫紋を一画ずつ書く（5 画：ハートの左・右、左の羽、右の羽、下へのびる尾）。
//   書き上がると、紋が、とくん、とくん、と脈打つ（明るさが、ゆっくり満ち引きする。点滅はさせない）。
//   果てると、紋が光って（収穫）、墨が流れるように下へ消える。書きかけが乾くと、色が抜けて、粉になる。
//   誘いを断ると、筆先が、宙に「ざこ」と書いて、消す。
//   紋は、管といっしょに揺れる（src/app が、管の揺れの中で draw を呼ぶ）。筆は、コードで描いた仮の絵（管が約 13cm：穂は 3cm ほど）
import { PINK, Bits, bezierPts, easeOut, heart, pill, rgba, strokePartial } from './academyParts.js';
import { clamp01 } from '../core/util.js';

const STROKE_SEC = 0.42;
// 紋の形（まん中が 0,0。横 −1〜1・縦 −1.2〜1.5 くらい）。1 画ずつ
const STROKES = [
  // 1：ハートの左
  [...bezierPts([0, 0.55], [-0.95, -0.05], [-0.62, -0.95], [0, -0.38], 14)],
  // 2：ハートの右
  [...bezierPts([0, -0.38], [0.62, -0.95], [0.95, -0.05], [0, 0.55], 14)],
  // 3：左の羽（外へ巻く）
  [...bezierPts([-0.5, -0.05], [-1.25, -0.1], [-1.3, -0.95], [-0.82, -0.98], 10), ...bezierPts([-0.82, -0.98], [-0.6, -0.98], [-0.62, -0.72], [-0.8, -0.74], 5).slice(1)],
  // 4：右の羽
  [...bezierPts([0.5, -0.05], [1.25, -0.1], [1.3, -0.95], [0.82, -0.98], 10), ...bezierPts([0.82, -0.98], [0.6, -0.98], [0.62, -0.72], [0.8, -0.74], 5).slice(1)],
  // 5：下へのびる尾（ひし形の飾りつき）
  [{ x: 0, y: 0.55 }, { x: 0, y: 0.95 }, { x: -0.2, y: 1.15 }, { x: 0, y: 1.38 }, { x: 0.2, y: 1.15 }, { x: 0, y: 0.95 }]
];

export class BrushCrestFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;
    this.t = 0;
    this.color = '#ff6fa0';
    this.strokes = 0;      // 書き終えた画数
    this.max = 5;
    this.done = false;
    this.writing = null;   // { i, t }：いま書いている画
    this.queue = [];       // これから書く画
    this.doneT = 0;        // 書き上がった瞬間の光
    this.harvestT = 0;     // 収穫の光
    this.gone = null;      // { t, why, strokes }：消えていく紋
    this.air = null;       // { t, text }：宙の「ざこ」
    this.brush = { x: 0, y: 0, k: 0 };   // 筆先の場所・出ている度合い
    this.bits = new Bits();
  }

  active() {
    return this.k > 0.01 || Boolean(this.gone) || Boolean(this.air) || this.bits.length > 0 || this.brush.k > 0.01;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: crest。phase：stroke・done・harvest・air・off） */
  event({ phase, color = null, strokes = null, max = null, why = null, text = null }) {
    if (color) this.color = color;
    if (max != null) this.max = max;
    if (phase === 'stroke') {
      if (!this.on) { this.on = true; this.strokes = 0; this.done = false; this.queue = []; this.writing = null; this.gone = null; }
      const upto = Math.min(STROKES.length, Math.max(1, Math.round(((strokes ?? this.strokes + 1) / Math.max(1, this.max)) * STROKES.length)));
      const from = Math.max(this.strokes, ...this.queue.map((i) => i + 1), this.writing ? this.writing.i + 1 : 0);
      for (let i = from; i < upto; i++) this.queue.push(i);
      this.count = strokes ?? this.count ?? 0;
    } else if (phase === 'done') { this.done = true; this.doneT = 1; this.burst(8); }
    else if (phase === 'harvest') { this.harvestT = 1.6; this.burst(16); }
    else if (phase === 'air') this.air = { t: 0, text: text ?? 'ざこ' };
    else if (phase === 'off') {
      if (this.on) this.gone = { t: 0, why: why ?? 'wash', strokes: Math.max(this.strokes, this.writing ? this.writing.i : 0) };
      this.on = false;
      this.done = false;
      this.strokes = 0;
      this.queue = [];
      this.writing = null;
      this.count = 0;
    }
  }

  burst(n) {
    const c = this.center;
    if (!c) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 30 + Math.random() * 70;
      this.bits.add({ kind: 'heart', x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, g: -10, life: 0.9 + Math.random() * 0.4, size: 3 + Math.random() * 2, color: i % 2 ? this.color : PINK.pale });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.k = clamp01(this.k + (this.on ? 4 : -4) * dt);
    this.doneT = Math.max(0, this.doneT - dt * 1.2);
    this.harvestT = Math.max(0, this.harvestT - dt);
    if (!this.writing && this.queue.length) this.writing = { i: this.queue.shift(), t: 0 };
    if (this.writing) {
      this.writing.t += dt;
      if (this.writing.t >= STROKE_SEC) { this.strokes = Math.max(this.strokes, this.writing.i + 1); this.writing = null; }
    }
    const brushOn = Boolean(this.writing) || this.queue.length > 0 || (this.air && this.air.t < 0.9);
    this.brush.k = clamp01(this.brush.k + (brushOn ? 6 : -3) * dt);
    if (this.gone && (this.gone.t += dt) > 1.3) this.gone = null;
    if (this.air && (this.air.t += dt) > 1.7) this.air = null;
    this.bits.update(dt);
  }

  /** 紋の置き場所（管のまん中より少し上。幅は、管より少し広い） */
  geo(tube) {
    const s = Math.max(15, tube.w * 0.62);
    return { x: tube.x + tube.w / 2, y: tube.y + tube.h * 0.44, s };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ tube: { x: number, y: number, w: number, h: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { tube, labelLeft = null, labelY = null }) {
    if (!tube) return;
    const c = this.geo(tube);
    this.center = c;
    const P = (p) => ({ x: c.x + p.x * c.s, y: c.y + p.y * c.s });
    let tip = null;
    // 消えていく紋：墨が流れる・乾いて粉になる
    if (this.gone) {
      const { t, why, strokes } = this.gone;
      const k = t / 1.3;
      g.save();
      g.lineCap = 'round';
      g.lineJoin = 'round';
      g.globalAlpha *= clamp01(1 - k);
      g.strokeStyle = why === 'dry' ? '#b9a9b4' : this.color;
      g.lineWidth = 2.6 * (1 - 0.5 * k);
      for (let i = 0; i < Math.min(strokes, STROKES.length); i++) {
        const pts = STROKES[i].map((p, n) => {
          const q = P(p);
          if (why === 'dry') return { x: q.x + Math.sin(n * 12.9 + i) * 6 * k, y: q.y + 10 * k * k };
          return { x: q.x + Math.sin(q.y * 0.3 + i) * 2 * k, y: q.y + (30 + 50 * ((n * 7 + i * 3) % 5) / 5) * k * k };   // 墨が、筋になって流れ落ちる
        });
        strokePartial(g, pts, 1);
      }
      g.restore();
    }
    if (this.k > 0.01) {
      g.save();
      g.globalAlpha *= this.k;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      // 脈（書き上がった紋）：ゆっくり満ち引き
      const pulse = this.done ? 0.5 + 0.5 * Math.sin(this.t * 3.6) : 0;
      const glow = 6 + 10 * pulse + 14 * this.doneT + 18 * clamp01(this.harvestT);
      for (const pass of [0, 1]) {
        g.shadowColor = this.color;
        g.shadowBlur = pass === 0 ? glow : 0;
        g.strokeStyle = pass === 0 ? rgba(this.color, 0.95) : rgba('#ffffff', 0.55 + 0.3 * pulse);
        g.lineWidth = pass === 0 ? 3.2 + 0.8 * pulse + 1.4 * this.doneT : 1.1;
        for (let i = 0; i < STROKES.length; i++) {
          const pts = STROKES[i].map(P);
          if (i < this.strokes) strokePartial(g, pts, 1);
          else if (this.writing?.i === i) { const tp = strokePartial(g, pts, easeOut(this.writing.t / STROKE_SEC)); if (pass === 0) tip = tp; }
        }
      }
      g.shadowBlur = 0;
      // まん中の小さなハート（書き上がると灯る）
      if (this.done) heart(g, c.x, c.y + 0.02 * c.s, c.s * (0.2 + 0.04 * pulse), rgba('#ffffff', 0.85));
      g.restore();
    }
    // 宙に「ざこ」
    if (this.air) {
      const { t, text } = this.air;
      const ax = tube.x + tube.w + 46;
      const ay = tube.y + tube.h * 0.3;
      g.save();
      g.font = `900 26px ${this.font}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      const shown = Math.min(text.length, Math.floor(t / 0.35) + 1);
      g.globalAlpha *= t < 1.1 ? 1 : clamp01(1 - (t - 1.1) / 0.6);
      g.shadowColor = this.color;
      g.shadowBlur = 8;
      g.fillStyle = PINK.pale;
      g.strokeStyle = PINK.ink;
      g.lineWidth = 3;
      const s = text.slice(0, shown);
      g.strokeText(s, ax, ay);
      g.fillText(s, ax, ay);
      g.restore();
      if (t < 0.9) tip = { x: ax + 13 + 26 * Math.min(text.length - 1, Math.floor(t / 0.35)) + 8 * Math.sin(t * 20), y: ay + 6 * Math.cos(t * 17) };   // 筆先は、いま書いている字の上
    }
    // 筆（穂先が、いま書いている所をなぞる）
    if (tip) { this.brush.x = tip.x; this.brush.y = tip.y; }
    else if (this.brush.k <= 0.01) { this.brush.x = c.x + 20; this.brush.y = c.y - 10; }
    if (this.brush.k > 0.01) this.drawBrush(g, this.brush.x, this.brush.y, this.brush.k);
    this.bits.draw(g);
    this.drawLabel(g, { labelLeft, labelY });
  }

  /** 札（管が揺れているときは、まとめ役が、揺らさずに描く） */
  drawLabel(g, { labelLeft = null, labelY = null }) {
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: this.done ? '淫紋（完成：次の絶頂で収穫）' : `淫紋 ${this.count ?? this.strokes}/${this.max} 画`, color: this.color, font: this.font });
  }

  /** 太い筆：穂先が (x, y)。軸は、右上へ */
  drawBrush(g, x, y, k) {
    g.save();
    g.globalAlpha *= k;
    g.translate(x + (1 - k) * 26, y - (1 - k) * 22);
    g.rotate(-0.78 + Math.sin(this.t * 14) * 0.03);
    // 穂（墨をふくんだ、しっとりした先）
    const hair = g.createLinearGradient(0, 0, 40, 0);
    hair.addColorStop(0, this.color);
    hair.addColorStop(0.35, '#5a2038');
    hair.addColorStop(1, '#2a1420');
    g.fillStyle = hair;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(10, -9, 26, -10, 40, -7);
    g.lineTo(40, 7);
    g.bezierCurveTo(26, 10, 10, 9, 0, 0);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.55)';
    g.beginPath();
    g.ellipse(9, -2, 5, 1.6, -0.2, 0, Math.PI * 2);
    g.fill();
    // 口金（金）
    g.fillStyle = '#ffd36b';
    g.fillRect(40, -7.5, 7, 15);
    g.strokeStyle = '#b8802a';
    g.lineWidth = 1;
    g.strokeRect(40, -7.5, 7, 15);
    // 軸（赤い漆。先は薄く消える）
    const shaft = g.createLinearGradient(47, 0, 150, 0);
    shaft.addColorStop(0, '#c2185b');
    shaft.addColorStop(0.7, 'rgba(194, 24, 91, 0.9)');
    shaft.addColorStop(1, 'rgba(194, 24, 91, 0)');
    g.fillStyle = shaft;
    g.beginPath();
    g.roundRect(47, -5, 103, 10, 4);
    g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.35)';
    g.fillRect(49, -3.6, 80, 1.6);
    g.restore();
  }
}
