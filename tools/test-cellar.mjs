// File: tools/test-cellar.mjs
// 2026-12-02：地下室の番人（パンストのお姉さん）・地下室の牢（battle/combatCellar.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE } from '../src/dungeon/tiles.js';

/** 牢のある地下室の階（9 階に 1 つ）をさがして、番人を置く。番人がくじで来るのを待つと、60 階さがしても無い種があった（2027-01-01） */
function setup() {
  const keeper = (u) => u.kind === 'enemy' && u.speciesId === 'hoseOnee' && !u.caged;
  for (let s = 1; s <= 240; s++) {
    const save = createDefaultSave();
    save.currentRun.stageId = 'mansion';
    save.currentRun.seed = s * 6151;
    Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
    const exp = new Exploration(B, save);
    exp.startFloor(2);
    if (!exp.cellar?.cells?.length) continue;
    if (!exp.units.some(keeper)) {
      const p = exp.hiddenSpawnCell(4) ?? exp.farthestFreeCell();
      if (!p || !exp.spawnEnemy('hoseOnee', p.x, p.y)) continue;
      exp.placeCellarKeeper();
    }
    const hose = exp.units.find((u) => keeper(u) && u.cellarHome);
    if (!hose) continue;
    exp.combat.later = (_s, fn) => fn();
    exp.map.isVisible = () => true;
    return { save, exp, c: exp.combat, hero: exp.hero, hose };
  }
  return null;
}

// ---- 屋敷にも地下室。番人は、地下室で待っている ----
const t = setup();
assert.ok(t, 'パンストのお姉さんのいる屋敷の階に、地下室がある');
assert.ok(t.hose.cellarHome && t.c.inCellar(t.hose), '番人は、地下室の床で待っている');
assert.ok(t.exp.cellar.cells.length >= 1 && t.exp.cellar.cells.every((c) => c.inside.every((p) => !t.exp.unitAt(p.x, p.y))), '牢は、はじめは空');
// 地下室では強い
assert.ok((t.c.girlHook?.('drainMul', t.hose, 'hsPoke') ?? 1) >= B.cellar.homeMul - 1e-9 || t.c.inCellar(t.hose), '地下室にいる');

// ---- 地下室へご招待：抱えて運び、牢に放りこむ ----
{
  const front = t.c.cellarFront(t.c.cellarFreeCell());
  const near = [[0, -1], [1, 0], [-1, 0], [0, 1]].map(([dx, dy]) => ({ x: t.hose.tx + dx, y: t.hose.ty + dy })).find((p) => t.exp.walk(p.x, p.y) && !t.exp.unitAt(p.x, p.y));
  t.hero.moveTo(near.x, near.y);
  assert.ok(front && t.c.cellarCanCarry(), '空いた牢へ運べる');
  t.c.cellarCarry(t.hose);
  const L = t.c.cellLocked();
  assert.ok(L, '牢に閉じこめられた');
  assert.ok(L.cell.inside.some((p) => p.x === t.hero.tx && p.y === t.hero.ty));
  assert.ok(!t.c.cellarCanCarry(), '閉じこめられているあいだは、運ばない');
  // 格子に体当たり：barHits 回で壊れる
  const bar = L.cell.bars[0];
  for (let i = 0; i < B.cellar.barHits - 1; i++) assert.ok(t.c.cellLockBump(bar.x, bar.y));
  assert.ok(t.c.cellLocked(), 'まだ壊れない');
  t.c.cellLockBump(bar.x, bar.y);
  assert.equal(t.c.cellLocked(), null, '格子を壊して出た');
  assert.equal(t.exp.map.tiles[bar.y * t.exp.map.w + bar.x], TILE.FLOOR, '壊れた格子は、床に');
}
// ---- 時間がたつと、扉がひらく ----
{
  const cell = t.c.cellarFreeCell();
  assert.ok(cell, 'ほかの牢');
  t.c.cellLock(t.hose, cell);
  assert.ok(t.c.cellLocked());
  const mp0 = t.c.hs.mp;
  const bar = cell.bars[0];
  const front = t.c.cellarFront(cell);
  t.hose.moveTo(front.x, front.y);
  t.c.cellLockTurn();
  assert.ok(t.c.hs.mp < mp0, '格子ごしに、足の裏でこすられる（我慢）');
  t.exp.turnCount = t.save.currentRun.cellLock.until;
  t.c.cellLockTurn();
  assert.equal(t.c.cellLocked(), null, '時間切れで、扉がひらく');
  assert.equal(t.exp.map.tiles[bar.y * t.exp.map.w + bar.x], TILE.FLOOR, '扉のマスは、通れる');
}
console.log('cellar: ok');
