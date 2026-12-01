// File: tools/test-carry-dest.mjs
// 2026-12-01：運ばれる先（battle/combatCarryDest.js）：お仕置き部屋の木馬・魔女の大釜
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { DECO, TILE } from '../src/dungeon/generate.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.fountain = null;
  exp.combat.later = (_s, fn) => fn();
  // 置き物は、いったんぜんぶ消して、主人公のそばに 1 つだけ置く
  for (let k = 0; k < exp.map.deco.length; k++) if (exp.map.deco[k] === DECO.HORSE || exp.map.deco[k] === DECO.CAULDRON) exp.map.deco[k] = DECO.NONE;
  // 主人公のまわり 11×11 を、ただの床にする（屋敷は部屋が狭く、置き物も多い）
  const s = { x: Math.min(exp.map.w - 7, Math.max(6, exp.hero.tx)), y: Math.min(exp.map.h - 7, Math.max(6, exp.hero.ty)) };
  for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { const k = (s.y + dy) * exp.map.w + s.x + dx; exp.map.tiles[k] = TILE.FLOOR; exp.map.deco[k] = DECO.NONE; }
  exp.map.computeEdges();
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
function place(t, deco, dx) {
  const k = t.hero.ty * t.exp.map.w + t.hero.tx + dx;
  t.exp.map.tiles[k] = TILE.WALL;
  t.exp.map.deco[k] = deco;
  t.exp.map.computeEdges();
}
const withZero = (fn) => { const r = Math.random; Math.random = () => 0; try { return fn(); } finally { Math.random = r; } };

// ---- 木馬：トレーナーは、お仕置き部屋の木馬へ ----
{
  const t = setup();
  place(t, DECO.HORSE, 4);
  const e = t.exp.spawnEnemy('tamer', t.hero.tx - 1, t.hero.ty, 30);
  const it = withZero(() => t.c.carryDestIntent(e, 1));
  assert.equal(e.tactic?.dest, 'horse', 'トレーナーは、木馬へ運ぶ');
  assert.equal(it?.kind, 'carry');
  t.exp.turnCount = e.tactic.at;
  t.c.tacticAct(e, 1);
  assert.ok(t.hero.tx >= t.exp.hero.tx && t.run.horseRide, '木馬まで運ばれて、乗せられた（着かないと乗せられない）');
  assert.ok(t.c.conditions.has('pinned'), '降りられない');
  assert.ok(t.c.trapCaged(), 'ハートの檻が降りる');
  const n0 = t.c.spills().length;
  t.c.horseTurn();
  assert.ok(t.c.spills().length > n0, '木馬の上で、こぼれる');
}
// ---- 大釜：ミルクのお姉さんは、魔女の大釜へ ----
{
  const t = setup();
  place(t, DECO.CAULDRON, -4);
  const e = t.exp.spawnEnemy('milkMama', t.hero.tx + 1, t.hero.ty, 30);
  withZero(() => t.c.carryDestIntent(e, 1));
  assert.equal(e.tactic?.dest, 'cauldron', 'ミルクのお姉さんは、大釜へ運ぶ');
  t.exp.turnCount = e.tactic.at;
  const n0 = t.c.spills().length;
  t.c.tacticAct(e, 1);
  assert.ok(t.run.shrinkUntil > (t.exp.turnCount ?? 0), '小さくされた');
  assert.ok(t.c.spills().length > n0, '大釜の湯気で、こぼれた');
}
// ---- 好きな先が無ければ、ほかの先へ（泉） ----
{
  const t = setup();
  t.exp.fountain = { x: t.hero.tx + 3, y: t.hero.ty, offered: 0 };
  const e = t.exp.spawnEnemy('tamer', t.hero.tx - 1, t.hero.ty, 30);
  withZero(() => t.c.carryDestIntent(e, 1));
  assert.ok(e.tactic?.fountain, '木馬が無ければ、泉へ');
}
// ---- 2026-12-01：距離の上限は無し。遠い木馬でも、道がつながっていれば運ばれて、着く ----
{
  const t = setup();
  const ex = t.exp;
  const hero = t.hero;
  // 主人公から、道のりでいちばん遠い床（部屋の中）に木馬を置く
  const dist = (await import('../src/dungeon/gridMath.js')).bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y), hero.tx, hero.ty);
  let far = -1;
  for (let k = 0; k < dist.length; k++) if (dist[k] > (far < 0 ? -1 : dist[far])) far = k;
  const fx = far % ex.map.w;
  const fy = Math.floor(far / ex.map.w);
  assert.ok(dist[far] > 20, `遠い（道のり ${dist[far]}）`);
  ex.map.tiles[far] = TILE.WALL;
  ex.map.deco[far] = DECO.HORSE;
  ex.map.computeEdges();
  const e = ex.spawnEnemy('tamer', hero.tx - 1, hero.ty, 30);
  withZero(() => t.c.carryDestIntent(e, 1));
  assert.equal(e.tactic?.dest, 'horse', '遠い木馬でも、運ぶ');
  ex.turnCount = e.tactic.at;
  t.c.tacticAct(e, 1);
  assert.ok(Math.max(Math.abs(hero.tx - fx), Math.abs(hero.ty - fy)) <= 1 && t.run.horseRide, '遠くの木馬まで運ばれて、乗せられた');
  assert.ok(ex.busyTotal <= B.carryDest.maxSec + 0.5, `長い道のりでも、運ぶ演出は ${B.carryDest.maxSec} 秒ほど（${ex.busyTotal.toFixed(1)} 秒）`);
}
console.log('carry dest: ok');
