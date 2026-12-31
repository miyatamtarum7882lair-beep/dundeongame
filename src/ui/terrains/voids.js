// File: src/ui/terrains/voids.js
// 地下水路・光るきのこの洞の、部屋と部屋のあいだの景色（2026-12-31。ui/voidScenery.js のテーマ）
//   d_aqueduct ぬれた石の天板と、行と列にのびる細い溝の水。上に、蓮の水鉢・苔の折れた柱・石の導水管
//   d_fungus   苔むした岩。上に、大きな光るきのこ・きのこの群れ・石筍
import { registerVoidTheme, voidArt, paintRock, glowDot } from '../voidScenery.js';
import { tileHash } from '../mapRealism.js';

const N = 12, ell = (g, x, y, rx, ry, c, rot = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); g.fill(); };
const pulse = (fx, fy, r, rgb, a = 0.42) => (c) => glowDot(c, c.left + fx * c.s, c.top + fy * c.s, r * c.s, rgb, a * (0.8 + 0.2 * Math.sin(c.time * 1.3 + c.seed)) * c.k * c.a);

// ---------------- 地下水路 ----------------
const STONE = { base: [36, 50, 58], hi: 'rgba(150,196,206,0.14)', lo: 'rgba(4,12,18,0.42)' };
const gutterRow = (y) => tileHash(0, y, 8301) < 0.2, gutterCol = (x) => tileHash(x, 0, 8302) < 0.16;
function capCut(x, y, T) {
  const v = Math.floor(tileHash(x, y, 8303) * N), a = gutterRow(y), b = gutterCol(x);
  return voidArt(`d_aqueduct:${v}:${a ? 1 : 0}${b ? 1 : 0}:${T}`, T, T, (g) => {
    paintRock(g, T, v, 8304, STONE);
    let n = 0;
    const r = () => tileHash(v, n++, 8305);
    g.fillStyle = 'rgba(4,12,18,0.5)'; g.fillRect(0, T / 2 - 0.8, T, 1.6); g.fillRect(T * (v % 2 ? 0.3 : 0.66), 0, 1.6, T / 2); g.fillRect(T * (v % 2 ? 0.62 : 0.36), T / 2, 1.6, T / 2);
    for (let k = 0; k < 6; k++) ell(g, r() * T, r() * T, 3 + r() * 7, 2 + r() * 4, `rgba(74,124,84,${(0.16 + 0.16 * r()).toFixed(2)})`, r() * 3);
    const gutter = (h) => {   // 細い溝を、水が走る
      const c = T / 2 + (h ? 9 : -9), box = (o, w, col) => { g.fillStyle = col; if (h) g.fillRect(0, c + o, T, w); else g.fillRect(c + o, 0, w, T); };
      box(-7, 14, '#8299a2'); box(-5, 10, '#16323c'); box(-4, 8, '#1f7480'); box(-3, 1.6, 'rgba(190,246,246,0.5)');
      g.fillStyle = 'rgba(206,250,250,0.4)'; for (let k = 0; k < 3; k++) { const q = 6 + k * 21; if (h) g.fillRect(q, c + 1 + (k % 2), 9, 1); else g.fillRect(c + 1 + (k % 2), q, 1, 9); }
    };
    if (b) gutter(false);
    if (a) gutter(true);
  }, 1);
}
/** 蓮の水鉢 */
const lotusBowl = (v) => voidArt(`v1lotus:${v}`, 40, 40, (g) => {
  ell(g, 20, 35, 15, 4, 'rgba(0,0,0,0.4)');
  g.fillStyle = '#5d7680'; g.beginPath(); g.moveTo(6, 19); g.quadraticCurveTo(9, 35, 20, 35); g.quadraticCurveTo(31, 35, 34, 19); g.closePath(); g.fill();
  g.fillStyle = 'rgba(8,20,28,0.35)'; g.beginPath(); g.moveTo(22, 20); g.quadraticCurveTo(26, 34, 20, 35); g.quadraticCurveTo(31, 35, 34, 19); g.closePath(); g.fill();
  ell(g, 20, 19, 15, 5, '#a9c0c6'); ell(g, 20, 19.4, 12, 3.6, '#17525e');
  for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; ell(g, 20 + Math.cos(a) * 5, 15 + Math.sin(a) * 2.4, 4.2, 2.3, k % 2 ? '#ffb6d6' : v % 2 ? '#ff7ab8' : '#ff9ccc', a); }
  ell(g, 20, 13.4, 3, 2.2, '#fff0f6');
});
const stub = (v) => voidArt(`v1stub:${v}`, 34, 62, (g) => {
  const h = 26 + (v % 3) * 9, y = 56 - h;
  ell(g, 17, 57, 15, 4, 'rgba(0,0,0,0.4)');
  g.fillStyle = '#5a7079'; g.fillRect(4, 50, 26, 7); g.fillStyle = '#93a9b1'; g.fillRect(4, 49, 26, 2);
  const gr = g.createLinearGradient(8, 0, 26, 0); gr.addColorStop(0, '#4d636d'); gr.addColorStop(0.35, '#9fb6be'); gr.addColorStop(1, '#354951');
  g.fillStyle = gr; g.beginPath(); g.moveTo(8, 50); g.lineTo(8, y + 5); g.lineTo(13, y); g.lineTo(17, y + 6); g.lineTo(22, y + 2); g.lineTo(26, y + 7); g.lineTo(26, 50); g.closePath(); g.fill();
  g.fillStyle = 'rgba(8,20,28,0.35)'; for (let k = y + 14; k < 48; k += 12) g.fillRect(8, k, 18, 1.4);
  for (let k = 0; k < 7; k++) ell(g, 8 + tileHash(v, k, 8311) * 18, y + 6 + tileHash(k, v, 8312) * (h - 8), 2.6, 1.8, 'rgba(82,136,90,0.8)');
});
registerVoidTheme('d_aqueduct', {
  R: 4,
  cap: capCut,
  props: [
    { salt: 8321, rate: 0.05, sprite: lotusBowl, variants: 2, w: 40, h: 40, light: { col: '255,150,205', i: 0.45, r: 1.1, h: 22 }, anim: pulse(20, 14, 20, '255,150,205') },
    { salt: 8322, rate: 0.06, sprite: stub, variants: 6, w: 34, h: 62 }
  ]
});

// ---------------- 光るきのこの洞 ----------------
const MOSS = { base: [44, 38, 50], hi: 'rgba(206,184,206,0.13)', lo: 'rgba(8,4,14,0.42)' };
const GLOW = ['120,240,210', '178,156,255', '255,146,214'], CAPS = [['#1f8f80', '#57d8bc', '#c8fff0'], ['#5a45a8', '#9c86f0', '#e6dcff'], ['#a8407e', '#f07fc0', '#ffe0f2']];
function capRock(x, y, T) {
  const v = Math.floor(tileHash(x, y, 8331) * N);
  return voidArt(`d_fungus:${v}:${T}`, T, T, (g) => {
    paintRock(g, T, v, 8332, MOSS);
    let n = 0;
    const r = () => tileHash(v, n++, 8333);
    for (let k = 0; k < 9; k++) ell(g, r() * T, r() * T, 4 + r() * 9, 3 + r() * 5, `rgba(54,112,100,${(0.12 + 0.18 * r()).toFixed(2)})`, r() * 3);
    if (v % 3 === 1) for (let k = 0; k < 4; k++) { const c = GLOW[(v + k) % 3], X = 8 + r() * (T - 16), Y = 8 + r() * (T - 16), s = 1.6 + r() * 1.8, gr = g.createRadialGradient(X, Y, 0.5, X, Y, s * 4); gr.addColorStop(0, `rgba(${c},0.5)`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(X - s * 4, Y - s * 4, s * 8, s * 8); ell(g, X, Y, s, s * 0.8, `rgb(${c})`); }
  }, 1);
}
/** 大きなきのこ 1 本。w・h：絵の大きさ */
function paintShroom(g, cx, foot, h, w, v) {
  const [lo, mid, hi] = CAPS[v % 3], lean = (tileHash(v, 1, 8341) - 0.5) * w * 0.24, top = foot - h, cy = top + w * 0.34;
  const st = g.createLinearGradient(cx - 5, 0, cx + 6, 0); st.addColorStop(0, '#b7a8bc'); st.addColorStop(0.4, '#efe6f0'); st.addColorStop(1, '#82748c');
  g.fillStyle = st; g.beginPath(); g.moveTo(cx - w * 0.13, foot); g.quadraticCurveTo(cx - w * 0.06, foot - h * 0.5, cx + lean - w * 0.07, cy); g.lineTo(cx + lean + w * 0.07, cy); g.quadraticCurveTo(cx + w * 0.07, foot - h * 0.5, cx + w * 0.14, foot); g.closePath(); g.fill();
  ell(g, cx + lean, cy, w * 0.5, w * 0.13, `rgba(${GLOW[v % 3]},0.95)`); ell(g, cx + lean, cy + 0.8, w * 0.38, w * 0.08, 'rgba(255,255,255,0.5)');
  const gr = g.createRadialGradient(cx + lean - w * 0.16, top + w * 0.08, 1, cx + lean, cy - w * 0.1, w * 0.58); gr.addColorStop(0, hi); gr.addColorStop(0.45, mid); gr.addColorStop(1, lo);
  g.fillStyle = gr; g.beginPath(); g.moveTo(cx + lean - w * 0.5, cy); g.bezierCurveTo(cx + lean - w * 0.48, top - w * 0.06, cx + lean + w * 0.48, top - w * 0.06, cx + lean + w * 0.5, cy); g.quadraticCurveTo(cx + lean, cy + w * 0.1, cx + lean - w * 0.5, cy); g.closePath(); g.fill();
  for (let k = 0; k < 5; k++) ell(g, cx + lean + (tileHash(v, k, 8342) - 0.5) * w * 0.66, top + w * (0.1 + 0.17 * tileHash(k, v, 8343)), w * 0.045, w * 0.03, 'rgba(255,255,255,0.7)');
}
const giant = (v) => voidArt(`v1giant:${v}`, 60, 84, (g) => { ell(g, 30, 79, 16, 4, 'rgba(0,0,0,0.4)'); paintShroom(g, 30, 80, 62 + (v % 2) * 12, 50, v); });
const crowd = (v) => voidArt(`v1crowd:${v}`, 48, 42, (g) => { ell(g, 24, 38, 19, 4, 'rgba(0,0,0,0.4)'); paintShroom(g, 13, 39, 24, 20, v); paintShroom(g, 34, 40, 20, 18, v + 1); paintShroom(g, 24, 41, 31, 24, v + 3); });
const spike = (v) => voidArt(`v1spike:${v}`, 28, 58, (g) => {
  ell(g, 14, 54, 11, 3.4, 'rgba(0,0,0,0.4)');
  const h = 32 + (v % 3) * 9, gr = g.createLinearGradient(4, 0, 24, 0); gr.addColorStop(0, '#5e5264'); gr.addColorStop(0.4, '#94849a'); gr.addColorStop(1, '#362c3e');
  g.fillStyle = gr; g.beginPath(); g.moveTo(3, 55); g.quadraticCurveTo(11, 55 - h * 0.5, 13, 55 - h); g.quadraticCurveTo(17, 55 - h * 0.5, 25, 55); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(16,8,22,0.4)'; g.lineWidth = 1; for (let k = 1; k < 5; k++) { const q = k / 5; g.beginPath(); g.moveTo(3 + 9 * q, 55 - h * 0.9 * q); g.quadraticCurveTo(14, 58 - h * 0.9 * q, 25 - 9 * q, 55 - h * 0.9 * q); g.stroke(); }
});
const byColour = (fx, fy, r) => (c) => pulse(fx, fy, r, GLOW[(c.v ?? 0) % 3], 0.5)(c);
registerVoidTheme('d_fungus', {
  R: 5,
  cap: capRock,
  props: [
    { salt: 8351, rate: 0.055, sprite: giant, variants: 6, w: 60, h: 84, light: { col: '150,220,226', i: 0.6, r: 1.6, h: 58 }, anim: byColour(30, 34, 34) },
    { salt: 8352, rate: 0.07, sprite: crowd, variants: 3, w: 48, h: 42, light: { col: '170,200,240', i: 0.4, r: 1.1, h: 22 }, anim: byColour(24, 20, 22) },
    { salt: 8353, rate: 0.05, sprite: spike, variants: 4, w: 28, h: 58 }
  ]
});
