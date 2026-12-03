// File: src/ui/bath3d.js
// 大浴場（2026-12-03）：白い大理石の、薔薇の湯の浴場。屋敷のほかの部屋とは、はっきり別の場所に見えるように
//   床：濡れて光る大理石（薄紫の筋）。湯船のふちは、金の線の入った縁石。湯船の中の十字の通り道は、浅い湯の中
//   湯船：桃色の乳白の湯。薔薇の花びら（ハートの形も）が浮かんで揺れ、波紋が広がる
//   湯気（立体）：湯船から、ゆっくり立ちのぼる白い湯気と、桃色のハートの泡
//   囲い：白と薄桃のタイルの壁。腰はモザイク、ところどころアーチの壁龕（花瓶と、桃色の花）
//   シャンデリアは無し（湯の光と、壁の燭台）
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { TILE, DECO } from '../dungeon/generate.js';
import { hash, roomOfKindAt, cachedArt } from './room3dKit.js';

export const bathRoomAt = (exp, x, y) => roomOfKindAt(exp, 'bath', x, y);
const isWater = (map, x, y) => map.tileAt(x, y) === TILE.WALL && map.decoAt?.(x, y) === DECO.WATER;

function heart(g, cx, cy, s, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.9);
  g.fill();
}

// ---------------- 床（真上から。mansionView.drawMansionFloor から）----------------
/** 大理石の床（湯船のふち・通り道）。low：湯船の中の通り道（浅い湯の中） */
export function drawBathFloor(g, exp, map, x, y, T, stairs, time) {
  const px = x * T;
  const py = y * T;
  const i = y * map.w + x;
  const low = map.height?.[i] < 0;
  // 大理石（大きな升・目地）
  g.fillStyle = (x + y) & 1 ? '#d8cfdb' : '#d1c8d6';
  g.fillRect(px, py, T, T);
  g.fillStyle = (x + y) & 1 ? '#cfc5d3' : '#dad2de';
  g.fillRect(px + T / 2, py, T / 2, T / 2);
  g.fillRect(px, py + T / 2, T / 2, T / 2);
  // 筋（世界の座標で、となりとつながる）
  g.strokeStyle = 'rgba(150,108,150,0.32)';
  g.lineWidth = 1;
  for (let k = 0; k < 2; k++) {
    const a = hash(x, y, 20 + k);
    g.beginPath();
    g.moveTo(px, py + a * T);
    g.bezierCurveTo(px + T * 0.3, py + hash(x, y, 22 + k) * T, px + T * 0.6, py + hash(x, y, 24 + k) * T, px + T, py + hash(x + 1, y, 20 + k) * T);
    g.stroke();
  }
  g.fillStyle = 'rgba(120,96,126,0.5)';   // 目地
  g.fillRect(px, py, T, 1);
  g.fillRect(px, py, 1, T);
  g.fillStyle = 'rgba(120,96,126,0.22)';
  g.fillRect(px, py + T / 2, T, 1);
  g.fillRect(px + T / 2, py, 1, T);
  // 濡れた艶
  if (hash(x, y, 30) < 0.4) {
    const gr = g.createRadialGradient(px + hash(x, y, 31) * T, py + hash(x, y, 32) * T, 1, px + hash(x, y, 31) * T, py + hash(x, y, 32) * T, 18);
    gr.addColorStop(0, 'rgba(255,255,255,0.32)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(px, py, T, T);
  }
  if (low) {
    // 湯船の中の通り道：浅い湯（下の大理石が透ける）
    g.fillStyle = 'rgba(214,96,156,0.5)';
    g.fillRect(px, py, T, T);
    caustics(g, x, y, T, time, 0.1);
    petals(g, x, y, T, time, 0.5);
  } else {
    // 湯船のふち：金の線の入った縁石
    const rim = (dx, dy) => isWater(map, x + dx, y + dy);
    g.fillStyle = '#efe7f0';
    if (rim(0, -1)) g.fillRect(px, py, T, 7);
    if (rim(0, 1)) g.fillRect(px, py + T - 7, T, 7);
    if (rim(-1, 0)) g.fillRect(px, py, 7, T);
    if (rim(1, 0)) g.fillRect(px + T - 7, py, 7, T);
    g.fillStyle = '#d9b45a';
    if (rim(0, -1)) g.fillRect(px, py + 7, T, 1.5);
    if (rim(0, 1)) g.fillRect(px, py + T - 8.5, T, 1.5);
    if (rim(-1, 0)) g.fillRect(px + 7, py, 1.5, T);
    if (rim(1, 0)) g.fillRect(px + T - 8.5, py, 1.5, T);
    // 置いた小物（ふちの、ところどころ）：たたんだタオルと、桃色の石鹸
    if (!stairs && (rim(0, -1) || rim(0, 1) || rim(-1, 0) || rim(1, 0)) && hash(x, y, 40) < 0.12) {
      const tx = px + 14 + hash(x, y, 41) * (T - 34);
      const ty = py + 16 + hash(x, y, 42) * (T - 36);
      g.fillStyle = 'rgba(0,0,0,0.18)';
      g.fillRect(tx + 2, ty + 3, 18, 12);
      for (let k = 0; k < 2; k++) {
        g.fillStyle = k ? '#ffd6ea' : '#ffffff';
        g.fillRect(tx, ty - k * 3, 18, 10);
        g.fillStyle = 'rgba(200,150,180,0.5)';
        g.fillRect(tx, ty - k * 3 + 7, 18, 1);
      }
      heart(g, tx + 26, ty + 8, 3.6, '#ff86b4');
    }
  }
  // 湯気（床を這う、うすい靄）
  if (map.deco[i] === DECO.STEAM) {
    for (let k = 0; k < 2; k++) {
      const cx = px + T * (0.3 + 0.4 * hash(x, y, 50 + k)) + Math.sin(time * 0.6 + x + k * 2) * 5;
      const cy = py + T * (0.3 + 0.4 * hash(x, y, 52 + k)) + Math.cos(time * 0.5 + y + k) * 3;
      const gr = g.createRadialGradient(cx, cy, 1, cx, cy, 22);
      gr.addColorStop(0, 'rgba(255,240,248,0.22)');
      gr.addColorStop(1, 'rgba(255,240,248,0)');
      g.fillStyle = gr;
      g.fillRect(cx - 22, cy - 22, 44, 44);
    }
  }
  if (stairs) {
    const S = ['#e6d28f', '#c9b46d', '#a8944f', '#857535'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

/** 水底の光の模様（世界の座標で、マスの境目でつながる） */
function caustics(g, x, y, T, time, a = 0.14) {
  const px = x * T;
  const py = y * T;
  g.save();
  g.beginPath();
  g.rect(px, py, T, T);
  g.clip();
  g.globalCompositeOperation = 'lighter';
  g.strokeStyle = `rgba(255,214,236,${a})`;
  g.lineWidth = 1.3;
  for (let k = 0; k < 5; k++) {
    const yy = py + k * 14 + ((y * 37) % 14);
    g.beginPath();
    for (let j = 0; j <= 8; j++) {
      const xx = px + (j / 8) * T;
      const w = x * T + (j / 8) * T;
      const yv = yy + Math.sin(time * 1.3 + w * 0.07 + k * 2.1) * 4 + Math.sin(time * 0.8 + w * 0.031 + k) * 3;
      if (j) g.lineTo(xx, yv); else g.moveTo(xx, yv);
    }
    g.stroke();
  }
  g.restore();
}
const PETAL = ['#ff4f8b', '#ff86b4', '#ffffff', '#e0284f', '#ffb3d1'];
/** 浮かぶ薔薇の花びら（ハートの形も）。ゆらゆら揺れて、ゆっくり回る */
function petals(g, x, y, T, time, k0 = 1) {
  const px = x * T;
  const py = y * T;
  for (let k = 0; k < 3; k++) {
    if (hash(x, y, 60 + k) > 0.7 * k0) continue;
    const cx = px + 8 + hash(x, y, 63 + k) * (T - 16) + Math.sin(time * 0.6 + k * 2 + x) * 3;
    const cy = py + 8 + hash(x, y, 66 + k) * (T - 16) + Math.cos(time * 0.5 + k + y) * 2;
    const col = PETAL[Math.floor(hash(x, y, 69 + k) * PETAL.length)];
    g.save();
    g.translate(cx, cy);
    g.rotate(hash(x, y, 72 + k) * 6 + time * 0.15 * (k % 2 ? 1 : -1));
    g.fillStyle = 'rgba(90,10,50,0.25)';
    g.beginPath(); g.ellipse(1, 1.5, 4.2, 2.6, 0, 0, Math.PI * 2); g.fill();
    if (hash(x, y, 75 + k) < 0.3) heart(g, 0, 0, 4, col);
    else { g.fillStyle = col; g.beginPath(); g.ellipse(0, 0, 4.2, 2.6, 0, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
}

/** 湯船（真上から。dungeonView の床の裏の絵に）：桃色の乳白の湯・内側の大理石の壁・花びら・波紋・きらめき */
export function drawBathPool(g, map, x, y, T, time, { dim = false } = {}) {
  const px = x * T;
  const py = y * T;
  const w = (dx, dy) => isWater(map, x + dx, y + dy);
  g.save();
  g.fillStyle = '#c04f8c';
  g.fillRect(px, py, T, T);
  // 深い所ほど濃く（縁から離れた所）
  const deep = [w(0, -1), w(0, 1), w(-1, 0), w(1, 0)].filter(Boolean).length;
  g.fillStyle = `rgba(120,20,80,${(0.05 * deep).toFixed(3)})`;
  g.fillRect(px, py, T, T);
  // 乳白のもや
  const mg = g.createRadialGradient(px + T * hash(x, y, 1), py + T * hash(x, y, 2), 2, px + T * hash(x, y, 1), py + T * hash(x, y, 2), T * 0.8);
  mg.addColorStop(0, 'rgba(255,220,238,0.22)');
  mg.addColorStop(1, 'rgba(255,220,238,0)');
  g.fillStyle = mg;
  g.fillRect(px, py, T, T);
  caustics(g, x, y, T, time);
  // 波紋（ゆっくり広がって消える）
  {
    const ph = (time * 0.32 + hash(x, y, 80)) % 1;
    const cx = px + 12 + hash(x, y, 81) * (T - 24);
    const cy = py + 12 + hash(x, y, 82) * (T - 24);
    g.strokeStyle = `rgba(255,236,246,${((1 - ph) * 0.45).toFixed(3)})`;
    g.lineWidth = 1.2;
    g.beginPath(); g.ellipse(cx, cy, 2 + ph * 16, (2 + ph * 16) * 0.62, 0, 0, Math.PI * 2); g.stroke();
  }
  petals(g, x, y, T, time);
  // きらめき
  for (let k = 0; k < 2; k++) {
    const tw = Math.max(0, Math.sin(time * 2.2 + hash(x, y, 90 + k) * 12));
    if (tw < 0.6) continue;
    const sx = px + 6 + hash(x, y, 92 + k) * (T - 12);
    const sy = py + 6 + hash(x, y, 94 + k) * (T - 12);
    g.fillStyle = `rgba(255,255,255,${((tw - 0.6) * 2).toFixed(3)})`;
    g.fillRect(sx - 3, sy, 7, 1);
    g.fillRect(sx, sy - 3, 1, 7);
  }
  // 内側の大理石の壁（奥のふちは、見える壁の面。横は細く）と、湯に落ちる影
  if (!w(0, -1)) {
    const gr = g.createLinearGradient(0, py, 0, py + 12);
    gr.addColorStop(0, '#f0e8f2');
    gr.addColorStop(1, '#a88fac');
    g.fillStyle = gr;
    g.fillRect(px, py, T, 12);
    g.fillStyle = 'rgba(70,10,50,0.32)';
    g.fillRect(px, py + 12, T, 7);
  }
  g.fillStyle = '#b8a2bc';
  if (!w(-1, 0)) g.fillRect(px, py, 4, T);
  if (!w(1, 0)) g.fillRect(px + T - 4, py, 4, T);
  g.fillStyle = 'rgba(255,255,255,0.35)';
  if (!w(0, 1)) g.fillRect(px, py + T - 2, T, 2);   // 手前のふちの、水面のきわの光
  if (dim) { g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(px, py, T, T); }
  g.restore();
}

// ---------------- 湯気とハートの泡（立体。mansion3d から、湯船のマスごとに）----------------
export function drawBathSteamPersp(g, map, x, y, T, P, cam, time, { alpha = 1, dim = false } = {}) {
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y;
  const cx = x0 + T / 2;
  const cy = y0 + T / 2;
  const k = alpha * (dim ? 0.45 : 1);
  g.save();
  if (hash(x, y, 3) < 0.55) {
    for (let j = 0; j < 2; j++) {
      const ph = (time * 0.16 + hash(x, y, 4 + j) + j * 0.5) % 1;
      const h = 4 + ph * 150;
      const r = 12 + ph * 30;
      const a = Math.sin(ph * Math.PI) * 0.17 * k;
      const q = P.ground(cx + Math.sin(time * 0.5 + x + j * 2) * 10 + (hash(x, y, 8 + j) - 0.5) * 20, cy, h);
      const gr = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * q.s);
      gr.addColorStop(0, `rgba(255,238,248,${a.toFixed(3)})`);
      gr.addColorStop(1, 'rgba(255,238,248,0)');
      g.fillStyle = gr;
      g.beginPath(); g.ellipse(q.x, q.y, r * q.s, r * 0.75 * q.s, 0, 0, Math.PI * 2); g.fill();
    }
  }
  if (hash(x, y, 6) < 0.16) {   // ハートの泡：湯からふわりと浮いて、消える
    const ph = (time * 0.28 + hash(x, y, 7)) % 1;
    const q = P.ground(cx + Math.sin(ph * 7 + x) * 5, cy + (hash(x, y, 9) - 0.5) * 24, 4 + ph * 64);
    g.globalAlpha = Math.sin(ph * Math.PI) * 0.8 * k;
    heart(g, q.x, q.y, 4.5 * q.s, '#ff7ab8');
    g.fillStyle = 'rgba(255,255,255,0.8)';
    g.fillRect(q.x - 1.6 * q.s, q.y - 1.8 * q.s, Math.max(1, 1.4 * q.s), Math.max(1, 1.4 * q.s));
  }
  g.restore();
}

// ---------------- 壁（タイルとモザイク・アーチの壁龕）----------------
const MOSAIC = ['#ff86b4', '#ffd6ea', '#ffffff', '#d94a86', '#8fd0d8', '#ffb3d1'];
function bathWallFace(T, WH, v) {
  return cachedArt(`bath:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    // タイル（白と薄桃）
    for (let ty = 0; ty < WH; ty += 16) for (let tx = 0; tx < T; tx += 16) {
      g.fillStyle = hash(tx, ty, v) < 0.2 ? '#f3dde9' : (tx + ty) % 32 ? '#ece4ee' : '#e6dde9';
      g.fillRect(tx, ty, 16, 16);
    }
    g.fillStyle = 'rgba(150,120,150,0.45)';
    for (let s = 0; s <= WH; s += 16) g.fillRect(0, s, T, 1);
    for (let s = 0; s <= T; s += 16) g.fillRect(s, 0, 1, WH);
    // 上の蛇腹（大理石）
    g.fillStyle = '#f4eef4';
    g.fillRect(0, 0, T, 12);
    g.fillStyle = '#b49ab8';
    g.fillRect(0, 12, T, 2);
    // 腰のモザイク
    const wy = WH - 54;
    for (let my = wy; my < WH - 8; my += 6) for (let mx = 0; mx < T; mx += 6) {
      g.fillStyle = MOSAIC[Math.floor(hash(mx, my, 7 + v) * MOSAIC.length)];
      g.fillRect(mx + 0.5, my + 0.5, 5, 5);
    }
    g.fillStyle = '#d9b45a';
    g.fillRect(0, wy - 3, T, 3);
    g.fillStyle = '#9a7f9e';
    g.fillRect(0, WH - 8, T, 8);
    if (v === 1) {
      // アーチの壁龕：奥の暗がり・大理石の台・花瓶と桃色の花
      const cx = T / 2;
      const top = 44;
      const bot = wy - 14;
      const hw = 15;
      const gr = g.createLinearGradient(0, top, 0, bot);
      gr.addColorStop(0, '#5a3a58');
      gr.addColorStop(1, '#8a6a88');
      g.fillStyle = '#f4eef4';
      g.beginPath(); g.moveTo(cx - hw - 3, bot + 3); g.lineTo(cx - hw - 3, top + hw); g.arc(cx, top + hw, hw + 3, Math.PI, 0); g.lineTo(cx + hw + 3, bot + 3); g.closePath(); g.fill();
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(cx - hw, bot); g.lineTo(cx - hw, top + hw); g.arc(cx, top + hw, hw, Math.PI, 0); g.lineTo(cx + hw, bot); g.closePath(); g.fill();
      g.fillStyle = '#f4eef4';
      g.fillRect(cx - hw - 4, bot, hw * 2 + 8, 4);
      g.fillStyle = '#efe7f0';   // 花瓶
      g.beginPath(); g.ellipse(cx, bot - 7, 6, 7, 0, 0, Math.PI * 2); g.fill();
      g.fillRect(cx - 3, bot - 17, 6, 6);
      g.strokeStyle = '#3f7d34';
      g.lineWidth = 1;
      for (const a of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(cx, bot - 16); g.lineTo(cx + a * 14, bot - 30); g.stroke(); }
      for (const a of [-0.5, 0, 0.5]) heart(g, cx + a * 14, bot - 31, 3.4, '#ff6fae');
    } else if (v === 2) {
      // ハートのモザイクの飾り
      const cx = T / 2;
      const cy = WH * 0.42;
      for (let my = -14; my <= 14; my += 4) for (let mx = -16; mx <= 16; mx += 4) {
        const u = mx / 13;
        const t = -my / 13;
        if ((u * u + t * t - 1) ** 3 - u * u * t * t * t > 0) continue;
        g.fillStyle = hash(mx, my, 3) < 0.5 ? '#ff6fae' : '#ff9cc8';
        g.fillRect(cx + mx, cy + my, 3.5, 3.5);
      }
    }
  });
}
function bathCap(T) {
  return cachedArt(`bath:cap:${T}`, T, T, (g) => {
    g.fillStyle = '#d7cdda';
    g.fillRect(0, 0, T, T);
    g.strokeStyle = 'rgba(150,108,150,0.3)';
    g.beginPath(); g.moveTo(0, T * 0.3); g.bezierCurveTo(T * 0.4, T * 0.1, T * 0.6, T * 0.8, T, T * 0.6); g.stroke();
    g.fillStyle = '#d9b45a';
    g.fillRect(0, T - 3, T, 2);
  });
}
/** 大浴場の壁の、上面と手前の面の絵（mansion3d から） */
export function bathWallArt(T, WH, x, y) {
  const r = hash(x, y, 15);
  return { face: bathWallFace(T, WH, r < 0.28 ? 1 : r < 0.4 ? 2 : 0), cap: bathCap(T), bright: true };   // bright：明るい壁（透けるときは、もっと薄く）
}
