// File: src/ui/punish3d.js
// お仕置き部屋（2026-12-03）：桃色のビロードと、金の鎖の部屋。罠（ハートの檻・引き寄せの鎖）は床に隠れている
//   床：黒に近い葡萄色の石畳に、部屋の真ん中の、桃色のビロードの丸い台（ハートの錠前の紋）。床の絵は、罠の場所とは関係しない（隠れたまま）
//   囲い：濃い紫のビロードの壁に、金の鋲。壁に掛けた鎖とファーの手枷・リボンの鞭・ハートの錠前の飾り
//   ハートの鳥籠（立体）：奥のすみの、金のハート形の大きな鳥籠。中に桃色のクッション。扉が少し開いている
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { hash, roomOfKindAt, cachedArt, box, shadowEllipse } from './room3dKit.js';

export const punishRoomAt = (exp, x, y) => roomOfKindAt(exp, 'punish', x, y);

function heart(g, cx, cy, s, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.9);
  g.fill();
}
/** ハートの錠前（鍵穴つき） */
function heartLock(g, cx, cy, s, col, dark) {
  g.strokeStyle = col;
  g.lineWidth = s * 0.22;
  g.beginPath(); g.arc(cx, cy - s * 0.55, s * 0.45, Math.PI, 0); g.stroke();
  heart(g, cx, cy + s * 0.2, s, col);
  g.fillStyle = dark;
  g.beginPath(); g.arc(cx, cy + s * 0.05, s * 0.16, 0, Math.PI * 2); g.fill();
  g.fillRect(cx - s * 0.06, cy + s * 0.05, s * 0.12, s * 0.35);
}

// ---------------- 床（真上から）----------------
export function drawPunishFloor(g, exp, map, x, y, T, stairs, time) {
  const px = x * T;
  const py = y * T;
  const r = punishRoomAt(exp, x, y);
  // 葡萄色の石畳（ひし形の目地）
  g.fillStyle = '#1e1020';
  g.fillRect(px, py, T, T);
  const v = hash(x, y, 2);
  g.fillStyle = v < 0.5 ? '#2a1628' : '#26132a';
  g.beginPath(); g.moveTo(px + T / 2, py + 2); g.lineTo(px + T - 2, py + T / 2); g.lineTo(px + T / 2, py + T - 2); g.lineTo(px + 2, py + T / 2); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,120,190,0.06)';
  g.beginPath(); g.moveTo(px + T / 2, py + 6); g.lineTo(px + T - 10, py + T / 2); g.lineTo(px + T / 2, py + T / 2); g.closePath(); g.fill();
  // 金の鋲（目地の交わり）
  g.fillStyle = 'rgba(217,180,90,0.6)';
  for (const [dx, dy] of [[0, 0], [T, 0], [0, T], [T, T]]) { g.beginPath(); g.arc(px + dx, py + dy, 2, 0, Math.PI * 2); g.fill(); }
  // 真ん中のビロードの丸い台（マスごとに切り取る）
  if (r && r.w >= 6 && r.h >= 6) {
    const cx = (r.x + r.w / 2) * T;
    const cy = (r.y + r.h / 2) * T;
    const R = Math.min(r.w - 3, r.h - 3) * T * 0.4;
    g.save();
    g.beginPath(); g.rect(px, py, T, T); g.clip();
    const vel = g.createRadialGradient(cx, cy - R * 0.2, 0, cx, cy, R);
    vel.addColorStop(0, '#c8407a');
    vel.addColorStop(1, '#7a1a48');
    g.fillStyle = vel;
    g.beginPath(); g.ellipse(cx, cy, R, R * 0.8, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#d9b45a';
    g.lineWidth = 3;
    g.beginPath(); g.ellipse(cx, cy, R - 3, R * 0.8 - 3, 0, 0, Math.PI * 2); g.stroke();
    // 縁のタフト（ボタン留め）
    g.fillStyle = 'rgba(255,220,240,0.55)';
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      g.beginPath(); g.arc(cx + Math.cos(a) * R * 0.78, cy + Math.sin(a) * R * 0.62, 2, 0, Math.PI * 2); g.fill();
    }
    heartLock(g, cx, cy, R * 0.22, '#ffd36b', '#5a1030');
    g.restore();
  }
  // ところどころに落ちた、桃色の羽根
  if (hash(x, y, 6) < 0.1) {
    const fx = px + 12 + hash(x, y, 7) * (T - 24);
    const fy = py + 12 + hash(y, x, 7) * (T - 24);
    g.save();
    g.translate(fx, fy);
    g.rotate(hash(x, y, 8) * 6);
    g.fillStyle = 'rgba(255,170,210,0.8)';
    g.beginPath(); g.ellipse(0, 0, 10, 3.5, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.7)';
    g.lineWidth = 1;
    g.beginPath(); g.moveTo(-11, 0); g.lineTo(10, 0); g.stroke();
    g.restore();
  }
  if (stairs) {
    const S = ['#c87aa0', '#a8608a', '#884a70', '#683656'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

// ---------------- 壁（ビロード・金の鋲・鎖の手枷・リボンの鞭・錠前）----------------
function punishWallFace(T, WH, v) {
  return cachedArt(`punish:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, WH);
    gr.addColorStop(0, '#2a0e2a');
    gr.addColorStop(1, '#3e1438');
    g.fillStyle = gr;
    g.fillRect(0, 0, T, WH);
    // ボタン留めのビロード（ひし形のくぼみと、金の鋲）
    for (let yy = 14, row = 0; yy < WH - 30; yy += 20, row++) for (let xx = row % 2 ? T / 4 : 0; xx <= T; xx += T / 2) {
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.beginPath(); g.moveTo(xx, yy - 9); g.lineTo(xx + 12, yy); g.lineTo(xx, yy + 9); g.lineTo(xx - 12, yy); g.closePath(); g.fill();
      g.fillStyle = 'rgba(217,180,90,0.75)';
      g.beginPath(); g.arc(xx, yy, 1.6, 0, Math.PI * 2); g.fill();
    }
    const top = 26;
    const chain = (x0, y0, x1, y1) => {
      const n = Math.max(3, Math.round(Math.hypot(x1 - x0, y1 - y0) / 5));
      g.strokeStyle = '#d9b45a';
      g.lineWidth = 1.5;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n;
        const cx = x0 + (x1 - x0) * t;
        const cy = y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * 8;
        g.beginPath(); g.ellipse(cx, cy, k % 2 ? 1.5 : 3, k % 2 ? 3 : 1.5, 0, 0, Math.PI * 2); g.stroke();
      }
    };
    if (v === 0) {
      // 垂れた鎖と、ファーの手枷（桃色）
      g.fillStyle = '#d9b45a';
      for (const hx of [T * 0.25, T * 0.75]) { g.beginPath(); g.arc(hx, top, 3, 0, Math.PI * 2); g.fill(); }
      chain(T * 0.25, top, T * 0.75, top);
      for (const hx of [T * 0.25, T * 0.75]) {
        chain(hx, top + 2, hx, top + 34);
        g.fillStyle = '#ffb3d4';
        g.beginPath(); g.ellipse(hx, top + 42, 8, 6, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#3e1438';
        g.beginPath(); g.ellipse(hx, top + 42, 4, 3, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(255,255,255,0.5)';
        for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; g.beginPath(); g.arc(hx + Math.cos(a) * 7, top + 42 + Math.sin(a) * 5, 1.4, 0, Math.PI * 2); g.fill(); }
      }
    } else if (v === 1) {
      // リボンを巻いた鞭（交差して掛けてある）と、桃色の房
      for (const [sx, ex] of [[T * 0.2, T * 0.8], [T * 0.8, T * 0.2]]) {
        g.strokeStyle = '#1a0a14';
        g.lineWidth = 3;
        g.beginPath(); g.moveTo(sx, top); g.lineTo(ex, top + 56); g.stroke();
        g.strokeStyle = '#ff8ac0';
        g.lineWidth = 1.5;
        for (let k = 0; k < 4; k++) { const t = 0.1 + k * 0.08; g.beginPath(); g.moveTo(sx + (ex - sx) * t - 3, top + 56 * t - 2); g.lineTo(sx + (ex - sx) * t + 3, top + 56 * t + 3); g.stroke(); }
        g.fillStyle = '#ff6fae';
        g.beginPath(); g.moveTo(ex, top + 56); g.lineTo(ex - 6, top + 66); g.lineTo(ex + 6, top + 66); g.closePath(); g.fill();
      }
      heart(g, T / 2, top + 26, 5, '#ff6fae');
    } else {
      // 金のハートの錠前の飾り
      heartLock(g, T / 2, top + 26, 16, '#d9b45a', '#2a0e2a');
      heart(g, T / 2, top + 30, 4, '#ff6fae');
    }
    // 腰：黒いビロードと、桃色の縁
    g.fillStyle = '#1a0818';
    g.fillRect(0, WH - 30, T, 30);
    g.fillStyle = '#ff6fae';
    g.fillRect(0, WH - 31, T, 2);
    g.fillStyle = 'rgba(217,180,90,0.7)';
    for (let xx = 8; xx < T; xx += 16) { g.beginPath(); g.arc(xx, WH - 15, 1.8, 0, Math.PI * 2); g.fill(); }
  });
}
function punishCap(T) {
  return cachedArt(`punish:cap:${T}`, T, T, (g) => {
    g.fillStyle = '#2a0e26';
    g.fillRect(0, 0, T, T);
    g.fillStyle = '#ff6fae';
    g.fillRect(0, T - 4, T, 3);
  });
}
export function punishWallArt(T, WH, x, y) {
  return { face: punishWallFace(T, WH, (x + y * 2) % 3), cap: punishCap(T) };
}

// ---------------- ハートの鳥籠（立体）----------------
export function drawHeartCagePersp(g, P, x0, y0, T, time, { alpha = 1, dim = false } = {}) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2;
  const G1 = '#e0bc62', G2 = '#a8843a', G3 = '#8a6a2a';
  const H0 = 10;
  const H = 118;
  const Rw = T * 0.4;
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g.filter = 'brightness(0.55)';
  shadowEllipse(g, P, cx, cy + 4, Rw + 6, Rw * 0.4, 0.4);
  // 台座と、桃色のクッション
  box(g, P, cx - Rw, cy - Rw * 0.6, cx + Rw, cy + Rw * 0.6, 0, H0, G1, G2, G3);
  box(g, P, cx - Rw * 0.7, cy - Rw * 0.4, cx + Rw * 0.7, cy + Rw * 0.4, H0, H0 + 10, '#ff9ac8', '#e07aa8', '#c86a98');
  // ハートの輪郭（上から見たハートではなく、立てたハートの、前と奥の 2 枚の枠）
  const outline = (yy, col, lw) => {
    const pts = [];
    for (let k = 0; k <= 40; k++) {
      const t = (k / 40) * Math.PI * 2;
      const hx = 16 * Math.sin(t) ** 3;
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      // 幅 ±16 → ±Rw、高さ -17..12 → H0..H
      const u = (hx / 16) * Rw;
      const h = H0 + ((hy + 17) / 29) * (H - H0);
      pts.push(P.ground(cx + u, yy, h));
    }
    g.strokeStyle = col;
    g.lineWidth = Math.max(1.5, lw * pts[0].s);
    g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
    return pts;
  };
  const back = outline(cy - Rw * 0.45, G3, 3);
  // 縦の格子（奥）
  const bars = (yy, col) => {
    for (let k = 1; k < 8; k++) {
      const u = -Rw + (2 * Rw * k) / 8;
      // そのuでのハートの上の高さ（おおよそ）：真ん中はくぼむ
      const top = H - Math.abs(Math.abs(u) - Rw * 0.5) * 0.55 - (Math.abs(u) < Rw * 0.15 ? 12 : 0);
      const a = P.ground(cx + u, yy, H0 + 2);
      const b = P.ground(cx + u, yy, Math.max(H0 + 10, top - (Math.abs(u) > Rw * 0.8 ? 30 : 4)));
      g.strokeStyle = col;
      g.lineWidth = Math.max(1, 1.4 * a.s);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    }
  };
  bars(cy - Rw * 0.45, G3);
  // 中で、ふわふわ浮かぶハート
  const fl = P.ground(cx, cy, H0 + 40 + Math.sin(time * 1.5) * 6);
  heart(g, fl.x, fl.y, 8 * fl.s, 'rgba(255,111,174,0.85)');
  // 手前の枠と格子
  bars(cy + Rw * 0.45, G1);
  const front = outline(cy + Rw * 0.45, G1, 3.5);
  // 前と奥の枠をつなぐ横木（いくつか）
  for (const k of [0, 10, 20, 30]) {
    g.strokeStyle = G2;
    g.lineWidth = Math.max(1, 2 * front[k].s);
    g.beginPath(); g.moveTo(back[k].x, back[k].y); g.lineTo(front[k].x, front[k].y); g.stroke();
  }
  // てっぺんの吊り環と、錠前
  const tp = P.ground(cx, cy, H + 4);
  g.strokeStyle = G1;
  g.lineWidth = Math.max(1.5, 2.5 * tp.s);
  g.beginPath(); g.arc(tp.x, tp.y - 6 * tp.s, 6 * tp.s, 0, Math.PI * 2); g.stroke();
  const lk = P.ground(cx + Rw * 0.3, cy + Rw * 0.45, H0 + 46);
  heartLock(g, lk.x, lk.y, 6 * lk.s, '#ffd36b', '#5a1030');
  g.restore();
}
