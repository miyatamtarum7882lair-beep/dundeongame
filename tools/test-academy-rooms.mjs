// 学園の部屋の壁・海・柱・音の出どころ（2026-12-31。ui/academy/rooms.js・water.js・data/columns.js・data/ambience.js）
//   外の光の入る窓は、向こうが部屋の壁には付かない（となりの部屋の窓から、夕日が入っていた）
//   主人公より手前の壁は無地へ、なめらかに変わる（溶けた壁の黒板や貼り紙が、床の上に浮いていた）
//   臨海の浜の海は、地図の北のはしまで（向こう岸に、2 階建ての壁が立っていた）
//   生徒会室の、机へ続く赤い道のまん中に、柱が立たない／食堂の鍋の音は、調理台から（購買のカウンターから鳴っていた）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { ambienceSpots } from '../src/dungeon/ambienceSpots.js';
import { frontWall, insideAt, outWindow, wallSpec } from '../src/ui/academy/rooms.js';
import { isSea } from '../src/ui/academy/water.js';

/** 種を決めた乱数（階の形が、流すたびに変わらないように） */
function seeded(a) {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function floor(terrain, seed) {
  const save = createDefaultSave(), keep = Math.random;
  save.currentRun.stageId = 'academy';
  save.currentRun.seed = (seed * 7919 + 13) >>> 0;
  freshDreamHero(save);
  Math.random = seeded(seed * 104729 + 7);
  try {
    const ex = new Exploration(B, save);
    ex.pickTheme = () => null;
    save.currentRun.nextTerrain = terrain;
    ex.startFloor(terrain === 'councilRoom' ? 5 : 1 + (seed % 4));
    assert.equal(ex.map.terrain, terrain);
    return ex.map;
  } finally { Math.random = keep; }
}
const SEEDS = [1, 2, 3, 4, 5, 6];
const plain = (m, x, y) => x < 0 || y < 0 || x >= m.w || y >= m.h || (m.tiles[y * m.w + x] === TILE.WALL && (!m.deco[y * m.w + x] || m.deco[y * m.w + x] === DECO.BBOARD));

// 窓：向こう 3 マスが壁の所だけ。どの地形にも、部屋の壁がある
for (const terrain of ['classWing', 'clinicLab', 'gymField', 'canteen', 'bookMusic', 'dormShrine', 'councilRoom']) {
  let rooms = 0, windows = 0;
  for (const s of SEEDS) {
    const m = floor(terrain, s);
    for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
      if (!plain(m, x, y) || plain(m, x, y + 1)) continue;
      const S = wallSpec(m, terrain, x, y);
      assert.equal(Boolean(S), insideAt(m, x, y + 1), `${terrain} 種 ${s}（${x}, ${y}）：部屋の中を向いた壁だけに、部屋の絵`);
      if (S) rooms++;
      if (!outWindow(m, terrain, x, y)) continue;
      windows++;
      for (let k = 1; k <= 3; k++) assert.ok(plain(m, x, y - k), `${terrain} 種 ${s}（${x}, ${y}）：窓の向こうが部屋`);
    }
  }
  assert.ok(rooms > 60, `${terrain}：部屋の壁 ${rooms}`);
  if (terrain !== 'gymField') assert.ok(windows > 0, `${terrain}：外の光の入る窓が、1 つも無い`);
}

// 手前の壁：主人公の行までは絵のまま、つぎの行から無地。歩くあいだは、あいだの値
assert.equal(frontWall(9, { x: 4, y: 10 }), 0);
assert.equal(frontWall(10, { x: 4, y: 10 }), 0);
assert.equal(frontWall(11, { x: 4, y: 10 }), 1);
assert.ok(Math.abs(frontWall(11, { x: 4, y: 10.5 }) - 0.5) < 1e-9);
assert.equal(frontWall(11, null), 0, '主人公がいない絵（見取り図など）では、変えない');

// 海：北のふちまで続く。海の北に、建物の壁が立たない
for (const s of SEEDS) {
  const m = floor('poolBeach', s);
  let sea = 0;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (m.deco[y * m.w + x] !== DECO.LAKE) continue;
    sea++;
    if (y > 0) assert.ok(!plain(m, x, y - 1), `浜 種 ${s}（${x}, ${y}）：海の向こうに、壁`);
    assert.ok(isSea(m, x, y));
  }
  assert.ok(sea > 80, `浜 種 ${s}：海 ${sea} マス`);
  assert.ok(isSea(m, 5, -20) && isSea(m, -20, 0), `浜 種 ${s}：地図の外も、海の続き`);
}

// 生徒会室：机の前の赤い道のまん中に、柱が立たない
for (const s of SEEDS) {
  const m = floor('councilRoom', s), c = m.bossSpot;
  assert.ok(c && m.columns?.size > 4, `生徒会室 種 ${s}：柱 ${m.columns?.size}`);
  for (const q of m.columns.values()) assert.ok(q.x !== c.x || m.deco[q.y * m.w + q.x] !== DECO.REDCARPET, `生徒会室 種 ${s}：赤い道のまん中（${q.x}, ${q.y}）に柱`);
}

// 食堂の鍋の音：調理台のマスからだけ
for (const s of SEEDS) {
  const m = floor('canteen', s), at = ambienceSpots(m, 'pot');
  assert.ok(at.length > 0, `食堂 種 ${s}：鍋の音の出どころが無い`);
  for (const p of at) assert.equal(m.deco[p.y * m.w + p.x], DECO.TDESK, `食堂 種 ${s}：鍋の音が、調理台ではない所（${p.x}, ${p.y}）から`);
}
console.log('test-academy-rooms: すべて成功');
