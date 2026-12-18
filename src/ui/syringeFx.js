// File: src/ui/syringeFx.js
// 注射（2026-12-15。battle/combatEast.js・東洋の町の注射の小悪魔ナース）の見た目。左下と左上の HUD に、直接刺さる：
//   ・勇者のウェブへの注射：ハートの注射器が右上から近づいて狙い、少し引いて、ぷすっと突き刺す（中の針は透ける）。押し子が押されて、
//     桃色の薬が玉の中へ広がる。おくすりが残っているあいだ、玉は桃色に染まって、ノードがとろけるように脈打つ。
//     玉のふちに注射のあと（おくすりの数）、管の右に「ウェブ +N」の札（次の絶頂で、溶けこむノードが増える）
//   ・堕ち度のハートへの注射：いまの段のハートに針が刺さり、ハートの列が紫がかった桃色に染まって脈打つ（効いているあいだ）
//   画面は揺らさない・点滅させない（脈はゆっくり）
import { drawOnoma } from './onoma.js';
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
      this.fallShot = { t: 0, pierced: false, at: ev.at ?? null };
    }
  }

  /** いまの絶頂で吸われるノードの、おくすりのぶん（札に出す） */
  setDose(n) {
    if (!this.webShot) this.dose = n;
  }

  update(dt) {
    this.t += dt;
    const wantDose = this.dose > 0 && (!this.webShot || this.webShot.t > 0.75) ? 1 : 0;
    this.doseK += (wantDose - this.doseK) * Math.min(1, dt * 2.2);
    this.fallK += ((this.fallOn && (!this.fallShot || this.fallShot.t > 0.75) ? 1 : 0) - this.fallK) * Math.min(1, dt * 2.2);
    if (this.webShot && (this.webShot.t += dt) > 2.4) this.webShot = null;
    if (this.fallShot && (this.fallShot.t += dt) > 2.4) this.fallShot = null;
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
  drawFall(g, { hearts, at = 0, scale = 1 }) {
    if (!hearts?.length || !this.activeFall()) return;
    const k = this.fallK;
    g.save();
    if (k > 0.01) {
      for (let i = 0; i < hearts.length; i++) {
        const h = hearts[i];
        const beat = 1 + 0.1 * Math.max(0, Math.sin(this.t * 2.4 - i * 0.6));
        g.save();
        g.translate(h.x, h.y);
        g.scale(beat * scale, beat * scale);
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

  /**
   * 注射器（2026-12-15 わかりやすく）：右上から近づいて狙う（0〜0.35）→ 少し引いて溜める（0.35〜0.55）→ ぷすっと突き刺す（0.55〜0.62）
   *   → 押し子が押され、桃色の薬が針を通って中へ（0.7〜1.6）→ すっと抜ける（1.8〜2.3）。針の、中に入ったところは薄く透ける
   */
  drawSyringe(g, x, y, r, shot, liquid, small) {
    const t = shot.t;
    const s = small ? 0.85 : 1.45;
    const ang = -0.72;   // 右上から
    const cos = Math.cos(ang), sin = Math.sin(ang);
    const depth = r * (small ? 0.45 : 0.38);   // 刺さった深さ（ふちから中へ）
    let tip;   // 針の先の、中心からの距離
    if (t < 0.35) tip = r + 10 * s + 70 * s * (1 - easeOut(t / 0.35));
    else if (t < 0.55) tip = r + 10 * s + 9 * s * easeOut((t - 0.35) / 0.2);
    else if (t < 0.62) tip = r + 19 * s - (19 * s + depth) * easeIn((t - 0.55) / 0.07);
    else if (t < 1.8) tip = r - depth;
    else tip = r - depth + (depth + 80 * s) * easeIn(Math.min(1, (t - 1.8) / 0.5));
    if (!shot.pierced && t >= 0.6) { shot.pierced = true; this.onPierce(); }
    const push = Math.max(0, Math.min(1, (t - 0.7) / 0.9));
    const a = Math.max(0, Math.min(1, t / 0.12)) * Math.max(0, Math.min(1, (2.4 - t) / 0.3));
    const tx = x + cos * tip, ty = y + sin * tip;
    const body = (alpha, inside) => {
      g.save();
      g.globalAlpha *= a * alpha;
      g.translate(tx, ty);
      g.rotate(ang);   // +x が、玉から外へ（針の先が原点）
      g.scale(s, s);
      // 針（長く、光る）
      g.strokeStyle = '#5a4a66';
      g.lineWidth = 2.6;
      g.lineCap = 'round';
      g.beginPath(); g.moveTo(0, 0); g.lineTo(26, 0); g.stroke();
      g.strokeStyle = '#f4f8ff';
      g.lineWidth = 1.4;
      g.beginPath(); g.moveTo(0.5, 0); g.lineTo(26, 0); g.stroke();
      if (inside) { g.restore(); return; }
      // 針もと
      g.fillStyle = '#c8b4d8';
      g.fillRect(24, -3, 5, 6);
      // 筒（濃いふちどりで、どこでも見える）
      g.fillStyle = 'rgba(255, 255, 255, 0.9)';
      g.strokeStyle = '#5a2a50';
      g.lineWidth = 1.6;
      g.beginPath(); g.roundRect(29, -7, 38, 14, 3); g.fill(); g.stroke();
      // 中の薬（押されるほど減る）
      g.fillStyle = liquid;
      g.fillRect(31, -5, 34 * (1 - push), 10);
      g.fillStyle = 'rgba(255, 255, 255, 0.55)';
      g.fillRect(31, -5, 34 * (1 - push), 2);
      // 目盛り
      g.strokeStyle = 'rgba(90, 40, 90, 0.7)';
      g.lineWidth = 0.9;
      for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(29 + i * 6, -7); g.lineTo(29 + i * 6, -3); g.stroke(); }
      // ハートのつば
      g.fillStyle = '#ff7ab8';
      heart(g, 69, 1, 9);
      g.strokeStyle = '#5a2a50'; g.lineWidth = 1; heartPath(g, 69, 1, 9); g.stroke();
      // 押し子（押されるほど、筒の中へ）
      const px = 65 - 34 * push;
      g.fillStyle = '#f4e8f4';
      g.fillRect(px, -2.5, 30, 5);
      g.strokeStyle = '#5a2a50'; g.lineWidth = 1; g.strokeRect(px, -2.5, 30, 5);
      g.fillStyle = '#ff7ab8';
      g.beginPath(); g.roundRect(px + 29, -8, 6, 16, 2); g.fill(); g.stroke();
      // 薬が針を通って、中へ（押しているあいだ）
      if (push > 0 && push < 1) {
        g.fillStyle = liquid;
        for (let i = 0; i < 3; i++) {
          const u = ((t * 2.2 + i / 3) % 1);
          g.beginPath(); g.arc(26 - 26 * u, 0, 1.8, 0, Math.PI * 2); g.fill();
        }
      }
      g.restore();
    };
    // 中に入った針は、薄く透ける（玉・ハートの中）
    g.save();
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
    body(0.45, true);
    g.restore();
    g.save();
    g.beginPath(); g.rect(x - 400, y - 400, 800, 800); g.arc(x, y, r, 0, Math.PI * 2); g.clip('evenodd');
    body(1, false);
    g.restore();
    // ぷすっ：刺さった瞬間、ふちに小さな輪がひろがる
    const ex = x + cos * r, ey = y + sin * r;
    if (t >= 0.6 && t < 1.1) {
      const u = (t - 0.6) / 0.5;
      g.save();
      g.globalAlpha *= (1 - u) * a;
      g.strokeStyle = '#ffffff';
      g.lineWidth = 2;
      g.beginPath(); g.arc(ex, ey, (3 + 12 * easeOut(u)) * (small ? 0.7 : 1), 0, Math.PI * 2); g.stroke();
      g.strokeStyle = liquid;
      g.lineWidth = 1.2;
      g.beginPath(); g.arc(ex, ey, (2 + 7 * easeOut(u)) * (small ? 0.7 : 1), 0, Math.PI * 2); g.stroke();
      g.restore();
    }
    // 薬が、針の先から中へ広がる
    if (t > 0.65 && t < 2.0) {
      const k = Math.min(1, (t - 0.65) / 0.4) * Math.min(1, (2.0 - t) / 0.3);
      const gl = g.createRadialGradient(tx, ty, 1, tx, ty, r * (0.35 + 0.9 * push));
      gl.addColorStop(0, `rgba(255, 120, 210, ${0.7 * k})`);
      gl.addColorStop(1, 'rgba(255, 120, 210, 0)');
      g.save();
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
      g.fillStyle = gl;
      g.fillRect(x - r, y - r, r * 2, r * 2);
      g.restore();
    }
    // 言葉：ぷすっ♡ → ちゅ〜♡
    const word = t >= 0.58 && t < 1.0 ? 'ぷすっ♡' : t >= 1.0 && t < 1.7 ? 'ちゅ〜……♡' : null;
    if (word) {
      const fade = t < 1.0 ? Math.min(1, (t - 0.58) / 0.08) : Math.min(1, (1.7 - t) / 0.2);
      const wx = small ? x + 16 : x + r * 0.55, wy = small ? y + 18 : y - r - 12;
      const pop = t >= 0.58 && t < 0.7 ? 0.7 + 0.3 * ((t - 0.58) / 0.12) : 1;
      drawOnoma(g, word, wx, wy, { size: small ? 17 : 22, align: 'left', alpha: fade, scale: pop });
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
