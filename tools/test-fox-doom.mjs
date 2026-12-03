// File: tools/test-fox-doom.mjs
// 2026-12-03：もみくちゃの狐の即死技「神隠しもみくちゃ」（battle/girls/stage4/foxDoom.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { weakPct } from '../src/battle/weakness.js';
import { foxDoomStart, foxDoomTurnEnd, foxDoomDamaged, foxDoomView } from '../src/battle/girls/stage4/foxDoom.js';
import { clonesOfFox, spawnFoxClone } from '../src/battle/girls/stage4/foxClones.js';
import { chebyshev } from '../src/dungeon/gridMath.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  const hero = exp.hero;
  let e = null;
  for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2], [2, 2], [-2, -2]]) {
    if (exp.map.isWalkable(hero.tx + dx, hero.ty + dy) && !e) e = exp.spawnEnemy('bustFox', hero.tx + dx, hero.ty + dy, 10);
  }
  assert.ok(e, '狐が出た');
  e.noticed = true;
  return { exp, c, hero, e };
}

// 数えきる：四方に分身 → 果てる・専用デバフ
{
  const { c, hero, e } = setup();
  foxDoomStart(c, e);
  assert.ok(c.foxDoom && c.foxDoom.left === 5, '5 ターンの予告');
  const v = foxDoomView(c);
  assert.ok(v.tiles.length >= 1 && v.tiles.every((t) => chebyshev(t.x, t.y, hero.tx, hero.ty) === 1), '前後左右の印');
  for (let i = 0; i < 4; i++) foxDoomTurnEnd(c);
  assert.equal(c.foxDoom.left, 1, 'まだ数えている');
  const bust0 = weakPct(c.p, 'bust');
  foxDoomTurnEnd(c);
  assert.equal(c.foxDoom, null, '弾けた');
  assert.ok(clonesOfFox(c, e).length >= 1, '四方に分身');
  assert.ok(c.solo, 'その場で果てさせられる');
  assert.ok(weakPct(c.p, 'foxHidden') > 0, '専用の永続デバフ「神隠し癖」');
  assert.ok(weakPct(c.p, 'bust') > bust0, '胸に弱くなる');
}
// 本体を 2 回叩くと、ほどける（分身を叩いても、ほどけない）
{
  const { c, e } = setup();
  const cl = spawnFoxClone(c, e, { max: 4 });
  foxDoomStart(c, e);
  if (cl) foxDoomDamaged(c, cl);
  assert.equal(c.foxDoom.hits, 0, '分身では、ほどけない');
  foxDoomDamaged(c, e);
  assert.ok(c.foxDoom, '1 回では、まだ');
  foxDoomDamaged(c, e);
  assert.equal(c.foxDoom, null, '2 回で、ほどけた');
}
// 遠くへ離れると、逃げきる
{
  const { exp, c, hero, e } = setup();
  foxDoomStart(c, e);
  let far = null;
  for (let y = 0; y < exp.map.h && !far; y++) for (let x = 0; x < exp.map.w && !far; x++) if (exp.map.isWalkable(x, y) && !exp.unitAt(x, y) && chebyshev(x, y, e.tx, e.ty) > 9) far = { x, y };
  assert.ok(far);
  hero.moveTo(far.x, far.y);
  foxDoomTurnEnd(c);
  assert.equal(c.foxDoom, null, '逃げきった');
  assert.ok(!c.solo);
}
// 分身がいないうちは、始めない
{
  const { c, e } = setup();
  const orig = Math.random;
  Math.random = () => 0;
  try { e.bfDoomNext = 0; foxDoomTurnEnd(c); } finally { Math.random = orig; }
  assert.equal(c.foxDoom ?? null, null, '分身がいないと、始めない');
  spawnFoxClone(c, e, { max: 4 });
  Math.random = () => 0;
  try { foxDoomTurnEnd(c); } finally { Math.random = orig; }
  assert.ok(c.foxDoom, '分身が出ていて近ければ、始める');
}
console.log('fox doom: ok');
