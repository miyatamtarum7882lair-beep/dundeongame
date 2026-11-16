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
  const e = t.exp.spawnEnemy('kitten', t.hero.tx + 1, t.hero.ty, 5);
  const hs = t.c.hs;
  resetFall(t.save.persistent);
  const losses = [];
  for (let k = 0; k < 5; k++) {
    const hp0 = hs.hp;
    t.c.climax.reset();
    t.c.startBound(e, 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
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
  t.c.startBound(e, 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
  hs.mp = 0;
  t.c.climax.tryStart({ bound: true, mp: 0 });
  assert.ok(hs.hp >= 1 && !t.c.defeated, '堕ち度 5 で絶頂しても、負けにはならない（HP は 1 より下がらない）');
  // あきらめて身を任せたときの絶頂だけは、ちょうど HP 0
  t.c.climax.reset();
  t.c.bound = null;
  t.c.startBound(e, 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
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

// 焦らし：予告で「焦らし」と出た技は、見積もりより強く当たっても果てない
{
  const t = setup();
  const e = t.exp.spawnEnemy('blondeBunny', t.hero.tx + 1, t.hero.ty, 10);
  const hs = t.c.hs;
  hs.mp = 400;
  e.intent = { kind: 'special', skillId: 'pafupafu', edge: true };
  e.bondPower = 50;   // 見積もりより、はるかに強い
  withRandom(0.99, () => t.c.useSkill(e, 'pafupafu', { choiceResolved: true }));
  finish(t.c);
  assert.ok(hs.mp > hs.maxMp * B.expDensity.edgeKeepRate, `MP が最大の 1 割より上に残る（${hs.mp}）`);   // 焦らしは、果てる寸前まで吸って止める（とどめの線では止めない）
  assert.ok(hs.mp < t.c.finishLine('pafupafu') + 2, `とどめの線よりも下まで、ぎりぎりまで焦らされる（${hs.mp}）`);
  assert.ok((t.save.currentRun.expDensity ?? 0) > 0, '焦らされて、経験値が濃くなった');
  assert.ok(!t.c.solo && !t.c.bound && !t.c.climax.isClimax(), '果てない');
  assert.ok(hs.mp < 400, `焦らされて、吸われてはいる（${hs.mp}）`);
  // 焦らしでない（果てる予告）なら、そのまま果てることがある
  const u = setup();
  const f = u.exp.spawnEnemy('blondeBunny', u.hero.tx + 1, u.hero.ty, 10);
  u.c.hs.mp = 400;
  f.intent = { kind: 'special', skillId: 'pafupafu', edge: false };
  f.bondPower = 50;
  withRandom(0.99, () => u.c.useSkill(f, 'pafupafu', { choiceResolved: true }));
  finish(u.c);
  assert.ok(u.c.solo || u.c.bound || u.c.climax.isClimax() || u.c.hs.mp < 400 * 0.5 || u.c.climax.getCount() > 0, '焦らしでなければ、果てることがある（技で果てるシーン・捕まる）');
}

// 技で果てさせた子：レベルは上乗せしない。永続技能を覚え、上位技がまだならひらく
{
  const { ENEMIES_BY_ID } = await import('../src/data/enemies.js');
  const { hasLearned } = await import('../src/battle/skillEvolution.js');
  const t = setup();
  const race = Object.keys(ENEMIES_BY_ID).find((id) => ENEMIES_BY_ID[id].advancedSkill);
  const e = t.exp.spawnEnemy(race, t.hero.tx + 1, t.hero.ty, 5);
  const lv0 = e.level;
  assert.equal(hasLearned(t.save.persistent, race, ENEMIES_BY_ID[race].advancedSkill), false);
  t.c.soloGrowth({ units: [e], kind: 'skill' });
  assert.equal(e.level, lv0, 'レベルは上乗せしない');
  const st = t.save.persistent.enemyPerks[race];
  assert.equal(st.bonusSlots.length, B.solo.perkGrants.skill, `永続技能を ${B.solo.perkGrants.skill} つ覚えた`);
  assert.ok(hasLearned(t.save.persistent, race, ENEMIES_BY_ID[race].advancedSkill), '上位技がひらいた');
  assert.ok(e.advancedSkillUnlocked);
  assert.ok(t.logs.some((l) => l.kind === 'advancedLearned'));
}

// 最後のドレイン：射精音を 2 回
{
  const t = setup();
  const e = t.exp.spawnEnemy('kitten', t.hero.tx + 1, t.hero.ty, 10);
  t.c.hs.mp = 1;
  t.c.addDensity(200);
  t.c.startBound(e, 'kittenKissHold', true, { answer: 'resist', drainMul: 1 });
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
  p.debuffs.loseHabit.byRace.kitten = 2;
  p.conditioning = { temptHabit: { stage: 2, onsetKeys: [], recovery: 0 } };
  p.resistances.bust = -30;
  assert.ok(collectDebuffs(p, B).length > 0);
  wipePermanentDebuffs(p);
  assert.equal(collectDebuffs(p, B).length, 0, 'すべて消えた');
  assert.equal(p.resistances.bust, 0);
  assert.deepEqual(p.debuffs.loseHabit.byRace, {});
}

// 永続デバフの相乗効果：系統の共鳴・虜の名・噂の共有・連鎖発症
{
  const { resonanceMul, thrallMul, carvedCount } = await import('../src/battle/debuffSynergy.js');
  const S = B.debuffSynergy;
  const p = createDefaultSave().persistent;
  assert.equal(resonanceMul(p, 'blondeBunny', B), 1, 'まだ共鳴しない');
  // バニーズの 2 人に負け癖：共鳴
  p.debuffs.loseHabit.byRace.pleadingBunny = 1;
  p.debuffs.loseHabit.byRace.powerBunny = 2;
  assert.equal(carvedCount(p, 'powerBunny'), 1);
  assert.ok(Math.abs(resonanceMul(p, 'blondeBunny', B) - (1 + S.resonancePer)) < 1e-9, '系統の共鳴：刻んでいない子も強くなる');
  assert.equal(resonanceMul(p, 'kitten', B), 1, 'ほかの系統には効かない');
  assert.ok(collectDebuffs(p, B).some((d) => d.id === 'resonance:bunny'), '欄に出る');
  assert.equal(thrallMul(p, 'blondeBunny', B), 1);
  // 3 人目：虜の名
  p.conditioning = { cantRefuse: { stage: 1, onsetKeys: [], recovery: 0 } };   // おねだりバニー（蓄積デバフ）
  p.debuffs.loseHabit.byRace.velvetBunny = 1;
  assert.equal(thrallMul(p, 'silverBunny', B), S.thrallMul, '虜の名：系統の子すべて');
  assert.ok(collectDebuffs(p, B).some((d) => d.id === 'thrall:bunny' && d.label === 'バニーズの虜'));
  // 共鳴は、重なる堕落の数に入らない（虜は入る）
  const { stackedFallInfo } = await import('../src/battle/stackedFall.js');
  const list = collectDebuffs(p, { ...B, debuffPanel: { ...B.debuffPanel, maxRows: Infinity } });
  assert.equal(stackedFallInfo(p, B, list).count, list.filter((d) => d.id !== 'stackedFall' && !d.id.startsWith('resonance:')).length);
}
{
  // 虜になったら、1 回だけ知らせる
  const t = setup();
  const p = t.save.persistent;
  for (const r of ['pleadingBunny', 'powerBunny', 'velvetBunny']) p.debuffs.loseHabit.byRace[r] = 1;
  t.c.emit('persist');
  t.c.emit('persist');
  assert.equal(t.logs.filter((l) => l.kind === 'thrallNamed').length, 1, '虜の名は 1 回だけ');
}
{
  // 噂の共有：刻んだ子のそばにいる子は、弱点を聞いている
  const t = setup();
  t.save.persistent.debuffs.loseHabit.byRace.kitten = 1;
  const teller = t.exp.spawnEnemy('kitten', t.hero.tx + 3, t.hero.ty, 5);
  const near = t.exp.spawnEnemy('pinkFox', t.hero.tx + 4, t.hero.ty, 5);
  const far = t.exp.spawnEnemy('mikuGirl', t.hero.tx - 5, t.hero.ty, 5);
  assert.equal(t.c.rumorMul(near), B.debuffSynergy.rumorMul, '近くの子は聞いている');
  assert.equal(t.c.rumorMul(far), 1, '離れた子は聞いていない');
  assert.equal(t.c.rumorMul(teller), 1, '刻んだ子本人には効かない');
  assert.ok(t.logs.some((l) => l.kind === 'rumorShared'));
}
{
  // 連鎖発症：ある子の蓄積デバフが発症すると、同じ階のほかの子のゲージも溜まる
  const t = setup();
  const a = t.exp.spawnEnemy('kitten', t.hero.tx + 2, t.hero.ty, 5);
  const b = t.exp.spawnEnemy('pinkFox', t.hero.tx - 2, t.hero.ty, 5);
  const g0 = t.c.conditions.value('hipPressure');
  t.c.handleEvents([{ kind: 'condOnset', id: 'temptHabit', value: 60 }], a, null);
  assert.ok(t.c.conditions.value('hipPressure') > g0, 'ほかの子のゲージも溜まる');
  assert.ok(t.logs.some((l) => l.kind === 'condChain'));
  void b;
}

console.log('fall / edge / growth / final drain / debuff synergy: ok');
