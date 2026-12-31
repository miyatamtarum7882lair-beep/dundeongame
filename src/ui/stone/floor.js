// File: src/ui/stone/floor.js
// 石の迷宮の見た目：床の敷石と、下り階段
import { FLOOR, rgb, cached, solidAt, RISE } from '../dungeon3d.js';
import { tileHash } from '../mapRealism.js';
import { TILE } from '../../dungeon/tiles.js';
import { canMake } from '../../core/util.js';

const FLOOR_VARIANTS = 24;
function paintStone(g, x0, y0, w, h, k, r) {
  // 石の面（少し丸い明暗）
  const hue = r();
  const base = hue < 0.2 ? { r: FLOOR.r + 10, g: FLOOR.g, b: FLOOR.b - 2 } : hue > 0.8 ? { r: FLOOR.r - 4, g: FLOOR.g, b: FLOOR.b + 5 } : { r: FLOOR.r, g: FLOOR.g, b: FLOOR.b };
  const t = (r() - 0.5) * 24 + k;
  const grad = g.createLinearGradient(x0, y0, x0 + w, y0 + h);
  grad.addColorStop(0, rgb(base.r, base.g, base.b, t + 7));
  grad.addColorStop(1, rgb(base.r, base.g, base.b, t - 7));
  g.fillStyle = grad;
  g.fillRect(x0, y0, w, h);
  // 面取り：上と左に光、下と右に影
  g.fillStyle = 'rgba(255,235,255,0.13)';
  g.fillRect(x0, y0, w, 1);
  g.fillRect(x0, y0, 1, h);
  g.fillStyle = 'rgba(255,235,255,0.05)';
  g.fillRect(x0 + 1, y0 + 1, w - 2, 1);
  g.fillStyle = 'rgba(0,0,0,0.32)';
  g.fillRect(x0, y0 + h - 1, w, 1);
  g.fillRect(x0 + w - 1, y0, 1, h);
  g.fillStyle = 'rgba(0,0,0,0.14)';
  g.fillRect(x0 + 1, y0 + h - 2, w - 2, 1);
  // ざらつき
  for (let i = 0; i < Math.round(w * h / 60); i++) {
    g.fillStyle = r() < 0.6 ? `rgba(0,0,0,${(0.06 + 0.08 * r()).toFixed(3)})` : `rgba(255,230,255,${(0.03 + 0.05 * r()).toFixed(3)})`;
    g.fillRect(x0 + 1 + Math.floor(r() * (w - 2)), y0 + 1 + Math.floor(r() * (h - 2)), 1, 1);
  }
  // 欠け（角が少し暗い）
  if (r() < 0.35) {
    const cx = r() < 0.5 ? x0 + 1 : x0 + w - 4;
    const cy = r() < 0.5 ? y0 + 1 : y0 + h - 4;
    g.fillStyle = 'rgba(10,4,20,0.45)';
    g.fillRect(cx, cy, 3, 3);
  }
}
function floorTile(T, v) {
  return cached(`floor:${T}:${v}`, T, T, (g) => {
    let n = 0;
    const r = () => tileHash(v, n++, 401);
    g.fillStyle = '#17121f';   // 目地
    g.fillRect(0, 0, T, T);
    // 2 段の石の列。段ごとに、ずらして割る
    const rowH = [Math.round(T * (0.42 + 0.16 * r())), 0];
    rowH[1] = T - rowH[0];
    let y = 0;
    for (let row = 0; row < 2; row++) {
      const h = rowH[row];
      const cuts = [0];
      let cx = Math.round(T * (0.2 + 0.35 * r()));
      while (cx < T - 10) { cuts.push(cx); cx += Math.round(T * (0.3 + 0.35 * r())); }
      cuts.push(T);
      for (let i = 0; i < cuts.length - 1; i++) {
        const x0 = cuts[i] + (i ? 1 : 0);
        const w = cuts[i + 1] - x0 - 1;
        if (w > 3) paintStone(g, x0, y + (row ? 1 : 0), w, h - (row ? 2 : 1), (row - 0.5) * 2, r);
      }
      y += h;
    }
    // ひび（たまに）
    if (r() < 0.3) {
      g.strokeStyle = 'rgba(10,4,20,0.5)';
      g.lineWidth = 1;
      g.beginPath();
      let px = r() * T;
      let py = r() * T;
      g.moveTo(px, py);
      for (let k = 0; k < 4; k++) { px += (r() - 0.5) * T * 0.35; py += (r() - 0.3) * T * 0.25; g.lineTo(px, py); }
      g.stroke();
    }
    // 桃色の苔のしみ（ほんのり）
    if (r() < 0.18) {
      const sx = r() * T;
      const sy = r() * T;
      const gr = g.createRadialGradient(sx, sy, 1, sx, sy, T * 0.3);
      gr.addColorStop(0, 'rgba(255,120,190,0.10)');
      gr.addColorStop(1, 'rgba(255,120,190,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, T, T);
    }
  });
}

/** 敷石の床 */
/** 壁の足もと（2026-12-24）：手前の壁が溶けたとき（ui/wallMelt.js）に見える、壁の切り口。前は、床を描かず、黒い四角の穴に見えた。床に面したふちだけ、少し明るい */
export const WALL_FOOT = { dungeon: { body: '#1d1426', rim: '#4a3850', lit: 'rgba(214,170,206,0.22)' }, brothel: { body: '#24101e', rim: '#5e3348', lit: 'rgba(255,196,170,0.24)' },
  mansion: { body: '#21131f', rim: '#5e4152', lit: 'rgba(255,214,190,0.2)' }, hedge: { body: '#101f12', rim: '#2c4a2a', lit: 'rgba(190,230,170,0.16)' },
  earth: { body: '#1d130c', rim: '#46301c', lit: 'rgba(230,190,140,0.18)' }, cave: { body: '#1b1714', rim: '#3f3830', lit: 'rgba(206,196,176,0.14)' } };   // 屋敷の壁・庭の生け垣（2026-12-31）
export function drawWallFoot(g, map, x, y, T, pal = WALL_FOOT.dungeon) {
  const wall = (dx, dy) => { const nx = x + dx, ny = y + dy; return nx < 0 || ny < 0 || nx >= map.w || ny >= map.h || map.tiles[ny * map.w + nx] === TILE.WALL; };
  const X = x * T, Y = y * T, r = 5;
  g.fillStyle = pal.body;
  g.fillRect(X, Y, T, T);
  const n = !wall(0, -1), s = !wall(0, 1), w = !wall(-1, 0), e = !wall(1, 0);
  if (!(n || s || w || e)) return;
  g.fillStyle = pal.rim;
  if (n) g.fillRect(X, Y, T, r);
  if (s) g.fillRect(X, Y + T - r, T, r);
  if (w) g.fillRect(X, Y, r, T);
  if (e) g.fillRect(X + T - r, Y, r, T);
  g.fillStyle = pal.lit;
  if (n) g.fillRect(X, Y, T, 1.5);
  if (s) g.fillRect(X, Y + T - 1.5, T, 1.5);
  if (w) g.fillRect(X, Y, 1.5, T);
  if (e) g.fillRect(X + T - 1.5, Y, 1.5, T);
}
/** 地下の壁・土の柱の足もと（2026-12-31）：主人公の手前で溶けたとき、床に真っ黒な四角の穴が空いて見えた。壁の切り口と同じ絵を、GPU の面にする（m：床に面した側。北 1・南 2・西 4・東 8） */
export function wallFootTile(T, m, kind) {
  return cached(`foot:${kind}:${m}:${T}`, T, T, (g) => {
    const tiles = new Uint8Array(9).fill(TILE.WALL);
    [1, 7, 3, 5].forEach((at, k) => { if (m & (1 << k)) tiles[at] = TILE.FLOOR; });
    g.translate(-T, -T);
    drawWallFoot(g, { w: 3, h: 3, tiles }, 1, 1, T, WALL_FOOT[kind]);
  });
}
export function drawStoneFloor(g, x, y, T) {
  if (!canMake()) return;
  const v = Math.floor(tileHash(x, y, 9) * FLOOR_VARIANTS);
  g.drawImage(floorTile(T, v), x * T, y * T);
}

/** 床の陰（壁の足もと・壁の右の影）：壁の手前は濃く、左右の壁ぎわはうすく */
export function drawFloorOcclusion(g, map, x, y, T) {
  if (!canMake()) return;
  // 2026-12-31：柱・大きなきのこは、壁ではない（丸い影を、自分の足もとに持つ）。前は、柱のまわりが四角い板のように浮いて見えた
  const sv = (dx, dy) => solidAt(map, x + dx, y + dy) && !map.columnAt?.(x + dx, y + dy);
  const mask = (sv(0, -1) ? 1 : 0) | (sv(-1, 0) ? 2 : 0) | (sv(1, 0) ? 4 : 0) | (sv(-1, -1) ? 8 : 0) | (sv(0, 1) ? 16 : 0);
  if (!mask) return;
  g.save();
  g.globalCompositeOperation = 'multiply';   // 2026-12-03：黒を重ねず、乗算の影
  g.drawImage(cached(`occ2:${T}:${mask}`, T, T, (cg) => paintOcclusion(cg, mask, T)), x * T, y * T);
  g.restore();
}
function paintOcclusion(g, mask, T) {
  const px = 0;
  const py = 0;
  const s = (dx, dy) => Boolean(mask & (dx === 0 && dy === -1 ? 1 : dx === -1 && dy === 0 ? 2 : dx === 1 && dy === 0 ? 4 : dx === -1 && dy === -1 ? 8 : 16));
  // 奥の壁の足もと（手前の面の下）
  if (s(0, -1)) {
    const gr = g.createLinearGradient(0, py, 0, py + T * 0.5);
    gr.addColorStop(0, 'rgba(74,50,104,0.9)');
    gr.addColorStop(0.35, 'rgba(74,50,104,0.38)');
    gr.addColorStop(1, 'rgba(74,50,104,0)');
    g.fillStyle = gr;
    g.fillRect(px, py, T, T * 0.5);
  }
  // 左の壁が、右へ影を落とす（光は左上から）
  if (s(-1, 0)) {
    const gr = g.createLinearGradient(px, 0, px + T * 0.45, 0);
    gr.addColorStop(0, 'rgba(74,50,104,0.5)');
    gr.addColorStop(1, 'rgba(74,50,104,0)');
    g.fillStyle = gr;
    g.fillRect(px, py, T * 0.45, T);
  }
  if (s(1, 0)) {
    const gr = g.createLinearGradient(px + T, 0, px + T * 0.8, 0);
    gr.addColorStop(0, 'rgba(74,50,104,0.3)');
    gr.addColorStop(1, 'rgba(74,50,104,0)');
    g.fillStyle = gr;
    g.fillRect(px + T * 0.8, py, T * 0.2, T);
  }
  // 左上の角だけ壁（斜めの影）
  if (!s(0, -1) && !s(-1, 0) && s(-1, -1)) {
    const gr = g.createRadialGradient(px, py, 1, px, py, T * 0.45);
    gr.addColorStop(0, 'rgba(74,50,104,0.4)');
    gr.addColorStop(1, 'rgba(74,50,104,0)');
    g.fillStyle = gr;
    g.fillRect(px, py, T * 0.5, T * 0.5);
  }
  // 手前の壁（その上面が、こちらに張り出す）の陰
  if (s(0, 1)) {
    const gr = g.createLinearGradient(0, py + T, 0, py + T - RISE - 10);
    gr.addColorStop(0, 'rgba(74,50,104,0.0)');
    gr.addColorStop(0.75, 'rgba(74,50,104,0.18)');
    gr.addColorStop(1, 'rgba(74,50,104,0)');
    g.fillStyle = gr;
    g.fillRect(px, py + T - RISE - 10, T, RISE + 10);
  }
}

export function drawStairsDown(g, x, y, T, time = 0) {
  const px = x * T;
  const py = y * T;
  // 縁石
  g.fillStyle = '#4a3d66';
  g.fillRect(px, py, T, T);
  g.fillStyle = '#6d5c96';
  g.fillRect(px, py, T, 3);
  g.fillRect(px, py, 3, T);
  g.fillStyle = '#251d36';
  g.fillRect(px + T - 3, py, 3, T);
  g.fillRect(px, py + T - 3, T, 3);
  // 下へ降りていく段（奥ほど暗い）
  const n = 6;
  const ix = px + 6;
  const iw = T - 12;
  for (let i = 0; i < n; i++) {
    const sy = py + 6 + i * ((T - 12) / n);
    const sh = (T - 12) / n;
    const k = 1 - i / n;
    g.fillStyle = rgb(120, 104, 160, -80 * (1 - k));
    g.fillRect(ix + i * 1.5, sy, iw - i * 3, sh * 0.55);
    g.fillStyle = rgb(60, 48, 86, -50 * (1 - k));
    g.fillRect(ix + i * 1.5, sy + sh * 0.55, iw - i * 3, sh * 0.45);
  }
  // 下から昇る桃色の光
  const gl = 0.22 + 0.08 * Math.sin(time * 2.2 + x);
  const gr = g.createRadialGradient(px + T / 2, py + T * 0.85, 2, px + T / 2, py + T * 0.85, T * 0.7);
  gr.addColorStop(0, `rgba(255,140,200,${gl.toFixed(3)})`);
  gr.addColorStop(1, 'rgba(255,140,200,0)');
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = gr;
  g.fillRect(px, py, T, T);
  g.restore();
}
