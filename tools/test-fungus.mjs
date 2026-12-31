// File: tools/test-fungus.mjs
// 光るきのこの洞（2026-12-31。ステージ 1。dungeon/terrains/fungus.js）：丸い広間と、細く曲がった抜け道。大きな光るきのこのまわりだけ明るい
import assert from 'node:assert/strict';
import { COLUMN_STYLES } from '../src/data/columns.js';
import { floorOf, checkWalk, checkTables, B } from './maps/floorCheck.mjs';

checkTables('dungeon', 'fungus');
const N = 6, G = B.stages.dungeon.terrains.fungus.cave.glow, sum = { walk: 0, shrooms: 0, narrow: 0, lit: 0, tried: 0 };
for (let k = 0; k < N; k++) {
  const ex = floorOf('dungeon', 'fungus', 1 + (k % 4)), m = ex.map, tag = `きのこの洞 ${k + 1} 階目`;
  const { walk } = checkWalk(ex, tag);
  assert.ok(walk > 380 && walk < 1300, `${tag}：広さ（${walk}）`);
  const lamps = [...m.columns.values()].filter((c) => COLUMN_STYLES[c.style].glow);
  for (const c of lamps) { assert.ok(!m.isWalkable(c.x, c.y) && !m.isOpaque(c.x, c.y), `${tag}：きのこは、通れないが、向こうは見える`); assert.ok(!(m.stairs.x === c.x && m.stairs.y === c.y), `${tag}：出口の上に立たない`); }
  // 細い抜け道：岩と岩のあいだが、2 マスまで
  let narrow = 0;
  const gap = (x, y, dx, dy) => { let n = 1; for (const s of [1, -1]) for (let j = 1; j < 4 && !m.isOpaque(x + dx * j * s, y + dy * j * s); j++) n += 1; return n; };
  for (let y = 4; y < m.h - 4; y++) for (let x = 4; x < m.w - 4; x++) if (m.isWalkable(x, y) && (gap(x, y, 1, 0) <= 2 || gap(x, y, 0, 1) <= 2)) narrow += 1;
  // 灯りのまわりは、ふつうに見える遠さより向こうからでも見える（あいだに岩が無ければ）
  for (const c of lamps.slice(0, 4)) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const far = G.see - 1, line = Array.from({ length: far }, (_, n) => [c.x + dx * (n + 1), c.y + dy * (n + 1)]);
    if (!line.every(([x, y]) => m.inBounds(x, y) && !m.isOpaque(x, y)) || !m.isWalkable(...line.at(-1)) || m.height?.some?.((h, i) => h && line.some(([x, y]) => y * m.w + x === i))) continue;
    m.updateVisibility(...line.at(-1), B);
    sum.tried += 1;
    if (m.visible[line[0][1] * m.w + line[0][0]]) sum.lit += 1;
  }
  sum.walk += walk; sum.shrooms += lamps.length; sum.narrow += narrow / walk;
}
assert.ok(sum.shrooms / N >= 8, `灯りのきのこが、あちこちにある（平均 ${(sum.shrooms / N).toFixed(1)}）`);
assert.ok(sum.narrow / N > 0.08, `細い抜け道がある（床の ${((100 * sum.narrow) / N).toFixed(0)}%）`);
assert.equal(sum.lit, sum.tried, `遠くからでも、灯りのまわりが見える（${sum.lit}／${sum.tried}）`);
console.log(`fungus: ok（床 ${(sum.walk / N).toFixed(0)}・きのこ ${(sum.shrooms / N).toFixed(1)}・細い道 ${((100 * sum.narrow) / N).toFixed(0)}%・遠くの灯り ${sum.lit}）`);
