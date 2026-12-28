// File: src/ui/relief/dress.js
// 登れる構造物の仕上げ（2026-12-28）：角と面の柱形・足もとの出っ張り・壁のくぼみ・ふちの低い囲い・階段の手すりと親柱・灯
//   マップごとの決まりは data/reliefDress.js。箱と段そのものは raised.js・stair.js。どれも GPU の面でためる
//   ふちの囲いは、またいで飛び降りられる低さ（上に立つ子の足もとを隠さない）。階段・梯子が付く所は、開けておく
import { art } from '../dungeonRealism.js';
import { glQuad } from '../glScene.js';
import { tileHash } from '../mapRealism.js';
import { decoHeart } from '../drawKit.js';
import { prismGL, beamGL, roundGL } from './bars.js';
import { box, fade, smallHeart } from './paintKit.js';
import { shaftArt, glowArt } from './columnArt.js';
import { nicheArt } from './nicheArt.js';
import { mix } from './styles.js';

const WHITE = [1, 1, 1, 1];
const light = (c, k) => mix(c, '#ffffff', k), dark = (c, k) => mix(c, '#0a0212', k);
const tintA = (K, m = 1) => [K.tint[0] * m, K.tint[1] * m, K.tint[2] * m, K.alpha];

// ---------------- 手すりの絵（1 マスぶん。すき間は透明） ----------------
const S = 1.5;
const railSheet = (key, w, h, paint) => art(key, Math.round(w * S), Math.round(h * S), (g) => { g.scale(S, S); paint(g, w, h); });
const rod = (g, x, y, w, h, c) => { box(g, dark(c, 0.42), x, y, w, h); box(g, c, x, y, w * 0.72, h); box(g, light(c, 0.42), x + w * 0.14, y, Math.max(0.7, w * 0.22), h); };
const bar = (g, x, y, w, h, c) => { box(g, dark(c, 0.36), x, y, w, h); box(g, c, x, y, w, h * 0.66); box(g, light(c, 0.4), x, y, w, Math.max(0.8, h * 0.24)); };
/** たるむ綱：(0, y0) から (w, y0) へ、まん中が d 下がる */
function sag(g, w, y0, d, lw, c, twist) {
  for (const [o, cc, l] of [[1, dark(c, 0.5), lw + 0.6], [0, c, lw], [-lw * 0.24, light(c, 0.4), lw * 0.3]]) { g.strokeStyle = cc; g.lineWidth = l; g.beginPath(); g.moveTo(0, y0 + o); g.quadraticCurveTo(w / 2, y0 + d * 2 + o, w, y0 + o); g.stroke(); }
  if (twist) for (let k = 1; k < 14; k++) { const t = k / 14, x = t * w, y = y0 + d * 4 * t * (1 - t); g.strokeStyle = 'rgba(40,16,10,0.42)'; g.lineWidth = 0.9; g.beginPath(); g.moveTo(x - 1.2, y - lw * 0.45); g.lineTo(x + 1.2, y + lw * 0.45); g.stroke(); }
}
/** 作りごとの手すり子。w：1 マス・h：床から笠木まで。c：色・a：差し色 */
const RAIL_ART = {
  baluster(g, w, h, c, a, low) {
    const n = 5;
    for (let k = 0; k < n; k++) {
      const x = ((k + 0.5) * w) / n, top = 1, bot = h - 1, m = bot - top;
      const shape = () => { g.beginPath(); g.moveTo(x - 2.6, top); g.lineTo(x + 2.6, top); g.lineTo(x + 1.4, top + m * 0.18); g.quadraticCurveTo(x + 4.6, top + m * 0.62, x + 1.7, top + m * 0.86); g.lineTo(x + 3, bot); g.lineTo(x - 3, bot); g.lineTo(x - 1.7, top + m * 0.86); g.quadraticCurveTo(x - 4.6, top + m * 0.62, x - 1.4, top + m * 0.18); g.closePath(); };
      shape(); g.fillStyle = c; g.fill();
      g.save(); shape(); g.clip(); const gr = g.createLinearGradient(x - 4, 0, x + 4, 0); gr.addColorStop(0, 'rgba(255,255,255,0.42)'); gr.addColorStop(0.42, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(20,4,34,0.6)'); g.fillStyle = gr; g.fillRect(x - 5, 0, 10, h); fade(g, x - 5, 0, 10, 5, 'rgba(20,4,34,0.5)', 'rgba(20,4,34,0)'); g.restore();
    }
    void low;
  },
  post(g, w, h, c, a, low) {
    for (let k = 0; k < 4; k++) rod(g, ((k + 0.5) * w) / 4 - 1.5, 0, 3, h, c);
    if (!low) bar(g, 0, h * 0.5, w, 3, c);
  },
  bars(g, w, h, c, a, low) {
    const n = 8;
    for (let k = 0; k < n; k++) rod(g, ((k + 0.5) * w) / n - 0.9, 0, 1.8, h, c);
    bar(g, 0, h - 4.4, w, 2, c);
    if (!low) for (const x of [w * 0.25, w * 0.75]) { g.strokeStyle = dark(c, 0.3); g.lineWidth = 2.4; g.beginPath(); g.arc(x, h * 0.46, 5.4, 0, Math.PI * 2); g.stroke(); g.strokeStyle = light(c, 0.3); g.lineWidth = 1; g.stroke(); g.fillStyle = a ?? light(c, 0.3); smallHeart(g, x, h * 0.46, 3.2); }
  },
  pipe(g, w, h, c, a, low) {
    for (const x of [w * 0.02, w * 0.5]) rod(g, x, 0, 2.6, h, c);
    if (!low) { bar(g, 0, h * 0.4, w, 2.4, c); bar(g, 0, h * 0.72, w, 2.4, c); }
    if (a) { box(g, a, w * 0.5 - 0.4, h * 0.16, 3.4, 3); }
  },
  bamboo(g, w, h, c, a, low) {
    for (const y of low ? [] : [h * 0.36, h * 0.7]) { bar(g, 0, y, w, 3.4, c); for (const x of [w * 0.2, w * 0.66]) box(g, dark(c, 0.4), x, y, 1.2, 3.4); }
    for (const x of [w * 0.24, w * 0.76]) { rod(g, x - 1.7, 0, 3.4, h, c); box(g, dark(c, 0.4), x - 1.9, h * 0.5, 3.8, 1.2); if (!low) for (const y of [h * 0.36, h * 0.7]) { g.strokeStyle = '#2a2018'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x - 2.6, y - 1); g.lineTo(x + 2.6, y + 4); g.moveTo(x + 2.6, y - 1); g.lineTo(x - 2.6, y + 4); g.stroke(); } }
  },
  giboshi(g, w, h, c, a, low) {
    for (const x of [w * 0.24, w * 0.74]) { rod(g, x - 1.6, 0, 3.2, h, c); }
    if (!low) { bar(g, 0, h * 0.42, w, 3.2, c); for (const x of [w * 0.24, w * 0.74]) box(g, a, x - 2.2, h * 0.42 - 0.4, 4.4, 4); }
    bar(g, 0, h - 5, w, 2.6, c);
  },
  rope(g, w, h, c, a) { sag(g, w, 2.4, h * 0.13, 3, a, true); sag(g, w, h * 0.46, h * 0.12, 2.6, a, true); },
  velvet(g, w, h, c, a) { sag(g, w, 3, h * 0.24, 5, a, false); g.fillStyle = c; for (const x of [1.4, w - 1.4]) { g.beginPath(); g.arc(x, 3.4, 2.4, 0, Math.PI * 2); g.fill(); } }
};
const TOP = { baluster: [3.4, 4.6], post: [2.8, 3.8], bars: [1.9, 2.8], pipe: 2.3, bamboo: 2.6, giboshi: [2.8, 4.2] };   // 笠木：角材 [半分の幅, 厚み]・丸い管は半径

/** 手すり 1 区切り：A から B へ（床の点。高さが違えば、斜めに）。R：data/reliefDress.js の rail */
function railGL(P, A, B, R, H, K, low = false) {
  const kind = R.k, L = Math.hypot(B.x - A.x, B.y - A.y);
  const img = railSheet(`rail:${kind}:${R.c}:${R.a ?? ''}:${H}:${low ? 1 : 0}`, 64, H, (g, w, h) => RAIL_ART[kind](g, w, h, R.c, R.a ?? light(R.c, 0.3), low));
  const G = (p, h) => P.ground(p.x, p.y, p.h + h);
  const a0 = G(A, H), b0 = G(B, H);
  if (a0.z <= 1 || b0.z <= 1) return;
  const flip = a0.x > b0.x, a = flip ? B : A, b = flip ? A : B;
  const ns = Math.abs(B.y - A.y) > Math.abs(B.x - A.x);
  const c = tintA(K, ns ? 0.84 : 1);
  if (R.k !== 'rope' && R.k !== 'velvet') {   // 足もとの、細い影
    const sh = [0.04, 0, 0.08, 0.3 * K.alpha], z = [0.04, 0, 0.08, 0], o = ns ? [5, 0] : [0, 5];
    glQuad(null, G(a, 0.4), G(b, 0.4), P.ground(b.x + o[0], b.y + o[1], b.h + 0.4), P.ground(a.x + o[0], a.y + o[1], a.h + 0.4), 0, 0, 0, 0, [sh, sh, z, z]);
  }
  glQuad(img, G(a, H), G(b, H), G(b, 0), G(a, 0), 0, 0, img.width * Math.min(1, L / 64), img.height, c);
  const T = TOP[kind];
  if (R.neon && !low) { const g2 = glowArt(R.neon), q = 7; glQuad(g2, G(a, H + q), G(b, H + q), G(b, H - q), G(a, H - q), 24, 0, 40, 64, [K.tint[0], K.tint[1], K.tint[2], 0.6 * K.alpha], 'add'); }
  if (!T) return;
  const up = (p, h) => ({ x: p.x, y: p.y, h: p.h + h });
  if (Array.isArray(T)) { const k = low ? 0.8 : 1; beamGL(P, up(A, H + T[1] * k), up(B, H + T[1] * k), T[0] * k, T[1] * k, light(R.c, 0.12), {}, K); } else roundGL(P, up(A, H + T), up(B, H + T), T, R.neon ? light(R.a, 0.3) : light(R.c, 0.14), K);
  if (kind === 'baluster' && !low) beamGL(P, up(A, 4), up(B, 4), 3.2, 4, R.c, {}, K);
}

// ---------------- 親柱・角の飾り ----------------
const ballArt = (c, a) => art(`dressball:${c}:${a}`, 32, 32, (g) => { const r = g.createRadialGradient(12, 11, 1, 16, 16, 15); r.addColorStop(0, '#ffffff'); r.addColorStop(0.25, light(c, 0.35)); r.addColorStop(0.7, c); r.addColorStop(1, dark(c, 0.6)); g.fillStyle = r; g.beginPath(); g.arc(16, 16, 14.5, 0, Math.PI * 2); g.fill(); });
const heartArt = (a) => art(`dressheart:${a}`, 36, 36, (g) => { decoHeart(g, 18, 18, 14.5, dark(a, 0.5)); decoHeart(g, 18, 17, 12.5, a); g.fillStyle = 'rgba(255,248,252,0.85)'; g.beginPath(); g.ellipse(11.4, 11, 3, 2, -0.6, 0, Math.PI * 2); g.fill(); });
const potArt = (v) => art(`dresspot:${v}`, 48, 56, (g) => {
  const C = [['#ff8fc0', '#ffd2e6'], ['#ffffff', '#ffe08a'], ['#c89aff', '#ffe6ff']][v % 3];
  for (let k = 0; k < 26; k++) { g.fillStyle = ['#3f7a42', '#5a9a50', '#78b862'][k % 3]; g.beginPath(); g.ellipse(24 + (tileHash(k, v, 1) - 0.5) * 34, 24 + (tileHash(v, k, 2) - 0.5) * 22, 5.4, 3.2, k, 0, Math.PI * 2); g.fill(); }
  for (let k = 0; k < 9; k++) { const x = 24 + (tileHash(k, v, 3) - 0.5) * 30, y = 21 + (tileHash(v, k, 4) - 0.5) * 20; g.fillStyle = C[0]; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + Math.cos(q * 1.257) * 3, y + Math.sin(q * 1.257) * 3, 2.4, 0, Math.PI * 2); g.fill(); } g.fillStyle = C[1]; g.beginPath(); g.arc(x, y, 1.9, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#b0705c'; g.beginPath(); g.moveTo(10, 34); g.lineTo(38, 34); g.lineTo(34, 55); g.lineTo(14, 55); g.fill(); box(g, '#d8947c', 8, 32, 32, 5); fade(g, 14, 37, 22, 18, 'rgba(255,255,255,0.16)', 'rgba(20,0,20,0.4)');
});
/** 立て札のように、いつもこちらを向く絵（足もとの点 p・高さ h・大きさ w × q） */
function facingGL(P, p, img, w, q, K, m = 1, mode = 'normal') {
  const a = P.ground(p.x, p.y, p.h);
  if (a.z <= 1) return;
  const s = a.s;
  glQuad(img, { x: a.x - w * s / 2, y: a.y - q * s }, { x: a.x + w * s / 2, y: a.y - q * s }, { x: a.x + w * s / 2, y: a.y }, { x: a.x - w * s / 2, y: a.y }, 0, 0, img.width, img.height, tintA(K, m), mode);
}
/** 頭の飾り（台座の上の点 p） */
function topperGL(P, p, kind, c, a, lamp, K, k = 1) {
  if (!kind || kind === 'none' || kind === 'flat') return;
  if (kind === 'heart') { facingGL(P, p, heartArt(a ?? '#ff8cc8'), 13 * k, 13 * k, K); return; }
  if (kind === 'pot') { facingGL(P, p, potArt(Math.floor(tileHash(Math.round(p.x + p.h), 3, 9) * 3)), 21 * k, 25 * k, K); return; }
  if (kind === 'pyramid') { prismGL(P, p, { ...p, h: p.h + 4 * k }, 4.6 * k, 4.6 * k, c, {}, K); prismGL(P, { ...p, h: p.h + 4 * k }, { ...p, h: p.h + 9 * k }, 2.4 * k, 2.4 * k, light(c, 0.16), {}, K); return; }
  if (kind === 'lamp' || kind === 'lantern') {
    const rgb = lamp ?? '255,206,150', n = kind === 'lantern' ? 1.35 * k : k;
    prismGL(P, p, { ...p, h: p.h + 1.8 * n }, 3.8 * n, 3.8 * n, a ?? c, {}, K);
    prismGL(P, { ...p, h: p.h + 1.8 * n }, { ...p, h: p.h + 11 * n }, 3.1 * n, 3.1 * n, '#fff0d2', { ao: 0.96 }, { tint: [1, 1, 1], alpha: K.alpha });
    prismGL(P, { ...p, h: p.h + 11 * n }, { ...p, h: p.h + 13.4 * n }, 4.4 * n, 4.4 * n, dark(c, 0.2), {}, K);
    const q = P.ground(p.x, p.y, p.h + 6.4 * n), r = 30 * n * q.s;
    glQuad(glowArt(rgb), { x: q.x - r, y: q.y - r }, { x: q.x + r, y: q.y - r }, { x: q.x + r, y: q.y + r }, { x: q.x - r, y: q.y + r }, 0, 0, 64, 64, [1, 1, 1, 0.62 * K.alpha], 'add');
    return;
  }
  facingGL(P, p, ballArt(c, a), 10 * k, 10 * k, K);
}
/** 階段の手すりの、はしに立つ柱 */
function newelGL(P, p, R, H, K, lamp, big) {
  const c = R.p ?? R.c, w = R.k === 'pipe' || R.k === 'velvet' ? 2.2 : R.k === 'bars' ? 3 : 4.2;
  prismGL(P, p, { ...p, h: p.h + H + 5 }, w, w, c, {}, K);
  prismGL(P, { ...p, h: p.h + H + 5 }, { ...p, h: p.h + H + 7.4 }, w + 1.5, w + 1.5, light(c, 0.16), {}, K);
  if (big && w > 2.4) prismGL(P, p, { ...p, h: p.h + 5 }, w + 1.5, w + 1.5, dark(c, 0.14), {}, K);
  const kind = big && lamp && R.cap !== 'heart' && R.cap !== 'pot' ? 'lamp' : R.cap;
  topperGL(P, { ...p, h: p.h + H + 7.4 }, kind === 'lamp' && !big ? 'ball' : kind, c, R.a, lamp, K);
}

// ---------------- 高い所の箱 ----------------
/** 柱形 1 本（手前の面に付く。cx：まん中の x）。side：角のとき、横の面にも回りこむ（-1 西・1 東） */
function pierGL(P, cx, y1, h0, h1, D, id, K, side = 0, showSide = false, base = null) {
  const p = D.pier, w = p.w, o = p.out, H = Math.round(h1 - h0);
  const img = shaftArt({ over: [], ...p, id: `pier:${id}:${H}`, form: 'square', r: w, H }, 0);
  const T = { ao: 0.9, img, cap: false };
  if (side && showSide) prismGL(P, { x: cx + side * (w - o / 2), y: y1 + o - w, h: h0 }, { x: cx + side * (w - o / 2), y: y1 + o - w, h: h1 }, o / 2, w, WHITE, T, K);
  prismGL(P, { x: cx, y: y1 + o / 2, h: h0 }, { x: cx, y: y1 + o / 2, h: h1 }, w, o / 2, WHITE, T, K);
  if (base) prismGL(P, { x: cx, y: y1 + o / 2 + 1, h: h0 }, { x: cx, y: y1 + o / 2 + 1, h: h0 + 11 }, w + 2, o / 2 + 1, base, {}, K);
}

/** ふちの低い囲い 1 辺：A → B（マスのふちから少し内がわ） */
function rimGL(P, A, B, st, D, K, seed) {
  const r = D.rim, H = r.h;
  if (r.k === 'low') {
    const kind = D.rail?.k ?? 'post';
    railGL(P, A, B, { k: kind === 'rope' || kind === 'velvet' ? 'post' : kind, c: r.c, a: D.rail?.a }, H, K, true);
    return;
  }
  const at = (t, h = 0) => ({ x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t, h: A.h + h });
  const ew = Math.abs(B.x - A.x) > Math.abs(B.y - A.y);
  if (r.k === 'merlon') { for (const t of [0.22, 0.72]) { const p = at(t), a = ew ? 8 : 3.4, b = ew ? 3.4 : 8; prismGL(P, p, { ...p, h: p.h + H }, a, b, r.c, {}, K); prismGL(P, { ...p, h: p.h + H }, { ...p, h: p.h + H + 2 }, a + 1, b + 1, light(r.c, 0.22), {}, K); } return; }
  if (r.k === 'curb') { beamGL(P, at(0, H), at(1, H), 3, H, r.c, {}, K); return; }
  if (r.k === 'neon') {
    beamGL(P, at(0, H), at(1, H), 2.4, H, dark(r.c, 0.5), {}, K);
    roundGL(P, at(0, H + 2), at(1, H + 2), 1.8, light(r.c, 0.5), { tint: [1, 1, 1], alpha: K.alpha });
    const a = P.ground(...xyh(at(0, H + 11))), b = P.ground(...xyh(at(1, H + 11))), c = P.ground(...xyh(at(1, H - 9))), d = P.ground(...xyh(at(0, H - 9)));
    if (a.z > 1 && b.z > 1) glQuad(glowArt('255,90,190'), a, b, c, d, 26, 0, 38, 64, [1, 1, 1, 0.55 * K.alpha], 'add');
    return;
  }
  if (r.k === 'chain') {
    for (const t of [0.06, 0.94]) { const p = at(t); prismGL(P, p, { ...p, h: p.h + H }, 2, 2, r.c, {}, K); }
    const img = railSheet(`rimchain:${r.a}`, 64, 10, (g) => { for (let k = 0; k <= 13; k++) { const t = k / 13, x = t * 64, y = 2.4 + 20 * t * (1 - t); g.strokeStyle = dark(r.a, 0.6); g.lineWidth = 2.4; g.beginPath(); g.ellipse(x, y, k % 2 ? 2.8 : 1.4, 1.9, 0, 0, Math.PI * 2); g.stroke(); g.strokeStyle = r.a; g.lineWidth = 1.1; g.stroke(); } });
    const a = P.ground(...xyh(at(0.06, H))), b = P.ground(...xyh(at(0.94, H))), c = P.ground(...xyh(at(0.94, H - 10))), d = P.ground(...xyh(at(0.06, H - 10)));
    if (a.z > 1 && b.z > 1) glQuad(img, a, b, c, d, 0, 0, img.width, img.height, tintA(K));
    return;
  }
  if (r.k === 'tufts') {
    const v = Math.floor(tileHash(seed, 5, 41) * 3);
    const img = railSheet(`rimtuft:${r.c}:${r.a}:${r.mush ? 1 : 0}${r.reed ? 1 : 0}${r.bloom ? 1 : 0}:${v}`, 64, 20, (g) => {
      const n = r.reed ? 16 : 26;
      for (let k = 0; k < n; k++) { const x = tileHash(k, v, 42) * 62 + 1, h = (r.reed ? 9 : 5) + tileHash(v, k, 43) * (r.reed ? 10 : 8), b = (tileHash(k, v, 44) - 0.5) * 5; g.strokeStyle = [r.c, dark(r.c, 0.3), light(r.c, 0.28)][k % 3]; g.lineWidth = 1.7; g.beginPath(); g.moveTo(x, 20); g.quadraticCurveTo(x + b * 0.3, 20 - h * 0.6, x + b, 20 - h); g.stroke(); if (r.reed && k % 4 === 0) { g.fillStyle = '#8a5a38'; g.beginPath(); g.ellipse(x + b, 20 - h, 1.5, 3.4, 0, 0, Math.PI * 2); g.fill(); } }
      for (let k = 0; k < (r.bloom ? 5 : 2); k++) { const x = 5 + tileHash(k, v, 45) * 54, y = 6 + tileHash(v, k, 46) * 7; if (r.mush && k === 0) { box(g, '#f6e6d8', x - 1.5, y + 2, 3, 9); g.fillStyle = r.a; g.beginPath(); g.ellipse(x, y + 3, 5.4, 4.4, 0, Math.PI, 0); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 1.6, y + 0.8, 1, 0, Math.PI * 2); g.arc(x + 2, y + 1.4, 0.8, 0, Math.PI * 2); g.fill(); continue; } g.fillStyle = k % 3 === 2 ? '#fff6e0' : r.a; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + Math.cos(q * 1.257) * 2.3, y + Math.sin(q * 1.257) * 2.3, 1.8, 0, Math.PI * 2); g.fill(); } g.fillStyle = '#ffd86a'; g.beginPath(); g.arc(x, y, 1.3, 0, Math.PI * 2); g.fill(); }
    });
    const a = P.ground(...xyh(at(0, H + 4))), b = P.ground(...xyh(at(1, H + 4))), c = P.ground(...xyh(at(1, -1))), d = P.ground(...xyh(at(0, -1)));
    if (a.z > 1 && b.z > 1) glQuad(img, a, b, c, d, 0, 0, img.width, img.height, tintA(K, ew ? 1 : 0.86));
  }
}
const xyh = (p) => [p.x, p.y, p.h];

/**
 * 高い所の箱 1 マスの仕上げ（raisedGL のあとに）
 *   edge・base：raisedGL と同じ／open：{ n, s, w, e } そのがわに、段・梯子が付いている（囲いもくぼみも置かない）
 *   run：{ w, e } 手前の面が、左右のとなりのマスへ続くか／tx, ty：マスの番地／lv：高さ（段の数）
 */
export function dressBoxGL(P, x0, y0, T, H, st, D, { edge, base, open, run, tx, ty, lv, RH, alpha = 1, tint = [1, 1, 1] }) {
  if (!D) return;
  const x1 = x0 + T, y1 = y0 + T;
  const K = { alpha, tint };
  const lip = st.cope.grass ? 4 : st.cope.h - 1;
  const showW = P.tx < x0, showE = P.tx > x1;
  const tall = edge.s ? H - base.s : 0;
  if (edge.s && tall > RH * 0.8) {
    // ---- 足もとの出っ張り ----
    if (D.plinth) {
      const o = 3, h = Math.min(9, tall * 0.2), b = base.s, xa = edge.w ? x0 - o : x0, xb = edge.e ? x1 + o : x1;
      const G = (x, y, z) => P.ground(x, y, z);
      const c = shade(D.plinth, 1.08, K), f0 = shade(D.plinth, 0.82, K), f1 = shade(D.plinth, 0.5, K);
      if (!open.s && !open.face) { glQuad(null, G(xa, y1, b + h), G(xb, y1, b + h), G(xb, y1 + o, b + h), G(xa, y1 + o, b + h), 0, 0, 0, 0, c); glQuad(null, G(xa, y1 + o, b + h), G(xb, y1 + o, b + h), G(xb, y1 + o, b), G(xa, y1 + o, b), 0, 0, 0, 0, [f0, f0, f1, f1]); }
    }
    // ---- くぼみ ----
    const N = D.niche;
    const step = N?.step ?? 3;
    const slot = ((tx + 1) % step + step) % step === 0;
    if (N && slot && !open.s && !open.face && tall >= RH * 1.6) {
      const rows = tall > RH * 5 ? 2 : 1, room = (tall - lip - 12) / rows;
      const h = Math.min(room - 4, 58), w = Math.min(42, h * 0.95 + 6);
      if (h >= 26) for (let r = 0; r < rows; r++) {
        const kind = N.k[(Math.floor((tx + 1) / step) + ty + r) % N.k.length];
        const img = nicheArt(kind, w, h, { c: faceColor(st, D), a: N.a, glow: N.glow });
        if (!img) continue;
        const cx = (x0 + x1) / 2, b = base.s + 11 + r * room;
        glQuad(img, P.ground(cx - w / 2, y1 + 0.4, b + h), P.ground(cx + w / 2, y1 + 0.4, b + h), P.ground(cx + w / 2, y1 + 0.4, b), P.ground(cx - w / 2, y1 + 0.4, b), 0, 0, img.width, img.height, tintA(K));
      }
    }
    // ---- 柱形 ----
    if (D.pier && tall > RH * 1.4) {
      const p = D.pier, top = H - lip, b = base.s, o = p.out, pl = D.plinth;
      const mid = !edge.w && run.w && ((tx % p.every) + p.every) % p.every === 0;
      const cap = (cx) => prismGL(P, { x: cx, y: y1 + o / 2 - 2, h: H - lip - 3 }, { x: cx, y: y1 + o / 2 - 2, h: H + 1.6 }, p.w + 2, o / 2 + 4, light(st.cope.top, 0.04), {}, K);
      if (mid) { pierGL(P, x0, y1, b, top, D, st.id, K, 0, false, pl); cap(x0); }
      if (edge.w) { const cx = x0 - o + p.w; pierGL(P, cx, y1, b, top, D, st.id, K, -1, showW && base.w < H, pl); cap(cx); }
      if (edge.e) { const cx = x1 + o - p.w; pierGL(P, cx, y1, b, top, D, st.id, K, 1, showE && base.e < H, pl); cap(cx); }
    }
  }
  // ---- ふちの囲い ----
  const z = H + (st.cope.grass ? 0 : 0.6), i = 4.5;
  if (D.rim && lv >= D.rim.min) {
    const xa = edge.w ? x0 + i : x0, xb = edge.e ? x1 - i : x1, ya = edge.n ? y0 + i : y0, yb = edge.s ? y1 - i : y1;
    const seed = tx * 7 + ty * 13;
    const h = (e, b) => e && H - b >= RH * 1.6;   // 1 段だけ低い所には、囲いを付けない
    if (edge.n && !open.n) rimGL(P, { x: xa, y: y0 + i, h: z }, { x: xb, y: y0 + i, h: z }, st, D, K, seed);
    if (h(edge.w, base.w) && !open.w) rimGL(P, { x: x0 + i, y: ya, h: z }, { x: x0 + i, y: yb, h: z }, st, D, K, seed + 1);
    if (h(edge.e, base.e) && !open.e) rimGL(P, { x: x1 - i, y: ya, h: z }, { x: x1 - i, y: yb, h: z }, st, D, K, seed + 2);
    if (h(edge.s, base.s) && !open.s) rimGL(P, { x: xa, y: y1 - i, h: z }, { x: xb, y: y1 - i, h: z }, st, D, K, seed + 3);
  }
  // ---- 角の上の飾り ----
  if (D.corner && D.corner !== 'none' && lv >= 2) {
    const c = D.pier?.c ?? D.rail?.p ?? D.rail?.c ?? '#9a8ab4';
    const one = (cx, cy) => { prismGL(P, { x: cx, y: cy, h: z }, { x: cx, y: cy, h: z + 9 }, 5, 5, light(c, 0.12), {}, K); prismGL(P, { x: cx, y: cy, h: z + 9 }, { x: cx, y: cy, h: z + 11.4 }, 6.4, 6.4, light(c, 0.3), {}, K); topperGL(P, { x: cx, y: cy, h: z + 11.4 }, D.corner, c, D.rail?.a ?? D.pier?.a, D.lamp, K, 1.1); };
    if (edge.n && edge.w && !open.n && !open.w) one(x0 + 6, y0 + 6);
    if (edge.n && edge.e && !open.n && !open.e) one(x1 - 6, y0 + 6);
    if (edge.s && edge.w && !open.s && !open.w) one(x0 + 6, y1 - 6);
    if (edge.s && edge.e && !open.s && !open.e) one(x1 - 6, y1 - 6);
  }
}
const shade = (hex, k, K) => { const v = parseInt(hex.slice(1), 16); return [((v >> 16) / 255) * k * K.tint[0], (((v >> 8) & 255) / 255) * k * K.tint[1], ((v & 255) / 255) * k * K.tint[2], K.alpha]; };
const faceColor = (st, D) => { const f = st.face; return D.pier?.c ?? f?.base ?? f?.stones?.[0] ?? (typeof f?.stone?.[0] === 'string' ? f.stone[0] : null) ?? st.cope.front ?? '#6a5a86'; };

// ---------------- 階段の手すり ----------------
/**
 * 階段 1 マスの、片がわの手すり
 *   side：'l'（西・北）|'r'（東・南）／head・foot：この段が、続きのいちばん上・いちばん下／rise：続きぜんぶの高さ（段の数）
 */
export function stairRailGL(P, x0, y0, T, RH, sd, D, side, { head, foot, rise, alpha = 1, tint = [1, 1, 1] }) {
  const R = D?.rail;
  if (!R || rise < 2) return;
  const K = { alpha, tint }, H = R.h, hi = sd.top * RH, lo = sd.bot * RH, u = side === 'l' ? 5 : T - 5;
  const at = (d) => {
    const h = hi + (lo - hi) * (d / T);
    return sd.dy === 1 ? { x: x0 + u, y: y0 + d, h } : sd.dy === -1 ? { x: x0 + u, y: y0 + T - d, h } : sd.dx === 1 ? { x: x0 + d, y: y0 + u, h } : { x: x0 + T - d, y: y0 + u, h };
  };
  const a = at(head ? 5 : 0), b = at(foot ? T - 5 : T);
  const nA = () => { if (head) newelGL(P, { ...a, h: hi }, R, H, K, null, false); };
  const nB = () => { if (foot) newelGL(P, { ...b, h: lo }, R, H + 2, K, D.lamp, true); };
  // 奥のものから
  if (a.y < b.y || (a.y === b.y && Math.abs(a.x - P.tx) > Math.abs(b.x - P.tx))) { nA(); railGL(P, a, b, R, H, K); nB(); } else { nB(); railGL(P, a, b, R, H, K); nA(); }
}
export { railGL, topperGL, facingGL };
