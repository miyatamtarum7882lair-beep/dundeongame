// 拠点に戻る（2026-12-11）：負け・撤退・クリアのあとも、スキルウェブの進み（webStart）が残る・
//   吸われたレベルのまま戻る（p.heroReturnLevel）・ダンジョンに入るときの下限・お腹のドレインスライムが消える
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { resetRun, freshDreamHero, heroCarryLevel, noteHeroReturnLevel } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { heroStartLevel } from '../src/battle/heroBonus.js';

function enter() {
  const save = createDefaultSave();
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: null };
  freshDreamHero(save, { enter: true });
  save.currentRun.webStart = { marker: true };
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  return { save, exp, c: exp.combat };
}
const start = (save) => heroStartLevel(save.persistent, B);

// resetRun：webStart は残る（拠点で全体図を見せるまで）
{
  const save = createDefaultSave();
  save.currentRun.webStart = { a: 1 };
  resetRun(save);
  assert.deepEqual(save.currentRun.webStart, { a: 1 });
  resetRun(save);
  assert.deepEqual(save.currentRun.webStart, { a: 1 }, '二度目の resetRun でも消えない');
}

// 持ち帰ったレベル：開始レベルより低いときだけ。高いとき・無いときは開始レベル
{
  const save = createDefaultSave();
  const s = start(save);
  save.currentRun.hero.level = s - 300;
  noteHeroReturnLevel(save, B);
  assert.equal(save.persistent.heroReturnLevel, s - 300);
  assert.equal(heroCarryLevel(save.persistent, B), s - 300);
  resetRun(save);
  assert.equal(save.currentRun.hero.level, s - 300, '拠点では、吸われたレベルのまま');
  freshDreamHero(save);
  assert.equal(save.currentRun.hero.level, s - 300);
  save.currentRun.hero.level = s + 50;
  noteHeroReturnLevel(save, B);
  assert.equal(save.persistent.heroReturnLevel, undefined, '開始レベル以上なら持ち帰らない');
  assert.equal(heroCarryLevel(save.persistent, B), s);
  // 入るときの下限（低すぎると入ってすぐ果てる）
  save.persistent.heroReturnLevel = 1;
  assert.equal(heroCarryLevel(save.persistent, B), 1, '拠点では Lv1 のまま');
  const min = B.battle.heroReturn.minEnterLevel;
  assert.equal(heroCarryLevel(save.persistent, B, { enter: true }), Math.min(s, min));
  freshDreamHero(save, { enter: true });
  assert.equal(save.currentRun.hero.level, Math.min(s, min));
  // 壊れた値は無視
  save.persistent.heroReturnLevel = 'x';
  assert.equal(heroCarryLevel(save.persistent, B), s);
}

// 撤退：吸われたレベルを持ち帰る・webStart が残る・お腹のスライムは baseReset で消える
{
  const { save, exp, c } = enter();
  const s = start(save);
  const e = exp.units.find((u) => u.kind === 'enemy');
  assert.ok(e, '敵がいる');
  c.drainSlimePlant(e);
  assert.ok(save.currentRun.drainSlime, 'スライムが植わった');
  save.currentRun.hero.level = s - 123;
  let seenAtCamp = null;
  exp.on('retreat', () => {
    // main.showBaseCamp と同じ順：baseReset → 勇者を作り直す
    c.baseReset();
    freshDreamHero(save);
    seenAtCamp = { slime: save.currentRun.drainSlime, lv: save.currentRun.hero.level, web: save.currentRun.webStart };
  });
  assert.equal(exp.retreatToBase(), null);
  assert.equal(seenAtCamp.slime, null, '拠点では、スライムが消えている');
  assert.equal(seenAtCamp.lv, s - 123, '拠点では、吸われたレベルのまま');
  assert.deepEqual(seenAtCamp.web, { marker: true });
  assert.equal(save.persistent.heroReturnLevel, s - 123);
  assert.equal(save.currentRun.hero.level, s - 123);
  assert.deepEqual(save.currentRun.webStart, { marker: true }, 'resetRun のあとも残る');
  assert.ok(!save.currentRun.drainSlime);
}

// 負け：webStart が残る・レベルを持ち帰る・スライムは消える
{
  const { save, exp, c } = enter();
  const s = start(save);
  const e = exp.units.find((u) => u.kind === 'enemy');
  c.drainSlimePlant(e);
  save.currentRun.hero.level = s - 400;
  c.defeatHarvest = (fn) => { fn?.(); return 0; };   // 吸い尽くしの演出は飛ばす
  c.finalizeDefeat = () => {};
  c.defeated = { raceId: e.speciesId, skillId: null, binders: [] };
  exp.handleDefeat();
  assert.equal(save.persistent.heroReturnLevel, s - 400);
  assert.equal(save.currentRun.hero.level, s - 400);
  assert.deepEqual(save.currentRun.webStart, { marker: true }, 'ゲームオーバーでも、ウェブの進みを見せられる');
  assert.ok(!save.currentRun.drainSlime);
}

// クリア：受け手が無ければすぐ片付く。吸われたレベルを持ち帰る
{
  const { save, exp } = enter();
  const s = start(save);
  save.currentRun.hero.level = s - 10;
  exp.clearDungeon();
  assert.equal(save.persistent.heroReturnLevel, s - 10);
  assert.equal(save.currentRun.hero.level, s - 10);
  assert.deepEqual(save.currentRun.webStart, { marker: true });
}

// 吸われずに戻った：持ち帰りは消える（前の冒険の分も）
{
  const { save, exp } = enter();
  save.persistent.heroReturnLevel = 5;
  save.currentRun.hero.level = start(save);
  assert.equal(exp.retreatToBase(), null);
  assert.equal(save.persistent.heroReturnLevel, undefined);
  assert.equal(save.currentRun.hero.level, start(save));
}

console.log('test-return-base: ok');

// 仲間が捕まっている（さらわれかけ）ときに、あきらめた（2026-12-11）：吸っている子は主人公のほうへ来ず、仲間は捕まったまま。冒険が終わると、もういない
{
  const mk = () => {
    const save = createDefaultSave();
    save.currentRun.stageId = 'dungeon';
    for (const id of ['priest', 'mage', 'monk']) save.persistent.companions[id].join = true;
    freshDreamHero(save, { enter: true });
    const exp = new Exploration(B, save);
    const c = exp.combat;
    c.companionsStartRun();
    exp.startFloor(1);
    c.later = (_s, fn) => fn();
    return { save, exp, c };
  };
  const { save, exp, c } = mk();
  const m = exp.units.find((u) => u.adv?.companion === 'mage');
  const p = exp.freeNear(m.tx, m.ty);
  const e = exp.spawnEnemy('kissDevil', p.x, p.y, 30);
  c.adventurerBind(e, m, { force: true });
  assert.ok(m.adv.binders.includes(e), '魔法使いちゃんが捕まった');
  assert.ok(c.giveUp(), 'あきらめた');
  assert.ok(!c.bound.binders.some((b) => b.unit === e), '仲間を吸っている子は、主人公のほうへ来ない');
  assert.ok(m.adv.binders.includes(e), '仲間は、捕まったまま');
  exp.settleRunParty();
  const lost = Object.fromEntries(Object.entries(save.persistent.companions).map(([k, v]) => [k, Boolean(v.lost)]));
  assert.deepEqual(lost, { priest: false, mage: true, monk: false }, '捕まったままの仲間は、拠点に戻らない');
  // 連れ去られる途中（Lv1 で果てた直後）でも、戻らない
  const t = mk();
  const m2 = t.exp.units.find((u) => u.adv?.companion === 'monk');
  m2.adv.abducting = true;
  t.exp.settleRunParty();
  assert.equal(t.save.persistent.companions.monk.lost, true, '連れ去られる途中の仲間も、戻らない');
  assert.equal(t.save.persistent.companions.priest.lost, false);
}
console.log('return-base (abducted give-up): ok');
