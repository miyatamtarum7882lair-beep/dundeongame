// File: tools/test-hame-chain.mjs
// 2026-11-21：おしりでハメハメを、本物の技・絶頂・時間の流れで通す
//   ハメハメ（吸う）→ 絶頂 → ハメハメ → 絶頂 → ハメハメ → 絶頂 → 最後のドレイン。最後のドレインと「ごちそうさま」は 3 回目だけ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';

const kit = GIRL_KITS.hipThief;
const save = createDefaultSave();
save.currentRun.stageId = 'meadow';
Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
const exp = new Exploration(B, save);
exp.startFloor(2);
exp.units = exp.units.filter((u) => u.kind === 'hero');
exp.map.isVisible = () => true;
const c = exp.combat;
const hero = exp.hero;
c.hs.hp = c.hs.maxHp = 10 ** 9;   // 3 回果てても倒れない
c.hs.exp = 10 ** 6;
const timers = [];
let now = 0;
c.on('later', ({ sec, fn }) => timers.push({ at: now + (sec ?? 0), fn }));
const logs = [];
const says = [];
const pops = [];
const climaxes = [];
c.on('log', (kind, p) => logs.push({ kind, p, t: now }));
c.on('speech', (p) => says.push(p?.text ?? p));
c.on('fx', (f) => { if (f.type === 'damage' && String(f.text).startsWith('EXP')) pops.push(f); if (f.type === 'callout') says.push(f.text); });
c.on('climax', (name) => { if (name === 'climaxStart') climaxes.push(now); });
const soloPops = []; c.on('soloDrainPopup', (p) => soloPops.push(p.amount));
const speak0 = c.speak.bind(c);
c.speak = (u, text, ...rest) => { says.push(text); return speak0(u, text, ...rest); };

const spot = exp.freeNear(hero.tx, hero.ty);
const e = exp.spawnEnemy('hipThief', spot.x, spot.y, 30);
e.hthEvent = { phase: 'beg' };
// 「許して～♡」を黙って受けた
c.useSkill(e, 'hthHame', { choiceResolved: true, choiceAnswer: 'timeout' });

const finals = () => logs.filter((l) => l.kind === 'densityFinalCharge').length;
const starts = () => logs.filter((l) => l.kind === 'climaxStart').length;
const dt = 0.05;
for (let i = 0; i < 20 * 400 && exp.units.includes(e); i++) {
  now += dt;
  for (const t of timers.splice(0).sort((a, b) => a.at - b.at)) { if (t.at <= now) t.fn(); else timers.push(t); }
  c.director.update(dt);
  c.climax.update(dt);
  c.girlRealtime(dt);
}
assert.equal(e.hthRound, 3, '3 回');
assert.equal(starts(), 3, `3 回つづけて絶頂する（${starts()}）`);
assert.equal(finals(), 1, '最後のドレインは 1 回だけ');
const lastStart = logs.filter((l) => l.kind === 'climaxStart').at(-1).t;
assert.ok(logs.find((l) => l.kind === 'densityFinalCharge').t > lastStart, '最後のドレインは、3 回目の絶頂のあと');
const gochi = says.filter((s) => String(s).includes('ごちそうさま'));
assert.equal(gochi.length, 1, `「ごちそうさま」は最後だけ（${gochi.length}）`);
assert.ok(!exp.units.includes(e), 'ぜんぶ終わったら、消える');
assert.ok(pops.some((p) => p.big), 'ハメハメの吸い上げは、大きなポップアップ');
// 吸う量・上限：ハメハメの最中は大きい
{
  const e2 = exp.spawnEnemy('hipThief', exp.freeNear(hero.tx, hero.ty).x, exp.freeNear(hero.tx, hero.ty).y, 30);
  c.hs.exp = 10 ** 9;
  c.climax.afterglowLeft = 0;   // 余韻の守り（2026-12-04）の外で比べる
  const base = c.drainHeroExp(0.3).lost;
  e2.hthHaming = true; e2.hthRound = 1;
  const boosted = c.drainHeroExp(0.3).lost;
  assert.ok(boosted > base * 3, `ハメハメ中は、たくさん吸われる（${base} → ${boosted}）`);
  assert.ok(c.holdFinalDrain(), '1 回目：最後のドレインはまだ');
  e2.hthRound = 3;
  assert.ok(!c.holdFinalDrain(), '3 回目：最後のドレイン');
}
console.log("hame chain: ok");
// 濃さ：ハメハメは、1 回ごとに大きく濃くなる
{
  c.save.currentRun.expDensity = 0;   // 前の通しで残った濃さ（上限近く）を、いったん空に
  const before = c.expDensity();
  const e3 = exp.spawnEnemy('hipThief', exp.freeNear(hero.tx, hero.ty).x, exp.freeNear(hero.tx, hero.ty).y, 30);
  c.hs.maxMp = 800;   // 前の通しで減った最大 MP を戻す
  c.hs.mp = c.mpFloor() + 1;   // ハメハメの最中は、MP が尽きる寸前
  const g = c.densityBurstOnHit((await import('../src/data/skills.js')).SKILL_DEFS.hthHame, 1);
  assert.ok(g >= 300 && c.expDensity() > before, `ハメハメ 1 回で、濃さが大きく上がる（+${Math.round(g)}）`);
  void e3;
}
console.log('hame density: ok');
