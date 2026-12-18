// File: src/ui/tentacleFx.js
// 触手で、レベルの宝石・勇者のウェブに吸いつく（2026-12-17。battle/combatTentacle.js）の見た目。HUD の座標（withHudScale の中）で描く。
//   構え：狙った玉のそばに、その子の色の魔法陣が開き、触手の先がのぞいて、くねる
//   吸いつく：触手が伸びて、玉の上を咥える。ひと吸いごとに、こぶ（と「ぐぽっ」）が触手を上って、魔法陣へ消える。玉は上へ引っぱられる
//   離れる：触手が、魔法陣へ戻っていく。魔法陣が閉じる
//   触手の絵は ui/statSqueezeFx.js の drawTailSuck（型・個体差・吸いこみ・吸着口）。女の子の絵からは伸ばさない
import { drawTailSuck, tailSuckPulse, tailSuckUpdate, tentacleVariant } from './statSqueezeFx.js';

const PEEK = 0.16;   // 構えのあいだ、魔法陣からのぞく長さ（0〜1）

export class TentacleFx {
  constructor() {
    this.j = null;        // drawTailSuck に渡す状態（tail・color・t・sucks・phase・var）
    this.target = null;   // 'level' | 'web'
    this.k = 0;           // 伸び（0〜1）
    this.want = 0;
    this.press = 0;
    this.pull = 0;        // 玉が引っぱられる（ひと吸い）
    this.turns = 0;
  }

  /** combat の 'tentacle' イベント */
  on(ev) {
    if (ev.phase === 'windup') {
      this.j = { tail: ev.type, color: ev.color, t: 0, sucks: [], phase: 'squeeze', var: tentacleVariant() };
      this.target = ev.target;
      this.k = 0;
      this.want = PEEK;
      this.press = 0;
      return;
    }
    if (!this.j) return;
    if (ev.phase === 'latch') this.want = 1;
    else if (ev.phase === 'pulse') {
      tailSuckPulse(this.j, false);
      this.press = 1;
      this.pull = 1;
    } else if (ev.phase === 'end') {
      this.want = 0;
      if (ev.why === 'done') tailSuckPulse(this.j, true);
    }
  }

  active() {
    return Boolean(this.j);
  }

  clear() {
    this.j = null;
    this.k = 0;
    this.want = 0;
  }

  update(dt) {
    if (!this.j) return;
    tailSuckUpdate(this.j, dt);
    const sp = this.want > this.k ? 3.2 : 2.4;
    this.k += Math.sign(this.want - this.k) * Math.min(Math.abs(this.want - this.k), sp * dt);
    this.press = Math.max(this.want >= 1 ? 0.35 + 0.1 * Math.sin(this.j.t * 6) : 0, this.press - dt * 2.2);
    this.pull = Math.max(0, this.pull - dt * 2.6);
    if (this.want === 0 && this.k <= 0.001) this.clear();
  }

  /** 吸われている玉の、引っぱられ（{sx, sy}） */
  squash(which) {
    if (!this.j || which !== this.target || this.k < 0.9) return { sx: 1, sy: 1 };
    const p = this.pull;
    return { sx: 1 - 0.05 * p - 0.04 * this.press, sy: 1 + 0.08 * p + 0.07 * this.press };   // 吸う拍で、口のほうへ引きのばされる
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: {x:number,y:number,r:number}, web: {x:number,y:number,r:number}, labelLeft?: number, labelY?: number, turns?: number, font?: string }} o
   */
  draw(g, o) {
    if (!this.j) return;
    const orb = this.target === 'web' ? o.web : o.level;
    if (!orb) return;
    const side = this.target === 'web' ? 1 : -1;   // 宝石は左上、ウェブは右上から
    const from = { x: orb.x + side * orb.r * (side < 0 ? 0.05 : 0.55), y: orb.y - orb.r - 132 };
    const sq = this.squash(this.target);
    const G = { cx: orb.x, top: orb.y - orb.r * 1.25, w: orb.r * 0.45, h: orb.r * 2, low: true, from, thin: 0.9, surf: orb.y - orb.r * sq.sy, suckCol: this.target === 'web' ? '#ffd98a' : '#ff8fc8' };   // 2026-12-17：玉の表面から、中身を吸い上げる（宝石は桃色・ウェブは金）   // 玉の上のほうだけを咥える（数字は隠さない）
    g.save();
    drawTailSuck(g, this.j, G, this.press, Math.max(0.03, this.k));
    g.restore();
    if (o.labelY != null && this.want > 0) {
      const text = this.want >= 1 ? `触手 ${o.turns ?? ''}`.trim() : '触手の魔法陣';
      g.save();
      g.font = `bold 13px ${o.font ?? 'sans-serif'}`;
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(40,0,22,.9)';
      g.strokeText(text, o.labelLeft, o.labelY);
      g.fillStyle = this.j.color ?? '#ff8fd0';
      g.fillText(text, o.labelLeft, o.labelY);
      g.restore();
    }
  }
}

