// File: tools/test-windmill.mjs
// 風車の丘（2026-12-31。ステージ 2。dungeon/terrains/windmill.js）：石垣で段々になった丘・麦畑・風車。上るのは石段だけ・高い所からは遠くまで見える
import assert from 'node:assert/strict';
import { DECO } from '../src/dungeon/tiles.js';
import { climbOk, stairAt } from '../src/dungeon/levels.js';
import { floorBeside } from '../src/ui/view/reliefCells.js';
import { floorOf, checkWalk, checkTables, B } from './maps/floorCheck.mjs';

checkTables('meadow', 'windmill');
const N = 5, sum = { walk: 0, high: 0, wheat: 0, mills: 0, fence: 0, trees: 0 };
for (let k = 0; k < N; k++) {
  const ex = floorOf('meadow', 'windmill', 1 + (k % 4)), m = ex.map, tag = `風車の丘 ${k + 1} 階目`, at = (x, y) => y * m.w + x;
  const { walk, go } = checkWalk(ex, tag);
  assert.ok(walk > 1100 && walk < 2500, `${tag}：広さ（${walk}）`);
  let high = 0, wheat = 0, top = 0;
  for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
    if (!m.isWalkable(x, y)) continue;
    const h = m.height[at(x, y)], st = stairAt(m, x, y);
    if (h > 0) high += 1;
    // 丘のふちが木のとなりでも、丘の面を描く（木は、壁とちがって向こうが見える。2026-12-31：暗い板に見えていた）
    if (h > 0 && !st && !m.isWalkable(x, y + 1) && !(m.height[at(x, y + 1)] < 0)) { assert.equal(floorBeside(m, x, y, 0, 1), m.height[at(x, y + 1)], `${tag}：木の手前の丘の面（${x},${y}）`); sum.trees += 1; }
    if (m.deco[at(x, y)] === DECO.GRASS) wheat += 1;
    if (!st) { assert.equal(h % 2, 0, `${tag}：丘の高さは、石垣 1 段（2）ずつ（${x},${y} は ${h}）`); top = Math.max(top, h); }
    // 石垣は上れない・飛び降りられる（上るのは石段だけ）
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const nx = x + dx, ny = y + dy;
      if (!m.isWalkable(nx, ny) || st || stairAt(m, nx, ny) || m.height[at(nx, ny)] === h) continue;
      const [lo, hi] = m.height[at(nx, ny)] < h ? [[nx, ny], [x, y]] : [[x, y], [nx, ny]];
      assert.ok(!climbOk(m, ...lo, ...hi) && climbOk(m, ...hi, ...lo), `${tag}：石垣（${lo}→${hi}）`);
    }
  }
  assert.ok(top >= 4, `${tag}：2 段より高い丘がある（${top}）`);
  // 風車：2×2 マス。中には入れない・足もとは平らで、そばまで行ける
  assert.ok(m.own.mills.length >= 1, `${tag}：風車がある`);
  for (const q of m.own.mills) {
    let near = 0;
    for (let y = q.y; y < q.y + 2; y++) for (let x = q.x; x < q.x + 2; x++) { assert.equal(m.columnAt(x, y)?.post, 'mill', `${tag}：風車のマス`); assert.ok(!m.isWalkable(x, y), `${tag}：風車の中には入れない`); assert.equal(m.height[at(x, y)], q.lv, `${tag}：風車の足もとは平ら`); }
    for (let x = q.x - 1; x <= q.x + 2; x++) if (go[at(x, q.y + 2)] >= 0) near += 1;
    assert.ok(near >= 2, `${tag}：風車の前まで行ける（${near}）`);
    // 高い所からは、ふつうより遠くまで見える（いまの高さの決まり）
    const [hx, hy] = [q.x, q.y + 2];
    if (q.lv > 0 && m.isWalkable(hx, hy)) { m.updateVisibility(hx, hy, B); const r1 = m.fovR; m.updateVisibility(ex.hero.tx, ex.hero.ty, B); if (!(m.height[at(ex.hero.tx, ex.hero.ty)] > 0)) assert.ok(r1 > m.fovR, `${tag}：丘の上は、見通しがいい（${r1} と ${m.fovR}）`); }
  }
  const posts = [...m.columns.values()].filter((c) => c.post && c.post !== 'mill');
  for (const c of posts) assert.ok(!stairAt(m, c.x, c.y) && m.deco[at(c.x, c.y)] !== DECO.PATH && !(c.x === m.stairs.x && c.y === m.stairs.y), `${tag}：柵が、道と石段をふさがない（${c.x},${c.y}）`);
  sum.walk += walk; sum.high += high / walk; sum.wheat += wheat; sum.mills += m.own.mills.length; sum.fence += posts.length;
}
assert.ok(sum.high / N > 0.2, `丘が広い（床の ${((100 * sum.high) / N).toFixed(0)}%）`);
assert.ok(sum.wheat / N > 35, `麦畑がある（平均 ${(sum.wheat / N).toFixed(0)} マス）`);
assert.ok(sum.fence > 0, '柵と石垣がある');
assert.ok(sum.trees > 0, '木のとなりの丘のふちを、見張れている');
console.log(`windmill: ok（床 ${(sum.walk / N).toFixed(0)}・高い所 ${((100 * sum.high) / N).toFixed(0)}%・麦 ${(sum.wheat / N).toFixed(0)}・風車 ${(sum.mills / N).toFixed(1)}・柵 ${(sum.fence / N).toFixed(0)}）`);
