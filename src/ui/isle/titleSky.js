// File: src/ui/isle/titleSky.js
// 題名の画面のうしろの景色（2026-12-31）：拠点「星空の浮島」を、島のふちからながめた絵。題名 → 拠点が、同じ場所につながる
//   前は、どこでもない桃色の霧だった。空・月・遠くの浮島・雲の帯の絵は、拠点の空（isle/sky.js）と同じ物を、1 度だけ作って貼る
//   動くのは、雲の帯（1 秒に数ピクセル）・またたく星・花びらだけ。どれも、ゆっくり
//   足もと：女の子が並んで立つ、白い石のふち（ledge）。みがいた石なので、立っている子がうすく映る
import { titleLook, css, lerp3 } from './tint.js';
import { cloudBand, isletArt, moonArt, starField, BAND, MOON_R, STARS } from './sky.js';
import { heartPath } from '../camp3dKit.js';
import { tileHash } from '../mapRealism.js';

const A = { amb: [255, 255, 255] };   // 題名の画面には、明かりの場の掛け算が無い（色を、先に明るくしておかない）
const TAU = Math.PI * 2;
const H = (a, b) => tileHash(a, b, 8821);

/** 月の場所（画面の割合）：題字の右 */
const MOON = { x: 0.875, y: 0.2 };
export const titleMoon = (w, h) => ({ x: w * MOON.x, y: h * MOON.y, r: MOON_R * 0.86 * (h / 720) });
/** 女の子の足もとの高さ（画面の割合）と、石の面・前の面の厚み（高さ 720 のとき） */
const FLOOR = 0.93, TOP = 30, LIP = 9, FACE = 20;
export const titleFloor = (h) => h * FLOOR;

/** 空・遠くの浮島・雲海（月は、光の筋のあとに描く：drawTitleMoon） */
export function drawTitleSky(g, w, h, t) {
  const L = titleLook(), s = h / 720, hz = h * 0.63;
  const sky = g.createLinearGradient(0, 0, 0, hz + 20);
  sky.addColorStop(0, css(L.skyTop)); sky.addColorStop(0.5, css(L.skyMid)); sky.addColorStop(1, css(L.skyLow));
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.imageSmoothingEnabled = true;
  g.globalAlpha = 0.9;
  const sk = Math.max(w / STARS.w, 1), sh = STARS.h * sk;   // 星は、たてよこ同じ倍率で。段ごとに上下を返して並べる
  for (let i = 0; i * sh < hz; i++) {
    g.save();
    g.translate(0, i % 2 ? (i + 1) * sh : i * sh);
    g.scale(1, i % 2 ? -1 : 1);
    g.globalAlpha = 0.9 - 0.25 * i;
    g.drawImage(starField(L, A), 0, 0, STARS.w, STARS.h, 0, 0, STARS.w * sk, sh);
    g.restore();
  }
  for (let k = 0; k < 22; k++) {   // ゆっくりまたたく、明るい星
    const x = H(k, 1) * w, y = 8 + H(k, 2) ** 1.2 * (hz - 60 * s);
    const a = 0.35 + 0.5 * (0.5 + 0.5 * Math.sin(t * (0.4 + 0.6 * H(k, 3)) + k * 1.9)), r = (1.8 + 2 * H(k, 4)) * s;
    g.fillStyle = k % 4 === 0 ? `rgba(255,206,232,${a.toFixed(2)})` : `rgba(255,255,255,${a.toFixed(2)})`;
    g.beginPath();
    for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU - Math.PI / 2, q = i % 2 ? r * 0.28 : r * 1.5; g.lineTo(x + Math.cos(an) * q, y + Math.sin(an) * q); }
    g.closePath(); g.fill();
  }
  const mx = titleMoon(w, h).x;
  for (const [k, u, dy, q] of [[0, 0.13, -14, 0.92], [2, 0.93, -34, 0.6], [1, 0.31, 6, 0.44]]) {   // 遠くの浮島。ゆっくり上下
    const y = hz + (dy - 78 * q) * s + Math.sin(t * 0.24 + u * 9) * 3 * s;
    g.drawImage(isletArt(L, A, k), u * w - 110 * q * s, y, 220 * q * s, 170 * q * s);
  }
  // 雲海：地の色と、帯（奥ほど小さく、空の色に近い）
  const sea = g.createLinearGradient(0, hz - 12, 0, h);
  const low = lerp3(L.skyLow, L.cloudLit, 0.22);
  sea.addColorStop(0, css(low, 0)); sea.addColorStop(0.08, css(low)); sea.addColorStop(0.5, css(lerp3(L.cloudShade, L.cloudBody, 0.6))); sea.addColorStop(1, css(L.cloudDeep));
  g.fillStyle = sea;
  g.fillRect(0, hz - 12, w, h - hz + 12);
  for (let i = 0; i < 6; i++) {
    const u = i / 5, y = hz + (h - hz) * u ** 1.5 * 0.9, q = (0.5 + 1.05 * u) * s;
    const bw = BAND.w * q, bh = BAND.h * (0.3 + 0.75 * u) * s, x0 = -(((t * (1.6 + 3.2 * u) * s + H(i, 7) * bw) % bw));
    const im = cloudBand(L, A, i % 3, 3 - Math.round(2 * u));
    for (let x = x0; x < w; x += bw) g.drawImage(im, x, y - bh * 0.3, bw + 1, bh);
  }
  g.save();   // 月の光の道：雲海の上に、横長に
  g.globalCompositeOperation = 'lighter';
  g.translate(mx, hz + 84 * s);
  g.scale(1, 0.3);
  const road = g.createRadialGradient(0, 0, 0, 0, 0, 290 * s);
  road.addColorStop(0, css(L.moon, 0.3)); road.addColorStop(0.4, css(L.halo, 0.14)); road.addColorStop(1, css(L.halo, 0));
  g.fillStyle = road;
  g.fillRect(-290 * s, -290 * s, 580 * s, 580 * s);
  g.restore();
}

/** 月（光の筋の上に。筋は、月のふちから出て見える） */
export function drawTitleMoon(g, w, h) {
  const m = titleMoon(w, h), C = m.r * 3;
  g.drawImage(moonArt(titleLook()), m.x - C, m.y - C, C * 2, C * 2);
}

/** 足もとの、白い石のふち：上の面（目地と金の線）・ふちの明るい角・前の面（ハートの彫り）・下の影 */
export function drawTitleLedge(g, w, h) {
  const s = h / 720, y = titleFloor(h), y0 = y - TOP * s, y1 = y + LIP * s, y2 = y1 + FACE * s;
  const top = g.createLinearGradient(0, y0, 0, y1);
  top.addColorStop(0, '#8d82b8'); top.addColorStop(1, '#c3b8e2');
  g.fillStyle = top;
  g.fillRect(0, y0, w, y1 - y0);
  g.fillStyle = 'rgba(255,255,255,0.28)';   // 奥のふちに当たる、月の光
  g.fillRect(0, y0, w, 1.5 * s);
  g.strokeStyle = 'rgba(74,62,118,0.38)';   // 目地：まん中へ向かって寄る（遠近）
  g.lineWidth = 1.2 * s;
  g.beginPath();
  const n = Math.ceil(w / (118 * s) / 2) + 1;
  for (let i = -n; i <= n; i++) { const x = w / 2 + (i + 0.5) * 118 * s; g.moveTo(w / 2 + (x - w / 2) * 0.93, y0); g.lineTo(x, y1); }
  g.stroke();
  g.fillStyle = 'rgba(236,204,128,0.75)';   // 金の線
  g.fillRect(0, y1 - 6 * s, w, 1.6 * s);
  g.fillStyle = '#f1eafc';   // ふちの角
  g.fillRect(0, y1 - 1.5 * s, w, 3 * s);
  const face = g.createLinearGradient(0, y1, 0, y2);
  face.addColorStop(0, '#8478b0'); face.addColorStop(1, '#4f447c');
  g.fillStyle = face;
  g.fillRect(0, y1 + 1.5 * s, w, y2 - y1);
  g.fillStyle = 'rgba(255,168,214,0.55)';
  for (let i = -n; i <= n; i++) { heartPath(g, w / 2 + i * 118 * s, y1 + (FACE / 2 + 1.5) * s, 5.5 * s); g.fill(); }
  const under = g.createLinearGradient(0, y2, 0, y2 + 26 * s);   // ふちの下の影
  under.addColorStop(0, 'rgba(24,16,58,0.62)'); under.addColorStop(1, 'rgba(24,16,58,0)');
  g.fillStyle = under;
  g.fillRect(0, y2, w, 26 * s);
}

/** 花びら：右下へ、回りながら流れる（6 枚） */
export function drawTitlePetals(g, w, h, t) {
  const s = h / 720;
  for (let k = 0; k < 6; k++) {
    const span = h * 1.2, y = ((t * (15 + 8 * H(k, 11)) * s + H(k, 12) * span) % span) - 0.1 * h;
    const x = (((H(k, 13) * w + t * 22 * s + Math.sin(t * 0.6 + k) * 26 * s) % (w * 1.1)) + w * 1.1) % (w * 1.1) - w * 0.05;
    g.save();
    g.translate(x, y);
    g.rotate(t * (0.35 + 0.3 * H(k, 14)) + k);
    g.scale(1, 0.45 + 0.4 * Math.abs(Math.sin(t * 0.7 + k * 1.3)));
    g.fillStyle = k % 2 ? 'rgba(255,196,226,0.85)' : 'rgba(255,222,240,0.85)';
    g.beginPath(); g.ellipse(0, 0, 6.5 * s, 3.8 * s, 0, 0, TAU); g.fill();
    g.restore();
  }
}
