// File: src/ui/relief/raised.js
// 高い床の箱（2026-12-27）：手前と横の面（材料の絵）・床・ふち石。GPU の面でためる
//   前は、一色の板に細い線だけで、のっぺりしていた。面ごとに、その高さの絵（faceArt.js）を貼り（引きのばさない）、
//   ふちには、床の上に少し乗って外へせり出す石（草原は、垂れる草）を置く。せり出した石の影は、面の絵に入っている
import { art } from '../dungeonRealism.js';
import { glSceneActive, glQuad } from '../glScene.js';
import { SHADE01 } from '../stone/gpu.js';
import { earthFaceArt } from '../meadowCave.js';
import { paintFace } from './faceArt.js';
import { paintCopeTop, paintCopeFront } from './trimArt.js';

const SIDE_W = SHADE01(0.42), SIDE_E = SHADE01(0.34);   // 横の面の暗さ（光は手前の上から。壁と同じ）
const COPE_W = SHADE01(0.18), COPE_E = SHADE01(0.14);
const FLAT = [1, 1, 1];

/** 高さ H（px）の面の絵。v：模様の種類（0〜2）／lip：ふち石つき（false は、段の横の面） */
export function faceOf(st, T, H, v = 0, lip = true) {
  const h = Math.max(4, Math.round(H));
  if (!st.face) return earthFaceArt(st.terrain, T, st.rh, h / st.rh, v);
  return art(`rf:${st.id}:${T}:${h}:${v}:${lip ? 1 : 0}`, T, h, (g) => paintFace(g, T, h, st.face, v, lip ? st.cope.h : 0));
}
const topArt = (st, T) => art(`rct:${st.id}:${T}`, T, st.cope.band + st.cope.out, (g) => paintCopeTop(g, T, st.cope.band + st.cope.out, st.cope));
const FRINGE = 15;   // 垂れる草の長さ
const copeH = (st) => (st.cope.grass ? FRINGE : st.cope.h);
const frontArt = (st, T) => art(`rcf:${st.id}:${T}`, T, copeH(st), (g) => paintCopeFront(g, T, copeH(st), st.cope));

/**
 * 高い床の箱 1 マス。描けたら true
 *   H：高さ（px）／cap：床の絵（{ img, sx, sy } か、写した絵）／edge：{ n, s, w, e, sw, se } そのがわが低い（ふち石を置く）
 *   base：{ s, w, e } 横・手前の面の、下のはしの高さ（px）／lift：床の明るさ（高い所ほど、少し明るい）
 */
export function raisedGL(P, x0, y0, T, H, st, { cap, edge, base, v = 0, alpha = 1, tint = FLAT, lift = 1 }) {
  if (!glSceneActive()) return false;
  const x1 = x0 + T, y1 = y0 + T;
  const G = (x, y, h) => P.ground(x, y, h);
  const c = (k, m = 1) => [k[0] * tint[0] * m, k[1] * tint[1] * m, k[2] * tint[2] * m, alpha];
  const showW = edge.w && P.tx < x0, showE = edge.e && P.tx > x1;
  if (showW && base.w < H) { const f = faceOf(st, T, H - base.w, v); glQuad(f, G(x0, y0, H), G(x0, y1, H), G(x0, y1, base.w), G(x0, y0, base.w), 0, 0, f.width, f.height, c(SIDE_W)); }
  if (showE && base.e < H) { const f = faceOf(st, T, H - base.e, v); glQuad(f, G(x1, y0, H), G(x1, y1, H), G(x1, y1, base.e), G(x1, y0, base.e), 0, 0, f.width, f.height, c(SIDE_E)); }
  if (cap) { const img = cap.img ?? cap, sx = cap.sx ?? 0, sy = cap.sy ?? 0; glQuad(img, G(x0, y0, H), G(x1, y0, H), G(x1, y1, H), G(x0, y1, H), sx, sy, sx + T, sy + T, c(FLAT, lift)); }
  if (edge.s && base.s < H) { const f = faceOf(st, T, H - base.s, v); glQuad(f, G(x0, y1, H), G(x1, y1, H), G(x1, y1, base.s), G(x0, y1, base.s), 0, 0, f.width, f.height, c(FLAT)); }
  // ---- ふち石 ----
  const b = st.cope.band, o = st.cope.out, h = copeH(st);
  const top = topArt(st, T), tw = top.width, th = top.height;
  const xw = edge.w ? x0 - o : x0, xe = edge.e ? x1 + o : x1;   // 角では、となりのふちの、せり出した所まで
  const yn = edge.n ? y0 - o : y0, ys = edge.s ? y1 + o : y1;
  const full = c(FLAT, lift);
  if (edge.n) glQuad(top, G(xe, y0 + b, H), G(xw, y0 + b, H), G(xw, y0 - o, H), G(xe, y0 - o, H), 0, 0, tw, th, c(COPE_W, lift));
  if (edge.w) glQuad(top, G(x0 + b, yn, H), G(x0 + b, ys, H), G(x0 - o, ys, H), G(x0 - o, yn, H), 0, 0, tw, th, full);
  if (edge.e) glQuad(top, G(x1 - b, ys, H), G(x1 - b, yn, H), G(x1 + o, yn, H), G(x1 + o, ys, H), 0, 0, tw, th, full);
  if (edge.s) glQuad(top, G(xw, y1 - b, H), G(xe, y1 - b, H), G(xe, y1 + o, H), G(xw, y1 + o, H), 0, 0, tw, th, full);
  if (!st.cope.grass) {   // 内がわの角（左右と手前は高いが、ななめが低い）：小さな四角でつなぐ
    if (edge.sw && !edge.s && !edge.w) glQuad(top, G(x0, y1 - b, H), G(x0 + b, y1 - b, H), G(x0 + b, y1, H), G(x0, y1, H), 2, 2, 2 + b, th - 3, full);
    if (edge.se && !edge.s && !edge.e) glQuad(top, G(x1 - b, y1 - b, H), G(x1, y1 - b, H), G(x1, y1, H), G(x1 - b, y1, H), 2, 2, 2 + b, th - 3, full);
  }
  const fr = frontArt(st, T), fw = fr.width, fh = fr.height;
  if (showW) glQuad(fr, G(x0 - o, yn, H), G(x0 - o, ys, H), G(x0 - o, ys, H - h), G(x0 - o, yn, H - h), 0, 0, fw, fh, c(COPE_W, 0.9));
  if (showE) glQuad(fr, G(x1 + o, yn, H), G(x1 + o, ys, H), G(x1 + o, ys, H - h), G(x1 + o, yn, H - h), 0, 0, fw, fh, c(COPE_E, 0.85));
  if (edge.s) glQuad(fr, G(xw, y1 + o, H), G(xe, y1 + o, H), G(xe, y1 + o, H - h), G(xw, y1 + o, H - h), 0, 0, fw, fh, full);
  return true;
}
