// File: src/ui/candyFx.js
// 飴玉うさぎの飼育委員（2026-12-19。battle/girls/academy/candyBunny.js）の HUD の演出：
//   レベルのオーブを、くちびるが、はむっ、とくわえる（上くちびるがオーブの上を、下くちびるが下をおおう。まん中のレベルの数字は見える）。
//   ころん、と転がすたびに、オーブが左右のほっぺへ寄って、そのほっぺが、まるくふくらむ。「Lv」の光が、口の中へ溶けていく。
//   オーブは、つやつやになって、少しずつ小さくなる（見た目だけ）。ちゅぽっ、と出たあとも、しばらく小さい。
//   誘いを断ると、くちびるだけが、名残惜しそうに、すぼまる。
//   くちびる・ほっぺは、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：オーブ（約 6.5cm）をくわえる、いっぱいに開いた口
import { SKIN, Bits, easeOut, hill, pill, rgba, softBall, wobble } from './academyParts.js';
import { clamp01 } from '../core/util.js';

const LIPS = { light: '#ffb0cc', mid: '#ff6fa4', deep: '#d83a7a', line: 'rgba(170, 30, 90, 0.7)' };
const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };

export class CandyFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;            // くわえぐあい
    this.t = 0;
    this.color = '#ff8fc8';
    this.left = 0;
    this.side = 1;         // いま、どちらのほっぺか
    this.pos = 0;          // オーブの寄り（-1 左 〜 1 右。side へ、なめらかに）
    this.rollT = 0;        // ころん（1 → 0）
    this.n = 0;            // 転がした回数
    this.shine = 0;        // つやつや 0〜1
    this.small = false;    // 出たあと、小さい
    this.smallK = 0;
    this.pop = 0;          // ちゅぽっ（1 → 0）
    this.tease = 0;        // くちびるだけ（1 → 0）
    this.bits = new Bits();
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.pop > 0.01 || this.smallK > 0.01 || this.tease > 0.01 || this.bits.length > 0;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: candy。phase：in・roll・tease・off・restore） */
  event({ phase, color = null, left = null, side = null, n = null, small = 0, extend = false }) {
    if (color) this.color = color;
    if (left != null) this.left = left;
    if (phase === 'in') { this.on = true; this.small = false; if (!extend) { this.n = 0; this.pos = 0; this.side = 1; } }
    else if (phase === 'roll') { if (side != null) this.side = side >= 0 ? 1 : -1; if (n != null) this.n = n; this.rollT = 1; this.melt(); }
    else if (phase === 'tease') this.tease = 1;
    else if (phase === 'off') { if (this.on) this.pop = 1; this.on = false; this.small = small > 0; }
    else if (phase === 'restore') this.small = false;
  }

  /** 「Lv」の光が、オーブから、口の端へ溶けていく */
  melt() {
    const o = this.at;
    if (!o) return;
    for (let i = 0; i < 8; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = Math.random() * o.r * 0.5;
      const x = o.x + Math.cos(a) * d;
      const y = o.y + Math.sin(a) * d;
      this.bits.add({ kind: i % 3 ? 'dot' : 'heart', x, y, vx: this.side * (40 + Math.random() * 50), vy: -8 + Math.random() * 16, g: 0, life: 0.55 + Math.random() * 0.3, size: 2 + Math.random() * 1.8, color: i % 2 ? '#fff2c0' : this.color, delay: i * 0.04 });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.k = clamp01(this.k + (this.on ? 4 : -4.5) * dt);
    this.pos += ((this.on ? this.side : 0) - this.pos) * Math.min(1, dt * 5);
    this.rollT = Math.max(0, this.rollT - dt * 1.8);
    this.shine = clamp01(this.shine + (this.on || this.small ? 0.5 : -0.6) * dt);
    this.smallK = clamp01(this.smallK + (this.small && !this.on ? 2 : -0.9) * dt);
    this.pop = Math.max(0, this.pop - dt * 1.7);
    this.tease = Math.max(0, this.tease - dt * 0.8);
    this.bits.update(dt);
  }

  /** レベルのオーブ：口の中で、左右のほっぺへ寄る。少しずつ小さく。出た瞬間に、ぷるん。しばらく小さい */
  squash(which) {
    if (which !== 'level') return ONE;
    const o = this.at;
    const r = o?.r ?? 42;
    const melt = Math.min(0.12, 0.03 * this.n) * this.k;
    const s = 1 - melt - 0.12 * this.smallK;
    const b = this.pop > 0 ? wobble(1 - this.pop, 4) * 0.07 : 0;
    const roll = this.rollT > 0 ? Math.sin((1 - this.rollT) * Math.PI * 2) * 0.02 * this.rollT : 0;
    if (s === 1 && !b && !roll && Math.abs(this.pos) < 0.001) return ONE;
    return { sx: s + b + roll, sy: s - b - roll, dx: this.pos * r * 0.14 * this.k, dy: 0 };
  }

  /** レベルのオーブの後ろ：口のまわりの肌と、ふくらんだほっぺ */
  drawBack(g, { level }) {
    if (!level) return;
    this.at = level;
    const a = easeOut(this.k);
    if (!(a > 0.01)) return;
    const r = level.r;
    g.save();
    g.globalAlpha *= a;
    // 口のまわりの肌（外へ、薄く消える）
    const gr = g.createRadialGradient(level.x, level.y, r * 0.7, level.x, level.y, r * 1.5);
    gr.addColorStop(0, rgba(SKIN.mid, 1));
    gr.addColorStop(0.7, rgba(SKIN.mid, 0.85));
    gr.addColorStop(1, rgba(SKIN.mid, 0));
    g.fillStyle = gr;
    g.beginPath();
    g.arc(level.x, level.y, r * 1.5, 0, Math.PI * 2);
    g.fill();
    // ふくらんだほっぺ（オーブが寄った側が、大きい）
    for (const s of [-1, 1]) {
      const near = clamp01(0.5 + 0.5 * s * this.pos);   // その側に寄っているか 0〜1
      const puff = 0.3 + 0.7 * near;
      const jig = this.rollT > 0 ? Math.sin((1 - this.rollT) * Math.PI * 3) * 2 * this.rollT * near : 0;
      softBall(g, level.x + s * r * (0.98 + 0.16 * puff) + jig, level.y + r * 0.1, r * (0.44 + 0.2 * puff), { alpha: 0.6 + 0.4 * near });
    }
    g.restore();
  }

  /** レベルのオーブのあと（EXP の札の前）：オーブをくわえた くちびる */
  drawFront(g, { level }) {
    if (!level) return;
    const r = level.r;
    const a = easeOut(this.k);
    if (a > 0.01) {
      // はむっ：大きく開いた口が、閉じてくる。ころん：寄った側へ、少しずれる
      const open = 1 + (1 - a) * 0.5;
      this.drawLips(g, level.x + this.pos * r * 0.1, level.y, r, a, open, 0);
      // つやつや（溶けて、ぬれた面）
      if (this.shine > 0.05) {
        g.save();
        g.globalAlpha *= a * this.shine * 0.7;
        g.fillStyle = '#ffffff';
        g.beginPath();
        g.ellipse(level.x + this.pos * r * 0.14 - r * 0.3, level.y - r * 0.2, r * 0.2, r * 0.08, -0.5, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }
    // ちゅぽっ：くちびるが、すぼまって、上へ離れる
    if (this.pop > 0.02 && !this.on) {
      const u = 1 - this.pop;
      this.drawLips(g, level.x, level.y - r * (0.9 + 0.7 * u), r * (0.62 - 0.14 * u), clamp01(1 - u * 1.2), 0.5, 1);
    }
    // 誘いを断られた：くちびるだけが、オーブの上で、すぼまる
    if (this.tease > 0.02 && !this.on) {
      const tk = hill(this.tease);
      this.drawLips(g, level.x, level.y - r * 1.5, r * 0.5, tk, 0.45, 0.6 + 0.4 * Math.sin(this.t * 6));
    }
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, labelLeft = null, labelY = null }) {
    if (!level) return;
    this.at = level;
    // 出た瞬間の、小さな輪
    if (this.pop > 0.02) {
      const u = 1 - this.pop;
      g.save();
      g.globalAlpha *= (1 - u) * 0.8;
      g.strokeStyle = rgba(this.color, 0.9);
      g.lineWidth = 2;
      g.beginPath();
      g.arc(level.x, level.y, level.r * (1 + 0.4 * u), 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    this.bits.draw(g);
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `飴玉（あと ${this.left}）`, color: this.color, font: this.font });
  }

  /**
   * くちびる。(x, y)：口のまん中。r：くわえている玉の半径。open：開き（1 で、玉の上下をおおう。小さいと閉じる）。
   *   pucker 0〜1：すぼまる（幅が縮む）
   */
  drawLips(g, x, y, r, alpha, open, pucker) {
    if (!(alpha > 0.01)) return;
    const hw = r * 1.26 * (1 - 0.3 * pucker);    // 口角までの幅
    const inU = -r * 0.52 * open;                // 上くちびるの内側（まん中）
    const inL = r * 0.56 * open;                 // 下くちびるの内側
    const outU = inU - r * 0.5;                  // 上くちびるの外側
    const outL = inL + r * 0.56;                 // 下くちびるの外側
    g.save();
    g.globalAlpha *= alpha;
    g.translate(x, y);
    const grad = g.createLinearGradient(0, outU, 0, outL);
    grad.addColorStop(0, LIPS.light);
    grad.addColorStop(0.45, LIPS.mid);
    grad.addColorStop(1, LIPS.deep);
    g.fillStyle = grad;
    g.strokeStyle = LIPS.line;
    g.lineWidth = 1.2;
    g.shadowColor = rgba(this.color, 0.7);
    g.shadowBlur = 10;
    // 上くちびる（山が 2 つ）
    g.beginPath();
    g.moveTo(-hw, 0);
    g.bezierCurveTo(-hw * 0.7, outU * 0.9, -hw * 0.3, outU * 1.12, 0, outU * 0.88);
    g.bezierCurveTo(hw * 0.3, outU * 1.12, hw * 0.7, outU * 0.9, hw, 0);
    g.bezierCurveTo(hw * 0.6, inU * 1.15, -hw * 0.6, inU * 1.15, -hw, 0);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.stroke();
    // 下くちびる（ふっくら）
    g.beginPath();
    g.moveTo(-hw, 0);
    g.bezierCurveTo(-hw * 0.66, outL * 1.18, hw * 0.66, outL * 1.18, hw, 0);
    g.bezierCurveTo(hw * 0.6, inL * 1.15, -hw * 0.6, inL * 1.15, -hw, 0);
    g.closePath();
    g.fill();
    g.stroke();
    // つや
    g.fillStyle = 'rgba(255, 255, 255, 0.75)';
    g.beginPath();
    g.ellipse(-hw * 0.22, (inL + outL) * 0.52, hw * 0.22, r * 0.07, 0.06, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.5)';
    g.beginPath();
    g.ellipse(-hw * 0.3, (inU + outU) * 0.52, hw * 0.12, r * 0.045, -0.2, 0, Math.PI * 2);
    g.fill();
    // 口角のくぼみ
    g.fillStyle = rgba(LIPS.deep, 0.8);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.ellipse(s * hw * 0.97, 0, r * 0.05, r * 0.035, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }
}
