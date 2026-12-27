// File: src/ui/relief/shapes.js
// 置き物の形の部品（2026-12-27）：絵つきの箱と、回して作る丸い形（岩・樽・湯のみ）。GPU の面でためる
//   P：カメラ（ui/perspective.js）／K：{ alpha, tint }（濃さと、掛ける色。見えていない所は暗く）
import { glQuad } from '../glScene.js';
import { rgba01 } from '../pitGL.js';

export const scale = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
export const withK = (c, { alpha = 1, tint = null } = {}) => (tint ? [c[0] * tint[0], c[1] * tint[1], c[2] * tint[2], (c[3] ?? 1) * alpha] : [c[0], c[1], c[2], (c[3] ?? 1) * alpha]);
const WHITE = [1, 1, 1, 1];

/** 色（文字か [r, g, b]）か、絵 → { img, c } */
const paintOf = (p) => (p == null ? null : typeof p === 'string' ? { img: null, c: rgba01(p) } : Array.isArray(p) ? { img: null, c: p } : { img: p, c: WHITE });

/**
 * 絵つきの箱（X0..X1 × Y0..Y1 × h0..h1）。見える面だけ
 *   top・front・side：色の文字か、絵（面いっぱいに伸ばす）。uv：上面の絵の使う所 [u0, v0, u1, v1]／ks：横の面の明るさ／ao：下ほど暗く
 */
export function boxArt(P, X0, Y0, X1, Y1, h0, h1, { top, front, side = front, uv = null, ks = 0.62, kf = 1, ao = 0.72 }, K) {
  const G = (x, y, h) => P.ground(x, y, h);
  const face = (p, a, b, c, d, k) => {
    const f = paintOf(p);
    if (!f) return;
    const t = withK(scale(f.c, k), K), l = withK(scale(f.c, k * ao), K);
    glQuad(f.img, a, b, c, d, 0, 0, f.img?.width ?? 0, f.img?.height ?? 0, [t, t, l, l]);
  };
  if (P.tx < X0) face(side, G(X0, Y0, h1), G(X0, Y1, h1), G(X0, Y1, h0), G(X0, Y0, h0), ks);
  if (P.tx > X1) face(side, G(X1, Y1, h1), G(X1, Y0, h1), G(X1, Y0, h0), G(X1, Y1, h0), ks * 1.08);
  face(front, G(X0, Y1, h1), G(X1, Y1, h1), G(X1, Y1, h0), G(X0, Y1, h0), kf);
  const t = paintOf(top);
  if (t) glQuad(t.img, G(X0, Y0, h1), G(X1, Y0, h1), G(X1, Y1, h1), G(X0, Y1, h1), ...(uv ?? [0, 0, t.img?.width ?? 0, t.img?.height ?? 0]), withK(t.c, K));
}

/** 床の上の、暗い影（家具の下） */
export function underShade(P, X0, Y0, X1, Y1, a, K) {
  glQuad(null, P.ground(X0, Y0), P.ground(X1, Y0), P.ground(X1, Y1), P.ground(X0, Y1), 0, 0, 0, 0, [0.04, 0.01, 0.05, a * (K?.alpha ?? 1)]);
}

/**
 * 回して作る形（中心 cx, cy）。rings：下から [{ h, r }]（px）
 *   seg：面の数／noise(k, ring)：半径の倍率（岩のでこぼこ）／col(ring, k)：色 [r, g, b]／img：巻く絵（u は 1 周で wrap 回）
 *   lid：上の面の色か、絵（四角の絵を、輪の外接で貼る）／sy：奥行きの倍率
 * 光は、左の手前の上から
 */
export function latheGL(P, cx, cy, rings, { seg = 10, noise = null, col, img = null, wrap = 2, lid = null, sy = 1 }, K) {
  const pts = rings.map((q, j) => {
    const row = [];
    for (let k = 0; k < seg; k++) {
      const a = (k / seg) * Math.PI * 2, r = q.r * (noise ? noise(k, j) : 1);
      row.push(P.ground(cx + Math.cos(a) * r, cy + Math.sin(a) * r * sy, q.h));
    }
    return row;
  });
  const lights = [];
  for (let k = 0; k < seg; k++) { const a = (k / seg) * Math.PI * 2; lights.push(0.66 + 0.26 * Math.sin(a) - 0.2 * Math.cos(a)); }
  for (let j = 0; j < rings.length - 1; j++) {
    const lo = pts[j], hi = pts[j + 1];
    const slope = Math.min(0.35, Math.max(-0.2, ((rings[j].r - rings[j + 1].r) / Math.max(1, rings[j + 1].h - rings[j].h)) * 0.3));   // 上を向いた面ほど明るい
    for (let k = 0; k < seg; k++) {
      const n = (k + 1) % seg;
      const tl = hi[n], tr = hi[k], br = lo[k], bl = lo[n];
      if ((tr.x - tl.x) * (br.y - tl.y) - (tr.y - tl.y) * (br.x - tl.x) <= 0 && (br.x - tl.x) * (bl.y - tl.y) - (br.y - tl.y) * (bl.x - tl.x) <= 0) continue;   // 向こうがわ
      const c = (row, i) => withK(scale(col(row, i), lights[i] + slope), K);
      const u0 = img ? (1 - (k + 1) / seg) * img.width * wrap : 0, u1 = img ? (1 - k / seg) * img.width * wrap : 0;
      const H = rings[rings.length - 1].h || 1;
      glQuad(img, tl, tr, br, bl, u0, img ? (1 - rings[j + 1].h / H) * img.height : 0, u1, img ? (1 - rings[j].h / H) * img.height : 0, [c(j + 1, n), c(j + 1, k), c(j, k), c(j, n)]);
    }
  }
  if (!lid) return;
  const top = rings[rings.length - 1], last = pts[pts.length - 1], f = paintOf(lid);
  if (f.img) { const r = top.r; glQuad(f.img, P.ground(cx - r, cy - r * sy, top.h), P.ground(cx + r, cy - r * sy, top.h), P.ground(cx + r, cy + r * sy, top.h), P.ground(cx - r, cy + r * sy, top.h), 0, 0, f.img.width, f.img.height, withK(f.c, K)); return; }
  const c = withK(f.c, K);
  for (let k = 1; k < seg - 1; k += 2) glQuad(null, last[0], last[k], last[k + 1], last[Math.min(seg - 1, k + 2)], 0, 0, 0, 0, c);
}
