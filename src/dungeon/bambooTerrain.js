// File: src/dungeon/bambooTerrain.js
// ステージ「東洋の町」の「竹林の小道」（2026-12-31）。eastTerrains.js の EAST_BUILDERS から呼ぶ
//   竹の林（壁）の中を、曲がりくねった石畳の小道が通る。曲がり角の先は見えない
//   小道のつなぎ目は、落ち葉の広場（手水鉢・石灯籠・竹の柵・ひとむらの竹）か、畳の庵。明かりが付くのは、庵の中だけ
//   返すのは { rooms, start, info }。info.bamboo：{ huts: [{ x, y, w, h（壁もふくむ外の四角）, main, doors: [{ x, y, side }] }], glades: [{ x, y, rx, ry }] }（絵は ui/east/grove.js・hut.js）
import { TILE, DECO } from './tiles.js';
import { pruneFrom } from './terrainKit.js';
import { kit, scatter, shuffle, cheb } from './eastTerrains.js';

const COLS = 5, ROWS = 3;   // 小道のつなぎ目の目（横 × 縦）
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function buildBamboo({ w, h, tiles, deco, rnd, ri, T }) {
  const K = kit(w, h, tiles, deco), C = T.bamboo ?? {};
  const range = (k, d) => ri(...(C[k] ?? d));

  // 1. つなぎ目：目の中で、少しずらす
  const gx = (w - 8) / COLS, gy = (h - 6) / ROWS, nodes = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) nodes.push({ id: nodes.length, c, r, x: Math.round(4 + gx * (c + 0.5) + (rnd() - 0.5) * gx * 0.4), y: Math.round(3 + gy * (r + 0.5) + (rnd() - 0.5) * gy * 0.34), next: [] });
  // 2. つなぎ方：まず木の形（どこへも行ける）、そのあと回り道を 3〜4 本
  const edges = [], extra = [], root = nodes.map((_, i) => i), find = (i) => (root[i] === i ? i : (root[i] = find(root[i])));
  const all = [];
  for (const a of nodes) for (const b of nodes) if ((b.c === a.c + 1 && b.r === a.r) || (b.r === a.r + 1 && b.c === a.c)) all.push({ a, b });
  for (const e of shuffle(all, rnd)) { const p = find(e.a.id), q = find(e.b.id); if (p === q) extra.push(e); else { root[p] = q; edges.push(e); } }
  edges.push(...extra.slice(0, range('loops', [3, 4])));
  for (const { a, b } of edges) { a.next.push(b); b.next.push(a); }

  // 3. 始まりは南の列。いちばん遠いつなぎ目に、大きな庵。ほかに 1〜2 軒
  const south = nodes.filter((n) => n.r === ROWS - 1), from = south[ri(0, south.length - 1)];
  const hops = new Map([[from, 0]]);
  for (const list = [from]; list.length;) { const n = list.shift(); for (const o of n.next) if (!hops.has(o)) { hops.set(o, hops.get(n) + 1); list.push(o); } }
  const far = [...nodes].sort((a, b) => hops.get(b) - hops.get(a) || a.y - b.y);
  const homes = [far[0]];
  for (const n of shuffle(far.slice(1), rnd).sort((a, b) => a.next.length - b.next.length)) if (homes.length < range('huts', [2, 3]) && hops.get(n) > 1 && homes.every((q) => Math.abs(q.c - n.c) + Math.abs(q.r - n.r) > 1)) homes.push(n);

  // 4. 小道：なめらかに曲がる。石畳は幅 2、両わきに、でこぼこの落ち葉の土
  const stone = [];
  const trail = (a, b) => {
    const dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
    const bow = (rnd() < 0.5 ? -1 : 1) * (2.5 + rnd() * 1.8), snake = (rnd() - 0.5) * 3.2, n = Math.ceil(L * 3);
    for (let k = 0; k <= n; k++) {
      const t = k / n, o = Math.sin(t * Math.PI) * bow + Math.sin(t * Math.PI * 2) * snake;
      const x = clamp(Math.round(a.x + dx * t + nx * o), 3, w - 5), y = clamp(Math.round(a.y + dy * t + ny * o), 3, h - 5);
      stone.push([x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]);
    }
  };
  for (const { a, b } of edges) trail(a, b);
  for (const [x, y] of stone) for (const [dx, dy] of N4) if (rnd() < (C.verge ?? 0.12) && !K.isFloor(x + dx, y + dy) && x + dx > 1 && y + dy > 1 && x + dx < w - 2 && y + dy < h - 2) K.carve(x + dx, y + dy, DECO.GROVE);
  // 5. 広場：庵でないつなぎ目
  const glades = [];
  for (const n of nodes) {
    if (homes.includes(n)) continue;
    const g = { x: n.x, y: n.y, rx: ri(2, 4), ry: ri(2, 3) };
    K.ellipse(g.x, g.y, g.rx, g.ry, (x, y) => { if (x > 1 && y > 1 && x < w - 2 && y < h - 2 && !K.isFloor(x, y)) K.carve(x, y, DECO.GROVE); });
    glades.push(g);
  }
  for (const [x, y] of stone) K.carve(x, y, DECO.SANDO);

  // 6. 庵：まわりに 1 マスの庭（南は 2 マス）。南に幅 2 の口と縁側、横にもう 1 つの口
  const huts = homes.map((n, i) => {
    const main = i === 0, iw = main ? 7 : ri(5, 6), ih = main ? 4 : 3, ow = iw + 2, oh = ih + 2;
    const x = clamp(n.x - (ow >> 1), 3, w - 4 - ow), y = clamp(n.y - (oh >> 1), 3, h - 6 - oh);
    for (let yy = y - 1; yy <= y + oh + 1; yy++) for (let xx = x - 1; xx <= x + ow; xx++) if (!K.isFloor(xx, yy)) K.carve(xx, yy, DECO.GROVE);
    for (let yy = y; yy < y + oh; yy++) for (let xx = x; xx < x + ow; xx++) { if (xx === x || yy === y || xx === x + ow - 1 || yy === y + oh - 1) K.wall(xx, yy, DECO.NONE); else K.carve(xx, yy, DECO.TATAMI); }
    const dx = x + 1 + ri(1, iw - 3), side = rnd() < 0.5 ? -1 : 1, sx = side < 0 ? x : x + ow - 1, sy = y + ri(1, ih);
    const doors = [{ x: dx, y: y + oh - 1, side: 's' }, { x: dx + 1, y: y + oh - 1, side: 's' }, { x: sx, y: sy, side: side < 0 ? 'w' : 'e' }];
    for (const d of doors) K.carve(d.x, d.y, DECO.TATAMI);
    K.rect(x, y + oh, ow, 1, DECO.PLANK);
    for (const xx of [dx, dx + 1]) K.carve(xx, y + oh + 1, DECO.SANDO);
    return { x, y, w: ow, h: oh, main, doors };
  });
  const inHut = (x, y, m = 0) => huts.some((q) => x >= q.x - m && x < q.x + q.w + m && y >= q.y - m && y < q.y + q.h + m);

  const start = { x: from.x, y: from.y };
  pruneFrom(w, h, tiles, deco, start.x, start.y);

  // 7. 置き物。小道の石の上と、庵の口の前には置かない
  for (const q of huts) K.prop(q.x + (q.w >> 1), q.y + 1 + ((q.h - 2) >> 1), DECO.ZATAKU);
  const leaf = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (K.decoAt(x, y) === DECO.GROVE && K.isFloor(x, y) && cheb({ x, y }, start) > 2) leaf.push({ x, y });
  const byWall = (c) => N4.some(([dx, dy]) => !K.isFloor(c.x + dx, c.y + dy)), byStone = (c) => N4.some(([dx, dy]) => K.decoAt(c.x + dx, c.y + dy) === DECO.SANDO);
  const doorway = (c) => huts.some((q) => q.doors.some((d) => cheb(c, d) <= 1));
  const ok = leaf.filter((c) => !doorway(c));
  const basins = scatter(K, ok.filter((c) => byWall(c) && (inHut(c.x, c.y, 2) || glades.some((g) => cheb(g, c) <= 4))), DECO.TSUKUBAI, range('basins', [3, 4]), 9, rnd);
  const lamps = scatter(K, ok.filter((c) => byStone(c) || inHut(c.x, c.y, 2)), DECO.LANTERN, range('lanterns', [10, 13]), 5, rnd, basins);
  // ひとむらの竹（1 マスの林）：広場の中に。まわり 8 マスが床の所だけ
  const clumps = scatter(K, ok.filter((c) => !inHut(c.x, c.y, 2) && [-1, 0, 1].every((dy) => [-1, 0, 1].every((dx) => K.isFloor(c.x + dx, c.y + dy)))), DECO.NONE, range('clumps', [5, 8]), 4, rnd, [...basins, ...lamps]);
  // 竹の柵：広場のふちに、2〜3 マスつづき
  const near = [...basins, ...lamps, ...clumps];
  let runs = 0;
  for (const c of shuffle([...ok], rnd)) {
    if (runs >= range('fences', [4, 6])) break;
    const n = ri(2, 3), vert = rnd() < 0.4, cells = Array.from({ length: n }, (_, k) => ({ x: c.x + (vert ? 0 : k), y: c.y + (vert ? k : 0) }));
    if (cells.some((q) => !K.isFloor(q.x, q.y) || K.decoAt(q.x, q.y) !== DECO.GROVE || doorway(q) || cheb(q, start) <= 2 || near.some((p) => cheb(p, q) < 2)) || near.some((p) => p.fence && cheb(p, c) < 7)) continue;
    if (!K.tryEdit((set) => { for (const q of cells) set(q.x, q.y, TILE.WALL, DECO.BAMBOO); })) continue;
    near.push(...cells.map((q) => ({ ...q, fence: true })));
    runs++;
  }
  const rooms = huts.map((q) => ({ x: q.x + 1, y: q.y + 1, w: q.w - 2, h: q.h - 2, cx: q.x + (q.w >> 1), cy: q.y + q.h - 2, hut: true, main: q.main }));
  return { rooms, start, info: { bamboo: { huts, glades } } };
}
