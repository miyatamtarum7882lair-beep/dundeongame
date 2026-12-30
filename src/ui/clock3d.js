// File: src/ui/clock3d.js
// 時計塔（2026-12-03）：真鍮の歯車と、時を刻む音の部屋
//   床：こげ茶の板張りに、部屋の真ん中を中心とした、真鍮の象嵌の文字盤（ローマ数字の輪）。
//     振り子の床（真ん中の縦の列）は、真鍮の溝。金色の振り子の影が、左右にゆっくり払う
//   囲い：濃い板壁に、むき出しの歯車と、丸い文字盤（針の先はハート）
//   大歯車（立体）：鉄の台の上に立つ、大小ふたつの噛みあった真鍮の歯車。ゆっくり回る
//   柱時計（立体）：背の高い、こげ茶の柱時計。文字盤と、ガラスの窓の中で揺れる振り子
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { roomOfKindAt, cachedArt, box, shadowEllipse, heart } from './room3dKit.js';
import { hashRoom } from './cellHash.js';
import { DECO } from '../dungeon/tiles.js';
import { poly } from './drawKit.js';
import { dimPen } from './dimPen.js';
import { glQuad } from './glScene.js';
import { persp } from './perspective.js';

export const clockRoomAt = (exp, x, y) => roomOfKindAt(exp, 'clock', x, y);

const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];

/** 平らな歯車（g の原点を中心に。teeth：歯の数） */
function gear(g, R, teeth, col, hole = '#2a1a12') {
  g.fillStyle = col;
  g.beginPath();
  for (let k = 0; k < teeth * 2; k++) {
    const a0 = (k / (teeth * 2)) * Math.PI * 2;
    const a1 = ((k + 1) / (teeth * 2)) * Math.PI * 2;
    const rr = k % 2 ? R * 0.84 : R;
    g.lineTo(Math.cos(a0) * rr, Math.sin(a0) * rr);
    g.lineTo(Math.cos(a1) * rr, Math.sin(a1) * rr);
  }
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.25)';
  g.beginPath(); g.arc(0, 0, R * 0.62, 0, Math.PI * 2); g.fill();
  g.fillStyle = col;
  g.beginPath(); g.arc(0, 0, R * 0.55, 0, Math.PI * 2); g.fill();
  // 輻（4 本）と穴
  g.fillStyle = hole;
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    g.beginPath(); g.ellipse(Math.cos(a) * R * 0.32, Math.sin(a) * R * 0.32, R * 0.14, R * 0.1, a, 0, Math.PI * 2); g.fill();
  }
  g.beginPath(); g.arc(0, 0, R * 0.12, 0, Math.PI * 2); g.fill();
}

// ---------------- 床（真上から）----------------
export function drawClockFloor(g, exp, map, x, y, T, stairs, time) {
  const px = x * T;
  const py = y * T;
  const r = clockRoomAt(exp, x, y);
  // こげ茶の板張り（横の板）
  for (let s = 0; s < T; s += 12) {
    const v = hashRoom(x, y * 8 + s / 12);
    g.fillStyle = v < 0.5 ? '#3e2a1c' : '#46301f';
    g.fillRect(px, py + s, T, 11);
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(px, py + s + 11, T, 1);
    g.fillRect(px + ((x * 37 + s * 3) % T), py + s, 1, 11);
  }
  if (r) {
    const cx = (r.x + r.w / 2) * T;
    const cy = (r.y + r.h / 2) * T;
    const R = Math.min(r.w - 2, r.h - 2) * T * 0.48;
    g.save();
    g.beginPath(); g.rect(px, py, T, T); g.clip();
    // 文字盤の象嵌：真鍮の輪と、ローマ数字
    if (R > T) {
      g.strokeStyle = 'rgba(214,170,90,0.75)';
      g.lineWidth = 3;
      g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(cx, cy, R - 30, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(232,196,110,0.85)';
      g.font = `bold ${Math.round(T * 0.22)}px serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2 - Math.PI / 2;
        g.fillText(ROMAN[k], cx + Math.cos(a) * (R - 15), cy + Math.sin(a) * (R - 15));
      }
      // 目盛り
      for (let k = 0; k < 60; k++) {
        const a = (k / 60) * Math.PI * 2;
        const l = k % 5 ? 4 : 8;
        g.fillRect(cx + Math.cos(a) * (R - 32) - 1, cy + Math.sin(a) * (R - 32) - 1, 2, 2);
        if (!(k % 5)) { g.beginPath(); g.moveTo(cx + Math.cos(a) * (R - 32), cy + Math.sin(a) * (R - 32)); g.lineTo(cx + Math.cos(a) * (R - 32 - l), cy + Math.sin(a) * (R - 32 - l)); g.stroke(); }
      }
    }
    g.restore();
  }
  // 振り子の床：真鍮の溝と、左右に払う振り子の影（金色）
  if (map.decoAt?.(x, y) === DECO.PENDULUM) {
    g.fillStyle = 'rgba(20,10,5,0.45)';
    g.fillRect(px + 6, py, T - 12, T);
    g.fillStyle = '#b8903e';
    g.fillRect(px + 6, py, 2, T);
    g.fillRect(px + T - 8, py, 2, T);
    const sw = Math.sin(time * 1.6 + y * 0.35);
    const bx = px + T / 2 + sw * (T * 0.32);
    // 払った跡（弧）
    g.strokeStyle = 'rgba(255,211,107,0.35)';
    g.lineWidth = 3;
    g.beginPath(); g.arc(px + T / 2, py - T * 0.6, T * 1.15, Math.PI / 2 - 0.32, Math.PI / 2 + 0.32); g.stroke();
    const gl = g.createRadialGradient(bx, py + T * 0.55, 0, bx, py + T * 0.55, T * 0.32);
    gl.addColorStop(0, 'rgba(255,215,120,0.75)');
    gl.addColorStop(1, 'rgba(255,215,120,0)');
    g.fillStyle = gl;
    g.fillRect(px, py, T, T);
    heart(g, bx, py + T * 0.55, 5, 'rgba(255,140,190,0.85)');
  }
  if (stairs) {
    const S = ['#c9a24a', '#a8843a', '#8a6a2a', '#6a5020'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

// ---------------- 壁（板壁・むき出しの歯車・文字盤）----------------
function clockWallFace(T, WH, v) {
  return cachedArt(`clock:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    g.fillStyle = '#2e1e14';
    g.fillRect(0, 0, T, WH);
    for (let xx = 0; xx < T; xx += 16) {
      g.fillStyle = hashRoom(xx, v) < 0.5 ? '#36241a' : '#32211a';
      g.fillRect(xx, 0, 15, WH);
    }
    g.fillStyle = '#8a6a2a';
    g.fillRect(0, 0, T, 5);
    const top = 30;
    if (v === 0) {
      // 丸い文字盤（ハートの針）
      const cx = T / 2;
      const cy = top + 34;
      const R = Math.min(T * 0.4, 34);
      g.fillStyle = '#c9a24a';
      g.beginPath(); g.arc(cx, cy, R + 4, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f6ecd6';
      g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3a2416';
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        g.fillRect(cx + Math.cos(a) * (R - 5) - 1.5, cy + Math.sin(a) * (R - 5) - 1.5, 3, 3);
      }
      g.strokeStyle = '#3a2416';
      g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - R * 0.35, cy - R * 0.4); g.stroke();
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + R * 0.55, cy - R * 0.5); g.stroke();
      heart(g, cx + R * 0.6, cy - R * 0.56, 3.5, '#ff5ea8');
      g.fillStyle = '#3a2416';
      g.beginPath(); g.arc(cx, cy, 2.5, 0, Math.PI * 2); g.fill();
    } else if (v === 1) {
      // むき出しの歯車（大小）
      for (const [x, y, R, n, col] of WALL_GEARS) {
        g.save(); g.translate(T * x, y);
        if (persp.useGL) { g.fillStyle = 'rgba(12,6,4,0.55)'; g.beginPath(); g.arc(2, 3, R + 1.5, 0, Math.PI * 2); g.fill(); } else gear(g, R, n, col);   // 歯車は、あとで回しながら貼る（wallGearsGL）
        g.restore();
      }
    } else if (v === 2) {
      // 振り子の柱時計（2026-12-29：前は、床まである羽目板。扉に見えた）
      const cx = T / 2;
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(cx - 14, top + 6, 34, 78);
      g.fillStyle = '#5a3418'; g.beginPath(); g.moveTo(cx - 20, top + 8); g.lineTo(cx, top - 10); g.lineTo(cx + 20, top + 8); g.closePath(); g.fill();   // 屋根
      g.fillStyle = '#7a4a24'; g.fillRect(cx - 16, top + 8, 32, 68);
      g.fillStyle = 'rgba(255,220,160,0.25)'; g.fillRect(cx - 16, top + 8, 32, 1.4); g.fillRect(cx - 16, top + 8, 1.4, 68);
      g.fillStyle = '#c9a24a'; g.beginPath(); g.arc(cx, top + 24, 13, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#f6ecd6'; g.beginPath(); g.arc(cx, top + 24, 11, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#3a2416'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx - 5, top + 20); g.lineTo(cx, top + 24); g.lineTo(cx, top + 16); g.stroke();
      g.fillStyle = '#1c1008'; g.fillRect(cx - 11, top + 41, 22, 31);   // 振り子の窓
      g.strokeStyle = '#c9a24a'; g.lineWidth = 1.2; g.strokeRect(cx - 11, top + 41, 22, 31);
      g.beginPath(); g.moveTo(cx, top + 41); g.lineTo(cx + 4, top + 60); g.stroke();
      heart(g, cx + 4.5, top + 63, 5, '#ff6fae');
      g.fillStyle = '#c9a24a'; g.beginPath(); g.moveTo(cx - 12, top + 76); g.lineTo(cx + 12, top + 76); g.lineTo(cx, top + 86); g.closePath(); g.fill();
    }
    g.fillStyle = '#1e140c';
    g.fillRect(0, WH - 24, T, 24);
    g.fillStyle = '#8a6a2a';
    g.fillRect(0, WH - 25, T, 2);
  });
}
function clockCap(T) {
  return cachedArt(`clock:cap:${T}`, T, T, (g) => {
    g.fillStyle = '#3a2618';
    g.fillRect(0, 0, T, T);
    g.fillStyle = '#8a6a2a';
    g.fillRect(0, T - 4, T, 3);
  });
}
/** 壁の歯車：[横の割合, 上からの高さ, 半径, 歯の数, 色, 速さ] */
const WALL_GEARS = [[0.38, 60, 24, 12, '#a8843a', 0.16], [0.75, 86, 14, 8, '#c9a24a', -0.27], [0.25, 106, 10, 7, '#8a6a2a', -0.38]];
const gearArt = (R, n, col) => cachedArt(`clock:gear:${R}:${n}:${col}`, 64, 64, (g) => { g.translate(32, 32); gear(g, 31, n, col); });
/** 壁の歯車（2026-12-31）：噛みあって、ゆっくり回る（前は、壁に描いた絵で止まっていた） */
function wallGearsGL(P, { x0, y1, T, WH, time, alpha, dim }) {
  const t = dim ? 0.5 : 1;
  for (const [x, y, R, n, col, w] of WALL_GEARS) {
    const im = gearArt(R, n, col), a = time * w + x * 9, r = R * Math.SQRT2 * (32 / 31);
    const [A, B, C, D] = [-0.75, -0.25, 0.25, 0.75].map((q) => P.ground(x0 + T * x + Math.cos(a + q * Math.PI) * r, y1 + 0.6, WH - y - Math.sin(a + q * Math.PI) * r));
    glQuad(im, A, B, C, D, 0, 0, 64, 64, [t, t, t, alpha]);
  }
}
/** bare：燭台（1）・窓や柱時計（2）のあるマス＝飾りの無い壁（どの部屋の壁も同じ。2026-12-31）。over：壁のあとに、動くものを重ねる（ui/mansion3d.js） */
export function clockWallArt(T, WH, x, y, bare = 0) {
  const v = bare ? 3 : (x + y * 2) % 3;
  return { face: clockWallFace(T, WH, v), cap: clockCap(T), over: v === 1 ? wallGearsGL : null };
}

// ---------------- 大歯車（立体）----------------
//   歯車は、手前（南）を向いた立てた円盤。P.ground の点から、マスの手前の面の上に、回る絵を貼る
export function drawCogPersp(g, P, x0, y0, T, time, seed = 0, { alpha = 1, dim = false } = {}) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2;
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g = dimPen(g);
  shadowEllipse(g, P, cx, cy + 4, T * 0.45, T * 0.16, 0.4);
  // 鉄の台と、軸受けの柱
  box(g, P, cx - T * 0.42, cy - 8, cx + T * 0.42, cy + 8, 0, 8, '#4a4450', '#3a3440', '#2e2a34');
  box(g, P, cx - 4, cy - 3, cx + 4, cy + 3, 8, 56, null, '#4a4450', '#2e2a34');
  // 歯車：大（左上・右回り）と小（右下・左回り）。噛みあう
  const dir = seed % 2 ? 1 : -1;
  const big = P.ground(cx - 4, cy, 60);
  const sm = P.ground(cx + T * 0.3, cy + 2, 28);
  const Rb = T * 0.4 * big.s;
  const Rs = T * 0.22 * sm.s;
  // 奥行きの厚み（暗い同じ形を、少し右上にずらして）
  g.save(); g.translate(big.x + 2 * big.s, big.y - 1.5 * big.s); g.rotate(time * 0.5 * dir); gear(g, Rb, 14, '#6a5020'); g.restore();
  g.save(); g.translate(big.x, big.y); g.rotate(time * 0.5 * dir); gear(g, Rb, 14, '#c9a24a', '#2a1a12'); g.restore();
  g.save(); g.translate(sm.x + 2 * sm.s, sm.y - 1.5 * sm.s); g.rotate(-time * 0.5 * dir * (14 / 8) + 0.2); gear(g, Rs, 8, '#6a5020'); g.restore();
  g.save(); g.translate(sm.x, sm.y); g.rotate(-time * 0.5 * dir * (14 / 8) + 0.2); gear(g, Rs, 8, '#e0bc62', '#2a1a12'); g.restore();
  // 軸の、桃色のハートの飾り
  heart(g, big.x, big.y + 1 * big.s, 4.5 * big.s, '#ff6fae');
  g.restore();
}

// ---------------- 柱時計（立体）----------------
export const GCLOCK_FACE_H = 104;
export function drawGrandClockPersp(g, P, x0, y0, T, time, { alpha = 1, dim = false, fade = false } = {}) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2 - 4;
  const W = 18;
  const D = 10;
  const H = 136;
  const WD1 = '#5a3420', WD2 = '#3e2214', WD3 = '#2e180e';
  g.save();
  g.globalAlpha *= alpha * (fade ? 0.35 : 1);
  if (dim) g = dimPen(g);
  shadowEllipse(g, P, cx, cy + D + 2, W + 6, 6, 0.4);
  box(g, P, cx - W - 2, cy - D - 2, cx + W + 2, cy + D + 2, 0, 10, WD1, WD2, WD3);
  box(g, P, cx - W + 2, cy - D, cx + W - 2, cy + D, 10, 82, WD1, WD2, WD3);
  box(g, P, cx - W, cy - D - 1, cx + W, cy + D + 1, 82, 124, WD1, WD2, WD3);
  // 屋根（金の縁と、ハートの飾り）
  box(g, P, cx - W - 3, cy - D - 3, cx + W + 3, cy + D + 3, 124, 130, '#c9a24a', '#a8843a', '#8a6a2a');
  box(g, P, cx - W + 4, cy - D, cx + W - 4, cy + D, 130, H, WD1, WD2, WD3);
  const ht = P.ground(cx, cy + D, H + 6);
  heart(g, ht.x, ht.y, 6 * ht.s, '#ff6fae');
  // 文字盤
  const fc = P.ground(cx, cy + D + 1.2, GCLOCK_FACE_H);
  const R = 13 * fc.s;
  g.fillStyle = '#c9a24a';
  g.beginPath(); g.arc(fc.x, fc.y, R + 2 * fc.s, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#f6ecd6';
  g.beginPath(); g.arc(fc.x, fc.y, R, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#3a2416';
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    g.fillRect(fc.x + Math.cos(a) * R * 0.8 - 0.8 * fc.s, fc.y + Math.sin(a) * R * 0.8 - 0.8 * fc.s, 1.6 * fc.s, 1.6 * fc.s);
  }
  const am = (time * Math.PI * 2) / 1200;   // 長い針は 20 分で 1 周（2026-12-31：前は 16 秒で、くるくる回っていた）
  const ah = 0.9 + am / 12;
  g.strokeStyle = '#3a2416';
  g.lineWidth = Math.max(1, 1.4 * fc.s);
  g.beginPath(); g.moveTo(fc.x, fc.y); g.lineTo(fc.x + Math.sin(ah) * R * 0.5, fc.y - Math.cos(ah) * R * 0.5); g.stroke();
  g.lineWidth = Math.max(0.8, 0.9 * fc.s);
  g.beginPath(); g.moveTo(fc.x, fc.y); g.lineTo(fc.x + Math.sin(am) * R * 0.78, fc.y - Math.cos(am) * R * 0.78); g.stroke();
  heart(g, fc.x + Math.sin(am) * R * 0.78, fc.y - Math.cos(am) * R * 0.78, 2 * fc.s, '#ff5ea8');
  // 振り子の窓（ガラス越しに、金の振り子が揺れる）
  poly(g, P.front(cx - 10, cx + 10, cy + D + 0.6, 76, 20), '#1a100a');
  const pv = P.ground(cx, cy + D + 0.8, 74);
  const L = 44;   // 振り子の長さ
  const sw = Math.sin(time * 2.2) * 0.13;   // 錘が、窓の中におさまる振れはば（前は、箱の外まで出ていた。2026-12-27）
  const bob = P.ground(cx + Math.sin(sw) * L, cy + D + 0.8, 74 - Math.cos(sw) * L);
  g.strokeStyle = '#c9a24a';
  g.lineWidth = Math.max(1, 1.2 * pv.s);
  g.beginPath(); g.moveTo(pv.x, pv.y); g.lineTo(bob.x, bob.y); g.stroke();
  g.fillStyle = '#e0bc62';
  g.beginPath(); g.arc(bob.x, bob.y, 4 * bob.s, 0, Math.PI * 2); g.fill();
  poly(g, P.front(cx - 9, cx - 3, cy + D + 1, 75, 21), 'rgba(255,255,255,0.15)');
  g.restore();
}
