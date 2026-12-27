// File: src/ui/toePickFx.js
// 足指の新体操部（2026-12-18。battle/girls/academy/toeGymnast.js）の HUD の演出：
//   ウェブのオーブの上から、白いタイツの足（足の裏・指がひとつずつ動く）がのびてきて、親指と人さし指で、ノードをひとつ、きゅっとつまむ。
//   ターンごとに、足が上がって、ノードは、とろっと糸を引きながらオーブから引っぱり出される。抜けきると、ぷちゅっ、と糸が切れて、足が持っていく。
//   離れると、ノードは、ぷるんとオーブへ戻る。誘いを断ると、足の指をひらひら。
//   足は、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：足は、遠近で小さめ（長さ 130 ほど・親指 2cm）
import { PINK, NODE_BLUE, Bits, easeOut, pill, rgba, wobble } from './academyParts.js';
import { fxImg, fxPreload, drawFxMorph } from './fxImages.js';
import { clamp01, lerp } from '../core/util.js';

fxPreload('toe_pick_open', 'toe_pick_pinch');   // 届いた絵（2026-12-20（2）。512×768。親指と人さし指のあいだ（つまむ所）は、(205, 655)）。先に読みこむ

const TIGHTS = { light: '#ffffff', mid: '#f6eef4', shade: '#e2cfdc', line: 'rgba(190, 150, 176, 0.7)' };
// 指（親指 → 小指）：足のまん中からの横の位置・長さ・太さ
const TOES = [
  { x: -19, len: 22, w: 15 },
  { x: -5, len: 21, w: 11 },
  { x: 6, len: 19, w: 10 },
  { x: 15, len: 16, w: 9 },
  { x: 23, len: 13, w: 8 }
];
const LIFT = 34;   // 引っぱり出すあいだに、足が上がる量

export class ToePickFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;
    this.t = 0;
    this.color = '#ff8fc8';
    this.taken = 0;
    this.max = 3;
    this.pull = 0;         // 目ざす引っぱり 0〜1
    this.shown = 0;        // 見えている引っぱり
    this.node = false;     // ノードを、つまんでいるか
    this.pinchT = 0;       // つまんだ瞬間（1 → 0）
    this.pluck = null;     // { t }：抜けた
    this.snap = null;      // { t, from }：戻っていくノード
    this.wave = 0;         // ひらひら（1 → 0）
    this.bits = new Bits();
    this.at = null;
  }

  active() {
    return this.k > 0.01 || Boolean(this.pluck) || Boolean(this.snap) || this.wave > 0.01 || this.bits.length > 0;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: toePick。phase：pinch・pull・pluck・snap・wave・off） */
  event({ phase, color = null, taken = null, max = null, k = 0 }) {
    if (color) this.color = color;
    if (taken != null) this.taken = taken;
    if (max != null) this.max = max;
    if (phase === 'pinch') { this.on = true; this.node = true; this.pull = 0; this.pinchT = 1; this.pluck = null; this.snap = null; }
    else if (phase === 'pull') this.pull = clamp01(k);
    else if (phase === 'pluck') { this.pull = 1; this.pluck = { t: 0 }; this.burst(); }
    else if (phase === 'snap') { if (this.node) this.snap = { t: 0, from: this.shown }; this.node = false; this.pull = 0; }
    else if (phase === 'wave') this.wave = 1;
    else if (phase === 'off') { this.on = false; this.node = false; this.pull = 0; }
  }

  burst() {
    const p = this.nodeAt;
    if (!p) return;
    for (let i = 0; i < 10; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 40 + Math.random() * 80;
      this.bits.add({ kind: i % 3 ? 'heart' : 'drop', x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, g: 160, life: 0.8 + Math.random() * 0.3, size: 2.6 + Math.random() * 2, color: i % 2 ? '#bfefff' : PINK.soft });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    const show = this.on || this.wave > 0;
    this.k = clamp01(this.k + (show ? 3.5 : -3) * dt);
    this.shown += (this.pull - this.shown) * Math.min(1, dt * 3.2);
    this.pinchT = Math.max(0, this.pinchT - dt * 2.5);
    this.wave = Math.max(0, this.wave - dt * 1.1);
    if (this.pluck) {
      this.pluck.t += dt;
      if (this.pluck.t > 0.25) this.node = false;   // 足が持っていった
      if (this.pluck.t > 0.9) { this.pluck = null; this.pull = 0; }
    }
    if (this.snap && (this.snap.t += dt) > 0.6) this.snap = null;
    this.bits.update(dt);
  }

  /** ウェブのオーブ：引っぱられて、少し上へのびる。抜けた・戻った瞬間に、ぷるん */
  squash(which) {
    if (which !== 'web') return { sx: 1, sy: 1, dx: 0, dy: 0 };
    const st = this.node ? this.shown * this.k : 0;
    const b = this.pluck ? wobble(this.pluck.t / 0.9, 4) * 0.05 : this.snap ? wobble(this.snap.t / 0.6, 4) * 0.04 : 0;
    return { sx: 1 - 0.03 * st + b, sy: 1 + 0.045 * st - b, dx: 0, dy: -1.5 * st };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ web: { x: number, y: number, r: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { web, labelLeft = null, labelY = null }) {
    if (!web) return;
    this.at = web;
    // ノードがオーブの中にあった場所（つまむ所）と、いまの場所
    const home = { x: web.x - 3, y: web.y - web.r * 0.28 };
    const lift = this.shown * LIFT + (this.pluck ? easeOut(this.pluck.t / 0.5) * 46 : 0);
    const enter = (1 - easeOut(this.k)) * 90;           // 出てくる・引っこむ（上へ）
    const toeTip = { x: home.x, y: home.y - lift - enter };
    this.nodeAt = toeTip;
    // 糸（つままれたノードから、オーブの中へ。とろっと、たるむ）
    if (this.node && this.k > 0.3 && lift > 1.5 && !(this.pluck && this.pluck.t > 0.12)) this.drawThread(g, home, toeTip, 1);
    // 抜けた瞬間：切れた糸が、オーブへ縮んで戻る
    if (this.pluck && this.pluck.t <= 0.4) {
      const u = this.pluck.t / 0.4;
      this.drawThread(g, home, { x: home.x, y: lerp(home.y - LIFT, home.y, easeOut(u)) }, 1 - u);
    }
    // 戻っていくノード（ぷるん）
    if (this.snap) {
      const u = this.snap.t / 0.6;
      const y = home.y - this.snap.from * LIFT * Math.max(0, wobble(u, 2.5));
      this.drawNode(g, home.x, y, 1 - 0.3 * u, clamp01(1 - (u - 0.6) / 0.4));
    }
    if (this.k > 0.01) this.drawFoot(g, toeTip);
    // つままれたノード（指のあいだ）
    if (this.node && this.k > 0.3) this.drawNode(g, toeTip.x, toeTip.y + 2, 1 + 0.25 * this.pinchT, this.k);
    this.bits.draw(g);
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `足指つまみ ${this.taken}/${this.max}`, color: this.color, font: this.font });
  }

  drawNode(g, x, y, s, a) {
    g.save();
    g.globalAlpha *= clamp01(a);
    g.shadowColor = NODE_BLUE;
    g.shadowBlur = 10;
    g.fillStyle = NODE_BLUE;
    g.beginPath();
    g.arc(x, y, 5 * s, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(x - 1.4 * s, y - 1.6 * s, 1.7 * s, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /** とろっとした糸：上（ノード）が細く、下（オーブ）へ太る。途中に、たれる玉 */
  drawThread(g, home, tip, a) {
    const sag = Math.sin(this.t * 3) * 3;
    const mx = (home.x + tip.x) / 2 + sag;
    const my = (home.y + tip.y) / 2;
    g.save();
    g.globalAlpha *= clamp01(a);
    g.lineCap = 'round';
    for (const [w, col] of [[4.2, rgba(NODE_BLUE, 0.45)], [1.8, 'rgba(255, 255, 255, 0.9)']]) {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(tip.x, tip.y + 4);
      g.quadraticCurveTo(mx, my, home.x, home.y + 6);
      g.stroke();
    }
    // 根もと（オーブの面）が、引かれて盛り上がる
    g.fillStyle = rgba(NODE_BLUE, 0.5);
    g.beginPath();
    g.ellipse(home.x, home.y + 7, 7, 3.4, 0, 0, Math.PI * 2);
    g.fill();
    // たれる玉
    const bk = (this.t * 0.6) % 1;
    g.fillStyle = 'rgba(255, 255, 255, 0.9)';
    g.beginPath();
    g.arc(lerp(tip.x, home.x, bk) + sag * Math.sin(Math.PI * bk), lerp(tip.y + 4, home.y + 6, bk), 2.2, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /**
   * 白いタイツの足（足の裏が、こちらを向く。指が下・かかとが上。足首から先は、上へ薄く消える）。
   *   toeTip：親指と人さし指の先のあいだ（つまむ所）
   */
  drawFoot(g, toeTip) {
    const a = easeOut(this.k);
    const im = fxImg('toe_pick_open');
    if (im) {   // 届いた絵：つまむ所を、ノードに合わせる。ノードをつまんでいるあいだは、指を閉じた形（_pinch）
      const s = 0.23;
      g.save();
      g.globalAlpha *= a;
      g.translate(toeTip.x, toeTip.y + 2);
      g.rotate(0.06 + Math.sin(this.t * 1.7) * 0.02);
      g.shadowColor = rgba(this.color, 0.6);
      g.shadowBlur = 10;
      drawFxMorph(g, im, fxImg('toe_pick_pinch'), this.node ? 1 - 0.5 * this.pinchT : 0, (m) => g.drawImage(m.im, -205 * s, -655 * s, m.w * s, m.h * s));
      g.restore();
      return;
    }
    // 足のまん中（指のつけ根の線）：つまむ所の、上・少し右
    const fx = toeTip.x + 12;
    const fy = toeTip.y - 21;
    g.save();
    g.globalAlpha *= a;
    g.translate(fx, fy);
    g.rotate(0.1 + Math.sin(this.t * 1.7) * 0.02);
    // 足の裏（上へ薄く消える：足首・ふくらはぎは描かない）
    const sole = g.createLinearGradient(0, -128, 0, 6);
    sole.addColorStop(0, rgba(TIGHTS.mid, 0));
    sole.addColorStop(0.28, rgba(TIGHTS.mid, 1));
    sole.addColorStop(1, TIGHTS.light);
    g.fillStyle = sole;
    g.shadowColor = rgba(this.color, 0.6);
    g.shadowBlur = 10;
    g.beginPath();
    g.moveTo(-28, 0);
    g.bezierCurveTo(-34, -30, -22, -62, -20, -92);
    g.bezierCurveTo(-18, -112, -12, -126, 0, -128);
    g.bezierCurveTo(14, -126, 20, -112, 21, -92);
    g.bezierCurveTo(24, -60, 34, -28, 31, 0);
    g.quadraticCurveTo(2, 9, -28, 0);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    // 土ふまずのくぼみ・指のつけ根のふくらみ（タイツごしの、桃色の影。かかとは、薄く消える先なので描かない）
    g.fillStyle = rgba(PINK.soft, 0.3);
    g.beginPath();
    g.ellipse(-6, -50, 9, 24, 0.12, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = rgba(PINK.soft, 0.26);
    g.beginPath();
    g.ellipse(2, -12, 24, 10, 0, 0, Math.PI * 2);
    g.fill();
    // 指（親指と人さし指は、つまむ。ほかは、ひとつずつ、にぎにぎ）
    const pinch = this.node ? 1 : 0.25 + 0.2 * Math.sin(this.t * 4);
    for (let i = TOES.length - 1; i >= 0; i--) {
      const T = TOES[i];
      const wig = this.wave > 0 ? Math.sin(this.t * 16 - i * 0.9) * 0.34 * this.wave : Math.sin(this.t * 3.4 - i * 0.8) * 0.07;
      let lean = wig;
      let curl = 0;
      if (i === 0) { lean += 0.3 * pinch; curl = 0.1 * pinch + 0.12 * this.pinchT; }      // 親指：内へ
      if (i === 1) { lean -= 0.34 * pinch; curl = 0.1 * pinch + 0.12 * this.pinchT; }     // 人さし指：親指のほうへ
      g.save();
      g.translate(T.x, 1);
      g.rotate(lean);
      const len = T.len * (1 - curl);
      const tg = g.createLinearGradient(0, 0, 0, len);
      tg.addColorStop(0, TIGHTS.light);
      tg.addColorStop(0.7, TIGHTS.mid);
      tg.addColorStop(1, '#ffdbe9');   // 指先は、タイツごしに ほんのり桃色
      g.fillStyle = tg;
      g.strokeStyle = TIGHTS.line;
      g.lineWidth = 1;
      g.beginPath();
      g.roundRect(-T.w / 2, -3, T.w, len + 3, T.w / 2);
      g.fill();
      g.stroke();
      // 指の腹の、つや
      g.fillStyle = 'rgba(255, 255, 255, 0.8)';
      g.beginPath();
      g.ellipse(-T.w * 0.14, len - T.w * 0.5, T.w * 0.17, T.w * 0.24, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    // タイツの縫い目（つま先の線）
    g.strokeStyle = TIGHTS.line;
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(-27, -3);
    g.quadraticCurveTo(2, 5, 30, -3);
    g.stroke();
    g.restore();
  }
}
