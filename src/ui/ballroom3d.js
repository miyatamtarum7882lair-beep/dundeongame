// File: src/ui/ballroom3d.js
// 舞踏室（2026-12-03）：金と鏡の、きらびやかな大広間
//   床：飴色の寄せ木のダンスフロアに、部屋の真ん中を中心とした、金の象嵌の大きな星形の円。桃色と白のスポットが、ゆっくり床を巡る
//     ダンスフロアのまわり（部屋のふち）は、深紅の絨毯と金の縁
//   囲い：象牙色の壁に金の付け柱と、桃色がかった大きな鏡。上には、桃色の幕の飾り（ひだ）
//   大燭台（立体）：部屋のすみの、金の五本の燭台（明かりの元）。シャンデリアは、ほかの部屋と同じ（大きな部屋の真ん中）
//   x0, y0：マスの左上（カメラからの、ワールドの量）。P：persp（ui/perspective.js）
import { roomOfKindAt, cachedArt, box, shadowEllipse, heart } from './room3dKit.js';
import { DECO } from '../dungeon/tiles.js';
import { dimPen } from './dimPen.js';

export const ballroomRoomAt = (exp, x, y) => roomOfKindAt(exp, 'ballroom', x, y);

/** スポットの位置（ワールドの量。部屋の真ん中のまわりを巡る）。dungeonView の明かりの地図でも使う */
export function ballroomSpots(r, T, time) {
  const cx = (r.x + r.w / 2) * T;
  const cy = (r.y + r.h / 2) * T;
  const R = Math.min(r.w, r.h) * T * 0.3;
  const out = [];
  for (let k = 0; k < 3; k++) {
    const a = time * (0.25 + k * 0.07) * (k % 2 ? -1 : 1) + k * 2.1;
    const rr = R * (0.55 + 0.45 * Math.sin(time * 0.3 + k * 1.7));
    out.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr * 0.8, col: k === 1 ? '255,240,250' : '255,120,190' });
  }
  return out;
}

// ---------------- 床（真上から）----------------
function ballroomShine(g, r, cx, cy, Rm, px, py, T, time) {
  g.save();
  // 磨いた床の艶（斜めの光の帯）
  g.fillStyle = 'rgba(255,240,220,0.08)';
  g.beginPath();
  const band = ((time * 20) % (T * 8)) - T * 2;
  g.moveTo(cx - Rm * 2 + band, cy - Rm * 2); g.lineTo(cx - Rm * 2 + band + T, cy - Rm * 2); g.lineTo(cx + band + T, cy + Rm * 2); g.lineTo(cx + band, cy + Rm * 2);
  g.closePath(); g.fill();
  // 巡るスポット
  g.globalCompositeOperation = 'lighter';
  for (const s of ballroomSpots(r, T, time)) {
    if (s.x < px - 40 || s.x > px + T + 40 || s.y < py - 40 || s.y > py + T + 40) continue;
    const gr = g.createRadialGradient(s.x, s.y, 0, s.x, s.y, 38);
    gr.addColorStop(0, `rgba(${s.col},0.38)`);
    gr.addColorStop(0.7, `rgba(${s.col},0.12)`);
    gr.addColorStop(1, `rgba(${s.col},0)`);
    g.fillStyle = gr;
    g.fillRect(s.x - 38, s.y - 38, 76, 76);
  }
  g.restore();
}
/** 床の動くところだけ（2026-12-04：床の絵は覚えておいて、これだけ毎フレーム）：踊り場の艶の帯と、巡るスポット */
export function ballroomFloorAnim(g, exp, map, x, y, T, time) {
  if (map.deco[y * map.w + x] !== DECO.DANCE) return;
  const r = ballroomRoomAt(exp, x, y);
  if (!r) return;
  const px = x * T;
  const py = y * T;
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  ballroomShine(g, r, (r.x + r.w / 2) * T, (r.y + r.h / 2) * T, Math.min(r.w - 2, r.h - 2) * T * 0.5, px, py, T, time);
  g.restore();
}
export function drawBallroomFloor(g, exp, map, x, y, T, stairs, time) {
  const px = x * T;
  const py = y * T;
  const d = map.deco[y * map.w + x];
  const r = ballroomRoomAt(exp, x, y);
  if (d !== DECO.DANCE) {
    // ふち：深紅の絨毯と、金の縁
    g.fillStyle = '#6a1230';
    g.fillRect(px, py, T, T);
    g.fillStyle = 'rgba(0,0,0,0.15)';
    for (let s = 0; s < T; s += 8) g.fillRect(px, py + s, T, 1);
    if (r) {
      g.fillStyle = '#d9b45a';
      const inner = (dx, dy) => map.decoAt?.(x + dx, y + dy) === DECO.DANCE;
      if (inner(0, 1)) g.fillRect(px, py + T - 6, T, 3);
      if (inner(0, -1)) g.fillRect(px, py + 3, T, 3);
      if (inner(1, 0)) g.fillRect(px + T - 6, py, 3, T);
      if (inner(-1, 0)) g.fillRect(px + 3, py, 3, T);
      if ((x + y) % 2 === 0) heart(g, px + T / 2, py + T / 2, 4, 'rgba(255,111,174,0.7)');
    }
  } else {
    // 飴色の寄せ木（斜めの市松）
    for (let cy = 0; cy < T; cy += 16) for (let cx = 0; cx < T; cx += 16) {
      const k = ((x * 4 + cx / 16) + (y * 4 + cy / 16)) % 2;
      g.fillStyle = k ? '#c9a066' : '#b88a52';
      g.fillRect(px + cx, py + cy, 16, 16);
      g.fillStyle = 'rgba(80,40,10,0.25)';
      if (k) { g.fillRect(px + cx, py + cy + 5, 16, 1); g.fillRect(px + cx, py + cy + 10, 16, 1); }
      else { g.fillRect(px + cx + 5, py + cy, 1, 16); g.fillRect(px + cx + 10, py + cy, 1, 16); }
    }
    // 金の象嵌：部屋の真ん中を中心に、円と、八方の光の筋
    if (r) {
      const cx = (r.x + r.w / 2) * T;
      const cy = (r.y + r.h / 2) * T;
      const Rm = Math.min(r.w - 2, r.h - 2) * T * 0.5;
      g.save();
      g.beginPath(); g.rect(px, py, T, T); g.clip();
      g.strokeStyle = 'rgba(240,200,100,0.85)';
      for (const [rr, lw] of [[Rm * 0.92, 3], [Rm * 0.84, 1.5], [Rm * 0.35, 2.5], [Rm * 0.18, 1.5]]) {
        g.lineWidth = lw;
        g.beginPath(); g.arc(cx, cy, rr, 0, Math.PI * 2); g.stroke();
      }
      // 八方の星
      g.fillStyle = 'rgba(240,200,100,0.35)';
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        const L = k % 2 ? Rm * 0.6 : Rm * 0.84;
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * L, cy + Math.sin(a) * L);
        g.lineTo(cx + Math.cos(a + 0.18) * Rm * 0.2, cy + Math.sin(a + 0.18) * Rm * 0.2);
        g.lineTo(cx + Math.cos(a - 0.18) * Rm * 0.2, cy + Math.sin(a - 0.18) * Rm * 0.2);
        g.closePath();
        g.fill();
      }
      heart(g, cx, cy + 2, Rm * 0.12, 'rgba(255,111,174,0.8)');
      if (time >= 0) ballroomShine(g, r, cx, cy, Rm, px, py, T, time);   // time < 0：覚えておく絵（動くところは ballroomFloorAnim で、毎フレーム）
      g.restore();
    }
  }
  if (stairs) {
    const S = ['#e6d28f', '#c9b46d', '#a8944f', '#857535'];
    for (let s = 0; s < S.length; s++) { g.fillStyle = S[s]; g.fillRect(px + 8 + s * 3, py + 8 + s * 13, T - 16 - s * 6, 9); }
  }
}

// ---------------- 壁（象牙と金・鏡・幕）----------------
function ballWallFace(T, WH, v) {
  return cachedArt(`ball:wall:${T}:${WH}:${v}`, T, WH, (g) => {
    g.fillStyle = '#efe2cc';
    g.fillRect(0, 0, T, WH);
    // 金の付け柱（両わき）
    for (const sx of [0, T - 6]) {
      g.fillStyle = '#c9a24a';
      g.fillRect(sx, 0, 6, WH);
      g.fillStyle = 'rgba(255,240,180,0.6)';
      g.fillRect(sx + 1, 0, 1.5, WH);
    }
    const top = 40;
    const bot = WH - 66;   // 2026-12-29：床ぎわの 60 は、となりとつながる腰板（前は、床まである縦長の板と鏡で、扉に見えた）
    if (v === 1) {
      // 大きな鏡（桃色がかった映りこみ）
      g.fillStyle = '#c9a24a';
      g.fillRect(10, top - 4, T - 20, bot - top + 8);
      const gr = g.createLinearGradient(0, top, T, bot);
      gr.addColorStop(0, '#f6d6e6');
      gr.addColorStop(0.5, '#c890b0');
      gr.addColorStop(1, '#e8b8d2');
      g.fillStyle = gr;
      g.fillRect(13, top - 1, T - 26, bot - top + 2);
      g.fillStyle = 'rgba(255,255,255,0.45)';
      g.beginPath(); g.moveTo(16, top + 30); g.lineTo(28, top); g.lineTo(36, top); g.lineTo(16, top + 50); g.closePath(); g.fill();
      heart(g, T / 2, top - 8, 5, '#ff6fae');
    } else if (v === 0) {
      // 楕円の飾りと、金の花づな
      const cy = (top + bot) / 2, ry = (bot - top) / 2 - 2;
      g.fillStyle = 'rgba(255,214,232,0.55)';
      g.beginPath(); g.ellipse(T / 2, cy, T * 0.27, ry, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = '#c9a24a';
      g.lineWidth = 2;
      g.beginPath(); g.ellipse(T / 2, cy, T * 0.27, ry, 0, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 1;
      g.beginPath(); g.ellipse(T / 2, cy, T * 0.27 - 4, ry - 4, 0, 0, Math.PI * 2); g.stroke();
      heart(g, T / 2, cy - 4, 9, 'rgba(255,120,180,0.75)');
      for (let k = 0; k < 5; k++) heart(g, T / 2 - 12 + k * 6, cy + 14 + Math.sin((k / 4) * Math.PI) * 5, 2.6, '#c9a24a');
    }
    // 上の幕の飾り（桃色のひだと、金の房）
    g.fillStyle = '#b8306e';
    g.fillRect(0, 0, T, 12);
    for (let k = 0; k < 2; k++) {
      g.fillStyle = k ? '#d84a8a' : '#b8306e';
      g.beginPath(); g.moveTo(k * T / 2, 10); g.quadraticCurveTo(k * T / 2 + T / 4, 34, k * T / 2 + T / 2, 10); g.closePath(); g.fill();
    }
    g.fillStyle = '#ffd36b';
    g.fillRect(0, 10, T, 2);
    g.fillRect(T / 2 - 1, 10, 2, 14);
    // 腰板（横に長い、低い板が、となりへ続く）
    g.fillStyle = '#e2d2b6';
    g.fillRect(0, WH - 58, T, 34);
    g.fillStyle = '#c9a24a';
    g.fillRect(0, WH - 60, T, 2.5);
    g.strokeStyle = 'rgba(201,162,74,0.75)';
    g.lineWidth = 1.4;
    for (let k = 0; k < 2; k++) g.strokeRect(4 + (k * T) / 2, WH - 52, T / 2 - 8, 21);
    // 幅木
    g.fillStyle = '#d8c6a8';
    g.fillRect(0, WH - 24, T, 24);
    g.fillStyle = '#c9a24a';
    g.fillRect(0, WH - 25, T, 2);
  });
}
function ballCap(T) {
  return cachedArt(`ball:cap:${T}`, T, T, (g) => {
    g.fillStyle = '#e8d8bc';
    g.fillRect(0, 0, T, T);
    g.fillStyle = '#c9a24a';
    g.fillRect(0, T - 4, T, 3);
    g.fillRect(0, 0, T, 2);
  });
}
export function ballroomWallArt(T, WH, x, y, bare = 0) {
  return { face: ballWallFace(T, WH, bare ? 2 : x % 2 ? 1 : 0), cap: ballCap(T) };
}

// ---------------- 大燭台（立体）----------------
export function drawCandelabraPersp(g, P, x0, y0, T, time, { alpha = 1, dim = false } = {}) {
  const cx = x0 + T / 2;
  const cy = y0 + T / 2;
  const H = 120;
  const G1 = '#d9b45a', G2 = '#a8843a', G3 = '#8a6a2a';
  g.save();
  g.globalAlpha *= alpha;
  if (dim) g = dimPen(g);
  shadowEllipse(g, P, cx, cy + 4, 20, 7, 0.35);
  box(g, P, cx - 14, cy - 14, cx + 14, cy + 14, 0, 8, G1, G2, G3);
  box(g, P, cx - 6, cy - 6, cx + 6, cy + 6, 8, 16, G1, G2, G3);
  box(g, P, cx - 2.5, cy - 2.5, cx + 2.5, cy + 2.5, 16, H - 20, null, G1, G3);
  // 腕（左右へ弧を描いて上がる）と、ろうそく
  const arms = [-26, -13, 0, 13, 26];
  for (const ax of arms) {
    const hBase = ax === 0 ? H - 6 : H - 20 + (26 - Math.abs(ax)) * 0.3;
    if (ax !== 0) {
      const a = P.ground(cx, cy, H - 30);
      const b = P.ground(cx + ax, cy, hBase);
      const c = P.ground(cx + ax * 0.7, cy, H - 40);
      g.strokeStyle = G1;
      g.lineWidth = Math.max(1, 2.5 * a.s);
      g.beginPath(); g.moveTo(a.x, a.y); g.quadraticCurveTo(c.x, c.y, b.x, b.y); g.stroke();
    }
    box(g, P, cx + ax - 3.5, cy - 3.5, cx + ax + 3.5, cy + 3.5, hBase, hBase + 3, G1, G2, G3);
    box(g, P, cx + ax - 1.6, cy - 1.6, cx + ax + 1.6, cy + 1.6, hBase + 3, hBase + 20, null, '#fff4e8', '#e8dcc8');
    const f = P.ground(cx + ax, cy, hBase + 24);
    const fl = 1 + 0.12 * Math.sin(time * 3.4 + ax);
    g.save();
    g.globalCompositeOperation = 'screen';
    const gl = g.createRadialGradient(f.x, f.y, 0, f.x, f.y, 16 * f.s);
    gl.addColorStop(0, 'rgba(255,214,150,0.75)');
    gl.addColorStop(1, 'rgba(255,160,120,0)');
    g.fillStyle = gl;
    g.fillRect(f.x - 16 * f.s, f.y - 16 * f.s, 32 * f.s, 32 * f.s);
    g.restore();
    g.fillStyle = '#ffe9a8';
    g.beginPath(); g.ellipse(f.x, f.y, 1.8 * f.s, 4 * f.s * fl, 0, 0, Math.PI * 2); g.fill();
  }
  const t = P.ground(cx, cy, H - 30);
  heart(g, t.x, t.y, 4 * t.s, '#ff6fae');
  g.restore();
}
