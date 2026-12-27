// File: src/ui/loosenFx.js
// ほぐし蹴りの水泳部（2026-12-19。battle/girls/academy/kneadKickSwimmer.js）の HUD の演出：「ほぐれ」のハート。
//   彼女にもまれるたびに、2 つのオーブの外のふちに、桃色のハートが、ぽわっと 1 つずつ灯って、とくとくと脈打つ（レベル・ウェブに、交互に）。
//   ハートが灯っているあいだ、オーブは、ほぐれて、やわらかく揺れる。
//   彼女に蹴られた瞬間：ハートが、いっせいにはじけて、雫とハートになって飛び散る（ほぐし蹴り）。
//   ターンがたつと、ハートは、しぼんで消える。誘いを断ると、ハートの輪郭だけが、ふっと浮かんで消える。
//   手（もみほぐし）と脚（金的）は、いまの演出（ui/kneadFx.js・ui/kickFx.js）が描く。ここは、ハートだけ
import { PINK, Bits, heart, heartPath, pill, rgba, wobble } from './academyParts.js';
import { clamp01 } from '../core/util.js';

const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };
const SLOTS = 6;      // ハートの席（オーブ 1 つに 3 つ）
const PEEK = 1.2;
const DEG = Math.PI / 180;

/** i 番目のハートの場所：オーブの、外がわの上のふち（レベルは左上・ウェブは右上） */
function slotAt(i, level, web) {
  const lv = i % 2 === 0;
  const o = lv ? level : web;
  const j = Math.floor(i / 2);
  const a = lv ? (-122 - 30 * j) * DEG : (-22 + 30 * j) * DEG;
  return { x: o.x + Math.cos(a) * (o.r + 5), y: o.y + Math.sin(a) * (o.r + 5), out: a };
}

export class LoosenFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.t = 0;
    this.color = '#ff8fc8';
    this.hearts = 0;
    this.max = 4;
    this.left = 0;
    this.pop = new Array(SLOTS).fill(0);   // ハートの出ぐあい（0〜1）
    this.born = new Array(SLOTS).fill(0);  // 灯った瞬間（1 → 0）
    this.burst = 0;        // はじけた瞬間（1 → 0）
    this.peek = 0;
    this.bits = new Bits();
    this.at = null;
  }

  active() {
    return this.on || this.pop.some((k) => k > 0.01) || this.bits.length > 0 || this.burst > 0.01 || this.peek > 0;
  }

  labelOn() {
    return this.on && this.hearts > 0;
  }

  /** combat の 'aca'（key: loosen。phase：add・tick・burst・tease・off） */
  event({ phase, color = null, hearts = null, max = null, left = null }) {
    if (color) this.color = color;
    if (max != null && max > 0) this.max = Math.min(SLOTS, max);
    if (left != null) this.left = left;
    if (phase === 'add') {
      const to = Math.max(0, Math.min(SLOTS, hearts ?? this.hearts + 1));
      for (let i = this.hearts; i < to; i++) this.born[i] = 1;
      this.hearts = to;
      this.on = true;
    } else if (phase === 'tick') { if (hearts != null) this.hearts = Math.min(SLOTS, hearts); }
    else if (phase === 'burst') {
      this.scatter();
      this.burst = 1;
      this.hearts = 0;
      this.pop.fill(0);
    } else if (phase === 'tease') { if (!this.on) this.peek = PEEK; }
    else if (phase === 'off') { this.on = false; this.hearts = 0; }
  }

  /** はじける：ハート 1 つが、雫とハートに */
  scatter() {
    const A = this.at;
    if (!A) return;
    for (let i = 0; i < SLOTS; i++) {
      if (!(this.pop[i] > 0.3)) continue;
      const s = slotAt(i, A.level, A.web);
      for (let k = 0; k < 7; k++) {
        const a = s.out + (Math.random() - 0.5) * 2.2;
        const sp = 70 + Math.random() * 120;
        this.bits.add({ kind: k % 3 === 0 ? 'heart' : 'drop', x: s.x, y: s.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 50, g: 420, life: 0.7 + Math.random() * 0.4, size: 2.6 + Math.random() * 2.4, color: k % 2 ? '#fff6fb' : PINK.soft });
      }
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.peek = Math.max(0, this.peek - dt);
    for (let i = 0; i < SLOTS; i++) {
      this.pop[i] = clamp01(this.pop[i] + (this.on && i < this.hearts ? 5 : -3) * dt);
      this.born[i] = Math.max(0, this.born[i] - dt * 1.8);
    }
    this.burst = Math.max(0, this.burst - dt * 1.7);
    this.bits.update(dt);
  }

  /** ほぐれたオーブ：やわらかく揺れる。はじけた瞬間、ぷるんっ */
  squash(which) {
    const soft = this.pop.reduce((a, k) => a + k, 0);
    if (!(soft > 0.01) && !(this.burst > 0)) return ONE;
    const w = Math.sin(this.t * 4.2 + (which === 'web' ? 1.4 : 0)) * 0.007 * soft;
    const b = this.burst > 0 ? wobble(1 - this.burst, 3) * 0.07 : 0;
    return { sx: 1 + w + b, sy: 1 - w - b, dx: 0, dy: 0 };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, web: { x: number, y: number, r: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web, labelLeft = null, labelY = null }) {
    if (!level || !web) return;
    this.at = { level, web };
    // はじけた瞬間の輪
    if (this.burst > 0.02) {
      const u = 1 - this.burst;
      g.save();
      g.globalAlpha *= (1 - u) * 0.8;
      g.strokeStyle = rgba(this.color, 0.95);
      g.lineWidth = 2.4;
      for (const o of [level, web]) {
        g.beginPath();
        g.arc(o.x, o.y, o.r + 4 + 18 * u, 0, Math.PI * 2);
        g.stroke();
      }
      g.restore();
    }
    // ほぐれのハート：とくとくと脈打つ
    for (let i = 0; i < SLOTS; i++) {
      const k = this.pop[i];
      if (!(k > 0.01)) continue;
      const s = slotAt(i, level, web);
      const beat = 1 + 0.16 * Math.max(0, Math.sin(this.t * 5.2 + i * 0.9)) ** 2;
      const born = this.born[i] > 0 ? 1 + 0.5 * wobble(1 - this.born[i], 2.5) : 1;
      const size = 9.5 * k * beat * born;
      g.save();
      g.shadowColor = rgba(this.color, 0.9);
      g.shadowBlur = 10;
      heart(g, s.x, s.y, size, PINK.hot);
      g.shadowBlur = 0;
      g.strokeStyle = 'rgba(255, 255, 255, 0.9)';   // 白いふち（もみほぐしの手の上でも、見分けがつく）
      g.lineWidth = 1.4;
      heartPath(g, s.x, s.y, size);
      g.stroke();
      heart(g, s.x - size * 0.12, s.y - size * 0.14, size * 0.5, PINK.soft);
      g.fillStyle = 'rgba(255, 255, 255, 0.85)';
      g.beginPath();
      g.arc(s.x - size * 0.42, s.y - size * 0.34, size * 0.16, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // 誘いを断った：輪郭だけが、ふっと浮かんで消える
    if (this.peek > 0) {
      const u = 1 - this.peek / PEEK;
      const s = slotAt(0, level, web);
      g.save();
      g.globalAlpha *= Math.sin(u * Math.PI) * 0.8;
      g.strokeStyle = rgba(this.color, 0.95);
      g.lineWidth = 1.6;
      heartPath(g, s.x, s.y - 6 * u, 8);
      g.stroke();
      g.restore();
    }
    this.bits.draw(g);
    if (this.labelOn()) {
      const h = Math.min(this.max, this.hearts);
      pill(g, { left: labelLeft, y: labelY, text: `ほぐれ ${'♥'.repeat(h)}${'♡'.repeat(Math.max(0, this.max - h))}（あと ${Math.max(0, this.left)}）`, color: this.color, font: this.font });
    }
  }
}
