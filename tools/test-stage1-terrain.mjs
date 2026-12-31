// 2026-11-23：ステージ 1 の地形（dungeon/dungeonTerrains.js）。石の回廊・牢獄の区画・霧の浴場・崩れた書庫と、階段での選び方
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { FloorMap } from '../src/dungeon/floorMap.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';

const walkable = (g) => (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.tiles[y * g.w + x] !== TILE.WALL;
const count = (g, d) => g.deco.reduce((n, v) => n + (v === d ? 1 : 0), 0);

// ---- どの地形も：入口から階段・敵の場所まで行ける ----
for (const t of ['stone', 'prison', 'bath', 'library', 'aqueduct', 'fungus']) {
  for (let seed = 1; seed <= 12; seed++) {
    const g = generateFloor(seed * 7717, 2, B, {}, {}, null, 'dungeon', null, { terrain: t });
    assert.equal(g.terrain, t);
    const dist = bfsDistances(g.w, g.h, walkable(g), g.start.x, g.start.y);
    assert.ok(dist[g.stairs.y * g.w + g.stairs.x] > 0, `${t}：階段へ行ける（seed ${seed}）`);
    for (const s of g.enemySpawns) assert.ok(dist[s.y * g.w + s.x] >= 0, `${t}：敵の場所へ行ける`);
    // 閉じた牢の中のほかは、床がぜんぶつながっている
    const closed = new Set(g.cells.filter((c) => !c.open).flatMap((c) => c.inside.map((p) => p.y * g.w + p.x)));
    for (let k = 0; k < g.tiles.length; k++) if (g.tiles[k] !== TILE.WALL && !closed.has(k)) assert.ok(dist[k] >= 0, `${t}：床はつながっている（seed ${seed}）`);
    if (t === 'prison') {
      assert.ok(g.cells.length >= 3, `牢がある（${g.cells.length}）`);
      const m = new FloorMap(g);
      const b = g.cells[0].bars[0];
      assert.equal(m.isOpaque(b.x, b.y), false, '鉄格子の向こうは見える');
      for (const c of g.cells.filter((x) => x.open)) assert.ok(c.inside.every((p) => dist[p.y * g.w + p.x] >= 0), '開いた牢には入れる');
      for (const c of g.cells.filter((x) => !x.open)) assert.ok(c.inside.every((p) => dist[p.y * g.w + p.x] < 0), '閉じた牢には入れない');
    }
    if (t === 'bath') {
      assert.ok(count(g, DECO.STEAM) > 30, '湯気');
      assert.ok(g.deco.some((d, k) => d === DECO.WATER && g.tiles[k] === TILE.WALL), '湯船（通れない）');
    }
    if (t === 'library') {
      assert.ok(count(g, DECO.SHELF) > 20, '本棚');
      const m = new FloorMap(g);
      const k = g.deco.findIndex((d) => d === DECO.SHELF);
      assert.equal(m.isOpaque(k % g.w, Math.floor(k / g.w)), true, '本棚は見通しをふさぐ');
    }
  }
}

// ---- 探索 ----
function enter(terrain) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'dungeon';
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
  save.currentRun.nextTerrain = terrain;
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: 'edgeCorridor' };
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  return { save, exp, c: exp.combat };
}
{
  // 階段：4 つから 2 つ
  const { exp } = enter('stone');
  assert.equal(exp.map.terrain, 'stone');
  let got = null;
  exp.on('nextFloor', (ev) => { got = ev; });
  exp.descend();
  assert.equal(got?.terrains?.length, 2, '地形の候補が 2 つ');
  exp.goNextFloor(got.terrains[1]);
  assert.equal(exp.map.terrain, got.terrains[1], '選んだ地形');
}
{
  // 牢獄：閉じた牢に女の子。格子の隣を通ると、手が伸びてくる
  let tried = 0;
  for (let i = 0; i < 6 && !tried; i++) {
    const { exp, c } = enter('prison');
    const caged = exp.units.filter((u) => u.caged);
    if (!caged.length) continue;
    tried += 1;
    const u = caged[0];
    const cell = exp.prisonCells.find((x) => x.inside.some((p) => p.x === u.tx && p.y === u.ty));
    assert.ok(cell && !cell.open, '閉じた牢の中');
    // 格子の外側（牢と反対）へ
    const b = cell.bars[0];
    const dy = b.y > u.ty ? 1 : -1;
    const spot = [{ x: b.x, y: b.y + dy }, { x: b.x + 1, y: b.y + dy }, { x: b.x - 1, y: b.y + dy }].find((p) => exp.map.isWalkable(p.x, p.y) && !exp.unitAt(p.x, p.y));
    if (!spot) continue;
    exp.hero.moveTo(spot.x, spot.y);
    const mp0 = c.hs.mp;
    c.hs.mp = Math.max(10, c.hs.mp);
    c.prisonGrab();
    assert.ok(c.hs.mp < Math.max(10, mp0) || c.conditions.has?.('pinned'), '格子の手に吸われた');
  }
  assert.ok(tried > 0, '牢の子を確かめた');
}
{
  // 2026-12-28：女の子のそばへ飛ばすしかけは、閉じた牢の中へは飛ばさない（出られなくなっていた）
  let tried = 0;
  for (let i = 0; i < 8 && tried < 2; i++) {
    const { exp, c } = enter('prison');
    const caged = exp.units.filter((u) => u.caged);
    if (!caged.length) continue;
    tried += 1;
    const start = { x: exp.hero.tx, y: exp.hero.ty };
    const ok = () => { const d = bfsDistances(exp.map.w, exp.map.h, exp.walk, exp.hero.tx, exp.hero.ty); return d[exp.map.stairs.y * exp.map.w + exp.map.stairs.x] >= 0; };
    assert.ok(ok(), '階段まで歩ける');
    exp.units = exp.units.filter((u) => u === exp.hero || u.caged);   // 牢の子しかいない
    exp.waveQueue = [];
    exp.refresh();
    for (let k = 0; k < 12; k++) {
      exp.hero.moveTo(start.x, start.y);
      exp.refresh();
      c.triggerFloorTrap({ id: 'warp' });
      assert.ok(ok(), '転移陣：階段まで歩ける所にいる');
      c.warpHero({ x: caged[0].tx, y: caged[0].ty });
      assert.ok(ok(), 'ワープ：階段まで歩ける所にいる');
    }
  }
  assert.ok(tried > 0, '牢のある階で確かめた');
}
{
  // 浴場：湯気の中は 2 マスまで
  const { exp } = enter('bath');
  const m = exp.map;
  const k = m.deco.findIndex((d, i) => d === DECO.STEAM && m.tiles[i] !== TILE.WALL && !exp.unitAt(i % m.w, Math.floor(i / m.w)));
  const x = k % m.w;
  const y = Math.floor(k / m.w);
  exp.hero.moveTo(x, y);
  m.updateVisibility(x, y, B);
  for (let i = 0; i < m.visible.length; i++) {
    if (!m.visible[i]) continue;
    const d = Math.max(Math.abs((i % m.w) - x), Math.abs(Math.floor(i / m.w) - y));
    assert.ok(d <= B.stages.dungeon.terrains.bath.bath.steamR, `湯気の中：遠くは見えない（${d}）`);
  }
}
console.log('stage1 terrain: ok');

// ---- 最後の階：吹き抜けの大広間 ----
import { stageDungeon } from '../src/data/stages.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
{
  const last = stageDungeon(B, 'dungeon').floorsPerDungeon;
  const g = generateFloor(31337, last, B, {}, {}, null, 'dungeon');
  assert.equal(g.terrain, 'boss');
  assert.ok(g.boss && g.atrium, '吹き抜けの大広間');
  const dist = bfsDistances(g.w, g.h, walkable(g), g.start.x, g.start.y);
  assert.ok(dist[g.stairs.y * g.w + g.stairs.x] > 0, '出口へ行ける（階段を上がって）');
  assert.equal(g.deco[g.start.y * g.w + g.start.x] === DECO.BALCONY, false, '入口は 1 階');
  // 1 階と回廊は、隣り合わない（階段のマスだけでつながる）
  for (let k = 0; k < g.tiles.length; k++) {
    if (g.deco[k] !== DECO.BALCONY) continue;
    const x = k % g.w;
    const y = (k - x) / g.w;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const q = (y + dy) * g.w + x + dx;
      const ok = g.tiles[q] === TILE.WALL || g.deco[q] === DECO.BALCONY || g.deco[q] === DECO.STEPS || g.tiles[q] === TILE.STAIRS;
      assert.ok(ok, '1 階と回廊は隣り合わない');
    }
  }
  const m = new FloorMap(g);
  const r = g.deco.findIndex((d) => d === DECO.RAIL);
  assert.equal(m.isOpaque(r % g.w, Math.floor(r / g.w)), false, '手すりの向こうは見える');
  assert.equal(g.enemySpawns.length, 0, 'ふつうの湧きは無い（回廊と 1 階に、決まった数）');

  // 探索：回廊に、遠くの技を持つ子。主人公が 1 階にいるあいだは、歩かない
  const save = createDefaultSave();
  save.currentRun.stageId = 'dungeon';
  save.currentRun.seed = 99;
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  exp.startFloor(last);
  const perched = exp.units.filter((u) => u.perch);
  assert.ok(perched.length >= B.stages.dungeon.bossMap.perch.min, `回廊の子 ${perched.length} 人`);
  for (const u of perched) {
    assert.ok(exp.map.onBalcony(u.tx, u.ty), '回廊の上');
    assert.ok(Object.values(B.skills).length && (u.speciesId), '子');
  }
  assert.ok(!exp.units.some((u) => u.kind === 'adventurer' || u.kind === 'npc'), '冒険者・行商はいない');
  const u = perched[0];
  const x0 = u.tx;
  const y0 = u.ty;

  // 動かない（行動の関数の名前はくじに左右されないように、重みでも確かめる）
  const { actions } = exp.combat.enemyActions(u, 8, true);
  assert.ok(actions.filter((a) => a.category === 'move').every((a) => a.weight === 0), '回廊の子は、歩かない');
  assert.equal(u.tx, x0);
  assert.equal(u.ty, y0);
  // 主人公が回廊に上がると、ふつうに戦う
  const bal = g.atrium ? exp.map.tiles.findIndex((t, k) => exp.map.deco[k] === DECO.BALCONY && !exp.unitAt(k % exp.map.w, Math.floor(k / exp.map.w))) : -1;
  exp.hero.moveTo(bal % exp.map.w, Math.floor(bal / exp.map.w));
  exp.combat.enemyActions(u, 8, true);
  assert.equal(u.perch, false, '上がってきたら、降りてくる');
}
console.log('stage1 atrium: ok');
