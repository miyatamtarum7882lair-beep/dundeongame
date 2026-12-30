// File: src/ui/lagoon/props.js
// 水の都の置き物と、橋の手すり（2026-12-30）：種類ごとの形を、GPU の面でためる（ui/relief/furniture.js と同じ部品）
//   灯籠・舟（水の上）・天蓋の寝椅子・鏡台・小さな噴水・花の鉢。女の子が使う物として、やわらかい形と、桃・白・金でそろえる
import { TILE, DECO } from '../../dungeon/tiles.js';
import { hash } from '../cellHash.js';
import { art } from '../dungeonRealism.js';
import { faceGL, lineGL, ovalGL, shadowGL } from '../boxGL.js';
import { glQuad } from '../glScene.js';
import { rgba01 } from '../pitGL.js';
import { decoHeart } from '../drawKit.js';
import { box, fade } from '../relief/paintKit.js';
import { boxArt, latheGL, underShade, withK } from '../relief/shapes.js';
import { decoOf, floorOf } from './where.js';

const W1 = [1, 1, 1, 1];
/** 正面を向いた絵 1 枚（x0..x1・足もとの y・高さ hBot..hTop） */
const card = (P, img, x0, x1, y, hTop, hBot, K) => glQuad(img, ...P.front(x0, x1, y, hTop, hBot), 0, 0, img.width, img.height, withK(W1, K));
const flat = (P, X0, Y0, X1, Y1, h, col, K) => faceGL(P.ground(X0, Y0, h), P.ground(X1, Y0, h), P.ground(X1, Y1, h), P.ground(X0, Y1, h), col, K);

// ---- 灯籠：蓮の花の形の紙の灯り ----
const lotus = () => art('lagoon:lotus', 72, 60, (g) => {
  const gr = g.createRadialGradient(36, 34, 2, 36, 34, 34); gr.addColorStop(0, 'rgba(255,214,160,0.55)'); gr.addColorStop(1, 'rgba(255,170,170,0)'); g.fillStyle = gr; g.fillRect(0, 0, 72, 60);
  const petal = (a, len, w, c0, c1) => { g.save(); g.translate(36, 50); g.rotate(a); const q = g.createLinearGradient(0, 0, 0, -len); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-w, -len * 0.35, -w * 0.8, -len * 0.8, 0, -len); g.bezierCurveTo(w * 0.8, -len * 0.8, w, -len * 0.35, 0, 0); g.fill(); g.strokeStyle = 'rgba(214,96,140,0.5)'; g.lineWidth = 1; g.stroke(); g.restore(); };
  for (const a of [-1.15, 1.15]) petal(a, 30, 8, '#ffb27a', '#ff9cc0');
  for (const a of [-0.72, 0.72]) petal(a, 35, 9, '#ffc78a', '#ffb6d0');
  for (const a of [-0.34, 0.34]) petal(a, 39, 10, '#ffdca0', '#ffcfe0');
  petal(0, 41, 11, '#fff0b8', '#ffe4ee');
  g.fillStyle = 'rgba(255,250,214,0.85)'; g.beginPath(); g.ellipse(36, 40, 6, 9, 0, 0, Math.PI * 2); g.fill();
});
function floatLamp(P, x0, y0, T, o, K) {
  const s = hash(o.x, o.y, 101), cx = x0 + T * (0.42 + 0.16 * s), cy = y0 + T * 0.55, up = 1.4 * Math.sin((o.time ?? 0) * 0.9 + s * 6), k = 0.86 + 0.2 * hash(o.x, o.y, 102);
  const q = P.ground(cx, cy);
  ovalGL(q.x, q.y, 25 * k * q.s, 10 * k * q.s, 'rgba(255,190,150,0.32)', K);
  ovalGL(q.x, q.y, 15 * k * q.s, 6 * k * q.s, '#6a4a78', K);
  card(P, lotus(), cx - 27 * k, cx + 27 * k, cy + 2, 43 * k + up, -2 + up, K);
}

// ---- 舟：両はしの細い小舟。花か、灯り付きの日よけ ----
const plank = () => art('lagoon:hull', 64, 32, (g) => { box(g, '#8c6f8e', 0, 0, 64, 32); for (let k = 0; k < 5; k++) box(g, k % 2 ? 'rgba(255,240,250,0.16)' : 'rgba(40,20,60,0.12)', 0, k * 6.4, 64, 6); box(g, 'rgba(24,12,48,0.35)', 0, 0, 64, 8); });
const bouquet = (v) => art(`lagoon:heap:${v}`, 56, 34, (g) => {
  for (let i = 0; i < 46; i++) {
    const t = hash(i, v, 111), a = 28 + (hash(i, v, 112) - 0.5) * 46 * (0.4 + 0.6 * t), b = 30 - (1 - Math.abs(a - 28) / 28) * 24 * hash(i, v, 113) ** 0.6, c = [['#ffb0cf', '#ffd9e8'], ['#fff2f8', '#ffd0e2'], ['#d9bcff', '#efe0ff'], ['#ffd2a8', '#fff0d6']][(v + (i % 5 === 0 ? 1 : 0)) % 4];
    if (i % 4 === 0) { g.fillStyle = '#4e8a72'; g.beginPath(); g.ellipse(a, b, 5, 3, t * 3, 0, Math.PI * 2); g.fill(); continue; }
    g.fillStyle = 'rgba(70,24,80,0.35)'; g.beginPath(); g.arc(a, b + 1.6, 4, 0, Math.PI * 2); g.fill();
    g.fillStyle = c[0]; g.beginPath(); g.arc(a, b, 3.8, 0, Math.PI * 2); g.fill(); g.fillStyle = c[1]; g.beginPath(); g.arc(a - 0.8, b - 1, 2, 0, Math.PI * 2); g.fill();
  }
});
const awning = () => art('lagoon:awning', 48, 24, (g) => { for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? '#fff5fa' : '#f29ac0'; g.fillRect(k * 8, 0, 8, 17); g.beginPath(); g.arc(k * 8 + 4, 17, 4, 0, Math.PI); g.fill(); } fade(g, 0, 0, 48, 17, 'rgba(255,255,255,0.25)', 'rgba(80,10,60,0.22)'); });
function boat(P, x0, y0, T, o, K) {
  const s = hash(o.x, o.y, 103), up = 1.2 * Math.sin((o.time ?? 0) * 0.7 + s * 6), cx = x0 + T / 2, cy = y0 + T * 0.55;
  const q = P.ground(cx, cy); ovalGL(q.x, q.y, 36 * q.s, 13 * q.s, 'rgba(12,12,48,0.42)', K);
  const c = rgba01(s < 0.5 ? '#f1e9f7' : '#f0b7ce'), hi = rgba01('#ffffff');
  const tip = (k) => { const a = (k / 14) * Math.PI * 2; return 0.8 + 0.42 * Math.abs(Math.cos(a)) ** 5; };
  latheGL(P, cx, cy, [{ h: up, r: 20 }, { h: 9 + up, r: 28 }, { h: 12 + up, r: 29 }], { seg: 14, sy: 0.5, noise: (k, j) => tip(k) * (j ? 1 : 0.9), col: (j) => (j === 2 ? hi : c), lid: plank() }, K);
  for (const d of [-1, 1]) { const a = P.ground(cx + d * 34, cy, 12 + up), b = P.ground(cx + d * 40, cy, 24 + up); lineGL(a, b, 3.4 * a.s, '#e8c66a', K); ovalGL(b.x, b.y, 2.8 * b.s, 2.8 * b.s, '#ffe7a8', K); }   // 舳先の金の渦
  if (s < 0.62) card(P, bouquet(Math.floor(s * 40) % 4), cx - 23, cx + 23, cy + 3, 34 + up, 7 + up, K);
  else {
    const top = 56 + up;
    for (const d of [-17, 17]) lineGL(P.ground(cx + d, cy, 12 + up), P.ground(cx + d, cy, top - 6), 2.2 * q.s, '#f6eefc', K);
    boxArt(P, cx - 13, cy - 6, cx + 13, cy + 5, 9 + up, 19 + up, { top: '#f6b9d2', front: '#d97aa6', ks: 0.8 }, K);
    card(P, awning(), cx - 23, cx + 23, cy + 6, top + 6, top - 15, K);
    const l = P.ground(cx, cy + 6, top - 20); ovalGL(l.x, l.y, 9 * l.s, 9 * l.s, 'rgba(255,204,140,0.3)', K); ovalGL(l.x, l.y, 4 * l.s, 5 * l.s, '#ffe0a0', K);
  }
}

// ---- 天蓋の寝椅子 ----
const headboard = () => art('lagoon:head', 64, 52, (g) => {
  const shape = (d, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(4 + d, 52); g.lineTo(4 + d, 26); g.bezierCurveTo(4 + d, 4 + d, 26, 2 + d, 32, 15 + d); g.bezierCurveTo(38, 2 + d, 60 - d, 4 + d, 60 - d, 26); g.lineTo(60 - d, 52); g.closePath(); g.fill(); };
  shape(0, '#e8c66a'); shape(3, '#fff4fa'); shape(6, '#ec92b8');
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) { const x = 11 + c * 8.4 + (r % 2) * 4, y = 24 + r * 8; if (x > 54) continue; g.fillStyle = 'rgba(150,40,96,0.5)'; g.beginPath(); g.arc(x, y, 1.6, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,224,238,0.4)'; g.beginPath(); g.ellipse(x + 4, y + 2, 2.6, 2, 0, 0, Math.PI * 2); g.fill(); }
});
const quilt = () => art('lagoon:quilt', 60, 40, (g) => { box(g, '#f6c3d8', 0, 0, 60, 40); g.strokeStyle = 'rgba(190,84,132,0.4)'; g.lineWidth = 1; for (let k = -4; k < 9; k++) { g.beginPath(); g.moveTo(k * 10, 0); g.lineTo(k * 10 + 40, 40); g.stroke(); g.beginPath(); g.moveTo(k * 10 + 40, 0); g.lineTo(k * 10, 40); g.stroke(); } box(g, '#fff7fb', 0, 0, 60, 13); fade(g, 0, 13, 60, 6, 'rgba(120,30,80,0.3)', 'rgba(120,30,80,0)'); });
const lace = () => art('lagoon:lace', 64, 16, (g) => { box(g, '#fff6fb', 0, 0, 64, 9); for (let k = 0; k < 8; k++) { g.fillStyle = '#fff6fb'; g.beginPath(); g.arc(k * 8 + 4, 9, 4, 0, Math.PI); g.fill(); g.fillStyle = '#f0a8c6'; g.beginPath(); g.arc(k * 8 + 4, 9, 1.3, 0, Math.PI * 2); g.fill(); } box(g, '#ea9abd', 0, 2, 64, 1.6); });
/** 天蓋：金の輪から、両わきへ落ちて、まん中で結んだ布。頭のうしろは、うすく透ける */
const canopy = () => art('lagoon:canopy', 80, 124, (g) => {
  g.fillStyle = 'rgba(255,236,246,0.24)'; g.beginPath(); g.moveTo(34, 10); g.quadraticCurveTo(12, 34, 9, 118); g.lineTo(71, 118); g.quadraticCurveTo(68, 34, 46, 10); g.closePath(); g.fill();
  for (const s of [-1, 1]) {
    const X = (q) => 40 + s * q;
    const cloth = (col, d) => { g.fillStyle = col; g.beginPath(); g.moveTo(X(4), 8); g.quadraticCurveTo(X(30 - d), 26, X(35 - d), 66); g.quadraticCurveTo(X(36 - d), 74, X(33 - d), 78); g.quadraticCurveTo(X(40 - d), 96, X(38 - d), 122); g.lineTo(X(23 + d), 122); g.quadraticCurveTo(X(24 + d), 94, X(29), 78); g.quadraticCurveTo(X(16 + d), 58, X(2), 14); g.closePath(); g.fill(); };
    cloth('#e3b3cb', 0); cloth('#fff3f9', 1.6);
    g.strokeStyle = 'rgba(206,132,170,0.55)'; g.lineWidth = 1.2;
    for (const [q0, q1, q2] of [[12, 24, 26], [20, 29, 31], [27, 33, 35]]) { g.beginPath(); g.moveTo(X(q0 * 0.5), 12); g.quadraticCurveTo(X(q1), 36, X(31), 77); g.quadraticCurveTo(X(q2), 98, X(q2), 121); g.stroke(); }
    g.fillStyle = '#ee86b2'; g.beginPath(); g.ellipse(X(31), 77, 5.4, 3.4, 0, 0, Math.PI * 2); g.fill(); decoHeart(g, X(31), 78, 3, '#fff3f9');
    g.fillStyle = '#e8c66a'; g.fillRect(Math.min(X(23), X(38)), 119, 15, 2.4);
  }
  g.fillStyle = '#e8c66a'; g.beginPath(); g.ellipse(40, 10, 8, 4, 0, 0, Math.PI * 2); g.fill(); decoHeart(g, 40, 5, 4.6, '#ff9cc2');
});
function dayBed(P, x0, y0, T, K) {
  const a = x0 + 4, b = x0 + T - 4, n = y0 + 10, s = y0 + T - 7;
  underShade(P, a - 1, n + 6, b + 3, s + 5, 0.36, K);
  card(P, headboard(), a, b, n, 58, 6, K);
  boxArt(P, a, n, b, s, 5, 18, { top: '#fff4f9', front: '#d8b45e', side: '#c79c4c', ks: 0.8 }, K);
  boxArt(P, a + 1, n + 1, b - 1, s, 16, 26, { top: quilt(), front: '#ec9cbf', side: '#d97fa8', ks: 0.86, ao: 0.86 }, K);
  card(P, lace(), a, b, s + 0.6, 23, 9, K);
  for (const [cx, c] of [[a + 15, '#ffffff'], [b - 15, '#ffd9e8']]) latheGL(P, cx, n + 9, [{ h: 25, r: 12 }, { h: 31, r: 13 }, { h: 35, r: 8 }], { seg: 10, sy: 0.62, col: () => rgba01(c), lid: c }, K);
  // 天蓋：上の輪から、両わきへ落ちるレース
  card(P, canopy(), a - 7, b + 7, n + 3, 116, 6, K);
}

// ---- 鏡台 ----
const mirror = () => art('lagoon:mirror', 48, 60, (g) => {
  g.fillStyle = '#e8c66a'; g.beginPath(); g.ellipse(24, 32, 21, 27, 0, 0, Math.PI * 2); g.fill();
  const gr = g.createLinearGradient(8, 8, 40, 56); gr.addColorStop(0, '#dfe8ff'); gr.addColorStop(0.5, '#a9b6e6'); gr.addColorStop(1, '#e9c4e0'); g.fillStyle = gr; g.beginPath(); g.ellipse(24, 32, 17.5, 23.5, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.moveTo(14, 42); g.lineTo(29, 14); g.lineTo(33, 17); g.lineTo(18, 47); g.fill();
  decoHeart(g, 24, 5, 5, '#ff9cc2');
});
const drawers = () => art('lagoon:drawers', 56, 34, (g) => { box(g, '#fbeef6', 0, 0, 56, 34); for (const [x, w] of [[2, 15], [39, 15]]) for (let r = 0; r < 2; r++) { box(g, '#eab4cd', x, 4 + r * 14, w, 12); box(g, '#fdf4f9', x + 1.4, 5.4 + r * 14, w - 2.8, 9); g.fillStyle = '#dcb052'; g.beginPath(); g.arc(x + w / 2, 10 + r * 14, 1.6, 0, Math.PI * 2); g.fill(); } box(g, 'rgba(60,20,60,0.62)', 18.5, 4, 19, 30); });
function vanity(P, x0, y0, T, K) {
  const a = x0 + 6, b = x0 + T - 6, n = y0 + 12, s = y0 + 42;
  underShade(P, a - 2, n, b + 3, s + 5, 0.34, K);
  card(P, mirror(), x0 + T / 2 - 21, x0 + T / 2 + 21, n + 3, 84, 32, K);
  boxArt(P, a, n, b, s, 0, 33, { top: '#fff4fa', front: drawers(), side: '#e6bfd3', ks: 0.8, ao: 0.8 }, K);
  for (const [dx, r, h, c] of [[13, 3, 10, '#ff9cc2'], [21, 2.4, 14, '#c79cf0'], [46, 3.4, 8, '#ffd27a']]) latheGL(P, x0 + dx, s - 10, [{ h: 33, r }, { h: 33 + h * 0.7, r: r * 0.9 }, { h: 33 + h, r: r * 0.4 }], { seg: 6, col: () => rgba01(c), lid: '#fff0c8' }, K);   // 香水のびん
  latheGL(P, x0 + T / 2, s + 11, [{ h: 0, r: 7 }, { h: 12, r: 6 }, { h: 14, r: 12 }, { h: 20, r: 12 }], { seg: 10, sy: 0.8, col: (j) => (j > 1 ? rgba01('#ee9dc0') : rgba01('#e8c66a')), lid: '#ffc6db' }, K);   // 丸い椅子
}

// ---- 小さな噴水 ----
const basin = () => art('lagoon:basin', 64, 64, (g) => { g.beginPath(); g.arc(32, 32, 32, 0, Math.PI * 2); g.clip(); box(g, '#f4effb', 0, 0, 64, 64); g.fillStyle = '#5a7ac4'; g.beginPath(); g.arc(32, 32, 26, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(214,232,255,0.6)'; g.lineWidth = 1.4; for (const r of [9, 16, 22]) { g.beginPath(); g.arc(32, 32, r, 0, Math.PI * 2); g.stroke(); } });
function fountain(P, x0, y0, T, o, K) {
  const cx = x0 + T / 2, cy = y0 + T / 2, stone = rgba01('#dcd5ea'), foot = rgba01('#b6adcd'), t = o.time ?? 0;
  shadowGL(P, cx + 3, cy + 4, 33, 21, 0.3, K);
  latheGL(P, cx, cy, [{ h: 0, r: 29 }, { h: 6, r: 27 }, { h: 14, r: 29 }, { h: 18, r: 30 }], { seg: 16, sy: 0.84, col: (j) => (j < 1 ? foot : stone), lid: basin() }, K);
  latheGL(P, cx, cy, [{ h: 15, r: 5 }, { h: 34, r: 4 }, { h: 40, r: 13 }, { h: 43, r: 14 }], { seg: 10, sy: 0.84, col: () => stone, lid: '#7fa0dc' }, K);
  latheGL(P, cx, cy, [{ h: 42, r: 3 }, { h: 52, r: 2 }, { h: 56, r: 5 }], { seg: 8, sy: 0.84, col: () => rgba01('#f3b6cf'), lid: '#ffe0ec' }, K);
  for (let k = 0; k < 8; k++) {   // 水：受け皿のふちから落ちる細い流れ。明るさが、上から下へゆっくり動く
    const a = (k / 8) * Math.PI * 2 + 0.2, dx = Math.cos(a), dy = Math.sin(a) * 0.84, p0 = P.ground(cx + dx * 13, cy + dy * 13, 42), p1 = P.ground(cx + dx * 18, cy + dy * 18, 32), p2 = P.ground(cx + dx * 20, cy + dy * 20, 18), u = ((t * 0.8 + k * 0.37) % 1);
    const w = 1.8 * p0.s; lineGL(p0, p1, w, 'rgba(206,226,255,0.55)', K); lineGL(p1, p2, w, 'rgba(206,226,255,0.42)', K);
    const m = { x: p1.x + (p2.x - p1.x) * u, y: p1.y + (p2.y - p1.y) * u }; ovalGL(m.x, m.y, 1.8 * p0.s, 2.6 * p0.s, 'rgba(255,255,255,0.6)', K);
  }
}

// ---- 花の鉢 ----
const bush = (v) => art(`lagoon:bush:${v}`, 72, 56, (g) => {
  for (let i = 0; i < 40; i++) { const a = 36 + (hash(i, v, 121) - 0.5) * 60, b = 52 - hash(i, v, 122) * 42 * (1 - Math.abs(a - 36) / 44); g.fillStyle = i % 3 ? '#3f7a66' : '#5c9c80'; g.beginPath(); g.ellipse(a, b, 7, 4.4, hash(i, v, 123) * 3, 0, Math.PI * 2); g.fill(); }
  const cs = [['#ff9fc4', '#ffd3e4', '#d9638f'], ['#fffafd', '#ffffff', '#e3b2cc'], ['#cdaeff', '#eadcff', '#9a72d8'], ['#ffc49a', '#ffe6cc', '#e08f5e']][v % 4];
  for (let i = 0; i < 13; i++) {
    const a = 36 + (hash(i, v, 124) - 0.5) * 56, b = 48 - hash(i, v, 125) * 40 * (1 - Math.abs(a - 36) / 42), r = 5 + 2.4 * hash(i, v, 126);
    g.fillStyle = 'rgba(20,34,52,0.35)'; g.beginPath(); g.arc(a, b + 2, r, 0, Math.PI * 2); g.fill();
    for (let k = 0; k < 6; k++) { const t = k * 1.047 + i; g.fillStyle = k % 2 ? cs[0] : cs[2]; g.beginPath(); g.arc(a + Math.cos(t) * r * 0.55, b + Math.sin(t) * r * 0.5, r * 0.5, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = cs[1]; g.beginPath(); g.arc(a, b - 0.6, r * 0.45, 0, Math.PI * 2); g.fill();
  }
});
const trough = () => art('lagoon:trough', 56, 22, (g) => { box(g, '#d9d2e8', 0, 0, 56, 22); box(g, '#fbf8ff', 0, 0, 56, 4); box(g, '#9d94ba', 0, 4, 56, 1.4); for (let k = 0; k < 5; k++) { g.strokeStyle = 'rgba(140,128,176,0.75)'; g.lineWidth = 1.4; g.beginPath(); g.arc(8 + k * 10, 20, 5, Math.PI, Math.PI * 2); g.stroke(); } decoHeart(g, 28, 11, 4, '#e58ab0'); });
function planter(P, x0, y0, T, o, K) {
  const a = x0 + 5, b = x0 + T - 5, n = y0 + 18, s = y0 + 46;
  underShade(P, a - 1, n + 4, b + 3, s + 5, 0.34, K);
  boxArt(P, a, n, b, s, 0, 20, { top: '#5a4668', front: trough(), side: '#b5abca', ks: 0.8 }, K);
  card(P, bush(Math.floor(hash(o.x, o.y, 127) * 4)), x0 - 2, x0 + T + 2, s - 9, 62, 14, K);
}

/** 置き物 1 マス。描けたら true。o：{ map, x, y, deco, time } */
export function lagoonPropGL(P, x0, y0, T, o, K) {
  switch (o.deco) {
    case DECO.FLOATLAMP: floatLamp(P, x0, y0, T, o, K); return true;
    case DECO.BOAT: boat(P, x0, y0, T, o, K); return true;
    case DECO.DAYBED: dayBed(P, x0, y0, T, K); return true;
    case DECO.VANITY: vanity(P, x0, y0, T, K); return true;
    case DECO.WFOUNT: fountain(P, x0, y0, T, o, K); return true;
    case DECO.PLANTER: planter(P, x0, y0, T, o, K); return true;
    default: return false;
  }
}

// ---- 橋の手すり：水のマスから、となりの橋の辺に立てる ----
const RAIL_H = 24;
const rail = (T) => art(`lagoon:rail:${T}`, T, RAIL_H, (g) => {
  box(g, '#fbf8ff', 0, 0, T, 4); box(g, '#b3a9cc', 0, 4, T, 1.4); box(g, '#ddd5ea', 0, RAIL_H - 4, T, 4);
  for (let k = 0; k < 4; k++) {
    const cx = (k + 0.5) * (T / 4);
    g.strokeStyle = '#efe8f8'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx, 19.5); g.bezierCurveTo(cx - 9, 13, cx - 5.4, 5, cx, 9.6); g.bezierCurveTo(cx + 5.4, 5, cx + 9, 13, cx, 19.5); g.stroke();
  }
  for (const x of [0, T - 3.5]) { box(g, '#fbf8ff', x, 0, 3.5, RAIL_H); box(g, '#b3a9cc', x + 2.4, 0, 1.1, RAIL_H); }
});
/** この水のマスの、橋に面した辺の手すり */
export function lagoonRailGL(P, map, x, y, T, x0, y0, K) {
  const br = (dx, dy) => floorOf(map, x + dx, y + dy) && decoOf(map, x + dx, y + dy) === DECO.BRIDGE && map.explored[(y + dy) * map.w + x + dx];   // 橋がまだ見えていなければ、手すりだけを宙に出さない
  const n = br(0, -1), s = br(0, 1), w = br(-1, 0), e = br(1, 0);
  if (!(n || s || w || e)) return false;
  const im = rail(T), G = (a, b, h) => P.ground(a, b, h), x1 = x0 + T, y1 = y0 + T, H = RAIL_H, D = 3;
  const put = (a, b, c, d, k) => glQuad(im, a, b, c, d, 0, 0, im.width, im.height, withK([k, k, k, 1], K));
  const cap = '#ffffff';
  if (s) { put(G(x0, y1, H), G(x1, y1, H), G(x1, y1, 0), G(x0, y1, 0), 0.94); flat(P, x0, y1 - D, x1, y1, H, cap, K); }
  if (w) { const k = P.tx > x0 ? 0.86 : 0.72; put(G(x0, y0, H), G(x0, y1, H), G(x0, y1, 0), G(x0, y0, 0), k); flat(P, x0, y0, x0 + D, y1, H, cap, K); }
  if (e) { const k = P.tx < x1 ? 0.86 : 0.72; put(G(x1, y0, H), G(x1, y1, H), G(x1, y1, 0), G(x1, y0, 0), k); flat(P, x1 - D, y0, x1, y1, H, cap, K); }
  if (n) { put(G(x0, y0, H), G(x1, y0, H), G(x1, y0, 0), G(x0, y0, 0), 1); flat(P, x0, y0, x1, y0 + D, H, cap, K); }
  return true;
}
export const railNear = (map, x, y) => map.tileAt(x, y) === TILE.WALL && [[0, -1], [0, 1], [-1, 0], [1, 0]].some(([a, b]) => floorOf(map, x + a, y + b) && decoOf(map, x + a, y + b) === DECO.BRIDGE);
