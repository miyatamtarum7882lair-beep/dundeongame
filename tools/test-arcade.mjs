// File: tools/test-arcade.mjs
// 淫魔の繁華街の「アーケード通り」（2026-12-31。src/dungeon/arcadeTerrain.js・src/ui/arcade/）
//   まっすぐな大通りは、はしからはしまで見える／開いた店は、表の口から裏の口へ通り抜けられる／裏道は、明かりの付く部屋に入れない
import assert from 'node:assert/strict';
import { SHOP_KINDS } from '../src/dungeon/arcadeTerrain.js';
import { cityFace } from '../src/ui/cityFaces.js';
import { checkFloor, checkSame, checkTables, DECO, enter, fakeCanvas, reach, TILE } from './mapChecks.mjs';

checkTables('district', 'arcade');
fakeCanvas();
const seed0 = 1 + Math.floor(Math.random() * 1e6);
checkSame('district', 'arcade', seed0);
for (let k = 0; k < 8; k++) {
  const seed = seed0 + k * 7919, tag = `アーケード通り 種 ${seed}`, ex = enter('district', 'arcade', seed), m = ex.map, D = m.district, A = D.arcade;
  checkFloor(ex, { cells: [1250, 1750], girls: [3, 16], exit: 24 }, tag);
  const deco = (x, y) => m.decoAt(x, y), at = (x, y) => y * m.w + x;

  // 大通り：幅 6・はしからはしまで、見通しを切る物が無い（広告塔・カプセル玩具の機械は、向こうが見える）
  assert.equal(A.ax1 - A.ax0 + 1, 6, tag);
  for (let y = A.top; y <= A.bottom; y++) for (let x = A.ax0; x <= A.ax1; x++) assert.ok(!m.isOpaque(x, y), `${tag}：大通りの見通しを切る物 (${x},${y})`);
  // まん中は、いつも通れる（機械は、両わきの壁ぎわだけ）
  for (let y = A.top; y <= A.bottom; y++) assert.ok([1, 2, 3, 4].filter((q) => m.isWalkable(A.ax0 + q, y)).length >= 3, `${tag}：大通りがふさがっている ${y}`);

  // 店：列ごとに、開いた店が 2 軒より多い。表の口から裏の口へ、店の中だけを通って抜けられる
  const open = D.shops.filter((s) => s.open);
  for (const y of new Set(D.shops.map((s) => s.y))) assert.ok(open.filter((s) => s.y === y).length >= 2, `${tag}：開いた店が少ない列 ${y}`);
  for (const s of D.shops) assert.ok(SHOP_KINDS.includes(s.kind), `${tag}：知らない店 ${s.kind}`);
  for (const s of open) {
    const front = s.doors.filter((d) => d.side === 'front'), back = s.doors.filter((d) => d.side === 'back');
    assert.ok(front.length === 2 && back.length === 1, `${tag}：店の口`);
    const inShop = (x, y) => (x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) || s.doors.some((d) => d.x === x && d.y === y);
    const go = reach(m, front[0], { only: inShop });
    assert.ok(go[at(back[0].x, back[0].y)], `${tag}：通り抜けられない店 (${s.x},${s.y})`);
    // 表の口の外は通り・裏の口の外は裏道か、路地
    const out = s.front === 's' ? 1 : -1;
    for (const d of front) assert.ok([DECO.ARCADE, DECO.NONE].includes(deco(d.x, d.y + out)) && m.isWalkable(d.x, d.y + out), `${tag}：表の口の外`);   // NONE：出口のマス
    assert.ok([DECO.ROAD, DECO.NONE].includes(deco(back[0].x, back[0].y - out)) && m.isWalkable(back[0].x, back[0].y - out), `${tag}：裏の口の外`);
  }
  // 明かりの付く部屋に、裏道は入らない（店の中を抜けた先は、暗い）
  for (const r of m.rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) assert.notEqual(deco(x, y), DECO.ROAD, `${tag}：裏道に、明かり (${x},${y})`);
  // 機械と棚は、壁を背に
  for (let i = 0; i < m.deco.length; i++) if (m.deco[i] === DECO.GACHA) { const x = i % m.w, y = (i - x) / m.w; assert.ok([[0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => m.tiles[at(x + dx, y + dy)] === TILE.WALL && !deco(x + dx, y + dy)), `${tag}：通りのまん中の機械 (${x},${y})`); }

  // 壁の絵：床に面した壁には、どの向きにも、このマップの絵がある（無いと、ほかの街区の絵になる）
  if (k < 2) for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) if (m.tiles[at(x, y)] === TILE.WALL && !deco(x, y)) for (const [side, dx, dy] of [[0, 0, 1], [-1, -1, 0], [1, 1, 0]]) if (m.tiles[at(x + dx, y + dy)] !== TILE.WALL) assert.ok(cityFace(m, x, y, 'arcade', side)?.whole, `${tag}：壁の絵が無い (${x},${y}) ${side}`);
}
console.log('arcade: ok');
