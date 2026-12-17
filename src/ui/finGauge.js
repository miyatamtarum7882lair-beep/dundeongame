// File: src/ui/finGauge.js
// 必殺ゲージ（2026-12-16 作り直し。前は 28px の四角い枠の中が満ちるだけで、溜まっているのが分かりにくかった）。
//   左上のスキルの列の最後に、横長のガラスのカプセル。左に武器の紋章（丸）、右へ光の液が満ちていく。
//     ・液：武器の色 → 金 → 白のつや。斜めの光の筋がゆっくり流れ、20% ごとに目盛り
//     ・満タン：ふちが脈打って光り、星の粒がこぼれ、「満タン T」。紋章のまわりに光の輪
//     ・封印：紫の幕と錠
//   吸いつかれる（battle/combatFinSuck.js の 'finSuck'）：カプセルの右のはしに、くちびるが横から吸いつく。
//     吸うたびに、くちびるがきゅっとすぼまり、液の先から光の粒がくちびるへ吸いこまれ、液がゆっくり減る（ちゅうう♡）。
//     離れるとき、ちゅぽんっ♡ とハート。画面は揺らさない・点滅しない
import { drawOnoma } from './onoma.js';

const SUCK_WORDS = ['ちゅうう♡', 'ずぞぞっ♡', 'ちゅるるっ♡', 'んく、んく♡'];

export class FinGauge {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.shown = null;     // 見た目の満ち具合（0〜1。吸われると、ゆっくり下がる）
    this.lastTime = null;
    this.lips = null;      // { color, k（出ている度合い）, on, press, pop }
    this.motes = [];       // 吸いこまれる光の粒 { u, y, s, t, life }
    this.sparks = [];      // 満タンの星 { x, y, vx, vy, t, life }
    this.words = [];       // { text, t, size }
    this.hearts = [];
    this.box = null;
  }

  /** 'finSuck'：latch（吸いつく）・pulse（ひと吸い）・end（離れる） */
  event(ev) {
    if (ev.phase === 'latch') {
      this.lips = { color: ev.color ?? '#ff6fb5', k: 0, on: true, press: 0, pop: 0 };
    } else if (ev.phase === 'pulse') {
      if (!this.lips) this.lips = { color: ev.color ?? '#ff6fb5', k: 0, on: true, press: 0, pop: 0 };
      this.lips.press = 1;
      for (let i = 0; i < 14; i++) this.motes.push({ u: -Math.random() * 0.5, y: (Math.random() - 0.5) * 0.7, s: 1.2 + Math.random() * 1.8, t: 0, life: 0.9 + Math.random() * 0.3 });
      this.words.push({ text: SUCK_WORDS[Math.floor(Math.random() * SUCK_WORDS.length)], t: 0, size: 17 });
    } else if (ev.phase === 'end') {
      if (this.lips) {
        this.lips.on = false;
        if (ev.done || ev.escaped) this.lips.pop = 1;
      }
      if (ev.done || ev.escaped) {
        this.words.push({ text: 'ちゅぽんっ♡', t: 0, size: 19 });
        for (let i = 0; i < 5; i++) this.hearts.push({ dx: (Math.random() - 0.3) * 30, dy: -10 - Math.random() * 20, t: 0, life: 1 + Math.random() * 0.4, s: 3 + Math.random() * 3 });
      }
    }
  }

  update(dt, k) {
    if (this.shown == null) this.shown = k;
    // 増えるときはすぐ・減るとき（吸われる）は、ゆっくり
    this.shown = k > this.shown ? Math.min(k, this.shown + dt * 0.8) : Math.max(k, this.shown - dt * 0.35);
    const L = this.lips;
    if (L) {
      L.k = Math.max(0, Math.min(1, L.k + (L.on ? 3 : -2.2) * dt));
      L.press = Math.max(0, L.press - dt * 1.4);
      L.pop = Math.max(0, L.pop - dt * 2.5);
      if (!L.on && L.k <= 0) this.lips = null;
    }
    for (const m of this.motes) m.t += dt;
    this.motes = this.motes.filter((m) => m.t < m.life);
    for (const s of this.sparks) { s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 20 * dt; }
    this.sparks = this.sparks.filter((s) => s.t < s.life);
    for (const w of this.words) w.t += dt;
    this.words = this.words.filter((w) => w.t < 1.2);
    for (const h of this.hearts) h.t += dt;
    this.hearts = this.hearts.filter((h) => h.t < h.life);
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {number} x  左上
   * @param {number} y
   * @param {number} w  全体の幅
   * @param {number} h  高さ（スキルの枠と同じ）
   * @param {{ fin: { icon: string, color: string }, k: number, ready: boolean, hover: boolean, sealed: number, time: number }} o
   */
  draw(g, x, y, w, h, o) {
    const time = o.time ?? 0;
    const dt = this.lastTime == null ? 0 : Math.max(0, Math.min(0.1, time - this.lastTime));
    this.lastTime = time;
    const k = Math.max(0, Math.min(1, o.k));
    this.update(dt, k);
    const v = this.shown;
    const full = k >= 1 && !o.sealed;
    const pulse = full ? 0.5 + 0.5 * Math.sin(time * 4.5) : 0;
    const col = o.fin.color ?? '#ffd36b';
    const er = h / 2 + 2;                 // 紋章の半径
    const ex = x + er;
    const ey = y + h / 2;
    const bx = x + er * 2 - 6;            // カプセルの左
    const bw = x + w - bx;                // カプセルの幅
    const bh = Math.round(h * 0.64);
    const by = ey - bh / 2;
    this.box = { x: bx, y: by, w: bw, h: bh };
    g.save();
    // ---- カプセル（ガラス）----
    g.fillStyle = 'rgba(18, 10, 28, 0.9)';
    g.beginPath();
    g.roundRect(bx, by, bw, bh, bh / 2);
    g.fill();
    g.save();
    g.beginPath();
    g.roundRect(bx + 2, by + 2, bw - 4, bh - 4, (bh - 4) / 2);
    g.clip();
    const fw = (bw - 4) * v;
    if (fw > 0.5) {
      const lg = g.createLinearGradient(bx, 0, bx + bw, 0);
      lg.addColorStop(0, shade(col, -0.25));
      lg.addColorStop(0.65, col);
      lg.addColorStop(1, '#ffe9a8');
      g.fillStyle = lg;
      g.fillRect(bx + 2, by + 2, fw, bh - 4);
      // 斜めの光の筋（ゆっくり流れる）
      g.save();
      g.beginPath();
      g.rect(bx + 2, by + 2, fw, bh - 4);
      g.clip();
      g.globalAlpha = full ? 0.35 + 0.2 * pulse : 0.22;
      g.fillStyle = '#ffffff';
      const step = 16;
      const off = (time * 22) % step;
      for (let sx = bx - bh + off; sx < bx + fw + bh; sx += step) {
        g.beginPath();
        g.moveTo(sx, by + bh);
        g.lineTo(sx + 5, by + bh);
        g.lineTo(sx + 5 + bh * 0.7, by);
        g.lineTo(sx + bh * 0.7, by);
        g.closePath();
        g.fill();
      }
      g.restore();
      // 液の先（右のはし）：白く光る
      const tipX = bx + 2 + fw;
      const tg = g.createRadialGradient(tipX, ey, 0.5, tipX, ey, bh * 0.9);
      tg.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      tg.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = tg;
      g.fillRect(tipX - bh, by, bh * 1.2, bh);
    }
    // 上のつや
    const gl = g.createLinearGradient(0, by, 0, by + bh);
    gl.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
    gl.addColorStop(0.45, 'rgba(255, 255, 255, 0.05)');
    gl.addColorStop(1, 'rgba(0, 0, 0, 0.15)');
    g.fillStyle = gl;
    g.fillRect(bx, by, bw, bh);
    // 目盛り（20% ごと）
    g.strokeStyle = 'rgba(255, 240, 250, 0.35)';
    g.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const tx = bx + 2 + (bw - 4) * (i / 5);
      g.beginPath();
      g.moveTo(tx, by + bh * 0.62);
      g.lineTo(tx, by + bh - 2);
      g.stroke();
    }
    g.restore();
    // ふち
    g.lineWidth = o.hover ? 2.6 : full ? 2.2 : 1.6;
    g.strokeStyle = full ? col : 'rgba(220, 190, 230, 0.75)';
    g.shadowColor = col;
    g.shadowBlur = full ? 6 + 10 * pulse : o.hover ? 6 : 0;
    g.beginPath();
    g.roundRect(bx, by, bw, bh, bh / 2);
    g.stroke();
    g.shadowBlur = 0;
    // 文字：左に「必殺」、右に % か「満タン T」
    g.font = `900 ${Math.round(bh * 0.62)}px ${this.font}`;
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(30, 6, 24, 0.9)';
    g.textAlign = 'left';
    g.strokeText('必殺', bx + 9, ey + 0.5);
    g.fillStyle = '#fff4fa';
    g.fillText('必殺', bx + 9, ey + 0.5);
    const tag = o.sealed ? `封印 ${o.sealed}` : full ? '満タン  T' : `${Math.floor(k * 100)}%`;
    g.textAlign = 'right';
    g.strokeText(tag, bx + bw - 9, ey + 0.5);
    g.fillStyle = full ? '#fff6c8' : '#ffd6ec';
    g.fillText(tag, bx + bw - 9, ey + 0.5);
    // ---- 紋章 ----
    if (full) {
      g.save();
      g.globalAlpha = 0.5 + 0.4 * pulse;
      g.strokeStyle = col;
      g.lineWidth = 2;
      g.shadowColor = col;
      g.shadowBlur = 12;
      g.beginPath();
      g.arc(ex, ey, er + 3 + 2 * pulse, 0, Math.PI * 2);
      g.stroke();
      g.restore();
      if (Math.random() < dt * 6) this.sparks.push({ x: bx + Math.random() * bw, y: by + bh / 2, vx: (Math.random() - 0.5) * 20, vy: -18 - Math.random() * 16, t: 0, life: 0.9 + Math.random() * 0.5 });
    }
    const eg = g.createRadialGradient(ex - er * 0.3, ey - er * 0.35, 1, ex, ey, er);
    eg.addColorStop(0, '#ffffff');
    eg.addColorStop(0.35, full ? col : shade(col, -0.1));
    eg.addColorStop(1, shade(col, -0.55));
    g.fillStyle = eg;
    g.beginPath();
    g.arc(ex, ey, er, 0, Math.PI * 2);
    g.fill();
    // 紋章の中も、溜まった分だけ下から明るく
    g.save();
    g.beginPath();
    g.arc(ex, ey, er - 2, 0, Math.PI * 2);
    g.clip();
    g.fillStyle = 'rgba(20, 8, 26, 0.55)';
    g.fillRect(ex - er, ey - er, er * 2, er * 2 * (1 - v));
    g.restore();
    g.strokeStyle = full ? '#fff3c4' : 'rgba(255, 230, 245, 0.8)';
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(ex, ey, er, 0, Math.PI * 2);
    g.stroke();
    g.font = `bold ${Math.round(er * 1.05)}px ${this.font}`;
    g.textAlign = 'center';
    g.lineWidth = 3;
    g.strokeStyle = 'rgba(30, 6, 24, 0.85)';
    g.strokeText(o.fin.icon, ex, ey + 1);
    g.fillStyle = '#ffffff';
    g.fillText(o.fin.icon, ex, ey + 1);
    // 封印
    if (o.sealed) {
      g.fillStyle = 'rgba(42, 15, 74, 0.6)';
      g.beginPath();
      g.roundRect(x, y, w, h, h / 2);
      g.fill();
    }
    // 満タンの星
    for (const s of this.sparks) {
      g.globalAlpha = Math.max(0, 1 - s.t / s.life);
      g.fillStyle = s.t < 0.2 ? '#ffffff' : '#ffe9a8';
      star(g, s.x, s.y, 2.4);
    }
    g.globalAlpha = 1;
    // ---- 吸いつくくちびる ----
    if (this.lips) this.drawLips(g, bx, by, bw, bh, v, time);
    for (const hh of this.hearts) {
      g.globalAlpha = Math.max(0, 1 - hh.t / hh.life);
      g.fillStyle = this.lips?.color ?? '#ff6fb5';
      heart(g, bx + bw + 14 + hh.dx, ey + hh.dy - hh.t * 18, hh.s);
    }
    g.globalAlpha = 1;
    for (const wd of this.words) {
      const pop = wd.t < 0.12 ? 0.6 + 3.3 * wd.t : 1;
      drawOnoma(g, wd.text, bx + bw + 26, by - 12 - wd.t * 12, { size: wd.size, align: 'left', scale: pop, alpha: Math.max(0, Math.min(1, (1.2 - wd.t) / 0.35)) });
    }
    g.restore();
  }

  /** 右のはしに、横から吸いつくくちびる（口は左を向く）。吸うたびにすぼまり、液の先から光の粒が吸いこまれる */
  drawLips(g, bx, by, bw, bh, v, time) {
    const L = this.lips;
    const ey = by + bh / 2;
    const mx = bx + bw - 2 + (1 - L.k) * 26 + L.pop * 10;   // 口の先（カプセルの右のはしにかぶさる）
    const sq = L.press;                                      // すぼまり
    const wob = Math.sin(time * 7) * 0.06 * L.k;
    // 吸いこまれる光の粒：液の先 → 口
    const tipX = bx + 2 + (bw - 4) * v;
    for (const m of this.motes) {
      const u = Math.max(0, Math.min(1, (m.t / m.life) * 1.3 + m.u));
      if (u <= 0) continue;
      const e = u * u;
      const px = tipX + (mx - tipX) * e;
      const py = ey + m.y * bh * (1 - e);
      g.globalAlpha = L.k * Math.min(1, (1 - u) * 3);
      g.fillStyle = u > 0.6 ? '#ffffff' : '#ffe9a8';
      g.beginPath();
      g.arc(px, py, m.s * (1 - 0.4 * e), 0, Math.PI * 2);
      g.fill();
    }
    // 吸われている筋（液の先から、口へ）
    if (sq > 0.05 && v > 0.01) {
      const sg = g.createLinearGradient(tipX, 0, mx, 0);
      sg.addColorStop(0, 'rgba(255, 233, 168, 0)');
      sg.addColorStop(1, `rgba(255, 250, 235, ${0.7 * sq})`);
      g.fillStyle = sg;
      g.fillRect(Math.min(tipX, mx), ey - bh * 0.18, Math.abs(mx - tipX), bh * 0.36);
    }
    g.globalAlpha = L.k;
    g.save();
    g.translate(mx + 14, ey);
    g.rotate(wob);
    g.scale(1 - 0.12 * sq, 1 + 0.06 * sq);
    // ぽってりした上下のくちびる（左を向いて、カプセルの先をくわえる）。右のはしが口の端
    const th = 4.6 + 1 * (1 - sq);       // くちびるの厚み（すぼまると薄く、前へ）
    const reach = 17 + 5 * sq;             // 前へ突き出す長さ
    const gap = bh / 2 - 0.5 - 2 * sq;     // 上下のあいだ（カプセルの太さ）
    const lipG = g.createLinearGradient(-reach, 0, 12, 0);
    lipG.addColorStop(0, '#ffb3d6');
    lipG.addColorStop(0.45, L.color);
    lipG.addColorStop(1, shade(L.color, -0.4));
    for (const sgn of [-1, 1]) {
      const yIn = sgn * gap;                 // カプセルに当たる側
      const yOut = sgn * (gap + th * 1.7);   // 外側のふくらみ
      g.fillStyle = lipG;
      g.beginPath();
      g.moveTo(12, sgn * (gap * 0.4));       // 口の端
      g.bezierCurveTo(4, yOut * 1.05, -reach * 0.7, yOut, -reach, yIn + sgn * th * 0.9);
      g.bezierCurveTo(-reach - 3, yIn + sgn * th * 0.2, -reach + 3, yIn, -reach * 0.4, yIn);
      g.bezierCurveTo(0, yIn, 6, sgn * gap * 0.6, 12, sgn * (gap * 0.4));
      g.fill();
      // くちびるの縦のしわ
      g.strokeStyle = 'rgba(150, 20, 70, 0.35)';
      g.lineWidth = 0.8;
      for (let i = 0; i < 3; i++) {
        const lx = -reach * (0.2 + 0.22 * i);
        g.beginPath();
        g.moveTo(lx, yIn + sgn * 1.5);
        g.lineTo(lx - 1, yIn + sgn * th * 1.3);
        g.stroke();
      }
      // つや
      g.fillStyle = 'rgba(255, 255, 255, 0.75)';
      g.beginPath();
      g.ellipse(-reach * 0.55, yIn + sgn * th * 0.9, reach * 0.22, 1.7, sgn * 0.15, 0, Math.PI * 2);
      g.fill();
    }
    // 口の端の影
    g.fillStyle = 'rgba(70, 8, 36, 0.8)';
    g.beginPath();
    g.ellipse(9, 0, 3, gap * 0.55, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    g.globalAlpha = 1;
  }
}

function shade(hex, amt) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex ?? '');
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const f = (c) => Math.round(Math.max(0, Math.min(255, amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  return `rgb(${f(n >> 16)}, ${f((n >> 8) & 255)}, ${f(n & 255)})`;
}

function star(g, x, y, s) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 ? s * 0.4 : s;
    const a = (i * Math.PI) / 4;
    g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  g.closePath();
  g.fill();
}

function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.5, y - s, x, y - s * 0.45);
  g.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
  g.fill();
}
