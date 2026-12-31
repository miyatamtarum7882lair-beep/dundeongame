// File: src/ui/relief/overArch.js
// 通り口のアーチの上の壁（2026-12-31）：まぐさの上のはしから、壁の上のふちまでを、両わきの壁と同じ絵でふさぐ
//   前は、通路が壁の高さいっぱいの切れ目で、アーチの上に壁が無く、奥の暗がりが黒い四角に見えた（天井の高い広間で、とくに高く）
//   立てる所は、アーチと同じ奥行き（マスのまん中）。両わきの壁より半マス奥まるので、柱とまぐさは、いままでどおり手前に見える。下（通る所）は開いたまま
//   溶け方は、その行の壁と同じ（呼ぶ側が glFx で決める）。壁の絵を選ぶのは ui/view/archWall.js
import { glQuad } from '../glScene.js';
import { SHADE01, LIGHT_STOPS } from '../stone/gpu.js';
import { withK } from './shapes.js';
import { wallTrimGL } from './wallTrim.js';

const TH = 5;      // 厚み（半分。ワールドの量）
const LAP = 3;     // まぐさの上のはしに、すこし重ねる
const LEAST = 6;   // これより低いすき間は、ふさがない（まぐさが、もう壁の上まで届いている）

/** ふさぐ高さ [下, 上]。いらなければ null。top：まぐさの上のはし・H：両わきの壁の上のふち */
export const overSpan = (top, H) => (H - top < LEAST ? null : [top - LAP, H]);

/** 壁の面と同じ、下ほど暗い光（t：上のはしから何割か） */
function lightAt(t) {
  for (let k = 1; k < LIGHT_STOPS.length; k++) {
    const [t0, k0] = LIGHT_STOPS[k - 1], [t1, k1] = LIGHT_STOPS[k];
    if (t <= t1) return SHADE01(k0 + ((k1 - k0) * (t - t0)) / (t1 - t0));
  }
  return SHADE01(LIGHT_STOPS.at(-1)[1]);
}
const mul = (a, b) => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
const WHITE = [1, 1, 1];

/** 1 マスぶん。w：{ H, img 壁の面（高さぶんの 1 枚）, cap 上面（無ければ capC の色）, roof 回りぶち } */
function top(P, w, x0, y0, x1, y1, K) {
  const G = (x, y) => P.ground(x, y, w.H);
  glQuad(w.cap, G(x0, y0), G(x1, y0), G(x1, y1), G(x0, y1), 0, 0, w.cap?.width ?? 0, w.cap?.height ?? 0, withK(w.cap ? WHITE : w.capC, K));
}
/** 東西に渡すぶん（南北の通路）。x0：マスの左・y：まん中の線・h0：下のはし */
export function overEW(P, w, x0, T, y, h0, K, cell) {
  if (P.ground(x0, y, 0).z <= 24) return;
  const t = (w.H - h0) / w.H, x1 = x0 + T, wy = y + TH, G = (x, h) => P.ground(x, wy, h), hi = withK(WHITE, K), lo = withK(lightAt(t), K);
  top(P, w, x0, y - TH, x1, wy, K);
  glQuad(w.img, G(x0, w.H), G(x1, w.H), G(x1, h0), G(x0, h0), 0, 0, w.img.width, w.img.height * t, [hi, hi, lo, lo]);
  if (w.roof) wallTrimGL(P, x0, wy - T, T, w.H, { roof: w.roof }, { s: true }, cell, { alpha: K.alpha, tint: K.tint ?? undefined });
}
/** 南北に渡すぶん（東西の通路）の、1 行。x：まん中の線・y0：マスの上 */
export function overNS(P, w, x, y0, T, h0, K, cell) {
  const y1 = y0 + T;
  if (P.ground(x, y1, 0).z <= 24) return;
  top(P, w, x - TH, y0, x + TH, y1, K);
  if (Math.abs(P.tx - x) <= TH) return;   // ま上：横の面は見えない
  const west = P.tx < x, sx = west ? x - TH : x + TH, t = (w.H - h0) / w.H, G = (y, h) => P.ground(sx, y, h), side = SHADE01(west ? 0.4 : 0.35), hi = withK(side, K), lo = withK(mul(side, lightAt(t)), K);
  glQuad(w.img, G(y0, w.H), G(y1, w.H), G(y1, h0), G(y0, h0), 0, 0, w.img.width, w.img.height * t, [hi, hi, lo, lo]);
  if (w.roof) wallTrimGL(P, west ? sx : sx - T, y0, T, w.H, { roof: w.roof }, west ? { w: true } : { e: true }, cell, { alpha: K.alpha, tint: K.tint ?? undefined });
}
