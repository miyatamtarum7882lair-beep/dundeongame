// File: src/ui/chapel3d.js
// 礼拝堂（2026-12-03）：石造りの、ステンドグラスの礼拝堂。屋敷のほかの部屋とは、はっきり別の場所に見えるように
//   床：灰紫の石畳と、真ん中の通路の、葡萄色の絨毯（金の縁）。ステンドグラスの色の光が、床に落ちて、ゆっくり揺れる
//   囲い：切り石の壁に、尖ったアーチのステンドグラスの窓（上に桃色の薔薇窓）
//   長椅子（立体）：座面・背もたれ・列の端の板。となりと、ひと続き
//   祭壇（立体）：白い大理石の台に、桃色の布と金のハート。燭台の火と、桃色の水晶の灯（明かりの元）
//   告解室（立体）：木の小部屋と、半分あいた桃色の幕。中・後ろに主人公がいると透ける
//   シャンデリアは無し（窓・祭壇の灯・壁の燭台）
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { TILE, DECO } from '../dungeon/generate.js';
import { hash, roomOfKindAt, cachedArt, box, shadowEllipse } from './room3dKit.js';

export const chapelRoomAt = (exp, x, y) => roomOfKindAt(exp, 'chapel', x, y);

function heart(g, cx, cy, s, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.9);
  g.fill();
}
const quad = (g, pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill(); };

// ---------------- 床（真上から）----------------
const STONE = ['#5b5569', '#565063', '#605a6e', '#524c5f'];
export const GLASS_COLS = ['255,110,170', '110,170,255', '255,214,110', '190,120,255'];
export function drawChapelFloor(g, exp, map, x, y, T, stairs, time) {
  const px = x * T;
  const py = y * T;
  const d = map.deco[y * map.w + x];
  // 石畳（大小の切り石。世界の座標で、互い違い）
  g.fillStyle = '#3a3546';
  g.fillRect(px, py, T, T);
  for (let r = 0; r < 2; r++) {
    const off = (y * 2 + r) % 2 ? T / 4 : 0;
    for (let c = -1; c < 2; c++) {
      const sx = px + c * (T / 2) + off;
      const k = hash(x * 2 + c, y * 2 + r, 1);
      g.fillStyle = STONE[Math.floor(k * STONE.length)];
      const a = Math.max(px, sx + 1);
      const b = Math.min(px + T, sx + T / 2 - 1);
      if (b > a) g.fillRect(a, py + r * (T / 2) + 1, b - a, T / 2 - 2);
    }
  }
  g.fillStyle = 'rgba(255,255,255,0.05)';
  g.fillRect(px, py, T, 2);
  const r = chapelRoomAt(exp, x, y);
  // 真ん中の通路の絨毯
  if (r && !stairs && x === r.x + Math.floor(r.w / 2) && d !== DECO.BALCONY && d !== DECO.STEPS) {
    g.fillStyle = '#6a1640';
    g.fillRect(px + 8, py, T - 16, T);
    g.fillStyle = '#d9b45a';
    g.fillRect(px + 10, py, 2, T);
    g.fillRect(px + T - 12, py, 2, T);
    if (y % 2 === 0) heart(g, px + T / 2, py + T / 2, 5, '#ff6fae');
  }
  // ステンドグラスの色の光（尖ったアーチの形・色の升）。ゆっくり揺れる
  if (d === DECO.GLASS) {
    g.save();
    const a = 0.55 + 0.15 * Math.sin(time * 0.5 + x * 1.7 + y);
    const sk = Math.sin(time * 0.15 + x) * 3;
    g.translate(px + T / 2 + sk, py + T / 2);
    g.beginPath();
    g.moveTo(-14, 22); g.lineTo(-14, -6); g.quadraticCurveTo(-14, -22, 0, -26); g.quadraticCurveTo(14, -22, 14, -6); g.lineTo(14, 22); g.closePath();
    g.clip();
    for (let yy = -26; yy < 22; yy += 8) for (let xx = -14; xx < 14; xx += 7) {
      const col = GLASS_COLS[Math.floor(hash(x * 9 + xx, y * 9 + yy, 4) * GLASS_COLS.length)];
      g.fillStyle = `rgba(${col},${(a * 0.42).toFixed(3)})`;
      g.fillRect(xx, yy, 7, 8);
    }
    g.fillStyle = `rgba(255,190,220,${(a * 0.35).toFixed(3)})`;
    heart(g, 0, -12, 6, `rgba(255,140,200,${(a * 0.55).toFixed(3)})`);
    g.restore();
  }
  // 告解室の床：膝をつく、桃色の敷物
  if (d === DECO.CONFESS) {
    g.fillStyle = '#7a2a52';
    g.fillRect(px + 14, py + 22, T - 28, T - 30);
    g.strokeStyle = '#d9b45a';
    g.lineWidth = 1.5;
    g.strokeRect(px + 15, py + 23, T - 30, T - 32);
  }
  if (stairs) {
    const S = ['#e6d28f', '#c9b46d', '#a8944f', '#857535'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

// ---------------- 壁（切り石とステンドグラスの窓）----------------
export const chapelWindowAt = (x, y) => hash(x, y, 17) < 0.72;
function chapelWallFace(T, WH, v) {
  return cachedArt(`chapel:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    // 切り石
    g.fillStyle = '#4a4458';
    g.fillRect(0, 0, T, WH);
    for (let yy = 0, r = 0; yy < WH; yy += 22, r++) {
      const off = r % 2 ? T / 2 : 0;
      for (let xx = -T / 2 + off; xx < T; xx += T / 2) {
        g.fillStyle = ['#5e5870', '#585269', '#635d74'][Math.floor(hash(xx + 99, yy, v) * 3)];
        g.fillRect(xx + 1, yy + 1, T / 2 - 2, 20);
      }
    }
    g.fillStyle = '#6e6882';   // 上の蛇腹
    g.fillRect(0, 0, T, 10);
    g.fillStyle = '#3a3546';   // 腰の石
    g.fillRect(0, WH - 26, T, 26);
    g.fillStyle = 'rgba(217,180,90,0.5)';
    g.fillRect(0, WH - 27, T, 1);
    if (v === 0) return;
    // 尖ったアーチの窓
    const cx = T / 2;
    const top = 26;
    const bot = WH - 46;
    const hw = T / 2 - 12;
    const arch = (pad) => {
      g.beginPath();
      g.moveTo(cx - hw - pad, bot + pad);
      g.lineTo(cx - hw - pad, top + hw * 1.6);
      g.quadraticCurveTo(cx - hw - pad, top - pad, cx, top - pad * 1.4);
      g.quadraticCurveTo(cx + hw + pad, top - pad, cx + hw + pad, top + hw * 1.6);
      g.lineTo(cx + hw + pad, bot + pad);
      g.closePath();
    };
    g.fillStyle = '#7a7490';
    arch(4);
    g.fill();
    g.save();
    arch(0);
    g.clip();
    for (let yy = top - 4; yy < bot; yy += 9) for (let xx = cx - hw; xx < cx + hw; xx += 7) {
      const col = GLASS_COLS[Math.floor(hash(xx * 3 + v, yy, 5) * GLASS_COLS.length)];
      g.fillStyle = `rgb(${col})`;
      g.fillRect(xx, yy, 7, 9);
    }
    // 桃色の薔薇窓（上）
    const rc = top + hw * 1.1;
    g.fillStyle = '#ff6fae';
    g.beginPath(); g.arc(cx, rc, hw * 0.75, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffd6ea';
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.arc(cx + Math.cos(a) * hw * 0.45, rc + Math.sin(a) * hw * 0.45, hw * 0.18, 0, Math.PI * 2); g.fill(); }
    heart(g, cx, rc + 1, hw * 0.24, '#e0284f');
    // 鉛の線
    g.strokeStyle = 'rgba(30,20,40,0.75)';
    g.lineWidth = 1;
    for (let yy = top - 4; yy < bot; yy += 9) { g.beginPath(); g.moveTo(cx - hw, yy); g.lineTo(cx + hw, yy); g.stroke(); }
    g.beginPath(); g.moveTo(cx, rc + hw * 0.75); g.lineTo(cx, bot); g.stroke();
    // 光（上ほど明るい）
    const gl = g.createLinearGradient(0, top, 0, bot);
    gl.addColorStop(0, 'rgba(255,255,255,0.28)');
    gl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gl;
    g.fillRect(cx - hw, top - 8, hw * 2, bot - top + 8);
    g.restore();
    g.fillStyle = '#7a7490';   // 窓台
    g.fillRect(cx - hw - 6, bot, hw * 2 + 12, 5);
  });
}
function chapelCap(T) {
  return cachedArt(`chapel:cap:${T}`, T, T, (g) => {
    g.fillStyle = '#5a546a';
    g.fillRect(0, 0, T, T);
    g.fillStyle = 'rgba(0,0,0,0.2)';
    g.fillRect(0, T / 2, T, 1);
    g.fillRect(T / 2, 0, 1, T / 2);
    g.fillRect(T / 4, T / 2, 1, T / 2);
  });
}
/** 礼拝堂の壁の、上面と手前の面の絵（mansion3d から） */
export function chapelWallArt(T, WH, x, y) {
  return { face: chapelWallFace(T, WH, chapelWindowAt(x, y) ? 1 + (hash(x, y, 18) < 0.5 ? 1 : 0) : 0), cap: chapelCap(T) };
}

// ---------------- 長椅子（立体）----------------
/** 長椅子：座面・背もたれ（南）・列の端の板。となりの長椅子と、ひと続き */
export function drawPewPersp(g, map, x, y, T, P, cam, { alpha = 1, dim = false } = {}) {
  const pew = (dx) => map.decoAt?.(x + dx, y) === DECO.PEW && map.tileAt(x + dx, y) === TILE.WALL;
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y;
  const ax = x0 + (pew(-1) ? 0 : 5);
  const bx = x0 + T - (pew(1) ? 0 : 5);
  const sy0 = y0 + T * 0.3;
  const sy1 = y0 + T * 0.72;
  const W = '#7a4a2a', WF = '#5a3420', WS = '#4a2a18', WT = '#8f5a34';
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g.filter = 'brightness(0.55)';
  // 影
  const s0 = P.ground(ax, sy0 + 6), s1 = P.ground(bx, sy1 + 10);
  g.fillStyle = 'rgba(15,5,20,0.35)';
  g.fillRect(s0.x, s0.y, s1.x - s0.x, s1.y - s0.y);
  // 脚（座面の下の板）
  box(g, P, ax + 2, sy0 + 4, bx - 2, sy1 - 4, 0, 24, null, '#2e1a0e', '#2a160c');
  // 座面
  box(g, P, ax, sy0, bx, sy1, 24, 30, WT, WF, WS);
  // 背もたれ（南のふち。主人公は北の祭壇を向いて座る）
  box(g, P, ax, sy1, bx, sy1 + 5, 24, 60, W, WF, WS);
  {
    const a = P.ground(ax, sy1 + 5, 60), b = P.ground(bx, sy1 + 5, 60);
    g.fillStyle = 'rgba(217,180,90,0.6)';
    g.fillRect(a.x, a.y, b.x - a.x, Math.max(1, 1.2 * a.s));
  }
  // 列の端の板（上が丸い）
  for (const [end, ex] of [[!pew(-1), ax], [!pew(1), bx - 5]]) {
    if (!end) continue;
    box(g, P, ex, sy0 - 2, ex + 5, sy1 + 6, 0, 56, '#8f5a34', WF, WS);
    const t = P.ground(ex + 2.5, sy1 + 6, 62);
    g.fillStyle = WT;
    g.beginPath(); g.arc(t.x, t.y + 3 * t.s, 4 * t.s, 0, Math.PI * 2); g.fill();
    heart(g, t.x, P.ground(ex + 2.5, sy1 + 6, 36).y, 3 * t.s, 'rgba(255,111,174,0.85)');
  }
  g.restore();
}

// ---------------- 祭壇（立体）----------------
export function drawAltarPersp(g, P, x0, y0, T, time, { alpha = 1, dim = false } = {}) {
  const ax = x0 + 2;
  const bx = x0 + T - 2;
  const ay = y0 + 16;
  const by = y0 + T - 8;
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g.filter = 'brightness(0.55)';
  shadowEllipse(g, P, x0 + T / 2, by, T * 0.6, T * 0.18, 0.4);
  box(g, P, ax - 4, ay - 4, bx + 4, by + 4, 0, 8, '#d8d0dc', '#a89eae', '#8e8494');   // 段
  box(g, P, ax, ay, bx, by, 8, 52, '#eee8f0', '#d8d0dc', '#b8aebe');                  // 大理石の台
  // 桃色の布（手前に垂れる）と、金のハート
  {
    const tl = P.ground(ax + 8, by + 0.5, 52), tr = P.ground(bx - 8, by + 0.5, 52), br = P.ground(bx - 8, by + 0.5, 18), bl = P.ground(ax + 8, by + 0.5, 18);
    quad(g, [tl, tr, br, bl], '#c2457e');
    g.fillStyle = '#d9b45a';
    g.fillRect(bl.x, bl.y - 2 * bl.s, br.x - bl.x, Math.max(1, 2 * bl.s));
    const c = P.ground(x0 + T / 2, by + 0.6, 36);
    heart(g, c.x, c.y, 6 * c.s, '#ffd36b');
  }
  box(g, P, ax - 2, ay - 2, bx + 2, by + 2, 52, 56, '#f6f0f8', '#e0d8e4', '#c0b6c6');   // 天板
  // 燭台と、ろうそくの火
  for (const sx of [ax + 9, bx - 9]) {
    const cy = ay + 10;
    box(g, P, sx - 3, cy - 3, sx + 3, cy + 3, 56, 59, '#d9b45a', '#a8843a', '#8a6a2a');
    box(g, P, sx - 1.5, cy - 1.5, sx + 1.5, cy + 1.5, 59, 74, null, '#fff4e0', '#e8dcc0');
    const f = P.ground(sx, cy, 78);
    const fl = 1 + 0.15 * Math.sin(time * 11 + sx);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const gl = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, 18 * f.s);
    gl.addColorStop(0, 'rgba(255,220,150,0.8)');
    gl.addColorStop(1, 'rgba(255,170,90,0)');
    g.fillStyle = gl;
    g.fillRect(f.x - 18 * f.s, f.y - 18 * f.s, 36 * f.s, 36 * f.s);
    g.restore();
    g.fillStyle = '#ffe9a8';
    g.beginPath(); g.ellipse(f.x, f.y, 1.8 * f.s, 4 * f.s * fl, 0, 0, Math.PI * 2); g.fill();
  }
  // 桃色の水晶のハート（金の台の上。ゆっくり脈打つ光）
  {
    const cx = x0 + T / 2;
    const cy = ay + 12;
    box(g, P, cx - 5, cy - 4, cx + 5, cy + 4, 56, 62, '#d9b45a', '#a8843a', '#8a6a2a');
    const q = P.ground(cx, cy, 74);
    const pulse = 0.75 + 0.25 * Math.sin(time * 2);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const gl = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, 34 * q.s);
    gl.addColorStop(0, `rgba(255,120,190,${(0.6 * pulse).toFixed(3)})`);
    gl.addColorStop(1, 'rgba(255,90,170,0)');
    g.fillStyle = gl;
    g.fillRect(q.x - 34 * q.s, q.y - 34 * q.s, 68 * q.s, 68 * q.s);
    g.restore();
    heart(g, q.x, q.y, 9 * q.s, '#ff5ea8');
    heart(g, q.x - 2 * q.s, q.y - 2 * q.s, 3.5 * q.s, 'rgba(255,230,242,0.85)');
  }
  g.restore();
}

// ---------------- 告解室（立体）----------------
/** 木の小部屋（奥と左右の板・屋根）と、半分あいた桃色の幕。fade：中・後ろに主人公 */
export function drawConfessPersp(g, P, x0, y0, T, time, { alpha = 1, dim = false, fade = false } = {}) {
  const ax = x0 + 4;
  const bx = x0 + T - 4;
  const ay = y0 + 6;
  const by = y0 + T - 4;
  const H = 150;
  const W = '#5a3420', WF = '#4a2a18', WS = '#3a2012', WT = '#6a4026';
  g.save();
  g.globalAlpha *= alpha * (fade ? 0.35 : 1);
  if (dim) g.filter = 'brightness(0.55)';
  box(g, P, ax, ay, bx, ay + 5, 0, H, WT, WF, WS);           // 奥の板
  box(g, P, ax, ay, ax + 5, by, 0, H, WT, W, WS);            // 左の板
  box(g, P, bx - 5, ay, bx, by, 0, H, WT, W, WS);            // 右の板
  // 左右の板の格子窓
  for (const sx of [ax, bx]) {
    if (!(P.tx < sx && sx === ax) && !(P.tx > sx && sx === bx)) continue;
    for (let k = 0; k < 4; k++) {
      const yy = ay + 14 + k * 9;
      const a = P.ground(sx, yy, 110), b = P.ground(sx, yy, 70);
      g.strokeStyle = 'rgba(255,214,160,0.45)';
      g.lineWidth = Math.max(1, 1.5 * a.s);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    }
  }
  box(g, P, ax - 4, ay - 4, bx + 4, by + 4, H, H + 10, '#4a2a18', '#3a2012', '#2e190e');   // 屋根
  {
    const a = P.ground(ax - 4, by + 4, H + 10), b = P.ground(bx + 4, by + 4, H + 10);
    g.fillStyle = 'rgba(217,180,90,0.7)';
    g.fillRect(a.x, a.y, b.x - a.x, Math.max(1, 1.5 * a.s));
    const c = P.ground(x0 + T / 2, by + 4, H + 4);
    heart(g, c.x, c.y, 4.5 * c.s, '#ff6fae');
  }
  // 幕（上の棒から、左の半分に垂れる。ゆっくり揺れる）
  {
    const rodL = P.ground(ax + 5, by, H - 6), rodR = P.ground(bx - 5, by, H - 6);
    g.strokeStyle = '#d9b45a';
    g.lineWidth = Math.max(1, 2 * rodL.s);
    g.beginPath(); g.moveTo(rodL.x, rodL.y); g.lineTo(rodR.x, rodR.y); g.stroke();
    const sway = Math.sin(time * 0.9 + x0 * 0.01) * 2;
    const mid = ax + 5 + (bx - ax - 10) * 0.48;
    const tl = P.ground(ax + 5, by, H - 6), tr = P.ground(mid, by, H - 6);
    const bl = P.ground(ax + 5, by, 4), br = P.ground(mid + sway, by, 4);
    const gr = g.createLinearGradient(tl.x, 0, tr.x, 0);
    gr.addColorStop(0, '#b8306e');
    gr.addColorStop(0.5, '#e0559a');
    gr.addColorStop(1, '#a02a60');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(tl.x, tl.y); g.lineTo(tr.x, tr.y);
    g.quadraticCurveTo(tr.x - 4 * tr.s, (tr.y + br.y) / 2, br.x, br.y);
    g.lineTo(bl.x, bl.y); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(80,10,40,0.35)';
    g.lineWidth = 1;
    for (let k = 1; k < 4; k++) { const u = k / 4; g.beginPath(); g.moveTo(tl.x + (tr.x - tl.x) * u, tl.y); g.lineTo(bl.x + (br.x - bl.x) * u, bl.y); g.stroke(); }
  }
  g.restore();
}
