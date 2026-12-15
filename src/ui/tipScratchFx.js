// File: src/ui/tipScratchFx.js
// 先っぽカリカリ（2026-12-15。battle/girls/east/index.js・東洋の町の金ビキニのギャル）の見た目：
//   経験値の濃さの管の「先っぽ」（いちばん上）を、長い色つきのネイルの指先で、カリカリ、カリカリ……と n 回引っかく。
//   ・指は右上から管の先へのび、ネイルが先っぽのふちを左右に 2 往復ずつ引っかく（白い引っかき跡が、少しのあいだ残る）
//   ・引っかくたびに、管の白いとろみが先っぽへ寄って、ぷるっと震える（先っぽが白く光ってふくらむ）。「カリッ♡」
//   ・もみもみが重なっているほど（stacks）、引っかき跡がピンクに濃くなる
//   画面は揺らさない・点滅させない。間合いは combat 側の濃さの上がり（0.15 + 0.42 × i 秒）に合わせる
const SKIN = '#ffdccd';
const SKIN_SH = '#f0b8a8';

export class TipScratchFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.t = -1;
    this.n = 0;
    this.color = '#ffc23a';
    this.stacks = 0;
    this.marks = [];   // { x0, x1, y, t }
    this.words = [];
  }

  active() {
    return this.t >= 0 || this.marks.length > 0;
  }

  clear() {
    this.t = -1;
    this.marks = [];
    this.words = [];
  }

  /** combat の 'tipScratch'：{ n, color, stacks } */
  start({ n = 3, color = null, stacks = 0 }) {
    this.t = 0;
    this.n = n;
    this.stacks = stacks;
    if (color) this.color = color;
    this.done = new Set();
  }

  /** いま何回目の引っかきの、どの位置か：{ i, p（0〜1）} か null */
  phase() {
    if (this.t < 0.15) return null;
    const u = (this.t - 0.15) / 0.42;
    const i = Math.floor(u);
    if (i >= this.n) return null;
    return { i, p: u - i };
  }

  update(dt) {
    for (const m of this.marks) m.t += dt;
    this.marks = this.marks.filter((m) => m.t < 1.6);
    for (const w of this.words) w.t += dt;
    this.words = this.words.filter((w) => w.t < 1.0);
    if (this.t < 0) return;
    this.t += dt;
    if (this.t > 0.15 + 0.42 * this.n + 0.5) this.t = -1;
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ tube: { x: number, y: number, w: number, h: number } }} o
   */
  draw(g, { tube }) {
    if (!tube || !this.active()) return;
    const cx = tube.x + tube.w / 2;
    const top = tube.y + 6;
    // 引っかき跡（先っぽのふち）
    for (const m of this.marks) {
      g.save();
      g.globalAlpha *= Math.max(0, 1 - m.t / 1.6);
      g.strokeStyle = this.stacks > 0 ? '#ff6fb5' : '#ffffff';
      g.lineWidth = 1.4;
      g.beginPath();
      g.moveTo(m.x0, m.y);
      g.quadraticCurveTo((m.x0 + m.x1) / 2, m.y + 3, m.x1, m.y - 1);
      g.stroke();
      g.restore();
    }
    const ph = this.t >= 0 ? this.phase() : null;
    // 管の先っぽへ寄る、白いとろみ（引っかくたび、ぷるっ）
    if (this.t >= 0) {
      const pulse = ph ? Math.sin(ph.p * Math.PI) : 0;
      const k = Math.min(1, this.t / 0.2) * (ph ? 1 : Math.max(0, 1 - (this.t - (0.15 + 0.42 * this.n)) / 0.5));
      const gl = g.createRadialGradient(cx, top + 4, 1, cx, top + 8, tube.w * (0.7 + 0.25 * pulse));
      gl.addColorStop(0, `rgba(255, 252, 245, ${(0.6 + 0.3 * pulse) * k})`);
      gl.addColorStop(1, 'rgba(255, 252, 245, 0)');
      g.fillStyle = gl;
      g.beginPath();
      g.ellipse(cx, top + 6, tube.w * (0.55 + 0.1 * pulse), 14 + 6 * pulse, 0, 0, Math.PI * 2);
      g.fill();
    }
    if (this.t < 0) return;
    // 指：右上から、先っぽへ。ネイルが左右に 2 往復
    const inK = Math.min(1, this.t / 0.15);
    const outK = Math.max(0, Math.min(1, (this.t - (0.15 + 0.42 * this.n)) / 0.35));
    let sx = 0;
    if (ph) {
      const sw = Math.sin(ph.p * Math.PI * 4);   // 2 往復
      sx = sw * tube.w * 0.32;
      const key = `${ph.i}`;
      if (ph.p > 0.1 && !this.done.has(key)) {
        this.done.add(key);
        this.words.push({ x: cx + tube.w / 2 + 8, y: top - 6, t: 0, text: ph.i === this.n - 1 ? 'カリカリッ♡' : 'カリッ♡' });
      }
      if (Math.random() < 0.5) this.marks.push({ x0: cx + sx - 5, x1: cx + sx + 5, y: top + 2 + Math.random() * 6, t: 0 });
    }
    const tipX = cx + sx;
    const tipY = top + 2;
    const off = (1 - inK + outK) * 50;
    g.save();
    g.globalAlpha *= Math.min(inK, 1 - outK);
    g.translate(tipX + off * 0.7, tipY - off * 0.7);
    g.rotate(-0.9);   // 指は右上から、先を左下へ
    // 指（人さし指。のびた形）
    const fg = g.createLinearGradient(0, -5, 0, 5);
    fg.addColorStop(0, SKIN_SH);
    fg.addColorStop(0.5, SKIN);
    fg.addColorStop(1, SKIN_SH);
    g.fillStyle = fg;
    g.beginPath();
    g.roundRect(4, -5, 40, 10, 5);
    g.fill();
    // 手の甲（指の根もと）と、ほかの指（握る）
    g.beginPath();
    g.ellipse(50, 2, 14, 11, 0, 0, Math.PI * 2);
    g.fill();
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.ellipse(40 + i * 3, 8 + i * 3, 7, 4.5, 0.4, 0, Math.PI * 2);
      g.fill();
    }
    // 長いネイル（色つき・つや）
    g.fillStyle = this.color;
    g.beginPath();
    g.moveTo(8, -4);
    g.lineTo(-6, -1);
    g.quadraticCurveTo(-9, 0, -6, 1.5);
    g.lineTo(8, 4);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.75)';
    g.fillRect(-2, -1.6, 8, 1.2);
    g.fillStyle = '#ff6fa8';
    heart(g, 2, 1, 2.2);
    g.restore();
    // 言葉
    g.save();
    g.font = `900 13px ${this.font}`;
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (const w of this.words) {
      g.globalAlpha = Math.max(0, Math.min(1, (1 - w.t) / 0.35));
      const y = w.y - w.t * 14;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
      g.strokeText(w.text, w.x, y);
      g.fillStyle = '#fff0c8';
      g.fillText(w.text, w.x, y);
    }
    g.restore();
  }
}

function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.5, y - s, x, y - s * 0.45);
  g.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
  g.fill();
}
