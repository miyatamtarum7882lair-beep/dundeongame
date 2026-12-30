// File: src/ui/lagoon/water.js
// 水の都の水面（2026-12-30）：青むらさきの、静かな水。
//   止まった水の色は、512 px でくり返す 1 枚の絵（マスの目に関係なく、つながって見える）。床の層が 1 回だけ描いて覚える
//   動くのは、その上に重ねる、さざ波の線 2 枚だけ。ゆっくり、ちがう向きへ流す（見えている水のマスを 1 つの形にまとめて、2 回塗るだけ）
//   2026-12-15 の湖（ui/east3d.js の waterCached）は、マスごとに絵を貼るので、水が画面の半分を占めるこの町では、貼る回数が多すぎる
import { art } from '../dungeonRealism.js';
import { gpuCache } from '../gpuReset.js';
import { hash } from '../cellHash.js';
import { rectInset, shoreCode } from './shore.js';
import { cascadeAnim, cascadeFog, stepRow } from './steps.js';
import { dryFog } from './dryFog.js';
import { PAST, fallFoot, moonOnWater, padRings, shoreWaves } from './splash.js';

const N = 256, PX = 2;   // 256 × 256 の点を、2 倍に
export const WATER_TILE = N * PX;

/** くり返す波の高さ（0〜1）。横に長く、縦に細かい */
function field(seed) {
  const out = new Float32Array(N * N), W = [];
  for (let i = 0; i < 9; i++) W.push([Math.round((hash(i, seed, 1) - 0.5) * 7), 3 + Math.floor(hash(i, seed, 2) * 11), hash(i, seed, 3) * 6.283, 1 / (1.6 + i * 0.35)]);
  const k = (Math.PI * 2) / N;
  let lo = Infinity, hi = -Infinity;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const wx = x + 5 * Math.sin(k * (3 * y + 2 * x) + seed), wy = y + 3 * Math.sin(k * (4 * x) + seed * 2);
    let v = 0;
    for (const [a, b, c, d] of W) v += d * Math.sin(k * (a * wx + b * wy) + c);
    out[y * N + x] = v;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}
/** 点ごとに色を決めて、2 倍の絵にする */
function plot(g, pick) {
  const small = document.createElement('canvas');
  small.width = small.height = N;
  const sg = small.getContext('2d'), im = sg.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { const c = pick(i); if (!c) continue; im.data[i * 4] = c[0]; im.data[i * 4 + 1] = c[1]; im.data[i * 4 + 2] = c[2]; im.data[i * 4 + 3] = c[3] ?? 255; }
  sg.putImageData(im, 0, 0);
  g.imageSmoothingEnabled = false;
  g.drawImage(small, 0, 0, WATER_TILE, WATER_TILE);
}
const DEEP = [[44, 54, 112], [48, 60, 121], [53, 67, 130], [60, 77, 141]];   // 明るさの差は小さく：荒れた海ではなく、静かな運河に
/** 止まった水 */
export const stillWater = () => art('lagoon:water', WATER_TILE, WATER_TILE, (g) => {
  const a = field(3), b = field(11);
  plot(g, (i) => {
    const v = a[i] * 0.62 + b[i] * 0.38;
    if (b[i] > 0.8) return [82, 74, 146];   // ところどころ、花の色が映る
    return DEEP[v < 0.38 ? 0 : v < 0.5 ? 1 : v < 0.62 ? 2 : 3];
  });
});
/** まだ見ていない水：同じ模様を、少しだけ暗く（見えていない所の暗さは、あとで重なる：ui/atmosphere.js の fovShade。二重に暗くしない） */
const farWater = () => art('lagoon:far', WATER_TILE, WATER_TILE, (g) => { g.drawImage(stillWater(), 0, 0); g.fillStyle = 'rgba(12,12,44,0.1)'; g.fillRect(0, 0, WATER_TILE, WATER_TILE); });
/** さざ波の線（すき間は透明） */
const ripple = (k) => art(`lagoon:ripple:${k}`, WATER_TILE, WATER_TILE, (g) => {
  const a = field(k ? 23 : 17);
  plot(g, (i) => (a[i] > 0.7 && a[i] < 0.725 ? (k ? [255, 206, 236, 66] : [206, 222, 255, 84]) : a[i] > 0.8 ? (k ? [255, 206, 236, 16] : [190, 210, 255, 24]) : null));
});

const pats = gpuCache(new Map());
function pattern(g, id, src) {
  let p = pats.get(id);
  if (!p) pats.set(id, p = g.createPattern(src, 'repeat'));
  return p;
}
/** まだ見ていない所：ずっと水（陸は、見えるまで描かない。ミニマップと同じ） */
export function lagoonFog(g, x, y, w, h, map = null, T = 64) {
  if (typeof document === 'undefined') return;
  g.fillStyle = pattern(g, 'far', farWater());
  g.fillRect(x, y, w, h);
  cascadeFog(g, map, T, x, x + w, y, y + h);
  dryFog(g, map, T, x, y, w, h);
}
/** 止まった水 1 マス（世界の座標でつながる） */
export function stillCell(g, T, x, y) {
  const S = WATER_TILE, px = x * T, py = y * T, im = stillWater();
  const u = ((px % S) + S) % S, v = ((py % S) + S) % S, w = Math.min(T, S - u), h = Math.min(T, S - v);
  g.drawImage(im, u, v, w, h, px, py, w, h);
  if (w < T) g.drawImage(im, 0, v, T - w, h, px + w, py, T - w, h);
  if (h < T) { g.drawImage(im, u, 0, w, T - h, px, py + h, w, T - h); if (w < T) g.drawImage(im, 0, 0, T - w, T - h, px + w, py + h, T - w, T - h); }
}
/** さざ波：見えている水のマス cells（[x, y, x, y, …]）の上に。岸の石にはかけない。look：{ hero 主人公のマス, moon 満月の映る所 [y, at]（splash.js の moonOnWater。無ければ映らない） } */
export function lagoonWaterAnim(g, map, cells, T, time, look = {}) {
  if (!cells.length || typeof document === 'undefined') return;
  const falls = [];
  g.save();
  g.beginPath();
  for (let k = 0; k < cells.length; k += 2) {
    const x = cells[k], y = cells[k + 1];
    if (stepRow(map, y)) { falls.push(x, y); continue; }   // 石段の行は、滝（steps.js）
    let x1 = x;
    if (!shoreCode(map, x, y)) {   // 岸の無いマスは、横につないで 1 つの四角に
      while (k + 2 < cells.length && cells[k + 2] === x1 + 1 && cells[k + 3] === y && !shoreCode(map, x1 + 1, y)) { x1++; k += 2; }
      const L = x === 0 ? -PAST : x, R = x1 === map.w - 1 ? x1 + PAST : x1, U = y === 0 ? -PAST : y, B = y === map.h - 1 ? y + PAST : y;   // 地図のふちの水は、外まで続ける（さざ波が、まっすぐに途切れて見えた。2026-12-31）
      g.rect(L * T, U * T, (R - L + 1) * T, (B - U + 1) * T);
    } else { const [n, s, w, e] = rectInset(map, x, y); g.rect(x * T + w, y * T + n, T - w - e, T - n - s); }
  }
  for (const [k, vx, vy] of [[0, 5, 2.5], [1, -3.5, 3]]) {
    const p = pattern(g, `r${k}`, ripple(k));
    p.setTransform(new DOMMatrix([1, 0, 0, 1, Math.round(time * vx) % WATER_TILE, Math.round(time * vy + 3 * Math.sin(time * 0.6 + k)) % WATER_TILE]));
    g.fillStyle = p;
    g.fill();
  }
  if (look.moon || map.district?.pads) { g.clip(); if (look.moon) moonOnWater(g, ...look.moon, time); padRings(g, map, T, time, look.hero); }
  g.restore();
  shoreWaves(g, map, cells, T, time);
  cascadeAnim(g, falls, T, time);
  fallFoot(g, map, cells, T, time);
}
