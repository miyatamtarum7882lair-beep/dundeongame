// File: src/ui/liftFx.js
// リフティングの臨海ギャル（2026-12-19。battle/girls/academy/liftGal.js）の HUD の演出：
//   左下の 2 つのオーブが、素足の甲に乗せられて（持ち上がって、オーブの下に、5 本の足の指が見える）、ビーチボールのように、ぽーん、ぽーんと、交互に蹴り上げられる。
//   はずむたびに、オーブが、ぷるんとゆがんで、雫が飛ぶ。続くほど、高く上がる：
//     1 段目：素足（前から見た、つま先。親指が内がわ）が、下から、ぽーん／2 段目：ひざ（まるいひざ小僧）が、とん／
//     3 段目：胸でトラップ：ビキニの胸が、オーブを下から受けて、ぽよんと、もう一度はずむ（青いノードの雫も）。
//   足・ひざ・胸は、はずんだオーブの下（オーブが、いた所）に出て、オーブの下の札（EXP・ウェブ）の手前で、薄く消える。
//   誘いを断ると、つま先が、オーブを、ちょんとつつく（はずませない）。
//   体は、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：足は、遠近で小さめ（甲の幅が、オーブ 1 つぶん）
import { PINK, NODE_BLUE, Bits, easeOut, pill, rgba, wobble } from './academyParts.js';
import { fxImg, fxPreload, drawFxMorph } from './fxImages.js';
import { chestLayer } from './chestArt.js';
import { clamp01 } from '../core/util.js';

fxPreload('lift_foot', 'lift_foot_kick');   // 届いた絵（2026-12-20（2）。512×512。指が画像の下なので、上下を返して使う。指先の線は y = 498・466）。先に読みこむ

const TAN = { light: '#fbdcc4', mid: '#efb992', shade: '#d6936e', deep: '#b06e50' };
const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };
const REST = 24;                  // 甲に乗せられたオーブが、持ち上がる量（その下に、足の指が見える）
const HOP = 0.56;                 // 1 回の、はずむ時間
const HEIGHT = [0, 26, 40, 54];   // 段ごとの高さ
const AFTER = 0.32;               // 着いたあとの、ぷるん
const PEEK = 1.0;

export class LiftFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;
    this.t = 0;
    this.color = '#ff8fc0';
    this.left = 0;
    this.n = 0;
    this.stage = 1;
    this.hop = { level: null, web: null };   // { t, h, part }
    this.poke = 0;         // つま先で、ちょん（PEEK → 0）
    this.bits = new Bits();
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.bits.length > 0 || Boolean(this.hop.level || this.hop.web) || this.poke > 0;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: lift。phase：on・bounce・tease・off） */
  event({ phase, color = null, left = null, n = null, stage = null, which = 'level', part = null, node = false }) {
    if (color) this.color = color;
    if (left != null) this.left = left;
    if (n != null) this.n = n;
    if (stage != null) this.stage = Math.max(1, Math.min(3, stage));
    if (phase === 'on') this.on = true;
    else if (phase === 'bounce') {
      this.on = true;
      const w = which === 'web' ? 'web' : 'level';
      const p = part ?? ['foot', 'foot', 'knee', 'chest'][this.stage];
      this.hop[w] = { t: 0, h: HEIGHT[p === 'chest' ? 3 : p === 'knee' ? 2 : 1], part: p };
      this.splash(w, p, Boolean(node));
    } else if (phase === 'tease') this.poke = PEEK;
    else if (phase === 'off') this.on = false;
  }

  /** はずんだ瞬間：オーブの下から、雫とハートが飛ぶ（胸でトラップは、青いノードの粒も） */
  splash(which, part, node) {
    const o = this.at?.[which];
    if (!o) return;
    const n = part === 'chest' ? 8 : part === 'knee' ? 6 : 5;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
      const sp = 80 + Math.random() * 110;
      this.bits.add({ kind: i % 3 === 2 ? 'heart' : 'drop', delay: part === 'chest' ? 0.24 : 0.04, x: o.x + (Math.random() - 0.5) * o.r, y: o.y - REST + o.r * 0.5, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30, g: 430, life: 0.7 + Math.random() * 0.35, size: 2.6 + Math.random() * 2.2, color: i % 2 ? '#fff6fb' : PINK.soft });
    }
    if (node) this.bits.add({ kind: 'dot', delay: 0.26, x: o.x + o.r * 0.3, y: o.y - REST - 20, vx: 80, vy: -170, g: 420, life: 1.0, size: 5, color: NODE_BLUE });
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.k = clamp01(this.k + (this.on ? 3.6 : -3) * dt);
    this.poke = Math.max(0, this.poke - dt);
    for (const w of ['level', 'web']) {
      const hp = this.hop[w];
      if (!hp) continue;
      hp.t += dt;
      if (hp.t > HOP + AFTER) this.hop[w] = null;
    }
    this.bits.update(dt);
  }

  /** いまの高さ（上が ＋）と、つぶれ。胸でトラップは、てっぺんの手前で、いちど受けられて、ぽよんと、はずみ直す */
  hopOf(which) {
    const hp = this.hop[which];
    if (!hp) return { up: 0, sq: 0, part: null, u: 1 };
    const u = hp.t / HOP;
    if (u >= 1) return { up: 0, sq: wobble(clamp01((hp.t - HOP) / AFTER), 2.4) * 0.07, part: hp.part, u: 1 };
    let up = hp.h * 4 * u * (1 - u);
    let sq = u < 0.12 ? -0.09 * (1 - u / 0.12) : 0;   // 蹴られた瞬間：縦にのびる
    if (hp.part === 'chest' && u > 0.58) {
      // 落ちてきたところを、胸が受ける（高さ 0.45h のあたり）：ぽよん、と小さくはずんで、甲へ戻る
      const v = (u - 0.58) / 0.42;
      const base = hp.h * 4 * 0.58 * 0.42;
      up = base * (1 - v) + Math.abs(Math.sin(v * Math.PI * 2)) * 9 * (1 - v);
      sq = Math.sin(v * Math.PI * 2) ** 2 * 0.09 * (1 - v);
    }
    return { up, sq, part: hp.part, u };
  }

  /** はずむオーブ */
  squash(which) {
    const a = this.on ? easeOut(this.k) : 0;
    const h = this.hopOf(which);
    const poke = this.poke > 0 && which === 'level' ? wobble(1 - this.poke / PEEK, 3) : 0;
    if (!(a > 0.001) && !h.part && !poke) return ONE;
    const bob = Math.sin(this.t * 3 + (which === 'web' ? 1.6 : 0)) * 1.2 * a;
    return { sx: 1 - h.sq, sy: 1 + h.sq, dx: 4 * poke, dy: -REST * a - h.up + bob - 3 * Math.max(0, poke) };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, web: { x: number, y: number, r: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web, labelLeft = null, labelY = null }) {
    if (!level || !web) return;
    this.at = { level, web };
    const a = easeOut(this.k);
    for (const [w, o, inward] of [['level', level, 1], ['web', web, -1]]) {
      const h = this.hopOf(w);
      const fadeA = o.y + o.r - 14;
      const fadeB = o.y + o.r + 3;
      const part = h.part ?? 'foot';
      const bottom = o.y + o.r - REST * a - h.up;   // オーブの下のふち
      g.save();
      g.beginPath();
      g.rect(o.x - o.r * 1.6, o.y - o.r * 2.6, o.r * 3.2, fadeB - (o.y - o.r * 2.6));
      g.clip();
      if (part === 'chest' && h.u < 1) {
        // 胸でトラップ：オーブの下へ、ビキニの胸が、すっと出て、受ける
        const show = clamp01((h.u - 0.3) / 0.2) * clamp01((1 - h.u) / 0.15);
        this.drawChest(g, o.x, Math.max(bottom - 5, o.y - 6), o.r, show * a, fadeA, fadeB);
      } else if (part === 'knee' && h.u < 1) {
        // ひざ：はじめの 3 割、オーブを押し上げて、戻る
        const follow = h.u < 0.3 ? h.up : h.up * clamp01(1 - (h.u - 0.3) / 0.25);
        this.drawKnee(g, o.x, o.y + o.r - REST * a - follow - 3, o.r, a, fadeA, fadeB);
      } else if (a > 0.01) {
        // 素足の甲：オーブを乗せている。蹴り上げるとき、いっしょに上がって、戻る
        const follow = h.part && h.u < 1 ? (h.u < 0.25 ? h.up : h.up * clamp01(1 - (h.u - 0.25) / 0.2)) : 0;
        this.drawFoot(g, o.x, o.y + o.r - REST * a - Math.min(follow, 16) - 5, o.r, inward, a, fadeA, fadeB, clamp01(follow / 10));
      }
      g.restore();
    }
    // 誘いを断った：つま先が、レベルのオーブを、ちょん
    if (this.poke > 0 && !this.on) {
      const u = 1 - this.poke / PEEK;
      const reach = Math.sin(clamp01(u / 0.5) * Math.PI);
      g.save();
      g.globalAlpha *= clamp01(u / 0.12) * clamp01((1 - u) / 0.25);
      this.drawToe(g, level.x + level.r + 26 - 18 * reach, level.y + level.r * 0.2);
      g.restore();
    }
    this.bits.draw(g);
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `リフティング ${this.n} 回（あと ${Math.max(0, this.left)}）${this.stage >= 3 ? '・胸' : this.stage === 2 ? '・ひざ' : ''}`, color: this.color, font: this.font });
  }

  /** 下へ、薄く消える塗り（札の手前で、見えなくなる） */
  fadeFill(g, top, fadeA, fadeB, C) {
    const span = Math.max(1, fadeB - top);
    const gr = g.createLinearGradient(0, top, 0, fadeB);
    gr.addColorStop(0, rgba(C.light, 1));
    gr.addColorStop(clamp01(Math.min(0.5, 8 / span)), rgba(C.mid, 1));
    gr.addColorStop(clamp01(Math.max(0.55, (fadeA - top) / span)), rgba(C.shade, 0.95));
    gr.addColorStop(1, rgba(C.deep, 0));
    return gr;
  }

  /** 素足（前から見た、つま先。親指が内がわ）。(x, top)：指のてっぺん（オーブの下のふちに、少しかかる） */
  drawFoot(g, x, top, r, inward, alpha, fadeA, fadeB, kick = 0) {
    if (!(alpha > 0.01) || !(fadeB > top)) return;
    const im = fxImg('lift_foot');
    if (im) {   // 届いた絵：上下を返して、指先を上に。蹴り上げるとき、指を反らせた形（_kick）へ。下は、札の手前で薄く消す
      const s = (r * 2.0) / 400;
      const pad = 12;
      g.save();
      g.globalAlpha *= alpha;
      const ok = chestLayer(g, x - r * 1.5, top - pad, r * 3, fadeB - top + pad, (c) => {
        c.save();
        c.translate(x, top);
        c.scale(inward, -1);
        c.shadowColor = rgba(this.color, 0.6);
        c.shadowBlur = 8;
        drawFxMorph(c, im, fxImg('lift_foot_kick'), kick, (m) => c.drawImage(m.im, -256 * s, -(m === im ? 498 : 466) * s, m.w * s, m.h * s));
        c.restore();
        c.globalCompositeOperation = 'destination-in';
        const mk = c.createLinearGradient(0, fadeA, 0, fadeB);
        mk.addColorStop(0, 'rgba(0, 0, 0, 1)');
        mk.addColorStop(1, 'rgba(0, 0, 0, 0)');
        c.fillStyle = mk;
        c.fillRect(x - r * 1.5, top - pad, r * 3, fadeB - top + pad);
      });
      g.restore();
      if (ok) return;
    }
    const W = [21, 16, 14.5, 13, 11];     // 親指 → 小指の幅
    const H = [0, 1.5, 3.5, 6.5, 10];     // 親指より、どれだけ下がるか
    const gap = 1.2;
    const total = W.reduce((a, w) => a + w, 0) + gap * 4;
    const k = Math.min(1.15, (r * 1.9) / total);   // オーブ 1 つぶんの幅に収める
    g.save();
    g.globalAlpha *= alpha;
    g.translate(x, top);
    g.scale(inward * k, k);   // 親指を、内がわへ
    const fA = (fadeA - top) / k;
    const fB = (fadeB - top) / k;
    // 足の甲（指の付け根から下。札の手前で、薄く消える）
    if (fB > 14) {
      g.fillStyle = this.fadeFill(g, 12, fA, fB, { light: TAN.mid, mid: TAN.mid, shade: TAN.shade, deep: TAN.deep });
      g.shadowColor = rgba(this.color, 0.6);
      g.shadowBlur = 8;
      g.beginPath();
      g.moveTo(total / 2 + 2, 15);
      g.quadraticCurveTo(total / 2 + 4, 26, total / 2 + 1, fB + 4);
      g.lineTo(-total / 2 - 3, fB + 4);
      g.quadraticCurveTo(-total / 2 - 5, 34, -total / 2 - 1, 24);
      g.closePath();
      g.fill();
      g.shadowBlur = 0;
    }
    // 5 本の指（まるい指先と、彼女の色の爪）
    let cx = total / 2;
    for (let i = 0; i < 5; i++) {
      const w = W[i];
      const tx = cx - w;
      const ty = H[i];
      const len = 20 - i * 1.4;
      if (fB <= ty + 2) { cx -= w + gap; continue; }   // 札の線より下は、描かない
      g.fillStyle = this.fadeFill(g, ty, Math.min(fA, ty + len), Math.min(fB, ty + len + 8), TAN);
      g.beginPath();
      g.roundRect(tx, ty, w, len + 8, [w / 2, w / 2, 3, 3]);
      g.fill();
      g.strokeStyle = rgba(this.color, 0.75);
      g.lineWidth = 1.3;
      g.beginPath();
      g.arc(tx + w / 2, ty + w / 2, w / 2 - 0.6, Math.PI * 1.08, Math.PI * 1.92);
      g.stroke();
      // 爪
      g.fillStyle = rgba(this.color, 0.95);
      g.beginPath();
      g.roundRect(tx + w * 0.2, ty + 3, w * 0.6, Math.min(w * 0.62, 10), [w * 0.3, w * 0.3, 2, 2]);
      g.fill();
      g.fillStyle = 'rgba(255, 255, 255, 0.75)';
      g.beginPath();
      g.ellipse(tx + w * 0.38, ty + 5.4, w * 0.11, 1.5, -0.4, 0, Math.PI * 2);
      g.fill();
      cx -= w + gap;
    }
    g.restore();
  }

  /** ひざ（まるいひざ小僧）。(x, top)：ひざのてっぺん */
  drawKnee(g, x, top, r, alpha, fadeA, fadeB) {
    if (!(alpha > 0.01) || !(fadeB > top)) return;
    const R = r * 0.86;
    g.save();
    g.globalAlpha *= alpha;
    g.fillStyle = this.fadeFill(g, top, fadeA, fadeB, TAN);
    g.shadowColor = rgba(this.color, 0.6);
    g.shadowBlur = 8;
    g.beginPath();
    g.arc(x, top + R, R, Math.PI, Math.PI * 2);
    g.lineTo(x + R * 1.05, fadeB + 4);
    g.lineTo(x - R * 1.05, fadeB + 4);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = rgba(this.color, 0.85);
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(x, top + R, R - 1, Math.PI * 1.2, Math.PI * 1.8);
    g.stroke();
    // ひざ小僧の、つやと、小さな影
    g.fillStyle = 'rgba(255, 255, 255, 0.6)';
    g.beginPath();
    g.ellipse(x - R * 0.3, top + 8, R * 0.26, 3.2, -0.2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = rgba(TAN.deep, 0.5);
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(x, top + R * 0.9, R * 0.42, Math.PI * 0.15, Math.PI * 0.85);
    g.stroke();
    g.restore();
  }

  /** ビキニの胸（オーブを、下から受ける）。(x, top)：胸のてっぺん */
  drawChest(g, x, top, r, alpha, fadeA, fadeB) {
    if (!(alpha > 0.01) || !(fadeB > top)) return;
    const R = r * 0.74;
    g.save();
    g.globalAlpha *= alpha;
    for (const s of [-1, 1]) {
      const bx = x + s * R * 0.92;
      g.fillStyle = this.fadeFill(g, top, fadeA, fadeB, TAN);
      g.shadowColor = rgba(this.color, 0.6);
      g.shadowBlur = 8;
      g.beginPath();
      g.arc(bx, top + R, R, Math.PI, Math.PI * 2);
      g.lineTo(bx + R, fadeB + 4);
      g.lineTo(bx - R, fadeB + 4);
      g.closePath();
      g.fill();
      g.shadowBlur = 0;
      // ビキニ（彼女の色の三角）：外がわの下半分
      g.save();
      g.beginPath();
      g.arc(bx, top + R, R, Math.PI, Math.PI * 2);
      g.lineTo(bx + R, fadeB + 4);
      g.lineTo(bx - R, fadeB + 4);
      g.closePath();
      g.clip();
      const bk = g.createLinearGradient(0, top + R * 0.3, 0, fadeB);
      bk.addColorStop(0, rgba(this.color, 0.95));
      bk.addColorStop(1, rgba(this.color, 0));
      g.fillStyle = bk;
      g.beginPath();
      g.moveTo(bx + s * R * 0.1, top + R * 0.3);
      g.lineTo(bx + s * R * 1.1, top + R * 1.3);
      g.lineTo(bx - s * R * 0.75, top + R * 1.3);
      g.closePath();
      g.fill();
      g.restore();
      g.fillStyle = 'rgba(255, 255, 255, 0.6)';
      g.beginPath();
      g.ellipse(bx - R * 0.3, top + 7, R * 0.24, 3, -0.2, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  /** つま先（ちょん、とつつく）。(x, y)：親指の先。足のほう（右）へ、薄く消える */
  drawToe(g, x, y) {
    g.save();
    const gr = g.createLinearGradient(x, 0, x + 46, 0);
    gr.addColorStop(0, rgba(TAN.light, 1));
    gr.addColorStop(0.5, rgba(TAN.mid, 0.97));
    gr.addColorStop(1, rgba(TAN.mid, 0));
    g.fillStyle = gr;
    g.shadowColor = rgba(this.color, 0.6);
    g.shadowBlur = 6;
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x + 3, y - 9, x + 18, y - 11, x + 46, y - 8);
    g.lineTo(x + 46, y + 15);
    g.bezierCurveTo(x + 22, y + 15, x + 6, y + 11, x, y);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    // 指先の、彼女の色のふち
    g.strokeStyle = rgba(this.color, 0.85);
    g.lineWidth = 1.5;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(x + 14, y - 9.5);
    g.bezierCurveTo(x + 5, y - 8, x + 1, y - 3, x, y);
    g.bezierCurveTo(x + 2, y + 6, x + 7, y + 10, x + 15, y + 12.5);
    g.stroke();
    // 爪
    g.fillStyle = rgba(this.color, 0.95);
    g.beginPath();
    g.ellipse(x + 9, y - 3, 5.5, 3.4, -0.25, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255, 255, 255, 0.75)';
    g.beginPath();
    g.ellipse(x + 7.4, y - 4.2, 1.8, 0.9, -0.3, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}
