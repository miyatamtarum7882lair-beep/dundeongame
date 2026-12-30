// File: src/ui/relief/stair.js
// 階段と梯子（2026-12-27）。GPU の面でためる：踏み面（材料・絨毯・段鼻の光）・蹴上げ・横の面（高い床と同じ材料）
//   前は、桃色か灰色の一色の帯が並ぶだけだった。2D の絵（levels3d.drawStairPersp）は、GPU が使えないときだけ
import { art } from '../dungeonRealism.js';
import { glQuad, glClipBelow } from '../glScene.js';
import { SHADE01 } from '../stone/gpu.js';
import { prismGL, roundGL, beamGL } from './bars.js';
import { rgba01 } from '../pitGL.js';
import { decoHeart } from '../drawKit.js';
import { faceOf } from './raised.js';
import { paintTread, paintRiser } from './trimArt.js';

const SIDE_W = SHADE01(0.42), SIDE_E = SHADE01(0.34), SIDE_S = SHADE01(0.2), RISE_SIDE = SHADE01(0.2), FLAT = [1, 1, 1];
const D = 16;   // 踏み面の絵の奥行き

/**
 * 階段 1 マス。RH：1 段（高さ 1）の px／sd：stairAt の { top, bot, dx, dy }／st：reliefStyleOf の作り
 *   low：{ w, e, s } となりの床の高さ（px。壁なら null：その横の面は見えない）
 *   run：{ l, r } 左右（段の向きの左右。南北の段は西・東、東西の段は北・南）に、同じ段が続くか／wall：{ l, r } 左右の、となりの高さ（px。壁なら Infinity）
 *   rim：下りる段の、手前のふちまで（ワールドの量。view/pitRim.js）
 */
export function stairGL(P, x0, y0, T, RH, sd, st, { low, run, wall, v = 0, alpha = 1, tint = FLAT, noClip = false, rim = 0 }) {
  const hi = sd.top * RH, lo = sd.bot * RH;
  const N = hi - lo > RH * 1.5 ? 6 : 4;
  const rise = (hi - lo) / N;
  const G = (x, y, h) => P.ground(x, y, h);
  const C = st.stair;
  const c = (k, m = 1) => [k[0] * tint[0] * m, k[1] * tint[1] * m, k[2] * tint[2] * m, alpha];
  const l = !run.l, r = !run.r;
  const key = `${st.id}:${T}:${l ? 1 : 0}${r ? 1 : 0}`;
  const tread = (k) => art(`rst:${key}:${(v + k) % 3}`, T, D, (g) => paintTread(g, T, D, C, l, r, (v + k) % 3));
  const riser = (k) => art(`rsr:${key}:${Math.round(rise)}:${(v + k) % 3}`, T, Math.round(rise), (g) => paintRiser(g, T, Math.round(rise), C, l, r, (v + k) % 3));
  // (u, d)：u 段の幅の向き 0〜T・d 高い側から低い側へ 0〜T
  const at = sd.dy === 1 ? (u, d, h) => G(x0 + u, y0 + d, h) : sd.dy === -1 ? (u, d, h) => G(x0 + u, y0 + T - d, h) : sd.dx === 1 ? (u, d, h) => G(x0 + d, y0 + u, h) : (u, d, h) => G(x0 + T - d, y0 + u, h);
  const step = T / N;
  const order = [];
  for (let k = 0; k < N; k++) order.push(k);   // k = 0：いちばん高い段
  if (sd.dy === -1) order.reverse();   // 奥から手前へ
  else if (sd.dx) { const mid = (k) => (sd.dx === 1 ? x0 + (k + 0.5) * step : x0 + T - (k + 0.5) * step); order.sort((a, b) => Math.abs(mid(b) - P.tx) - Math.abs(mid(a) - P.tx)); }
  if (lo < 0 && !noClip) glClipBelow(G(x0, y0 + T + rim, 0).y);
  // 横の面：段の形に切った、材料の絵（絵の上のはしは、段のいちばん上の高さ）。a → b：画面の左から右の向き、(ua, ub)：絵の中の位置
  const flank = (a, b, ua, ub, h, base, shade) => {
    if (base >= h) return;
    const f = faceOf(st, T, hi - base, v, false);
    glQuad(f, a(h), b(h), b(base), a(base), ua, hi - h, ub, f.height, c(shade));
    const n = rgba01(C.nose);   // 段の角の光（段の形が、横から読める）
    glQuad(null, a(h), b(h), b(h - 1.6), a(h - 1.6), 0, 0, 0, 0, [n[0] * tint[0] * shade[0], n[1] * tint[1] * shade[1], n[2] * tint[2] * shade[2], alpha]);
  };
  for (const k of order) {
    const top = hi - rise * k, d0 = k * step, d1 = d0 + step;
    const w = 1.12 - 0.035 * k;   // 低い段ほど、少し陰る
    if (sd.dy) {
      const ya = sd.dy === 1 ? y0 + d0 : y0 + T - d1, yb = ya + step;
      if (low.w != null && P.tx < x0) flank((q) => G(x0, ya, q), (q) => G(x0, yb, q), ya - y0, yb - y0, top, low.w, SIDE_W);
      if (low.e != null && P.tx > x0 + T) flank((q) => G(x0 + T, ya, q), (q) => G(x0 + T, yb, q), ya - y0, yb - y0, top, low.e, SIDE_E);
    }
    const tr = tread(k);
    glQuad(tr, at(0, d0, top), at(T, d0, top), at(T, d1, top), at(0, d1, top), 0, 0, tr.width, tr.height, c(FLAT, w));
    // 高い壁のわき：段の上と、壁の面の、足もとの影（段と壁の境目が、はっきりする）
    for (const [hw, u0, u1] of [[wall.l, 0, 13], [wall.r, T, T - 13]]) if (hw > top) {
      const a = [0.05, 0, 0.09, 0.45 * alpha], z = [0.05, 0, 0.09, 0];
      glQuad(null, at(u0, d0, top), at(u1, d0, top), at(u1, d1, top), at(u0, d1, top), 0, 0, 0, 0, [a, z, z, a]);
      if (sd.dy ? (u0 ? P.tx < x0 + T : P.tx > x0) : !u0) { const q = Math.min(hw, top + 13); glQuad(null, at(u0, d0, q), at(u0, d1, q), at(u0, d1, top), at(u0, d0, top), 0, 0, 0, 0, [z, z, a, a]); }
    }
    if (sd.dx) {
      const xa = sd.dx === 1 ? x0 + d0 : x0 + T - d1, xb = xa + step;
      if (low.s != null) flank((q) => G(xa, y0 + T, q), (q) => G(xb, y0 + T, q), xa - x0, xb - x0, top, low.s, SIDE_S);
      const seen = sd.dx === 1 ? P.tx > xb : P.tx < xa;   // 蹴上げが、こちらを向いている
      if (seen) { const ri = riser(k); glQuad(ri, at(0, d1, top), at(T, d1, top), at(T, d1, top - rise), at(0, d1, top - rise), 0, 0, ri.width, ri.height, c(RISE_SIDE, w)); }
    } else if (sd.dy === 1) {
      const ri = riser(k);
      glQuad(ri, at(0, d1, top), at(T, d1, top), at(T, d1, top - rise), at(0, d1, top - rise), 0, 0, ri.width, ri.height, c(FLAT, w));
    }
  }
  // 段のはしの面：高い床の途中から始まる段の、下の面・高い側のうら
  if (sd.dy && low.s != null) flank((q) => G(x0, y0 + T, q), (q) => G(x0 + T, y0 + T, q), 0, T, sd.dy === 1 ? lo : hi, low.s, FLAT);
  if (sd.dx && low.w != null && P.tx < x0) flank((q) => G(x0, y0, q), (q) => G(x0, y0 + T, q), 0, T, sd.dx === 1 ? hi : lo, low.w, SIDE_W);
  if (sd.dx && low.e != null && P.tx > x0 + T) flank((q) => G(x0 + T, y0, q), (q) => G(x0 + T, y0 + T, q), 0, T, sd.dx === 1 ? lo : hi, low.e, SIDE_E);
  if (lo < 0 && !noClip) glClipBelow();
}

const RAILS = [0.24, 0.76];   // 2 本の柱の、マスの中の場所
/**
 * 梯子 1 マス：高い床の壁に立てかける（2026-12-28 描き直し：太さのある柱・丸い横木・ふちに掛ける金具・足もとの止め・壁と床の影）
 *   L：{ rail, rung, kind wood 木（縄で結ぶ）・iron 鉄（びょう止め）・brass 真鍮（車輪つき）, hook 金具の色 }
 *   体が上る場所は dungeon/climbTime.js の LEAN・GRIP と合わせる
 */
export function ladderGL(P, x0, y0, T, RH, sd, L, { alpha = 1, tint = FLAT } = {}) {
  const ux = -sd.dx, uy = -sd.dy;   // 壁の向き
  const hb = sd.bot * RH, top = sd.top * RH, ht = top + 26;
  const lean = T * 0.3;
  const wallX = ux > 0 ? x0 + T : x0, wallY = uy > 0 ? y0 + T : y0;
  const K = { alpha, tint };
  const iron = L.kind === 'iron' || L.kind === 'brass';
  const th = iron ? 2.6 : 3.6;   // 柱の太さの半分
  // v：足もと 0 〜 ふちの高さ 1（ふちの上へ、まっすぐ伸びる）
  const at = (k, v, out = 0) => {
    const t = Math.min(1, v), off = lean * (1 - t) + 5 + out, u = T * k, h = v <= 1 ? hb + (top - hb) * v : top + (ht - top) * (v - 1);
    return uy ? { x: x0 + u, y: wallY - uy * off, h } : { x: wallX - ux * off, y: y0 + u, h };
  };
  const wall = (k, h, dx = 0) => (uy ? P.ground(x0 + T * k + dx, wallY - uy * 0.6, h) : P.ground(wallX - ux * 0.6, y0 + T * k + dx, h));
  const n = Math.max(4, Math.round((top - hb) / 15));
  // 壁に落ちる影：柱と横木の形のまま、右下へずれて、上へいくほど壁に寄る（くっきり）
  const sh = (a) => [0.05, 0, 0.09, a * alpha];
  const faces = uy < 0 || (ux < 0 ? P.tx > x0 : P.tx < x0 + T);   // 壁の面が、こちらを向いている
  if (faces) {
    for (const k of RAILS) { const w = 4.5, d = 9; glQuad(null, wall(k, top - 8, d - w - 5), wall(k, top - 8, d + w - 5), wall(k, hb, d + w + 5), wall(k, hb, d - w + 5), 0, 0, 0, 0, [sh(0.42), sh(0.42), sh(0.2), sh(0.2)]); }
    for (let i = 1; i < n; i++) { const h = hb + ((top - hb) * i) / n - 5; if (h > hb + 2) glQuad(null, wall(RAILS[0], h + 2, 7), wall(RAILS[1], h + 2, 7), wall(RAILS[1], h - 2, 7), wall(RAILS[0], h - 2, 7), 0, 0, 0, 0, sh(0.24)); }
  }
  // 床の影と、足もとの止め（木は小さな台・鉄は足金）
  for (const k of RAILS) {
    const f = at(k, 0), q = P.ground(f.x + 3, f.y + 2, hb), r = 9 * q.s;
    glQuad(null, { x: q.x - r, y: q.y - r * 0.35 }, { x: q.x + r * 1.3, y: q.y - r * 0.35 }, { x: q.x + r * 1.1, y: q.y + r * 0.45 }, { x: q.x - r * 0.8, y: q.y + r * 0.45 }, 0, 0, 0, 0, sh(0.42));
    prismGL(P, { x: f.x, y: f.y, h: hb }, { x: f.x, y: f.y, h: hb + (iron ? 4 : 5) }, th + 3, th + 2.5, L.foot ?? (iron ? '#3c3846' : '#5a3a24'), {}, K);
  }
  // 奥の柱（横から見たとき）→ 横木 → 手前の柱
  const rail = (k) => {
    const o = { ao: 0.7, cap: false };
    prismGL(P, at(k, 0), at(k, 1), th, th, L.rail, o, K);
    prismGL(P, at(k, 1), at(k, 2), th, th, L.rail, { ao: 0.95 }, K);
  };
  const order = uy ? [] : RAILS.slice(0, 1);
  for (const k of order) rail(k);
  for (let i = 1; i <= n; i++) {
    const v = i / n - 0.35 / n, a = at(RAILS[0], v, -1.2), b = at(RAILS[1], v, -1.2);
    roundGL(P, a, b, iron ? 2 : 2.7, L.rung, K);
  }
  { const v = 1.62; roundGL(P, at(RAILS[0], v), at(RAILS[1], v), iron ? 1.8 : 2.3, L.rung, K); }   // ふちの上の、つかむ横木
  for (const k of uy ? RAILS : RAILS.slice(1)) rail(k);
  // 木：横木のつけ根を縄で結ぶ／鉄：びょう
  for (let i = 1; i <= n; i++) for (const k of RAILS) {
    const p = at(k, i / n - 0.35 / n, 0.5), s = th + (iron ? 0.2 : 0.8);
    if (iron) { const q = P.ground(p.x, p.y + s, p.h), r = 1.3 * q.s; glQuad(null, { x: q.x - r, y: q.y - r }, { x: q.x + r, y: q.y - r }, { x: q.x + r, y: q.y + r }, { x: q.x - r, y: q.y + r }, 0, 0, 0, 0, [0.95 * tint[0], 0.92 * tint[1], tint[2], 0.8 * alpha]); } else prismGL(P, { ...p, h: p.h - 2.2 }, { ...p, h: p.h + 2.2 }, s, s, L.rope ?? '#d8c09a', { cap: false, ao: 0.72 }, K);
  }
  // ふちに掛ける金具：柱の上から、台の床へ折れる。先に、小さなハート
  for (const k of RAILS) {
    const p = at(k, 1), h = top + 2.4, hook = L.hook ?? '#c79a4a';
    const q = uy ? { x: p.x, y: wallY + uy * 13, h } : { x: wallX + ux * 13, y: p.y, h };
    beamGL(P, { ...p, h }, q, 2.6, 2.6, hook, {}, K);
    const e = P.ground(...(uy ? [p.x, p.y] : [p.x, p.y]), ht + 3), r = 5.2 * e.s, heart = art('rladderHeart', 28, 28, (g) => { decoHeart(g, 14, 14, 11, '#7a1a4a'); decoHeart(g, 14, 13, 9, '#ff7ab8'); g.fillStyle = 'rgba(255,240,250,0.8)'; g.fillRect(8, 8, 4, 2); });
    glQuad(heart, { x: e.x - r, y: e.y - r }, { x: e.x + r, y: e.y - r }, { x: e.x + r, y: e.y + r }, { x: e.x - r, y: e.y + r }, 0, 0, 28, 28, [tint[0], tint[1], tint[2], alpha]);
  }
}
