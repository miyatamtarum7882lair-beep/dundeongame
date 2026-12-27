// File: src/ui/bustScaleFx.js
// 胸の天秤の生徒会長（2026-12-19。battle/girls/academy/bustPresident.js）の HUD の演出：
//   白いブラウスの左右の胸が、濃さの管の下のほうを、左右から包む（置き方は ui/tubeBust.js。オーブには、乗せない。2026-12-20）。
//   天秤：重いほう（左：レベル・右：ウェブ）の胸が、ゆっくり下がり、軽いほうが上がる。釣り合っていれば、同じ高さ。量っているあいだ、左右が、たがいちがいに、ゆっくり管をこする。
//   没収：左右の胸が、むぎゅっと寄って、管をしごき上げる。谷間の上から、ハートが、管をのぼる（管の中身が、濃くなる）。ノードなら、青い粒が、ウェブのオーブから谷間へ。
//   没収のたびに、腕組みが締まって、左右の胸が、少しずつ寄って、盛り上がる。本気（ボス）のあいだは、胸のふちが、彼女の色に脈打つ。
//   見えない所：胸が薄くなって、天秤が止まる。誘いを断ると、胸が、管の両わきに少しのぞいて、帰っていく（はさまない）。
//   胸は、届いた絵（ui/chestArt.js の scale）。読みこめるまで・無いときは、色だけ合わせた仮の絵
import { PINK, NODE_BLUE, Bits, ChestSway, easeInOut, easeOut, pill, rgba, wobble } from './academyParts.js';
import { tubeBustGeo, drawTubeBust } from './tubeBust.js';
import { chestArt, HANDS_ON } from './chestArt.js';
import { clamp01 } from '../core/util.js';

const BLOUSE = { light: '#ffffff', mid: '#f4f0f9', shade: '#d3cae2', deep: '#aaa0c4' };
const TILT = 9;       // 重いほうの胸が、下がる量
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
    this.h = 0;            // はさんでいるぐあい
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
    this.land = 0;         // はさんだ瞬間（1 → 0）
    this.pulse = 0;        // 締まった瞬間（1 → 0）
    this.peek = 0;
    this.bits = new Bits();
    this.sway = new ChestSway({ period: 1.85, lag: 0.5 });   // 2026-12-23：周期 1.6 → 1.85 秒。もともとゆっくりな分、少しだけ   // 量っているあいだ、左右たがいちがいに、ゆっくり、こする
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.h > 0.01 || this.bits.length > 0 || this.seize > 0;
  }

  /** 管を、はさんでいる（そのあいだ、管は小さくなる。ui/tubeBust.js の pinchTubeH） */
  pinching() {
    return this.on;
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
      this.sway.kick(-170);   // しごき上げた：ぐいっ、と上がって、たぷん
      this.suck(this.who, Boolean(node));
    } else if (phase === 'tight') this.pulse = 1;
    else if (phase === 'rage') { this.rage = true; this.pulse = 1; }
    else if (phase === 'pause') this.paused = true;
    else if (phase === 'tease') { if (!this.on) this.peek = PEEK; else this.land = 0.6; }
    else if (phase === 'off') { this.on = false; this.rage = false; this.paused = false; }
  }

  /** 没収：しごき上げられて、谷間の上から、ハートが、管をのぼる（濃くなる）。ノードは、青い粒が、ウェブのオーブから谷間へ */
  suck(who, node) {
    const A = this.at;
    if (!A) return;
    const n = who === 'web' ? 5 : who === 'even' ? 8 : 12;
    for (let i = 0; i < n; i++) {
      const life = 0.55 + Math.random() * 0.35;
      this.bits.add({ kind: i % 3 === 2 ? 'dot' : 'heart', delay: 0.16 + i * 0.045, x: A.cx + (Math.random() - 0.5) * A.tw * 0.7, y: A.out + Math.random() * 6, vx: (Math.random() - 0.5) * 16, vy: (A.tip - A.out - 6) / life, life, size: 2.8 + Math.random() * 2.2, color: i % 2 ? '#fff6fb' : PINK.soft });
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
    this.sway.tick(dt, this.on && !this.paused);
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

  /** その側の胸の、下がり（＋で下）。レベルが重ければ、左（レベルの側）の胸が下がる */
  sinkOf(which) {
    return (which === 'level' ? 1 : -1) * TILT * this.shownTilt * easeOut(this.h);
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, web: { x: number, y: number, r: number }, tube?: object, join?: object, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web, tube = null, join = null, labelLeft = null, labelY = null }) {
    if (!level || !web) return;
    const G = tubeBustGeo({ tube, level, web });
    const { cx, R } = G;
    const tipY = tube ? tube.y : G.rest - R * 2.4;
    this.at = { level, web, cx, cy: G.rest - R * 0.2, tw: G.tw, tip: tipY, out: Math.max(tipY + 8, G.rest - R * 0.7) };
    if (this.k > 0.01) {
      const a = easeOut(this.k) * (this.paused ? 0.55 : 1);
      const peek = !this.on && this.peek > 0;
      const p = this.press();
      const h = peek ? 0 : easeOut(this.h);
      const rise = (1 - easeOut(this.k)) * 60 + (peek ? 26 - Math.sin(clamp01((PEEK - this.peek) / PEEK) * Math.PI) * 8 : 0);
      const y = G.rest - rise - R * 0.22 * p + (this.land > 0 ? wobble(1 - this.land, 3) * 4 : 0);
      const tight = clamp01(this.shownTight / 3);
      // 管の下のほうを包む（ui/tubeBust.js）。重いほうの側の胸が下がる。量っているあいだ、たがいちがいに、ゆっくりこする。没収・締めで、深く挟んで、しごき上げる
      const J = this.sway.follow(y, R, y, R * 0.08 * h);
      // 2026-12-23：左右対称に（ユーザーの希望）。重いほうの下がり・たがいちがいの位相差は、どちらも胸の左右差になるので、左右は平均の動きでそろえる
      const dyM = peek ? 0 : (this.sinkOf('level') + this.sinkOf('web') + J[0].dy + J[1].dy) / 2;
      const dys = [dyM, dyM];
      const sxM = (J[0].sx + J[1].sx) / 2;
      const syM = (J[0].sy + J[1].sy) / 2;
      drawTubeBust(g, 'scale', { tube, join }, {
        G, y, alpha: a, color: this.color, skin: BLOUSE, pattern: 'rock',
        glowBlur: this.rage ? 12 + 6 * Math.sin(this.t * 5) : 9,
        dy: dys,
        wave: [(J[0].wave + J[1].wave) / 2, (J[0].wave + J[1].wave) / 2], waveAt: (i, dl) => (this.sway.waveLag(-1, dl) + this.sway.waveLag(1, dl)) / 2,   // 2026-12-25：帯変形用（左右対称を保つため、波も平均でそろえる）
        pinch: peek ? 0 : 0.35 * h + 0.3 * tight + 0.5 * p + 0.2 * this.pulse,
        lift: 0.8 * p,
        squeeze: clamp01(p + 0.3 * tight),
        sx: [(1 - 0.04 * p) * sxM, (1 - 0.04 * p) * sxM], sy: [(1 + 0.03 * p) * syM, (1 + 0.03 * p) * syM]
      });
      // 腕組み（届いた絵 _arm。2026-12-23）：胸の下で組んで、下から支える。胸のあと・管より手前には出ない（この描画の枠の中だけ）。
      //   左右差（重いほうの下がり＋たがいちがいのこすり）で、わずかに傾け、平均の上下に追随させる（天秤が傾くように）
      const arm = HANDS_ON ? chestArt('scale')?.arm : null;
      if (arm) {
        const W = R * 3.8;                          // 胸の幅（2R）の、約 1.9 倍
        const H = (W * arm.h) / arm.w;
        const ay = y + (dys[0] + dys[1]) / 2 + R * 0.72;
        const rot = Math.max(-0.03, Math.min(0.03, ((dys[1] - dys[0]) / R) * 0.1));
        g.save();
        g.globalAlpha *= a;
        g.translate(cx, ay);
        if (rot) g.rotate(rot);
        g.drawImage(arm.im, -W / 2, -H / 2, W, H);
        g.restore();
      }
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
