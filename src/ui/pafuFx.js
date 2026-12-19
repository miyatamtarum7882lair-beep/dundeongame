// File: src/ui/pafuFx.js
// ぱふぱふのメイド喫茶（2026-12-19。battle/girls/academy/pafuMaid.js）の HUD の演出：
//   左下の 2 つのオーブのすぐ上に、黒いフリルのビキニの大きな胸が浮かんで、左の胸はレベルのオーブへ、右の胸はウェブのオーブへ、
//   交互に、ぱふっ、ぱふっ、と弾むように押しあてられる（管は、谷間の手前に立ったまま）。
//   押しあてられたオーブは、やわらかさに沈んで、中身が、枝管を通って、濃さの管へ送りこまれる（レベルからは白・ウェブのノードは青）。
//   続けるほど、リズムが速くなる。やめると、胸は上がって消えるが、溶けこんだぶんの札は残る。
//   果てたとき：管の先から、ハートが、彼女のほうへ、まとめて流れていく。
//   胸は、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：胸は、遠近で小さめ（オーブ 1 つに、胸が 1 つ）
import { SKIN, PINK, NODE_BLUE, Bits, Jiggle, Stroke, skinGloss, clamp01, easeOut, hill, lerp, pill, rgba, tubeCutout, wobble } from './academyParts.js';

const BIKINI = { fill: '#1b1420', edge: '#3a2c44', frill: '#2a2032' };
const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };
const PEEK = 1.4;
const FLOW = 0.62;      // 枝管を流れて、管へ届くまで
const MOUTH_A = 0.8;    // オーブの口の向き（ななめ上）
import { chestArt, chestLayer, drawChestBase, drawChestBreast } from './chestArt.js';

export class PafuFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;       // 溶けこんだぶんが、残っている（札）
    this.act = false;      // ぱふぱふしている（胸が見える）
    this.k = 0;
    this.t = 0;
    this.color = '#ff9fd0';
    this.left = 0;
    this.n = 0;
    this.melt = 0;
    this.mul = 1;
    this.speed = 1;
    this.hit = { level: 0, web: 0 };   // ぱふっ（1 → 0）
    this.flows = [];       // { t, which, node }
    this.fast = 0;         // 速くなった（1 → 0）
    this.harvest = 0;      // 収穫（1 → 0）
    this.peek = 0;         // ふくれて、揺らすだけ（PEEK → 0）
    this.bits = new Bits();
    this.stroke = new Stroke({ period: 1.0, lag: 0.5 });   // ぱふ、ぱふ、のリズム（左右かわりばんこ。2026-12-20）
    this.jig = new Jiggle({ k: 170, c: 8 });   // 胸のゆれ（2026-12-19）
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.flows.length > 0 || this.bits.length > 0 || this.harvest > 0.01;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: pafu。phase：on・pafu・fast・stop・harvest・pout・off） */
  event({ phase, color = null, which = 'level', n = null, melt = null, node = false, mul = null, speed = null, left = null }) {
    if (color) this.color = color;
    if (n != null) this.n = n;
    if (melt != null) this.melt = melt;
    if (mul != null) this.mul = mul;
    if (speed != null) this.speed = Math.max(1, Math.min(3, speed));
    if (left != null) this.left = left;
    if (phase === 'on') { this.on = true; this.act = true; this.peek = 0; }
    else if (phase === 'pafu') {
      this.on = true;
      this.act = true;
      const w = which === 'web' ? 'web' : 'level';
      this.hit[w] = 1;
      for (let i = 0; i < (node ? 5 : 3); i++) this.flows.push({ t: -0.12 - i * 0.07, which: w, node: Boolean(node) });
      this.puff(w);
    } else if (phase === 'fast') this.fast = 1;
    else if (phase === 'stop') this.act = false;
    else if (phase === 'harvest') { this.harvest = 1; this.burst(); }
    else if (phase === 'pout') { if (!this.act) this.peek = PEEK; }
    else if (phase === 'off') { this.on = false; this.act = false; }
  }

  /** ぱふっ：胸とオーブのあいだから、小さなハートと、白いふわふわ */
  puff(which) {
    const o = this.at?.[which];
    if (!o) return;
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const sp = 40 + Math.random() * 70;
      this.bits.add({ kind: i % 2 ? 'heart' : 'dot', x: o.x + (Math.random() - 0.5) * o.r * 1.5, y: o.y - o.r * 0.86, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 90, life: 0.5 + Math.random() * 0.3, size: i % 2 ? 3.2 : 2.2, color: i % 2 ? PINK.soft : '#ffffff' });
    }
  }

  /** 収穫：管の先から、ハートが、彼女のほうへ */
  burst() {
    const T = this.at?.tip;
    if (!T) return;
    for (let i = 0; i < 16; i++) {
      this.bits.add({ kind: i % 5 === 4 ? 'dot' : 'heart', delay: i * 0.04, x: T.x + (Math.random() - 0.5) * 12, y: T.y, vx: 60 + Math.random() * 90, vy: -150 - Math.random() * 90, g: -30, life: 0.9 + Math.random() * 0.4, size: 3.4 + Math.random() * 2.4, color: i % 5 === 4 ? NODE_BLUE : i % 2 ? PINK.hot : PINK.soft });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.jig.tick(dt);
    this.stroke.tick(dt, this.act, 1 + 0.3 * (this.speed - 1));
    this.peek = Math.max(0, this.peek - dt);
    this.k = clamp01(this.k + (this.act || this.peek > 0 ? 4 : -2.8) * dt);
    const rate = 2.6 + 0.9 * (this.speed - 1);
    this.hit.level = Math.max(0, this.hit.level - dt * rate);
    this.hit.web = Math.max(0, this.hit.web - dt * rate);
    this.fast = Math.max(0, this.fast - dt * 1.2);
    this.harvest = Math.max(0, this.harvest - dt * 0.8);
    for (const f of this.flows) f.t += dt;
    this.flows = this.flows.filter((f) => f.t < FLOW);
    this.bits.update(dt);
  }

  /** ぱふっ、の押しこみ（＋で沈む）：すばやく沈んで、ぷるんと戻る */
  press(which) {
    if (!(this.hit[which] > 0)) return 0;
    const u = 1 - this.hit[which];
    return u < 0.16 ? easeOut(u / 0.16) : wobble((u - 0.16) / 0.84, 2.2);
  }

  /** 押しあてられたオーブ：やわらかさに沈んで、平たくなる */
  squash(which) {
    const p = this.press(which);   // オーブが沈むのは、ほんとうに当たったときだけ（リズムでは、胸だけが動く）
    if (!p) return ONE;
    return { sx: 1 + 0.06 * p, sy: 1 - 0.1 * p, dx: 0, dy: 3.5 * Math.max(0, p) };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, web: { x: number, y: number, r: number }, tube?: object, join?: { x: number, y: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web, tube = null, join = null, labelLeft = null, labelY = null }) {
    if (!level || !web) return;
    const tip = tube ? { x: tube.x + tube.w / 2, y: tube.y } : { x: (level.x + web.x) / 2, y: level.y - level.r - 180 };
    this.at = { level, web, tip };
    // 枝管を流れる、白と青
    const J = join ?? { x: (level.x + web.x) / 2, y: level.y - level.r - 6 };
    for (const f of this.flows) {
      if (f.t < 0) continue;
      const u = f.t / FLOW;
      const o = f.which === 'web' ? web : level;
      const s = f.which === 'web' ? -1 : 1;
      const m = { x: o.x + s * Math.cos(MOUTH_A) * (o.r + 8), y: o.y - Math.sin(MOUTH_A) * (o.r + 8) };
      const up = { x: J.x, y: J.y - 34 };
      const p = u < 0.55 ? { x: lerp(m.x, J.x, u / 0.55), y: lerp(m.y, J.y, u / 0.55) } : { x: lerp(J.x, up.x, (u - 0.55) / 0.45), y: lerp(J.y, up.y, (u - 0.55) / 0.45) };
      g.save();
      g.globalAlpha *= clamp01(u / 0.15) * clamp01((1 - u) / 0.2);
      const c = f.node ? NODE_BLUE : '#fff6fb';
      g.fillStyle = c;
      g.shadowColor = f.node ? NODE_BLUE : this.color;
      g.shadowBlur = 7;
      g.beginPath();
      g.arc(p.x, p.y, f.node ? 3.6 : 2.6, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    if (this.k > 0.01) {
      const a = easeOut(this.k);
      const peek = !this.act && this.peek > 0;
      const R = Math.max(40, level.r * 1.18);
      const jig = peek ? Math.sin((PEEK - this.peek) * 9) * 4 * clamp01(this.peek / PEEK) : 0;
      const side = (o, which, s) => {
        const p = this.press(which);
        const w = this.stroke.at(s);
        const idle = w * R * 0.15;
        return { w, x: o.x - s * 4, y: o.y - o.r - R * 0.6 - 10 + idle + 15 * Math.max(0, p) - 4 * Math.min(0, p) - (1 - a) * 60 - (peek ? 22 : 0) + jig * s, p };
      };
      const L = side(level, 'level', -1);
      const Rr = side(web, 'web', 1);
      {   // 押しつけるたびに、遅れて、たぷん（左右は別々に）
        const J = this.jig.follow(L.y, R, Rr.y);
        L.y += J[0].dy; L.j = J[0];
        Rr.y += J[1].dy; Rr.j = J[1];
      }
      g.save();
      tubeCutout(g, tube, join);
      this.drawBust(g, L, Rr, R, a);
      g.restore();
      // 速くなった：「ぱふぱふぱふ♡」の、小さな弧
      if (this.fast > 0.02) {
        g.save();
        g.globalAlpha *= hill(1 - this.fast) * 0.9;
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1.6;
        g.lineCap = 'round';
        for (const [b, s] of [[L, -1], [Rr, 1]]) {
          for (const r of [R * 1.12, R * 1.24]) {
            g.beginPath();
            g.arc(b.x, b.y, r, s < 0 ? Math.PI * 0.9 : -Math.PI * 0.1, s < 0 ? Math.PI * 1.1 : Math.PI * 0.1);
            g.stroke();
          }
        }
        g.restore();
      }
    }
    // 収穫：管の先の、桃色の光
    if (this.harvest > 0.02 && tube) {
      const gl = g.createRadialGradient(tip.x, tip.y, 2, tip.x, tip.y, 46);
      gl.addColorStop(0, rgba(this.color, 0.75 * this.harvest));
      gl.addColorStop(1, rgba(this.color, 0));
      g.fillStyle = gl;
      g.beginPath();
      g.arc(tip.x, tip.y, 46, 0, Math.PI * 2);
      g.fill();
    }
    this.bits.draw(g);
    if (this.on) {
      const m = `×${this.mul.toFixed(2)}${this.melt > 0 ? `・ノード ${this.melt}` : ''}`;
      pill(g, { left: labelLeft, y: labelY, text: this.act ? `ぱふぱふ ${m}（あと ${Math.max(0, this.left)}）` : `溶けこみ ${m}`, color: this.color, font: this.font });
    }
  }

  /** 黒いフリルのビキニの胸。L・Rr：左右の胸の { x, y, p（押しこみ）}。上（鎖骨から上）は、薄く消える */
  drawBust(g, L, Rr, R, alpha) {
    if (!(alpha > 0.01)) return;
    g.save();
    g.globalAlpha *= alpha;
    const cx = (L.x + Rr.x) / 2;
    const cy = Math.min(L.y, Rr.y);
    const art = chestArt('pafu');
    if (art) {   // 届いた絵（2026-12-20）：土台 → 左右の胸（押しつけた瞬間は、底が平たい形へ）
      drawChestBase(g, art, cx, cy + R * 0.55, (Rr.x - L.x) + R * 2.6);
      for (const [b, s] of [[L, -1], [Rr, 1]]) {
        const p = clamp01(Math.max(0, b.p) + 0.85 * Math.max(0, b.w ?? 0));
        drawChestBreast(g, art, b.x, b.y, R, s, { press: p, sx: (1 + 0.05 * p) * (b.j?.sx ?? 1), sy: (1 - 0.06 * p) * (b.j?.sy ?? 1), glow: rgba(this.color, 0.6), glossDy: -(b.j?.dy ?? 0) * 0.3 });
      }
      g.restore();
      return;
    }
    // 胸もとの肌（上へ薄く消える）
    const fade = g.createLinearGradient(0, cy - R * 2.2, 0, cy + R * 0.2);
    fade.addColorStop(0, rgba(SKIN.mid, 0));
    fade.addColorStop(0.5, rgba(SKIN.mid, 0.95));
    fade.addColorStop(1, rgba(SKIN.shade, 1));
    g.fillStyle = fade;
    g.beginPath();
    g.moveTo(cx - R * 1.2, cy - R * 2.2);
    g.bezierCurveTo(cx - R * 1.3, cy - R * 1.3, L.x - R * 0.98, cy - R * 0.9, L.x - R * 0.95, L.y);
    g.lineTo(Rr.x + R * 0.95, Rr.y);
    g.bezierCurveTo(Rr.x + R * 0.98, cy - R * 0.9, cx + R * 1.3, cy - R * 1.3, cx + R * 1.2, cy - R * 2.2);
    g.closePath();
    g.fill();
    // 首もとの黒いリボン
    g.fillStyle = BIKINI.fill;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(cx, cy - R * 1.52);
      g.lineTo(cx + s * R * 0.3, cy - R * 1.7);
      g.lineTo(cx + s * R * 0.3, cy - R * 1.34);
      g.closePath();
      g.fill();
    }
    // 肩ひも（上へ薄く消える）
    g.strokeStyle = rgba(BIKINI.fill, 0.85);
    g.lineWidth = 2;
    for (const [b, s] of [[L, -1], [Rr, 1]]) {
      g.beginPath();
      g.moveTo(b.x + s * R * 0.55, b.y - R * 0.05);
      g.lineTo(b.x + s * R * 0.5, cy - R * 1.7);
      g.stroke();
    }
    for (const [b, s] of [[L, -1], [Rr, 1]]) {
      const p = Math.max(0, b.p);
      const rx = R * (1 + 0.07 * p) * (b.j?.sx ?? 1);
      const ry = R * (1 - 0.11 * p) * (b.j?.sy ?? 1);
      const gr = g.createRadialGradient(b.x - R * 0.32, b.y - R * 0.44, R * 0.08, b.x, b.y, R * 1.04);
      gr.addColorStop(0, SKIN.light);
      gr.addColorStop(0.48, SKIN.mid);
      gr.addColorStop(0.88, SKIN.shade);
      gr.addColorStop(1, SKIN.deep);
      g.fillStyle = gr;
      g.shadowColor = rgba(this.color, 0.6);
      g.shadowBlur = 10;
      g.beginPath();
      g.ellipse(b.x, b.y, rx, ry, 0, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      // 黒いビキニのカップ（胸の下・外がわを包む）と、フリルのふち
      g.save();
      g.beginPath();
      g.ellipse(b.x, b.y, rx, ry, 0, 0, Math.PI * 2);
      g.clip();
      const ccx = b.x + s * R * 0.34;
      const ccy = b.y + R * 1.02;
      const cup = g.createLinearGradient(0, b.y - R * 0.1, 0, b.y + R);
      cup.addColorStop(0, '#332640');
      cup.addColorStop(1, BIKINI.fill);
      g.fillStyle = cup;
      g.beginPath();
      g.arc(ccx, ccy, R * 1.08, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = BIKINI.frill;
      g.strokeStyle = BIKINI.edge;
      g.lineWidth = 1;
      for (let i = 0; i < 12; i++) {
        const an = -Math.PI + (i / 11) * Math.PI;
        g.beginPath();
        g.arc(ccx + Math.cos(an) * R * 1.08, ccy + Math.sin(an) * R * 1.08, R * 0.11, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }
      // 布のつや
      g.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      g.lineWidth = R * 0.07;
      g.beginPath();
      g.arc(b.x, b.y, R * 0.8, Math.PI * 0.25, Math.PI * 0.5);
      g.stroke();
      // カップのふちの、白いレースの線
      g.strokeStyle = 'rgba(255, 240, 248, 0.55)';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(ccx, ccy, R * 0.95, -Math.PI, 0);
      g.stroke();
      g.restore();
      // 肌のつや
      g.fillStyle = 'rgba(255, 255, 255, 0.55)';
      g.beginPath();
      g.ellipse(b.x - R * 0.34, b.y - R * 0.5, R * 0.22, R * 0.1, -0.55, 0, Math.PI * 2);
      g.fill();
      skinGloss(g, b.x, b.y, R, { side: s });
      // 下のふち（オーブに当たるところ）の、桃色の照り返し
      g.strokeStyle = rgba(PINK.soft, 0.55 + 0.4 * p);
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(b.x, b.y, rx - 1.5, ry - 1.5, 0, Math.PI * 0.2, Math.PI * 0.8);
      g.stroke();
    }
    // 谷間の線
    g.strokeStyle = SKIN.line;
    g.lineWidth = 1.8;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(cx, cy - R * 0.5);
    g.lineTo(cx, cy + R * 0.5);
    g.stroke();
    g.restore();
  }
}
