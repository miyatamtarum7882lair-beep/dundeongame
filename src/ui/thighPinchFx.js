// File: src/ui/thighPinchFx.js
// 太ももの古文教師（2026-12-19。battle/girls/academy/thighSensei.js）の HUD の演出：
//   左下の 2 つのオーブが、彼女の太もものあいだに、はさみこまれる：焦げ茶の透けるタイツの、むっちりした太ももが、
//   レベルのオーブの左と、ウェブのオーブの右から、ふくらみを押しあてる（左の太ももは、画面のはしから、内がわのふくらみだけが見える）。
//   きゅっ、と閉じると、2 つのオーブが、たがいに寄せられて、縦につぶれ、ウェブのオーブの上から、青いノードがひとつ、太もものあいだへ押し出される。
//   レベルのオーブからは、白い雫がひとすじ、左の太ももを伝って流れ落ちる。
//   待っているあいだは、太ももが、しゅり、と小さくこすれる。誘いを断ると、ひざを少しだけ閉じてみせて、開く（はさまない）。
//   太ももは、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：太ももは、遠近で小さめ
import { PINK, NODE_BLUE, Bits, easeInOut, easeOut, drop, hill, pill, rgba } from './academyParts.js';
import { clamp01 } from '../core/util.js';

const TIGHTS = { light: '#c89078', mid: '#8a5644', shade: '#5c3629', deep: '#3a2018' };
const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };
const SQ = 0.85;      // きゅっ、の時間
const PEEK = 1.3;
const TRICK = 1.2;    // 雫が、伝い落ちる時間

export class ThighPinchFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;
    this.t = 0;
    this.color = '#e88fb0';
    this.n = 0;
    this.max = 3;
    this.sq = 0;          // きゅっ（SQ → 0）
    this.rub = 0;         // しゅり（1 → 0）
    this.trick = 0;       // 伝う雫（TRICK → 0）
    this.peek = 0;        // 閉じてみせるだけ（PEEK → 0）
    this.bits = new Bits();
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.bits.length > 0 || this.sq > 0 || this.trick > 0;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: thighPinch。phase：on・hold・squeeze・tease・off） */
  event({ phase, color = null, n = null, max = null, node = false, lost = 0 }) {
    if (color) this.color = color;
    if (n != null) this.n = n;
    if (max != null && max > 0) this.max = max;
    if (phase === 'on') { this.on = true; this.peek = 0; this.rub = 1; }
    else if (phase === 'hold') this.rub = 1;
    else if (phase === 'squeeze') {
      this.on = true;
      this.sq = SQ;
      if (lost > 0 || !node) this.trick = TRICK;
      this.pop(Boolean(node));
    } else if (phase === 'tease') { if (!this.on) this.peek = PEEK; }
    else if (phase === 'off') this.on = false;
  }

  /** きゅっ：オーブのあいだから、ハート。ノードが、ウェブのオーブの上から、押し出される */
  pop(node) {
    const A = this.at;
    if (!A) return;
    const mx = (A.level.x + A.web.x) / 2;
    for (let i = 0; i < 6; i++) {
      this.bits.add({ kind: i % 3 === 2 ? 'drop' : 'heart', delay: 0.12, x: mx + (Math.random() - 0.5) * 24, y: A.level.y - A.level.r * 0.7, vx: (Math.random() - 0.5) * 90, vy: -90 - Math.random() * 90, g: 300, life: 0.7 + Math.random() * 0.3, size: 2.8 + Math.random() * 2, color: i % 2 ? '#fff6fb' : PINK.soft });
    }
    if (node) this.bits.add({ kind: 'dot', delay: 0.15, x: A.web.x - A.web.r * 0.45, y: A.web.y - A.web.r * 0.85, vx: 26, vy: -150, g: 60, life: 1.15, size: 5, color: NODE_BLUE });
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.peek = Math.max(0, this.peek - dt);
    this.k = clamp01(this.k + (this.on || this.peek > 0 ? 3.6 : -2.8) * dt);
    this.sq = Math.max(0, this.sq - dt);
    this.rub = Math.max(0, this.rub - dt * 1.2);
    this.trick = Math.max(0, this.trick - dt);
    this.bits.update(dt);
  }

  /** 閉じぐあい 0〜1（すばやく閉じて、少し保って、ゆるむ） */
  press() {
    if (!(this.sq > 0)) return 0;
    const u = 1 - this.sq / SQ;
    return u < 0.2 ? easeOut(u / 0.2) : u < 0.6 ? 1 : 1 - easeInOut((u - 0.6) / 0.4);
  }

  /** はさまれたオーブ：たがいに寄せられて、縦につぶれる */
  squash(which) {
    const hold = this.on ? easeOut(this.k) : 0;
    const p = this.press();
    if (!(hold > 0.001) && !p) return ONE;
    const inward = which === 'web' ? -1 : 1;
    return { sx: 1 - 0.03 * hold - 0.13 * p, sy: 1 + 0.02 * hold + 0.08 * p, dx: inward * (2 * hold + 8 * p), dy: 0 };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, web: { x: number, y: number, r: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web, labelLeft = null, labelY = null }) {
    if (!level || !web) return;
    this.at = { level, web };
    if (this.k > 0.01) {
      const a = easeOut(this.k);
      const peek = !this.on && this.peek > 0;
      const p = this.press();
      const half = peek ? hill(clamp01((PEEK - this.peek) / PEEK)) : 0;   // 閉じてみせる
      const inward = (peek ? -16 + 9 * half : 4) + 12 * p - (1 - a) * 46;
      const rub = this.rub > 0 ? Math.sin((1 - this.rub) * Math.PI * 3) * 3 * this.rub : 0;
      const tremor = p > 0.95 ? Math.sin(this.t * 42) * 0.6 : 0;
      const RX = 130;     // 大きなふくらみ（内がわのふちは、ゆるい丸み）
      const RY = 300;
      const cy = level.y - 26;
      const lx = level.x - level.r - RX - 2 + inward + tremor;
      const rx = web.x + web.r + RX + 2 - inward - tremor;
      this.drawThigh(g, lx, cy + rub, RX, RY, 1, a);
      this.drawThigh(g, rx, cy - rub, RX, RY, -1, a);
      // 伝う雫：左の太ももの、内がわのふくらみを、ひとすじ
      if (this.trick > 0) {
        const u = 1 - this.trick / TRICK;
        const ex = lx + RX;                       // 内がわのふち（いちばんふくらんだ所）
        const y0 = level.y - level.r * 0.35;
        const y1 = level.y + level.r * 1.25;
        const yy = y0 + (y1 - y0) * easeInOut(u);
        const xAt = (y) => ex - 7 - RX * (1 - Math.sqrt(Math.max(0, 1 - ((y - cy) / RY) ** 2)));
        g.save();
        g.globalAlpha *= clamp01(u / 0.12) * clamp01((1 - u) / 0.2) * a;
        g.strokeStyle = 'rgba(255, 246, 251, 0.75)';
        g.lineWidth = 1.8;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(xAt(y0), y0);
        for (let y = y0 + 6; y < yy; y += 6) g.lineTo(xAt(y), y);
        g.lineTo(xAt(yy), yy);
        g.stroke();
        drop(g, xAt(yy), yy + 2, 3.2, Math.PI / 2);
        g.restore();
      }
      // きゅっ、の小さな弧（太ももの内がわ）
      if (p > 0.05) {
        g.save();
        g.globalAlpha *= p * 0.85 * a;
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1.6;
        g.lineCap = 'round';
        for (const [ex, s] of [[lx + RX + 6, 1], [rx - RX - 6, -1]]) {
          for (const dy of [-level.r * 0.9, level.r * 0.2]) {
            g.beginPath();
            g.moveTo(ex, cy + dy);
            g.lineTo(ex + s * 7, cy + dy + 3);
            g.stroke();
          }
        }
        g.restore();
      }
    }
    this.bits.draw(g);
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `太もも ${this.n}/${this.max}`, color: this.color, font: this.font });
  }

  /**
   * 透けるタイツの太もも（大きなふくらみ）。(cx, cy)：ふくらみのまん中。side：内がわの向き（1：右が内がわ ＝ 左の太もも。-1：その鏡写し）
   *   オーブに当たる所がいちばん濃く、上・下・外がわへ、薄く消える（となりのログを、隠しきらない）
   */
  drawThigh(g, cx, cy, RX, RY, side, alpha) {
    if (!(alpha > 0.01)) return;
    g.save();
    g.globalAlpha *= alpha;
    const inner = cx + side * RX;     // 内がわのふち（いちばんふくらんだ所）
    const shape = () => { g.beginPath(); g.ellipse(cx, cy, RX, RY, 0, 0, Math.PI * 2); };
    // 地の色：当たる所から、まわりへ薄く
    const far = RY * 0.92;
    const base = g.createRadialGradient(inner, cy, RX * 0.1, inner, cy, far);
    base.addColorStop(0, rgba(TIGHTS.mid, 0.97));
    base.addColorStop(0.45, rgba(TIGHTS.mid, 0.93));
    base.addColorStop(0.75, rgba(TIGHTS.mid, 0.5));
    base.addColorStop(1, rgba(TIGHTS.mid, 0));
    g.fillStyle = base;
    g.shadowColor = rgba(this.color, 0.5);
    g.shadowBlur = 10;
    shape();
    g.fill();
    g.shadowBlur = 0;
    g.save();
    shape();
    g.clip();
    // 手前のまるみ：肌が透けて、明るい
    const hx = inner - side * RX * 0.36;
    const hi = g.createRadialGradient(hx, cy - RY * 0.04, 2, hx, cy - RY * 0.04, RX * 0.6);
    hi.addColorStop(0, rgba(TIGHTS.light, 0.85));
    hi.addColorStop(0.6, rgba(TIGHTS.light, 0.3));
    hi.addColorStop(1, rgba(TIGHTS.light, 0));
    g.fillStyle = hi;
    g.beginPath();
    g.ellipse(hx, cy - RY * 0.04, RX * 0.34, RY * 0.5, 0, 0, Math.PI * 2);
    g.fill();
    // 内がわのふち：タイツが重なって、濃い
    const edge = g.createLinearGradient(inner, 0, inner - side * RX * 0.16, 0);
    edge.addColorStop(0, rgba(TIGHTS.deep, 0.85));
    edge.addColorStop(1, rgba(TIGHTS.deep, 0));
    g.fillStyle = edge;
    g.fillRect(Math.min(inner, inner - side * RX * 0.16), cy - RY * 0.6, RX * 0.16, RY * 1.2);
    // タイツのつや（縦に細長い、やわらかい白）
    g.fillStyle = 'rgba(255, 244, 236, 0.3)';
    g.beginPath();
    g.ellipse(inner - side * RX * 0.24, cy - RY * 0.1, RX * 0.035, RY * 0.3, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // 内がわのふちの、彼女の色の照り返し（当たる所だけ）
    g.strokeStyle = rgba(this.color, 0.85);
    g.lineWidth = 2;
    g.lineCap = 'round';
    g.beginPath();
    g.ellipse(cx, cy, RX - 1, RY - 1, 0, side > 0 ? -Math.PI * 0.14 : Math.PI * 0.86, side > 0 ? Math.PI * 0.14 : Math.PI * 1.14);
    g.stroke();
    g.restore();
  }
}
