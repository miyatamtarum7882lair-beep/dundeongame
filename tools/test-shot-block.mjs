// 2026-12-03：まっすぐの弾（ビーム・吐息）は、障害物で止まる。山なり（投げキッス・ハート）は越える（battle/combatShots.js）
import assert from 'node:assert/strict';
import { shotBlockOnLine, shotStraight } from '../src/battle/combatShots.js';
import { SHOTS } from '../src/data/girlShots.js';
import { TILE, DECO } from '../src/dungeon/generate.js';

const W = 9;
const H = 5;
function map(walls, deco = {}) {
  const tiles = new Array(W * H).fill(TILE.FLOOR);
  for (const [x, y] of walls) tiles[y * W + x] = TILE.WALL;
  return {
    w: W, h: H,
    tileAt: (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? TILE.WALL : tiles[y * W + x]),
    decoAt: (x, y) => deco[`${x},${y}`] ?? DECO.NONE
  };
}

// 何もない：さえぎらない
assert.equal(shotBlockOnLine(map([]), 1, 2, 7, 2), null);
// 途中の壁：その手前で止まる
{
  const b = shotBlockOnLine(map([[4, 2]]), 1, 2, 7, 2);
  assert.deepEqual({ x: b.x, y: b.y, sx: b.stopX, sy: b.stopY }, { x: 4, y: 2, sx: 3, sy: 2 });
}
// 斜め：角をかすめる（となり 2 つが塞がっている）のも、さえぎる
assert.ok(shotBlockOnLine(map([[2, 1], [1, 2]]), 1, 1, 2, 2));
// 角の片方だけなら、通る
assert.equal(shotBlockOnLine(map([[2, 1]]), 1, 1, 2, 2), null);
// 湯船・堀（水）は低いので、越える
assert.equal(shotBlockOnLine(map([[4, 2]], { '4,2': DECO.WATER }), 1, 2, 7, 2), null);
// 撃った子・狙ったマスそのものは、数えない
assert.equal(shotBlockOnLine(map([]), 3, 2, 4, 2), null);
// まっすぐなのは、ビーム・吐息だけ
assert.equal(shotStraight(SHOTS.sexyBunny), true);
assert.equal(shotStraight(SHOTS.pinkBreathImp), true);
assert.equal(shotStraight(SHOTS.thiefChan), false);
console.log('test-shot-block: ok');
