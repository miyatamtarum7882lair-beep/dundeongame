// File: src/ui/garden3d.js
// 庭園（2026-12-03）：月夜の、薔薇の西洋庭園。屋敷の中とは、はっきり別の場所に見えるように（狐の社の中庭とも別の趣）
//   床：縞に刈りこんだ芝と、真ん中の十字の砂利道（石のふち）。花壇（踏むと甘い香り）は、土の盛りと薔薇の茂み
//   囲い：赤いレンガの塀に、ツタと、つる薔薇。上は石の笠木
//   生け垣（立体）：四角く刈った植え込みに、桃色・赤・白の薔薇。列の端には、丸い玉の飾り
//   薔薇のアーチ（立体）：生け垣の切れ目（十字の道の出入り口）。下をくぐる。主人公が下・後ろにいると透ける
//   街灯（立体）：生け垣の四すみ。黒い鉄の柱と、暖かい灯（明かりの元）
//   シャンデリアは無し（月の明かり・街灯）
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { roomOfKindAt, cachedArt, box, shadowEllipse, heart } from './room3dKit.js';
import { drawBox, drawBoxGL } from './district3d.js';
import { artGL, boxGL, shadowGL } from './boxGL.js';
import { glSceneActive } from './glScene.js';
import { gpuWeakCache, onGpuReset } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { hashRoom } from './cellHash.js';
import { TILE, DECO } from '../dungeon/tiles.js';
import { dimPen } from './dimPen.js';

export const gardenRoomAt = (exp, x, y) => roomOfKindAt(exp, 'garden', x, y);

const ROSES = ['#ff5a96', '#ff86b4', '#e0284f', '#ffffff', '#ffb3d1'];
function rose(g, cx, cy, r, col) {
  g.fillStyle = col;
  g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(90,0,40,0.35)';
  g.lineWidth = Math.max(0.6, r * 0.25);
  g.beginPath(); g.arc(cx, cy, r * 0.55, 0.3, Math.PI * 1.7); g.stroke();
}

/** 十字の砂利道（部屋の真ん中の 2 列・2 行） */
export function gardenPathAt(r, x, y) {
  if (!r) return false;
  const cx = r.x + Math.floor(r.w / 2);
  const cy = r.y + Math.floor(r.h / 2);
  return x === cx || x === cx + 1 || y === cy || y === cy + 1;
}

// ---------------- 床（真上から）----------------
/**
 * 細かい粒の模様（2026-12-04：軽くする）。マスの大きさの 3 倍の、繰り返しの絵（ワールドの座標にそろうので、マスの継ぎ目は出ない）。
 *   grass：芝の葉（明るい葉・暗い葉）／gravel：砂利の粒。描く ctx ごとに 1 つ（模様は ctx に結びつく）
 */
let noiseCanvases = {};
onGpuReset(() => { noiseCanvases = {}; });
const noisePatterns = gpuWeakCache();
function noiseCanvas(kind, T) {
  const key = `${kind}:${T}`;
  if (noiseCanvases[key]) return noiseCanvases[key];
  const S = T * 3;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');
  for (let ty = 0; ty < 3; ty++) for (let tx = 0; tx < 3; tx++) {
    const ox = tx * T, oy = ty * T;
    if (kind === 'grass') {
      for (let i = 0; i < 10; i++) {
        const x = ox + 2 + Math.floor(hashRoom(tx, ty, i + 500) * (T - 6));
        const y = oy + 3 + Math.floor(hashRoom(tx, ty, i + 520) * (T - 8));
        g.fillStyle = i % 2 ? 'rgba(140,200,110,0.5)' : 'rgba(30,70,25,0.5)';
        g.fillRect(x, y, 1, 4);
        g.fillRect(x + 2, y + 1, 1, 3);
      }
    } else {
      for (let i = 0; i < 40; i++) {
        g.fillStyle = i % 3 ? 'rgba(120,108,90,0.45)' : 'rgba(255,250,235,0.5)';
        g.fillRect(ox + Math.floor(hashRoom(tx, ty, 540 + i) * (T - 2)), oy + Math.floor(hashRoom(tx, ty, 590 + i) * (T - 2)), 2, 2);
      }
    }
  }
  noiseCanvases[key] = c;
  return c;
}
function noisePattern(g, kind, T) {
  let m = noisePatterns.get(g);
  if (!m) { m = {}; noisePatterns.set(g, m); }
  const key = `${kind}:${T}`;
  return (m[key] ??= g.createPattern(noiseCanvas(kind, T), 'repeat'));
}

/** 花壇の甘い香り（ゆっくり立つ、桃色のきらめき） */
export function gardenFloorAnim(g, exp, map, x, y, T, time) {
  if (map.deco[y * map.w + x] !== DECO.FLOWER) return;
  const ph = (time * 0.4 + hashRoom(x, y, 190)) % 1;
  heart(g, x * T + T * 0.5 + Math.sin(ph * 6) * 4, y * T + T * 0.7 - ph * T * 0.5, 3, `rgba(255,170,215,${(Math.sin(ph * Math.PI) * 0.7).toFixed(3)})`);
}

export function drawGardenFloor(g, exp, map, x, y, T, stairs, time) {
  const px = x * T;
  const py = y * T;
  const d = map.deco[y * map.w + x];
  const r = gardenRoomAt(exp, x, y);
  // 縞に刈った芝（列ごとに明るさが変わる）
  g.fillStyle = x % 2 ? '#3f7a34' : '#4a8a3c';
  g.fillRect(px, py, T, T);
  // 芝の葉（2026-12-04：軽くする。前はマスごとに 20 本の四角。いまは、ワールドにそろえた繰り返しの模様を 1 回で）
  g.fillStyle = noisePattern(g, 'grass', T);
  g.fillRect(px, py, T, T);
  const corr = !r && gardenCorridorAt(exp, map, x, y);   // 2026-12-03：通路は、生け垣のあいだの砂利の小径
  const path = gardenPathAt(r, x, y) || d === DECO.ARCH || corr;
  if (path && d !== DECO.FLOWER) {
    // 砂利道と、石のふち（芝との境）
    g.fillStyle = '#c9bfa8';
    g.fillRect(px, py, T, T);
    g.fillStyle = noisePattern(g, 'gravel', T);   // 砂利の粒（2026-12-04：模様 1 回で。前は 40 個の四角）
    g.fillRect(px, py, T, T);
    const lawn = (dx, dy) => !corr && !gardenPathAt(r, x + dx, y + dy) && map.tileAt(x + dx, y + dy) !== TILE.WALL;
    g.fillStyle = '#8e8676';
    if (lawn(0, -1)) g.fillRect(px, py, T, 4);
    if (lawn(0, 1)) g.fillRect(px, py + T - 4, T, 4);
    if (lawn(-1, 0)) g.fillRect(px, py, 4, T);
    if (lawn(1, 0)) g.fillRect(px + T - 4, py, 4, T);
    if (corr) {
      // 生け垣の足もとの、芝のふちと小さな花
      const hedge = (dx, dy) => map.tileAt(x + dx, y + dy) === TILE.WALL;
      const verge = (rx, ry, rw, rh) => {
        g.fillStyle = '#3f7a34';
        g.fillRect(rx, ry, rw, rh);
        g.fillStyle = '#8e8676';
        for (let i = 0; i < 3; i++) {
          const fx = rx + hashRoom(x + i, y, rw) * rw;
          const fy = ry + hashRoom(x, y + i, rh) * rh;
          rose(g, fx, fy, 2.2, ROSES[(x + y + i) % ROSES.length]);
        }
      };
      if (hedge(0, -1)) verge(px, py, T, 12);
      if (hedge(0, 1)) verge(px, py + T - 12, T, 12);
      if (hedge(-1, 0)) verge(px, py, 12, T);
      if (hedge(1, 0)) verge(px + T - 12, py, 12, T);
    }
  }
  if (d === DECO.FLOWER) {
    // 花壇：土の盛り（レンガのふち）と、薔薇の茂み
    g.fillStyle = '#7a4a32';
    g.fillRect(px + 3, py + 3, T - 6, T - 6);
    g.fillStyle = '#4a2c1c';
    g.fillRect(px + 7, py + 7, T - 14, T - 14);
    for (let i = 0; i < 6; i++) {
      const fx = px + 12 + hashRoom(x, y, 130 + i) * (T - 24);
      const fy = py + 12 + hashRoom(x, y, 140 + i) * (T - 24);
      g.fillStyle = '#2f6a2a';
      g.beginPath(); g.ellipse(fx, fy + 2, 8, 6, hashRoom(x, y, 150 + i) * 3, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 9; i++) {
      const fx = px + 12 + hashRoom(x, y, 160 + i) * (T - 24);
      const fy = py + 12 + hashRoom(x, y, 170 + i) * (T - 24);
      rose(g, fx, fy, 3.2, ROSES[Math.floor(hashRoom(x, y, 180 + i) * ROSES.length)]);
    }
    if (time >= 0) gardenFloorAnim(g, exp, map, x, y, T, time);   // time < 0：覚えておく絵（香りは、毎コマ）
  }
  // 散った花びら
  if (hashRoom(x, y, 200) < 0.35) {
    g.fillStyle = 'rgba(255,170,205,0.85)';
    g.beginPath(); g.ellipse(px + hashRoom(x, y, 201) * T, py + hashRoom(x, y, 202) * T, 2.4, 1.4, hashRoom(x, y, 203) * 3, 0, Math.PI * 2); g.fill();
  }
  if (stairs) {
    const S = ['#e6d28f', '#c9b46d', '#a8944f', '#857535'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

// ---------------- 塀（レンガ・ツタ・つる薔薇）----------------
function gardenWallFace(T, WH, v) {
  return cachedArt(`garden:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    g.fillStyle = '#5a2a22';
    g.fillRect(0, 0, T, WH);
    for (let yy = 12, r = 0; yy < WH; yy += 10, r++) {
      const off = r % 2 ? 8 : 0;
      for (let xx = -16 + off; xx < T; xx += 16) {
        g.fillStyle = ['#8a3e30', '#7e382b', '#964636', '#733226'][Math.floor(hashRoom(xx + 50, yy, v) * 4)];
        g.fillRect(xx + 1, yy + 1, 14, 8);
      }
    }
    g.fillStyle = '#a49a8c';   // 石の笠木
    g.fillRect(0, 0, T, 12);
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(0, 12, T, 2);
    // ツタ（上から垂れる）
    for (let k = 0; k < 4; k++) {
      const sx = 6 + hashRoom(k, v, 3) * (T - 12);
      const len = WH * (0.3 + hashRoom(k, v, 4) * 0.6);
      for (let yy = 12; yy < 12 + len; yy += 5) {
        const xx = sx + Math.sin(yy * 0.12 + k) * 4;
        g.fillStyle = yy % 10 ? '#2f6a2a' : '#3f8a34';
        g.beginPath(); g.ellipse(xx, yy, 3.4, 2.4, 0.5, 0, Math.PI * 2); g.fill();
        if (v % 2 === 0 && hashRoom(k, yy, 7) < 0.12) rose(g, xx + 2, yy, 2.6, ROSES[Math.floor(hashRoom(k, yy, 8) * ROSES.length)]);
      }
    }
    // 下の植え込み
    g.fillStyle = '#2a5a24';
    for (let xx = 0; xx < T; xx += 6) { g.beginPath(); g.arc(xx + 3, WH - 6 - hashRoom(xx, v, 9) * 6, 6, 0, Math.PI * 2); g.fill(); }
    g.fillRect(0, WH - 6, T, 6);
  });
}
function gardenCap(T) {
  return cachedArt(`garden:cap:${T}`, T, T, (g) => {
    g.fillStyle = '#9a9082';
    g.fillRect(0, 0, T, T);
    g.fillStyle = 'rgba(0,0,0,0.18)';
    g.fillRect(0, T / 2, T, 1);
    g.fillStyle = 'rgba(60,120,50,0.6)';
    for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(hashRoom(k, T, 1) * T, hashRoom(k, T, 2) * T, 4, 3, 0, 0, Math.PI * 2); g.fill(); }
  });
}
export function gardenWallArt(T, WH, x, y) {
  return { face: gardenWallFace(T, WH, Math.floor(hashRoom(x, y, 13) * 4)), cap: gardenCap(T) };
}

// ---------------- 生け垣（立体）----------------
function hedgeFace(T, H, v) {
  return cachedArt(`garden:hedge:${T}:${H}:${v}`, T, H, (g) => {
    g.fillStyle = '#2a5a26';
    g.fillRect(0, 0, T, H);
    for (let i = 0; i < 70; i++) {
      g.fillStyle = ['#336a2c', '#3f7a34', '#24502a', '#4a8a3c'][i % 4];
      g.beginPath(); g.ellipse(hashRoom(i, v, 1) * T, hashRoom(i, v, 2) * H, 4, 3, hashRoom(i, v, 3) * 3, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 7; i++) rose(g, 5 + hashRoom(i, v, 5) * (T - 10), 6 + hashRoom(i, v, 6) * (H - 14), 3.4, ROSES[Math.floor(hashRoom(i, v, 7) * ROSES.length)]);
  });
}
function hedgeTop(T, v) {
  return cachedArt(`garden:hedgetop:${T}:${v}`, T, T, (g) => {
    g.fillStyle = '#3a7430';
    g.fillRect(0, 0, T, T);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = ['#4a8a3c', '#336a2c', '#5a9a46'][i % 3];
      g.beginPath(); g.ellipse(hashRoom(i, v, 11) * T, hashRoom(i, v, 12) * T, 4, 3, 0, 0, Math.PI * 2); g.fill();
    }
    for (let i = 0; i < 5; i++) rose(g, 6 + hashRoom(i, v, 15) * (T - 12), 6 + hashRoom(i, v, 16) * (T - 12), 3.4, ROSES[Math.floor(hashRoom(i, v, 17) * ROSES.length)]);
  });
}
/** 丸く刈った玉（GPU で貼る絵。半径 r の 2.2 倍四方） */
const hedgeBall = () => cachedArt('garden:ball', 88, 88, (g) => {
  const gr = g.createRadialGradient(30, 30, 4, 44, 44, 40);
  gr.addColorStop(0, '#6aaa52');
  gr.addColorStop(0.6, '#3f7a34');
  gr.addColorStop(1, '#22481e');
  g.fillStyle = gr;
  g.beginPath(); g.arc(44, 44, 40, 0, Math.PI * 2); g.fill();
  rose(g, 56, 36, 7.5, '#ff6fae');
});
const isHedgeLike = (map, x, y) => map.tileAt(x, y) === TILE.WALL && (map.decoAt?.(x, y) === DECO.HEDGE || map.decoAt?.(x, y) === DECO.GLAMP);
/** 庭園の階の、通路ぞいの壁（庭園の部屋の床に面していない壁）：背の高い生け垣にする（2026-12-03） */
export function gardenCorridorWallAt(exp, map, x, y) {
  if (exp?.mansion?.theme !== 'garden' || map.tileAt(x, y) !== TILE.WALL) return false;
  let open = false;
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const nx = x + dx;
    const ny = y + dy;
    if (map.tileAt(nx, ny) === TILE.WALL) continue;
    if (gardenRoomAt(exp, nx, ny)) return false;
    open = true;
  }
  return open;
}
/** 庭園の通路（どの部屋でもない床） */
const gardenCorridorAt = (exp, map, x, y) => exp?.mansion?.theme === 'garden' && map.tileAt(x, y) !== TILE.WALL && !(exp.mansion.kindMap?.[y * map.w + x] ?? 0);

export function drawGardenHedgePersp(g, map, x, y, T, P, cam, { alpha = 1, dim = false, H = 70, ball = true } = {}) {
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y;
  const v = Math.floor(hashRoom(x, y, 3) * 4);
  const open = (dx, dy) => map.tileAt(x + dx, y + dy) !== TILE.WALL;
  const face = hedgeFace(T, H, v);
  const look = { cap: hedgeTop(T, v), face, sideImg: face, showW: open(-1, 0), showE: open(1, 0), showS: open(0, 1), inset: 4 };
  // 列の端：丸く刈った玉の飾り
  const end = ball && [[-1, 0], [1, 0], [0, -1], [0, 1]].filter(([dx, dy]) => isHedgeLike(map, x + dx, y + dy)).length <= 1;
  const q = P.ground(x0 + T / 2, y0 + T / 2, H + 18);
  const r = 17 * q.s;
  if (glSceneActive()) {   // 2026-12-27：GPU が使えれば、壁といっしょにためる
    const K = { alpha, tint: dim ? [0.55, 0.55, 0.55] : null };
    shadowGL(P, x0 + T / 2, y0 + T, T * 0.55, 8, 0.3, K);
    if (drawBoxGL(P, x0, y0, T, H, look, K)) {
      if (!end) return;
      boxGL(P, x0 + T / 2 - 3, y0 + T / 2 - 3, x0 + T / 2 + 3, y0 + T / 2 + 3, H, H + 6, null, '#5a3a22', '#4a2a18', undefined, K);
      artGL(hedgeBall(), q.x - r * 1.1, q.y - r * 1.1, r * 2.2, r * 2.2, K);
      return;
    }
  }
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g = dimPen(g);
  shadowEllipse(g, P, x0 + T / 2, y0 + T, T * 0.55, 8, 0.3);
  drawBox(g, P, x0, y0, T, H, look);
  if (end) {
    box(g, P, x0 + T / 2 - 3, y0 + T / 2 - 3, x0 + T / 2 + 3, y0 + T / 2 + 3, H, H + 6, null, '#5a3a22', '#4a2a18');
    const gr = g.createRadialGradient(q.x - r * 0.35, q.y - r * 0.35, r * 0.1, q.x, q.y, r);
    gr.addColorStop(0, '#6aaa52');
    gr.addColorStop(0.6, '#3f7a34');
    gr.addColorStop(1, '#22481e');
    g.fillStyle = gr;
    g.beginPath(); g.arc(q.x, q.y, r, 0, Math.PI * 2); g.fill();
    rose(g, q.x + r * 0.3, q.y - r * 0.2, 3.2 * q.s, '#ff6fae');
  }
  g.restore();
}

// ---------------- 街灯（立体）----------------
export function drawGardenLampPersp(g, P, x0, y0, T, time, { alpha = 1, dim = false } = {}) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2;
  const H = 150;
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g = dimPen(g);
  shadowEllipse(g, P, cx, cy + 6, 22, 8, 0.35);
  // 植え込みの台と、鉄の柱
  box(g, P, cx - 20, cy - 20, cx + 20, cy + 20, 0, 18, '#3a7430', '#2a5a26', '#24502a');
  box(g, P, cx - 7, cy - 7, cx + 7, cy + 7, 18, 30, '#2a2a30', '#1e1e24', '#16161a');
  box(g, P, cx - 2.5, cy - 2.5, cx + 2.5, cy + 2.5, 30, H - 22, null, '#2a2a30', '#16161a');
  // 灯の箱（ガラス）と、屋根
  const fl = 0.85 + 0.1 * Math.sin(time * 3 + cx * 0.01) + 0.05 * Math.sin(time * 9.1);
  const lamp = P.ground(cx, cy + 9, H - 8);
  g.save();
  g.globalCompositeOperation = 'lighter';
  const gl = g.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, 60 * lamp.s);
  gl.addColorStop(0, `rgba(255,214,150,${(0.6 * fl).toFixed(3)})`);
  gl.addColorStop(1, 'rgba(255,170,110,0)');
  g.fillStyle = gl;
  g.fillRect(lamp.x - 60 * lamp.s, lamp.y - 60 * lamp.s, 120 * lamp.s, 120 * lamp.s);
  g.restore();
  box(g, P, cx - 8, cy - 8, cx + 8, cy + 8, H - 22, H - 2, null, `rgba(255,226,160,${(0.9 * fl).toFixed(3)})`, 'rgba(255,200,130,0.85)');
  box(g, P, cx - 11, cy - 11, cx + 11, cy + 11, H - 2, H + 3, '#2a2a30', '#1e1e24', '#16161a');
  const top = P.ground(cx, cy, H + 12);
  g.fillStyle = '#1e1e24';
  g.beginPath(); g.arc(top.x, top.y, 3 * top.s, 0, Math.PI * 2); g.fill();
  heart(g, top.x, top.y - 6 * top.s, 3.5 * top.s, '#ff6fae');
  g.restore();
}
/** 街灯の灯の位置（明かりの地図） */
export const gardenLampSpot = (x, y, T) => ({ wx: x * T + T / 2, wy: y * T + T / 2 + 9, h: 142 });

// ---------------- 薔薇のアーチ（立体）----------------
/** 生け垣の切れ目（2 マスの道）にかかる、白い鉄のアーチと、つる薔薇。along：'x' は東西に 2 マス（南北にくぐる）、'y' は南北に 2 マス */
export function drawRoseArchPersp(g, P, x0, y0, T, time, along, { alpha = 1, dim = false, fade = false } = {}) {
  const H = 150;
  g.save();
  g.globalAlpha *= alpha * (fade ? 0.38 : 1);
  if (dim) g = dimPen(g);
  // 柱の位置：道の両わき（along x：x0 と x0 + 2T の、マスの真ん中の行）
  const posts = along === 'x' ? [[x0 + 4, y0 + T / 2], [x0 + 2 * T - 4, y0 + T / 2]] : [[x0 + T / 2, y0 + 4], [x0 + T / 2, y0 + 2 * T - 4]];
  for (const [px, py] of posts) {
    box(g, P, px - 3, py - 3, px + 3, py + 3, 0, H - 30, null, '#ece6ee', '#c8c0cc');
  }
  // 半円の弧（白い鉄）と、つる薔薇
  const [[ax, ay], [bx, by]] = posts;
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const ang = Math.PI * t;
    const hh = H - 30 + Math.sin(ang) * 34;
    pts.push(P.ground(ax + (bx - ax) * (0.5 - Math.cos(ang) / 2), ay + (by - ay) * (0.5 - Math.cos(ang) / 2), hh));
  }
  g.strokeStyle = '#ece6ee';
  g.lineWidth = Math.max(1.5, 4 * pts[10].s);
  g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    g.fillStyle = i % 2 ? '#2f6a2a' : '#3f8a34';
    g.beginPath(); g.ellipse(p.x + Math.sin(i * 2.1) * 4 * p.s, p.y + Math.cos(i * 1.7) * 3 * p.s, 6 * p.s, 4 * p.s, i, 0, Math.PI * 2); g.fill();
    if (i % 2 === 0) rose(g, p.x + Math.cos(i) * 3 * p.s, p.y - 2 * p.s, 3.4 * p.s, ROSES[i % ROSES.length]);
  }
  // 柱をのぼる、つる
  for (const [px, py] of posts) {
    for (let k = 0; k < 7; k++) {
      const p = P.ground(px + Math.sin(k * 1.3) * 4, py, 14 + k * 16);
      g.fillStyle = k % 2 ? '#2f6a2a' : '#3f8a34';
      g.beginPath(); g.ellipse(p.x, p.y, 5 * p.s, 3.5 * p.s, k, 0, Math.PI * 2); g.fill();
      if (k % 3 === 1) rose(g, p.x + 3 * p.s, p.y, 3 * p.s, ROSES[(k + 2) % ROSES.length]);
    }
  }
  // てっぺんのハート
  const top = pts[10];
  heart(g, top.x, top.y - 10 * top.s, 6 * top.s, '#ff5ea8');
  g.restore();
}
