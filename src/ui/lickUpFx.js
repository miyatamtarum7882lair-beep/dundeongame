// File: src/ui/lickUpFx.js
// 舐めあげの購買部（2026-12-19。battle/girls/academy/lickClerk.js）の HUD の演出：
//   濃さの管の右に、くちびる。桃色の長い舌が、管のいちばん下に、ぺたりと当たって、上へ、れろ～っと舐めあげる。
//   舌の先の上に、中のとろみが押されて盛り上がり、管の先から、とろっとあふれる。あふれた雫を、舌の先が受けて、ぺろっと舐めとる。
//   舐めたあとの管には、ぬれたつやが残る。速さ（1〜3）が上がると、舐めあげが速くなる。誘いを断ると、舌を出したまま、首をかしげる。
//   くちびると舌は、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：舌は、管より少し幅が広い
import { PINK, Bits, clamp01, easeInOut, easeOut, hill, lerp, pill, rgba } from './academyParts.js';

const TONGUE = { light: '#ffc9d8', mid: '#ff8fb0', deep: '#e85c8c', line: 'rgba(190, 60, 110, 0.75)' };
const LIPS = { light: '#ff9fc4', mid: '#f0508c', deep: '#c22868' };
const UP = [0.95, 0.72, 0.56];   // 速さごとの、舐めあげる時間
const CATCH = 0.42;              // 先で、雫を受ける時間
const BACK = 0.3;                // 下へ戻る時間

export class LickUpFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;
    this.t = 0;
    this.color = '#ff6fb0';
    this.stage = 1;
    this.lick = null;      // { t, up }：舐めあげている
    this.sheen = 0;        // ぬれたつや（1 → 0）
    this.sheenTop = 1;     // どこまで舐めたか（0 上 〜 1 下）
    this.tiltT = 0;        // 首をかしげる（1 → 0）
    this.waiting = false;  // となりにいない：舌を、少し引っこめて待つ
    this.stageT = 0;       // 速くなった（1 → 0）
    this.bits = new Bits();
    this.tip = null;
  }

  active() {
    return this.k > 0.01 || this.bits.length > 0 || this.sheen > 0.01;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: lickUp。phase：on・lick・stage・wait・tilt・off） */
  event({ phase, color = null, stage = null }) {
    if (color) this.color = color;
    if (stage != null) this.stage = Math.max(1, Math.min(3, stage));
    if (phase === 'on') { this.on = true; this.waiting = false; }
    else if (phase === 'lick') { this.on = true; this.waiting = false; this.lick = { t: 0, up: UP[this.stage - 1], caught: false }; this.sheen = 1; this.sheenTop = 1; }
    else if (phase === 'stage') this.stageT = 1;
    else if (phase === 'wait') this.waiting = true;
    else if (phase === 'tilt') this.tiltT = 1;
    else if (phase === 'off') { this.on = false; this.lick = null; }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    const show = this.on || this.tiltT > 0;
    this.k = clamp01(this.k + (show ? 3.4 : -3) * dt);
    this.tiltT = Math.max(0, this.tiltT - dt * 0.8);
    this.stageT = Math.max(0, this.stageT - dt * 1.2);
    if (this.lick) {
      const L = this.lick;
      L.t += dt;
      if (!L.caught && L.t >= L.up + CATCH * 0.55) { L.caught = true; this.gulp(); }
      if (L.t >= L.up + CATCH + BACK) this.lick = null;
    } else this.sheen = Math.max(0, this.sheen - dt * 0.35);
    this.bits.update(dt);
  }

  /** 舐めとった：舌の先から、口へ */
  gulp() {
    const p = this.tip;
    if (!p) return;
    for (let i = 0; i < 7; i++) {
      this.bits.add({ kind: i % 3 ? 'heart' : 'dot', x: p.x + (Math.random() - 0.5) * 8, y: p.y, vx: 50 + Math.random() * 60, vy: -10 + Math.random() * 50, g: 60, life: 0.5 + Math.random() * 0.3, size: 2.2 + Math.random() * 1.8, color: i % 2 ? '#ffffff' : this.color, delay: i * 0.03 });
    }
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ tube: { x: number, y: number, w: number, h: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { tube, labelLeft = null, labelY = null }) {
    if (!tube) return;
    const S = Math.max(0.8, tube.w / 30);
    const cx = tube.x + tube.w / 2;
    const yBot = tube.y + tube.h - 12 * S;
    const yTop = tube.y + 8 * S;
    // 舌の先の場所（0：下 〜 1：上）と、先で受ける山・戻り
    let p = 0;
    let catchK = 0;
    if (this.lick) {
      const L = this.lick;
      if (L.t < L.up) p = easeInOut(L.t / L.up);
      else if (L.t < L.up + CATCH) { p = 1; catchK = (L.t - L.up) / CATCH; }
      else p = 1 - easeOut((L.t - L.up - CATCH) / BACK);
      this.sheenTop = Math.min(this.sheenTop, 1 - p);
    }
    const rest = this.waiting ? 0.5 : 0;
    const tipY = lerp(yBot, yTop, p) - (catchK > 0 ? hill(catchK) * 9 * S : 0);
    // 舐めたあとの、ぬれたつや（管の表面。下から、舐めた高さまで）
    if (this.sheen > 0.01) {
      const top = lerp(yTop, yBot, this.sheenTop);
      const gr = g.createLinearGradient(0, top, 0, yBot + 8 * S);
      gr.addColorStop(0, 'rgba(255, 255, 255, 0)');
      gr.addColorStop(0.15, `rgba(255, 255, 255, ${0.34 * this.sheen})`);
      gr.addColorStop(1, `rgba(255, 214, 232, ${0.22 * this.sheen})`);
      g.fillStyle = gr;
      g.beginPath();
      g.roundRect(cx - tube.w * 0.2, top, tube.w * 0.36, yBot + 8 * S - top, tube.w * 0.16);
      g.fill();
    }
    if (this.k > 0.01) {
      const a = easeOut(this.k);
      const enter = (1 - a) * 70 * S;
      const tip = { x: cx + 1 * S + rest * 12 * S + enter, y: tipY };
      this.tip = { x: cx, y: tube.y - 2 };
      // 舌の先の上に、押されて盛り上がる とろみ
      if (this.lick && p > 0.04 && p < 0.985 && catchK === 0) {
        g.save();
        g.globalAlpha *= a * 0.9;
        g.fillStyle = '#ffffff';
        g.shadowColor = rgba(PINK.soft, 0.9);
        g.shadowBlur = 6;
        g.beginPath();
        g.ellipse(cx, tipY - 15 * S, tube.w * 0.3, 5.5 * S, 0, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      // 管の先からあふれる雫（受けるまで）
      if (this.lick && (p > 0.8 || catchK > 0) && !this.lick.caught) {
        const grow = clamp01((p - 0.8) / 0.2);
        g.save();
        g.globalAlpha *= a;
        g.fillStyle = '#ffffff';
        g.strokeStyle = rgba(PINK.main, 0.7);
        g.lineWidth = 1;
        g.beginPath();
        g.ellipse(cx, tube.y - 1 * S, (3 + 4 * grow) * S, (2.5 + 4.5 * grow) * S, 0, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.restore();
      }
      // くちびる（管の右・舌の先より少し下。舌といっしょに上がる）
      const tilt = 0.32 * this.tiltT * hill(this.tiltT) + (this.stageT > 0 ? Math.sin(this.t * 22) * 0.03 * this.stageT : 0);
      const mouth = { x: cx + 62 * S + enter, y: tipY + 24 * S + rest * 6 * S };
      g.save();
      g.globalAlpha *= a;
      this.drawLips(g, mouth, S, tilt, 'back');
      this.drawTongue(g, mouth, tip, S, catchK);
      this.drawLips(g, mouth, S, tilt, 'front');
      g.restore();
    }
    this.bits.draw(g);
    this.drawLabel(g, { labelLeft, labelY });
  }

  /** 札（管が揺れているときは、まとめ役が、揺らさずに描く） */
  drawLabel(g, { labelLeft = null, labelY = null }) {
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `舐めあげ（速さ ${this.stage}）`, color: this.color, font: this.font });
  }

  /** くちびる（左を向いて、開いている）。layer：back 口の中と上くちびる・front 下くちびる（舌の根もとに かぶる） */
  drawLips(g, m, S, tilt, layer) {
    g.save();
    g.translate(m.x, m.y);
    g.rotate(tilt);
    g.scale(S, S);
    const grad = g.createLinearGradient(0, -16, 0, 16);
    grad.addColorStop(0, LIPS.light);
    grad.addColorStop(0.5, LIPS.mid);
    grad.addColorStop(1, LIPS.deep);
    if (layer === 'back') {
      // 口の中
      g.fillStyle = '#7a1040';
      g.beginPath();
      g.ellipse(0, 0, 13, 9, 0, 0, Math.PI * 2);
      g.fill();
      // 上くちびる（山が 2 つ）
      g.fillStyle = grad;
      g.shadowColor = rgba(this.color, 0.7);
      g.shadowBlur = 8;
      g.beginPath();
      g.moveTo(-19, -1);
      g.bezierCurveTo(-13, -13, -6, -15, 0, -10);
      g.bezierCurveTo(6, -15, 13, -13, 19, -1);
      g.bezierCurveTo(10, -6, -10, -6, -19, -1);
      g.closePath();
      g.fill();
      g.shadowBlur = 0;
    } else {
      // 下くちびる（ふっくら）と、つや
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(-19, 1);
      g.bezierCurveTo(-12, 16, 12, 16, 19, 1);
      g.bezierCurveTo(10, 7, -10, 7, -19, 1);
      g.closePath();
      g.fill();
      g.fillStyle = 'rgba(255, 255, 255, 0.7)';
      g.beginPath();
      g.ellipse(-3, 9.5, 6, 1.8, 0.05, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  /**
   * 舌：口（右）から出て、左へのび、先が上を向いて、管の表面に、ぺたりと当たる。
   *   catchK：先で雫を受ける（先が、管の先をくるむように、少し上へ曲がる）
   */
  drawTongue(g, m, tip, S, catchK) {
    const w = 34 * S;
    const wig = Math.sin(this.t * 5) * 1.5 * S * (this.lick ? 0.4 : 1);
    const curl = hill(catchK) * 8 * S;
    const path = () => {
      g.beginPath();
      g.moveTo(m.x - 4 * S, m.y + 1 * S);
      g.bezierCurveTo(m.x - 34 * S, m.y + 10 * S, tip.x + 22 * S, tip.y + 34 * S + wig, tip.x + 3 * S, tip.y + 12 * S);
      g.quadraticCurveTo(tip.x - 2 * S, tip.y + 4 * S, tip.x - curl * 0.2, tip.y - curl);
    };
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.shadowColor = rgba(this.color, 0.6);
    g.shadowBlur = 8;
    g.strokeStyle = TONGUE.line;
    g.lineWidth = w * 0.72 + 2;
    path();
    g.stroke();
    g.shadowBlur = 0;
    g.strokeStyle = TONGUE.mid;
    g.lineWidth = w * 0.72;
    path();
    g.stroke();
    // 舌の先：管より少し幅の広い、平たい面（管に、ぺたり）
    const tg = g.createRadialGradient(tip.x - 3 * S, tip.y - 2 * S - curl, 1, tip.x, tip.y - curl * 0.6, w * 0.62);
    tg.addColorStop(0, TONGUE.light);
    tg.addColorStop(0.7, TONGUE.mid);
    tg.addColorStop(1, TONGUE.deep);
    g.fillStyle = tg;
    g.strokeStyle = TONGUE.line;
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(tip.x, tip.y + 2 * S - curl * 0.6, w * 0.56, w * 0.42, 0, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // まん中のくぼみと、つや
    g.strokeStyle = rgba(TONGUE.deep, 0.8);
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(m.x - 12 * S, m.y + 3 * S);
    g.bezierCurveTo(m.x - 34 * S, m.y + 10 * S, tip.x + 20 * S, tip.y + 32 * S + wig, tip.x + 2 * S, tip.y + 8 * S);
    g.stroke();
    g.fillStyle = 'rgba(255, 255, 255, 0.7)';
    g.beginPath();
    g.ellipse(tip.x - w * 0.18, tip.y - 2 * S - curl * 0.6, w * 0.16, w * 0.08, -0.4, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }
}
