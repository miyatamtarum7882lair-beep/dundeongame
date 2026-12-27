// File: src/ui/bosomFx.js
// 懐であたためる狐巫女（2026-12-19。battle/girls/academy/bosomMiko.js）の HUD の表示。
//   2026-12-20：胸と衣でオーブを抱く演出は、分かりにくかったので、消した（オーブも動かさない）。残しているのは、遊ぶのに要る表示だけ：
//   ノードが溶けるたびに、青い粒が、オーブの口から枝管を通って、濃さの管へ流れこみ、オーブの右上に、小さなお守りのハートが、ぽっと灯る（溶けたノードの数）。
//   懐から出ても、お守りのハートと札は残る（溶けたぶんが、残っているあいだ）。
//   果てたとき：管の先から、青い粒とハートが、彼女のほうへ、まとめて流れていく
import { PINK, NODE_BLUE, Bits, heart, heartPath, pill, rgba } from './academyParts.js';
import { clamp01, lerp } from '../core/util.js';

const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };
const FLOW = 0.7;       // 枝管を流れて、管へ届くまで
const MOUTH_A = 0.8;    // オーブの口の向き（ななめ上）

export class BosomFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;       // 溶けたぶんが、残っている（札・お守りのハート）
    this.act = false;      // 懐に抱かれている（札の文が変わる）
    this.t = 0;
    this.color = '#ff8fb0';
    this.left = 0;
    this.keep = 0;
    this.melt = 0;
    this.max = 3;
    this.lit = [0, 0, 0, 0, 0, 0];   // お守りのハートの灯りぐあい
    this.flows = [];       // { t }
    this.harvest = 0;
    this.bits = new Bits();
    this.at = null;
  }

  active() {
    return this.on || this.flows.length > 0 || this.bits.length > 0 || this.harvest > 0.01 || this.lit.some((v) => v > 0.01);
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: bosom。phase：on・warm・melt・stop・keep・harvest・close・off） */
  event({ phase, color = null, left = null, melt = null, max = null, keep = null, made = 1 }) {
    if (color) this.color = color;
    if (left != null) this.left = left;
    if (melt != null) this.melt = Math.max(0, melt);
    if (max != null && max > 0) this.max = Math.min(this.lit.length, max);
    if (keep != null) this.keep = keep;
    if (phase === 'on') { this.on = true; this.act = true; }
    else if (phase === 'warm') { this.on = true; this.act = true; }
    else if (phase === 'melt') {
      this.on = true;
      for (let i = 0; i < 4 * Math.max(1, made); i++) this.flows.push({ t: -0.1 - i * 0.08 });
    } else if (phase === 'stop') this.act = false;
    else if (phase === 'harvest') { this.harvest = 1; this.gather(); }
    else if (phase === 'off') { this.on = false; this.act = false; this.melt = 0; }
  }

  /** 収穫：管の先から、青い粒とハートが、彼女のほうへ */
  gather() {
    const T = this.at?.tip;
    if (!T) return;
    for (let i = 0; i < 14; i++) {
      this.bits.add({ kind: i % 3 === 0 ? 'dot' : 'heart', delay: i * 0.045, x: T.x + (Math.random() - 0.5) * 12, y: T.y, vx: 60 + Math.random() * 90, vy: -150 - Math.random() * 90, g: -30, life: 0.9 + Math.random() * 0.4, size: 3.2 + Math.random() * 2.2, color: i % 3 === 0 ? NODE_BLUE : i % 2 ? PINK.hot : PINK.soft });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.harvest = Math.max(0, this.harvest - dt * 0.8);
    for (let i = 0; i < this.lit.length; i++) this.lit[i] = clamp01(this.lit[i] + (this.on && i < this.melt ? 3.5 : -3) * dt);
    for (const f of this.flows) f.t += dt;
    this.flows = this.flows.filter((f) => f.t < FLOW);
    this.bits.update(dt);
  }

  /** オーブは、動かさない */
  squash() {
    return ONE;
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, web: { x: number, y: number, r: number }, tube?: object, join?: { x: number, y: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web, tube = null, join = null, labelLeft = null, labelY = null }) {
    if (!web) return;
    const tip = tube ? { x: tube.x + tube.w / 2, y: tube.y } : { x: web.x - web.r, y: web.y - web.r - 180 };
    this.at = { web, tip };
    const J = join ?? { x: web.x - web.r - 10, y: web.y - web.r - 6 };
    const W = web;
    // 枝管を流れる、青い粒（溶けたノード）
    for (const f of this.flows) {
      if (f.t < 0) continue;
      const u = f.t / FLOW;
      const m = { x: W.x - Math.cos(MOUTH_A) * (W.r + 8), y: W.y - Math.sin(MOUTH_A) * (W.r + 8) };
      const up = { x: J.x, y: J.y - 34 };
      const p = u < 0.55 ? { x: lerp(m.x, J.x, u / 0.55), y: lerp(m.y, J.y, u / 0.55) } : { x: lerp(J.x, up.x, (u - 0.55) / 0.45), y: lerp(J.y, up.y, (u - 0.55) / 0.45) };
      g.save();
      g.globalAlpha *= Math.min(1, u / 0.1) * Math.min(1, (1 - u) / 0.2);
      g.fillStyle = NODE_BLUE;
      g.shadowColor = NODE_BLUE;
      g.shadowBlur = 7;
      g.beginPath();
      g.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // お守りのハート：オーブの右上に、溶けたノードの数だけ灯る
    const hx = web.x + web.r * 0.62;
    const hy = web.y - web.r - 11;
    for (let i = 0; i < this.max; i++) {
      const v = this.lit[i];
      const x = hx + i * 14;
      if (!this.on && !(v > 0.01)) continue;
      g.save();
      if (v > 0.01) {
        const beat = 1 + 0.12 * Math.max(0, Math.sin(this.t * 4 + i)) ** 2;
        g.globalAlpha *= (this.act ? 1 : 0.75) * v;
        g.shadowColor = rgba(this.color, 0.95);
        g.shadowBlur = 8;
        heart(g, x, hy, 5.4 * v * beat, PINK.hot);
        g.shadowBlur = 0;
        g.fillStyle = '#ffe9a8';   // お守りの、小さな鈴
        g.beginPath();
        g.arc(x, hy + 7.5, 1.7, 0, Math.PI * 2);
        g.fill();
      } else {
        g.globalAlpha *= 0.55;
        g.strokeStyle = rgba(this.color, 0.9);
        g.lineWidth = 1.2;
        heartPath(g, x, hy, 4.6);
        g.stroke();
      }
      g.restore();
    }
    this.bits.draw(g);
    if (this.on) {
      const text = this.act ? `懐のぬくもり（あと ${Math.max(0, this.left)}）・溶け ${this.melt}/${this.max}` : `ぬくもりの残り（あと ${Math.max(0, this.keep)}）・溶け ${this.melt}`;
      pill(g, { left: labelLeft, y: labelY, text, color: this.color, font: this.font });
    }
  }
}
