// File: src/ui/ringStrokeFx.js
// 指わっか（2026-12-15。battle/combatEast.js の ringStroke・東洋の町の堕ちた聖騎士）の見た目：
//   半透明の白い手袋の指の輪が、経験値の濃さの管の先端だけをはさんで、小刻みにしごく（にゅこ、にゅこ。2026-12-15：先端だけに）。
//   ・輪の大きさは、管の太さ（体積）に合わせる。細いうちは、輪を管より小さくすぼめて食いこませる（「ちっちゃ♡」）。太いと、指が届ききらない（「ふと……♡」）
//   ・輪が通るたびに、白いとろみが輪に押されて、上へ寄る（輪の上が明るくふくらむ）
//   ・重なり（×N）が増えると、しごく速さが上がる。見えない所へ離れると、輪は止まって薄れる
//   画面は揺らさない。管の座標は main.js（densityGauge の tube）
import { drawOnoma } from './onoma.js';
const GLOVE = 'rgba(255, 255, 255, 0.82)';
const GLOVE_SH = 'rgba(210, 200, 230, 0.75)';

export class RingStrokeFx {
  constructor({ font = 'sans-serif', onBeat = () => {} } = {}) {
    this.font = font;
    this.onBeat = onBeat;
    this.left = 0;        // 残り秒
    this.k = 0;
    this.t = 0;
    this.stacks = 1;
    this.color = '#ffd36b';
    this.thin = true;
    this.words = [];
    this.lastBeat = -1;
  }

  active() {
    return this.k > 0.01;
  }

  clear() {
    this.left = 0;
    this.k = 0;
    this.words = [];
  }

  /** combat の 'ringStroke'：{ stacks, color, thin } ／ { end } */
  event(ev) {
    if (ev.end) { this.left = Math.min(this.left, 0.4); return; }
    this.stacks = ev.stacks ?? 1;
    if (ev.color) this.color = ev.color;
    this.thin = Boolean(ev.thin);
    this.left = 2.6;
    if (this.k < 0.1) this.t = 0;
    this.words.push({ text: this.thin ? 'ちっちゃ♡' : 'ふと……♡', t: 0, big: true });
  }

  update(dt) {
    this.left = Math.max(0, this.left - dt);
    this.k = Math.max(0, Math.min(1, this.k + (this.left > 0 ? 5 : -2.5) * dt));
    if (!this.active()) { this.words = []; return; }
    this.t += dt * (1 + 0.25 * (this.stacks - 1));
    for (const w of this.words) w.t += dt;
    this.words = this.words.filter((w) => w.t < 1.3);
  }

  /** しごきの位置 0（先端の下のはし）〜1（先端）。1 拍 0.55 秒：ゆっくり上へ、すっと下へ戻る */
  pos() {
    const ph = (this.t / 0.55) % 1;
    return ph < 0.75 ? easeInOut(ph / 0.75) : 1 - easeInOut((ph - 0.75) / 0.25);
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ tube: { x: number, y: number, w: number, h: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { tube, labelLeft = null, labelY = null }) {
    if (!tube || !this.active()) return;
    const beat = Math.floor(this.t / 0.55);
    if (beat !== this.lastBeat && this.left > 0) {
      this.lastBeat = beat;
      this.onBeat();
      this.words.push({ text: beat % 2 ? 'にゅこ♡' : 'にゅこ', t: 0 });
    }
    const p = this.pos();
    const cx = tube.x + tube.w / 2;
    const span = Math.min(30, tube.h * 0.3);   // 先端だけ（管の上のはしから span のあいだ）
    const y = tube.y + 10 + span * (1 - p);
    // 細いうちは、輪を管より小さくすぼめる（食いこむ）。太いと、指が届ききらずに、すき間
    const rx = (tube.halfAt?.(y) ?? tube.w / 2) + (this.thin ? -1.5 : 4);   // 先端のふくらみ（2026-12-16）に合わせて、輪も広がる
    const ry = Math.max(4, rx * 0.32);
    g.save();
    g.globalAlpha *= this.k;
    // 押し上げられる白いとろみ（輪の上）
    const up = g.createLinearGradient(0, y - 30, 0, y);
    up.addColorStop(0, 'rgba(255, 250, 245, 0)');
    up.addColorStop(1, `rgba(255, 250, 245, ${0.5 + 0.2 * Math.sin(this.t * 9)})`);
    g.fillStyle = up;
    g.save();
    g.beginPath(); g.rect(tube.x - (tube.bulge ?? 0), tube.y, tube.w + 2 * (tube.bulge ?? 0), tube.h); g.clip();   // 先端からはみ出さない
    g.beginPath();
    g.ellipse(cx, y - 8, tube.w / 2 - 2, 12, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // 管が輪にしぼられて、くびれる（輪のところだけ、細く見える影）
    g.fillStyle = 'rgba(60, 20, 50, 0.25)';
    g.fillRect(tube.x, y - 2, tube.w, 4);
    // 輪の奥（細く・薄く）
    g.strokeStyle = GLOVE_SH;
    g.lineWidth = 3;
    g.beginPath();
    g.ellipse(cx, y, rx, ry, 0, Math.PI, Math.PI * 2);
    g.stroke();
    // 手：輪の右から、手首とてのひら（白い手袋）
    const hx = cx + rx + 2;
    g.fillStyle = GLOVE;
    g.beginPath();
    g.ellipse(hx + 9, y + 4, 11, 8, -0.3, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.roundRect(hx + 14, y, 22, 11, 5);
    g.fill();
    // 輪の手前（人さし指と親指。太く、ふしのでこぼこ）
    g.strokeStyle = GLOVE;
    g.lineWidth = 6;
    g.lineCap = 'round';
    g.beginPath();
    g.ellipse(cx, y, rx, ry, 0, 0, Math.PI);
    g.stroke();
    g.fillStyle = GLOVE;
    for (const u of [0.25, 0.5, 0.75]) {
      const a = Math.PI * u;
      g.beginPath();
      g.arc(cx + Math.cos(a) * rx, y + Math.sin(a) * ry, 3.6, 0, Math.PI * 2);
      g.fill();
    }
    // 指先が合わさるところ（左）：ハートのつや
    g.fillStyle = this.color;
    heart(g, cx - rx - 1, y - 1, 4.5);
    // 縁の桃色
    g.strokeStyle = 'rgba(255, 120, 190, 0.6)';
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(cx, y, rx + 3, ry + 3, 0, 0, Math.PI);
    g.stroke();
    // 言葉
    g.font = `900 13px ${this.font}`;
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (const w of this.words) {
      const a = Math.max(0, Math.min(1, (1.3 - w.t) / 0.4));
      const wy = (w.big ? tube.y + 14 : y) - w.t * 16;
      g.globalAlpha = 1;
      drawOnoma(g, w.text, tube.x - 6, wy, { size: w.big ? 22 : 17, strong: w.big, alpha: this.k * a, align: 'right', scale: w.t < 0.12 ? 0.7 + 2.5 * w.t : 1 });
    }
    g.restore();
    if (labelLeft != null && labelY != null && this.left > 0) {
      const text = `指わっか${this.stacks > 1 ? ` ×${this.stacks}` : ''}`;
      g.save();
      g.font = `bold 11px ${this.font}`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const w = g.measureText(text).width + 16;
      g.globalAlpha *= this.k;
      g.fillStyle = 'rgba(40, 8, 30, 0.88)';
      g.beginPath();
      g.roundRect(labelLeft, labelY - 9, w, 18, 9);
      g.fill();
      g.strokeStyle = this.color;
      g.lineWidth = 1.2;
      g.stroke();
      g.fillStyle = '#fff3d0';
      g.fillText(text, labelLeft + w / 2, labelY + 1);
      g.restore();
    }
  }
}

function easeInOut(x) {
  return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
}

function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.5, y - s, x, y - s * 0.45);
  g.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
  g.fill();
}
