// File: src/ui/flickFx.js
// でこぴんの陸上部（2026-12-19。battle/girls/academy/flickRunner.js）の HUD の演出：
//   2 つのオーブのあいだの上から、手がのびてきて、ねらうオーブのふちで、親指と人さし指の輪を、ぎりぎりと引きしぼる（しなりが強いほど、深く）。
//   ぴんっ、と弾くと、中指がのびてオーブを打ち、小さな輪が光る。オーブは、押されて、ぷるんと揺れ、上のふちから雫が飛ぶ。
//   本気のでこぴんは、大きな輪と、たくさんの雫。次は、もう片方のオーブをねらう。誘いを断ると、指の輪をほどいて、ひらひら。
//   手は、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：中指の太さは 1.1cm ほど（手首から先は、上へ薄く消える）
import { SKIN, PINK, Bits, easeOut, hill, pill, rgba, wobble } from './academyParts.js';
import { fxImg, fxPreload } from './fxImages.js';
import { clamp01, lerp } from '../core/util.js';

fxPreload('flick_hand_ready', 'flick_hand_snap');   // 届いた絵（2026-12-20（4）。人さし指で弾く右手。手首は右上・弾いた指先は、画像の (42, 468)）。先に読みこむ

const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };
const SHAKE = 0.75;   // ぷるんと揺れる時間

export class FlickFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;
    this.t = 0;
    this.color = '#ff8fb8';
    this.which = 'level';   // ねらっているオーブ
    this.side = -1;         // 手の向き（-1：レベル ＝ 左。1：ウェブ ＝ 右。なめらかに）
    this.stage = 1;
    this.n = 0;
    this.max = 0;
    this.pull = 0;          // 引きしぼり 0〜1
    this.snap = 0;          // 弾いた直後（1 → 0）
    this.big = false;
    this.shake = { level: null, web: null };   // { t, amp }
    this.solo = 0;          // ねらっていないときの ひと弾き（手を、しばらく見せる）
    this.open = 0;          // 指をほどいて、ひらひら（1 → 0）
    this.waiting = false;
    this.rings = [];        // { t, x, y, big }
    this.bits = new Bits();
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.rings.length > 0 || this.bits.length > 0 || Boolean(this.shake.level) || Boolean(this.shake.web);
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: flick。phase：aim・flick・wait・open・whiff・off） */
  event({ phase, color = null, which = null, stage = null, n = null, max = null, big = false, solo = false }) {
    if (color) this.color = color;
    if (stage != null) this.stage = Math.max(1, Math.min(3, stage));
    if (n != null) this.n = n;
    if (max != null && max > 0) this.max = max;
    if (phase === 'aim') { this.on = true; this.waiting = false; if (which) this.which = which; this.pull = 0; }
    else if (phase === 'flick') {
      if (which) this.which = which;
      this.waiting = false;
      this.snap = 1;
      this.big = Boolean(big);
      this.pull = 1;
      if (solo) { this.solo = 1.3; this.side = this.which === 'web' ? 1 : -1; }
      this.shake[this.which] = { t: 0, amp: big ? 1 : 0.62 + 0.1 * (this.stage - 1) };
      this.hit(this.which, Boolean(big));
    } else if (phase === 'wait') this.waiting = true;
    else if (phase === 'open') this.open = 1;
    else if (phase === 'off') { this.on = false; }
  }

  /** 当たった所の輪と、上のふちから飛ぶ雫 */
  hit(which, big) {
    const A = this.at;
    const o = A?.[which];
    if (!o) return;
    const dir = which === 'web' ? 1 : -1;           // 雫が飛ぶ向き（弾かれた反対側）
    const p = this.hitPoint(o, which);
    this.rings.push({ t: 0, x: p.x, y: p.y, big });
    const n = big ? 9 : 4 + this.stage;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + dir * (0.15 + Math.random() * 0.75);
      const sp = (big ? 150 : 110) + Math.random() * 110;
      this.bits.add({ kind: i % 4 === 3 ? 'heart' : 'drop', x: o.x + dir * o.r * (0.35 + Math.random() * 0.4), y: o.y - o.r * (0.55 + Math.random() * 0.3), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 430, life: 0.7 + Math.random() * 0.35, size: 2.6 + Math.random() * 2.2, color: i % 3 ? '#fff6fb' : PINK.soft });
    }
  }

  /** 指が当たる所：2 つのオーブの、向かい合う側の、上のふち */
  hitPoint(o, which) {
    const s = which === 'web' ? -1 : 1;
    return { x: o.x + s * o.r * 0.7, y: o.y - o.r * 0.68 };
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.solo = Math.max(0, this.solo - dt);
    const show = this.on || this.solo > 0 || this.open > 0;
    this.k = clamp01(this.k + (show ? 4 : -3.2) * dt);
    if (this.on) this.side += ((this.which === 'web' ? 1 : -1) - this.side) * Math.min(1, dt * 7);
    // 弾いた直後は、指がのびたまま。そのあと、また引きしぼる
    this.snap = Math.max(0, this.snap - dt * 2.6);
    if (this.snap <= 0 && this.on && !this.waiting) this.pull = clamp01(this.pull + dt * 2.2);
    this.open = Math.max(0, this.open - dt * 0.9);
    for (const key of ['level', 'web']) {
      const sh = this.shake[key];
      if (sh && (sh.t += dt) > SHAKE) this.shake[key] = null;
    }
    for (const r of this.rings) r.t += dt;
    this.rings = this.rings.filter((r) => r.t < 0.45);
    this.bits.update(dt);
  }

  /** 弾かれたオーブ：押されて、ぷるんと揺れて戻る */
  squash(which) {
    const sh = this.shake[which];
    if (!sh) return ONE;
    const w = wobble(sh.t / SHAKE, 4.5) * sh.amp;
    const away = which === 'web' ? 1 : -1;
    return { sx: 1 - 0.07 * w, sy: 1 + 0.07 * w, dx: away * 5 * w, dy: 2.5 * w };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, web: { x: number, y: number, r: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web, labelLeft = null, labelY = null }) {
    if (!level || !web) return;
    this.at = { level, web };
    // 当たった所の輪
    for (const r of this.rings) {
      const u = r.t / 0.45;
      g.save();
      g.globalAlpha *= 1 - u;
      g.strokeStyle = '#ffffff';
      g.shadowColor = this.color;
      g.shadowBlur = 8;
      g.lineWidth = r.big ? 3 : 2;
      g.beginPath();
      g.arc(r.x, r.y, (r.big ? 8 : 5) + (r.big ? 34 : 20) * easeOut(u), 0, Math.PI * 2);
      g.stroke();
      if (r.big) {
        // 本気：短い集中線
        g.lineWidth = 1.6;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + 0.3;
          const r0 = 16 + 30 * u;
          g.beginPath();
          g.moveTo(r.x + Math.cos(a) * r0, r.y + Math.sin(a) * r0);
          g.lineTo(r.x + Math.cos(a) * (r0 + 9), r.y + Math.sin(a) * (r0 + 9));
          g.stroke();
        }
      }
      g.restore();
    }
    if (this.k > 0.01) {
      const S = (level.r / 42) * 1.45;   // 管が約 13cm：中指の太さ 1.1cm ほど
      const lp = this.hitPoint(level, 'level');
      const wp = this.hitPoint(web, 'web');
      const mix = clamp01((this.side + 1) / 2);         // 0：レベル 〜 1：ウェブ
      const hit = { x: lerp(lp.x, wp.x, mix), y: lerp(lp.y, wp.y, mix) - 14 * S * hill(mix) };
      this.drawHand(g, hit, this.side, S, easeOut(this.k));
    }
    this.bits.draw(g);
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: this.max ? `でこぴん ${this.n}/${this.max}` : 'でこぴん', color: this.color, font: this.font });
  }

  /**
   * 手。hit：中指の先が当たる所。side：-1 でレベルのオーブ（左下）へ、1 でウェブのオーブ（右下）へ向く。
   *   手首は、2 つのオーブのあいだの上（管の根もとのあたり）へ、薄く消える。
   */
  drawHand(g, hit, side, S, alpha) {
    const pull = this.snap > 0 ? 0 : this.pull;                 // 引きしぼり（弾いた直後は 0 ＝ のびている）
    const deep = pull * (0.72 + 0.14 * (this.stage - 1));       // しなりが強いほど、深く曲げる
    const loose = this.open > 0 ? hill(this.open) : 0;          // ほどいて、ひらひら
    const kick = this.snap > 0 ? hill(1 - this.snap) * 3 : 0;   // 弾いた反動
    const ready = fxImg('flick_hand_ready');
    const snapIm = fxImg('flick_hand_snap');
    if (ready && snapIm) {
      // 届いた絵：弾いた指先を、当たる所に合わせる。絵は、指先が左下・手首が右上（レベルをねらう向き）。ウェブをねらうときは、裏返す。
      //   引きしぼるあいだは、構えの絵を、手首のほうへ少し引く。弾いた直後は、弾いた絵。ほどくときは、構えの絵を、ひらひら
      const s = 0.2 * S;
      const back = deep * 7 * S - kick * S;
      g.save();
      g.globalAlpha *= alpha;
      g.translate(hit.x, hit.y - (1 - alpha) * 40 * S);
      g.scale(-side, 1);
      g.rotate(loose ? Math.sin(this.t * 15) * 0.07 * loose : 0);
      g.translate(back * 0.72, -back * 0.69);
      g.shadowColor = rgba(this.color, 0.6);
      g.shadowBlur = 8;
      const im = this.snap > 0 ? snapIm : ready;
      g.drawImage(im.im, -42 * s, -468 * s, im.w * s, im.h * s);
      g.restore();
      return;
    }
    g.save();
    g.globalAlpha *= alpha;
    g.translate(hit.x, hit.y - (1 - alpha) * 40 * S);
    // 手の向き：レベルへは左下、ウェブへは右下へ、指先を向ける（鏡写しではなく、回して向ける）
    g.rotate(side * -0.62);
    g.scale(S, S);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const finger = (pts, w, shade = SKIN.mid) => {
      const path = () => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); };
      g.strokeStyle = SKIN.line;
      g.lineWidth = w + 1.6;
      path();
      g.stroke();
      g.strokeStyle = shade;
      g.lineWidth = w;
      path();
      g.stroke();
    };
    // 手首（上へ、薄く消える）と、水色のリストバンド
    const wr = g.createLinearGradient(0, -52, 0, -104);
    wr.addColorStop(0, rgba(SKIN.mid, 1));
    wr.addColorStop(1, rgba(SKIN.mid, 0));
    g.fillStyle = wr;
    g.beginPath();
    g.roundRect(-13, -108, 27, 62, 10);
    g.fill();
    g.fillStyle = 'rgba(127, 216, 240, 0.95)';
    g.beginPath();
    g.roundRect(-15, -76, 31, 11, 4);
    g.fill();
    g.fillStyle = 'rgba(255, 240, 150, 0.95)';
    g.fillRect(-15, -72, 31, 2.4);
    // 奥の指（人さし指・薬指・小指）：軽く開いて、上へ逃がす。ほどくと、ひらひら
    const wave = (i) => (loose ? Math.sin(this.t * 15 - i * 1.1) * 5 * loose : 0);
    finger([[-12, -40], [-23 + wave(0), -22], [-27 + wave(0) * 1.4, -4]], 9, SKIN.shade);
    finger([[9, -41], [20 + wave(1), -24], [25 + wave(1) * 1.4, -8]], 8.6, SKIN.shade);
    finger([[14, -44], [29 + wave(2), -34], [37 + wave(2) * 1.4, -24]], 7.6, SKIN.shade);
    // 手の甲
    const palm = g.createRadialGradient(-5, -52, 2, 0, -46, 24);
    palm.addColorStop(0, SKIN.light);
    palm.addColorStop(0.65, SKIN.mid);
    palm.addColorStop(1, SKIN.shade);
    g.fillStyle = palm;
    g.strokeStyle = SKIN.line;
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(0, -46, 18, 16, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // 中指（弾く指）：引きしぼると、指先が手のひらへ巻きこまれて、親指に押さえられる。弾くと、まっすぐのびて、先が当たる
    const c = clamp01(deep - loose * 0.6);
    const knuckle = [lerp(-1, 4, c), lerp(-18, -22, c)];
    const tip = [lerp(0, -10, c) , lerp(0 + kick, -30, c)];
    finger([[-1, -36], knuckle, tip], 10.4);
    // つめ
    g.fillStyle = rgba(PINK.soft, 0.95);
    g.beginPath();
    g.ellipse(tip[0], tip[1] - 1.5 + 3 * c, 3.2, 3.8, 0, 0, Math.PI * 2);
    g.fill();
    // 親指：引きしぼっているあいだ、中指の先を押さえる（輪になる）。弾くと、はなれる
    const th = [lerp(-20, -14, c), lerp(-18, -29, c)];
    finger([[-15, -44], [lerp(-24, -21, c), -34], th], 9.6);
    // 引きしぼりの、ぎりぎり（小さなふるえの線）
    if (c > 0.6 && !loose) {
      g.strokeStyle = rgba('#ffffff', 0.75 * (c - 0.6) / 0.4);
      g.lineWidth = 1.2;
      const j = Math.sin(this.t * 40) * 1.2;
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(-12 + s * 13 + j, -33);
        g.lineTo(-12 + s * 18 + j, -29 + s * 2);
        g.stroke();
      }
    }
    g.restore();
  }
}
