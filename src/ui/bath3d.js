// File: src/ui/bath3d.js
// 大浴場（2026-12-03）：白い大理石の、薔薇の湯の浴場。屋敷のほかの部屋とは、はっきり別の場所に見えるように
//   床：濡れて光る大理石（薄紫の筋）。湯船のふちは、金の線の入った縁石。湯船の中の十字の通り道は、浅い湯の中
//   湯船：桃色の乳白の湯。薔薇の花びら（ハートの形も）が浮かんで揺れ、波紋が広がる
//   湯気（立体）：湯船から、ゆっくり立ちのぼる白い湯気と、桃色のハートの泡
//   囲い：白と薄桃のタイルの壁。腰はモザイク、ところどころアーチの壁龕（花瓶と、桃色の花）
//   シャンデリアは無し（湯の光と、壁の燭台）
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { roomOfKindAt, cachedArt, heart } from './room3dKit.js';
import { hashRoom } from './cellHash.js';
import { DECO } from '../dungeon/tiles.js';
import { glSceneActive } from './glScene.js';
import { artGL } from './boxGL.js';
import { isPool, innerOf, clampTo, caustics, paintPetals } from './poolWater.js';

export const bathRoomAt = (exp, x, y) => roomOfKindAt(exp, 'bath', x, y);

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
    const a = hashRoom(x, y, 20 + k);
    g.beginPath();
    g.moveTo(px, py + a * T);
    g.bezierCurveTo(px + T * 0.3, py + hashRoom(x, y, 22 + k) * T, px + T * 0.6, py + hashRoom(x, y, 24 + k) * T, px + T, py + hashRoom(x + 1, y, 20 + k) * T);
    g.stroke();
  }
  g.fillStyle = 'rgba(120,96,126,0.5)';   // 目地
  g.fillRect(px, py, T, 1);
  g.fillRect(px, py, 1, T);
  g.fillStyle = 'rgba(120,96,126,0.22)';
  g.fillRect(px, py + T / 2, T, 1);
  g.fillRect(px + T / 2, py, 1, T);
  // 濡れた艶
  if (hashRoom(x, y, 30) < 0.4) {
    const gr = g.createRadialGradient(px + hashRoom(x, y, 31) * T, py + hashRoom(x, y, 32) * T, 1, px + hashRoom(x, y, 31) * T, py + hashRoom(x, y, 32) * T, 18);
    gr.addColorStop(0, 'rgba(255,255,255,0.32)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(px, py, T, T);
  }
  if (low) {
    // 湯船の中の通り道：浅い湯（下の大理石が透ける）
    g.fillStyle = 'rgba(214,96,156,0.5)';
    g.fillRect(px, py, T, T);
  } else {
    // 湯船のふち：金の線の入った縁石
    const rim = (dx, dy) => isPool(map, x + dx, y + dy);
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
    if (!stairs && (rim(0, -1) || rim(0, 1) || rim(-1, 0) || rim(1, 0)) && hashRoom(x, y, 40) < 0.12) {
      const tx = px + 14 + hashRoom(x, y, 41) * (T - 34);
      const ty = py + 16 + hashRoom(x, y, 42) * (T - 36);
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
  if (time >= 0) bathFloorAnim(g, exp, map, x, y, T, time);   // time < 0：覚えておく絵（動くところは、毎コマ）
  if (stairs) {
    const S = ['#e6d28f', '#c9b46d', '#a8944f', '#857535'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

/** 床の動く所：浅い湯の光と花びら（湯船の中の通り道）・床を這う湯気 */
export function bathFloorAnim(g, exp, map, x, y, T, time) {
  const i = y * map.w + x;
  if (map.height?.[i] < 0) {
    g.save();
    g.beginPath(); g.rect(x * T, y * T, T, T); g.clip();
    bathCaustics(g, map, [x, y], T, time, 0.1);
    petals(g, map, [x, y], T, time, 0.5);
    g.restore();
  }
  if (map.deco[i] === DECO.STEAM) {
    for (let k = 0; k < 2; k++) {
      const cx = x * T + T * (0.3 + 0.4 * hashRoom(x, y, 50 + k)) + Math.sin(time * 0.6 + x + k * 2) * 5;
      const cy = y * T + T * (0.3 + 0.4 * hashRoom(x, y, 52 + k)) + Math.cos(time * 0.5 + y + k) * 3;
      const gr = g.createRadialGradient(cx, cy, 1, cx, cy, 22);
      gr.addColorStop(0, 'rgba(255,240,248,0.22)');
      gr.addColorStop(1, 'rgba(255,240,248,0)');
      g.fillStyle = gr;
      g.fillRect(cx - 22, cy - 22, 44, 44);
    }
  }
}

// ---- 湯の動く所（ui/poolWater.js） ----
/** 縁の大理石の幅 */
const RIM = { l: 4, t: 13, r: 4, b: 2 };
const bathCaustics = (g, map, cells, T, time, a) => caustics(g, cells, innerOf(map, T, RIM), T, time, `rgba(255,214,236,${a})`, 1.3);
const PETAL = ['#ff4f8b', '#ff86b4', '#ffffff', '#e0284f', '#ffb3d1'];
/** 浮かぶ薔薇の花びら（ハートの形も）。ゆらゆら揺れて、ゆっくり回る */
function petals(g, map, cells, T, time, k0 = 1) {
  const list = [], inner = innerOf(map, T, RIM);
  for (let c = 0; c < cells.length; c += 2) {
    const x = cells[c], y = cells[c + 1];
    const [x0, y0, x1, y1] = inner(x, y);
    for (let k = 0; k < 3; k++) {
      if (hashRoom(x, y, 60 + k) > 0.7 * k0) continue;
      list.push({
        x: clampTo(x * T + 8 + hashRoom(x, y, 63 + k) * (T - 16) + Math.sin(time * 0.6 + k * 2 + x) * 3, x0 + 4, x1 - 4),
        y: clampTo(y * T + 8 + hashRoom(x, y, 66 + k) * (T - 16) + Math.cos(time * 0.5 + k + y) * 2, y0 + 3, y1 - 3),
        rot: hashRoom(x, y, 72 + k) * 6 + time * 0.15 * (k % 2 ? 1 : -1), c: Math.floor(hashRoom(x, y, 69 + k) * PETAL.length), heart: hashRoom(x, y, 75 + k) < 0.3
      });
    }
  }
  paintPetals(g, list, { rx: 4.2, ry: 2.6, cols: PETAL, shade: 'rgba(90,10,50,0.25)' });
}
/** 波紋（ゆっくり広がって消える）。濃さの近い物を、まとめて引く */
const RIPPLE_STEPS = 10;
function ripples(g, map, cells, T, time) {
  const by = Array.from({ length: RIPPLE_STEPS }, () => []), inner = innerOf(map, T, RIM);
  for (let c = 0; c < cells.length; c += 2) {
    const x = cells[c], y = cells[c + 1];
    const [x0, y0, x1, y1] = inner(x, y);
    const ph = (time * 0.32 + hashRoom(x, y, 80)) % 1;
    const cx = x * T + 12 + hashRoom(x, y, 81) * (T - 24);
    const cy = Math.max(y0 + 3, y * T + 12 + hashRoom(x, y, 82) * (T - 24));
    const r = Math.min(2 + ph * 16, cx - x0 + (isPool(map, x - 1, y) ? 9 : 0), x1 - cx + (isPool(map, x + 1, y) ? 9 : 0), (cy - y0 + (isPool(map, x, y - 1) ? 9 : 0)) / 0.62, (y1 - cy + (isPool(map, x, y + 1) ? 9 : 0)) / 0.62);
    if (r > 0) by[Math.min(RIPPLE_STEPS - 1, Math.floor((1 - ph) * RIPPLE_STEPS))].push(cx, cy, r);
  }
  g.lineWidth = 1.2;
  by.forEach((list, i) => {
    if (!list.length) return;
    g.strokeStyle = `rgba(255,236,246,${(((i + 0.5) / RIPPLE_STEPS) * 0.45).toFixed(3)})`;
    g.beginPath();
    for (let k = 0; k < list.length; k += 3) { g.moveTo(list[k] + list[k + 2], list[k + 1]); g.ellipse(list[k], list[k + 1], list[k + 2], list[k + 2] * 0.62, 0, 0, Math.PI * 2); }
    g.stroke();
  });
}

/** 湯船 1 マスの動かない所（真上から。覚えておく絵）：桃色の乳白の湯・内側の大理石の壁 */
export function paintBathPool(g, map, x, y, T) {
  const px = x * T;
  const py = y * T;
  const w = (dx, dy) => isPool(map, x + dx, y + dy);
  g.fillStyle = '#c04f8c';
  g.fillRect(px, py, T, T);
  // 深い所ほど濃く（縁から離れた所）
  const deep = [w(0, -1), w(0, 1), w(-1, 0), w(1, 0)].filter(Boolean).length;
  g.fillStyle = `rgba(120,20,80,${(0.05 * deep).toFixed(3)})`;
  g.fillRect(px, py, T, T);
  // 乳白のもや
  const mx = px + T * hashRoom(x, y, 1), my = py + T * hashRoom(x, y, 2);
  const mg = g.createRadialGradient(mx, my, 2, mx, my, T * 0.8);
  mg.addColorStop(0, 'rgba(255,220,238,0.22)');
  mg.addColorStop(1, 'rgba(255,220,238,0)');
  g.fillStyle = mg;
  g.fillRect(px, py, T, T);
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
}
/** 湯船の動く所（見えている湯のマスぜんぶ。cells：[x, y, x, y, …]）：光の模様・波紋・花びら・きらめき */
export function bathPoolAnim(g, map, cells, T, time) {
  const inner = innerOf(map, T, RIM);
  g.save();
  bathCaustics(g, map, cells, T, time, 0.14);
  ripples(g, map, cells, T, time);
  petals(g, map, cells, T, time);
  for (let c = 0; c < cells.length; c += 2) {
    const x = cells[c], y = cells[c + 1];
    for (let k = 0; k < 2; k++) {
      const tw = Math.max(0, Math.sin(time * 2.2 + hashRoom(x, y, 90 + k) * 12));
      if (tw < 0.6) continue;
      const sx = x * T + 6 + hashRoom(x, y, 92 + k) * (T - 12);
      const sy = Math.max(inner(x, y)[1] + 3, y * T + 6 + hashRoom(x, y, 94 + k) * (T - 12));
      g.fillStyle = `rgba(255,255,255,${((tw - 0.6) * 2).toFixed(3)})`;
      g.fillRect(sx - 3, sy, 7, 1);
      g.fillRect(sx, sy - 3, 1, 7);
    }
  }
  g.restore();
}

// ---------------- 湯気とハートの泡（立体。mansion3d から、湯船のマスごとに）----------------
/** 湯気の 1 かたまり（白。まん中ほど濃い） */
const puffArt = () => cachedArt('bath:puff', 96, 96, (g) => {
  const gr = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  gr.addColorStop(0, 'rgba(255,238,248,1)');
  gr.addColorStop(1, 'rgba(255,238,248,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 96, 96);
});
/** 湯から浮く、ハートの泡 */
const bubbleArt = () => cachedArt('bath:bubble', 48, 48, (g) => {
  heart(g, 24, 24, 16, '#ff7ab8');
  g.fillStyle = 'rgba(255,255,255,0.8)';
  g.fillRect(24 - 6.4, 24 - 7.2, 5.6, 5.6);
});
export function drawBathSteamPersp(g, map, x, y, T, P, cam, time, { alpha = 1, dim = false } = {}) {
  const cx = (x + 0.5) * T - cam.x;
  const cy = (y + 0.5) * T - cam.y;
  const k = alpha * (dim ? 0.45 : 1);
  // 2026-12-27：GPU が使えれば、壁といっしょにためる（前は、かたまり 1 つごとに、ぼかしの色を作って塗っていた）
  const put = (img, q, rx, ry, a) => {
    if (!img || a <= 0.004) return;
    if (glSceneActive() && artGL(img, q.x - rx, q.y - ry, rx * 2, ry * 2, { alpha: a })) return;
    g.save();
    g.globalAlpha *= a;
    g.imageSmoothingEnabled = true;
    g.drawImage(img, q.x - rx, q.y - ry, rx * 2, ry * 2);
    g.restore();
  };
  if (hashRoom(x, y, 3) < 0.55) {
    for (let j = 0; j < 2; j++) {
      const ph = (time * 0.16 + hashRoom(x, y, 4 + j) + j * 0.5) % 1;
      const q = P.ground(cx + Math.sin(time * 0.5 + x + j * 2) * 10 + (hashRoom(x, y, 8 + j) - 0.5) * 20, cy, 4 + ph * 150);
      const r = (12 + ph * 30) * q.s;
      put(puffArt(), q, r, r * 0.75, Math.sin(ph * Math.PI) * 0.17 * k);
    }
  }
  if (hashRoom(x, y, 6) < 0.16) {   // ハートの泡：湯からふわりと浮いて、消える
    const ph = (time * 0.28 + hashRoom(x, y, 7)) % 1;
    const q = P.ground(cx + Math.sin(ph * 7 + x) * 5, cy + (hashRoom(x, y, 9) - 0.5) * 24, 4 + ph * 64);
    put(bubbleArt(), q, 6.75 * q.s, 6.75 * q.s, Math.sin(ph * Math.PI) * 0.8 * k);
  }
}

// ---------------- 壁（タイルとモザイク・アーチの壁龕）----------------
const MOSAIC = ['#ff86b4', '#ffd6ea', '#ffffff', '#d94a86', '#8fd0d8', '#ffb3d1'];
function bathWallFace(T, WH, v) {
  return cachedArt(`bath:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    // タイル（白と薄桃）
    for (let ty = 0; ty < WH; ty += 16) for (let tx = 0; tx < T; tx += 16) {
      g.fillStyle = hashRoom(tx, ty, v) < 0.2 ? '#f3dde9' : (tx + ty) % 32 ? '#ece4ee' : '#e6dde9';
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
      g.fillStyle = MOSAIC[Math.floor(hashRoom(mx, my, 7 + v) * MOSAIC.length)];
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
        g.fillStyle = hashRoom(mx, my, 3) < 0.5 ? '#ff6fae' : '#ff9cc8';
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
export function bathWallArt(T, WH, x, y, bare = 0) {
  const r = hashRoom(x, y, 15);
  return { face: bathWallFace(T, WH, bare ? 0 : r < 0.28 ? 1 : r < 0.4 ? 2 : 0), cap: bathCap(T), bright: true };   // bright：明るい壁（透けるときは、もっと薄く）
}
