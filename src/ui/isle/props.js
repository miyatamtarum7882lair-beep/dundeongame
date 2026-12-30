// File: src/ui/isle/props.js
// 浮島の飾り（2026-12-28）：星の火・長椅子・星の灯り・星の木・鉢植え・星の石柱・旅の荷・星のびん・星の小舟・稽古の人形
//   ui/camp3d.js の drawCampRow が、行ごとに呼ぶ。G(wx, wy, h)：ワールド → 画面。点滅はさせない（光は、ゆっくり脈打つだけ）
//   光は北東の空（月）から：東と上が明るく、西が暗い
import { TAU, airGlow, box, boxRim, cyl, footShadow, glowAt, groundGlow, heartPath, poly, polyline, ring, vp } from '../camp3dKit.js';
import { line } from '../drawKit.js';
import { tileHash } from '../mapRealism.js';
import { css, inHaven, isleLook, lerp3 } from './tint.js';

const M = { top: '#f6f2ff', front: '#cfc8e6', side: '#aaa2cc', dark: '#8d84b4' };
const GOLD = '#e6c26a', GOLD_D = '#a07c34';
const rgb = (c) => c.map(Math.round).join(',');
const mid = (s, T) => ({ cx: s.x * T + T / 2, cy: s.y * T + T / 2 });

export function starShape(g, p, r, fill, rot = 0, inner = 0.46, n = 5) {
  g.fillStyle = fill;
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = rot - Math.PI / 2 + (i / (n * 2)) * TAU, rr = (i % 2 ? r * inner : r) * p.s; g.lineTo(p.x + Math.cos(a) * rr, p.y + Math.sin(a) * rr); }
  g.closePath(); g.fill();
}

/** 星の火：白い石の火皿の上で、落ちてきた星が燃えている。浸食 3〜で桃色 */
function starfire(g, G, s, T, time, inv) {
  const { cx, cy } = mid(s, T), L = isleLook(inv);
  const fire = rgb(L.fire), core = rgb(L.fireCore);
  const hv = inHaven();
  groundGlow(g, G(cx, cy + 4, 0), hv ? 130 : 170, fire, (hv ? 0.09 : 0.13) + 0.015 * Math.sin(time * 1.4), 0.4);
  cyl(g, G, cx, cy, 25, 22, 0, 7, ['#efeaf9', '#9f96c4'], M.top, 18);
  cyl(g, G, cx, cy, 10, 8, 7, 22, ['#efeaf9', '#9f96c4'], null, 12);
  cyl(g, G, cx, cy, 11, 28, 22, 37, ['#fbf8ff', '#a39bc6'], '#b9843c', 22);
  const rim = ring(G, cx, cy, 28, 37.4, 26);
  polyline(g, rim, GOLD, Math.max(1.4, 2.8 * rim[0].s), true);
  // 皿の中の、星のかけらの熾火
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 5 + (i % 3) * 7, p = G(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 38.5); starShape(g, p, 4.4, i % 2 ? css(L.fire) : css(L.fireCore), a); }
  const h = 66 + 2.6 * Math.sin(time * 1.2);
  const c = G(cx, cy, h), k = c.s;
  g.save();
  g.globalCompositeOperation = 'lighter';
  glowAt(g, c.x, c.y, 84 * k, fire, 0.3 + 0.03 * Math.sin(time * 1.7));
  // 炎の舌（星をつつむ）
  for (let i = 0; i < 6; i++) {
    const u = i / 6, sw = Math.sin(time * 2.1 + i * 1.9) * 5, w = 15 - 1.2 * i;
    const b = G(cx + (i - 2.5) * 5.4, cy + 2, 42), t = G(cx + (i - 2.5) * 3.2 + sw, cy, 88 + 20 * Math.sin(time * 1.5 + i * 2.3) - 10 * Math.abs(i - 2.5));
    g.fillStyle = `rgba(${i % 2 ? fire : core},${(0.17 + 0.05 * u).toFixed(2)})`;
    g.beginPath(); g.moveTo(b.x - w * b.s, b.y); g.quadraticCurveTo(b.x - w * 1.1 * b.s + sw * k, (b.y + t.y) / 2, t.x, t.y); g.quadraticCurveTo(b.x + w * 1.1 * b.s + sw * k, (b.y + t.y) / 2, b.x + w * b.s, b.y); g.closePath(); g.fill();
  }
  g.restore();
  starShape(g, c, 21, css(L.fire), Math.sin(time * 0.5) * 0.14, 0.5);
  starShape(g, c, 15, css(L.fireCore), Math.sin(time * 0.5) * 0.14, 0.52);
  // のぼっていく、小さな星（浸食 3〜はハート）
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 9; i++) {
    const u = (time * 0.16 + i / 9) % 1, a = (Math.sin(u * Math.PI) * 0.85);
    const p = G(cx + Math.sin(time * 0.6 + i * 2.2) * (9 + 14 * u), cy + Math.cos(i * 1.7) * 7, 74 + u * 118);
    const col = `rgba(${i % 3 ? core : fire},${a.toFixed(2)})`;
    if (inv >= 3) { g.fillStyle = col; heartPath(g, p.x, p.y, (3.6 - 1.4 * u) * p.s); g.fill(); } else starShape(g, p, 3.6 - 1.6 * u, col, i, 0.36, 4);
  }
  g.restore();
}

/** 白い石の長椅子（火のほうを向く。南北に長い）：桃色の座ぶとん */
function bench(g, G, s, T) {
  const { cx } = mid(s, T), y0 = s.y * T + 7, y1 = (s.y + 1) * T - 7;
  for (const y of [y0 + 5, y1 - 11]) box(g, G, cx - 13, y, cx + 13, y + 7, 0, 15, M.front, M.side, M.dark);
  boxRim(g, G, cx - 16, y0, cx + 16, y1, 15, 21, M.top, M.front, M.side, GOLD);
  boxRim(g, G, cx - 13, y0 + 3, cx + 13, y1 - 3, 21, 26, '#ffb9d8', '#e080ae', '#c46a98', '#ffe0ee');
}

/** 星の灯り：白い柱の先に、星を抱いた輪 */
function lamp(g, G, s, T, time, inv) {
  const { cx, cy } = mid(s, T), L = isleLook(inv), col = rgb(L.lamp);
  footShadow(g, G, cx, cy + 3, 15, 8, 0.24);
  cyl(g, G, cx, cy, 11, 9, 0, 9, ['#efeaf9', '#9f96c4'], M.top, 12);
  cyl(g, G, cx, cy, 3.6, 2.6, 9, 96, ['#fbf8ff', '#9f96c4'], null, 8);
  cyl(g, G, cx, cy, 4.8, 4.8, 48, 53, [GOLD, GOLD_D], '#fff0c0', 8);
  const V = vp(G, cx, cy), c = V(0, 113);
  airGlow(g, c, 60, col, 0.26 + 0.03 * Math.sin(time * 1.1 + s.x * 2 + s.y));
  // 三日月の輪に、星
  g.strokeStyle = GOLD; g.lineWidth = Math.max(1.4, 3.4 * c.s);
  g.beginPath(); g.arc(c.x, c.y, 15 * c.s, -0.15 * Math.PI, 1.22 * Math.PI); g.stroke();
  starShape(g, c, 10.5, css(L.lamp), 0.12 * Math.sin(time * 0.7 + s.x));
  starShape(g, c, 6.5, '#ffffff', 0.12 * Math.sin(time * 0.7 + s.x), 0.5);
}

/** 星の木：白い幹・うす紫と桃色の花の雲・枝先に光る星の実 */
const BLOBS = [[0, 118, 34], [-24, 104, 25], [24, 106, 26], [-10, 138, 24], [14, 140, 22], [-34, 116, 17], [36, 122, 18]];
function starTree(g, G, s, T, time, inv) {
  const { cx, cy } = mid(s, T), L = isleLook(inv), v = tileHash(s.x, s.y, 7931);
  footShadow(g, G, cx, cy + 4, 30, 15, 0.28);
  const V = vp(G, cx, cy), b = V(0, 0), k = b.s;
  // 幹（2 本によじれる）と枝
  for (const [u0, u1, u2, w, col] of [[-3, -7, 4, 7, '#cfc4de'], [4, 7, -6, 6, '#f1ebf9']]) {
    const p0 = V(u0, 0), p1 = V(u1, 46), p2 = V(u2, 96);
    g.strokeStyle = col; g.lineCap = 'round'; g.lineWidth = Math.max(2, w * k);
    g.beginPath(); g.moveTo(p0.x, p0.y); g.quadraticCurveTo(p1.x, p1.y, p2.x, p2.y); g.stroke();
  }
  for (const [u, h, u2, h2] of [[-2, 66, -26, 100], [3, 72, 28, 104], [0, 84, 4, 128]]) line(g, V(u, h), V(u2, h2), '#d8cee6', Math.max(1.4, 3.4 * k));
  // 花の雲：影 → まん中 → 明るい上
  const sway = Math.sin(time * 0.6 + v * 6) * 2;
  const deep = css(lerp3([128, 106, 186], [196, 94, 154], L.k)), base = css(lerp3([188, 164, 226], [244, 148, 196], L.k)), lit = css(lerp3([232, 208, 244], [255, 206, 228], L.k));
  for (const [dx, dy, col, f] of [[-3, -8, deep, 1.03], [0, 0, base, 1], [5, 8, lit, 0.68]]) {
    g.fillStyle = col;
    g.beginPath();
    for (const [u, h, r] of BLOBS) { const p = V(u + dx + sway * (h / 140), h + dy); g.moveTo(p.x + r * f * p.s, p.y); g.arc(p.x, p.y, r * f * p.s, 0, TAU); }
    g.fill();
  }
  g.fillStyle = 'rgba(255,255,255,0.75)';   // こまかい花
  g.beginPath();
  for (let i = 0; i < 34; i++) { const B = BLOBS[i % BLOBS.length], a = tileHash(i, s.x, 7932) * TAU, r = B[2] * 0.85 * tileHash(i, s.y, 7933) ** 0.5, p = V(B[0] + Math.cos(a) * r + sway, B[1] + Math.sin(a) * r); g.moveTo(p.x + 1.7 * p.s, p.y); g.arc(p.x, p.y, 1.7 * p.s, 0, TAU); }
  g.fill();
  for (let i = 0; i < 5; i++) {   // 星の実
    const [u, h] = [[-30, 92], [-6, 100], [20, 90], [34, 108], [-20, 128]][i], p = V(u + sway, h + Math.sin(time * 0.8 + i * 2) * 1.2);
    airGlow(g, p, 16, rgb(L.lamp), 0.36);
    starShape(g, p, 5.4, css(L.lamp), i);
  }
}

/** 鉢植え：金のふちの白い鉢に、星の花 */
function planter(g, G, s, T, time, inv) {
  const { cx, cy } = mid(s, T), L = isleLook(inv);
  footShadow(g, G, cx, cy + 4, 22, 11, 0.26);
  cyl(g, G, cx, cy, 12, 19, 0, 24, ['#fbf8ff', '#a39bc6'], '#3c4a7c', 16);
  const R = ring(G, cx, cy, 19, 24.4, 20);
  polyline(g, R, GOLD, Math.max(1.2, 2.4 * R[0].s), true);
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, r = 3 + (i % 4) * 4.4, h = 34 + 13 * tileHash(i, s.x + s.y, 7934) - r * 0.5;
    const p0 = G(cx + Math.cos(a) * r * 0.5, cy + Math.sin(a) * r * 0.5, 24), p = G(cx + Math.cos(a) * r * 1.25 + Math.sin(time * 0.8 + i) * 0.8, cy + Math.sin(a) * r, h);
    line(g, p0, p, i % 2 ? '#6d8dbb' : '#4d6a9c', Math.max(1, 2 * p.s));
    if (i % 5 === 0) airGlow(g, p, 13, rgb(L.lamp), 0.3);
    starShape(g, p, 5.8, ['#ffffff', '#d4e4ff', '#ffc6e2'][i % 3], i);
    g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(p.x, p.y, 1.5 * p.s, 0, TAU); g.fill();
  }
}

/** 星の石柱（魔法陣を囲む）：先のとがった白い柱。面に、ゆっくり光るハートの刻み */
function obelisk(g, G, s, T, time) {
  const { cx, cy } = mid(s, T), h = 74 + ((s.x + s.y) % 3) * 7;
  footShadow(g, G, cx, cy + 4, 17, 9, 0.28);
  boxRim(g, G, cx - 14, cy - 11, cx + 14, cy + 11, 0, 8, M.top, M.front, M.side, GOLD);
  const camX = G.camX0 ?? 0, b = 9, t = 6, y0 = cy - 7, y1 = cy + 7, ty = cy + 4.6, tb = cy - 4.6;
  const F = [G(cx - b, y1, 8), G(cx + b, y1, 8), G(cx + t, ty, h), G(cx - t, ty, h)];
  if (camX > cx + b) poly(g, [F[1], G(cx + b, y0, 8), G(cx + t, tb, h), F[2]], M.side);
  if (camX < cx - b) poly(g, [F[0], G(cx - b, y0, 8), G(cx - t, tb, h), F[3]], M.side);
  poly(g, F, M.front);
  poly(g, [F[1], F[2], G(cx + t - 2.4, ty, h), G(cx + b - 3, y1, 8)], '#efeaf9');
  poly(g, [F[3], F[2], G(cx, cy, h + 13)], M.top);
  const p = G(cx, y1 - 1, h * 0.6), a = 0.62 + 0.18 * Math.sin(time * 1.1 + s.x + s.y);
  airGlow(g, p, 20, '255,140,204', 0.28 + 0.1 * Math.sin(time * 1.1 + s.x + s.y));
  g.fillStyle = `rgba(255,110,184,${a.toFixed(2)})`;
  heartPath(g, p.x, p.y, 5.6 * p.s); g.fill();
}

/** 旅の荷：革の旅かばんを積んだ山 */
function trunks(g, G, s, T) {
  const x = s.x * T, y = s.y * T;
  const bag = (x0, y0, x1, y1, h0, h1, top, front, side) => {
    boxRim(g, G, x0, y0, x1, y1, h0, h1, top, front, side, null);
    for (const u of [0.22, 0.78]) { const px = x0 + (x1 - x0) * u; line(g, G(px, y1 + 0.3, h0), G(px, y1 + 0.3, h1), GOLD, Math.max(1.2, 2.6 * G(px, y1, 0).s)); line(g, G(px, y0, h1 + 0.3), G(px, y1, h1 + 0.3), GOLD, Math.max(1.2, 2.6 * G(px, y1, 0).s)); }
    const l = G((x0 + x1) / 2, y1 + 0.5, h1 - 6); g.fillStyle = '#fff0c0'; g.fillRect(l.x - 3 * l.s, l.y - 3 * l.s, 6 * l.s, 6 * l.s);
  };
  footShadow(g, G, x + T / 2, y + T / 2 + 4, 30, 14, 0.26);
  bag(x + 6, y + 14, x + 52, y + 50, 0, 26, '#8a6a9a', '#6a4c7c', '#523a62');
  bag(x + 12, y + 18, x + 46, y + 46, 26, 45, '#e08ab0', '#b85f88', '#96486e');
  bag(x + 34, y + 38, x + 60, y + 60, 0, 19, '#7f96d8', '#5a70b4', '#445694');
}

/** 星のびん：大きなガラスのびんに、つかまえた星くず */
function starJar(g, G, s, T, time, inv) {
  const { cx, cy } = mid(s, T), L = isleLook(inv);
  footShadow(g, G, cx, cy + 4, 20, 10, 0.26);
  cyl(g, G, cx, cy, 17, 17, 0, 6, [GOLD, GOLD_D], '#ffe9b0', 14);
  const V = vp(G, cx, cy), k = V(0, 0).s, c = V(0, 28);
  airGlow(g, c, 48, rgb(L.lamp), 0.4 + 0.04 * Math.sin(time * 1.2));
  const wall = [V(-15, 6), V(-17, 34), V(-9, 46), V(-9, 51), V(9, 51), V(9, 46), V(17, 34), V(15, 6)];
  poly(g, wall, 'rgba(120,140,220,0.32)', 'rgba(240,246,255,0.85)', Math.max(1, 1.6 * k));
  for (let i = 0; i < 11; i++) { const p = V(-10 + 20 * tileHash(i, 1, 7935) + 2 * Math.sin(time * 0.7 + i * 2), 11 + 24 * tileHash(i, 2, 7935) + 2 * Math.sin(time * 0.9 + i)); starShape(g, p, 3 + 2 * tileHash(i, 3, 7935), i % 3 ? css(L.lamp) : '#ffd0ea', i); }
  poly(g, [V(-12, 36), V(-13, 14), V(-10, 14), V(-9, 36)], 'rgba(255,255,255,0.5)');
  cyl(g, G, cx, cy, 10, 9, 51, 58, ['#d8b48a', '#8a6446'], '#efd3ac', 12);
}

/** 星の小舟：雲の上に浮かんで、ゆっくり揺れる。帆は、たたんだ星の旗 */
function boat(g, G0, s, T, time) {
  const cx = (s.x + s.w / 2) * T - 6, cy = (s.y + s.h / 2) * T;
  const bob = -16 + 3.4 * Math.sin(time * 0.7), tilt = 0.03 * Math.sin(time * 0.55 + 1);
  const G = (x, y, h = 0) => G0(x, y, h + bob + (x - cx) * tilt);
  G.camX0 = G0.camX0;
  const Lh = T * 1.12, B = T * 0.44;   // 半分の長さ・はば
  const hull = (u, side, f) => G(cx + u * Lh, cy + side * B * (1 - u * u) ** 0.62 * f, 24 + 20 * u ** 4 - 0);
  const side = (sg) => { const p = []; for (let i = 0; i <= 14; i++) p.push(hull(i / 7 - 1, sg, 1)); return p; };
  const keel = []; for (let i = 0; i <= 14; i++) { const u = i / 7 - 1; keel.push(G(cx + u * Lh * 0.8, cy + B * 0.32, -4 + 16 * u ** 4)); }
  // 雲に落ちる影と、舟のまわりの雲
  const n = side(-1), f = side(1);
  poly(g, [...n, ...f.slice().reverse()], '#6b4d7e');   // 中
  poly(g, [...n, ...n.map((p) => ({ x: p.x, y: p.y + 9 * p.s })).reverse()], '#8a6a9c');
  poly(g, [...f, ...keel.slice().reverse()], '#efe8f8');   // 手前の横腹
  poly(g, [...f.map((p, i) => ({ x: p.x + (keel[i].x - p.x) * 0.55, y: p.y + (keel[i].y - p.y) * 0.55 })), ...keel.slice().reverse()], '#b9aed8');
  polyline(g, f, GOLD, Math.max(1.6, 4 * f[7].s));
  polyline(g, n, GOLD, Math.max(1.2, 3 * n[7].s));
  // 座る板と、桃色のクッション
  for (const u of [-0.42, 0.42]) box(g, G, cx + u * Lh - 9, cy - B * 0.72, cx + u * Lh + 9, cy + B * 0.72, 16, 20, '#f6f2ff', '#cfc8e6', '#aaa2cc');
  // 帆柱と、三日月の飾り・星の旗
  const m0 = G(cx, cy, 14), m1 = G(cx, cy, 128);
  line(g, m0, m1, '#e4dcf2', Math.max(2, 5 * m0.s));
  const sw = Math.sin(time * 0.9) * 4;
  poly(g, [G(cx + 2, cy, 118), G(cx + 46 + sw, cy, 100), G(cx + 50 + sw, cy, 44), G(cx + 2, cy, 36)], '#8f86d8');
  poly(g, [G(cx + 2, cy, 118), G(cx + 46 + sw, cy, 100), G(cx + 47 + sw, cy, 90), G(cx + 2, cy, 106)], '#b7aef0');
  const fs = G(cx + 25 + sw / 2, cy, 74);
  starShape(g, fs, 13, '#fff3c8', 0.1 * Math.sin(time * 0.8));
  const tp = G(cx, cy, 140);
  airGlow(g, tp, 34, '255,236,180', 0.5);
  g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(tp.x, tp.y, 9 * tp.s, 0.35 * Math.PI, 1.55 * Math.PI); g.arc(tp.x + 5 * tp.s, tp.y - 1.4 * tp.s, 7.4 * tp.s, 1.45 * Math.PI, 0.42 * Math.PI, true); g.closePath(); g.fill();
  // もやい綱（島の縁へ）
  const r0 = hull(-0.96, 0, 0), r1 = G0(cx - Lh - 26, cy + 6, 14);
  g.strokeStyle = '#e8d8b0'; g.lineWidth = Math.max(1, 1.8 * r0.s);
  g.beginPath(); g.moveTo(r0.x, r0.y); g.quadraticCurveTo((r0.x + r1.x) / 2, Math.max(r0.y, r1.y) + 14 * r0.s, r1.x, r1.y); g.stroke();
}

/** 稽古の人形：白木の柱に、綿の胴と頭（胸に、的のハート） */
function dummy(g, G, s, T) {
  const { cx, cy } = mid(s, T);
  footShadow(g, G, cx, cy + 3, 18, 9, 0.28);
  cyl(g, G, cx, cy, 14, 12, 0, 7, ['#efeaf9', '#9f96c4'], M.top, 12);
  const V = vp(G, cx, cy), k = V(0, 0).s;
  line(g, V(0, 7), V(0, 78), '#c8b498', Math.max(3, 8 * k));
  line(g, V(-25, 60), V(25, 60), '#d8c6aa', Math.max(2, 6 * k));
  for (const u of [-25, 25]) { const p = V(u, 60); g.fillStyle = '#f2ead8'; g.beginPath(); g.arc(p.x, p.y, 5.4 * p.s, 0, TAU); g.fill(); }
  poly(g, [V(-14, 68), V(14, 68), V(11, 30), V(-11, 30)], '#f2ead8', '#b8a586', Math.max(1, 1.4 * k));
  const h = V(0, 82);
  g.fillStyle = '#f8f1e2'; g.beginPath(); g.ellipse(h.x, h.y, 11 * h.s, 12.5 * h.s, 0, 0, TAU); g.fill();
  g.strokeStyle = '#b8a586'; g.lineWidth = Math.max(1, 1.4 * k); g.stroke();
  const c = V(0, 52);
  g.fillStyle = '#ff9cc4'; heartPath(g, c.x, c.y, 7 * c.s); g.fill();
}

const PROPS = { starfire, bench, lamp, starTree, planter, obelisk, trunks, starJar, boat, dummy };
export const ISLE_KINDS = new Set(Object.keys(PROPS));
export function drawIsleProp(g, G, s, T, time, inv) {
  PROPS[s.kind](g, G, s, T, time, inv);
}
