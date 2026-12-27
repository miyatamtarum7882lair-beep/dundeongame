// 2026-12-23：草原の「川辺」で、野原 1 つ・敵 0 人の階ができないこと（川で切り離された野原のうち、いちばん多くつながっている側を残す）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { mainClearing } from '../src/dungeon/meadowTerrains.js';
import { TILE } from '../src/dungeon/tiles.js';

// ---- 残す側の選び方：最初の野原が離れ小島でも、つながりの多い側を返す ----
{
  const rows = ['###########', '#.#..#...##', '#.#......##', '#.#..#...##', '###########'];
  const w = rows[0].length;
  const h = rows.length;
  const tiles = Uint8Array.from(rows.join('').split('').map((c) => (c === '#' ? TILE.WALL : TILE.FLOOR)));
  const at = (cx, cy) => ({ cx, cy });
  const island = at(1, 2);
  const a = at(3, 2);
  const b = at(7, 2);
  assert.equal(mainClearing(w, h, tiles, [island, a, b]), a, '離れ小島でなく、2 つつながっている側');
  assert.equal(mainClearing(w, h, tiles, [island, a]), island, '同じ数なら、先に作った側（前と同じ）');
  assert.equal(mainClearing(w, h, tiles, []), null, '野原が無ければ null');
}

// ---- 本物の階：前に野原 1 つになっていた種（6・116・132・141・157）と、毎回ちがう種 ----
{
  const seeds = [6, 116, 132, 141, 157, ...Array.from({ length: 250 }, () => 1 + Math.floor(Math.random() * 1e9))];
  for (const seed of seeds) {
    const floor = 2 + (seed % 3);
    const f = generateFloor(seed, floor, B, {}, {}, null, 'meadow', null, { terrain: 'riverside' });
    const id = `種 ${seed}・${floor} 階`;
    assert.equal(f.terrain, 'riverside', id);
    assert.ok(f.rooms.filter((r) => r.clearing).length >= 2, `${id}：野原が 2 つ以上ある`);
    assert.ok(f.enemySpawns.length > 0, `${id}：敵がいる`);
    const dist = bfsDistances(f.w, f.h, (x, y) => x >= 0 && y >= 0 && x < f.w && y < f.h && f.tiles[y * f.w + x] !== TILE.WALL, f.start.x, f.start.y);
    assert.ok(dist[f.stairs.y * f.w + f.stairs.x] > 0, `${id}：階段まで歩ける`);
    for (const e of f.enemySpawns) assert.ok(dist[e.y * f.w + e.x] >= 0, `${id}：敵のいる所まで歩ける`);
  }
}
console.log('river floors: ok');
