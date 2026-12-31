// File: src/ui/terrains/canal.js
// 地下水路の水と、光るきのこの洞の泉（2026-12-31）：止まった絵（底・岸の石の面・影）は 1 回だけ描いて覚え、流れは、見えている水をまとめて 1 回で
//   水路：床より一段低い、澄んだ青緑の水。流れの向きは、水路の長いほうへ。桃色の花びらが、ときどき流れてくる
//   壁の口（map.own.inlets）：石のアーチから、水が落ちる。水音の出どころが、目で見えるように（ui/life/spout.js と同じ考え）
import { TILE, DECO } from '../../dungeon/tiles.js';
import { tileHash } from '../mapRealism.js';
import { riverEdges, wavePattern } from '../life/river.js';
import { persp } from '../perspective.js';
import { poly } from '../drawKit.js';
import { heartPath } from '../camp3dKit.js';
import { domainCovers } from '../domain/cover.js';

export const hasCanal = (map) => map.stageId === 'dungeon' && (map.terrain === 'aqueduct' || map.terrain === 'fungus');
const LOOKS = {
  aqueduct: { water: [24, 92, 104], deep: '8,44,58', shallow: '112,214,208', curb: ['#b9ccd0', '#8398a0', '#3a4f59'], wall: ['#7b939b', '#24404a'], glint: '196,246,246', stream: '206,250,248', petals: true },
  fungus: { water: [16, 66, 82], deep: '4,26,44', shallow: '70,196,184', curb: null, wall: ['#5c4e58', '#241c2a'], glint: '150,246,226', stream: '150,240,226', sparks: true }
};
const lookOf = (map) => LOOKS[map.terrain] ?? LOOKS.aqueduct;
const isWater = (map, x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.tiles[y * map.w + x] === TILE.WALL && map.deco[y * map.w + x] === DECO.WATER;

/** 止まった絵 1 マス */
export function paintCanal(g, map, x, y, T) {
  const L = lookOf(map), px = x * T, py = y * T, m = riverEdges(map, x, y), [N, W, E, S] = [1, 2, 4, 8].map((b) => m & b);
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  g.fillStyle = `rgb(${L.water.join(',')})`; g.fillRect(px, py, T, T);
  // 底の敷石（水ごしに、うっすら）
  g.fillStyle = `rgba(${L.deep},0.3)`;
  if (L.curb) { g.fillRect(px, py + T / 2 - 1, T, 2); g.fillRect(px + (y % 2 ? 0 : T / 2) - 1, py, 2, T); }
  for (let k = 0; k < 5; k++) { const a = tileHash(x, y, 8201 + k), b = tileHash(y, x, 8211 + k); g.fillStyle = k % 2 ? `rgba(${L.shallow},0.09)` : `rgba(${L.deep},0.2)`; g.beginPath(); g.ellipse(px + 10 + a * (T - 20), py + 8 + b * (T - 16), 6 + 9 * b, 3 + 5 * a, a * 3, 0, Math.PI * 2); g.fill(); }
  const band = (x0, y0, x1, y1, c, a) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(px, py, T, T); };
  // 岸ぎわの明るさ・橋の影
  if (S) band(px, py + T, px, py + T - 26, L.shallow, 0.3);
  if (W) band(px, py, px + 30, py, L.shallow, 0.26);
  if (E) band(px + T, py, px + T - 30, py, L.shallow, 0.26);
  if (m & 16) band(px, py, px, py + 34, L.deep, 0.62);
  if (m & 128) band(px, py + T, px, py + T - 14, L.deep, 0.5);
  if (m & 32) band(px, py, px + 26, py, L.deep, 0.55);
  if (m & 64) band(px + T, py, px + T - 16, py, L.deep, 0.5);
  if (L.curb) stoneBank(g, L, px, py, T, x, N, W, E, S); else softBank(g, L, px, py, T, x, y, N, W, E, S);
  g.restore();
}
/** 石の岸：奥は、水まで下りる石の面。左右と手前は、ふちの石（苔むした遺跡の泉も使う。ui/meadow3d.js） */
export function stoneBank(g, L, px, py, T, x, N, W, E, S) {
  const [lit, top, dark] = L.curb;
  if (N) {
    const h = 25, gr = g.createLinearGradient(0, py, 0, py + h);
    gr.addColorStop(0, L.wall[0]); gr.addColorStop(1, L.wall[1]);
    g.fillStyle = gr; g.fillRect(px, py, T, h);
    g.fillStyle = 'rgba(4,18,26,0.55)'; g.fillRect(px, py + 12, T, 1.4); g.fillRect(px + (x % 2 ? T * 0.3 : T * 0.62), py, 1.4, 12); g.fillRect(px + (x % 2 ? T * 0.7 : T * 0.2), py + 12, 1.4, h - 12);
    g.fillStyle = 'rgba(86,146,100,0.6)'; for (let k = 0; k < 6; k++) g.fillRect(px + tileHash(x, k, 8221) * (T - 8), py + h - 6 + 2 * tileHash(k, x, 8222), 5 + 7 * tileHash(x + k, 2, 8223), 4);
    g.fillStyle = lit; g.fillRect(px, py, T, 2);
    g.fillStyle = 'rgba(206,250,248,0.7)'; g.fillRect(px, py + h, T, 1.5);
    const s = g.createLinearGradient(0, py + h + 1.5, 0, py + h + 20); s.addColorStop(0, `rgba(${L.deep},0.72)`); s.addColorStop(1, `rgba(${L.deep},0)`);
    g.fillStyle = s; g.fillRect(px, py + h + 1.5, T, 20);
  }
  if (W) { g.fillStyle = `rgba(${L.deep},0.42)`; g.fillRect(px, py, 15, T); g.fillStyle = L.wall[1]; g.fillRect(px, py, 9, T); g.fillStyle = top; g.fillRect(px, py, 3, T); g.fillStyle = 'rgba(206,250,248,0.4)'; g.fillRect(px + 9, py, 1.2, T); }
  if (E) { g.fillStyle = L.wall[1]; g.fillRect(px + T - 7, py, 7, T); g.fillStyle = dark; g.fillRect(px + T - 3, py, 3, T); g.fillStyle = 'rgba(206,250,248,0.3)'; g.fillRect(px + T - 8, py, 1, T); }
  if (S) { g.fillStyle = 'rgba(206,250,248,0.4)'; g.fillRect(px, py + T - 7, T, 1.2); g.fillStyle = dark; g.fillRect(px, py + T - 5.8, T, 5.8); }
}
/** 自然の岸：でこぼこの岩と、水ぎわの光る苔 */
function softBank(g, L, px, py, T, x, y, N, W, E, S) {
  const wob = (k, s) => 4 * Math.sin(k * 0.31 + s) + 3 * Math.sin(k * 0.73 + s * 2);   // 世界の座標で続く、うねり
  const bank = (h, side) => {
    const P = [];
    for (let k = 0; k <= 8; k++) {
      const t = (k / 8) * T;
      if (side === 'N') P.push([px + t, py + h + wob(px + t, y)]);
      else if (side === 'S') P.push([px + t, py + T - h - wob(px + t, y + 9) * 0.5]);
      else if (side === 'W') P.push([px + h + wob(py + t, x), py + t]);
      else P.push([px + T - h - wob(py + t, x + 9), py + t]);
    }
    const path = (o = 0) => { g.beginPath(); P.forEach(([a, b], n) => { const q = side === 'N' ? [a, b + o] : side === 'S' ? [a, b - o] : side === 'W' ? [a + o, b] : [a - o, b]; if (n) g.lineTo(...q); else g.moveTo(...q); }); };
    const close = () => { if (side === 'N') { g.lineTo(px + T, py); g.lineTo(px, py); } else if (side === 'S') { g.lineTo(px + T, py + T); g.lineTo(px, py + T); } else if (side === 'W') { g.lineTo(px, py + T); g.lineTo(px, py); } else { g.lineTo(px + T, py + T); g.lineTo(px + T, py); } g.closePath(); };
    path(9); close(); g.fillStyle = `rgba(${L.deep},0.5)`; g.fill();
    path(); close();
    const gr = side === 'N' ? g.createLinearGradient(0, py, 0, py + h + 6) : null;
    if (gr) { gr.addColorStop(0, L.wall[0]); gr.addColorStop(1, L.wall[1]); }
    g.fillStyle = gr ?? '#4a3f4c'; g.fill();
    path(); g.strokeStyle = `rgba(${L.shallow},0.62)`; g.lineWidth = 1.8; g.stroke();
  };
  if (N) bank(17, 'N'); if (W) bank(8, 'W'); if (E) bank(7, 'E'); if (S) bank(6, 'S');
}

/** 水のマスごとの流れの向き：0 とどまる・1 東へ・2 南へ（水路の長いほう） */
const flows = new WeakMap();
function flowOf(map) {
  let f = flows.get(map);
  if (f) return f;
  flows.set(map, f = new Uint8Array(map.w * map.h));
  if (map.terrain !== 'aqueduct') return f;
  const run = (x, y, dx, dy) => { let n = 0; for (let k = 1; k < 12 && isWater(map, x + dx * k, y + dy * k); k++) n++; for (let k = 1; k < 12 && isWater(map, x - dx * k, y - dy * k); k++) n++; return n; };
  for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (isWater(map, x, y)) { const a = run(x, y, 1, 0), b = run(x, y, 0, 1); f[y * map.w + x] = a > b + 3 ? 1 : b > a + 3 ? 2 : 0; }
  return f;
}
const DIR = [[0, 0], [1, 0], [0, 1]];

/** 動く物：見えている水のマス cells（[x, y, x, y, …]）の上に、まとめて */
export function canalAnim(g, map, cells, T, time) {
  if (!cells.length || typeof DOMMatrix === 'undefined') return;
  const L = lookOf(map), flow = flowOf(map), lanes = [[], [], []], petals = [];
  g.save();
  for (const d of [0, 1, 2]) {   // さざ波：向きごとに 1 回ずつ
    let any = false;
    g.beginPath();
    for (let k = 0; k < cells.length; k += 2) {
      const x = cells[k], y = cells[k + 1];
      if (flow[y * map.w + x] !== d) continue;
      let x1 = x;
      while (k + 2 < cells.length && cells[k + 2] === x1 + 1 && cells[k + 3] === y && flow[y * map.w + x1 + 1] === d) { x1++; k += 2; }
      g.rect(x * T, y * T, (x1 - x + 1) * T, T);
      any = true;
    }
    if (!any) continue;
    const [fx, fy] = DIR[d];
    for (const [n, v, wx, wy] of [[0, 26, 4, 2], [1, 15, -4, 3]]) {
      const p = wavePattern(g, n, L.glint), mod = (q) => ((q % 256) + 256) % 256;
      p.setTransform(new DOMMatrix([1, 0, 0, 1, mod(time * (fx * v + wx)), mod(time * (fy * v + wy) + 3 * Math.sin(time * 0.6 + n))]));
      g.fillStyle = p; g.fill();
    }
  }
  for (let k = 0; k < cells.length; k += 2) {
    const x = cells[k], y = cells[k + 1], [fx, fy] = DIR[flow[y * map.w + x]], px = x * T, py = y * T;
    if (fx || fy) for (let j = 0; j < 2; j++) {   // 流れのすじ：上手で浮かび、下手で消える
      const u = (time * (0.42 + 0.16 * tileHash(x, y, 8231 + j)) + tileHash(y, x, 8233 + j)) % 1, off = (tileHash(x + j, y, 8235) - 0.5) * 0.5, a = Math.sin(u * Math.PI), along = (u - 0.5) * T, len = T * (0.14 + 0.2 * tileHash(x, y + j, 8237)) * a;
      const sx = px + T / 2 + fx * along + fy * off * T, sy = py + T * 0.6 + fy * along + fx * off * T * 0.7;
      lanes[a > 0.75 ? 2 : a > 0.4 ? 1 : 0].push(sx, sy, sx + fx * len, sy + fy * len);
    }
    if (L.petals && tileHash(x, y, 8241) < 0.24) {   // 流れてくる、桃色の花びら
      const u = (time * 0.11 + tileHash(y, x, 8242)) % 1, a = Math.min(1, Math.sin(u * Math.PI) * 2.4), o = (tileHash(x, y, 8243) - 0.5) * 0.34;
      petals.push(px + T / 2 + fx * (u - 0.5) * T + (fy ? o * T : 0) + Math.sin(time * 0.8 + x) * 2, py + T * 0.62 + fy * (u - 0.5) * T + (fx ? o * T * 0.6 : 0), time * 0.5 + x * 2 + y, a);
    }
    if (L.sparks) for (let j = 0; j < 2; j++) {   // 水の中の、光る粒
      const a = 0.5 + 0.5 * Math.sin(time * 0.9 + 6.28 * tileHash(x, y, 8251 + j)), sx = px + 10 + tileHash(x, y, 8253 + j) * (T - 20) + Math.sin(time * 0.4 + j + x) * 4, sy = py + 22 + tileHash(y, x, 8255 + j) * (T - 32);
      g.fillStyle = `rgba(${j ? '190,170,255' : '130,255,226'},${(0.2 + 0.5 * a).toFixed(3)})`; g.beginPath(); g.arc(sx, sy, 1.3 + a, 0, Math.PI * 2); g.fill();
    }
  }
  g.lineCap = 'round'; g.lineWidth = 1.7;
  lanes.forEach((q, n) => { if (!q.length) return; g.strokeStyle = `rgba(${L.stream},${[0.12, 0.24, 0.38][n]})`; g.beginPath(); for (let k = 0; k < q.length; k += 4) { g.moveTo(q[k], q[k + 1]); g.lineTo(q[k + 2], q[k + 3]); } g.stroke(); });
  for (let k = 0; k < petals.length; k += 4) {
    const [px, py, rot, a] = petals.slice(k, k + 4);
    g.globalAlpha = a; g.fillStyle = 'rgba(4,30,40,0.35)'; g.beginPath(); g.ellipse(px + 1.2, py + 1.6, 4, 2.2, rot, 0, Math.PI * 2); g.fill();
    g.fillStyle = k % 8 ? '#ff8cc0' : '#ffc0dc'; g.beginPath(); g.ellipse(px, py, 4, 2.2, rot, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(px - 1.2, py - 1, 1.8, 0.9);
  }
  g.restore();
}

/** 壁の口から落ちる水。その行（口のある壁の行）で、壁のすぐあとに */
export function drawFalls(F, row) {
  const { g, map, T, camX, camYt, time } = F;
  for (const q of map.own?.inlets ?? []) {
    if (q.y - 1 !== row || q.x + q.w < F.xa || q.x > F.xb || !map.explored[q.y * map.w + q.x + (q.w >> 1)] || domainCovers(map, q.x, q.y - 1)) continue;
    F.glFlush();
    const cx = (q.x + q.w / 2) * T - camX, y = q.y * T - camYt, hw = q.w * T * 0.33, sill = 78, spring = sill + 26, G = (x, yy, h) => persp.ground(x, yy, h), o = G(cx, y, 0);
    if (o.z != null && o.z <= 40) continue;
    const s = o.s, arc = (r, k0 = 0, k1 = 12) => Array.from({ length: k1 - k0 + 1 }, (_, k) => { const a = Math.PI - ((k + k0) / 12) * Math.PI; return G(cx + Math.cos(a) * r, y + 1, spring + Math.sin(a) * r); });
    g.save();
    g.globalAlpha = F.farFade(row) * (map.visible[q.y * map.w + q.x + (q.w >> 1)] ? 1 : 0.6);
    // 口：石のアーチと、奥の闇
    poly(g, [G(cx - hw - 13, y + 1, sill - 12), ...arc(hw + 13), G(cx + hw + 13, y + 1, sill - 12)], '#2c3f49');
    for (let k = 0; k < 12; k++) { const a = arc(hw + 12, k, k + 1), b = arc(hw, k, k + 1), c = 150 + 34 * tileHash(k, q.x, 8261) - 26 * Math.abs(k - 4) / 8; poly(g, [a[0], a[1], b[1], b[0]], `rgb(${Math.round(c * 0.86)},${Math.round(c)},${Math.round(c * 1.04)})`); g.strokeStyle = 'rgba(8,22,30,0.6)'; g.lineWidth = Math.max(0.6, 1.2 * s); g.beginPath(); g.moveTo(a[0].x, a[0].y); g.lineTo(b[0].x, b[0].y); g.stroke(); }
    for (const d of [-1, 1]) { poly(g, [G(cx + d * (hw + 12), y + 1, spring), G(cx + d * hw, y + 1, spring), G(cx + d * hw, y + 1, sill), G(cx + d * (hw + 12), y + 1, sill)], d < 0 ? '#93a9b1' : '#7e949d'); }
    const hole = [G(cx - hw, y + 1, sill), ...arc(hw), G(cx + hw, y + 1, sill)], dark = g.createLinearGradient(0, G(cx, y, spring + hw).y, 0, G(cx, y, sill).y);
    dark.addColorStop(0, '#04090d'); dark.addColorStop(1, '#0e3038');
    poly(g, hole, dark);
    const key = G(cx, y + 2, spring + hw + 7);   // かなめ石の、桃色のハート
    g.fillStyle = '#5d2a48'; heartPath(g, key.x, key.y, 11 * s); g.fill(); g.fillStyle = '#ff7ab8'; heartPath(g, key.x, key.y - s, 8 * s); g.fill(); g.fillStyle = 'rgba(255,240,248,0.8)'; g.fillRect(key.x - 4 * s, key.y - 4 * s, 2.4 * s, 2 * s);
    // 受けの石（口の下の、張り出し）
    poly(g, [G(cx - hw - 6, y, sill), G(cx + hw + 6, y, sill), G(cx + hw + 6, y + 11, sill), G(cx - hw - 6, y + 11, sill)], '#a9c0c6');
    poly(g, [G(cx - hw - 6, y + 11, sill), G(cx + hw + 6, y + 11, sill), G(cx + hw + 6, y + 11, sill - 9), G(cx - hw - 6, y + 11, sill - 9)], '#4c626c');
    // 落ちる水の幕
    const wh = hw - 5, fall = (t) => ({ yy: y + 9 + 21 * Math.sqrt(t), h: sill + 3 - (sill + 6) * t * (0.55 + 0.45 * t) }), edge = (d) => Array.from({ length: 8 }, (_, k) => { const t = k / 7, f = fall(t); return G(cx + d * (wh - 3 * Math.sin(t * 3)), f.yy, f.h); });
    const a0 = edge(-1), b0 = edge(1), gr = g.createLinearGradient(0, a0[0].y, 0, a0[7].y);
    gr.addColorStop(0, 'rgba(120,214,216,0.72)'); gr.addColorStop(0.3, 'rgba(190,244,244,0.8)'); gr.addColorStop(1, 'rgba(240,255,255,0.94)');
    poly(g, [G(cx - wh, y - 2, sill + 3), G(cx + wh, y - 2, sill + 3), ...b0, ...a0.reverse()], gr);
    g.lineCap = 'round';
    for (let k = 0, n = Math.round(wh / 4); k < n; k++) {   // 流れ落ちる筋
      const u = (time * (1.1 + 0.4 * tileHash(k, 1, 8262)) + tileHash(k, 2, 8262)) % 1, p = fall(u), e = fall(Math.min(1, u + 0.16)), xx = cx + ((k + 0.5) / n - 0.5) * 2 * (wh - 4), A = G(xx, p.yy, p.h), B = G(xx, e.yy, e.h);
      g.strokeStyle = k % 3 ? 'rgba(255,255,255,0.62)' : 'rgba(90,186,196,0.5)'; g.lineWidth = Math.max(0.8, (1.2 + 1.6 * tileHash(k, 3, 8262)) * s);
      g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(B.x, B.y); g.stroke();
    }
    // 落ちた所：泡・輪・しぶき
    const land = G(cx, y + 34, 0);
    for (let k = 0; k < 4; k++) { const u = (time / 2.4 + k / 4) % 1; g.strokeStyle = `rgba(230,255,255,${(0.5 * (1 - u)).toFixed(3)})`; g.lineWidth = Math.max(0.8, 1.8 * s); g.beginPath(); g.ellipse(land.x, land.y + 9 * u * s, (wh + 26 * u) * s, (7 + 17 * u) * s, 0, 0, Math.PI * 2); g.stroke(); }
    for (let k = 0; k < 16; k++) { const u = tileHash(k, 4, 8263), w = Math.sin(time * 3.1 + k * 1.9); g.fillStyle = `rgba(246,255,255,${(0.55 + 0.25 * w).toFixed(3)})`; g.beginPath(); g.ellipse(land.x + (u - 0.5) * 2 * wh * s, land.y + (tileHash(k, 5, 8263) - 0.4) * 9 * s, (4 + 3 * tileHash(k, 6, 8263) + w) * s, 2.8 * s, 0, 0, Math.PI * 2); g.fill(); }
    for (let k = 0; k < 9; k++) { const u = (time * 0.9 + tileHash(k, 7, 8263)) % 1, p = G(cx + (tileHash(k, 8, 8263) - 0.5) * 2.3 * wh, y + 34, 26 * Math.sin(u * Math.PI)); g.fillStyle = `rgba(236,255,255,${(0.7 * (1 - u)).toFixed(3)})`; g.beginPath(); g.arc(p.x, p.y, 1.5 * s, 0, Math.PI * 2); g.fill(); }
    const mist = g.createRadialGradient(land.x, land.y - 8 * s, 2, land.x, land.y - 8 * s, (wh + 34) * s);
    mist.addColorStop(0, 'rgba(214,250,250,0.3)'); mist.addColorStop(1, 'rgba(214,250,250,0)');
    g.fillStyle = mist; g.fillRect(land.x - (wh + 34) * s, land.y - 46 * s, (wh + 34) * 2 * s, 80 * s);
    g.restore();
  }
}
