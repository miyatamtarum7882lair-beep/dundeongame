// File: tools/test-throne-hall.mjs
// 淫魔城のいちばん上の階（城の主の間。2026-12-31）
//   1 始まりは、大広間の外（前は、4 階に 1 階で、ボスの目の前から始まった）
//   2 玉座は、いつも大広間の奥（北）。前の 5 × 7 マスは平らで、絨毯の上に祭壇・泉・行商ちゃんが立たない
//   3 玉座の真上には、シャンデリアの輪が来ない（地図の上で、いちばん近い部屋のまん中から離す。ui/view/lights.js は別に、画面で見る）
//   4 夢見の屋敷：出口のすぐ手前に、干したシーツが無い・出口のマスに上から撃つ子が立っていない
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { B } = await import('../src/data/balance.js');
const { createDefaultSave } = await import('../src/data/saveSchema.js');
const { freshDreamHero } = await import('../src/core/storage.js');
const { Exploration } = await import('../src/dungeon/exploration.js');
const { levelAt } = await import('../src/dungeon/levels.js');
const { DECO } = await import('../src/dungeon/tiles.js');
const { bfsDistances } = await import('../src/dungeon/gridMath.js');

let checks = 0;
const ok = (v, msg) => { checks += 1; assert.ok(v, msg); };
const seedOf = Number(process.env.TEST_SEED ?? 0);
const mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function floorOf(stageId, floor, seed, terrain = null) {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  save.currentRun.seed = seed >>> 0;
  freshDreamHero(save);
  Math.random = mul((seed + 5) >>> 0);
  const ex = new Exploration(B, save);
  save.currentRun.nextTerrain = terrain;
  ex.startFloor(floor);
  return ex;
}

for (let k = 0; k < 8; k++) {
  const seed = 7919 * (k + 1) + 101 + seedOf * 104729;
  const ex = floorOf('brothel', 10, seed), m = ex.map, G = ex.bossGate, h = ex.hero, say = `主の間 種${seed}`;
  ok(G, `${say}：ボスの門がある`);
  const seat = G.seat, hall = m.rooms.find((r) => r.hall);
  ok(hall && seat.x >= hall.x && seat.x < hall.x + hall.w && seat.y >= hall.y && seat.y <= hall.y + 3, `${say}：玉座は、大広間の奥`);
  ok(!(h.tx >= hall.x && h.tx < hall.x + hall.w && h.ty >= hall.y && h.ty < hall.y + hall.h), `${say}：始まりは、大広間の外`);
  const way = bfsDistances(m.w, m.h, (x, y) => m.isWalkable(x, y), h.tx, h.ty)[seat.y * m.w + seat.x];
  ok(way >= 10, `${say}：玉座まで、歩いて ${way} 歩`);
  for (let dy = 0; dy <= 6; dy++) for (let dx = -2; dx <= 2; dx++) if (m.isWalkable(seat.x + dx, seat.y + dy)) ok(levelAt(m, seat.x + dx, seat.y + dy) === 0, `${say}：玉座の前は平ら（${dx},${dy}）`);
  const things = [...(ex.partAltars ?? []), ...(ex.fountain ? [ex.fountain] : []), ...(ex.specialTiles ?? []), ...ex.units.filter((u) => u.kind === 'npc' || u.kind === 'prop').map((u) => ({ x: u.tx, y: u.ty }))];
  ok(!things.some((q) => Math.abs(q.x - seat.x) <= 2 && q.y >= seat.y - 2 && q.y <= seat.y + 7), `${say}：絨毯の上に、置き物が無い`);
}

for (const [t, n] of [['laundry', 4], ['chapel', 3]]) for (let k = 0; k < n; k++) {
  const seed = 7919 * (k + 1) + 13 + seedOf * 104729;
  const ex = floorOf('mansion', 3, seed, t), m = ex.map, say = `屋敷 ${t} 種${seed}`;
  for (const d of [1, 2]) ok(m.decoAt(m.stairs.x, m.stairs.y + d) !== DECO.SHEET, `${say}：出口の ${d} マス手前に、シーツが無い`);
  ok(!ex.units.some((u) => u.perch && u.tx === m.stairs.x && u.ty === m.stairs.y), `${say}：出口のマスに、上から撃つ子がいない`);
}
console.log(`OK 城の主の間・屋敷の出口：${checks} 個`);
