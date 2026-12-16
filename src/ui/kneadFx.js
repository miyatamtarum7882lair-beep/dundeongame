// File: src/ui/kneadFx.js
// もみほぐし（2026-12-15。battle/combatKnead.js）の見た目：左下のレベルの宝石と勇者のウェブを、上から両手でもみもみする。
//   ・指が、ふちから円の中へ沈みこむ（押すたびに、指先が桃色ににじむ）。左右の手は、少しずらして交互に
//   ・押されると、円がむにゅっとつぶれる（squash。main.js がレベルの宝石とウェブの窓に掛ける）
//   ・押しきるたびに、小さなハートがしぼり出され、宝石・ウェブから濃さの管へ、雫が送られる（onPress）
//   ・管の上に「ほぐされ中 ×N（あと M）」の札
//   画像（public/assets/fx/knead_hand.png：指を下に向けた右手。左手は鏡写し）があれば、それで描く。無ければコードの手
//   点滅・画面の揺れはしない（ゆっくりした、規則正しい揉み）
//   2026-12-15：足でする子（東洋の町のチャイナメイド。data/kneadLines.js の foot）は、手の代わりに黒いパンストの足の裏で、ふみふみ踏む（drawFoot）。
//     足の指が丸まって、玉をつまむ。小さくされているときは、足の裏がとても大きく見える（small）
//   2026-12-16：手つきが 2 つ。squeeze（両側から、ぎゅーっ）：左右の手が円をまんなかへ同時にはさみ、しばらく締めつけて（ため）、ぱっとゆるめる。
//     円は横からつぶれて縦にのび、上からハートがしぼり出される。rub（もみもみ）：これまでの、左右交互のもみもみ。言葉はピンクのオノマトペ（ui/onoma.js）
import { fxImg, drawFxBox } from './fxImages.js';
import { drawOnoma } from './onoma.js';

for (const n of ['knead_hand', 'knead_mark_01', 'knead_mark_02', 'knead_mark_03']) fxImg(n);   // 先に読みこむ

const SKIN_HI = '#fff3ec';
const SKIN = '#ffdccd';
const SKIN_MID = '#f8c3b4';
const LACE = '#ffe3f0';
const NAIL = '#ff6fa8';
const RATE = 5.2;        // 揉む速さ（ラジアン／秒）

export class KneadFx {
  /** @param {{ onPress?: (which: 'level'|'web') => void, font?: string }} o */
  constructor({ onPress = () => {}, font = 'sans-serif' } = {}) {
    this.onPress = onPress;
    this.font = font;
    this.k = 0;          // 出ている度合い 0〜1
    this.t = 0;
    this.kick = 0;       // かかった瞬間の、強いひと揉み
    this.color = '#ff8fc8';
    this.stacks = 1;
    this.hearts = [];    // しぼり出されたハート { x, y, vx, vy, t, life, s }
    this.words = [];     // 「もみっ♡」{ which, side, t, text }
    this.peak = {};      // 押しきりを数える（hand ごと）
    this.marks = [];     // 指のあと { which, a, t, life }（揉み終わってもしばらく残る）
  }

  /** 指のあとが残っている（揉み終わったあとも、描きつづける） */
  hasMarks() {
    return this.marks.length > 0;
  }

  clearMarks() {
    this.marks = [];
  }

  active() {
    return this.k > 0.01;
  }

  /** もみほぐされた（重ねるたびにも） */
  start({ stacks = 1, color = null, kind = null, style = null } = {}) {
    this.stacks = stacks;
    this.style = kind === 'foot' || style === 'foot' ? 'foot' : style === 'squeeze' ? 'squeeze' : 'hand';
    if (color) this.color = color;
    this.kick = 1;
  }

  /** ターンの終わりの、ひと揉み */
  tick() {
    this.kick = Math.max(this.kick, 0.6);
  }

  update(dt, on) {
    this.k = Math.max(0, Math.min(1, this.k + (on ? 2.5 : -1.6) * dt));
    for (const m of this.marks) m.t += dt;
    this.marks = this.marks.filter((m) => m.t < m.life);
    if (!this.active()) { this.hearts = []; this.words = []; return; }
    this.t += dt * (1 + 0.25 * (this.stacks - 1) + 0.5 * this.kick);
    this.kick = Math.max(0, this.kick - dt * 0.7);
    for (const h of this.hearts) { h.t += dt; h.x += h.vx * dt; h.y += h.vy * dt; h.vy += 30 * dt; }
    this.hearts = this.hearts.filter((h) => h.t < h.life);
    for (const w of this.words) w.t += dt;
    this.words = this.words.filter((w) => w.t < 1.25);
  }

  /** 揉む周期の位置 0〜1（1 = いちばん深く押しこんだ） */
  phase(which, i) {
    if (this.style === 'squeeze') {
      // 左右いっしょに：ぎゅーっと締めて（0〜0.32）、ため（〜0.68）、ゆるめる（〜1）
      const u = (((this.t * RATE * 0.5 + (which === 'web' ? 1.6 : 0)) / (Math.PI * 2)) % 1 + 1) % 1;
      const v = u < 0.32 ? u / 0.32 : u < 0.68 ? 1 : 1 - (u - 0.68) / 0.32;
      return Math.min(1, v + (u >= 0.32 && u < 0.68 ? 0.02 * Math.sin(u * 60 + i) : 0));
    }
    const ph = (which === 'web' ? 1.3 : 0) + i * Math.PI * 0.85;
    return 0.5 + 0.5 * Math.sin(this.t * RATE + ph);
  }

  /** 手の押しこみ 0〜1（which：level / web、i：0 = 左の手・1 = 右の手） */
  press(which, i) {
    const s = this.phase(which, i);
    return Math.min(1, s * s * (3 - 2 * s) * ((this.style === 'squeeze' ? 0.9 : 0.75) + 0.25 * this.kick + 0.1 * (this.stacks - 1)));
  }

  /** 円のつぶれ（上から押されて、横へむにゅっ） */
  squash(which) {
    if (!this.active()) return { sx: 1, sy: 1 };
    const p = (this.press(which, 0) + this.press(which, 1)) / 2 * this.k;
    if (this.style === 'squeeze') return { sx: 1 - 0.13 * p, sy: 1 + 0.09 * p };   // 横からはさまれて、縦へむにゅっ
    return { sx: 1 + 0.05 * p, sy: 1 - 0.065 * p };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ circles: { which: 'level'|'web', x: number, y: number, r: number, angles: number[] }[], label?: { x: number, y: number, turns: number } }} o
   */
  draw(g, { circles, label = null }) {
    if (this.style === 'squeeze') circles = circles.map((c) => ({ ...c, angles: [Math.PI, 0] }));   // 両側から
    if (this.marks.length) this.drawMarks(g, circles);
    if (!this.active()) return;
    g.save();
    g.globalAlpha *= this.k;
    for (const c of circles) {
      // 押されているところの、桃色のにじみ（円の上半分）
      const pAvg = (this.press(c.which, 0) + this.press(c.which, 1)) / 2;
      const gl = g.createRadialGradient(c.x, c.y - c.r * 0.35, c.r * 0.1, c.x, c.y - c.r * 0.2, c.r * 1.05);
      gl.addColorStop(0, `rgba(255, 120, 185, ${0.1 + 0.22 * pAvg})`);
      gl.addColorStop(1, 'rgba(255, 120, 185, 0)');
      g.fillStyle = gl;
      g.beginPath();
      g.arc(c.x, c.y, c.r * 1.05, 0, Math.PI * 2);
      g.fill();
      c.angles.forEach((a, i) => {
        const p = this.press(c.which, i);
        // 押しきった：ハートがしぼり出され、管へ雫が送られる
        const key = `${c.which}${i}`;
        const ph = this.phase(c.which, i);
        if (ph > 0.93 && !this.peak[key]) {   // 押しきった（強さに関係なく、ひと揉みごと）
          this.peak[key] = true;
          const tip = { x: c.x + Math.cos(a) * c.r * 0.55, y: c.y + Math.sin(a) * c.r * 0.55 };
          if (this.style === 'squeeze') {
            // まんなかに寄せられて、上からハートがしぼり出される
            if (i === 0) {
              for (let n = 0; n < 5 + 2 * this.stacks; n++) this.hearts.push({ x: c.x + (Math.random() - 0.5) * c.r * 0.4, y: c.y - c.r * 0.9, vx: (Math.random() - 0.5) * 70, vy: -70 - Math.random() * 60, t: 0, life: 1 + Math.random() * 0.5, s: 3.5 + Math.random() * 3.5 });
              this.words.push({ x: c.x + (Math.random() - 0.5) * 16, y: c.y - c.r - 22, t: 0, size: 24, text: pick(['ぎゅ〜っ♡', 'むぎゅううっ♡', 'ぎゅむっ♡', 'ぎゅうう……♡']) });
            }
          } else {
            for (let n = 0; n < 2 + this.stacks; n++) this.hearts.push({ x: tip.x, y: tip.y, vx: (Math.random() - 0.5) * 50, vy: -40 - Math.random() * 40, t: 0, life: 0.9 + Math.random() * 0.4, s: 3 + Math.random() * 3 });
            if (Math.random() < 0.6 && !this.words.some((w) => w.which === c.which && w.t < 0.7)) this.words.push({ which: c.which, x: c.x + Math.cos(a) * (c.r + 34), y: c.y + Math.sin(a) * (c.r + 30), t: 0, size: 19, text: this.style === 'foot' ? pick(['ふみっ♡', 'きゅっ♡', 'ぐにっ♡']) : pick(['もみっ♡', 'むにゅ♡', 'もみもみ♡', 'こりっ♡']) });
          }
          if (i === 0) this.onPress(c.which);
        } else if (ph < 0.6) this.peak[key] = false;
        // 指のあと：強さに関係なく、押しこむたびに（ひと揉みごとに、新しいあとへ入れかわる）
        if (ph > 0.97 && !this.peak[`m${key}`]) { this.peak[`m${key}`] = true; this.addMark(c.which, a); }
        else if (ph < 0.5) this.peak[`m${key}`] = false;
        this.drawHand(g, c, a, p, i === 0 ? -1 : 1);
      });
    }
    // しぼり出されたハート
    for (const h of this.hearts) {
      g.save();
      g.globalAlpha *= Math.max(0, 1 - h.t / h.life);
      g.fillStyle = h.t < 0.25 ? '#fff0f7' : this.color;
      heart(g, h.x, h.y, h.s);
      g.restore();
    }
    // 「もみっ♡」「ぎゅ〜っ♡」：ピンクのオノマトペ（ぽんと出て、ゆっくり上へ）
    for (const w of this.words) {
      const pop = w.t < 0.14 ? 0.6 + 0.55 * (w.t / 0.14) : w.t < 0.26 ? 1.15 - 0.15 * ((w.t - 0.14) / 0.12) : 1;
      drawOnoma(g, w.text, w.x, w.y - w.t * 16, { size: w.size ?? 19, scale: pop, alpha: Math.max(0, Math.min(1, (1.25 - w.t) / 0.4)) });
    }
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // 札：ほぐされ中 ×N（あと M）
    if (label) {
      const text = `${{ foot: 'ふみふみ中', squeeze: 'ぎゅーっ中' }[this.style] ?? 'もみもみ中'}${this.stacks > 1 ? ` ×${this.stacks}` : ''}（あと ${label.turns}）`;
      g.font = `bold 11px ${this.font}`;
      const w = g.measureText(text).width + 16;
      const lx = label.left != null ? label.left + w / 2 : label.x;   // left：左のふちで合わせる（管の右）
      g.fillStyle = 'rgba(40, 8, 30, 0.88)';
      g.beginPath();
      g.roundRect(lx - w / 2, label.y - 9, w, 18, 9);
      g.fill();
      g.strokeStyle = this.color;
      g.lineWidth = 1.2;
      g.stroke();
      g.fillStyle = '#ffe4f2';
      g.fillText(text, lx, label.y + 1);
    }
    g.restore();
  }

  addMark(which, a) {
    const mine = this.marks.filter((m) => m.which === which);
    if (mine.length >= 4) this.marks.splice(this.marks.indexOf(mine[0]), 1);
    this.marks.push({ which, a: a + (Math.random() - 0.5) * 0.25, t: 0, life: 7 + Math.random() * 2, n: 1 + Math.floor(Math.random() * 3) });
  }

  /** 指のあと：押しこまれたところに、桃色の指の形が残って、ゆっくり引いていく */
  drawMarks(g, circles) {
    for (const m of this.marks) {
      const c = circles.find((cc) => cc.which === m.which);
      if (!c) continue;
      const fade = Math.min(1, m.t / 0.25) * Math.min(1, (m.life - m.t) / 2.5);
      if (fade <= 0) continue;
      const d = c.r * 0.5;
      g.save();
      g.globalAlpha *= 0.75 * fade;
      g.translate(c.x + Math.cos(m.a) * d, c.y + Math.sin(m.a) * d);
      g.rotate(m.a - Math.PI / 2);   // 画像のふくらみ（上）が、円の中心を向く
      const im = fxImg(`knead_mark_0${m.n}`);
      if (im) {
        drawFxBox(g, im, 0, 0, c.r * 0.42, 0.5, 0.5);
      } else {
        g.fillStyle = 'rgba(255, 105, 170, 0.55)';
        for (let i = 0; i < 4; i++) {
          const u = (i - 1.5) / 1.5;
          g.beginPath();
          g.ellipse(u * c.r * 0.22, -(1 - u * u) * c.r * 0.08, c.r * 0.06, c.r * 0.085, u * 0.3, 0, Math.PI * 2);
          g.fill();
        }
      }
      g.restore();
    }
  }

  /** 手：ふちの点（角度 a）から、指を円の中へ。side：-1 = 左手・1 = 右手 */
  drawHand(g, c, a, p, side) {
    if (this.style === 'foot') { this.drawFoot(g, c, a, p, side); return; }
    const s = c.r / 42;
    const rim = { x: c.x + Math.cos(a) * c.r, y: c.y + Math.sin(a) * c.r };
    g.save();
    g.translate(rim.x, rim.y);
    g.rotate(a + Math.PI / 2);   // 手の +y が、円の中心を向く
    const im = fxImg('knead_hand');
    if (im) {
      g.scale(side < 0 ? -1 : 1, 1 - 0.12 * p);   // 画像は右手。左手は鏡写し
      drawFxBox(g, im, 0, 6 * s + (this.style === 'squeeze' ? 14 : 8) * s * p, 50 * s, 0.5, 0.78);
      g.restore();
      return;
    }
    g.scale(side < 0 ? -1 : 1, 1);
    const dig = (this.style === 'squeeze' ? 11 : 6) * s * p;        // 指が沈む（ぎゅーっは深く）
    // 手首と、袖口のフリル（円の外）
    g.fillStyle = SKIN_MID;
    g.beginPath();
    g.roundRect(-9 * s, -40 * s + dig * 0.4, 18 * s, 18 * s, 6 * s);
    g.fill();
    g.fillStyle = LACE;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.arc(-10 * s + i * 5 * s, -30 * s + dig * 0.4, 3.2 * s, 0, Math.PI * 2);
      g.fill();
    }
    // 手の甲
    const py = -14 * s + dig * 0.6;
    const gr = g.createLinearGradient(0, py - 12 * s, 0, py + 12 * s);
    gr.addColorStop(0, SKIN_MID);
    gr.addColorStop(0.5, SKIN);
    gr.addColorStop(1, SKIN_HI);
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(0, py, 15 * s * (1 + 0.06 * p), 12 * s * (1 - 0.06 * p), 0, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(200, 110, 110, 0.45)';
    g.lineWidth = 1;
    g.stroke();
    // 親指（外側から、ふちに沿って）
    g.save();
    g.translate(12 * s, py + 4 * s);
    g.rotate(0.9 - 0.25 * p);
    g.fillStyle = SKIN;
    g.beginPath();
    g.roundRect(0, -4 * s, 15 * s, 8 * s, 4 * s);
    g.fill();
    g.stroke();
    g.fillStyle = NAIL;
    g.beginPath();
    g.ellipse(12.5 * s, 0, 2.4 * s, 2.8 * s, 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // 4 本の指：円の中へ沈みこみ、押すほど曲がって、指先がつぶれる
    for (let i = 0; i < 4; i++) {
      const fx = (-10.5 + i * 7) * s;
      const len = (25 - Math.abs(i - 1.4) * 2.6) * s;   // 中指がいちばん長い
      const curl = 0.35 * p * (i % 2 ? 1 : 0.8);
      const fy0 = py + 6 * s;
      g.save();
      g.translate(fx, fy0);
      g.rotate((i - 1.5) * 0.08);
      const fg = g.createLinearGradient(-4 * s, 0, 4 * s, 0);
      fg.addColorStop(0, SKIN_MID);
      fg.addColorStop(0.5, SKIN_HI);
      fg.addColorStop(1, SKIN);
      g.fillStyle = fg;
      // 根もと側
      const l1 = len * 0.55;
      g.beginPath();
      g.roundRect(-3.6 * s, 0, 7.2 * s, l1 + 2 * s, 3.6 * s);
      g.fill();
      g.strokeStyle = 'rgba(200, 110, 110, 0.4)';
      g.lineWidth = 0.8;
      g.stroke();
      // 先の側：押すほど曲がる
      g.translate(0, l1);
      g.rotate(curl);
      const l2 = len * 0.45 * (1 - 0.15 * p);
      g.fillStyle = fg;
      g.beginPath();
      g.roundRect(-3.4 * s, 0, 6.8 * s, l2, 3.4 * s);
      g.fill();
      g.stroke();
      // 指先のにじみ（沈んだところが桃色に）
      if (p > 0.2) {
        const tg = g.createRadialGradient(0, l2, 0.5, 0, l2, 7 * s);
        tg.addColorStop(0, `rgba(255, 90, 160, ${0.45 * p})`);
        tg.addColorStop(1, 'rgba(255, 90, 160, 0)');
        g.fillStyle = tg;
        g.beginPath();
        g.arc(0, l2, 7 * s, 0, Math.PI * 2);
        g.fill();
      }
      // ネイル
      g.fillStyle = NAIL;
      g.beginPath();
      g.ellipse(0, l2 - 2.6 * s, 2.5 * s, 2.7 * s, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255, 255, 255, 0.7)';
      g.beginPath();
      g.arc(-0.8 * s, l2 - 3.4 * s, 0.8 * s, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.restore();
  }
}

/** 足の裏（黒いパンスト）：かかとは円の外、つま先が円の中へ。押すほど指が丸まって、玉をつまむ */
KneadFx.prototype.drawFoot = function drawFoot(g, c, a, p, side) {
  const s = (c.r / 42) * (this.small ? 1.45 : 1.1);
  const rim = { x: c.x + Math.cos(a) * c.r, y: c.y + Math.sin(a) * c.r };
  g.save();
  g.translate(rim.x, rim.y);
  g.rotate(a + Math.PI / 2);   // +y が円の中心を向く
  g.scale(side < 0 ? -1 : 1, 1);
  const dig = 7 * s * p;
  const y0 = -14 * s + dig;   // かかとは円の外、つま先は円の中
  // 足の裏（土踏まずのくびれ）。黒いパンストの透け
  const fg = g.createLinearGradient(-12 * s, 0, 12 * s, 0);
  fg.addColorStop(0, 'rgba(24, 16, 28, 0.95)');
  fg.addColorStop(0.5, 'rgba(70, 52, 78, 0.9)');
  fg.addColorStop(1, 'rgba(24, 16, 28, 0.95)');
  g.fillStyle = fg;
  g.beginPath();
  g.moveTo(0, y0 - 26 * s);
  g.bezierCurveTo(13 * s, y0 - 26 * s, 12 * s, y0 - 8 * s, 9 * s, y0 + 2 * s);
  g.bezierCurveTo(7 * s, y0 + 10 * s, 14 * s, y0 + 16 * s, 12 * s, y0 + 24 * s);
  g.lineTo(-12 * s, y0 + 24 * s);
  g.bezierCurveTo(-13 * s, y0 + 12 * s, -9 * s, y0 + 6 * s, -10 * s, y0 - 6 * s);
  g.bezierCurveTo(-12 * s, y0 - 20 * s, -9 * s, y0 - 26 * s, 0, y0 - 26 * s);
  g.fill();
  // かかとと、つま先の濃いところ（補強）
  g.fillStyle = 'rgba(10, 6, 14, 0.75)';
  g.beginPath();
  g.ellipse(0, y0 - 19 * s, 9 * s, 7 * s, 0, 0, Math.PI * 2);
  g.fill();
  g.beginPath();
  g.ellipse(0, y0 + 20 * s, 12 * s, 6 * s, 0, 0, Math.PI * 2);
  g.fill();
  // つや（パンストの光）
  g.strokeStyle = 'rgba(255, 220, 240, 0.35)';
  g.lineWidth = 1.2 * s;
  g.beginPath();
  g.moveTo(-5 * s, y0 - 18 * s);
  g.quadraticCurveTo(-7 * s, y0, -4 * s, y0 + 16 * s);
  g.stroke();
  // 足の指：押すほど丸まって、玉をつまむ
  const curl = 0.6 * p;
  for (let i = 0; i < 5; i++) {
    const tx = (-10 + i * 5) * s;
    const len = (8 - Math.abs(i - 1) * 1.2) * s;
    g.save();
    g.translate(tx, y0 + 24 * s);
    g.rotate((i - 2) * 0.12);
    g.fillStyle = 'rgba(20, 12, 24, 0.95)';
    g.beginPath();
    g.ellipse(0, len * 0.5 * (1 - curl * 0.5), 2.6 * s, len * 0.55 * (1 - curl * 0.35), 0, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
  // 踏まれた所の、桃色のにじみ
  if (p > 0.2) {
    const tg = g.createRadialGradient(0, y0 + 26 * s, 1, 0, y0 + 26 * s, 14 * s);
    tg.addColorStop(0, `rgba(255, 90, 160, ${0.4 * p})`);
    tg.addColorStop(1, 'rgba(255, 90, 160, 0)');
    g.fillStyle = tg;
    g.beginPath();
    g.arc(0, y0 + 26 * s, 14 * s, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
};

function pick(a) {
  return a[Math.floor(Math.random() * a.length)];
}

function heart(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s, y - s * 0.4, x - s * 0.5, y - s, x, y - s * 0.45);
  g.bezierCurveTo(x + s * 0.5, y - s, x + s, y - s * 0.4, x, y + s * 0.35);
  g.fill();
}
