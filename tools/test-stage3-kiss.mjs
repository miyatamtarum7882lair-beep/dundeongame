// File: tools/test-stage3-kiss.mjs
// 2026-11-27：投げキッスのバニー（docs/stage3/design.md 5-2）。リアルタイムの投げキッス・唇の跡・負けの証
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { hasMark } from '../src/battle/defeatMarks.js';
import { lipsOf } from '../src/battle/girls/stage3/kissBunny.js';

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
const kit = GIRL_KITS.kissBunny;
const C = B.girls.kissBunny.throw;
const run = (t, sec) => { for (let i = 0; i < Math.ceil(sec / 0.1); i++) kit.realtime.call(t.c, 0.1); };

// ---- じっとしていると当たる ----
{
  const t = setup();
  t.exp.spawnEnemy('kissBunny', t.hero.tx + 3, t.hero.ty, 30);
  const mp0 = t.c.hs.mp;
  run(t, C.everySec + 0.5);
  assert.ok((t.exp.kbKisses ?? []).length === 1, '予告のあと、キスが飛んでくる');
  run(t, 3 / C.speedTiles + 0.2);
  assert.equal(lipsOf(t.c), 1, '当たった：唇の跡 +1');
  assert.ok(t.c.hs.mp < mp0, '我慢が削れる');
}

// ---- 動けば外れて、床に残る。踏むと跡 ----
{
  const t = setup();
  t.exp.spawnEnemy('kissBunny', t.hero.tx + 3, t.hero.ty, 30);
  run(t, C.everySec + 0.5);
  const k = t.exp.kbKisses[0];
  t.hero.moveTo(t.hero.tx, t.hero.ty + 1);   // 1 マスずれる
  run(t, 3 / C.speedTiles + 0.3);
  assert.equal(lipsOf(t.c), 0, '外れた');
  assert.ok((t.exp.kbLips ?? []).some((l) => l.x === k.tx && l.y === k.ty), '床に残る');
  GIRL_KITS.kissBunny.heroStep.call(t.c, k.tx, k.ty);
  assert.equal(lipsOf(t.c), 1, '床のキスを踏むと、跡 +1');
}

// ---- 跡が満ちたまま、彼女で果てると、負けの証 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissBunny', t.hero.tx + 1, t.hero.ty, 30);
  kit.choice.call(t.c, e, 'kbAsk', 'accept');
  assert.equal(lipsOf(t.c), B.girls.kissBunny.marksMax, '目を閉じると、跡が一気に満ちる');
  t.c.startBound(e, 'kbBind', true, { answer: 'resist', drainMul: 1 });
  kit.climaxStart.call(t.c);
  assert.ok(hasMark(t.save.persistent, 'kissBunny'), '負けの証「唇の跡」');
  const acts = [{ skillId: 'kbBig', weight: 1 }];
  kit.weights.call(t.c, e, acts, 1);
  assert.ok(acts[0].weight > 1, '跡が満ちていれば、得意技を選びやすい');
}

console.log('test-stage3-kiss: ok');
