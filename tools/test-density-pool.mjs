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
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 10);
  t.c.hs.mp = 1;
  t.c.addDensity(200);
  const d0 = t.c.expDensity();
  const mul0 = t.c.densityExpMul();
  t.c.startBound(e, 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  t.c.hs.mp = 0;
  assert.ok(t.c.climax.tryStart({ bound: true, mp: 0 }), '絶頂した');
  assert.ok(t.c.climaxPool, '溜めができた');
  assert.equal(t.c.climaxPool.mul, mul0, '倍率は、絶頂した瞬間のもの');
  assert.ok(t.c.expDensity() < d0, '吸われるたびに、濃さを使う（絶頂の瞬間の吸い上げ）');
  t.c.hs.exp = 10 ** 9;
  // 濃さは、絶頂の時間に沿って減る（同じ時刻に何度吸われても、それ以上は減らない）
  const before = t.c.expDensity();
  t.c.drainHeroExp(0.1);
  assert.equal(t.c.expDensity(), before, '同じ時刻なら、それ以上は使わない');
  t.c.climax.update(B.climax.chargeSec + 2.01);
  t.c.drainHeroExp(0.1);
  assert.ok(t.c.expDensity() < before, '時間が進むと、減っていく');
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
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 10);
  t.c.hs.mp = 1;
  t.c.addDensity(300);
  t.c.startBound(e, 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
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
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 10);
  const later = [];
  t.c.handlers.get('later')?.clear?.();
  t.c.on('later', (x) => later.push(x));
  t.c.hs.mp = 1;
  t.c.addDensity(200);
  t.c.startBound(e, 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  t.c.hs.mp = 0;
  t.c.climax.tryStart({ bound: true, mp: 0 });
  t.c.climax.update(B.climax.chargeSec + 0.01);
  t.c.climaxFinalCheck({ remainingSec: B.expDensity.finalLeadSec + 1 });
  assert.ok(!t.logs.some((l) => l.kind === 'densityFinalCharge'), 'まだ溜めない');
  t.c.climaxFinalCheck({ remainingSec: B.expDensity.finalLeadSec });
  assert.ok(t.logs.some((l) => l.kind === 'densityFinalCharge'), '溜めはじめた');
  assert.ok(!t.logs.some((l) => l.kind === 'densityFinalDrain'), '溜めの間は、まだ吸わない');
  assert.equal(t.c.climax.frozen, true, '溜めと絞りの間は、絶頂の時間を止めて待つ');
  const lineSaid = t.logs.some((l) => l.kind === 'densityFinalCharge');
  assert.ok(lineSaid);
  const job = later.find((x) => Math.abs(x.sec - B.expDensity.finalChargeSec) < 1e-9);
  assert.ok(job, '溜めのあとに、絞り');
  const squeezes = [];
  t.c.on('finalSqueeze', (e) => squeezes.push(e));
  later.length = 0;
  job.fn();
  // 絞り：finalSqueezes 回。最後の 1 回で吸う
  const jobs = later.slice().sort((a, b) => a.sec - b.sec);
  assert.equal(jobs.length, B.expDensity.finalSqueezes, '絞り（絶頂を終えるのは、最後の絞りのあと。2026-12-11）');
  for (const j of jobs) {
    if (!squeezes.length || !squeezes.at(-1).last) assert.ok(!t.logs.some((l) => l.kind === 'densityFinalDrain'), '絞りきるまでは吸わない');
    later.length = 0;
    j.fn();
  }
  assert.equal(squeezes.length, B.expDensity.finalSqueezes);
  assert.ok(squeezes.at(-1).last && squeezes.at(-1).word.includes('最後の一滴'));
  assert.ok(t.logs.some((l) => l.kind === 'densityFinalDrain'));
  assert.equal(t.c.expDensity(), 0);
  // 最後のドレインの演出が終わるまで、絶頂を終えない（拘束を解かない）
  const fin = later.filter((x) => x.sec >= (B.expDensity.finalReleaseSec ?? 0) - 1e-9).sort((a, b) => b.sec - a.sec)[0];
  assert.ok(fin, '最後のドレインのあと、しばらくしてから絶頂を終える');
  assert.ok(t.c.climax.isClimax() && t.c.climax.frozen, '演出のあいだは、まだ絶頂の中');
  fin.fn();
  assert.equal(t.c.climax.frozen, false);
  t.c.climax.update(0.01);
  assert.ok(!t.c.climax.isClimax(), '出し切ったら、絶頂が終わる');
}

// 最後のドレインは、いつも起きる：何度吸われても濃さの finalReserve は残り、濃さ 0 でも finalMinDensity 分で吸う
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 10);
  t.c.hs.mp = 1;
  t.c.addDensity(200);
  t.c.startBound(e, 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  t.c.hs.mp = 0;
  assert.ok(t.c.climax.tryStart({ bound: true, mp: 0 }));
  t.c.hs.exp = 10 ** 9;
  const start = t.c.climaxPool.start;
  for (let i = 0; i < 100; i++) t.c.drainHeroExp(0.01);
  assert.ok(t.c.expDensity() > start * B.expDensity.finalReserve + 1, '何度吸われても、途中で残す分まで減りきらない');
  // 最後のドレインの直前には、ちょうど残す分まで減っている（そこで止まったまま吸われ続けない）
  const seen = [];
  t.c.on('finalSqueeze', () => {});
  for (let i = 0; i < 400 && t.c.climax.isClimax() && !t.c.climaxPool?.finalStarted; i++) {
    t.c.climax.update(0.1);
    t.c.drainHeroExp(0.001);
    seen.push(t.c.expDensity());
  }
  const atFinal = seen.at(-2) ?? seen.at(-1);
  assert.ok(Math.abs(atFinal - start * B.expDensity.finalReserve) < start * 0.08, `最後のドレインの直前に、残す分まで減る（${Math.round(atFinal)} / ${Math.round(start * B.expDensity.finalReserve)}）`);
  for (let i = 1; i < seen.length - 1; i++) assert.ok(seen[i] <= seen[i - 1] + 1e-9, '減っていくだけ');
  const flat = seen.slice(0, -3).filter((v) => Math.abs(v - start * B.expDensity.finalReserve) < 1e-6).length;
  assert.ok(flat <= 3, `途中で、残す分のまま止まらない（${flat} 回）`);
}
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 10);
  t.c.hs.mp = 1;
  t.c.startBound(e, 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  t.c.hs.mp = 0;
  assert.ok(t.c.climax.tryStart({ bound: true, mp: 0 }));
  assert.equal(t.c.expDensity(), 0, '濃さ 0 のまま絶頂');
  t.c.hs.exp = 10 ** 9;
  for (let i = 0; i < 400 && t.c.climax.isClimax(); i++) t.c.climax.update(0.1);
  assert.ok(t.logs.some((l) => l.kind === 'densityFinalDrain'), '濃さ 0 でも、最後のドレインが起きる');
}
// 溜めの間、絶頂は止まって待つ（溜めの長さは、絶頂の残りに縛られない）。溜めの間に吸い上げは起きない
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 10);
  const later = [];
  t.c.handlers.get('later')?.clear?.();
  t.c.on('later', (x) => later.push(x));
  t.c.hs.mp = 1;
  t.c.startBound(e, 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  t.c.hs.mp = 0;
  t.c.climax.tryStart({ bound: true, mp: 0 });
  t.c.climax.update(B.climax.chargeSec + 0.01);
  t.c.climaxFinalCheck({ remainingSec: 1 });
  assert.ok(later.some((x) => Math.abs(x.sec - B.expDensity.finalChargeSec) < 1e-9), '溜めは finalChargeSec');
  const el = t.c.climax.elapsed;
  t.c.climax.update(5);
  assert.equal(t.c.climax.elapsed, el, '止まっている');
  assert.ok(t.c.climax.isClimax());
}

console.log('density pool: ok');
