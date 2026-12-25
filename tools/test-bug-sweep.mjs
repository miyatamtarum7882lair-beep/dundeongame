// File: tools/test-bug-sweep.mjs
// 2026-12-24：全体のバグ探しで見つけたものが、戻らないように
//   主人公のマスへ入ってくる・運ばれた先で重なる・拘束がセーブに入る・雫ごとにスキルツリーを数え直して止まる・デバッグの既定値が無い
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { DEBUG_ACTIONS, runDebugAction } from '../src/core/debugTools.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.map.explored?.fill(1);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}

// ---- となりの子が「近づく」を選んでも、主人公のマスには入らない ----
for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + dx, t.hero.ty + dy, 30);
  t.exp.stepToward(e);
  assert.ok(e.tx !== t.hero.tx || e.ty !== t.hero.ty, `主人公のマスに入った（${dx},${dy} から）`);
}
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 3, t.hero.ty, 30);
  for (let i = 0; i < 6; i++) t.exp.stepToward(e);
  assert.equal(Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty)), 1, '離れていれば、となりまで来て止まる');
}

// ---- 運ばれているあいだに、通り道へ入ってきた子は、よける（同じマスに重ならない）・運びは、最後まで続く ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx - 1, t.hero.ty, 30);
  const wait = [];
  t.c.later = (sec, fn) => wait.push(fn);
  let arrived = false;
  const target = { x: t.hero.tx + 4, y: t.hero.ty };
  const n = t.c.carryHeroTo(e, target, { arrive: () => { arrived = true; } });
  assert.ok(n >= 3, `通り道がある（${n} 歩）`);
  for (let k = 1; k <= 3; k++) for (const dy of [-1, 0, 1]) t.exp.spawnEnemy('peachGal', t.hero.tx + k, t.hero.ty + dy, 30);   // 道を決めたあとで、通り道（3 列ぶん）へ入ってきた
  for (let guard = 0; wait.length && guard < 200; guard++) {
    wait.shift()();
    const on = t.exp.units.find((u) => u !== t.hero && u.tx === t.hero.tx && u.ty === t.hero.ty);
    assert.ok(!on, `運ばれた先で、${on?.name}と同じマスに重なった`);
  }
  assert.ok(Math.max(Math.abs(t.hero.tx - target.x), Math.abs(t.hero.ty - target.y)) <= 1 && arrived, '行き先まで運ばれる');
  const cells = t.exp.units.map((u) => `${u.tx},${u.ty}`);
  assert.equal(new Set(cells).size, cells.length, 'よけた子どうしも、重ならない');
}

// ---- おねだりした拘束は、セーブに入らない。拘束が変わると、おねだりも終わる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.enterLimit();
  t.c.startBound(e, 'kissHug', true, { answer: 'accept', drainMul: 1 });
  assert.ok(t.c.beg(e, t.c.begOptions(e)[0]) && t.run.limit.begged);
  const bad = [];
  const walk = (o, path) => { if (typeof o === 'function') bad.push(path); if (o && typeof o === 'object') for (const k of Object.keys(o)) walk(o[k], `${path}.${k}`); };
  walk(t.run.limit, 'limit');
  assert.deepEqual(bad, [], 'セーブに書けない値がある');
  assert.ok(JSON.stringify(t.run.limit).length < 2000, `限界の記録に、拘束まるごとが入っている（${JSON.stringify(t.run.limit).length} 文字）`);
  t.c.boundUpdate(0.1);
  assert.ok(t.run.limit.begged, '同じ拘束のあいだは、続く');
  t.c.bound = { ...t.c.bound };   // 別の拘束に
  t.c.limitUpdate(0.1);
  assert.ok(!t.run.limit.begged, '拘束が変わったら、終わる');
}

// ---- こぼれ拘束：雫が何百個あっても、スキルツリーを数えるのは 1 人 1 回 ----
{
  const t = setup();
  const by = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  const e = t.exp.spawnEnemy('peachGal', t.hero.tx + 3, t.hero.ty, 30);
  let reads = 0;
  const trees = t.c.p.skillTrees;
  trees.peachGal = { pts: { charm: 60, cruel: 60, tease: 60 }, complete: true };
  t.c.p.skillTrees = new Proxy(trees, { get: (o, k) => { if (k === 'peachGal') reads += 1; return o[k]; } });
  t.c.bound = { binders: [{ unit: by, skillId: 'kissHug' }], spill: { by: by.id } };
  const count = (n) => { t.c.spills = () => Array.from({ length: n }, (_, i) => ({ x: t.hero.tx + (i % 5) - 2, y: t.hero.ty + 2, kind: 'exp' })); reads = 0; t.c.spillBindAct(e); return reads; };
  const few = count(2);
  const many = count(400);
  assert.ok(few > 0, 'ウェブの「拾い」を見ている');
  assert.equal(many, few, `雫の数だけ、数え直している（2 個 ${few} 回・400 個 ${many} 回）`);
}

// ---- 城のお出迎え：先にほかの子が立っているマスに、重ならない（2026-12-25） ----
{
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  const ex = new Exploration(B, save);
  const setupBrothel = ex.setupBrothel;
  let spots = 0;
  ex.setupBrothel = function (gen, v) {
    for (const g of gen.brothel.greeters) if (!this.unitAt(g.x, g.y) && this.spawnEnemy('kissDevil', g.x, g.y)) spots += 1;
    return setupBrothel.call(this, gen, v);
  };
  ex.startFloor(1);
  assert.ok(spots > 0, 'お出迎えの場所がある');
  const girls = ex.units.filter((u) => u.kind === 'enemy');
  assert.equal(new Set(girls.map((u) => `${u.tx},${u.ty}`)).size, girls.length, '同じマスに、2 人いない');
}

// ---- デバッグ：数を入れなくても、壊れた数にならない ----
for (const a of DEBUG_ACTIONS.filter((x) => x.input)) assert.ok(Number.isFinite(a.input.def(B)), `${a.id} の既定値が、数でない（${a.input.def(B)}）`);
{
  const save = createDefaultSave();
  runDebugAction('addGold', save, B, { value: '' });
  runDebugAction('addRp', save, B, { value: null });
  assert.ok(save.currentRun.gold > 0 && save.persistent.rp > 0, `所持金 ${save.currentRun.gold}・雪辱ポイント ${save.persistent.rp}`);
}
console.log('bug sweep: ok');
