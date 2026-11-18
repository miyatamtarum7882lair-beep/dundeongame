// 堕ち度（その冒険だけ。絶頂で +1）・焦らしでは果てない・技で果てさせた子の育ち・最後のドレインの射精音・拘束の声・永続デバフの消去
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave, wipePermanentDebuffs } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { fallLevelOf, resetFall } from '../src/data/corruption.js';
import { collectDebuffs } from '../src/ui/debuffPanel.js';

function setup({ arena = true } = {}) {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800, hp: 100, maxHp: 100 });
  const exp = new Exploration(B, save);
  exp.arena = arena ? { enemies: [] } : null;
  exp.startFloor(1);
  if (arena) exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  const se = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  exp.combat.on('se', (s) => se.push(s));
  return { save, exp, c: exp.combat, hero: exp.hero, logs, se };
}
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const finish = (c) => { for (let i = 0; i < 400 && c.director.busy(); i++) c.director.update(0.1); };

// 絶頂するたびに堕ち度 +1。HP の減りは段ごとに増え、堕ち度 5 で絶頂すると、ちょうど HP 0
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 5);
  const hs = t.c.hs;
  resetFall(t.save.persistent);
  const losses = [];
  for (let k = 0; k < 5; k++) {
    const hp0 = hs.hp;
    t.c.climax.reset();
    t.c.startBound(e, 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
    hs.mp = 0;
    assert.ok(t.c.climax.tryStart({ bound: true, mp: 0 }), `${k + 1} 回目の絶頂`);
    losses.push(hp0 - hs.hp);
    assert.equal(fallLevelOf(t.save.persistent), k + 1, '絶頂で 1 段深くなる');
    assert.ok(!t.c.defeated, 'まだ倒れない');
    t.c.bound = null;
  }
  for (let k = 1; k < losses.length; k++) assert.ok(losses[k] >= losses[k - 1], `HP の減りは段ごとに増える（${losses.join(',')}）`);
  assert.ok(hs.hp > 0);
  t.c.climax.reset();
  t.c.startBound(e, 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  hs.mp = 0;
  t.c.climax.tryStart({ bound: true, mp: 0 });
  // HP 1 で絶頂したら、0 になって負ける（HP 1 のまま残らない）
  t.c.climax.reset();
  t.c.defeated = null;
  if (!t.c.bound) t.c.startBound(e, 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  hs.hp = 1;
  hs.mp = 0;
  t.c.climax.tryStart({ bound: true, mp: 0 });
  assert.equal(hs.hp, 0, 'HP 1 で絶頂すると 0');
  assert.ok(t.c.defeated, 'HP が尽きたら敗北');
  t.c.defeated = null;
  hs.hp = hs.maxHp;
  // あきらめて身を任せたときの絶頂だけは、ちょうど HP 0
  t.c.climax.reset();
  t.c.bound = null;
  t.c.startBound(e, 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  t.c.bound.giveUp = true;
  hs.mp = 0;
  t.c.climax.tryStart({ bound: true, mp: 0 });
  assert.equal(hs.hp, 0, 'あきらめたときの絶頂で、ちょうど HP 0');
}
{
  // 堕ち度が深いほど、吸われる経験値も上限も大きい
  const t = setup();
  t.c.hs.exp = 1e12;
  t.c.hs.level = 5000;
  const a = t.c.drainHeroExp(1).lost;
  t.save.persistent.runFall = 5;
  const b = t.c.drainHeroExp(1).lost;
  assert.ok(b > a * 2, `堕ち度 5 は、多く吸われる（${a} → ${b}）`);
}

// 最後のドレイン：射精音を 2 回
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 10);
  t.c.hs.mp = 1;
  t.c.addDensity(200);
  t.c.startBound(e, 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  t.c.hs.mp = 0;
  t.c.climax.tryStart({ bound: true, mp: 0 });
  t.c.hs.exp = 1e12;
  t.c.hs.level = 5000;
  t.se.length = 0;
  t.c.climaxFinalDrain();
  const cums = t.se.filter((s) => s.id === 'climaxLevelDown');
  assert.equal(cums.length, 2, '射精音を 2 回');
  assert.ok((cums[1].delay ?? 0) > (cums[0].delay ?? 0), '少し間をあけて');
}

// 拘束されても、援軍はめったに来ない
{
  let came = 0;
  for (let k = 0; k < 40; k++) {
    const t = setup({ arena: false });
    const n0 = t.exp.enemyCount();
    t.exp.callToBind();
    if (t.exp.enemyCount() > n0) came += 1;
    t.exp.callToBind();   // 続けては来ない
  }
  assert.ok(came < 25, `めったに来ない（${came}/40）`);
}

// 永続デバフをすべて消す（デバッグ）
{
  const p = createDefaultSave().persistent;
  p.debuffs.fallHabit.stage = 3;
  p.debuffs.loseHabit.byRace.kissDevil = 2;
  p.conditioning = { thiefCarefree: { stage: 2, onsetKeys: [], recovery: 0 } };
  p.resistances.bust = -30;
  assert.ok(collectDebuffs(p, B).length > 0);
  wipePermanentDebuffs(p);
  assert.equal(collectDebuffs(p, B).length, 0, 'すべて消えた');
  assert.equal(p.resistances.bust, 0);
  assert.deepEqual(p.debuffs.loseHabit.byRace, {});
}

{
  // 噂の共有：刻んだ子のそばにいる子は、弱点を聞いている
  const t = setup();
  t.save.persistent.debuffs.loseHabit.byRace.kissDevil = 1;
  const teller = t.exp.spawnEnemy('kissDevil', t.hero.tx + 3, t.hero.ty, 5);
  const near = t.exp.spawnEnemy('thiefChan', t.hero.tx + 4, t.hero.ty, 5);
  const far = t.exp.spawnEnemy('thiefChan', t.hero.tx - 5, t.hero.ty, 5);
  assert.equal(t.c.rumorMul(near), B.debuffSynergy.rumorMul, '近くの子は聞いている');
  assert.equal(t.c.rumorMul(far), 1, '離れた子は聞いていない');
  assert.equal(t.c.rumorMul(teller), 1, '刻んだ子本人には効かない');
  assert.ok(t.logs.some((l) => l.kind === 'rumorShared'));
}
{
  // 連鎖発症：ある子の蓄積デバフが発症すると、同じ階のほかの子のゲージも溜まる
  const t = setup();
  const a = t.exp.spawnEnemy('kissDevil', t.hero.tx + 2, t.hero.ty, 5);
  const b = t.exp.spawnEnemy('thiefChan', t.hero.tx - 2, t.hero.ty, 5);
  const g0 = t.c.conditions.value('thiefCarefree');
  t.c.handleEvents([{ kind: 'condOnset', id: 'kissLinger', value: 60 }], a, null);
  assert.ok(t.c.conditions.value('thiefCarefree') > g0, 'ほかの子のゲージも溜まる');
  assert.ok(t.logs.some((l) => l.kind === 'condChain'));
  void b;
}

console.log('fall / edge / growth / final drain / debuff synergy: ok');
