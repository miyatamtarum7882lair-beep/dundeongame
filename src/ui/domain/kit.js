// File: src/ui/domain/kit.js
// 女の子の蜜室（docs/girl-domains.md）の絵の、共通の小さな部品：色・でたらめな数・線・丸・ハート・粒
import { drawShape } from '../fxShapes.js';
import { markHeartPath } from '../drawKit.js';

export const TAU = Math.PI * 2;
export const S = 64;   // 床 1 マスの絵の大きさ
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const isHex = (c) => /^#[0-9a-f]{6}$/i.test(c ?? '');
/** #rrggbb に、濃さを付ける */
export const css = (hex, a = 1) => `rgba(${rgb(hex).join(',')},${a})`;
/** 光の一覧（view/lights.js）で使う 'r,g,b' */
export const rgbOf = (hex) => rgb(hex).join(',');
/** 色 a を b へ k だけ寄せる */
export const mix = (a, b, k) => { const A = rgb(a), C = rgb(b); return `#${A.map((v, i) => Math.max(0, Math.min(255, Math.round(v + (C[i] - v) * k))).toString(16).padStart(2, '0')).join('')}`; };
export const light = (c, k) => mix(c, '#ffffff', k);
export const dark = (c, k) => mix(c, '#12061c', k);
/** いつも同じ並びの、でたらめな数（0〜1） */
export const rnd = (i, j = 0) => { const v = Math.sin(i * 127.1 + j * 311.7 + 17.3) * 43758.5453; return v - Math.floor(v); };

export const rect = (g, x, y, w, h, fill) => { g.fillStyle = fill; g.fillRect(x, y, w, h); };
export const round = (g, x, y, w, h, r, fill, stroke = null, lw = 2) => { g.beginPath(); g.roundRect(x, y, w, h, r); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
export const disc = (g, x, y, r, fill, stroke = null, lw = 2) => oval(g, x, y, r, r, fill, stroke, lw);
export const oval = (g, x, y, rx, ry, fill, stroke = null, lw = 2) => { g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
export const line = (g, pts, stroke, w = 2) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = stroke; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); };
export const poly = (g, pts, fill, stroke = null, w = 2) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.lineJoin = 'round'; g.stroke(); } };
export const heart = (g, x, y, s, fill, stroke = null, w = 2) => { markHeartPath(g, x, y, s); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = w; g.stroke(); } };
export const shape = (g, name, x, y, s, col, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); drawShape(g, name, s, col); g.restore(); };
export const vgrad = (g, y0, y1, ...stops) => { const d = g.createLinearGradient(0, y0, 0, y1); stops.forEach((c, i) => d.addColorStop(i / (stops.length - 1), c)); return d; };
export const glow = (g, x, y, r, col, a = 0.6) => { const d = g.createRadialGradient(x, y, 0, x, y, r); d.addColorStop(0, css(col, a)); d.addColorStop(1, css(col, 0)); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2); };
/** 粉のような、細かいむら */
export const grain = (g, W, H, n, col, a = 0.12, s = 2) => { for (let i = 0; i < n; i++) { g.fillStyle = css(col, a * (0.4 + 0.6 * rnd(i, 71))); g.fillRect(Math.floor(rnd(i, 72) * W), Math.floor(rnd(i, 73) * H), s, s); } };
/** 花（花びら n 枚） */
export const flower = (g, x, y, r, n, fill, mid = '#ffe28a') => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.38, a, 0, TAU); g.fillStyle = fill; g.fill(); } disc(g, x, y, r * 0.24, mid); };
