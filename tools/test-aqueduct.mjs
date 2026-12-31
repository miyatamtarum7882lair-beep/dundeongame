// File: tools/test-aqueduct.mjs
// 地下水路（2026-12-31。ステージ 1。dungeon/terrains/aqueduct.js）：水路をはさんで向こう岸が見えるが、橋は少ない
import assert from 'node:assert/strict';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { floorOf, checkWalk, checkTables } from './maps/floorCheck.mjs';

checkTables('dungeon', 'aqueduct');
const N = 6, sum = { walk: 0, bridges: 0, detour: 0, water: 0, inlets: 0 };
for (let k = 0; k < N; k++) {
  const ex = floorOf('dungeon', 'aqueduct', 1 + (k % 4)), m = ex.map, tag = `地下水路 種 ${ex.save?.currentRun?.seed ?? k}`;
  const { walk, path, straight, go } = checkWalk(ex, tag);
  assert.ok(walk > 450 && walk < 1500, `${tag}：広さ（${walk}）`);
  const water = [], at = (x, y) => y * m.w + x;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.deco[at(x, y)] === DECO.WATER && !(m.height?.[at(x, y)] < 0)) water.push([x, y]);
  assert.ok(water.length > 90, `${tag}：水路がある（${water.length}）`);
  for (const [x, y] of water) { assert.ok(!m.isWalkable(x, y), `${tag}：水路は歩けない`); assert.ok(!m.isOpaque(x, y), `${tag}：水路の向こうは見える`); }
  for (const b of m.bridges ?? []) assert.ok(m.isWalkable(b.x, b.y) && go[at(b.x, b.y)] >= 0, `${tag}：橋は渡れる（${b.x},${b.y}）`);
  // 橋の先は、どちらも岸（水の上で途切れない）
  for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
    if (m.deco[at(x, y)] !== DECO.BRIDGE || m.height?.[at(x, y)] < 0) continue;
    const run = (dx, dy) => { let a = x, b = y; while (m.deco[at(a, b)] === DECO.BRIDGE) { a += dx; b += dy; } return m.isWalkable(a, b); };
    assert.ok((run(1, 0) && run(-1, 0)) || (run(0, 1) && run(0, -1)), `${tag}：橋の両はしが岸（${x},${y}）`);
  }
  // 壁の口：上は壁・下は水（滝が、床や部屋の中に落ちない）
  for (const q of m.own?.inlets ?? []) for (let x = q.x; x < q.x + q.w; x++) {
    assert.equal(m.deco[at(x, q.y)], DECO.WATER, `${tag}：滝の下は水（${x},${q.y}）`);
    assert.ok(m.tiles[at(x, q.y - 1)] === TILE.WALL && m.deco[at(x, q.y - 1)] !== DECO.WATER, `${tag}：滝のうしろは壁（${x},${q.y}）`);
  }
  for (const s of m.own?.skylights ?? []) assert.ok(m.isWalkable(s.x, s.y) || m.deco[at(s.x, s.y)] === DECO.WATER, `${tag}：光は、床か水に落ちる`);
  sum.walk += walk; sum.bridges += (m.bridges ?? []).length; sum.detour += path / Math.max(1, straight); sum.water += water.length; sum.inlets += (m.own?.inlets ?? []).length;
}
assert.ok(sum.bridges / N >= 3 && sum.bridges / N <= 14, `橋は少ない（平均 ${(sum.bridges / N).toFixed(1)}）`);
assert.ok(sum.detour / N > 1.1, `まっすぐには行けない（平均 ${(sum.detour / N).toFixed(2)} 倍）`);
assert.ok(sum.inlets > 0, '水の落ちる口がある');
console.log(`aqueduct: ok（床 ${(sum.walk / N).toFixed(0)}・水 ${(sum.water / N).toFixed(0)}・橋 ${(sum.bridges / N).toFixed(1)}・回り道 ${(sum.detour / N).toFixed(2)} 倍）`);
