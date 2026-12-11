// File: src/ui/densityGauge.js
// 経験値の濃さのゲージ（画面の左側。上限なし）。
//   1本（balance.expDensity.layer）を超えると、色が深くなって次の層に入る。濃くなった瞬間は、ハートの泡が立ちのぼる。

// 層ごとの色（浅い → 深い）。それより先は、いちばん深い色のまま輝きが増す
const LAYERS = [
  ['#ffe9a8', '#ffc85a'],
  ['#ffc06b', '#ff8a3d'],
  ['#ff9fd0', '#ff4fa3'],
  ['#ff5fa8', '#e0156e'],
  ['#e0388f', '#a10d5e'],
  ['#b4247c', '#6e0a52'],
  ['#8d1a7a', '#4a0745']
];
const layerColor = (i) => LAYERS[Math.min(LAYERS.length - 1, Math.max(0, i))];

export class DensityGauge {
  constructor(B) {
    this.B = B;
    this.shown = null;      // 表示している値（なめらかに追いつく）
    this.flash = 0;
    this.bubbles = [];
    this.pops = [];
    this.surge = 0;        // 濃くなった瞬間：管がふくらみ、外側に光の輪（2026-12-11）
    this.band = null;      // 増えた分：液の、前の高さから今の高さまでが光る { from, to, t }
    this.sparks = [];      // 液面から、管の外へはじけるハート
  }

  /** combat の 'expDensity' イベント */
  onChange({ gain, total, spent, cooled }) {
    if (cooled) {
      this.pops.push({ text: `階段で頭が冷えた ${Math.round(gain)}`, t: 0, color: '#9fe3ff' });
      return;
    }
    if (spent) {
      this.flash = 1;
      this.pops.push({ text: '搾り出された……♡', t: 0, color: '#ff2d86' });
      return;
    }
    if (!(gain > 0)) return;
    this.flash = Math.min(1, this.flash + Math.min(1, gain / 8));
    this.surge = Math.min(1, this.surge + 0.65 + Math.min(0.35, gain / 10));   // 小さく濃くなっても、はっきり分かるように
    if (total != null) this.band = { from: this.band && this.band.t < 0.6 ? Math.min(this.band.from, total - gain) : total - gain, to: total, t: 0 };
    const ns = Math.min(10, 3 + Math.floor(gain / 1.5));
    for (let i = 0; i < ns; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const v = 50 + Math.random() * 70;
      this.sparks.push({ vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.7 + Math.random() * 0.5, s: 3 + Math.random() * 3, gold: Math.random() < 0.35 });
    }
    if (this.sparks.length > 40) this.sparks.splice(0, this.sparks.length - 40);
    const n = Math.min(6, 1 + Math.floor(gain / 2));
    for (let i = 0; i < n; i++) this.bubbles.push({ x: Math.random(), y: 1, v: 0.35 + Math.random() * 0.4, s: 3 + Math.random() * 3, t: 0 });
    if (gain >= 1) this.pops.push({ text: `+${Math.round(gain)}`, t: 0, color: '#ffd36b' });
    if (total != null && this.shown == null) this.shown = total - gain;
  }

  update(dt, value) {
    if (this.shown == null) this.shown = value;
    this.shown += (value - this.shown) * Math.min(1, dt * 6);
    if (Math.abs(value - this.shown) < 0.05) this.shown = value;
    this.flash = Math.max(0, this.flash - dt * 1.6);
    for (const b of this.bubbles) { b.t += dt; b.y -= b.v * dt; }
    this.bubbles = this.bubbles.filter((b) => b.y > 0 && b.t < 3);
    this.surge = Math.max(0, this.surge - dt * 1.0);
    if (this.band) { this.band.t += dt; if (this.band.t > 1.4) this.band = null; }
    for (const s of this.sparks) { s.t += dt; s.vy += 120 * dt; }
    this.sparks = this.sparks.filter((s) => s.t < s.life);
    for (const p of this.pops) p.t += dt;
    this.pops = this.pops.filter((p) => p.t < 1.2).slice(-4);
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ x: number, y: number, mpRatio: number, time: number, font: string }} o
   */
  draw(g, { x, y, mpRatio, time, font }) {
    const D = this.B.expDensity;
    const v = Math.max(0, this.shown ?? 0);
    const layer = Math.floor(v / D.layer);
    const frac = (v % D.layer) / D.layer;
    // 枠は出さない：管（ゲージ）と倍率だけ
    const tubeW = 22;
    const tubeH = 132;
    const tx = x + 4;
    const ty = y;
    const mul = 1 + v * D.expPer;
    const charging = mpRatio <= D.mpAt;
    g.save();
    // 濃くなった瞬間：管が、ぷくっとふくらむ（中心を支点に。すぐ戻る）
    const swell = 1 + 0.12 * this.surge * this.surge;
    if (swell > 1.001) {
      g.translate(tx + tubeW / 2, ty + tubeH / 2);
      g.scale(swell, 1 + (swell - 1) * 0.4);
      g.translate(-(tx + tubeW / 2), -(ty + tubeH / 2));
    }
    // 管
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.beginPath();
    g.roundRect(tx, ty, tubeW, tubeH, 10);
    g.fill();
    g.save();
    g.beginPath();
    g.roundRect(tx + 2.5, ty + 2.5, tubeW - 5, tubeH - 5, 8);
    g.clip();
    const inner = { x: tx + 2.5, y: ty + 2.5, w: tubeW - 5, h: tubeH - 5 };
    // ひとつ前の層は、管いっぱいに
    if (layer > 0) {
      const [a, b] = layerColor(layer - 1);
      const gr0 = g.createLinearGradient(0, inner.y + inner.h, 0, inner.y);
      gr0.addColorStop(0, b);
      gr0.addColorStop(1, a);
      g.fillStyle = gr0;
      g.globalAlpha = 0.55;
      g.fillRect(inner.x, inner.y, inner.w, inner.h);
      g.globalAlpha = 1;
    }
    // いまの層
    const fh = inner.h * frac;
    const wave = 2 * Math.sin(time * 3);
    const [ca, cb] = layerColor(layer);
    const gr = g.createLinearGradient(0, inner.y + inner.h, 0, inner.y + inner.h - fh);
    gr.addColorStop(0, cb);
    gr.addColorStop(1, ca);
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(inner.x, inner.y + inner.h);
    g.lineTo(inner.x, inner.y + inner.h - fh + wave);
    g.quadraticCurveTo(inner.x + inner.w / 2, inner.y + inner.h - fh - wave * 1.5, inner.x + inner.w, inner.y + inner.h - fh + wave);
    g.lineTo(inner.x + inner.w, inner.y + inner.h);
    g.closePath();
    g.fill();
    // 増えた分：前の液面から、いまの液面までが白く光って、ゆっくり液の色に戻る
    if (this.band) {
      const bl = (val) => (Math.floor(val / D.layer) < layer ? 0 : (val % D.layer) / D.layer);
      const f0 = bl(Math.max(0, this.band.from));
      const f1 = Math.floor(this.band.to / D.layer) > layer ? 1 : bl(this.band.to);
      const top = Math.min(f1, frac);
      if (top > f0) {
        const u = this.band.t / 1.4;
        g.globalAlpha = (1 - u) * 0.85;
        const gb = g.createLinearGradient(inner.x, 0, inner.x + inner.w, 0);
        gb.addColorStop(0, '#fff6c8');
        gb.addColorStop(0.5, '#ffffff');
        gb.addColorStop(1, '#ffd36b');
        g.fillStyle = gb;
        g.fillRect(inner.x, inner.y + inner.h * (1 - top), inner.w, inner.h * (top - f0));
        g.globalAlpha = 1;
      }
    }
    // ハートの泡
    g.fillStyle = '#fff3fa';
    for (const b of this.bubbles) {
      g.globalAlpha = Math.max(0, 1 - b.t / 2.4) * 0.85;
      heart(g, inner.x + 3 + b.x * (inner.w - 6), inner.y + inner.h * b.y, b.s * 0.7);
    }
    g.globalAlpha = 1;
    g.restore();
    // 管のふち（濃くなった瞬間は光る・MP が少ないときは金色に脈打つ）
    g.lineWidth = 1.5 + 2 * this.flash;
    g.strokeStyle = this.flash > 0.05 ? `rgba(255, 79, 163, ${0.5 + 0.5 * this.flash})` : charging ? `rgba(255, 211, 107, ${0.55 + 0.35 * Math.sin(time * 5)})` : 'rgba(255, 190, 225, 0.6)';
    if (this.flash > 0.05 || layer >= 3) { g.shadowColor = '#ff4fa3'; g.shadowBlur = 6 + 8 * this.flash + Math.min(10, layer * 2); }
    g.beginPath();
    g.roundRect(tx, ty, tubeW, tubeH, 10);
    g.stroke();
    g.shadowBlur = 0;
    if (this.surge > 0.02) {
      const k = this.surge;
      const pad = 3 + 9 * (1 - k);
      g.globalAlpha = k;
      g.strokeStyle = '#ff6fb5';
      g.lineWidth = 2;
      g.shadowColor = '#ff4fa3';
      g.shadowBlur = 14;
      g.beginPath();
      g.roundRect(tx - pad, ty - pad, tubeW + pad * 2, tubeH + pad * 2, 10 + pad);
      g.stroke();
      g.shadowBlur = 0;
      g.globalAlpha = 1;
    }
    {
      const sy = inner.y + inner.h - fh;
      for (const s of this.sparks) {
        const u = s.t / s.life;
        g.globalAlpha = Math.max(0, 1 - u);
        g.fillStyle = s.gold ? '#ffd36b' : '#ff6fb5';
        heart(g, tx + tubeW / 2 + s.vx * s.t, sy + s.vy * s.t, s.s * (1 + 0.4 * (1 - u)));
      }
      g.globalAlpha = 1;
    }
    // 名前（2026-12-09）：何のゲージか分かるように、管の上に小さく
    g.textAlign = 'left';
    g.textBaseline = 'bottom';
    g.lineJoin = 'round';
    g.font = `bold 12px ${font}`;
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(0,0,0,0.85)';
    g.strokeText('経験値の濃さ', tx - 2, ty - 4);
    g.fillStyle = '#f3d6e6';
    g.fillText('経験値の濃さ', tx - 2, ty - 4);
    // 倍率（管の右、液面の高さに）
    const nx = tx + tubeW + 8;
    const ny = Math.max(ty + 10, Math.min(ty + tubeH - 10, inner.y + inner.h - fh));
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.font = `bold 17px ${font}`;
    g.lineWidth = 3.5;
    g.strokeStyle = 'rgba(0,0,0,0.85)';
    const t = `×${mul.toFixed(2)}`;
    g.strokeText(t, nx, ny);
    g.fillStyle = layerColor(layer)[0];
    g.fillText(t, nx, ny);
    // 「+N」
    g.font = `bold 13px ${font}`;
    g.lineWidth = 3;
    for (const p of this.pops) {
      g.globalAlpha = Math.max(0, 1 - p.t / 1.2);
      const py = ny - 18 - p.t * 26;
      g.strokeText(p.text, nx, py);
      g.fillStyle = p.color;
      g.fillText(p.text, nx, py);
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
