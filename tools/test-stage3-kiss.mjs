// File: tools/test-stage3-kiss.mjs
// 2026-11-27：投げキッスのバニー（docs/stage3/design.md 5-2）。リアルタイムの投げキッス・唇の跡・負けの証
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { hasMark } from '../src/battle/defeatMarks.js';
import { lipsOf, kissStreakOf } from '../src/battle/girls/stage3/kissBunny.js';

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
  run(t, 3 / (C.speedTiles * (B.shots?.speedMul ?? 1)) + 0.2);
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
  run(t, 3 / (C.speedTiles * (B.shots?.speedMul ?? 1)) + 0.3);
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

// ---- 2026-11-29：着くまで 2 倍の時間。当たると、経験値がこぼれる。連続で当たるほど、エスカレート（3 連で魅了）。外れると切れる ----
{
  assert.equal(C.speedTiles, 2.5, 'キスの速さは半分（着くまで 2 倍。2026-12-01：さらに全体の speedMul で遅く）');
  const t = setup();
  const kb = t.exp.spawnEnemy('kissBunny', t.hero.tx + 3, t.hero.ty, 30);
  const ses = [];
  t.c.on('se', (x) => ses.push(x));
  const spills = () => (t.exp.spills ?? []).length;
  for (let i = 0; i < 3; i++) run(t, C.everySec + 0.5 + 3 / (C.speedTiles * (B.shots?.speedMul ?? 1)) + 0.2);
  assert.ok(kissStreakOf(t.c) >= 3, `連続で当たった（${kissStreakOf(t.c)}）`);
  assert.ok(spills() > 0, '当たると、経験値がこぼれる');
  assert.ok(t.c.conditions.has('charmed'), '3 連で魅了');
  assert.ok(ses.some((x) => x.id === 'kittenBlowKiss' && x.tx != null), '投げた音は、彼女の方向から');
  assert.ok(new Set(ses.filter((x) => (x.tx != null || x.ear) && /[Kk]iss|lipSmack/.test(x.id)).map((x) => x.id)).size >= 3, '当たった音が、連続で変わる（方向つき・左右からなら、その耳だけ）');
  // 外れると、連続が切れる
  const miss = t.exp.freeNear(t.hero.tx, t.hero.ty + 1);
  t.exp.kbKisses = [{ owner: kb.id, fx: kb.tx, fy: kb.ty, tx: miss.x, ty: miss.y, t: 0, dur: 0.01 }];
  kit.realtime.call(t.c, 0.05);
  assert.equal(kissStreakOf(t.c), 0, '外れると、連続が切れる');
}

console.log('test-stage3-kiss: ok');
