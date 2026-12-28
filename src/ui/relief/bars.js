// File: src/ui/relief/bars.js
// 立体の棒と柱の部品（2026-12-28）：太さのある角材（prismGL）・丸い棒（roundGL）。梯子・手すり・柱・梁・櫓の足に使う
//   前は、画面の上の太い線（lineGL）で描いていて、近くで見ると、紙を切ったように平らだった
//   どれも GPU の面でためる。点は { x, y, h }（ワールド − カメラ・高さ px）／K：{ alpha, tint }
import { glQuad } from '../glScene.js';
import { rgba01 } from '../pitGL.js';

const FACE = [0.5, 0.6, 1, 0.74];   // 面の明るさ：北・東・南・西（光は、左の手前の上から）
const at = (P, p, dx, dy) => P.ground(p.x + dx, p.y + dy, p.h);
const seen = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0;
const mulK = (c, k, K) => { const t = K?.tint; return [c[0] * k * (t ? t[0] : 1), c[1] * k * (t ? t[1] : 1), c[2] * k * (t ? t[2] : 1), (c[3] ?? 1) * (K?.alpha ?? 1)]; };

/**
 * 角材：A から B へ。hw・hd：太さの半分（東西・南北。棒が東西・南北に寝ているときは、hh＝上下の半分も）
 *   col：色の文字（img があれば、掛ける色）／ks：面の明るさの上書き／ao：下の端（A）の暗さ
 */
export function prismGL(P, A, B, hw, hd, col, { img = null, ao = 0.82, cap = true, capK = 1.16 } = {}, K) {
  const c = typeof col === 'string' ? rgba01(col) : col;
  const C = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]];   // 北西・北東・南東・南西
  const a = C.map(([x, y]) => at(P, A, x, y)), b = C.map(([x, y]) => at(P, B, x, y));
  if (a.some((q) => q.z <= 1) || b.some((q) => q.z <= 1)) return;
  const iw = img?.width ?? 0, ih = img?.height ?? 0;
  for (const k of [0, 1, 3, 2]) {   // 手前（南）の面は、さいごに
    const n = (k + 1) % 4;   // k：北・東・南・西
    const tl = b[n], tr = b[k], br = a[k], bl = a[n];
    if (!seen(tl, tr, br)) continue;
    const hi = mulK(c, FACE[k], K), lo = mulK(c, FACE[k] * ao, K);
    glQuad(img, tl, tr, br, bl, 0, 0, iw, ih, [hi, hi, lo, lo]);
  }
  if (cap && B.h > A.h) glQuad(null, b[0], b[1], b[2], b[3], 0, 0, 0, 0, mulK(c, capK, K));
}

/** 寝かせた角材（梁・手すりの笠木）：A から B へ（同じ高さでも、斜めでもよい）。w：横の太さの半分・t：上下の太さ */
export function beamGL(P, A, B, w, t, col, { topK = 1.18, frontK = 0.86, underK = 0.5 } = {}, K) {
  const c = typeof col === 'string' ? rgba01(col) : col;
  const L = Math.hypot(B.x - A.x, B.y - A.y) || 1, nx = -(B.y - A.y) / L * w, ny = (B.x - A.x) / L * w;   // 進む向きの右がわ
  const g = (p, s, h) => P.ground(p.x + nx * s, p.y + ny * s, p.h + h);
  const top = [g(A, -1, 0), g(B, -1, 0), g(B, 1, 0), g(A, 1, 0)];
  if (top.some((q) => q.z <= 1)) return;
  const side = (s, k) => {
    const p0 = g(A, s, 0), p1 = g(B, s, 0), p2 = g(B, s, -t), p3 = g(A, s, -t);
    const lit = s > 0 === ny > 0 ? k : k * 0.8;
    if (s > 0 ? seen(p0, p1, p2) : seen(p1, p0, p3)) glQuad(null, p0, p1, p2, p3, 0, 0, 0, 0, [mulK(c, lit, K), mulK(c, lit, K), mulK(c, lit * 0.78, K), mulK(c, lit * 0.78, K)]);
  };
  side(-1, frontK * 0.72); side(1, frontK);
  void underK;
  glQuad(null, ...top, 0, 0, 0, 0, mulK(c, topK, K));
}

/** 丸い棒（東西か南北に寝た、細い横木）：A から B へ。r：半径。上に照り、下に陰 */
export function roundGL(P, A, B, r, col, K) {
  const c = typeof col === 'string' ? rgba01(col) : col;
  const a = P.ground(A.x, A.y, A.h), b = P.ground(B.x, B.y, B.h);
  if (a.z <= 1 || b.z <= 1) return;
  const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, ux = -dy / l, uy = dx / l;
  const flip = uy > 0 || (uy === 0 && ux > 0) ? 1 : -1;
  const p = (q, k) => ({ x: q.x + ux * flip * r * q.s * k, y: q.y + uy * flip * r * q.s * k });
  const band = (k0, k1, m0, m1) => { const c0 = mulK(c, m0, K), c1 = mulK(c, m1, K); glQuad(null, p(a, k0), p(b, k0), p(b, k1), p(a, k1), 0, 0, 0, 0, [c0, c0, c1, c1]); };
  band(-1, -0.35, 0.9, 1.3);
  band(-0.35, 1, 1.3, 0.42);
}
