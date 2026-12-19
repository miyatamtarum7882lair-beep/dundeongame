// File: src/ui/academyParts.js
// サキュバス学園の子の HUD の演出（ui/academyFx.js と、子ごとの ui/*Fx.js）で、みんなが使う小さな部品。
//   体の部分（胸・お尻・足・唇）は、まずコードで描いた仮の絵（docs/academy/design.md の 3）。画像が届いたら、差し替える。
//   大きさの目安：濃さの管が、約 13cm（管の高さ 170 のとき、1cm ≒ 13）。
export const SKIN = { light: '#fff0ea', mid: '#ffd9cf', shade: '#f7b3b0', deep: '#e58a96', line: 'rgba(200, 96, 120, 0.55)' };
export const PINK = { hot: '#ff2d86', main: '#ff6fb5', soft: '#ffb3d9', pale: '#ffe4f2', ink: '#c2185b' };
export const NODE_BLUE = '#7ff0ff';

export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const lerp = (a, b, k) => a + (b - a) * k;
export const easeOut = (k) => 1 - (1 - clamp01(k)) ** 3;
export const easeInOut = (k) => { const x = clamp01(k); return x < 0.5 ? 4 * x * x * x : 1 - ((-2 * x + 2) ** 3) / 2; };
/** 0 → 1 → 0（山なり） */
export const hill = (k) => Math.sin(Math.PI * clamp01(k));
/** ぷるんと戻る（1 から始まって 0 へ。少し行きすぎる） */
export const wobble = (k, freq = 3) => { const x = clamp01(k); return Math.cos(x * Math.PI * freq) * (1 - x) ** 2; };

/** 色に、透明度を付ける（#rrggbb → rgba） */
export function rgba(hex, a = 1) {
  const h = String(hex ?? '#ff6fb5').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  if (!Number.isFinite(n)) return `rgba(255, 111, 181, ${a})`;
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`;
}

/** ハートの道（塗り・線は、呼ぶ側で） */
export function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.9);
  g.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.8, y - s * 1.15, x, y - s * 0.4);
  g.bezierCurveTo(x + s * 0.8, y - s * 1.15, x + s * 1.5, y - s * 0.1, x, y + s * 0.9);
  g.closePath();
}

export function heart(g, x, y, s, color = PINK.main) {
  heartPath(g, x, y, s);
  g.fillStyle = color;
  g.fill();
}

/** 雫（しずく）：ang の向きへ飛んでいる。r：ふくらみの半径 */
export function drop(g, x, y, r, ang = Math.PI / 2, color = '#fff6fb', rim = 'rgba(255, 111, 181, 0.7)') {
  g.save();
  g.translate(x, y);
  g.rotate(ang - Math.PI / 2);
  g.beginPath();
  g.moveTo(0, -r * 2.1);
  g.bezierCurveTo(r * 0.35, -r * 1.1, r, -r * 0.5, r, 0.1 * r);
  g.arc(0, 0.1 * r, r, 0, Math.PI);
  g.bezierCurveTo(-r, -r * 0.5, -r * 0.35, -r * 1.1, 0, -r * 2.1);
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.lineWidth = 1;
  g.strokeStyle = rim;
  g.stroke();
  g.fillStyle = 'rgba(255, 255, 255, 0.9)';
  g.beginPath();
  g.arc(-r * 0.3, -r * 0.1, r * 0.28, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** やわらかい丸み（胸・お尻）：左上から光が当たる、ぷにっとした球 */
export function softBall(g, x, y, r, { light = SKIN.light, mid = SKIN.mid, shade = SKIN.shade, deep = SKIN.deep, rim = null, alpha = 1 } = {}) {
  g.save();
  g.globalAlpha *= alpha;
  const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.42, r * 0.08, x, y, r * 1.02);
  gr.addColorStop(0, light);
  gr.addColorStop(0.45, mid);
  gr.addColorStop(0.86, shade);
  gr.addColorStop(1, deep);
  g.fillStyle = gr;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  if (rim) {
    g.lineWidth = 1.6;
    g.strokeStyle = rim;
    g.stroke();
  }
  // つや
  g.fillStyle = 'rgba(255, 255, 255, 0.5)';
  g.beginPath();
  g.ellipse(x - r * 0.36, y - r * 0.46, r * 0.24, r * 0.13, -0.6, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/**
 * 管は、体（胸・お尻）の手前に立つ：管と、その口金のところだけ、描かないようにする（濃さのゲージは、乗られていても読める）。
 *   g.save() のあとに呼んで、体を描いたら g.restore()
 */
export function tubeCutout(g, tube, join = null, m = 3) {
  if (!tube) return;
  const tb = tube.y + tube.h + 2;                       // 管の底
  const jb = Math.max(tb, (join?.y ?? tb) + 9);          // 口金と、枝管の合わさる所
  g.beginPath();
  g.rect(-4000, -4000, 8000, 8000);
  g.roundRect(tube.x - m, tube.y - 10, tube.w + m * 2, tb - tube.y + 10, [tube.w / 2 + m, tube.w / 2 + m, 4, 4]);
  if (jb > tb) g.roundRect(tube.x + tube.w / 2 - 10, tb, 20, jb - tb, [0, 0, 8, 8]);
  g.clip('evenodd');
}

/** 2 次ベジェの上の点（k：0〜1） */
export function quadAt(p0, p1, p2, k) {
  const u = 1 - k;
  return { x: u * u * p0.x + 2 * u * k * p1.x + k * k * p2.x, y: u * u * p0.y + 2 * u * k * p1.y + k * k * p2.y };
}

/** 管の上の右に積む札（「腰振り（あと 3）」など）。ほかの札（おあずけの札・もみほぐし）と同じ形 */
export function pill(g, { left, y, text, color = PINK.main, font = 'sans-serif' }) {
  if (left == null || y == null || !text) return;
  g.save();
  g.font = `bold 11px ${font}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const w = g.measureText(text).width + 16;
  g.fillStyle = 'rgba(40, 8, 30, 0.88)';
  g.beginPath();
  g.roundRect(left, y - 9, w, 18, 9);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 1.2;
  g.stroke();
  g.fillStyle = '#ffe4f2';
  g.fillText(text, left + w / 2, y + 1);
  g.restore();
}

/** 点の列（折れ線）の、はじめから k（0〜1）のぶんだけを描く。最後の点（筆先）を返す */
export function strokePartial(g, pts, k) {
  if (!pts?.length) return null;
  const n = Math.max(1, (pts.length - 1) * clamp01(k));
  const full = Math.floor(n);
  const f = n - full;
  g.beginPath();
  g.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i <= full; i++) g.lineTo(pts[i].x, pts[i].y);
  let tip = pts[Math.min(full, pts.length - 1)];
  if (full < pts.length - 1 && f > 0) {
    const a = pts[full];
    const b = pts[full + 1];
    tip = { x: lerp(a.x, b.x, f), y: lerp(a.y, b.y, f) };
    g.lineTo(tip.x, tip.y);
  }
  g.stroke();
  return tip;
}

/** 3 次ベジェを、点の列に */
export function bezierPts(p0, p1, p2, p3, n = 12) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const u = 1 - t;
    out.push({
      x: u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      y: u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
    });
  }
  return out;
}

/** 飛ぶ粒（雫・ハート）の入れもの：{ x, y, vx, vy, g（重力）, life, age, kind, size, color } */
export class Bits {
  constructor() {
    this.list = [];
  }

  add(b) {
    this.list.push({ age: 0, life: 1, g: 0, size: 3, kind: 'heart', color: PINK.main, delay: 0, ...b });
  }

  clear() {
    this.list.length = 0;
  }

  get length() {
    return this.list.length;
  }

  update(dt) {
    for (const b of this.list) {
      if (b.delay > 0) { b.delay -= dt; continue; }
      b.age += dt;
      b.vy += b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    this.list = this.list.filter((b) => b.age < b.life);
  }

  draw(g) {
    for (const b of this.list) {
      if (b.delay > 0) continue;
      const k = b.age / b.life;
      g.save();
      g.globalAlpha *= Math.min(1, (1 - k) / 0.35);
      if (b.kind === 'drop') drop(g, b.x, b.y, b.size, Math.atan2(b.vy, b.vx), b.color);
      else if (b.kind === 'dot') { g.fillStyle = b.color; g.shadowColor = b.color; g.shadowBlur = 6; g.beginPath(); g.arc(b.x, b.y, b.size * (1 - 0.4 * k), 0, Math.PI * 2); g.fill(); }
      else heart(g, b.x, b.y, b.size * (1 - 0.3 * k), b.color);
      g.restore();
    }
  }
}
