// File: src/ui/east/strings.js
// 東洋の町の、提灯の綱（2026-12-31）：小さな紙の提灯（赤と白。桜の道は、桃色のぼんぼり）が、綱ごと、ゆっくりゆれる。桜の道では、木から木へも渡す
//   前は、繁華街の桃色の電球とハートが、そのまま下がり、店の板の間・座敷・屋根の橋にも渡っていた（ui/street3d.js の streetSpans で、外の低い地面だけに）
import { DECO, TILE } from '../../dungeon/tiles.js';
import { art } from '../dungeonRealism.js';
import { tileHash } from '../mapRealism.js';
import { domainCovers } from '../domain/cover.js';
import { breezeAt } from './breeze.js';
import { hump, rope, stick } from './kit.js';

const TAU = Math.PI * 2, H = 122, SAG = 13;
const PAPER = { red: ['#8e2026', '#e8503c', '#ffb48a', '255,140,96'], white: ['#b08c66', '#ffe6bc', '#fffbea', '255,214,150'], pink: ['#b0527c', '#ff9cc4', '#ffe6f0', '255,170,206'] };
/** 紙の提灯（絵 44 × 56。上の輪が (22, 6)） */
export const lantern = (kind) => art(`eastlantern:${kind}`, 44, 56, (g) => {
  const [edge, body, mid, glow] = PAPER[kind];
  const gr = g.createRadialGradient(22, 30, 4, 22, 30, 22);
  gr.addColorStop(0, `rgba(${glow},0.5)`); gr.addColorStop(1, `rgba(${glow},0)`);
  g.fillStyle = gr; g.fillRect(0, 8, 44, 44);
  g.fillStyle = '#1c1214'; g.fillRect(21.2, 4, 1.6, 9); g.fillRect(16, 13, 12, 3); g.fillRect(17, 43, 10, 3);
  const lg = g.createLinearGradient(10, 0, 34, 0);
  lg.addColorStop(0, edge); lg.addColorStop(0.28, body); lg.addColorStop(0.5, mid); lg.addColorStop(0.74, body); lg.addColorStop(1, edge);
  g.fillStyle = lg;
  g.beginPath(); g.ellipse(22, 29.5, 11.5, 14, 0, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(60,16,20,0.26)'; g.lineWidth = 0.9;
  for (let k = -3; k <= 3; k++) { const y = 29.5 + k * 3.7, w = 11.3 * Math.sqrt(Math.max(0, 1 - ((k * 3.7) / 14) ** 2)); g.beginPath(); g.moveTo(22 - w, y); g.quadraticCurveTo(22, y + 1.6, 22 + w, y); g.stroke(); }
  g.fillStyle = '#c8323c'; g.fillRect(21.4, 46, 1.2, 7);   // 房
});

const cache = new WeakMap();
/** 桜の道：小道をまたいで、桜から桜へ渡す綱（10 本まで。木のこずえの中から出る） */
function treeSpans(map) {
  let L = cache.get(map);
  if (L) return L;
  cache.set(map, L = []);
  const trees = [];
  for (let i = 0; i < map.deco.length; i++) if (map.deco[i] === DECO.SAKURA) trees.push({ x: i % map.w, y: Math.floor(i / map.w) });
  const all = [];
  for (const a of trees) for (const b of trees) {
    const dx = b.x - a.x, dy = Math.abs(b.y - a.y);
    if (dx < 4 || dx > 7 || dy > 1) continue;
    let way = 0, ok = true;
    for (let x = a.x + 1; x < b.x; x++) { const i = Math.round(a.y + ((b.y - a.y) * (x - a.x)) / dx) * map.w + x; if (map.tiles[i] === TILE.WALL || map.height?.[i]) ok = false; else if (map.deco[i] === DECO.PETALS) way++; }
    if (ok && way) all.push({ kind: 't', a, b, y: Math.max(a.y, b.y), x: (a.x + b.x) / 2, u: tileHash(a.x, b.y, 9891) });
  }
  all.sort((p, q) => p.u - q.u);
  for (const q of all) if (L.length < 10 && !L.some((p) => Math.abs(p.x - q.x) < 6 && Math.abs(p.y - q.y) < 5)) L.push(q);
  return L;
}

/** 綱 1 本。q：{ kind 'v' 南北に渡す・'h' 東西に渡す・'t' 木から木へ, … }・hero：主人公のマス（かかる所の綱は薄く） */
export function drawEastString(g, map, q, { terrain, T, P, camX, camY, time, hero, vis }) {
  let a, b, soft = 0;
  if (q.kind === 'v') {
    a = { x: (q.x + 0.5) * T, y: q.y0 * T }; b = { x: (q.x + 0.5) * T, y: (q.y1 + 1) * T };
    if (hero) soft = hump(Math.abs(hero.x - q.x), -9, -8, 0.9, 1.7) * hump(hero.y, q.y0 - 3.6, q.y0 - 2.6, q.y1 + 0.4, q.y1 + 1.2);
  } else if (q.kind === 'h') {
    a = { x: q.x0 * T, y: (q.y + 0.5) * T }; b = { x: (q.x1 + 1) * T, y: (q.y + 0.5) * T };
    if (hero) soft = hump(hero.x, q.x0 - 1.8, q.x0 - 0.8, q.x1 + 0.8, q.x1 + 1.8) * hump(q.y - hero.y, -1.2, -0.4, 2.6, 3.6);
  } else {
    a = { x: (q.a.x + 1.55) * T, y: (q.a.y + 0.5) * T + 20 }; b = { x: (q.b.x - 0.55) * T, y: (q.b.y + 0.5) * T + 20 };
    if (hero) soft = hump(hero.x, q.a.x, q.a.x + 1, q.b.x, q.b.x + 1) * hump(q.y - hero.y, -1.2, -0.4, 2.6, 3.6);
  }
  const al = 1 - 0.74 * soft, ph = (q.x ?? q.x0) * 1.7 + q.y * 0.9 + (q.y0 ?? 0), bz = breezeAt(map, q.x ?? q.x0, q.y ?? q.y0, time)?.k ?? 0, sw = Math.sin((time * TAU) / 4.6 + ph) + 0.35 * Math.sin((time * TAU) / 3.1 + ph * 2) + 2 * bz, L = Math.hypot(b.x - a.x, b.y - a.y) || 1, nx = -(b.y - a.y) / L, ny = (b.x - a.x) / L;
  const pt = (t) => { const m = 4 * t * (1 - t), w = sw * 2.6 * m; return P.ground(a.x + (b.x - a.x) * t + nx * w - camX, a.y + (b.y - a.y) * t + ny * w - camY, H - SAG * m); };
  const mid = pt(0.5);
  if (mid.z != null && mid.z <= 60) return;
  const N = 10, pts = [];
  for (let k = 0; k <= N; k++) pts.push(pt(k / N));
  rope(g, pts, Math.max(1, 1.3 * mid.s), '34,22,24', 0.92 * al * vis);
  const n = Math.max(3, Math.round(L / (T * 0.62)));
  for (let k = 1; k < n; k++) {
    const p = pt(k / n), kind = terrain === 'sakura' ? (k % 3 === 1 ? 'white' : 'pink') : (k + Math.round(ph)) % 2 ? 'red' : 'white', s = 0.62 * p.s;
    stick(g, lantern(kind), p.x, p.y, 44 * s, 56 * s, { v: 0.1, rot: 0.055 * Math.sin((time * TAU) / 4.2 + ph + k * 0.9) - 0.24 * bz, a: al, vis });
  }
}
/** 桜の道の、木から木への綱（その行の子と木のあと） */
export function drawTreeStrings(g, map, row, O) {
  for (const q of treeSpans(map)) {
    if (q.y !== row) continue;
    const i = q.a.y * map.w + q.a.x, j = q.b.y * map.w + q.b.x;
    if (!map.explored[i] || !map.explored[j] || domainCovers(map, Math.round(q.x), q.y)) continue;
    drawEastString(g, map, q, { ...O, vis: map.visible[i] || map.visible[j] ? 1 : 0.6 });
  }
}
/** 綱の灯り（光の場へ。ui/lampSources.js）：まん中に 1 つずつ */
export function stringLights(map, terrain, spans) {
  const out = [];
  for (const q of spans.v) out.push({ x: q.x + 0.5, y: (q.y0 + q.y1 + 1) / 2, h: 100, r: 1.5, i: 0.42, col: '255,176,116' });
  for (const q of spans.h) out.push({ x: (q.x0 + q.x1 + 1) / 2, y: q.y + 0.5, h: 100, r: 1.5, i: 0.42, col: '255,176,116' });
  if (terrain === 'sakura') for (const q of treeSpans(map)) out.push({ x: q.x + 0.5, y: q.y + 0.6, h: 100, r: 2, i: 0.6, col: '255,190,206' });
  return out;
}
