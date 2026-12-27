// File: src/ui/relief/stair.js
// 階段と梯子（2026-12-27）。GPU の面でためる：踏み面（材料・絨毯・段鼻の光）・蹴上げ・横の面（高い床と同じ材料）
//   前は、桃色か灰色の一色の帯が並ぶだけだった。2D の絵（levels3d.drawStairPersp）は、GPU が使えないときだけ
import { art } from '../dungeonRealism.js';
import { glQuad, glClipBelow } from '../glScene.js';
import { SHADE01 } from '../stone/gpu.js';
import { lineGL } from '../boxGL.js';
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
 */
export function stairGL(P, x0, y0, T, RH, sd, st, { low, run, wall, v = 0, alpha = 1, tint = FLAT, noClip = false }) {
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
  if (lo < 0 && !noClip) glClipBelow(G(x0, y0 + T, 0).y);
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

/** 梯子 1 マス：高い床の壁に立てかける（levels3d.drawLadderPersp と同じ形。木か鉄） */
export function ladderGL(P, x0, y0, T, RH, sd, { rail, rung }, { alpha = 1, tint = FLAT } = {}) {
  const ux = -sd.dx, uy = -sd.dy;
  const hb = sd.bot * RH, ht = sd.top * RH + 14;
  const lean = T * 0.32;
  const wallX = ux > 0 ? x0 + T : x0, wallY = uy > 0 ? y0 + T : y0;
  const K = { alpha, tint };
  const at = (k, v) => {   // k：横 0〜1、v：足もと 0 〜 上 1
    const off = lean * (1 - v) + 4 * v, u = T * (0.22 + 0.56 * k), h = hb + (ht - hb) * v;
    return uy ? P.ground(x0 + u, wallY - uy * off, h) : P.ground(wallX - ux * off, y0 + u, h);
  };
  // 影：壁の面と床に、少しずれて
  for (const k of [0, 1]) {
    const f = at(k, 0), b = uy ? P.ground(x0 + T * (0.22 + 0.56 * k) + 6, wallY - uy * 1, hb) : P.ground(wallX - ux * 1, y0 + T * (0.22 + 0.56 * k), hb);
    const u = uy ? P.ground(x0 + T * (0.22 + 0.56 * k) + 6, wallY - uy * 1, sd.top * RH - 8) : P.ground(wallX - ux * 1, y0 + T * (0.22 + 0.56 * k), sd.top * RH - 8);
    lineGL(f, b, 5 * f.s, 'rgba(14,0,20,0.4)', { alpha });
    lineGL(b, u, 5 * f.s, 'rgba(14,0,20,0.34)', { alpha });
  }
  const n = Math.max(3, Math.round((ht - hb) / 16));
  for (let k = 1; k < n; k++) {
    const a = at(0, k / n), b = at(1, k / n), s = a.s;
    lineGL({ x: a.x, y: a.y + 1.6 * s }, { x: b.x, y: b.y + 1.6 * s }, 3 * s, 'rgba(20,4,14,0.75)', K);
    lineGL(a, b, Math.max(1.5, 4 * s), rung, K);
    lineGL({ x: a.x, y: a.y - 1.3 * s }, { x: b.x, y: b.y - 1.3 * s }, Math.max(1, 1.2 * s), 'rgba(255,244,228,0.55)', K);
  }
  for (const k of [0, 1]) {
    const a = at(k, 0), b = at(k, 1), s = a.s;
    lineGL({ x: a.x + 1.4 * s, y: a.y }, { x: b.x + 1.4 * b.s, y: b.y }, Math.max(2, 6 * s), 'rgba(20,4,14,0.7)', K);
    lineGL(a, b, Math.max(2, 5.4 * s), rail, K);
    lineGL({ x: a.x - 1.5 * s, y: a.y }, { x: b.x - 1.5 * b.s, y: b.y }, Math.max(1, 1.4 * s), 'rgba(255,230,200,0.45)', K);
    const r = 7 * b.s, heart = art('rladderHeart', 28, 28, (g) => { decoHeart(g, 14, 14, 11, '#7a1a4a'); decoHeart(g, 14, 13, 9, '#ff7ab8'); g.fillStyle = 'rgba(255,240,250,0.8)'; g.fillRect(8, 8, 4, 2); });
    glQuad(heart, { x: b.x - r, y: b.y - r }, { x: b.x + r, y: b.y - r }, { x: b.x + r, y: b.y + r }, { x: b.x - r, y: b.y + r }, 0, 0, 28, 28, [tint[0], tint[1], tint[2], alpha]);
  }
}
