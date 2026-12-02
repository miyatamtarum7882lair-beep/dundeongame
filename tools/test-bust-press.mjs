// File: tools/test-bust-press.mjs
// 2026-12-02：胸の重ね責めの「勝手な押し付け」では、自分から離れられなくならない（前は、胸の子に囲まれて拘束されると、抜けられなかった）
//   自分の手で押し付け続けたときだけ、離れられなくなる（battle/selfPress.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  return { exp, c: exp.combat, hero: exp.hero };
}

// 勝手な押し付け（胸の重ね責め）が長く続いても、離れられなくならない。脱出の進みも戻らない
{
  const t = setup();
  const p = t.exp.freeNear(t.hero.tx + 1, t.hero.ty);
  const e = t.exp.spawnEnemy('bustSuccubus', p.x, p.y, 20);
  t.c.startBound(e, ENEMIES_BY_ID.bustSuccubus.bindSkills[0]);
  const bound = t.c.bound;
  assert.ok(bound, '拘束された');
  bound.escapeProgress = bound.requiredClicks * 0.5;
  bound.forcedPressSec = 10;
  for (let i = 0; i < 100; i++) t.c.selfPress.update(0.1, false);
  assert.ok(!bound.selfLocked, '勝手な押し付けでは、離れられなくならない');
  assert.ok(bound.escapeProgress >= bound.requiredClicks * 0.5 - 1e-6, '脱出の進みも、戻らない');
}
// 自分の手で押し付け続けると、離れられなくなる（いままでどおり）
{
  const t = setup();
  const p = t.exp.freeNear(t.hero.tx + 1, t.hero.ty);
  const e = t.exp.spawnEnemy('bustSuccubus', p.x, p.y, 20);
  t.c.startBound(e, ENEMIES_BY_ID.bustSuccubus.bindSkills[0]);
  const bound = t.c.bound;
  for (let i = 0; i < 40; i++) t.c.selfPress.update(0.1, true);
  assert.ok(bound.selfLocked, '自分の手で押し付け続けると、離れられなくなる');
}
console.log('bust press: ok');
