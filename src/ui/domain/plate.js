// File: src/ui/domain/plate.js
// 蜜室の札（2026-12-31。docs/girl-domains.md「効き目が分かるように」）：主人公が蜜室の中にいるあいだ、右上の列の下に出る
//   ・いちばん上に、どの蜜室でも同じ決まり「吸われる経験値 ×2」。棒は、白い所がふだんの量・色の所が、蜜室で増えた分
//   ・その下に、その子の効き目。働いたときだけ、その行が光る（battle/combatDomainSense.js の domainFire）
//   ・いちばん下に、蜜室のぶん、余分に吸われた経験値。数え上がっていく。消えたあとも、少しのあいだ残る
//   点滅・揺れは無し。数は battle の domainReadout から受けとる
import { clamp01 } from '../../core/util.js';
import { drawShape } from '../fxShapes.js';
import { expText, mulText } from '../../battle/combatDomainSense.js';

export const PLATE_W = 212;
export const PLATE_TOP = 292;   // いちばん上でもここから：地図の左に出る「その子のウェブが進んだ」知らせ（ui/webProgressToast.js。下の端 280）に、かからない
const HEAD = 27, BAR = 47, ROW = 21, FOOT = 31, PAD = 11;
const SLIDE = 0.32;   // すべりこむ・出ていく秒
const STAY = 2.6;     // 消えたあと、まとめの数を見せておく秒
const GLOW = 1.4;     // 働いた行が、光っている秒

const ease = (k) => 1 - (1 - k) ** 3;
const rgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`; };

export class DomainPlate {
  constructor({ font = 'sans-serif' } = {}) {
    this.font = font;
    this.s = null;   // いま出ている札（無ければ null）
    this.t = 0;
  }

  /** 効き目が働いた */
  fire(zone, trait) { if (this.s?.z === zone) this.s.glow[trait] = 1; }
  /** 蜜室の倍率で、余分に吸われた */
  took(zone) { if (this.s?.z === zone) { this.s.glow.exp = 1; this.s.pop = 1; } }
  clear() { this.s = null; }

  /** R：battle の domainReadout（中にいなければ null） */
  update(dt, R) {
    this.t += dt;
    if (R && this.s?.z !== R.z) this.s = { z: R.z, R, k: 0, out: 0, shown: R.took, mul: R.mul, glow: { exp: 1 }, pop: 0 };
    const s = this.s;
    if (!s) return;
    if (R) { s.R = R; s.out = 0; if (R.mul !== s.mul) { s.mul = R.mul; s.glow.exp = 1; } } else s.out += dt;
    const hold = R || (!s.z.live && s.z.took > 0 && s.out < STAY);   // 消えた蜜室：余分に吸われた分を、しばらく見せる
    s.k = clamp01(s.k + (hold ? dt : -dt) / SLIDE);
    if (!hold && s.k <= 0) { this.s = null; return; }
    const total = s.z.took ?? 0;
    s.shown += (total - s.shown) * Math.min(1, dt * 7);   // 数え上がっていく
    if (total - s.shown < 1) s.shown = total;
    s.pop = Math.max(0, s.pop - dt / 0.35);
    for (const key of Object.keys(s.glow)) if ((s.glow[key] -= dt / GLOW) <= 0) delete s.glow[key];
  }

  get height() { const s = this.s; return s ? HEAD + BAR + s.R.rows.length * ROW + (s.shown > 0 ? FOOT : 0) + 8 : 0; }

  /** right・top：右上の角 */
  draw(g, right, top) {
    const s = this.s;
    if (!s) return;
    const { R } = s, k = ease(s.k), h = this.height, x = right - PLATE_W, live = R.mul > 1, col = R.color, now = this.t;
    g.save();
    g.globalAlpha *= clamp01(s.k * 1.6);
    g.translate((1 - k) * (PLATE_W + 30), 0);
    // 下地：その子の色のふち
    g.beginPath(); g.roundRect(x, top, PLATE_W, h, 12);
    g.fillStyle = 'rgba(20, 8, 26, 0.88)'; g.fill();
    g.save(); g.clip();
    const head = g.createLinearGradient(x, 0, right, 0);
    head.addColorStop(0, rgba(col, 0.62)); head.addColorStop(1, rgba(R.sub ?? col, 0.16));
    g.fillStyle = head; g.fillRect(x, top, PLATE_W, HEAD);
    g.restore();
    g.lineWidth = 1.5; g.strokeStyle = rgba(col, 0.9); g.stroke();
    // 名前
    g.textBaseline = 'middle';
    this.heart(g, x + PAD + 5, top + HEAD / 2 + 0.5, 7, '#ffffff');
    this.text(g, R.name, x + PAD + 18, top + HEAD / 2 + 1, R.name.length > 11 ? 12 : 14, '#ffffff', 'left', PLATE_W - PAD * 2 - 18);
    // 吸われる経験値：ふだんの量と、蜜室で増えた分
    let y = top + HEAD;
    const lit = s.glow.exp ?? 0, w = PLATE_W - PAD * 2, bx = x + PAD, by = y + 32;
    if (lit > 0) { g.fillStyle = rgba(col, 0.34 * lit); g.fillRect(x + 1, y, PLATE_W - 2, BAR); }
    this.text(g, '吸われる経験値', bx, y + 16, 13, '#f3dcea', 'left');
    this.text(g, live ? mulText(R.mul) : '×1', right - PAD, y + 15, live ? 23 + 3 * lit : 17, live ? '#ffffff' : '#a99ab0', 'right', 90, live ? col : null);
    const base = w / Math.max(1, R.mul);
    g.beginPath(); g.roundRect(bx, by, w, 8, 4); g.fillStyle = 'rgba(255,255,255,0.1)'; g.fill();
    if (live) {
      g.save();
      g.beginPath(); g.roundRect(bx, by, w, 8, 4); g.clip();
      const gr = g.createLinearGradient(bx + base, 0, bx + w, 0);
      gr.addColorStop(0, rgba(col, 0.75)); gr.addColorStop(1, R.glow);
      g.fillStyle = gr; g.fillRect(bx + base, by, w - base, 8);
      for (let i = 0; i < 4; i++) { const q = (now * 0.22 + i / 4) % 1; this.heart(g, bx + base + q * (w - base), by + 4, 3, 'rgba(255,255,255,0.75)'); }   // 増えた分の中を、ゆっくり流れていく
      g.restore();
    }
    g.save(); g.beginPath(); g.roundRect(bx, by, base, 8, 4); g.fillStyle = 'rgba(255,250,253,0.86)'; g.fill(); g.restore();
    // その子の効き目
    y += BAR;
    for (const r of R.rows) {
      const on = s.glow[r.trait] ?? 0, cy = y + ROW / 2;
      if (on > 0) { g.fillStyle = rgba(col, 0.55 * on); g.fillRect(x + 1, y, PLATE_W - 2, ROW); }
      this.heart(g, bx + 5, cy, 5 + 3 * on, on > 0 ? '#ffffff' : col);
      this.text(g, r.label, bx + 18, cy + 1, 13, on > 0 ? '#ffffff' : '#e6d3e2', 'left', w - 18 - (r.value ? 46 : 0));
      if (r.value) this.text(g, r.value, right - PAD, cy + 1, 13, on > 0 ? '#ffffff' : R.glow, 'right', 44);
      y += ROW;
    }
    // 蜜室のぶん
    if (s.shown > 0) {
      y += 4;
      g.fillStyle = rgba(col, 0.45); g.fillRect(bx, y, w, 1);
      this.text(g, '蜜室のぶん', bx, y + 16, 12.5, '#f3dcea', 'left');
      this.text(g, `+${expText(s.shown)}`, right - PAD, y + 16, 17 + 5 * s.pop, '#ffffff', 'right', 150, col);
    }
    g.restore();
  }

  heart(g, x, y, r, color) { g.save(); g.translate(x, y); drawShape(g, 'heart', r, color); g.restore(); }
  text(g, str, x, y, size, color, align, max = 999, glow = null) {
    g.font = `bold ${size}px ${this.font}`;
    g.textAlign = align;
    if (glow) { g.shadowColor = glow; g.shadowBlur = 10; }
    g.fillStyle = color;
    g.fillText(str, x, y, max);
    g.shadowBlur = 0;
  }
}
