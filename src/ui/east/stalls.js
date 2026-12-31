// File: src/ui/east/stalls.js
// 縁日の屋台・提灯の列と、手水鉢（2026-12-31。GPU の面。縁日の参道・竹林の小道）
//   屋台：紅白などの布の屋根・店の名の入ったのれん・品の並ぶ台・奥の棚。参道の屋台は参道を向き、広場の屋台は南を向く
//     1 マス（1 行）ずつ描く。奥行き 2 マスの屋台は、参道の側のマスが 2 マスぶんを描く
//   提灯の列：参道の両わき、屋台の屋根の上に渡した綱（歩く床には、何も立てない）
import { DECO } from '../../dungeon/tiles.js';
import { artCache, heart } from '../drawKit.js';
import { hash } from '../cellHash.js';
import { glFx, glQuad, glSceneActive } from '../glScene.js';
import { lineGL } from '../boxGL.js';
import { boxArt, latheGL, underShade, withK } from '../relief/shapes.js';
import { domainCovers } from '../domain/cover.js';
import { lantern } from './strings.js';
import { seenK, woodsPlan } from './woods.js';

/** 置き物の表（ui/district3d.js の FURN に足す） */
export const FAIR_FURN = { [DECO.YATAI]: { h: 1.9, face: '#c8443c' }, [DECO.TSUKUBAI]: { h: 0.5, face: '#7f7d76' } };
const art = artCache(2), TAU = Math.PI * 2;
const box = (g, c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
const vfade = (g, x, y, w, h, a, b) => { const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(x, y, w, h); };
const dot = (g, c, x, y, r, ry = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, TAU); g.fill(); };

/** 屋台ごとの色と字：布 2 色・のれんの地と字 */
const KIND = {
  mask: { cloth: ['#d8404a', '#fff2e6'], cloak: '#b32434', ink: '#fff4e4', name: 'お面' },
  apple: { cloth: ['#e2574c', '#ffe9c4'], cloak: '#c23a34', ink: '#fff0c8', name: 'りんご飴' },
  fish: { cloth: ['#3f8ac4', '#f2faff'], cloak: '#2a6aa6', ink: '#ffffff', name: '金魚' },
  cotton: { cloth: ['#f08ab8', '#fff4fa'], cloak: '#d8649a', ink: '#fffafc', name: 'わたあめ' },
  ice: { cloth: ['#5ac0c8', '#fffdf4'], cloak: '#2f96a6', ink: '#ffffff', name: 'かき氷' },
  yaki: { cloth: ['#d8743a', '#fff0d8'], cloak: '#b4522a', ink: '#fff2d8', name: 'たこ焼き' },
  toy: { cloth: ['#8a68c0', '#fff2fa'], cloak: '#6a4aa4', ink: '#fff6ff', name: 'くじ' },
  yoyo: { cloth: ['#4aa87a', '#fbfff0'], cloak: '#2f8460', ink: '#fbfff4', name: 'ヨーヨー' }
};
const kindOf = (k) => KIND[k] ?? KIND.mask;

/** 布の屋根（64×64。上が奥）：しま・縫い目・たるみの影 */
const cloth = (k) => art(`fairCloth:${k}`, 64, 64, (g) => {
  const [a, b] = kindOf(k).cloth;
  for (let i = 0; i < 4; i++) { box(g, i % 2 ? b : a, i * 16, 0, 16, 64); box(g, 'rgba(60,20,30,0.16)', i * 16, 0, 1, 64); }
  vfade(g, 0, 0, 64, 24, 'rgba(40,10,30,0.34)', 'rgba(40,10,30,0)'); vfade(g, 0, 40, 64, 24, 'rgba(255,240,200,0)', 'rgba(255,236,190,0.34)');
  for (let i = 0; i < 4; i++) { const q = g.createLinearGradient(i * 16, 0, i * 16 + 16, 0); q.addColorStop(0, 'rgba(40,10,30,0.16)'); q.addColorStop(0.5, 'rgba(255,255,255,0.12)'); q.addColorStop(1, 'rgba(40,10,30,0.16)'); g.fillStyle = q; g.fillRect(i * 16, 0, 16, 64); }
});
/** のれん（64×26）：ch：そのマスの字（無ければ、ハート） */
const noren = (k, ch) => art(`fairNoren:${k}:${ch}`, 64, 28, (g) => {
  const K = kindOf(k);
  g.fillStyle = K.cloak; g.beginPath(); g.moveTo(0, 0); g.lineTo(64, 0); g.lineTo(64, 22); for (let i = 3; i >= 0; i--) { g.quadraticCurveTo(i * 16 + 12, 30, i * 16, 22); } g.closePath(); g.fill();
  vfade(g, 0, 0, 64, 8, 'rgba(30,6,20,0.45)', 'rgba(30,6,20,0)'); for (const x of [16, 32, 48]) box(g, 'rgba(30,6,20,0.28)', x - 0.6, 10, 1.2, 14);
  box(g, K.ink, 0, 2, 64, 1.4);
  g.fillStyle = K.ink; if (ch) { g.font = 'bold 19px "Hiragino Maru Gothic ProN","Yu Gothic UI","Yu Gothic","Meiryo",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 32, 14.5); } else heart(g, 32, 13, 7);
});
/** 台の前だれ（64×46） */
const skirt = (k) => art(`fairSkirt:${k}`, 64, 46, (g) => { const [a, b] = kindOf(k).cloth; box(g, b, 0, 0, 64, 46); for (let i = 0; i < 4; i++) box(g, a, i * 16, 0, 8, 46); vfade(g, 0, 0, 64, 12, 'rgba(40,10,20,0.34)', 'rgba(40,10,20,0)'); vfade(g, 0, 30, 64, 16, 'rgba(40,10,20,0)', 'rgba(40,10,20,0.5)'); box(g, '#8a5a36', 0, 0, 64, 5); box(g, 'rgba(255,230,180,0.5)', 0, 0, 64, 1.4); });

/** 品：台の上に並ぶ物（64×30。下のはしが台） */
const goods = (k, v) => art(`fairGoods:${k}:${v}`, 64, 32, (g) => {
  const n = 5;
  for (let i = 0; i < n; i++) {
    const x = 7 + i * 12.6, h = hash(i, v, 1321);
    if (k === 'apple') { box(g, '#e8d2a4', x - 0.8, 3, 1.6, 16); dot(g, '#8a1420', x, 21, 6.4); dot(g, '#e02c3a', x - 0.6, 20, 5.4); dot(g, 'rgba(255,240,240,0.85)', x - 2.4, 17.6, 1.5); }
    else if (k === 'cotton') { box(g, '#efe0c0', x - 0.8, 16, 1.6, 14); const c = ['#ffc4e0', '#fff4fa', '#c8e4ff'][Math.floor(h * 3)]; for (const [dx, dy, r] of [[0, 0, 7], [-4, 3, 5], [4, 3, 5], [0, -4, 5]]) dot(g, c, x + dx, 11 + dy, r); dot(g, 'rgba(255,255,255,0.7)', x - 2, 7, 2.4); }
    else if (k === 'fish') { if (i % 2) continue; box(g, 'rgba(190,232,255,0.55)', x - 8, 12, 22, 18); box(g, 'rgba(255,255,255,0.7)', x - 8, 12, 22, 1.6); for (let q = 0; q < 3; q++) { const a = x - 4 + q * 6, b = 18 + (q % 2) * 6; dot(g, q === 1 ? '#fff0e6' : '#ff5a3c', a, b, 2.6, 1.7); g.fillStyle = q === 1 ? '#ffb49a' : '#ff7a50'; g.beginPath(); g.moveTo(a + 2, b); g.lineTo(a + 5, b - 2); g.lineTo(a + 5, b + 2); g.fill(); } }
    else if (k === 'ice') { g.fillStyle = 'rgba(214,240,255,0.95)'; g.beginPath(); g.moveTo(x - 5, 19); g.lineTo(x + 5, 19); g.lineTo(x + 3, 30); g.lineTo(x - 3, 30); g.fill(); dot(g, '#f8fdff', x, 16, 6.6, 6); g.fillStyle = ['#ff6a8a', '#7ae08a', '#ffd84a', '#6ac0ff', '#d88aff'][i]; g.beginPath(); g.ellipse(x, 13, 5, 4, 0, Math.PI, 0); g.lineTo(x + 3, 17); g.lineTo(x, 14.6); g.lineTo(x - 3, 17.4); g.fill(); }
    else if (k === 'yaki') { if (i > 2) continue; const a = x + i * 8; box(g, '#c99a5e', a - 8, 24, 22, 6); for (let q = 0; q < 3; q++) { dot(g, '#8a4a20', a - 3.4 + q * 6, 21, 3.7); dot(g, '#c97a3a', a - 4 + q * 6, 20, 2.7); box(g, '#5a2a14', a - 6 + q * 6, 18.6, 5, 1.2); box(g, '#5fa04a', a - 4 + q * 6, 17.6, 1.6, 1.2); } }
    else if (k === 'yoyo') { const c = ['#ff6a9a', '#5ab4ff', '#ffd24a', '#7ad08a', '#c48aff'][Math.floor(h * 5)]; dot(g, 'rgba(20,40,60,0.3)', x + 1, 22, 6.6); dot(g, c, x, 21, 6.4); box(g, 'rgba(255,255,255,0.8)', x - 5.4, 19, 10.8, 1.5); box(g, 'rgba(255,255,255,0.6)', x - 5, 23, 10, 1.1); dot(g, 'rgba(255,255,255,0.8)', x - 2.2, 17, 1.6); }
    else if (k === 'toy') { const c = ['#ffb84a', '#ff7aa8', '#7ab8ff', '#a8e07a', '#d8a0ff'][i]; box(g, 'rgba(30,10,30,0.3)', x - 4, 15, 11, 15); box(g, c, x - 5, 14, 10, 16); box(g, 'rgba(255,255,255,0.65)', x - 5, 14, 10, 2); g.fillStyle = '#fffaf0'; heart(g, x, 22, 3.4); }
    else { dot(g, '#fff8f0', x, 19, 6, 7); g.fillStyle = '#fff8f0'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 2, 13.6); g.lineTo(x + s * 6.4, 6.6); g.lineTo(x + s * 6, 16); g.fill(); } g.fillStyle = '#e0404a'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 3.6, 12.4); g.lineTo(x + s * 5.6, 9); g.lineTo(x + s * 5.2, 14); g.fill(); box(g, '#3a2024', x + s * 2.6 - 1.2, 18, 2.4, 1.3); } dot(g, '#e0404a', x, 23, 1.2); }
  }
});
/** 奥の棚（64×64）：灯りを受けた、色とりどりの品 */
const shelf = (k, v) => art(`fairShelf:${k}:${v}`, 64, 64, (g) => {
  vfade(g, 0, 0, 64, 64, '#c9814a', '#6a3428');
  const q = g.createRadialGradient(32, 8, 2, 32, 12, 46); q.addColorStop(0, 'rgba(255,240,180,0.85)'); q.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64);
  for (const y of [21, 42, 62]) { box(g, 'rgba(40,14,10,0.42)', 0, y + 2, 64, 4); box(g, '#a0683c', 0, y - 1, 64, 3.4); box(g, 'rgba(255,232,180,0.6)', 0, y - 1, 64, 1); }
  for (let r = 0; r < 3; r++) for (let i = 0; i < 6; i++) { const x = 6 + i * 10.4, y = 12 + r * 21, c = ['#ff7a9a', '#ffd05a', '#7ac8ff', '#a8e08a', '#fff4e6', '#d8a0f0'][Math.floor(hash(i + v * 7, r, 1322) * 6)]; if (k === 'mask' || k === 'toy') { dot(g, c, x, y, 4.4, 5); box(g, '#4a2430', x - 2.4, y - 1, 1.6, 1.4); box(g, '#4a2430', x + 0.8, y - 1, 1.6, 1.4); box(g, '#d8505a', x - 1, y + 2, 2, 1); } else { box(g, c, x - 3.6, y - 4, 7.2, 11); box(g, 'rgba(255,255,255,0.6)', x - 3.6, y - 4, 2, 11); box(g, 'rgba(60,20,30,0.4)', x - 3.6, y - 5, 7.2, 1.6); } }
});

const ROOF_B = 148, ROOF_F = 118, OUT = 16;   // 屋根の奥と軒の高さ・軒の出
/** 屋台の 1 マス。描いたら true */
function stallGL(P, x0, y0, T, { map, x, y }, K) {
  const s = woodsPlan(map).stallAt(x, y);
  if (!s) return true;
  const G = (a, b, h) => P.ground(a, b, h), S = kindOf(s.kind), chars = [...S.name], lit = withK([1, 1, 1, 1], K), dim = withK([0.72, 0.68, 0.74, 1], K);
  const Q = (im, a, b, c, d, col, u0 = 0, u1 = 1) => glQuad(im, a, b, c, d, im ? im.width * u0 : 0, 0, im ? im.width * u1 : 0, im ? im.height : 0, col);
  if (s.face === 's') {   // 南を向く（奥行き 1 マス）
    const n = x - s.x, L = n === 0, Rr = n === s.w - 1, X0 = x0 + (L ? 3 : 0), X1 = x0 + T - (Rr ? 3 : 0), yb = y0 + 8, yf = y0 + T - 8;
    underShade(P, X0, y0 + 6, X1, y0 + T, 0.5, K);
    Q(shelf(s.kind, x & 1), ...P.front(X0, X1, yb, 116, 40), withK([1, 1, 1, 1], K));
    boxArt(P, X0, yf - 22, X1, yf, 0, 46, { top: [0.72, 0.48, 0.3], front: skirt(s.kind), side: [0.6, 0.3, 0.26], ks: 0.9 }, K);
    Q(goods(s.kind, x & 1), ...P.front(X0, X1, yf - 6, 78, 46), lit);
    const post = `rgba(120,74,44,${K.alpha})`; if (L) lineGL(G(X0 + 2, yf, 0), G(X0 + 2, yf, ROOF_F), 4 * G(X0, yf, 60).s, post, { tint: K.tint }); if (Rr) lineGL(G(X1 - 2, yf, 0), G(X1 - 2, yf, ROOF_F), 4 * G(X1, yf, 60).s, post, { tint: K.tint });
    const l = L ? X0 - 8 : X0, r = Rr ? X1 + 8 : X1, ye = yf + OUT;
    for (const [wx, on] of [[l, L && P.tx < l], [r, Rr && P.tx > r]]) if (on) Q(null, G(wx, yb - 4, ROOF_B), G(wx, ye, ROOF_F), G(wx, ye, ROOF_F - 6), G(wx, yb - 4, ROOF_F - 6), withK([0.5, 0.2, 0.2, 1], K));
    Q(cloth(s.kind), G(l, yb - 4, ROOF_B), G(r, yb - 4, ROOF_B), G(r, ye, ROOF_F), G(l, ye, ROOF_F), lit);
    const ch = chars.length <= s.w ? chars[n - Math.floor((s.w - chars.length) / 2)] ?? '' : chars.length === 4 ? [chars[0] + chars[1], '', chars[2] + chars[3]][n] ?? '' : chars[n] ?? '';
    Q(noren(s.kind, ch), ...P.front(l, r, ye, ROOF_F, ROOF_F - 26), lit);
    return true;
  }
  // 参道を向く（奥行き 2 マス）：参道の側のマスが、2 マスぶんを描く
  const dir = s.face === 'e' ? 1 : -1, frontX = dir > 0 ? s.x + 1 : s.x;
  if (x !== frontX) return true;
  const n = y - s.y, N = n === 0, E = n === s.h - 1, Y0 = y0 + (N ? 4 : 0), Y1 = y0 + T - (E ? 4 : 0);
  const X = (u) => (dir > 0 ? x0 + T - u : x0 + u);   // u：参道のふちから、奥へ
  const u0 = 4, back = T * 2 - 8, sees = dir > 0 ? P.tx > X(u0) : P.tx < X(u0), wall = (im, u, ya, yb, hi, lo, c) => { const p = [G(X(u), ya, hi), G(X(u), yb, hi), G(X(u), yb, lo), G(X(u), ya, lo)]; if (dir > 0) glQuad(im, p[1], p[0], p[3], p[2], 0, 0, im?.width ?? 0, im?.height ?? 0, c); else glQuad(im, p[0], p[1], p[2], p[3], 0, 0, im?.width ?? 0, im?.height ?? 0, c); };
  const lr = (a, b) => [Math.min(X(a), X(b)), Math.max(X(a), X(b))];
  { const [a, b] = lr(0, T * 2); underShade(P, a, Y0, b, Y1, 0.52, K); }
  if (sees) wall(shelf(s.kind, y & 1), back, Y0, Y1, 116, 34, withK([0.96, 0.94, 0.96, 1], K));
  { const [a, b] = lr(u0, u0 + 26); boxArt(P, a, Y0, b, Y1, 0, 46, { top: [0.72, 0.48, 0.3], front: E ? skirt(s.kind) : null, side: skirt(s.kind), ks: 0.94 }, K); }
  if (sees) wall(goods(s.kind, y & 1), u0 + 9, Y0, Y1, 78, 46, lit);
  if (E) {   // 南のはし：奥の棚の側板と、布の袖
    const [a, b] = lr(u0 + 26, back), [p, q, r, d] = P.front(a, b, Y1, 104, 0); Q(cloth(s.kind), p, q, r, d, withK([0.74, 0.62, 0.7, 1], K));
    const [e, f] = lr(u0 + 26, back), z = P.front(e, f, Y1, 104, 96); Q(null, ...z, withK([0.5, 0.3, 0.2, 1], K));
  }
  const post = `rgba(120,74,44,${K.alpha})`;
  for (const [yy, on] of [[Y0 + 2, N], [Y1 - 2, E]]) if (on) lineGL(G(X(u0 + 2), yy, 0), G(X(u0 + 2), yy, ROOF_F), 4 * G(X(u0), yy, 60).s, post, { tint: K.tint });
  // 布の屋根：奥が高く、参道の側へ下りる
  const ya = Y0 - (N ? 8 : 0), yb = Y1 + (E ? 8 : 0), im = cloth(s.kind), A = G(X(back + 6), ya, ROOF_B), B = G(X(back + 6), yb, ROOF_B), C = G(X(u0 - OUT), yb, ROOF_F), D = G(X(u0 - OUT), ya, ROOF_F);
  glQuad(im, A, B, C, D, 0, 0, im.width, im.height, lit);
  if (E) Q(null, ...(dir > 0 ? [G(X(back + 6), yb, ROOF_B), G(X(u0 - OUT), yb, ROOF_F), G(X(u0 - OUT), yb, ROOF_F - 7), G(X(back + 6), yb, ROOF_F - 7)] : [G(X(u0 - OUT), yb, ROOF_F), G(X(back + 6), yb, ROOF_B), G(X(back + 6), yb, ROOF_F - 7), G(X(u0 - OUT), yb, ROOF_F - 7)]), withK([...cssOf(S.cloak), 1], K));   // 妻の三角
  if (dir > 0 ? P.tx > X(u0 - OUT) : P.tx < X(u0 - OUT)) { const k = dir > 0 ? s.h - 1 - n : n, ch = chars.length <= s.h ? chars[k - Math.floor((s.h - chars.length) / 2)] ?? '' : s.h === 2 ? chars.slice(k * 2, k * 2 + 2).join('') : [chars[0] + chars[1], '', chars[2] + (chars[3] ?? '')][k] ?? ''; wall(noren(s.kind, ch), u0 - OUT, ya, yb, ROOF_F, ROOF_F - 26, lit); }
  return true;
}
const cssOf = (c) => [parseInt(c.slice(1, 3), 16) / 255, parseInt(c.slice(3, 5), 16) / 255, parseInt(c.slice(5, 7), 16) / 255].map((v) => v * 0.8);

/** 竹の柵（64×60）：割り竹の縦と横・黒い縄・足もとの熊笹 */
const fenceArt = (v) => art(`fairFence:${v}`, 64, 60, (g) => {
  for (const y of [12, 27, 42]) { box(g, 'rgba(10,20,12,0.5)', 0, y + 5, 64, 2); const q = g.createLinearGradient(0, y, 0, y + 5); q.addColorStop(0, '#dfe39a'); q.addColorStop(1, '#7e8a42'); g.fillStyle = q; g.fillRect(0, y, 64, 5); }
  for (const x of [5, 21, 37, 53]) { const q = g.createLinearGradient(x, 0, x + 6, 0); q.addColorStop(0, '#61732f'); q.addColorStop(0.4, '#c3d480'); q.addColorStop(1, '#54662a'); g.fillStyle = q; g.fillRect(x, 2, 6, 58); dot(g, '#e6eeb4', x + 3, 2.4, 3, 1.4); for (const y of [11, 26, 41]) { box(g, '#231c14', x - 0.6, y, 7.2, 2.2); box(g, '#231c14', x + 2, y - 1, 2.2, 8); } }
  for (let k = 0; k < 15; k++) { const x = hash(k, v, 1351) * 64, l = 12 + 9 * hash(k, v, 1352), a = -Math.PI * (0.15 + 0.7 * hash(v, k, 1353)); for (const [c, w] of [[k % 2 ? '#a9c78a' : '#6f9a62', 3.6], [k % 2 ? '#3f7a44' : '#2f6440', 2.5]]) { const X = x + Math.cos(a) * l, Y = 60 + Math.sin(a) * l, nx = -Math.sin(a) * w, ny = Math.cos(a) * w; g.fillStyle = c; g.beginPath(); g.moveTo(x, 60); g.quadraticCurveTo(x + Math.cos(a) * l * 0.4 + nx, 60 + Math.sin(a) * l * 0.4 + ny, X, Y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.4 - nx, 60 + Math.sin(a) * l * 0.4 - ny, x, 60); g.fill(); } }
});
function fenceGL(P, x0, y0, T, { map, x, y }, K) {
  const same = (dx, dy) => map.decoAt?.(x + dx, y + dy) === DECO.BAMBOO, G = (a, b, h) => P.ground(a, b, h), im = fenceArt((x + y) & 1), lit = withK([1, 1, 1, 1], K), tall = same(0, -1) || same(0, 1);
  if (tall) {   // 南北に走る垣：横の面と、南のはしの柱
    const X = x0 + T / 2; underShade(P, X - 14, y0, X + 14, y0 + T, 0.34, K);
    const post = (yy) => boxArt(P, X - 4, yy - 4, X + 4, yy + 4, 0, 62, { top: [0.8, 0.84, 0.56], front: [0.62, 0.7, 0.38], side: [0.42, 0.5, 0.26], ks: 1 }, K);
    post(y0 + T * 0.5);
    if (Math.abs(P.tx - X) > 4) { const c = withK([0.8, 0.8, 0.84, 1], K); glQuad(im, G(X, y0, 60), G(X, y0 + T, 60), G(X, y0 + T, 0), G(X, y0, 0), 0, 0, im.width, im.height, c); }
    glQuad(null, G(X - 3, y0, 52), G(X + 3, y0, 52), G(X + 3, y0 + T, 52), G(X - 3, y0 + T, 52), 0, 0, 0, 0, withK([0.74, 0.78, 0.5, 1], K));   // 上の横木（まっすぐ見ても、奥へつづく柵に見える）
    if (!same(0, 1)) boxArt(P, X - 5, y0 + T - 12, X + 5, y0 + T - 2, 0, 64, { top: [0.8, 0.84, 0.56], front: [0.62, 0.7, 0.38], side: [0.42, 0.5, 0.26], ks: 1 }, K);
    if (!same(0, -1)) boxArt(P, X - 5, y0 + 2, X + 5, y0 + 12, 0, 64, { top: [0.8, 0.84, 0.56], front: [0.62, 0.7, 0.38], side: [0.42, 0.5, 0.26], ks: 1 }, K);
  } else { underShade(P, x0, y0 + T * 0.4, x0 + T, y0 + T * 0.86, 0.36, K); glQuad(im, ...P.front(x0, x0 + T, y0 + T * 0.62, 60, 0), 0, 0, im.width, im.height, lit); }
  return true;
}
/** 手水鉢：こけの石の鉢・水・竹の筧（かけい）と柄杓 */
function basinGL(P, x0, y0, T, { x, y, time }, K) {
  const cx = x0 + T * 0.5, cy = y0 + T * 0.56, G = (a, b, h) => P.ground(a, b, h), s = G(cx, cy, 30).s, t = K.tint?.[0] ?? 1, col = (r, g, b, a = 1) => `rgba(${Math.round(r * t)},${Math.round(g * t)},${Math.round(b * t)},${(a * K.alpha).toFixed(3)})`;
  underShade(P, x0 + 4, y0 + 10, x0 + T - 2, y0 + T - 2, 0.4, K);
  for (const [dx, dy, r] of [[-22, 14, 8], [21, 16, 9], [2, 23, 7]]) latheGL(P, cx + dx, cy + dy, [{ h: 0, r }, { h: 5, r: r * 0.9 }, { h: 8, r: r * 0.4 }], { seg: 7, col: (j) => (j ? [0.56, 0.6, 0.52] : [0.42, 0.44, 0.42]), lid: [0.6, 0.66, 0.54] }, K);
  latheGL(P, cx, cy, [{ h: 0, r: 19 }, { h: 14, r: 22 }, { h: 32, r: 21 }, { h: 34, r: 17 }], { seg: 12, noise: (k, j) => 0.92 + 0.16 * hash(k, j + x * 3 + y, 1331), col: (j, k) => [[0.42, 0.44, 0.42], [0.54, 0.56, 0.52], [0.66, 0.68, 0.62]][Math.min(2, j)].map((v, i) => v * (i === 1 && k % 3 === 0 ? 1.12 : 1)), lid: [0.62, 0.65, 0.6] }, K);
  latheGL(P, cx, cy, [{ h: 33.6, r: 15 }, { h: 34.4, r: 15 }], { seg: 12, col: () => [0.12, 0.24, 0.34], lid: [0.2, 0.4, 0.5] }, K);
  const rip = ((time * 0.7) % 1); for (const q of [rip, (rip + 0.5) % 1]) for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU, b = ((k + 1) / 10) * TAU, r = 3 + 11 * q; lineGL(G(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 35), G(cx + Math.cos(b) * r, cy + Math.sin(b) * r, 35), 1.1 * s, col(214, 240, 246, 0.55 * (1 - q))); }
  const p0 = G(cx - 26, cy - 14, 0), p1 = G(cx - 26, cy - 14, 62), e0 = G(cx - 28, cy - 14, 58), e1 = G(cx - 1, cy - 3, 50); lineGL(p0, p1, 6 * s, col(92, 122, 58)); lineGL({ ...p0, x: p0.x - 1.4 * s }, { ...p1, x: p1.x - 1.4 * s }, 1.6 * s, col(188, 214, 124)); lineGL(e0, e1, 6.4 * s, col(108, 140, 66)); lineGL({ ...e0, y: e0.y - 1.6 * s }, { ...e1, y: e1.y - 1.6 * s }, 1.8 * s, col(204, 226, 142));
  const f = G(cx, cy - 2, 35); lineGL({ x: e1.x, y: e1.y }, { x: f.x, y: f.y }, 2 * s, col(206, 236, 248, 0.85)); lineGL({ x: e1.x + 0.6 * s, y: e1.y }, { x: f.x + 0.6 * s, y: f.y }, 0.8 * s, col(255, 255, 255, 0.9));
  lineGL(G(cx - 12, cy + 12, 38), G(cx + 24, cy - 6, 38), 2 * s, col(196, 156, 100)); latheGL(P, cx - 13, cy + 12, [{ h: 34, r: 4 }, { h: 41, r: 5 }], { seg: 8, col: () => [0.72, 0.54, 0.34], lid: [0.4, 0.28, 0.18] }, K);
  return true;
}
/** 置き物 1 マス（ui/district3d.js から）。描いたら true */
export function fairPropGL(P, x0, y0, T, o, K) { return o.deco === DECO.YATAI ? stallGL(P, x0, y0, T, o, K) : o.deco === DECO.TSUKUBAI ? basinGL(P, x0, y0, T, o, K) : o.deco === DECO.BAMBOO ? fenceGL(P, x0, y0, T, o, K) : false; }

// ---------------------------------------------------------------- 参道の提灯の列
const HANG = 172, SAG = 10;
/** 参道の両わきの綱：段ごと。1 マスに 1 つの提灯（その行のキャラの前に描く） */
export function lanternRow(map, y, { T, P, camX, camY, hero, fade = 1, time = 0 }) {
  const F = woodsPlan(map).F;
  if (!F || !glSceneActive() || fade <= 0.02) return;
  const f = F.flats.slice(1).find((q) => y >= q.y && y < q.y + q.h);
  if (!f || domainCovers(map, F.cx, y)) return;
  const near = hero ? Math.max(0, Math.min(1, 1.7 - (y - hero.y))) : 1, G = (wx, wy, h) => P.ground(wx - camX, wy - camY, h);
  if (near <= 0.02) return;
  let set = false;
  for (const [wx, col] of [[F.ax0 * T - 6, F.ax0], [(F.ax1 + 1) * T + 6, F.ax1]]) {
    const k = seenK(map, col, y);
    if (!k) continue;
    if (!set) { glFx(-1000, 0, 0); set = true; }
    const n = y - f.y, span = 4, h = (v) => HANG - SAG * 4 * ((v % span) / span) * (1 - (v % span) / span), a = fade * near, sway = 1.8 * Math.sin(time * 0.9 + y * 0.8 + col);
    const A = G(wx, y * T, h(n)), B = G(wx, (y + 1) * T, (n + 1) % span ? h(n + 1) : HANG), M = G(wx + sway, (y + 0.5) * T, h(n + 0.5)), s = M.s;
    lineGL(A, M, 1.8 * s, `rgba(44,26,30,${a.toFixed(3)})`); lineGL(M, B, 1.8 * s, `rgba(44,26,30,${a.toFixed(3)})`);
    if (n % span === 0) { const p = G(wx, y * T, 0), q = G(wx, y * T, HANG + 8); lineGL(p, q, 4.6 * s, `rgba(84,46,34,${a.toFixed(3)})`); lineGL({ ...p, x: p.x - s }, { ...q, x: q.x - s }, 1.3 * s, `rgba(214,142,96,${a.toFixed(3)})`); }
    const im = lantern(y % 2 ? 'white' : 'red'), w = 19 * s, hh = 48 * s, m = k < 1 ? 0.55 : 1; glQuad(im, { x: M.x - w, y: M.y - 3 * s }, { x: M.x + w, y: M.y - 3 * s }, { x: M.x + w, y: M.y - 3 * s + hh }, { x: M.x - w, y: M.y - 3 * s + hh }, 0, 0, im.width, im.height, [m, m, m, a]);
  }
  if (set) glFx();
}

/** 光の場への灯り（ui/east/lights.js から）：屋台・提灯の列・社・庵の窓 */
export function fairLights(map) {
  const W = woodsPlan(map), out = [];
  for (const s of W.stalls) for (let k = 0; k < Math.max(s.w, s.h); k++) if (s.face === 's' ? k % 2 === 0 : k % 2 === 0) out.push(s.face === 's' ? { x: s.x + k + 0.5, y: s.y + 1.1, h: 84, r: 2, i: 0.62, col: '255,190,112' } : { x: s.face === 'e' ? s.x + 2.2 : s.x - 0.2, y: s.y + k + 0.5, h: 84, r: 2, i: 0.6, col: '255,190,112' });
  if (W.F) for (const f of W.F.flats.slice(1)) for (let y = f.y + 1; y < f.y + f.h; y += 3) for (const x of [W.F.ax0 + 0.4, W.F.ax1 + 0.6]) out.push({ x, y: y + 0.5, h: 142, r: 2.1, i: 0.5, col: '255,170,104', slow: 0.3 });
  if (W.shrine) for (const k of [1, 4, 7]) out.push({ x: W.shrine.x + k, y: W.shrine.y + W.shrine.h + 0.9, h: 120, r: 2.6, i: 0.66, col: '255,196,120' });
  for (const h of W.huts) { out.push({ x: h.x + h.w / 2, y: h.y + h.h / 2, h: 130, r: Math.max(2.4, h.w * 0.42), i: 0.72, col: '255,206,140' }); for (const d of h.doors) out.push({ x: d.x + 0.5 + (d.side === 'e' ? 1 : d.side === 'w' ? -1 : 0), y: d.y + 0.5 + (d.side === 's' ? 1.1 : 0), h: 50, r: 1.9, i: 0.5, col: '255,196,120' }); }
  return out;
}
