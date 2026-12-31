// File: src/ui/lagoon/shore.js
// 水の都の水ぎわ（2026-12-30）：水のマスに、岸の面（奥の岸は、手前を向いた石積みが見える）・舟の横腹・橋の下の影・睡蓮の葉を描き、陸のマスに、ふち石を描く
//   カメラの向きは決まっているので、奥（北）がわの岸の面を絵で描けば、水がほんとうに低く見える（ui/relief/shore.js と同じ考え）
import { DECO } from '../../dungeon/tiles.js';
import { hash } from '../cellHash.js';
import { art } from '../dungeonRealism.js';
import { decoHeart } from '../drawKit.js';
import { box, fade } from '../relief/paintKit.js';
import { bankOf, decoOf, floorOf, waterOf } from './where.js';
import { stillCell } from './water.js';
import { paintCascade, paintSpout, stepRow } from './steps.js';
import { houseGlow } from './houseGlow.js';
import { bridgeMirror } from './bridgeMirror.js';

export const BANK = 17;   // 奥の岸の、見える面の高さ（px）
const N4 = [[0, -1], [0, 1], [-1, 0], [1, 0]], N8 = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
const lampAt = (m, x, y) => { const d = decoOf(m, x, y); return !floorOf(m, x, y) && (d === DECO.FLOATLAMP ? 1 : d === DECO.BOAT ? 2 : 0); };

/** 水のマスのまわりの印（0：岸も灯りも無い）。床の層が、描き直すかどうかを決めるのにも使う */
export function shoreCode(m, x, y) {
  let c = 0, k = 1;
  for (const [dx, dy] of N4) { c += bankOf(m, x + dx, y + dy) * k; k *= 6; }
  for (const [dx, dy] of N8) { c += bankOf(m, x + dx, y + dy) * k; k *= 6; }
  return c;
}
/** さざ波をかけない幅 [北, 南, 西, 東]（岸の石・葉の上には、波を流さない） */
export function rectInset(m, x, y) {
  const at = (dx, dy) => bankOf(m, x + dx, y + dy);
  const n = at(0, -1), s = at(0, 1), w = at(-1, 0), e = at(1, 0);
  return [n && n < 4 ? BANK : 0, s === 1 || s === 2 ? 5 : 0, w === 1 || w === 2 ? 6 : 0, e === 1 || e === 2 ? 6 : 0];
}

const fadeX = (g, x, w, h, a, b) => { const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fillRect(x, 0, w, h); };
const foam = (g, x0, y0, x1, y1, bend, a) => { g.strokeStyle = `rgba(226,236,255,${a})`; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2 + (y1 !== y0 ? bend : 0), (y0 + y1) / 2 + (y1 === y0 ? bend : 0), x1, y1); g.stroke(); };
const SH = '14,14,52';

function northFace(g, T, k, v) {
  if (k === 1) {   // 白い石積み：2 段。いちばん下は、水にぬれて暗い
    fade(g, 0, BANK - 1, T, 24, `rgba(${SH},0.62)`, `rgba(${SH},0)`);
    box(g, '#a39cc0', 0, 0, T, BANK);
    for (let r = 0; r < 2; r++) for (let c = -1; c < 3; c++) {
      const w = T / 2, x0 = c * w + (r + v) % 2 * (w / 2);
      box(g, hash(c + v * 5, r, 41) < 0.5 ? '#b7b0d0' : '#aea7c9', x0 + 1, r * 8 + 1, w - 2, 7);
      box(g, 'rgba(255,250,255,0.28)', x0 + 1, r * 8 + 1, w - 2, 1);
    }
    fade(g, 0, 6, T, BANK - 6, 'rgba(24,22,66,0)', 'rgba(24,22,66,0.62)');
    box(g, '#f1ecfa', 0, 0, T, 2);
    foam(g, 0, BANK + 1, T, BANK + 1, 2, 0.5);
    if (v === 1) { g.strokeStyle = '#d9b866'; g.lineWidth = 2; g.beginPath(); g.arc(T * 0.62, 9, 3.4, 0, Math.PI * 2); g.stroke(); box(g, '#8a7440', T * 0.62 - 1.5, 4, 3, 3); }   // 舟をつなぐ金の輪
    if (v === 2) for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#7fae8a' : '#5f9576'; g.beginPath(); g.ellipse(T * 0.24 + i * 4, 4 + (i % 3) * 3, 3.4, 2.4, 0.4, 0, Math.PI * 2); g.fill(); if (i % 2) { g.fillStyle = '#ffc2dc'; g.fillRect(T * 0.24 + i * 4 - 1, 3 + (i % 3) * 3, 2.4, 2.4); } }   // こぼれた蔓の花
  } else if (k === 2) {   // 舟の横腹：白い板と、桃色の帯、金の線
    fade(g, 0, BANK, T, 26, `rgba(${SH},0.7)`, `rgba(${SH},0)`);
    box(g, '#efe7f2', 0, 0, T, 6); box(g, '#e98fb6', 0, 6, T, 5); box(g, '#e8c66a', 0, 5.4, T, 1.2); box(g, '#cdbfd8', 0, 11, T, BANK - 11);
    fade(g, 0, 5, T, BANK - 5, 'rgba(30,16,60,0)', 'rgba(30,16,60,0.6)');
    foam(g, 0, BANK + 1, T, BANK + 1, 2, 0.45);
  } else if (k === 3) {   // 橋の下：深い影と、白い橋げた
    fade(g, 0, 7, T, 30, 'rgba(8,8,40,0.82)', 'rgba(8,8,40,0)');
    box(g, '#d9d2ea', 0, 0, T, 7); box(g, '#f6f2fd', 0, 0, T, 1.6); box(g, 'rgba(40,30,84,0.55)', 0, 5.6, T, 1.6);
    for (const px of [5, T - 13]) { box(g, '#9d95bd', px, 7, 8, 13); box(g, '#c9c1dd', px, 7, 2.6, 13); foam(g, px - 3, 21, px + 11, 21, 3, 0.4); }
  }
}
function paintBank(g, T, [n, s, w, e], cs, v) {
  for (const [k, left] of [[w, true], [e, false]]) {
    if (!k || k > 3) continue;
    const X = (a, b) => (left ? a : T - a - b), W = k === 3 ? 22 : 16;
    fadeX(g, left ? 0 : T - W, W, T, left ? `rgba(${SH},0.5)` : `rgba(${SH},0)`, left ? `rgba(${SH},0)` : `rgba(${SH},0.5)`);
    if (k === 1) { box(g, '#8f88ad', X(0, 6), 0, 6, T); box(g, '#c4bddb', X(0, 3.5), 0, 3.5, T); for (const q of [0.22, 0.72]) box(g, 'rgba(40,34,84,0.5)', X(0, 6), T * q, 6, 1.2); foam(g, X(7.5, 0), 0, X(7.5, 0), T, left ? 2 : -2, 0.34); } else if (k === 2) { box(g, '#c9698f', X(0, 6), 0, 6, T); box(g, '#f0e8f4', X(0, 3.4), 0, 3.4, T); foam(g, X(7.5, 0), 0, X(7.5, 0), T, left ? 2 : -2, 0.3); } else box(g, '#b8b0d2', X(0, 2.4), 0, 2.4, T);
  }
  if (n && n < 4) northFace(g, T, n, v);
  if (s === 1) { box(g, '#8f88ad', 0, T - 5, T, 5); box(g, '#d6cfe8', 0, T - 3.5, T, 3.5); foam(g, 0, T - 7, T, T - 7, -2, 0.3); } else if (s === 2) { box(g, '#c9698f', 0, T - 5, T, 5); box(g, '#f0e8f4', 0, T - 3, T, 3); foam(g, 0, T - 7, T, T - 7, -2, 0.28); } else if (s === 3) box(g, 'rgba(12,12,44,0.5)', 0, T - 2.5, T, 2.5);
  if (n === 5 || s === 5 || w === 5 || e === 5) {   // 花の道のふち：花の色が、水にこぼれる
    g.globalAlpha = 0.5;
    if (n === 5) fade(g, 0, 0, T, 16, 'rgba(255,190,220,0.8)', 'rgba(255,190,220,0)');
    if (s === 5) fade(g, 0, T - 12, T, 12, 'rgba(255,190,220,0)', 'rgba(255,190,220,0.7)');
    if (w === 5) fadeX(g, 0, 14, T, 'rgba(255,190,220,0.7)', 'rgba(255,190,220,0)');
    if (e === 5) fadeX(g, T - 14, 14, T, 'rgba(255,190,220,0)', 'rgba(255,190,220,0.7)');
    g.globalAlpha = 1;
  }
  cs.forEach((c, i) => {   // ななめだけ陸：石の角
    if (c !== 1 && c !== 2) return;
    const R = i % 2, B = i > 1;
    if (!B) { box(g, `rgba(${SH},0.4)`, R ? T - 12 : 0, 0, 12, BANK + 6); box(g, c === 1 ? '#8f88ad' : '#c9698f', R ? T - 6 : 0, 0, 6, BANK); }
    box(g, c === 1 ? '#d6cfe8' : '#f0e8f4', R ? T - 5 : 0, B ? T - 4 : 0, 5, 4);
  });
}
/** 灯りが、水に映る：灯籠・舟の足もとから手前へ、細くなりながら薄れていく、やわらかい光。前は、同じ幅の横棒が 7 本並んで、はしごに見えた（2026-12-31） */
const GLOW = 2.2;   // 光の長さ（マス）。灯りのあるマスの、上から 0.6 の所（足もと）から
const glowArt = (T, k) => art(`lagoon:glow:${k}:${T}`, T, Math.round(T * GLOW), (g) => {
  const H = Math.round(T * GLOW), col = k === 1 ? '255,196,150' : '255,214,170', W = k === 1 ? 17 : 21;
  for (let y = 0; y < H; y += 2) {
    const t = y / H, w = W * (1 - 0.74 * t) * (0.9 + 0.1 * Math.sin(y * 0.5)), cx = T / 2 + (Math.sin(y * 0.21 + k) + 0.5 * Math.sin(y * 0.47)) * 2.6 * t, a = 0.52 * (1 - t) ** 1.25 * (0.8 + 0.2 * Math.sin(y * 0.36 + 1));
    const q = g.createLinearGradient(cx - w, 0, cx + w, 0);
    q.addColorStop(0, `rgba(${col},0)`); q.addColorStop(0.5, `rgba(${col},${a.toFixed(3)})`); q.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = q; g.fillRect(cx - w, y, w * 2, 2);
  }
});
/** here：このマスの灯り・near：1 つ奥・far：2 つ奥 */
function mirrorLamp(g, T, here, near, far) {
  for (const [k, from, len, y] of [[far, 1.4, 0.8, 0], [near, 0.4, 1, 0], [here, 0, 0.4, 0.6]]) if (k) g.drawImage(glowArt(T, k), 0, from * T, T, len * T, 0, y * T, T, len * T);
}

/** 睡蓮の葉：いくつもの丸い葉（info.pads）の、このマスにかかる所。葉は、マスの目に関係なく丸い */
const LEAF = [['#4f9a86', '#3f8375', '#7cc0a4'], ['#589f7c', '#46876a', '#8bcaa0']];
function leafArt(r, T, v) {
  const R = (r + 0.62) * T, S = Math.ceil(R * 2);
  return art(`lagoon:leaf:${r}:${T}:${v}`, S, S, (g) => {
    const [mid, low, hi] = LEAF[v % 2], c = S / 2, ry = R * 0.96, a0 = 0.5 + v * 1.7;
    const leaf = (k, col, dy = 0) => { g.fillStyle = col; g.beginPath(); g.ellipse(c, c + dy, R * k, ry * k, 0, 0, Math.PI * 2); g.fill(); };
    leaf(1, 'rgba(10,12,48,0.4)', 0);
    leaf(0.975, '#d88fae'); leaf(0.955, low); leaf(0.92, mid);
    const gr = g.createRadialGradient(c - R * 0.25, c - R * 0.3, R * 0.1, c, c, R);
    gr.addColorStop(0, 'rgba(190,240,214,0.28)'); gr.addColorStop(0.6, 'rgba(190,240,214,0.05)'); gr.addColorStop(1, 'rgba(10,40,50,0.28)');
    g.save(); g.beginPath(); g.ellipse(c, c, R * 0.92, ry * 0.92, 0, 0, Math.PI * 2); g.clip();
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 15; i++) {   // 葉脈
      const a = a0 + (i / 15) * Math.PI * 2, x1 = c + Math.cos(a) * R * 0.86, y1 = c + Math.sin(a) * ry * 0.86;
      g.strokeStyle = 'rgba(24,74,72,0.42)'; g.lineWidth = 3; g.beginPath(); g.moveTo(c, c); g.lineTo(x1, y1); g.stroke();
      g.strokeStyle = 'rgba(170,226,196,0.4)'; g.lineWidth = 1; g.beginPath(); g.moveTo(c, c - 1.4); g.lineTo(x1, y1 - 1.4); g.stroke();
      for (const d of [-0.13, 0.13]) { g.strokeStyle = 'rgba(24,74,72,0.26)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(c + Math.cos(a) * R * 0.5, c + Math.sin(a) * ry * 0.5); g.lineTo(c + Math.cos(a + d) * R * 0.86, c + Math.sin(a + d) * ry * 0.86); g.stroke(); }
    }
    g.fillStyle = hi; g.beginPath(); g.arc(c, c, 5, 0, Math.PI * 2); g.fill();
    for (let i = 0; i < 22; i++) { const a = hash(i, v, 61) * 6.283, q = Math.sqrt(hash(i, v, 62)) * 0.82; g.fillStyle = i % 3 ? 'rgba(236,250,255,0.55)' : 'rgba(255,255,255,0.85)'; g.fillRect(c + Math.cos(a) * R * q, c + Math.sin(a) * ry * q, i % 3 ? 2 : 3, 2); }   // 露
    g.restore();
    // 葉の切れこみ：切りぬいて、下の水を見せる。葉のへりの色を、切れこみのふちにも続ける（2026-12-31。前は暗い色の細い三角で、葉に刺さった黒い針に見えた）
    const at = (a, k) => [c + Math.cos(a) * R * k, c + Math.sin(a) * ry * k], notch = () => { g.beginPath(); g.moveTo(...at(a0 + 0.21, 0.4)); g.quadraticCurveTo(...at(a0 + 0.17, 0.74), ...at(a0 + 0.09, 1.02)); g.lineTo(...at(a0 + 0.33, 1.02)); g.quadraticCurveTo(...at(a0 + 0.25, 0.74), ...at(a0 + 0.21, 0.4)); g.closePath(); };
    g.save(); g.beginPath(); g.ellipse(c, c, R * 0.975, ry * 0.975, 0, 0, Math.PI * 2); g.clip();
    for (const [col, w] of [[low, 9], ['#d88fae', 5]]) { g.strokeStyle = col; g.lineWidth = w; notch(); g.stroke(); }
    g.restore();
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; notch(); g.fill(); g.globalCompositeOperation = 'source-over';
  });
}
export function paintLeaves(g, m, T, x, y) {
  const pads = m.district?.pads;
  if (!pads) return;
  for (let i = 0; i < pads.length; i++) {
    const p = pads[i];
    if (Math.abs(p.x - x) > p.r + 1 || Math.abs(p.y - y) > p.r + 1) continue;
    const im = leafArt(p.r, T, i % 3), S = im.width, ox = Math.round((p.x + 0.5) * T - S / 2), oy = Math.round((p.y + 0.5) * T - S / 2);
    const x0 = Math.max(ox, x * T), y0 = Math.max(oy, y * T), x1 = Math.min(ox + S, (x + 1) * T), y1 = Math.min(oy + S, (y + 1) * T);
    if (x1 > x0 && y1 > y0) g.drawImage(im, x0 - ox, y0 - oy, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
  }
}

/**
 * 葉を、水の照り返しとさざ波の上に、もう 1 度（2026-12-31。ui/atmosphere.js から）
 *   前は、葉のうち水のマスに出た所にだけ、空の照り返しが重なって、丸い葉に四角い段が見えた。skip(x, y)：花びらのかぶさるマス
 */
export function leavesOver(g, m, T, xa, xb, ya, yb, skip = () => false) {
  for (const [i, p] of (m.district?.pads ?? []).entries()) {
    const R = p.r + 1;
    if (p.x + R < xa || p.x - R > xb || p.y + R < ya || p.y - R > yb) continue;
    const im = leafArt(p.r, T, i % 3), S = im.width, ox = Math.round((p.x + 0.5) * T - S / 2), oy = Math.round((p.y + 0.5) * T - S / 2);
    for (let y = Math.max(0, p.y - R); y <= Math.min(m.h - 1, p.y + R); y++) for (let x = Math.max(0, p.x - R); x <= Math.min(m.w - 1, p.x + R); x++) {
      const ok = (a) => m.explored[y * m.w + a] && (waterOf(m, a, y) || decoOf(m, a, y) === DECO.LILYPAD) && !skip(a, y);
      if (!ok(x)) continue;
      const a = x;
      while (x < Math.min(m.w - 1, p.x + R) && ok(x + 1)) x++;   // 横につないで、貼る回数をへらす
      const x0 = Math.max(ox, a * T), y0 = Math.max(oy, y * T), x1 = Math.min(ox + S, (x + 1) * T), y1 = Math.min(oy + S, (y + 1) * T);
      if (x1 > x0 && y1 > y0) g.drawImage(im, x0 - ox, y0 - oy, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
    }
  }
}

/** 浮いている小さな物：葉と睡蓮・花びら（岸から離れた水のところどころ） */
function drift(g, T, x, y, code) {
  const px = x * T, py = y * T, r = hash(x, y, 71);
  if (r < 0.05 && !code) {
    const cx = px + T * (0.35 + 0.3 * hash(x, y, 72)), cy = py + T * 0.55;
    for (const [dx, dy, q] of [[-11, 4, 10], [10, 6, 8], [1, -6, 9]]) { g.fillStyle = 'rgba(12,14,52,0.35)'; g.beginPath(); g.ellipse(cx + dx + 1, cy + dy + 2, q, q * 0.62, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#458672'; g.beginPath(); g.ellipse(cx + dx, cy + dy, q, q * 0.62, 0, 0.3, Math.PI * 2 - 0.1); g.lineTo(cx + dx, cy + dy); g.fill(); g.fillStyle = 'rgba(170,226,196,0.4)'; g.fillRect(cx + dx - q * 0.5, cy + dy - q * 0.3, q * 0.7, 1.4); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2; g.fillStyle = i % 2 ? '#ffd9ea' : '#f7a9ca'; g.beginPath(); g.ellipse(cx + Math.cos(a) * 5, cy + Math.sin(a) * 3 - 1, 4, 2, a, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ffe49a'; g.fillRect(cx - 2, cy - 2.5, 4, 3);
  } else if (r > 0.86) {
    for (let i = 0; i < 2 + Math.floor(hash(x, y, 73) * 3); i++) { g.fillStyle = i % 2 ? 'rgba(255,196,222,0.85)' : 'rgba(255,232,242,0.85)'; g.beginPath(); g.ellipse(px + 8 + hash(x, y, 74 + i) * (T - 16), py + 20 + hash(x, y, 80 + i) * (T - 30), 3, 1.7, hash(x, y, 90 + i) * 3, 0, Math.PI * 2); g.fill(); }
  }
}

/** 水のマス 1 つ（動かない所）：水 → 灯りの映りこみ → 浮いている物 → 岸 → 葉 */
export function paintLagoonWater(g, m, T, x, y) {
  stillCell(g, T, x, y);
  const code = shoreCode(m, x, y), px = x * T, py = y * T;
  g.save();
  g.translate(px, py);
  mirrorLamp(g, T, lampAt(m, x, y), lampAt(m, x, y - 1), lampAt(m, x, y - 2));
  g.restore();
  const fall = stepRow(m, y);   // 石段の行：段々の滝（2026-12-30）
  if (fall) paintCascade(g, T, x, y); else drift(g, T, x, y, code);
  if (code) {
    const K = (dx, dy) => bankOf(m, x + dx, y + dy), k = N4.map(([a, b]) => K(a, b));
    const cs = [[-1, -1, 0, 2], [1, -1, 0, 3], [-1, 1, 1, 2], [1, 1, 1, 3]].map(([dx, dy, a, b]) => (k[a] || k[b] ? 0 : K(dx, dy)));
    const v = Math.floor(hash(x, y, 24) * 5);
    const top = k[0];
    if (fall) k[0] = 0;   // 石段の行：奥の岸の絵は、立った面に掛かって縦に伸びる。かわりに、平らな所だけの口を（paintSpout。2026-12-31）
    if (k.some((q) => q && q !== 4) || cs.some((q) => q === 1 || q === 2)) g.drawImage(art(`lagoon:bank:${T}:${v}:${k.join('')}:${cs.join('')}`, T, T, (cg) => paintBank(cg, T, k, cs, v)), px, py);
    if (fall && (top === 1 || top === 3)) paintSpout(g, T, x, y, top);
    if (!fall && top === 3 && decoOf(m, x, y - 1) === DECO.BRIDGE) bridgeMirror(g, T, px, py);   // 橋が、水に映る（2026-12-31）
    houseGlow(g, m, T, x, y, fall ? 0 : BANK);   // 家の窓の灯りが、水に落ちる（2026-12-31）
  }
  paintLeaves(g, m, T, x, y);
}
/** 覚えた絵を描き直すかどうかの印 */
export const waterSig = (m, x, y) => shoreCode(m, x, y) * 27 + lampAt(m, x, y) * 9 + lampAt(m, x, y - 1) * 3 + lampAt(m, x, y - 2);

/** 陸のマスの、水に面した辺のふち石（床の絵の上に） */
export function lagoonEdge(g, m, T, x, y, dk) {
  if (dk === DECO.LILYPAD || dk === DECO.PETALBR) return;
  const wet = (dx, dy) => { const k = bankOf(m, x + dx, y + dy); return k === 0 || k === 4 || k === 5; };
  const on = N4.map(([a, b]) => wet(a, b));
  if (!on.some(Boolean) && !N8.some(([a, b]) => wet(a, b))) return;
  const boat = dk === DECO.BOATDECK, br = dk === DECO.BRIDGE || dk === DECO.PLANK, W = br ? 5 : 8;
  const c = boat ? ['#fbf4fa', '#d98aab', '#e8c66a'] : br ? ['#f8f4ff', '#a69ec4', '#ffffff'] : ['#ece6f6', '#8d86ab', '#ffffff'];
  g.save();
  g.translate(x * T, y * T);
  const edge = (X, Y, w, h, inX, inY) => {   // 内がわの細い影 → 石 → 上の光・目地
    const long = w > h;
    box(g, 'rgba(34,24,72,0.34)', X + (long ? 0 : inX * 3), Y + (long ? inY * 3 : 0), w, h);
    box(g, c[1], X, Y, w, h); box(g, c[0], X + (long ? 0 : 1), Y + (long ? 1 : 0), long ? w : w - 2, long ? h - 2 : h);
    g.globalAlpha = 0.7; box(g, c[2], X + (long ? 0 : inX < 0 ? w - 2 : 1), Y + (long ? (inY < 0 ? h - 2 : 1) : 0), long ? w : 1.2, long ? 1.2 : h); g.globalAlpha = 1;
    if (!boat) for (const q of [0.18, 0.68]) box(g, 'rgba(90,80,130,0.45)', long ? T * q : X, long ? Y : T * q, long ? 1.2 : w, long ? h : 1.2);
  };
  if (on[2]) edge(0, 0, W, T, 1, 0);
  if (on[3]) edge(T - W, 0, W, T, -1, 0);
  if (on[0]) edge(0, 0, T, W, 0, 1);
  if (on[1]) edge(0, T - W, T, W, 0, -1);
  N8.forEach(([dx, dy], i) => {   // 角だけ水：小さな角石
    if (!wet(dx, dy) || on[dy < 0 ? 0 : 1] || on[dx < 0 ? 2 : 3]) return;
    box(g, c[1], dx < 0 ? 0 : T - W, dy < 0 ? 0 : T - W, W, W); box(g, c[0], dx < 0 ? 1 : T - W + 1, dy < 0 ? 1 : T - W + 1, W - 2, W - 2);
  });
  if (!boat && !br && on[1] && hash(x, y, 95) < 0.25) decoHeart(g, T / 2, T - W / 2, 3, '#e58ab0');   // 手前のふち石に、小さなハートの浮き彫り
  g.restore();
}
/** 水のマスか（手すり・さざ波で使う） */
export { waterOf };
