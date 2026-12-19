// File: src/ui/bosomFx.js
// 懐であたためる狐巫女（2026-12-19。battle/girls/academy/bosomMiko.js）の HUD の演出：
//   左下のウェブのオーブが、巫女装束の懐へ、すぽっと抱き入れられる：褐色の大きな胸が、左右からオーブを包み、
//   白い上衣のえり（赤いふち）が、V の字に、オーブの下半分の手前で合わさる（オーブは、えりの合わせ目に、すっぽり収まる）。上衣は、ウェブの札の手前で、薄く消える。
//   抱かれているあいだ、オーブは、ほんのり桃色にあたためられて、ゆっくり息づく。
//   ノードが溶けるたびに、青い粒が、オーブの口から枝管を通って、濃さの管へ流れこみ、オーブの右上に、小さなお守りのハートが、ぽっと灯る（溶けたノードの数）。
//   懐から出ても、お守りのハートと札は残る（溶けたぶんが、残っているあいだ）。
//   果てたとき：管の先から、青い粒とハートが、彼女のほうへ、まとめて流れていく。
//   誘いを断ると、胸もとが、少しだけのぞいて、すっと閉じる（抱き入れない）。
//   胸は、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：胸は、遠近で小さめ（オーブを、両側から包む大きさ）
import { PINK, NODE_BLUE, Bits, Jiggle, Stroke, skinGloss, clamp01, easeOut, heart, heartPath, lerp, pill, rgba, tubeCutout, wobble } from './academyParts.js';

const TAN = { light: '#f3cba8', mid: '#cf9670', shade: '#a8704e', deep: '#7d4c33' };
const ROBE = { light: '#ffffff', shade: '#e6dfee', trim: '#e2415f' };
const ONE = { sx: 1, sy: 1, dx: 0, dy: 0 };
const PEEK = 1.3;
const FLOW = 0.7;       // 枝管を流れて、管へ届くまで
const MOUTH_A = 0.8;    // オーブの口の向き（ななめ上）
const ART_R = 1.0;     // 届いた絵の胸の大きさ（コードの絵の丸みに対して）
const SHIFT = 9;        // 抱かれたオーブが、懐のほう（右）へ寄る量
import { chestArt, chestLayer, drawChestBase, drawChestBreast } from './chestArt.js';

export class BosomFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;       // 溶けたぶんが、残っている（札・お守りのハート）
    this.act = false;      // 懐に抱かれている（胸が見える）
    this.k = 0;
    this.t = 0;
    this.color = '#ff8fb0';
    this.left = 0;
    this.keep = 0;
    this.melt = 0;
    this.max = 3;
    this.warm = 0;         // あたたまりぐあい（0〜1）
    this.tuck = 0;         // 抱き入れた瞬間（1 → 0）
    this.pop = 0;          // 溶けた瞬間（1 → 0）
    this.lit = [0, 0, 0, 0, 0, 0];   // お守りのハートの灯りぐあい
    this.flows = [];       // { t }
    this.harvest = 0;
    this.peek = 0;
    this.bits = new Bits();
    this.stroke = new Stroke({ period: 1.5, lag: 0.2 });   // 抱いたまま、ゆっくり、あやすリズム（2026-12-20）
    this.jig = new Jiggle({ k: 140, c: 7 });   // 胸のゆれ（2026-12-19）
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.on || this.flows.length > 0 || this.bits.length > 0 || this.harvest > 0.01 || this.lit.some((v) => v > 0.01);
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: bosom。phase：on・warm・melt・stop・keep・harvest・close・off） */
  event({ phase, color = null, left = null, melt = null, max = null, keep = null, made = 1 }) {
    if (color) this.color = color;
    if (left != null) this.left = left;
    if (melt != null) this.melt = Math.max(0, melt);
    if (max != null && max > 0) this.max = Math.min(this.lit.length, max);
    if (keep != null) this.keep = keep;
    if (phase === 'on') { this.on = true; this.act = true; this.tuck = 1; this.peek = 0; this.jig.kick(120); }
    else if (phase === 'warm') { this.on = true; this.act = true; }
    else if (phase === 'melt') {
      this.on = true;
      this.pop = 1;
      this.jig.kick(-80);
      for (let i = 0; i < 4 * Math.max(1, made); i++) this.flows.push({ t: -0.1 - i * 0.08 });
    } else if (phase === 'stop') this.act = false;
    else if (phase === 'harvest') { this.harvest = 1; this.gather(); }
    else if (phase === 'close') { if (!this.act) this.peek = PEEK; }
    else if (phase === 'off') { this.on = false; this.act = false; this.melt = 0; }
  }

  /** 収穫：管の先から、青い粒とハートが、彼女のほうへ */
  gather() {
    const T = this.at?.tip;
    if (!T) return;
    for (let i = 0; i < 14; i++) {
      this.bits.add({ kind: i % 3 === 0 ? 'dot' : 'heart', delay: i * 0.045, x: T.x + (Math.random() - 0.5) * 12, y: T.y, vx: 60 + Math.random() * 90, vy: -150 - Math.random() * 90, g: -30, life: 0.9 + Math.random() * 0.4, size: 3.2 + Math.random() * 2.2, color: i % 3 === 0 ? NODE_BLUE : i % 2 ? PINK.hot : PINK.soft });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.jig.tick(dt);
    this.stroke.tick(dt, this.act);
    this.peek = Math.max(0, this.peek - dt);
    this.k = clamp01(this.k + (this.act || this.peek > 0 ? 3.6 : -2.8) * dt);
    this.warm = clamp01(this.warm + (this.act ? 0.5 : -1.2) * dt);
    this.tuck = Math.max(0, this.tuck - dt * 2);
    this.pop = Math.max(0, this.pop - dt * 1.6);
    this.harvest = Math.max(0, this.harvest - dt * 0.8);
    for (let i = 0; i < this.lit.length; i++) this.lit[i] = clamp01(this.lit[i] + (this.on && i < this.melt ? 3.5 : -3) * dt);
    for (const f of this.flows) f.t += dt;
    this.flows = this.flows.filter((f) => f.t < FLOW);
    this.bits.update(dt);
  }

  /** 抱かれぐあい 0〜1（のぞくだけのときは、抱かれない） */
  hold() {
    return this.act ? easeOut(this.k) : 0;
  }

  /** 抱かれたウェブのオーブ：懐のほうへ寄って、両側から包まれて、少し細くなる。ゆっくり息づく */
  squash(which) {
    if (which !== 'web') return ONE;
    const a = this.hold();
    if (!(a > 0.001) && !(this.pop > 0)) return ONE;
    const breath = Math.sin(this.t * 2.2) * 0.012 * a;
    const tuck = this.tuck > 0 ? wobble(1 - this.tuck, 3) * 0.06 : 0;
    const pop = this.pop > 0 ? wobble(1 - this.pop, 2.6) * 0.04 : 0;
    return { sx: 1 - 0.05 * a - breath - tuck + pop, sy: 1 + 0.03 * a + breath + tuck - pop, dx: SHIFT * a, dy: 2 * a };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, web: { x: number, y: number, r: number }, tube?: object, join?: { x: number, y: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web, tube = null, join = null, labelLeft = null, labelY = null }) {
    if (!web) return;
    const tip = tube ? { x: tube.x + tube.w / 2, y: tube.y } : { x: web.x - web.r, y: web.y - web.r - 180 };
    this.at = { web, tip };
    const J = join ?? { x: web.x - web.r - 10, y: web.y - web.r - 6 };
    const a = easeOut(this.k);
    const hold = this.hold();
    const W = { x: web.x + SHIFT * hold, y: web.y + 2 * hold, r: web.r };
    // 枝管を流れる、青い粒（溶けたノード）
    for (const f of this.flows) {
      if (f.t < 0) continue;
      const u = f.t / FLOW;
      const m = { x: W.x - Math.cos(MOUTH_A) * (W.r + 8), y: W.y - Math.sin(MOUTH_A) * (W.r + 8) };
      const up = { x: J.x, y: J.y - 34 };
      const p = u < 0.55 ? { x: lerp(m.x, J.x, u / 0.55), y: lerp(m.y, J.y, u / 0.55) } : { x: lerp(J.x, up.x, (u - 0.55) / 0.45), y: lerp(J.y, up.y, (u - 0.55) / 0.45) };
      g.save();
      g.globalAlpha *= Math.min(1, u / 0.1) * Math.min(1, (1 - u) / 0.2);
      g.fillStyle = NODE_BLUE;
      g.shadowColor = NODE_BLUE;
      g.shadowBlur = 7;
      g.beginPath();
      g.arc(p.x, p.y, 3.2, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    if (a > 0.01) {
      const peek = !this.act && this.peek > 0;
      const open = peek ? 14 - 6 * Math.sin(clamp01((PEEK - this.peek) / PEEK) * Math.PI) : 0;   // のぞくだけ：少し離れて、寄せない
      const breath = Math.sin(this.t * 2.2) * 1.2 * hold;
      const R = W.r * 0.62;
      const off = W.r * 1.0 + open + (1 - a) * 30 - breath - 2.5 * (this.pop > 0 ? wobble(1 - this.pop, 2.6) : 0);
      const by = W.y - W.r * 0.08;
      // あたためられたオーブ：ほんのり桃色
      if (this.warm > 0.01 && !peek) {
        const tint = g.createRadialGradient(W.x, W.y, W.r * 0.1, W.x, W.y, W.r * 0.98);
        tint.addColorStop(0, rgba('#ff7ab0', (0.3 + 0.1 * Math.sin(this.t * 2.2)) * this.warm));
        tint.addColorStop(1, rgba('#ff7ab0', 0.1 * this.warm));
        g.save();
        g.globalAlpha *= a;
        g.fillStyle = tint;
        g.beginPath();
        g.arc(W.x, W.y, W.r * 0.98, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      g.save();
      tubeCutout(g, tube, join);
      const art = chestArt('bosom');
      const so = [this.stroke.at(-1) * R * 0.14, this.stroke.at(1) * R * 0.14];
      const J = this.jig.follow(by + so[0], R, by + so[1]);   // 抱き入れた・溶けた瞬間に、遅れて、たぷん（左右で、少しずれる）
      for (const s of [-1, 1]) {
        const j = J[s < 0 ? 0 : 1];
        const bx = W.x + s * off;
        g.save();
        g.translate(bx, by + j.dy + so[s < 0 ? 0 : 1]); g.scale(j.sx, j.sy); g.translate(-bx, -by);
        if (art) {   // 届いた絵（2026-12-20）：抱いているあいだは、内がわが、へこんだ形へ
          g.globalAlpha *= a;
          drawChestBreast(g, art, bx, by, R * ART_R, s, { press: peek ? 0 : hold, glow: rgba(this.color, 0.6), glowBlur: 9, glossDy: -j.dy * 0.3 });
        } else this.drawBreast(g, bx, by, R, s, a);
        g.restore();
      }
      this.drawRobe(g, W, a, open + (1 - a) * 30, web.y + web.r);
      g.restore();
    }
    // お守りのハート：オーブの右上に、溶けたノードの数だけ灯る
    const hx = web.x + web.r * 0.62;
    const hy = web.y - web.r - 11;
    for (let i = 0; i < this.max; i++) {
      const v = this.lit[i];
      const x = hx + i * 14;
      if (!this.on && !(v > 0.01)) continue;
      g.save();
      if (v > 0.01) {
        const beat = 1 + 0.12 * Math.max(0, Math.sin(this.t * 4 + i)) ** 2;
        g.globalAlpha *= (this.act ? 1 : 0.75) * v;
        g.shadowColor = rgba(this.color, 0.95);
        g.shadowBlur = 8;
        heart(g, x, hy, 5.4 * v * beat, PINK.hot);
        g.shadowBlur = 0;
        g.fillStyle = '#ffe9a8';   // お守りの、小さな鈴
        g.beginPath();
        g.arc(x, hy + 7.5, 1.7, 0, Math.PI * 2);
        g.fill();
      } else {
        g.globalAlpha *= 0.55;
        g.strokeStyle = rgba(this.color, 0.9);
        g.lineWidth = 1.2;
        heartPath(g, x, hy, 4.6);
        g.stroke();
      }
      g.restore();
    }
    this.bits.draw(g);
    if (this.on) {
      const text = this.act ? `懐のぬくもり（あと ${Math.max(0, this.left)}）・溶け ${this.melt}/${this.max}` : `ぬくもりの残り（あと ${Math.max(0, this.keep)}）・溶け ${this.melt}`;
      pill(g, { left: labelLeft, y: labelY, text, color: this.color, font: this.font });
    }
  }

  /** 褐色の胸。(bx, by)：胸のまん中。side：-1 左・1 右（外がわ） */
  drawBreast(g, bx, by, R, side, alpha) {
    if (!(alpha > 0.01)) return;
    g.save();
    g.globalAlpha *= alpha;
    const gr = g.createRadialGradient(bx - R * 0.3, by - R * 0.42, R * 0.08, bx, by, R * 1.03);
    gr.addColorStop(0, TAN.light);
    gr.addColorStop(0.45, TAN.mid);
    gr.addColorStop(0.86, TAN.shade);
    gr.addColorStop(1, TAN.deep);
    g.fillStyle = gr;
    g.shadowColor = rgba(this.color, 0.6);
    g.shadowBlur = 9;
    g.beginPath();
    g.arc(bx, by, R, 0, Math.PI * 2);
    g.fill();
    g.shadowBlur = 0;
    // つやと、内がわのふちの、彼女の色の照り返し
    g.fillStyle = 'rgba(255, 255, 255, 0.5)';
    g.beginPath();
    g.ellipse(bx - side * R * 0.3 - R * 0.1, by - R * 0.5, R * 0.2, R * 0.1, -0.5, 0, Math.PI * 2);
    g.fill();
    skinGloss(g, bx - side * R * 0.1, by, R, { side, tint: '#fff1e0' });
    g.strokeStyle = rgba(this.color, 0.85);
    g.lineWidth = 1.8;
    g.beginPath();
    if (side < 0) g.arc(bx, by, R - 1, -Math.PI * 0.3, Math.PI * 0.3);
    else g.arc(bx, by, R - 1, Math.PI * 0.7, Math.PI * 1.3);
    g.stroke();
    g.restore();
  }

  /**
   * 白い上衣（巫女装束の懐）：えりが、左右の肩のほうから、オーブの下の手前で、V の字に合わさる。
   *   open：のぞくだけのとき、左右に少しひらく。bottom：ウェブのオーブの下のふち（札の手前で、薄く消える）
   */
  drawRobe(g, W, alpha, open, bottom) {
    if (!(alpha > 0.01)) return;
    const r = W.r;
    const fadeA = bottom - 17;
    const fadeB = bottom - 1;
    const topY = W.y - r * 0.62;
    g.save();
    g.globalAlpha *= alpha;
    // 外がわは、まるく切る（となりのレベルのオーブと、右のログに、かけない）
    g.beginPath();
    g.ellipse(W.x, W.y + r * 0.1, r * 1.62 + open, r * 1.1, 0, 0, Math.PI * 2);
    g.clip();
    const cloth = g.createLinearGradient(0, topY, 0, fadeB);
    cloth.addColorStop(0, rgba(ROBE.light, 1));
    cloth.addColorStop(clamp01((fadeA - topY) / Math.max(1, fadeB - topY)), rgba(ROBE.shade, 0.97));
    cloth.addColorStop(1, rgba(ROBE.shade, 0));
    const trim = g.createLinearGradient(0, topY, 0, fadeB);
    trim.addColorStop(0, rgba(ROBE.trim, 1));
    trim.addColorStop(clamp01((fadeA - topY) / Math.max(1, fadeB - topY)), rgba(ROBE.trim, 0.97));
    trim.addColorStop(1, rgba(ROBE.trim, 0));
    for (const s of [1, -1]) {   // 右のえりを先に、左のえりを上に（合わせ目）
      const top = { x: W.x + s * (r * 1.7 + open), y: topY };
      const mid = { x: W.x - s * r * 0.16 + s * open, y: fadeB + 2 };
      g.fillStyle = cloth;
      g.beginPath();
      g.moveTo(top.x, top.y);
      g.quadraticCurveTo(W.x + s * (r * 0.72 + open), W.y + r * 0.42, mid.x, mid.y);
      g.lineTo(W.x + s * (r * 1.8 + open), fadeB + 2);
      g.lineTo(W.x + s * (r * 1.8 + open), top.y);
      g.closePath();
      g.fill();
      // えりの、赤いふち
      g.strokeStyle = trim;
      g.lineWidth = 3;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(top.x, top.y);
      g.quadraticCurveTo(W.x + s * (r * 0.72 + open), W.y + r * 0.42, mid.x, mid.y);
      g.stroke();
    }
    g.restore();
  }
}
