// File: src/ui/domain/stages.js
// 女の子の蜜室が開くときの見せ場（2026-12-30。docs/girl-domains.md）：どの子が何を出すかは data/domainStages.js。ものの絵は things.js・props.js
//   ACTS[動き](X, もの)：まん中から dx, dy マス・高さ h の点を X.W で画面に写して描く。t は 0〜SHOW 秒（閉じるときは、逆に進む）
//   床に描く動き（FLOOR_ACTS）は、キャラの足の下（battleFx の under）・ほかは over（キャラの形で抜いて描くので、だれも隠れない）
//   点滅・画面の揺れは無し。体の一部は描かない
import { DOMAIN_OPEN } from '../../data/domainLooks.js';
import { clamp01, smooth } from '../../core/util.js';
import { TAU, css, dark, light, mix, rnd } from './kit.js';
import { lookOfZone } from './looks.js';
import { drawBit, hasThing, thingArt } from './things.js';
import { FOOT, PROP_H, PROP_W } from './props.js';

const T = 64, SHOW = DOMAIN_OPEN.show;
export const FLOOR_ACTS = new Set(['draw', 'stamp', 'flip']);
/** a〜b で現れ、c〜d で消える */
const env = (t, a, b, c, d) => (t <= a || t >= d ? 0 : t < b ? smooth((t - a) / (b - a)) : t > c ? 1 - smooth((t - c) / (d - c)) : 1);
const lerp = (a, b, k) => a + (b - a) * k;
const easeOutBack = (k) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;   // 少し行きすぎて、もどる
const tint = (P, i) => [P.bloom, light(P.glow, 0.2), light(P.col, 0.25), '#ffffff'][i % 4];

// ---- 部品 ----
/** 立てた絵を、床の (dx, dy) に置く。size：はば（マス）・up：床から出ている割合（1 で全部） */
function put(X, name, dx, dy, size, { h = 0, a = 1, up = 1, rot = 0, sx = 1, sy = 1 } = {}) {
  const im = thingArt(X.P, name), p = a > 0.01 && up > 0.01 ? X.W(dx, dy, h) : null;
  if (!im || !p) return;
  const { g } = X, w = size * T * p.s, H = w * (PROP_H / PROP_W), foot = H * (1 - FOOT / PROP_H);
  g.save();
  g.globalAlpha *= a;
  g.translate(p.x, p.y);
  if (rot) g.rotate(rot);
  g.scale(sx, sy);
  if (up < 1) g.drawImage(im, 0, 0, im.width, im.height * up, -w / 2, foot - H * up, w, H * up);
  else g.drawImage(im, -w / 2, foot - H, w, H);
  g.restore();
}
/** 粒 1 つ */
function bit(X, name, dx, dy, h, size, i, { a = 1, rot = 0 } = {}) {
  const p = a > 0.02 ? X.W(dx, dy, h) : null;
  if (!p) return;
  const { g } = X;
  g.save();
  g.globalAlpha *= a;
  g.translate(p.x, p.y);
  g.rotate(rot);
  drawBit(g, X.P, name, size * p.s, i, tint(X.P, i));
  g.restore();
}
/** 点の列を結ぶ（床の座標） */
function trace(X, pts, w, col, a = 1, { close = false } = {}) {
  const { g } = X, q = pts.map(([x, y, h]) => X.W(x, y, h ?? 0)).filter(Boolean);
  if (q.length < 2 || a <= 0.01) return;
  g.save();
  g.globalAlpha *= a;
  g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round';
  g.lineWidth = Math.max(0.8, w * q[q.length >> 1].s);
  g.beginPath();
  q.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  if (close) g.closePath();
  g.stroke();
  g.restore();
}
const glowTrace = (X, pts, w, col, a) => { trace(X, pts, w * 3.4, col, a * 0.22); trace(X, pts, w * 1.7, col, a * 0.5); trace(X, pts, w * 0.8, light(col, 0.6), a); };
/** 床に落ちた輪 */
function ripple(X, dx, dy, r, col, a, w = 4) { const pts = []; for (let i = 0; i <= 28; i++) { const v = (i / 28) * TAU; pts.push([dx + Math.cos(v) * r, dy + Math.sin(v) * r]); } trace(X, pts, w, col, a); }
/** 四隅の面（床の座標） */
function face(X, pts, fill, a = 1, stroke = null, w = 2) {
  const { g } = X, q = pts.map(([x, y, h]) => X.W(x, y, h ?? 0));
  if (q.some((p) => !p) || a <= 0.01) return;
  g.save();
  g.globalAlpha *= a;
  g.beginPath();
  q.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); }
  if (stroke) { g.strokeStyle = stroke; g.lineWidth = w * q[0].s; g.stroke(); }
  g.restore();
}
/** もやの玉の絵（色ごとに 1 枚。玉ごとに色の移り変わりを作り直すと、もやの多い子の幕だけ重い） */
const PUFFS = new Map(), PUFF = 128;
function puffArt(col) {
  let cv = PUFFS.get(col);
  if (cv) return cv;
  if (PUFFS.size > 40) PUFFS.clear();
  cv = document.createElement('canvas');
  cv.width = cv.height = PUFF;
  const g = cv.getContext('2d'), c = PUFF / 2, d = g.createRadialGradient(c, c, c * 0.1, c, c, c);
  d.addColorStop(0, css(col, 0.85)); d.addColorStop(0.6, css(col, 0.4)); d.addColorStop(1, css(col, 0));
  g.fillStyle = d;
  g.fillRect(0, 0, PUFF, PUFF);
  PUFFS.set(col, cv);
  return cv;
}
/** やわらかい、もやの玉 */
function puff(X, dx, dy, h, r, col, a) {
  const p = a > 0.01 ? X.W(dx, dy, h) : null;
  if (!p) return;
  const { g } = X, R = r * p.s, was = g.globalAlpha;
  g.globalAlpha = was * Math.min(1, a);
  g.drawImage(puffArt(col), p.x - R, p.y - R, R * 2, R * 2);
  g.globalAlpha = was;
}
/** 床の上に寝かせて描く（dx, dy が、まん中。1 マス＝64 の紙） */
function onFloor(X, dx, dy, fn, a = 1) {
  const p = X.W(dx, dy), e = X.W(dx + 0.5, dy), w = X.W(dx - 0.5, dy), n = X.W(dx, dy - 0.5), s = X.W(dx, dy + 0.5);
  if (!p || !e || !w || !n || !s || a <= 0.01) return;
  const { g } = X;
  g.save();
  g.globalAlpha *= a;
  g.transform((e.x - w.x) / T, (e.y - w.y) / T, (s.x - n.x) / T, (s.y - n.y) / T, p.x, p.y);
  fn(g);
  g.restore();
}

// ---- 開く幕・扉（奥のふち） ----
const CLOTH = {
  curtain: (P) => ({ c: P.wallCol, trim: P.trim, a: 0.96, H: 250 }),
  canopy: (P) => ({ c: light(P.bloom, 0.45), trim: P.trim, a: 0.72, H: 230 }),
  veil: (P) => ({ c: light(P.glow, 0.25), trim: P.trim, a: 0.5, H: 240 }),
  clinic: () => ({ c: '#dff4f0', trim: '#a8b8c8', a: 0.94, H: 210 })
};
function openCloth(X, S, k, a) {
  const { R } = X, y = -R + 0.7, n = 9, gather = lerp(1, 0.2, k);
  for (const side of [-1, 1]) for (let i = 0; i < n; i++) {   // まん中から、ふちへ寄っていく。ひだは、だんだん深く
    const x0 = side * (R - (R * gather * (n - i)) / n), x1 = side * (R - (R * gather * (n - i - 1)) / n), shade = i % 2 ? dark(S.c, 0.1 + 0.16 * k) : light(S.c, 0.14), sway = 7 * Math.sin(X.t * 3 + i);
    face(X, [[x0, y, S.H], [x1, y, S.H], [x1, y, 4 + sway * 0.3], [x0, y, 4 - sway * 0.3]], shade, a * S.a);
    face(X, [[x0, y, 16], [x1, y, 16], [x1, y, 7], [x0, y, 7]], S.trim, a * S.a);
  }
  face(X, [[-R - 0.2, y, S.H + 16], [R + 0.2, y, S.H + 16], [R + 0.2, y, S.H - 14], [-R - 0.2, y, S.H - 14]], dark(S.c, 0.06), a * S.a, S.trim, 2.4);
}
const OPEN = {
  cloud(X, k, a) { for (const side of [-1, 1]) for (let i = 0; i < 16; i++) puff(X, side * (0.3 + 3.4 * rnd(i, 1) * (1 - 0.4 * k) + 3.4 * k), -X.R + 0.4 + 2.6 * rnd(i, 2), 30 + 150 * rnd(i, 3), 90 + 50 * rnd(i, 4), i % 3 ? '#ffffff' : light(X.P.glow, 0.4), a * (0.72 - 0.3 * k)); },
  wings(X, k, a) {   // 羽根だけでできた、大きな翼が、奥でひらく
    const p = X.W(0, -X.R + 1.2, 60);
    if (!p) return;
    const { g, P } = X;
    for (const side of [-1, 1]) for (let j = 2; j >= 0; j--) for (let i = 0; i < 9; i++) {
      const v = lerp(1.35, -0.55 + i * 0.2, k), len = (150 - 34 * j + 8 * (8 - i)) * p.s;
      g.save(); g.globalAlpha *= a * 0.95; g.translate(p.x + side * 14 * p.s, p.y); g.scale(side, 1); g.rotate(v);
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(len * 0.5, -15 * p.s, len, 0); g.quadraticCurveTo(len * 0.5, 15 * p.s, 0, 0);
      g.fillStyle = mix('#ffffff', P.col, 0.12 * j + 0.03 * i); g.fill(); g.strokeStyle = css(P.wallCol, 0.35); g.lineWidth = 1.2; g.stroke(); g.restore();
    }
  },
  shoji(X, k, a) {
    const y = -X.R + 0.7, w = X.R / 2, H = 200;
    for (const side of [-1, 1]) for (const j of [1, 0]) {
      const x0 = side * (j * w + (1 - j) * w * 0.94 * k + (j ? 0 : 0)), x1 = x0 + side * w;
      face(X, [[x0, y, H], [x1, y, H], [x1, y, 0], [x0, y, 0]], '#fff6dc', a * 0.96, '#5a3424', 6);
      for (let i = 1; i < 4; i++) trace(X, [[lerp(x0, x1, i / 4), y, H], [lerp(x0, x1, i / 4), y, 34]], 2.4, '#6a4434', a);
      for (let i = 1; i < 6; i++) trace(X, [[x0, y, 34 + i * 28], [x1, y, 34 + i * 28]], 2.2, '#6a4434', a);
      face(X, [[x0, y, 34], [x1, y, 34], [x1, y, 0], [x0, y, 0]], '#8a5a3a', a);
    }
  },
  shutter(X, k, a) { const y = -X.R + 0.7, n = 11, H = 210; for (let i = Math.floor(k * n); i < n; i++) { const h0 = H - (i - k * n) * (H / n), h1 = Math.max(0, h0 - H / n + 1.5); face(X, [[-X.R, y, Math.min(H, h0)], [X.R, y, Math.min(H, h0)], [X.R, y, h1], [-X.R, y, h1]], i % 2 ? '#a8b0c4' : '#c0c8d8', a); } face(X, [[-X.R, y, H + 26], [X.R, y, H + 26], [X.R, y, H], [-X.R, y, H]], X.P.bloom, a, '#ffffff', 2); },
  door(X, k, a) {
    const y = -X.R + 0.7, W0 = 1.9, H = 220, w = mix('#7a4a34', X.P.wallCol, 0.4), v = 1.25 * k;
    face(X, [[-W0 - 0.25, y, H + 16], [W0 + 0.25, y, H + 16], [W0 + 0.25, y, 0], [-W0 - 0.25, y, 0]], dark(w, 0.5), a, X.P.trim, 5);
    face(X, [[-W0, y, H], [W0, y, H], [W0, y, 0], [-W0, y, 0]], light(X.P.glow, 0.5), a * (0.25 + 0.7 * k));
    for (const side of [-1, 1]) {   // 手前へ、開いてくる
      const xe = side * (W0 - W0 * Math.cos(v)), ye = y + W0 * Math.sin(v), P4 = (u0, u1, h0, h1) => [[lerp(side * W0, xe, u0), lerp(y, ye, u0), h1], [lerp(side * W0, xe, u1), lerp(y, ye, u1), h1], [lerp(side * W0, xe, u1), lerp(y, ye, u1), h0], [lerp(side * W0, xe, u0), lerp(y, ye, u0), h0]];
      face(X, P4(0, 1, 0, H), light(w, 0.08), a, dark(w, 0.6), 2.4);
      for (const [h0, h1] of [[18, 92], [108, 196]]) face(X, P4(0.18, 0.82, h0, h1), dark(w, 0.12), a, css(X.P.trim, 0.8), 2);
    }
  }
};

// ---- 渡るもの（空中を、ふちからふちへ） ----
const sag = (A, B, u, d) => [lerp(A[0], B[0], u), lerp(A[1], B[1], u), lerp(A[2], B[2], u) - d * 4 * u * (1 - u)];
/** A から B へ、k まで伸びた線の点 */
const reach = (A, B, k, d, n = 18) => Array.from({ length: Math.max(2, Math.ceil(n * k) + 1) }, (_, i, all) => sag(A, B, Math.min(k, (i / (n)) * 1), d));
const STRAND = {
  neon: { n: 6, d: 0, fn: (X, A, B, k, a, i) => glowTrace(X, reach(A, B, k, 0, 4), 4, [X.P.bloom, '#7ae0ff', '#ffe070', '#c890ff'][i % 4], a) },
  thread: { n: 14, d: 4, fn: (X, A, B, k, a, i) => trace(X, reach(A, B, k, 4), 1.6, i % 2 ? '#ffe8f2' : X.P.glow, a * 0.9) },
  lace: { n: 7, d: 14, fn(X, A, B, k, a) { const p = reach(A, B, k, 14, 26); trace(X, p, 2.6, '#fff2f8', a); trace(X, p.map(([x, y, h], i) => [x, y, h - (i % 2 ? 14 : 3)]), 2, '#fff2f8', a * 0.9); } },
  ribbon: { n: 5, d: 30, fn: (X, A, B, k, a, i) => { const p = reach(A, B, k, 30, 26).map(([x, y, h], j) => [x, y, h + 13 * Math.sin(j * 0.7 + X.t * 5 + i)]); trace(X, p, 12, dark(tint(X.P, i), 0.18), a); trace(X, p, 7, light(tint(X.P, i), 0.2), a); } },
  cloth: { n: 4, d: 26, fn: (X, A, B, k, a, i) => { const p = reach(A, B, k, 26, 22); trace(X, p, 30, dark(X.P.deepCol, 0.25), a); trace(X, p.map(([x, y, h]) => [x, y, h + 4]), 20, light(X.P.deepCol, 0.18), a); void i; } },
  tape: { n: 6, d: 0, fn(X, A, B, k, a, i) { const p = reach(A, B, k, 0, 4); trace(X, p, 17, dark(X.P.base, 0.4), a); trace(X, p, 11, i % 2 ? X.P.bloom : light(X.P.base, 0.18), a); const e = p[p.length - 1]; bit(X, 'star', e[0], e[1], e[2], 9, 3, { a: k < 1 ? a : 0 }); } },
  chain: { n: 5, d: 24, fn(X, A, B, k, a) { const { g } = X, p = reach(A, B, k, 24, 26); p.forEach(([x, y, h], i) => { const q = X.W(x, y, h), r = p[i + 1] && X.W(...p[i + 1]); if (!q || !r) return; g.save(); g.globalAlpha *= a; g.translate((q.x + r.x) / 2, (q.y + r.y) / 2); g.rotate(Math.atan2(r.y - q.y, r.x - q.x)); const L = Math.hypot(r.x - q.x, r.y - q.y) * 0.64; for (const [w, c] of [[6, dark(X.P.trim, 0.55)], [3, light(X.P.trim, 0.35)]]) { g.beginPath(); g.ellipse(0, 0, L, i % 2 ? L * 0.5 : L * 0.16, 0, 0, TAU); g.strokeStyle = c; g.lineWidth = w * q.s; g.stroke(); } g.restore(); }); } },
  rope: { n: 3, d: 34, fn(X, A, B, k, a) { const p = reach(A, B, k, 34, 30); trace(X, p, 15, '#b08a4c', a); trace(X, p, 10, '#ecd6a0', a); p.forEach(([x, y, h], i) => { if (i % 2) trace(X, [[x, y, h + 6], [x + 0.06, y, h - 6]], 2.4, '#a87c40', a); if (i % 7 === 4) trace(X, [[x, y, h - 6], [x + 0.14, y, h - 20], [x - 0.02, y, h - 34], [x + 0.12, y, h - 50]], 7, '#ffffff', a); }); } },
  bellrope: { n: 4, d: 30, fn(X, A, B, k, a) { const p = reach(A, B, k, 30, 24); trace(X, p, 11, '#d8404a', a); p.forEach(([x, y, h], i) => { if (i % 2) trace(X, [[x, y, h + 4], [x + 0.08, y, h - 4]], 4, '#fff4e8', a); if (i % 4 === 2) bit(X, 'bell', x, y, h - 18, 13, 0, { a, rot: 0.25 * Math.sin(X.t * 6 + i) }); }); } },
  strap: { n: 3, d: 0, fn(X, A, B, k, a) { const p = reach(A, B, k, 0, 12); trace(X, p, 6, '#dfe4ee', a); p.forEach(([x, y, h], i) => { if (!(i % 2)) return; const w = 0.14 * Math.sin(X.t * 5); trace(X, [[x, y, h], [x + w, y, h - 34]], 4, '#a8783c', a); trace(X, [[x + w - 0.13, y, h - 56], [x + w, y, h - 34], [x + w + 0.13, y, h - 56]], 4.4, '#ffffff', a, { close: true }); }); } },
  laundry: { n: 3, d: 18, fn(X, A, B, k, a, j) { const p = reach(A, B, k, 18, 16); trace(X, p, 3, '#e8d8c0', a); for (let i = 1; i + 2 < p.length; i += 3) { const [x0, y0, h0] = p[i], [x1, y1, h1] = p[i + 2], w = 0.12 * Math.sin(X.t * 4 + i); face(X, [[x0, y0, h0], [x1, y1, h1], [x1 + w, y1, h1 - 78], [x0 + w, y0, h0 - 78]], (i + j) % 2 ? '#ffffff' : light(X.P.bloom, 0.62), a * 0.94, css(X.P.wallCol, 0.4), 1.6); } } },
  goo: { n: 8, d: 34, fn(X, A, B, k, a, i) { const p = reach(A, B, k, 34, 20), c = light(X.P.shine, 0.2); trace(X, p, 9, css(X.P.bloom, 0.8), a * 0.5); trace(X, p, 5, c, a * 0.9); const u = (X.t * 0.6 + i * 0.3) % 1, q = p[Math.floor(u * (p.length - 1))]; bit(X, 'drop', q[0], q[1], q[2] - 10, 8, 3, { a }); } }
};

// ---- なみ（一方から、もう一方へ） ----
const DIRS = { left: [1, 0], right: [-1, 0], north: [0, 1], south: [0, -1] };
const MIST = { steam: ['#fff0f6', 0.55], smoke: ['#8a7a98', 0.75], mist: ['#dfe8ff', 0.5], dark: ['#1a0f2a', 1.15] };
function wave(X, what) {
  const { R, t, P } = X, [ux, uy] = DIRS[X.spread] ?? [1, 0], k = clamp01((t - 0.08) / 1.05), f = lerp(-R - 0.6, R + 0.8, smooth(k)), a = env(t, 0, 0.2, 1.05, 1.55), at = (along, side) => [ux * along - uy * side, uy * along + ux * side];
  if (MIST[what]) {
    const [col, ak] = MIST[what];
    for (let i = 0; i < 34; i++) { const lag = 3.4 * rnd(i, 1) ** 1.6, [x, y] = at(f - lag, (rnd(i, 2) * 2 - 1) * R); if (Math.abs(x) <= R + 1 && Math.abs(y) <= R + 1) puff(X, x, y, 24 + 90 * rnd(i, 3) + 14 * Math.sin(t * 3 + i), 74 + 60 * rnd(i, 4), i % 4 ? col : mix(col, P.bloom, 0.45), a * ak * (1 - lag / 4.6)); }
    return;
  }
  if (what === 'cloth' || what === 'quilt') {   // 大きな布が、波うちながら、かぶさっていく
    const n = 9, m = 8, back = Math.max(-R, f - 5), H = (i, j) => (12 + 74 * Math.sin(Math.PI * clamp01(i / m)) ** 0.8) * (1 - 0.72 * clamp01((k - 0.72) / 0.28)) + 8 * Math.sin(j + t * 6), pt = (i, j) => { const [x, y] = at(lerp(back, Math.min(f, R), i / m), lerp(-R, R, j / n)); return [x, y, H(i, j)]; };
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const c = what === 'quilt' ? [P.bloom, '#fff6fa', light(P.col, 0.35), light(P.trim, 0.25)][(i + 2 * j) % 4] : light(P.bloom, 0.35 + 0.1 * ((i + j) % 2)); face(X, [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], c, a * 0.94, css('#ffffff', 0.6), 1.2); }
    return;
  }
  const water = what === 'water', body = water ? ['#2a84c0', '#6ac8ea', '#e8fcff'] : [dark(P.deepCol, 0.1), mix(P.deepCol, P.shine, 0.35), P.shine], n = 18;
  for (let L = 0; L < 3; L++) {   // 後ろから 3 枚
    const p = f - (2 - L) * 0.55, top = (92 - 20 * (2 - L)) * env(k, -0.01, 0.2, 0.7, 1.02), pts = [];
    if (p < -R - 0.4 || p > R + 0.6) continue;
    for (let i = 0; i <= n; i++) { const [x, y] = at(p + 0.25 * Math.sin(i * 0.9 + L), lerp(-R, R, i / n)); pts.push([x, y, top * (0.78 + 0.22 * Math.sin(i * 1.1 + t * 7 + L * 2))]); }
    face(X, [...pts, ...[...pts].reverse().map(([x, y]) => [x - ux * 0.7, y - uy * 0.7, 0])], body[L === 2 ? 1 : 0], a * (water ? 0.72 : 0.9));
    trace(X, pts, L === 2 ? 8 : 5, body[2], a * 0.95);
  }
  for (let i = 0; i < 16; i++) { const v = (t * 1.5 + rnd(i, 5)) % 1, [x, y] = at(f + 0.2 + 1.1 * v * rnd(i, 6), (rnd(i, 7) * 2 - 1) * R); if (k > 0.02 && k < 0.98) bit(X, water ? 'bubble' : 'drop', x, y, 84 + 60 * v - 150 * v * v, 6 + 5 * rnd(i, 8), water ? 3 : i, { a: a * (1 - v) }); }
}

// ---- 床に描く線 ----
const circle = (r, n = 60, w = 0) => Array.from({ length: n + 1 }, (_, i) => { const v = (i / n) * TAU - Math.PI / 2, q = r * (1 + w * Math.sin(v * 5 + 1) + w * 0.6 * Math.sin(v * 9)); return [Math.cos(v) * q, Math.sin(v) * q]; });
const starPts = (r, n, skip) => Array.from({ length: n + 1 }, (_, i) => { const v = ((i * skip) / n) * TAU - Math.PI / 2; return [Math.cos(v) * r, Math.sin(v) * r]; });
const heartPts = (r) => Array.from({ length: 61 }, (_, i) => { const v = (i / 60) * TAU; return [(r * 16 * Math.sin(v) ** 3) / 16, (-r * (13 * Math.cos(v) - 5 * Math.cos(2 * v) - 2 * Math.cos(3 * v) - Math.cos(4 * v))) / 15]; });
const DRAWN = {
  circle: (P, R) => [[circle(R * 0.92), 7, P.trim, 0], [circle(R * 0.6), 5, '#ffffff', 0.2]],
  shaky: (P, R) => [[circle(R * 0.86, 60, 0.05), 6, P.bloom, 0], [circle(R * 0.56, 60, 0.08), 4, light(P.col, 0.4), 0.25], [starPts(R * 0.6, 5, 2).map(([x, y], i) => [x + 0.25 * Math.sin(i * 3), y + 0.2 * Math.cos(i * 5)]), 4, '#ffe08a', 0.4]],
  heart: (P, R) => [[heartPts(R * 0.9), 9, P.bloom, 0], [heartPts(R * 0.66), 5, '#ffffff', 0.25], [heartPts(R * 0.4), 5, light(P.bloom, 0.4), 0.45]],
  sigil: (P, R) => [[circle(R * 0.95), 7, P.col, 0], [circle(R * 0.8), 3, P.glow, 0.12], [starPts(R * 0.8, 3, 1), 4, light(P.bloom, 0.3), 0.3], [starPts(R * 0.8, 3, 1).map(([x, y]) => [x, -y]), 4, light(P.bloom, 0.3), 0.42], ...Array.from({ length: 6 }, (_, i) => [circle(0.42, 18).map(([x, y]) => [x + Math.sin((i / 6) * TAU) * R * 0.88, y - Math.cos((i / 6) * TAU) * R * 0.88]), 3, '#ffffff', 0.5 + 0.05 * i])],
  track: (P, R) => [0.98, 0.78, 0.58].map((k, i) => [Array.from({ length: 61 }, (_, n) => { const v = (n / 60) * TAU, x = Math.cos(v), y = Math.sin(v); return [R * k * Math.sign(x) * Math.abs(x) ** 0.7, R * k * 0.72 * Math.sign(y) * Math.abs(y) ** 0.8]; }), 6, i ? '#ffffff' : P.trim, 0.14 * i]),
  pulse: (P, R) => [-1.6, 1.2].map((y0, j) => [Array.from({ length: 71 }, (_, i) => { const u = i / 70, b = (u * 3.2) % 1, s = b < 0.12 ? -Math.sin((b / 0.12) * Math.PI) * 0.35 : b < 0.24 ? 1.7 * Math.sin(((b - 0.12) / 0.12) * Math.PI) : b < 0.36 ? -0.8 * Math.sin(((b - 0.24) / 0.12) * Math.PI) : 0; return [lerp(-R, R, u), y0 - s]; }), 6, j ? light(P.bloom, 0.3) : P.bloom, 0.18 * j]),
  math: (P, R) => [[[[-R * 0.9, 1.6], [R * 0.9, 1.6]], 4, '#fffdf2', 0], [[[-2.6, R * 0.85], [-2.6, -R * 0.85]], 4, '#fffdf2', 0.1], [Array.from({ length: 41 }, (_, i) => { const x = lerp(-R * 0.85, R * 0.85, i / 40); return [x, 1.4 - 2.4 * Math.exp(-((x - 0.4) ** 2) / 2.2) + 0.5 * Math.sin(x * 2)]; }), 5, P.bloom, 0.25], [circle(1.1, 30).map(([x, y]) => [x + 2.6, y - 2.6]), 4, '#ffe08a', 0.45], [[[1.5, -2.6], [2.6, -3.7], [3.7, -2.6], [1.5, -2.6]], 4, '#fffdf2', 0.6]]
};
const STAMP = {
  crest(g, P) { for (const [w, c] of [[8, css(P.bloom, 0.35)], [3.4, light(P.bloom, 0.35)]]) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 16); g.bezierCurveTo(-26, -4, -14, -24, 0, -9); g.bezierCurveTo(14, -24, 26, -4, 0, 16); for (const k of [-1, 1]) { g.moveTo(k * 16, -6); g.quadraticCurveTo(k * 34, -20, k * 28, -2); g.moveTo(k * 12, 6); g.quadraticCurveTo(k * 30, 4, k * 22, 16); } g.moveTo(0, 16); g.lineTo(0, 28); g.stroke(); } },
  batsu(g) { g.strokeStyle = '#e8344e'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(-20, -20); g.lineTo(20, 20); g.moveTo(20, -20); g.lineTo(-20, 20); g.stroke(); },
  mark(g, P, i) { g.strokeStyle = '#ff5f7f'; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); if (i % 3 === 2) { g.moveTo(-18, 0); g.lineTo(-4, 16); g.lineTo(22, -18); } else if (i % 3) { g.moveTo(-17, -17); g.lineTo(17, 17); g.moveTo(17, -17); g.lineTo(-17, 17); } else g.ellipse(0, 0, 15, 22, 0, 0, TAU); g.stroke(); },
  claw(g, P) { for (const x of [-19, 0, 19]) { g.beginPath(); g.moveTo(x + 10, -44); g.quadraticCurveTo(x + 6, 0, x - 12, 44); g.quadraticCurveTo(x - 4, 0, x + 10, -44); g.fillStyle = '#1a0a1e'; g.fill(); g.strokeStyle = P.bloom; g.lineWidth = 2.4; g.stroke(); } },
  hanko(g, P, i) { g.strokeStyle = '#e03a50'; g.lineWidth = 5; g.beginPath(); g.arc(0, 0, 25, 0, TAU); g.stroke(); g.font = '900 32px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e03a50'; g.fillText(i % 3 ? '可' : '否', 0, 2); }
};
const ARM = {
  goo: (P) => ({ n: 9, w: 26, c: mix(P.base, P.col, 0.2), hi: P.shine, tip: null }),
  slime: (P) => ({ n: 7, w: 20, c: P.shine, hi: '#ffffff', tip: 'bubble' }),
  ink: () => ({ n: 8, w: 22, c: '#1c1424', hi: '#6a5a80', tip: null }),
  vine: () => ({ n: 8, w: 9, c: '#4a9a50', hi: '#a8e08a', tip: 'rose', leaf: true }),
  tail: (P) => ({ n: 6, w: 17, c: mix(P.col, '#2a1238', 0.35), hi: light(P.glow, 0.2), tip: 'heart' }),
  dragon: () => ({ n: 1, w: 34, c: '#e0a838', hi: '#fff0b0', tip: 'flame', turns: 1.7, spike: true })
};

/** 動きの表。t：秒（0〜SHOW） */
export const ACTS = {
  /** 奥の床から、大きなものが、せり上がる */
  raise(X, what) { const { t, R } = X, k = clamp01((t - 0.1) / 0.6), a = env(t, 0.08, 0.2, 1.35, 1.8), y = -R + 1.1; puff(X, 0, y, 110, 210, X.P.glow, a * 0.5); put(X, what, 0, y, X.main ? 3.7 : 2.6, { up: clamp01(easeOutBack(k)), a, sy: 1 + 0.05 * Math.sin(k * Math.PI), h: 26 * smooth(clamp01((t - 1.35) / 0.45)) }); for (let i = 0; i < 12; i++) bit(X, 'dot', (rnd(i, 1) - 0.5) * 4, y + 0.3, 170 * ((t * 0.8 + rnd(i, 2)) % 1), 4, i, { a: a * 0.8 }); },
  /** 左右に 1 つずつ */
  pair(X, what) { const { t } = X; for (const s of [-1, 1]) { const d = s < 0 ? 0 : 0.14, k = clamp01((t - 0.12 - d) / 0.5), a = env(t, 0.1 + d, 0.22 + d, 1.35, 1.8); put(X, what, s * 3.1, -1.7, X.main ? 2.6 : 2.0, { up: clamp01(easeOutBack(k)), a, rot: s * 0.1 * Math.sin(k * Math.PI) }); } },
  /** まわりに、順ばんに立つ */
  ring(X, what) { const { t, R } = X, n = 12; const list = Array.from({ length: n }, (_, i) => { const v = (i / n) * TAU - Math.PI / 2 + 0.26; return { i, x: Math.cos(v) * (R - 0.35), y: Math.sin(v) * (R - 0.35) }; }).sort((p, q) => p.y - q.y); for (const { i, x, y } of list) { const d = 0.1 + 0.055 * i, k = clamp01((t - d) / 0.38); put(X, what, x, y, X.main ? 1.5 : 1.15, { up: clamp01(easeOutBack(k)), a: env(t, d, d + 0.1, 1.4, 1.85) }); } },
  /** 上から、どんと落ちてくる・つるされて、降りてくる */
  drop(X, what) { const { t, P } = X, hang = HANG[what], k = clamp01((t - 0.06) / 0.42), land = hang ? smooth(k) : k * k, a = env(t, 0.02, 0.12, 1.4, 1.85), y = -1.9, h = lerp(430, hang ?? 0, land), sq = !hang && t > 0.48 ? 0.16 * Math.exp(-(t - 0.48) * 7) * Math.cos((t - 0.48) * 18) : 0, sway = hang ? 0.12 * Math.sin(t * 4) * (1 - 0.3 * t) : 0; if (!hang) for (let i = 0; i < 2; i++) { const q = clamp01((t - 0.48 - 0.1 * i) / 0.55); if (q > 0 && q < 1) ripple(X, 0, y, 0.6 + 3 * q, i ? '#ffffff' : P.bloom, a * (1 - q), 6); } if (hang) trace(X, [[0, y, 520], [0, y, h + 190]], 4, P.trim, a * 0.8); put(X, what, 0, y, X.main ? 3.2 : 2.1, { h, a, sx: 1 + sq, sy: 1 - sq, rot: sway }); },
  /** 扇のように、ひらく */
  fan(X, what) { const { t, R } = X, p = X.W(0, -R + 1.6, 40), k = smooth(clamp01((t - 0.12) / 0.6)), a = env(t, 0.06, 0.2, 1.35, 1.8), big = BLOOM[what]; if (!p) return; const n = 9; for (let i = 0; i < n; i++) { const v = (i - (n - 1) / 2) * 0.3 * k, { g } = X, L = (big ? 150 : 116) * p.s; g.save(); g.globalAlpha *= a; g.translate(p.x, p.y); g.rotate(v); g.translate(0, -L * (0.4 + 0.6 * k)); drawBit(g, X.P, big ?? what, (big ? 17 : what === 'card' ? 34 : 24) * p.s, i, tint(X.P, i)); g.restore(); } if (big) put(X, big, 0, -R + 1.6, 3.5 * (0.3 + 0.7 * k), { a, h: 6, rot: 0.7 * (1 - k) }); },
  /** 幕・扉が、奥で開く */
  open(X, what) { const k = smooth(clamp01((X.t - 0.34) / 0.75)), a = env(X.t, 0, 0.22, 1.4, 1.85); if (CLOTH[what]) openCloth(X, CLOTH[what](X.P), k, a); else OPEN[what]?.(X, k, a); },
  /** 一列に、横切っていく */
  march(X, what) {
    const { t, R } = X;
    if (what === 'train') {   // 明かりのついた車両が、奥を走りぬける
      const y = -R + 0.8, a = env(t, 0.02, 0.2, 1.3, 1.7), off = lerp(-R * 3.4, R * 1.2, clamp01(t / 1.5));
      for (let c = 0; c < 3; c++) { const x0 = Math.max(-R - 0.6, off + c * 5.2), x1 = Math.min(R + 0.6, off + c * 5.2 + 5); if (x1 <= x0) continue; face(X, [[x0, y, 176], [x1, y, 176], [x1, y, 16], [x0, y, 16]], '#cfd6e4', a, '#5a6280', 2.4); face(X, [[x0, y, 62], [x1, y, 62], [x1, y, 44], [x0, y, 44]], X.P.bloom, a); for (let w = 0; w < 4; w++) { const a0 = off + c * 5.2 + 0.3 + w * 1.18, a1 = a0 + 0.9; if (a0 >= x0 && a1 <= x1) { face(X, [[a0, y, 152], [a1, y, 152], [a1, y, 84], [a0, y, 84]], '#fff2c0', a, '#5a6280', 1.8); } } }
      return;
    }
    const n = 8; for (let i = 0; i < n; i++) { const d = 0.08 + 0.1 * i, a = env(t, d, d + 0.08, d + 0.75, d + 1.1), x = lerp(-R + 0.5, R - 0.5, i / (n - 1)), y = -1.6 + (i % 2 ? 0.5 : -0.5), hop = 40 * Math.sin(Math.PI * clamp01((t - d) / 0.3)); if (what === 'paw') { bit(X, 'paw', x, y, hop + 10, 26, i, { a, rot: 0.5 }); } else put(X, what, x, y, 1.3, { a, h: hop, up: clamp01((t - d) / 0.2) }); }
  },
  /** まわりを、まわる */
  orbit(X, what) { const { t, R } = X, n = 9, k = smooth(clamp01((t - 0.05) / 1.1)), a = env(t, 0.04, 0.24, 1.3, 1.75), art = thingArt(X.P, what), list = Array.from({ length: n }, (_, i) => { const v = (i / n) * TAU + k * 4.4; return { i, x: Math.cos(v) * lerp(0.5, R * 0.86, k), y: Math.sin(v) * lerp(0.5, R * 0.86, k) }; }).sort((p, q) => p.y - q.y); for (const { i, x, y } of list) { const h = 56 + 46 * Math.sin(k * Math.PI) + 8 * Math.sin(t * 5 + i); if (art) put(X, what, x, y, X.main ? 1.15 : 0.9, { h: h * 0.7, a, rot: 0.16 * Math.sin(t * 4 + i) }); else bit(X, what, x, y, h, 17, i, { a, rot: 0.3 * Math.sin(t * 4 + i) }); } },
  /** 空中を、ふちからふちへ渡る */
  strands(X, what) { const S = STRAND[what], { t, R } = X, flat = what === 'laundry' || what === 'strap' || what === 'rope' || what === 'bellrope' || what === 'cloth'; for (let i = 0; i < S.n; i++) { const d = 0.05 + (0.5 * i) / S.n, k = smooth(clamp01((t - d) / 0.42)), a = env(t, d, d + 0.08, 1.3 + 0.04 * i, 1.75 + 0.02 * i), h = flat ? 170 - 10 * i : 60 + 110 * rnd(i, 21), y = lerp(-R + 0.7, flat ? 0.6 : R - 1.6, S.n > 1 ? i / (S.n - 1) : 0.5), e = flat ? 0 : (rnd(i, 22) - 0.5) * 5, s = i % 2 ? -1 : 1; if (k > 0) S.fn(X, [-s * (R + 0.1), y, h], [s * (R + 0.1), Math.max(-R, Math.min(R - 1, y + e)), h - (flat ? 0 : 50 * (rnd(i, 23) - 0.5))], k, a, i); } },
  /** 半球が、ふくらんで、つつむ */
  dome(X, what) {
    const { t, R, P, g } = X, k = smooth(clamp01((t - 0.05) / 0.8)), a = env(t, 0.03, 0.2, 1.2, 1.75), r = R * lerp(0.15, 1, k), H = r * T * 0.9, L = X.W(-r, 0), Q = X.W(r, 0), top = X.W(0, 0, H);
    if (!L || !Q || !top || a <= 0.01) return;
    const S = { veil: [light(P.glow, 0.2), 0.34], rubber: [light(P.base, 0.1), 0.5], umbrella: [P.bloom, 0.4], light: ['#fff6e0', 0.3] }[what], base = []; for (let i = 0; i <= 20; i++) { const v = (i / 20) * Math.PI, q = X.W(Math.cos(v) * r, Math.sin(v) * r * 0.98); if (q) base.push(q); }
    const cy = L.y, ry = cy - top.y, rx = (Q.x - L.x) / 2, cx = (Q.x + L.x) / 2;
    g.save(); g.globalAlpha *= a;
    g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, Math.PI, TAU); if (what !== 'umbrella') for (const q of base) g.lineTo(q.x, q.y); g.closePath();
    const d = g.createLinearGradient(0, top.y, 0, cy + 60); d.addColorStop(0, css(light(S[0], 0.35), S[1] + 0.3)); d.addColorStop(0.7, css(S[0], S[1])); d.addColorStop(1, css(S[0], 0.05)); g.fillStyle = d; g.fill();
    g.lineWidth = 3; g.strokeStyle = css(light(S[0], 0.55), 0.9); g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, Math.PI, TAU); g.stroke();
    if (what !== 'light') { g.lineWidth = what === 'rubber' ? 1.6 : 2.2; g.strokeStyle = css(what === 'rubber' ? P.trim : '#ffffff', 0.6); for (let i = 1; i < 6; i++) { const w = rx * Math.cos((i / 6) * Math.PI); g.beginPath(); g.ellipse(cx, cy, Math.abs(w), ry, 0, w > 0 ? -Math.PI / 2 : Math.PI, w > 0 ? 0 : Math.PI * 1.5); g.stroke(); } }
    if (what === 'umbrella') { g.fillStyle = css(light(P.bloom, 0.3), 0.8); for (let i = 0; i < 6; i++) { const x0 = cx + rx * Math.cos(Math.PI * (1 - i / 6)), x1 = cx + rx * Math.cos(Math.PI * (1 - (i + 1) / 6)); g.beginPath(); g.moveTo(x0, cy); g.quadraticCurveTo((x0 + x1) / 2, cy - ry * 0.14, x1, cy); g.closePath(); g.fill(); } g.strokeStyle = '#e8d8c8'; g.lineWidth = 6 * L.s; g.beginPath(); g.moveTo(cx, top.y - 16); g.lineTo(cx, cy); g.stroke(); }
    if (what === 'rubber') { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(cx - rx * 0.42, cy - ry * 0.62, rx * 0.12, ry * 0.2, 0.6, 0, TAU); g.fill(); }
    g.restore();
  },
  wave,
  /** 床を、のびていく（粘液・つる・しっぽ・墨・竜） */
  arms(X, what) {
    const S = ARM[what](X.P), { t, R, g } = X, fx = X.from?.x ?? 0, fy = X.from?.y ?? 0;
    for (let i = 0; i < S.n; i++) {
      const d = 0.04 * i, k = smooth(clamp01((t - 0.05 - d) / 0.95)), a = env(t, 0.03 + d, 0.14 + d, 1.35, 1.85), v0 = (i / S.n) * TAU + 0.4 * rnd(i, 9), n = S.turns ? 60 : 22, pts = [];
      if (k <= 0 || a <= 0.01) continue;
      for (let j = 0; j <= n * k; j++) { const u = j / n, v = S.turns ? v0 + u * TAU * S.turns : v0 + 0.55 * Math.sin(u * 5 + i + t * 1.6), r = S.turns ? lerp(R * 0.98, 0.9, u) : u * (R + 0.2), h = S.turns ? 26 + 34 * Math.sin(u * 9 - t * 5) : 30 * Math.sin(u * Math.PI) + 4; pts.push([fx * (1 - u) * (S.turns ? 0 : 1) + Math.cos(v) * r, fy * (1 - u) * (S.turns ? 0 : 1) + Math.sin(v) * r, Math.max(2, h)]); }
      const q = pts.map((p) => X.W(...p)).map((p, j) => p && { ...p, w: S.w * p.s * (S.turns ? 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, 0.12 + 0.88 * (j / n))) : 1 - 0.72 * (j / n)) });
      g.save(); g.globalAlpha *= a; g.lineCap = 'round';
      for (const [c, m, oy] of [[dark(S.c, 0.45), 1, 0], [S.c, 0.82, -0.04], [css(S.hi, 0.75), 0.24, -0.24]]) { g.strokeStyle = c; for (let j = 1; j < q.length; j++) if (q[j] && q[j - 1]) { g.lineWidth = Math.max(0.8, q[j].w * m); g.beginPath(); g.moveTo(q[j - 1].x, q[j - 1].y + q[j - 1].w * oy); g.lineTo(q[j].x, q[j].y + q[j].w * oy); g.stroke(); } }
      if (S.spike) { g.fillStyle = '#fff0b0'; for (let j = 3; j < q.length; j += 2) if (q[j]) { g.beginPath(); g.moveTo(q[j].x - 5 * q[j].s, q[j].y - q[j].w * 0.42); g.lineTo(q[j].x, q[j].y - q[j].w * 0.95); g.lineTo(q[j].x + 5 * q[j].s, q[j].y - q[j].w * 0.42); g.fill(); } }
      g.restore();
      if (S.leaf) pts.forEach(([x, y, h], j) => { if (j % 4 === 2) bit(X, 'petal', x, y, h + 8, 11, 0, { a, rot: j }); });
      const e = pts[pts.length - 1]; if (S.tip) bit(X, S.tip, e[0], e[1], e[2] + 6, S.turns ? 26 : 13, S.tip === 'bubble' ? 3 : 0, { a });
    }
  },
  /** 上から、光の帯 */
  beams(X, what) {
    const { t, R, P, g } = X, S = { stage: [4, () => '#fff2c8'], one: [1, () => '#fff4dc'], live: [8, (i) => [P.bloom, '#7ae0ff', '#ffe070', '#c890ff'][i % 4]], glass: [7, (i) => ['#ff8ab8', '#8ab8ff', '#ffe08a', '#b08aff', '#8fe0c0'][i % 5]], holy: [3, () => '#fff0b8'] }[what], n = S[0];
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0.5, d = 0.05 * i, a = env(t, 0.04 + d, 0.3 + d, 1.3, 1.8), k = smooth(clamp01((t - d) / 1.0)), c = S[1](i), fall = what === 'glass' || what === 'holy';
      const x0 = lerp(-R, R, u), tx = fall ? x0 * 0.8 + 1.0 : what === 'one' ? 0 : lerp(-x0 * 1.1, x0 * (what === 'live' ? 0.9 : 0.28), k), ty = fall ? lerp(-R * 0.6, R * 0.35, (i * 0.37) % 1) : what === 'one' ? -0.2 : -0.6, r = what === 'one' ? 2.1 * (0.5 + 0.5 * k) : 0.95, A = X.W(fall ? x0 - 1.2 : x0, -R + 0.4, 420), E = X.W(tx - r, ty), F = X.W(tx + r, ty), M = X.W(tx, ty);
      if (!A || !E || !F || !M || a <= 0.01) continue;
      const w = 9 * A.s, dg = g.createLinearGradient(A.x, A.y, M.x, M.y); dg.addColorStop(0, css(c, 0.5)); dg.addColorStop(1, css(c, 0.16)); g.globalAlpha = a; g.fillStyle = dg; g.beginPath(); g.moveTo(A.x - w, A.y); g.lineTo(A.x + w, A.y); g.lineTo(F.x, F.y); g.lineTo(E.x, E.y); g.closePath(); g.fill();
      g.fillStyle = css(c, 0.34); g.beginPath(); g.ellipse(M.x, M.y, (F.x - E.x) / 2, (F.x - E.x) * 0.22, 0, 0, TAU); g.fill();
    }
    g.restore();
  },
  /** かけらが飛んできて、はまる */
  shards(X) { const { t, R, g } = X, n = 20; for (let i = 0; i < n; i++) { const d = 0.03 * i, k = 1 - (1 - clamp01((t - d) / 0.6)) ** 3, a = env(t, d, d + 0.1, 1.3, 1.75), v = (i / n) * TAU + 0.2, r = lerp(R * 2, R * (0.5 + 0.45 * rnd(i, 1)), k), p = X.W(Math.cos(v) * r, Math.sin(v) * r * 0.8, 50 + 80 * rnd(i, 2)), s = (22 + 20 * rnd(i, 3)) * (p?.s ?? 1); if (!p || a <= 0.01) continue; g.save(); g.globalAlpha *= a * 0.92; g.translate(p.x, p.y); g.rotate(lerp(5, 0.5 * rnd(i, 4), k)); const c = g.createLinearGradient(-s, -s, s, s); c.addColorStop(0, '#ffffff'); c.addColorStop(0.5, light(X.P.col, 0.5)); c.addColorStop(1, light(X.P.glow, 0.1)); g.beginPath(); g.moveTo(-s * 0.5, -s); g.lineTo(s * 0.7, -s * 0.5); g.lineTo(s * 0.4, s); g.lineTo(-s * 0.7, s * 0.3); g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 1.6; g.stroke(); g.restore(); } },
  /** 3 つの山に、次々と積み上がる */
  stack(X, what) { const { t } = X, size = X.main ? 1.9 : 1.45; for (const [c, [x, y]] of [[0, -3.3], [-3, -1.5], [3, -1.5]].entries()) for (let i = 0; i < 3; i++) { const d = 0.08 + 0.13 * i + 0.07 * c, k = clamp01((t - d) / 0.26), a = env(t, d, d + 0.06, 1.4, 1.85); put(X, what, x + 0.2 * (rnd(i, c) - 0.5), y, size, { a, h: i * size * 40 + 260 * (1 - k * k), rot: 0.08 * (rnd(c, i) - 0.5) }); } },
  /** 床に、線を描く */
  draw(X, what) { const { t, R, P } = X, a = env(t, 0.02, 0.1, 1.45, 1.9); if (what === 'enso') { for (const [r, w, col, d0] of [[R * 0.78, 34, '#1c1424', 0], [R * 0.78, 12, '#4a3a58', 0.04]]) { const p = circle(r, 80), k = smooth(clamp01((t - 0.05 - d0) / 0.85)) * 0.94; for (let i = 1; i < p.length * k; i++) trace(X, [p[i - 1], p[i]], w * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.15 + i / 80))), col, a * (i > 62 ? 0.55 + 0.4 * rnd(i, 3) : 1)); } return; } for (const [pts, w, col, d] of DRAWN[what](P, R)) { const k = clamp01((t - 0.05 - d) / 0.75), m = Math.floor((pts.length - 1) * k), f = (pts.length - 1) * k - m, part = pts.slice(0, m + 1); if (k <= 0) continue; if (m < pts.length - 1) part.push([lerp(pts[m][0], pts[m + 1][0], f), lerp(pts[m][1], pts[m + 1][1], f)]); if (part.length > 1) glowTrace(X, part, w, col, a); const e = part[part.length - 1]; if (k < 1) bit(X, 'star', e[0], e[1], 4, 11, 3, { a }); } },
  /** 床に、印を押す */
  stamp(X, what) { const { t, R, P } = X, n = X.main ? 13 : 9; for (let i = 0; i < n; i++) { const d = 0.06 + 0.065 * i, k = clamp01((t - d) / 0.2), a = env(t, d, d + 0.08, 1.4, 1.85), v = i * 2.4, r = R * 0.86 * Math.sqrt((i + 0.6) / n), s = (X.main ? 1.3 : 1.05) * lerp(2.1, 1, 1 - (1 - k) ** 3); onFloor(X, Math.cos(v) * r, Math.sin(v) * r, (g) => { g.rotate(0.7 * (rnd(i, 31) - 0.5)); g.scale(s, s); if (STAMP[what]) STAMP[what](g, P, i); else drawBit(g, P, what, 24, i, [P.bloom, '#ff3d7a', light(P.bloom, 0.25)][i % 3]); }, a * 0.95); } },
  /** 床の板が、1 枚ずつ、ひっくり返る */
  flip(X) { const { t } = X; for (let y = -4; y <= 4; y += 2) for (let x = -4; x <= 4; x += 2) { const d = 0.05 + 0.09 * Math.max(Math.abs(x), Math.abs(y)), k = clamp01((t - d) / 0.5), a = env(t, d, d + 0.06, 1.35, 1.8); if (k <= 0) continue; const h = 74 * Math.sin(k * Math.PI), y1 = y + 0.95 - 1.9 * Math.abs(Math.cos((k * Math.PI) / 2)) * (k < 1 ? 1 : 0); face(X, [[x - 0.95, y + 0.45, 0], [x + 0.95, y + 0.45, 0], [x + 0.95, k < 1 ? y1 : y - 0.5, h], [x - 0.95, k < 1 ? y1 : y - 0.5, h]], k < 0.5 ? '#8a9a58' : '#b8c47c', a * 0.9, '#3a4a2a', 5); } },
  // ---- 添えるもの（粒） ----
  rain(X, what) { const { t, R } = X, n = 34; for (let i = 0; i < n; i++) { const d = 0.05 + 0.75 * rnd(i, 1), slow = what === 'feather' || what === 'petal' || what === 'fluff' || what === 'rose', len = slow ? 1.1 : 0.55, k = clamp01((t - d) / len), x = (rnd(i, 2) * 2 - 1) * R, y = (rnd(i, 3) * 2 - 1) * (R - 0.6); if (k <= 0) continue; const sway = slow ? 0.35 * Math.sin(k * 7 + i) : 0, h = 330 * (1 - (slow ? k : k * k)); bit(X, what, x + sway, y, h + 6, what === 'paper' ? 11 : 10 + 5 * rnd(i, 4), i, { a: env(t, d, d + 0.08, 1.5, 1.95), rot: slow ? Math.sin(k * 6 + i) : (1 - k) * 5 * (rnd(i, 5) - 0.5) }); if (what === 'drop' && k >= 1) { const q = clamp01((t - d - len) / 0.4); if (q < 1) ripple(X, x, y, 0.1 + 0.4 * q, '#dff4ff', (1 - q) * 0.8, 2.4); } } },
  /** 四すみから、はじける */
  burst(X, what) { const { t, R } = X; for (const [c, [sx, sy]] of [[-1, -1], [1, -1], [-1, 0.4], [1, 0.4]].entries()) for (let i = 0; i < 9; i++) { const d = 0.2 + 0.12 * c, q = (t - d) / 1.15; if (q <= 0 || q >= 1) continue; const v = -Math.PI / 2 - sx * (0.25 + 0.5 * rnd(i, c)), sp = 2.2 + 2.6 * rnd(c, i), x = sx * R * 0.9 + Math.cos(v) * sp * q * 1.6, h = 330 * (0.55 + 0.45 * rnd(i, c + 7)) * q * (1.35 - q * 1.35) * 1.9; bit(X, what, x, sy * R * 0.7, Math.max(0, h), 9 + 5 * rnd(i, c + 3), i + c, { a: 1 - smooth(clamp01((q - 0.6) / 0.4)), rot: q * 6 * (rnd(i, 8) - 0.5) }); } },
  /** 床から、ふわりと浮かぶ */
  float(X, what) { const { t, R } = X, n = 26; for (let i = 0; i < n; i++) { const d = 0.9 * rnd(i, 1), k = clamp01((t - d) / 1.05); if (k <= 0 || k >= 1) continue; bit(X, what, (rnd(i, 2) * 2 - 1) * R + 0.3 * Math.sin(k * 6 + i), (rnd(i, 3) * 2 - 1) * (R - 0.6), 190 * k, 9 + 7 * rnd(i, 4), i, { a: Math.sin(Math.PI * k), rot: 0.4 * Math.sin(k * 5 + i) }); } },
  /** うずを巻く */
  swirl(X, what) { const { t, R } = X, n = 30; for (let i = 0; i < n; i++) { const d = 0.35 * rnd(i, 1), k = clamp01((t - d) / 1.25); if (k <= 0 || k >= 1) continue; const v = rnd(i, 2) * TAU + k * 6.5, r = lerp(0.4, R, k); bit(X, what, Math.cos(v) * r, Math.sin(v) * r, 20 + 130 * rnd(i, 3) * Math.sin(Math.PI * k), 9 + 6 * rnd(i, 4), i, { a: Math.sin(Math.PI * k), rot: v }); } },
  /** その子から、四方へ飛びたつ */
  scatter(X, what) { const { t, R } = X, fx = X.from?.x ?? 0, fy = X.from?.y ?? 0, n = 24; for (let i = 0; i < n; i++) { const d = 0.25 * rnd(i, 1), k = clamp01((t - 0.12 - d) / 1.0); if (k <= 0 || k >= 1) continue; const v = (i / n) * TAU + rnd(i, 2), r = R * 1.15 * (1 - (1 - k) ** 2); bit(X, what, fx + Math.cos(v) * r, fy + Math.sin(v) * r, 40 + 130 * k * rnd(i, 3) + 10 * Math.sin(t * 16 + i), 10 + 6 * rnd(i, 4), i, { a: 1 - k ** 3, rot: 0.3 * Math.sin(t * 9 + i) }); } }
};
const HANG = { bigbell: 60, chandelier: 90, numbersign: 90, cage: 34, hoop: 46, crown: 70, floatring: 0 };
const BLOOM = { peony: 'peony', rose: 'rosebig', foldfan: null };

/** 見せ場 1 つ（battleFx の domainStage）。floor：床に描く動きだけ／W：点を画面へ写す（見えない所は null） */
export function drawDomainStage(g, it, W, floor) {
  const P = lookOfZone(it.z), u = clamp01(it.age / it.life), t = (it.back ? 1 - u : u) * SHOW, sx = it.shift?.x ?? 0, sy = it.shift?.y ?? 0, k = it.shift ? 0.66 : 1;
  const at = it.shift ? (x, y, h) => W(x * k + sx, y * k + sy, h * k) : W;
  g.save();
  for (const [part, main] of [[it.stage.sub, false], [it.stage.main, true]]) {
    if (FLOOR_ACTS.has(part.act) !== floor) continue;
    ACTS[part.act]?.({ g, P, W: at, R: it.r + 0.5, t: main ? t : clamp01((t - 0.12) / SHOW) * SHOW, main, spread: it.stage.spread, from: it.from }, part.what);
  }
  g.restore();
}
/** その見せ場を表す、小さな形（構え・奪い合いで使う） */
const EMBLEM = { neon: 'star', lace: 'ribbon', thread: 'spools', ribbon: 'ribbon', cloth: 'ribbon', tape: 'letter', chain: 'chain', rope: 'talisman', bellrope: 'bell', strap: 'heart', laundry: 'ribbon', goo: 'drop', steam: 'fluff', smoke: 'flask', mist: 'fluff', dark: 'bat', quilt: 'pillow', water: 'bubble', veil: 'ribbon', rubber: 'rubbercube', umbrella: 'umbrella', light: 'cross', slime: 'jar', vine: 'rose', tail: 'heart', dragon: 'flame', ink: 'scroll', stage: 'star', one: 'eye', live: 'star', glass: 'rosewindow', holy: 'sword', mirror: 'standmirror', circle: 'hoop', shaky: 'star', heart: 'heart', enso: 'scroll', sigil: 'star', track: 'hurdle', pulse: 'heart', math: 'blackboard', crest: 'heart', mark: 'crown', batsu: 'signboard', claw: 'fang', hanko: 'scales', curtain: 'spot', canopy: 'pillow', clinic: 'syringe', cloud: 'feather', wings: 'feather', shutter: 'bread', shoji: 'scroll', train: 'pole', tatami: 'gong', cross: 'cross' };
export const emblemOf = (S) => EMBLEM[S.main.what] ?? S.main.what;

/** 構え：頭の上に、その子の見せ場の小さな形が生まれて、上へ昇る。まわりから、粒が集まる（battleFx の domainCast） */
export function drawDomainCast(g, it, W) {
  const P = lookOfZone(it.z), u = clamp01(it.age / it.life), a = env(u, 0, 0.15, 0.86, 1), X = { g, P, W, t: it.age, R: 4.5 }, name = emblemOf(it.stage), h = 128 + 90 * smooth(clamp01((u - 0.82) / 0.18)), k = easeOutBack(clamp01(u / 0.45));
  g.save();
  puff(X, 0, 0, h + 26, 84, P.glow, a * 0.7);
  const bits = it.stage.sub.what, small = ['stage', 'one', 'live', 'glass', 'holy'].includes(bits) || EMBLEM[bits] ? EMBLEM[bits] ?? 'star' : bits;
  for (let i = 0; i < 18; i++) { const q = clamp01((u - 0.4 * rnd(i, 1)) / 0.55); if (q <= 0 || q >= 1) continue; const v = rnd(i, 2) * TAU + q * 4; bit(X, small, Math.cos(v) * 2 * (1 - q), Math.sin(v) * 1.2 * (1 - q), 26 + (h - 6) * q, 9 + 4 * rnd(i, 3), i, { a: Math.sin(Math.PI * q) * a, rot: v }); }
  if (thingArt(P, name)) put(X, name, 0, 0, 0.95 * k, { h, a }); else bit(X, name, 0, 0, h + 28, 26 * k, 0, { a });
  g.restore();
}

/** 奪い合い：from（勝つ子）と to（負ける子）の光が、まん中でぶつかり、負けるほうへ押しこまれる。画面の座標 */
export function drawDomainClash(g, it) {
  const A = lookOfZone(it.z), B = lookOfZone(it.other.z), u = clamp01(it.age / it.life), a = env(u, 0, 0.1, 0.88, 1), m = 0.5 + 0.09 * Math.sin(u * 15) * (1 - u) + 0.46 * smooth(clamp01((u - 0.55) / 0.35)), { from: p, to: q } = it, ang = Math.atan2(q.y - p.y, q.x - p.x), len = Math.max(1, Math.hypot(q.x - p.x, q.y - p.y)), s = (it.sc ?? 1) * 1.7;
  g.save();
  g.translate(p.x, p.y);
  g.rotate(ang);
  g.globalAlpha = a;
  const side = (x0, x1, P, col) => { for (const [w, c, al] of [[34, col, 0.3], [18, light(col, 0.25), 0.6], [7, '#ffffff', 0.9]]) { g.globalAlpha = a * al; g.fillStyle = c; g.beginPath(); g.moveTo(x0, -w * 0.3 * s); g.quadraticCurveTo((x0 + x1) / 2, (-w * 0.7 + 5 * Math.sin(it.age * 9)) * s, x1, -w * s); g.lineTo(x1, w * s); g.quadraticCurveTo((x0 + x1) / 2, (w * 0.7 + 5 * Math.sin(it.age * 9)) * s, x0, w * 0.3 * s); g.closePath(); g.fill(); } void P; };
  side(0, len * m, A, it.color);
  side(len, len * m, B, it.sub);
  g.globalAlpha = a;
  for (const [P, S, x0, dir] of [[A, it.stage, 0, 1], [B, it.other.stage, len, -1]]) for (let i = 0; i < 5; i++) { const k = (it.age * 1.3 + i / 5) % 1, x = x0 + dir * k * (dir > 0 ? len * m : len * (1 - m)); g.save(); g.translate(x, 13 * s * Math.sin(k * 9 + i)); g.rotate(-ang); g.globalAlpha = a * Math.sin(Math.PI * k); drawBit(g, P, emblemOf(S), 11 * s, i, tint(P, i)); g.restore(); }
  g.translate(len * m, 0);
  g.rotate(-ang);
  for (let i = 0; i < 3; i++) { const k = (it.age * 1.1 + i / 3) % 1; g.globalAlpha = a * (1 - k) * 0.8; g.lineWidth = 4 * s; g.strokeStyle = i % 2 ? it.color : it.sub; g.beginPath(); g.arc(0, 0, (16 + 50 * k) * s, 0, TAU); g.stroke(); }
  g.globalAlpha = a;
  const d = g.createRadialGradient(0, 0, 2, 0, 0, 34 * s); d.addColorStop(0, 'rgba(255,255,255,0.95)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(-34 * s, -34 * s, 68 * s, 68 * s);
  g.restore();
}
/** 表の「動き」と「もの」が、描けるか（tools/test-domain-view.mjs） */
const DRAWS = { march: (w) => w === 'train' || w === 'paw' || hasThing(w), open: (w) => Boolean(CLOTH[w] || OPEN[w]), strands: (w) => Boolean(STRAND[w]), wave: (w) => Boolean(MIST[w]) || ['cloth', 'quilt', 'water', 'goo'].includes(w), arms: (w) => Boolean(ARM[w]), dome: (w) => ['veil', 'rubber', 'umbrella', 'light'].includes(w), beams: (w) => ['stage', 'one', 'live', 'glass', 'holy'].includes(w), draw: (w) => w === 'enso' || Boolean(DRAWN[w]), stampOwn: (w) => Boolean(STAMP[w]), flip: () => true, shards: () => true };
export const stageKnown = ({ act, what }) => Boolean(ACTS[act]) && (act === 'stamp' ? DRAWS.stampOwn(what) || hasThing(what) : DRAWS[act]?.(what) ?? hasThing(what));
