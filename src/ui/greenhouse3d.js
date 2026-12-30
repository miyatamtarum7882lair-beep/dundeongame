// File: src/ui/greenhouse3d.js
// 温室（2026-12-03）：白い鉄枠のガラスの温室。むっとした湿気と、南国の植物。庭園（月夜の薔薇の庭）とは別の趣に
//   床：濡れた灰緑の石畳（目地に苔・水たまり・うすい靄）。蔓（踏むと巻きつかれる）は太い蔓と桃色の花。花は、ハイビスカスと蘭
//   囲い：白い鉄枠のガラスの壁（向こうに葉の影・結露・映りこみ）。下はレンガの腰
//   鉢植え（立体）：素焼きの大きな鉢と、広がる南国の葉。桃色の蘭の花穂。主人公が後ろにいると透ける
//   シャンデリアは無し（ガラス越しの月の明かり）
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { roomOfKindAt, cachedArt, box, shadowEllipse, heart } from './room3dKit.js';
import { hashRoom } from './cellHash.js';
import { DECO } from '../dungeon/tiles.js';
import { dimPen } from './dimPen.js';
import { glQuad } from './glScene.js';

export const greenhouseRoomAt = (exp, x, y) => roomOfKindAt(exp, 'greenhouse', x, y);

/** 五弁の花（ハイビスカス）：花びら・芯 */
function hibiscus(g, cx, cy, r, col, rot = 0) {
  g.fillStyle = col;
  for (let k = 0; k < 5; k++) {
    const a = rot + (k / 5) * Math.PI * 2;
    g.beginPath(); g.ellipse(cx + Math.cos(a) * r * 0.6, cy + Math.sin(a) * r * 0.6, r * 0.62, r * 0.42, a, 0, Math.PI * 2); g.fill();
  }
  g.fillStyle = 'rgba(120,0,40,0.55)';
  g.beginPath(); g.arc(cx, cy, r * 0.35, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#ffe36b';
  g.fillRect(cx - 0.8, cy - r * 0.9, 1.6, r * 0.7);
}

// ---------------- 床（真上から）----------------
/** 床の動くところだけ（2026-12-04：床の絵は覚えておいて、これだけ毎フレーム）：蔓・花・湿気の靄 */
export function greenhouseFloorAnim(g, exp, map, x, y, T, time) {
  const px = x * T;
  const py = y * T;
  const d = map.deco[y * map.w + x];
  if (d === DECO.VINE) {
    // 太い蔓（ゆっくり、うごめく）と、葉と、桃色の花
    const wob = Math.sin(time * 0.9 + x + y) * 2;
    for (let k = 0; k < 2; k++) {
      g.strokeStyle = k ? '#2f6a2a' : '#1e4a1e';
      g.lineWidth = k ? 3 : 6;
      g.beginPath();
      g.moveTo(px - 2, py + T * (0.3 + hashRoom(x, y, 50) * 0.4));
      g.bezierCurveTo(px + T * 0.3, py + 6 + wob, px + T * 0.6, py + T - 6 - wob, px + T + 2, py + T * (0.3 + hashRoom(x + 1, y, 50) * 0.4));
      g.stroke();
    }
    g.strokeStyle = '#3f8a34';
    g.lineWidth = 1.5;
    for (let k = 0; k < 3; k++) {   // 巻きひげ
      const cx = px + 10 + hashRoom(x, y, 55 + k) * (T - 20);
      const cy = py + 10 + hashRoom(x, y, 58 + k) * (T - 20);
      g.beginPath(); g.arc(cx, cy, 4 + k, time * 0.5 + k, time * 0.5 + k + 4.5); g.stroke();
    }
    for (let k = 0; k < 5; k++) {
      g.fillStyle = k % 2 ? '#4a9a3c' : '#2f7a2a';
      g.beginPath(); g.ellipse(px + hashRoom(x, y, 60 + k) * T, py + hashRoom(x, y, 65 + k) * T, 6, 3.5, hashRoom(x, y, 70 + k) * 3, 0, Math.PI * 2); g.fill();
    }
    for (let k = 0; k < 2; k++) heart(g, px + 12 + hashRoom(x, y, 75 + k) * (T - 24), py + 12 + hashRoom(x, y, 77 + k) * (T - 24), 4, '#ff5ea8');
  } else if (d === DECO.FLOWER) {
    // 南国の花：葉の茂みに、ハイビスカスと紫の蘭。花粉のきらめき
    for (let k = 0; k < 5; k++) {
      g.fillStyle = k % 2 ? '#2f6a2a' : '#3f7d34';
      g.beginPath(); g.ellipse(px + 10 + hashRoom(x, y, 80 + k) * (T - 20), py + 10 + hashRoom(x, y, 85 + k) * (T - 20), 11, 6, hashRoom(x, y, 90 + k) * 3, 0, Math.PI * 2); g.fill();
    }
    for (let k = 0; k < 3; k++) {
      const cx = px + 12 + hashRoom(x, y, 95 + k) * (T - 24);
      const cy = py + 12 + hashRoom(x, y, 98 + k) * (T - 24);
      if (k === 2) { g.fillStyle = '#b06bff'; for (let j = 0; j < 4; j++) { g.beginPath(); g.arc(cx + j * 3, cy - j * 2, 3, 0, Math.PI * 2); g.fill(); } }
      else hibiscus(g, cx, cy, 6, k ? '#ff5a96' : '#e0284f', hashRoom(x, y, 101 + k) * 3);
    }
    const ph = (time * 0.5 + hashRoom(x, y, 110)) % 1;
    g.fillStyle = `rgba(255,230,150,${(Math.sin(ph * Math.PI) * 0.8).toFixed(3)})`;
    g.fillRect(px + T * 0.5 + Math.sin(ph * 5) * 6, py + T * 0.6 - ph * T * 0.4, 2, 2);
  }
  // 湿気の靄
  if (hashRoom(x, y, 120) < 0.25) {
    const cx = px + T / 2 + Math.sin(time * 0.4 + x) * 8;
    const cy = py + T / 2 + Math.cos(time * 0.3 + y) * 5;
    const gr = g.createRadialGradient(cx, cy, 1, cx, cy, 26);
    gr.addColorStop(0, 'rgba(230,255,240,0.14)');
    gr.addColorStop(1, 'rgba(230,255,240,0)');
    g.fillStyle = gr;
    g.fillRect(cx - 26, cy - 26, 52, 52);
  }
}
export function drawGreenhouseFloor(g, exp, map, x, y, T, stairs, time) {
  const px = x * T;
  const py = y * T;
  const d = map.deco[y * map.w + x];
  // 灰緑の石畳（大きな升）と、目地の苔
  g.fillStyle = '#26352c';
  g.fillRect(px, py, T, T);
  for (const [ox, oy] of [[0, 0], [T / 2, 0], [0, T / 2], [T / 2, T / 2]]) {
    g.fillStyle = ['#4e5c52', '#485650', '#53625a', '#44524a'][Math.floor(hashRoom(x * 2 + ox, y * 2 + oy, 1) * 4)];
    g.fillRect(px + ox + 1.5, py + oy + 1.5, T / 2 - 3, T / 2 - 3);
  }
  g.fillStyle = 'rgba(110,170,80,0.55)';
  for (let i = 0; i < 6; i++) {
    const h = hashRoom(x, y, 10 + i);
    if (h < 0.5) g.fillRect(px + Math.floor(hashRoom(x, y, 20 + i) * T), py + (i % 2 ? T / 2 - 1.5 : 0), 5, 3);
    else g.fillRect(px + (i % 2 ? T / 2 - 1.5 : 0), py + Math.floor(hashRoom(x, y, 30 + i) * T), 3, 5);
  }
  // 水たまり（天井の月が映る）
  if (hashRoom(x, y, 40) < 0.18) {
    const cx = px + 12 + hashRoom(x, y, 41) * (T - 24);
    const cy = py + 12 + hashRoom(x, y, 42) * (T - 24);
    g.fillStyle = 'rgba(30,60,70,0.55)';
    g.beginPath(); g.ellipse(cx, cy, 12, 7, 0.2, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(200,230,255,0.35)';
    g.beginPath(); g.ellipse(cx - 3, cy - 2, 4, 2, 0.2, 0, Math.PI * 2); g.fill();
  }
  if (time >= 0) greenhouseFloorAnim(g, exp, map, x, y, T, time);   // time < 0：覚えておく絵（動くところは、毎フレーム）
  if (stairs) {
    const S = ['#e6d28f', '#c9b46d', '#a8944f', '#857535'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

// ---------------- 壁（白い鉄枠のガラス）----------------
function glassWallFace(T, WH, v) {
  return cachedArt(`gh:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, WH);
    gr.addColorStop(0, '#8fbcd0');   // 朝の空と、外の木立（2026-12-31：前は夜の色で、日の差す朝の部屋に合わなかった）
    gr.addColorStop(1, '#c4dcc0');
    g.fillStyle = gr;
    g.fillRect(0, 0, T, WH);
    // 向こうの葉の影
    for (let i = 0; i < 14; i++) {
      g.fillStyle = `rgba(20,70,40,${(0.5 + hashRoom(i, v, 1) * 0.4).toFixed(2)})`;
      g.beginPath(); g.ellipse(hashRoom(i, v, 2) * T, 40 + hashRoom(i, v, 3) * (WH - 70), 14, 6, hashRoom(i, v, 4) * 3, 0, Math.PI * 2); g.fill();
    }
    // 結露
    g.fillStyle = 'rgba(220,240,255,0.25)';
    for (let i = 0; i < 40; i++) g.fillRect(hashRoom(i, v, 5) * T, hashRoom(i, v, 6) * (WH - 30), 1.5, 1.5 + hashRoom(i, v, 7) * 3);
    // 映りこみ（斜めの光）
    g.fillStyle = 'rgba(255,255,255,0.1)';
    g.beginPath(); g.moveTo(T * 0.2, 0); g.lineTo(T * 0.45, 0); g.lineTo(T * 0.05, WH * 0.6); g.lineTo(-T * 0.2, WH * 0.6); g.closePath(); g.fill();
    // 白い鉄枠
    g.fillStyle = '#e8eef0';
    g.fillRect(0, 0, 3, WH);
    g.fillRect(T / 2 - 1, 0, 2, WH - 30);
    for (let yy = 0; yy < WH - 30; yy += 38) g.fillRect(0, yy, T, 2);
    g.fillRect(0, 0, T, 6);
    // 飾りの、桃色のガラスの升（ところどころ）
    if (v % 2 === 0) { g.fillStyle = 'rgba(255,120,180,0.35)'; g.fillRect(T / 2 + 2, 40, T / 2 - 3, 36); heart(g, T * 0.75, 58, 5, 'rgba(255,180,215,0.6)'); }
    // レンガの腰
    for (let yy = WH - 30, r = 0; yy < WH; yy += 8, r++) for (let xx = (r % 2) * 8 - 8; xx < T; xx += 16) {
      g.fillStyle = ['#8a4a36', '#7a4030', '#965040'][Math.floor(hashRoom(xx + 9, yy, v) * 3)];
      g.fillRect(xx + 1, yy + 1, 14, 6);
    }
    g.fillStyle = '#e8eef0';
    g.fillRect(0, WH - 31, T, 2);
  });
}
function glassCap(T) {
  return cachedArt(`gh:cap:${T}`, T, T, (g) => {
    g.fillStyle = '#5a8a90';
    g.fillRect(0, 0, T, T);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(0, 0, T, T / 2);
    g.fillStyle = '#e8eef0';
    g.fillRect(0, 0, T, 3);
    g.fillRect(0, T / 2, T, 2);
    g.fillRect(0, 0, 3, T);
  });
}
/** ガラスを伝う雨つぶ（2026-12-31）：1 枚に 2 本。途中で 1 回、止まってから落ちる */
function glassDropsGL(P, { x0, y1, T, WH, time, x, y, alpha }) {
  for (let k = 0; k < 2; k++) {
    const t = (time / (4.5 + 3.5 * hashRoom(x, y, 60 + k)) + hashRoom(x, y, 64 + k)) % 1;
    const u = t < 0.38 ? t : t < 0.55 ? 0.38 : 0.38 + (t - 0.55) * 1.378;
    const wx = x0 + 5 + hashRoom(x, y, 68 + k) * (T - 10), h = WH - 8 - u * (WH - 52), a = alpha * 0.55 * Math.min(1, t * 9, (1 - t) * 9);
    const q = (dx, hh) => P.ground(wx + dx, y1 + 0.6, hh);
    glQuad(null, q(-0.7, h + 13), q(0.7, h + 13), q(0.9, h), q(-0.9, h), 0, 0, 0, 0, [[1, 1, 1, 0], [1, 1, 1, 0], [1, 1, 1, a], [1, 1, 1, a]]);
  }
}
/** ガラスの壁には、燭台を掛けない（noTorch）。over：伝う雨つぶ */
export function greenhouseWallArt(T, WH, x, y) {
  return { face: glassWallFace(T, WH, Math.floor(hashRoom(x, y, 21) * 4)), cap: glassCap(T), noTorch: true, over: glassDropsGL };
}

// ---------------- 鉢植え（立体）----------------
export function drawPlantPersp(g, P, x0, y0, T, time, seed, { alpha = 1, dim = false, fade = false } = {}) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2 + 4;
  g.save();
  g.globalAlpha *= alpha * (fade ? 0.42 : 1);
  if (dim) g = dimPen(g);
  shadowEllipse(g, P, cx, cy + 6, 26, 9, 0.35);
  // 素焼きの鉢（下すぼまりの箱ふう）と、ふち
  box(g, P, cx - 13, cy - 13, cx + 13, cy + 13, 0, 28, null, '#a85a34', '#8a4626', '#7a3e22');
  box(g, P, cx - 16, cy - 16, cx + 16, cy + 16, 28, 34, '#3a2414', '#c06a3c', '#9a5230');
  {
    const a = P.ground(cx - 13, cy + 13.5, 16), b = P.ground(cx + 13, cy + 13.5, 16);
    g.strokeStyle = 'rgba(255,200,170,0.4)';
    g.lineWidth = Math.max(1, 1.5 * a.s);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  // 葉：鉢の真ん中から、四方へ反って広がる（奥の葉から）
  const n = 9;
  const leaves = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + hashRoom(seed, k, 1) * 0.5;
    leaves.push({ a, R: 34 + hashRoom(seed, k, 2) * 26, up: 70 + hashRoom(seed, k, 3) * 60, w: 9 + hashRoom(seed, k, 4) * 6 });
  }
  leaves.sort((p, q) => Math.sin(p.a) - Math.sin(q.a));
  const sway = Math.sin(time * 0.8 + seed) * 2;
  for (const L of leaves) {
    const base = P.ground(cx, cy, 34);
    const tipW = { x: cx + Math.cos(L.a) * L.R + sway, y: cy + Math.sin(L.a) * L.R * 0.8 };
    const tip = P.ground(tipW.x, tipW.y, L.up * 0.55);
    const mid = P.ground(cx + Math.cos(L.a) * L.R * 0.5, cy + Math.sin(L.a) * L.R * 0.4, L.up);
    const nx = -(tip.y - base.y);
    const ny = tip.x - base.x;
    const len = Math.max(1, Math.hypot(nx, ny));
    const ww = L.w * mid.s;
    const ox = (nx / len) * ww;
    const oy = (ny / len) * ww;
    const shade = 0.75 + 0.25 * Math.sin(L.a + 1);
    g.fillStyle = `rgb(${Math.round(50 * shade)},${Math.round(130 * shade)},${Math.round(60 * shade)})`;
    g.beginPath();
    g.moveTo(base.x, base.y);
    g.quadraticCurveTo(mid.x + ox, mid.y + oy, tip.x, tip.y);
    g.quadraticCurveTo(mid.x - ox, mid.y - oy, base.x, base.y);
    g.fill();
    g.strokeStyle = 'rgba(180,230,150,0.45)';
    g.lineWidth = Math.max(0.8, mid.s);
    g.beginPath(); g.moveTo(base.x, base.y); g.quadraticCurveTo(mid.x, mid.y, tip.x, tip.y); g.stroke();
  }
  // 桃色の蘭の花穂
  {
    const s0 = P.ground(cx + 6, cy, 34);
    const s1 = P.ground(cx + 10, cy, 128);
    g.strokeStyle = '#3f7d34';
    g.lineWidth = Math.max(1, 1.5 * s0.s);
    g.beginPath(); g.moveTo(s0.x, s0.y); g.quadraticCurveTo(s1.x + 10 * s1.s, (s0.y + s1.y) / 2, s1.x, s1.y); g.stroke();
    for (let k = 0; k < 5; k++) {
      const q = P.ground(cx + 10 + k * 2, cy, 128 - k * 12);
      hibiscus(g, q.x + 4 * q.s, q.y, 4.2 * q.s, k % 2 ? '#ff86b4' : '#ff5ea8', k);
    }
  }
  g.restore();
}
