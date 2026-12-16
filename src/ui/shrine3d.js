// File: src/ui/shrine3d.js
// 狐の社（2026-12-03）：屋敷の中庭。屋敷の部屋とは、まるで別の場所に見えるように
//   床：苔むした芝と、真ん中の石畳の参道（玉砂利のふち）。花：紫陽花・彼岸花・桜色の小花
//   囲い：白い漆喰の土塀（下は焼き板、上は瓦）。燭台・シャンデリアは無し（石灯籠と、月の明かり）
//   置き物（立体）：大きな朱の鳥居・石灯籠・桜の木（花びらが舞う）・社（切妻の屋根としめ縄）
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { TILE, DECO } from '../dungeon/generate.js';

const hash = (x, y, k = 0) => {
  let h = Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(k + 1, 83492791);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// ---------------- 部屋 ----------------
const shrineCache = new WeakMap();
/** その階の社の部屋（mansion.rooms のうち kind === 'shrine'） */
export function shrineRooms(exp) {
  const m = exp?.mansion;
  if (!m) return [];
  let list = shrineCache.get(m);
  if (!list) { list = (m.rooms ?? []).filter((r) => r.kind === 'shrine'); shrineCache.set(m, list); }
  return list;
}
export function shrineRoomAt(exp, x, y) {
  return shrineRooms(exp).find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) ?? null;
}
/** 社の中庭を囲む壁（となりに社の床がある壁） */
export function shrineWallAt(exp, map, x, y) {
  if (!shrineRooms(exp).length) return false;
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h || map.tiles[ny * map.w + nx] === TILE.WALL) continue;
    if (shrineRoomAt(exp, nx, ny)) return true;
  }
  // 2026-12-03：狐の社の階では、通路の壁も土塀
  if (exp?.mansion?.theme === 'shrine') for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    const nx = x + dx;
    const ny = y + dy;
    if (nx >= 0 && ny >= 0 && nx < map.w && ny < map.h && map.tiles[ny * map.w + nx] !== TILE.WALL) return true;
  }
  return false;
}

// ---------------- 床（真上から。mansionView.drawMansionFloor から）----------------
const MOSS = ['#4f7a3a', '#4a7337'];
const FLOWERS = [['#8fa8ff', '#b59cff', '#d7c8ff'], ['#ff5a4a', '#ff8a6a'], ['#ffb3d6', '#ffd6ea', '#ffffff']];
export function drawShrineFloor(g, exp, map, x, y, T, stairs) {
  const px = x * T;
  const py = y * T;
  const r = shrineRoomAt(exp, x, y);
  const cx = r ? r.x + Math.floor(r.w / 2) : -99;
  const d = map.deco[y * map.w + x];
  const path = x === cx || d === DECO.TORII || d === DECO.STEPS;
  // 苔むした芝
  g.fillStyle = MOSS[(x + y) & 1];
  g.fillRect(px, py, T, T);
  for (let i = 0; i < 7; i++) {
    const tx = px + 3 + Math.floor(hash(x, y, i) * (T - 8));
    const ty = py + 4 + Math.floor(hash(x, y, i + 9) * (T - 10));
    g.fillStyle = i % 2 ? '#6c9a4c' : '#3c6430';
    g.fillRect(tx, ty, 2, 5);
    g.fillRect(tx + 3, ty + 1, 2, 4);
  }
  if (hash(x, y, 31) < 0.5) {   // クローバー
    g.fillStyle = '#7fb85a';
    const cx2 = px + 8 + hash(x, y, 32) * (T - 16);
    const cy2 = py + 8 + hash(x, y, 33) * (T - 16);
    for (const [a, b] of [[-3, 0], [3, 0], [0, -3]]) { g.beginPath(); g.arc(cx2 + a, cy2 + b, 3, 0, Math.PI * 2); g.fill(); }
  }
  if (path) {
    // 玉砂利のふちと、石畳の参道
    g.fillStyle = '#cfc8b8';
    g.fillRect(px + 6, py, T - 12, T);
    g.fillStyle = 'rgba(120,110,95,0.5)';
    for (let i = 0; i < 26; i++) g.fillRect(px + 6 + Math.floor(hash(x, y, 60 + i) * (T - 14)), py + Math.floor(hash(x, y, 90 + i) * (T - 2)), 2, 2);
    for (let k = 0; k < 2; k++) {
      const sy = py + 3 + k * (T / 2);
      g.fillStyle = k ? '#a9a398' : '#b3ada2';
      g.fillRect(px + 12, sy, T - 24, T / 2 - 6);
      g.fillStyle = 'rgba(255,255,255,0.25)';
      g.fillRect(px + 12, sy, T - 24, 2);
      g.fillStyle = 'rgba(40,30,20,0.3)';
      g.fillRect(px + 12, sy + T / 2 - 8, T - 24, 2);
    }
  } else if (d === DECO.BLOOM || d === DECO.FLOWER) {
    // 花：紫陽花（青紫のかたまり）・彼岸花（赤い放射）・桜色の小花
    const kind = Math.floor(hash(x, y, 7) * 3);
    const pal = FLOWERS[kind];
    const n = kind === 0 ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const fx = px + 8 + hash(x, y, 40 + i) * (T - 16);
      const fy = py + 8 + hash(x, y, 50 + i) * (T - 16);
      if (kind === 0) {
        g.fillStyle = '#3e6a34';
        g.beginPath(); g.ellipse(fx + 4, fy + 7, 13, 7, 0.3, 0, Math.PI * 2); g.fill();
        for (let j = 0; j < 14; j++) {
          g.fillStyle = pal[j % pal.length];
          g.beginPath(); g.arc(fx + Math.cos(j * 2.4) * (3 + j * 0.5), fy + Math.sin(j * 2.4) * (2.5 + j * 0.4), 3.2, 0, Math.PI * 2); g.fill();
        }
      } else if (kind === 1) {
        g.strokeStyle = '#3f6e30'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx, fy + 7); g.stroke();
        g.strokeStyle = pal[i % 2]; g.lineWidth = 1.4;
        for (let j = 0; j < 7; j++) { const a = (j / 7) * Math.PI * 2; g.beginPath(); g.moveTo(fx, fy); g.lineTo(fx + Math.cos(a) * 7, fy + Math.sin(a) * 5 - 1); g.stroke(); }
      } else {
        g.fillStyle = pal[i % pal.length];
        for (let j = 0; j < 5; j++) { const a = (j / 5) * Math.PI * 2; g.beginPath(); g.arc(fx + Math.cos(a) * 3, fy + Math.sin(a) * 3, 2.4, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = '#ffe36b';
        g.fillRect(fx - 0.5, fy - 0.5, 1.5, 1.5);
      }
    }
  }
  // 舞い落ちた桜の花びら
  for (let i = 0; i < 2; i++) {
    if (hash(x, y, 120 + i) > 0.45) continue;
    g.fillStyle = 'rgba(255,190,215,0.85)';
    g.beginPath(); g.ellipse(px + hash(x, y, 130 + i) * T, py + hash(x, y, 140 + i) * T, 2.4, 1.4, hash(x, y, 150 + i) * 3, 0, Math.PI * 2); g.fill();
  }
  if (stairs) {
    const S = ['#e6d28f', '#c9b46d', '#a8944f', '#857535'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

// ---------------- 土塀（壁の絵。mansion3d から）----------------
/** face：手前の面（白い漆喰・焼き板の腰・柱）／上面：瓦 */
export function drawShrineWall(g, x, y, T, face) {
  const px = x * T;
  const py = y * T;
  if (face) {
    g.fillStyle = '#efe8da';
    g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(160,140,110,0.18)';   // 漆喰のむら
    for (let i = 0; i < 5; i++) g.fillRect(px + hash(x, y, i) * T, py + hash(x, y, i + 7) * T * 0.6, 10, 4);
    g.fillStyle = '#3a2a22';   // 焼き板の腰
    g.fillRect(px, py + T * 0.62, T, T * 0.38);
    g.fillStyle = 'rgba(255,255,255,0.08)';
    for (let s = 6; s < T; s += 10) g.fillRect(px + s, py + T * 0.62, 1, T * 0.38);
    g.fillStyle = '#5a3a28';   // 柱
    g.fillRect(px, py, 5, T);
    g.fillStyle = '#2a1d18';   // 腰の上の見切り
    g.fillRect(px, py + T * 0.6, T, 3);
    return;
  }
  // 瓦：灰青の筋と、棟
  g.fillStyle = '#4c5560';
  g.fillRect(px, py, T, T);
  for (let s = 0; s < T; s += 8) {
    g.fillStyle = s % 16 ? '#5a6470' : '#3c444d';
    g.fillRect(px + s, py, 4, T);
  }
  g.fillStyle = '#2e343b';
  g.fillRect(px, py + T / 2 - 3, T, 6);
}

// ---------------- 立体のしくみ ----------------
/** 箱（x0..x1 × y0..y1 × h0..h1）：見える面だけ（上・手前・横） */
function box(g, P, x0, y0, x1, y1, h0, h1, top, front, side, sideDark = side) {
  const G = (x, y, h) => P.ground(x, y, h);
  const quad = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill(); };
  if (P.tx < x0) quad([G(x0, y0, h1), G(x0, y1, h1), G(x0, y1, h0), G(x0, y0, h0)], side);
  if (P.tx > x1) quad([G(x1, y0, h1), G(x1, y1, h1), G(x1, y1, h0), G(x1, y0, h0)], sideDark);
  quad([G(x0, y1, h1), G(x1, y1, h1), G(x1, y1, h0), G(x0, y1, h0)], front);
  if (top) quad([G(x0, y0, h1), G(x1, y0, h1), G(x1, y1, h1), G(x0, y1, h1)], top);
}
/** 円柱ふう（横に陰影をつけた細い箱） */
function pillar(g, P, cx, cy, r, h0, h1, col, dark, light) {
  const G = (x, y, h) => P.ground(x, y, h);
  const a = G(cx - r, cy + r, h1), b = G(cx + r, cy + r, h1), c = G(cx + r, cy + r, h0), d = G(cx - r, cy + r, h0);
  const grad = g.createLinearGradient(a.x, 0, b.x, 0);
  grad.addColorStop(0, dark);
  grad.addColorStop(0.35, light);
  grad.addColorStop(0.6, col);
  grad.addColorStop(1, dark);
  g.fillStyle = grad;
  g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); g.fill();
}
function shadowEllipse(g, P, cx, cy, rx, ry, a = 0.3) {
  const q = P.ground(cx, cy);
  g.fillStyle = `rgba(20,10,10,${a})`;
  g.beginPath(); g.ellipse(q.x + 3 * q.s, q.y, rx * q.s, ry * q.s, 0, 0, Math.PI * 2); g.fill();
}

// ---------------- 鳥居 ----------------
/** 大きな朱の鳥居（2026-12-03：前は 1 マスの平らな絵）。はば 2.5 マス・高さ 3 マスほど。真ん中が、踏むマス */
export function drawToriiPersp(g, P, x0, y0, T, time, alpha = 1) {
  const cx = x0 + T / 2;
  const cy = y0 + T * 0.55;
  const span = T * 0.82;   // 柱の中心
  const H = 222;
  const RED = '#d4362a', REDD = '#8e1c16', REDL = '#ff6a50';
  g.save();
  g.globalAlpha *= alpha;
  // 足もとの光
  const f = P.ground(cx, cy);
  const gl = g.createRadialGradient(f.x, f.y, 2, f.x, f.y, T * 1.6 * f.s);
  gl.addColorStop(0, `rgba(255,120,80,${(0.28 + 0.08 * Math.sin(time * 1.5)).toFixed(3)})`);
  gl.addColorStop(1, 'rgba(255,120,80,0)');
  g.fillStyle = gl;
  g.beginPath(); g.ellipse(f.x, f.y, T * 1.6 * f.s, T * 0.6 * f.s, 0, 0, Math.PI * 2); g.fill();
  for (const sx of [-1, 1]) shadowEllipse(g, P, cx + sx * span, cy, 18, 6, 0.35);
  // 柱（亀腹の黒い根もと・朱の柱）
  for (const sx of [-1, 1]) {
    const px = cx + sx * span;
    box(g, P, px - 11, cy - 11, px + 11, cy + 11, 0, 14, '#3a3030', '#2a2222', '#1e1818');
    pillar(g, P, px, cy, 8, 12, H - 14, RED, REDD, REDL);
  }
  // 貫（下の横木）：柱を突き抜ける
  box(g, P, cx - span - 26, cy - 5, cx + span + 26, cy + 5, H - 66, H - 54, '#e0473a', RED, REDD);
  // 額束と額（金の縁）
  box(g, P, cx - 6, cy - 4, cx + 6, cy + 4, H - 54, H - 30, null, RED, REDD);
  {
    const a = P.ground(cx - 13, cy + 6, H - 34), b = P.ground(cx + 13, cy + 6, H - 34), c = P.ground(cx + 13, cy + 6, H - 56), d = P.ground(cx - 13, cy + 6, H - 56);
    g.fillStyle = '#1e1414';
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); g.fill();
    g.strokeStyle = '#e0b85a';
    g.lineWidth = Math.max(1, 1.6 * a.s);
    g.stroke();
    g.fillStyle = '#e0b85a';
    g.font = `bold ${Math.max(6, Math.round(10 * a.s))}px serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('狐', (a.x + c.x) / 2, (a.y + c.y) / 2);
  }
  // 島木（朱）と笠木（黒。両端が反り上がる）
  box(g, P, cx - span - 34, cy - 7, cx + span + 34, cy + 7, H - 30, H - 18, '#e0473a', RED, REDD);
  {
    const L = span + 52;
    const lift = 16;   // 反り
    const pts = [];
    for (let i = 0; i <= 16; i++) {
      const u = i / 16 * 2 - 1;   // -1..1
      const up = lift * Math.pow(Math.abs(u), 3);
      pts.push({ x: cx + u * L, h: H - 18 + up });
    }
    const front = (dy, dh) => pts.map((p) => P.ground(p.x, cy + dy, p.h + dh));
    const topF = front(9, 12);
    const topB = front(-9, 12);
    const botF = front(9, 0);
    // 上面（黒）
    g.fillStyle = '#2a2222';
    g.beginPath();
    topB.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    for (let i = topF.length - 1; i >= 0; i--) g.lineTo(topF[i].x, topF[i].y);
    g.closePath(); g.fill();
    // 手前の面（黒・下に朱の細い線）
    g.fillStyle = '#16100f';
    g.beginPath();
    topF.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
    for (let i = botF.length - 1; i >= 0; i--) g.lineTo(botF[i].x, botF[i].y);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.18)';
    g.lineWidth = Math.max(1, topF[8].s);
    g.beginPath(); topF.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
  }
  g.restore();
}

// ---------------- 石灯籠 ----------------
export function drawLanternPersp(g, P, x0, y0, T, time, alpha = 1) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2;
  const S1 = '#a7a29a', S2 = '#857f77', S3 = '#6b665f';
  g.save();
  g.globalAlpha *= alpha;
  shadowEllipse(g, P, cx, cy + 6, 22, 8, 0.32);
  box(g, P, cx - 18, cy - 18, cx + 18, cy + 18, 0, 12, '#b5b0a8', S2, S3);   // 基礎
  pillar(g, P, cx, cy, 7, 12, 52, S1, S3, '#c9c4bb');                      // 竿
  box(g, P, cx - 15, cy - 15, cx + 15, cy + 15, 52, 60, '#b5b0a8', S2, S3); // 中台
  // 火袋（灯の入った箱）
  box(g, P, cx - 11, cy - 11, cx + 11, cy + 11, 60, 84, null, S2, S3);
  const w = P.ground(cx, cy + 12, 72);
  const fl = 0.8 + 0.2 * Math.sin(time * 7 + x0 * 0.1) + 0.08 * Math.sin(time * 13.7);
  const win = g.createRadialGradient(w.x, w.y, 0, w.x, w.y, 14 * w.s);
  win.addColorStop(0, `rgba(255,236,170,${fl.toFixed(2)})`);
  win.addColorStop(0.5, 'rgba(255,150,80,0.75)');
  win.addColorStop(1, 'rgba(255,120,60,0)');
  g.fillStyle = win;
  g.fillRect(w.x - 7 * w.s, w.y - 7 * w.s, 14 * w.s, 12 * w.s);
  g.globalCompositeOperation = 'lighter';
  const halo = g.createRadialGradient(w.x, w.y, 0, w.x, w.y, 40 * w.s);
  halo.addColorStop(0, `rgba(255,170,90,${(0.35 * fl).toFixed(3)})`);
  halo.addColorStop(1, 'rgba(255,140,70,0)');
  g.fillStyle = halo;
  g.beginPath(); g.arc(w.x, w.y, 40 * w.s, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'source-over';
  // 笠（四角い屋根。すそが広い）と宝珠
  const G = (x, y, h) => P.ground(x, y, h);
  const R0 = 24, R1 = 6;
  g.fillStyle = S3;
  const fr = [G(cx - R0, cy + R0, 86), G(cx + R0, cy + R0, 86), G(cx + R1, cy + R1, 100), G(cx - R1, cy + R1, 100)];
  g.beginPath(); fr.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill();
  g.fillStyle = S2;
  const sd = P.tx < cx ? [G(cx - R0, cy - R0, 86), G(cx - R0, cy + R0, 86), G(cx - R1, cy + R1, 100), G(cx - R1, cy - R1, 100)] : [G(cx + R0, cy - R0, 86), G(cx + R0, cy + R0, 86), G(cx + R1, cy + R1, 100), G(cx + R1, cy - R1, 100)];
  g.beginPath(); sd.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill();
  const tp = G(cx, cy, 106);
  g.fillStyle = S1;
  g.beginPath(); g.arc(tp.x, tp.y, 5 * tp.s, 0, Math.PI * 2); g.fill();
  g.restore();
}

// ---------------- 桜の木 ----------------
/** 花の雲の 1 つ（光の当たる丸）。色の帯を毎フレーム作らず、1 枚の絵を縮めて貼る（2026-12-15 軽くする。夜桜の舞台は木が 30 本ほど） */
let blossomImg = null;
function blossom() {
  if (blossomImg || typeof document === 'undefined') return blossomImg;
  const S = 96;
  const c = document.createElement('canvas');
  c.width = S * 2; c.height = S * 2;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(S - S * 0.3, S - S * 0.35, S * 0.1, S, S, S);
  gr.addColorStop(0, '#fff0f6');
  gr.addColorStop(0.55, '#ffc2dc');
  gr.addColorStop(1, '#e98ab6');
  g.fillStyle = gr;
  g.beginPath(); g.arc(S, S, S, 0, Math.PI * 2); g.fill();
  blossomImg = c;
  return c;
}
export function drawSakuraPersp(g, P, x0, y0, T, time, alpha = 1, seed = 0) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2;
  g.save();
  g.globalAlpha *= alpha;
  shadowEllipse(g, P, cx, cy + 4, 70, 22, 0.28);
  // 幹（根もとが太く、上で枝分かれ）
  pillar(g, P, cx, cy, 9, 0, 70, '#5a3a2c', '#2e1d16', '#7a5240');
  const br = [[-34, 120], [30, 128], [4, 140]];
  g.strokeStyle = '#4a2f24';
  for (const [dx, h] of br) {
    const a = P.ground(cx, cy, 66), b = P.ground(cx + dx, cy, h);
    g.lineWidth = Math.max(2, 7 * a.s);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  // 花の雲（奥から手前へ。下は濃く、上は淡い桜色）
  const blobs = [];
  for (let i = 0; i < 11; i++) {
    const a = i * 2.39 + seed;
    const r = 18 + 30 * hash(seed, i, 3);
    blobs.push({ x: cx + Math.cos(a) * r * 1.4, y: cy + Math.sin(a) * r * 0.6, h: 118 + 40 * hash(seed, i, 5), R: 30 + 12 * hash(seed, i, 7) });
  }
  blobs.sort((a, b) => a.y - b.y);
  const img = blossom();
  if (img) g.imageSmoothingEnabled = true;
  for (const b of blobs) {
    const q = P.ground(b.x, b.y, b.h);
    const R = b.R * q.s;
    if (img) { g.drawImage(img, q.x - R, q.y - R, R * 2, R * 2); continue; }
    const gr = g.createRadialGradient(q.x - R * 0.3, q.y - R * 0.35, R * 0.1, q.x, q.y, R);
    gr.addColorStop(0, '#fff0f6');
    gr.addColorStop(0.55, '#ffc2dc');
    gr.addColorStop(1, '#e98ab6');
    g.fillStyle = gr;
    g.beginPath(); g.arc(q.x, q.y, R, 0, Math.PI * 2); g.fill();
  }
  // 舞い落ちる花びら
  for (let i = 0; i < 10; i++) {
    const ph = (time * 0.18 + hash(seed, i, 11)) % 1;
    const px = cx + (hash(seed, i, 13) - 0.5) * 130 + Math.sin(time * 1.3 + i) * 10;
    const py = cy + (hash(seed, i, 17) - 0.5) * 60;
    const q = P.ground(px, py, 140 * (1 - ph));
    g.fillStyle = `rgba(255,200,222,${(0.9 * Math.min(1, (1 - ph) * 4)).toFixed(3)})`;
    g.beginPath(); g.ellipse(q.x, q.y, 3 * q.s, 1.8 * q.s, time * 2 + i, 0, Math.PI * 2); g.fill();
  }
  g.restore();
}

// ---------------- 社 ----------------
/** 社（小さなお堂）：石の基壇・朱の柱と白い格子戸・切妻の屋根・しめ縄と紙垂・両脇に狐の石像 */
export function drawShrineHallPersp(g, P, x0, y0, T, time, alpha = 1) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2;
  const G = (x, y, h) => P.ground(x, y, h);
  const poly = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill(); };
  g.save();
  g.globalAlpha *= alpha;
  shadowEllipse(g, P, cx, cy + 10, 50, 14, 0.35);
  box(g, P, cx - 34, cy - 30, cx + 34, cy + 30, 0, 14, '#a9a398', '#857f77', '#6b665f');   // 基壇
  box(g, P, cx - 26, cy - 22, cx + 26, cy + 22, 14, 82, '#6a2a20', '#7a2e22', '#4a1a14');   // 本殿
  // 格子戸（白）
  {
    const a = G(cx - 18, cy + 22.5, 72), b = G(cx + 18, cy + 22.5, 72), c = G(cx + 18, cy + 22.5, 20), d = G(cx - 18, cy + 22.5, 20);
    poly([a, b, c, d], '#f4ecd8');
    g.strokeStyle = '#6a2a20';
    g.lineWidth = Math.max(1, 1.4 * a.s);
    for (let k = 1; k < 6; k++) { const u = k / 6; g.beginPath(); g.moveTo(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u); g.lineTo(d.x + (c.x - d.x) * u, d.y + (c.y - d.y) * u); g.stroke(); }
    for (let k = 1; k < 5; k++) { const u = k / 5; g.beginPath(); g.moveTo(a.x + (d.x - a.x) * u, a.y + (d.y - a.y) * u); g.lineTo(b.x + (c.x - b.x) * u, b.y + (c.y - b.y) * u); g.stroke(); }
    const glow = 0.5 + 0.2 * Math.sin(time * 1.7);
    g.fillStyle = `rgba(255,190,120,${(0.25 * glow).toFixed(3)})`;
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(c.x, c.y); g.lineTo(d.x, d.y); g.closePath(); g.fill();
  }
  // 切妻の屋根（手前へ張り出す）。棟は東西
  const ex = 40, ez = 36, eaveH = 80, ridgeH = 128;
  const roofF = [G(cx - ex, cy + ez, eaveH), G(cx + ex, cy + ez, eaveH), G(cx + ex, cy, ridgeH), G(cx - ex, cy, ridgeH)];
  const roofB = [G(cx - ex, cy - ez, eaveH), G(cx + ex, cy - ez, eaveH), G(cx + ex, cy, ridgeH), G(cx - ex, cy, ridgeH)];
  poly(roofB, '#2e343b');
  const side = P.tx < cx ? -1 : 1;
  poly([G(cx + side * ex, cy - ez, eaveH), G(cx + side * ex, cy + ez, eaveH), G(cx + side * ex, cy, ridgeH)], '#8a3a2a');   // 妻の三角
  poly(roofF, '#46505b');
  g.strokeStyle = 'rgba(30,34,40,0.6)';
  g.lineWidth = Math.max(1, roofF[0].s);
  for (let k = 1; k < 8; k++) { const u = k / 8; g.beginPath(); g.moveTo(roofF[0].x + (roofF[1].x - roofF[0].x) * u, roofF[0].y + (roofF[1].y - roofF[0].y) * u); g.lineTo(roofF[3].x + (roofF[2].x - roofF[3].x) * u, roofF[3].y + (roofF[2].y - roofF[3].y) * u); g.stroke(); }
  // しめ縄と紙垂
  {
    const a = G(cx - 28, cy + 26, 78), b = G(cx + 28, cy + 26, 78);
    g.strokeStyle = '#d9c38a';
    g.lineWidth = Math.max(2, 4 * a.s);
    g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo((a.x + b.x) / 2, a.y + 10 * a.s, b.x, b.y); g.stroke();
    g.fillStyle = '#ffffff';
    for (const u of [0.25, 0.5, 0.75]) {
      const mx = a.x + (b.x - a.x) * u;
      const my = a.y + 6 * a.s;
      g.beginPath(); g.moveTo(mx - 2 * a.s, my); g.lineTo(mx + 3 * a.s, my + 4 * a.s); g.lineTo(mx - 2 * a.s, my + 8 * a.s); g.lineTo(mx + 3 * a.s, my + 12 * a.s); g.lineTo(mx, my + 13 * a.s); g.lineTo(mx - 4 * a.s, my + 8 * a.s); g.lineTo(mx + 1 * a.s, my + 4 * a.s); g.closePath(); g.fill();
    }
  }
  // 狐の石像（両脇）：台座と、すわった狐の形。赤い前掛け
  for (const sx of [-1, 1]) {
    const fx = cx + sx * 46;
    const fy = cy + 20;
    box(g, P, fx - 8, fy - 8, fx + 8, fy + 8, 0, 14, '#b5b0a8', '#857f77', '#6b665f');
    const q = G(fx, fy, 14);
    const s = q.s;
    g.fillStyle = '#d8d2c6';
    g.beginPath(); g.ellipse(q.x, q.y - 12 * s, 7 * s, 12 * s, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(q.x, q.y - 27 * s, 6 * s, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(q.x - 5 * s, q.y - 30 * s); g.lineTo(q.x - 3 * s, q.y - 38 * s); g.lineTo(q.x - 1 * s, q.y - 31 * s); g.fill();
    g.beginPath(); g.moveTo(q.x + 5 * s, q.y - 30 * s); g.lineTo(q.x + 3 * s, q.y - 38 * s); g.lineTo(q.x + 1 * s, q.y - 31 * s); g.fill();
    g.fillStyle = '#d4362a';
    g.beginPath(); g.moveTo(q.x - 6 * s, q.y - 22 * s); g.lineTo(q.x + 6 * s, q.y - 22 * s); g.lineTo(q.x, q.y - 14 * s); g.closePath(); g.fill();
  }
  g.restore();
}
