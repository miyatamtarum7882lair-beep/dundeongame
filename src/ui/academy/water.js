// File: src/ui/academy/water.js
// 学園の水（2026-12-31）：臨海の浜の海・裏庭の池・プール
//   前は、東洋の町の湖の絵（夜の紺色の板）を 1 マスずつ貼っていて、夕焼けの空の下で、水だけが灰色に沈んでいた
//   いまは、止まった水を 1 枚の模様にして（seaCell など。床の絵といっしょに覚える）、その上に、動く物を、見えている水ぜんぶに 1 回で重ねる（waterAnim）：
//     さざ波の線 2 枚（ちがう向きへ、ゆっくり）・空の色（遠くほど濃く映る）・海は、砂の上へ寄せて引く波（6 秒に 1 回）
//   海は、地図の外まで続く（seaFog・isSea）。水平線と日の光の道は、空の絵（ui/atmosphere.js の horizon: 'sea'）がもともと持っている
import { canMake } from '../../core/util.js';
import { art } from '../dungeonRealism.js';
import { gpuCache } from '../gpuReset.js';
import { tileHash } from '../mapRealism.js';
import { TILE, DECO } from '../../dungeon/tiles.js';
import { pondLife } from './life.js';

const WET = new Set([DECO.LAKE, DECO.POOLW]);
const N = 128, S = 256;   // 模様の細かさと、くり返しの大きさ（2 倍で貼る。ドット絵の粗さに合わせる）
const rgbOf = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };

/** くり返しても継ぎ目の出ない、波の高さ（0〜1）。fx・fy：横と縦の細かさ（横に長い波は、fx を小さく） */
function field(seed, fx, fy) {
  const W = [];
  for (let k = 0; k < 9; k++) W.push([Math.round((tileHash(k, seed, 9701) - 0.5) * 2 * fx), 1 + Math.floor(tileHash(k, seed, 9702) * fy), tileHash(k, seed, 9703) * 6.283, 0.5 + tileHash(k, seed, 9704)]);
  const out = new Float32Array(N * N);
  let lo = 1e9, hi = -1e9;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0;
    for (const [kx, ky, ph, a] of W) v += a * Math.sin(((kx * x + ky * y) / N) * 6.28319 + ph);
    out[y * N + x] = v; lo = Math.min(lo, v); hi = Math.max(hi, v);
  }
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / (hi - lo);
  return out;
}
/** 点ごとに塗って、2 倍に */
function plot(g, colOf) {
  const c = document.createElement('canvas');
  c.width = c.height = N;
  const cg = c.getContext('2d'), im = cg.createImageData(N, N);
  for (let i = 0; i < N * N; i++) { const q = colOf(i); if (!q) continue; im.data[i * 4] = q[0]; im.data[i * 4 + 1] = q[1]; im.data[i * 4 + 2] = q[2]; im.data[i * 4 + 3] = q[3] ?? 255; }
  cg.putImageData(im, 0, 0);
  g.imageSmoothingEnabled = false;
  g.drawImage(c, 0, 0, S, S);
}

/** 水の種類：c 深い所から浅い所の 4 色・fx・fy 波の細かさ・glint 線の色 2 つ・sky 空の映る濃さ・inset 岸の石やふちの幅（北・南・西・東。そこには線を流さない） */
const KIND = {
  sea: { c: ['#2c4f7c', '#325887', '#3b6594', '#4b78a4'], fx: 2, fy: 13, glint: [[255, 236, 224], [255, 184, 206]], ga: [104, 84], sky: 0.44, v: [[4, 5], [-3, 7]] },
  pond: { c: ['#0c3c5c', '#10496c', '#17597c', '#2b7596'], fx: 3, fy: 6, glint: [[236, 244, 250], [255, 196, 212]], ga: [58, 48], sky: 0.34, v: [[2.5, 1.5], [-2, 2]], inset: [18, 8, 9, 9] },
  pool: { c: ['#2b9ec0', '#33a9ca', '#3db5d4', '#52c4de'], fx: 5, fy: 6, glint: [[232, 254, 255], [255, 214, 230]], ga: [94, 50], sky: 0.34, v: [[3, 4], [-4, 2.5]], net: true, inset: [15, 3, 3, 3] }
};
const still = (id) => art(`acaWater:${id}`, S, S, (g) => {
  const K = KIND[id], a = field(3, K.fx, K.fy), b = field(11, K.fx + 1, K.fy + 2), C = K.c.map(rgbOf);
  plot(g, (i) => { const v = a[i] * 0.6 + b[i] * 0.4; return C[v < 0.36 ? 0 : v < 0.5 ? 1 : v < 0.64 ? 2 : 3]; });
});
/** さざ波の線（すき間は透明）。net：プールの底にゆらぐ、光の網 */
const ripple = (id, k) => art(`acaRipple:${id}:${k}`, S, S, (g) => {
  const K = KIND[id], a = field(k ? 23 : 17, K.fx, K.fy), b = field(k ? 31 : 29, K.net ? K.fx : 4, K.net ? K.fy : 5), [r, gg, bb] = K.glint[k], A = K.ga[k];
  plot(g, (i) => {
    const v = a[i];
    if (K.net) { const d = Math.min(Math.abs(v - 0.5), Math.abs(b[i] - 0.52)); return d < 0.018 ? [r, gg, bb, A] : d < 0.04 ? [r, gg, bb, A * 0.35] : null; }
    return b[i] < 0.46 ? null : v > 0.66 && v < 0.7 ? [r, gg, bb, A * Math.min(1, (b[i] - 0.46) * 7)] : v > 0.82 ? [r, gg, bb, A * 0.3] : null;   // 波がしらは、ところどころで切れる（等高線のような輪に見せない）
  });
});
const pats = gpuCache(new Map());
function pattern(g, id, src) {
  let p = pats.get(id);
  if (!p) pats.set(id, p = g.createPattern(src, 'repeat'));
  return p;
}

/** 浜の砂 1 マス（世界の座標でつながる）：ゆるい明暗と、風の筋・ところどころに貝がら。前は、2 色の市松だった */
const sandArt = () => art('acaSand', S, S, (g) => {
  const a = field(41, 4, 4), b = field(47, 3, 9), C = ['#c2a27a', '#c8a981', '#ceb088', '#d3b68f'].map(rgbOf);
  plot(g, (i) => { const v = a[i] * 0.72 + b[i] * 0.28, w = Math.abs(b[i] - 0.5) < 0.016 ? 9 : 0, q = C[v < 0.4 ? 0 : v < 0.52 ? 1 : v < 0.64 ? 2 : 3], n = (tileHash(i, 3, 9707) - 0.5) * 12; return [q[0] + n + w, q[1] + n + w, q[2] + n + w]; });
});
export function sandCell(g, T, x, y) {
  const px = x * T, py = y * T, u = ((px % S) + S) % S, v = ((py % S) + S) % S, q = tileHash(x, y, 9708);
  g.drawImage(sandArt(), u, v, T, T, px, py, T, T);
  if (q > 0.09) return;
  const cx = px + T * (0.25 + 0.5 * tileHash(y, x, 9709)), cy = py + T * (0.3 + 0.4 * tileHash(x, y, 9710));
  g.fillStyle = 'rgba(60,36,24,0.26)'; g.beginPath(); g.ellipse(cx + 1.5, cy + 2.4, 5, 2.6, 0, 0, Math.PI * 2); g.fill();
  if (q < 0.05) { g.fillStyle = q < 0.025 ? '#ffd3dd' : '#fff2e2'; g.beginPath(); g.moveTo(cx, cy + 3.4); g.arc(cx, cy, 5, Math.PI * 1.1, Math.PI * 1.9); g.closePath(); g.fill(); g.strokeStyle = 'rgba(190,120,130,0.6)'; g.lineWidth = 0.8; for (const e of [-2.6, 0, 2.6]) { g.beginPath(); g.moveTo(cx, cy + 3); g.lineTo(cx + e, cy - 4); g.stroke(); } }
  else { g.fillStyle = '#f08a78'; for (let k = 0; k < 5; k++) { const r = (k / 5) * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.ellipse(cx + Math.cos(r) * 3, cy + Math.sin(r) * 2.6, 3.4, 1.7, r, 0, Math.PI * 2); g.fill(); } g.fillStyle = '#ffc2b0'; g.fillRect(cx - 1, cy - 1, 2, 2); }   // ひとで
}

/** 止まった水 1 マス（世界の座標でつながる） */
export function stillWaterCell(g, T, x, y, id) {
  const im = still(id), px = x * T, py = y * T, u = ((px % S) + S) % S, v = ((py % S) + S) % S;
  g.drawImage(im, u, v, T, T, px, py, T, T);
}

// ---------------- 海 ----------------
const beachMap = (map) => map?.terrain === 'poolBeach';
/** 海の水か（地図の外は、いちばん近いふちのマスの続き） */
export function isSea(map, x, y) {
  const i = Math.max(0, Math.min(map.h - 1, y)) * map.w + Math.max(0, Math.min(map.w - 1, x));
  return map.tiles[i] === TILE.WALL && map.deco[i] === DECO.LAKE;
}
/** 地図の外と、まだ見ていない海（床の下地。view/floorLayer.js の floorPaper） */
export function seaFog(g, map, T, x, y, w, h) {
  if (!canMake() || !beachMap(map)) return;
  let s = 0;
  while (s < map.h && isSea(map, 0, s)) s++;   // ふちの海の、南のはし
  g.fillStyle = pattern(g, 'sea', still('sea'));
  g.fillRect(x, y, w, Math.max(0, Math.min(h, s * T - y)));
}
/** 岸の砂の行（列ごと）：海のすぐ南のマス。海が無い列は -1 */
const shores = new WeakMap();
function shoreOf(map) {
  let s = shores.get(map);
  if (s) return s;
  s = new Int16Array(map.w).fill(-1);
  for (let x = 0; x < map.w; x++) { let y = 0; while (y < map.h && (isSea(map, x, y) || map.deco[y * map.w + x] === DECO.BRIDGE)) y++; s[x] = y; }
  shores.set(map, s);
  return s;
}
/** 海の 1 マス：深い水と、砂の岸へ向かって浅くなる色 */
export function seaCell(g, map, T, x, y) {
  stillWaterCell(g, T, x, y, 'sea');
  const px = x * T, py = y * T, land = (dx, dy) => { const d = map.decoAt?.(x + dx, y + dy); return d === DECO.SAND || d === DECO.PARASOL || d === DECO.ROCK; };
  const q = (x0, y0, x1, y1) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(202,182,150,0.62)'); gr.addColorStop(0.5, 'rgba(146,178,182,0.34)'); gr.addColorStop(1, 'rgba(120,170,190,0)'); g.fillStyle = gr; g.fillRect(px, py, T, T); };
  if (land(0, 1)) q(0, py + T, 0, py);
  if (land(-1, 0)) q(px, 0, px + T * 0.7, 0);
  if (land(1, 0)) q(px + T, 0, px + T * 0.3, 0);
  if (!land(0, 1)) for (const s of [-1, 1]) if (land(s, 1) && !land(s, 0)) { const X = s < 0 ? px : px + T, gr = g.createRadialGradient(X, py + T, 0, X, py + T, T * 0.7); gr.addColorStop(0, 'rgba(202,182,150,0.55)'); gr.addColorStop(1, 'rgba(120,170,190,0)'); g.fillStyle = gr; g.fillRect(px, py, T, T); }
  if (map.decoAt?.(x, y - 1) === DECO.BRIDGE || map.decoAt?.(x - 1, y) === DECO.BRIDGE || map.decoAt?.(x + 1, y) === DECO.BRIDGE) {   // 桟橋の影
    const E = (x0, y0, x1, y1) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, 'rgba(8,14,34,0.6)'); gr.addColorStop(1, 'rgba(8,14,34,0)'); g.fillStyle = gr; g.fillRect(px, py, T, T); };
    if (map.decoAt?.(x, y - 1) === DECO.BRIDGE) E(0, py, 0, py + 22);
    if (map.decoAt?.(x - 1, y) === DECO.BRIDGE) E(px, 0, px + 24, 0);
    if (map.decoAt?.(x + 1, y) === DECO.BRIDGE) E(px + T, 0, px + T - 10, 0);
  }
}
/** 波の満ち引き（0〜1）：2 秒で寄せて、4 秒かけて引く */
const lap = (t) => { const u = ((t % 6) + 6) % 6 / 6; return u < 0.34 ? 1 - (1 - u / 0.34) ** 2 : 0.5 + 0.5 * Math.cos(((u - 0.34) / 0.66) * Math.PI); };
/** 寄せる波：砂の上の、うすい水の膜と、先の白い泡・ぬれた砂・引いたあとの泡の線。岸の段は、水の膜でなめらかに */
function drawWaves(g, map, T, xa, xb, time, film, over, sheen) {
  const s = shoreOf(map), x0 = Math.max(2, xa), x1 = Math.min(map.w - 3, xb);
  if (x1 < x0) return;
  const at = (x) => s[Math.max(2, Math.min(map.w - 3, x))];
  const line = [], q = T / 4;
  let top = Infinity;   // 水の面の、北のふち（岸の線の、いちばん北より上）
  for (let x = x0; x <= x1; x++) for (let k = 0; k < 4; k++) {   // 岸の線：となりの列のほうが深く入りこむ側へ、ゆるく下がる
    const u = (k + 0.5) / 4, side = u < 0.5 ? at(x - 1) : at(x + 1), e = Math.abs(u - 0.5) * 2, me = at(x);
    const d = Math.max(0, Math.min(1, side - me)) * T * e * e * 0.94;
    line.push(x * T + (k + 0.5) * q, me * T + d, time + 0.9 * Math.sin(x * 0.42 + u * 0.4) + x * 0.13);
    top = Math.min(top, me * T - T * 1.2);
  }
  g.save();
  g.beginPath();   // 砂の上だけに（桟橋・道には、かけない）
  for (let x = x0; x <= x1; x++) for (let y = at(x) - 1; y <= at(x) + 2; y++) if (y >= 0 && map.deco[y * map.w + x] === DECO.SAND) g.rect(x * T, y * T, T, T);
  g.clip();
  const path = (reach) => { g.beginPath(); g.moveTo(line[0] - q, top); g.lineTo(line[0] - q, line[1] + reach(line[2])); for (let k = 0; k < line.length; k += 3) g.lineTo(line[k], line[k + 1] + reach(line[k + 2])); const n = line.length - 3; g.lineTo(line[n] + q, line[n + 1] + reach(line[n + 2])); g.lineTo(line[n] + q, top); g.closePath(); };
  const edge = (reach, dy = 0) => { g.beginPath(); for (let k = 0; k < line.length; k += 3) { const y = line[k + 1] + reach(line[k + 2]) + dy; if (k) g.lineTo(line[k], y); else g.moveTo(line[k], y); } };
  const now = (t) => 5 + 23 * lap(t), far = () => 31;
  g.lineJoin = 'round';
  g.fillStyle = pattern(g, 'sea', still('sea')); path(() => 1); g.fill(); g.fillStyle = 'rgba(202,182,150,0.5)'; g.fill(); over(); if (sheen) { g.globalCompositeOperation = 'lighter'; g.fillStyle = `rgba(${sheen},0.34)`; g.fill(); g.globalCompositeOperation = 'source-over'; }   // 岸の段の角：波の線より外の砂は、海の色に（四角い砂の角が、外に残って見えた）
  g.fillStyle = 'rgba(78,54,58,0.11)'; path(far); g.fill(); path(() => 24); g.fill();   // ぬれた砂（ふちは 2 段）
  g.strokeStyle = 'rgba(255,250,250,0.2)'; g.lineWidth = 1.6; edge(far, -3); g.stroke();   // 引いたあとの泡の線
  g.fillStyle = `rgba(${film},0.46)`; path(now); g.fill();                         // うすい水の膜（空の色を映す）
  g.strokeStyle = 'rgba(255,255,255,0.2)'; g.lineWidth = 7; edge(now, -5); g.stroke();
  g.strokeStyle = 'rgba(255,252,250,0.86)'; g.lineWidth = 3; edge(now); g.stroke();        // 先の泡
  g.strokeStyle = 'rgba(255,240,244,0.34)'; g.lineWidth = 1.6; edge((t) => now(t) * 0.55 - 6); g.stroke();
  g.restore();
}

// ---------------- 動く所 ----------------
/**
 * 見えている水ぜんぶに：さざ波・空の色。cells：[x, y, x, y, …]。sky：地平の空の色（#rrggbb）・y0：空の色が、いちばん濃く映る奥の行・y1：消える手前の行
 */
export function waterAnim(g, map, cells, T, time, { id, sky, y0, y1, xa, xb }) {
  if (!cells.length || !canMake()) return;
  const K = KIND[id];
  g.save();
  g.beginPath();
  for (let k = 0; k < cells.length; k += 2) {
    const x = cells[k], y = cells[k + 1];
    let n = 1;
    if (K.inset) { const land = (dx, dy) => !WET.has(map.decoAt?.(x + dx, y + dy)), [a, b, c, d] = K.inset, t = land(0, -1) ? a : 0, l = land(-1, 0) ? c : 0; g.rect(x * T + l, y * T + t, T - l - (land(1, 0) ? d : 0), T - t - (land(0, 1) ? b : 0)); continue; }
    while (k + 2 < cells.length && cells[k + 2] === x + n && cells[k + 3] === y) { n++; k += 2; }
    g.rect(x * T, y * T, n * T, T);
  }
  const over = () => {   // いまの形（海のマス・岸の角）に、空の色と、さざ波を重ねる
    if (sky) {
      const gr = g.createLinearGradient(0, y0 * T, 0, y1 * T), [r, gg, b] = rgbOf(sky);
      gr.addColorStop(0, `rgba(${r},${gg},${b},${K.sky})`); gr.addColorStop(0.55, `rgba(${r},${gg},${b},${(K.sky * 0.42).toFixed(3)})`); gr.addColorStop(1, `rgba(${r},${gg},${b},${(K.sky * 0.12).toFixed(3)})`);
      g.fillStyle = gr; g.fill();
    }
    for (const k of [0, 1]) {
      const p = pattern(g, `${id}${k}`, ripple(id, k)), [vx, vy] = K.v[k];
      p.setTransform(new DOMMatrix([1, 0, 0, 1, (time * vx + 5 * Math.sin(time * 0.5 + k * 2)) % S, (time * vy) % S]));
      g.fillStyle = p;
      g.fill();
    }
  };
  over();
  g.restore();
  if (id === 'sea') { const q = sky ? rgbOf(sky) : [160, 180, 200]; drawWaves(g, map, T, xa, xb, time, [150, 178, 196].map((v, k) => Math.round(v + (q[k] - v) * 0.5)).join(','), over, sky ? q.map((v) => v >> 1).join(',') : null); }
}
/** まだ見ていない海と、地図の外の海にも、見えている海と同じ照り返し（ui/atmosphere.js の waterLight は、見た所だけ。前は、地図のはしで、海の色がまっすぐ切れて、赤い帯に見えた） */
function farSheen(g, map, cells, T, sky) {
  const c = rgbOf(sky).map((v) => v >> 1);
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = `rgba(${c.join(',')},0.34)`;
  g.beginPath();
  for (let k = 0; k < cells.length; k += 2) { const x = cells[k], y = cells[k + 1]; if (x < 0 || y < 0 || x >= map.w || y >= map.h || !map.explored[y * map.w + x]) g.rect(x * T, y * T, T, T); }
  g.fill();
  g.restore();
}
/** コースロープ（大きいプール）：水面に浮いて、ゆっくりゆれる。赤と白の浮き */
function poolRopes(g, pools, T, time, ya, yb) {
  g.save();
  g.lineWidth = 4;
  for (const P of pools) if (P.w >= 14) for (let y = P.y + 2; y < P.y + P.h; y += 2) {
    if (y < ya - 1 || y > yb + 1) continue;
    const line = (dy) => { g.beginPath(); for (let k = 0; k <= P.w * 2; k++) { const px = P.x * T + 3 + ((P.w * T - 6) * k) / (P.w * 2), py = y * T + dy + 1.8 * Math.sin(time * 0.9 + k * 0.55 + y); if (k) g.lineTo(px, py); else g.moveTo(px, py); } g.stroke(); };
    g.setLineDash([]); g.strokeStyle = 'rgba(8,50,84,0.34)'; line(4);
    g.strokeStyle = '#f4f6fa'; line(0);
    g.setLineDash([12, 20]); g.strokeStyle = '#f06a8a'; line(0);
  }
  g.restore();
}
/** 海のマスの一覧（地図の外・まだ見ていない所も） */
export function seaCells(map, xa, xb, ya, yb) {
  const out = [];
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) if (isSea(map, x, y)) out.push(x, y);
  return out;
}

/** 見えている水の、動く所をまとめて（view/floorLayer.js から 1 回）。moving.sea・pond・pool：cityFloorCell が集めたマス */
export function academyWaterAnim(g, F) {
  const { map, T, time, A, moving, xa, xb, ya, yb } = F, sky = A?.sky?.[2] ?? null, hy = F.hr?.y ?? (ya + yb) / 2;
  const o = { sky, y0: ya + 1, y1: hy + 1, xa, xb };
  if (beachMap(map)) { const cells = seaCells(map, xa, xb, ya, yb); waterAnim(g, map, cells, T, time, { ...o, id: 'sea' }); if (sky) farSheen(g, map, cells, T, sky); }
  if (moving.acaPond.length) { waterAnim(g, map, moving.acaPond, T, time, { ...o, sky: A?.sky?.[0] ?? sky, id: 'pond' }); pondLife(g, map, moving.acaPond, T, time); }
  if (moving.acaPool.length) waterAnim(g, map, moving.acaPool, T, time, { ...o, id: 'pool' });
  if (moving.acaPool.length && map.district?.pools) poolRopes(g, map.district.pools, T, time, ya, yb);
}
/** そのマスの水の種類（学園だけ。無ければ null） */
export const academyWaterOf = (terrain, deco) => (deco === DECO.POOLW ? 'pool' : deco === DECO.LAKE ? (terrain === 'poolBeach' ? 'sea' : 'pond') : null);
