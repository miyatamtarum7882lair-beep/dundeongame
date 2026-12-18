// File: src/ui/ringStrokeFx.js
// 指わっか（2026-12-15。battle/combatEast.js の ringStroke・東洋の町の堕ちた聖騎士）の見た目：
//   半透明の白い手袋の指の輪が、経験値の濃さの管の先端だけをはさんで、小刻みにしごく（にゅこ、にゅこ。2026-12-15：先端だけに）。
//   ・輪の大きさは、管の太さ（体積）に合わせる。細いうちは、輪を管より小さくすぼめて食いこませる（「ちっちゃ♡」）。太いと、指が届ききらない（「ふと……♡」）
//   ・輪が通るたびに、白いとろみが輪に押されて、上へ寄る（輪の上が明るくふくらむ）
//   ・重なり（×N）が増えると、しごく速さが上がる。見えない所へ離れると、輪は止まって薄れる
//   画面は揺らさない。管の座標は main.js（densityGauge の tube）
//   2026-12-18（2）：輪は、親指と人さし指でつくる（OK の形）。親指は管の後ろ・人さし指は手前を回り、左で指先が合わさる。のこりの 3 本は右上へ開く
import { drawOnoma } from './onoma.js';
import { fxImg } from './fxImages.js';
import { onGpuReset } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
fxImg('ring_hand_back'); fxImg('ring_hand_front');   // 先に読みこむ（2026-12-18（2）。依頼文は docs/fx/knead-and-extra-prompts.md の 4-3）
// 指わっかの手の絵（512×512）：輪の中心と、横の半径（画像の画素。2026-12-18（3）届いた絵で測った：親指の先と人さし指の先は左の x = 92 で合わさり、輪の右は x = 280）
const RING_IMG = { cx: 186, cy: 255, rx: 94 };
/** 手首の切れ目（画像の右はし）を、だんだん透明に（ブラウザでだけ作る） */
let wristFaded = null;
onGpuReset(() => { wristFaded = null; });
function fadeWrist(I) {
  if (wristFaded?.src === I.im) return wristFaded.cv;
  let cv = I.im;
  try {
    if (typeof document !== 'undefined') {
      cv = document.createElement('canvas');
      cv.width = I.w;
      cv.height = I.h;
      const c = cv.getContext('2d');
      c.drawImage(I.im, 0, 0);
      c.globalCompositeOperation = 'destination-out';
      const gr = c.createLinearGradient(I.w * 0.8, 0, I.w, 0);
      gr.addColorStop(0, 'rgba(0, 0, 0, 0)');
      gr.addColorStop(1, 'rgba(0, 0, 0, 1)');
      c.fillStyle = gr;
      c.fillRect(I.w * 0.8, 0, I.w * 0.2, I.h);
    }
  } catch { cv = I.im; }
  wristFaded = { src: I.im, cv };
  return cv;
}
const GLOVE = 'rgba(255, 255, 255, 0.82)';
const GLOVE_SH = 'rgba(210, 200, 230, 0.75)';
const GLOVE_LINE = 'rgba(170, 150, 205, 0.85)';

/** 手袋の、まるみのある白（上下に影） */
function gloveGrad(g, y0, y1) {
  const gr = g.createLinearGradient(0, y0, 0, y1);
  gr.addColorStop(0, GLOVE_SH);
  gr.addColorStop(0.45, GLOVE);
  gr.addColorStop(1, GLOVE_SH);
  return gr;
}

/** 輪の半分を、指として描く（ふちの線 → 中の白）。back：奥（少し暗く） */
function ringArc(g, cx, y, rx, ry, a0, a1, w, back) {
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = GLOVE_LINE;
  g.lineWidth = w + 2;
  g.beginPath();
  g.ellipse(cx, y, rx, ry, 0, a0, a1);
  g.stroke();
  g.strokeStyle = back ? GLOVE_SH : GLOVE;
  g.lineWidth = w;
  g.beginPath();
  g.ellipse(cx, y, rx, ry, 0, a0, a1);
  g.stroke();
  if (!back) {   // つや
    g.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    g.lineWidth = w * 0.25;
    g.beginPath();
    g.ellipse(cx, y + w * 0.12, rx, ry, 0, a0 + 0.35, a1 - 0.35);
    g.stroke();
  }
  g.restore();
}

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
  draw(g, { tube, labelLeft = null, labelY = null, r = 68 }) {
    if (!tube || !this.active()) return;
    const beat = Math.floor(this.t / 0.55);
    if (beat !== this.lastBeat && this.left > 0) {
      this.lastBeat = beat;
      this.onBeat();
      this.words.push({ text: beat % 2 ? 'にゅこ♡' : 'にゅこ', t: 0 });
    }
    // 札は先に描く（手が上に重なる。2026-12-18（2）：札が手のひらを隠していた）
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
    // 2026-12-18（2）：親指と人さし指の輪（OK の形）。手は管の右。親指は管の後ろを回り、人さし指は手前を回って、左で指先が合わさる。
    //   のこりの 3 本（中指・薬指・小指）は、右上へゆるく開く。大きさは、もみほぐしの手にそろえる（r）
    const K = (r ?? 68) / 68;
    const fw = 9.5 * K;                       // 指の太さ
    const hx = cx + rx + 14 * K;              // 手のひら（輪の右）
    const half = tube.halfAt?.(y) ?? tube.w / 2;
    const IB = fxImg('ring_hand_back');
    const IF = fxImg('ring_hand_front');
    if (IB && IF) {   // 絵：親指（奥）は、管に隠れる所を描かない。人さし指・手のひら・のこりの指は手前
      const sc = rx / RING_IMG.rx;   // 縦横 同じ縮尺（手がつぶれない）
      const put = (I, im = I.im) => g.drawImage(im, cx - RING_IMG.cx * sc, y - RING_IMG.cy * sc, I.w * sc, I.h * sc);
      g.save();
      g.beginPath();
      g.rect(cx - 400, y - 400, 800, 800);
      g.rect(cx - half, tube.y - 40, half * 2, tube.h + 80);
      g.clip('evenodd');
      put(IB);
      g.restore();
      put(IF, fadeWrist(IF));   // 手首の切れ目は消す
    } else {
    // 親指（奥）：上がわの半分。管に隠れる所は描かない
    g.save();
    g.beginPath();
    g.rect(cx - 400, y - 400, 800, 800);
    g.rect(cx - half, tube.y - 40, half * 2, tube.h + 80);
    g.clip('evenodd');
    ringArc(g, cx, y, rx, ry, Math.PI, Math.PI * 2, fw * 0.95, true);
    g.restore();
    // 手首と、手のひら（白い手袋）
    g.fillStyle = gloveGrad(g, y - 16 * K, y + 18 * K);
    g.strokeStyle = GLOVE_LINE;
    g.lineWidth = 1;
    g.beginPath();
    g.roundRect(hx + 4 * K, y - 4 * K, 46 * K, 17 * K, 8 * K);
    g.fill();
    g.stroke();
    g.beginPath();
    g.ellipse(hx + 2 * K, y + 1 * K, 17 * K, 14 * K, -0.2, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // そで口のレース
    g.fillStyle = 'rgba(255, 228, 242, 0.9)';
    for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(hx + 48 * K, y - 4 * K + i * 6 * K, 4.2 * K, 0, Math.PI * 2); g.fill(); }
    // のこりの 3 本：右上へ、ゆるく開いて立てる（OK の形）
    for (let i = 0; i < 3; i++) {
      const ang = -1.25 + i * 0.32;
      const len = (30 - i * 4) * K;
      const bx = hx + (2 + i * 4) * K;
      const by = y - 9 * K + i * 3 * K;
      g.save();
      g.translate(bx, by);
      g.rotate(ang);
      g.fillStyle = gloveGrad(g, -fw / 2, fw / 2);
      g.beginPath();
      g.roundRect(0, -fw * 0.42, len, fw * 0.84, fw * 0.42);
      g.fill();
      g.stroke();
      g.restore();
    }
    // 人さし指（手前）：下がわの半分。ふしのでこぼこ
    ringArc(g, cx, y, rx, ry, 0, Math.PI, fw, false);
    g.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (const u of [0.3, 0.62]) {
      const a = Math.PI * u;
      g.beginPath();
      g.arc(cx + Math.cos(a) * rx, y + Math.sin(a) * ry, fw * 0.36, 0, Math.PI * 2);
      g.fill();
    }
    // 指先が合わさるところ（左）：親指の先が上、人さし指の先が下。小さなハートのつや
    g.fillStyle = gloveGrad(g, y - fw, y + fw);
    g.strokeStyle = GLOVE_LINE;
    g.beginPath();
    g.ellipse(cx - rx - 1 * K, y - 2.5 * K, fw * 0.62, fw * 0.5, -0.4, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.ellipse(cx - rx + 1 * K, y + 3 * K, fw * 0.6, fw * 0.5, 0.4, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = this.color;
    heart(g, cx - rx - 1, y + 0.5, 3.4 * K);
    }
    // 縁の桃色
    g.strokeStyle = 'rgba(255, 120, 190, 0.55)';
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(cx, y, rx + fw * 0.6, ry + fw * 0.6, 0, 0, Math.PI);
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
