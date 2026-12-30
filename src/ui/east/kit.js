// File: src/ui/east/kit.js
// 東洋の町の、立てて貼る小さな物の描き方（2026-12-31）：GPU が使えるときは面をためる（行の途中で 2D にもどすと、ためた壁を貼り直すので重い）。使えないときは 2D
import { glSceneActive, glQuad } from '../glScene.js';
import { lineGL } from '../boxGL.js';

/** 絵 im を、画面にまっすぐ立てて貼る。(x, y)：絵の中の (u, v)（0〜1）が来る点・w × h：大きさ・rot：その点を軸にしたかたむき・a 濃さ・vis 明るさ */
export function stick(g, im, x, y, w, h, { u = 0.5, v = 1, rot = 0, a = 1, vis = 1 } = {}) {
  const c = Math.cos(rot), s = Math.sin(rot), p = (dx, dy) => ({ x: x + dx * c - dy * s, y: y + dx * s + dy * c });
  const x0 = -w * u, y0 = -h * v, x1 = x0 + w, y1 = y0 + h;
  if (glSceneActive()) { glQuad(im, p(x0, y0), p(x1, y0), p(x1, y1), p(x0, y1), 0, 0, im.width, im.height, [vis, vis, vis, a]); return; }
  g.save();
  g.globalAlpha *= a * (0.5 + 0.5 * vis);
  g.translate(x, y);
  g.rotate(rot);
  g.drawImage(im, x0, y0, w, h);
  g.restore();
}
/** 折れ線（綱・糸）。col：'r,g,b' */
export function rope(g, pts, w, col, a = 1) {
  if (glSceneActive()) { for (let k = 1; k < pts.length; k++) lineGL(pts[k - 1], pts[k], w, `rgba(${col},${a.toFixed(3)})`); return; }
  g.save();
  g.strokeStyle = `rgba(${col},${a.toFixed(3)})`;
  g.lineWidth = w;
  g.beginPath();
  pts.forEach((p, k) => { if (k) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); });
  g.stroke();
  g.restore();
}
/** 台形の重み：lo0 まで 0、lo1 から hi1 まで 1、hi0 から先は 0 */
export const hump = (d, lo0, lo1, hi1, hi0) => (d <= lo0 || d >= hi0 ? 0 : d < lo1 ? (d - lo0) / (lo1 - lo0) : d > hi1 ? (hi0 - d) / (hi0 - hi1) : 1);
