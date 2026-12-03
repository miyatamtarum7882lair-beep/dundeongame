// File: src/ui/music3d.js
// 音楽室（2026-12-03）：夜の、子守歌の部屋。眠気を誘う、紫と月の光
//   床：くるみ色の矢筈張りの床。部屋の真ん中に、五線と音符を織りこんだ、すみれ色の丸い敷物。窓からの月の光の帯
//   囲い：濃い紫のビロードの壁紙に、金の五線の飾り。ところどころに、三日月の見える丸窓と、壁に掛けたヴァイオリン
//   グランドピアノ（立体）：奥の 2 マスにまたがる、黒い漆の大きなピアノ。ふたが開き、桃色と薄紫の音符が立ちのぼる
//   竪琴（立体）：奥のすみの、金の竪琴。弦がかすかに光る
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { DECO } from '../dungeon/generate.js';
import { hash, roomOfKindAt, cachedArt, box, shadowEllipse } from './room3dKit.js';

export const musicRoomAt = (exp, x, y) => roomOfKindAt(exp, 'music', x, y);

function heart(g, cx, cy, s, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.9);
  g.fill();
}
/** 音符（八分音符。s：大きさ） */
function note(g, x, y, s, col, double = false) {
  g.fillStyle = col;
  g.strokeStyle = col;
  g.lineWidth = Math.max(1, s * 0.18);
  g.beginPath(); g.ellipse(x, y, s * 0.5, s * 0.36, -0.4, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(x + s * 0.45, y); g.lineTo(x + s * 0.45, y - s * 1.7); g.stroke();
  if (double) {
    g.beginPath(); g.ellipse(x + s * 1.3, y - s * 0.25, s * 0.5, s * 0.36, -0.4, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(x + s * 1.75, y - s * 0.25); g.lineTo(x + s * 1.75, y - s * 1.95); g.stroke();
    g.lineWidth = Math.max(1, s * 0.35);
    g.beginPath(); g.moveTo(x + s * 0.45, y - s * 1.6); g.lineTo(x + s * 1.75, y - s * 1.85); g.stroke();
  } else {
    g.beginPath(); g.moveTo(x + s * 0.45, y - s * 1.7); g.quadraticCurveTo(x + s * 1.3, y - s * 1.3, x + s * 1.1, y - s * 0.6); g.stroke();
  }
}

function musicHeartGlow(g, cx, cy, R, time) {
  const tw = 0.5 + 0.5 * Math.sin(time * 1.2);
  heart(g, cx, cy + 2, R * 0.16 * (1.2 + tw * 0.25), `rgba(255,140,200,${0.18 * tw})`);
}
/** 床の動くところだけ（2026-12-04：床の絵は覚えておいて、これだけ毎フレーム）：敷物の真ん中のハートの瞬き */
export function musicFloorAnim(g, exp, map, x, y, T, time) {
  const r = musicRoomAt(exp, x, y);
  if (!r) return;
  const cx = (r.x + r.w / 2) * T;
  const cy = (r.y + r.h / 2 + 0.5) * T;
  const R = Math.min(r.w - 2, r.h - 3) * T * 0.48;
  if (!(R > T * 0.8)) return;
  const e = R * 0.16 * 1.45 * 1.4;
  const px = x * T;
  const py = y * T;
  if (px > cx + e || px + T < cx - e || py > cy + 2 + e || py + T < cy + 2 - e) return;
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  musicHeartGlow(g, cx, cy, R, time);
  g.restore();
}

// ---------------- 床（真上から）----------------
export function drawMusicFloor(g, exp, map, x, y, T, stairs, time) {
  const px = x * T;
  const py = y * T;
  const r = musicRoomAt(exp, x, y);
  // くるみ色の矢筈張り
  g.fillStyle = '#4a2c22';
  g.fillRect(px, py, T, T);
  const B = 12;
  for (let cy = 0; cy < T; cy += B) for (let cx = 0; cx < T; cx += B * 2) {
    const k = ((cy / B) + (x + y)) % 2;
    const off = k ? B : 0;
    g.fillStyle = hash(x * 8 + cx, y * 8 + cy) < 0.5 ? '#553326' : '#4e2e23';
    g.fillRect(px + cx + off, py + cy, B * 2 - 1, B - 1);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(px + cx + off + B - 1, py + cy, 1, B - 1);
  }
  if (r) {
    const cx = (r.x + r.w / 2) * T;
    const cy = (r.y + r.h / 2 + 0.5) * T;
    const R = Math.min(r.w - 2, r.h - 3) * T * 0.48;
    g.save();
    g.beginPath(); g.rect(px, py, T, T); g.clip();
    // 月の光の帯（左の上から、ななめに）
    g.fillStyle = 'rgba(170,180,255,0.07)';
    for (let k = 0; k < 2; k++) {
      const bx = (r.x + 1.5 + k * (r.w - 3)) * T;
      g.beginPath();
      g.moveTo(bx - T * 0.4, r.y * T); g.lineTo(bx + T * 0.4, r.y * T);
      g.lineTo(bx + T * 1.6, (r.y + r.h) * T); g.lineTo(bx + T * 0.4, (r.y + r.h) * T);
      g.closePath(); g.fill();
    }
    if (R > T * 0.8) {
      // すみれ色の丸い敷物：金の縁・五線の輪・真ん中のハート
      g.fillStyle = '#4a2a5e';
      g.beginPath(); g.ellipse(cx, cy, R, R * 0.82, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#d9b45a';
      g.lineWidth = 3;
      g.beginPath(); g.ellipse(cx, cy, R - 4, R * 0.82 - 4, 0, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(230,200,255,0.35)';
      g.lineWidth = 1;
      for (let s = 0; s < 5; s++) { const rr = R * 0.62 + s * 5; g.beginPath(); g.ellipse(cx, cy, rr, rr * 0.82, 0, 0, Math.PI * 2); g.stroke(); }
      // 輪に乗った音符
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const rr = R * 0.62 + 10;
        note(g, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.82 + 4, 5, k % 3 ? 'rgba(255,190,230,0.75)' : 'rgba(255,111,174,0.9)', k % 4 === 1);
      }
      g.fillStyle = 'rgba(80,40,110,0.9)';
      g.beginPath(); g.ellipse(cx, cy, R * 0.45, R * 0.37, 0, 0, Math.PI * 2); g.fill();
      heart(g, cx, cy + 2, R * 0.16, '#ff6fae');
      if (time >= 0) musicHeartGlow(g, cx, cy, R, time);   // time < 0：覚えておく絵（動くところは musicFloorAnim で、毎フレーム）
    }
    g.restore();
  }
  if (stairs) {
    const S = ['#b8a0c8', '#9a82ad', '#7c6690', '#5e4a72'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

// ---------------- 壁（紫のビロード・金の五線・丸窓・ヴァイオリン）----------------
function musicWallFace(T, WH, v) {
  return cachedArt(`music:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, WH);
    gr.addColorStop(0, '#2a1638');
    gr.addColorStop(1, '#3c2050');
    g.fillStyle = gr;
    g.fillRect(0, 0, T, WH);
    // ビロードの縦じま
    g.fillStyle = 'rgba(255,255,255,0.04)';
    for (let sx = 4; sx < T; sx += 12) g.fillRect(sx, 0, 5, WH);
    // 金の五線の飾り（帯）
    const sy = 28;
    g.strokeStyle = 'rgba(217,180,90,0.75)';
    g.lineWidth = 1;
    for (let s = 0; s < 5; s++) { g.beginPath(); g.moveTo(0, sy + s * 3.5 + 0.5); g.lineTo(T, sy + s * 3.5 + 0.5); g.stroke(); }
    note(g, 10 + v * 7, sy + 10, 4, '#d9b45a');
    note(g, T - 22, sy + 7, 4, '#d9b45a', true);
    const top = 56;
    const bot = WH - 34;
    if (v === 0) {
      // 丸窓：夜空と三日月
      const cx = T / 2;
      const cy = top + (bot - top) * 0.42;
      const R = Math.min(T * 0.34, (bot - top) * 0.36);
      g.fillStyle = '#d9b45a';
      g.beginPath(); g.arc(cx, cy, R + 3, 0, Math.PI * 2); g.fill();
      const sky = g.createLinearGradient(0, cy - R, 0, cy + R);
      sky.addColorStop(0, '#18123a');
      sky.addColorStop(1, '#3a2a6a');
      g.fillStyle = sky;
      g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff3c8';
      g.beginPath(); g.arc(cx + R * 0.25, cy - R * 0.2, R * 0.38, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#18123a';
      g.beginPath(); g.arc(cx + R * 0.4, cy - R * 0.3, R * 0.34, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#fff';
      for (let k = 0; k < 5; k++) g.fillRect(cx - R * 0.6 + hash(k, v) * R * 1.2, cy - R * 0.5 + hash(v, k) * R, 1.5, 1.5);
      g.strokeStyle = '#d9b45a';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.stroke();
    } else if (v === 1) {
      // 壁に掛けたヴァイオリン（桃色のリボン）
      const cx = T / 2;
      const cy = top + (bot - top) * 0.45;
      g.save();
      g.translate(cx, cy);
      g.rotate(-0.25);
      g.fillStyle = '#8a3c1c';
      g.beginPath(); g.ellipse(0, 10, 11, 13, 0, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(0, -8, 9, 10, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#b8582a';
      g.beginPath(); g.ellipse(-2, 8, 7, 9, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1a0e08';
      g.fillRect(-1.5, -30, 3, 34);
      g.fillRect(-3, -34, 6, 6);
      g.fillStyle = '#2a1408';
      g.fillRect(-5, 4, 2, 6); g.fillRect(3, 4, 2, 6);
      g.restore();
      g.fillStyle = '#ff6fae';
      g.beginPath(); g.moveTo(cx - 8, top + 4); g.lineTo(cx, top + 10); g.lineTo(cx + 8, top + 4); g.lineTo(cx, top + 14); g.closePath(); g.fill();
      g.strokeStyle = '#ff6fae';
      g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(cx, top + 12); g.lineTo(cx - 3, top + 24); g.moveTo(cx, top + 12); g.lineTo(cx + 4, top + 22); g.stroke();
    } else {
      // 金の枠の羽目板と、譜面の額
      g.strokeStyle = 'rgba(217,180,90,0.7)';
      g.lineWidth = 2;
      g.strokeRect(12, top, T - 24, bot - top);
      g.fillStyle = '#efe4cc';
      g.fillRect(20, top + 14, T - 40, (bot - top) * 0.45);
      g.strokeStyle = 'rgba(60,30,40,0.6)';
      g.lineWidth = 0.8;
      for (let row = 0; row < 3; row++) for (let s = 0; s < 5; s++) { const yy = top + 20 + row * 12 + s * 2; g.beginPath(); g.moveTo(22, yy); g.lineTo(T - 22, yy); g.stroke(); }
      heart(g, T / 2, top + (bot - top) * 0.75, 6, 'rgba(255,111,174,0.7)');
    }
    // 腰の羽目板
    g.fillStyle = '#26122e';
    g.fillRect(0, WH - 28, T, 28);
    g.fillStyle = '#d9b45a';
    g.fillRect(0, WH - 29, T, 2);
    g.fillStyle = 'rgba(217,180,90,0.35)';
    g.fillRect(6, WH - 22, T - 12, 1);
    g.fillRect(6, WH - 8, T - 12, 1);
  });
}
function musicCap(T) {
  return cachedArt(`music:cap:${T}`, T, T, (g) => {
    g.fillStyle = '#2e1a3a';
    g.fillRect(0, 0, T, T);
    g.fillStyle = '#d9b45a';
    g.fillRect(0, T - 4, T, 3);
    g.fillRect(0, 0, T, 2);
  });
}
export function musicWallArt(T, WH, x, y) {
  return { face: musicWallFace(T, WH, (x * 5 + y) % 3), cap: musicCap(T) };
}

// ---------------- 立ちのぼる音符（立体の中に浮かぶ）----------------
function risingNotes(g, P, cx, cy, h0, time, n, spread, seed) {
  for (let k = 0; k < n; k++) {
    const ph = (time * 0.22 + k / n + hash(seed, k)) % 1;
    const wob = Math.sin(time * 1.6 + k * 2.3) * spread * 0.25;
    const q = P.ground(cx + (hash(k, seed) - 0.5) * spread + wob, cy - ph * 10, h0 + ph * 90);
    const a = Math.sin(ph * Math.PI);
    if (a <= 0.02) continue;
    const col = k % 3 === 0 ? `rgba(255,111,174,${0.9 * a})` : k % 3 === 1 ? `rgba(220,190,255,${0.85 * a})` : `rgba(255,200,235,${0.85 * a})`;
    if (k % 4 === 3) heart(g, q.x, q.y, 4 * q.s, col);
    else note(g, q.x, q.y, 5.5 * q.s, col, k % 4 === 1);
  }
}

// ---------------- グランドピアノ（立体。2 マスにまたがる）----------------
//   span：2 なら、右のマスまで（右のマスは描かない）。鍵盤は手前（南）を向く。尾は奥（北）で、右へ丸くすぼまる
export function drawPianoPersp(g, P, x0, y0, T, time, span = 2, { alpha = 1, dim = false } = {}) {
  const W = T * span;
  const ax = x0 + 6;
  const bx = x0 + W - 6;
  const fy = y0 + T - 10;   // 鍵盤の手前の線
  const ny = y0 + 4;        // 本体の奥の線
  const H0 = 32;            // 本体の底
  const H1 = 60;            // 本体の上の縁
  const BK = '#3a2646', BK2 = '#1e1226', BK3 = '#2c1c36';   // 紫がかった漆（暗い部屋で沈まないように）
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g.filter = 'brightness(0.55)';
  shadowEllipse(g, P, x0 + W / 2, y0 + T / 2 + 6, W * 0.48, T * 0.32, 0.4);
  // 脚（3 本）とペダル
  for (const [lx, ly] of [[ax + 6, fy - 12], [bx - 14, fy - 12], [ax + W * 0.35, ny + 6]]) box(g, P, lx, ly, lx + 7, ly + 7, 0, H0, null, BK3, BK2);
  box(g, P, x0 + W / 2 - 8, fy - 20, x0 + W / 2 + 8, fy - 16, 2, 4, '#d9b45a', '#a8843a', '#8a6a2a');
  box(g, P, x0 + W / 2 - 3, fy - 20, x0 + W / 2 + 3, fy - 16, 4, H0, null, BK3, BK2);
  // 本体：奥へ向かって右が細くなる（3 つの段で、丸い尾をなぞる）
  const slices = [[fy - 24, fy, 1], [ny + (fy - ny) * 0.45, fy - 24, 0.82], [ny, ny + (fy - ny) * 0.45, 0.56]];
  for (let s = slices.length - 1; s >= 0; s--) {
    const [y1, y2, wk] = slices[s];
    box(g, P, ax, y1, ax + (bx - ax) * wk, y2, H0, H1, BK, BK3, BK2, BK2);
  }
  // 艶（上の縁の線）
  {
    const p0 = P.ground(ax, fy, H1);
    const p1 = P.ground(bx, fy, H1);
    g.strokeStyle = 'rgba(255,150,210,0.8)';
    g.lineWidth = Math.max(1, 1.6 * p0.s);
    g.beginPath(); g.moveTo(p0.x, p0.y); g.lineTo(p1.x, p1.y); g.stroke();
  }
  // 鍵盤：手前の、一段低い台に、白鍵と黒鍵
  {
    const ky0 = fy - 14;
    const ky1 = fy + 4;
    const KH = H0 + 12;
    box(g, P, ax + 2, ky0, bx - 2, ky1, H0 + 2, KH - 1, BK, BK3, BK2);
    const q = [P.ground(ax + 6, ky0 + 4, KH), P.ground(bx - 6, ky0 + 4, KH), P.ground(bx - 6, ky1 - 1, KH), P.ground(ax + 6, ky1 - 1, KH)];
    g.fillStyle = '#f6f0f2';
    g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill();
    const n = Math.round((bx - ax - 12) / 5);
    for (let k = 1; k < n; k++) {
      const kx = ax + 6 + ((bx - ax - 12) * k) / n;
      const a = P.ground(kx, ky0 + 4, KH);
      const b = P.ground(kx, ky1 - 1, KH);
      g.strokeStyle = 'rgba(80,60,70,0.4)';
      g.lineWidth = Math.max(0.5, 0.5 * a.s);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
      if ([1, 2, 4, 5, 6].includes(k % 7)) {
        const c = P.ground(kx - 1.4, ky0 + 4, KH + 0.5);
        const d = P.ground(kx + 1.4, ky0 + 11, KH + 0.5);
        g.fillStyle = '#16101a';
        g.fillRect(c.x, c.y, Math.max(1, d.x - c.x), Math.max(1, d.y - c.y));
      }
    }
    // 譜面台と、桃色の楽譜
    box(g, P, ax + (bx - ax) * 0.3, ky0 - 4, ax + (bx - ax) * 0.7, ky0 - 1, H1, H1 + 16, BK, BK3, BK2);
    const s0 = P.ground(ax + (bx - ax) * 0.36, ky0 - 1, H1 + 14);
    const s1 = P.ground(ax + (bx - ax) * 0.64, ky0 - 1, H1 + 2);
    g.fillStyle = '#fbe8f0';
    g.fillRect(s0.x, s0.y, s1.x - s0.x, s1.y - s0.y);
    g.strokeStyle = 'rgba(120,60,90,0.5)';
    g.lineWidth = 0.7;
    for (let s = 0; s < 4; s++) { const yy = s0.y + (s1.y - s0.y) * (0.2 + s * 0.2); g.beginPath(); g.moveTo(s0.x + 2, yy); g.lineTo(s1.x - 2, yy); g.stroke(); }
  }
  // 開いたふた：左の長い辺が蝶番。右へ上がって、突き上げ棒で支える
  {
    const L = (wy, wk, up) => P.ground(ax + (bx - ax) * wk, wy, H1 + up);
    const lid = [
      P.ground(ax, fy - 24, H1 + 1), P.ground(ax, ny, H1 + 1),
      L(ny, 0.56, 34), L(ny + (fy - ny) * 0.45, 0.82, 50), L(fy - 24, 1, 62),
    ];
    const stick0 = P.ground(ax + (bx - ax) * 0.8, fy - 30, H1);
    const stick1 = L(fy - 30, 0.8, 50);
    g.strokeStyle = '#2a2030';
    g.lineWidth = Math.max(1, 1.6 * stick0.s);
    g.beginPath(); g.moveTo(stick0.x, stick0.y); g.lineTo(stick1.x, stick1.y); g.stroke();
    g.fillStyle = '#1c1420';
    g.beginPath(); lid.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill();
    // ふたの裏の、金の縁と映りこみ
    g.strokeStyle = 'rgba(217,180,90,0.7)';
    g.lineWidth = Math.max(1, 1.2 * lid[0].s);
    g.stroke();
    const m = P.ground(ax + (bx - ax) * 0.45, ny + (fy - ny) * 0.5, H1 + 26);
    heart(g, m.x, m.y, 6 * m.s, 'rgba(255,111,174,0.75)');
  }
  // 立ちのぼる音符（子守歌）
  risingNotes(g, P, x0 + W / 2, y0 + T / 2, H1 + 10, time, 7, W * 0.7, 3);
  g.restore();
}

// ---------------- 竪琴（立体）----------------
export function drawHarpPersp(g, P, x0, y0, T, time, { alpha = 1, dim = false } = {}) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2 + 4;
  const H = 104;
  const G1 = '#e0bc62', G2 = '#a8843a', G3 = '#8a6a2a';
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g.filter = 'brightness(0.55)';
  shadowEllipse(g, P, cx, cy + 4, 18, 7, 0.35);
  // 台（足）
  box(g, P, cx - 14, cy - 8, cx + 14, cy + 8, 0, 6, G1, G2, G3);
  // 共鳴胴（右に傾いた太い柱）・前の柱（左の、まっすぐな柱）・首（上の弧）
  const pt = (u, h) => P.ground(cx + u, cy, h);
  const body0 = pt(8, 6), body1 = pt(-2, H - 14);
  const col0 = pt(-14, 6), col1 = pt(-14, H);
  const neck = [pt(-14, H), pt(-4, H - 6), pt(4, H - 22), pt(-2, H - 14)];
  // 弦（共鳴胴から首へ）
  const strings = 9;
  for (let k = 0; k < strings; k++) {
    const t = (k + 0.5) / strings;
    const s0 = P.ground(cx + 8 + (-2 - 8) * t, cy, 6 + (H - 14 - 6) * t);
    const tx = -12 + 14 * t;
    const nh = H - 2 - 12 * t;
    const s1 = P.ground(cx + tx, cy, nh);
    const glow = 0.35 + 0.35 * Math.max(0, Math.sin(time * 3 + k * 0.9));
    g.strokeStyle = k % 3 === 0 ? `rgba(255,140,200,${glow + 0.2})` : `rgba(255,240,220,${glow})`;
    g.lineWidth = Math.max(0.6, 0.7 * s0.s);
    g.beginPath(); g.moveTo(s0.x, s0.y); g.lineTo(s1.x, s1.y); g.stroke();
  }
  g.strokeStyle = G2;
  g.lineWidth = Math.max(2, 6 * body0.s);
  g.beginPath(); g.moveTo(body0.x, body0.y); g.lineTo(body1.x, body1.y); g.stroke();
  g.strokeStyle = G1;
  g.lineWidth = Math.max(1, 3.5 * col0.s);
  g.beginPath(); g.moveTo(col0.x, col0.y); g.lineTo(col1.x, col1.y); g.stroke();
  g.lineWidth = Math.max(1.5, 4 * col1.s);
  g.beginPath(); g.moveTo(neck[0].x, neck[0].y); g.bezierCurveTo(neck[1].x, neck[1].y, neck[2].x, neck[2].y, neck[3].x, neck[3].y); g.stroke();
  // 柱の上の、ハートの飾り
  heart(g, col1.x, col1.y - 4 * col1.s, 5 * col1.s, '#ff6fae');
  risingNotes(g, P, cx, cy, H * 0.5, time, 3, 20, 11);
  g.restore();
}
export const PIANO_GLOW_H = 90;   // ピアノの上の灯（明かりの地図）の高さ
