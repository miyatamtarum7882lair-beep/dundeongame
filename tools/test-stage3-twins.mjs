// File: tools/test-stage3-twins.mjs
// 2026-11-27：ささやきの双子（docs/stage3/design.md 5-4・5-5）。命令・ないしょ話（逆の命令）・両耳・しつけ → 負けの証
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { hasMark, heroTitle } from '../src/battle/defeatMarks.js';
import { trainOf, giveOrder, bothEars } from '../src/battle/girls/stage3/twins.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 400, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const A = GIRL_KITS.twinAngel;
const D = GIRL_KITS.twinDevil;
const O = B.girls.twinAngel.order;
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const wait = (t, sec) => { for (let i = 0; i < Math.ceil(sec / 0.1); i++) A.realtime.call(t.c, 0.1); };

// ---- 命令「じっとして」：何もしなければ従ったことになる ----
{
  const t = setup();
  const a = t.exp.spawnEnemy('twinAngel', t.hero.tx + 3, t.hero.ty, 30);
  withRandom(0.1, () => giveOrder(t.c, a));
  assert.equal(t.save.currentRun.twinOrder.kind, 'still');
  const mp0 = t.c.hs.mp;
  wait(t, O.sec + 0.2);
  assert.ok(t.c.hs.mp > mp0, '従った：我慢が少し戻る');
  assert.equal(trainOf(t.c), O.train, 'しつけが溜まる');
}

// ---- 命令に従わない：我慢が削れる ----
{
  const t = setup();
  const a = t.exp.spawnEnemy('twinAngel', t.hero.tx + 3, t.hero.ty, 30);
  withRandom(0.1, () => giveOrder(t.c, a));
  t.exp.turnCount += 1;   // 何かした
  const mp0 = t.c.hs.mp;
  wait(t, O.sec + 0.2);
  assert.ok(t.c.hs.mp < mp0, '従わなかった：我慢が削れる');
}

// ---- ないしょ話のあとの命令は逆：従うと損 ----
{
  const t = setup();
  const a = t.exp.spawnEnemy('twinAngel', t.hero.tx + 3, t.hero.ty, 30);
  const d = t.exp.spawnEnemy('twinDevil', t.hero.tx + 3, t.hero.ty + 1, 30);
  D.skillHit.call(t.c, d, { skillId: 'twdSecret' });
  assert.ok(t.save.currentRun.twinTrick, 'ないしょ話');
  withRandom(0.1, () => giveOrder(t.c, a));
  assert.ok(t.save.currentRun.twinOrder.reversed, '逆の命令');
  const mp0 = t.c.hs.mp;
  wait(t, O.sec + 0.2);   // 従ってしまった
  assert.ok(t.c.hs.mp < mp0 && trainOf(t.c) > 0, 'ひっかかった：我慢が削れて、しつけも溜まる');
}

// ---- 両耳（2026-11-28：耳拘束に作り替え）：二人が左右の耳に吸い付くと、両耳。キスで我慢が削れる ----
{
  const t = setup();
  t.hero.setDir(0, 1);   // 下向き：左耳は右のマス、右耳は左のマス
  const a = t.exp.spawnEnemy('twinAngel', t.hero.tx + 1, t.hero.ty, 30);
  const d = t.exp.spawnEnemy('twinDevil', t.hero.tx - 1, t.hero.ty, 30);
  assert.equal(bothEars(t.c), false, '並んでいるだけでは、両耳ではない');
  t.c.earLockTry(a, { skillId: 'twaBlow' });
  t.c.earLockTry(d, { skillId: 'twdBite' });
  assert.ok(bothEars(t.c), '両耳');
  const mp0 = t.c.hs.mp;
  for (let i = 0; i < 30; i++) t.c.earLockRealtime(0.1);   // 耳拘束のキスし直し（リアルタイム）
  assert.ok(t.c.hs.mp < mp0, '両耳で、我慢が削れる');
}

// ---- しつけ 100：おやすみ → 拘束 → 果てると、負けの証 ----
{
  const t = setup();
  const a = t.exp.spawnEnemy('twinAngel', t.hero.tx + 1, t.hero.ty, 30);
  t.c.setMeter('twinAngel.train', 100);
  t.save.currentRun.twinSleepPending = true;
  A.turnEnd.call(t.c);
  assert.ok(t.c.bound && a.twinSleep, '自分から横になって、拘束される');
  A.climaxStart.call(t.c);
  assert.ok(hasMark(t.save.persistent, 'twins'), '負けの証');
  assert.equal(heroTitle(t.save.persistent), '双子のしつけ済み', '肩書き');
}

console.log('test-stage3-twins: ok');
