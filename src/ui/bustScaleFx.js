// File: src/ui/bustScaleFx.js
// 胸の天秤の生徒会長（2026-12-19。battle/girls/academy/bustPresident.js）の HUD の演出：
//   左下の 2 つのオーブが、ふわっと持ち上がって、白いブラウスの左右の胸の上に、ひとつずつ乗る（胸が、天秤の皿）。
//   重いほうのオーブが、胸ごと、ゆっくり沈む（軽いほうは、上がる）。釣り合っていれば、同じ高さ。
//   没収：重いほうのオーブが、谷間のほうへ引き寄せられて、むぎゅっと細くつぶれ、光（ハートと雫。ノードなら青い粒）が、谷間へ吸いこまれる。
//   没収のたびに、腕組みが締まって、左右の胸が、少しずつ寄って、盛り上がる。本気（ボス）のあいだは、胸のふちが、彼女の色に脈打つ。
//   見えない所：胸が薄くなって、天秤が止まる。誘いを断ると、胸が、下から少しのぞいて、帰っていく（乗せない）。
//   胸は、オーブの下の札（EXP・ウェブ）の手前で、薄く消える（札は、いつも読める）。管は、谷間の手前に立ったまま。
//   胸は、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：胸は、遠近で小さめ（オーブ 1 つに、胸が 1 つ）
import { PINK, NODE_BLUE, Bits, clamp01, easeInOut, easeOut, pill, rgba, tubeCutout, wobble } from './academyParts.js';
import { chestArt, chestLayer, drawChestBase, drawChestBreast } from './chestArt.js';

const BLOUSE = { light: '#ffffff', mid: '#f4f0f9', shade: '#d3cae2', deep: '#aaa0c4' };
const NAVY = { main: '#2a3366', dark: '#161b3c', gold: '#e2c069' };
const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };
const LIFT = 30;      // 乗せられたオーブが、持ち上がる量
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
        const y = o.y - LIFT + o.r * (0.1 + Math.random() * 0.5);
        const T = 0.5 + Math.random() * 0.2;
        this.bits.add({ kind: i % 3 === 2 ? 'drop' : 'heart', delay: 0.16 + i * 0.045, x, y, vx: (A.cx - x) / T, vy: (A.cy - y) / T - 20, g: 80, life: T, size: 2.8 + Math.random() * 2.2, color: i % 2 ? '#fff6fb' : PINK.soft });
      }
    }
    if (node) {
      const o = A.web;
      const x = o.x - o.r * 0.55;
      const y = o.y - LIFT + o.r * 0.2;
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

  /** 乗せられたオーブ：持ち上がって、重いほうが沈む。没収のとき、谷間へ寄せられて、細くつぶれる */
  squash(which) {
    if (!(this.h > 0.001) && !(this.seize > 0)) return ONE;
    const a = easeOut(this.h);
    const bounce = this.land > 0 ? wobble(1 - this.land, 3) * 5 : 0;
    const hit = this.who === 'even' || this.who === which ? this.press() : 0;
    const inward = which === 'level' ? 1 : -1;
    return { sx: 1 - 0.13 * hit, sy: 1 + 0.07 * hit, dx: inward * 9 * hit, dy: -LIFT * a + this.sinkOf(which) + bounce + 5 * hit };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, web: { x: number, y: number, r: number }, tube?: object, join?: object, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web, tube = null, join = null, labelLeft = null, labelY = null }) {
    if (!level || !web) return;
    const cx = join?.x ?? (level.x + level.r + web.x - web.r) / 2;
    this.at = { level, web, cx, cy: level.y + level.r * 0.35 };
    if (this.k > 0.01) {
      const a = easeOut(this.k) * (this.paused ? 0.55 : 1);
      const peek = !this.on && this.peek > 0;
      const p = this.press();
      const rise = (1 - easeOut(this.k)) * 46 + (peek ? 22 - Math.sin(clamp01((PEEK - this.peek) / PEEK) * Math.PI) * 8 : 0);
      const close = 1.6 * this.shownTight + 6 * p + 2.5 * this.pulse;
      const lift = LIFT * (peek ? 0 : easeOut(this.h));
      g.save();
      tubeCutout(g, tube, join);
      const M = [['web', web, -1], ['level', level, 1]].map(([w, o, s]) => {
        const R = o.r * 1.7;
        const top = o.y + o.r - 9 - lift + (peek ? 0 : this.sinkOf(w)) + rise - 1.2 * this.shownTight;
        return { o, s, R, x: o.x + s * close, top, fadeA: o.y + o.r - 14, fadeB: o.y + o.r + 3 };
      });
      const art = chestArt('scale');
      for (const m of M) {
        // 届いた絵（2026-12-20）：オーブが乗るほど、上がへこんだ形へ。下は、札の手前で薄く消す
        if (!(art && this.drawMoundArt(g, art, m, a, peek ? 0 : easeOut(this.h)))) this.drawMound(g, m, a);
      }
      // 谷間：2 つの胸が合わさる所の影と、紺のリボン
      const yTop = Math.max(M[0].top, M[1].top) + 10;
      const yEnd = Math.min(M[0].fadeB, M[1].fadeB);
      if (yEnd > yTop) {
        const sh = g.createLinearGradient(0, yTop, 0, yEnd);
        sh.addColorStop(0, rgba(BLOUSE.deep, 0.85 * a));
        sh.addColorStop(1, rgba(BLOUSE.deep, 0));
        g.strokeStyle = sh;
        g.lineWidth = 2.2 + 1.2 * p;
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(cx, yTop);
        g.lineTo(cx, yEnd);
        g.stroke();
      }
      this.drawRibbon(g, cx, yTop - 3, a);
      g.restore();
      // 没収の瞬間：谷間の、桃色の輪
      if (p > 0.02) {
        g.save();
        g.globalAlpha *= p * 0.8;
        g.strokeStyle = rgba(this.color, 0.95);
        g.lineWidth = 2.4;
        g.beginPath();
        g.ellipse(cx, this.at.cy - lift * 0.4, 14 + 16 * (1 - p), 9 + 9 * (1 - p), 0, 0, Math.PI * 2);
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

  /** 届いた絵の胸（オーブを乗せる皿）。描けない所（別の面を作れない）では false */
  drawMoundArt(g, art, { s, R, x, top, fadeA, fadeB }, alpha, dent) {
    if (!(alpha > 0.01) || !(fadeB > top)) return true;
    const pad = 16;
    g.save();
    g.globalAlpha *= alpha;
    const ok = chestLayer(g, x - R - pad, top - pad, (R + pad) * 2, fadeB - top + pad, (c) => {
      drawChestBreast(c, art, x, top + R, R, -s, { press: dent, glow: rgba(this.color, this.rage ? 0.95 : 0.6), glowBlur: this.rage ? 12 + 6 * Math.sin(this.t * 5) : 9 });
      c.globalCompositeOperation = 'destination-in';
      const m = c.createLinearGradient(0, fadeA, 0, fadeB);
      m.addColorStop(0, 'rgba(0, 0, 0, 1)');
      m.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c.fillStyle = m;
      c.fillRect(x - R - pad, top - pad, (R + pad) * 2, fadeB - top + pad);
    });
    g.restore();
    return ok;
  }

  /** 白いブラウスの胸（オーブを乗せる皿）。上のふちが、オーブの下に当たる。下は、札の手前で薄く消える */
  drawMound(g, { o, R, x, top, fadeA, fadeB }, alpha) {
    if (!(alpha > 0.01) || !(fadeB > top)) return;
    const cy = top + R;
    g.save();
    g.globalAlpha *= alpha;
    g.beginPath();
    g.rect(x - R - 4, top - 6, R * 2 + 8, fadeB - top + 6);
    g.clip();
    const span = fadeB - top;
    const at = (y) => clamp01((y - top) / span);
    const gr = g.createLinearGradient(0, top, 0, fadeB);
    gr.addColorStop(0, rgba(BLOUSE.light, 1));
    gr.addColorStop(Math.min(0.5, at(top + 9)), rgba(BLOUSE.mid, 1));
    gr.addColorStop(Math.max(0.55, at(fadeA)), rgba(BLOUSE.shade, 0.96));
    gr.addColorStop(1, rgba(BLOUSE.deep, 0));
    g.fillStyle = gr;
    g.shadowColor = rgba(this.color, this.rage ? 0.95 : 0.6);
    g.shadowBlur = this.rage ? 12 + 6 * Math.sin(this.t * 5) : 9;
    g.beginPath();
    g.arc(x, cy, R, Math.PI, Math.PI * 2);
    g.lineTo(x + R, fadeB);
    g.lineTo(x - R, fadeB);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    // オーブの重みで、少しくぼむ（影）
    const dip = g.createRadialGradient(o.x, top + 2, 2, o.x, top + 2, o.r * 0.9);
    dip.addColorStop(0, rgba(BLOUSE.deep, 0.5));
    dip.addColorStop(1, rgba(BLOUSE.deep, 0));
    g.fillStyle = dip;
    g.beginPath();
    g.ellipse(o.x, top + 4, o.r * 0.9, 11, 0, 0, Math.PI * 2);
    g.fill();
    // 上のふちの、彼女の色の照り返し
    g.strokeStyle = rgba(this.color, 0.85);
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(x, cy, R - 1, Math.PI * 1.2, Math.PI * 1.8);
    g.stroke();
    // ブラウスのつや（やわらかい白）
    g.fillStyle = 'rgba(255, 255, 255, 0.7)';
    g.beginPath();
    g.ellipse(x - R * 0.34, top + 13, R * 0.2, 4, -0.2, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /** 胸もとの、紺のリボン（金のボタン） */
  drawRibbon(g, x, y, alpha) {
    if (!(alpha > 0.01)) return;
    g.save();
    g.globalAlpha *= alpha;
    g.fillStyle = NAVY.main;
    g.strokeStyle = NAVY.dark;
    g.lineWidth = 1;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + s * 11, y - 6);
      g.lineTo(x + s * 11, y + 6);
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.fillStyle = NAVY.gold;
    g.beginPath();
    g.arc(x, y, 2.6, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}
