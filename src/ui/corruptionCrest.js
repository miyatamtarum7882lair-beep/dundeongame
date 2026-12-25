// File: src/ui/corruptionCrest.js
// 堕ち度のハートの刻印（画面左下・経験値の濃さの管の左。高解像度層）。段階ごとにハートが1つずつ濃いピンクに染まり、
// 今の段階の進みは、ハートの下から液が満ちていくように見せる。
// 段階が上がると、ハートがはじけて名前が出る。画面の縁もうっすら桃色に染まっていく。
// 2026-12-18：堕ちるおくすり（battle/combatEast.fallBoostStart）：針が刺さってから、上がった段のハートが下から満ちていき（inject）、満ちきってからはじける。
//   もう いっぱいなら、ハートが肥大する（setSwell：ひとまわりずつ大きく、張りつめたつや・速い鼓動。ハートどうしが押し合う）
import { CORRUPTION, corruptionState } from '../data/corruption.js';
import { drawShape } from './fxShapes.js';
import { shapePath } from './drawnBox.js';

const HEART = shapePath('M0 0.9 C-1.3 0.1 -0.9 -0.9 0 -0.35 C0.9 -0.9 1.3 0.1 0 0.9 Z');
const COL_GAP = 24;   // 縦一列のハートの間（2026-12-17）

export class CorruptionCrest {
  constructor({ B, getPersistent, getSettings }) {
    this.B = B;
    this.cfg = B.corruptionUi;
    this.getPersistent = getPersistent;
    this.getSettings = getSettings;
    this.state = corruptionState(getPersistent());
    this.time = 0;
    this.rise = null;     // 段階が上がった演出 { age, level }
    this.sparks = [];
    this.inj = null;      // おくすりで満ちていく { from, t, dur }
    this.swellN = 0;      // ハートの肥大（0〜3）
    this.swellS = 0;      // 見た目の肥大（なめらかに追う）
    this.swellPop = 0;    // 肥大した瞬間
  }

  /** 堕ちるおくすりが刺さる（syringe の fall の知らせ）。delay 秒後（針が刺さって薬が入る）から、dur 秒で満ちる */
  inject({ from = 0, up = 0, delay = 0.85, dur = 0.75 } = {}) {
    if (up > 0) this.inj = { from, t: -delay, dur };
  }

  /** ハートの肥大（0 でしぼむ）。増えたら、むくっとふくらむ */
  setSwell(n, pop = false) {
    if (pop && n > this.swellN) this.swellPop = 1;
    this.swellN = Math.max(0, n | 0);
  }

  /** 肥大の倍率（ハートの大きさ） */
  swellScale() {
    return 1 + 0.24 * this.swellS;
  }

  // 永続データが変わったら呼ぶ。段階が上がったら true（呼び出し側でログ・音）
  refresh() {
    const next = corruptionState(this.getPersistent());
    const up = next.level > this.state.level;
    this.state = next;
    if (up) {
      // おくすりで満ちるときは、満ちきってから、はじける
      this.rise = { age: this.inj ? this.inj.t - this.inj.dur : 0, level: next.level };
      this.sparkPending = this.rise.age < 0;
      if (!this.sparkPending) this.burst();
    }
    return up;
  }

  burst() {
    {   // 上がったハートから、ハートがはじける
      for (let i = 0; i < 24; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 60 + Math.random() * 160;
        this.sparks.push({ x: 0, y: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, age: 0, life: 0.8 + Math.random() * 0.5, size: 4 + Math.random() * 6 });
      }
    }
  }

  update(dt) {
    this.time += dt;
    if (this.rise) {
      this.rise.age += dt;
      if (this.sparkPending && this.rise.age >= 0) { this.sparkPending = false; this.burst(); }
      if (this.rise.age > 2.6) this.rise = null;
    }
    if (this.inj) { this.inj.t += dt; if (this.inj.t > this.inj.dur) this.inj = null; }
    this.swellS += (this.swellN - this.swellS) * Math.min(1, dt * 3);
    this.swellPop = Math.max(0, this.swellPop - dt * 1.6);
    for (const p of this.sparks) {
      p.age += dt;
      p.vy += 120 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.sparks = this.sparks.filter((p) => p.age < p.life);
  }

  // 画面の縁の桃色（drawTint の層）
  drawVignette(g) {
    const mood = this.state.mood;
    if (mood <= 0.01 || this.getSettings().flashback === 'reduced') return;
    const { logicalWidth: lw, logicalHeight: lh } = this.B.render;
    const breathe = 0.85 + 0.15 * Math.sin(this.time * 1.4);
    const a = this.cfg.edgeAlpha * mood * breathe;
    const grad = g.createRadialGradient(lw / 2, lh / 2, lh * 0.35, lw / 2, lh / 2, lh * 0.95);
    grad.addColorStop(0, 'rgba(255, 79, 163, 0)');
    grad.addColorStop(1, `rgba(255, 79, 163, ${a.toFixed(3)})`);
    g.save();
    g.fillStyle = grad;
    g.fillRect(0, 0, lw, lh);
    g.restore();
  }

  /**
   * 2026-12-17：経験値の濃さの管の左に、縦一列（下が 1 段目・上へ積み上がる）。
   *   col：{ x：列の真ん中, bottom：いちばん下のハートの高さ }（HUD の座標）。ハートの位置は hearts() と同じ
   */
  hearts(col) {
    const gap = COL_GAP * (1 + 0.25 * (this.swellScale() - 1));   // 肥大すると、列の間も少し広がる（ハートどうしは押し合う）
    return [0, 1, 2, 3, 4].map((i) => ({ x: col.x, y: col.bottom - i * gap }));
  }

  draw(g, fontFamily, col) {
    const st = this.state;
    const sw = this.swellS;
    const size = 11 * this.swellScale();
    const H = this.hearts(col);
    const topY = H[4].y;
    g.save();
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(30, 0, 20, 0.85)';
    g.font = `bold 11px ${fontFamily}`;
    g.fillStyle = '#ffb3d9';
    const ly = topY - (st.level > 0 ? 36 : 22);
    g.strokeText('堕ち度', col.x, ly);
    g.fillText('堕ち度', col.x, ly);
    if (st.level > 0) {   // 段の名前：「堕ち度」の下に、その段の色で
      g.font = `bold 10px ${fontFamily}`;
      g.fillStyle = CORRUPTION.colors[st.level];
      g.strokeText(CORRUPTION.names[st.level], col.x, ly + 14);
      g.fillText(CORRUPTION.names[st.level], col.x, ly + 14);
    }

    for (let i = 0; i < 5; i++) {
      const cx = H[i].x;
      const cy = H[i].y;
      // おくすりで満ちている途中のハート（下から満ちる）
      const injF = this.inj && i >= this.inj.from && i < st.level ? Math.max(0, Math.min(1, this.inj.t / this.inj.dur)) : null;
      const filled = i < st.level && injF == null;
      const current = i === st.level || injF != null;
      const fillK = injF ?? st.fill;
      const beat = filled && st.level >= 3 ? 1 + (0.08 + 0.06 * sw) * Math.max(0, Math.sin(this.time * (4 + 2 * sw) + i)) : 1;
      const pop = (this.rise && this.rise.age >= 0 && i === this.rise.level - 1 ? 1 + 0.6 * Math.max(0, 1 - this.rise.age / 0.5) : 1) * (1 + 0.35 * this.swellPop * this.swellPop);
      g.save();
      g.translate(cx, cy);
      g.scale(size * beat * pop, size * beat * pop);
      // 殻（空のハート）
      g.fillStyle = 'rgba(40, 6, 30, 0.75)';
      g.fill(HEART);
      // 中身。満ちたハートは段階の色、今の段階は下から満ちる
      if (filled || (current && fillK > 0)) {
        g.save();
        if (current) {
          g.beginPath();
          g.rect(-1.5, 0.9 - 1.8 * fillK, 3, 3);
          g.clip();
        }
        g.fillStyle = CORRUPTION.colors[Math.min(CORRUPTION.colors.length - 1, i + 1)];
        g.shadowColor = '#ff4fa3';
        g.shadowBlur = filled ? 10 : 4;
        g.fill(HEART);
        g.restore();
      }
      if (filled && sw > 0.02) {   // 肥大：張りつめた皮のつや
        g.save();
        g.globalAlpha *= Math.min(1, sw);
        g.fillStyle = 'rgba(255, 255, 255, 0.55)';
        g.beginPath();
        g.ellipse(-0.42, -0.28, 0.24, 0.13, -0.6, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      g.lineWidth = 0.14 / (1 + 0.3 * sw);
      g.strokeStyle = filled ? 'rgba(255, 230, 245, 0.9)' : 'rgba(255, 179, 217, 0.55)';
      g.stroke(HEART);
      g.restore();
    }

    // 段階が上がった瞬間：はじけるハートと名前（おくすりで満ちている間は、まだ）
    if (this.rise && this.rise.age >= 0) {
      const k = this.rise.age / 2.6;
      const { x: cx, y: cy } = H[this.rise.level - 1];
      for (const p of this.sparks) {
        g.save();
        g.translate(cx + p.x, cy + p.y);
        g.globalAlpha = Math.max(0, 1 - p.age / p.life);
        drawShape(g, 'heart', p.size, CORRUPTION.colors[this.rise.level]);
        g.restore();
      }
      g.globalAlpha = Math.max(0, Math.min(1, (1 - k) / 0.3));
      g.textAlign = 'left';
      g.font = `900 17px ${fontFamily}`;
      g.lineWidth = 5;
      g.shadowColor = '#ff2d86';
      g.shadowBlur = 14;
      g.strokeStyle = 'rgba(40, 0, 25, 0.95)';
      g.fillStyle = CORRUPTION.colors[this.rise.level];
      const text = `堕ち度 上昇【${CORRUPTION.names[this.rise.level]}】`;
      const ry = cy - 6 * (1 - Math.min(1, this.rise.age / 0.3));   // 上がったハートの右（管の上に、しばらく重ねて）
      g.strokeText(text, cx + 16, ry);
      g.fillText(text, cx + 16, ry);
    }
    g.restore();
  }
}
