// File: src/ui/library3d.js
// 書庫（2026-12-03）：天井まで本の詰まった、古い大図書館。屋敷のほかの部屋とは、はっきり別の場所に見えるように
//   床：焦げ茶の寄せ木（網代）と、通路の真ん中に深紅の絨毯（金の縁・桃色のハートの飾り）。散らばった本は、開いた本と、桃色のしおり
//   囲い：壁いっぱいの作りつけの本棚（上に飾りの蛇腹・下に台輪）
//   本棚（立体）：背の高い本棚。縦に並ぶ列は、本が横（通路の側）を向き、列の端は木の板。上に飾りの冠。ところどころ、立てかけた梯子
//   読書机（立体）：広い書庫のまん中。緑の笠のランプ（明かりの元）・開いた本・積んだ本
//   シャンデリアは無し（ランプと、壁の燭台の明かり）
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { roomOfKindAt, cachedArt, box, shadowEllipse, heart } from './room3dKit.js';
import { drawBox, drawBoxGL } from './district3d.js';
import { boxGL, lineGL } from './boxGL.js';
import { hashRoom } from './cellHash.js';
import { TILE, DECO } from '../dungeon/tiles.js';
import { shadeQuad } from './stone/light.js';
import { SHADE01 } from './stone/gpu.js';
import { dimPen } from './dimPen.js';

export const libraryRoomAt = (exp, x, y) => roomOfKindAt(exp, 'library', x, y);

// ---------------- 床（真上から。mansionView.drawMansionFloor から）----------------
const PLANK = ['#4f3220', '#472d1c', '#533622', '#3f2819'];
export function drawLibraryFloor(g, exp, map, x, y, T, stairs) {
  const px = x * T;
  const py = y * T;
  const d = map.deco[y * map.w + x];
  // 網代の寄せ木（16 の升ごとに、横 3 枚と縦 3 枚が交互）
  g.fillStyle = '#24150d';
  g.fillRect(px, py, T, T);
  const W3 = [0, 5, 10, 16];
  for (let cy = 0; cy < T; cy += 16) for (let cx = 0; cx < T; cx += 16) {
    const wx = x * 4 + cx / 16;
    const wy = y * 4 + cy / 16;
    const horiz = (wx + wy) % 2 === 0;
    for (let k = 0; k < 3; k++) {
      g.fillStyle = PLANK[Math.floor(hashRoom(wx, wy, k) * PLANK.length)];
      if (horiz) g.fillRect(px + cx + 0.5, py + cy + W3[k] + 0.5, 15, W3[k + 1] - W3[k] - 1);
      else g.fillRect(px + cx + W3[k] + 0.5, py + cy + 0.5, W3[k + 1] - W3[k] - 1, 15);
    }
  }
  g.fillStyle = 'rgba(255,220,170,0.04)';   // 艶
  g.fillRect(px, py, T, T / 2);
  // 通路の絨毯（部屋の真ん中の縦と横）
  const r = libraryRoomAt(exp, x, y);
  if (r && !stairs) {
    const cx = r.x + Math.floor(r.w / 2);
    const cy = r.y + Math.floor(r.h / 2);
    const vert = x === cx;
    const hori = y === cy;
    if (vert || hori) {
      g.fillStyle = '#6e1229';
      if (vert) g.fillRect(px + 9, py, T - 18, T);
      if (hori) g.fillRect(px, py + 9, T, T - 18);
      g.fillStyle = '#c9a24a';
      if (vert) { g.fillRect(px + 11, py, 2, T); g.fillRect(px + T - 13, py, 2, T); }
      if (hori) { g.fillRect(px, py + 11, T, 2); g.fillRect(px, py + T - 13, T, 2); }
      if (vert && hori) {   // 交わる所：金の円とハートのメダイヨン
        g.fillStyle = '#6e1229';
        g.fillRect(px + 13, py + 13, T - 26, T - 26);
        g.strokeStyle = '#c9a24a';
        g.lineWidth = 2;
        g.beginPath(); g.arc(px + T / 2, py + T / 2, 15, 0, Math.PI * 2); g.stroke();
        heart(g, px + T / 2, py + T / 2 + 1, 7, '#ff6fae');
      } else heart(g, px + T / 2, py + T / 2, 4.5, (vert ? y : x) % 2 ? '#ff6fae' : '#d94a86');
    }
  }
  if (d === DECO.BOOKS) drawFloorBooks(g, x, y, T);
  if (stairs) {
    const S = ['#e6d28f', '#c9b46d', '#a8944f', '#857535'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}
const COVERS = ['#7a1f2e', '#23365e', '#2f5a3a', '#7a5a1c', '#4a2a5e', '#c2457e', '#1e4a52', '#6a3a22'];
/** 散らばった本：閉じた本・開いた本（桃色のしおり）・紙 */
function drawFloorBooks(g, x, y, T) {
  const px = x * T;
  const py = y * T;
  g.save();
  // 紙
  for (let i = 0; i < 2; i++) {
    g.save();
    g.translate(px + 10 + hashRoom(x, y, 70 + i) * (T - 20), py + 10 + hashRoom(x, y, 72 + i) * (T - 20));
    g.rotate(hashRoom(x, y, 74 + i) * 3);
    g.fillStyle = 'rgba(240,228,205,0.85)';
    g.fillRect(-6, -8, 12, 16);
    g.fillStyle = 'rgba(80,60,40,0.35)';
    for (let k = 0; k < 4; k++) g.fillRect(-4, -5 + k * 3, 8, 1);
    g.restore();
  }
  // 閉じた本
  for (let i = 0; i < 2; i++) {
    g.save();
    g.translate(px + 14 + hashRoom(x, y, 80 + i) * (T - 28), py + 14 + hashRoom(x, y, 82 + i) * (T - 28));
    g.rotate((hashRoom(x, y, 84 + i) - 0.5) * 2.4);
    g.fillStyle = 'rgba(0,0,0,0.35)';
    g.fillRect(-8, -5, 18, 13);
    g.fillStyle = COVERS[Math.floor(hashRoom(x, y, 86 + i) * COVERS.length)];
    g.fillRect(-9, -6, 18, 12);
    g.fillStyle = 'rgba(255,220,140,0.55)';
    g.fillRect(-9, -6, 3, 12);
    g.fillRect(-3, -2, 8, 1);
    g.restore();
  }
  // 開いた本（しおりは桃色）
  if (hashRoom(x, y, 90) < 0.6) {
    g.save();
    g.translate(px + T / 2 + (hashRoom(x, y, 91) - 0.5) * 16, py + T / 2 + (hashRoom(x, y, 92) - 0.5) * 16);
    g.rotate((hashRoom(x, y, 93) - 0.5) * 1.2);
    g.fillStyle = 'rgba(0,0,0,0.3)';
    g.fillRect(-11, -6, 24, 15);
    g.fillStyle = '#5a2030';
    g.fillRect(-12, -8, 24, 15);
    g.fillStyle = '#f1e6cc';
    g.fillRect(-11, -7, 10.5, 13);
    g.fillRect(0.5, -7, 10.5, 13);
    g.fillStyle = 'rgba(90,70,50,0.35)';
    for (let k = 0; k < 4; k++) { g.fillRect(-9, -4 + k * 3, 7, 1); g.fillRect(2, -4 + k * 3, 7, 1); }
    g.fillStyle = '#ff5ea8';
    g.fillRect(-0.5, 5, 2, 7);
    g.restore();
  }
  g.restore();
}

// ---------------- 絵（キャッシュ）----------------
/** 本の段：top..bot の段に、背表紙を並べる（seed で並びが変わる） */
function shelfRow(g, x0, x1, top, bot, seed) {
  // 棚板
  g.fillStyle = '#5a3620';
  g.fillRect(x0, bot, x1 - x0, 3);
  g.fillStyle = 'rgba(255,220,160,0.18)';
  g.fillRect(x0, bot, x1 - x0, 1);
  // 奥の影
  g.fillStyle = '#160c07';
  g.fillRect(x0, top, x1 - x0, bot - top);
  let bx = x0 + 1;
  let n = 0;
  while (bx < x1 - 2) {
    const r = hashRoom(seed, n, 1);
    const w = 3 + Math.floor(hashRoom(seed, n, 2) * 6);
    if (bx + w > x1 - 1) break;
    if (r < 0.06) { bx += w; n++; continue; }   // すき間
    const hgt = Math.round((bot - top) * (0.62 + hashRoom(seed, n, 3) * 0.34));
    const pink = hashRoom(seed, n, 4) < 0.07;
    const col = pink ? '#ff6fae' : COVERS[Math.floor(hashRoom(seed, n, 5) * COVERS.length)];
    if (r > 0.95 && bx + w + 6 < x1) {   // 倒れかけた本
      g.save();
      g.translate(bx, bot);
      g.rotate(-0.35);
      g.fillStyle = col;
      g.fillRect(0, -hgt, w, hgt);
      g.restore();
      bx += w + 5;
      n++;
      continue;
    }
    g.fillStyle = col;
    g.fillRect(bx, bot - hgt, w, hgt);
    g.fillStyle = 'rgba(0,0,0,0.28)';
    g.fillRect(bx + w - 1, bot - hgt, 1, hgt);
    g.fillStyle = 'rgba(255,215,130,0.5)';   // 金の背文字の帯
    g.fillRect(bx, bot - hgt + 3, w - 1, 1);
    if (hgt > 14) g.fillRect(bx, bot - 5, w - 1, 1);
    if (pink && w >= 5) {   // 桃色の本には、小さなハート
      g.fillStyle = '#ffe0ef';
      g.fillRect(bx + Math.floor(w / 2) - 1, bot - Math.floor(hgt / 2) - 1, 2, 2);
    }
    bx += w + (hashRoom(seed, n, 6) < 0.15 ? 1 : 0);
    n++;
  }
}
/** 本の面（立つ本棚の、本の見える面）：T × H。上下に木の枠 */
function booksArt(T, H, v) {
  return cachedArt(`lib:books:${T}:${H}:${v}`, T, H, (g) => {
    g.fillStyle = '#2a170e';
    g.fillRect(0, 0, T, H);
    const rows = Math.max(3, Math.round((H - 14) / 29));
    const rh = (H - 14) / rows;
    for (let k = 0; k < rows; k++) shelfRow(g, 4, T - 4, Math.round(4 + k * rh), Math.round(4 + (k + 1) * rh) - 3, v * 37 + k);
    g.fillStyle = '#4a2c1a';
    g.fillRect(0, 0, 4, H);
    g.fillRect(T - 4, 0, 4, H);
    g.fillRect(0, 0, T, 4);
    g.fillStyle = '#3a2214';
    g.fillRect(0, H - 10, T, 10);   // 台輪
    g.fillStyle = 'rgba(201,162,74,0.55)';
    g.fillRect(0, H - 10, T, 1);
  });
}
/** 本棚の端の板（彫りの入った板）：T × H */
function panelArt(T, H) {
  return cachedArt(`lib:panel:${T}:${H}`, T, H, (g) => {
    g.fillStyle = '#3e2416';
    g.fillRect(0, 0, T, H);
    for (let s = 0; s < T; s += 3) { g.fillStyle = `rgba(0,0,0,${(0.06 + hashRoom(s, H, 1) * 0.08).toFixed(3)})`; g.fillRect(s, 0, 1, H); }
    const ph = (H - 26) / 2;
    for (let k = 0; k < 2; k++) {
      const y0 = 8 + k * (ph + 6);
      g.fillStyle = '#331d11';
      g.fillRect(8, y0, T - 16, ph);
      g.strokeStyle = 'rgba(201,162,74,0.45)';
      g.lineWidth = 1;
      g.strokeRect(10.5, y0 + 2.5, T - 21, ph - 5);
    }
    heart(g, T / 2, 8 + ph + 3, 3, 'rgba(255,111,174,0.8)');
    g.fillStyle = '#2a170e';
    g.fillRect(0, H - 10, T, 10);
  });
}
/** 書庫の壁（作りつけの本棚）：T × WH。上に蛇腹、下に台輪 */
function libWallArt(T, WH, v) {
  return cachedArt(`lib:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    g.fillStyle = '#2a170e';
    g.fillRect(0, 0, T, WH);
    const top = 18;
    const bot = WH - 16;
    const rows = Math.max(3, Math.round((bot - top) / 30));
    const rh = (bot - top) / rows;
    for (let k = 0; k < rows; k++) shelfRow(g, 4, T - 4, Math.round(top + k * rh), Math.round(top + (k + 1) * rh) - 3, 900 + v * 41 + k);
    g.fillStyle = '#4a2c1a';
    g.fillRect(0, 0, 4, WH);
    g.fillStyle = '#3d2416';   // 蛇腹
    g.fillRect(0, 0, T, top);
    g.fillStyle = 'rgba(201,162,74,0.7)';
    g.fillRect(0, top - 3, T, 2);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    for (let s = 2; s < T; s += 6) g.fillRect(s, 3, 3, top - 8);
    g.fillStyle = '#3a2214';   // 台輪
    g.fillRect(0, bot, T, WH - bot);
    g.fillStyle = 'rgba(201,162,74,0.5)';
    g.fillRect(0, bot, T, 1);
  });
}
/** 木の天板（本棚・壁の上面）：T × T */
function woodTopArt(T, v) {
  return cachedArt(`lib:top:${T}:${v}`, T, T, (g) => {
    g.fillStyle = '#3a2416';
    g.fillRect(0, 0, T, T);
    for (let s = 0; s < T; s += 4) { g.fillStyle = `rgba(0,0,0,${(0.05 + hashRoom(s, v, 3) * 0.1).toFixed(3)})`; g.fillRect(0, s, T, 2); }
    g.fillStyle = 'rgba(201,162,74,0.35)';
    g.fillRect(0, 0, T, 1);
    if (v % 3 === 0) {   // 寝かせて積んだ本
      for (let k = 0; k < 2; k++) {
        g.fillStyle = COVERS[(v + k * 3) % COVERS.length];
        g.fillRect(14 + k * 3, 18 + k * 4, 26, 14);
        g.fillStyle = 'rgba(255,230,180,0.5)';
        g.fillRect(14 + k * 3, 18 + k * 4, 26, 2);
      }
    }
  });
}
/** 書庫の壁の、上面と手前の面の絵（mansion3d から） */
export function libraryWallArt(T, WH, x, y) {
  return { face: libWallArt(T, WH, Math.floor(hashRoom(x, y, 11) * 6)), cap: woodTopArt(T, 1 + Math.floor(hashRoom(x, y, 12) * 2)) };
}

// ---------------- 本棚（立体）----------------
/** 本棚の冠・金のふち・梯子を、GPU で（形と色は、下の 2D と同じ。直すときは、両方を直す） */
function bookcaseTrimGL(P, x0, y0, T, H, { showW, showE, showS, ladder }, K) {
  const x1 = x0 + T, y1 = y0 + T;
  boxGL(P, x0 - (showW ? 3 : 0), y0 - 1, x1 + (showE ? 3 : 0), y1 + (showS ? 3 : 0), H, H + 7, '#3a2216', '#24140c', '#2a170e', '#1e1009', K);
  if (showS) {
    const a = P.ground(x0 - (showW ? 3 : 0), y1 + 3, H + 7), b = P.ground(x1 + (showE ? 3 : 0), y1 + 3, H + 7), w = Math.max(1, 1.5 * a.s);
    lineGL({ x: a.x, y: a.y + w / 2 }, { x: b.x, y: b.y + w / 2 }, w, 'rgba(214,176,92,0.75)', K);
  }
  if (!ladder) return;
  const fx = ladder < 0 ? x0 : x1, out = ladder * 22;
  const rails = [y0 + T * 0.28, y0 + T * 0.72];
  for (const ry of rails) { const a = P.ground(fx + out, ry, 0); lineGL(a, P.ground(fx + ladder * 2, ry, H - 6), Math.max(1, 3.5 * a.s), '#8a5a2a', K); }
  for (let k = 1; k < 8; k++) {
    const t = k / 8, ox = fx + out + (ladder * 2 - out) * t, a = P.ground(ox, rails[0], t * (H - 6));
    lineGL(a, P.ground(ox, rails[1], t * (H - 6)), Math.max(1, 2 * a.s), '#c9944a', K);
  }
  const ra = P.ground(fx + ladder * 3, y0, H - 4);
  lineGL(ra, P.ground(fx + ladder * 3, y1, H - 4), Math.max(1, 1.6 * ra.s), '#d9b45a', K);   // 真鍮のレール
}
/** 本棚の 1 マス。縦に続く列は、本が横（通路の側）を向く。横に続く列は、本が手前を向く */
export function drawBookcasePersp(g, map, x, y, T, P, cam, { alpha = 1, dim = false, WH = 184 } = {}) {
  const H = Math.round(WH * 0.8);
  const shelfAt = (dx, dy) => map.decoAt?.(x + dx, y + dy) === DECO.SHELF && map.tileAt(x + dx, y + dy) === TILE.WALL;
  const open = (dx, dy) => map.tileAt(x + dx, y + dy) !== TILE.WALL;
  const column = shelfAt(0, -1) || shelfAt(0, 1);
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y;
  const x1 = x0 + T;
  const y1 = y0 + T;
  const v = Math.floor(hashRoom(x, y, 7) * 6);
  const books = booksArt(T, H, v);
  const panel = panelArt(T, H);
  const showW = open(-1, 0);
  const showE = open(1, 0);
  const showS = open(0, 1);
  const ladder = column && hashRoom(x, y, 5) < 0.16 ? (P.tx < x0 && showW ? -1 : P.tx > x1 && showE ? 1 : 0) : 0;   // 立てかけた梯子（縦の列の、見えている横の面に）
  const look = { cap: woodTopArt(T, v), face: column ? panel : books, sideImg: column ? books : panel, showW, showE, showS, lit: true };
  // 2026-12-27：GPU が使えれば、壁といっしょにためる（前は 2D。書庫では、1 コマの半分の 10ms が、この本棚だった）
  if (drawBoxGL(P, x0, y0, T, H, look, { alpha, dim: dim ? 0.5 : 0 })) { bookcaseTrimGL(P, x0, y0, T, H, { showW, showE, showS, ladder }, { alpha, tint: dim ? SHADE01(0.5) : null }); return; }
  g.save();
  if (alpha < 1) g.globalAlpha = alpha;
  drawBox(g, P, x0, y0, T, H, look);
  // 冠（上の飾り）：見えている面の上に、少し張り出す
  box(g, P, x0 - (showW ? 3 : 0), y0 - 1, x1 + (showE ? 3 : 0), y1 + (showS ? 3 : 0), H, H + 7, '#3a2216', '#24140c', '#2a170e', '#1e1009');
  if (showS) {
    const a = P.ground(x0 - (showW ? 3 : 0), y1 + 3, H + 7);
    const b = P.ground(x1 + (showE ? 3 : 0), y1 + 3, H + 7);
    g.fillStyle = 'rgba(214,176,92,0.75)';
    g.fillRect(a.x, a.y, b.x - a.x, Math.max(1, 1.5 * a.s));
  }
  {
    const side = ladder;
    if (side) {
      const fx = side < 0 ? x0 : x1;
      const out = side * 22;
      const rails = [y0 + T * 0.28, y0 + T * 0.72];
      g.strokeStyle = '#8a5a2a';
      g.lineCap = 'round';
      for (const ry of rails) {
        const a = P.ground(fx + out, ry, 0);
        const b = P.ground(fx + side * 2, ry, H - 6);
        g.lineWidth = Math.max(1, 3.5 * a.s);
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      }
      g.strokeStyle = '#c9944a';
      for (let k = 1; k < 8; k++) {
        const t = k / 8;
        const hh = t * (H - 6);
        const ox = fx + out + (side * 2 - out) * t;
        const a = P.ground(ox, rails[0], hh);
        const b = P.ground(ox, rails[1], hh);
        g.lineWidth = Math.max(1, 2 * a.s);
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      }
      // 上の金具（真鍮のレール）
      const ra = P.ground(fx + side * 3, y0, H - 4);
      const rb = P.ground(fx + side * 3, y1, H - 4);
      g.strokeStyle = '#d9b45a';
      g.lineWidth = Math.max(1, 1.6 * ra.s);
      g.beginPath(); g.moveTo(ra.x, ra.y); g.lineTo(rb.x, rb.y); g.stroke();
    }
  }
  if (dim) {
    const G = (wx, wy, h) => P.ground(wx, wy, h);
    shadeQuad(g, [G(x0, y0, H + 7), G(x1, y0, H + 7), G(x1, y1, H + 7), G(x0, y1, H + 7)], 0.5);
    if (showS) shadeQuad(g, [G(x0, y1, H + 7), G(x1, y1, H + 7), G(x1, y1, 0), G(x0, y1, 0)], 0.5);
    if (showW && P.tx < x0) shadeQuad(g, [G(x0, y0, H), G(x0, y1, H), G(x0, y1, 0), G(x0, y0, 0)], 0.5);
    if (showE && P.tx > x1) shadeQuad(g, [G(x1, y0, H), G(x1, y1, H), G(x1, y1, 0), G(x1, y0, 0)], 0.5);
  }
  g.restore();
}

// ---------------- 読書机（立体）----------------
/** 広い書庫のまん中の読書机：脚・緑の羅紗の天板・開いた本・積んだ本・緑の笠のランプ */
export function drawDeskPersp(g, P, x0, y0, T, time, { alpha = 1, dim = false } = {}) {
  const ax = x0 + 3;
  const bx = x0 + T - 3;
  const ay = y0 + 12;
  const by = y0 + T - 6;
  const TH = 42;
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g = dimPen(g);
  shadowEllipse(g, P, x0 + T / 2, by - 4, T * 0.55, T * 0.2, 0.35);
  // 脚
  for (const [lx, ly] of [[ax + 3, ay + 3], [bx - 9, ay + 3], [ax + 3, by - 9], [bx - 9, by - 9]]) box(g, P, lx, ly, lx + 6, ly + 6, 0, TH - 4, null, '#3a2012', '#2a160c');
  // 天板（木の縁と、緑の羅紗）
  box(g, P, ax, ay, bx, by, TH - 5, TH, '#6a4026', '#4a2a18', '#3a2012', '#2e190e');
  {
    const q = [P.ground(ax + 5, ay + 4, TH + 0.2), P.ground(bx - 5, ay + 4, TH + 0.2), P.ground(bx - 5, by - 4, TH + 0.2), P.ground(ax + 5, by - 4, TH + 0.2)];
    g.fillStyle = '#2f5a3a';
    g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(214,176,92,0.6)';
    g.lineWidth = Math.max(1, q[0].s);
    g.stroke();
  }
  // 積んだ本（左の奥）
  for (let k = 0; k < 3; k++) {
    const col = COVERS[(k * 3 + 1) % COVERS.length];
    box(g, P, ax + 6 + k, ay + 6 - k, ax + 24 - k, ay + 18 - k, TH + k * 4, TH + k * 4 + 4, col, '#e8dcc0', col);
  }
  // 開いた本（手前の真ん中。しおりは桃色）
  {
    const cx = x0 + T / 2 - 2;
    const cy = by - 14;
    const pg = (u0, u1, lift) => [P.ground(cx + u0, cy - 7, TH + 0.6 + lift), P.ground(cx + u1, cy - 7, TH + 0.6 + lift), P.ground(cx + u1, cy + 7, TH + 0.6), P.ground(cx + u0, cy + 7, TH + 0.6)];
    g.fillStyle = '#5a2030';
    const cov = pg(-13, 13, 0);
    g.beginPath(); cov.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill();
    for (const [u0, u1] of [[-12, -0.5], [0.5, 12]]) {
      const q = pg(u0, u1, 1.5);
      g.fillStyle = '#f3e9d2';
      g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill();
    }
    const r0 = P.ground(cx + 1, cy + 6, TH + 0.8);
    const r1 = P.ground(cx + 3, cy + 13, TH - 6);
    g.strokeStyle = '#ff5ea8';
    g.lineWidth = Math.max(1, 1.6 * r0.s);
    g.beginPath(); g.moveTo(r0.x, r0.y); g.lineTo(r1.x, r1.y); g.stroke();
  }
  // ランプ（右の奥）：真鍮の脚と、緑の笠。灯は、やわらかく揺れる
  {
    const lx = bx - 14;
    const ly = ay + 12;
    box(g, P, lx - 6, ly - 4, lx + 6, ly + 4, TH, TH + 3, '#d9b45a', '#a8843a', '#8a6a2a');
    box(g, P, lx - 1.5, ly - 1.5, lx + 1.5, ly + 1.5, TH + 3, TH + 30, null, '#c9a24a', '#8a6a2a');
    const fl = 0.85 + 0.1 * Math.sin(time * 3.1 + x0 * 0.01) + 0.05 * Math.sin(time * 7.7);
    const bulb = P.ground(lx, ly + 2, TH + 27);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const gl = g.createRadialGradient(bulb.x, bulb.y + 4 * bulb.s, 0, bulb.x, bulb.y + 4 * bulb.s, 46 * bulb.s);
    gl.addColorStop(0, `rgba(255,214,150,${(0.55 * fl).toFixed(3)})`);
    gl.addColorStop(1, 'rgba(255,180,120,0)');
    g.fillStyle = gl;
    g.fillRect(bulb.x - 46 * bulb.s, bulb.y - 40 * bulb.s, 92 * bulb.s, 92 * bulb.s);
    g.restore();
    // 笠（台形の緑のガラス）
    const s0 = P.ground(lx - 11, ly + 5, TH + 26);
    const s1 = P.ground(lx + 11, ly + 5, TH + 26);
    const s2 = P.ground(lx + 6, ly + 5, TH + 36);
    const s3 = P.ground(lx - 6, ly + 5, TH + 36);
    const gr = g.createLinearGradient(s3.x, s3.y, s0.x, s0.y);
    gr.addColorStop(0, '#2f8a5a');
    gr.addColorStop(1, '#16553a');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(s0.x, s0.y); g.lineTo(s1.x, s1.y); g.lineTo(s2.x, s2.y); g.lineTo(s3.x, s3.y); g.closePath(); g.fill();
    g.fillStyle = `rgba(255,236,190,${(0.9 * fl).toFixed(3)})`;
    g.fillRect(s0.x, s0.y - 1, s1.x - s0.x, Math.max(1, 2 * s0.s));
  }
  g.restore();
}

/** 読書机のランプの位置（明かりの地図。dungeonView.lightsPersp から）：ワールドの点と、高さ */
export function deskLampSpot(x, y, T) {
  return { wx: x * T + T - 17, wy: y * T + 26, h: 42 + 27 };
}
/** 平らな見下ろし（遠近でないとき）の読書机 */
export function drawDeskFlat(g, x, y, T) {
  const px = x * T;
  const py = y * T;
  g.fillStyle = '#4a2a18';
  g.fillRect(px + 3, py + 10, T - 6, T - 16);
  g.fillStyle = '#2f5a3a';
  g.fillRect(px + 7, py + 14, T - 14, T - 24);
  g.fillStyle = '#f3e9d2';
  g.fillRect(px + T / 2 - 12, py + T - 26, 24, 12);
  g.fillStyle = '#2f8a5a';
  g.fillRect(px + T - 22, py + 14, 12, 8);
}
