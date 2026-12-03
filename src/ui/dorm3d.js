// File: src/ui/dorm3d.js
// メイドの寮（2026-12-03）：女の子たちの寝起きする、甘い匂いの相部屋
//   床：あたたかい色の板の床に、桃色の編みこみの丸い敷物。脱ぎっぱなしのリボン・スリッパ・カチューシャ
//   着替えの床（DECO.DRESS。衣装棚の前）：ハートの縁の、桃色の丸い敷物に、メイドのカチューシャとエプロンの印
//   囲い：花柄の壁紙と、白い腰板。壁のフックに掛けたメイド服・カーテンの小窓・写真とメモを留めた板
//   二段ベッド（立体）：木の二段ベッドに、桃色のフリルの寝具と、ハートの枕。はしご。主人公が裏（北）にいると透ける
//   衣装棚（立体）：観音開きの扉が少し開いて、中にメイド服が並ぶ。扉の内側に鏡
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { DECO, TILE } from '../dungeon/generate.js';
import { hash, roomOfKindAt, cachedArt, box, shadowEllipse } from './room3dKit.js';

export const dormRoomAt = (exp, x, y) => roomOfKindAt(exp, 'dorm', x, y);

function heart(g, cx, cy, s, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.9);
  g.fill();
}
const poly = (g, pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill(); };

// ---------------- 床（真上から）----------------
export function drawDormFloor(g, exp, map, x, y, T, stairs, time) {
  const px = x * T;
  const py = y * T;
  const r = dormRoomAt(exp, x, y);
  // あたたかい色の板（縦の板。継ぎ目がずれる）
  for (let s = 0; s < T; s += 16) {
    const v = hash(x * 8 + s / 16, y);
    g.fillStyle = v < 0.33 ? '#8a5e40' : v < 0.66 ? '#82583c' : '#906444';
    g.fillRect(px + s, py, 15, T);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    g.fillRect(px + s + 15, py, 1, T);
    g.fillRect(px + s, py + ((x * 31 + s * 7 + y * 13) % T), 15, 1);
  }
  // 桃色の編みこみの丸い敷物（部屋の真ん中。マスごとに切り取る）
  if (r && r.w >= 6 && r.h >= 6) {
    const cx = (r.x + r.w / 2) * T;
    const cy = (r.y + r.h / 2) * T;
    const R = Math.min(r.w - 3, r.h - 3) * T * 0.42;
    g.save();
    g.beginPath(); g.rect(px, py, T, T); g.clip();
    for (let k = 0; k < 6; k++) {
      const rr = R * (1 - k * 0.15);
      g.fillStyle = k % 2 ? '#f2a6c4' : '#e07aa4';
      g.beginPath(); g.ellipse(cx, cy, rr, rr * 0.8, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.25)';
      g.lineWidth = 1;
      g.setLineDash([3, 3]);
      g.beginPath(); g.ellipse(cx, cy, rr - 3, rr * 0.8 - 3, 0, 0, Math.PI * 2); g.stroke();
      g.setLineDash([]);
    }
    heart(g, cx, cy + 2, R * 0.12, '#ffffff');
    g.restore();
  }
  // 脱ぎっぱなしの小物（リボン・スリッパ・カチューシャ）
  const h = hash(x, y, 3);
  if (h < 0.1 && map.decoAt?.(x, y) !== DECO.DRESS) {
    const cx = px + 14 + hash(x, y, 4) * (T - 28);
    const cy = py + 14 + hash(y, x, 4) * (T - 28);
    const kind = Math.floor(hash(x, y, 5) * 3);
    if (kind === 0) {
      g.fillStyle = '#ff5ea8';
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx - 8, cy - 5); g.lineTo(cx - 8, cy + 5); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + 8, cy - 5); g.lineTo(cx + 8, cy + 5); g.closePath(); g.fill();
      g.fillRect(cx - 2, cy - 2, 4, 4);
    } else if (kind === 1) {
      for (const dx of [-5, 5]) {
        g.fillStyle = '#ffd0e4';
        g.beginPath(); g.ellipse(cx + dx, cy, 4, 8, dx * 0.04, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#ffffff';
        g.beginPath(); g.arc(cx + dx, cy - 4, 3, 0, Math.PI * 2); g.fill();
      }
    } else {
      g.strokeStyle = '#1e1a2a';
      g.lineWidth = 2;
      g.beginPath(); g.arc(cx, cy + 6, 9, Math.PI * 1.1, Math.PI * 1.9); g.stroke();
      g.fillStyle = '#ffffff';
      for (let k = -2; k <= 2; k++) { g.beginPath(); g.arc(cx + k * 4, cy - 2 + Math.abs(k), 2.5, 0, Math.PI * 2); g.fill(); }
    }
  }
  // 着替えの床：ハートの縁の丸い敷物と、カチューシャとエプロンの印
  if (map.decoAt?.(x, y) === DECO.DRESS) {
    const cx = px + T / 2;
    const cy = py + T / 2;
    const p = 1 + 0.04 * Math.sin(time * 2);
    g.fillStyle = '#ffd6e8';
    g.beginPath(); g.ellipse(cx, cy, T * 0.44 * p, T * 0.4 * p, 0, 0, Math.PI * 2); g.fill();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2;
      heart(g, cx + Math.cos(a) * T * 0.4 * p, cy + Math.sin(a) * T * 0.36 * p, 3.5, '#ff6fae');
    }
    // エプロン（白）と、黒い服
    g.fillStyle = '#1e1a2a';
    g.beginPath(); g.moveTo(cx, cy - 12); g.lineTo(cx + 14, cy + 14); g.lineTo(cx - 14, cy + 14); g.closePath(); g.fill();
    g.fillStyle = '#ffffff';
    g.fillRect(cx - 6, cy - 4, 12, 16);
    g.beginPath(); g.arc(cx, cy + 12, 6, 0, Math.PI); g.fill();
    // カチューシャ
    g.fillStyle = '#ffffff';
    for (let k = -2; k <= 2; k++) { g.beginPath(); g.arc(cx + k * 4, cy - 17 + Math.abs(k) * 0.8, 2.6, 0, Math.PI * 2); g.fill(); }
  }
  if (stairs) {
    const S = ['#e8c8a8', '#ccaa8a', '#b08c6e', '#946e52'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

// ---------------- 壁（花柄・白い腰板・メイド服・小窓・写真の板）----------------
function dormWallFace(T, WH, v) {
  return cachedArt(`dorm:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    g.fillStyle = '#f6e2e6';
    g.fillRect(0, 0, T, WH);
    // 小花柄
    for (let yy = 10; yy < WH - 40; yy += 18) for (let xx = (yy / 18) % 2 ? 6 : 15; xx < T; xx += 18) {
      g.fillStyle = 'rgba(240,130,170,0.45)';
      for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2; g.beginPath(); g.arc(xx + Math.cos(a) * 2, yy + Math.sin(a) * 2, 1.6, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = 'rgba(255,220,120,0.7)';
      g.fillRect(xx - 0.7, yy - 0.7, 1.4, 1.4);
    }
    const top = 22;
    if (v === 0) {
      // フックに掛けたメイド服
      g.fillStyle = '#8a5e40';
      g.fillRect(8, top, T - 16, 3);
      const cx = T / 2;
      g.strokeStyle = '#8a8a90';
      g.lineWidth = 1.5;
      g.beginPath(); g.arc(cx, top + 8, 4, Math.PI, 0); g.stroke();
      g.beginPath(); g.moveTo(cx - 14, top + 14); g.lineTo(cx, top + 9); g.lineTo(cx + 14, top + 14); g.stroke();
      g.fillStyle = '#1e1a2a';
      g.beginPath(); g.moveTo(cx - 13, top + 14); g.lineTo(cx + 13, top + 14); g.lineTo(cx + 22, top + 62); g.lineTo(cx - 22, top + 62); g.closePath(); g.fill();
      g.fillStyle = '#ffffff';
      g.fillRect(cx - 9, top + 22, 18, 34);
      g.beginPath(); g.moveTo(cx - 9, top + 56); g.quadraticCurveTo(cx, top + 64, cx + 9, top + 56); g.fill();
      g.fillRect(cx - 5, top + 14, 10, 4);
      for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(cx - 20 + k * 8, top + 63, 3, 0, Math.PI); g.fill(); }
      heart(g, cx, top + 30, 3.5, '#ff6fae');
    } else if (v === 1) {
      // カーテンの小窓
      const wx = 14, wy = top + 4, ww = T - 28, wh = 46;
      g.fillStyle = '#ffffff';
      g.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
      const sky = g.createLinearGradient(0, wy, 0, wy + wh);
      sky.addColorStop(0, '#2a2a5a');
      sky.addColorStop(1, '#8a6aa8');
      g.fillStyle = sky;
      g.fillRect(wx, wy, ww, wh);
      g.fillStyle = '#fff6d0';
      g.beginPath(); g.arc(wx + ww * 0.7, wy + 12, 5, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      g.fillRect(wx + ww / 2 - 1, wy, 2, wh);
      g.fillStyle = '#ffb3d4';
      g.beginPath(); g.moveTo(wx - 4, wy - 4); g.lineTo(wx + 12, wy - 4); g.quadraticCurveTo(wx + 2, wy + wh * 0.5, wx + 6, wy + wh + 4); g.lineTo(wx - 4, wy + wh + 4); g.closePath(); g.fill();
      g.beginPath(); g.moveTo(wx + ww + 4, wy - 4); g.lineTo(wx + ww - 12, wy - 4); g.quadraticCurveTo(wx + ww - 2, wy + wh * 0.5, wx + ww - 6, wy + wh + 4); g.lineTo(wx + ww + 4, wy + wh + 4); g.closePath(); g.fill();
      g.fillStyle = '#ff8ac0';
      g.fillRect(wx - 5, wy - 7, ww + 10, 5);
    } else {
      // 写真とメモを留めた板（コルク）
      const bx = 12, by = top + 6, bw = T - 24, bh = 50;
      g.fillStyle = '#8a5e40';
      g.fillRect(bx - 3, by - 3, bw + 6, bh + 6);
      g.fillStyle = '#c8a070';
      g.fillRect(bx, by, bw, bh);
      for (const [dx, dy, w2, h2, col, rot] of [[4, 4, 18, 22, '#ffffff', -0.1], [bw - 24, 6, 18, 14, '#fff6a8', 0.12], [bw * 0.4, bh - 22, 20, 16, '#ffd0e4', -0.05]]) {
        g.save();
        g.translate(bx + dx + w2 / 2, by + dy + h2 / 2);
        g.rotate(rot);
        g.fillStyle = col;
        g.fillRect(-w2 / 2, -h2 / 2, w2, h2);
        if (col === '#ffffff') { g.fillStyle = '#e8a0c0'; g.fillRect(-w2 / 2 + 2, -h2 / 2 + 2, w2 - 4, h2 - 8); }
        else { g.fillStyle = 'rgba(80,60,60,0.5)'; for (let k = 0; k < 3; k++) g.fillRect(-w2 / 2 + 2, -h2 / 2 + 3 + k * 4, w2 - 5, 1); }
        g.fillStyle = '#ff5ea8';
        g.beginPath(); g.arc(0, -h2 / 2 + 1, 1.8, 0, Math.PI * 2); g.fill();
        g.restore();
      }
      heart(g, bx + bw * 0.75, by + bh - 12, 5, '#ff6fae');
    }
    // 白い腰板
    g.fillStyle = '#fbf6f2';
    g.fillRect(0, WH - 40, T, 40);
    g.fillStyle = 'rgba(180,150,150,0.35)';
    for (let xx = 0; xx < T; xx += 12) g.fillRect(xx, WH - 40, 1, 40);
    g.fillStyle = '#ff9ac8';
    g.fillRect(0, WH - 42, T, 2);
  });
}
function dormCap(T) {
  return cachedArt(`dorm:cap:${T}`, T, T, (g) => {
    g.fillStyle = '#d8b8c0';
    g.fillRect(0, 0, T, T);
    g.fillStyle = '#ff9ac8';
    g.fillRect(0, T - 4, T, 3);
  });
}
export function dormWallArt(T, WH, x, y) {
  return { face: dormWallFace(T, WH, (x + y * 2) % 3), cap: dormCap(T) };
}

// ---------------- 二段ベッド（立体）----------------
function bedding(g, P, ax, ay, bx, by, h, seed) {
  // マットと、桃色のフリルの掛け布団、ハートの枕（奥＝北が枕）
  box(g, P, ax, ay, bx, by, h, h + 6, '#ffffff', '#f0e8ec', '#e4dce0');
  box(g, P, ax - 1, ay + (by - ay) * 0.35, bx + 1, by + 1, h + 6, h + 9, seed % 2 ? '#ffb3d4' : '#f6c6e0', '#ff9ac8', '#f08ab8');
  // フリル（手前のすそ）
  const n = 6;
  g.fillStyle = '#ffffff';
  for (let k = 0; k < n; k++) {
    const q = P.ground(ax + ((bx - ax) * (k + 0.5)) / n, by + 1, h + 4);
    g.beginPath(); g.arc(q.x, q.y, 2.6 * q.s, 0, Math.PI); g.fill();
  }
  const pl = P.ground((ax + bx) / 2, ay + 6, h + 10);
  heart(g, pl.x, pl.y, 6 * pl.s, '#ff8ac0');
  heart(g, pl.x - 1.5 * pl.s, pl.y - 1.5 * pl.s, 2 * pl.s, 'rgba(255,255,255,0.6)');
}
export function drawBunkPersp(g, P, x0, y0, T, time, seed = 0, { alpha = 1, dim = false, fade = false } = {}) {
  const ax = x0 + 4;
  const bx = x0 + T - 4;
  const ay = y0 + 4;
  const by = y0 + T - 8;
  const W1 = '#a8744a', W2 = '#8a5a36', W3 = '#7a4e2e';
  const LOW = 18;
  const HIGH = 74;
  const TOP = 112;
  g.save();
  g.globalAlpha *= alpha * (fade ? 0.3 : 1);
  if (dim) g.filter = 'brightness(0.55)';
  poly(g, [P.ground(ax, ay, 0), P.ground(bx, ay, 0), P.ground(bx + 3, by + 5, 0), P.ground(ax - 3, by + 5, 0)], 'rgba(40,20,20,0.3)');
  // 奥の柱（2 本）
  for (const px of [ax, bx - 5]) box(g, P, px, ay, px + 5, ay + 5, 0, TOP, W1, W2, W3);
  // 下の段：板と寝具
  box(g, P, ax, ay, bx, by, LOW - 6, LOW, null, W2, W3);
  bedding(g, P, ax + 3, ay + 3, bx - 3, by - 2, LOW, seed);
  // 上の段：板と寝具、柵
  box(g, P, ax, ay, bx, by, HIGH - 6, HIGH, null, W2, W3);
  bedding(g, P, ax + 3, ay + 3, bx - 3, by - 2, HIGH, seed + 1);
  box(g, P, ax + 8, by - 3, bx - 18, by, HIGH + 10, HIGH + 14, W1, W2, W3);
  for (const u of [0.3, 0.5]) { const px = ax + (bx - ax) * u; box(g, P, px, by - 3, px + 2.5, by, HIGH, HIGH + 12, null, W2, W3); }
  // 手前の柱（2 本）
  for (const px of [ax, bx - 5]) box(g, P, px, by - 5, px + 5, by, 0, TOP - 10, W1, W2, W3);
  // はしご（右の手前）
  const lx0 = bx - 16;
  const lx1 = bx - 6;
  for (const lx of [lx0, lx1]) box(g, P, lx, by, lx + 2, by + 2, 0, HIGH + 12, null, W1, W3);
  for (let hh = 14; hh < HIGH; hh += 14) box(g, P, lx0, by, lx1 + 2, by + 2, hh, hh + 2, W1, W1, W3);
  // 柱の上の、ハートの飾り
  for (const px of [ax + 2.5, bx - 2.5]) {
    const q = P.ground(px, by - 2.5, TOP - 6);
    heart(g, q.x, q.y, 3.5 * q.s, '#ff6fae');
  }
  g.restore();
}

// ---------------- 衣装棚（立体）----------------
export function drawWardrobePersp(g, P, x0, y0, T, time, { alpha = 1, dim = false, fade = false } = {}) {
  const ax = x0 + 6;
  const bx = x0 + T - 6;
  const ay = y0 + 6;
  const by = y0 + T - 14;
  const H = 128;
  const W1 = '#f2e6dc', W2 = '#dccabe', W3 = '#c8b4a6';
  g.save();
  g.globalAlpha *= alpha * (fade ? 0.35 : 1);
  if (dim) g.filter = 'brightness(0.55)';
  poly(g, [P.ground(ax, by, 0), P.ground(bx, by, 0), P.ground(bx + 4, by + 6, 0), P.ground(ax - 4, by + 6, 0)], 'rgba(40,20,20,0.3)');
  // 本体（白い木）と、桃色の冠の飾り
  box(g, P, ax, ay, bx, by, 6, H, W1, W2, W3);
  box(g, P, ax + 2, ay + 2, ax + 6, ay + 6, 0, 6, null, W3, W3);
  box(g, P, bx - 6, ay + 2, bx - 2, ay + 6, 0, 6, null, W3, W3);
  box(g, P, ax - 3, ay - 2, bx + 3, by + 3, H, H + 6, '#ffb3d4', '#ff9ac8', '#f08ab8');
  const ct = P.ground((ax + bx) / 2, by + 3, H + 14);
  heart(g, ct.x, ct.y, 7 * ct.s, '#ff6fae');
  // 開いた中（右の扉が開いている）：暗い中に、メイド服が 3 着
  const mx = (ax + bx) / 2;
  const i0 = P.ground(mx + 1, by, H - 10);
  const i1 = P.ground(bx - 3, by, 14);
  g.fillStyle = '#2a1a1e';
  g.fillRect(i0.x, i0.y, i1.x - i0.x, i1.y - i0.y);
  const iw = i1.x - i0.x;
  for (let k = 0; k < 3; k++) {
    const dx = i0.x + iw * (0.2 + k * 0.3);
    const dy = i0.y + 6 * i0.s;
    const s = i0.s;
    g.fillStyle = '#1e1a2a';
    g.beginPath(); g.moveTo(dx - 4 * s, dy + 4 * s); g.lineTo(dx + 4 * s, dy + 4 * s); g.lineTo(dx + 8 * s, dy + 40 * s); g.lineTo(dx - 8 * s, dy + 40 * s); g.closePath(); g.fill();
    g.fillStyle = '#ffffff';
    g.fillRect(dx - 3 * s, dy + 10 * s, 6 * s, 26 * s);
    g.fillStyle = '#b8b8c0';
    g.fillRect(dx - 0.5 * s, dy, 1 * s, 4 * s);
  }
  // 左の扉（閉じている。鏡）と、開いた右の扉（手前へ斜めに）
  const l0 = P.ground(ax + 3, by + 0.5, H - 8);
  const l1 = P.ground(mx - 1, by + 0.5, 12);
  g.strokeStyle = '#c9a24a';
  g.lineWidth = Math.max(1, l0.s);
  g.strokeRect(l0.x, l0.y, l1.x - l0.x, l1.y - l0.y);
  const m0 = P.ground(ax + 8, by + 0.6, H - 22);
  const m1 = P.ground(mx - 6, by + 0.6, 40);
  const mg = g.createLinearGradient(m0.x, m0.y, m1.x, m1.y);
  mg.addColorStop(0, '#e8f0f8');
  mg.addColorStop(0.5, '#c8d4e4');
  mg.addColorStop(1, '#f6e6f0');
  g.fillStyle = mg;
  g.fillRect(m0.x, m0.y, m1.x - m0.x, m1.y - m0.y);
  g.fillStyle = 'rgba(255,255,255,0.6)';
  g.beginPath(); g.moveTo(m0.x + 3, m1.y - 6); g.lineTo(m0.x + (m1.x - m0.x) * 0.5, m0.y + 4); g.lineTo(m0.x + (m1.x - m0.x) * 0.7, m0.y + 4); g.lineTo(m0.x + 6, m1.y - 6); g.closePath(); g.fill();
  const dEdge = bx + 2;
  poly(g, [P.ground(bx - 1, by, H - 8), P.ground(dEdge + 8, by + 18, H - 8), P.ground(dEdge + 8, by + 18, 12), P.ground(bx - 1, by, 12)], W2);
  const kn = P.ground(dEdge + 4, by + 10, H * 0.5);
  g.fillStyle = '#c9a24a';
  g.beginPath(); g.arc(kn.x, kn.y, 1.8 * kn.s, 0, Math.PI * 2); g.fill();
  g.restore();
}
