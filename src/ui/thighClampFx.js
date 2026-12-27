// File: src/ui/thighClampFx.js
// 太もも挟みの冒険部（2026-12-19。battle/girls/academy/thighClampAdventurer.js）の HUD の演出：
//   左下の濃さの管（約 13cm）を、立っている 2 本の、むっちりした太ももが、左右から、むにっとはさみこむ（上に黒い短パンのすそ・下に黒いニーハイの口）。
//   2026-12-20（6）：奥行きを出す。太ももは管の後ろで、内ももが、管のふちより内がわまで入りこむ（管が、2 本のあいだの谷に、沈んで見える）。
//   管のわきの肌に、押しあう濃い影と、その外に、むにっと盛り上がった明るい帯。内ももの肉が、管のふちの手前へ、少しだけ回りこむ。
//   きゅっ、と締めるたびに、太ももが内へ寄って、管が深く沈み（細く見える）、液面のあたりから、泡とハートが、ぐぐっと押し上がる。
//   締めつけの段が進むほど、太ももが深く寄って、管が、桃色に火照る。
//   果てたとき：ぎゅうっと締めきって、管の先から、ハートが、彼女のほうへ流れていく。
//   誘いを断ると、太ももが、少しだけ寄ってみせて、ひらく（はさまない）。
//   太ももは、まるい柱の形（内がわが、管へ、ふくらんで当たる）。短パンは上へ、ニーハイは下へ、薄く消える（管の右の札と、下のオーブに、かけない）。
//   はさまれているあいだ、左の太ももが、堕ち度のハートに重なる（ヒップドロップと同じ）。
//   ほかの「はさむ」演出（太ももの古文教師：ui/thighPinchFx.js）は、2 つのオーブをはさむ。こちらは、管をはさむ
//   太ももの絵は thigh_clamp_l・_press（左の太もも。内ももが右。右は、裏返す）。無いときは、コードの絵。管が約 13cm
import { SKIN, PINK, Bits, Stroke, easeInOut, easeOut, hill, pill, rgba, tubeCutout } from './academyParts.js';
import { fxImg, fxPreload, drawFxBox, drawFxMorph } from './fxImages.js';
import { clamp01 } from '../core/util.js';

fxPreload('thigh_clamp_l', 'thigh_clamp_l_press');   // 届いた絵（2026-12-20（2）。左の太もも。内がわが右。右は、裏返す）。先に読みこむ

const SHORTS = { dark: '#1d1830', mid: '#3a3156', light: '#5a4e7e' };   // 黒い短パン（暗い背景でも、形が見える明るさ）
const SOCK = { dark: '#16131f', mid: '#2c2740', light: '#474062' };     // 黒いニーハイ
const SQ = 0.8;       // きゅっ、の時間
const PEEK = 1.3;
const TALL = 176;     // 太ももの、見えている高さ（短パンのすそ 〜 ニーハイの口。上下は、薄く消える）
const HEM = 38;       // 管の火照る範囲（まん中から、上へ）
const SOCK_Y = 50;    // 同（下へ）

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
      // 立っている 2 本の太ももが、管の後ろで、左右から寄る。はさんだまま、たがいちがいに、上下へすり合わせる（参考motion）
      const rub = tube.h * 0.035;
      const over = 3 + inward * 1.4;                      // 内もものふちが、管のふちより内がわへ入る量（負：離れている）
      const press = this.on ? 0.25 + 0.75 * p : 0;
      const L = { x: tube.x + over + tremor, y: cy + this.rub.at(-1) * rub };
      const R = { x: tube.x + tube.w - over - tremor, y: cy + this.rub.at(1) * rub };
      g.save();
      tubeCutout(g, tube, null, 0);                       // 管が、手前
      this.drawThigh(g, L.x, L.y, 1, a, press);
      this.drawThigh(g, R.x, R.y, -1, a, press);
      if (over > 0) {
        // 管のわき：押しあう濃い影（谷の深さ）と、その外の、むにっと盛り上がった明るい帯
        const wide = 15 + 10 * p;
        const hh = TALL * 0.4;
        const blob = (x, rx, col0, col1) => {   // 縦に長い、ふちの無い、ぼかした楕円
          g.save();
          g.translate(x, cy - 6);
          g.scale(rx, hh);
          const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1);
          gr.addColorStop(0, col0);
          gr.addColorStop(1, col1);
          g.fillStyle = gr;
          g.beginPath();
          g.arc(0, 0, 1, 0, Math.PI * 2);
          g.fill();
          g.restore();
        };
        for (const [ex, sd] of [[tube.x, -1], [tube.x + tube.w, 1]]) {
          blob(ex, wide, rgba('#6a1238', (0.6 + 0.2 * p) * a), rgba('#8a2450', 0));
          blob(ex + sd * (wide + 5), 7, `rgba(255, 255, 255, ${(0.2 + 0.22 * p) * a})`, 'rgba(255, 255, 255, 0)');
        }
      }
      g.restore();
      // 内ももの肉が、管のふちの手前へ、少し回りこむ（締めるほど、広く）
      if (over > 0) {
        const wrap = Math.min(tube.w * 0.3, 2 + 0.5 * over);
        for (const [T, sd, x0] of [[L, 1, tube.x], [R, -1, tube.x + tube.w - wrap]]) {
          g.save();
          g.beginPath();
          g.rect(x0, tube.y - 10, wrap, tube.h + 12);
          g.clip();
          this.drawThigh(g, T.x, T.y, sd, a * 0.6, press);
          g.restore();
        }
      }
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
   * 立っている太もも 1 本。(x, y)：内もものふちの、まん中。side：1 左の太もも（内ももが右）・-1 右の太もも（鏡写し）
   */
  drawThigh(g, x, y, side, alpha, press = 0) {
    if (!(alpha > 0.01)) return;
    g.save();
    g.globalAlpha *= alpha;
    g.translate(x, y);
    g.scale(side, 1);
    g.shadowColor = rgba(this.color, 0.7);
    g.shadowBlur = 6;
    const im = fxImg('thigh_clamp_l');
    if (im) {
      drawFxMorph(g, im, fxImg('thigh_clamp_l_press'), press, (m) => drawFxBox(g, m, 0, -TALL * 0.1, TALL * 0.8, 1, 0.5));   // 絵は、上下の薄く消える所まで入っている
      g.restore();
      return;
    }
    // 仮の絵：まるい柱。内もも（右）が濃く、まん中が明るい。上に短パン、下にニーハイ
    const W = 118;
    const top = -TALL / 2;
    const gr = g.createLinearGradient(0, 0, -W, 0);
    for (const [k, c] of [[0, SKIN.deep], [0.1, SKIN.shade], [0.3, SKIN.mid], [0.5, SKIN.light], [0.78, SKIN.mid], [1, SKIN.shade]]) gr.addColorStop(k, rgba(c, 0.98));
    g.fillStyle = gr;
    g.beginPath();
    g.roundRect(-W, top, W, TALL, 18);
    g.fill();
    g.shadowBlur = 0;
    g.save();
    g.beginPath();
    g.roundRect(-W, top, W, TALL, 18);
    g.clip();
    g.fillStyle = SHORTS.mid;
    g.fillRect(-W, top, W, TALL * 0.14);
    g.fillStyle = rgba(this.color, 0.95);
    g.fillRect(-W, top + TALL * 0.14, W, 2.6);
    g.fillStyle = SOCK.mid;
    g.fillRect(-W, -top - TALL * 0.16, W, TALL * 0.16);
    g.fillStyle = 'rgba(255, 250, 252, 0.92)';
    g.fillRect(-W, -top - TALL * 0.16 + 3, W, 2.2);
    g.fillRect(-W, -top - TALL * 0.16 + 7.5, W, 2.2);
    g.restore();
    g.restore();
  }
}
