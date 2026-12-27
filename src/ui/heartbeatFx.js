// File: src/ui/heartbeatFx.js
// 心音の図書委員（2026-12-19。battle/girls/academy/heartbeatLibrarian.js）の HUD の演出：
//   堕ち度のハートの列（濃さの管の左）の横に、彼女の胸の鼓動のハート（大きな桃色のハート）が出て、とくん、とくん、と脈打つ。
//   堕ち度のハートのまわりに、主人公の鼓動の輪が出る。はじめは、彼女の鼓動より少し速くて、ずれている。だんだん合わされて、ぴったり重なる（細い糸で、つながる）。
//   重なっているあいだ、ひと打ちごとに、堕ち度のハートの輪が、ポンプのように、きゅっとしぼんでふくらみ、
//     EXP の札から、レベルのオーブの左のふちを通って、堕ち度のハートの列を上がり、彼女のハートへ、桃色の脈が流れる。
//   見えない所にいると、輪が、また ずれていく（糸が、点線になって薄れる）。誘いを断ると、彼女のハートが、本のかげに かくれる。
import { PINK, Bits, easeOut, heart, hill, pill, rgba } from './academyParts.js';
import { clamp01, lerp } from '../core/util.js';

const P = 1.0;         // 彼女の鼓動の、ひと打ち（秒）
const PULSE = 1.05;    // 脈が、EXP から彼女のハートへ届くまで
const HIDE = 1.6;
/** とくん、とくん（0〜1。ph：ひと打ちの中の位置） */
const lub = (ph) => Math.max(clamp01(1 - Math.abs(ph - 0.08) / 0.08), 0.6 * clamp01(1 - Math.abs(ph - 0.34) / 0.08));

/** 折れ線の、はじめから k（0〜1）の所 */
function along(pts, k) {
  let total = 0;
  const seg = [];
  for (let i = 1; i < pts.length; i++) { const d = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y); seg.push(d); total += d; }
  let want = clamp01(k) * total;
  for (let i = 0; i < seg.length; i++) {
    if (want <= seg[i] || i === seg.length - 1) { const u = seg[i] > 0 ? clamp01(want / seg[i]) : 0; return { x: lerp(pts[i].x, pts[i + 1].x, u), y: lerp(pts[i].y, pts[i + 1].y, u) }; }
    want -= seg[i];
  }
  return pts[pts.length - 1];
}

export class HeartbeatFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;
    this.t = 0;
    this.color = '#ff8fc0';
    this.synced = false;
    this.syncK = 0;       // 重なりぐあい 0〜1
    this.need = 2;
    this.drift = 0;       // ずれ 0〜1
    this.left = 0;
    this.ph = 0;          // 彼女の鼓動の位置（0〜1）
    this.hp = 0.45;       // 主人公の輪の位置
    this.pump = 0;        // ひと打ち（1 → 0）
    this.pulses = [];     // { t }：EXP から彼女のハートへ流れる脈
    this.flash = 0;       // 重なった瞬間（1 → 0）
    this.hide = 0;        // 本のかげに かくれる（HIDE → 0）
    this.bits = new Bits();
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.pulses.length > 0 || this.bits.length > 0;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: heartbeat。phase：on・sync・synced・beat・drift・back・hide・off） */
  event({ phase, color = null, need = null, left = null, k = null }) {
    if (color) this.color = color;
    if (need != null && need > 0) this.need = need;
    if (left != null) this.left = left;
    if (phase === 'on') { this.on = true; this.synced = false; this.syncK = 0; this.drift = 0; this.hp = (this.ph + 0.45) % 1; this.hide = 0; }
    else if (phase === 'sync') this.syncK = clamp01(k ?? this.syncK);
    else if (phase === 'synced') { this.on = true; this.synced = true; this.syncK = 1; this.drift = 0; this.flash = 1; this.hp = this.ph; }
    else if (phase === 'beat') {
      this.on = true;
      this.pump = 1;
      this.ph = 0.02;   // ひと打ちに、合わせる
      this.hp = this.ph;
      for (let i = 0; i < 3; i++) this.pulses.push({ t: -i * 0.11 });
    } else if (phase === 'drift') this.drift = clamp01(k ?? 0.5);
    else if (phase === 'back') { this.drift = 0; if (this.synced) this.hp = this.ph; }
    else if (phase === 'hide') { if (!this.on) this.hide = HIDE; }
    else if (phase === 'off') { this.on = false; this.synced = false; }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.hide = Math.max(0, this.hide - dt);
    this.k = clamp01(this.k + (this.on || this.hide > 0 ? 3.6 : -2.8) * dt);
    this.ph = (this.ph + dt / P) % 1;
    if (this.synced && !(this.drift > 0)) this.hp = this.ph;
    else {
      // まだ重なっていない：少し速い。ずれていく：だんだん速く
      const speed = this.synced ? 1 + 0.35 * this.drift : lerp(1.3, 1, this.syncK);
      this.hp = (this.hp + (dt / P) * speed) % 1;
      if (!this.synced && this.syncK > 0) {   // 彼女の鼓動へ、引きよせられる
        let d = this.ph - this.hp;
        d -= Math.round(d);
        this.hp = (this.hp + d * Math.min(1, dt * 3 * this.syncK) + 1) % 1;
      }
    }
    this.pump = Math.max(0, this.pump - dt * 1.9);
    this.flash = Math.max(0, this.flash - dt * 1.5);
    let arrived = 0;
    for (const p of this.pulses) if ((p.t += dt) >= PULSE) arrived += 1;
    if (arrived) {
      this.pulses = this.pulses.filter((p) => p.t < PULSE);
      const q = this.at?.her;
      if (q) for (let i = 0; i < arrived; i++) this.bits.add({ kind: 'heart', x: q.x + (Math.random() - 0.5) * 16, y: q.y - 4, vx: (Math.random() - 0.5) * 40, vy: -50 - Math.random() * 30, g: 40, life: 0.6, size: 3.2, color: PINK.soft });
    }
    this.bits.update(dt);
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, tube?: object, join?: object, exp?: { x: number, y: number }, fall?: { hearts: { x: number, y: number }[], level: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, tube = null, join = null, exp = null, fall = null, labelLeft = null, labelY = null }) {
    if (!level) return;
    const S = level.r / 42;
    // 堕ち度のハートの場所（無ければ、管の左に、下から 5 つ）
    const H = fall?.hearts?.length ? fall.hearts : [0, 1, 2, 3, 4].map((i) => ({ x: (tube?.x ?? level.x + level.r + 1) - 18, y: (join?.y ?? level.y - level.r - 6) - 24 - i * 24 }));
    const filled = Math.max(0, Math.min(H.length, fall?.level ?? 0));
    const top = H[H.length - 1];
    const her = { x: H[0].x - 52 * S, y: H[Math.min(3, H.length - 1)].y - 6 * S };
    this.at = { her };
    if (this.k > 0.01) {
      const a = easeOut(this.k);
      const linked = this.synced ? 1 - this.drift : this.syncK * 0.6;
      const src = exp ?? { x: level.x, y: level.y + level.r + 18 };
      // 脈の通り道：EXP の札 → レベルのオーブの左のふち → 堕ち度のハートの列 → 彼女のハート
      const path = [{ x: src.x - 30 * S, y: src.y - 9 }];
      for (let i = 0; i <= 10; i++) {
        const an = ((125 + (290 - 125) * (i / 10)) * Math.PI) / 180;
        path.push({ x: level.x + Math.cos(an) * (level.r + 5), y: level.y + Math.sin(an) * (level.r + 5) });
      }
      for (const h of H) path.push({ x: h.x, y: h.y });
      path.push({ x: her.x + 16 * S, y: her.y - 2 * S });
      g.save();
      g.globalAlpha *= a;
      g.lineCap = 'round';
      g.lineJoin = 'round';
      // 通り道の細い脈（重なっているあいだだけ、うっすら）
      if (this.synced) {
        g.save();
        g.globalAlpha *= 0.32 * (1 - this.drift) + 0.2 * hill(1 - this.pump) * (this.pump > 0 ? 1 : 0);
        g.strokeStyle = this.color;
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(path[0].x, path[0].y);
        for (let i = 1; i < path.length; i++) g.lineTo(path[i].x, path[i].y);
        g.stroke();
        g.restore();
      }
      // 彼女のハートと、堕ち度のハートの列をつなぐ糸（重なる前・ずれているあいだは、点線）
      if (linked > 0.02) {
        g.save();
        g.globalAlpha *= clamp01(linked) * 0.85;
        g.strokeStyle = '#ffffff';
        g.shadowColor = this.color;
        g.shadowBlur = 5;
        g.lineWidth = 1.3;
        if (!this.synced || this.drift > 0) g.setLineDash?.([3, 4]);
        g.beginPath();
        g.moveTo(her.x + 20 * S, her.y);
        g.quadraticCurveTo((her.x + top.x) / 2, her.y - 12 * S, H[Math.min(3, H.length - 1)].x - 9, H[Math.min(3, H.length - 1)].y);
        g.stroke();
        g.setLineDash?.([]);
        g.restore();
      }
      // 主人公の鼓動の輪（堕ち度のハートのまわり）。ひと打ちで、きゅっとしぼんで、ふくらむ
      const hb = lub(this.hp);
      const pumpK = this.pump > 0 ? Math.sin((1 - this.pump) * Math.PI * 2) * this.pump : 0;   // −：しぼむ → ＋：ふくらむ
      for (let i = 0; i < H.length; i++) {
        const strong = i < Math.max(1, filled);
        g.save();
        g.globalAlpha *= (strong ? 0.5 : 0.2) + (strong ? 0.45 : 0.2) * hb;
        g.strokeStyle = this.synced && !(this.drift > 0) ? '#ffffff' : rgba(this.color, 1);
        g.shadowColor = this.color;
        g.shadowBlur = 6;
        g.lineWidth = strong ? 1.8 : 1.2;
        g.beginPath();
        g.arc(H[i].x, H[i].y, Math.max(3, 10 + 2.6 * hb - 4.2 * pumpK * (strong ? 1 : 0.5)), 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
      // 重なった瞬間：列ぜんたいが、ふわっと光る
      if (this.flash > 0.02) {
        const gl = g.createRadialGradient(H[2 % H.length].x, H[2 % H.length].y, 4, H[2 % H.length].x, H[2 % H.length].y, 70);
        gl.addColorStop(0, rgba(this.color, 0.55 * this.flash));
        gl.addColorStop(1, rgba(this.color, 0));
        g.fillStyle = gl;
        g.beginPath();
        g.arc(H[2 % H.length].x, H[2 % H.length].y, 70, 0, Math.PI * 2);
        g.fill();
      }
      // 流れる脈（明るい粒と、短い尾）
      for (const p of this.pulses) {
        if (p.t < 0) continue;
        const u = p.t / PULSE;
        for (let j = 0; j < 4; j++) {
          const q = along(path, u - j * 0.022);
          g.save();
          g.globalAlpha *= (1 - j * 0.23) * clamp01(u / 0.08) * clamp01((1 - u) / 0.08);
          g.fillStyle = j ? PINK.soft : '#ffffff';
          g.shadowColor = this.color;
          g.shadowBlur = 8;
          g.beginPath();
          g.arc(q.x, q.y, 3.1 - j * 0.55, 0, Math.PI * 2);
          g.fill();
          g.restore();
        }
      }
      this.drawHer(g, her, S);
      g.restore();
    }
    this.bits.draw(g);
    if (this.on) {
      const text = this.synced ? `心音のポンプ（あと ${Math.max(0, this.left)}）${this.drift > 0 ? '・ずれ' : ''}` : `心音（重なるまで ${Math.max(1, Math.round(this.need * (1 - this.syncK)))}）${this.drift > 0 ? '・ずれ' : ''}`;
      pill(g, { left: labelLeft, y: labelY, text, color: this.color, font: this.font });
    }
  }

  /** 彼女の胸の鼓動のハート（大きな桃色のハート）。とくん、のたびに、輪が広がる */
  drawHer(g, her, S) {
    const b = lub(this.ph);
    const shy = this.hide > 0 && !this.on ? clamp01((HIDE - this.hide) / 0.5) : 0;   // 本のかげに かくれる
    const s = 19 * S * (1 + 0.16 * b) * (1 - 0.15 * shy);
    // とくん、の輪
    for (const off of [0.08, 0.34]) {
      let d = this.ph - off;
      if (d < 0) d += 1;
      if (d > 0.42) continue;
      const u = d / 0.42;
      g.save();
      g.globalAlpha *= (1 - u) * (off > 0.2 ? 0.4 : 0.65);
      g.strokeStyle = rgba(this.color, 1);
      g.lineWidth = 1.6;
      g.beginPath();
      g.arc(her.x, her.y, s * (1.25 + 1.0 * u), 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    g.save();
    g.shadowColor = this.color;
    g.shadowBlur = 10 + 8 * b;
    heart(g, her.x, her.y, s, PINK.main);
    g.shadowBlur = 0;
    heart(g, her.x, her.y + s * 0.04, s * 0.78, PINK.soft);
    g.fillStyle = 'rgba(255, 255, 255, 0.85)';
    g.beginPath();
    g.ellipse(her.x - s * 0.5, her.y - s * 0.42, s * 0.22, s * 0.13, -0.6, 0, Math.PI * 2);
    g.fill();
    g.restore();
    if (shy > 0.01) {
      // 本（図書室の本。うす紫の表紙）が、下から上がって、ハートをかくす
      const bw = 40 * S;
      const bh = 30 * S;
      const by = her.y + s * 1.2 - (s * 1.5) * easeOut(shy);
      g.save();
      g.fillStyle = '#b89ae0';
      g.strokeStyle = '#7a5fb0';
      g.lineWidth = 1.4;
      g.beginPath();
      g.roundRect(her.x - bw / 2, by, bw, bh, 3);
      g.fill();
      g.stroke();
      g.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      g.lineWidth = 1;
      g.beginPath();
      g.moveTo(her.x, by + 2);
      g.lineTo(her.x, by + bh - 2);
      g.stroke();
      heart(g, her.x + bw * 0.25, by + bh * 0.5, 3.4 * S, '#ffffff');
      g.restore();
    }
  }
}
