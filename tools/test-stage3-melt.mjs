// File: tools/test-stage3-melt.mjs
// 2026-11-27：とろけバニー（docs/stage3/design.md 5-6）。酔い・ふらつき・画面の揺れ・負けの証
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { hasMark } from '../src/battle/defeatMarks.js';
import { drunkOf, meltSway } from '../src/battle/girls/stage3/meltBunny.js';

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
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const kit = GIRL_KITS.meltBunny;
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

{
  const t = setup();
  const e = t.exp.spawnEnemy('meltBunny', t.hero.tx + 1, t.hero.ty, 30);
  assert.deepEqual(meltSway(t.c, 1), { x: 0, y: 0 }, '酔っていなければ揺れない');
  kit.skillHit.call(t.c, e, { skillId: 'mltHeat' });
  assert.equal(drunkOf(t.c), B.girls.meltBunny.drunk.heat, '熱いお尻で、酔いが溜まる');
  assert.ok(Math.abs(meltSway(t.c, 1).x) > 0, '酔うと、画面が揺れる');
  const walk = t.exp.map.isWalkable.bind(t.exp.map);
  t.exp.map.isWalkable = () => true;
  const r = withRandom(0, () => kit.heroMoveCheck.call(t.c, 0, 1));
  assert.ok(r && (r.dx !== 0 || r.dy !== 1), '歩く向きがずれる');
  t.exp.map.isWalkable = walk;
  t.c.startBound(e, 'mltBind', true, { answer: 'resist', drainMul: 1 });
  kit.climaxStart.call(t.c);
  assert.ok(hasMark(t.save.persistent, 'meltBunny'), '酔ったまま果てると、負けの証');
  assert.ok(Math.abs(meltSway(t.c, 1).x) > 0);
}

console.log('test-stage3-melt: ok');
