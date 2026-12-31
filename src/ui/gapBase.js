// File: src/ui/gapBase.js
// 「向こうは見えるが、通れない壁」の足もと（2026-12-29）：腰の高さの、中のつまった塀
//   前は、床の上に、蔦の帳・金網だけが立っていた。床がそのまま奥へ続いて見えるので、くぐれる通路に見えるのに、入れなかった。
//   いまは、マスいっぱいの低い塀を立てて、その上だけを格子にする（向こうが見えるのは、塀より上だけ）
//   使う所：石の迷宮（stage1Craft.js）・繁華街の通り（voidStage3.js）。森（voidStage2.js）と城門前（brothel3d.js）は、生け垣（relief/hedge.js）
import { tileHash } from './mapRealism.js';
import { glQuad, glSceneActive } from './glScene.js';
import { shadeQuad } from './stone/light.js';
import { artCache } from './drawKit.js';
import { bevel, box, fade, grain, smallHeart } from './relief/paintKit.js';

const art = artCache(2);
/** 塀の高さ（ワールドの量）。主人公の腰から胸くらい */
export const GAP_BASE_H = { stone: 62, prison: 62, bath: 62, library: 62, aqueduct: 62, fungus: 62, plaza: 46, rain: 46, slum: 44, forest: 76, gate: 68 };
const SIDE = [0.6, 0.72];   // 横の面の明るさ [西, 東]

/** 石・板の積み方：c 地・hi 明るい目・ink 目地・row 段の高さ・w 1 個の幅 */
const WALLS = {
  stone: { c: '#4c3f68', hi: '#6a5a90', ink: '#1c1230', row: 15, w: 26, cap: '#7a68a4' },
  prison: { c: '#474256', hi: '#68627c', ink: '#17131f', row: 15, w: 26, cap: '#77718c' },
  bath: { c: '#5a4468', hi: '#80648e', ink: '#241430', row: 12, w: 16, cap: '#a68ab4' },
  library: { c: '#5e3e26', hi: '#84592f', ink: '#24130a', row: 0, w: 16, cap: '#93673a' },
  aqueduct: { c: '#4c626c', hi: '#6a848e', ink: '#141f27', row: 20, w: 32, cap: '#9fb6be' },
  fungus: { c: '#564c44', hi: '#75695c', ink: '#1c1614', row: 20, w: 32, cap: '#978872' },
  plaza: { c: '#5c5074', hi: '#7e70a0', ink: '#241c36', row: 23, w: 32, cap: '#9488b8' },
  rain: { c: '#454a66', hi: '#626a8c', ink: '#161a2c', row: 15, w: 32, cap: '#78809f' },
  slum: { c: '#6a4e44', hi: '#8c6a58', ink: '#241814', row: 0, w: 11, cap: '#8f7a70' }
};

function blocks(g, W, H, q, seed) {
  box(g, q.ink, 0, 0, W, H);
  if (!q.row) {   // 縦の板（腰板・トタン）
    for (let k = 0; k * q.w < W; k++) {
      const x = k * q.w, w = Math.min(q.w, W - x) - 1;
      box(g, k % 2 ? q.c : q.hi, x, 0, w, H);
      fade(g, x, 0, w, H, 'rgba(255,240,230,0.1)', 'rgba(10,0,18,0.2)');
      box(g, 'rgba(255,240,230,0.16)', x, 0, 1, H);
    }
    return;
  }
  for (let r = 0; r * q.row < H; r++) {
    const off = r % 2 ? q.w / 2 : 0;
    for (let k = -1; k * q.w + off < W; k++) {
      const x = k * q.w + off, y = r * q.row;
      box(g, tileHash(k + 9, r + seed * 7, 9811) < 0.45 ? q.hi : q.c, x + 0.6, y + 0.6, q.w - 1.2, q.row - 1.2);
      bevel(g, x + 0.6, y + 0.6, q.w - 1.2, q.row - 1.2, 0.14, 0.3);
    }
  }
}
const faceArt = (style, T, H, v) => art(`gapBase:f:${style}:${T}:${H}:${v}`, T, H, (g) => {
  const q = WALLS[style];
  blocks(g, T, H, q, v);
  grain(g, T, H, 26, v + 3);
  if (style === 'library') { box(g, q.ink, 0, H * 0.3, T, 1.5); box(g, 'rgba(255,220,170,0.25)', 0, H * 0.3 + 1.5, T, 1); }
  if (style === 'plaza') { g.fillStyle = 'rgba(255,111,174,0.65)'; smallHeart(g, T / 2, H * 0.56, 5); }
  if (style === 'rain') for (let x = -H; x < T; x += 14) { g.fillStyle = 'rgba(255,111,181,0.7)'; g.beginPath(); g.moveTo(x, 17); g.lineTo(x + 7, 17); g.lineTo(x + 14, 9); g.lineTo(x + 7, 9); g.closePath(); g.fill(); }   // 立入禁止のしま
  if (style === 'stone' || style === 'prison') for (let k = 0; k < 7; k++) { g.fillStyle = k % 2 ? 'rgba(58,96,62,0.8)' : 'rgba(42,74,48,0.8)'; g.beginPath(); g.ellipse(tileHash(k, v, 9812) * T, H, 4 + tileHash(v, k, 9813) * 5, 3, 0, Math.PI, 0); g.fill(); }
  fade(g, 0, H * 0.4, T, H * 0.6, 'rgba(8,2,18,0)', 'rgba(8,2,18,0.5)');
  // 笠（いちばん上の、出っぱった石・板）
  box(g, q.cap, 0, 0, T, 7);
  box(g, 'rgba(255,250,255,0.4)', 0, 0, T, 1.2);
  box(g, 'rgba(8,2,18,0.5)', 0, 7, T, 2);
});
/** 上の面。格子が溶けると、ここだけが見える（主人公より手前）。前は 1 色の明るい板で、床の光の筋に見えた（2026-12-31）
 *    → 継ぎ目のある笠石・明るい両はし・まん中に、格子を立てた溝と、切れた棒のあと。ew：東西にのびる格子か */
const topArt = (style, T, ew, v) => art(`gapBase:t:${style}:${T}:${ew ? 1 : 0}:${v}`, T, T, (g) => {
  const q = WALLS[style];
  g.save();
  if (!ew) { g.translate(T, 0); g.rotate(Math.PI / 2); }   // 下は、東西にのびる形で描く
  box(g, q.ink, 0, 0, T, T);
  for (let r = 0, x = 0; x < T; r++) {   // 笠石 2〜3 枚。長さはまちまち
    const w = Math.min(T - x, r ? T * 0.5 : T * (0.3 + 0.3 * tileHash(v, 1, 9815)));
    box(g, tileHash(r, v, 9816) < 0.5 ? q.hi : q.c, x + 0.6, 0.6, w - 1.2, T - 1.2);
    bevel(g, x + 0.6, 0.6, w - 1.2, T - 1.2, 0.12, 0.34);
    x += w;
  }
  grain(g, T, T, 70, 5 + v);
  for (const y of [0, T - 5]) { g.globalAlpha = 0.75; box(g, q.cap, 0, y, T, 5); g.globalAlpha = 1; box(g, 'rgba(8,2,18,0.4)', 0, y ? y - 1.4 : 5, T, 1.4); }   // 両はしの、出っぱったふち
  box(g, 'rgba(8,2,18,0.5)', 0, T / 2 - 4.5, T, 9);
  box(g, 'rgba(255,245,255,0.14)', 0, T / 2 + 4.5, T, 1);
  for (let k = 0; k < 5; k++) {
    const x = (k + 0.5) * (T / 5);
    g.fillStyle = '#17121f'; g.beginPath(); g.arc(x, T / 2, 3.4, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#8d87a0'; g.beginPath(); g.arc(x, T / 2, 2.3, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(x - 1.2, T / 2 - 1.4, 1.2, 1.2);
  }
  g.restore();
});

/**
 * 低い塀 1 マス
 *   ew：東西にのびる格子か（上の面の溝の向き）・low：{ w, e, s }＝その側の面を描くか（w・e：となりが床。s：手前が、同じ塀でなければいつも。手前の壁は、主人公のまわりで溶けるので）・H：高さ・k：明るさ（見えていない所は 0.5 など）
 */
export function drawGapBase(g, P, style, { x0, y0, T, x, y, H = GAP_BASE_H[style], ew = true, low, alpha = 1, k = 1 }) {
  const v = Math.floor(tileHash(x, y, 9814) * 3), face = faceArt(style, T, H, v), top = topArt(style, T, ew, v);
  if (!face || !top) return;
  const x1 = x0 + T, y1 = y0 + T;
  const G = (wx, wy, h) => P.ground(wx, wy, h);
  const flat = [G(x0, y0, H), G(x1, y0, H), G(x1, y1, H), G(x0, y1, H)], front = P.front(x0, x1, y1, H);
  const wide = (sx) => [G(sx, y0, H), G(sx, y1, H), G(sx, y1, 0), G(sx, y0, 0)];
  const sides = [[low.w && P.tx < x0, x0, SIDE[0]], [low.e && P.tx > x1, x1, SIDE[1]]].filter((s) => s[0]);
  if (glSceneActive()) {
    const put = (img, q, c) => glQuad(img, ...q, 0, 0, img.width, img.height, [c * k, c * k, c * k, alpha]);
    if (low.s) glQuad(null, G(x0, y1, 0), G(x1, y1, 0), G(x1, y1 + 10, 0), G(x0, y1 + 10, 0), 0, 0, 0, 0, [[0.03, 0.01, 0.07, 0.45 * alpha], [0.03, 0.01, 0.07, 0.45 * alpha], [0.03, 0.01, 0.07, 0], [0.03, 0.01, 0.07, 0]]);   // 足もとのかげ
    for (const [, sx, c] of sides) put(face, wide(sx), c);
    put(top, flat, 1);
    if (low.s) put(face, front, 1);
    return;
  }
  g.save();
  if (alpha < 1) g.globalAlpha *= alpha;
  const shade = (q, a) => { if (a > 0.01) shadeQuad(g, q, a); };
  for (const [, sx, c] of sides) { P.side(g, face, sx, y0, y1, H, 0); shade(wide(sx), 1 - c * k); }
  P.flat(g, top, 0, 0, top.width, top.height, x0, y0, x1, y1, H);
  shade(flat, 1 - k);
  if (low.s) { P.board(g, face, x0, x1, y1, H); shade(front, 1 - k); }
  g.restore();
}
