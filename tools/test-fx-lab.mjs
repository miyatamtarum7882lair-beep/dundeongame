// File: tools/test-fx-lab.mjs
// 2026-12-18：技の回想（battle/fxLab.js・ui/fxLabPanel.js・面影の間の「技の水盤」）
//   見せる子がとなりに立ち、動かない・入れ替えても模擬戦が終わらない・4 つの技がボタンで出る（模擬戦の中でも）・
//   金的は種類を選べる・構えだけ→離れて→蹴る で空振り・ほぐしの手つきを選べる・状態異常を付ける／外す／ぜんぶ外す
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { BASE_PROPS, FIXTURE_PROPS } from '../src/dungeon/baseMap.js';
import { ownedHeroNodes } from '../src/battle/combatSpill.js';
import { FX_LAB_KINDS, fxLabBoost, FX_LAB_MIN_LEVEL, FX_LAB_MIN_NODES, fxLabKind, fxLabGirl, fxLabRun, fxLabStates, fxLabRemove, fxLabAddStatus, fxLabClearAll, FX_LAB_STATUSES, fxLabSetFall } from '../src/battle/fxLab.js';
import { CORRUPTION, fallLevelOf } from '../src/data/corruption.js';
import { KICKERS, KICK_TYPES } from '../src/data/kickLines.js';
import { KNEADERS } from '../src/data/kneadLines.js';
import { OTAMA_CASTERS } from '../src/data/otamaLines.js';
import { STATUSES } from '../src/data/conditioning.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';

function setup(kind = 'kick') {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 50, hpLevel: 50, mp: 1000, maxMp: 1000 });
  const exp = new Exploration(B, save);
  const K = fxLabKind(kind);
  exp.arena = { enemies: [{ speciesId: K.girls[0], level: 50 }], fxLab: { kind } };
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  const e0 = exp.units.find((u) => u.kind === 'enemy');
  e0.moveTo(exp.hero.tx + 1, exp.hero.ty);
  e0.fxLabHold = true;
  return { save, exp, c, hero: exp.hero, run: save.currentRun, e0 };
}
const listen = (c, name) => { const a = []; c.on(name, (ev) => a.push(ev)); return a; };

// データ：4 種類。見せる子は実在して、その技を使う子
assert.deepEqual(FX_LAB_KINDS.map((k) => k.id), ['kick', 'knead', 'otama', 'syringe']);
assert.deepEqual(fxLabKind('kick').girls, Object.keys(KICKERS).filter((id) => ENEMIES_BY_ID[id]));
assert.deepEqual(fxLabKind('knead').girls, Object.keys(KNEADERS).filter((id) => ENEMIES_BY_ID[id]));
assert.deepEqual(fxLabKind('otama').girls, Object.keys(OTAMA_CASTERS).filter((id) => ENEMIES_BY_ID[id]));
assert.deepEqual(fxLabKind('syringe').girls, ['nurseImp']);
for (const k of FX_LAB_KINDS) assert.ok(k.girls.length, `${k.name}：見せる子がいる`);
assert.equal(fxLabKind('kick').actions('soleImp').filter((a) => a.id.startsWith('kick:')).length, Object.keys(KICK_TYPES).length, '金的は 4 種類');
assert.deepEqual(fxLabKind('knead').actions('pandaMaid').filter((a) => a.id.startsWith('knead:')).map((a) => a.id), ['knead:foot'], '足でする子は、足裏だけ');
assert.deepEqual(fxLabKind('knead').actions('sweetOnee').filter((a) => a.id.startsWith('knead:')).map((a) => a.id), ['knead:squeeze', 'knead:rub'], '手の子は、ぎゅーっ・もみもみ');
assert.equal(FX_LAB_STATUSES.length, Object.keys(STATUSES).length, '一時状態は、ぜんぶ付けられる');

// 見やすく：はじめたばかりの主人公でも、こぼれる経験値とノードがある
{
  const save = createDefaultSave();
  fxLabBoost(save);
  assert.ok(save.currentRun.hero.level >= FX_LAB_MIN_LEVEL);
  assert.ok(ownedHeroNodes(save.persistent).length >= FX_LAB_MIN_NODES, `ウェブのノード ${ownedHeroNodes(save.persistent).length}`);
  const lv = save.currentRun.hero.level = 400;
  fxLabBoost(save);
  assert.equal(save.currentRun.hero.level, lv, '高いレベルは、そのまま');
}

// 面影の間に、技の水盤（立体の絵）
assert.equal(BASE_PROPS.techBasin?.room, 'gallery');
assert.ok(FIXTURE_PROPS.has('techBasin'));
{
  const save = createDefaultSave();
  const exp = new Exploration(B, save);
  exp.startBase('gallery');
  assert.ok(exp.units.some((u) => u.prop?.kind === 'techBasin'), '面影の間に、技の水盤');
  assert.ok(exp.map.camp.fixtures.some((f) => f.kind === 'techBasin'), '水盤は、立体の絵に渡る');
  const b = exp.units.find((u) => u.prop?.kind === 'techBasin');
  assert.ok(exp.map.isWalkable(b.tx - 1, b.ty) || exp.map.isWalkable(b.tx, b.ty + 1), '水盤の前に立てる');
}

// 見せる子は動かない・入れ替えても模擬戦は終わらない・倒しても終わらない
{
  const t = setup('kick');
  const exits = [];
  t.exp.on('arenaExit', (ev) => exits.push(ev));
  const at = [t.e0.tx, t.e0.ty];
  t.exp.actEnemy(t.e0, false);
  assert.deepEqual([t.e0.tx, t.e0.ty], at, '見せる子は、番が来ても動かない');
  assert.equal(fxLabGirl(t.exp, t.e0.speciesId), t.e0, '同じ子なら、そのまま');
  const g2 = fxLabGirl(t.exp, 'hoseOnee');
  assert.equal(g2.speciesId, 'hoseOnee');
  assert.ok(g2.fxLabHold && !t.exp.units.includes(t.e0), '入れ替わった');
  assert.deepEqual([g2.tx, g2.ty], at, '同じ場所に立つ');
  assert.equal(t.exp.units.filter((u) => u.kind === 'enemy').length, 1);
  t.exp.removeUnit(g2);
  assert.equal(exits.length, 0, '技の回想は、子がいなくなっても終わらない');
  const g3 = fxLabGirl(t.exp, 'jitoMaid');
  assert.ok(g3 && Math.max(Math.abs(g3.tx - t.hero.tx), Math.abs(g3.ty - t.hero.ty)) === 1, 'いなければ、となりに出す');
}

// 金的：種類を選んで、模擬戦の中でも出る
{
  const t = setup('kick');
  for (const type of Object.keys(KICK_TYPES)) {
    const kicks = listen(t.c, 'kick');
    const wind = listen(t.c, 'kickWindup');
    fxLabRun(t.c, t.e0, `kick:${type}`, {});
    assert.equal(wind.at(-1)?.type, type, `${type}：構えの種類`);
    assert.equal(kicks.at(-1)?.type, type, `${type}：蹴った`);
    assert.equal(t.e0.kickReady, null, '構えは解けた');
  }
  // 構えだけ → 離れて → 蹴る：空振り
  const lab = { kickType: 'heel' };
  const whiff = listen(t.c, 'kickWhiff');
  assert.match(fxLabRun(t.c, t.e0, 'resolve', lab), /まだ構えていない/);
  fxLabRun(t.c, t.e0, 'windup', lab);
  assert.equal(t.e0.kickType, 'heel');
  assert.ok(fxLabStates(t.c).some((r) => r.id === `fx:kick:${t.e0.id}`), '構えが、状態の一覧に出る');
  t.e0.moveTo(t.hero.tx + 3, t.hero.ty);
  fxLabRun(t.c, t.e0, 'resolve', lab);
  assert.equal(whiff.length, 1, '離れていれば、空振り');
  // 構えを、一覧から外せる
  fxLabRun(t.c, t.e0, 'windup', lab);
  fxLabRemove(t.c, `fx:kick:${t.e0.id}`);
  assert.equal(t.e0.kickReady, null);
}

// もみほぐし：手つきを選ぶ・1 ターンぶん・終える
{
  const t = setup('knead');
  const g = fxLabGirl(t.exp, 'sweetOnee');
  const ev = listen(t.c, 'knead');
  fxLabRun(t.c, g, 'knead:squeeze');
  assert.equal(ev.at(-1).style, 'squeeze');
  fxLabRun(t.c, g, 'knead:rub');
  assert.equal(t.c.knead.style, 'rub');
  assert.equal(t.c.knead.stacks, 2, '重なる');
  const ticks = listen(t.c, 'kneadTick');
  const before = t.c.knead.turns;
  fxLabRun(t.c, g, 'kneadTick');
  assert.equal(ticks.length, 1);
  assert.equal(t.c.knead.turns, before - 1);
  assert.ok(fxLabStates(t.c).some((r) => r.id === 'fx:knead'), 'ほぐしが、状態の一覧に出る');
  const ends = listen(t.c, 'kneadEnd');
  fxLabRemove(t.c, 'fx:knead');
  assert.ok(!t.c.kneadOn() && ends.length === 1, '外せる');
  const p = fxLabGirl(t.exp, 'pandaMaid');
  fxLabRun(t.c, p, 'knead:foot');
  assert.equal(t.c.knead.style, 'foot');
}

// おたま肥大：唱える（重なる）・こすれる・とく
{
  const t = setup('otama');
  const g = t.e0;
  for (let i = 0; i < 4; i++) fxLabRun(t.c, g, 'otamaCast');
  assert.equal(t.c.otamaStacks(), B.otama.maxStacks ?? 3, '最大まで');
  const rub = listen(t.c, 'otamaRub');
  fxLabRun(t.c, g, 'otamaRub');
  assert.equal(rub.length, 1);
  assert.ok(fxLabStates(t.c).some((r) => r.id === 'fx:otama'));
  fxLabRun(t.c, g, 'otamaClear');
  assert.equal(t.c.otamaStacks(), 0);
  assert.match(fxLabRun(t.c, g, 'otamaRub'), /ふくらんでいない/);
}

// 注射：ウェブ（3 本まで）・堕ちるおくすり・使いきる・消す
{
  const t = setup('syringe');
  const g = t.e0;
  assert.equal(g.speciesId, 'nurseImp');
  const sy = listen(t.c, 'syringe');
  for (let i = 0; i < 4; i++) fxLabRun(t.c, g, 'doseWeb');
  assert.equal(t.c.eastDose(), 3, '3 本まで');
  assert.equal(sy.filter((e) => e.target === 'web').length, 4);
  fxLabSetFall(t.c, 0);
  fxLabRun(t.c, g, 'doseFall');
  assert.ok(t.c.fallBoostOn());
  assert.equal(fallLevelOf(t.c.p), 1, '堕ちるおくすりで、堕ち度が上がる（2026-12-18）');
  fxLabSetFall(t.c, CORRUPTION.max);
  fxLabRun(t.c, g, 'doseFall');
  assert.equal(t.c.fallSwell(), 1, 'いっぱいなら、ハートが肥大する');
  assert.ok(fxLabStates(t.c).find((r) => r.id === 'fx:fall').detail.includes('肥大'), '一覧に、肥大が出る');
  const rows = fxLabStates(t.c).map((r) => r.id);
  assert.ok(rows.includes('fx:dose') && rows.includes('fx:fall'), 'おくすりが、状態の一覧に出る');
  fxLabRun(t.c, g, 'doseSpent');
  assert.equal(t.c.eastDose(), 0);
  fxLabRun(t.c, g, 'doseWeb');
  fxLabRun(t.c, g, 'doseClear');
  assert.ok(!t.c.eastDose() && !t.c.fallBoostOn() && sy.at(-1).clear, '消せる');
  assert.equal(t.c.save.currentRun.nurseFallSwell, 0, '肥大も消える');
}

// 状態異常の管理：付ける（猶予があっても）・ターン数・外す・ぜんぶ外す
{
  const t = setup('kick');
  for (const s of FX_LAB_STATUSES) {
    fxLabAddStatus(t.c, s.id, 4, t.e0);
    assert.ok(t.c.conditions.has(s.id), `${s.name}を付けられる`);
  }
  assert.equal(t.c.conditions.run.statuses.find((s) => s.id === 'limp').turns, 4);
  fxLabAddStatus(t.c, 'limp', 9);
  assert.equal(t.c.conditions.run.statuses.find((s) => s.id === 'limp').turns, 9, '付け直すと、選んだターン数');
  fxLabRemove(t.c, 'charmed');
  assert.ok(!t.c.conditions.has('charmed') && !t.c.stunTurns, '動けない を外すと、動ける');
  t.c.conditions.run.grace.charmed = 3;
  fxLabAddStatus(t.c, 'charmed', 2);
  assert.ok(t.c.conditions.has('charmed'), '猶予があっても、付けられる');
  t.c.setMeter('kissDevil.mark', 3);
  assert.ok(fxLabStates(t.c).some((r) => r.id === 'girl:kissDevil.mark' && r.group === '女の子'), '女の子ごとのたまるものも出る');
  fxLabRun(t.c, t.e0, 'kick:up', {});
  t.c.kneadStart(t.e0, 'rub');
  fxLabClearAll(t.c);
  assert.equal(fxLabStates(t.c).length, 0, 'ぜんぶ外れる');
  assert.equal(t.c.conditions.run.statuses.length, 0);
}

console.log('test-fx-lab: ok');
