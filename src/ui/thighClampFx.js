// File: src/ui/thighClampFx.js
// 太もも挟みの冒険部（2026-12-19。battle/girls/academy/thighClampAdventurer.js）の HUD の演出：
//   左下の濃さの管（約 13cm）を、むっちりした太ももが、左右から、むにっとはさみこむ（上に黒い短パンのすそ・下に黒いニーハイの口の食いこみ）。
//   きゅっ、と締めるたびに、太ももが内へ寄って、管のふちに重なり（管が、細く見える）、液面のあたりから、泡とハートが、ぐぐっと押し上がる。
//   締めつけの段が進むほど、太ももが深く寄って、管が、桃色に火照る。
//   果てたとき：ぎゅうっと締めきって、管の先から、ハートが、彼女のほうへ流れていく。
//   誘いを断ると、太ももが、少しだけ寄ってみせて、ひらく（はさまない）。
//   太ももは、まるい柱の形（内がわが、管へ、ふくらんで当たる）。短パンは上へ、ニーハイは下へ、薄く消える（管の右の札と、下のオーブに、かけない）。
//   はさまれているあいだ、左の太ももが、堕ち度のハートに重なる（ヒップドロップと同じ）。
//   ほかの「はさむ」演出（太ももの古文教師：ui/thighPinchFx.js）は、2 つのオーブをはさむ。こちらは、管をはさむ
//   太ももは、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：太ももは、遠近で小さめ
import { SKIN, PINK, Bits, Stroke, clamp01, easeInOut, easeOut, hill, pill, rgba } from './academyParts.js';

const SHORTS = { dark: '#1d1830', mid: '#3a3156', light: '#5a4e7e' };   // 黒い短パン（暗い背景でも、形が見える明るさ）
const SOCK = { dark: '#16131f', mid: '#2c2740', light: '#474062' };     // 黒いニーハイ
const SQ = 0.8;       // きゅっ、の時間
const PEEK = 1.3;
const RX = 118;       // 太もものまん中までの、横のずれ（内がわのふちは、ここ）
const WIDE = 104;     // 太ももの幅（遠近で小さめ）
const BULGE = 8;      // 内がわ・外がわの、ふくらみ
const HEM = 38;       // まん中から、短パンのすそまで（上。管の右の、2 つ目の札の下まで）
const SOCK_Y = 50;    // ニーハイの口まで（下）
const BAND_S = 12;    // 短パンが、見えている幅（その先は、薄く消える）
const BAND_K = 18;    // ニーハイが、見えている幅（管の根もとの「×1.06」（濃さの倍率）に、かけない）

export class ThighClampFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;
    this.t = 0;
    this.color = '#ff8fb8';
    this.left = 0;
    this.n = 0;
    this.stage = 1;
    this.shownStage = 1;
    this.mul = 1;
    this.sq = 0;          // きゅっ（SQ → 0）
    this.hard = false;    // 締めきる（果てた）
    this.up = 0;          // 段が上がった瞬間（1 → 0）
    this.peek = 0;
    this.bits = new Bits();
    this.rub = new Stroke({ period: 0.9, lag: 0.5 });   // すり合わせるリズム（左右が逆。2026-12-20）
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.bits.length > 0 || this.sq > 0;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: thighClamp。phase：on・squeeze・tight・harvest・tease・off） */
  event({ phase, color = null, left = null, n = null, stage = null, mul = null, up = false }) {
    if (color) this.color = color;
    if (left != null) this.left = left;
    if (n != null) this.n = n;
    if (stage != null) this.stage = Math.max(1, stage);
    if (mul != null && Number.isFinite(mul)) this.mul = mul;
    if (phase === 'on') { this.on = true; this.peek = 0; this.hard = false; this.shownStage = 1; }
    else if (phase === 'squeeze') {
      this.on = true;
      this.sq = SQ;
      this.hard = false;
      if (up) this.up = 1;
      this.surge(5 + 2 * this.stage);
    } else if (phase === 'tight') { this.up = 1; this.sq = SQ * 0.7; }
    else if (phase === 'harvest') { this.sq = SQ * 1.6; this.hard = true; this.gather(); }
    else if (phase === 'tease') { if (!this.on) this.peek = PEEK; }
    else if (phase === 'off') { this.on = false; this.hard = false; }
  }

  /** ぐぐっ：液面のあたりから、泡とハートが、管の中を押し上がる */
  surge(n) {
    const A = this.at;
    if (!A) return;
    for (let i = 0; i < n; i++) {
      this.bits.add({ kind: i % 3 === 0 ? 'heart' : 'dot', delay: 0.1 + i * 0.03, x: A.cx + (Math.random() - 0.5) * (A.w - 12), y: A.surf + Math.random() * 10, vx: (Math.random() - 0.5) * 10, vy: -70 - Math.random() * 80, g: 40, life: 0.5 + Math.random() * 0.3, size: i % 3 === 0 ? 3 : 2, color: i % 2 ? '#fff6fb' : PINK.soft });
    }
  }

  /** 収穫：管の先から、ハートが、彼女のほうへ */
  gather() {
    const A = this.at;
    if (!A) return;
    for (let i = 0; i < 16; i++) {
      this.bits.add({ kind: i % 4 === 3 ? 'drop' : 'heart', delay: i * 0.04, x: A.cx + (Math.random() - 0.5) * 12, y: A.top, vx: 60 + Math.random() * 90, vy: -150 - Math.random() * 90, g: -30, life: 0.9 + Math.random() * 0.4, size: 3.2 + Math.random() * 2.4, color: i % 2 ? PINK.hot : PINK.soft });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.peek = Math.max(0, this.peek - dt);
    this.k = clamp01(this.k + (this.on || this.peek > 0 ? 3.6 : -2.8) * dt);
    this.shownStage += (this.stage - this.shownStage) * Math.min(1, dt * 5);
    this.sq = Math.max(0, this.sq - dt);
    this.up = Math.max(0, this.up - dt * 1.4);
    this.bits.update(dt);
    this.rub.tick(dt, this.on);
  }

  /** 締まりぐあい 0〜1（すばやく締めて、少し保って、ゆるむ） */
  press() {
    if (!(this.sq > 0)) return 0;
    const span = this.hard ? SQ * 1.6 : SQ;
    const u = clamp01(1 - this.sq / span);
    return u < 0.2 ? easeOut(u / 0.2) : u < 0.6 ? 1 : 1 - easeInOut((u - 0.6) / 0.4);
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ tube: { x: number, y: number, w: number, h: number }, surfY?: number, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { tube, surfY = null, labelLeft = null, labelY = null }) {
    if (!tube) { this.drawLabel(g, { labelLeft, labelY }); return; }
    const cx = tube.x + tube.w / 2;
    const cy = tube.y + tube.h * 0.53;
    this.at = { cx, w: tube.w, top: tube.y, surf: Math.max(tube.y + 14, Math.min(tube.y + tube.h - 8, surfY ?? tube.y + tube.h * 0.6)) };
    if (this.k > 0.01) {
      const a = easeOut(this.k);
      const peek = !this.on && this.peek > 0;
      const p = this.press();
      const half = peek ? hill(clamp01((PEEK - this.peek) / PEEK)) : 0;
      const deep = 1.3 * (this.shownStage - 1);
      const inward = (peek ? -20 + 10 * half : 1 + deep) + (this.hard ? 6 : 4) * p - (1 - a) * 50;
      const tremor = p > 0.95 ? Math.sin(this.t * 44) * 0.5 : 0;
      // 管の火照り（締めつけの段と、締めた瞬間）
      if (!peek) {
        g.save();
        g.globalAlpha *= a * (0.07 * (this.shownStage - 1) + 0.2 * p + 0.12 * this.up);
        g.fillStyle = PINK.hot;
        g.beginPath();
        g.roundRect(tube.x + 2, cy - HEM, tube.w - 4, HEM + SOCK_Y, 8);
        g.fill();
        g.restore();
      }
      // 2026-12-20（参考motion）：はさんだまま、左右の太ももが、たがいちがいに、すり合わせる（片方が上がると、片方が下がる）
      const rub = tube.h * 0.035;
      this.drawThigh(g, tube.x - RX + inward + tremor, cy + this.rub.at(-1) * rub, 1, a);
      this.drawThigh(g, tube.x + tube.w + RX - inward - tremor, cy + this.rub.at(1) * rub, -1, a);
      // きゅっ、の小さな線（太ももの内がわ）と、押し上がる液面
      if (p > 0.05 && !peek) {
        g.save();
        g.globalAlpha *= p * 0.9 * a;
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1.6;
        g.lineCap = 'round';
        for (const [ex, s] of [[tube.x - 5, -1], [tube.x + tube.w + 5, 1]]) {
          for (const dy of [-24, 4, 32]) {
            g.beginPath();
            g.moveTo(ex, cy + dy);
            g.lineTo(ex + s * 7, cy + dy - 3);
            g.stroke();
          }
        }
        g.fillStyle = 'rgba(255, 246, 251, 0.85)';
        g.beginPath();
        g.ellipse(cx, this.at.surf - 5 * p, tube.w * 0.3, 2.5 + 2 * p, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }
    this.bits.draw(g);
    this.drawLabel(g, { labelLeft, labelY });
  }

  /** 札（管が揺れても、揺らさない） */
  drawLabel(g, { labelLeft = null, labelY = null }) {
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `太もも挟み ×${this.mul.toFixed(2)}（あと ${Math.max(0, this.left)}）${this.stage > 1 ? `・締め ${this.stage}` : ''}`, color: this.color, font: this.font });
  }

  /**
   * 太もも（まるい柱）。(cx, cy)：太もものまん中より、RX だけ外。side：内がわの向き（1：右が内がわ ＝ 左の太もも。-1：その鏡写し）
   *   内がわのふちが、管へ、ふくらんで当たる。上に黒い短パンのすそ、下に黒いニーハイの口（白い 2 本線。食いこみ）
   */
  drawThigh(g, cx, cy, side, alpha) {
    if (!(alpha > 0.01)) return;
    const inner = cx + side * RX;     // 内がわのふち（いちばんふくらんだ所）
    const out = inner - side * WIDE;
    const x0 = Math.min(inner, out);
    const top = cy - HEM;
    const bottom = cy + SOCK_Y;
    const yA = top - BAND_S;
    const yB = bottom + BAND_K;
    const b = side * BULGE;
    /** 内がわ → 外がわの、まるみの陰影。stops：[場所 0〜1, 色, 濃さ] */
    const lin = (stops) => { const gr = g.createLinearGradient(inner, 0, out, 0); for (const [p, c, a] of stops) gr.addColorStop(p, rgba(c, a)); return gr; };
    const round = (C) => lin([[0, C.dark, 0.97], [0.12, C.mid, 0.97], [0.42, C.light, 0.97], [0.72, C.mid, 0.97], [1, C.dark, 0.9]]);
    /** 太ももの形（短パンの上のはしから、ニーハイの下のはしまで） */
    const shape = () => {
      g.beginPath();
      g.moveTo(inner - b, yA);
      g.lineTo(inner - b, top);
      g.quadraticCurveTo(inner + b * 0.9, cy, inner - b, bottom);
      g.lineTo(inner - b * 1.3, yB);
      g.lineTo(out + b * 1.3, yB);
      g.lineTo(out + b, bottom);
      g.quadraticCurveTo(out - b * 0.9, cy, out + b, top);
      g.lineTo(out + b, yA);
      g.closePath();
    };
    g.save();
    g.globalAlpha *= alpha;
    g.save();
    shape();
    g.clip();
    // 肌：内がわのふちは、押しあてられて濃く、まん中に、まるみの明るい帯
    g.fillStyle = lin([[0, SKIN.deep, 0.97], [0.07, SKIN.shade, 0.98], [0.24, SKIN.mid, 0.98], [0.44, SKIN.light, 0.98], [0.7, SKIN.mid, 0.98], [0.9, SKIN.shade, 0.96], [1, SKIN.deep, 0.9]]);
    g.fillRect(x0 - BULGE, top, WIDE + BULGE * 2, bottom - top);
    // 短パン（上へ薄く）・ニーハイ（下へ薄く）
    const strips = 6;
    for (let i = 0; i < strips; i++) {
      g.save();
      g.globalAlpha *= 1 - (i / strips) ** 1.5;
      g.fillStyle = round(SHORTS);
      g.fillRect(x0 - BULGE, top - (BAND_S / strips) * (i + 1), WIDE + BULGE * 2, BAND_S / strips + 0.6);
      g.fillStyle = round(SOCK);
      g.fillRect(x0 - BULGE, bottom + (BAND_K / strips) * i, WIDE + BULGE * 2, BAND_K / strips + 0.6);
      g.restore();
    }
    // すその、彼女の色の縁どり
    g.fillStyle = rgba(this.color, 0.95);
    g.fillRect(x0 - BULGE, top - 2.6, WIDE + BULGE * 2, 2.6);
    // ニーハイの口：白い 2 本線。食いこみ：すぐ上の肌が、ぷくっと明るく、境目に影
    g.fillStyle = 'rgba(255, 250, 252, 0.92)';
    g.fillRect(x0 - BULGE, bottom + 3, WIDE + BULGE * 2, 2.2);
    g.fillRect(x0 - BULGE, bottom + 7.5, WIDE + BULGE * 2, 2.2);
    g.fillStyle = lin([[0, '#ffffff', 0], [0.12, '#ffffff', 0.75], [0.6, '#ffffff', 0.5], [1, '#ffffff', 0]]);
    g.fillRect(x0 - BULGE, bottom - 5.5, WIDE + BULGE * 2, 3.4);
    g.fillStyle = rgba(SKIN.deep, 0.8);
    g.fillRect(x0 - BULGE, bottom - 1.5, WIDE + BULGE * 2, 1.6);
    g.restore();
    // 内がわのふちの、彼女の色の照り返し（肌の当たる所）
    g.strokeStyle = rgba(this.color, 0.9);
    g.shadowColor = rgba(this.color, 0.7);
    g.shadowBlur = 6;
    g.lineWidth = 2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(inner - b, top + 2);
    g.quadraticCurveTo(inner + b * 0.9, cy, inner - b, bottom - 2);
    g.stroke();
    g.restore();
  }
}
