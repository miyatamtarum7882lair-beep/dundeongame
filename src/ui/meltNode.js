// File: src/ui/meltNode.js
// 溶けかけたノード（2026-12-16）：勇者のウェブのノードが、経験値の濃さに溶けこんでいく見た目。
//   ・輪郭がとろりと揺れる、ゆがんだ玉（下へ少したるむ）。ふちは、ところどころ切れている
//   ・下から、細い雫が垂れる（のびて、ちぎれて、また垂れる）
//   ・まわりに、にじんだ淡い光。芯は少し流れて、片側へ寄る
//   melt：溶け具合 0〜1（0 = もとのノード、1 = いちばんとろけた）・dir：動いている向き（ラジアン。後ろへ尾を引く）
//   点滅はしない（ゆっくりした揺れだけ）
export const MELT_COLOR = { glow: 'rgba(127, 220, 255, 0.35)', glow0: 'rgba(127, 220, 255, 0)', light: '#e9fbff', mid: '#7fdcff', deep: 'rgba(79, 184, 232, 0.75)', rim: '#4fb8e8', drip: 'rgba(105, 200, 245, 0.85)', tail: 'rgba(200, 240, 255, 0.55)' };
// 2026-12-16：ノードの色分け（data/heroWeb.js の HERO_CATS）で、そのノードの色に溶ける。color（#rrggbb）から色の組を作る
const palettes = new Map();
export function meltPalette(color) {
  if (!color) return MELT_COLOR;
  if (palettes.has(color)) return palettes.get(color);
  const h = color.replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h.slice(0, 6), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const mixc = (t, k) => c.map((v, i) => Math.round(v + (t[i] - v) * k));
  const css = (a, al = 1) => `rgba(${a[0]}, ${a[1]}, ${a[2]}, ${al})`;
  const p = { glow: css(c, 0.35), glow0: css(c, 0), light: css(mixc([255, 255, 255], 0.82)), mid: css(c), deep: css(mixc([0, 0, 0], 0.3), 0.8), rim: css(mixc([0, 0, 0], 0.35)), drip: css(mixc([0, 0, 0], 0.18), 0.88), tail: css(mixc([255, 255, 255], 0.55), 0.55) };
  palettes.set(color, p);
  return p;
}

/**
 * @param {CanvasRenderingContext2D} g
 * @param {number} x
 * @param {number} y
 * @param {number} r
 * @param {{ t?: number, melt?: number, seed?: number, dir?: number|null, speed?: number, alpha?: number, color?: string|null }} o
 */
export function drawMeltNode(g, x, y, r, { t = 0, melt = 0.6, seed = 0, dir = null, speed = 0, alpha = 1, color = null } = {}) {
  if (alpha <= 0.01 || r <= 0.3) return;
  const C = meltPalette(color);
  const m = Math.max(0, Math.min(1, melt));
  g.save();
  g.globalAlpha *= alpha;
  // にじんだ光
  const gl = g.createRadialGradient(x, y + r * 0.2 * m, r * 0.3, x, y + r * 0.2 * m, r * (2 + 0.6 * m));
  gl.addColorStop(0, C.glow);
  gl.addColorStop(1, C.glow0);
  g.fillStyle = gl;
  g.beginPath();
  g.arc(x, y + r * 0.2 * m, r * (2 + 0.6 * m), 0, Math.PI * 2);
  g.fill();
  // 動いているときは、後ろへ尾（とけた跡）
  if (dir != null && speed > 0.05) {
    const bx = -Math.cos(dir);
    const by = -Math.sin(dir);
    const len = r * (1.6 + 2.2 * Math.min(1, speed));
    const tg = g.createLinearGradient(x, y, x + bx * len, y + by * len);
    tg.addColorStop(0, C.tail);
    tg.addColorStop(1, C.glow0);
    g.fillStyle = tg;
    g.beginPath();
    g.moveTo(x - by * r * 0.75, y + bx * r * 0.75);
    g.quadraticCurveTo(x + bx * len * 0.6 - by * r * 0.3, y + by * len * 0.6 + bx * r * 0.3, x + bx * len, y + by * len);
    g.quadraticCurveTo(x + bx * len * 0.6 + by * r * 0.3, y + by * len * 0.6 - bx * r * 0.3, x + by * r * 0.75, y - bx * r * 0.75);
    g.closePath();
    g.fill();
  }
  // 垂れる雫（2〜3 本。のびて、ちぎれて、また垂れる）
  const nd = m > 0.15 ? 2 + (seed % 2) : 0;
  for (let i = 0; i < nd; i++) {
    const per = 1.6 + ((seed * 7 + i * 3) % 5) * 0.25;
    const ph = ((t + i * 0.7 + seed * 0.37) % per) / per;   // 0〜1：のびる → ちぎれる
    const dx = (i - (nd - 1) / 2) * r * 0.55 + Math.sin(seed + i) * r * 0.12;
    const top = y + r * (0.75 + 0.25 * m);
    const len = r * (0.4 + 1.6 * m) * Math.min(1, ph / 0.75);
    const w = Math.max(0.8, r * 0.2 * (1 - 0.4 * ph));
    g.fillStyle = C.drip;   // 白い液の中でも見える、少し濃い色
    if (ph < 0.75) {
      g.beginPath();
      g.roundRect(x + dx - w / 2, top - r * 0.2, w, len + r * 0.2, w / 2);
      g.fill();
      g.beginPath();
      g.ellipse(x + dx, top + len, w * 1.15, w * 1.45, 0, 0, Math.PI * 2);
      g.fill();
    } else {   // ちぎれて落ちる雫
      const u = (ph - 0.75) / 0.25;
      g.save();
      g.globalAlpha *= 1 - u;
      g.beginPath();
      g.ellipse(x + dx, top + r * (0.4 + 1.6 * m) + u * r * 1.6, w * 1.1, w * 1.5, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
  }
  // とろりとゆがんだ玉
  const N = 22;
  const pts = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const wob = 1 + m * (0.1 * Math.sin(3 * a + t * 2.1 + seed) + 0.06 * Math.sin(5 * a - t * 2.9 + seed * 2));
    const sag = 1 + m * 0.32 * Math.max(0, Math.sin(a));   // 下へたるむ
    const squish = 1 - m * 0.12 * Math.max(0, -Math.sin(a));   // 上は少しつぶれる
    const rr = r * wob * sag * squish;
    pts.push({ x: x + Math.cos(a) * rr * (1 + 0.08 * m), y: y + Math.sin(a) * rr });
  }
  const body = () => {
    g.beginPath();
    for (let i = 0; i < N; i++) {
      const p0 = pts[i];
      const p1 = pts[(i + 1) % N];
      const mx = (p0.x + p1.x) / 2;
      const my = (p0.y + p1.y) / 2;
      if (i === 0) g.moveTo(mx, my);
      else g.quadraticCurveTo(p0.x, p0.y, mx, my);
    }
    const p0 = pts[0];
    const p1 = pts[1];
    g.quadraticCurveTo(p0.x, p0.y, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2);
    g.closePath();
  };
  const bg = g.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y + r * 0.25 * m, r * 1.35);
  bg.addColorStop(0, C.light);
  bg.addColorStop(0.55, C.mid);
  bg.addColorStop(1, C.deep);
  g.fillStyle = bg;
  body();
  g.fill();
  // ふち：ところどころ切れて、溶けた所はにじむ
  g.save();
  g.strokeStyle = C.rim;
  g.lineWidth = Math.max(0.8, r * 0.18);
  g.setLineDash([r * (1.6 - 0.9 * m), r * (0.2 + 0.9 * m)]);
  g.lineDashOffset = -t * r * 0.6;
  body();
  g.stroke();
  g.restore();
  // 芯：流れて、下へ寄る
  g.fillStyle = C.mid;
  g.globalAlpha *= 0.9;
  g.beginPath();
  g.ellipse(x + Math.sin(t * 0.9 + seed) * r * 0.12 * m, y + r * 0.18 * m, r * 0.42, r * 0.42 * (1 + 0.35 * m), 0, 0, Math.PI * 2);
  g.fill();
  // つや
  g.fillStyle = 'rgba(255, 255, 255, 0.85)';
  g.beginPath();
  g.ellipse(x - r * 0.32, y - r * 0.38, r * 0.26, r * 0.15, -0.5, 0, Math.PI * 2);
  g.fill();
  g.restore();
}
