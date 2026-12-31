// File: tools/test-bamboo.mjs
// 東洋の町の「竹林の小道」（2026-12-31。src/dungeon/bambooTerrain.js・src/ui/east/grove.js・hut.js）
//   小道は曲がりくねって、先が見えない／明かりの付くのは庵の中だけ／庵は、どの口からも出入りできる
import assert from 'node:assert/strict';
import { cityCap, cityFace } from '../src/ui/cityFaces.js';
import { woodsPlan } from '../src/ui/east/woods.js';
import { checkFloor, checkSame, checkTables, DECO, enter, fakeCanvas, reach, TILE } from './mapChecks.mjs';

checkTables('east', 'bamboo');
fakeCanvas();
const seed0 = 1 + Math.floor(Math.random() * 1e6), runs = [];
checkSame('east', 'bamboo', seed0);
for (let k = 0; k < 8; k++) {
  const seed = seed0 + k * 7919, tag = `竹林の小道 種 ${seed}`, ex = enter('east', 'bamboo', seed), m = ex.map, Q = m.district.bamboo;
  const { go } = checkFloor(ex, { cells: [780, 1150], girls: [3, 16], exit: 22 }, tag);
  const at = (x, y) => y * m.w + x, deco = (x, y) => m.decoAt(x, y);

  // 庵：2〜3 軒・大きいのは 1 軒。南に幅 2 の口、横に 1 つの口。どの口からも、中を通って抜けられる
  assert.ok(Q.huts.length >= 2 && Q.huts.length <= 3 && Q.huts.filter((h) => h.main).length === 1, `${tag}：庵 ${Q.huts.length} 軒`);
  for (const h of Q.huts) {
    const inHut = (x, y) => x >= h.x && x < h.x + h.w && y >= h.y && y < h.y + h.h, seen = reach(m, h.doors[0], { only: inHut });
    assert.equal(h.doors.filter((d) => d.side === 's').length, 2, `${tag}：南の口`);
    for (const d of h.doors) {
      const [dx, dy] = { s: [0, 1], w: [-1, 0], e: [1, 0] }[d.side];
      assert.ok(go[at(d.x, d.y)] && seen[at(d.x, d.y)] && m.isWalkable(d.x + dx, d.y + dy), `${tag}：庵の口 (${d.x},${d.y}) がふさがっている`);
    }
    // 壁の輪は、口のほかは、とぎれない（口に見えない所から、中が見えない）
    for (let y = h.y; y < h.y + h.h; y++) for (let x = h.x; x < h.x + h.w; x++) if ((x === h.x || y === h.y || x === h.x + h.w - 1 || y === h.y + h.h - 1) && !h.doors.some((d) => d.x === x && d.y === y)) assert.ok(m.tiles[at(x, y)] === TILE.WALL && !deco(x, y), `${tag}：庵の壁 (${x},${y})`);
  }
  // 明かりの付く部屋は、庵の中だけ
  assert.equal(m.rooms.filter((r) => r.hut).length, Q.huts.length, tag);
  for (const r of m.rooms.filter((q) => q.hut)) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) assert.ok([DECO.TATAMI, DECO.ZATAKU, DECO.NONE].includes(deco(x, y)), `${tag}：庵の中 (${x},${y})`);
  // 置き物：手水鉢と石灯籠・小道は石畳
  for (const [d, n] of [[DECO.TSUKUBAI, 1], [DECO.LANTERN, 5], [DECO.SANDO, 200], [DECO.GROVE, 150]]) assert.ok(m.deco.filter((q) => q === d).length >= n, `${tag}：置き物 ${d}`);
  // 曲がりくねる：石畳が、まっすぐに長くつづかない（端から端まで見通せる道は無い）
  let run = 0;
  for (let y = 1; y < m.h - 1; y++) for (let x = 1, n = 0; x < m.w - 1; x++) { n = deco(x, y) === DECO.SANDO && m.isWalkable(x, y) ? n + 1 : 0; run = Math.max(run, n); }
  for (let x = 1; x < m.w - 1; x++) for (let y = 1, n = 0; y < m.h - 1; y++) { n = deco(x, y) === DECO.SANDO && m.isWalkable(x, y) ? n + 1 : 0; run = Math.max(run, n); }
  runs.push(run);
  // 竹（壁）は、見通しを切る
  const W = woodsPlan(m);
  for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) if (m.tiles[at(x, y)] === TILE.WALL && !deco(x, y) && !W.hutAt(x, y) && !m.height?.[at(x, y)]) assert.ok(m.isOpaque(x, y), `${tag}：向こうが見える竹 (${x},${y})`);

  // 壁の絵：床に面した壁には、どの向きにも、このマップの絵がある。上の面も
  if (k < 2) for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) if (m.tiles[at(x, y)] === TILE.WALL && !deco(x, y)) {
    assert.ok(cityCap(m, x, y, 'bamboo'), `${tag}：上の面の絵 (${x},${y})`);
    for (const [side, dx, dy] of [[0, 0, 1], [-1, -1, 0], [1, 1, 0]]) if (m.tiles[at(x + dx, y + dy)] !== TILE.WALL) assert.ok(cityFace(m, x, y, 'bamboo', side)?.whole, `${tag}：壁の絵が無い (${x},${y}) ${side}`);
  }
}
assert.ok(runs.filter((n) => n > 24).length <= 3, `まっすぐな道が長い階が多い（${runs.join(' ')}）`);
console.log('bamboo: ok');
