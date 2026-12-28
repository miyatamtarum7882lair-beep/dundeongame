// File: src/ui/relief/hedge.js
// 生け垣（刈りこんだ植え込み）の立体（2026-12-28）：庭園（ui/garden3d.js）と草原（ui/meadow3d.js）で使う
//   前は、1 マスずつ小さめの箱だった（内がわへ 4〜6 ずつ）。となりの生け垣とのあいだに黒いすき間が並び、葉の絵もマスの境目で切れていた
//   いまは：となりの生け垣と、すき間なくつながる。境目をまたぐ葉は、どの絵も同じ（つないでも切れ目が出ない）
//     となりが低い所（床・低い生け垣）には、その高さから上の面を描く。上のふちから、葉が少したれて、かげを落とす
import { tileHash } from '../mapRealism.js';
import { glQuad, glSceneActive } from '../glScene.js';
import { drawFaceTrap, shadeQuad } from '../stone/light.js';
import { art } from '../dungeonRealism.js';
import { rgba01 } from '../pitGL.js';
import { fade, wrap } from './paintKit.js';

const SC = 2;      // 絵の細かさ（ワールド 1 に、2 画素）
const EDGE = 7;    // 境目から、これより近い葉は、どの絵でも同じ
const SIDE = [0.6, 0.72];   // 横の面の明るさ [西, 東]
const DROOP = { out: 3, up: 2, h: 11 };   // 上のふちの葉：外へ・上へ・たれる長さ

/** 色：base 地・deep 奥の葉・mid・hi 日の当たる葉・flowers 花（n：1 マスの数・r：大きさ） */
export const HEDGES = {
  rose: { base: '#1c3f1f', deep: ['#24502a', '#2a5a26'], mid: ['#336a2c', '#3a7430', '#3f7a34'], hi: ['#4f9040', '#62a44e'], flowers: ['#ff5a96', '#ff86b4', '#e0284f', '#ffffff', '#ffb3d1'], n: 6, r: 3.2, curl: true },
  meadow: { base: '#22542a', deep: ['#245624', '#2f6a2c'], mid: ['#3a7d36', '#3f8536', '#4a9040'], hi: ['#58a346', '#7fc05a'], flowers: ['#ff9dcc', '#ffffff', '#ffb0e0', '#ff6fa8', '#fff07a'], n: 8, r: 2.4, curl: false },
  bramble: { base: '#16351c', deep: ['#1b4022', '#234c22'], mid: ['#2c5c2a', '#336a2f', '#2a5a34'], hi: ['#437c38', '#548f44'], flowers: ['#ff7ab0', '#e0407a', '#ffc4de'], n: 5, r: 2.6, curl: true }   // 森の茨の茂み（2026-12-29）
};

function leaf(g, x, y, r, rot, col) {
  g.fillStyle = col;
  g.beginPath(); g.ellipse(x, y, r, r * 0.62, rot, 0, Math.PI * 2); g.fill();
}
function bloom(g, x, y, r, col, curl) {
  g.fillStyle = col;
  g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  if (!curl) { g.fillStyle = 'rgba(255,214,90,0.9)'; g.beginPath(); g.arc(x, y, r * 0.35, 0, Math.PI * 2); g.fill(); return; }
  g.strokeStyle = 'rgba(90,0,40,0.35)';
  g.lineWidth = Math.max(0.6, r * 0.25);
  g.beginPath(); g.arc(x, y, r * 0.55, 0.3, Math.PI * 1.7); g.stroke();
}
/** 葉を重ねる。W × H の絵。両はし（rows なら上下のはしも）で、となりの絵とつながる */
function foliage(g, st, W, H, v, salt, rows) {
  g.fillStyle = st.base;
  g.fillRect(0, 0, W, H);
  const area = (W * H) / 4096;
  const pick = (a, k) => a[Math.floor(k * a.length) % a.length];
  [[st.deep, 34, 5.5], [st.mid, 46, 4.6], [st.hi, 20, 3.4]].forEach(([cols, dens, r], layer) => {
    const h = (a, b, c) => tileHash(a * 13 + layer * 4001, b, salt + c);
    // 内がわの葉：絵ごとにちがう
    for (let i = 0, n = Math.round(dens * area); i < n; i++) {
      const x = EDGE + h(i, v, 1) * (W - EDGE * 2), y = rows ? EDGE + h(i, v, 2) * (H - EDGE * 2) : h(i, v, 2) * H;
      leaf(g, x, y, r * (0.75 + h(i, v, 3) * 0.5), h(i, v, 4) * 3, pick(cols, h(i, v, 5)));
    }
    // 境目の葉：どの絵も同じ。はみ出したぶんは、反対のはしに
    for (let i = 0, n = Math.round((dens * 2.4 * EDGE * H) / 4096); i < n; i++) {
      const y = h(i, 901, 2) * H, q = r * (0.75 + h(i, 901, 3) * 0.5), c = pick(cols, h(i, 901, 5)), rot = h(i, 901, 4) * 3;
      wrap(W, (h(i, 901, 1) * 2 - 1) * EDGE, q, (x) => { if (rows) wrap(H, y, q, (yy) => leaf(g, x, yy, q, rot, c)); else leaf(g, x, y, q, rot, c); });
    }
    if (rows) for (let i = 0, n = Math.round((dens * 2.4 * EDGE * W) / 4096); i < n; i++) {
      const x = EDGE * 1.4 + h(i, 902, 1) * (W - EDGE * 2.8), q = r * (0.75 + h(i, 902, 3) * 0.5), c = pick(cols, h(i, 902, 5)), rot = h(i, 902, 4) * 3;
      wrap(H, (h(i, 902, 2) * 2 - 1) * EDGE, q, (y) => leaf(g, x, y, q, rot, c));
    }
  });
  for (let i = 0, n = Math.round(st.n * area * (0.6 + tileHash(v, 3, salt + 9) * 0.8)); i < n; i++) {
    bloom(g, 5 + tileHash(i, v, salt + 11) * (W - 10), 6 + tileHash(i, v, salt + 12) * (H - 14), st.r * (0.8 + tileHash(i, v, salt + 13) * 0.4), pick(st.flowers, tileHash(i, v, salt + 14)), st.curl);
  }
}
const VARIANTS = 4;
const variant = (x, y) => Math.floor(tileHash(x, y, 9401) * VARIANTS);
const paintArt = (key, w, h, fn) => art(key, w * SC, h * SC, (g) => { g.scale(SC, SC); fn(g); });

/** 上面（となりのマスと、四方でつながる） */
export const hedgeTopArt = (kind, T, x, y) => { const v = variant(x, y); return paintArt(`hedge:t:${kind}:${T}:${v}`, T, T, (g) => foliage(g, HEDGES[kind], T, T, v, 9410, true)); };
/** 手前・横の面。上ほど明るく、足もとは暗い */
const hedgeFaceArt = (kind, T, H, v) => paintArt(`hedge:f:${kind}:${T}:${H}:${v}`, T, H, (g) => {
  foliage(g, HEDGES[kind], T, H, v, 9430, false);
  fade(g, 0, 0, T, H * 0.35, 'rgba(230,255,190,0.12)', 'rgba(230,255,190,0)');
  fade(g, 0, H * 0.35, T, H * 0.65, 'rgba(4,16,14,0)', 'rgba(4,16,14,0.62)');
});
/** 上のふちから、たれる葉（下は、すけている） */
const hedgeDroopArt = (kind, T) => paintArt(`hedge:d:${kind}:${T}`, T, DROOP.h, (g) => {
  const st = HEDGES[kind];
  for (const [cols, n, r, dy, salt] of [[st.deep, 20, 4, 4.2, 1], [st.mid, 20, 3.6, 2.6, 2], [st.hi, 14, 2.8, 1.4, 3]]) for (let i = 0; i < n; i++) {
    const y = dy * (0.4 + tileHash(i, salt, 9451) * 1.2), rot = tileHash(i, salt, 9452) * 3, c = cols[Math.floor(tileHash(i, salt, 9453) * cols.length)];
    wrap(T, ((i + tileHash(i, salt, 9454) * 0.8) / n) * T, r, (x) => leaf(g, x, y, r, rot, c));
  }
});
/** 2D で描くとき：高さ base から上だけの絵 */
const cropArt = (img, key, k) => (k >= 1 ? img : art(`${key}:c${k.toFixed(3)}`, img.width, Math.max(1, Math.round(img.height * k)), (g) => g.drawImage(img, 0, 0)));

/**
 * 生け垣 1 マス
 *   H：高さ／base：{ w, e, s }＝その側の、となりの上面の高さ（それより上の面だけを描く。となりが同じか高ければ null＝面なし）
 *   north：北のふちを、内がわへ寄せる量（後ろの物の足もとを隠さない）
 *   gl：GPU にためる（使えなければ 2D）
 */
export function drawHedgeBox(g, P, x0, y0, T, x, y, { kind = 'rose', H, base, north = 0, alpha = 1, tint = [1, 1, 1] }) {
  const v = variant(x, y), top = hedgeTopArt(kind, T, x, y), face = hedgeFaceArt(kind, T, H, v);
  if (!top || !face) return;
  const x1 = x0 + T, y1 = y0 + T, yn = y0 + north;
  const G = (wx, wy, h) => P.ground(wx, wy, h);
  const seeW = base.w != null && P.tx < x0, seeE = base.e != null && P.tx > x1, seeS = base.s != null;
  const cut = (b) => (H - b) / H;   // 面の絵の、上から使うぶん（下の段に隠れた所は描かない。縮めない）
  if (glSceneActive()) {
    const col = (k = 1) => [tint[0] * k, tint[1] * k, tint[2] * k, alpha];
    const droop = hedgeDroopArt(kind, T);
    const dw = droop.width, dh = droop.height;
    // 足もとのかげ（床の上）
    const c = rgba01('rgba(6,10,14,0.42)'), dark = [c[0], c[1], c[2], c[3] * alpha], none = [c[0], c[1], c[2], 0];
    if (seeS && base.s <= 0) glQuad(null, G(x0, y1, 0), G(x1, y1, 0), G(x1, y1 + 11, 0), G(x0, y1 + 11, 0), 0, 0, 0, 0, [dark, dark, none, none]);
    const side = (sx, b, k, o) => {
      glQuad(face, G(sx, yn, H), G(sx, y1, H), G(sx, y1, b), G(sx, yn, b), 0, 0, face.width, face.height * cut(b), col(k));
      glQuad(droop, G(sx, yn, H + DROOP.up), G(sx, y1, H + DROOP.up), G(sx + o * DROOP.out, y1, H + DROOP.up - DROOP.h), G(sx + o * DROOP.out, yn, H + DROOP.up - DROOP.h), 0, 0, dw, dh, col(k * 1.15));
    };
    if (seeW) side(x0, base.w, SIDE[0], -1);
    if (seeE) side(x1, base.e, SIDE[1], 1);
    glQuad(top, G(x0, yn, H), G(x1, yn, H), G(x1, y1, H), G(x0, y1, H), 0, (north / T) * top.height, top.width, top.height, col());
    if (seeS) {
      glQuad(face, G(x0, y1, H), G(x1, y1, H), G(x1, y1, base.s), G(x0, y1, base.s), 0, 0, face.width, face.height * cut(base.s), col());
      glQuad(droop, G(x0, y1, H + DROOP.up), G(x1, y1, H + DROOP.up), G(x1, y1 + DROOP.out, H + DROOP.up - DROOP.h), G(x0, y1 + DROOP.out, H + DROOP.up - DROOP.h), 0, 0, dw, dh, col());
    }
    return;
  }
  g.save();
  if (alpha < 1) g.globalAlpha *= alpha;
  const key = `hedge:f:${kind}:${T}:${H}:${v}`, dim = 1 - tint[0];
  const quad = (a, b, c, d, k) => { if (k > 0.01) shadeQuad(g, [a, b, c, d], k); };
  const side = (sx, b, k) => {
    P.side(g, cropArt(face, key, cut(b)), sx, yn, y1, H, b);
    quad(G(sx, yn, H), G(sx, y1, H), G(sx, y1, b), G(sx, yn, b), 1 - k * (1 - dim));
  };
  if (seeW) side(x0, base.w, SIDE[0]);
  if (seeE) side(x1, base.e, SIDE[1]);
  P.flat(g, top, 0, (north / T) * top.height, top.width, top.height * (1 - north / T), x0, yn, x1, y1, H);
  quad(G(x0, yn, H), G(x1, yn, H), G(x1, y1, H), G(x0, y1, H), dim);
  if (seeS) {
    const q = [G(x0, y1, H), G(x1, y1, H), G(x0, y1, base.s), G(x1, y1, base.s)];
    drawFaceTrap(g, cropArt(face, key, cut(base.s)), ...q);
    quad(q[0], q[1], q[3], q[2], dim);
  }
  g.restore();
}
