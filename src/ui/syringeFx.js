// File: src/ui/syringeFx.js
// 注射（2026-12-15。battle/combatEast.js・東洋の町の注射の小悪魔ナース）の見た目。左下と左上の HUD に、直接刺さる：
//   ・勇者のウェブへの注射：ハートの注射器が右上から近づき、針がウェブの玉のふちにちくっと刺さる。押し子が押されて、
//     桃色の薬が玉の中へ広がる。おくすりが残っているあいだ、玉は桃色に染まって、ノードがとろけるように脈打つ。
//     玉のふちに注射のあと（おくすりの数）、管の右に「ウェブ +N」の札（次の絶頂で、溶けこむノードが増える）
//   ・堕ち度のハートへの注射：いまの段のハートに針が刺さり、ハートの列が紫がかった桃色に染まって脈打つ（効いているあいだ）
//   画面は揺らさない・点滅させない（脈はゆっくり）
const PINK = '#ff5fc8';
const VIOLET = '#c040d0';

export class SyringeFx {
  constructor({ font = 'sans-serif', onPierce = () => {} } = {}) {
    this.font = font;
    this.onPierce = onPierce;
    this.t = 0;
    this.dose = 0;
    this.doseK = 0;       // 玉の染まり 0〜1
    this.webShot = null;  // { t, add }
    this.fallOn = false;
    this.fallK = 0;
    this.fallShot = null; // { t }
    this.color = '#e060d0';
  }

  clear() {
    this.dose = 0;
    this.doseK = 0;
    this.webShot = null;
    this.fallOn = false;
    this.fallK = 0;
    this.fallShot = null;
  }

  /** combat の 'syringe'：{ target: 'web', dose, add, spent } ／ { target: 'fall', turns, end } ／ { clear } */
  event(ev) {
    if (ev.clear) { this.clear(); return; }
    if (ev.color) this.color = ev.color;
    if (ev.target === 'web') {
      if (ev.spent || ev.dose === 0) { this.dose = 0; return; }
      this.dose = ev.dose;
      if (ev.add > 0) this.webShot = { t: 0, add: ev.add, pierced: false };
    }
    if (ev.target === 'fall') {
      if (ev.end) { this.fallOn = false; return; }
      this.fallOn = true;
      this.fallShot = { t: 0, pierced: false };
    }
  }

  /** いまの絶頂で吸われるノードの、おくすりのぶん（札に出す） */
  setDose(n) {
    if (!this.webShot) this.dose = n;
  }

  update(dt) {
    this.t += dt;
    const wantDose = this.dose > 0 && (!this.webShot || this.webShot.t > 0.6) ? 1 : 0;
    this.doseK += (wantDose - this.doseK) * Math.min(1, dt * 2.2);
    this.fallK += ((this.fallOn && (!this.fallShot || this.fallShot.t > 0.6) ? 1 : 0) - this.fallK) * Math.min(1, dt * 2.2);
    if (this.webShot && (this.webShot.t += dt) > 2.2) this.webShot = null;
    if (this.fallShot && (this.fallShot.t += dt) > 2.2) this.fallShot = null;
  }

  activeHud() {
    return this.doseK > 0.01 || Boolean(this.webShot);
  }

  activeFall() {
    return this.fallK > 0.01 || Boolean(this.fallShot);
  }

  /**
   * 左下（HUD の拡大の中）：ウェブの玉と、管の右の札
   * @param {CanvasRenderingContext2D} g
   * @param {{ web: { x: number, y: number, r: number }, labelLeft?: number, labelY?: number }} o
   */
  drawHud(g, { web, labelLeft = null, labelY = null }) {
    if (!web || !this.activeHud()) return;
    const k = this.doseK;
    g.save();
    // 桃色に染まった玉：中から脈打つ。ノードがとろけるような、ゆっくり下へ流れる筋
    if (k > 0.01) {
      const beat = 0.5 + 0.5 * Math.sin(this.t * 2.6);
      const gl = g.createRadialGradient(web.x, web.y, web.r * 0.1, web.x, web.y, web.r * 1.05);
      gl.addColorStop(0, `rgba(255, 95, 200, ${(0.22 + 0.12 * beat) * k * Math.min(1, 0.5 + this.dose * 0.2)})`);
      gl.addColorStop(0.75, `rgba(255, 95, 200, ${0.12 * k})`);
      gl.addColorStop(1, 'rgba(255, 95, 200, 0)');
      g.fillStyle = gl;
      g.beginPath();
      g.arc(web.x, web.y, web.r * 1.05, 0, Math.PI * 2);
      g.fill();
      // とろける筋（玉の中を、下の口へ）
      g.save();
      g.beginPath();
      g.arc(web.x, web.y, web.r * 0.95, 0, Math.PI * 2);
      g.clip();
      g.strokeStyle = `rgba(255, 170, 225, ${0.45 * k})`;
      g.lineWidth = 2;
      for (let i = 0; i < 3 + this.dose; i++) {
        const sx = web.x + (i / (2 + this.dose) - 0.5) * web.r * 1.3;
        const ph = (this.t * 0.35 + i * 0.37) % 1;
        const y0 = web.y - web.r + ph * web.r * 2;
        g.beginPath();
        g.moveTo(sx, y0);
        g.quadraticCurveTo(sx + 4 * Math.sin(this.t + i), y0 + 10, sx - 2, y0 + 20);
        g.stroke();
      }
      g.restore();
      // 注射のあと（玉の右上のふちに、おくすりの数だけ）
      for (let i = 0; i < this.dose; i++) {
        const a = -0.95 + i * 0.22;
        const px = web.x + Math.cos(a) * web.r;
        const py = web.y + Math.sin(a) * web.r;
        g.fillStyle = `rgba(255, 60, 150, ${0.9 * k})`;
        g.beginPath();
        g.arc(px, py, 2.2, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = `rgba(255, 220, 240, ${0.8 * k})`;
        g.lineWidth = 0.8;
        g.stroke();
      }
    }
    if (this.webShot) this.drawSyringe(g, web.x, web.y, web.r, this.webShot, PINK, false);
    g.restore();
    // 札：ウェブ +N（次の絶頂で、溶けこむノード）
    if (labelLeft != null && labelY != null && this.dose > 0) {
      const text = `おくすり ${this.dose}・ウェブ +${this.dose}`;
      g.save();
      g.globalAlpha *= Math.max(0.3, k);
      g.font = `bold 11px ${this.font}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const w = g.measureText(text).width + 16;
      g.fillStyle = 'rgba(40, 8, 30, 0.88)';
      g.beginPath();
      g.roundRect(labelLeft, labelY - 9, w, 18, 9);
      g.fill();
      g.strokeStyle = PINK;
      g.lineWidth = 1.2;
      g.stroke();
      g.fillStyle = '#ffe0f4';
      g.fillText(text, labelLeft + w / 2, labelY + 1);
      g.restore();
    }
  }

  /**
   * 左上（画面の座標）：堕ち度のハートの列
   * @param {{ hearts: { x: number, y: number }[], at: number }} o  at：針を刺すハート（いまの段）
   */
  drawFall(g, { hearts, at = 0 }) {
    if (!hearts?.length || !this.activeFall()) return;
    const k = this.fallK;
    g.save();
    if (k > 0.01) {
      for (let i = 0; i < hearts.length; i++) {
        const h = hearts[i];
        const beat = 1 + 0.1 * Math.max(0, Math.sin(this.t * 2.4 - i * 0.6));
        g.save();
        g.translate(h.x, h.y);
        g.scale(beat, beat);
        g.globalAlpha = 0.45 * k;
        g.fillStyle = VIOLET;
        heart(g, 0, 0, 13);
        g.globalAlpha = 0.5 * k;
        g.strokeStyle = PINK;
        g.lineWidth = 1.5;
        heartPath(g, 0, 0, 14);
        g.stroke();
        g.restore();
      }
      // 注射のあと（刺したハートのふち）
      const h = hearts[Math.min(hearts.length - 1, at)];
      g.globalAlpha = k;
      g.fillStyle = '#ff3c96';
      g.beginPath();
      g.arc(h.x + 7, h.y - 8, 2, 0, Math.PI * 2);
      g.fill();
      g.globalAlpha = 1;
    }
    if (this.fallShot) {
      const h = hearts[Math.min(hearts.length - 1, at)];
      this.drawSyringe(g, h.x, h.y, 9, this.fallShot, VIOLET, true);
    }
    g.restore();
  }

  /** 注射器：右上から近づき（0〜0.35）、刺さって押し子が押され（0.35〜1.4）、抜ける（1.6〜2.2） */
  drawSyringe(g, x, y, r, shot, liquid, small) {
    const t = shot.t;
    const s = small ? 0.62 : 1;
    const ang = -0.75;   // 右上から
    const reach = t < 0.35 ? 1 - easeOut(t / 0.35) : t < 1.6 ? 0 : easeIn((t - 1.6) / 0.6);
    const dist = r + 4 * s + 60 * s * reach;
    if (!shot.pierced && t >= 0.35) { shot.pierced = true; this.onPierce(); }
    const push = Math.max(0, Math.min(1, (t - 0.45) / 0.95));
    const a = Math.max(0, Math.min(1, t / 0.15)) * Math.max(0, Math.min(1, (2.2 - t) / 0.3));
    g.save();
    g.globalAlpha *= a;
    g.translate(x + Math.cos(ang) * dist, y + Math.sin(ang) * dist);
    g.rotate(ang);   // +x が、玉から外へ（針は -x）
    g.scale(s, s);
    // 針
    g.strokeStyle = '#e8eef4';
    g.lineWidth = 1.6;
    g.beginPath();
    g.moveTo(-6, 0);
    g.lineTo(10, 0);
    g.stroke();
    // 筒
    g.fillStyle = 'rgba(255, 255, 255, 0.82)';
    g.strokeStyle = '#9a7aa8';
    g.lineWidth = 1.2;
    g.beginPath();
    g.roundRect(10, -6, 34, 12, 3);
    g.fill();
    g.stroke();
    // 中の薬（押されるほど減る）
    g.fillStyle = liquid;
    g.fillRect(12, -4, 30 * (1 - push), 8);
    // 目盛り
    g.strokeStyle = 'rgba(120, 60, 120, 0.6)';
    g.lineWidth = 0.8;
    for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(12 + i * 6, -6); g.lineTo(12 + i * 6, -2); g.stroke(); }
    // ハートのつば
    g.fillStyle = '#ff7ab8';
    heart(g, 46, 0, 7);
    // 押し子
    g.fillStyle = '#f4e8f4';
    g.fillRect(42 - 30 * push + 8, -2, 22, 4);
    g.fillStyle = '#ff7ab8';
    g.beginPath();
    g.roundRect(42 - 30 * push + 28, -6, 5, 12, 2);
    g.fill();
    g.restore();
    // 刺さっているあいだ：針の先から、薬がにじむ
    if (t > 0.4 && t < 1.8) {
      const k = Math.min(1, (t - 0.4) / 0.6) * Math.min(1, (1.8 - t) / 0.3);
      const gl = g.createRadialGradient(x + Math.cos(ang) * r * 0.8, y + Math.sin(ang) * r * 0.8, 1, x, y, r * (0.4 + 0.8 * push));
      gl.addColorStop(0, `rgba(255, 120, 210, ${0.6 * k})`);
      gl.addColorStop(1, 'rgba(255, 120, 210, 0)');
      g.fillStyle = gl;
      g.beginPath();
      g.arc(x, y, r * 1.1, 0, Math.PI * 2);
      g.fill();
      if (!small && t < 1.2) {
        g.font = `900 13px ${this.font}`;
        g.textAlign = 'left';
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(40, 0, 25, 0.9)';
        g.strokeText('ちくっ♡', x + r * 0.9, y - r - 8);
        g.fillStyle = '#ffd6ec';
        g.fillText('ちくっ♡', x + r * 0.9, y - r - 8);
      }
    }
  }
}

const easeOut = (x) => 1 - (1 - x) ** 3;
const easeIn = (x) => x * x * x;

function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.5, y - s, x, y - s * 0.45);
  g.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
}

function heart(g, x, y, s) {
  heartPath(g, x, y, s);
  g.fill();
}
