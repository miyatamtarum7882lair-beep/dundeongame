// File: tools/test-rooftop.mjs
// 淫魔の繁華街の「屋上のネオン」（2026-12-31。src/dungeon/rooftopTerrain.js・src/ui/rooftop/）
//   谷間は、向こうが見えるが、歩けない（落ちるしくみは無い）／屋上どうしは、渡り板でだけつながる／渡り板の口はふさがない
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { checkFloor, checkSame, checkTables, DECO, enter, reach, TILE } from './mapChecks.mjs';

checkTables('district', 'rooftop');
const seed0 = 1 + Math.floor(Math.random() * 1e6);
checkSame('district', 'rooftop', seed0);
for (let k = 0; k < 8; k++) {
  const seed = seed0 + k * 7919, tag = `屋上のネオン 種 ${seed}`, ex = enter('district', 'rooftop', seed), m = ex.map, R = m.district.rooftop;
  const { go } = checkFloor(ex, { cells: [950, 1500], girls: [3, 18], exit: 24 }, tag);
  const at = (x, y) => y * m.w + x;
  for (let i = 0; i < m.tiles.length; i++) {
    const x = i % m.w, y = (i - x) / m.w;
    if (m.deco[i] === DECO.ROOFGAP) assert.ok(!m.isWalkable(x, y) && !m.isOpaque(x, y), `${tag}：谷間 (${x},${y}) は、歩けないが、向こうが見える`);
    if (m.tiles[i] === TILE.WALL) assert.notEqual(m.deco[i], DECO.NONE, `${tag}：谷間でも置き物でもない壁 (${x},${y})`);
    if (m.isWalkable(x, y)) assert.ok(m.deco[i] === DECO.BRIDGE || R.roofs.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h), `${tag}：屋上でも板でもない床 (${x},${y})`);
    if (x < 2 || y < 2 || x >= m.w - 2 || y >= m.h - 2) assert.equal(m.deco[i], DECO.ROOFGAP, `${tag}：地図のふちは、谷`);
  }
  // 渡り板：幅 2。板を外すと、どの屋上も、となりへ行けない（板だけがつないでいる）
  assert.ok(R.planks.length >= R.roofs.length - 1 && R.planks.length <= R.roofs.length + 6, `${tag}：渡り板 ${R.planks.length} 枚・屋上 ${R.roofs.length}`);
  const board = new Set(R.planks.flatMap((p) => Array.from({ length: p.w * p.h }, (_, i) => at(p.x + (i % p.w), p.y + Math.floor(i / p.w)))));
  for (const p of R.planks) {
    assert.equal(p.dir === 'h' ? p.h : p.w, 2, `${tag}：渡り板の幅`);
    for (const i of [at(p.x, p.y), at(p.x + p.w - 1, p.y + p.h - 1)]) assert.ok(m.deco[i] === DECO.BRIDGE && go[i], `${tag}：渡り板 (${p.x},${p.y})`);
    // 口の外の 2 マスには、何も立っていない
    for (let q = 0; q < 2; q++) for (const [x, y] of p.dir === 'h' ? [[p.x - 1, p.y + q], [p.x + p.w, p.y + q]] : [[p.x + q, p.y - 1], [p.x + q, p.y + p.h]]) assert.ok(m.isWalkable(x, y), `${tag}：渡り板の口がふさがっている (${x},${y})`);
  }
  for (const r of R.roofs) {
    const from = { x: r.x + (r.w >> 1), y: r.y + (r.h >> 1) };
    if (!m.isWalkable(from.x, from.y)) continue;
    const seen = reach(m, from, { only: (x, y) => !board.has(at(x, y)) });
    for (let i = 0; i < seen.length; i++) if (seen[i]) { const x = i % m.w, y = (i - x) / m.w; assert.ok(x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h, `${tag}：板を渡らずに、となりの屋上へ (${x},${y})`); }
  }
  assert.ok(m.deco.includes(DECO.ACUNIT) || m.deco.includes(DECO.VENTPIPE), `${tag}：室外機か、換気の筒`);
}

// 床を描く間は glSceneActive() がいつも false（2026-12-31 に見つけた不具合：置き物の下の床が、一度も描かれていなかった）。床の層では glSceneReady() を使う
const layer = fs.readFileSync(new URL('../src/ui/view/floorLayer.js', import.meta.url), 'utf8');
assert.ok(!/glSceneActive\(\)/.test(layer.replace(/\/\/.*$/gm, '')), 'floorLayer.js で glSceneActive() を聞いている（いつも false）');
console.log('rooftop: ok');
