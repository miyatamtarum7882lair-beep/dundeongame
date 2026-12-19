// File: src/ui/cleavageFx.js
// 谷間の魔女（2026-12-18。battle/girls/academy/cleavageWitch.js）の HUD の演出：
//   レベルのオーブが、胸の谷間に、とぷん、と沈む。左右から、やわらかい胸がオーブを包み、ターンがたつほど深く（3 段）。
//   毎ターン、谷間が、むにゅっと締まって（オーブが少し細く）、オーブの光（Lv の粒）が、谷間へ吸いこまれていく。
//   終わると、ぷはっと浮かび上がる。そのあと しばらく、オーブは少し小さい（見た目だけ。'restore' で戻る）。
//   重ね順：後ろ（胸もと・影）は drawBack（オーブの前に呼ぶ）。前（左右の胸）は drawFront（オーブのあと・EXP の札の前。ui/levelHud.js の afterOrb）。
//   体は、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：胸は、片方 8cm ほど（半径 52）
import { SKIN, PINK, Bits, Jiggle, Stroke, skinGloss, clamp01, easeOut, hill, lerp, pill, rgba, wobble } from './academyParts.js';

const DRESS = '#4a1f5c';
const DRESS_EDGE = '#b070ff';
const RISE = [0, 0.3, 0.52, 0.74];   // 深さごと：胸の上のふちが、オーブのどこまで来るか（0＝オーブの下のふち・1＝上のふち）
const SINK = [0, 5, 9, 13];          // 深さごと：オーブが下へ沈む量
import { chestArt, chestLayer, drawChestBase, drawChestBreast } from './chestArt.js';

export class CleavageFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.on = false;
    this.k = 0;            // 胸が出ている度合い
    this.t = 0;
    this.color = '#ff7ad0';
    this.depth = 0;        // 目ざす深さ（1〜3）
    this.shown = 0;        // 見えている深さ（なめらかに）
    this.left = 0;
    this.squeezeT = 0;     // むにゅっ（1 → 0）
    this.plop = 0;         // 沈んだ瞬間（1 → 0）
    this.pop = 0;          // 浮かび上がった瞬間（1 → 0）
    this.tease = 0;
    this.small = false;    // 浮かんだあと、少し小さい
    this.smallK = 0;
    this.bits = new Bits();
    this.stroke = new Stroke({ period: 1.0, lag: 0.14 });   // はさんだまま、こすり合わせるリズム（2026-12-20）
    this.jig = new Jiggle({ k: 130, c: 7 });   // 胸のゆれ（2026-12-19）
    this.at = null;
  }

  active() {
    return this.k > 0.01 || this.bits.length > 0 || this.pop > 0.01 || this.smallK > 0.01;
  }

  labelOn() {
    return this.on;
  }

  /** combat の 'aca'（key: cleavage。phase：on・deep・squeeze・tease・off・restore） */
  event({ phase, color = null, depth = null, left = null, lost = 0, small = 0 }) {
    if (color) this.color = color;
    if (left != null) this.left = left;
    if (phase === 'on') { this.on = true; this.depth = depth ?? 1; this.plop = 1; this.small = false; this.jig.kick(110); }
    else if (phase === 'deep') { this.depth = Math.max(this.depth, depth ?? this.depth + 1); this.plop = 0.7; }
    else if (phase === 'squeeze') {
      if (depth != null) this.depth = depth;
      this.squeezeT = 1;
      this.jig.kick(-90);   // 寄せた：ふるん、と持ち上がる
      this.left = Math.max(0, (left ?? this.left + 1) - 1);
      this.motes(6 + 3 * this.depth + Math.min(6, lost));
    } else if (phase === 'tease') this.tease = 1;
    else if (phase === 'off') { if (this.on) this.pop = 1; this.on = false; this.depth = 0; this.small = small > 0; }
    else if (phase === 'restore') this.small = false;
  }

  /** オーブの光の粒が、谷間へ吸いこまれていく */
  motes(n) {
    const a = this.at;
    if (!a) return;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const r = a.r * (0.2 + Math.random() * 0.5);
      const x = a.x + Math.cos(ang) * r;
      const y = a.y + Math.sin(ang) * r * 0.7 - a.r * 0.2;
      const life = 0.7 + Math.random() * 0.4;
      // 谷間の底（オーブの下）へ
      this.bits.add({ kind: i % 3 === 0 ? 'heart' : 'dot', x, y, vx: (a.x - x) / life, vy: (a.y + a.r * 0.85 - y) / life, life, size: 2.4 + Math.random() * 2, delay: Math.random() * 0.25, color: i % 2 ? '#fff6c8' : PINK.soft });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    this.jig.tick(dt);
    this.stroke.tick(dt, this.on);
    this.k = clamp01(this.k + (this.on ? 3 : -3.5) * dt);
    this.shown += (this.depth - this.shown) * Math.min(1, dt * 5);
    this.squeezeT = Math.max(0, this.squeezeT - dt * 1.6);
    this.plop = Math.max(0, this.plop - dt * 2);
    this.pop = Math.max(0, this.pop - dt * 1.5);
    this.tease = Math.max(0, this.tease - dt * 1.4);
    this.smallK = clamp01(this.smallK + (this.small && !this.on ? 2 : -1.2) * dt);
    this.bits.update(dt);
  }

  /** レベルのオーブの伸び縮み・ずれ（main.js が、ほかの演出の分と掛け合わせる） */
  squash(which) {
    if (which !== 'level') return { sx: 1, sy: 1, dx: 0, dy: 0 };
    const d = Math.min(3, Math.max(0, this.shown));
    const sink = lerp(SINK[Math.floor(d)], SINK[Math.min(3, Math.floor(d) + 1)], d - Math.floor(d)) * this.k;
    const sq = hill(1 - this.squeezeT) * (this.squeezeT > 0 ? 1 : 0);
    const small = 1 - 0.1 * this.smallK;
    const pop = this.pop > 0 ? wobble(1 - this.pop, 3) : 0;
    return {
      sx: (1 - 0.07 * sq * this.k - 0.03 * this.plop) * small * (1 + 0.04 * pop),
      sy: (1 + 0.06 * sq * this.k + 0.04 * this.plop) * small * (1 - 0.04 * pop),
      dx: 0,
      dy: sink + 3 * this.plop * this.k - 9 * pop
    };
  }

  /** 胸の置き場所（オーブに合わせる） */
  geo(level) {
    const R = Math.max(40, level.r * 1.24);
    const d = Math.min(3, Math.max(0, this.shown));
    const rise = lerp(RISE[Math.floor(d)], RISE[Math.min(3, Math.floor(d) + 1)], d - Math.floor(d));
    const sq = this.squeezeT > 0 ? hill(1 - this.squeezeT) : 0;
    const top = level.y + level.r - 2 * level.r * rise * easeOut(this.k) + (1 - easeOut(this.k)) * 40 - 3 * sq;   // 胸の上のふち
    const gap = R * 0.93 - 6 * sq - 2 * this.tease * Math.sin(this.t * 18);   // 左右の胸の、まん中からの距離（締まると寄る）
    const by0 = top + R + Math.sin(this.t * 2.1) * 1.2;   // ゆっくり息づく
    const sL = this.stroke.at(-1) * R * 0.1;
    const sR = this.stroke.at(1) * R * 0.14;                // 参考の動き：右は、少し遅れて、少し大きく
    const J = this.jig.follow(by0 + sL, R, by0 + sR);      // 遅れて、たぷん
    const by = by0 + J[0].dy;
    return { R, by, byL: by0 + sL + J[0].dy, byR: by0 + sR + J[1].dy, J: [{ ...J[0] }, { ...J[1] }], lx: level.x - gap, rx: level.x + gap, top, sq, jx: J[0].sx, jy: J[0].sy, jd: J[0].dy };
  }

  /** 後ろ：胸もと（オーブの後ろに見える、肌と影）。レベルのオーブを描く前に呼ぶ */
  drawBack(g, { level }) {
    this.at = level ? { ...level } : null;
    if (!level || this.k <= 0.01) return;
    const G = this.geo(level);
    const art = chestArt('cleavage');
    if (art?.base) {   // 届いた絵（2026-12-20）：土台を、まるく、ふちをぼかして切りぬく（となりのウェブのオーブには、かけない）
      const ex = level.x, ey = G.top + G.R * 0.35, ew = G.R * 1.3, eh = G.R * 1.55;
      g.save();
      g.globalAlpha *= this.k;
      const ok = chestLayer(g, ex - ew, ey - eh, ew * 2, eh * 2, (c) => {
        drawChestBase(c, art, level.x, G.by + G.R * 0.55, G.R * 4.5);
        c.globalCompositeOperation = 'destination-in';
        c.translate(ex, ey);
        c.scale(ew, eh);
        const m = c.createRadialGradient(0, 0, 0.55, 0, 0, 1);
        m.addColorStop(0, 'rgba(0, 0, 0, 1)');
        m.addColorStop(1, 'rgba(0, 0, 0, 0)');
        c.fillStyle = m;
        c.fillRect(-1, -1, 2, 2);
      });
      g.restore();
      if (ok) return;
    }
    g.save();
    g.globalAlpha *= this.k;
    // 胸もとの肌（上へ薄く消える）
    const w = G.R * 1.18;   // となりのウェブのオーブには、かけない
    const gr = g.createLinearGradient(0, G.top - G.R * 0.9, 0, G.top + G.R * 0.8);
    gr.addColorStop(0, rgba(SKIN.mid, 0));
    gr.addColorStop(0.55, rgba(SKIN.mid, 0.92));
    gr.addColorStop(1, rgba(SKIN.shade, 0.95));
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(level.x, G.top + G.R * 0.5, w, G.R * 1.3, 0, 0, Math.PI * 2);
    g.fill();
    // 谷間の奥の影
    const sh = g.createRadialGradient(level.x, G.by - G.R * 0.25, 2, level.x, G.by - G.R * 0.25, G.R * 0.9);
    sh.addColorStop(0, rgba('#a8466a', 0.55));
    sh.addColorStop(1, rgba('#a8466a', 0));
    g.fillStyle = sh;
    g.beginPath();
    g.arc(level.x, G.by - G.R * 0.25, G.R * 0.9, 0, Math.PI * 2);
    g.fill();
    g.restore();
  }

  /** 前：左右の胸（オーブを包む）。レベルのオーブのあと・EXP の札の前に呼ぶ */
  drawFront(g, { level }) {
    if (!level || this.k <= 0.01) return;
    const G = this.geo(level);
    const art = chestArt('cleavage');
    if (art) {   // 届いた絵（2026-12-20）：左右の胸（深く沈むほど・締めるほど、内がわが、へこんだ形へ）
      const p = clamp01(Math.max(G.sq, this.shown / 2) * this.k);
      g.save();
      g.globalAlpha *= this.k;
      for (const [bx, side] of [[G.lx, -1], [G.rx, 1]]) {
        const j = G.J[side < 0 ? 0 : 1];
        drawChestBreast(g, art, bx, side < 0 ? G.byL : G.byR, G.R, side, { press: p, sx: (1 - 0.05 * G.sq) * j.sx, sy: (1 + 0.04 * G.sq) * j.sy, glow: rgba(this.color, 0.55), glossDy: -j.dy * 0.3 });
      }
      g.restore();
      return;
    }
    g.save();
    g.globalAlpha *= this.k;
    for (const [bx, side] of [[G.lx, -1], [G.rx, 1]]) {
      const squish = 1 - 0.05 * G.sq;
      const gr = g.createRadialGradient(bx - side * G.R * 0.2 - G.R * 0.18, G.by - G.R * 0.5, G.R * 0.08, bx, G.by, G.R * 1.04);
      gr.addColorStop(0, SKIN.light);
      gr.addColorStop(0.5, SKIN.mid);
      gr.addColorStop(0.88, SKIN.shade);
      gr.addColorStop(1, SKIN.deep);
      g.fillStyle = gr;
      g.shadowColor = rgba(this.color, 0.55);
      g.shadowBlur = 10;
      g.beginPath();
      g.ellipse(bx, G.by, G.R * squish * G.jx, G.R * (1 + 0.04 * G.sq) * G.jy, 0, 0, Math.PI * 2);
      g.fill();
      g.shadowBlur = 0;
      // つや
      g.fillStyle = 'rgba(255, 255, 255, 0.5)';
      g.beginPath();
      g.ellipse(bx - G.R * 0.3, G.by - G.R * 0.55, G.R * 0.22, G.R * 0.1, -0.5, 0, Math.PI * 2);
      g.fill();
      skinGloss(g, bx, G.by, G.R, { side });
      // 内側のふち（オーブに押されて、やわらかく へこむ）：桃色の照り返し
      g.strokeStyle = rgba(PINK.soft, 0.7);
      g.lineWidth = 2;
      g.beginPath();
      g.arc(bx, G.by, G.R * squish - 1.5, side > 0 ? Math.PI * 1.02 : -Math.PI * 0.42, side > 0 ? Math.PI * 1.42 : -Math.PI * 0.02);
      g.stroke();
    }
    // 魔女のドレスの胸もと（下のふち。深い V）
    g.fillStyle = DRESS;
    g.strokeStyle = DRESS_EDGE;
    g.lineWidth = 1.6;
    for (const [bx, side] of [[G.lx, -1], [G.rx, 1]]) {
      g.beginPath();
      g.moveTo(level.x, G.by + G.R * 1.05);
      g.quadraticCurveTo(bx - side * G.R * 0.2, G.by + G.R * 0.42, bx + side * G.R * 1.05, G.by - G.R * 0.1);
      g.lineTo(bx + side * G.R * 1.3, G.by + G.R * 1.3);
      g.lineTo(level.x, G.by + G.R * 1.3);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(level.x, G.by + G.R * 1.05);
      g.quadraticCurveTo(bx - side * G.R * 0.2, G.by + G.R * 0.42, bx + side * G.R * 1.05, G.by - G.R * 0.1);
      g.stroke();
    }
    // 谷間の線
    g.strokeStyle = SKIN.line;
    g.lineWidth = 1.8;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(level.x, G.by - G.R * 0.36 + 4);
    g.lineTo(level.x, G.by + G.R * 0.9);
    g.stroke();
    g.restore();
  }

  /** 粒・札（いちばん前） */
  draw(g, { level, labelLeft = null, labelY = null }) {
    this.bits.draw(g);
    // 浮かび上がった瞬間：ぷはっ（小さな輪とハート）
    if (this.pop > 0.01 && level) {
      const k = 1 - this.pop;
      g.save();
      g.globalAlpha *= clamp01(this.pop * 1.4);
      g.strokeStyle = rgba(this.color, 0.8);
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(level.x, level.y + level.r * 0.55, level.r * (0.5 + 0.7 * k), level.r * (0.16 + 0.2 * k), 0, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }
    if (this.on) pill(g, { left: labelLeft, y: labelY, text: `谷間の夜（あと ${this.left}・深さ ${Math.max(1, this.depth)}）`, color: this.color, font: this.font });
  }
}
