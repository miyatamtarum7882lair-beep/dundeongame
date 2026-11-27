// File: tools/test-stage3-plead.mjs
// 2026-11-27：おねだりバニー（docs/stage3/design.md 5-8）。お願いが大きくなる・断ると「行かないで」
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { pleadOf } from '../src/battle/girls/stage3/pleadBunny.js';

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
const kit = GIRL_KITS.pleadBunny;

{
  const t = setup();
  const e = t.exp.spawnEnemy('pleadBunny', t.hero.tx + 1, t.hero.ty, 30);
  kit.choice.call(t.c, e, 'pldAsk', 'accept');
  assert.equal(pleadOf(t.c), 1);
  assert.ok(t.c.conditions.has('handLed'), '1：手をつなぐ（脱力）');
  kit.choice.call(t.c, e, 'pldAsk', 'timeout');
  assert.equal(pleadOf(t.c), 2, '黙っていても、受けたことになる');
  kit.choice.call(t.c, e, 'pldAsk', 'accept');
  assert.ok(t.c.bound, '3：ぎゅっとする（拘束）');
  const acts = [{ skillId: 'pldBig', weight: 1 }];
  kit.weights.call(t.c, e, acts, 1);
  assert.equal(acts[0].weight, 0, '5 つ目までは、得意技は来ない');
}
{
  const t = setup();
  const walk = t.exp.map.isWalkable.bind(t.exp.map);
  t.exp.map.isWalkable = (x, y) => (Math.abs(x - t.hero.tx) <= 1 && Math.abs(y - t.hero.ty) <= 1) || walk(x, y);
  const e = t.exp.spawnEnemy('pleadBunny', t.hero.tx + 1, t.hero.ty, 30);
  const other = t.exp.spawnEnemy('kissBunny', t.hero.tx + 3, t.hero.ty, 30);
  kit.choice.call(t.c, e, 'pldAsk', 'resist');
  assert.ok(t.c.barriers().some((b) => b.label === '行かないで'), '断ると、後ろに結界');
  assert.ok(other.cheerUntil > (t.exp.turnCount ?? 0), 'まわりの子が怒る');
}

console.log('test-stage3-plead: ok');
