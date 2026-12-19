// File: src/ui/onoma.js
// オノマトペの文字（2026-12-16）：桃色・ぽってりした書体（ui/fonts.js の sfx）。強い言葉（ぴゅっぴゅ・絶頂）は、太い書体で大きく
//   drawOnoma：1 つ描く（どこからでも。HUD の演出・マップの上・シーン）
//   OnomaLayer：画面の座標で、ぽんと出て、少し浮いて、消える文字を並べる（main.js が、いちばん上に描く）
//   出かた：大きめに弾んで出る（0.14 秒）→ 少し傾いたまま、ゆっくり上へ → 最後の 0.35 秒で薄れる。点滅・揺れはしない
import { FONT, isStrongText } from './fonts.js';

const OUT = 'rgba(70, 0, 40, 0.95)';

/**
 * @param {CanvasRenderingContext2D} g
 * @param {string} text
 * @param {number} x
 * @param {number} y
 * @param {{ size?: number, strong?: boolean, alpha?: number, scale?: number, rot?: number, color?: string, align?: CanvasTextAlign }} o
 */
export function drawOnoma(g, text, x, y, { size = 18, strong = null, alpha = 1, scale = 1, rot = 0, color = null, align = 'center' } = {}) {
  if (!text || alpha <= 0.003) return;
  const big = strong ?? isStrongText(text);
  const px = Math.max(6, Math.round(size * (big ? 1.25 : 1)));
  g.save();
  g.globalAlpha *= alpha;
  g.translate(x, y);
  if (rot) g.rotate(rot);
  if (scale !== 1) g.scale(scale, scale);
  g.font = `${px}px ${big ? FONT.strong : FONT.sfx}`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  // ふち：濃い紫 → 白 → 桃色のグラデーション
  g.lineWidth = Math.max(3, px * 0.3);
  g.strokeStyle = OUT;
  g.strokeText(text, 0, 0);
  g.lineWidth = Math.max(1.5, px * 0.13);
  g.strokeStyle = '#ffffff';
  g.strokeText(text, 0, 0);
  g.fillStyle = gradOf(g, px, color, big);
  g.fillText(text, 0, 0);
  g.restore();
}

/**
 * 字の色（上から下へのグラデーション）。大きさ・色ごとに 1 つ作って、使い回す（2026-12-19）
 *   毎回作ると、弾む字を絵にして貼るしくみ（ui/textStamp.js）が「毎コマ違う色の字」と見て、絵を毎コマ作り直してしまう
 */
const GRADS = new Map();
function gradOf(g, px, color, big) {
  const key = `${px}|${color ?? (big ? '*big' : '*')}`;
  let gr = GRADS.get(key);
  if (gr) return gr;
  gr = g.createLinearGradient(0, -px * 0.55, 0, px * 0.5);
  if (color) { gr.addColorStop(0, '#ffe6f4'); gr.addColorStop(0.45, color); gr.addColorStop(1, color); }
  else if (big) { gr.addColorStop(0, '#fff0fa'); gr.addColorStop(0.4, '#ff6fc0'); gr.addColorStop(1, '#e0207e'); }
  else { gr.addColorStop(0, '#ffe2f2'); gr.addColorStop(0.5, '#ff8fcf'); gr.addColorStop(1, '#ff4fa8'); }
  if (GRADS.size > 200) GRADS.clear();
  GRADS.set(key, gr);
  return gr;
}

/** 出てからの経過で、弾み・浮き・薄れ */
export function onomaPose(t, life, rise = 14) {
  const pop = t < 0.14 ? 0.55 + (t / 0.14) * 0.75 : t < 0.26 ? 1.3 - 0.3 * ((t - 0.14) / 0.12) : 1;
  const alpha = Math.max(0, Math.min(1, t / 0.06, (life - t) / 0.35));
  return { scale: pop, alpha, dy: -rise * Math.min(1, t / life) };
}

export class OnomaLayer {
  constructor() {
    this.items = [];
  }

  clear() {
    this.items = [];
  }

  /**
   * 文字を出す（画面の座標）
   * @param {{ text: string, x: number, y: number, size?: number, strong?: boolean, life?: number, delay?: number, rot?: number, rise?: number, color?: string }} o
   */
  push({ text, x, y, size = 22, strong = null, life = 1.0, delay = 0, rot = null, rise = 16, color = null }) {
    if (!text) return;
    // 同じ言葉が、すぐ近くに出ているなら出さない（重ならない）
    if (this.items.some((it) => it.text === text && it.t < 0.35 && Math.abs(it.x - x) < 60 && Math.abs(it.y - y) < 40)) return;
    if (this.items.length >= 14) this.items.shift();
    this.items.push({ text, x, y, size, strong, life, t: -delay, rot: rot ?? (Math.random() - 0.5) * 0.24, rise, color });
  }

  update(dt) {
    for (const it of this.items) it.t += dt;
    this.items = this.items.filter((it) => it.t < it.life);
  }

  draw(g) {
    for (const it of this.items) {
      if (it.t < 0) continue;
      const p = onomaPose(it.t, it.life, it.rise);
      drawOnoma(g, it.text, it.x, it.y + p.dy, { size: it.size, strong: it.strong, alpha: p.alpha, scale: p.scale, rot: it.rot, color: it.color });
    }
  }
}
