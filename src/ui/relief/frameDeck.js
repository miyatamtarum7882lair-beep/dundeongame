// File: src/ui/relief/frameDeck.js
// 骨組みの台（2026-12-28）：櫓・物見・見張り台・足場。箱ではなく、柱と筋かいと床板だけで、向こうが透けて見える
//   場所と高さは dungeon/relief/structures.js の yagura（map.frames）。作りの表は data/reliefDress.js の FRAME_STYLES
//   台の下は歩けない（筋かいと荷物でふさがっている）。屋根は、上の子・主人公にかかる所だけ溶ける（glFx の行で）
import { art } from '../dungeonRealism.js';
import { glQuad } from '../glScene.js';
import { tileHash } from '../mapRealism.js';
import { prismGL, beamGL, roundGL } from './bars.js';
import { box, fade, bevel, smallHeart } from './paintKit.js';
import { glowArt } from './columnArt.js';
import { railGL, facingGL } from './dress.js';
import { mix } from './styles.js';

const light = (c, k) => mix(c, '#ffffff', k), dark = (c, k) => mix(c, '#0a0212', k);
const IN = 7;                    // 柱の、ふちからの内がわ
const SLAB = 9;                  // 床板と桁の厚み
export const EAVE = 104, RIDGE = 38, OVER = 15;   // 屋根：軒の高さ・棟までの高さ・軒の出

const deckArt = (F, v) => art(`frdeck:${F.deck}:${F.kind}:${v}`, 64, 64, (g) => {
  box(g, dark(F.deck, 0.6), 0, 0, 64, 64);
  const n = 5, h = 64 / n;
  for (let r = 0; r < n; r++) {
    const cut = 12 + Math.round(40 * tileHash(r, v, 71));
    for (const [a, b, q] of [[0, cut, 0], [cut, 64, 1]]) {
      box(g, mix(F.deck, tileHash(r, v + q, 72) > 0.5 ? '#ffffff' : '#1a0a10', 0.04 + 0.1 * tileHash(q, r + v, 73)), a + q, r * h + 0.6, b - a - q, h - 1.2);
      box(g, 'rgba(255,240,214,0.24)', a + q, r * h + 0.6, b - a - q, 1);
      for (let k = 0; k < 3; k++) box(g, 'rgba(30,10,4,0.16)', a + 2, r * h + 3 + tileHash(k + q * 3, r + v * 7, 74) * (h - 6), b - a - 4, 0.9);
    }
    for (const x of [cut - 3, cut + 2]) box(g, 'rgba(20,6,2,0.6)', x, r * h + h / 2 - 0.8, 1.6, 1.6);
  }
});
/** 丸太・角材・鉄の棒 1 本 */
const post = (P, F, x, y, h0, h1, w, K) => prismGL(P, { x, y, h: h0 }, { x, y, h: h1 }, w, w, F.c, { ao: 0.72 }, K);
const W_OF = { log: 6, timber: 5, iron: 3.4, steel: 3 };
const brace = (P, F, a, b, K) => (F.kind === 'steel' || F.kind === 'iron' ? roundGL(P, a, b, 1.7, F.d, K) : beamGL(P, a, b, 2, 4, F.d, {}, K));

/** 台の下の荷物 */
function cargo(P, F, cx, cy, seed, K) {
  const t = (k) => tileHash(seed, k, 76);
  if (F.under === 'crate') {
    const one = (x, y, h, s) => {
      const img = art('frcrate', 48, 48, (g) => { box(g, '#8f6640', 0, 0, 48, 48); for (let k = 0; k < 4; k++) { box(g, k % 2 ? '#a0744a' : '#94693f', 0, k * 12, 48, 11); box(g, 'rgba(30,10,4,0.5)', 0, k * 12 + 11, 48, 1.2); } g.strokeStyle = '#6a4526'; g.lineWidth = 7; g.strokeRect(3, 3, 42, 42); g.beginPath(); g.moveTo(5, 5); g.lineTo(43, 43); g.stroke(); bevel(g, 0, 0, 48, 48, 0.4, 0.5); });
      prismGL(P, { x, y, h }, { x, y, h: h + s * 2 }, s, s, [1, 1, 1, 1], { img, capK: 0 }, K);
      prismGL(P, { x, y, h: h + s * 2 - 0.6 }, { x, y, h: h + s * 2 }, s, s, '#b0855a', {}, K);
    };
    one(cx - 17, cy - 6, 0, 15); one(cx + 17, cy, 0, 13); if (t(1) > 0.4) one(cx - 6, cy - 5, 30, 10);
  } else if (F.under === 'barrel') {
    const one = (x, y, r, h) => { const ring = 8, img = art('frbarrel', 48, 48, (g) => { box(g, '#7a4e2c', 0, 0, 48, 48); for (let k = 0; k < 8; k++) box(g, k % 2 ? '#8c5c36' : '#6e4526', k * 6, 0, 5.4, 48); for (const y2 of [8, 36]) { box(g, '#3e3440', 0, y2, 48, 5); box(g, 'rgba(255,255,255,0.4)', 0, y2, 48, 1); } fade(g, 0, 0, 48, 48, 'rgba(255,240,220,0.1)', 'rgba(20,4,10,0.36)'); }); for (let k = 0; k < ring; k++) { const a = (k / ring) * Math.PI * 2, b = ((k + 1) / ring) * Math.PI * 2; if (Math.sin((a + b) / 2) < -0.2) continue; const l = 0.72 + 0.28 * Math.sin((a + b) / 2) - 0.2 * Math.cos((a + b) / 2); glQuad(img, P.ground(x + Math.cos(b) * r, y + Math.sin(b) * r, h), P.ground(x + Math.cos(a) * r, y + Math.sin(a) * r, h), P.ground(x + Math.cos(a) * r, y + Math.sin(a) * r, 0), P.ground(x + Math.cos(b) * r, y + Math.sin(b) * r, 0), k * 6, 0, k * 6 + 6, 48, [l * K.tint[0], l * K.tint[1], l * K.tint[2], K.alpha]); } prismGL(P, { x, y, h: h - 1 }, { x, y, h }, r * 0.74, r * 0.74, '#a87a4c', {}, K); };
    one(cx - 18, cy - 7, 13, 32); one(cx + 14, cy - 2, 14, 34);
  } else if (F.under === 'hay') {
    const img = art('frhay', 56, 40, (g) => { box(g, '#c9a24c', 0, 0, 56, 40); for (let k = 0; k < 90; k++) { g.strokeStyle = ['#e8c873', '#a07c30', '#d8b45c'][k % 3]; g.lineWidth = 1; const x = tileHash(k, 1, 77) * 56, y = tileHash(1, k, 78) * 40; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 7 * (tileHash(k, 2, 79) - 0.5) * 2, y + 3); g.stroke(); } for (const x of [14, 40]) box(g, '#8a5a34', x, 0, 2.4, 40); });
    prismGL(P, { x: cx - 10, y: cy - 6, h: 0 }, { x: cx - 10, y: cy - 6, h: 26 }, 22, 13, [1, 1, 1, 1], { img, capK: 1.05 }, K);
  } else if (F.under === 'buoy') {
    const img = art('frbuoy', 48, 48, (g) => { g.lineWidth = 12; g.strokeStyle = '#fff6f4'; g.beginPath(); g.arc(24, 24, 16, 0, Math.PI * 2); g.stroke(); g.strokeStyle = '#ff6f8a'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(24, 24, 16, k * Math.PI / 2 + 0.3, k * Math.PI / 2 + 1); g.stroke(); } g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 2; g.beginPath(); g.arc(24, 24, 19, 3.4, 4.8); g.stroke(); });
    facingGL(P, { x: cx - 14, y: cy, h: 0 }, img, 34, 34, K); facingGL(P, { x: cx + 18, y: cy + 3, h: 0 }, img, 28, 28, K);
  }
}

/**
 * 骨組みの台 1 マス。q：{ x0, x1, y0, y1 台ぜんぶの四すみ（ワールド − カメラ）, first 奥の行か, last 手前の行か, lead この行でさいしょに描く列か, open 梯子の付くがわ（n・s・w・e のどこか・その列か） }
 */
export function frameCellGL(P, x0, y0, T, H, F, q, { alpha = 1, tint = [1, 1, 1], seed = 0 } = {}) {
  const K = { alpha, tint }, x1 = x0 + T, y1 = y0 + T, w = W_OF[F.kind] ?? 5;
  const G = (x, y, h) => P.ground(x, y, h);
  const L = q.x0 + IN, R = q.x1 - IN, N = q.y0 + IN, S = q.y1 - IN, under = H - SLAB;
  const c = (hex, m = 1) => { const v = parseInt(hex.slice(1), 16); return [((v >> 16) / 255) * m * tint[0], (((v >> 8) & 255) / 255) * m * tint[1], ((v & 255) / 255) * m * tint[2], alpha]; };
  // 台の下の、地面の影
  glQuad(null, G(x0, y0, 0.5), G(x1, y0, 0.5), G(x1, y1, 0.5), G(x0, y1, 0.5), 0, 0, 0, 0, [0.03, 0, 0.07, 0.5 * alpha]);
  if (q.first && q.lead) {   // 奥の柱と、奥の筋かい
    post(P, F, L, N, 0, under, w, K); post(P, F, R, N, 0, under, w, K);
    brace(P, F, { x: L, y: N, h: 14 }, { x: R, y: N, h: under - 12 }, K); brace(P, F, { x: R, y: N, h: 14 }, { x: L, y: N, h: under - 12 }, K);
  }
  if (q.last && q.lead) {
    cargo(P, F, (q.x0 + q.x1) / 2, S - 24, seed, K);
    for (const x of P.tx < (L + R) / 2 ? [R, L] : [L, R]) {   // 横の筋かいと、手前の柱（遠い側から）
      brace(P, F, { x, y: N, h: 14 }, { x, y: S, h: under - 12 }, K); brace(P, F, { x, y: S, h: 14 }, { x, y: N, h: under - 12 }, K);
    }
    brace(P, F, { x: L, y: S, h: 12 }, { x: R, y: S, h: under - 14 }, K); brace(P, F, { x: R, y: S, h: 12 }, { x: L, y: S, h: under - 14 }, K);
    for (const h of [under * 0.5]) beamGL(P, { x: L, y: S, h }, { x: R, y: S, h }, 2.4, 5, F.d, {}, K);
    post(P, F, L, S, 0, under, w, K); post(P, F, R, S, 0, under, w, K);
    for (const x of [L, R]) prismGL(P, { x, y: S, h: 0 }, { x, y: S, h: 6 }, w + 2, w + 2, F.kind === 'iron' || F.kind === 'steel' ? '#6a6478' : '#8a8478', {}, K);   // 礎石
  }
  // 床板と、桁
  const img = deckArt(F, seed % 3), o = 4;
  const xa = q.first || q.last || true ? x0 : x0, we = x0 === q.x0, ee = x1 === q.x1;
  const X0 = we ? x0 - o : xa, X1 = ee ? x1 + o : x1, Y0 = q.first ? y0 - o : y0, Y1 = q.last ? y1 + o : y1;
  if (we && P.tx < X0) glQuad(null, G(X0, Y0, H), G(X0, Y1, H), G(X0, Y1, H - SLAB), G(X0, Y0, H - SLAB), 0, 0, 0, 0, c(F.deck, 0.56));
  if (ee && P.tx > X1) glQuad(null, G(X1, Y1, H), G(X1, Y0, H), G(X1, Y0, H - SLAB), G(X1, Y1, H - SLAB), 0, 0, 0, 0, c(F.deck, 0.5));
  glQuad(img, G(X0, Y0, H), G(X1, Y0, H), G(X1, Y1, H), G(X0, Y1, H), 0, 0, 64, 64, [tint[0] * 1.06, tint[1] * 1.06, tint[2] * 1.06, alpha]);
  if (q.last) {
    const a = c(F.deck, 0.92), b = c(F.deck, 0.5);
    glQuad(null, G(X0, Y1, H), G(X1, Y1, H), G(X1, Y1, H - SLAB), G(X0, Y1, H - SLAB), 0, 0, 0, 0, [a, a, b, b]);
    glQuad(null, G(X0, Y1, H), G(X1, Y1, H), G(X1, Y1, H - 1.4), G(X0, Y1, H - 1.4), 0, 0, 0, 0, c(light(F.deck, 0.4)));
    for (const x of [x0 + 12, x0 + 44]) glQuad(null, G(x, Y1 + 0.3, H - 3), G(x + 8, Y1 + 0.3, H - 3), G(x + 8, Y1 + 0.3, H - SLAB), G(x, Y1 + 0.3, H - SLAB), 0, 0, 0, 0, c(dark(F.deck, 0.5)));   // 桁の小口
  }
  // 手すり（梯子の付く所は、開けておく）
  const r = { k: F.kind === 'steel' || F.kind === 'iron' ? 'pipe' : 'post', c: F.kind === 'timber' || F.kind === 'log' ? F.d : F.c, a: F.kind === 'steel' ? F.d : null };
  const pt = (x, y) => ({ x, y, h: H });
  if (q.first && !q.open.n) railGL(P, pt(we ? L : x0, N - 2), pt(ee ? R : x1, N - 2), r, 22, K);
  if (we && !q.open.w) railGL(P, pt(L - 2, q.first ? N : y0), pt(L - 2, q.last ? S : y1), r, 22, K);
  if (ee && !q.open.e) railGL(P, pt(R + 2, q.first ? N : y0), pt(R + 2, q.last ? S : y1), r, 22, K);
  if (q.last && !q.open.s) railGL(P, pt(we ? L : x0, S + 3), pt(ee ? R : x1, S + 3), r, 13, K, true);
  // 奥の、屋根の柱
  if (F.roof !== 'none' && q.first && q.lead) for (const x of [L, R]) post(P, F, x, N, H, H + EAVE, w * 0.62, K);
}

const roofArt = (F, k) => art(`frroof:${F.roof}:${F.roofC}:${F.roofA}:${k}`, 96, 72, (g) => {
  box(g, F.roofC, 0, 0, 96, 72);
  if (F.roof === 'tile') {
    for (let r = 0; r < 8; r++) for (let q = 0; q < 12; q++) { const x = q * 8, y = r * 9; box(g, mix(F.roofC, F.roofA, 0.14 + 0.24 * tileHash(q, r + k * 9, 81)), x, y, 7.4, 8.6); g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(x + 1.2, y, 1.6, 8); box(g, 'rgba(10,2,20,0.5)', x, y + 7.6, 8, 1.4); box(g, 'rgba(10,2,20,0.42)', x + 6.8, y, 1.2, 9); }
    box(g, F.roofA, 0, 66, 96, 6); for (let q = 0; q < 12; q++) { g.fillStyle = '#ff9cc8'; smallHeart(g, q * 8 + 4, 69, 1.8); }
  } else if (F.roof === 'cone') {
    for (let k2 = 0; k2 < 260; k2++) { const x = tileHash(k2, k, 82) * 96, y = tileHash(k, k2, 83) * 72; g.strokeStyle = [light(F.roofC, 0.24), dark(F.roofC, 0.36), F.roofC][k2 % 3]; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (tileHash(k2, 4, 84) - 0.5) * 3, y + 9); g.stroke(); }
    for (const y of [22, 46]) { box(g, F.roofA, 0, y, 96, 2.4); box(g, 'rgba(10,2,20,0.3)', 0, y + 2.4, 96, 2.6); }
    for (let q = 0; q < 32; q++) { g.fillStyle = q % 2 ? light(F.roofC, 0.2) : dark(F.roofC, 0.2); g.fillRect(q * 3, 62, 2.6, 6 + 4 * tileHash(q, k, 85)); }
  } else {
    for (let q = 0; q < 6; q++) if (q % 2) box(g, F.roofA, q * 16, 0, 16, 72);
    for (let q = 0; q < 6; q++) { g.fillStyle = q % 2 ? F.roofA : F.roofC; g.beginPath(); g.arc(q * 16 + 8, 64, 8, 0, Math.PI); g.fill(); }
    fade(g, 0, 0, 96, 60, 'rgba(255,255,255,0.18)', 'rgba(30,6,40,0.14)');
  }
  fade(g, 0, 50, 96, 22, 'rgba(12,2,22,0)', 'rgba(12,2,22,0.3)');
});
const bellArt = () => art('frbell', 32, 40, (g) => { g.strokeStyle = '#3a2a1c'; g.lineWidth = 2; g.beginPath(); g.moveTo(16, 0); g.lineTo(16, 8); g.stroke(); const r = g.createLinearGradient(4, 0, 28, 0); r.addColorStop(0, '#a87a3a'); r.addColorStop(0.3, '#ffe09a'); r.addColorStop(1, '#5a3c18'); g.fillStyle = r; g.beginPath(); g.moveTo(7, 34); g.quadraticCurveTo(7, 8, 16, 7); g.quadraticCurveTo(25, 8, 25, 34); g.lineTo(28, 38); g.lineTo(4, 38); g.fill(); g.fillStyle = '#ff7ab0'; smallHeart(g, 16, 22, 4); });
const flagArt = (a) => art(`frflag:${a}`, 60, 44, (g) => { box(g, '#e8dccc', 2, 0, 3, 44); g.fillStyle = a; g.beginPath(); g.moveTo(5, 2); g.quadraticCurveTo(24, 10, 56, 5); g.lineTo(46, 15); g.lineTo(56, 26); g.quadraticCurveTo(24, 31, 5, 24); g.fill(); g.fillStyle = '#ffffff'; smallHeart(g, 22, 15, 6); });

/** 屋根と、手前の柱・吊るすもの（上に立つ子のあとに描く） */
export function frameRoofGL(P, q, T, H, F, { alpha = 1, tint = [1, 1, 1], time = 0 } = {}) {
  const K = { alpha, tint }, L = q.x0 + IN, R = q.x1 - IN, N = q.y0 + IN, S = q.y1 - IN, w = (W_OF[F.kind] ?? 5) * 0.62;
  const G = (x, y, h) => P.ground(x, y, h);
  const cx = (L + R) / 2, cy = (N + S) / 2, E = H + EAVE;
  const swing = Math.sin(time * 1.3 + q.x0) * 1.5;
  if (F.roof === 'none') {
    if (F.hang === 'lamp') { const x = P.tx < cx ? R : L; prismGL(P, { x, y: N, h: H }, { x, y: N, h: H + 62 }, 1.8, 1.8, F.c, {}, K); lampAt(P, { x, y: N, h: H + 56 }, F.glow, K); }
    return;
  }
  for (const x of [L, R]) post(P, F, x, S, H, E, w, K);
  const X0 = q.x0 - OVER, X1 = q.x1 + OVER, Y0 = q.y0 - OVER, Y1 = q.y1 + OVER, top = E + RIDGE;
  const ridge = Math.max(0, (X1 - X0 - (Y1 - Y0)) / 2) + (F.roof === 'cone' ? 0 : 12);   // 棟の長さの半分（茅葺きは、とがった屋根）
  const a = { x: cx - ridge, y: cy }, b = { x: cx + ridge, y: cy };
  const img = roofArt(F, 0);
  const face = (p0, p1, p2, p3, m) => { const v = [p0, p1, p2, p3]; if (v.some((p) => p.z <= 1)) return; if ((p2.x - p3.x) * (p0.y - p3.y) - (p2.y - p3.y) * (p0.x - p3.x) > 0 && (p2.x - p3.x) * (p1.y - p3.y) - (p2.y - p3.y) * (p1.x - p3.x) > 0) return; const cc = [m * tint[0], m * tint[1], m * tint[2], alpha]; glQuad(img, p0, p1, p2, p3, 0, 0, 96, 72, cc); };
  face(G(b.x, b.y, top), G(a.x, a.y, top), G(X0, Y0, E), G(X1, Y0, E), 0.7);           // 北
  face(G(a.x, a.y, top), G(a.x, a.y, top), G(X0, Y1, E), G(X0, Y0, E), 0.82);          // 西
  face(G(b.x, b.y, top), G(b.x, b.y, top), G(X1, Y0, E), G(X1, Y1, E), 0.72);          // 東
  face(G(a.x, a.y, top), G(b.x, b.y, top), G(X1, Y1, E), G(X0, Y1, E), 1);             // 南
  beamGL(P, { ...a, h: top + 3 }, { ...b, h: top + 3 }, 3.4, 5, F.roof === 'canvas' ? F.c : dark(F.roofA, 0.1), {}, K);
  if (F.hang === 'flag') waveFlag(P, { x: cx, y: cy, h: top + 2 }, flagArt(F.roofA === '#8a6c34' ? '#ff7ab0' : F.roofA), 34, 25, K, time, q.x0);
  else if (F.hang === 'bell') facingGL(P, { x: cx + swing * 0.6, y: S - 6, h: E - 28 }, bellArt(), 19, 24, K);
  else if (F.hang === 'lamp') lampAt(P, { x: cx + swing, y: S + 2, h: E - 6 }, F.glow, K);
  else if (F.hang === 'heart') { const q2 = G(cx, S + 8, E + 12), r = 17 * q2.s, im = art('frheart', 48, 48, (g) => { g.lineWidth = 5; g.strokeStyle = '#ff5fb8'; const p = () => { g.beginPath(); g.moveTo(24, 42); g.bezierCurveTo(-4, 22, 8, 2, 24, 15); g.bezierCurveTo(40, 2, 52, 22, 24, 42); }; p(); g.stroke(); g.lineWidth = 1.8; g.strokeStyle = '#fff0fa'; p(); g.stroke(); }); glQuad(im, { x: q2.x - r, y: q2.y - r }, { x: q2.x + r, y: q2.y - r }, { x: q2.x + r, y: q2.y + r }, { x: q2.x - r, y: q2.y + r }, 0, 0, 48, 48, [1, 1, 1, alpha]); const r2 = r * 2.2; glQuad(glowArt(F.glow), { x: q2.x - r2, y: q2.y - r2 }, { x: q2.x + r2, y: q2.y - r2 }, { x: q2.x + r2, y: q2.y + r2 }, { x: q2.x - r2, y: q2.y + r2 }, 0, 0, 64, 64, [1, 1, 1, 0.4 * alpha], 'add'); }
}
/** 風にはためく旗（2026-12-31：前は止まっていた）：竿から先へいくほど、大きく波うつ */
function waveFlag(P, p, img, w, h, K, time, seed) {
  const a = P.ground(p.x, p.y, p.h);
  if (a.z <= 1) return;
  const s = a.s, N = 5, X = a.x - w * s / 2, up = (u) => Math.sin(time * 2.1 - u * 4.6 + seed) * 3.6 * u * s, c = [K.tint[0], K.tint[1], K.tint[2], K.alpha];
  for (let k = 0; k < N; k++) {
    const u0 = k / N, u1 = (k + 1) / N, y0 = up(u0), y1 = up(u1), x0 = X + w * s * u0, x1 = X + w * s * u1;
    if (!k) { glQuad(img, { x: x0, y: a.y - h * s }, { x: x1, y: a.y - h * s }, { x: x1, y: a.y }, { x: x0, y: a.y }, 0, 0, img.width / N, img.height, c); continue; }
    glQuad(img, { x: x0, y: a.y - h * s + y0 }, { x: x1, y: a.y - h * s + y1 }, { x: x1, y: a.y + y1 }, { x: x0, y: a.y + y0 }, img.width * u0, 0, img.width * u1, img.height, c);
  }
}
function lampAt(P, p, rgb, K) {
  prismGL(P, { ...p, h: p.h - 13 }, { ...p, h: p.h - 2 }, 3.6, 3.6, '#fff0d2', { ao: 0.95 }, { tint: [1, 1, 1], alpha: K.alpha });
  prismGL(P, { ...p, h: p.h - 2 }, { ...p, h: p.h }, 4.8, 4.8, '#3a2c34', {}, K);
  const q = P.ground(p.x, p.y, p.h - 7), r = 40 * q.s;
  glQuad(glowArt(rgb ?? '255,206,150'), { x: q.x - r, y: q.y - r }, { x: q.x + r, y: q.y - r }, { x: q.x + r, y: q.y + r }, { x: q.x - r, y: q.y + r }, 0, 0, 64, 64, [1, 1, 1, 0.6 * K.alpha], 'add');
}
