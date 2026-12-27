// File: src/ui/stockingFx.js
// ストッキングの魔法薬学の優等生（2026-12-19。battle/girls/academy/stockingHonor.js）の HUD の演出：
//   黒いストッキング（透ける薄い生地・細かい網目）の足先の袋に、ウェブのオーブが、上から、するんと包まれる。
//   オーブの上には、ストッキングの筒が、右上へのびて、その先のレースのはき口を、彼女の指さきが つまんで持っている。
//   生地は、ふちに桃色の光・光る細い網目（暗い床の上でも、形が見える）。
//   ターンごとに、筒がねじれていく。絞ると、オーブの上で、ぎゅうっとねじれてくびれ、網目から、青いノードがひとつ、にゅるっとこし出されて、
//   足先からしたたり、右上（彼女の小鍋）へ飛んでいく。
//   離れる・倒す・絞り終えると、ストッキングが、するすると上へ抜ける。誘いを断ると、筒の先が、くるくると巻かれる。
//   ストッキングは、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：オーブ（約 7cm）が、足先の袋に、ちょうど収まる
import { NODE_BLUE, PINK, SKIN, Bits, easeInOut, easeOut, hill, pill, rgba, wobble } from './academyParts.js';
import { clamp01, lerp } from '../core/util.js';

const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };
const WRING = 1.15;   // ひと絞りの時間
const LEAN = 0.74;    // 筒の傾き（右上へ。ラジアン）
const LEG = 104;      // オーブの上から、はき口までの長さ（管が約 13cm ＝ 170px：8cm ほど）
const TUBE_W = 16;    // 筒の半分の幅
const NYLON = { deep: 'rgba(34, 12, 48, 0.96)' };

export class StockingFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;            // 包まれぐあい（上から下へ）
    this.t = 0;
    this.color = '#ff7ab8';
    this.taken = 0;
    this.max = 3;
    this.twist = 0;        // 目ざす ねじれ 0〜1
    this.shown = 0;        // 見えている ねじれ
    this.wring = null;     // { t }：絞っている
    this.oozes = [];       // { t }：こし出されたノード
    this.twirl = 0;        // くるくる（1 → 0）
    this.offT = 0;         // ほどけた瞬間（1 → 0）
    this.bits = new Bits();
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.oozes.length > 0 || this.twirl > 0.01 || this.offT > 0.01 || this.bits.length > 0;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: stocking。phase：wrap・twist・wring・twirl・off） */
  event({ phase, color = null, taken = null, max = null, k = 0 }) {
    if (color) this.color = color;
    if (taken != null) this.taken = taken;
    if (max != null) this.max = max;
    if (phase === 'wrap') { this.on = true; this.twist = 0; this.shown = 0; this.wring = null; }
    else if (phase === 'twist') this.twist = clamp01(k);
    else if (phase === 'wring') { this.on = true; this.wring = { t: 0, oozed: false }; this.twist = 1; }
    else if (phase === 'twirl') this.twirl = 1;
    else if (phase === 'off') { if (this.on) this.offT = 1; this.on = false; this.wring = null; this.twist = 0; }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.k = clamp01(this.k + (this.on ? 2.6 : -2.8) * dt);
    this.shown += (this.twist - this.shown) * Math.min(1, dt * 3);
    this.twirl = Math.max(0, this.twirl - dt * 0.8);
    this.offT = Math.max(0, this.offT - dt * 1.6);
    if (this.wring) {
      const W = this.wring;
      W.t += dt;
      if (!W.oozed && W.t >= 0.4) { W.oozed = true; this.oozes.push({ t: 0 }); }
      if (W.t >= WRING) { this.wring = null; this.twist = 0; }
    }
    for (const o of this.oozes) o.t += dt;
    this.oozes = this.oozes.filter((o) => o.t < 1.5);
    this.bits.update(dt);
  }

  /** ウェブのオーブ：ねじれるほど、くびれる。絞った瞬間に、ぎゅっ。ほどけた瞬間に、ぷるん */
  squash(which) {
    if (which !== 'web') return ONE;
    const tw = this.shown * this.k;
    const wr = this.wring ? hill(this.wring.t / WRING) : 0;
    const b = this.offT > 0 ? wobble(1 - this.offT, 4) * 0.05 : 0;
    if (!(tw > 0.001) && !wr && !b) return ONE;
    const pinch = 0.035 * tw + 0.09 * wr;
    return { sx: 1 - pinch + b, sy: 1 + pinch * 0.6 - b, dx: 0, dy: 0 };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ web: { x: number, y: number, r: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { web, labelLeft = null, labelY = null }) {
    if (!web) return;
    this.at = web;
    const r = web.r + 3;
    const a = this.k;
    if (a > 0.01) {
      const wr = this.wring ? hill(this.wring.t / WRING) : 0;
      const tw = clamp01(this.shown + wr * 0.4);
      g.save();
      // 筒は、右上へ傾く（濃さの倍率の数字・管に かぶらない）
      g.translate(web.x, web.y);
      g.rotate(LEAN);
      g.translate(-web.x, -web.y);
      // 上から、するんと かぶさる：見える範囲を、筒の先から足先へ広げる
      const top = web.y - r - LEG - 90;
      const cover = web.y - r - 4 + (2 * r + 8) * easeOut(a);
      g.beginPath();
      g.rect(web.x - r - 80, top, 2 * r + 160, cover - top);
      g.clip();
      this.drawLeg(g, web, r, tw, wr);
      this.drawPouch(g, web, r, tw, wr);
      g.restore();
    }
    // こし出されたノード：足先（オーブの下）から、にゅるっと出て、したたり、右上へ
    for (const o of this.oozes) this.drawOoze(g, web, r, o.t);
    // 誘いを断られた：ストッキングを、指に くるくると巻く
    if (this.twirl > 0.02) {
      const u = 1 - this.twirl;
      const cx = web.x + Math.sin(LEAN) * (r + 78);
      const cy = web.y - Math.cos(LEAN) * (r + 78);
      g.save();
      g.globalAlpha *= hill(this.twirl) * 0.95;
      g.lineCap = 'round';
      const spiral = () => {
        g.beginPath();
        for (let i = 0; i <= 40; i++) {
          const th = u * 9 + i * 0.32;
          const rad = 4 + i * 0.42;
          const x = cx + Math.cos(th) * rad;
          const y = cy + Math.sin(th) * rad * 0.7;
          if (i) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
      };
      g.strokeStyle = rgba(this.color, 0.7);
      g.lineWidth = 7;
      spiral();
      g.stroke();
      g.strokeStyle = NYLON.deep;
      g.lineWidth = 5;
      spiral();
      g.stroke();
      g.restore();
    }
    this.bits.draw(g);
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `ストッキング ${this.taken}/${this.max}`, color: this.color, font: this.font });
  }

  /** 足先の袋：オーブを包む、透ける黒（ふちほど濃い）と、細かい網目。ふちに、桃色の光（暗い床の上でも、生地の形が見える）。足先の縫い目 */
  drawPouch(g, web, r, tw, wr) {
    g.save();
    g.beginPath();
    g.arc(web.x, web.y, r, 0, Math.PI * 2);
    g.clip();
    // 透ける黒：まん中は薄く、ふちは濃い（生地を斜めから見るので）
    const sheer = g.createRadialGradient(web.x, web.y, r * 0.2, web.x, web.y, r);
    sheer.addColorStop(0, 'rgba(44, 18, 60, 0.3)');
    sheer.addColorStop(0.68, 'rgba(36, 12, 50, 0.56)');
    sheer.addColorStop(1, 'rgba(22, 6, 34, 0.94)');
    g.fillStyle = sheer;
    g.fillRect(web.x - r, web.y - r, 2 * r, 2 * r);
    // 網目（ねじれるほど、斜めに流れる）：光る細い糸
    g.translate(web.x, web.y);
    g.rotate(0.5 * tw + 0.25 * wr);
    g.strokeStyle = 'rgba(255, 196, 236, 0.15)';
    g.lineWidth = 0.7;
    const step = 5;
    for (const dir of [1, -1]) {
      g.beginPath();
      for (let d = -2 * r; d <= 2 * r; d += step) {
        g.moveTo(d - r * dir, -r);
        g.lineTo(d + r * dir, r);
      }
      g.stroke();
    }
    g.restore();
    // つや（張った生地の、まるい光）
    g.save();
    g.lineCap = 'round';
    g.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    g.lineWidth = 2.6;
    g.beginPath();
    g.arc(web.x, web.y, r * 0.8, Math.PI * 1.05, Math.PI * 1.36);
    g.stroke();
    g.strokeStyle = 'rgba(255, 255, 255, 0.3)';
    g.lineWidth = 1.4;
    g.beginPath();
    g.arc(web.x, web.y, r * 0.66, Math.PI * 1.1, Math.PI * 1.26);
    g.stroke();
    g.restore();
    // ふちの線（濃い線の外に、桃色の光）と、足先の縫い目（下）
    g.save();
    g.strokeStyle = rgba(this.color, 0.8);
    g.lineWidth = 1.8;
    g.beginPath();
    g.arc(web.x, web.y, r + 0.6, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = 'rgba(16, 4, 26, 0.9)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.arc(web.x, web.y, r - 0.8, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 2.4;
    g.beginPath();
    g.arc(web.x, web.y + r * 0.2, r * 0.86, Math.PI * 0.22, Math.PI * 0.78);
    g.stroke();
    g.strokeStyle = 'rgba(255, 196, 236, 0.3)';
    g.lineWidth = 0.8;
    g.beginPath();
    g.arc(web.x, web.y + r * 0.2, r * 0.86 + 1.8, Math.PI * 0.24, Math.PI * 0.76);
    g.stroke();
    g.restore();
  }

  /**
   * オーブの上にのびる、ストッキングの筒。先に、レースのはき口。それを、彼女の指さき（親指と人さし指）が、つまんで持っている（手首から先は、薄く消える）。
   *   ねじれの線。絞るとき、オーブのすぐ上で、ぎゅっと細くなって、手が、少し引き上げる。
   *   ここは、まっすぐ上へ描く（draw が、右上へ傾ける）
   */
  drawLeg(g, web, r, tw, wr) {
    const neckY = web.y - r * 0.92;
    const topY = web.y - r - LEG - 5 * wr;
    const n = 14;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      // まん中の線：ゆるいときは、少し たわむ
      const x = web.x + Math.sin(u * Math.PI) * 7 * (1 - tw) * (1 - wr);
      const y = lerp(neckY, topY, u);
      // 幅：オーブの肩から、細い筒へ。絞ると、根もとが くびれる
      const base = lerp(r * 0.92, TUBE_W, clamp01(u * 2.1));
      const pinch = 1 - (0.52 * wr + 0.24 * tw) * hill(clamp01(u * 2.4));
      pts.push({ x, y, w: base * pinch, u });
    }
    const side = (sgn) => pts.map((p) => ({ x: p.x + sgn * p.w, y: p.y }));
    const L = side(-1);
    const R = side(1);
    const fade = g.createLinearGradient(0, neckY, 0, topY);
    fade.addColorStop(0, 'rgba(26, 8, 38, 0.9)');
    fade.addColorStop(1, 'rgba(40, 16, 56, 0.78)');
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.fillStyle = fade;
    g.beginPath();
    g.moveTo(L[0].x, L[0].y);
    for (const p of L) g.lineTo(p.x, p.y);
    for (let i = R.length - 1; i >= 0; i--) g.lineTo(R[i].x, R[i].y);
    g.closePath();
    g.fill();
    // ねじれの線（左のふちから、右のふちへ、斜めに渡る）
    const lines = Math.round(4 + 10 * tw);
    g.lineWidth = 1;
    for (let j = 0; j < lines; j++) {
      const u0 = (j + 0.5) / lines * 0.9;
      const i0 = Math.min(n - 1, Math.floor(u0 * n));
      const i1 = Math.min(n, i0 + 1 + Math.round(2 * (1 - tw)));
      g.strokeStyle = 'rgba(255, 200, 236, ' + (0.14 + 0.22 * tw).toFixed(3) + ')';
      g.beginPath();
      g.moveTo(L[i0].x, L[i0].y);
      g.lineTo(R[i1].x, R[i1].y);
      g.stroke();
    }
    // ふちの線：桃色の光
    g.strokeStyle = rgba(this.color, 0.75);
    g.lineWidth = 1.5;
    for (const S of [L, R]) {
      g.beginPath();
      S.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
      g.stroke();
    }
    // つやの筋（筒の左寄り）
    g.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    g.lineWidth = 2;
    g.beginPath();
    pts.forEach((p, i) => { if (i < 3) return; const x = p.x - p.w * 0.45; if (i === 3) g.moveTo(x, p.y); else g.lineTo(x, p.y); });
    g.stroke();
    g.restore();
    this.drawWelt(g, pts[n].x, topY, TUBE_W + 3);
    this.drawPinch(g, pts[n].x, topY, wr);
  }

  /** レースのはき口（筒の先）：濃い帯に、桃色の波のふちと、小さなリボン */
  drawWelt(g, x, y, hw) {
    g.save();
    g.fillStyle = NYLON.deep;
    g.strokeStyle = rgba(this.color, 0.85);
    g.lineWidth = 1.2;
    g.beginPath();
    g.roundRect(x - hw, y - 13, hw * 2, 14, 3);
    g.fill();
    g.stroke();
    // 波のふち（下）
    g.fillStyle = rgba(this.color, 0.9);
    const k = 6;
    for (let i = 0; i < k; i++) {
      g.beginPath();
      g.arc(x - hw + (i + 0.5) * (hw * 2 / k), y + 1, hw / k * 0.92, 0, Math.PI);
      g.fill();
    }
    // レースの点
    g.fillStyle = 'rgba(255, 220, 240, 0.8)';
    for (let i = 0; i < 7; i++) {
      g.beginPath();
      g.arc(x - hw + 3 + i * ((hw * 2 - 6) / 6), y - 6, 0.9, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  /** はき口をつまむ、親指と人さし指（上から。手の甲から先は、薄く消える）。細い指・桃色のつめ */
  drawPinch(g, x, y, wr) {
    g.save();
    g.translate(x, y - 13);
    g.lineCap = 'round';
    // 手の甲（上へ、薄く消える）
    const back = g.createLinearGradient(0, -8, 0, -62);
    back.addColorStop(0, rgba(SKIN.mid, 1));
    back.addColorStop(0.5, rgba(SKIN.mid, 0.85));
    back.addColorStop(1, rgba(SKIN.shade, 0));
    g.fillStyle = back;
    g.beginPath();
    g.moveTo(-17, -16);
    g.bezierCurveTo(-22, -40, -18, -62, -12, -64);
    g.lineTo(16, -64);
    g.bezierCurveTo(22, -58, 22, -36, 17, -18);
    g.closePath();
    g.fill();
    // 指：人さし指（右）・親指（左）。はき口の帯の上へ、指さきが かかる
    const finger = (pts, w) => {
      const path = () => { g.beginPath(); g.moveTo(pts[0], pts[1]); g.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]); };
      g.strokeStyle = SKIN.line;
      g.lineWidth = w + 1.6;
      path();
      g.stroke();
      g.strokeStyle = SKIN.mid;
      g.lineWidth = w;
      path();
      g.stroke();
      g.strokeStyle = rgba(SKIN.light, 0.85);
      g.lineWidth = w * 0.3;
      g.beginPath();
      g.moveTo(pts[0] - 1.5, pts[1]);
      g.bezierCurveTo(pts[2] - 1.5, pts[3], pts[4] - 1.5, pts[5], pts[6] - 1, pts[7] - 3);
      g.stroke();
    };
    const grip = 1.5 * wr;
    finger([11, -24, 14, -12, 9 - grip, -2, 6 - grip, 7], 10.5);
    finger([-12, -22, -15, -11, -10 + grip, -2, -6 + grip, 6], 11.5);
    // つめ
    g.fillStyle = rgba(PINK.soft, 0.95);
    g.beginPath();
    g.ellipse(6.4 - grip, 5.2, 3, 3.8, 0.25, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /** こし出されたノード。t：0〜0.5 網目から、にゅるっとのびる・〜0.8 したたる・〜1.5 右上へ飛ぶ */
  drawOoze(g, web, r, t) {
    const x0 = web.x - r * 0.12;
    const y0 = web.y + r * 0.86;
    let x = x0;
    let y = y0;
    let sy = 1;
    let a = 1;
    if (t < 0.5) { const u = easeOut(t / 0.5); y = y0 + 12 * u; sy = 1 + 0.9 * hill(t / 0.5); a = clamp01(t / 0.12); }
    else if (t < 0.8) { const u = (t - 0.5) / 0.3; y = y0 + 12 + 10 * u * u; sy = 1 + 0.3 * (1 - u); }
    else { const u = easeInOut((t - 0.8) / 0.7); x = lerp(x0, web.x + r * 1.7, u); y = lerp(y0 + 22, web.y - r * 2.4, u) - 26 * hill(u); a = clamp01(1 - (u - 0.75) / 0.25); }
    g.save();
    g.globalAlpha *= a;
    // 網目から引く糸（出ているあいだ）
    if (t < 0.8) {
      g.strokeStyle = rgba(NODE_BLUE, 0.55);
      g.lineWidth = 2;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x0, y0 - 4);
      g.lineTo(x, y);
      g.stroke();
    }
    g.shadowColor = NODE_BLUE;
    g.shadowBlur = 10;
    g.fillStyle = NODE_BLUE;
    g.beginPath();
    g.ellipse(x, y, 4.6 / Math.sqrt(sy), 4.6 * sy, 0, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.arc(x - 1.3, y - 1.6 * sy, 1.5, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}
