// File: src/ui/fanServiceFx.js
// ファンサの軽音部アイドル（2026-12-19。battle/girls/academy/fanserviceIdol.js）の HUD の演出：
//   画面の左のはしから、彼女の手（白いフリルの手首）が差しのべられる。ファンサのたびに、ハートの手（指ハート）・手招き・指さし のどれかをして、
//   EXP の札から、経験値が小さなハートになって、ふわっと浮かび上がり、レベルのオーブの左をまわって、手のひらへ吸い寄せられる。
//   推し度は、管の右の札に、星で出す（「推し度 ★★☆☆☆」。いっぱいで「ガチ恋」）。ガチ恋の手招きは、ハートが 2 列。
//   誘いを断ると、指ハートのまま固まって、小さなハートが、しゅんとしぼむ。
//   手の絵（2026-12-20：fan_hand_open・_curl・_heart・_point。docs/fx/motion-prompts.md の 11-2）が届いたら、それを貼る（手招きは、open ⇄ curl を、なめらかに替える）。
//   無いあいだは、コードの絵。ステージの上から差しのべる手なので、遠近で小さめ
import { drawFxAt, drawFxMorph, fxImg, fxPreload } from './fxImages.js';

fxPreload('fan_hand_open', 'fan_hand_curl', 'fan_hand_heart', 'fan_hand_point');   // 先に読みこむ
import { SKIN, PINK, Bits, easeInOut, easeOut, hill, heart, pill, quadAt, rgba } from './academyParts.js';
import { clamp01 } from '../core/util.js';

const ACT = 1.5;      // ひとつのファンサを見せている時間
const FLY = 0.95;     // ハートが、手のひらへ届くまで
const WINK = 1.7;     // 固まっている時間
// 届いた絵（768×512。4 枚とも、手首のカフスが同じ場所）：倍率（手の大きさ 1 のとき）と、手のひらのまん中（画像の画素）
const ART = { s: 0.14, px: 425, py: 315 };

export class FanServiceFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;
    this.t = 0;
    this.color = '#ff8fc0';
    this.oshi = 0;
    this.max = 5;
    this.kind = 'heart';
    this.act = 0;        // ファンサの動き（ACT → 0）
    this.rows = 1;
    this.fly = [];       // { t, delay, lane, from }：EXP から手のひらへ流れるハート
    this.pop = 0;        // 推し度が上がった（1 → 0）
    this.cool = 0;       // 冷めた（1 → 0）
    this.wink = 0;       // 断られて、固まる（WINK → 0）
    this.glow = 0;       // 手のひらに届いた（1 → 0）
    this.got = 0;        // 手のひらに届いたハートの数
    this.bits = new Bits();
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.fly.length > 0 || this.bits.length > 0;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: fanService。phase：on・fan・oshi・cool・wink・off） */
  event({ phase, color = null, kind = null, oshi = null, max = null, rows = 1 }) {
    if (color) this.color = color;
    const before = this.oshi;
    if (max != null && max > 0) this.max = max;
    if (oshi != null) this.oshi = Math.max(0, oshi);
    if (phase === 'on') this.on = true;
    else if (phase === 'fan') {
      this.on = true;
      this.kind = kind ?? 'heart';
      this.act = ACT;
      this.rows = Math.max(1, rows);
      const n = 5 + Math.min(5, this.oshi);   // 推し度が高いほど、ハートが多い
      for (let r = 0; r < this.rows; r++) {
        for (let i = 0; i < n; i++) this.fly.push({ t: 0, delay: 0.3 + i * 0.08 + r * 0.04, lane: this.rows > 1 ? (r ? 1 : -1) : 0, from: Math.random() });
      }
      if (this.oshi > before) this.pop = 1;
    } else if (phase === 'oshi') { this.on = true; this.pop = 1; }
    else if (phase === 'cool') this.cool = 1;
    else if (phase === 'wink') { this.wink = WINK; this.kind = 'heart'; this.act = 0; }
    else if (phase === 'off') this.on = false;
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.k = clamp01(this.k + (this.on || this.wink > 0 ? 4 : -3) * dt);
    this.act = Math.max(0, this.act - dt);
    this.pop = Math.max(0, this.pop - dt * 1.4);
    this.cool = Math.max(0, this.cool - dt * 1.2);
    this.wink = Math.max(0, this.wink - dt);
    this.glow = Math.max(0, this.glow - dt * 3);
    let arrived = 0;
    for (const f of this.fly) {
      if (f.delay > 0) f.delay -= dt;
      else if ((f.t += dt) >= FLY) arrived += 1;
    }
    if (arrived) {
      this.fly = this.fly.filter((f) => f.t < FLY);
      this.glow = 1;
      this.got += arrived;
      const p = this.at?.palm;
      if (p) for (let i = 0; i < arrived; i++) this.bits.add({ kind: 'dot', x: p.x + (Math.random() - 0.5) * 14, y: p.y + (Math.random() - 0.5) * 10, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 40, g: 60, life: 0.4, size: 1.8, color: '#ffffff' });
    }
    this.bits.update(dt);
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, exp?: { x: number, y: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, exp = null, labelLeft = null, labelY = null }) {
    if (!level) return;
    const S = level.r / 42;
    const HS = S * 1.3;   // 手の大きさ（ステージの上から差しのべる手：遠近で小さめ。指さしの先が、堕ち度のハートの列に かからないくらい）
    const palm = { x: level.x - level.r * 0.66, y: level.y - level.r - 64 * S };   // レベルのオーブの左上（堕ち度のハートの列の左）
    this.at = { palm };
    const src = exp ?? { x: level.x, y: level.y + level.r + 18 };
    if (this.k > 0.01) this.drawHand(g, palm, HS, easeOut(this.k));
    // EXP から、手のひらへ：小さなハートが、ふわっと浮かんで、オーブの左をまわって流れる
    for (const f of this.fly) {
      if (f.delay > 0) continue;
      const u = f.t / FLY;
      const e = easeInOut(u);
      const from = { x: src.x + (f.from - 0.5) * 56 * S, y: src.y - 8 * S };
      const mid = { x: level.x - level.r * 1.02 + f.lane * 7 * S, y: level.y - level.r * 0.05 };
      const p = quadAt(from, mid, { x: palm.x + f.lane * 5 * S, y: palm.y + 2 * S }, e);
      const sway = Math.sin(u * 9 + f.from * 6) * 3 * S * (1 - u);
      g.save();
      g.globalAlpha *= clamp01(u / 0.15) * clamp01((1 - u) / 0.12 + 0.35);
      g.shadowColor = this.color;
      g.shadowBlur = 6;
      heart(g, p.x + sway, p.y, (3.2 + 1.3 * hill(u)) * S, f.lane ? PINK.hot : PINK.main);
      g.restore();
    }
    this.bits.draw(g);
    if (this.on) {
      const full = this.oshi >= this.max;
      const stars = '★'.repeat(Math.min(this.max, this.oshi)) + '☆'.repeat(Math.max(0, this.max - this.oshi));
      pill(g, { left: labelLeft, y: labelY, text: `${full ? 'ガチ恋' : '推し度'} ${stars}`, color: full ? PINK.hot : this.color, font: this.font });
    }
  }

  /** 手。palm：手のひらのまん中。手首は、左の画面のはしへ、薄く消える（白いフリルのカフス） */
  drawHand(g, palm, S, alpha) {
    const acting = this.act > 0;
    const a = acting ? 1 - this.act / ACT : 0;                 // ファンサの動きの進み 0 → 1
    const frozen = this.wink > 0 && !acting;
    const kind = acting ? this.kind : frozen ? 'heart' : 'idle';
    g.save();
    g.globalAlpha *= alpha;
    g.translate(palm.x - (1 - alpha) * 40 * S, palm.y + Math.sin(this.t * 2.2) * 1.2);
    g.scale(S, S);
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const open = fxImg('fan_hand_open');
    const pose = kind === 'heart' ? fxImg('fan_hand_heart') : kind === 'point' ? fxImg('fan_hand_point') : open;
    if (open && pose) {   // 届いた絵
      if (this.glow > 0.01) {
        const gl = g.createRadialGradient(0, 0, 2, 0, 0, 34);
        gl.addColorStop(0, rgba(this.color, 0.7 * this.glow));
        gl.addColorStop(1, rgba(this.color, 0));
        g.fillStyle = gl;
        g.beginPath();
        g.arc(0, 0, 34, 0, Math.PI * 2);
        g.fill();
      }
      g.shadowColor = rgba(this.color, 0.7);
      g.shadowBlur = 6;
      const put = (m) => drawFxAt(g, m, 0, 0, ART.s, ART.px, ART.py);
      if (kind === 'idle') { g.rotate(Math.sin(this.t * 3.2) * 0.1); put(open); }
      else if (kind === 'beckon') drawFxMorph(g, open, fxImg('fan_hand_curl'), 0.5 - 0.5 * Math.cos(a * Math.PI * 2 * 3), put);   // おいで、おいで、を 3 回
      else if (kind === 'point') { const kick = a < 0.18 ? hill(a / 0.18) * 3 : 0; g.translate(kick, -kick * 0.6); put(pose); }
      else { if (frozen) g.globalAlpha *= 0.8; else g.scale(1 + 0.04 * Math.sin(this.t * 11), 1 + 0.04 * Math.sin(this.t * 11)); put(pose); }
      g.restore();
      return;
    }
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
    // 手首（左へ、薄く消える）
    const wr = g.createLinearGradient(-22, 0, -72, 0);
    wr.addColorStop(0, rgba(SKIN.mid, 1));
    wr.addColorStop(1, rgba(SKIN.mid, 0));
    g.fillStyle = wr;
    g.beginPath();
    g.roundRect(-74, -9, 62, 20, 8);
    g.fill();
    // 白いフリルのカフス（彼女の色のリボン）
    g.fillStyle = '#ffffff';
    g.strokeStyle = 'rgba(214, 150, 188, 0.75)';
    g.lineWidth = 1;
    g.beginPath();
    g.roundRect(-40, -13, 13, 28, 4);
    g.fill();
    g.stroke();
    for (let i = 0; i < 4; i++) {
      g.beginPath();
      g.arc(-26, -10 + i * 7.2, 4.4, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.fillStyle = this.color;
    g.fillRect(-37, -13, 3, 28);
    // 手のひらに届いたときの光
    if (this.glow > 0.01) {
      const gl = g.createRadialGradient(0, 0, 2, 0, 0, 30);
      gl.addColorStop(0, rgba(this.color, 0.7 * this.glow));
      gl.addColorStop(1, rgba(this.color, 0));
      g.fillStyle = gl;
      g.beginPath();
      g.arc(0, 0, 30, 0, Math.PI * 2);
      g.fill();
    }
    const palmShape = () => {
      const gr = g.createRadialGradient(-5, -5, 2, 0, 0, 22);
      gr.addColorStop(0, SKIN.light);
      gr.addColorStop(0.65, SKIN.mid);
      gr.addColorStop(1, SKIN.shade);
      g.fillStyle = gr;
      g.strokeStyle = SKIN.line;
      g.lineWidth = 1;
      g.beginPath();
      g.ellipse(0, 0, 17, 15, 0, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    };
    const BASE = [-11, -3.7, 3.6, 10.6];   // 4 本の指の付け根（人さし指 〜 小指）
    const LEN = [21, 24, 22, 17];
    const stubs = (from) => {   // にぎった指（短く、まるく）
      for (let i = from; i < 4; i++) finger([[BASE[i], -9], [BASE[i] + 0.6, -14]], 7.4, SKIN.shade);
    };
    if (kind === 'idle') {
      // ひらいた手を、小さく、ひらひら
      const wave = Math.sin(this.t * 3.2) * 0.12;
      g.rotate(wave);
      finger([[-13, 3], [-24, -4], [-29, -11]], 8.4);   // 親指
      for (let i = 0; i < 4; i++) finger([[BASE[i], -9], [BASE[i] + (i - 1.5) * 1.6, -11 - LEN[i] * 0.55], [BASE[i] + (i - 1.5) * 2.6, -11 - LEN[i]]], 7.4);
      palmShape();
    } else if (kind === 'beckon') {
      // 手招き：4 本の指が、おいで、おいで、と手のひらへ折れる
      const c = 0.5 - 0.5 * Math.cos(a * Math.PI * 2 * 3);
      finger([[-13, 3], [-24, -3], [-28, -10]], 8.4);
      palmShape();
      for (let i = 0; i < 4; i++) {
        const L = LEN[i];
        finger([[BASE[i], -9], [BASE[i], -11 - L * 0.55 * (1 - 0.35 * c)], [BASE[i] + 0.8, -11 - L * (1 - 0.8 * c)]], 7.4, c > 0.5 ? SKIN.light : SKIN.mid);
      }
      // 「おいで」の小さな弧
      g.strokeStyle = rgba('#ffffff', 0.7 * hill(a));
      g.lineWidth = 1.4;
      for (const r of [30, 37]) {
        g.beginPath();
        g.arc(0, -14, r, -Math.PI * 0.72, -Math.PI * 0.28);
        g.stroke();
      }
    } else if (kind === 'point') {
      // 指さし：人さし指が、右上（主人公のほう）へ、ばーん
      const kick = a < 0.18 ? hill(a / 0.18) * 3 : 0;
      finger([[-10, -6], [-13, -17], [-11, -25]], 8.4);   // 親指は上へ
      palmShape();
      stubs(1);
      const tip = [9 + 24 * 0.83 + kick, -8 - 24 * 0.56 - kick * 0.6];
      finger([[6, -8], [9 + 12 * 0.83, -8 - 12 * 0.56], tip], 7.8);
      g.fillStyle = rgba(PINK.soft, 0.95);
      g.beginPath();
      g.ellipse(tip[0] - 0.6, tip[1] + 0.4, 2.8, 3.3, 0.95, 0, Math.PI * 2);
      g.fill();
      // 指先の、きらっ
      const sp = hill(clamp01((a - 0.05) / 0.5));
      if (sp > 0.02) {
        g.save();
        g.translate(tip[0] + 6, tip[1] - 4);
        g.rotate(this.t * 2);
        g.fillStyle = rgba('#ffffff', sp);
        g.shadowColor = this.color;
        g.shadowBlur = 8;
        g.beginPath();
        for (let i = 0; i < 8; i++) {
          const r = i % 2 ? 2 : 7.5 * sp + 2;
          const an = (i / 8) * Math.PI * 2;
          g.lineTo(Math.cos(an) * r, Math.sin(an) * r);
        }
        g.closePath();
        g.fill();
        g.restore();
      }
    } else {
      // ハートの手（指ハート）：親指と人さし指を、ちょんと重ねる。その上に、小さなハート
      palmShape();
      stubs(1);
      finger([[4, -9], [8, -20], [12, -28]], 7.6);       // 人さし指
      finger([[-9, -5], [0, -17], [6, -27]], 8.2);       // 親指（人さし指の手前で重なる）
      const droop = frozen ? 1 - this.wink / WINK : 0;   // 断られた：しゅんと、しぼんでいく
      const beat = frozen ? 0 : 1 + 0.16 * Math.sin(this.t * 11);
      const hs = frozen ? 7 * (1 - 0.45 * droop) : (6.5 + 2.5 * hill(clamp01(a * 2.2))) * beat;
      g.save();
      g.translate(9, -42 + 9 * droop - (frozen ? 0 : 4 * easeOut(clamp01(a * 3))));
      g.rotate(0.5 * droop);
      g.shadowColor = this.color;
      g.shadowBlur = frozen ? 0 : 8;
      heart(g, 0, 0, hs, frozen ? rgba('#c8a0b8', 0.9) : PINK.hot);
      g.shadowBlur = 0;
      g.fillStyle = 'rgba(255, 255, 255, 0.8)';
      g.beginPath();
      g.ellipse(-hs * 0.45, -hs * 0.35, hs * 0.2, hs * 0.13, -0.6, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.restore();
  }
}
