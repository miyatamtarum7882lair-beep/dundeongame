// File: tools/test-east-look.mjs
// 東洋の町の見た目のしくみ（2026-12-31。src/ui/east/・dungeon/eastTerrains.js の湖のほとり）
//   1. 湖のほとり：北のふちまで水で、向こう岸に家が立たない・浜と遊歩道のあいだに、うすい家の列が残らない・どこへも歩いて行ける
//   2. 提灯の綱：店の板の間・座敷・台と橋の上には渡さない
//   3. 小さな置き物：歩けないマス（薬棚・壁・水・卓）か、桟橋のふちにだけ置く。同じ階なら、いつも同じ場所
//   4. 置き物の足もとは、まわりの床と同じ種類・蛍と夜の虫は、暗くなってから
//   5. 薬屋の通り：広場があって、ほとんどの階に、櫓か台が建つ／桜をわたる風：1 回りに 1 度だけ、急に動かない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { atmosSpecOf } from '../src/data/atmosphere.js';
import { AMBIENCE } from '../src/data/ambience.js';
import { streetSpans } from '../src/ui/street3d.js';
import { eastFixtures, fixtureLights } from '../src/ui/east/fixtures.js';
import { groundUnder } from '../src/ui/east/ground.js';
import { shopFloor, shopWall } from '../src/ui/east/shopWall.js';
import { breezeAt } from '../src/ui/east/breeze.js';
import { lifeOf } from '../src/ui/life/where.js';

const floor = (terrain, f, seed) => {
  const save = createDefaultSave();
  Object.assign(save.currentRun, { stageId: 'east', seed });
  freshDreamHero(save);
  const ex = new Exploration(B, save);
  if (terrain !== 'pavilion') save.currentRun.nextTerrain = terrain;
  ex.startFloor(f);
  assert.equal(ex.map.terrain, terrain);
  return ex;
};
const at = (m, x, y) => (x >= 0 && y >= 0 && x < m.w && y < m.h ? { wall: m.tiles[y * m.w + x] === TILE.WALL, d: m.deco[y * m.w + x], h: m.height?.[y * m.w + x] ?? 0 } : null);

// 1. 湖のほとり
let strips = 0, cols = 0;
for (let seed = 1; seed <= 60; seed++) {
  const m = floor('lakeside', 1 + (seed % 4), seed).map;
  for (let x = 0; x < m.w; x++) for (const y of [0, 1, 2]) assert.ok(at(m, x, y).d === DECO.LAKE || (y && at(m, x, y).d === DECO.BRIDGE), `種 ${seed}：北のふち (${x},${y}) が、水か桟橋でない`);
  for (const x of [0, m.w - 1]) for (let y = 0; y < m.district.shore - 3; y++) assert.equal(at(m, x, y).d, DECO.LAKE, `種 ${seed}：左右のふち (${x},${y}) が水でない`);
  for (let x = 3; x < m.w - 3; x++) {   // 砂のすぐ南の、4 マスより薄い「何も無い壁」（家）
    cols++;
    let last = -1;
    for (let y = m.district.shore - 3; y < m.district.shore + 14 && y < m.h; y++) { const c = at(m, x, y); if (!c.wall && c.d === DECO.SAND) last = y; }
    let n = 0;
    while (last >= 0 && at(m, x, last + 1 + n)?.wall && !at(m, x, last + 1 + n).d) n++;
    if (n > 0 && n <= 3 && !at(m, x, last + 1 + n)?.wall) strips++;
  }
}
assert.ok(strips / cols < 0.02, `浜と遊歩道のあいだの、うすい家：${strips}/${cols}`);

// 2・3・4
let spans = 0, stoves = 0, chimes = 0, boats = 0, piles = 0, rooms = 0, leaves = 0;
for (const [terrain, f] of [['onsen', 2], ['inn', 1], ['apothecary', 3], ['sakura', 2], ['lakeside', 4], ['pavilion', 5]]) for (let seed = 1; seed <= 16; seed++) {
  const m = floor(terrain, f, seed).map, S = streetSpans(m, terrain);
  for (const q of [...S.v.map((v) => ({ x0: v.x, x1: v.x, y0: v.y0, y1: v.y1 })), ...S.h.map((h) => ({ x0: h.x0, x1: h.x1, y0: h.y, y1: h.y }))]) {
    spans++;
    for (let y = q.y0; y <= q.y1; y++) for (let x = q.x0; x <= q.x1; x++) { const c = at(m, x, y); assert.ok(!c.wall && !c.h && c.d !== DECO.PLANK && c.d !== DECO.TATAMI, `${terrain} 種 ${seed}：綱が (${x},${y}) の上`); }
  }
  const P = eastFixtures(m, terrain);
  assert.equal(eastFixtures(m, terrain), P);
  for (const o of P.all) {
    const c = at(m, Math.floor(o.x), o.row);
    if (o.kind === 'stove') { stoves++; assert.equal(c.d, DECO.KUSURI); }
    else if (o.kind === 'tea') assert.equal(c.d, DECO.ZATAKU);
    else if (o.kind === 'chime') { chimes++; assert.ok(c.wall && !c.d && !at(m, o.x, o.row + 1).wall && !shopFloor(m, o.x, o.row + 1, terrain), `${terrain} 種 ${seed}：風鈴が、軒の下でない`); }
    else if (o.kind === 'boat') { boats++; for (let y = Math.floor(o.y - 1); y <= Math.floor(o.y + 1); y++) assert.equal(at(m, Math.floor(o.x), y).d, DECO.LAKE, `小舟が、水の上でない（種 ${seed}）`); }
    else if (o.kind === 'pile') { piles++; assert.ok([0, -1, 1].some((d) => at(m, Math.floor(o.x) + d, o.row)?.d === DECO.BRIDGE), `杭が、桟橋から離れている（種 ${seed}）`); }
    else if (o.kind === 'leaf') { leaves++; assert.ok(c.wall && !c.d && !at(m, o.x, o.row + 1).wall && [1, 2, 3].some((d) => at(m, o.x, o.row + d)?.d === DECO.GRAVEL), `宿 種 ${seed}：竹の影が、中庭に向いた壁でない`); }
    else if (o.kind === 'lamp') { rooms++; assert.ok(shopWall(m, o.x, o.y, terrain, true)?.s); }
  }
  for (const L of fixtureLights(m, terrain)) assert.ok(L.i <= 1 && L.r <= 3 && /^\d+,\d+,\d+$/.test(L.col));
  for (let i = 0; i < m.deco.length; i++) if (m.deco[i] === DECO.LANTERN || m.deco[i] === DECO.SAKURA) {   // 足もと：まわりに 1 つも無い床を敷かない
    const x = i % m.w, y = (i - x) / m.w, g = groundUnder(m, x, y, terrain), near = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const c = at(m, x + dx, y + dy); if (c && !c.wall && !c.h && c.d && ![DECO.STONES, DECO.LADDER, DECO.STEPS, DECO.EBUTAI].includes(c.d)) near.push(c.d); }
    assert.ok(!near.length || near.includes(g), `${terrain} 種 ${seed} (${x},${y})：足もとの床 ${g}（まわり ${near}）`);
  }
}
assert.ok(spans > 20 && stoves > 10 && chimes > 20 && boats > 10 && piles > 100 && rooms > 5 && leaves > 20, `数：竹の影 ${leaves}・綱 ${spans}・七輪 ${stoves}・風鈴 ${chimes}・舟 ${boats}・杭 ${piles}・掛け行灯 ${rooms}`);
const lake = floor('lakeside', 1, 3).map, flies = [1, 2, 3, 4].map((f) => atmosSpecOf(lake, f).air.find(([k]) => k === 'firefly')?.[1] ?? 0);
assert.ok(flies[0] === 0 && flies[1] < flies[2] && flies[2] <= flies[3] && flies[3] >= 20, `蛍 ${flies}`);
for (const [id, [beds]] of Object.entries(AMBIENCE.east)) if (id !== '_' && id !== 'pavilion') for (const [f, , o] of beds) {
  if (f === 'bellInsects' || f === 'frogs') assert.equal(o?.at, 'night', `${id} の ${f} は、夜だけ`);
  if (f === 'birds' || f === 'cicadas') assert.equal(o?.at, 'day', `${id} の ${f} は、昼だけ`);
}
// 5. 薬屋の通りの広場と、桜をわたる風
let flat = 0;
for (let seed = 1; seed <= 60; seed++) if (!(floor('apothecary', 1 + (seed % 4), seed).map.height ?? []).some((h) => h > 0)) flat++;
assert.ok(flat <= 12, `薬屋の通りの、まっ平らな階：${flat}/60`);
for (const [terrain, f] of [['sakura', 2], ['pavilion', 5]]) {
  const m = floor(terrain, f, 5).map, per = lifeOf(m).breeze[0];
  for (const [x, y] of [[4, 4], [30, 20], [m.w - 3, m.h - 3]]) {
    let last = 0, n = 0, on = false;
    for (let t = 0; t < per * 2; t += 1 / 30) {
      const b = breezeAt(m, x, y, t), k = b?.k ?? 0;
      assert.ok(k >= 0 && k <= 1.2 && Math.abs(k - last) < 0.12, `${terrain} (${x},${y})：風が、急に動く（${last.toFixed(2)} → ${k.toFixed(2)}）`);
      if (Boolean(b) !== on) { on = Boolean(b); if (on) n++; }
      last = k;
    }
    assert.equal(n, 2, `${terrain} (${x},${y})：風は、1 回りに 1 度だけ`);
  }
}
console.log(`東洋の町の見た目：湖のほとり 60 階・ほか 96 階。うすい家 ${strips}/${cols}・綱 ${spans}・七輪 ${stoves}・風鈴 ${chimes}・舟 ${boats}・杭 ${piles}・掛け行灯 ${rooms}・竹の影 ${leaves}・蛍 ${flies}・薬屋の平らな階 ${flat}/60`);
