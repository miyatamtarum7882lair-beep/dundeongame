// File: tools/test-clone-leash.mjs
// 2026-12-17：本体から 10 マス以上離れた分身は消える（battle/combatAppear.js の cloneLeash）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { spawnFoxClone } from '../src/battle/girls/stage4/foxClones.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  return exp;
}
/** 歩ける床を、本体から d マス（チェビシェフ）の所に探す */
function floorAt(exp, from, d) {
  const m = exp.map;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    if (Math.max(Math.abs(x - from.tx), Math.abs(y - from.ty)) !== d) continue;
    if (m.isWalkable(x, y) && !exp.unitAt(x, y)) return { x, y };
  }
  return null;
}

{
  const exp = setup();
  const c = exp.combat;
  const h = exp.hero;
  const at = exp.freeNear(h.tx + 2, h.ty);
  const main = exp.spawnEnemy('bustFox', at.x, at.y, 10);
  const near = spawnFoxClone(c, main, { max: 4 });
  const far = spawnFoxClone(c, main, { max: 4 });
  assert.ok(near && far, '分身が出る');
  const p9 = floorAt(exp, main, 9);
  const p10 = floorAt(exp, main, 10);
  assert.ok(p9 && p10, '9 マス・10 マス先の床がある');
  near.moveTo(p9.x, p9.y);
  far.moveTo(p10.x, p10.y);
  const n = c.cloneLeash();
  assert.equal(n, 1, '10 マス離れた分身だけが消える');
  assert.ok(!exp.units.includes(far), '10 マス先の分身は消えた');
  assert.ok(exp.units.includes(near), '9 マス先の分身は残る');
  assert.ok(exp.units.includes(main), '本体は残る');
  // 本体がいない分身（本体が倒れた後など）は、つなぎで消さない
  exp.removeUnit(main);
  assert.equal(c.cloneLeash(), 0, '本体のいない分身は、そのまま');
}
console.log('clone leash ok');
