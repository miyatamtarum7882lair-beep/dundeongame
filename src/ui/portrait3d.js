// File: src/ui/portrait3d.js
// 肖像画の回廊（2026-12-03）：見られている気がする、静かな画廊
//   床：深い色の磨いた寄せ木に、部屋を横に貫く、金の縁の深紅の絨毯（真ん中の 2 列）。床の艶に、絨毯の金がうっすら映る
//   囲い：葡萄酒色の絹の壁紙に、金の額縁の掛け具（ピクチャーレール）と、こげ茶の腰板。肖像画のない壁には、小さな薔薇の絵や、燭台の銘板
//     肖像画の壁（投げキッスの罠）は、絵の後ろの壁紙だけ（額縁は mansion3d で、いままでどおり手前に立てる）
//   胸像（立体）：手前の壁ぞいの、桃色がかった大理石の台座と、貴婦人の胸像。目を伏せて、唇に指をあてている
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { DECO } from '../dungeon/generate.js';
import { hash, roomOfKindAt, cachedArt, box, shadowEllipse } from './room3dKit.js';

export const portraitRoomAt = (exp, x, y) => roomOfKindAt(exp, 'portrait', x, y);

function heart(g, cx, cy, s, col) {
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(cx, cy + s * 0.9);
  g.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.35);
  g.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.9);
  g.fill();
}

/** 絨毯の列（真ん中の 2 列。高さの低い部屋は 1 列） */
function runnerRows(r) {
  const cy = r.y + Math.floor(r.h / 2);
  return r.h >= 6 ? [cy - 1, cy] : [cy];
}

// ---------------- 床（真上から）----------------
export function drawPortraitFloor(g, exp, map, x, y, T, stairs, time) {
  const px = x * T;
  const py = y * T;
  const r = portraitRoomAt(exp, x, y);
  // 磨いた寄せ木（斜めの杉綾）
  g.fillStyle = '#3a2018';
  g.fillRect(px, py, T, T);
  const B = 12;
  for (let cy = 0; cy < T; cy += B) for (let cx = 0; cx < T; cx += B) {
    const k = ((cx + cy) / B + x + y) % 2;
    g.fillStyle = k ? '#4a2a1e' : '#42251a';
    g.fillRect(px + cx, py + cy, B - 1, B - 1);
    g.fillStyle = 'rgba(0,0,0,0.22)';
    if (k) g.fillRect(px + cx, py + cy + B / 2, B - 1, 1);
    else g.fillRect(px + cx + B / 2, py + cy, 1, B - 1);
  }
  // 艶（ななめの光）
  g.fillStyle = 'rgba(255,220,200,0.05)';
  g.fillRect(px, py + ((x * 13) % T) * 0.5, T, 6);
  if (r) {
    const rows = runnerRows(r);
    if (rows.includes(y) && x >= r.x && x < r.x + r.w) {
      g.fillStyle = '#8a1a36';
      g.fillRect(px, py, T, T);
      g.fillStyle = 'rgba(0,0,0,0.12)';
      for (let s = 0; s < T; s += 6) g.fillRect(px, py + s, T, 1);
      g.fillStyle = '#d9b45a';
      if (y === rows[0]) { g.fillRect(px, py + 4, T, 3); g.fillRect(px, py + 10, T, 1); }
      if (y === rows[rows.length - 1]) { g.fillRect(px, py + T - 7, T, 3); g.fillRect(px, py + T - 11, T, 1); }
      // 金の唐草と、ハートの模様（2 マスに 1 つ）
      if (x % 2 === 0) {
        const cy = rows.length === 2 ? (y === rows[0] ? py + T : py) : py + T / 2;
        g.strokeStyle = 'rgba(217,180,90,0.55)';
        g.lineWidth = 1.5;
        g.beginPath(); g.ellipse(px + T / 2, cy, T * 0.32, T * 0.22, 0, 0, Math.PI * 2); g.stroke();
        heart(g, px + T / 2, cy + 2, 6, 'rgba(255,111,174,0.75)');
      }
    } else if (rows.includes(y + 1) || rows.includes(y - 1)) {
      // 絨毯の金が、磨いた床にうっすら映る
      g.fillStyle = 'rgba(217,180,90,0.06)';
      g.fillRect(px, rows.includes(y + 1) ? py + T - 10 : py, T, 10);
    }
  }
  if (stairs) {
    const S = ['#d9b45a', '#b8943a', '#987428', '#78581c'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

// ---------------- 壁（絹の壁紙・ピクチャーレール・小さな絵）----------------
function silk(g, T, WH) {
  const gr = g.createLinearGradient(0, 0, 0, WH);
  gr.addColorStop(0, '#4a0e22');
  gr.addColorStop(1, '#5e1430');
  g.fillStyle = gr;
  g.fillRect(0, 0, T, WH);
  // 絹の縦の艶と、小さな百合の紋
  g.fillStyle = 'rgba(255,190,210,0.05)';
  for (let xx = 0; xx < T; xx += 8) g.fillRect(xx, 0, 3, WH);
  g.fillStyle = 'rgba(217,180,90,0.16)';
  for (let yy = 26; yy < WH - 40; yy += 30) for (let xx = (yy / 30) % 2 ? 12 : T / 2 + 12; xx < T; xx += T / 2) {
    g.beginPath(); g.ellipse(xx, yy, 2, 4, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(xx - 3, yy + 2, 1.5, 3, -0.6, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(xx + 3, yy + 2, 1.5, 3, 0.6, 0, Math.PI * 2); g.fill();
  }
}
function galleryWallFace(T, WH, v) {
  return cachedArt(`gallery:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    silk(g, T, WH);
    // 金のピクチャーレール（上）と、掛け紐
    g.fillStyle = '#d9b45a';
    g.fillRect(0, 12, T, 3);
    g.fillStyle = '#6a1a30';
    g.fillRect(0, 0, T, 12);
    const top = 34;
    if (v === 1) {
      // 小さな薔薇の静物画（金の額。2 本の掛け紐）
      const fw = T * 0.5;
      const fh = fw * 0.8;
      const fx = (T - fw) / 2;
      g.strokeStyle = 'rgba(217,180,90,0.7)';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(fx + 6, 15); g.lineTo(T / 2, top - 6); g.lineTo(fx + fw - 6, 15); g.stroke();
      g.fillStyle = '#c9a24a';
      g.fillRect(fx - 4, top - 4, fw + 8, fh + 8);
      g.fillStyle = '#8a6a2a';
      g.fillRect(fx - 1, top - 1, fw + 2, fh + 2);
      g.fillStyle = '#1e1414';
      g.fillRect(fx, top, fw, fh);
      // 薔薇（3 輪）と、花瓶
      g.fillStyle = '#c8d8e8';
      g.fillRect(T / 2 - 5, top + fh * 0.55, 10, fh * 0.4);
      for (const [dx, dy, col] of [[-8, 0.35, '#e0306a'], [6, 0.3, '#ff8ac0'], [0, 0.2, '#ffc0dc']]) {
        g.fillStyle = col;
        g.beginPath(); g.arc(T / 2 + dx, top + fh * dy + 4, 6, 0, Math.PI * 2); g.fill();
        g.fillStyle = 'rgba(0,0,0,0.25)';
        g.beginPath(); g.arc(T / 2 + dx + 1, top + fh * dy + 5, 2.5, 0, Math.PI * 2); g.fill();
      }
    } else if (v === 2) {
      // 真鍮の燭台の銘板（腕木と、灯の受け皿）
      g.fillStyle = '#c9a24a';
      g.beginPath(); g.ellipse(T / 2, top + 30, 8, 12, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#8a6a2a';
      g.beginPath(); g.ellipse(T / 2, top + 30, 5, 9, 0, 0, Math.PI * 2); g.fill();
      heart(g, T / 2, top + 30, 3.5, '#ff6fae');
    }
    // 腰板（こげ茶。羽目の枠）
    const wy = WH - 46;
    g.fillStyle = '#2a140e';
    g.fillRect(0, wy, T, 46);
    g.fillStyle = '#d9b45a';
    g.fillRect(0, wy - 2, T, 2);
    g.strokeStyle = 'rgba(217,180,90,0.4)';
    g.lineWidth = 1;
    g.strokeRect(8, wy + 8, T - 16, 28);
  });
}
function galleryCap(T) {
  return cachedArt(`gallery:cap:${T}`, T, T, (g) => {
    g.fillStyle = '#3a0e1e';
    g.fillRect(0, 0, T, T);
    g.fillStyle = '#d9b45a';
    g.fillRect(0, T - 4, T, 3);
  });
}
/** plain：肖像画の後ろの壁（絵を入れない） */
export function galleryWallArt(T, WH, x, y, plain = false) {
  return { face: galleryWallFace(T, WH, plain ? 0 : (x + y * 2) % 3), cap: galleryCap(T) };
}

// ---------------- 胸像（立体）----------------
export function drawBustPersp(g, P, x0, y0, T, time, seed = 0, { alpha = 1, dim = false, fade = false } = {}) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2;
  const M1 = '#f4e6ec', M2 = '#dcc4d0', M3 = '#c8aebc';
  g.save();
  g.globalAlpha *= alpha * (fade ? 0.35 : 1);
  if (dim) g.filter = 'brightness(0.55)';
  shadowEllipse(g, P, cx, cy + 4, 20, 8, 0.4);
  // 台座（段と、柱と、上の板）
  box(g, P, cx - 16, cy - 12, cx + 16, cy + 12, 0, 8, M1, M2, M3);
  box(g, P, cx - 11, cy - 8, cx + 11, cy + 8, 8, 60, M1, M2, M3);
  box(g, P, cx - 15, cy - 11, cx + 15, cy + 11, 60, 66, M1, M2, M3);
  // 柱の溝
  for (const u of [-6, 0, 6]) {
    const a = P.ground(cx + u, cy + 8.2, 56);
    const b = P.ground(cx + u, cy + 8.2, 12);
    g.strokeStyle = 'rgba(160,120,140,0.5)';
    g.lineWidth = Math.max(0.8, a.s);
    g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke();
  }
  // 胸像：肩・首・頭・髪（まとめ髪）。手前を向く
  const sh = P.ground(cx, cy, 66);
  const s = sh.s;
  const bx = sh.x;
  const by = sh.y;
  g.fillStyle = M2;
  g.beginPath(); g.ellipse(bx, by - 8 * s, 15 * s, 9 * s, 0, Math.PI, 0); g.lineTo(bx + 15 * s, by); g.lineTo(bx - 15 * s, by); g.closePath(); g.fill();
  g.fillStyle = M1;
  g.beginPath(); g.ellipse(bx, by - 10 * s, 13 * s, 7 * s, 0, Math.PI, 0); g.fill();
  g.fillRect(bx - 3.5 * s, by - 22 * s, 7 * s, 8 * s);
  g.fillStyle = M1;
  g.beginPath(); g.ellipse(bx, by - 30 * s, 8 * s, 10 * s, 0, 0, Math.PI * 2); g.fill();
  // 髪（後ろのまとめ髪と、前髪）
  g.fillStyle = M2;
  g.beginPath(); g.arc(bx + 2 * s, by - 40 * s, 6 * s, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(bx, by - 35 * s, 9 * s, 5 * s, 0, Math.PI, 0); g.fill();
  // 伏せた目と、唇にあてた指（ほんのり桃色）
  g.strokeStyle = 'rgba(140,100,120,0.8)';
  g.lineWidth = Math.max(0.6, 0.8 * s);
  for (const dx of [-3, 3]) { g.beginPath(); g.arc(bx + dx * s, by - 31 * s, 1.8 * s, 0.2, Math.PI - 0.2); g.stroke(); }
  g.fillStyle = 'rgba(255,120,170,0.85)';
  g.beginPath(); g.ellipse(bx, by - 25.5 * s, 2 * s, 1 * s, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = M1;
  g.fillRect(bx + 1.2 * s, by - 26 * s, 1.6 * s, 7 * s);
  g.beginPath(); g.ellipse(bx + 2 * s, by - 18 * s, 3 * s, 2 * s, 0, 0, Math.PI * 2); g.fill();
  // 頬の、うっすらした桃色
  g.fillStyle = 'rgba(255,150,190,0.35)';
  for (const dx of [-4.5, 4.5]) { g.beginPath(); g.arc(bx + dx * s, by - 28 * s, 1.8 * s, 0, Math.PI * 2); g.fill(); }
  // ハートの首飾り
  heart(g, bx, by - 12 * s, 2.5 * s, '#ff6fae');
  g.restore();
}
