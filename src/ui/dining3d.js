// File: src/ui/dining3d.js
// 大食堂（2026-12-03）：甘いものの並ぶ、長い晩餐の卓
//   床：象牙と薔薇色の大理石の市松。テーブルの下とまわりに、深紅の絨毯と金の縁
//   囲い：深いワイン色の、ダマスク模様の壁紙と、こげ茶の腰板。ところどころに、お菓子の静物画と、お皿を並べた飾り棚
//   長いテーブル（立体）：白いクロスに、桃色のレースの縁と、真ん中の桃色のランナー。お皿のケーキ・苺・燭台（灯り）・薔薇の花瓶
//   椅子（立体）：テーブルを向いた、背の高い椅子。背もたれに、ハートの透かし
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { DECO, TILE } from '../dungeon/generate.js';
import { hash, roomOfKindAt, cachedArt, box, shadowEllipse } from './room3dKit.js';

export const diningRoomAt = (exp, x, y) => roomOfKindAt(exp, 'dining', x, y);

function heart(g, cx, cy, s, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.9);
  g.fill();
}
const poly = (g, pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.closePath(); g.fill(); };

const isTable = (map, x, y) => map.decoAt?.(x, y) === DECO.TABLE && map.tileAt(x, y) === TILE.WALL;
/** テーブルの燭台のマス（明かりの地図でも使う）：テーブルの列の、3 つおき（端から 1 つ目から） */
export function diningCandleAt(map, x, y) {
  if (!isTable(map, x, y)) return false;
  let n = 0;
  while (isTable(map, x - n - 1, y)) n++;
  return n % 3 === 1;
}
export const DINING_TABLE_H = 40;

// ---------------- 床（真上から）----------------
export function drawDiningFloor(g, exp, map, x, y, T, stairs, time) {
  const px = x * T;
  const py = y * T;
  const r = diningRoomAt(exp, x, y);
  // 大理石の市松
  const even = (x + y) % 2 === 0;
  g.fillStyle = even ? '#efe3dc' : '#c98a9a';
  g.fillRect(px, py, T, T);
  g.strokeStyle = even ? 'rgba(170,130,140,0.35)' : 'rgba(255,230,235,0.3)';
  g.lineWidth = 1;
  for (let k = 0; k < 2; k++) {
    const a = hash(x, y, k);
    g.beginPath();
    g.moveTo(px + a * T, py);
    g.bezierCurveTo(px + T * 0.3, py + T * 0.4, px + T * (1 - a), py + T * 0.6, px + T * hash(y, x, k), py + T);
    g.stroke();
  }
  g.fillStyle = 'rgba(0,0,0,0.12)';
  g.fillRect(px, py + T - 1, T, 1);
  g.fillRect(px + T - 1, py, 1, T);
  // 絨毯：テーブルの列と、上下の椅子の列（1 マスの余白をつけて）
  if (r) {
    const c = { x: r.x + Math.floor(r.w / 2), y: r.y + Math.floor(r.h / 2) };
    const x0 = r.x + 1, x1 = r.x + r.w - 2, y0 = c.y - 1, y1 = c.y + 1;
    if (r.w >= 7 && r.h >= 5 && x >= x0 && x <= x1 && y >= y0 && y <= y1) {
      g.fillStyle = '#7a1a34';
      g.fillRect(px, py, T, T);
      g.fillStyle = 'rgba(0,0,0,0.12)';
      for (let s = 0; s < T; s += 6) g.fillRect(px, py + s, T, 1);
      // 金の縁と、内側の唐草の点
      g.fillStyle = '#d9b45a';
      if (y === y0) g.fillRect(px, py + 3, T, 3);
      if (y === y1) g.fillRect(px, py + T - 6, T, 3);
      if (x === x0) g.fillRect(px + 3, py, 3, T);
      if (x === x1) g.fillRect(px + T - 6, py, 3, T);
      g.fillStyle = 'rgba(255,140,190,0.45)';
      if (y === y0) for (let s = 6; s < T; s += 12) heart(g, px + s, py + 11, 2.5, 'rgba(255,140,190,0.55)');
      if (y === y1) for (let s = 6; s < T; s += 12) heart(g, px + s, py + T - 11, 2.5, 'rgba(255,140,190,0.55)');
    }
  }
  // こぼれた砂糖菓子（ところどころ）
  if (hash(x, y, 9) < 0.12) {
    const cx = px + 10 + hash(x, y, 3) * (T - 20);
    const cy = py + 10 + hash(y, x, 3) * (T - 20);
    heart(g, cx, cy, 3, '#ff8ac0');
    g.fillStyle = '#fff';
    g.fillRect(cx + 5, cy + 2, 2, 2);
  }
  if (stairs) {
    const S = ['#e6c8d0', '#cfa8b4', '#b48896', '#946878'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

// ---------------- 壁（ワイン色のダマスク・静物画・飾り棚）----------------
function damask(g, T, WH) {
  g.fillStyle = '#4a1022';
  g.fillRect(0, 0, T, WH);
  g.fillStyle = 'rgba(255,170,200,0.08)';
  for (let yy = 8; yy < WH; yy += 26) for (let xx = (yy / 26) % 2 ? 0 : T / 2; xx <= T; xx += T) {
    g.beginPath(); g.ellipse(xx, yy, 7, 10, 0, 0, Math.PI * 2); g.fill();
    heart(g, xx, yy + 1, 3, 'rgba(255,170,200,0.12)');
  }
}
function diningWallFace(T, WH, v) {
  return cachedArt(`dining:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    damask(g, T, WH);
    // 天井の縁の、金の繰り形
    g.fillStyle = '#6a1a30';
    g.fillRect(0, 0, T, 10);
    g.fillStyle = '#d9b45a';
    g.fillRect(0, 9, T, 2);
    const top = 40;
    const bot = WH - 48;
    if (v === 0) {
      // お菓子の静物画（金の額）
      const fx = 10, fy = top, fw = T - 20, fh = Math.min(bot - top, fw * 1.1);
      g.fillStyle = '#c9a24a';
      g.fillRect(fx - 3, fy - 3, fw + 6, fh + 6);
      g.fillStyle = '#2a1a14';
      g.fillRect(fx, fy, fw, fh);
      const bx = fx + fw / 2;
      const by = fy + fh * 0.7;
      // 高坏とケーキ
      g.fillStyle = '#e8d8c0';
      g.fillRect(bx - 16, by, 32, 3);
      g.fillRect(bx - 2, by + 3, 4, 8);
      g.fillStyle = '#ffe6ee';
      g.fillRect(bx - 12, by - 14, 24, 14);
      g.fillStyle = '#ff8ac0';
      g.fillRect(bx - 12, by - 8, 24, 3);
      g.fillStyle = '#fff6f8';
      for (let k = 0; k < 5; k++) g.beginPath(), g.arc(bx - 10 + k * 5, by - 14, 2.5, 0, Math.PI * 2), g.fill();
      g.fillStyle = '#e0203a';
      g.beginPath(); g.arc(bx, by - 18, 3, 0, Math.PI * 2); g.fill();
      // 苺
      for (const [sx, sy] of [[-20, 4], [18, 6]]) { g.fillStyle = '#e0203a'; g.beginPath(); g.arc(bx + sx, by + sy, 3.5, 0, Math.PI * 2); g.fill(); g.fillStyle = '#3a8a3a'; g.fillRect(bx + sx - 2, by + sy - 5, 4, 2); }
    } else if (v === 1) {
      // 飾り棚：棚板に、立てたお皿と、ティーカップ
      g.fillStyle = '#3a1c12';
      g.fillRect(8, top - 6, T - 16, bot - top + 12);
      for (let s = 0; s < 3; s++) {
        const sy = top + 6 + s * ((bot - top) / 3);
        g.fillStyle = '#5a3020';
        g.fillRect(8, sy + 22, T - 16, 4);
        if (s % 2 === 0) {
          for (const px2 of [T / 2 - 14, T / 2 + 14]) {
            g.fillStyle = '#f6f0f2';
            g.beginPath(); g.arc(px2, sy + 12, 10, 0, Math.PI * 2); g.fill();
            g.strokeStyle = '#ff8ac0';
            g.lineWidth = 1.5;
            g.beginPath(); g.arc(px2, sy + 12, 7, 0, Math.PI * 2); g.stroke();
            heart(g, px2, sy + 12, 2.5, '#ff6fae');
          }
        } else {
          for (const px2 of [T / 2 - 16, T / 2, T / 2 + 16]) {
            g.fillStyle = '#f6f0f2';
            g.fillRect(px2 - 5, sy + 12, 10, 9);
            g.fillStyle = '#ff8ac0';
            g.fillRect(px2 - 5, sy + 14, 10, 1.5);
            g.strokeStyle = '#f6f0f2';
            g.lineWidth = 1.5;
            g.beginPath(); g.arc(px2 + 6, sy + 16, 2.5, -1.4, 1.4); g.stroke();
          }
        }
      }
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 1.5;
      g.strokeRect(8, top - 6, T - 16, bot - top + 12);
    } else {
      // 壁の燭台の下の、金の唐草の羽目
      g.strokeStyle = 'rgba(217,180,90,0.6)';
      g.lineWidth = 2;
      g.strokeRect(14, top + 6, T - 28, bot - top - 6);
      heart(g, T / 2, top + (bot - top) * 0.5, 7, 'rgba(255,111,174,0.5)');
    }
    // こげ茶の腰板
    g.fillStyle = '#3a1c12';
    g.fillRect(0, WH - 40, T, 40);
    g.fillStyle = '#5a3020';
    g.fillRect(6, WH - 34, T - 12, 26);
    g.fillStyle = '#d9b45a';
    g.fillRect(0, WH - 41, T, 2);
    g.fillStyle = 'rgba(0,0,0,0.25)';
    g.fillRect(6, WH - 9, T - 12, 1);
  });
}
function diningCap(T) {
  return cachedArt(`dining:cap:${T}`, T, T, (g) => {
    g.fillStyle = '#3a0e1c';
    g.fillRect(0, 0, T, T);
    g.fillStyle = '#d9b45a';
    g.fillRect(0, T - 4, T, 3);
    g.fillRect(0, 0, T, 2);
  });
}
export function diningWallArt(T, WH, x, y) {
  return { face: diningWallFace(T, WH, (x * 7 + y * 3) % 3), cap: diningCap(T) };
}

// ---------------- 長いテーブル（立体。マスごと。となりのマスとつながる）----------------
export function drawDiningTablePersp(g, map, x, y, T, P, cam, time, { alpha = 1, dim = false } = {}) {
  const x0 = x * T - cam.x;
  const y0 = y * T - cam.y;
  const wE = isTable(map, x - 1, y);
  const eE = isTable(map, x + 1, y);
  const ax = x0 + (wE ? 0 : 6);
  const bx = x0 + T - (eE ? 0 : 6);
  const ay = y0 + 8;
  const by = y0 + T - 8;
  const H = DINING_TABLE_H;
  const DROP = 16;   // クロスの垂れ
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g.filter = 'brightness(0.55)';
  // 影
  {
    const q = [P.ground(ax, ay, 0), P.ground(bx, ay, 0), P.ground(bx + 4, by + 6, 0), P.ground(ax - 4, by + 6, 0)];
    poly(g, q, 'rgba(40,10,20,0.3)');
  }
  // 脚（端だけ。クロスの下からのぞく）
  if (!wE) box(g, P, ax + 4, by - 10, ax + 10, by - 4, 0, H - DROP, null, '#4a2414', '#3a1c10');
  if (!eE) box(g, P, bx - 10, by - 10, bx - 4, by - 4, 0, H - DROP, null, '#4a2414', '#3a1c10');
  // クロス：天板と、垂れ（手前・端）
  box(g, P, ax, ay, bx, by, H - DROP, H, '#fbf4f6', '#efe2e8', wE ? null : '#e2d0d8', eE ? null : '#d6c2cc');
  // レースの縁（手前の垂れの下の、桃色の波）
  {
    const n = Math.max(2, Math.round((bx - ax) / 10));
    g.fillStyle = '#ffb3d4';
    for (let k = 0; k < n; k++) {
      const u0 = ax + ((bx - ax) * k) / n;
      const u1 = ax + ((bx - ax) * (k + 1)) / n;
      const a = P.ground(u0, by, H - DROP + 3);
      const b = P.ground(u1, by, H - DROP + 3);
      const m = P.ground((u0 + u1) / 2, by, H - DROP - 2);
      g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(m.x, m.y + 4 * m.s, b.x, b.y); g.lineTo(b.x, b.y - 3 * b.s); g.lineTo(a.x, a.y - 3 * a.s); g.closePath(); g.fill();
    }
    const a = P.ground(ax, by, H - DROP + 3);
    const b = P.ground(bx, by, H - DROP + 3);
    g.strokeStyle = '#ff6fae';
    g.lineWidth = Math.max(1, a.s);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  // 真ん中の桃色のランナー
  {
    const my = (ay + by) / 2;
    poly(g, [P.ground(ax + (wE ? 0 : 4), my - 7, H + 0.2), P.ground(bx - (eE ? 0 : 4), my - 7, H + 0.2), P.ground(bx - (eE ? 0 : 4), my + 7, H + 0.2), P.ground(ax + (wE ? 0 : 4), my + 7, H + 0.2)], '#f07aae');
    const a = P.ground(ax, my - 6, H + 0.3);
    const b = P.ground(bx, my - 6, H + 0.3);
    g.strokeStyle = '#ffd36b';
    g.lineWidth = Math.max(0.6, 0.8 * a.s);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  // 上に乗るもの：奥と手前の席のお皿・真ん中の燭台か、ケーキか、薔薇
  const cx = x0 + T / 2;
  const plate = (py, food) => {
    const q = P.ground(cx, py, H + 0.5);
    g.fillStyle = 'rgba(0,0,0,0.12)';
    g.beginPath(); g.ellipse(q.x + 1, q.y + 1.5 * q.s, 11 * q.s, 5 * q.s, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(q.x, q.y, 11 * q.s, 5 * q.s, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffb3d4';
    g.lineWidth = Math.max(0.6, q.s);
    g.beginPath(); g.ellipse(q.x, q.y, 8 * q.s, 3.6 * q.s, 0, 0, Math.PI * 2); g.stroke();
    if (food === 0) {
      // 苺のショートケーキ（ひと切れ）
      box(g, P, cx - 5, py - 3, cx + 5, py + 3, H + 0.6, H + 8, '#fff6f8', '#ffe6ee', '#f6d6e0');
      const f = P.ground(cx, py - 0.5, H + 8);
      g.fillStyle = '#ff8ac0';
      g.fillRect(f.x - 5 * f.s, f.y + 3 * f.s, 10 * f.s, 1.5 * f.s);
      g.fillStyle = '#e0203a';
      g.beginPath(); g.arc(f.x, f.y - 1.5 * f.s, 2.4 * f.s, 0, Math.PI * 2); g.fill();
    } else if (food === 1) {
      // 桃色のマカロン
      for (const [dx, col] of [[-3.5, '#ff8ac0'], [3.5, '#d8b0ff']]) {
        const f = P.ground(cx + dx, py, H + 3);
        g.fillStyle = col;
        g.beginPath(); g.ellipse(f.x, f.y, 3.2 * f.s, 2.4 * f.s, 0, 0, Math.PI * 2); g.fill();
        g.fillStyle = '#fff';
        g.fillRect(f.x - 3 * f.s, f.y - 0.3 * f.s, 6 * f.s, 0.8 * f.s);
      }
    } else {
      // ハートのチョコ
      const f = P.ground(cx, py, H + 2);
      heart(g, f.x, f.y, 4 * f.s, '#7a2a20');
      heart(g, f.x - 0.8 * f.s, f.y - 0.8 * f.s, 1.5 * f.s, 'rgba(255,220,200,0.6)');
    }
    // フォークとナイフ
    for (const dx of [-14, 14]) {
      const a = P.ground(cx + dx, py - 4, H + 0.4);
      const b = P.ground(cx + dx, py + 4, H + 0.4);
      g.strokeStyle = '#c8c0c8';
      g.lineWidth = Math.max(0.6, 0.9 * a.s);
      g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
    }
  };
  const food = Math.floor(hash(x, y, 5) * 3);
  plate(ay + 7, food);
  // 真ん中
  const my = (ay + by) / 2;
  if (diningCandleAt(map, x, y)) {
    // 銀の三本の燭台
    const S1 = '#e8e0ea', S2 = '#b8aec0', S3 = '#9890a0';
    box(g, P, cx - 6, my - 4, cx + 6, my + 4, H, H + 3, S1, S2, S3);
    box(g, P, cx - 1.5, my - 1.5, cx + 1.5, my + 1.5, H + 3, H + 26, null, S1, S3);
    for (const dx of [-11, 0, 11]) {
      const hb = H + (dx ? 24 : 28);
      if (dx) {
        const a = P.ground(cx, my, H + 20);
        const b = P.ground(cx + dx, my, hb);
        g.strokeStyle = S1;
        g.lineWidth = Math.max(1, 1.6 * a.s);
        g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(P.ground(cx + dx, my, H + 18).x, P.ground(cx + dx, my, H + 18).y, b.x, b.y); g.stroke();
      }
      box(g, P, cx + dx - 1.5, my - 1.5, cx + dx + 1.5, my + 1.5, hb, hb + 12, null, '#fff4f8', '#ecd8e0');
      const f = P.ground(cx + dx, my, hb + 15);
      const fl = 1 + 0.15 * Math.sin(time * 9 + dx + x);
      g.save();
      g.globalCompositeOperation = 'lighter';
      const gl = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, 12 * f.s);
      gl.addColorStop(0, 'rgba(255,214,150,0.7)');
      gl.addColorStop(1, 'rgba(255,160,120,0)');
      g.fillStyle = gl;
      g.fillRect(f.x - 12 * f.s, f.y - 12 * f.s, 24 * f.s, 24 * f.s);
      g.restore();
      g.fillStyle = '#ffe9a8';
      g.beginPath(); g.ellipse(f.x, f.y, 1.5 * f.s, 3.4 * f.s * fl, 0, 0, Math.PI * 2); g.fill();
    }
  } else if (hash(x, y, 7) < 0.5) {
    // 三段のケーキスタンド
    for (const [h, rr] of [[H + 4, 10], [H + 14, 7.5], [H + 23, 5]]) {
      const q = P.ground(cx, my, h);
      g.fillStyle = '#fbf4f6';
      g.beginPath(); g.ellipse(q.x, q.y, rr * q.s, rr * 0.42 * q.s, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#d9b45a';
      g.lineWidth = Math.max(0.6, 0.8 * q.s);
      g.stroke();
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + 0.5;
        const f = P.ground(cx + Math.cos(a) * rr * 0.55, my + Math.sin(a) * rr * 0.3, h + 1.5);
        heart(g, f.x, f.y, 2 * f.s, k % 2 ? '#ff8ac0' : '#e0203a');
      }
    }
    const a = P.ground(cx, my, H);
    const b = P.ground(cx, my, H + 26);
    g.strokeStyle = '#d9b45a';
    g.lineWidth = Math.max(1, 1.2 * a.s);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  } else {
    // 薔薇の花瓶
    box(g, P, cx - 4, my - 4, cx + 4, my + 4, H, H + 12, '#e8f0f8', '#c8d8e8', '#a8b8c8');
    for (let k = 0; k < 5; k++) {
      const f = P.ground(cx + (hash(x, k) - 0.5) * 14, my + (hash(k, y) - 0.5) * 6, H + 15 + hash(k, x + y) * 6);
      g.fillStyle = k % 2 ? '#ff6fae' : '#e0306a';
      g.beginPath(); g.arc(f.x, f.y, 3.2 * f.s, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.beginPath(); g.arc(f.x - f.s, f.y - f.s, 1.2 * f.s, 0, Math.PI * 2); g.fill();
    }
  }
  plate(by - 7, (food + 1) % 3);
  g.restore();
}

// ---------------- 椅子（立体）----------------
//   face：テーブルの向き（1 なら南＝テーブルが下。背もたれは北。-1 なら背もたれは南）
export function drawDiningChairPersp(g, P, x0, y0, T, time, face, { alpha = 1, dim = false } = {}) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2;
  const SW = 18;
  const SH = 24;
  const W1 = '#5a2a18', W2 = '#3e1c10', W3 = '#2e140a';
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g.filter = 'brightness(0.55)';
  shadowEllipse(g, P, cx, cy + 4, 20, 8, 0.3);
  const backY = face > 0 ? cy - SW : cy + SW - 4;
  const drawBack = () => {
    // 背もたれ：2 本の柱と、ハートの透かしの板
    for (const dx of [-SW + 2, SW - 6]) box(g, P, cx + dx, backY, cx + dx + 4, backY + 4, 0, SH + 44, W1, W2, W3);
    box(g, P, cx - SW + 2, backY, cx + SW - 2, backY + 4, SH + 38, SH + 48, '#d9b45a', W1, W3);
    const a = P.ground(cx - SW + 6, backY + 2, SH + 38);
    const b = P.ground(cx + SW - 6, backY + 2, SH + 6);
    g.fillStyle = '#a8324a';
    g.fillRect(a.x, a.y, b.x - a.x, b.y - a.y);
    const m = P.ground(cx, backY + 2, SH + 23);
    heart(g, m.x, m.y, 7 * m.s, face > 0 ? '#ff8ac0' : 'rgba(255,140,190,0.8)');
    g.strokeStyle = '#d9b45a';
    g.lineWidth = Math.max(0.8, m.s);
    g.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
  };
  if (face > 0) drawBack();   // 背もたれが奥：先に
  // 脚と座面（赤いビロード）
  for (const [lx, ly] of [[cx - SW + 2, cy - SW + 4], [cx + SW - 6, cy - SW + 4], [cx - SW + 2, cy + SW - 8], [cx + SW - 6, cy + SW - 8]]) box(g, P, lx, ly, lx + 4, ly + 4, 0, SH - 4, null, W2, W3);
  box(g, P, cx - SW, cy - SW + 2, cx + SW, cy + SW - 4, SH - 4, SH, null, W1, W2, W3);
  box(g, P, cx - SW + 1, cy - SW + 3, cx + SW - 1, cy + SW - 5, SH, SH + 4, '#c03a5a', '#a8324a', '#8a2440');
  if (face < 0) drawBack();   // 背もたれが手前：あとで
  g.restore();
}
