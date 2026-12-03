// File: src/ui/kitchen3d.js
// 厨房（2026-12-03）：甘い匂いの、お菓子づくりの台所
//   床：クリーム色と薄桃の市松のタイル。粉砂糖のうすい跡と、ところどころに苺。クリームの床（ぬるぬる）は、地形の絵（signatureView）で
//   囲い：白い角タイルに桃色の縁。吊るした銅の鍋・ジャムの瓶の棚・桃色の格子のカーテンの窓
//   調理台（立体）：奥の壁ぞいの、木の戸棚と大理石の天板。上に、泡立てたクリームのボウル・焼きかけのケーキ・苺の籠・クッキーの天板。
//     ところどころ、火の入ったかまど（桃色のソースが煮える鍋と、湯気）
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { DECO, TILE } from '../dungeon/generate.js';
import { hash, roomOfKindAt, cachedArt, box, shadowEllipse } from './room3dKit.js';

export const kitchenRoomAt = (exp, x, y) => roomOfKindAt(exp, 'kitchen', x, y);

function heart(g, cx, cy, s, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.9);
  g.fill();
}
const poly = (g, pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill(); };
const isCounter = (map, x, y) => map.decoAt?.(x, y) === DECO.TABLE && map.tileAt(x, y) === TILE.WALL;
/** かまどのマス（明かりの地図でも使う）：調理台の列の、4 つおき（端から 1 つ目から） */
export function kitchenStoveAt(map, x, y) {
  if (!isCounter(map, x, y)) return false;
  let n = 0;
  while (isCounter(map, x - n - 1, y)) n++;
  return n % 4 === 1;
}
export const COUNTER_H = 44;

// ---------------- 床（真上から）----------------
export function drawKitchenFloor(g, exp, map, x, y, T, stairs, time) {
  const px = x * T;
  const py = y * T;
  const H = T / 2;
  for (let k = 0; k < 4; k++) {
    const sx = (k % 2) * H;
    const sy = (k >> 1) * H;
    g.fillStyle = (k === 0 || k === 3) ? '#f6ead8' : '#f2c6d2';
    g.fillRect(px + sx, py + sy, H, H);
    g.fillStyle = 'rgba(255,255,255,0.25)';
    g.fillRect(px + sx + 2, py + sy + 2, H - 8, 2);
  }
  // 目地
  g.fillStyle = 'rgba(150,110,110,0.35)';
  g.fillRect(px, py, T, 1); g.fillRect(px, py + H, T, 1);
  g.fillRect(px, py, 1, T); g.fillRect(px + H, py, 1, T);
  // 粉砂糖の跡
  if (hash(x, y, 2) < 0.35) {
    g.fillStyle = 'rgba(255,255,255,0.5)';
    const cx = px + hash(x, y, 4) * T;
    const cy = py + hash(y, x, 4) * T;
    g.beginPath(); g.ellipse(cx, cy, 10 + hash(x, y, 6) * 8, 6, hash(x, y, 7) * 3, 0, Math.PI * 2); g.fill();
  }
  // こぼれた苺
  if (hash(x, y, 11) < 0.1) {
    const cx = px + 12 + hash(x, y, 12) * (T - 24);
    const cy = py + 12 + hash(y, x, 12) * (T - 24);
    g.fillStyle = '#e0203a';
    g.beginPath(); g.moveTo(cx - 4, cy - 2); g.quadraticCurveTo(cx, cy + 9, cx + 4, cy - 2); g.quadraticCurveTo(cx, cy - 5, cx - 4, cy - 2); g.fill();
    g.fillStyle = '#3a8a3a';
    g.fillRect(cx - 3, cy - 4, 6, 2);
  }
  if (stairs) {
    const S = ['#e8d8c8', '#d0bcaa', '#b8a08c', '#9a826e'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

// ---------------- 壁（白い角タイル・銅の鍋・ジャムの棚・窓）----------------
function kitchenWallFace(T, WH, v) {
  return cachedArt(`kitchen:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    // 上：桃色がかった漆喰。下：白い角タイル（腰から上、半分まで）
    g.fillStyle = '#f2dede';
    g.fillRect(0, 0, T, WH);
    const ty = Math.round(WH * 0.42);
    g.fillStyle = '#fbf7f4';
    g.fillRect(0, ty, T, WH - ty);
    g.fillStyle = 'rgba(150,130,140,0.35)';
    for (let yy = ty; yy < WH; yy += 8) {
      g.fillRect(0, yy, T, 1);
      const off = ((yy - ty) / 8) % 2 ? 8 : 0;
      for (let xx = off; xx < T; xx += 16) g.fillRect(xx, yy, 1, 8);
    }
    g.fillStyle = '#ff8ac0';
    g.fillRect(0, ty - 3, T, 3);
    g.fillRect(0, WH - 10, T, 2);
    g.fillStyle = '#b8a090';
    g.fillRect(0, 0, T, 6);
    const top = 18;
    if (v === 0) {
      // 吊るした銅の鍋（横木から）
      g.fillStyle = '#5a3a24';
      g.fillRect(4, top, T - 8, 3);
      for (const [cx, R] of [[T * 0.28, 9], [T * 0.62, 12], [T * 0.86, 7]]) {
        g.strokeStyle = '#5a3a24';
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(cx, top + 3); g.lineTo(cx, top + 10); g.stroke();
        g.fillStyle = '#c0703a';
        g.beginPath(); g.arc(cx, top + 10 + R, R, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#e8a060';
        g.beginPath(); g.arc(cx - R * 0.3, top + 10 + R * 0.7, R * 0.35, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#7a4020';
        g.fillRect(cx - 1.5, top + 10 + R * 2, 3, 8);
      }
    } else if (v === 1) {
      // ジャムとクッキーの瓶の棚
      for (let s = 0; s < 2; s++) {
        const sy = top + 14 + s * 24;
        g.fillStyle = '#8a5a3a';
        g.fillRect(4, sy + 14, T - 8, 3);
        for (let k = 0; k < 3; k++) {
          const cx = 12 + k * ((T - 24) / 2);
          const col = ['#e0306a', '#ff8ac0', '#c07a40'][(k + s) % 3];
          g.fillStyle = 'rgba(255,255,255,0.6)';
          g.fillRect(cx - 5, sy, 10, 14);
          g.fillStyle = col;
          g.fillRect(cx - 4, sy + 4, 8, 10);
          g.fillStyle = '#f4ecf0';
          g.fillRect(cx - 5, sy - 2, 10, 3);
          g.fillStyle = '#ff6fae';
          g.fillRect(cx - 5, sy - 1, 10, 1);
        }
      }
    } else {
      // 桃色の格子のカーテンの窓（昼の光）
      const wx = 12, wy = top + 4, ww = T - 24, wh = Math.min(ty - wy - 8, 48);
      g.fillStyle = '#fff';
      g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      const sky = g.createLinearGradient(0, wy, 0, wy + wh);
      sky.addColorStop(0, '#bfe0ff');
      sky.addColorStop(1, '#fff0f6');
      g.fillStyle = sky;
      g.fillRect(wx, wy, ww, wh);
      g.fillStyle = '#fff';
      g.fillRect(wx + ww / 2 - 1, wy, 2, wh);
      g.fillRect(wx, wy + wh / 2 - 1, ww, 2);
      for (const side of [0, 1]) {
        const cx = side ? wx + ww - 9 : wx;
        for (let yy = 0; yy < wh; yy += 4) for (let xx = 0; xx < 9; xx += 4) {
          g.fillStyle = ((xx + yy) / 4) % 2 ? '#ff9ac8' : '#fff0f6';
          g.fillRect(cx + xx, wy + yy, 4, 4);
        }
      }
      g.fillStyle = '#ff9ac8';
      g.fillRect(wx - 4, wy - 4, ww + 8, 5);
      heart(g, T / 2, wy + wh + 8, 4, '#ff6fae');
    }
  });
}
function kitchenCap(T) {
  return cachedArt(`kitchen:cap:${T}`, T, T, (g) => {
    g.fillStyle = '#c8b0a8';
    g.fillRect(0, 0, T, T);
    g.fillStyle = '#ff8ac0';
    g.fillRect(0, T - 4, T, 3);
  });
}
export function kitchenWallArt(T, WH, x, y) {
  return { face: kitchenWallFace(T, WH, (x * 5 + y * 3) % 3), cap: kitchenCap(T) };
}

// ---------------- 調理台（立体。マスごと。となりとつながる）----------------
export function drawCounterPersp(g, map, x, y, T, P, cam, time, { alpha = 1, dim = false } = {}) {
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y;
  const wE = isCounter(map, x - 1, y);
  const eE = isCounter(map, x + 1, y);
  const ax = x0 + (wE ? 0 : 2);
  const bx = x0 + T - (eE ? 0 : 2);
  const ay = y0 + 2;
  const by = y0 + T - 10;
  const H = COUNTER_H;
  const stove = kitchenStoveAt(map, x, y);
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g.filter = 'brightness(0.55)';
  poly(g, [P.ground(ax, by, 0), P.ground(bx, by, 0), P.ground(bx + 3, by + 5, 0), P.ground(ax - 3, by + 5, 0)], 'rgba(60,30,30,0.25)');
  // 戸棚（下）：木。かまどは、黒い鉄と、火の窓
  if (stove) {
    box(g, P, ax, ay, bx, by, 0, H - 4, null, '#3a3036', wE ? null : '#2a2228', eE ? null : '#221c20');
    const a = P.ground(x0 + T * 0.25, by, H * 0.62);
    const b = P.ground(x0 + T * 0.75, by, H * 0.18);
    const fl = 0.7 + 0.3 * Math.sin(time * 9 + x);
    const gr = g.createLinearGradient(0, b.y, 0, a.y);
    gr.addColorStop(0, `rgba(255,${120 + 60 * fl},80,1)`);
    gr.addColorStop(1, 'rgba(255,90,140,0.9)');
    g.fillStyle = '#1a1418';
    g.fillRect(a.x - 2, a.y - 2, b.x - a.x + 4, b.y - a.y + 4);
    g.fillStyle = gr;
    g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    g.fillStyle = 'rgba(40,20,20,0.6)';
    for (let k = 1; k < 4; k++) g.fillRect(a.x + ((b.x - a.x) * k) / 4, a.y, 1.5, b.y - a.y);
  } else {
    box(g, P, ax, ay, bx, by, 0, H - 4, null, '#a8744a', wE ? null : '#8a5a36', eE ? null : '#7a4e2e');
    // 戸棚の扉（2 枚）と、桃色のつまみ
    for (const [u0, u1] of [[0.08, 0.48], [0.52, 0.92]]) {
      const a = P.ground(x0 + T * u0, by, H - 10);
      const b = P.ground(x0 + T * u1, by, 6);
      g.strokeStyle = 'rgba(80,40,20,0.6)';
      g.lineWidth = Math.max(1, a.s);
      g.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    }
    const kn = P.ground(x0 + T / 2, by, H - 16);
    g.fillStyle = '#ff8ac0';
    g.fillRect(kn.x - 4 * kn.s, kn.y, 2.5 * kn.s, 2.5 * kn.s);
    g.fillRect(kn.x + 1.5 * kn.s, kn.y, 2.5 * kn.s, 2.5 * kn.s);
  }
  // 天板（白い大理石。かまどは、鉄の天板）
  box(g, P, ax - 1, ay, bx + 1, by + 3, H - 4, H, stove ? '#4a4048' : '#f4eeec', stove ? '#2e262c' : '#dcd2d0', wE ? null : '#c8bebc', eE ? null : '#bcb2b0');
  const cx = x0 + T / 2;
  const cy = (ay + by) / 2 + 2;
  if (stove) {
    // 煮える鍋（桃色のソース）と、湯気のハート
    box(g, P, cx - 13, cy - 11, cx + 13, cy + 11, H, H + 16, null, '#b0b4bc', '#8a8e96', '#7a7e86');
    const t = P.ground(cx, cy, H + 16);
    g.fillStyle = '#8a8e96';
    g.beginPath(); g.ellipse(t.x, t.y, 13 * t.s, 5.5 * t.s, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ff5ea8';
    g.beginPath(); g.ellipse(t.x, t.y + 0.5 * t.s, 11 * t.s, 4.5 * t.s, 0, 0, Math.PI * 2); g.fill();
    for (let k = 0; k < 3; k++) {
      const ph = (time * 0.9 + k / 3) % 1;
      const bub = P.ground(cx + (hash(k, x) - 0.5) * 14, cy, H + 16);
      g.fillStyle = `rgba(255,190,220,${0.8 * (1 - ph)})`;
      g.beginPath(); g.arc(bub.x, bub.y, (1 + ph * 2) * bub.s, 0, Math.PI * 2); g.fill();
    }
    for (let k = 0; k < 4; k++) {
      const ph = (time * 0.35 + k / 4) % 1;
      const q = P.ground(cx + Math.sin(time * 1.3 + k * 2) * 8, cy, H + 20 + ph * 60);
      const a = Math.sin(ph * Math.PI);
      g.fillStyle = `rgba(255,255,255,${0.35 * a})`;
      g.beginPath(); g.ellipse(q.x, q.y, (8 + ph * 10) * q.s, (5 + ph * 6) * q.s, 0, 0, Math.PI * 2); g.fill();
      if (k % 2 === 0) heart(g, q.x, q.y, 3.5 * q.s, `rgba(255,120,190,${0.75 * a})`);
    }
  } else {
    const kind = Math.floor(hash(x, y, 3) * 4);
    if (kind === 0) {
      // 泡立てたクリームのボウルと、泡立て器
      box(g, P, cx - 12, cy - 10, cx + 12, cy + 10, H, H + 10, null, '#ffd0e0', '#f0b0c8', '#e4a0b8');
      const t = P.ground(cx, cy, H + 10);
      g.fillStyle = '#fffaf2';
      g.beginPath(); g.ellipse(t.x, t.y - 2 * t.s, 12 * t.s, 6 * t.s, 0, 0, Math.PI * 2); g.fill();
      for (let k = 0; k < 3; k++) { g.beginPath(); g.arc(t.x - 5 * t.s + k * 5 * t.s, t.y - 5 * t.s, 3.5 * t.s, 0, Math.PI * 2); g.fill(); }
      const w0 = P.ground(cx + 4, cy, H + 12);
      const w1 = P.ground(cx + 16, cy - 4, H + 30);
      g.strokeStyle = '#c8c8d0';
      g.lineWidth = Math.max(1, 1.5 * w0.s);
      g.beginPath(); g.moveTo(w0.x, w0.y); g.lineTo(w1.x, w1.y); g.stroke();
    } else if (kind === 1) {
      // 焼きかけのケーキ（クリームを塗りかけ）
      box(g, P, cx - 12, cy - 10, cx + 12, cy + 10, H, H + 2, '#ffffff', '#e8e0e8', '#dcd4dc');
      box(g, P, cx - 9, cy - 8, cx + 9, cy + 8, H + 2, H + 16, '#fff4f6', '#e8b880', '#d8a870');
      const t = P.ground(cx, cy, H + 16);
      g.fillStyle = '#ff8ac0';
      g.fillRect(t.x - 9 * t.s, t.y + 3 * t.s, 18 * t.s, 2 * t.s);
      for (let k = 0; k < 4; k++) { g.fillStyle = '#e0203a'; g.beginPath(); g.arc(t.x - 6 * t.s + k * 4 * t.s, t.y - 1.5 * t.s, 1.8 * t.s, 0, Math.PI * 2); g.fill(); }
      heart(g, t.x, t.y - 4 * t.s, 2.5 * t.s, '#ff5ea8');
    } else if (kind === 2) {
      // 苺の籠
      box(g, P, cx - 12, cy - 8, cx + 12, cy + 8, H, H + 8, null, '#c09060', '#a07848', '#906838');
      for (let k = 0; k < 7; k++) {
        const f = P.ground(cx - 9 + (k % 4) * 6 + (k > 3 ? 3 : 0), cy - 3 + (k > 3 ? 4 : 0), H + 9);
        g.fillStyle = '#e0203a';
        g.beginPath(); g.arc(f.x, f.y, 2.6 * f.s, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#3a8a3a';
        g.fillRect(f.x - 1.5 * f.s, f.y - 3 * f.s, 3 * f.s, 1.2 * f.s);
      }
    } else {
      // ハートのクッキーの天板と、のし棒
      box(g, P, cx - 16, cy - 10, cx + 12, cy + 8, H, H + 1.5, '#9a9ea8', '#7a7e88', '#6a6e78');
      for (let k = 0; k < 6; k++) {
        const f = P.ground(cx - 11 + (k % 3) * 9, cy - 5 + Math.floor(k / 3) * 8, H + 2);
        heart(g, f.x, f.y, 3.2 * f.s, k % 2 ? '#e8b070' : '#ff9ac8');
      }
      box(g, P, cx + 14, cy - 10, cx + 18, cy + 10, H, H + 4, '#e0b888', '#c09868', '#a88050');
    }
  }
  g.restore();
}
