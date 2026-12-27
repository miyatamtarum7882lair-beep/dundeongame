// File: src/ui/stringPullFx.js
// 糸引きの数学教師（2026-12-19。battle/girls/academy/stringSensei.js）の HUD の演出：
//   素手の指先（親指と人さし指）が、濃さの管の先を、ちょんとつまむ。指が、右上へ、ゆっくり離れていくと、
//   管の先から、白いとろみが、糸を引いて長くのびる（濃いほど、太い。のびるほど、細く、たるむ）。
//   のびきった糸を、口もとへたぐり寄せて、ちゅるん、とすする：糸が、管の先から離れて、くちびるへ吸いこまれる。
//   すすったあと、糸の長さ（cm）が、チョークの字で出る（3 本目からは「前回より長い♡」）。
//   離れると、糸は、まん中で、ぷつんと切れて、半分は管に戻る。誘いを断ると、指先をくちびるにあてて「しー」。
//   手・くちびるは、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：指の太さは 1.2cm ほど・くちびるは、遠近で小さめ
import { SKIN, PINK, Bits, easeInOut, easeOut, heart, pill, quadAt, rgba } from './academyParts.js';
import { clamp01, lerp } from '../core/util.js';

const SLURP = 1.4;     // たぐり寄せて、すすって、笑うまで
const SNAP = 0.55;
const SHH = 1.5;
const CHALK = 1.9;
const REST = 0.12;     // つまんだだけの、短い糸

export class StringPullFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;
    this.t = 0;
    this.color = '#ff9fd0';
    this.left = 0;
    this.fat = 1;
    this.n = 0;
    this.len = 0;
    this.stretch = REST;   // のびぐあい（めざす）
    this.shown = REST;     // のびぐあい（見えている）
    this.slurp = 0;        // すする（SLURP → 0）
    this.snap = 0;         // 切れる（SNAP → 0）
    this.snapAt = 0;
    this.shh = 0;          // しー（SHH → 0）
    this.chalk = null;     // { text, longer, t }
    this.bits = new Bits();
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.slurp > 0 || this.snap > 0 || Boolean(this.chalk) || this.bits.length > 0;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: stringPull。phase：pinch・stretch・slurp・snap・shh・off） */
  event({ phase, color = null, left = null, fat = null, k = null, len = null, n = null, longer = false }) {
    if (color) this.color = color;
    if (left != null) this.left = left;
    if (fat != null) this.fat = Math.max(1, Math.min(3, fat));
    if (n != null) this.n = n;
    if (phase === 'pinch') { this.on = true; this.stretch = REST; this.shown = 0; this.slurp = 0; this.snap = 0; this.shh = 0; }
    else if (phase === 'stretch') { this.on = true; this.stretch = REST + (1 - REST) * clamp01(k ?? 0.5); }
    else if (phase === 'slurp') {
      this.on = true;
      this.stretch = 1;
      this.shown = Math.max(this.shown, 0.8);
      this.slurp = SLURP;
      if (len != null) { this.len = len; this.chalk = { text: `${len}cm`, longer: Boolean(longer), t: -SLURP * 0.72 }; }
    } else if (phase === 'snap') { this.snap = SNAP; this.snapAt = Math.max(this.shown, 0.3); this.slurp = 0; this.spray(); }
    else if (phase === 'shh') { if (!this.on) this.shh = SHH; }
    else if (phase === 'off') this.on = false;
  }

  /** 切れた所の、小さな雫 */
  spray() {
    const A = this.at;
    if (!A) return;
    const m = quadAt(A.tip, A.ctrl, A.pinch, 0.5);
    for (let i = 0; i < 5; i++) this.bits.add({ kind: 'drop', x: m.x, y: m.y, vx: (Math.random() - 0.5) * 120, vy: -30 - Math.random() * 60, g: 420, life: 0.6, size: 2.2 + Math.random() * 1.4, color: '#fff6fb' });
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.shh = Math.max(0, this.shh - dt);
    this.k = clamp01(this.k + (this.on || this.shh > 0 || this.slurp > 0 || this.snap > 0 ? 4 : -3) * dt);
    this.shown += (this.stretch - this.shown) * Math.min(1, dt * (this.stretch > this.shown ? 1.6 : 5));
    if (this.slurp > 0) {
      const before = this.slurp;
      this.slurp = Math.max(0, this.slurp - dt);
      const edge = SLURP * 0.28;   // すすりきった
      if (before > edge && this.slurp <= edge) {
        const L = this.at?.lips;
        if (L) for (let i = 0; i < 6; i++) this.bits.add({ kind: 'heart', x: L.x + (Math.random() - 0.5) * 20, y: L.y - 4, vx: (Math.random() - 0.5) * 70, vy: -60 - Math.random() * 50, g: 60, life: 0.7, size: 3 + Math.random() * 1.6, color: i % 2 ? PINK.soft : PINK.main });
      }
      if (this.slurp <= 0) { this.stretch = REST; this.shown = 0; }   // つぎの糸を、つまみなおす
    }
    this.snap = Math.max(0, this.snap - dt);
    if (this.chalk && (this.chalk.t += dt) > CHALK) this.chalk = null;
    this.bits.update(dt);
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ tube: { x: number, y: number, w: number, h: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { tube, labelLeft = null, labelY = null }) {
    if (tube) this.drawScene(g, tube);
    this.drawLabel(g, { labelLeft, labelY });
  }

  /** 札（管が揺れても、札は揺らさない。ui/academyFx.js） */
  drawLabel(g, { labelLeft = null, labelY = null }) {
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `糸引き（あと ${Math.max(0, this.left)}）${this.n > 0 ? `・${this.len}cm` : ''}`, color: this.color, font: this.font });
  }

  drawScene(g, tube) {
    const S = Math.max(0.8, tube.w / 30);
    const tip = { x: tube.x + tube.w / 2, y: tube.y - 1 };
    const lips = { x: tip.x + 142 * S, y: tip.y - 46 * S };
    const far = { x: tip.x + 112 * S, y: tip.y - 38 * S };     // のびきった指先
    const near = { x: tip.x + 4 * S, y: tip.y - 5 * S };       // 管の先を、つまんでいる
    const su = this.slurp > 0 ? 1 - this.slurp / SLURP : -1;   // すする動きの進み（0〜1。していなければ −1）
    const shh = !this.on && this.shh > 0 && su < 0;
    // 指先の場所
    let pinch = { x: lerp(near.x, far.x, this.shown), y: lerp(near.y, far.y, this.shown) };
    const mouth = { x: lips.x - 14 * S, y: lips.y + 7 * S };   // くちびるの手前
    if (su >= 0) {
      if (su < 0.25) { const e = easeInOut(su / 0.25); pinch = { x: lerp(far.x, mouth.x, e), y: lerp(far.y, mouth.y, e) }; }
      else if (su < 0.78) pinch = mouth;
      else { const e = easeInOut((su - 0.78) / 0.22); pinch = { x: lerp(mouth.x, near.x, e), y: lerp(mouth.y, near.y, e) }; }
    } else if (shh) pinch = { x: lips.x - 2 * S, y: lips.y + 12 * S };
    const sagK = su >= 0 ? 1 : this.shown;
    const ctrl = { x: (tip.x + pinch.x) / 2, y: (tip.y + pinch.y) / 2 + (8 + 16 * sagK) * S };
    this.at = { tip, ctrl, pinch, lips };
    if (!(this.k > 0.01)) { this.drawRest(g, lips, S); return; }
    const a = easeOut(this.k);
    g.save();
    g.globalAlpha *= a;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // くちびる（すするとき・しー、のとき）
    const lipK = su >= 0 ? clamp01(su / 0.2) * clamp01((1 - su) / 0.12) : shh ? clamp01(this.shh / 0.3) * clamp01((SHH - this.shh) / 0.25) : 0;
    if (lipK > 0.01) {
      const purse = su >= 0.25 && su < 0.72 ? 1 : su >= 0.72 ? clamp01(1 - (su - 0.72) / 0.1) : shh ? 0.5 : 0;
      this.drawLips(g, lips.x, lips.y, 36 * S, purse, lipK);
    }
    // 糸
    let from = 0;        // 糸の、管がわの端（0：管の先。すすられると、くちびるへ寄る）
    let to = 1;
    let show = !shh;
    if (su >= 0) {
      if (su >= 0.25 && su < 0.72) from = easeInOut((su - 0.25) / 0.47);
      else if (su >= 0.72) show = false;
    }
    if (this.snap > 0) {
      const u = 1 - this.snap / SNAP;
      this.strand(g, tip, ctrl, pinch, 0, 0.5 * (1 - easeOut(u)), S);          // 管がわの半分は、管へ戻る
      this.strand(g, tip, ctrl, pinch, 1 - 0.5 * (1 - easeOut(u)), 1, S);      // 指がわの半分は、指へ
      show = false;
    }
    if (show && (this.on || su >= 0)) this.strand(g, tip, ctrl, pinch, from, to, S);
    // 手（すするときは、くちびるの下へ回って、糸の端を差し出す：くちびるを隠さない）
    const turnK = su < 0 ? 0 : su < 0.25 ? easeInOut(su / 0.25) : su < 0.78 ? 1 : 1 - easeInOut((su - 0.78) / 0.22);
    this.drawHand(g, pinch, S, shh, 1.25 * turnK);
    g.restore();
    this.drawRest(g, lips, S);
  }

  /** 粒と、チョークの字 */
  drawRest(g, lips, S) {
    this.bits.draw(g);
    const c = this.chalk;
    if (c && c.t >= 0) {
      const u = c.t / CHALK;
      g.save();
      g.globalAlpha *= clamp01(u / 0.1) * clamp01((1 - u) / 0.25);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const x = lips.x + 2 * S;
      const y = lips.y - 34 * S;
      g.font = `bold ${Math.round(15 * S)}px ${this.font}`;
      g.lineWidth = 3;
      g.strokeStyle = 'rgba(30, 40, 34, 0.85)';
      g.strokeText(c.text, x, y);
      g.fillStyle = 'rgba(255, 255, 255, 0.95)';
      g.fillText(c.text, x, y);
      // チョークの下線
      g.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(x - 20 * S, y + 10 * S);
      g.lineTo(x - 20 * S + 40 * S * clamp01(u / 0.2), y + 9 * S);
      g.stroke();
      if (c.longer) {
        g.font = `bold ${Math.round(10 * S)}px ${this.font}`;
        g.lineWidth = 3;
        g.strokeStyle = 'rgba(30, 40, 34, 0.85)';
        g.strokeText('前回より長い♡', x, y + 22 * S);
        g.fillStyle = PINK.soft;
        g.fillText('前回より長い♡', x, y + 22 * S);
      }
      g.restore();
    }
  }

  /** 白いとろみの糸：tip から pinch へ、たるんだ線の、from〜to のぶん。のびるほど細い。濃いほど太い */
  strand(g, tip, ctrl, pinch, from, to, S) {
    if (!(to - from > 0.01)) return;
    const N = 22;
    const pts = [];
    for (let i = 0; i <= N; i++) {
      const u = lerp(from, to, i / N);
      pts.push(quadAt(tip, ctrl, pinch, u));
    }
    const long = Math.hypot(pinch.x - tip.x, pinch.y - tip.y) / (118 * S);
    const w = lerp(4.2, 1.7, clamp01(long)) * (0.75 + 0.3 * this.fat) * S;
    const path = () => { g.beginPath(); g.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y); };
    g.save();
    g.strokeStyle = rgba(this.color, 0.55);
    g.lineWidth = w + 2;
    g.shadowColor = this.color;
    g.shadowBlur = 6;
    path();
    g.stroke();
    g.shadowBlur = 0;
    g.strokeStyle = 'rgba(255, 250, 253, 0.96)';
    g.lineWidth = w;
    path();
    g.stroke();
    // とろみの玉（糸を、ゆっくり すべる）
    for (const [base, r] of [[0.32, 1.5], [0.68, 1.15]]) {
      const u = base + Math.sin(this.t * 1.6 + base * 9) * 0.06;
      if (u < from || u > to) continue;
      const q = quadAt(tip, ctrl, pinch, u);
      g.fillStyle = '#ffffff';
      g.beginPath();
      g.ellipse(q.x, q.y + w * 0.3, w * 0.5 * r + 0.8, w * 0.62 * r + 1, 0, 0, Math.PI * 2);
      g.fill();
    }
    // 管の先の、とろみの山
    if (from <= 0.001) {
      g.fillStyle = 'rgba(255, 250, 253, 0.96)';
      g.beginPath();
      g.ellipse(tip.x, tip.y + 1.5 * S, (4 + 1.4 * this.fat) * S, 3 * S, 0, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  /** 素手（白いブラウスの手首）。pinch：親指と人さし指の先が合わさる所。手首は、右上へ薄く消える */
  drawHand(g, pinch, S, shh = false, turn = 0) {
    g.save();
    g.translate(pinch.x, pinch.y);
    g.scale(S, S);
    if (shh) g.rotate(-0.55);
    else if (turn) g.rotate(turn);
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
    // 手首（右上へ、薄く消える）と、白いブラウスのそで口
    const wr = g.createLinearGradient(40, -24, 76, -50);
    wr.addColorStop(0, rgba(SKIN.mid, 1));
    wr.addColorStop(1, rgba(SKIN.mid, 0));
    g.strokeStyle = wr;
    g.lineWidth = 19;
    g.lineCap = 'butt';
    g.beginPath();
    g.moveTo(38, -22);
    g.lineTo(76, -50);
    g.stroke();
    g.strokeStyle = '#ffffff';
    g.lineWidth = 23;
    g.beginPath();
    g.moveTo(52, -32.5);
    g.lineTo(62, -40);
    g.stroke();
    g.strokeStyle = 'rgba(200, 170, 205, 0.8)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(45.5, -42);
    g.lineTo(59, -23.5);
    g.stroke();
    g.lineCap = 'round';
    // 奥の指（中指・薬指・小指）：軽く立てる
    const lift = Math.sin(this.t * 2.1) * 1.2;
    finger([[26, -24], [22, -34], [19, -43 + lift]], 8.2, SKIN.shade);
    finger([[32, -25], [32, -36], [31, -45 + lift * 0.7]], 7.8, SKIN.shade);
    finger([[37, -22], [41, -31], [43, -38 + lift * 0.5]], 6.8, SKIN.shade);
    // 手の甲
    const palm = g.createRadialGradient(26, -19, 2, 30, -15, 20);
    palm.addColorStop(0, SKIN.light);
    palm.addColorStop(0.65, SKIN.mid);
    palm.addColorStop(1, SKIN.shade);
    g.fillStyle = palm;
    g.strokeStyle = SKIN.line;
    g.lineWidth = 1;
    g.beginPath();
    g.ellipse(30, -15, 15.5, 12.5, -0.55, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    if (shh) {
      // しー：人さし指を、まっすぐ立てて、くちびるの前に
      finger([[22, -8], [12, -2], [6, 4]], 8.4, SKIN.shade);          // 親指は、たたむ
      finger([[18, -20], [6, -30], [-6, -40]], 8.8);
    } else {
      // つまむ：人さし指と親指の先が、合わさる
      finger([[19, -21], [8, -13], [1.5, -2.5]], 9);
      finger([[23, -4], [11, 2], [1.5, 2.2]], 9.4);
      // つめ
      g.fillStyle = rgba(PINK.soft, 0.95);
      g.beginPath();
      g.ellipse(3.6, -5.2, 2.6, 3.3, -0.7, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  /** くちびる。purse：0 ほほえみ 〜 1 すぼめて吸う */
  drawLips(g, x, y, w, purse, alpha) {
    const ww = w * (1 - 0.4 * purse);
    const hh = w * 0.3 * (1 + 0.45 * purse);
    const open = hh * 0.16 * (1 + 2.2 * purse);
    g.save();
    g.globalAlpha *= alpha;
    // 口もとの肌（ふちは、薄く消える）
    const sk = g.createRadialGradient(x, y, w * 0.2, x, y, w * 1.05);
    sk.addColorStop(0, rgba(SKIN.mid, 0.95));
    sk.addColorStop(0.6, rgba(SKIN.mid, 0.75));
    sk.addColorStop(1, rgba(SKIN.mid, 0));
    g.fillStyle = sk;
    g.beginPath();
    g.arc(x, y, w * 1.05, 0, Math.PI * 2);
    g.fill();
    g.shadowColor = this.color;
    g.shadowBlur = 8;
    const lip = g.createLinearGradient(0, y - hh, 0, y + hh * 1.2);
    lip.addColorStop(0, '#ff7fa8');
    lip.addColorStop(0.5, '#f0507f');
    lip.addColorStop(1, '#ff8fb4');
    g.fillStyle = lip;
    // 上くちびる
    g.beginPath();
    g.moveTo(x - ww / 2, y);
    g.bezierCurveTo(x - ww * 0.3, y - hh * 0.95, x - ww * 0.1, y - hh * 1.1, x, y - hh * 0.62);
    g.bezierCurveTo(x + ww * 0.1, y - hh * 1.1, x + ww * 0.3, y - hh * 0.95, x + ww / 2, y);
    g.quadraticCurveTo(x, y - open + hh * 0.2, x - ww / 2, y);
    g.closePath();
    g.fill();
    // 下くちびる
    g.beginPath();
    g.moveTo(x - ww / 2, y);
    g.bezierCurveTo(x - ww * 0.32, y + hh * 1.35, x + ww * 0.32, y + hh * 1.35, x + ww / 2, y);
    g.quadraticCurveTo(x, y + open + hh * 0.2, x - ww / 2, y);
    g.closePath();
    g.fill();
    g.shadowBlur = 0;
    // 口の中（すぼめると、小さな丸）
    g.fillStyle = 'rgba(120, 20, 60, 0.9)';
    g.beginPath();
    g.ellipse(x, y + hh * 0.2, ww * (0.3 - 0.16 * purse), Math.max(0.8, open * 0.8), 0, 0, Math.PI * 2);
    g.fill();
    // つや
    g.fillStyle = 'rgba(255, 255, 255, 0.75)';
    g.beginPath();
    g.ellipse(x - ww * 0.14, y + hh * 0.72, ww * 0.1, hh * 0.12, -0.15, 0, Math.PI * 2);
    g.fill();
    if (purse < 0.3) heart(g, x + w * 0.62, y - hh * 1.1, 3.2 * (w / 36), PINK.soft);
    g.restore();
  }
}
