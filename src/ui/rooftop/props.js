// File: src/ui/rooftop/props.js
// 屋上のネオンの置き物（2026-12-31。GPU の面）：室外機・換気の筒（向こうが見える）・給水塔・ネオン看板の裏（見えない）
import { DECO } from '../../dungeon/tiles.js';
import { artCache, heart } from '../drawKit.js';
import { hash } from '../cellHash.js';
import { glQuad } from '../glScene.js';
import { lineGL } from '../boxGL.js';
import { boxArt, latheGL, underShade, withK } from '../relief/shapes.js';
import { roofPlan } from './plan.js';

/** 置き物の表（ui/district3d.js の FURN に足す）：高さはマスに対する割合。flat：床の絵だけ */
export const ROOFTOP_FURN = { [DECO.ROOFGAP]: { h: 0, flat: true }, [DECO.ACUNIT]: { h: 0.72, face: '#a9a6b8' }, [DECO.VENTPIPE]: { h: 0.8, face: '#8c93aa' }, [DECO.WATERTANK]: { h: 2, face: '#cfc6d8' }, [DECO.SIGNBACK]: { h: 2.6, face: '#3a3450' } };
const art = artCache(2);
const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

/** 室外機の正面（52×44）：まん中より左に、羽根の丸い格子 */
const acFront = art.bind(null, 'acF', 52, 44, (g) => {
  box(g, '#b9b5c6', 0, 0, 52, 44); box(g, 'rgba(255,255,255,0.5)', 0, 0, 52, 1.8); box(g, 'rgba(40,20,60,0.3)', 0, 41, 52, 3); box(g, 'rgba(40,20,60,0.25)', 50, 0, 2, 44);
  g.fillStyle = '#4b4760'; g.beginPath(); g.arc(20, 22, 16, 0, 7); g.fill(); g.fillStyle = '#6f6a88'; for (let k = 0; k < 5; k++) { const a = k * 1.257; g.beginPath(); g.moveTo(20, 22); g.arc(20, 22, 14, a, a + 0.62); g.closePath(); g.fill(); }
  g.strokeStyle = '#cfcbdc'; g.lineWidth = 1; for (const r of [5, 9.5, 14, 16]) { g.beginPath(); g.arc(20, 22, r, 0, 7); g.stroke(); } for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4; g.beginPath(); g.moveTo(20, 22); g.lineTo(20 + Math.cos(a) * 16, 22 + Math.sin(a) * 16); g.stroke(); }
  g.fillStyle = '#e8e4f0'; g.beginPath(); g.arc(20, 22, 3, 0, 7); g.fill();
  for (let k = 0; k < 6; k++) box(g, '#6c6880', 40, 7 + k * 4.4, 9, 2); box(g, '#ff9cc8', 40, 35, 4, 3);
});
const acSide = art.bind(null, 'acS', 34, 44, (g) => { box(g, '#a5a1b4', 0, 0, 34, 44); for (let k = 0; k < 9; k++) { box(g, '#5f5b74', 4, 5 + k * 4, 26, 1.8); } box(g, 'rgba(40,20,60,0.3)', 0, 41, 34, 3); });
const acTop = art.bind(null, 'acT', 52, 34, (g) => { box(g, '#d6d2e0', 0, 0, 52, 34); box(g, 'rgba(255,255,255,0.5)', 1, 1, 50, 1.6); g.strokeStyle = 'rgba(60,40,90,0.3)'; g.strokeRect(3, 3, 46, 28); for (let k = 0; k < 4; k++) box(g, 'rgba(60,40,90,0.14)', 6 + k * 11, 6, 6, 22); });
/** 給水塔の胴（巻く絵）：クリーム色の板と、帯。片面にハート */
const tankArt = art.bind(null, 'tank', 128, 96, (g) => { box(g, '#e6dbe4', 0, 0, 128, 96); for (let k = 0; k < 8; k++) { box(g, 'rgba(90,60,110,0.25)', k * 16, 0, 1.4, 96); box(g, 'rgba(255,255,255,0.35)', k * 16 + 1.6, 0, 1.4, 96); } for (const y of [10, 46, 84]) { box(g, '#9c8fb0', 0, y, 128, 4); box(g, 'rgba(255,255,255,0.4)', 0, y, 128, 1); } g.fillStyle = '#ff7fb8'; for (const x of [32, 96]) heart(g, x, 66, 9); });
/** 看板の裏の板（64×112）：鉄の板・補強の骨・配線の箱 */
const backArt = (v) => art(`signBack:${v}`, 64, 112, (g) => {
  const gr = g.createLinearGradient(0, 0, 0, 112); gr.addColorStop(0, '#5d5578'); gr.addColorStop(1, '#443c5e'); g.fillStyle = gr; g.fillRect(0, 0, 64, 112);
  for (let k = 0; k < 4; k++) { box(g, 'rgba(16,6,34,0.4)', k * 16, 0, 1.6, 112); box(g, 'rgba(255,255,255,0.1)', k * 16 + 1.6, 0, 1.2, 112); }
  for (const y of [14, 56, 96]) { box(g, '#8a82a8', 0, y, 64, 6); box(g, 'rgba(255,255,255,0.35)', 0, y, 64, 1.4); box(g, 'rgba(10,4,24,0.45)', 0, y + 6, 64, 3); for (let k = 0; k < 4; k++) box(g, '#c9c2dc', 7 + k * 16, y + 2, 2, 2); }
  if (v % 2 === 0) { box(g, '#2f2944', 20, 66, 22, 20); box(g, '#77709a', 20, 66, 22, 2); box(g, '#ff8fc6', 24, 72, 4, 4); box(g, '#7fe0ff', 31, 72, 4, 4); g.strokeStyle = '#261f3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(31, 66); g.bezierCurveTo(31, 40, 10, 44, 10, 20); g.stroke(); }
  else { g.strokeStyle = '#261f3a'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 34); g.bezierCurveTo(20, 48, 40, 48, 64, 34); g.stroke(); box(g, 'rgba(255,255,255,0.12)', 12, 26, 26, 22); }
});

/** 置き物 1 マス。描けたら true */
export function rooftopPropGL(P, x0, y0, T, { map, x, y, deco }, K) {
  const same = (dx, dy) => map.decoAt?.(x + dx, y + dy) === deco, G = (a, b, h) => P.ground(a, b, h);
  if (deco === DECO.ACUNIT) {
    underShade(P, x0 + 3, y0 + 14, x0 + T - 3, y0 + T - 8, 0.2, K);
    boxArt(P, x0 + 6, y0 + 18, x0 + 58, y0 + 52, 5, 49, { top: acTop(), front: acFront(), side: acSide(), ks: 0.72 }, K);
    const yb = y0 + 16, a = `rgba(150,146,176,${K.alpha})`;   // 後ろの配管（となりまで）
    lineGL(G(x0 + (same(-1, 0) ? 0 : 12), yb, 10), G(x0 + (same(1, 0) ? T : 52), yb, 10), 3 * G(x0, yb, 10).s, a);
    return true;
  }
  if (deco === DECO.VENTPIPE) {
    const n = same(0, -1), s = same(0, 1), X = x0 + 18, W = 28, y1 = y0 + (n ? 0 : 8), y2 = y0 + (s ? T : T - 8), c = [0.44, 0.49, 0.63], lo = [0.3, 0.33, 0.47];
    underShade(P, X - 2, y1, X + W + 4, y2 + 2, 0.22, K);
    boxArt(P, X, y1, X + W, y2, 6, 32, { top: [0.56, 0.62, 0.77], front: c, side: lo, ks: 1 }, K);
    for (const yy of [y0 + 16, y0 + 46]) boxArt(P, X - 1.5, yy, X + W + 1.5, yy + 4, 5, 33.5, { top: [0.68, 0.73, 0.87], front: [0.54, 0.59, 0.73], side: [0.38, 0.42, 0.56], ks: 1 }, K);   // 継ぎ目の輪
    if (!n || !s) latheGL(P, X + W / 2, y0 + (n ? 34 : 30), [{ h: 30, r: 9 }, { h: 50, r: 9 }, { h: 51, r: 16 }, { h: 57, r: 17 }, { h: 64, r: 8 }], { seg: 10, col: (j) => (j < 2 ? [0.48, 0.53, 0.66] : [0.66, 0.71, 0.84]), lid: [0.72, 0.77, 0.9] }, K);   // 傘のついた口
    return true;
  }
  if (deco === DECO.WATERTANK) {
    const cx = x0 + 32, cy = y0 + 32, a = `rgba(120,112,150,${K.alpha})`;
    underShade(P, x0 + 2, y0 + 6, x0 + T - 2, y0 + T - 2, 0.46, K);
    for (const [px, py] of [[12, 14], [52, 14], [12, 50], [52, 50]]) lineGL(G(x0 + px, y0 + py, 0), G(x0 + px, y0 + py, 40), 4 * G(x0 + px, y0 + py, 20).s, a);
    lineGL(G(x0 + 12, y0 + 50, 4), G(x0 + 52, y0 + 50, 38), 2.4 * G(cx, cy, 20).s, a); lineGL(G(x0 + 52, y0 + 50, 4), G(x0 + 12, y0 + 50, 38), 2.4 * G(cx, cy, 20).s, a);
    boxArt(P, x0 + 5, y0 + 7, x0 + 59, y0 + 57, 38, 43, { top: [0.6, 0.56, 0.72], front: [0.5, 0.46, 0.62], side: [0.4, 0.36, 0.52], ks: 1 }, K);
    latheGL(P, cx, cy, [{ h: 43, r: 25 }, { h: 80, r: 26 }, { h: 116, r: 25 }, { h: 130, r: 6 }], { seg: 14, img: tankArt(), wrap: 1, col: (j) => (j < 3 ? [1, 1, 1] : [0.86, 0.8, 0.94]), lid: [0.9, 0.86, 0.96] }, K);
    return true;
  }
  if (deco === DECO.SIGNBACK) {
    const N = roofPlan(map).tone(roofPlan(map).roofAt(x, y)), yb = y0 + 14, L = !same(-1, 0), R = !same(1, 0), X0 = x0 + (L ? 5 : 0), X1 = x0 + T - (R ? 5 : 0), lo = 50, hi = 162, im = backArt(Math.floor(hash(x, y, 1001) * 4)), al = K.alpha, tn = K.tint?.[0] ?? 1;
    underShade(P, x0, yb - 4, x0 + T, y0 + T - 6, 0.36, K);
    // 表のネオンの光が、板のまわりへもれる
    const glow = (a, b, c, d, k0, k1) => { const n = N.f.map((v) => v * (0.6 + 0.4 * tn)), u = [...n, k0 * al], w = [...n, k1 * al]; glQuad(null, a, b, c, d, 0, 0, 0, 0, [u, u, w, w]); };
    glow(...P.front(X0, X1, yb - 2, hi + 26, hi), 0, 0.42);
    glow(...P.front(X0, X1, yb - 2, lo, lo - 24), 0.34, 0);
    if (L) { const [a, b, c, d] = P.front(X0 - 20, X0, yb - 2, hi, lo), n = [...N.f, 0], m = [...N.f, 0.36 * al]; glQuad(null, a, b, c, d, 0, 0, 0, 0, [n, m, m, n]); }
    if (R) { const [a, b, c, d] = P.front(X1, X1 + 20, yb - 2, hi, lo), n = [...N.f, 0], m = [...N.f, 0.36 * al]; glQuad(null, a, b, c, d, 0, 0, 0, 0, [m, n, n, m]); }
    const steel = `rgba(${Math.round(138 * tn)},${Math.round(130 * tn)},${Math.round(168 * tn)},${al})`, dark = `rgba(${Math.round(84 * tn)},${Math.round(76 * tn)},${Math.round(112 * tn)},${al})`, s = G(x0 + 32, yb, 60).s;
    for (const px of L ? [10, 44] : R ? [20, 54] : [12, 52]) lineGL(G(x0 + px, yb, 0), G(x0 + px, yb, lo + 8), 5 * s, dark);   // 足
    glQuad(im, ...P.front(X0, X1, yb, hi, lo), 0, 0, im.width, im.height, withK([1, 1, 1, 1], K));
    if (P.tx < X0 && L) glQuad(null, G(X0, yb - 8, hi), G(X0, yb, hi), G(X0, yb, lo), G(X0, yb - 8, lo), 0, 0, 0, 0, withK([0.24, 0.2, 0.34], K));
    if (P.tx > X1 && R) glQuad(null, G(X1, yb, hi), G(X1, yb - 8, hi), G(X1, yb - 8, lo), G(X1, yb, lo), 0, 0, 0, 0, withK([0.24, 0.2, 0.34], K));
    glQuad(null, G(X0, yb - 8, hi), G(X1, yb - 8, hi), G(X1, yb, hi), G(X0, yb, hi), 0, 0, 0, 0, withK([0.72, 0.67, 0.86], K));
    const tube = `rgba(${N.rgb},${(0.95 * al).toFixed(3)})`;   // 光る管のふち
    lineGL(G(X0, yb + 1, hi + 2), G(X1, yb + 1, hi + 2), 3.4 * s, tube); lineGL(G(X0, yb + 1, lo - 2), G(X1, yb + 1, lo - 2), 3 * s, tube);
    if (L) lineGL(G(X0 - 1, yb + 1, hi + 2), G(X0 - 1, yb + 1, lo - 2), 3.4 * s, tube);
    if (R) lineGL(G(X1 + 1, yb + 1, hi + 2), G(X1 + 1, yb + 1, lo - 2), 3.4 * s, tube);
    // ななめの支え（板の裏から、床の足へ）と、足の重し
    if (x % 2 === 0 || L || R) { const bx = x0 + (L ? 20 : R ? 44 : 32); lineGL(G(bx, yb, 128), G(bx, y0 + 52, 3), 4.4 * s, steel); lineGL(G(bx, yb, 70), G(bx, y0 + 34, 44), 3 * s, dark); boxArt(P, bx - 8, y0 + 44, bx + 8, y0 + 58, 0, 9, { top: [0.62, 0.6, 0.74], front: [0.46, 0.44, 0.58], side: [0.36, 0.34, 0.48], ks: 1 }, K); }
    return true;
  }
  return false;
}
