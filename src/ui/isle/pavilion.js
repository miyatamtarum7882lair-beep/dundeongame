// File: src/ui/isle/pavilion.js
// 浮島の東屋（2026-12-28。前は、野営地のテント）：白い石の台・4 本の柱・色ガラスの丸屋根・奥と横の薄布・寝台・つり星の灯り。入口は南
//   勇者・僧侶ちゃん・魔法使いちゃん・武闘家ちゃんで、色と紋がちがう。いなくなった子の東屋は、エロ味方の色に張り替わる（camp.allyPavilions）
//   浸食 2〜：ハートの飾り。遠近：屋根は、円を積んだ立体（どこから見ても、形が変わらない）
import { TAU, airGlow, boxRim, cyl, groundGlow, heart, heartPath, label, poly, polyline, vp } from '../camp3dKit.js';
import { line } from '../drawKit.js';

// 屋根の色（明るい面・影の面）・ふち・先の飾り・中の灯り・紋
const STYLE = {
  hero: { cloth: '#5b8fe0', shade: '#3a5fae', trim: '#e6c26a', flag: '#8fc4ff', inner: '255,226,176', mark: '⚔' },
  priest: { cloth: '#fbf1d6', shade: '#d4c096', trim: '#e6b84a', flag: '#ffe28a', inner: '255,236,190', mark: '✚' },
  mage: { cloth: '#9a78e4', shade: '#6a4cb4', trim: '#e2ccff', flag: '#d8b4ff', inner: '222,190,255', mark: '★' },
  monk: { cloth: '#f0925a', shade: '#c0623a', trim: '#ffd884', flag: '#ffb070', inner: '255,206,150', mark: '✊' }
};
const MARBLE = { top: '#f6f2ff', front: '#cfc8e6', side: '#aaa2cc', line: '#8d84b4' };
const rgbOf = (h) => { const n = parseInt(h.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a, b, k) => { const p = rgbOf(a), q = rgbOf(b); return `rgb(${p.map((v, i) => Math.round(v + (q[i] - v) * k)).join(',')})`; };

export function drawPavilion(g, G, s, T, time, inv, style) {
  const C = style ?? STYLE[s.variant] ?? STYLE.hero;
  const hero = s.variant === 'hero';
  const x0 = s.x * T + 5, x1 = (s.x + s.w) * T - 5, y0 = s.y * T + 7, y1 = (s.y + s.h) * T - 3;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = x1 - x0;
  const H0 = 10, H1 = hero ? 92 : 84;   // 台の高さ・柱の上
  const px = [x0 + 9, x1 - 9], py = [y0 + 9, y1 - 9];
  const V = vp(G, cx, y1);
  // 入口の敷物（持ち主の色）と、こぼれる灯り
  const rw = w * 0.2;
  const rug = [G(cx - rw, y1 + 2, 0.5), G(cx + rw, y1 + 2, 0.5), G(cx + rw * 1.1, y1 + 32, 0.5), G(cx - rw * 1.1, y1 + 32, 0.5)];
  poly(g, rug, C.shade, C.trim, Math.max(1, 2 * rug[0].s));
  groundGlow(g, G(cx, y1 + 18, 0), 58, C.inner, 0.07 + 0.012 * Math.sin(time * 1.3 + s.x));
  // 石の台（2 段）
  boxRim(g, G, x0 - 3, y0 - 3, x1 + 3, y1 + 4, 0, 5, MARBLE.top, MARBLE.front, MARBLE.side, '#ffffff');
  boxRim(g, G, x0, y0, x1, y1, 5, H0, MARBLE.top, MARBLE.front, MARBLE.side, C.trim);
  // 中の床：持ち主の色の、うすい敷布（白い石のままだと、灯りで白く飛ぶ）
  const m0 = 13;
  poly(g, [G(x0 + m0, y0 + m0, H0 + 0.4), G(x1 - m0, y0 + m0, H0 + 0.4), G(x1 - m0, y1 - m0, H0 + 0.4), G(x0 + m0, y1 - m0, H0 + 0.4)], mix(C.cloth, '#8f86b4', 0.62), C.trim, Math.max(1, 1.6 * V(0, H0).s));
  // 奥の薄布と、奥の柱
  const back = (u) => G(x0 + 9 + (w - 18) * u, py[0], H1 - 4), low = (u) => G(x0 + 9 + (w - 18) * u, py[0], H0);
  poly(g, [back(0), back(1), low(1), low(0)], mix(C.shade, '#1e1a4a', 0.42));
  g.save();
  g.globalAlpha *= 0.5;
  for (let i = 0; i < 7; i++) { const u = (i + 0.5) / 7; line(g, back(u), low(u), i % 2 ? mix(C.cloth, '#ffffff', 0.2) : mix(C.shade, '#14123a', 0.3), Math.max(1, 5 * back(u).s)); }
  g.restore();
  airGlow(g, G(cx, cy - 8, 44), 46, C.inner, 0.08);   // 中の灯り
  for (const x of px) pillar(g, G, x, py[0], H0, H1);
  // 寝台（奥の壁ぞい）：白いシーツ・持ち主の色の掛け布・枕
  const bw = Math.min(w * 0.36, 58);
  boxRim(g, G, cx - bw, y0 + 14, cx + bw, y0 + 42, H0, H0 + 13, '#e6dff2', '#c4bad8', '#a298c0', null);
  poly(g, [G(cx - bw + 22, y0 + 14, H0 + 13.6), G(cx + bw, y0 + 14, H0 + 13.6), G(cx + bw, y0 + 42, H0 + 13.6), G(cx - bw + 22, y0 + 42, H0 + 13.6)], C.cloth);
  poly(g, [G(cx - bw + 22, y0 + 42.4, H0 + 13.6), G(cx + bw, y0 + 42.4, H0 + 13.6), G(cx + bw, y0 + 42.4, H0 + 5), G(cx - bw + 22, y0 + 42.4, H0 + 5)], C.shade);
  const pil = G(cx - bw + 11, y0 + 28, H0 + 18);
  g.fillStyle = '#f2ecfa'; g.beginPath(); g.ellipse(pil.x, pil.y, 10 * pil.s, 6 * pil.s, 0, 0, TAU); g.fill();
  // 横の薄布（柱に束ねてある）
  for (const [x, sx] of [[px[0], 1], [px[1], -1]]) {
    const a = G(x, py[1], H1 - 6), b = G(x + sx * 20, py[1], H1 - 6), m = G(x + sx * 6, py[1], 44), e = G(x + sx * 11, py[1], H0 + 2), f = G(x - sx * 1, py[1], H0 + 2);
    g.fillStyle = mix(C.cloth, '#ffffff', 0.32);
    g.globalAlpha *= 0.86;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.quadraticCurveTo(m.x + sx * 2 * m.s, m.y - 10 * m.s, m.x, m.y); g.quadraticCurveTo(m.x + sx * 4 * m.s, m.y + 10 * m.s, e.x, e.y); g.lineTo(f.x, f.y); g.closePath(); g.fill();
    g.globalAlpha /= 0.86;
    line(g, G(x - sx, py[1], 45), G(x + sx * 7, py[1], 43), C.trim, Math.max(1.4, 3 * m.s));
  }
  for (const x of px) pillar(g, G, x, py[1], H0, H1);
  roof(g, G, cx, cy, w, y1 - y0, H1, C, hero, time);
  // つり星の灯り（入口のまん中）
  const lh = H1 - 20 + Math.sin(time * 0.9 + s.x) * 0.8;
  line(g, V(0, H1), V(0, lh + 6), C.trim, Math.max(1, 1.2 * V(0, 0).s));
  const l = V(0, lh);
  airGlow(g, l, 20, C.inner, 0.34);
  star(g, l, 7, '#fffbe8');
  // 紋（屋根のふちの前）
  const mk = V(0, H1 + 7);
  g.fillStyle = MARBLE.top; g.beginPath(); g.arc(mk.x, mk.y, 9.5 * mk.s, 0, TAU); g.fill();
  g.strokeStyle = C.trim; g.lineWidth = Math.max(1, 1.8 * mk.s); g.stroke();
  label(g, mk, C.mark, 11, C.shade, 'rgba(255,255,255,0.4)');
  if (inv >= 2) hearts(g, G, cx, w, y1, H1, time, inv, style);
}

function pillar(g, G, x, y, h0, h1) {
  cyl(g, G, x, y, 6.5, 6, h0, h0 + 5, ['#efeaf9', '#a39bc6'], '#ffffff', 8);
  cyl(g, G, x, y, 4.2, 3.6, h0 + 5, h1 - 4, ['#f4f0fd', '#9f96c4'], null, 8);
  cyl(g, G, x, y, 4.4, 6.4, h1 - 5, h1, ['#fbf8ff', '#a9a1cc'], '#ffffff', 8);
}

/** 色ガラスの丸屋根：石のふち → 円を積んだドーム（縦の筋）→ 先の飾り */
function roof(g, G, cx, cy, w, d, H1, C, hero, time) {
  const rx = w / 2 + 6, ry = d / 2 + 5;
  boxRim(g, G, cx - rx, cy - ry, cx + rx, cy + ry, H1, H1 + 12, MARBLE.top, MARBLE.front, MARBLE.side, C.trim);
  const R = Math.min(rx, ry) * (hero ? 0.98 : 0.95), sx = (rx - 5) / R, sy = (ry - 5) / R, top = H1 + 12, hh = R * (hero ? 0.86 : 0.92);
  const lv = 7, n = 24;
  const rings = [];
  for (let k = 0; k <= lv; k++) { const a = (k / lv) * Math.PI / 2; rings.push(Array.from({ length: n }, (_, i) => { const t = (i / n) * TAU, r = R * Math.cos(a) ** 0.9; return G(cx + Math.cos(t) * r * sx, cy + Math.sin(t) * r * sy, top + hh * Math.sin(a)); })); }
  // 外形を 1 色で塗ってから、明るい面・影の面を重ねる（すき間が出ない）
  for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * TAU;
    if (Math.sin(t) < -0.62) continue;   // 奥の面は見えない
    const lit = 0.5 + 0.5 * Math.cos(t - 0.6) * 0.9;   // 東の上から、月の光
    g.fillStyle = mix(C.shade, C.cloth, Math.max(0, Math.min(1, lit * 1.15)));
    g.beginPath();
    for (let k = 0; k <= lv; k++) { const p = rings[k][i]; k ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y); }
    for (let k = lv; k >= 0; k--) { const p = rings[k][(i + 1) % n]; g.lineTo(p.x, p.y); }
    g.closePath(); g.fill();
    g.strokeStyle = g.fillStyle; g.lineWidth = 0.8; g.stroke();
  }
  // 縦の筋（金）と、つや
  g.save();
  g.globalAlpha *= 0.55;
  for (let i = 0; i < n; i += 3) { if (Math.sin((i / n) * TAU) < -0.35) continue; polyline(g, rings.map((r) => r[i]), C.trim, Math.max(0.7, 1.3 * rings[0][i].s)); }
  g.restore();
  g.fillStyle = 'rgba(255,255,255,0.32)';
  g.beginPath();
  const gl = [[0.5, 0.35], [0.62, 0.62], [0.72, 0.86], [0.98, 0.9], [0.84, 0.62], [0.74, 0.32]].map(([t, u]) => { const a = u * Math.PI / 2, r = R * Math.cos(a) ** 0.9, th = 0.18 * TAU * t + 0.06 * TAU; return G(cx + Math.cos(th) * r * sx, cy + Math.sin(th) * r * sy, top + hh * Math.sin(a)); });
  gl.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill();
  // 先：玉と、星
  const t0 = G(cx, cy, top + hh - 2), t1 = G(cx, cy, top + hh + 14);
  line(g, t0, t1, C.trim, Math.max(1.4, 3 * t0.s));
  const tp = G(cx, cy, top + hh + 20);
  airGlow(g, tp, 26, '255,240,190', 0.36 + 0.05 * Math.sin(time * 1.1 + cx));
  star(g, tp, hero ? 9 : 7.5, C.flag);
}
function star(g, p, r, fill) {
  g.fillStyle = fill;
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * TAU, rr = (i % 2 ? r * 0.46 : r) * p.s; g.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}
/** 浸食 2〜：屋根のふちに、ハートの飾り綱。エロ味方の東屋は、大きなリボンも */
function hearts(g, G, cx, w, y1, H1, time, inv, ally) {
  const n = 7 + inv * 2, V = vp(G, cx, y1 + 6);
  const pts = Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return V((u - 0.5) * (w + 6), H1 + 1 - 9 * Math.abs(Math.sin(u * Math.PI * 3))); });
  polyline(g, pts, 'rgba(255,170,212,0.9)', Math.max(1, 1.5 * pts[0].s));
  pts.forEach((p, i) => { g.fillStyle = i % 2 ? '#ff7ab8' : '#ffe0ee'; heartPath(g, p.x, p.y + (2 + Math.sin(time * 1.2 + i)) * p.s, 4.6 * p.s); g.fill(); });
  if (!ally) return;
  const p = V(0, H1 + 24);
  g.fillStyle = ally.flag;
  for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + sx * 16 * p.s, p.y - 8 * p.s); g.lineTo(p.x + sx * 16 * p.s, p.y + 8 * p.s); g.closePath(); g.fill(); }
  heart(g, p, 5, '#ffffff');
}
