// File: src/ui/slimeSleeveFx.js
// 遠隔スライム操作魔法の HUD の演出（2026-12-20。battle/girls/slimeSleeve.js・docs/slime-sleeve.md）
//   筒のようなスライムが、経験値の濃さの管を包んで、上下する。筒の長さは、管の長さの 7 割（balance.slimeSleeve.len）。
//   combat の 'slime'：
//     aim    { color, aim, name }            詠唱：管のまわりに、魔法の輪が縮んでくる。うすい筒の影
//     on     { color, name, who, sfx, melt } 包んだ：筒が、管の先から、ぬるん、とかぶさる
//     tick   { n, stage, melt, gain }        こすった：泡とハートが、管をのぼる
//     stage  { stage }                       段が上がった：速くなる（ゆっくり → ぬるぬる → ぬちゅぬちゅ → ぐぽぐぽ → 止まらない）
//     finish { }                             果てるシーンのあいだ：いちばん速く上下し続ける
//     off    { how }                         外れた：管の先から、ぬるん、と抜けて消える
//   描き方：半透明のゼリーの筒（中の管が、すけて見える）。上下の口は、ぷっくり厚いふち。中に、小さな泡。左に、つやの筋。
//     筒の上下に、あやつりの魔法の輪（平たい輪が、ゆっくり回る）。上へしごき上げた拍で、管の先から、泡とハート。折り返しで、わきに擬音。
//     筒が通ったあとの管は、ぬれて光る。
//   画面は揺らさない・点滅させない・主人公は覆わない。管は、小さくしない（筒が 7 割・管が 3 割、見えるように）
import { Bits, PINK, pill, strokeWave, rgba } from './academyParts.js';
import { clamp01 } from '../core/util.js';

const PERIODS = [1.3, 1.05, 0.8, 0.6, 0.45];   // 段ごとの 1 往復（秒）
const FINISH_PERIOD = 0.32;
export const SLEEVE_STAGE_NAMES = ['ゆっくり', 'ぬるぬる', 'ぬちゅぬちゅ', 'ぐぽぐぽ', '止まらない'];
const SFX = ['ぬちゅ♡', 'にゅる……', 'ぐぽっ♡', 'ぬぷ……', 'ちゅぽ♡'];

export class SlimeSleeveFx {
  constructor({ font = 'sans-serif', len = 0.7 } = {}) {
    this.font = font;
    this.len = len;
    this.bits = new Bits();
    this.clear();
  }

  clear() {
    this.phase = null;     // null・'aim'・'on'・'finish'
    this.k = 0;            // 筒が、かぶさっているぐあい 0〜1
    this.aimK = 0;         // 詠唱の輪 0〜1
    this.aimT = 0;
    this.aimSec = 1;
    this.t = 0;            // リズム（往復の数）
    this.stage = 0;
    this.melt = 0;
    this.color = '#7fe0c0';
    this.name = '';
    this.sfx = SFX;
    this.words = [];       // わきの擬音 { text, x, y, age }
    this.lastP = 0;
    this.dir = 1;
    this.wet = 0;          // 管のぬれ（筒が通ったあと。0〜1）
    this.spin = 0;
    this.at = null;
    this.bits.clear();
  }

  event(ev) {
    if (!ev) return;
    if (ev.clear) { this.clear(); return; }
    if (ev.color) this.color = ev.color;
    switch (ev.phase) {
      case 'aim':
        this.phase = 'aim';
        this.aimT = 0;
        this.aimSec = Math.max(0.2, ev.aim ?? 1);
        this.name = ev.name ?? this.name;
        break;
      case 'on':
        this.phase = 'on';
        this.name = ev.name ?? this.name;
        this.sfx = ev.sfx?.length ? ev.sfx : SFX;
        this.stage = 0;
        this.melt = ev.melt ?? 0;
        this.t = 0.6;      // 下から、しごき上げるところから
        break;
      case 'tick':
        this.stage = ev.stage ?? this.stage;
        this.melt = ev.melt ?? this.melt;
        this.rise(2 + this.stage);
        break;
      case 'stage':
        this.stage = ev.stage ?? this.stage;
        this.rise(8);
        break;
      case 'finish':
        this.phase = 'finish';
        break;
      case 'off':
        this.phase = null;
        break;
      default:
        break;
    }
  }

  /** 泡とハートが、管の先から、のぼる */
  rise(n) {
    const a = this.at;
    if (!a) return;
    for (let i = 0; i < n; i++) {
      const heart = Math.random() < 0.45;
      this.bits.add({ x: a.cx + (Math.random() - 0.5) * a.tw * 0.7, y: a.top + 2 - Math.random() * 4, vx: (Math.random() - 0.5) * 22, vy: -(30 + Math.random() * 60), g: -15,
        life: 0.6 + Math.random() * 0.5, delay: i * 0.04, size: heart ? 3 + Math.random() * 2 : 1.6 + Math.random() * 1.8, kind: heart ? 'heart' : 'dot', color: heart ? PINK.soft : this.color });
    }
  }

  period() {
    return this.phase === 'finish' ? FINISH_PERIOD : PERIODS[Math.min(PERIODS.length - 1, this.stage)] ?? 1;
  }

  /** 筒の位置（0：いちばん下・1：いちばん上＝管の先まで） */
  pos() {
    return (strokeWave(this.t) + 1) / 2;
  }

  update(dt) {
    if (!(dt > 0)) return;
    const on = this.phase === 'on' || this.phase === 'finish';
    this.k = clamp01(this.k + (on ? 2.8 : -3.2) * dt);
    if (this.phase === 'aim') this.aimT += dt;
    this.aimK = clamp01(this.aimK + (this.phase === 'aim' ? 4 : -4) * dt);
    this.spin += dt * (0.8 + 0.5 * this.stage);
    if (on) {
      this.t += dt / this.period();
      const p = this.pos();
      const dir = p > this.lastP + 1e-4 ? 1 : p < this.lastP - 1e-4 ? -1 : this.dir;
      if (dir !== this.dir && this.at) {
        // 折り返し：上で止まったとき、管の先から、泡とハート。わきに、擬音（堕ち度のハートの列より、左）
        if (this.dir > 0) this.rise(3 + this.stage);
        if (this.words.length < 4) this.words.push({ text: this.sfx[Math.floor(Math.random() * this.sfx.length)], x: Math.max(34, this.at.cx - this.at.tw / 2 - 88 - Math.random() * 14), y: this.at.top + this.at.h * (this.dir > 0 ? 0.2 : 0.75) + (Math.random() - 0.5) * 10, age: 0 });
      }
      this.dir = dir;
      this.lastP = p;
      this.wet = clamp01(this.wet + dt * 1.5);
    } else this.wet = Math.max(0, this.wet - dt * 0.5);
    for (const w of this.words) w.age += dt;
    this.words = this.words.filter((w) => w.age < 0.9);
    this.bits.update(dt);
  }

  active() {
    return this.phase != null || this.k > 0.01 || this.aimK > 0.01 || this.wet > 0.01 || this.bits.length > 0 || this.words.length > 0;
  }

  labelOn() {
    return this.phase === 'on' || this.phase === 'finish';
  }

  draw(g, { tube = null, labelLeft = null, labelY = null } = {}) {
    if (tube) {
      const cx = tube.x + tube.w / 2;
      const H = tube.h;
      const tw = tube.w;
      this.at = { cx, tw, top: tube.y, h: H };
      if (this.wet > 0.01) this.drawWet(g, cx, tube.y, tw, H);
      if (this.aimK > 0.01) this.drawAim(g, cx, tube.y, tw, H);
      if (this.k > 0.01) this.drawSleeve(g, cx, tube.y, tw, H);
      // わきの擬音
      for (const w of this.words) {
        const a = clamp01(1 - w.age / 0.9);
        g.save();
        g.globalAlpha *= a;
        g.font = `bold ${12 + this.stage}px ${this.font}`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(40, 8, 30, 0.85)';
        g.strokeText(w.text, w.x, w.y - w.age * 14);
        g.fillStyle = this.color;
        g.fillText(w.text, w.x, w.y - w.age * 14);
        g.restore();
      }
    }
    this.bits.draw(g);
    this.drawLabel(g, { labelLeft, labelY });
  }

  /** 筒が通ったあとの管：ぬれて光る（細いつやの筋） */
  drawWet(g, cx, top, tw, H) {
    g.save();
    g.globalAlpha *= 0.5 * this.wet;
    const lg = g.createLinearGradient(0, top, 0, top + H);
    lg.addColorStop(0, 'rgba(255,255,255,0)');
    lg.addColorStop(0.3, 'rgba(255,255,255,0.9)');
    lg.addColorStop(0.7, rgba(this.color, 0.7));
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg;
    g.fillRect(cx - tw * 0.3, top + H * 0.04, Math.max(1.5, tw * 0.09), H * 0.92);
    g.fillRect(cx + tw * 0.18, top + H * 0.1, Math.max(1, tw * 0.05), H * 0.8);
    g.restore();
  }

  /** 詠唱：魔法の輪が、管のまわりへ縮んでくる。うすい筒の影 */
  drawAim(g, cx, top, tw, H) {
    const u = clamp01(this.aimT / this.aimSec);
    const L = H * this.len;
    const y = top + (H - L) / 2;
    g.save();
    g.globalAlpha *= this.aimK;
    g.strokeStyle = this.color;
    g.shadowColor = this.color;
    g.shadowBlur = 8;
    for (const [yy, s] of [[y, 1], [y + L, -1]]) {
      const rx = tw * (2.2 - 1.3 * u);
      g.lineWidth = 2;
      g.setLineDash([6, 5]);
      g.lineDashOffset = this.spin * 20 * s;
      g.beginPath();
      g.ellipse(cx, yy, rx, rx * 0.28, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.setLineDash([]);
    g.shadowBlur = 0;
    g.globalAlpha *= 0.25 + 0.35 * u;
    g.fillStyle = rgba(this.color, 0.5);
    g.beginPath();
    g.roundRect(cx - tw / 2 - 5, y, tw + 10, L, 8);
    g.fill();
    g.restore();
  }

  drawSleeve(g, cx, top, tw, H) {
    const k = this.k;
    const p = this.pos();
    const L = H * this.len;
    const wall = Math.max(4, tw * 0.2);                 // 筒の肉の厚さ
    const lip = wall + 3;                                // 上下の口の、ぷっくりしたふち
    // かぶさる：管の先の上から、下りてくる。抜ける：上へ
    const rest = top + (1 - p) * (H - L);
    const y0 = rest - (1 - k) * (L + 14);
    // 上へしごき上げるあいだは、少し細く長く。下りるあいだは、少し太く短く
    const sq = 0.035 * this.dir;
    const w = (tw + wall * 2) * (1 - sq);
    const h = L * (1 + sq);
    const y = y0 - (h - L) / 2;   // 伸び縮みは、筒のまん中を中心に
    const x = cx - w / 2;
    const col = this.color;
    g.save();
    g.globalAlpha *= clamp01(k * 1.5);
    // あやつりの魔法の輪（筒の上下。平たい輪が、回る）
    g.save();
    g.strokeStyle = rgba(col, 0.75);
    g.lineWidth = 1.5;
    g.setLineDash([5, 4]);
    for (const [yy, s] of [[y - 5, 1], [y + h + 5, -1]]) {
      g.lineDashOffset = this.spin * 18 * s;
      g.beginPath();
      g.ellipse(cx, yy, w * 0.78, w * 0.2, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.setLineDash([]);
    g.restore();
    // 筒の本体：ふちは濃く、まん中は、すけて、中の管が見える
    const body = g.createLinearGradient(x, 0, x + w, 0);
    body.addColorStop(0, rgba(col, 0.82));
    body.addColorStop(0.2, rgba(col, 0.5));
    body.addColorStop(0.5, rgba(col, 0.26));
    body.addColorStop(0.8, rgba(col, 0.5));
    body.addColorStop(1, rgba(col, 0.82));
    g.fillStyle = body;
    g.shadowColor = rgba(col, 0.7);
    g.shadowBlur = 10;
    g.beginPath();
    g.roundRect(x, y, w, h, Math.min(w / 2, 9));
    g.fill();
    g.shadowBlur = 0;
    // 中のひだ：吸いついている所（横の、うすい線が、動きにつれて流れる）
    g.save();
    g.beginPath();
    g.roundRect(x, y, w, h, Math.min(w / 2, 9));
    g.clip();
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 1.2;
    const gap = h / 5;
    const off = ((this.t * 2) % 1) * gap * -this.dir;
    for (let i = -1; i < 7; i++) {
      const yy = y + i * gap + off;
      g.beginPath();
      g.moveTo(x + wall * 0.7, yy);
      g.quadraticCurveTo(cx, yy + 4, x + w - wall * 0.7, yy);
      g.stroke();
    }
    // 小さな泡
    g.fillStyle = 'rgba(255,255,255,0.55)';
    for (let i = 0; i < 6; i++) {
      const u = (i * 0.37 + this.spin * 0.25 * (1 + (i % 3) * 0.3)) % 1;
      const bx = x + wall * 0.5 + ((i * 53) % 100) / 100 * (w - wall);
      g.beginPath();
      g.arc(bx, y + h * (1 - u), 1 + (i % 3) * 0.6, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    // 上下の口：ぷっくり厚いふち
    for (const yy of [y, y + h]) {
      const rg = g.createLinearGradient(0, yy - lip * 0.6, 0, yy + lip * 0.6);
      rg.addColorStop(0, rgba(col, 0.95));
      rg.addColorStop(0.45, 'rgba(255,255,255,0.75)');
      rg.addColorStop(1, rgba(col, 0.9));
      g.fillStyle = rg;
      g.beginPath();
      g.ellipse(cx, yy, w / 2 + 2.5, lip * 0.62, 0, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = rgba(col, 0.9);
      g.lineWidth = 1;
      g.stroke();
    }
    // つやの筋（左）と、輪郭
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.beginPath();
    g.roundRect(x + wall * 0.45, y + h * 0.12, Math.max(1.5, wall * 0.38), h * 0.5, 2);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.beginPath();
    g.roundRect(x + w - wall * 0.8, y + h * 0.55, Math.max(1, wall * 0.25), h * 0.25, 2);
    g.fill();
    g.strokeStyle = rgba(col, 0.9);
    g.lineWidth = 1.2;
    g.beginPath();
    g.roundRect(x, y, w, h, Math.min(w / 2, 9));
    g.stroke();
    g.restore();
  }

  drawLabel(g, { labelLeft = null, labelY = null }) {
    if (!this.labelOn()) return;
    const st = this.phase === 'finish' ? 'しぼりきり' : SLEEVE_STAGE_NAMES[this.stage] ?? '';
    pill(g, { left: labelLeft, y: labelY, text: `${this.name || 'スライムの筒'}：${st}・とろみ ${Math.round(this.melt)}%`, color: this.color, font: this.font });
  }
}
