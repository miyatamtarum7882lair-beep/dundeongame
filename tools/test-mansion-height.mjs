// File: tools/test-mansion-height.mjs
// 2026-12-01：屋敷の高さ（dungeon/mansionRooms.js の addElevation・exploration.heightBlock・floorMap の見え方・combatMansion の突き落とし）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { FloorMap } from '../src/dungeon/floorMap.js';
import { climbOk, reachOk } from '../src/dungeon/levels.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';

// ---- どの部屋の階でも、段差のきまり（上るのは段からだけ）で、すべての床と出口に行ける ----
const DIRS4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
for (const terrain of ['ballroom', 'chapel', 'portrait', 'shrine', 'bath']) {
  for (let s = 1; s <= 6; s++) {
    const g = generateFloor(s * 7919 + 11, 3, B, {}, {}, null, 'mansion', null, { terrain });
    const fm = new FloorMap(g);
    const floor = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.tiles[y * g.w + x] !== TILE.WALL;
    const steps = (x, y) => g.deco[y * g.w + x] === DECO.STEPS;
    const seen = new Uint8Array(g.w * g.h);
    const q = [[g.start.x, g.start.y]];
    seen[g.start.y * g.w + g.start.x] = 1;
    while (q.length) {
      const [x, y] = q.pop();
      for (const [dx, dy] of DIRS4) {
        const nx = x + dx;
        const ny = y + dy;
        if (!floor(nx, ny) || seen[ny * g.w + nx]) continue;
        if (!climbOk(fm, x, y, nx, ny)) continue;   // 上るのは段・梯子からだけ（2026-12-03：dungeon/levels.js）
        seen[ny * g.w + nx] = 1;
        q.push([nx, ny]);
      }
    }
    assert.ok(seen[g.stairs.y * g.w + g.stairs.x], `${terrain}（${s}）：出口に行ける`);
    let lost = 0;
    const cellIn = new Set((g.cells ?? []).filter((c) => !c.open).flatMap((c) => c.inside.map((p) => p.y * g.w + p.x)));   // 地下室の閉じた牢の中（2026-12-02）
    for (let k = 0; k < g.tiles.length; k++) if (g.tiles[k] !== TILE.WALL && !seen[k] && !cellIn.has(k)) lost++;
    assert.equal(lost, 0, `${terrain}（${s}）：どの床にも行ける`);
  }
}
// 要所だけ：回廊・高台・湯船
{
  const has = (terrain, fn) => [1, 2, 3, 4, 5].some((s) => fn(generateFloor(s * 31, 3, B, {}, {}, null, 'mansion', null, { terrain })));
  assert.ok(has('ballroom', (g) => g.deco.some((d) => d === DECO.BALCONY)), '舞踏室：回廊');
  assert.ok(has('chapel', (g) => g.deco.some((d) => d === DECO.BALCONY) && g.deco.some((d) => d === DECO.STEPS)), '礼拝堂：回廊と階段');
  assert.ok(has('shrine', (g) => g.height?.some((v) => v > 0)), '狐の社：高台');
  assert.ok(has('bath', (g) => g.height?.some((v) => v < 0)), '大浴場：低い湯船');
  assert.ok(has('lab', (g) => (g.relief?.structures ?? []).length >= 2 && g.height?.some((v) => v >= 4)), '研究室の階にも、大きな立体構造（1 階ぶんの高さ。2026-12-03）');
  assert.ok([1, 2, 3, 4, 5, 6].some((s) => (generateFloor(s * 77, 1, B, {}, {}, null, 'mansion').relief?.structures ?? []).some((o) => o.kind === 'imperial')), '玄関の階に、大階段');
}

function setup(terrain) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  save.currentRun.nextTerrain = terrain;
  const exp = new Exploration(B, save);
  exp.startFloor(3);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  Object.assign(exp.map, { theme: null, duskR: null, blindR: null });   // 特別な階（暗闇など）の視界は、ここでは外す
  return { save, exp, c: exp.combat, hero: exp.hero, map: exp.map };
}
/** 高い床（段ではない）と、その南の低い床（段ではない）の組 */
function ledgeOf(map) {
  for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
    if (map.heightAt(x, y) > 0 && map.isWalkable(x, y) && map.decoAt(x, y) !== DECO.STEPS && map.isWalkable(x, y + 1) && map.heightAt(x, y + 1) <= 0 && map.decoAt(x, y + 1) !== DECO.STEPS) return { hi: { x, y }, lo: { x, y: y + 1 } };
  }
  return null;
}
// ---- 段差：下からは上れない。上からは飛び降りられる ----
{
  const t = setup('shrine');
  const L = ledgeOf(t.map);
  assert.ok(L, '高台の縁がある');
  t.hero.moveTo(L.lo.x, L.lo.y);
  t.exp.refresh();
  t.exp.doMove(0, -1, false);
  assert.deepEqual([t.hero.tx, t.hero.ty], [L.lo.x, L.lo.y], '段差が高くて、上れない');
  t.hero.moveTo(L.hi.x, L.hi.y);
  t.exp.refresh();
  assert.equal(t.exp.heightBlock(L.hi.x, L.hi.y, L.lo.x, L.lo.y), false, '飛び降りられる');
  // 見え方：高台からは、遠くまで見える
  t.map.updateVisibility(L.hi.x, L.hi.y, B);
  const hiSee = t.map.fovR;
  t.map.updateVisibility(L.lo.x, L.lo.y, B);
  const loSee = t.map.fovR;
  assert.ok(hiSee > loSee, `高台のほうが見渡せる（${hiSee} / ${loSee}）`);
  // 突き落とし：縁のとなりの子が予告して、次の番に落とす
  t.hero.moveTo(L.hi.x, L.hi.y);
  t.exp.refresh();
  // 2026-12-12：突き落とす子は、主人公と高さの上で触れ合えるマスに（高台の下からは、手が届かない）
  const near = [[-1, 0], [1, 0], [0, -1]].map(([dx, dy]) => ({ x: L.hi.x + dx, y: L.hi.y + dy })).filter((p) => t.map.isWalkable(p.x, p.y) && !t.exp.unitAt(p.x, p.y) && reachOk(t.map, p.x, p.y, L.hi.x, L.hi.y));
  const e = near.reduce((u, p) => u ?? t.exp.spawnEnemy('bustFox', p.x, p.y, 30), null);
  assert.ok(e);
  const r = Math.random; Math.random = () => 0;
  let it;
  try { it = t.c.mansionPushIntent(e, 1); } finally { Math.random = r; }
  assert.equal(it?.kind, 'push', '突き落とす予告');
  const h0 = t.map.heightAt(t.hero.tx, t.hero.ty);   // 立体構造の上（高さ 2 以上）のこともある（2026-12-04）
  t.c.tacticAct(e, 1);
  assert.ok(t.map.heightAt(t.hero.tx, t.hero.ty) < h0, `下へ突き落とされた（${h0} → ${t.map.heightAt(t.hero.tx, t.hero.ty)}）`);
  assert.ok(t.c.conditions.has('charmed'), '落ちて、動けない');
}
// ---- 湯船の中は、湯気で見えにくい ----
{
  const t = setup('bath');
  let low = null;
  let rim = null;
  for (let k = 0; k < t.map.tiles.length && (!low || !rim); k++) {
    const x = k % t.map.w;
    const y = Math.floor(k / t.map.w);
    if (!t.map.isWalkable(x, y)) continue;
    if (!low && t.map.heightAt(x, y) === -1) low = { x, y };   // 湯船（-1）。地下室（もっと深い）は、灯りのある部屋なので除く（2026-12-02）
    if (!rim && t.map.heightAt(x, y) === 0 && t.map.decoAt(x, y) === DECO.STEAM) rim = { x, y };
  }
  assert.ok(low && rim);
  t.map.updateVisibility(low.x, low.y, B);
  const lowSee = t.map.fovR;
  t.map.updateVisibility(rim.x, rim.y, B);
  const rimSee = t.map.fovR;
  assert.ok(lowSee < rimSee, `湯船の中は見えにくい（${lowSee} / ${rimSee}）`);
}
// ---- 回廊：上から撃つだけで降りてこない子がいる ----
{
  let ok = false;
  for (let i = 0; i < 6 && !ok; i++) {
    const save = createDefaultSave();
    save.currentRun.stageId = 'mansion';
    save.currentRun.nextTerrain = 'ballroom';
    const exp = new Exploration(B, save);
    exp.startFloor(3);
    ok = exp.units.some((u) => u.kind === 'enemy' && u.perch && exp.map.onBalcony(u.tx, u.ty));
  }
  assert.ok(ok, '回廊の上から撃つ子');
}
console.log('mansion height: ok');
