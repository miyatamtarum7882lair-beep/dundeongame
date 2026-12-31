// File: src/ui/arcade/props.js
// アーケード通りの置き物（2026-12-31。GPU の面）：カプセル玩具の機械（1 マスに 2 台）・商品の棚（雛壇に、その店の品）
//   通れない・向こうは見える（dungeon/floorMap.js の SEE_THROUGH）。低いので、手前にあっても体を隠さない
import { DECO } from '../../dungeon/tiles.js';
import { artCache } from '../drawKit.js';
import { hash } from '../cellHash.js';
import { glQuad } from '../glScene.js';
import { boxArt, underShade, withK } from '../relief/shapes.js';
import { shopAt } from './fronts.js';
import { shopOfKind, drawWare } from './wares.js';

/** 置き物の表（ui/district3d.js の FURN に足す）：高さはマスに対する割合 */
export const ARCADE_FURN = { [DECO.GACHA]: { h: 1.0, face: '#d8567f' }, [DECO.SHOPSHELF]: { h: 0.6, face: '#9a6a4a' } };
const art = artCache(2);
const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const BODY = ['#e8588a', '#f2b63c', '#5aa6c8', '#f4ede8', '#9a78d0'];
const BALL = ['#ff7fae', '#ffe08a', '#8fd6e0', '#fff4ec', '#c6a2ff', '#ff9c78'];

/** 機械の正面（26×66）：上に玉の入った窓、まん中に回す取っ手、下に受け口。2 段 */
const machine = (v) => art(`gacha:${v}`, 26, 66, (g) => {
  const c = BODY[v % BODY.length];
  box(g, c, 0, 0, 26, 66); box(g, 'rgba(255,255,255,0.4)', 0, 0, 26, 1.6); box(g, 'rgba(255,255,255,0.25)', 0, 0, 1.6, 66); box(g, 'rgba(50,10,50,0.3)', 24, 0, 2, 66);
  for (const y of [3, 34]) {
    box(g, 'rgba(50,16,60,0.5)', 3, y, 20, 17); box(g, '#dff0f6', 4, y + 1, 18, 15);
    for (let k = 0; k < 13; k++) { g.fillStyle = BALL[(k * 5 + v) % 6]; g.beginPath(); g.arc(6.4 + (k % 5) * 3.4, y + 13.4 - Math.floor(k / 5) * 3.6, 2, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(5.6 + (k % 5) * 3.4, y + 12 - Math.floor(k / 5) * 3.6, 0.9, 0.9); }
    box(g, 'rgba(255,255,255,0.5)', 5, y + 2, 2, 12);
    box(g, '#fff6ee', 3, y + 18, 20, 8); g.fillStyle = '#8a8296'; g.beginPath(); g.arc(9, y + 22, 3, 0, 7); g.fill(); box(g, '#d8d2e0', 8, y + 19.4, 2, 5.2); box(g, '#3a2c46', 15, y + 19.4, 6, 5.4); box(g, 'rgba(255,255,255,0.3)', 15, y + 19.4, 6, 1);
  }
  box(g, 'rgba(50,16,60,0.45)', 0, 31, 26, 1.6); box(g, 'rgba(50,10,50,0.35)', 0, 62, 26, 4);
});
/** 上のふた */
const lid = (v) => art(`gachaLid:${v}`, 26, 26, (g) => { box(g, BODY[v % BODY.length], 0, 0, 26, 26); box(g, 'rgba(255,255,255,0.34)', 0, 0, 26, 26); g.strokeStyle = 'rgba(70,20,70,0.35)'; g.strokeRect(2, 2, 22, 22); box(g, '#fff6ee', 7, 8, 12, 10); g.fillStyle = '#e8588a'; g.beginPath(); g.arc(13, 13, 3, 0, 7); g.fill(); });
/** 品の並び（56×30）。k：段 */
const waresArt = (kind, k) => art(`shelfW:${kind}:${k}`, 56, 30, (g) => { for (let i = 0; i < 3; i++) drawWare(g, kind, 10 + i * 18, 29.6, 25, k * 3 + i); });
/** 棚の正面の板（64×34）：布のたれと、値札 */
const board = (kind) => art(`shelfB:${kind}`, 64, 34, (g) => {
  const S = shopOfKind(kind);
  box(g, '#8a5c3e', 0, 0, 64, 34); for (let k = 0; k < 5; k++) box(g, 'rgba(40,16,10,0.4)', k * 13, 0, 1.4, 34); box(g, 'rgba(255,230,190,0.3)', 0, 0, 64, 1.6);
  g.fillStyle = S.awn[0]; g.beginPath(); g.moveTo(3, 1); g.lineTo(61, 1); g.lineTo(61, 14); for (let k = 0; k < 6; k++) { const x = 61 - (k * 58) / 6; g.quadraticCurveTo(x - 4.8, 22, x - 58 / 6, 14); } g.closePath(); g.fill(); box(g, 'rgba(255,255,255,0.35)', 3, 1, 58, 1.6);
  for (const x of [13, 32, 51]) { box(g, '#fff8ee', x - 5, 20, 10, 7); box(g, S.sign, x - 3, 22, 6, 1.4); box(g, '#5a3a4a', x - 3, 24.4, 4, 1.2); }
  box(g, 'rgba(20,4,20,0.4)', 0, 30, 64, 4);
});
const topBoard = art.bind(null, 'shelfT', 64, 64, (g) => { box(g, '#a87654', 0, 0, 64, 64); for (let k = 0; k < 6; k++) box(g, 'rgba(50,20,10,0.32)', 0, k * 11, 64, 1.2); box(g, 'rgba(255,235,205,0.22)', 0, 0, 64, 2); });

/** 置き物 1 マス。描けたら true */
export function arcadePropGL(P, x0, y0, T, { map, x, y, deco }, K) {
  if (deco === DECO.GACHA) {
    underShade(P, x0 + 2, y0 + 8, x0 + T - 2, y0 + T - 2, 0.34, K);
    for (const [ax, k] of [[x0 + 4, 0], [x0 + 34, 1]]) { const v = Math.floor(hash(x * 2 + k, y, 131) * 5), im = machine(v); boxArt(P, ax, y0 + 18, ax + 26, y0 + 50, 3, 66, { top: lid(v), front: im, side: im, ks: 0.74, ao: 0.8 }, K); }
    return true;
  }
  if (deco === DECO.SHOPSHELF) {
    const kind = shopAt(map, x, y)?.kind ?? near(map, x, y), b = board(kind), same = (dx) => map.decoAt?.(x + dx, y) === deco;
    const L = x0 + (same(-1) ? 0 : 3), R = x0 + T - (same(1) ? 0 : 3), Yb = y0 + 8, Ym = y0 + 34, Yf = y0 + 56;
    underShade(P, L - 2, Yb, R + 2, Yf + 5, 0.36, K);
    boxArt(P, L, Yb, R, Ym, 0, 40, { top: topBoard(), front: '#7a4e34', side: b, ks: 0.7 }, K);   // 奥の段
    const goods = (k, wy, base) => { const im = waresArt(kind, k), [p, q, r, s] = P.front(x0 + 4, x0 + T - 4, wy, base + 30, base), c = withK([1, 1, 1, 1], K); glQuad(im, p, q, r, s, 0, 0, im.width, im.height, c); };
    goods(hash(x, y, 132) < 0.5 ? 0 : 1, Yb + 14, 40);
    boxArt(P, L, Ym, R, Yf, 0, 24, { top: topBoard(), front: b, side: b, ks: 0.7 }, K);   // 手前の段
    goods(2, Ym + 13, 24);
    return true;
  }
  return false;
}
/** 通りのワゴンの品：いちばん近い店のもの */
function near(map, x, y) {
  let best = 'candy', d = 1e9;
  for (const s of map.district?.shops ?? []) { const q = Math.abs(s.x + s.w / 2 - x) + Math.abs(s.y + s.h / 2 - y); if (q < d) { d = q; best = s.kind; } }
  return best;
}
