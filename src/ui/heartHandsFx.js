// File: src/ui/heartHandsFx.js
// ハートのお手々のメイド（2026-12-19。battle/girls/academy/heartHandsMaid.js）の HUD の演出：
//   濃さの管の先を、ハートの形に合わせた両手（白い手首のフリル）が、器のように包んで待つ。
//   毎ターン、指さきが、管の先を、ちょん、とつつく（ハートが、きゅっとすぼまる）。
//   その中で果てると、手のひらに白いとろみが溜まって光り、そのあと、手を傾けて口もとへ運ぶ（上へ消える）。
//   誘いを断ると、手のまま、ちょっと下がる（しょんぼり）。
//   手は、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：ハートのまん中は、管の先がちょうど通る幅
import { SKIN, PINK, Bits, easeOut, heart, heartPath, hill, pill, rgba } from './academyParts.js';
import { fxImg, fxPreload, drawFxMorph } from './fxImages.js';
import { clamp01, lerp } from '../core/util.js';

fxPreload('heart_hands', 'heart_hands_close');   // 届いた絵（2026-12-20（2）。両手で 1 枚・768×512。ハートの穴は、まん中の列の y = 158〜407）。先に読みこむ

const FRILL = { light: '#ffffff', shade: '#dfe8f6', line: 'rgba(140, 160, 200, 0.7)' };

export class HeartHandsFx {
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
    this.pokeT = 0;        // ちょん（1 → 0）
    this.sadT = 0;         // しょんぼり（1 → 0）
    this.catching = false; // 手のひらに溜まっている
    this.fill = 0;         // 溜まり 0〜1
    this.drink = null;     // { t }：口もとへ運ぶ
    this.bits = new Bits();
    this.at = null;
  }

  active() {
    return this.k > 0.01 || Boolean(this.drink) || this.bits.length > 0;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: heartHands。phase：on・tick・poke・catch・drink・sad・off） */
  event({ phase, color = null, left = null }) {
    if (color) this.color = color;
    if (left != null) this.left = left;
    if (phase === 'on') { this.on = true; this.catching = false; this.fill = 0; this.drink = null; }
    else if (phase === 'poke') { this.pokeT = 1; this.spark(3); }
    else if (phase === 'catch') { this.catching = true; this.spark(12); }
    else if (phase === 'drink') { if (this.k > 0.01) this.drink = { t: 0 }; this.on = false; }
    else if (phase === 'sad') this.sadT = 1;
    else if (phase === 'off') { this.on = false; }
  }

  spark(n) {
    const c = this.at;
    if (!c) return;
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const sp = 30 + Math.random() * 70;
      this.bits.add({ kind: i % 3 === 2 ? 'drop' : 'heart', x: c.x + (Math.random() - 0.5) * 16, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 110, life: 0.7 + Math.random() * 0.4, size: 2.4 + Math.random() * 2, color: i % 2 ? this.color : PINK.pale });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    const show = this.on || Boolean(this.drink) || this.sadT > 0.25;   // しょんぼりは、包んでいなくても、手を見せる
    this.k = clamp01(this.k + (show ? 3.2 : -2.6) * dt);
    this.pokeT = Math.max(0, this.pokeT - dt * 3.2);
    this.sadT = Math.max(0, this.sadT - dt * 0.7);
    if (this.catching) this.fill = clamp01(this.fill + dt * 1.1);
    if (this.drink && (this.drink.t += dt) > 1.5) { this.drink = null; this.catching = false; this.fill = 0; this.k = 0; }
    if (!show && this.k <= 0.01) { this.catching = false; this.fill = 0; }
    this.bits.update(dt);
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ tube: { x: number, y: number, w: number, h: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { tube, labelLeft = null, labelY = null }) {
    if (!tube) return;
    const S = Math.max(0.8, tube.w / 30) * 1.25;   // 管が約 13cm：ハートの穴は 4cm ほど
    const c = { x: tube.x + tube.w / 2, y: tube.y + 9 * S };
    this.at = { x: c.x, y: tube.y - 2 };
    if (this.k > 0.01) {
      const a = easeOut(this.k);
      const dr = this.drink ? this.drink.t : null;
      const lift = dr != null ? easeOut(dr / 0.9) : 0;           // 口もとへ（右上へ）
      const tilt = dr != null ? -0.55 * easeOut(dr / 0.6) : 0;
      const fade = dr != null ? clamp01(1 - (dr - 0.9) / 0.5) : 1;
      const breathe = 1 + 0.015 * Math.sin(this.t * 2.2);
      const squeeze = 1 - 0.1 * hill(1 - this.pokeT) * (this.pokeT > 0 ? 1 : 0);   // ちょん：きゅっとすぼまる
      g.save();
      g.globalAlpha *= a * fade;
      g.translate(c.x + lift * 34 * S, c.y - lift * 70 * S + 5 * S * this.sadT * hill(this.sadT));
      g.rotate(tilt);
      g.scale(S * breathe, S * breathe);
      // 手のひらに溜まった白いとろみ（ハートの穴の中）
      if (this.fill > 0.01) this.drawPool(g);
      const open = (1 - a) * 42;   // 出てくる・ほどける：左右へ
      const im = fxImg('heart_hands');
      if (im) {   // 届いた絵：穴のまん中を、コードの絵の穴（0, 9）に合わせる。ちょん、で、すぼめた形（_close）へ
        const s = 0.165 * (1 + 0.12 * (1 - a));
        g.save();
        g.rotate(0.05 * this.sadT * hill(this.sadT));
        g.shadowColor = rgba(this.color, 0.6);
        g.shadowBlur = 8;
        drawFxMorph(g, im, fxImg('heart_hands_close'), (1 - squeeze) / 0.1, (m) => g.drawImage(m.im, -384 * s, 9 - 283 * s, m.w * s, m.h * s));
        g.restore();
      } else for (const side of [-1, 1]) {
        g.save();
        g.scale(side, 1);
        g.translate(open - 22 * (1 - squeeze), 0);   // ちょん：内へ寄る
        g.rotate(0.07 * this.sadT * hill(this.sadT));
        this.drawHand(g, squeeze);
        g.restore();
      }
      // 受け止めた光
      if (this.catching) {
        const gl = g.createRadialGradient(0, 10, 2, 0, 10, 44);
        gl.addColorStop(0, rgba('#ffffff', 0.5 * this.fill));
        gl.addColorStop(1, rgba(this.color, 0));
        g.fillStyle = gl;
        g.beginPath();
        g.arc(0, 10, 44, 0, Math.PI * 2);
        g.fill();
      }
      g.restore();
      // ちょん：管の先の、小さな輪
      if (this.pokeT > 0.02) {
        const u = 1 - this.pokeT;
        g.save();
        g.globalAlpha *= a * (1 - u);
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1.6;
        g.beginPath();
        g.ellipse(c.x, tube.y + 2, (5 + 13 * u) * S, (3 + 7 * u) * S, 0, 0, Math.PI * 2);
        g.stroke();
        heart(g, c.x, tube.y - (4 + 12 * u) * S, 3.4 * S, this.color);
        g.restore();
      }
    }
    this.bits.draw(g);
    this.drawLabel(g, { labelLeft, labelY });
  }

  /** 札（管が揺れているときは、まとめ役が、揺らさずに描く） */
  drawLabel(g, { labelLeft = null, labelY = null }) {
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `ハートのお手々（あと ${this.left}）`, color: this.color, font: this.font });
  }

  /** ハートの穴の中に溜まる、白いとろみ（下から満ちる） */
  drawPool(g) {
    g.save();
    heartPath(g, 0, 8, 17);
    g.clip();
    const top = lerp(30, -8, this.fill);
    const wave = Math.sin(this.t * 4) * 1.2;
    const gr = g.createLinearGradient(0, top, 0, 30);
    gr.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    gr.addColorStop(1, rgba(PINK.pale, 0.95));
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(-30, top + wave);
    g.quadraticCurveTo(0, top - wave * 2, 30, top + wave);
    g.lineTo(30, 34);
    g.lineTo(-30, 34);
    g.closePath();
    g.fill();
    g.restore();
  }

  /**
   * 右の手（左は、鏡写し）。まん中（0,0）の左右に、指と親指で、ハートの半分を作る：
   *   人さし指〜小指は、上へ回って、まん中の上のくぼみで、向こうの手の指先と合わさる。親指は、下へ回って、ハートのとがった先で合わさる。
   *   squeeze：すぼまり（1 でふつう。小さいほど、内へ寄る）
   */
  drawHand(g, squeeze) {
    const q = squeeze;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // 手首の白いフリル（外・下）
    g.save();
    g.translate(51, 43);
    g.rotate(0.62);
    for (let i = -2; i <= 2; i++) {
      g.fillStyle = i % 2 ? FRILL.shade : FRILL.light;
      g.strokeStyle = FRILL.line;
      g.lineWidth = 0.8;
      g.beginPath();
      g.ellipse(i * 6.2, 2 + Math.abs(i) * 0.8, 5.2, 7.4, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.fillStyle = rgba(this.color, 0.9);
    g.beginPath();
    g.roundRect(-15, -5.5, 30, 4.2, 2);
    g.fill();
    g.restore();
    // 手の甲
    const palm = g.createRadialGradient(30, 12, 2, 36, 20, 26);
    palm.addColorStop(0, SKIN.light);
    palm.addColorStop(0.6, SKIN.mid);
    palm.addColorStop(1, SKIN.shade);
    g.fillStyle = palm;
    g.strokeStyle = SKIN.line;
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(37, 20, 14, 20, 0.3, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    // 指（奥の 3 本は、少しずつ外へずれて重なる。手前が人さし指）
    const tipX = 2 * q;
    for (let i = 3; i >= 0; i--) {
      const off = i * 3.4;
      const w = 12.5 - i * 0.9;
      const path = () => {
        g.beginPath();
        g.moveTo(31 + off * 0.8, 5 - off * 0.3);
        g.bezierCurveTo(39 * q + off, -28 - off * 0.5, 14 * q + off * 0.8, -37 - off * 0.6, tipX + off * 0.5, -15 - off * 0.9);
      };
      g.strokeStyle = SKIN.line;
      g.lineWidth = w + 1.6;
      path();
      g.stroke();
      g.strokeStyle = i ? SKIN.shade : SKIN.mid;
      g.lineWidth = w;
      path();
      g.stroke();
      if (!i) {
        g.strokeStyle = rgba(SKIN.light, 0.9);
        g.lineWidth = w * 0.34;
        g.beginPath();
        g.moveTo(32, 2);
        g.bezierCurveTo(40 * q, -26, 16 * q, -34, tipX + 3, -19);
        g.stroke();
      }
    }
    // 親指（下へ回って、ハートの先で合わさる）
    const thumb = () => {
      g.beginPath();
      g.moveTo(26, 23);
      g.bezierCurveTo(24 * q, 35, 11 * q, 40, 1.5 * q, 33.5);
    };
    g.strokeStyle = SKIN.line;
    g.lineWidth = 12.6;
    thumb();
    g.stroke();
    g.strokeStyle = SKIN.mid;
    g.lineWidth = 11;
    thumb();
    g.stroke();
    g.strokeStyle = rgba(SKIN.light, 0.85);
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(24, 25);
    g.bezierCurveTo(21 * q, 33, 11 * q, 36, 4 * q, 32);
    g.stroke();
    // 指先の、桃色のつめ
    g.fillStyle = rgba(PINK.soft, 0.95);
    g.beginPath();
    g.ellipse(tipX + 2.2, -17.5, 3.1, 4, -0.5, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(3.4 * q, 33, 3.2, 2.6, 0.2, 0, Math.PI * 2);
    g.fill();
  }
}
