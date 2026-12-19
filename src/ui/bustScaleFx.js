// File: src/ui/bustScaleFx.js
// 胸の天秤の生徒会長（2026-12-19。battle/girls/academy/bustPresident.js）の HUD の演出：
//   白いブラウスの左右の胸が、濃さの管を左右から挟んで、左下の 2 つのオーブに、ひとつずつ乗る（2026-12-20。管は、いちばん手前。置き方は ui/tubeBust.js）。
//   重いほうのオーブが、胸ごと、ゆっくり沈む（軽いほうは、上がる）。釣り合っていれば、同じ高さ。
//   没収：重いほうのオーブが、谷間のほうへ引き寄せられて、むぎゅっと細くつぶれ、光（ハートと雫。ノードなら青い粒）が、谷間へ吸いこまれる。
//   没収のたびに、腕組みが締まって、左右の胸が、少しずつ寄って、盛り上がる。本気（ボス）のあいだは、胸のふちが、彼女の色に脈打つ。
//   見えない所：胸が薄くなって、天秤が止まる。誘いを断ると、胸が、下から少しのぞいて、帰っていく（乗せない）。
//   胸は、届いた絵（ui/chestArt.js の scale）。読みこめるまで・無いときは、色だけ合わせた仮の絵
import { PINK, NODE_BLUE, Bits, clamp01, easeInOut, easeOut, pill, rgba, wobble } from './academyParts.js';
import { tubeBustGeo, drawTubeBust } from './tubeBust.js';

const BLOUSE = { light: '#ffffff', mid: '#f4f0f9', shade: '#d3cae2', deep: '#aaa0c4' };
const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };
const TILT = 8;       // 重いほうが、沈む量
const SEIZE = 1.05;   // 没収の時間
const PEEK = 1.3;
const HEAVY = { level: 'レベル', web: 'ウェブ', even: '釣り合い' };

export class BustScaleFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;            // 胸の見えぐあい
    this.h = 0;            // オーブが、乗っているぐあい
    this.t = 0;
    this.color = '#ff8fc0';
    this.heavy = 'even';
    this.tilt = 0;         // めざす傾き（-1：ウェブが重い 〜 1：レベルが重い）
    this.shownTilt = 0;
    this.n = 0;
    this.max = 3;
    this.tight = 0;
    this.shownTight = 0;
    this.rage = false;
    this.paused = false;
    this.seize = 0;        // 没収（SEIZE → 0）
    this.who = 'level';    // 没収されたほう
    this.land = 0;         // 乗った瞬間（1 → 0）
    this.pulse = 0;        // 締まった瞬間（1 → 0）
    this.peek = 0;
    this.bits = new Bits();
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.h > 0.01 || this.bits.length > 0 || this.seize > 0;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: scale。phase：on・weigh・seize・tight・rage・pause・tease・off） */
  event({ phase, color = null, heavy = null, tilt = null, n = null, max = null, tight = null, node = false, rage = null }) {
    if (color) this.color = color;
    if (n != null) this.n = n;
    if (max != null && max > 0) this.max = max;
    if (tight != null) this.tight = tight;
    if (heavy) this.heavy = heavy;
    if (tilt != null && Number.isFinite(tilt)) this.tilt = Math.max(-1, Math.min(1, tilt));
    if (rage != null) this.rage = Boolean(rage);
    if (phase === 'on') { this.on = true; this.land = 1; this.peek = 0; this.paused = false; this.rage = false; }
    else if (phase === 'weigh') { this.on = true; this.paused = false; }
    else if (phase === 'seize') {
      this.on = true;
      this.paused = false;
      this.seize = SEIZE;
      this.who = heavy ?? this.heavy;
      this.pulse = 1;
      this.suck(this.who, Boolean(node));
    } else if (phase === 'tight') this.pulse = 1;
    else if (phase === 'rage') { this.rage = true; this.pulse = 1; }
    else if (phase === 'pause') this.paused = true;
    else if (phase === 'tease') { if (!this.on) this.peek = PEEK; else this.land = 0.6; }
    else if (phase === 'off') { this.on = false; this.rage = false; this.paused = false; }
  }

  /** 没収：オーブの光が、谷間へ吸いこまれる */
  suck(who, node) {
    const A = this.at;
    if (!A) return;
    const from = who === 'even' ? ['level', 'web'] : [who];
    for (const w of from) {
      const o = A[w];
      const s = w === 'level' ? 1 : -1;
      const n = who === 'even' ? 5 : 9;
      for (let i = 0; i < n; i++) {
        const x = o.x + s * o.r * (0.45 + Math.random() * 0.35);
        const y = o.y - o.r * (0.5 + Math.random() * 0.4);
        const T = 0.5 + Math.random() * 0.2;
        this.bits.add({ kind: i % 3 === 2 ? 'drop' : 'heart', delay: 0.16 + i * 0.045, x, y, vx: (A.cx - x) / T, vy: (A.cy - y) / T - 20, g: 80, life: T, size: 2.8 + Math.random() * 2.2, color: i % 2 ? '#fff6fb' : PINK.soft });
      }
    }
    if (node) {
      const o = A.web;
      const x = o.x - o.r * 0.55;
      const y = o.y - o.r * 0.6;
      this.bits.add({ kind: 'dot', delay: 0.3, x, y, vx: (A.cx - x) / 0.6, vy: (A.cy - y) / 0.6 - 16, g: 60, life: 0.6, size: 5, color: NODE_BLUE });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.peek = Math.max(0, this.peek - dt);
    this.k = clamp01(this.k + (this.on || this.peek > 0 ? 3.6 : -2.6) * dt);
    this.h = clamp01(this.h + (this.on ? 3 : -3.4) * dt);
    this.shownTilt += ((this.paused ? 0 : this.tilt) - this.shownTilt) * Math.min(1, dt * 2.2);
    this.shownTight += (this.tight - this.shownTight) * Math.min(1, dt * 5);
    this.seize = Math.max(0, this.seize - dt);
    this.land = Math.max(0, this.land - dt * 2);
    this.pulse = Math.max(0, this.pulse - dt * 1.6);
    this.bits.update(dt);
  }

  /** 没収の締まりぐあい 0〜1（すばやく寄せて、少し保って、ゆるむ） */
  press() {
    if (!(this.seize > 0)) return 0;
    const u = 1 - this.seize / SEIZE;
    return u < 0.18 ? easeOut(u / 0.18) : u < 0.62 ? 1 : 1 - easeInOut((u - 0.62) / 0.38);
  }

  /** その側の、沈み（＋で下）。レベルが重ければ、レベルの側が沈む */
  sinkOf(which) {
    return (which === 'level' ? 1 : -1) * TILT * this.shownTilt * easeOut(this.h);
  }

  /** 胸を乗せられたオーブ：重いほうが沈む。没収のとき、谷間へ寄せられて、細くつぶれる */
  squash(which) {
    if (!(this.h > 0.001) && !(this.seize > 0)) return ONE;
    const a = easeOut(this.h);
    const bounce = this.land > 0 ? wobble(1 - this.land, 3) * 5 : 0;
    const hit = this.who === 'even' || this.who === which ? this.press() : 0;
    const inward = which === 'level' ? 1 : -1;
    return { sx: 1 - 0.13 * hit, sy: 1 + 0.07 * hit, dx: inward * 9 * hit, dy: 3 * a + this.sinkOf(which) + bounce + 5 * hit };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, web: { x: number, y: number, r: number }, tube?: object, join?: object, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web, tube = null, join = null, labelLeft = null, labelY = null }) {
    if (!level || !web) return;
    const G = tubeBustGeo({ tube, level, web });
    const { cx, R } = G;
    this.at = { level, web, cx, cy: G.top - R * 0.15 };
    if (this.k > 0.01) {
      const a = easeOut(this.k) * (this.paused ? 0.55 : 1);
      const peek = !this.on && this.peek > 0;
      const p = this.press();
      const h = peek ? 0 : easeOut(this.h);
      const rise = (1 - easeOut(this.k)) * 60 + (peek ? 26 - Math.sin(clamp01((PEEK - this.peek) / PEEK) * Math.PI) * 8 : 0);
      const y = G.top - R * 0.5 + 5 * h - rise + (this.land > 0 ? wobble(1 - this.land, 3) * 4 : 0);
      const tight = clamp01(this.shownTight / 3);
      // 管を左右から挟んで、2 つのオーブに乗る（ui/tubeBust.js）。重いほうの側が、オーブごと沈む。没収・締めで、深く挟む
      drawTubeBust(g, 'scale', { tube, join }, {
        G, y, alpha: a, color: this.color, skin: BLOUSE,
        glowBlur: this.rage ? 12 + 6 * Math.sin(this.t * 5) : 9,
        dy: peek ? 0 : [this.sinkOf('level') * 1.2, this.sinkOf('web') * 1.2],
        pinch: peek ? 0 : 0.25 + 0.35 * tight + 0.6 * p + 0.25 * this.pulse,
        press: 0.35 * h,
        squeeze: clamp01(p + 0.3 * tight),
        sx: 1 - 0.04 * p, sy: 1 + 0.03 * p
      });
      // 没収の瞬間：谷間の、桃色の輪
      if (p > 0.02) {
        g.save();
        g.globalAlpha *= p * 0.8;
        g.strokeStyle = rgba(this.color, 0.95);
        g.lineWidth = 2.4;
        g.beginPath();
        g.ellipse(cx, this.at.cy, 14 + 16 * (1 - p), 9 + 9 * (1 - p), 0, 0, Math.PI * 2);
        g.stroke();
        g.restore();
      }
    }
    this.bits.draw(g);
    if (this.on) {
      const count = this.rage ? `（本気）没収 ${this.n}` : ` 没収 ${this.n}/${this.max}`;
      pill(g, { left: labelLeft, y: labelY, text: `胸の天秤${count}${this.tight > 0 ? `・締め ${this.tight}` : ''}・重：${HEAVY[this.heavy] ?? '—'}`, color: this.color, font: this.font });
    }
  }
}
