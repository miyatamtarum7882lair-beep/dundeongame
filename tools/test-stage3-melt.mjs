// File: tools/test-stage3-melt.mjs
// とろけバニー（2026-11-29 に作り直し）：お尻の熱でとろけさせて、こぼれ拘束。そのあいだ、まわりの子が拾って強くなる（とろけの宴）
//   あわせて：こぼれ拘束はひとりきり（ほかの子は加われない）・多段のこぼれ技は、当たるたびにこぼれる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { hasMark } from '../src/battle/defeatMarks.js';
import { meltOf, meltSway } from '../src/battle/girls/stage3/meltBunny.js';
import { isSpillBind } from '../src/data/spillSkills.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { GIRL_METERS } from '../src/data/girlMeters.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  exp.combat.later = (_s, fn) => fn();
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const kit = GIRL_KITS.meltBunny;
const C = B.girls.meltBunny.melt;

// ---- 酔いは無い。とろけ・こぼれ拘束 ----
{
  assert.ok(!GIRL_METERS['meltBunny.drunk'] && GIRL_METERS['meltBunny.melt'], '酔いのしくみは無い・とろけ');
  assert.ok(!kit.heroMoveCheck, '歩く向きはずれない');
  assert.deepEqual(ENEMIES_BY_ID.meltBunny.bindSkills, ['mltBind']);
  assert.ok(isSpillBind('mltBind'), '拘束は、こぼれ拘束');
  const t = setup();
  const e = t.exp.spawnEnemy('meltBunny', t.hero.tx + 1, t.hero.ty, 30);
  kit.skillHit.call(t.c, e, { skillId: 'mltHeat' });
  assert.equal(meltOf(t.c), C.heat, 'お尻の熱で、とろける');
  assert.deepEqual(meltSway(t.c, 1), { x: 0, y: 0 }, '画面は揺れない');
  // とろけが深いと、こぼれ拘束を選びやすい
  const acts = [{ skillId: 'mltBind', category: 'bind', weight: 1 }];
  kit.weights.call(t.c, e, acts, 1);
  const w0 = acts[0].weight;
  kit.skillHit.call(t.c, e, { skillId: 'mltAsk' });
  const acts2 = [{ skillId: 'mltBind', category: 'bind', weight: 1 }];
  kit.weights.call(t.c, e, acts2, 1);
  assert.ok(acts2[0].weight > w0, 'とろけたら、こぼれ拘束');
  // こぼれ拘束：とろけが深いほど多く。まわりの子を呼ぶ。ほかの子は加われない
  const g = t.exp.spawnEnemy('nekoMaid', t.hero.tx - 3, t.hero.ty, 30);
  const k2 = t.exp.spawnEnemy('kissDevil', t.hero.tx - 1, t.hero.ty, 30);
  t.c.startBound(e, 'mltBind', true, { answer: 'resist', drainMul: 1 });
  assert.ok(t.c.bound?.spill, 'お尻でとろとろ（こぼれ拘束）');
  assert.ok(g.lured, 'まわりの子が呼ばれた');
  assert.ok(kit.spillBindMod.call(t.c, e).nAdd >= 1, 'とろけが深いほど、多くこぼれる');
  t.c.startBound(k2, 'kissHug');
  t.c.addBoundBinder(k2, 'kissHug');
  assert.equal(t.c.bound.binders.length, 1, 'こぼれ拘束は、ひとりきり');
  // 拾った子は、とろけの宴で強くなる
  t.c.spills().push({ x: g.tx, y: g.ty, kind: 'exp', exp: 10, units: 1, levels: 0, count: 1, born: 0, seed: 1 });
  const b0 = g.girlBoost ?? 1;
  t.c.spillPickTurn();
  assert.ok((g.girlBoost ?? 1) > b0, 'とろけの宴：拾った子が強くなる');
  // とろけたまま果てると、負けの証「とろけ癖」
  kit.climaxStart.call(t.c);
  assert.ok(hasMark(t.save.persistent, 'meltBunny'), 'とろけ癖');
}

// ---- 多段のこぼれ技：当たるたびに、こぼれる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('bigHipBunny', t.hero.tx + 1, t.hero.ty, 30);
  const n0 = t.c.spills().length;
  for (let i = 0; i < 3; i++) t.c.spillMultiHit(e, 'bhBig', i, 3);
  assert.ok(t.c.spills().length >= n0 + 3, `3 段で 3 回こぼれる（+${t.c.spills().length - n0}）`);
}

console.log('test-stage3-melt: ok');
