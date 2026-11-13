// 経験値の濃さの「溜め」（battle/combatDensity.js）：絶頂した瞬間の濃さと倍率を溜めにして、
//   絶頂の間はすべてその倍率で吸われ、吸われるたびに濃さを使い、最後のドレインで残りを 0 にして特大で吸う（暴発では無い）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}

// 絶頂の間は、絶頂した瞬間の倍率で吸われる（濃さが減っても、倍率は変わらない）。吸われるたびに濃さを使う
{
  const t = setup();
  const e = t.exp.spawnEnemy('kitten', t.hero.tx + 1, t.hero.ty, 10);
  t.c.hs.mp = 1;
  t.c.addDensity(200);
  const d0 = t.c.expDensity();
  const mul0 = t.c.densityExpMul();
  t.c.startBound(e, 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  t.c.hs.mp = 0;
  assert.ok(t.c.climax.tryStart({ bound: true, mp: 0 }), '絶頂した');
  assert.ok(t.c.climaxPool, '溜めができた');
  assert.equal(t.c.climaxPool.mul, mul0, '倍率は、絶頂した瞬間のもの');
  assert.ok(t.c.expDensity() < d0, '吸われるたびに、濃さを使う（絶頂の瞬間の吸い上げ）');
  t.c.hs.exp = 10 ** 9;
  const before = t.c.expDensity();
  t.c.drainHeroExp(0.1);
  assert.ok(Math.abs(before - t.c.expDensity() - d0 * B.expDensity.climaxPulseUse) < 1e-6, '1 回で、溜めの climaxPulseUse ずつ');
  assert.equal(t.c.climaxPool.mul, mul0, '濃さが減っても、倍率はそのまま');
  // 最後のドレイン：残りを 0 にして、特大で
  const left = t.c.expDensity();
  assert.ok(left > 0);
  const exp0 = t.c.hs.exp;
  const res = t.c.climaxFinalDrain();
  assert.equal(t.c.expDensity(), 0, '濃さは 0 に');
  assert.ok(res.lost > 0 && t.c.hs.exp < exp0, '特大のドレイン');
  assert.ok(t.logs.some((l) => l.kind === 'densityFinalDrain'));
  // 絶頂を最後まで進めても、濃さは 0 のまま
  for (let i = 0; i < 400 && t.c.climax.isClimax(); i++) t.c.climax.update(0.1);
  assert.equal(t.c.expDensity(), 0);
  assert.equal(t.c.climaxPool, null, '溜めをしまった');
}

// 絶頂を最後まで進めると、最後の 1 秒で、残りの濃さを特大で吸われる
{
  const t = setup();
  const e = t.exp.spawnEnemy('kitten', t.hero.tx + 1, t.hero.ty, 10);
  t.c.hs.mp = 1;
  t.c.addDensity(300);
  t.c.startBound(e, 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  t.c.hs.mp = 0;
  t.c.climax.tryStart({ bound: true, mp: 0 });
  for (let i = 0; i < 400 && t.c.climax.isClimax(); i++) t.c.climax.update(0.1);
  assert.ok(t.logs.some((l) => l.kind === 'densityFinalDrain'), '最後のドレインが起きた');
  assert.equal(t.c.expDensity(), 0);
}

// 濃さが無くても溜めは作る（何も起きない）
{
  const t = setup();
  t.c.openClimaxPool();
  assert.ok(t.c.climaxPool && t.c.climaxPool.mul === 1);
  assert.equal(t.c.climaxFinalDrain(), null);
}

// 最後のドレインの前に、溜めがある（残りが finalLeadSec になったら溜めて、finalChargeSec のあとに吸う）
{
  const t = setup();
  const e = t.exp.spawnEnemy('kitten', t.hero.tx + 1, t.hero.ty, 10);
  const later = [];
  t.c.handlers.get('later')?.clear?.();
  t.c.on('later', (x) => later.push(x));
  t.c.hs.mp = 1;
  t.c.addDensity(200);
  t.c.startBound(e, 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  t.c.hs.mp = 0;
  t.c.climax.tryStart({ bound: true, mp: 0 });
  t.c.climaxFinalCheck({ remainingSec: B.expDensity.finalLeadSec + 1 });
  assert.ok(!t.logs.some((l) => l.kind === 'densityFinalCharge'), 'まだ溜めない');
  t.c.climaxFinalCheck({ remainingSec: B.expDensity.finalLeadSec });
  assert.ok(t.logs.some((l) => l.kind === 'densityFinalCharge'), '溜めはじめた');
  assert.ok(!t.logs.some((l) => l.kind === 'densityFinalDrain'), '溜めの間は、まだ吸わない');
  const job = later.find((x) => Math.abs(x.sec - B.expDensity.finalChargeSec) < 1e-9);
  assert.ok(job, '溜めのあとに、最後のドレイン');
  job.fn();
  assert.ok(t.logs.some((l) => l.kind === 'densityFinalDrain'));
  assert.equal(t.c.expDensity(), 0);
}

console.log('density pool: ok');
