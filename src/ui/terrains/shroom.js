// File: src/ui/terrains/shroom.js
// 光るきのこの洞（2026-12-31）の立つ物：大きな光るきのこ（柱の代わり。ui/relief/columns.js から）と、岩の角のこぶ
//   きのこは、この洞の灯り。かさの下と足もとの床が、同じ色に光る（暗い所の明かりは view/lights.js の shroomLights）
import { glQuad } from '../glScene.js';
import { glowArt, footShade } from '../relief/columnArt.js';
import { latheGL, withK } from '../relief/shapes.js';
import { art } from '../dungeonRealism.js';
import { tileHash } from '../mapRealism.js';

const CAPS = [
  { lo: [0.07, 0.42, 0.4], mid: [0.2, 0.74, 0.66], hi: [0.66, 0.98, 0.88], glow: '120,240,210' },
  { lo: [0.26, 0.19, 0.56], mid: [0.5, 0.41, 0.88], hi: [0.86, 0.8, 1], glow: '178,156,255' },
  { lo: [0.56, 0.17, 0.4], mid: [0.9, 0.42, 0.7], hi: [1, 0.84, 0.94], glow: '255,146,214' }
];
export const shroomGlow = (v) => CAPS[v % 3].glow;
/** そのきのこの大きさ（0.8〜1.2） */
export const shroomSize = (c) => 0.8 + 0.4 * tileHash(c.x, c.y, 8401);
/** ゆっくり息をするような明るさ（点滅に見えないよう、小さく・遅く） */
const breath = (time, s) => 0.88 + 0.12 * Math.sin(time * 0.8 + s * 6.28);
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
/** かさの水玉（まるい。ふちだけ、少しうすい） */
const spotImg = () => art('shroom:spot', 32, 32, (g) => { for (const [r, a] of [[15.5, 0.35], [14.2, 0.5], [12.8, 1]]) { g.fillStyle = `rgba(255,255,255,${a})`; g.beginPath(); g.arc(16, 16, r, 0, Math.PI * 2); g.fill(); } });
/** 画面に向いた、光のにじみ */
function halo(P, x, y, h, r, rgb, a, K) {
  const q = P.ground(x, y, h), im = glowArt(rgb), w = r * q.s, at = (dx, dy) => ({ x: q.x + dx * w, y: q.y + dy * w });
  if (q.z > 1) glQuad(im, at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), 0, 0, im.width, im.height, [1, 1, 1, a * K.alpha], 'add');
}
/** 床に落ちた光 */
function pool(P, x, y, h, r, rgb, a, K) {
  const im = glowArt(rgb), G = (dx, dy) => P.ground(x + dx * r, y + dy * r, h + 0.8), q = [G(-1, -1), G(1, -1), G(1, 1), G(-1, 1)];
  if (q.every((p) => p.z > 1)) glQuad(im, ...q, 0, 0, im.width, im.height, [1, 1, 1, a * K.alpha], 'add');
}
/** 1 本。H：高さ・R：かさの半径 */
function one(P, cx, cy, h0, H, R, v, seed, K, time, big) {
  const C = CAPS[v % 3], b = breath(time, seed), w = big ? H * 0.075 : H * 0.1, stalk = [0.9, 0.85, 0.93], foot = [0.42, 0.36, 0.48], lit = mix(stalk, C.hi, 0.6);
  latheGL(P, cx, cy, [{ h: h0, r: w * 1.8 }, { h: h0 + H * 0.05, r: w * 1.3 }, { h: h0 + H * 0.36, r: w * 0.86 }, { h: h0 + H * 0.7, r: w * 1.02 }], { seg: big ? 9 : 6, col: (j) => [foot, mix(foot, stalk, 0.6), stalk, lit][j] }, K);
  if (big) latheGL(P, cx, cy, [{ h: h0 + H * 0.515, r: w * 1.9 }, { h: h0 + H * 0.54, r: w * 1.86 }, { h: h0 + H * 0.61, r: w * 1.02 }], { seg: 14, noise: (k) => 1 + 0.07 * Math.sin(k * 1.35 + seed * 9), col: (j) => [mix(stalk, C.mid, 0.55), mix(stalk, C.mid, 0.2), stalk][j] }, K);   // つば
  const seg = big ? 16 : 9, rim = big ? (k) => 1 + 0.045 * Math.sin(k * 1.9 + seed * 12) : null;
  const prof = [[0.655, 0.97], [0.69, 1.02], [0.76, 0.96], [0.83, 0.83], [0.9, 0.64], [0.955, 0.4], [0.985, 0.2], [0.995, 0]], cols = [mix(C.mid, C.hi, 0.75 * b), C.lo, mix(C.lo, C.mid, 0.45), mix(C.lo, C.mid, 0.78), mix(C.mid, C.hi, 0.12), mix(C.mid, C.hi, 0.42), mix(C.mid, C.hi, 0.7), C.hi];   // 先は、とがらせずに閉じる
  latheGL(P, cx, cy, prof.map(([h, r]) => ({ h: h0 + H * h, r: R * r })), { seg, noise: rim, col: (j) => cols[j] }, K);
  const at = (a, t) => { const u = t * (prof.length - 2) + 1, j = Math.min(prof.length - 2, Math.floor(u)), f = u - j, h = prof[j][0] + (prof[j + 1][0] - prof[j][0]) * f, r = prof[j][1] + (prof[j + 1][1] - prof[j][1]) * f; return P.ground(cx + Math.cos(a) * (R * r + 0.6), cy + Math.sin(a) * (R * r + 0.6), h0 + H * h + 0.8); };
  const sp = spotImg();
  for (let k = 0, n = big ? 9 : 4; k < n; k++) {   // かさの水玉
    const a = ((k + 0.5 * tileHash(k, seed * 97 | 0, 8411)) / n) * Math.PI * 2, t = 0.16 + 0.56 * tileHash(seed * 89 | 0, k, 8412), da = (0.11 + 0.08 * tileHash(k, 3, 8413)) / (1 - t * 0.5), dt = 0.085, p = [at(a + da, t + dt), at(a - da, t + dt), at(a - da * 1.1, t - dt), at(a + da * 1.1, t - dt)];
    if ((p[1].x - p[0].x) * (p[2].y - p[0].y) - (p[1].y - p[0].y) * (p[2].x - p[0].x) > 0) glQuad(sp, ...p, 0, 0, sp.width, sp.height, withK([0.98, 0.98, 1, 0.8 * b], K));
  }
  halo(P, cx, cy + R * 0.3, h0 + H * 0.66, R * (big ? 1.5 : 1.8), C.glow, (big ? 0.42 : 0.3) * b, K);
}
export function shroomGL(P, cx, cy, h0, st, c, K, time) {
  if (P.ground(cx, cy, h0).z <= 24) return;
  const s = shroomSize(c), seed = tileHash(c.y, c.x, 8402), H = st.H * s, R = 47 * s, sh = footShade(), e = 34, G = (dx, dy) => P.ground(cx + dx, cy + dy, h0 + 0.4);
  glQuad(sh, G(-e, -e), G(e, -e), G(e, e), G(-e, e), 0, 0, sh.width, sh.height, [1, 1, 1, K.alpha]);
  pool(P, cx, cy + 6, h0, 150 * s, shroomGlow(c.v), 0.34 * breath(time, seed), K);
  // 足もとの小さなきのこ（奥の物から）
  const kids = [[-19, -9], [18, -5], [-13, 15], [15, 17]].filter((_, k) => tileHash(c.x + k, c.y, 8403) < 0.66);
  for (const [dx, dy] of kids.filter((k) => k[1] < 0)) one(P, cx + dx, cy + dy, h0, 26 + 12 * tileHash(dx + 40, c.x, 8404), 11, c.v + (dx > 0 ? 1 : 0), seed + dx, K, time, false);
  one(P, cx, cy, h0, H, R, c.v, seed, K, time, true);
  for (const [dx, dy] of kids.filter((k) => k[1] >= 0)) one(P, cx + dx, cy + dy, h0, 20 + 12 * tileHash(dx + 40, c.y, 8404), 9.5, c.v + (dx > 0 ? 2 : 0), seed + dx, K, time, false);
}

// ---------------- 岩の角：四角い壁の角を、でこぼこの岩でかくす ----------------
//   絵は、その壁の岩肌（stoneLook.js の rockFace）を巻く。地層の線は、どの絵も同じ高さなので、となりの壁とつながる
//   奥を向いた面と、カメラの反対がわの横の面は、いつも見えないので、はじめから作らない（回転体の道具 latheGL の、およそ 3 分の 1 の面）
const BULGE = [[0, 1.9, 0.74], [0.07, 1.5, 0.86], [0.22, 1.6, 1], [0.38, 1.1, 0.92], [0.54, 1.26, 1.04], [0.7, 1, 0.95], [0.86, 1.36, 1.1], [1.012, 0.92, 1.04]];
const SEG = 10, bulges = new Map();
/** 角の形（1 回だけ作って覚える）：段ごと・向きごとの [横, 縦] */
function bulge(seed) {
  let b = bulges.get(seed);
  if (b) return b;
  const w = 11 + 6 * tileHash(seed, 1, 8421), a = tileHash(seed, 2, 8421) * 6.28;
  b = BULGE.map(([, r], j) => Array.from({ length: SEG }, (_, n) => {
    const t = (n / SEG) * Math.PI * 2, q = w * r * (0.86 + 0.28 * tileHash(seed, j, 8422)) * (1 + 0.2 * Math.sin(n * 1.9 + a + (j >> 1) * 1.3) + 0.12 * Math.sin(n * 4.4 + a * 3 + j * 2.1));
    return [Math.cos(t) * q, Math.sin(t) * q];
  }));
  if (bulges.size > 3000) bulges.clear();
  bulges.set(seed, b);
  return b;
}
/** (x, y)：壁の角（ワールド − カメラ）。H：壁の高さ・img：岩肌の絵 */
export function rockCornerGL(P, x, y, H, seed, K, img) {
  const B = bulge(seed), from = P.tx < x ? 1 : -1, N = 5, iw = (img.width * 2) / SEG;   // 見える向き：西がわにカメラがあれば 36°〜216°、東がわなら −36°〜144°（90° が手前）
  let lo = null;
  for (let j = 0; j < BULGE.length; j++) {
    const hi = [];
    for (let n = 0; n <= N; n++) { const q = B[j][(from + n + SEG) % SEG]; hi.push(P.ground(x + q[0], y + q[1], H * BULGE[j][0])); }
    if (lo) {
      const c = (row, n) => { const t = ((from + n) / SEG) * Math.PI * 2, v = BULGE[row][2] * 1.24 * (0.66 + 0.26 * Math.sin(t) - 0.2 * Math.cos(t)); return withK([v, v * 0.985, v * 0.97], K); };
      for (let n = 0; n < N; n++) {
        const tl = hi[n + 1], tr = hi[n], br = lo[n], bl = lo[n + 1];
        if (tl.z <= 1 || br.z <= 1 || ((tr.x - tl.x) * (br.y - tl.y) - (tr.y - tl.y) * (br.x - tl.x) <= 0 && (br.x - tl.x) * (bl.y - tl.y) - (br.y - tl.y) * (bl.x - tl.x) <= 0)) continue;   // 向こうがわ
        const u = (SEG - from - n - 1) * iw;
        glQuad(img, tl, tr, br, bl, u, Math.max(0, 1 - BULGE[j][0]) * img.height, u + iw, (1 - BULGE[j - 1][0]) * img.height, [c(j, n + 1), c(j, n), c(j - 1, n), c(j - 1, n + 1)]);
      }
    }
    lo = hi;
  }
  const L = withK([0.2, 0.18, 0.17], K), top = B[BULGE.length - 1].map((q) => P.ground(x + q[0], y + q[1], H * 1.012));   // 上の面
  if (top.every((q) => q.z > 1)) for (let n = 1; n < SEG - 1; n += 2) glQuad(null, top[0], top[n], top[n + 1], top[Math.min(SEG - 1, n + 2)], 0, 0, 0, 0, L);
}
