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
//   2026-12-18：手は「卵を持つ」くらいの大きさに。オーブ 1 つに大きな手が 1 つ、外側の上から、手のひらで包んでにぎる（手のひらと手首はオーブの後ろ、
//     指はオーブの前に回りこむ。drawBack → オーブ → draw の順に描く）。もみもみ：指がきゅっと締まっては、ゆるむ（手首ごと、ころがすように揺れる）。
//     ぎゅーっ：ぐっと強くにぎりこんで、しばらく離さない。絵は public/assets/fx/knead_grip_back.png・knead_grip_front.png（・knead_grip_front_press.png：
//     指が沈みこんだ絵。あれば押しこみに合わせて重ねる）。無ければ squeeze_hand_back.png・squeeze_hand_front.png（ものをにぎった手）。依頼文は docs/fx/knead-and-extra-prompts.md
//   2026-12-18（2）：外側から揉みこむ。手首は真横の外（level は左・web は右）。左右の手が、交互に内へ押しこんで揉みしだく
//     （押すたびに、オーブが内へ寄ってつぶれ、手首ごと ころがすようにひねる。squash の dx）。ぎゅーっは、両側から同時に押しこんで、しばらく締めつける
import { fxImg, drawFxBox } from './fxImages.js';
import { drawOnoma } from './onoma.js';

for (const n of ['knead_foot', 'knead_hand', 'knead_mark_01', 'knead_mark_02', 'knead_mark_03', 'knead_grip_back', 'knead_grip_front', 'knead_grip_front_press', 'squeeze_hand_back', 'squeeze_hand_front']) fxImg(n);   // 先に読みこむ

// にぎる手の絵：画像の中で、にぎっている玉の真ん中と半径（この玉を、オーブに重ねる）。手首は画像の左
const GRIP_SETS = [
  { back: 'knead_grip_back', front: 'knead_grip_front', press: 'knead_grip_front_press', cx: 256, cy: 256, r: 150, dig: 0 },   // 依頼文どおりに描かれた絵（2026-12-18（3）：外から押し当てる手。指は手のひらへ寄せない）
  { back: 'squeeze_hand_back', front: 'squeeze_hand_front', press: null, cx: 330, cy: 280, r: 112 }
];
/** 使えるにぎる手の絵（無ければ null） */
function gripSet() {
  for (const G of GRIP_SETS) {
    const back = fxImg(G.back);
    const front = fxImg(G.front);
    if (back && front) return { ...G, back, front, press: G.press ? fxImg(G.press) : null };
  }
  return null;
}
const GRIP_SIZE = 1.02;   // 画像の玉の半径 → オーブの半径の何倍（指が、ふちに少し沈む）
/** 手首が来る向き（level：左上・web：右上の、鏡写し） */
const GRIP_ROT = 0.14;   // 2026-12-18（2）：ほぼ真横（外側から）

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
    const ph = (which === 'web' ? Math.PI : 0) + i * Math.PI * 0.85;   // 左右は交互（2026-12-18（2））
    return 0.5 + 0.5 * Math.sin(this.t * RATE + ph);
  }

  /** 手の押しこみ 0〜1（which：level / web、i：0 = 左の手・1 = 右の手） */
  press(which, i) {
    const s = this.phase(which, i);
    return Math.min(1, s * s * (3 - 2 * s) * ((this.style === 'squeeze' ? 0.9 : 0.75) + 0.25 * this.kick + 0.1 * (this.stacks - 1)));
  }

  /** 円のつぶれ（上から押されて、横へむにゅっ） */
  squash(which) {
    if (!this.active()) return { sx: 1, sy: 1, dx: 0 };
    if (this.style === 'foot') {
      const p = (this.press(which, 0) + this.press(which, 1)) / 2 * this.k;
      return { sx: 1 + 0.05 * p, sy: 1 - 0.065 * p, dx: 0 };
    }
    // 2026-12-18：大きな手ににぎりこまれて、指のあいだから、むにゅっとはみ出す。（2）外から押しこまれて、内へ寄る（dx）
    const p = this.press(which, 0) * this.k;
    const dir = which === 'web' ? -1 : 1;
    if (this.style === 'squeeze') return { sx: 1 - 0.2 * p, sy: 1 + 0.14 * p, dx: dir * 10 * p };
    return { sx: 1 - 0.13 * p, sy: 1 + 0.09 * p, dx: dir * 7 * p };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ circles: { which: 'level'|'web', x: number, y: number, r: number, angles: number[] }[], label?: { x: number, y: number, turns: number } }} o
   */
  draw(g, { circles, label = null }) {
    if (this.style !== 'foot') circles = circles.map((c) => ({ ...c, angles: [c.which === 'web' ? Math.PI + 0.3 : -0.3] }));   // 2026-12-18：大きな手が 1 つ（外側から。指が食いこむのは内がわ）
    if (this.marks.length) this.drawMarks(g, circles);
    if (!this.active()) return;
    g.save();
    g.globalAlpha *= this.k;
    for (const c of circles) {
      // 押されているところの、桃色のにじみ（円の上半分）
      const pAvg = this.style === 'foot' ? (this.press(c.which, 0) + this.press(c.which, 1)) / 2 : this.press(c.which, 0);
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
            const wa = this.style === 'foot' ? a : c.which === 'web' ? -Math.PI / 2 + 0.85 : -Math.PI / 2 - 0.85;   // 言葉は外がわの上
            if (Math.random() < 0.6 && !this.words.some((w) => w.which === c.which && w.t < 0.7)) this.words.push({ which: c.which, x: c.x + Math.cos(wa) * (c.r + 34), y: c.y + Math.sin(wa) * (c.r + 30), t: 0, size: 19, text: this.style === 'foot' ? pick(['ふみっ♡', 'きゅっ♡', 'ぐにっ♡']) : pick(['もみっ♡', 'むにゅ♡', 'もみもみ♡', 'こりっ♡']) });
          }
          if (i === 0) this.onPress(c.which);
        } else if (ph < 0.6) this.peak[key] = false;
        // 指のあと：強さに関係なく、押しこむたびに（ひと揉みごとに、新しいあとへ入れかわる）
        if (ph > 0.97 && !this.peak[`m${key}`]) { this.peak[`m${key}`] = true; this.addMark(c.which, a); }
        else if (ph < 0.5) this.peak[`m${key}`] = false;
        if (this.style === 'foot') this.drawHand(g, c, a, p, i === 0 ? -1 : 1);
        else this.drawGrip(g, c, p, 'front');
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

  /**
   * 2026-12-18：にぎる手の、オーブより後ろ（手のひら・手首）。オーブを描く前に呼ぶ（main.js：レベルの宝石の前・勇者のウェブの窓の前）
   * @param {{ which: 'level'|'web', x: number, y: number, r: number }} c
   */
  drawBack(g, c) {
    if (!this.active() || this.style === 'foot' || !c) return;
    g.save();
    g.globalAlpha *= this.k;
    this.drawGrip(g, c, this.press(c.which, 0), 'back');
    g.restore();
  }

  /**
   * にぎる手（layer：back = 手のひら・手首／front = 指）。手首は外側の上（level は左上・web は右上の鏡写し）。
   *   もみもみ：指がきゅっと締まっては、ゆるむ。手首ごと、ころがすように揺れる／ぎゅーっ：ぐっとにぎりこんで、しばらく離さない
   */
  drawGrip(g, c, p, layer) {
    const G = gripSet();
    const web = c.which === 'web';
    const sq = this.style === 'squeeze';
    const roll = sq ? 0.03 * Math.sin(this.t * 9) * p : 0.14 * Math.sin(this.t * RATE + (web ? Math.PI : 0) - 0.6);   // 手首ごと、ころがすようにひねる（揉みしだく）
    const tight = 1 - (sq ? 0.08 : 0.06) * p;   // にぎりこむと、手がひとまわり締まる
    const dir = web ? -1 : 1;   // 内がわの向き
    const push = dir * (c.r / 68) * (-0.12 * 68 + (sq ? 16 : 13) * p);   // ふだんは外に寄って、押すと内へ（オーブも squash の dx で寄る）
    if (!G) {   // 絵が無いとき：コードの手を、大きく 1 つ
      if (layer === 'front') this.drawHand(g, { ...c, r: c.r * 2.1 }, web ? -Math.PI / 2 + 0.75 : -Math.PI / 2 - 0.75, p, web ? 1 : -1);
      return;
    }
    const k = (c.r * GRIP_SIZE * tight) / G.r;
    g.save();
    g.translate(c.x + push, c.y);
    g.rotate((web ? -1 : 1) * (GRIP_ROT + roll));
    g.scale(web ? -k : k, k);
    if (layer === 'back') {
      g.drawImage(G.back.im, -G.cx, -G.cy, G.back.w, G.back.h);
    } else {
      // 指：締まるほど、手のひらの側へ寄って（オーブに沈む）、わずかに巻きこむ
      const dig = (sq ? 22 : 14) * p * (G.dig ?? 1);
      g.translate(-dig, 0);
      g.rotate(-0.04 * p);
      // 指が沈みこんだ絵（あれば）と、入れかえる（重ねると指が二重に見えたので、2026-12-18（2）から入れかえ）
      const pp = G.press ? Math.max(0, Math.min(1, (p - 0.5) / 0.08)) : 0;   // 2026-12-18（3）：ほぼ 2 コマで切りかえる（半分ずつ重なると、指がぼやけて二重に見えた）
      const a0 = g.globalAlpha;
      if (pp < 1) { g.globalAlpha = a0 * (1 - pp); g.drawImage(G.front.im, -G.cx, -G.cy, G.front.w, G.front.h); }
      if (pp > 0) { g.globalAlpha = a0 * pp; g.drawImage(G.press.im, -G.cx, -G.cy, G.press.w, G.press.h); }
      g.globalAlpha = a0;
      // 指のすきまから、桃色ににじむ（押しこんだときだけ）
      if (p > 0.25) {
        g.globalAlpha = Math.min(1, g.globalAlpha) * (p - 0.25) * 0.9;
        g.globalCompositeOperation = 'source-atop';
        const gl = g.createRadialGradient(-G.r * 0.3, 0, 4, -G.r * 0.3, 0, G.r * 0.9);
        gl.addColorStop(0, 'rgba(255, 120, 180, 0.35)');
        gl.addColorStop(1, 'rgba(255, 120, 180, 0)');
        g.fillStyle = gl;
        g.fillRect(-G.r * 1.4, -G.r * 1.4, G.r * 2.8, G.r * 2.8);
      }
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
  const im = fxImg('knead_foot');   // 足の裏の絵（2026-12-18（2）。つま先が画像の下。依頼文は docs/fx/knead-and-extra-prompts.md の 4-6）
  if (im) {
    g.scale(1 + 0.05 * p, 1 - 0.08 * p);   // 踏みこむと、足の裏がむにっと広がる
    drawFxBox(g, im, 0, y0 + 26 * s, 56 * s, 0.5, 1);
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
    return;
  }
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
