// File: src/ui/relief/columns.js
// 柱・柱のあいだに渡すもの・通路のアーチを描く（2026-12-28）。置く所は dungeon/columns.js、形の表は data/columns.js、絵は columnArt.js
//   GPU の面でためる（ui/glScene.js）。丸い柱は、カメラに見えている半分だけを、縦の帯で作る（輪郭が、いつも正しい円柱になる）
//   行ごとに、奥から手前へ。1 行の中では「壁から壁へのアーチ → 南北に渡すもの → 柱（カメラから遠い列から）→ 東西に渡すもの」
import { glQuad, glSceneActive } from '../glScene.js';
import { rgba01 } from '../pitGL.js';
import { boxArt } from './shapes.js';
import { prismGL, beamGL } from './bars.js';
import { mix } from './styles.js';
import { COLUMN_STYLES } from '../../data/columns.js';
import { shroomGL } from '../terrains/shroom.js';
import { lowWallGL, fenceGL } from '../terrains/lowWall.js';
import { millGL } from '../terrains/mill.js';
import { fountGL } from '../terrains/meadowLook.js';
import { overSpan, overEW, overNS } from './overArch.js';
import { shaftArt, lidArt, footShade, glowArt, linkArt, crownArt, FLAT_LINKS, ROOF_LINKS } from './columnArt.js';

for (const [id, st] of Object.entries(COLUMN_STYLES)) st.id = id;
const SEG = 7;          // 見えている半分を、いくつの帯で
const ON_TOP = new Set(['arch', 'point']);   // 柱頭の上に立ち上がるもの（柱はそのぶん低い）
/** 渡すものの、上のはしの高さ（柱のてっぺんから） */
const LIFT = { beam: 12, torii: 10, nuki: 8, truss: 10, pipe: -16, swag: -12, garland: -10, rope: -8, vine: 2, pergola: 9, ranma: -6, eaves: 10, herbs: -8, laundry: -8, awning: 2, neonGate: 8 };
/** 柱のてっぺんの高さ */
export const columnTop = (st) => (ON_TOP.has(st.link?.kind) ? st.H - st.link.h * 0.74 : st.H);
const linkTop = (st) => (ON_TOP.has(st.link.kind) ? columnTop(st) + st.link.h - 1 : st.H + (LIFT[st.link.kind] ?? 0));

const rgb = new Map();
const col = (c) => { let v = rgb.get(c); if (!v) rgb.set(c, v = rgba01(c)); return v; };
const shade = (c, k, K) => { const t = K.tint; return [c[0] * k * (t ? t[0] : 1), c[1] * k * (t ? t[1] : 1), c[2] * k * (t ? t[2] : 1), (c[3] ?? 1) * K.alpha]; };
/** その向きの面の明るさ（光は、左の手前の上から） */
const lightOf = (a) => 0.66 + 0.34 * Math.sin(a) - 0.24 * Math.cos(a);

/** 見えている半分の角度（カメラの方を向いた 180 度） */
function facing(P, cx, cy) {
  const a = Math.atan2(P.ty + P.D - cy, P.tx - cx);
  const out = [];
  for (let k = 0; k <= SEG; k++) { const t = a + Math.PI / 2 - (k / SEG) * Math.PI; out.push({ c: Math.cos(t), s: Math.sin(t), l: lightOf(t), u: t / (Math.PI * 2) }); }
  return out;   // 画面の左から右へ
}
/** 回した形：rings は下から [{ h, r, k 明るさ, v 絵の縦（0 上〜1 下） }]。img が無ければ色だけ */
function turn(P, cx, cy, fan, rings, c, img, K, from = 0) {
  let lo = null;
  for (let j = from; j < rings.length; j++) {
    const q = rings[j];
    const hi = fan.map((f) => P.ground(cx + f.c * q.r, cy + f.s * q.r, q.h));
    if (lo) {
      const p = rings[j - 1];
      const slope = Math.max(-0.22, Math.min(0.3, ((p.r - q.r) / Math.max(1, q.h - p.h)) * 0.3));   // 上を向いた面ほど明るい
      for (let k = 0; k < SEG; k++) {
        const a = fan[k], b = fan[k + 1];
        const ch = (f, z) => shade(c, Math.max(0.12, f.l + slope) * (z.k ?? 1), K);
        const w = img?.width ?? 0, h = img?.height ?? 0;
        glQuad(img, hi[k], hi[k + 1], lo[k + 1], lo[k], -a.u * w, (q.v ?? 0) * h, -b.u * w, (p.v ?? 1) * h, [ch(a, q), ch(b, q), ch(b, p), ch(a, p)]);
      }
    }
    lo = hi;
  }
}
/** 上の面（四角の絵を、輪の外接で。丸い物は、八角の色の面） */
function disc(P, cx, cy, r, h, c, K) {
  const pt = (k) => { const a = (k / 10) * Math.PI * 2; return P.ground(cx + Math.cos(a) * r, cy + Math.sin(a) * r, h); };
  const cc = shade(c, 1.1, K), p = Array.from({ length: 10 }, (_, k) => pt(k));
  for (let k = 1; k < 9; k += 2) glQuad(null, p[0], p[k], p[k + 1], p[Math.min(9, k + 2)], 0, 0, 0, 0, cc);
}
const slab = (P, cx, cy, b, h0, h1, c, K, top = c) => boxArt(P, cx - b, cy - b, cx + b, cy + b, h0, h1, { top, front: c, side: c, ks: 0.6, ao: 0.8 }, K);

/** 台座：四角い板と、丸い盛り上がり */
function base(P, cx, cy, h0, st, fan, K) {
  const b = st.b ?? st.l, r = st.r, sq = st.form === 'square';
  if (st.base === 'none' || !st.base) return h0;
  if (st.base === 'root') { turn(P, cx, cy, fan, [{ h: h0, r: r * 1.9, k: 0.6 }, { h: h0 + 7, r: r * 1.36, k: 0.85 }, { h: h0 + 20, r: r * 1.06 }], col(st.c), null, K); return h0; }
  if (st.base === 'stone') { turn(P, cx, cy, fan, [{ h: h0, r: r * 1.7, k: 0.7 }, { h: h0 + 6, r: r * 1.62 }, { h: h0 + 9, r: r * 1.3 }], col('#8f8a8c'), null, K); disc(P, cx, cy, r * 1.3, h0 + 9, col('#a5a0a2'), K); return h0 + 8; }
  if (st.base === 'round') { turn(P, cx, cy, fan, [{ h: h0, r: r * 1.5, k: 0.72 }, { h: h0 + 6, r: r * 1.5 }, { h: h0 + 8, r: r * 1.24 }, { h: h0 + 12, r: r * 1.3 }, { h: h0 + 16, r: r * 1.04 }], col(b), null, K); return h0 + 13; }
  slab(P, cx, cy, r * 1.46, h0, h0 + 8, mix(b, st.d, 0.24), K);
  if (sq) { slab(P, cx, cy, r * 1.2, h0 + 8, h0 + 14, b, K); return h0 + 13; }
  turn(P, cx, cy, fan, [{ h: h0 + 8, r: r * 1.26, k: 0.8 }, { h: h0 + 11, r: r * 1.36 }, { h: h0 + 14, r: r * 1.24 }, { h: h0 + 17, r: r * 1.03, k: 0.86 }], col(b), null, K);
  return h0 + 15;
}
/** 柱頭。h：下のはし・h1：上のはし */
function capital(P, cx, cy, h, h1, st, fan, K, time) {
  const b = st.b ?? st.l, B = col(b), r = st.r, lid = lidArt(st);
  const plate = (w, y0, y1) => boxArt(P, cx - w, cy - w, cx + w, cy + w, y0, y1, { top: lid, front: b, side: b, ks: 0.62, ao: 0.78 }, K);
  switch (st.cap) {
    case 'none': if (st.form === 'square') boxArt(P, cx - r, cy - r, cx + r, cy + r, h1 - 1, h1, { top: st.l, front: null, side: null }, K); else disc(P, cx, cy, r * 0.88, h1, col(st.l), K); break;
    case 'lotus':
      turn(P, cx, cy, fan, [{ h, r: r * 0.98, k: 0.7 }, { h: h + 3, r: r * 1.06 }, { h: h + 6, r: r * 0.94, k: 0.76 }, { h: h + 13, r: r * 1.12 }, { h: h1 - 8, r: r * 1.56, k: 1.08 }], B, null, K);
      petals(P, cx, cy, h + 6, h1 - 8, r * 1.0, r * 1.62, fan, st, K);
      plate(r * 1.6, h1 - 8, h1); break;
    case 'scroll': turn(P, cx, cy, fan, [{ h, r: r * 0.96, k: 0.7 }, { h: h + 4, r: r * 1.08 }, { h: h1 - 7, r: r * 1.3 }], B, null, K); plate(r * 1.5, h1 - 7, h1); scrolls(P, cx, cy, h1 - 8, r, st, K); break;
    case 'bracket': {   // 腕木：四方へ
      const w = r * 2.5, c = mix(st.c, st.l, 0.2);
      beamGL(P, { x: cx, y: cy - w * 0.8, h: h1 - 7 }, { x: cx, y: cy + w * 0.8, h: h1 - 7 }, 5, 9, c, {}, K);
      beamGL(P, { x: cx - w, y: cy, h: h1 - 7 }, { x: cx + w, y: cy, h: h1 - 7 }, 5, 10, c, {}, K);
      slab(P, cx, cy, r * 1.34, h1 - 8, h1, b, K); break;
    }
    case 'flare': if (st.form === 'square') { slab(P, cx, cy, r * 1.16, h + 4, h1 - 8, mix(st.c, b, 0.5), K); plate(r * 1.4, h1 - 8, h1); } else { turn(P, cx, cy, fan, [{ h, r: r * 0.96, k: 0.7 }, { h: h + 4, r: r * 1.12 }, { h: h + 8, r: r * 1.02, k: 0.8 }, { h: h1 - 5, r: r * 1.5 }, { h: h1, r: r * 1.5 }], B, null, K); disc(P, cx, cy, r * 1.5, h1, B, K); } break;
    case 'ball': turn(P, cx, cy, fan, [{ h: h1 - 10, r: r * 1.15 }, { h: h1 - 6, r: r * 1.15 }, { h: h1 - 5, r: r * 0.9, k: 0.8 }, { h: h1 + 1, r: r * 1.24 }, { h: h1 + 7, r: r * 0.95 }, { h: h1 + 11, r: r * 0.2, k: 1.2 }], col(st.a), null, K); break;
    case 'dome': turn(P, cx, cy, fan, [{ h: h1 - 14, r: r * 1.24, k: 0.7 }, { h: h1 - 8, r: r * 1.34 }, { h: h1 - 4, r: r * 1.16 }, { h: h1 + 9, r: r * 0.86 }, { h: h1 + 16, r: r * 0.34, k: 1.15 }, { h: h1 + 26, r: r * 0.08, k: 1.2 }], B, null, K); break;
    case 'pyramid': case 'pagoda': roofCap(P, cx, cy, h1, st, K); break;
    case 'gear': turn(P, cx, cy, fan, [{ h: h1 - 16, r: r * 1.04, k: 0.7 }, { h: h1 - 10, r: r * 1.75 }, { h: h1 - 3, r: r * 1.75, k: 0.8 }, { h: h1 - 3, r: r * 1.2 }, { h: h1, r: r * 1.2 }], B, null, K); disc(P, cx, cy, r * 1.2, h1, B, K); gearTeeth(P, cx, cy, r * 1.75, h1 - 10, h1 - 3, st, K, time); break;
    case 'flood': {
      beamGL(P, { x: cx - 26, y: cy, h: h1 - 6 }, { x: cx + 26, y: cy, h: h1 - 6 }, 4, 7, st.c, {}, K);
      for (const dx of [-20, 0, 20]) { boxArt(P, cx + dx - 8, cy - 5, cx + dx + 8, cy + 6, h1 - 4, h1 + 12, { top: st.c, front: '#fffbe6', side: st.d }, K); glow(P, cx + dx, cy + 7, h1 + 4, 20, st.lamp, 0.8, K); }
      break;
    }
    default: if (st.form === 'square') slab(P, cx, cy, r * 1.14, h + 6, h1 - 9, mix(st.c, b, 0.5), K); else turn(P, cx, cy, fan, [{ h, r: r * 0.96, k: 0.7 }, { h: h + 4, r: r * 1.08 }, { h: h1 - 9, r: r * 1.3 }], B, null, K); plate(r * 1.44, h1 - 9, h1);
  }
}
/** 蓮の花びら（柱頭の、上へ開く葉） */
function petals(P, cx, cy, h0, h1, r0, r1, fan, st, K) {
  const n = 9, light = col(mix(st.b ?? st.l, '#ffffff', 0.35)), dark = col(mix(st.b ?? st.l, st.d, 0.5));
  const a0 = Math.atan2(fan[SEG >> 1].s, fan[SEG >> 1].c);
  for (let k = 0; k < n; k++) {
    const t = Math.round((a0 / (Math.PI * 2)) * n) + k - (n >> 1), a = (t / n) * Math.PI * 2;
    if (Math.cos(a - a0) < 0.05) continue;
    const w = 0.24, L = lightOf(a);
    const p = (da, r, h) => P.ground(cx + Math.cos(a + da) * r, cy + Math.sin(a + da) * r, h);
    const m = h0 + (h1 - h0) * 0.55, rm = r0 + (r1 - r0) * 0.5;
    glQuad(null, p(-w, rm + 1, m), p(w, rm + 1, m), p(w * 0.6, r0 + 1, h0), p(-w * 0.6, r0 + 1, h0), 0, 0, 0, 0, [shade(light, L, K), shade(light, L * 0.94, K), shade(dark, L, K), shade(dark, L, K)]);
    glQuad(null, p(-0.03, r1 + 2, h1 + 1), p(0.03, r1 + 2, h1 + 1), p(w, rm + 1, m), p(-w, rm + 1, m), 0, 0, 0, 0, [shade(light, L * 1.12, K), shade(light, L * 1.12, K), shade(light, L * 0.94, K), shade(light, L, K)]);
  }
}
/** 渦巻きの柱頭：前の面の左右に、巻いた丸 */
function scrolls(P, cx, cy, h1, r, st, K) {
  const b = st.b ?? st.l, y = cy + r * 1.5 + 0.6;
  for (const s of [-1, 1]) {
    const x = cx + s * r * 1.28;
    for (const [rr, c, k] of [[8.4, b, 0.74], [6.4, b, 1.06], [4.2, st.d, 0.9], [2.3, st.a, 1.1]]) {
      const p = (a) => P.ground(x + Math.cos(a) * rr, y, h1 - 4 - Math.sin(a) * rr);
      const pts = Array.from({ length: 8 }, (_, q) => p((q / 8) * Math.PI * 2));
      const cc = shade(col(c), k, K);
      glQuad(null, pts[0], pts[1], pts[2], pts[3], 0, 0, 0, 0, cc); glQuad(null, pts[0], pts[3], pts[4], pts[7], 0, 0, 0, 0, cc); glQuad(null, pts[4], pts[5], pts[6], pts[7], 0, 0, 0, 0, cc);
    }
  }
}
/** 四角い屋根（門の柱・石灯籠。石灯籠は、火袋の明かりつき） */
function roofCap(P, cx, cy, h1, st, K) {
  const r = st.r, b = st.b ?? st.l, G = (x, y, h) => P.ground(cx + x, cy + y, h);
  let y = h1;
  if (st.cap === 'pagoda') {
    slab(P, cx, cy, r * 1.4, y - 6, y, b, K);
    boxArt(P, cx - r, cy - r, cx + r, cy + r, y, y + 20, { top: b, front: '#ffd9a0', side: '#e8a860', ks: 0.9, ao: 0.86 }, K);
    for (const x of [-r, r - 4]) boxArt(P, cx + x, cy + r - 4, cx + x + 4, cy + r + 0.6, y, y + 20, { top: null, front: st.c, side: st.c }, K);
    glow(P, cx, cy + r + 1, y + 10, 26, st.lamp, 0.75, K);
    y += 20;
  } else slab(P, cx, cy, r * 1.3, y - 7, y, b, K);
  const w = r * (st.cap === 'pagoda' ? 1.95 : 1.44), t = y + 5, top = G(0, 0, t + (st.cap === 'pagoda' ? 17 : 22));
  slab(P, cx, cy, w, y, t, mix(st.c, st.d, 0.2), K);
  const c = col(st.c), tri = (a, q, k) => glQuad(null, top, top, q, a, 0, 0, 0, 0, [shade(c, k * 1.2, K), shade(c, k * 1.2, K), shade(c, k, K), shade(c, k, K)]);
  if (P.tx < cx) tri(G(-w, -w, t), G(-w, w, t), 0.74);
  if (P.tx > cx) tri(G(w, w, t), G(w, -w, t), 0.62);
  tri(G(-w, w, t), G(w, w, t), 1);
  disc(P, cx, cy, 3.4, t + (st.cap === 'pagoda' ? 20 : 25), col(st.a), K);
}
function gearTeeth(P, cx, cy, r, h0, h1, st, K, time) {
  const n = 12, w = 0.12, c = col(st.b ?? st.l);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + time * 0.12;
    if (Math.sin(a) < -0.2) continue;
    const p = (da, rr, h) => P.ground(cx + Math.cos(a + da) * rr, cy + Math.sin(a + da) * rr, h);
    glQuad(null, p(w, r + 5, h1), p(-w, r + 5, h1), p(-w, r + 5, h0), p(w, r + 5, h0), 0, 0, 0, 0, shade(c, lightOf(a), K));
    glQuad(null, p(w, r - 1, h1), p(-w, r - 1, h1), p(-w, r + 5, h1), p(w, r + 5, h1), 0, 0, 0, 0, shade(c, 1.12, K));
  }
}
/** 灯りのにじみ（画面に向いた、足し算の絵） */
function glow(P, x, y, h, r, rgbText, a, K) {
  const q = P.ground(x, y, h), im = glowArt(rgbText), w = r * q.s;
  if (q.z <= 1) return;
  const at = (dx, dy) => ({ x: q.x + dx * w, y: q.y + dy * w });
  glQuad(im, at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), 0, 0, im.width, im.height, [1, 1, 1, a * K.alpha], 'add');
}
/** 柱に掛けた灯り：腕と、ほのおの入った灯籠 */
function lamp(P, cx, cy, h, st, K, time, seed) {
  const cap = st.lampCap ?? '#4a3626', y = cy + st.r + 9, fl = 0.86 + 0.14 * Math.sin(time * 5.3 + seed * 2.1) * Math.sin(time * 3.1 + seed);
  prismGL(P, { x: cx, y: cy + st.r, h: h + 11 }, { x: cx, y: y + 2, h: h + 12.6 }, 1.6, 1.6, cap, {}, K);
  boxArt(P, cx - 5, y - 5, cx + 5, y + 5, h - 7, h + 7, { top: st.lampCap ?? '#3a2a22', front: '#ffe6b8', side: '#e8b070', ks: 0.94, ao: 0.82 }, K);
  slab(P, cx, y, 6.6, h + 7, h + 10, cap, K);
  slab(P, cx, y, 6, h - 9, h - 7, cap, K);
  glow(P, cx, y + 6, h, 30, st.lamp, 0.62 * fl, K);
}

/** 自分の形を持つ物（2026-12-31。ui/terrains/）：光るきのこ・低い石の壁・木の柵・風車 */
const OWN = { fount: fountGL, shroom: shroomGL, lowWall: lowWallGL, fence: fenceGL, mill: (P, cx, cy, h0, st, c, K, time) => millGL(P, cx + 32, cy - 32, h0, st, K, time, c.v) };
/** 風車（2×2 マス）：4 マスそろっていれば、手前の左のマスが 1 つだけ描く。蜜室に、一部がおおわれたら、残りは低い石の台に */
function millCell(map, c) {
  if (!c.mill) return c;
  const has = (x, y) => map.columns.get(y * map.w + x)?.post === 'mill';
  if ([[0, 0], [1, 0], [0, 1], [1, 1]].every(([dx, dy]) => has(c.mill.x + dx, c.mill.y + dy))) return c.x === c.mill.x && c.y === c.mill.y + 1 ? c : null;
  return { ...c, style: 'dryStone', m: 0 };
}
/** 柱 1 本。cx・cy：床の上の中心（ワールド − カメラ）・h0：床の高さ（px）・c：{ v, cut } */
export function columnGL(P, cx, cy, h0, st, c, K, time) {
  const own = OWN[st.mat];
  if (own) { own(P, cx, cy, h0, st, c, K, time); return; }
  if (P.ground(cx, cy, h0).z <= 24) return;
  const { r } = st, fan = facing(P, cx, cy), top = columnTop(st);
  const sh = footShade(), e = r * 2.5;
  glQuad(sh, P.ground(cx - e + 5, cy - e - 4, h0 + 0.4), P.ground(cx + e + 5, cy - e - 4, h0 + 0.4), P.ground(cx + e + 5, cy + e - 4, h0 + 0.4), P.ground(cx - e + 5, cy + e - 4, h0 + 0.4), 0, 0, sh.width, sh.height, [1, 1, 1, K.alpha]);
  const b0 = base(P, cx, cy, h0, st, fan, K);
  const img = shaftArt(st, c.v % 3);
  const cut = c.cut < 1;
  const H = cut ? Math.max(26, top * c.cut) : top, capH = cut || st.cap === 'none' ? 0 : st.cap === 'lotus' ? 26 : st.cap === 'pyramid' || st.cap === 'pagoda' ? 6 : st.cap === 'ball' ? 9 : st.cap === 'dome' ? 12 : 18;
  const h1 = h0 + H - capH, W = [1, 1, 1, 1];
  const v = (h) => 1 - (h - h0) / top;
  if (st.form === 'square') {
    const w = img.width, hh = img.height, face = (x0, y0, x1, y1, k) => {
      const t = shade(W, k, K), l = shade(W, k * 0.8, K);
      glQuad(img, P.ground(x0, y0, h1), P.ground(x1, y1, h1), P.ground(x1, y1, b0), P.ground(x0, y0, b0), 0, v(h1) * hh, w, v(b0) * hh, [t, t, l, l]);
    };
    if (P.tx < cx - r) face(cx - r, cy - r, cx - r, cy + r, 0.72);
    if (P.tx > cx + r) face(cx + r, cy + r, cx + r, cy - r, 0.56);
    face(cx - r, cy + r, cx + r, cy + r, 1);
  } else if (st.form === 'cluster') {   // 細い柱の束：奥から
    const o = r * 0.62, q = r * 0.46;
    for (const [dx, dy] of [[0, -o], [-o, 0], [o, 0], [0, o]].sort((a, b) => (a[1] - b[1]) || Math.abs(b[0] + cx - P.tx) - Math.abs(a[0] + cx - P.tx))) turn(P, cx + dx, cy + dy, fan, [{ h: b0, r: q, k: 0.8, v: v(b0) }, { h: (b0 + h1) / 2, r: q, v: v((b0 + h1) / 2) }, { h: h1, r: q * 0.94, k: 0.92, v: v(h1) }], W, img, K);
  } else {
    const m = b0 + (h1 - b0) * 0.36, k1 = cut ? 1 - 0.12 * c.cut : 0.87;
    turn(P, cx, cy, fan, [{ h: b0, r: r * 0.99, k: 0.8, v: v(b0) }, { h: m, r, v: v(m) }, { h: h1, r: r * k1, k: 0.96, v: v(h1) }], W, img, K);
  }
  if (cut) { rubble(P, cx, cy, h0, h1, st, c, K); return; }
  capital(P, cx, cy, h1, h0 + top, st, fan, K, time);
  if (st.mat === 'bark' && !st.thin) crown(P, cx, cy, h0 + top, c, K);
  if (st.lamp && st.cap !== 'pagoda' && st.cap !== 'flood') lamp(P, cx, cy, h0 + top * 0.6, st, K, time, c.x + c.y * 3);
}
/** 蔦や薬草の綱をかける、細い幹（2026-12-31：前は、支えが無くて、蔦だけが宙に浮いていた） */
const stem = (P, cx, cy, st, a, K, time) => columnGL(P, cx, cy, 0, { ...st, r: Math.min(8, st.r * 0.42), base: 'none', thin: true }, { x: a.x0, y: a.y0, v: a.v ?? 0, cut: 1 }, K, time);
/** 2 本の細い幹の上に渡す横木（幹が 2 本立っているだけだと、アーチに見えない） */
const lintel = (P, A, B, st, K) => { const h = st.H - 2; beamGL(P, { ...A, h }, { ...B, h }, 4.2, 7, mix(st.c, st.l, 0.25), {}, K); };
/** 大木の枝葉：幹の先に、手前と奥の 2 枚 */
function crown(P, cx, cy, h, c, K) {
  const im = crownArt(c.v);
  for (const [dx, dy, dh, w, k] of [[-14, -20, -18, 180, 0.72], [8, 14, -6, 190, 1]]) {
    const q = P.ground(cx + dx, cy + dy, h + dh), hw = (w / 2) * q.s, hh = hw * (im.height / im.width);
    if (q.z > 1) glQuad(im, { x: q.x - hw, y: q.y - hh * 1.5 }, { x: q.x + hw, y: q.y - hh * 1.5 }, { x: q.x + hw, y: q.y + hh * 0.5 }, { x: q.x - hw, y: q.y + hh * 0.5 }, 0, 0, im.width, im.height, shade([1, 1, 1, 1], k, K));
  }
}
/** 折れた柱：でこぼこの折れ口と、足もとのかけら */
function rubble(P, cx, cy, h0, h1, st, c, K) {
  const r = st.r * 0.9, n = 8, pt = (k, dh) => { const a = ((k % n) / n) * Math.PI * 2, j = ((k % n) * 37 + c.v * 13) % 10; return P.ground(cx + Math.cos(a) * r, cy + Math.sin(a) * r, h1 + (dh ? j * 1.1 - 2 : 0)); };
  const mid = P.ground(cx, cy, h1 + 3), a = shade(col(st.l), 1.04, K), b = shade(col(st.c), 0.86, K);
  for (let k = 0; k < n; k += 2) glQuad(null, mid, pt(k, 1), pt(k + 1, 1), pt(k + 2, 1), 0, 0, 0, 0, [b, a, a, a]);
  for (const [dx, dy, w, h] of [[st.r * 1.9, 6, 8, 9], [-st.r * 1.7, 11, 6, 6], [st.r * 1.2, 17, 4.5, 5]]) { const s = c.v % 2 ? -1 : 1; slab(P, cx + dx * s, cy + dy, w, h0, h0 + h, mix(st.c, st.l, 0.2), K, st.l); }
}

// ---------------- 渡すもの ----------------
/** 東西：1 枚の面と、上の厚み。y：まん中の線・x0..x1 */
function spanEW(P, x0, x1, y, h0, st, v, K, r) {
  const L = st.link, top = h0 + linkTop(st), bot = top - L.h, im = linkArt(r ? { ...st, id: `${st.id}~${r}`, r } : st, Math.round(x1 - x0), v);
  const t = FLAT_LINKS.has(L.kind) ? 0 : L.t, c = [1, 1, 1, 1];
  if (P.ground(x0, y, 0).z <= 24) return;
  if (ROOF_LINKS.has(L.kind)) {   // 軒・日よけ：手前へ下がる屋根と、その奥の斜面
    const a = shade(c, 1, K), d = shade(c, 0.62, K);
    glQuad(im, P.ground(x1, y, top), P.ground(x0, y, top), P.ground(x0, y - t, top - L.h * 0.5), P.ground(x1, y - t, top - L.h * 0.5), 0, 0, im.width, im.height * 0.5, d);
    glQuad(im, P.ground(x0, y, top), P.ground(x1, y, top), P.ground(x1, y + t, bot), P.ground(x0, y + t, bot), 0, 0, im.width, im.height, a);
    return;
  }
  const f = shade(c, 1, K);
  glQuad(im, P.ground(x0, y + t, top), P.ground(x1, y + t, top), P.ground(x1, y + t, bot), P.ground(x0, y + t, bot), 0, 0, im.width, im.height, f);
  if (t) glQuad(null, P.ground(x0, y - t, top), P.ground(x1, y - t, top), P.ground(x1, y + t, top), P.ground(x0, y + t, top), 0, 0, 0, 0, shade(col(topColor(st)), 1.08, K));
}
const topColor = (st) => (st.link.kind === 'torii' ? '#2a1f24' : st.link.kind === 'swag' ? st.b ?? st.l : st.link.gold ? st.a : mix(st.b ?? st.c, st.c, 0.4));
/** 南北：行ごとに切って（y0..y1 が全体、ya..yb がこの行のぶん） */
function spanNS(P, x, y0, y1, ya, yb, h0, st, v, K, r) {
  const L = st.link, top = h0 + linkTop(st), bot = top - L.h, W = Math.round(y1 - y0), im = linkArt(r ? { ...st, id: `${st.id}~${r}`, r } : st, W, v);
  const t = FLAT_LINKS.has(L.kind) || ROOF_LINKS.has(L.kind) ? 0 : L.t, c = [1, 1, 1, 1];
  if (P.ground(x, yb, 0).z <= 24) return;
  const u = (y) => ((y - y0) / W) * im.width;
  if (Math.abs(P.tx - x) > t) {
    const s = P.tx < x ? -1 : 1, f = shade(c, s < 0 ? 0.84 : 0.66, K);
    glQuad(im, P.ground(x + s * t, ya, top), P.ground(x + s * t, yb, top), P.ground(x + s * t, yb, bot), P.ground(x + s * t, ya, bot), u(ya), 0, u(yb), im.height, f);
  }
  if (t) glQuad(null, P.ground(x - t, ya, top), P.ground(x + t, ya, top), P.ground(x + t, yb, top), P.ground(x - t, yb, top), 0, 0, 0, 0, shade(col(topColor(st)), 1.08, K));
  if (t && yb >= y1 - 0.5) glQuad(null, ...P.front(x - t, x + t, y1, top, bot), 0, 0, 0, 0, shade(col(topColor(st)), 0.86, K));   // 手前のはしの面（2026-12-31：中が、がらんどうに見えていた）
}

// ---------------- 行ごと ----------------
const rowsOf = new WeakMap();
/** 行 → { cols, ew, ns, arches } */
function index(map) {
  let m = rowsOf.get(map);
  if (m && m.cols === map.columns && m.links === map.columnLinks && m.arch === map.arches) return m;   // 女の子の蜜室（2026-12-30）で、柱とアーチは入れ物ごと変わる
  m = Object.assign(new Map(), { cols: map.columns, links: map.columnLinks, arch: map.arches });
  const at = (y) => { let r = m.get(y); if (!r) m.set(y, r = { cols: [], ew: [], ns: [], gates: [], halls: [] }); return r; };
  for (const c of map.columns?.values() ?? []) at(c.y).cols.push(c);
  for (const l of map.columnLinks ?? []) if (l.y0 === l.y1) at(l.y0).ew.push(l); else for (let y = l.y0; y <= l.y1; y++) at(y).ns.push(l);
  for (const a of map.arches ?? []) if (a.flat) at(a.y0).gates.push(a); else for (let y = a.y0; y <= a.y1; y++) at(y).halls.push(a);
  rowsOf.set(map, m);
  return m;
}
export const hasColumns = (map) => Boolean(map.columns || map.arches?.length);

/**
 * その行の柱とアーチ。o：{ P, T, camX, camYt, RH, time, xa, xb, over(a, x, y)：アーチの上の壁の絵（無ければ、ふさがない。ui/view/archWall.js）, alphaOf(i)：濃さ, fx(i)：穴ともや, fxCol：柱だけの穴ともや（無ければ fx）, fxNS(i, 手前のはしの行)：奥行きの向きの梁の穴ともや（無ければ fx）, dim：見えていない所に掛ける色 }
 */
/** 通り口のアーチの足の太さ（半分）。1 マスの口は細く（2026-12-31。左右の足で、すき間が主人公の体より細く見えていた） */
const legOf = (st, cells) => Math.min(cells > 1 ? 12 : 6, st.r * 0.72);
export function drawColumnsRow(map, y, o) {
  const row = index(map).get(y);
  if (!row || !glSceneActive()) return;
  const { P, T, camX, camYt, RH, time } = o;
  const X = (x) => (x + 0.5) * T - camX, Y = (yy) => (yy + 0.5) * T - camYt;
  const seen = (x, yy) => { const i = yy * map.w + x; return map.explored[i] ? { i, K: { alpha: o.alphaOf(i), tint: map.visible[i] ? null : o.dim } } : null; };
  const off = (x0, x1) => x1 < o.xa - 1 || x0 > o.xb + 1;
  for (const a of row.gates) {   // 通路の、壁から壁へ
    if (off(a.x0, a.x1)) continue;
    const s = seen(a.x0, y) ?? seen(a.x1, y);
    if (!s || s.K.alpha <= 0.01) continue;
    o.fx(s.i);
    const st = COLUMN_STYLES[a.style], x0 = a.x0 * T - camX, x1 = (a.x1 + 1) * T - camX, yy = Y(y), w = legOf(st, a.x1 - a.x0 + 1);
    for (let x = a.x0; x <= a.x1; x++) { const W = o.over?.(a, x, y), h = W && overSpan(linkTop(st), W.H); if (h) overEW(P, W, x * T - camX, T, yy, h[0], s.K, { x, y }); }   // アーチの上の壁（2026-12-31）
    if (st.mat !== 'bark' && st.link.kind !== 'herbs') for (const [px, sd] of [[x0 + w, 1], [x1 - w, -1]]) pier(P, px, yy, w, (st.link.t ?? 6) + 2, st, sd, K1(s.K));
    else { for (const px of [x0 + 5, x1 - 5]) stem(P, px, yy, st, a, s.K, time); lintel(P, { x: x0 - 5, y: yy }, { x: x1 + 5, y: yy }, st, s.K); }
    spanEW(P, x0, x1, yy, 0, st, a.v, s.K, w * 2);
  }
  for (const a of row.halls) {
    if (off(a.x0, a.x0)) continue;
    const s = seen(a.x0, y);
    if (!s || s.K.alpha <= 0.01) continue;
    o.fx(s.i);
    const st = COLUMN_STYLES[a.style], y0 = a.y0 * T - camYt, y1 = (a.y1 + 1) * T - camYt, w = legOf(st, a.y1 - a.y0 + 1), x = X(a.x0);
    const soft = st.mat === 'bark' || st.link.kind === 'herbs';
    { const W = o.over?.(a, a.x0, y), h = W && overSpan(linkTop(st), W.H); if (h) overNS(P, W, x, y * T - camYt, T, h[0], s.K, { x: a.x0, y }); }
    if (soft && y === a.y0) stem(P, x, y0 + 5, st, a, s.K, time);
    if (st.mat !== 'bark' && st.link.kind !== 'herbs' && y === a.y0) pier(P, x, y0 + w, (st.link.t ?? 6) + 2, w, st, 0, s.K);
    spanNS(P, x, y0, y1, y * T - camYt, (y + 1) * T - camYt, 0, st, a.v, s.K, w * 2);
    if (st.mat !== 'bark' && st.link.kind !== 'herbs' && y === a.y1) pier(P, x, y1 - w, (st.link.t ?? 6) + 2, w, st, 0, s.K);
    if (soft && y === a.y1) { stem(P, x, y1 - 5, st, a, s.K, time); lintel(P, { x, y: y0 - 6 }, { x, y: y1 + 6 }, st, s.K); }
  }
  for (const l of row.ns) {
    if (off(l.x0, l.x0)) continue;
    const s = seen(l.x0, y);
    if (!s || s.K.alpha <= 0.01 || (!seen(l.x0, l.y0) && !seen(l.x0, l.y1))) continue;   // 両はしの柱が、どちらも見えていない梁は、描かない（宙に浮いて見えた。2026-12-31）
    (o.fxNS ?? o.fx)(s.i, l.y1);   // 奥行きの向きの梁：手前のはしの行の穴で、ひと続きに溶ける（2026-12-31。行ごとに溶かすと、手前の柱が消えて、奥の半分だけが宙に残った）
    const y0 = Y(l.y0), y1 = Y(l.y1);
    spanNS(P, X(l.x0), y0, y1, Math.max(y0, y * T - camYt), Math.min(y1, (y + 1) * T - camYt), Math.max(0, l.h) * RH, COLUMN_STYLES[l.style], l.v, s.K);
  }
  const span = (l) => {
    if (off(l.x0, l.x1)) return;
    const s = seen(l.x0, y) ?? seen(l.x1, y);
    if (!s || s.K.alpha <= 0.01) return;
    o.fx(s.i);
    spanEW(P, X(l.x0), X(l.x1), Y(y), Math.max(0, l.h) * RH, COLUMN_STYLES[l.style], l.v, s.K);
  };
  const above = (l) => (LIFT[COLUMN_STYLES[l.style].link.kind] ?? 1) > 0;   // 柱の上に乗るものは、柱のあと
  // 柱と同じく、カメラから横に遠い物から（2026-12-31。日よけの継ぎ目で、奥の斜面が手前の日よけに重なって、黒い三角に見えた）
  const ew = [...row.ew].sort((a, b) => Math.abs((X(b.x0) + X(b.x1)) / 2 - P.tx) - Math.abs((X(a.x0) + X(a.x1)) / 2 - P.tx));
  for (const l of ew) if (!above(l)) span(l);
  for (const c0 of [...row.cols].sort((a, b) => Math.abs(X(b.x) - P.tx) - Math.abs(X(a.x) - P.tx))) {
    const c = millCell(map, c0);
    if (!c || off(c.x, c.x)) continue;
    const s = seen(c.x, y);
    if (!s || s.K.alpha <= 0.01) continue;
    (o.fxCol ?? o.fx)(s.i);
    columnGL(P, X(c.x), Y(y), Math.max(0, map.height?.[s.i] ?? 0) * RH, COLUMN_STYLES[c.style], c, s.K, time);
  }
  for (const l of ew) if (above(l)) span(l);
}
const K1 = (K) => K;
/** 通路のアーチの足：壁に付いた、角ばった柱 */
function pier(P, x, y, hw, hd, st, side, K) {
  const top = columnTop(st), b = st.b ?? st.l, c = st.mat === 'glass' ? st.b : st.c;
  boxArt(P, x - hw, y - hd, x + hw, y + hd, 0, top, { top: b, front: c, side: c, ks: 0.6, ao: 0.6 }, K);
  boxArt(P, x - hw - 1.6, y - hd - 1.6, x + hw + 1.6, y + hd + 1.6, 0, 10, { top: b, front: mix(b, st.d, 0.24), side: mix(b, st.d, 0.24) }, K);
  boxArt(P, x - hw - 2, y - hd - 2, x + hw + 2, y + hd + 2, top - 8, top, { top: b, front: b, side: b }, K);
  void side;
}
