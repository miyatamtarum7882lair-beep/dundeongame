// File: src/ui/stone/light.js
// 石の迷宮の見た目：影と、松明の明かり
import { canMake } from '../../core/util.js';
import { torchAt } from './walls.js';

export const SHADE_RGB = [74, 50, 104];
/** 乗算の影の色。k：0（影なし）〜 1（いちばん濃い） */
function shadeColor(k) {
  const m = (c) => Math.round(255 - (255 - c) * Math.max(0, Math.min(1, k)));
  return `rgb(${m(SHADE_RGB[0])},${m(SHADE_RGB[1])},${m(SHADE_RGB[2])})`;
}
export function shadeQuad(g, pts, k) {
  g.save();
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = shadeColor(k);
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  g.closePath();
  g.fill();
  g.restore();
}
/** 手前の面の光：上（天井の明かり）ほど明るく、足もと（床と接するところ）は乗算で陰る */
/**
 * 手前の面（2026-12-03）：上から見下ろすので、壁の上ほど外へ広がる（台形）。
 *   前は「左上〜右下」の四角で描いていて、画面の右の壁は、面の右に床の黒が細く透けていた（壁が高いほど太く）。
 *   いまは横に細切れにして、その高さの幅で描く。tl/tr：上の左右、bl/br：下の左右。reps：模様の段の数
 */
//   2026-12-04：台形で切りぬいてから描く（細切れの四角の角が、斜めの辺にギザギザに出ていた）
export function drawFaceTrap(g, img, tl, tr, bl, br, reps = 1) {
  g.save();
  g.beginPath(); g.moveTo(tl.x, tl.y); g.lineTo(tr.x, tr.y); g.lineTo(br.x, br.y); g.lineTo(bl.x, bl.y); g.closePath();
  g.clip();
  drawFaceSlices(g, img, tl, tr, bl, br, reps);
  g.restore();
}
// 2026-12-04（軽量化）：細切れを、斜めの辺に沿った平行四辺形で描く（前は画面にまっすぐな四角で、斜めの辺に沿わせるために細かく刻んでいた）。
//   左の辺はぴったり合い、右の辺のずれは「上と下の幅の差 ÷ 数」だけ（切りぬきで、はみ出しは消える）。数は、そのずれが 1 ピクセル以内になるまで
function drawFaceSlices(g, img, tl, tr, bl, br, reps) {
  const H = img.height;
  const sh = H * reps;
  const dw = Math.abs((tr.x - tl.x) - (br.x - bl.x));
  const n = Math.min(64, Math.max(2, Math.ceil(Math.abs(bl.y - tl.y) / 12), Math.ceil(dw)));   // 縦は 12 ピクセルに 1 本・右の辺のずれは 1 ピクセルまで
  const base = g.getTransform();
  const at = (t) => ({ lx: tl.x + (bl.x - tl.x) * t, rx: tr.x + (br.x - tr.x) * t, y: tl.y + (bl.y - tl.y) * t });
  // 画像の s0〜s1（模様の段をまたがない）を、面の t0〜t1 に
  const piece = (t0, t1, s0, s1) => {
    const p0 = at(t0);
    const p1 = at(t1);
    const w = Math.max(p0.rx - p0.lx, p1.rx - p1.lx);
    const hs = s1 - s0;
    if (hs <= 0.001) return;
    const r = Math.floor(s0 / H + 1e-9);
    g.setTransform(base);
    g.transform(w / img.width, 0, (p1.lx - p0.lx) / hs, (p1.y - p0.y + 0.6) / hs, p0.lx, p0.y);
    g.drawImage(img, 0, s0 - r * H, img.width, hs, 0, 0, img.width, hs);
  };
  for (let k = 0; k < n; k++) {
    const t0 = k / n;
    const t1 = (k + 1) / n;
    const s0 = sh * t0;
    const s1 = sh * t1;
    const cut = (Math.floor(s0 / H + 1e-9) + 1) * H;
    if (s1 > cut + 0.01) {
      const tm = t0 + (t1 - t0) * ((cut - s0) / (s1 - s0));
      piece(t0, tm, s0, cut);
      piece(tm, t1, cut, s1);
    } else piece(t0, t1, s0, s1);
  }
  g.setTransform(base);
}
/** 台形の手前の面に、上ほど明るい光（faceLight を、台形の中だけに） */
export function faceLightTrap(g, tl, tr, bl, br, s = 1) {
  g.save();
  g.beginPath();
  g.moveTo(tl.x, tl.y);
  g.lineTo(tr.x, tr.y);
  g.lineTo(br.x, br.y);
  g.lineTo(bl.x, bl.y);
  g.closePath();
  g.clip();
  const x0 = Math.min(tl.x, bl.x);
  faceLight(g, x0, tl.y, Math.max(tr.x, br.x) - x0, bl.y - tl.y, s);
  g.restore();
}

function faceLight(g, x, y, w, h, s = 1) {
  g.save();
  g.globalCompositeOperation = 'multiply';
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, shadeColor(0));
  gr.addColorStop(0.55, shadeColor(0.12));
  gr.addColorStop(0.88, shadeColor(0.32));
  gr.addColorStop(1, shadeColor(0.55));
  g.fillStyle = gr;
  g.fillRect(x, y, w, h);
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = 'rgba(255,225,245,0.10)';
  g.fillRect(x, y, w, Math.max(1, 4 * s));
  g.restore();
}

/** 燭台：金具と、桃色の炎（ゆらめく）。fancy：屋敷・娼館の、三本の枝の燭台 */
export function drawSconce(g, cx, cy, time, seed, fancy = false) {
  if (fancy) { drawCandelabra(g, cx, cy, time, seed); return; }
  const f = 1 + 0.12 * Math.sin(time * 9 + seed) + 0.08 * Math.sin(time * 15.3 + seed * 2);
  // 金具
  g.fillStyle = '#2a2030';
  g.fillRect(cx - 5, cy + 6, 10, 3);
  g.fillRect(cx - 1, cy + 9, 2, 6);
  g.fillStyle = '#c9a25f';
  g.fillRect(cx - 4, cy + 4, 8, 3);
  g.fillStyle = '#ffe6a8';
  g.fillRect(cx - 4, cy + 4, 8, 1);
  // 炎
  g.save();
  g.globalCompositeOperation = 'lighter';
  const glow = g.createRadialGradient(cx, cy, 1, cx, cy, 22 * f);
  glow.addColorStop(0, 'rgba(255,150,210,0.55)');
  glow.addColorStop(1, 'rgba(255,120,190,0)');
  g.fillStyle = glow;
  g.fillRect(cx - 24, cy - 24, 48, 48);
  g.restore();
  const h = 9 * f;
  g.fillStyle = '#ff5fae';
  g.beginPath();
  g.moveTo(cx, cy - h);
  g.quadraticCurveTo(cx + 5, cy - 1, cx, cy + 4);
  g.quadraticCurveTo(cx - 5, cy - 1, cx, cy - h);
  g.fill();
  g.fillStyle = '#ffd6ec';
  g.beginPath();
  g.moveTo(cx, cy - h * 0.55);
  g.quadraticCurveTo(cx + 2.5, cy, cx, cy + 3);
  g.quadraticCurveTo(cx - 2.5, cy, cx, cy - h * 0.55);
  g.fill();
}

/** 三本の枝の燭台（2026-12-03）：金の腕と、三本のろうそく・桃色の炎 */
export function drawCandelabra(g, cx, cy, time, seed) {
  g.fillStyle = '#7a5a26';
  g.fillRect(cx - 2, cy + 2, 4, 14);
  g.fillStyle = '#e0b85a';
  g.fillRect(cx - 6, cy + 14, 12, 3);
  g.strokeStyle = '#e0b85a';
  g.lineWidth = 2.2;
  g.beginPath();
  g.moveTo(cx - 12, cy - 2); g.quadraticCurveTo(cx - 12, cy + 8, cx, cy + 8); g.quadraticCurveTo(cx + 12, cy + 8, cx + 12, cy - 2);
  g.stroke();
  for (const [dx, dy] of [[-12, -2], [0, -6], [12, -2]]) {
    const x = cx + dx;
    const y = cy + dy;
    g.fillStyle = '#c9a24a';
    g.fillRect(x - 3, y, 6, 2);
    g.fillStyle = '#fff0f6';
    g.fillRect(x - 1.5, y - 7, 3, 7);
    const f = 1 + 0.14 * Math.sin(time * 9 + seed + dx) + 0.08 * Math.sin(time * 15.3 + seed * 2 + dy);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const gl = g.createRadialGradient(x, y - 10, 1, x, y - 10, 16 * f);
    gl.addColorStop(0, 'rgba(255,170,215,0.6)');
    gl.addColorStop(1, 'rgba(255,120,190,0)');
    g.fillStyle = gl;
    g.fillRect(x - 17, y - 27, 34, 34);
    g.restore();
    const h = 7 * f;
    g.fillStyle = '#ff5fae';
    g.beginPath();
    g.moveTo(x, y - 8 - h); g.quadraticCurveTo(x + 3.5, y - 9, x, y - 6); g.quadraticCurveTo(x - 3.5, y - 9, x, y - 8 - h);
    g.fill();
    g.fillStyle = '#fff3c8';
    g.fillRect(x - 0.8, y - 11, 1.6, 3);
  }
}

/** 燭台の光だまり（床の上に、足し合わせで）。見えている範囲の燭台ぶん */
export function drawTorchPools(g, map, x0, x1, y0, y1, T, time) {
  if (!canMake()) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let y = y0 - 3; y <= y1 + 1; y++) {
    for (let x = x0 - 3; x <= x1 + 3; x++) {
      if (x < 0 || y < 0 || x >= map.w || y >= map.h) continue;
      if (!map.explored[y * map.w + x] || !torchAt(map, x, y)) continue;
      const seed = x * 31 + y;
      const f = 1 + 0.06 * Math.sin(time * 9 + seed) + 0.04 * Math.sin(time * 15.3 + seed * 2);
      const cx = x * T + T / 2;
      const cy = (y + 1) * T + T * 0.25;
      const R = T * 2.6 * f;
      const vis = map.visible[y * map.w + x] ? 1 : 0.4;
      const gr = g.createRadialGradient(cx, cy, 4, cx, cy, R);
      gr.addColorStop(0, `rgba(255,140,190,${(0.2 * vis).toFixed(3)})`);
      gr.addColorStop(0.45, `rgba(200,90,170,${(0.08 * vis).toFixed(3)})`);
      gr.addColorStop(1, 'rgba(160,60,150,0)');
      g.fillStyle = gr;
      g.fillRect(cx - R, cy - R * 0.7, R * 2, R * 1.4);
    }
  }
  g.restore();
}
