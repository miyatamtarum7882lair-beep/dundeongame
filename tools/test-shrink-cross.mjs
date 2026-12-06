// File: tools/test-shrink-cross.mjs
// 2026-11-29：小さくする魔女の、小さいときのこぼれ拘束（とても強い）・遠距離攻撃の挟み撃ち（両耳キス・前後から）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { isSpillBind } from '../src/data/spillSkills.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { weakPct } from '../src/battle/weakness.js';
import { SHOTS } from '../src/data/girlShots.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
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
const kit = GIRL_KITS.shrinkWitch;
const units = (t) => t.c.spills().reduce((n, s) => n + (s.kind === 'exp' ? s.count ?? 1 : 0), 0);

// ---- 小さくする魔女：小さいときだけのこぼれ拘束 ----
{
  assert.ok(ENEMIES_BY_ID.shrinkWitch.bindSkills.includes('shrSpillBind') && isSpillBind('shrSpillBind'), 'こぼれ拘束を持つ');
  const t = setup();
  const e = t.exp.spawnEnemy('shrinkWitch', t.hero.tx + 1, t.hero.ty, 30);
  const acts = () => [{ skillId: 'shrSpillBind', category: 'bind', weight: 1 }, { skillId: 'shrBind', category: 'bind', weight: 1 }];
  const a0 = acts();
  kit.weights.call(t.c, e, a0, 1);
  assert.equal(a0[0].weight, 0, '大きいときは、使わない');
  t.save.currentRun.shrinkUntil = (t.exp.turnCount ?? 0) + 5;
  const a1 = acts();
  kit.weights.call(t.c, e, a1, 1);
  assert.ok(a1[0].weight > a1[1].weight * 4, '小さいと、こぼれ拘束');
  assert.ok(kit.spillBindMod.call(t.c, e).nAdd >= 1, '彼女の拘束は、さらに強い');
}
// 小さいあいだのこぼれ拘束は、だれのものでも、とても強い（同じ秒数で比べる）
{
  const run = (small) => {
    const t = setup();
    if (small) t.save.currentRun.shrinkUntil = 999;
    const e = t.exp.spawnEnemy('bigHipBunny', t.hero.tx + 1, t.hero.ty, 30);
    t.c.startBound(e, 'bhSpillBind', true, { answer: 'resist', drainMul: 1 });
    assert.ok(t.c.bound?.spill, 'こぼれ拘束');
    withRandom(0.99, () => { for (let i = 0; i < 8; i++) t.c.spillBindSecond(t.c.bound); });
    return units(t);
  };
  const a = run(false);
  const b = run(true);
  assert.ok(b >= a * 2.5, `小さいと、とても多くこぼれる（${a} → ${b}）`);
}
// 彼女自身の拘束：1 秒ごと・長く
{
  const t = setup();
  t.save.currentRun.shrinkUntil = 999;
  const e = t.exp.spawnEnemy('shrinkWitch', t.hero.tx + 1, t.hero.ty, 30);
  const g = t.exp.spawnEnemy('nekoMaid', t.hero.tx - 6, t.hero.ty, 30);
  t.c.startBound(e, 'shrSpillBind', true, { answer: 'resist', drainMul: 1 });
  assert.ok(t.c.bound?.spill && g.lured, 'まわりの子を呼ぶ');
  withRandom(0.99, () => { t.c.spillBindSecond(t.c.bound); t.c.spillBindSecond(t.c.bound); });
  assert.equal(t.c.bound.spill.ticks, 2, '1 秒ごとに、こぼれる');
  t.save.currentRun.shrinkUntil = t.exp.turnCount;
  kit.turnEnd.call(t.c);
  assert.ok(t.save.currentRun.shrinkUntil > t.exp.turnCount, '拘束されているあいだは、小さいまま');
}

// ---- 挟み撃ち ----
{
  const t = setup();
  t.hero.setDir(0, 1);
  const l = t.exp.spawnEnemy('kissDevil', t.hero.tx - 3, t.hero.ty, 30);
  const r = t.exp.spawnEnemy('loveBunny', t.hero.tx + 3, t.hero.ty, 30);
  const sides = [t.c.shotDir(l), t.c.shotDir(r)].sort().join();
  assert.equal(sides, 'left,right', '左と右');
  const ses = [];
  t.c.on('se', (x) => ses.push(x));
  const w0 = weakPct(t.save.persistent, 'ear');
  const mp0 = t.c.hs.mp;
  t.c.shotClock = 10;
  t.c.shotDirFx(l, 'kiss');
  assert.ok(!t.save.currentRun.crossHits, '1 人だけでは、挟み撃ちでない');
  t.c.shotClock = 10.8;
  t.c.shotDirFx(r, 'kiss');
  assert.equal(t.save.currentRun.crossHits, 1, '左右からそろって：挟み撃ち');
  assert.ok(weakPct(t.save.persistent, 'ear') - w0 >= B.shots.sideEarPct * B.shots.cross.earMul, '両耳キス：耳にとても弱くなる');
  const ears = new Set(ses.filter((x) => x.id === 'lipSmack' && x.ear).map((x) => x.ear));
  assert.ok(ears.has('L') && ears.has('R'), '両耳に、音が残る（それぞれの耳だけ）');
  assert.ok(t.c.hs.mp < mp0, '我慢を多く吸われる');
  // 遅すぎると、挟み撃ちにならない
  t.c.shotClock = 20;
  t.c.shotDirFx(l, 'kiss');
  t.c.shotClock = 20 + B.shots.cross.windowSec + 0.5;
  t.c.shotDirFx(r, 'kiss');
  assert.equal(t.save.currentRun.crossHits, 1, '間があくと、挟み撃ちでない');
}
// 前と後ろ：キスマークと、まき散らし
{
  const t = setup();
  t.hero.setDir(0, 1);
  const f = t.exp.spawnEnemy('kissDevil', t.hero.tx, t.hero.ty + 3, 30);
  const b = t.exp.spawnEnemy('loveBunny', t.hero.tx, t.hero.ty - 3, 30);
  let marks = 0;
  t.c.on('screenKissMark', (x) => { if (x.scale >= B.shots.cross.markScale) marks += 1; });
  t.save.currentRun.limit = { since: 0, budget: 0 };   // 遠距離攻撃のこぼれは、限界のあいだだけ（2026-12-01）
  t.c.spillOtherOk = () => true;   // 2026-12-06：さらに確率（ここでは、こぼれる回を見る）
  t.c.shotClock = 5;
  t.c.shotDirFx(f, 'kiss');
  const n0 = units(t);
  t.c.shotClock = 5.5;
  t.c.shotDirFx(b, 'kiss');
  assert.equal(t.save.currentRun.crossHits, 1, '前後から：挟み撃ち');
  assert.ok(marks >= 1 && units(t) > n0, '大きなキスマークと、まき散らし');
}
// 反対側の子が、合わせて構える
{
  const t = setup();
  t.hero.setDir(0, 1);
  const l = t.exp.spawnEnemy('kissDevil', t.hero.tx - 3, t.hero.ty, 30);
  const r = t.exp.spawnEnemy('loveBunny', t.hero.tx + 3, t.hero.ty, 30);
  const o = withRandom(0, () => t.c.shotCrossSync(l, SHOTS.kissDevil));
  assert.equal(o, r, '反対側の子が、合わせて構える');
  assert.ok(r.shotAim > 0, '構えた');
}

console.log('test-shrink-cross: ok');
