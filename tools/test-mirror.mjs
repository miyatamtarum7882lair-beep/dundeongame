// ステージ4：鏡の迷宮（夢魔の寝室はステージ5へ）
//   鏡の衝立（体当たりで割れる・音で気づかれる）・鏡像（そっくりの偽物）・合わせ鏡・結界を張る強敵
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor, TILE, DECO } from '../src/dungeon/generate.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { STAGES_BY_ID, stageUnlocked } from '../src/data/stages.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';

// ---- 並びと解放 ----
assert.equal(STAGES_BY_ID.mirror.no, 4);
assert.equal(STAGES_BY_ID.boudoir.no, 5);
assert.ok(stageUnlocked({ stageClears: { district: 1 }, debugSettings: {} }, 'mirror'), '繁華街を抜けたら、鏡の迷宮');
assert.ok(!stageUnlocked({ stageClears: { meadow: 1 }, debugSettings: {} }, 'mirror'));

// ---- 地形：鏡の衝立があり、どこもつながっている。始まり・階段は床 ----
let panes = 0;
for (let s = 1; s <= 12; s++) {
  const g = generateFloor(s * 7919, 1 + (s % 4), B, {}, {}, null, 'mirror');
  const walk = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.tiles[y * g.w + x] !== TILE.WALL;
  assert.ok(walk(g.start.x, g.start.y), '始まりは床');
  const dist = bfsDistances(g.w, g.h, walk, g.start.x, g.start.y);
  for (let k = 0; k < g.tiles.length; k++) if (g.tiles[k] !== TILE.WALL) assert.ok(dist[k] >= 0, '床はぜんぶつながっている');
  assert.equal(g.tiles[g.stairs.y * g.w + g.stairs.x], TILE.STAIRS);
  for (let k = 0; k < g.tiles.length; k++) if (g.deco[k] === DECO.MIRROR) { panes += 1; assert.equal(g.tiles[k], TILE.WALL, '鏡は壁'); }
}
assert.ok(panes > 12 * 8, `鏡の衝立がたくさんある（${panes}）`);
// ほかのステージには鏡は無い
{
  const g = generateFloor(5, 2, B, {}, {}, null, 'dungeon');
  assert.ok(!g.deco.some((d) => d === DECO.MIRROR));
}

function setup(floor = 1) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mirror';
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(floor);
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}
const has = (log, kind) => log.some((l) => l.kind === kind);

// ---- 結界を張る子が、どの階にも必ずいる（1 階から） ----
{
  const guarantee = B.stages.mirror.strong.guarantee;
  for (let i = 0; i < 6; i++) {
    const t = setup(1 + (i % 4));
    const real = t.exp.units.filter((u) => u.kind === 'enemy' && u.decoyOf == null);
    assert.ok(real.some((u) => guarantee.includes(u.speciesId)), '結界を張る子がいる');
    const strong = new Set(real.filter((u) => ENEMIES_BY_ID[u.speciesId].strong).map((u) => (u.twinId != null ? [u.id, u.twinId].sort().join() : String(u.id))));
    const themed = real.some((u) => u.comboId || u.dojoRole);   // 特別な階（二人組・道場）は、その顔ぶれのまま
    if (!themed) assert.ok(strong.size <= B.stages.mirror.strong.maxPerFloor, '強敵は 2 体（組）まで');
  }
}

// ---- 鏡像：そっくりの偽物。隣まで来ると、ただの鏡像だと分かる ----
{
  let found = null;
  for (let i = 0; i < 12 && !found; i++) {
    const t = setup(2);
    const d = t.exp.units.find((u) => u.reflection);
    if (d) found = { t, d };
  }
  assert.ok(found, '鏡像が立っている');
  const { t, d } = found;
  const owner = t.exp.units.find((u) => u.id === d.decoyOf);
  assert.equal(d.name, owner.name, '名前も同じ');
  assert.equal(d.decoyLook, 'clone', '見た目も同じ');
  t.exp.map.isWalkable = () => true;
  t.hero.moveTo(d.tx + 1, d.ty);
  t.c.revealReflections();
  assert.ok(d.revealed && d.decoyLook === 'ghost', '隣に来ると、ただの鏡像だと分かる');
  assert.ok(has(t.logs, 'reflectionRevealed'));
}

// ---- 鏡を割る：通れるようになり、音で近くの子が気づく ----
{
  const t = setup(1);
  const ex = t.exp;
  const map = ex.map;
  // 主人公を、鏡の隣の床へ
  let spot = null;
  for (let k = 0; k < map.tiles.length && !spot; k++) {
    if (map.deco[k] !== DECO.MIRROR) continue;
    const x = k % map.w;
    const y = (k - x) / map.w;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (map.tileAt(x + dx, y + dy) !== TILE.WALL && !ex.unitAt(x + dx, y + dy)) { spot = { x: x + dx, y: y + dy, mx: x, my: y, dx: -dx, dy: -dy }; break; }
    }
  }
  assert.ok(spot);
  ex.units = ex.units.filter((u) => u.kind !== 'enemy');
  const near = ex.spawnEnemy('kitten', spot.x, spot.y, 10);
  ex.units = ex.units.filter((u) => u !== near);
  ex.hero.moveTo(spot.x, spot.y);
  const listener = ex.spawnEnemy('kitten', ...(() => { const c = ex.freeNear(spot.x, spot.y); return [c.x, c.y]; })(), 10);
  listener.lured = false;
  ex.refresh();
  // 合わせ鏡：鏡の前で番を終えると、経験値が濃くなる
  const d0 = t.c.expDensity?.() ?? 0;
  const r = Math.random;
  Math.random = () => 0;
  try { ex.tickMirror(); } finally { Math.random = r; }
  assert.ok((t.c.expDensity?.() ?? 1) > d0, '合わせ鏡で、経験値が濃くなる');
  assert.ok(has(t.logs, 'mirrorGaze'));
  assert.ok(ex.isMirrorPane(spot.mx, spot.my));
  ex.doMove(spot.dx, spot.dy, false);
  assert.equal(map.tileAt(spot.mx, spot.my), TILE.FLOOR, '割れて床になった');
  assert.ok(!ex.isMirrorPane(spot.mx, spot.my));
  assert.ok(listener.lured, '割れた音で気づかれる');
  assert.ok(has(t.logs, 'mirrorBroken'));
}

console.log('mirror maze: ok');
