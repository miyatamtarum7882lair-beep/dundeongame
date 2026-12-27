// File: src/ui/kissSuckFx.js
// キスマークの応援団長（2026-12-18。battle/girls/academy/kissmarkCheer.js）の HUD の演出：
//   レベルのオーブ・ウェブのオーブに、ちゅっ、と桃色のキスマークが残る（1 つのオーブに 2 つまで）。
//   毎ターン、跡が、唇のようにすぼまって、ちゅっ、ちゅっと吸う：オーブの中から、光の粒（ウェブの跡は、青いノード）が、跡へ吸いこまれていく。
//   付くとき：つやのある唇が、すっと寄ってきて、オーブに押し当てられて、離れる。薄れるとき：色が抜けて消える。
//   唇は、コードで描いた仮の絵（画像が届いたら差し替える）。管が約 13cm：跡は 2.5cm ほど（幅 34）
import { PINK, NODE_BLUE, Bits, easeOut, hill, pill, rgba } from './academyParts.js';
import { clamp01 } from '../core/util.js';

// 跡の場所（オーブの半径に対して）と、かたむき
// オーブのふち寄り（まん中のレベルの数字・ウェブの絵には かぶせない）
const SLOTS = [
  { x: -0.5, y: -0.58, rot: -0.5 },
  { x: 0.5, y: 0.6, rot: 0.35 },
  { x: 0.52, y: -0.56, rot: 0.5 },
  { x: -0.5, y: 0.6, rot: -0.3 }
];
const MARK_W = 34;

/** 唇の形（上唇の山・下唇）。w：幅。pucker 0〜1：すぼまる（幅が縮んで、厚くなる） */
function lipsPath(g, w, pucker = 0) {
  const hw = (w / 2) * (1 - 0.34 * pucker);
  const up = w * 0.2 * (1 + 0.5 * pucker);
  const low = w * 0.26 * (1 + 0.45 * pucker);
  g.beginPath();
  g.moveTo(-hw, 0);
  g.bezierCurveTo(-hw * 0.6, -up * 1.2, -hw * 0.22, -up * 1.25, 0, -up * 0.62);   // 上唇の左の山
  g.bezierCurveTo(hw * 0.22, -up * 1.25, hw * 0.6, -up * 1.2, hw, 0);              // 右の山
  g.bezierCurveTo(hw * 0.55, low * 1.25, -hw * 0.55, low * 1.25, -hw, 0);          // 下唇
  g.closePath();
}

export class KissSuckFx {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.clear();
  }

  clear() {
    this.marks = [];       // { id, which, slot, k, born（付いてからの秒）, fading, suck（1 → 0）, node }
    this.kisses = [];      // 寄ってくる唇：{ id, which, slot, t }
    this.color = '#ff5fa8';
    this.t = 0;
    this.dent = { level: 0, web: 0 };
    this.bits = new Bits();
    this.at = { level: null, web: null };
  }

  active() {
    return this.marks.length > 0 || this.kisses.length > 0 || this.bits.length > 0;
  }

  labelOn() {
    return this.marks.some((m) => !m.fading);
  }

  /** combat の 'aca'（key: kissMark。phase：kiss・suck・fade・off） */
  event({ phase, color = null, id = null, which = 'level', slot = 0, again = false, ids = [], nodeIds = [] }) {
    if (color) this.color = color;
    if (phase === 'kiss') {
      this.kisses.push({ id, which, slot, t: 0, again });
      if (!again && !this.marks.some((m) => m.id === id)) this.marks.push({ id, which, slot, k: 0, born: -0.32, fading: false, suck: 0, node: false });
      const m = this.marks.find((x) => x.id === id);
      if (m) { m.fading = false; if (again) m.fresh = 1; }
    } else if (phase === 'suck') {
      for (const m of this.marks) {
        if (m.fading || (ids.length && !ids.includes(m.id))) continue;
        m.suck = 1;
        m.node = nodeIds.includes(m.id);
        this.pull(m);
      }
    } else if (phase === 'fade') { const m = this.marks.find((x) => x.id === id); if (m) m.fading = true; }
    else if (phase === 'off') for (const m of this.marks) m.fading = true;
  }

  pos(m) {
    const o = this.at[m.which];
    if (!o) return null;
    const s = SLOTS[m.slot % SLOTS.length];
    return { x: o.x + s.x * o.r, y: o.y + s.y * o.r, rot: s.rot, o };
  }

  /** オーブの中から、跡へ：光の粒（と、青いノード） */
  pull(m) {
    const p = this.pos(m);
    if (!p) return;
    const n = m.which === 'level' ? 6 : 3;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = p.o.r * (0.15 + Math.random() * 0.5);
      const x = p.o.x + Math.cos(a) * r;
      const y = p.o.y + Math.sin(a) * r;
      const life = 0.5 + Math.random() * 0.3;
      this.bits.add({ kind: i % 2 ? 'heart' : 'dot', x, y, vx: (p.x - x) / life, vy: (p.y - y) / life, life, size: 2.2 + Math.random() * 1.8, delay: 0.1 + Math.random() * 0.4, color: m.which === 'level' ? (i % 2 ? PINK.soft : '#fff6c8') : '#bfefff' });
    }
    if (m.node) {
      const life = 0.8;
      this.bits.add({ kind: 'dot', x: p.o.x, y: p.o.y, vx: (p.x - p.o.x) / life, vy: (p.y - p.o.y) / life, life, size: 5, delay: 0.15, color: NODE_BLUE });
    }
  }

  update(dt) {
    if (!(dt > 0)) return;
    this.t += dt;
    for (const k of this.kisses) k.t += dt;
    this.kisses = this.kisses.filter((k) => k.t < 0.75);
    this.dent.level = Math.max(0, this.dent.level - dt * 2);
    this.dent.web = Math.max(0, this.dent.web - dt * 2);
    for (const m of this.marks) {
      m.born += dt;
      if (m.born > 0) m.k = clamp01(m.k + (m.fading ? -1.3 : 6) * dt);
      else if (m.fading) m.k = clamp01(m.k - 1.3 * dt);
      m.suck = Math.max(0, m.suck - dt * 1.1);
      m.fresh = Math.max(0, (m.fresh ?? 0) - dt * 2);
      if (m.suck > 0.5) this.dent[m.which] = Math.max(this.dent[m.which], 0.6);
    }
    this.marks = this.marks.filter((m) => !(m.fading && m.k <= 0.001));
    this.bits.update(dt);
  }

  /** 吸われているあいだ、オーブが少しへこむ */
  squash(which) {
    const d = this.dent[which] ?? 0;
    const s = 1 - 0.035 * Math.sin(Math.PI * clamp01(d / 0.6));
    return { sx: s, sy: s, dx: 0, dy: 0 };
  }

  /**
   * @param {CanvasRenderingContext2D} g
   * @param {{ level: { x: number, y: number, r: number }, web: { x: number, y: number, r: number }, labelLeft?: number, labelY?: number }} o
   */
  draw(g, { level, web, labelLeft = null, labelY = null }) {
    this.at = { level, web };
    for (const m of this.marks) {
      const p = this.pos(m);
      if (!p || m.k <= 0.01) continue;
      // すぼまる：ちゅっ、ちゅっ（1 ターンに 2 拍）
      const beat = m.suck > 0 ? Math.max(0, Math.sin((1 - m.suck) * Math.PI * 2)) ** 0.8 : 0;
      this.drawMark(g, p, m.k, beat, m.fresh ?? 0, m.node && m.suck > 0.3);
    }
    this.bits.draw(g);
    for (const k of this.kisses) {
      const p = this.pos(k);
      if (p) this.drawLips(g, p, k.t / 0.75);
    }
    const n = this.marks.filter((m) => !m.fading).length;
    if (n > 0) pill(g, { left: labelLeft, y: labelY, text: `キスマーク ×${n}（毎ターン、吸う）`, color: this.color, font: this.font });
  }

  /** オーブに残った跡：口紅の、かすれた唇の形。beat：すぼまり */
  drawMark(g, p, k, beat, fresh, node) {
    g.save();
    g.translate(p.x, p.y);
    g.rotate(p.rot);
    g.globalAlpha *= k * 0.92;
    const w = MARK_W * (1 + 0.12 * fresh);
    // 吸いつく光
    if (beat > 0.05) {
      const gl = g.createRadialGradient(0, 0, 1, 0, 0, w * 0.75);
      gl.addColorStop(0, rgba('#ffffff', 0.5 * beat));
      gl.addColorStop(1, rgba(this.color, 0));
      g.fillStyle = gl;
      g.beginPath();
      g.arc(0, 0, w * 0.75, 0, Math.PI * 2);
      g.fill();
    }
    lipsPath(g, w, beat);
    g.fillStyle = rgba(this.color, 0.88);
    g.shadowColor = rgba(PINK.hot, 0.8);
    g.shadowBlur = 5 + 6 * beat;
    g.fill();
    g.shadowBlur = 0;
    // かすれ（口紅の跡らしく、縦の細いすじが抜ける）と、唇の合わせ目
    g.save();
    lipsPath(g, w, beat);
    g.clip();
    g.strokeStyle = 'rgba(255, 240, 248, 0.3)';
    g.lineWidth = 1;
    for (let i = -3; i <= 3; i++) {
      g.beginPath();
      g.moveTo(i * w * 0.11, -w * 0.3);
      g.lineTo(i * w * 0.1, w * 0.36);
      g.stroke();
    }
    g.strokeStyle = rgba(PINK.ink, 0.75);
    g.lineWidth = 1.4 + 1.6 * beat;
    g.beginPath();
    g.moveTo(-w * 0.42 * (1 - 0.34 * beat), 0);
    g.quadraticCurveTo(0, w * 0.08, w * 0.42 * (1 - 0.34 * beat), 0);
    g.stroke();
    g.restore();
    // すぼまった口のまん中：吸いこむ小さな口
    if (beat > 0.2) {
      g.fillStyle = rgba('#7a1040', 0.75 * beat);
      g.beginPath();
      g.ellipse(0, w * 0.02, w * 0.09 * beat, w * 0.07 * beat, 0, 0, Math.PI * 2);
      g.fill();
    }
    if (node) {
      g.fillStyle = NODE_BLUE;
      g.shadowColor = NODE_BLUE;
      g.shadowBlur = 8;
      g.beginPath();
      g.arc(0, 0, 2.2, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  /** 寄ってくる唇（つやのある本物の唇）：寄る → 押し当てる → 離れる */
  drawLips(g, p, u) {
    const near = u < 0.45 ? easeOut(u / 0.45) : 1 - easeOut((u - 0.55) / 0.45) * (u > 0.55 ? 1 : 0);
    const press = hill(clamp01((u - 0.3) / 0.4));
    const sc = 2.1 - 0.75 * near;
    const a = clamp01(near * 1.3) * (u > 0.55 ? clamp01(1 - (u - 0.55) / 0.2) : 1);
    if (a <= 0.01) return;
    g.save();
    g.translate(p.x + (1 - near) * 14, p.y - (1 - near) * 18);
    g.rotate(p.rot);
    g.scale(sc, sc * (1 - 0.12 * press));
    g.globalAlpha *= a;
    const w = MARK_W;
    lipsPath(g, w, 0.55 * press);
    const gr = g.createLinearGradient(0, -w * 0.3, 0, w * 0.36);
    gr.addColorStop(0, '#ff8fc0');
    gr.addColorStop(0.5, this.color);
    gr.addColorStop(1, '#e0306f');
    g.fillStyle = gr;
    g.shadowColor = rgba(PINK.hot, 0.7);
    g.shadowBlur = 8;
    g.fill();
    g.shadowBlur = 0;
    g.strokeStyle = rgba(PINK.ink, 0.8);
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(-w * 0.4, 0);
    g.quadraticCurveTo(0, w * 0.09, w * 0.4, 0);
    g.stroke();
    // つや
    g.fillStyle = 'rgba(255, 255, 255, 0.75)';
    g.beginPath();
    g.ellipse(-w * 0.12, w * 0.13, w * 0.11, w * 0.035, -0.1, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.ellipse(w * 0.16, -w * 0.11, w * 0.06, w * 0.022, 0.3, 0, Math.PI * 2);
    g.fill();
    g.restore();
    // 押し当てた瞬間：ちゅっ（小さなハート）
    if (press > 0.6) {
      g.save();
      g.globalAlpha *= (press - 0.6) / 0.4;
      g.fillStyle = PINK.soft;
      for (let i = 0; i < 3; i++) {
        const ang = -Math.PI / 2 + (i - 1) * 0.7;
        const hx = p.x + Math.cos(ang) * 26;
        const hy = p.y + Math.sin(ang) * 26;
        g.beginPath();
        g.moveTo(hx, hy + 3);
        g.bezierCurveTo(hx - 5, hy - 1, hx - 2.5, hy - 4.5, hx, hy - 1.5);
        g.bezierCurveTo(hx + 2.5, hy - 4.5, hx + 5, hy - 1, hx, hy + 3);
        g.fill();
      }
      g.restore();
    }
  }
}
