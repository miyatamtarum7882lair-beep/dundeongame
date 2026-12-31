// File: src/ui/life/river.js
// 川と堀の水面（2026-12-31）：止まった絵（色・浅瀬・岸・睡蓮）は 1 回だけ描いて覚え、動く物は、見えている水をまとめて 1 回で
//   色は、その階の時刻の空を少し映す（前は、西日でも満月でも、同じ青だった）
//   動く物：さざ波・流れのすじ（川だけ。いつも同じ向き）・橋の杭のうしろの泡・岸の泡・葦・雨の輪
import { TILE, DECO } from '../../dungeon/tiles.js';
import { art } from '../dungeonRealism.js';
import { tileHash } from '../mapRealism.js';
import { winSky } from '../atmosphere.js';

const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mix = (a, b, k) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
const isWater = (map, x, y) => x >= 0 && y >= 0 && x < map.w && y < map.h && map.tiles[y * map.w + x] === TILE.WALL && map.decoAt?.(x, y) === DECO.WATER;
/** 岸のある側（北 1・西 2・東 4・南 8）と、となりの橋（16〜128） */
export function riverEdges(map, x, y) {
  let m = 0;
  [[0, -1], [-1, 0], [1, 0], [0, 1]].forEach(([dx, dy], k) => {
    if (isWater(map, x + dx, y + dy)) return;
    m |= (map.decoAt?.(x + dx, y + dy) === DECO.BRIDGE ? 16 : 1) << k;
  });
  return m;
}
/** 水の、もとの色：空の色を少し混ぜてから、鮮やかさをもどす（混ぜただけだと、西日の階で、灰色ににごる） */
export function riverTone() {
  const sky = winSky.on ? hex(winSky.sky[1]) : [26, 32, 84], c = mix([40, 102, 156], sky, 0.18), m = (c[0] + c[1] + c[2]) / 3;
  const night = Math.max(0, Math.min(1, (0.5 - (sky[0] + sky[1] + sky[2]) / 765) / 0.3));   // 暗い空ほど、沈んだ色に（前は、満月の庭の堀が、昼の海のような青だった）
  return c.map((v) => Math.max(0, Math.min(255, Math.round((m + (v - m) * (1.32 - 0.5 * night)) * (1 - 0.34 * night)))));
}
/** さざ波の照り：地平の空の色（西日なら金色・夜なら青白い） */
const glint = () => mix([222, 240, 255], winSky.on ? hex(winSky.sky[2]) : [150, 150, 210], 0.42).join(',');
/** 川の流れの向き（堀・池は null）。川は、地図の長いほうへ横切る（dungeon/meadowTerrains.js の carveRiver） */
export const flowOf = (map) => (map.terrain !== 'riverside' ? null : map.w < map.h ? { x: 0, y: 1 } : { x: 1, y: 0 });

/** 止まった絵 1 マス */
export function paintRiver(g, map, x, y, T) {
  const px = x * T, py = y * T, m = riverEdges(map, x, y), [N, W, E, S] = [1, 2, 4, 8].map((b) => m & b), tone = riverTone();
  g.fillStyle = `rgb(${tone.join(',')})`;
  g.fillRect(px, py, T, T);
  g.save();
  g.beginPath(); g.rect(px, py, T, T); g.clip();
  const band = (x0, y0, x1, y1, c, a) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, `rgba(${c},${a})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(px, py, T, T); };
  const shallow = mix(tone, [150, 214, 220], 0.55).join(',');   // 岸ぎわの浅瀬：底の砂が、すけて明るい
  if (N) band(px, py, px, py + 26, shallow, 0.5);
  if (S) band(px, py + T, px, py + T - 20, shallow, 0.42);
  if (W) band(px, py, px + 22, py, shallow, 0.46);
  if (E) band(px + T, py, px + T - 22, py, shallow, 0.46);
  const under = '6,16,34';   // 橋の影
  if (m & 16) band(px, py, px, py + 30, under, 0.5);
  if (m & 128) band(px, py + T, px, py + T - 12, under, 0.4);
  if (m & 32) band(px, py, px + 24, py, under, 0.46);
  if (m & 64) band(px + T, py, px + T - 14, py, under, 0.4);
  if (N || S || W || E) {
    for (let k = 0; k < 7; k++) {   // 底の小石（岸のそばだけ）
      const u = tileHash(x, y, 9761 + k), v = tileHash(y, x, 9771 + k), d = 6 + 13 * v;
      const at = N ? [px + u * T, py + d] : S ? [px + u * T, py + T - d] : W ? [px + d, py + u * T] : [px + T - d, py + u * T];
      g.fillStyle = `rgba(${k % 2 ? '214,204,180' : '70,66,78'},0.3)`;
      g.beginPath(); g.ellipse(at[0], at[1], 2.6 + 1.6 * v, 1.6 + u, u * 3, 0, Math.PI * 2); g.fill();
    }
    if (tileHash(x, y, 841) < 0.32 && !(m & 240)) {   // 睡蓮の葉と、桃色の花
      const cx = px + T * (0.25 + 0.5 * tileHash(x, y, 842)), cy = py + T * (0.3 + 0.4 * tileHash(x, y, 843));
      g.fillStyle = 'rgba(8,24,30,0.4)'; g.beginPath(); g.ellipse(cx + 1.5, cy + 2.5, 10, 5.4, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#3f8a4a'; g.beginPath(); g.moveTo(cx, cy); g.ellipse(cx, cy, 10, 5.4, 0, 0.35, Math.PI * 2 - 0.35); g.closePath(); g.fill();
      g.strokeStyle = 'rgba(170,226,150,0.45)'; g.lineWidth = 1; for (const t of [2.2, 3.1, 4]) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(t) * 8, cy + Math.sin(t) * 4.2); g.stroke(); }
      if (tileHash(x, y, 844) < 0.5) {
        for (let p = 0; p < 6; p++) { const t = (p / 6) * Math.PI * 2; g.fillStyle = p % 2 ? '#ffb0d8' : '#ff7ab8'; g.beginPath(); g.ellipse(cx + 2 + Math.cos(t) * 3, cy - 1.5 + Math.sin(t) * 1.9, 2.8, 1.6, t, 0, Math.PI * 2); g.fill(); }
        g.fillStyle = '#ffe36b'; g.fillRect(cx + 1.2, cy - 2.4, 1.8, 1.8);
      }
    }
  }
  g.restore();
  // 土手：ぬれた土のへりと、水面に落ちる影
  const edge = (on, fx, fy, fw, fh, sx, sy, sw, sh) => {
    if (!on) return;
    g.fillStyle = 'rgba(8,24,44,0.34)'; g.fillRect(sx, sy, sw, sh);
    g.fillStyle = '#54422a'; g.fillRect(fx, fy, fw, fh);
    g.fillStyle = 'rgba(206,196,176,0.3)'; if (fw > fh) g.fillRect(fx, sy > fy ? fy + fh - 1 : fy, fw, 1); else g.fillRect(sx > fx ? fx + fw - 1 : fx, fy, 1, fh);   // ぬれた照り
  };
  edge(N, px, py, T, 6, px, py + 6, T, 8);
  edge(W, px, py, 6, T, px + 6, py, 6, T);
  edge(E, px + T - 5, py, 5, T, px + T - 9, py, 4, T);
  edge(S, px, py + T - 4, T, 4, px, py + T - 7, T, 3);
}

/** さざ波の、くり返す絵（横に長い弧の並び） */
const TILE_W = 256;
const waves = (n, c) => art(`riverwave:${n}:${c}`, TILE_W, TILE_W, (g) => {
  g.lineCap = 'round';
  for (let k = 0; k < 40; k++) {
    const x = tileHash(k, n, 9781) * TILE_W, y = tileHash(n, k, 9782) * TILE_W, l = 22 + 44 * tileHash(k, n, 9783), b = 0.8 + 1.8 * tileHash(k, n, 9784);
    g.strokeStyle = `rgba(${n ? '150,204,232' : c},${(0.1 + 0.2 * tileHash(k, n, 9785)).toFixed(3)})`;
    g.lineWidth = 1.1 + 0.9 * tileHash(k, n, 9786);
    for (const ox of [-TILE_W, 0, TILE_W]) for (const oy of [-TILE_W, 0, TILE_W]) { g.beginPath(); g.moveTo(x + ox - l / 2, y + oy); g.quadraticCurveTo(x + ox, y + oy - b * 2, x + ox + l / 2, y + oy); g.stroke(); }
  }
});
const pats = new WeakMap();
function pattern(g, n, c) {
  let m = pats.get(g);
  if (!m || m.c !== c) pats.set(g, m = Object.assign([], { c }));
  return (m[n] ??= g.createPattern(waves(n, c), 'repeat'));
}

export { pattern as wavePattern };   // 地下水路も同じさざ波（ui/terrains/canal.js。2026-12-31）

/** 動く物：見えている水のマス cells（[x, y, x, y, …]）の上に。rain：雨の強さ（0〜1） */
export function riverAnim(g, map, cells, T, time, rain = 0) {
  if (!cells.length || typeof DOMMatrix === 'undefined') return;
  const flow = flowOf(map);
  g.save();
  g.beginPath();
  for (let k = 0; k < cells.length; k += 2) {
    const x = cells[k], y = cells[k + 1];
    let x1 = x;
    while (k + 2 < cells.length && cells[k + 2] === x1 + 1 && cells[k + 3] === y) { x1++; k += 2; }
    g.rect(x * T, y * T, (x1 - x + 1) * T, T);
  }
  const mod = (v) => ((v % TILE_W) + TILE_W) % TILE_W, shine = glint();
  for (const [n, vx, vy] of flow ? [[0, flow.x * 30 + 3, flow.y * 30 + 2], [1, flow.x * 17 - 4, flow.y * 17 + 3]] : [[0, 5, 2.4], [1, -3.6, 3]]) {
    const p = pattern(g, n, shine);
    p.setTransform(new DOMMatrix([1, 0, 0, 1, mod(time * vx), mod(time * vy + 3 * Math.sin(time * 0.6 + n))]));
    g.fillStyle = p;
    g.fill();
  }
  g.clip();
  g.lineCap = 'round';
  const lanes = [[], [], []];   // 濃さごとに、まとめて 1 本の線に
  for (let k = 0; k < cells.length; k += 2) {
    const x = cells[k], y = cells[k + 1], px = x * T, py = y * T, m = riverEdges(map, x, y);
    if (flow) for (let j = 0; j < 2; j++) {   // 流れのすじ：上手で浮かび、下手で消える
      const u = (time * (0.5 + 0.18 * tileHash(x, y, 9791 + j)) + tileHash(y, x, 9793 + j)) % 1, off = (tileHash(x + j, y, 9795) - 0.5) * 0.84, a = Math.sin(u * Math.PI), along = (u - 0.5) * 1.5 * T, len = T * (0.16 + 0.24 * tileHash(x, y + j, 9797));
      const sx = px + T / 2 + flow.x * along + flow.y * off * T, sy = py + T / 2 + flow.y * along + flow.x * off * T;
      lanes[a > 0.75 ? 2 : a > 0.4 ? 1 : 0].push(sx, sy, sx + flow.x * len, sy + flow.y * len);
    }
    if (flow && (flow.x ? m & 32 : m & 16)) for (const s of [0.24, 0.76]) for (let j = 0; j < 3; j++) {   // 橋の杭のうしろ：八の字の泡
      const u = (time * 0.7 + j / 3 + s) % 1, d = (0.06 + 0.7 * u) * T, w = (2 + 11 * u);
      g.strokeStyle = `rgba(236,246,255,${(0.42 * (1 - u)).toFixed(3)})`;
      g.lineWidth = 2 - u;
      g.beginPath();
      if (flow.x) { g.moveTo(px + d + 8, py + s * T - w); g.quadraticCurveTo(px + d, py + s * T, px + d + 8, py + s * T + w); } else { g.moveTo(px + s * T - w, py + d + 8); g.quadraticCurveTo(px + s * T, py + d, px + s * T + w, py + d + 8); }
      g.stroke();
    }
    if (m & 15) {   // 岸の白い泡：寄せては返す
      const w = Math.sin(time * 1.1 + x * 0.8 + y * 0.6);
      g.fillStyle = `rgba(224,242,255,${(0.24 + 0.13 * w).toFixed(3)})`;
      if (m & 1) g.fillRect(px, py + 8 + 2.4 * w, T, 1.8);
      if (m & 8) g.fillRect(px, py + T - 7 - 2.4 * w, T, 1.6);
      if (m & 2) g.fillRect(px + 8 + 2.4 * w, py, 1.8, T);
      if (m & 4) g.fillRect(px + T - 9 - 2.4 * w, py, 1.8, T);
      if (m & 7 && !(m & 240) && tileHash(x, y, 851) < 0.42) reeds(g, x, y, px, py, m, T, time);
    }
  }
  lanes.forEach((L, n) => {
    if (!L.length) return;
    g.strokeStyle = `rgba(${shine},${[0.12, 0.24, 0.36][n]})`;
    g.lineWidth = 1.7;
    g.beginPath();
    for (let k = 0; k < L.length; k += 4) { g.moveTo(L[k], L[k + 1]); g.lineTo(L[k + 2], L[k + 3]); }
    g.stroke();
  });
  if (rain > 0) rings(g, cells, T, time, rain);
  g.restore();
}
/** 葦：北と、左右の岸に */
function reeds(g, x, y, px, py, m, T, time) {
  for (let k = 0; k < 5; k++) {
    const rx = px + 4 + tileHash(x, y, 852 + k) * (T - 8), ry = m & 1 ? py + 6 : py + T * 0.5, hh = 9 + tileHash(x, y, 860 + k) * 9, sway = Math.sin(time * 1.1 + k + x) * 3;
    g.strokeStyle = '#4a7a3a'; g.lineWidth = 1.4;
    g.beginPath(); g.moveTo(rx, ry + hh); g.quadraticCurveTo(rx + sway * 0.4, ry + hh / 2, rx + sway, ry); g.stroke();
    if (k % 2 === 0) { g.fillStyle = '#7a4a2a'; g.fillRect(rx + sway - 1, ry - 4, 2.6, 6); }
  }
}
/** 雨の輪：水のマスのどこかに、つぎつぎに */
function rings(g, cells, T, time, rain) {
  const n = Math.min(40, Math.round((cells.length / 2) * rain * 1.1));
  for (let k = 0; k < n; k++) {
    const t = time * 1.15 + tileHash(k, 3, 9801), slot = Math.floor(t), u = t - slot, c = Math.floor(tileHash(slot, k, 9802) * (cells.length / 2)) * 2;
    const cx = (cells[c] + 0.12 + 0.76 * tileHash(k, slot, 9803)) * T, cy = (cells[c + 1] + 0.12 + 0.76 * tileHash(slot + k, k, 9804)) * T;
    g.strokeStyle = `rgba(226,242,255,${(0.5 * (1 - u)).toFixed(3)})`;
    g.lineWidth = 1.5 - 0.7 * u;
    g.beginPath(); g.ellipse(cx, cy, 3 + 13 * u, 2.4 + 9 * u, 0, 0, Math.PI * 2); g.stroke();
  }
}
