// File: tools/test-ruins.mjs
// 苔むした遺跡（2026-12-31。ステージ 2。dungeon/terrains/ruins.js）：低い壁ごしに向こうの部屋が見えるが、またげないので、回り道がいる
import assert from 'node:assert/strict';
import { DECO } from '../src/dungeon/tiles.js';
import { computeFov } from '../src/dungeon/fov.js';
import { floorOf, checkWalk, checkTables } from './maps/floorCheck.mjs';

checkTables('meadow', 'ruins');
const N = 5, sum = { walk: 0, walls: 0, pave: 0, far: 0, pairs: 0 };
for (let k = 0; k < N; k++) {
  const ex = floorOf('meadow', 'ruins', 1 + (k % 4)), m = ex.map, tag = `苔むした遺跡 ${k + 1} 階目`, at = (x, y) => y * m.w + x;
  const { walk, go } = checkWalk(ex, tag);
  assert.ok(walk > 900 && walk < 2000, `${tag}：広さ（${walk}）`);
  const walls = [...m.columns.values()].filter((c) => c.post === 'wall' || c.post === 'tall');
  for (const c of walls) assert.ok(!m.isWalkable(c.x, c.y) && !m.isOpaque(c.x, c.y), `${tag}：崩れた壁は、またげないが、向こうは見える（${c.x},${c.y}）`);
  // 壁をはさんだ、向かいのマス：見えるのに、歩くと遠い所がある
  for (const c of walls) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    const a = [c.x - dx, c.y - dy], b = [c.x + dx, c.y + dy];
    if (!m.isWalkable(...a) || !m.isWalkable(...b)) continue;
    sum.pairs += 1;
    if (Math.abs(go[at(...a)] - go[at(...b)]) >= 4) sum.far += 1;
  }
  const one = walls.find((c) => m.isWalkable(c.x, c.y + 1) && m.isWalkable(c.x, c.y - 1) && !m.height?.[at(c.x, c.y + 1)] && !m.height?.[at(c.x, c.y - 1)]);
  if (one) { const vis = new Uint8Array(m.w * m.h); computeFov(m, one.x, one.y + 1, 6, vis); assert.ok(vis[at(one.x, one.y - 1)], `${tag}：低い壁の向こうが見える`); }
  let pave = 0;
  for (let i = 0; i < m.tiles.length; i++) if (m.deco[i] === DECO.PAVE) pave += 1;
  // 泉：水のまわりは歩ける・まん中に水盤・高台は、泉の上に建たない
  const b = m.own.basin;
  assert.ok(b, `${tag}：泉がある`);
  for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) { assert.equal(m.deco[at(x, y)], DECO.WATER, `${tag}：泉の水（${x},${y}）`); assert.ok(!m.isWalkable(x, y)); }
  for (let y = b.y - 1; y <= b.y + b.h; y++) for (let x = b.x - 1; x <= b.x + b.w; x++) assert.ok(!m.height?.[at(x, y)], `${tag}：泉のまわりは平ら（${x},${y}）`);
  assert.equal([...m.columns.values()].filter((c) => c.post === 'fount').length, 1, `${tag}：泉のまん中の水盤`);
  sum.walk += walk; sum.walls += walls.length; sum.pave += pave;
}
assert.ok(sum.walls / N > 60, `崩れた壁が多い（平均 ${(sum.walls / N).toFixed(0)}）`);
assert.ok(sum.pave / N > 250, `石畳がある（平均 ${(sum.pave / N).toFixed(0)}）`);
assert.ok(sum.far / sum.pairs > 0.25, `壁ごしに見えて、回り道がいる所が多い（${((100 * sum.far) / sum.pairs).toFixed(0)}%）`);
console.log(`ruins: ok（床 ${(sum.walk / N).toFixed(0)}・壁 ${(sum.walls / N).toFixed(0)}・石畳 ${(sum.pave / N).toFixed(0)}・回り道の壁 ${((100 * sum.far) / sum.pairs).toFixed(0)}%）`);
