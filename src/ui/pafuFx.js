// File: src/ui/pafuFx.js
// ぱふぱふのメイド喫茶（2026-12-19。battle/girls/academy/pafuMaid.js）の HUD の演出：
//   黒いフリルのビキニの大きな胸が、濃さの管の下のほうを、左右から包む（置き方は ui/tubeBust.js。オーブには、乗せない。2026-12-20）。
//   左の胸、右の胸が、かわりばんこに、ぱふっ、ぱふっ、と弾みながら、管をこすり上げる（管の中身が、濃くなる。谷間の上から、ハート）。
//   ウェブのノードが溶けこむ回は、青い粒が、ウェブの枝管を通って、濃さの管へ送りこまれる。
//   続けるほど、リズムが速くなる。やめると、胸は上がって消えるが、溶けこんだぶんの札は残る。
//   果てたとき：管の先から、ハートが、彼女のほうへ、まとめて流れていく。
//   胸は、届いた絵（ui/chestArt.js の pafu）。読みこめるまで・無いときは、色だけ合わせた仮の絵
import { PINK, NODE_BLUE, Bits, ChestSway, easeOut, hill, pill, rgba, wobble } from './academyParts.js';
import { tubeBustGeo, drawTubeBust } from './tubeBust.js';
import { clamp01, lerp } from '../core/util.js';

const PEEK = 1.4;
const FLOW = 0.62;      // 枝管を流れて、管へ届くまで
const MOUTH_A = 0.8;    // オーブの口の向き（ななめ上）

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
    this.sway = new ChestSway({ period: 1.3, lag: 0.5, k: 95, c: 4.2, shape: 'lift', ampLag: 0.7 });   // 2026-12-23：周期 1.0 → 1.3 秒（テンポを落とす）。ampLag 0.7：相方は 7 割で追随（完全交互にしない）   // 2026-12-22：柔らかく（減衰比 約 0.22）   // 2026-12-20（13）：こすり上げて、上で長く止まる形。   // ぱふ、ぱふ、のリズム（左右かわりばんこ）と、遅れてついてくるゆれ
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.flows.length > 0 || this.bits.length > 0 || this.harvest > 0.01;
  }

  /** 管を、はさんでいる（そのあいだ、管は小さくなる。ui/tubeBust.js の pinchTubeH） */
  pinching() {
    return this.act;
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
      if (node) for (let i = 0; i < 5; i++) this.flows.push({ t: -0.12 - i * 0.07, which: 'web', node: true });   // ノードが溶けこむ回だけ、青い粒が流れる
      this.puff(w);
    } else if (phase === 'fast') this.fast = 1;
    else if (phase === 'stop') this.act = false;
    else if (phase === 'harvest') { this.harvest = 1; this.burst(); }
    else if (phase === 'pout') { if (!this.act) this.peek = PEEK; }
    else if (phase === 'off') { this.on = false; this.act = false; }
  }

  /** ぱふっ：こすり上げた側の谷間から、小さなハートと、白いふわふわが、管をのぼる */
  puff(which) {
    const A = this.at?.rub;
    if (!A) return;
    const s = which === 'web' ? 1 : -1;
    for (let i = 0; i < 5; i++) {
      const life = 0.5 + Math.random() * 0.3;
      this.bits.add({ kind: i % 2 ? 'heart' : 'dot', x: A.cx + s * Math.random() * A.tw * 0.4, y: A.out + Math.random() * 6, vx: s * (4 + Math.random() * 14), vy: (A.tip - A.out - 4) / life * (0.6 + Math.random() * 0.4), life, size: i % 2 ? 3.2 : 2.2, color: i % 2 ? PINK.soft : '#ffffff' });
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
    this.sway.tick(dt, this.act, 1 + 0.3 * (this.speed - 1));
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

  /** ぱふっ、のこすり上げ（＋で上がる）：すばやく上がって、ぷるんと戻る */
  press(which) {
    if (!(this.hit[which] > 0)) return 0;
    const u = 1 - this.hit[which];
    return u < 0.16 ? easeOut(u / 0.16) : wobble((u - 0.16) / 0.84, 2.2);
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, web: { x: number, y: number, r: number }, tube?: object, join?: { x: number, y: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web, tube = null, join = null, labelLeft = null, labelY = null }) {
    if (!level || !web) return;
    const tip = tube ? { x: tube.x + tube.w / 2, y: tube.y } : { x: (level.x + web.x) / 2, y: level.y - level.r - 180 };
    const G0 = tubeBustGeo({ tube, level, web });
    this.at = { level, web, tip, rub: { cx: G0.cx, tw: G0.tw, tip: tip.y, out: Math.max(tip.y + 8, G0.rest - G0.R * 0.7) } };
    // 枝管を流れる、青い粒（溶けこむノード）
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
      // 管の下のほうを包んで（ui/tubeBust.js）、左の胸、右の胸が、かわりばんこに、ぱふっ、と、こすり上げる
      const G = G0;
      const R = G.R;
      const jig = peek ? Math.sin((PEEK - this.peek) * 9) * 4 * clamp01(this.peek / PEEK) : 0;
      const y = G.rest - (1 - a) * 60 - (peek ? 22 : 0);
      const P = [this.press('level'), this.press('web')];
      const J = this.sway.follow(y, R, y, R * 0.2);   // リズムで上下して、こすり上げるたびに、遅れて、たぷん（左右は別々に）
      const form = J.map((j, i) => clamp01(Math.max(0, P[i]) + 0.85 * Math.max(0, -j.wave)));
      drawTubeBust(g, 'pafu', { tube, join }, {
        G, y, alpha: a, color: this.color, pattern: 'lift',
        dy: J.map((j, i) => -R * 0.2 * Math.max(0, P[i]) + 3 * Math.min(0, P[i]) + jig * (i ? 1 : -1) + j.dy),
        pinch: this.act ? J.map((j, i) => 0.4 + 0.3 * Math.max(0, -j.wave) + 0.3 * Math.max(0, P[i])) : 0,
        press: J.map((j) => 0.8 * Math.max(0, j.wave)),
        deep: J.map((j) => j.deep),
        wave: J.map((j) => j.wave), waveAt: (i, dl) => this.sway.waveLag(i ? 1 : -1, dl),   // 2026-12-25：帯変形用（符号付き波と、遅れ評価）
        lift: form.map((f) => 0.9 * f),
        squeeze: this.act ? 0.4 : 0,
        sx: J.map((j, i) => (1 - 0.03 * form[i]) * j.sx), sy: J.map((j, i) => (1 + 0.04 * form[i]) * j.sy), glossDy: J.map((j) => -j.lag * 0.3),
        hands: { grip: form }
      });
      // 速くなった：「ぱふぱふぱふ♡」の、小さな弧
      if (this.fast > 0.02) {
        g.save();
        g.globalAlpha *= hill(1 - this.fast) * 0.9;
        g.strokeStyle = '#ffffff';
        g.lineWidth = 1.6;
        g.lineCap = 'round';
        for (const s of [-1, 1]) {
          for (const r of [R * 1.12, R * 1.24]) {
            g.beginPath();
            g.arc(G.cx + s * (G.tw / 2 + R * 0.9), y, r, s < 0 ? Math.PI * 0.9 : -Math.PI * 0.1, s < 0 ? Math.PI * 1.1 : Math.PI * 0.1);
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
}
