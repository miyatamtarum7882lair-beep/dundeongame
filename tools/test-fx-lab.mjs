// File: tools/test-fx-lab.mjs
// 2026-12-18：技の回想（battle/fxLab.js・ui/fxLabPanel.js・面影の間の「技の水盤」）
//   見せる子がとなりに立ち、動かない・入れ替えても模擬戦が終わらない・4 つの技がボタンで出る（模擬戦の中でも）・
//   金的は種類を選べる・構えだけ→離れて→蹴る で空振り・ほぐしの手つきを選べる・状態異常を付ける／外す／ぜんぶ外す
//   2026-12-18 追加：触手・必殺ゲージ吸い・カリカリ・指わっか・札・道具と魔法（分身は動かない）・搾り取り・ウェブを奪われる（回想の中でも見える）・
//     吐息とキス・丸呑み・どの子の技でも（全員の全部の技が、エラーなく出る）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createBasicHeroSave } from './hero-baseline.mjs';
import { Exploration } from '../src/dungeon/exploration.js';
import { BASE_PROPS, FIXTURE_PROPS } from '../src/dungeon/baseMap.js';
import { FX_LAB_KINDS, fxLabBoost, FX_LAB_MIN_LEVEL, FX_LAB_MIN_NODES, fxLabKind, fxLabGirl, fxLabRun, fxLabStates, fxLabRemove, fxLabAddStatus, fxLabClearAll, FX_LAB_STATUSES, fxLabSetFall, fxLabSkillsOf } from '../src/battle/fxLab.js';
import { TENTACLE_OF } from '../src/data/tentacles.js';
import { SKILL_OWN } from '../src/data/strikeFx.js';
import { INDIRECT, indirectTypeOf } from '../src/data/indirectSkills.js';
import { CORRUPTION, fallLevelOf } from '../src/data/corruption.js';
import { KICKERS, KICK_TYPES } from '../src/data/kickLines.js';
import { KNEADERS } from '../src/data/kneadLines.js';
import { OTAMA_CASTERS } from '../src/data/otamaLines.js';
import { STATUSES } from '../src/data/conditioning.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { ownedHeroNodes } from '../src/battle/spill/common.js';

function setup(kind = 'kick') {
  const save = createBasicHeroSave();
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
  e0.fxLabMain = true;
  return { save, exp, c, hero: exp.hero, run: save.currentRun, e0 };
}
const listen = (c, name) => { const a = []; c.on(name, (ev) => a.push(ev)); return a; };
/** 技の演出を最後まで（ゲームでは時間が進んで、順に出る） */
const flush = (c) => { for (let i = 0; i < 400 && (c.director.busy() || c.stage.busy?.()); i++) { c.director.update(0.1); c.stage.update?.(0.1); } };
/** 技を出して、演出を最後まで */
const runSkill = (c, g, id) => { const out = fxLabRun(c, g, id); flush(c); return out; };

// データ：4 種類。見せる子は実在して、その技を使う子
assert.deepEqual(FX_LAB_KINDS.map((k) => k.id), ['kick', 'knead', 'otama', 'syringe', 'tentacle', 'finSuck', 'scratch', 'ring', 'seal', 'hipSway', 'crest', 'cleavage', 'kissMark', 'toePick', 'padlock', 'heartHands', 'hipDrop', 'lickUp', 'candy', 'stocking', 'flick', 'fanService', 'bustPress', 'pafu', 'thighPinch', 'heartbeat', 'stringPull', 'scale', 'bosom', 'thighClamp', 'lift', 'tube', 'own', 'domain', 'calm', 'squeeze', 'parts', 'webLoss', 'sensual', 'swallow', 'skill']);
assert.deepEqual(fxLabKind('tentacle').girls, Object.keys(TENTACLE_OF).filter((id) => ENEMIES_BY_ID[id]), '触手は、触手を使う子');
assert.ok(fxLabKind('finSuck').girls.every((id) => ENEMIES_BY_ID[id].attr === 'mouth'), 'ゲージ吸いは、口の子');
{
  const owners = new Set(Object.keys(SKILL_OWN));
  const ownGirls = Object.keys(ENEMIES_BY_ID).filter((id) => fxLabSkillsOf(id).some((sk) => owners.has(sk)));
  assert.deepEqual(fxLabKind('own').girls, ownGirls, '道具・魔法は、その技を持つ子 ぜんぶ');
  const seen = new Set(fxLabKind('own').girls.flatMap((id) => fxLabSkillsOf(id)).filter((sk) => owners.has(sk)).map((sk) => SKILL_OWN[sk]));
  for (const type of new Set(Object.values(SKILL_OWN))) assert.ok(seen.has(type), `技そのものの演出「${type}」を出せる`);
}
assert.equal(fxLabKind('skill').girls.length, Object.keys(ENEMIES_BY_ID).filter((id) => fxLabSkillsOf(id).length).length, '技（ぜんぶ）は、技を持つ子 全員');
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
  const save = createBasicHeroSave();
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
  const save = createBasicHeroSave();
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

// 触手：狙う → 吸いつく → ひと吸い → 吸いきる。外れる・届かない
{
  const t = setup('tentacle');
  const g = t.e0;
  const ev = listen(t.c, 'tentacle');
  assert.match(fxLabRun(t.c, g, 'tentPulse'), /まだ吸いついていない/);
  fxLabRun(t.c, g, 'tent:web');
  assert.equal(ev.at(-1).phase, 'windup');
  assert.equal(ev.at(-1).target, 'web');
  assert.ok(fxLabStates(t.c).some((r) => r.id === 'fx:tentacle'), '触手が、状態の一覧に出る');
  fxLabRun(t.c, g, 'tentLatch');
  assert.deepEqual(ev.slice(-2).map((e) => e.phase), ['latch', 'pulse']);
  fxLabRun(t.c, g, 'tentPulse');
  assert.equal(ev.at(-1).phase, 'pulse');
  fxLabRun(t.c, g, 'tentPulse');
  assert.equal(ev.at(-1).phase, 'end', '3 回で吸いきる');
  assert.ok(t.c.tentacleWeb() > 0 && fxLabStates(t.c).some((r) => r.id === 'fx:tentWeb'), 'ウェブに入った分が、一覧に出る');
  fxLabRun(t.c, g, 'tent:level');
  fxLabRun(t.c, g, 'tentEnd:whiff');
  assert.equal(ev.at(-1).why, 'whiff');
  fxLabRun(t.c, g, 'tentLatch');
  assert.equal(ev.at(-2).target, 'level', '狙っていなければ、レベルのオーブに');
  fxLabRemove(t.c, 'fx:tentacle');
  assert.equal(ev.at(-1).why, 'escape');
  assert.equal(t.c.tentacleState, null);
}

// 必殺ゲージ吸い
{
  const t = setup('finSuck');
  const g = t.e0;
  const ev = listen(t.c, 'finSuck');
  t.run.finGauge = 0;
  fxLabRun(t.c, g, 'finLatch');
  assert.deepEqual(ev.map((e) => e.phase), ['latch', 'pulse'], 'ゲージが空でも、満たしてから吸いつく');
  fxLabRun(t.c, g, 'finPulse');
  assert.ok(fxLabStates(t.c).some((r) => r.id === 'fx:finSuck') || ev.at(-1).phase === 'end');
  if (t.c.finSuckState) fxLabRun(t.c, g, 'finEnd');
  assert.equal(ev.at(-1).phase, 'end');
}

// 先っぽカリカリ（もみもみを重ねてから）・指わっか・札
{
  const t = setup('scratch');
  const g = t.e0;
  const sc = listen(t.c, 'tipScratch');
  fxLabRun(t.c, g, 'knead:rub');
  runSkill(t.c, g, 'skill:gbScratch');
  assert.equal(sc.length, 1, 'カリカリが出る');
  assert.equal(sc[0].stacks, 1, 'もみもみの重なりが、引っかき跡に');
  const r = fxLabGirl(t.exp, 'fallenPaladin');
  const ring = listen(t.c, 'ringStroke');
  fxLabRun(t.c, r, 'ringMore');
  fxLabRun(t.c, r, 'ringMore');
  assert.equal(ring.at(-1).stacks, 2);
  fxLabRemove(t.c, 'fx:ring');
  assert.ok(ring.at(-1).end && !t.c.ring);
  const n = fxLabGirl(t.exp, 'sealNymph');
  const tag = listen(t.c, 'sealTag');
  runSkill(t.c, n, 'skill:snSeal');
  assert.ok(t.c.sealOn() && tag.some((e) => e.phase === 'on'), '札を貼る');
  fxLabRun(t.c, n, 'sealExt');
  assert.equal(tag.at(-1).phase, 'extend');
  fxLabRun(t.c, n, 'sealStrain');
  assert.equal(tag.at(-1).phase, 'strain');
  runSkill(t.c, n, 'skill:snPeel');
  assert.ok(tag.some((e) => e.phase === 'tear') && !t.c.seal, '札をはがす');
  runSkill(t.c, n, 'skill:snSeal');
  fxLabRun(t.c, n, 'sealAsh');
  assert.equal(tag.at(-1).phase, 'ash');
  runSkill(t.c, n, 'skill:snBell');
  assert.ok(t.c.bellTagOn());
  assert.equal(fxLabRun(t.c, n, 'bellRing'), 'ちりん♪');
  fxLabRemove(t.c, 'fx:bell');
  assert.ok(!t.c.bellTagOn());
}

// 蜜室：どの子でも開いて、床が変わる。閉じると、元の床に戻る
{
  const t = setup('domain');
  for (const id of ['gooGirl', 'thiefChan', 'queenSucc']) {
    const g = fxLabGirl(t.exp, id);
    const before = JSON.stringify([t.exp.map.tiles, t.exp.map.deco]);
    runSkill(t.c, g, 'domain:open');
    assert.ok(t.c.domainOf(g), `${id}：蜜室が開く`);
    assert.notEqual(JSON.stringify([t.exp.map.tiles, t.exp.map.deco]), before, `${id}：床が変わる`);
    fxLabRun(t.c, g, 'domain:close');
    assert.ok(!t.c.domainOf(g), `${id}：閉じる`);
    assert.equal(JSON.stringify([t.exp.map.tiles, t.exp.map.deco]), before, `${id}：元の床に戻る`);
  }
}

// 道具・魔法：分身は出てきても動かない・見せる子は分身にならない・分身を消せる
{
  assert.ok(fxLabKind('calm').girls.length >= 20 && fxLabKind('calm').girls.every((id) => fxLabKind('calm').actions(id).length), '分身・蜜室など：使う子が、ぜんぶ並ぶ');
  assert.equal(new Set(fxLabKind('calm').girls.flatMap((id) => fxLabKind('calm').actions(id).map((a) => a.id.slice(6)).filter((s) => indirectTypeOf(s)))).size, fxLabKind('calm').girls.flatMap((id) => fxLabSkillsOf(id)).filter((s, i, a) => INDIRECT[s] && indirectTypeOf(s) !== 'domain' && a.indexOf(s) === i).length, '蜜室のほかの、直接は攻めない技が、ぜんぶ並ぶ');
  const t = setup('calm');
  const girl = fxLabKind('calm').girls.find((id) => fxLabSkillsOf(id).some((sk) => indirectTypeOf(sk) === 'clone'));
  const g = fxLabGirl(t.exp, girl);
  const sk = fxLabSkillsOf(girl).find((x) => indirectTypeOf(x) === 'clone');
  runSkill(t.c, g, `skill:${sk}`);
  const clones = t.exp.units.filter((u) => u.kind === 'enemy' && u !== g);
  assert.ok(clones.length > 0, '分身が出る');
  const at = clones.map((u) => [u.tx, u.ty]);
  for (const u of clones) t.exp.actEnemy(u, false);
  assert.deepEqual(clones.map((u) => [u.tx, u.ty]), at, '分身も、動かない');
  assert.equal(fxLabGirl(t.exp, girl), g, '見せる子は、分身ではなく本体');
  fxLabRemove(t.c, 'fx:clones');
  assert.deepEqual(t.exp.units.filter((u) => u.kind === 'enemy'), [g], '分身を消せる（見せる子は残る）');
  const pm = fxLabGirl(t.exp, 'pandaMaid');
  runSkill(t.c, pm, 'skill:pmShrink');
  assert.ok(fxLabStates(t.c).some((r) => r.id === 'fx:shrink'), '小さくされたのが、一覧に出る');
  fxLabRemove(t.c, 'fx:shrink');
  assert.ok(!fxLabStates(t.c).some((r) => r.id === 'fx:shrink'));
}

// 搾り取り・ウェブを奪われる（回想の中でも見える）・吐息とキス
{
  const t = setup('squeeze');
  Object.defineProperty(t.save, 'sandboxBackup', { value: '{}', configurable: true, writable: true, enumerable: false });   // 回想の中
  fxLabBoost(t.save);
  const g = fxLabGirl(t.exp, 'tailMaw');
  const sq = listen(t.c, 'statSqueeze');
  for (const k of ['resist', 'big', 'atk', 'batch', 'tail', 'sink']) fxLabRun(t.c, g, `sq:${k}`);
  assert.deepEqual(sq.map((e) => e.kind), ['resist', 'resist', 'atk', 'batch', 'resist', 'resist']);
  assert.equal(sq[4].part, 'tail');
  assert.ok(sq[5].before <= 0 && sq[5].after < 0, '搾りきったあと：マイナスへ');
  const wl = listen(t.c, 'heroWebLoss');
  for (const m of ['absorb', 'taken', 'rewrite', 'spill']) fxLabRun(t.c, g, `wl:${m}`);
  assert.deepEqual(wl.map((e) => e.mode), ['absorb', 'taken', 'rewrite', 'spill'], '回想の中でも、ウェブを奪われる演出が出る');
  assert.equal(wl[0].by.speciesId, 'tailMaw');
  assert.equal(wl[3].by, null, 'こぼれるときは、相手がいない');
  const names = ['breathPuff', 'earKissMark', 'screenKissMark', 'bodyMark'];
  const got = Object.fromEntries(names.map((n) => [n, listen(t.c, n)]));
  for (const a of ['breath', 'ear:L', 'ear:R', 'screenKiss', 'bodyMark', 'sweat', 'charmEyes']) fxLabRun(t.c, g, a);
  assert.equal(got.breathPuff.length, 1);
  assert.deepEqual(got.earKissMark.map((e) => e.side), ['L', 'R']);
  assert.equal(got.screenKissMark.length, 1);
  assert.equal(got.bodyMark[0].attr, 'mouth');
  assert.ok(t.run.hero.mp <= t.run.hero.maxMp * 0.3 + 1, '汗：我慢が 3 割に');
  assert.ok(t.c.conditions.has('charmed'), 'ハートの瞳：動けない');
}

// 丸呑み：冒険者を連れてきて、吸収 → 丸呑み
{
  const t = setup('swallow');
  const g = t.e0;
  const fx = listen(t.c, 'fx');
  assert.equal(fxLabRun(t.c, g, 'advCall'), '冒険者が来た');
  const a = t.exp.units.find((u) => u.kind === 'adventurer' && u.fxLabAdv);
  assert.ok(a, '冒険者が、そばに');
  fxLabRun(t.c, g, 'advAbsorb');
  assert.ok(a.adv.absorb, '吸収が始まる');
  fxLabRun(t.c, g, 'advSwallow');
  assert.ok(fx.some((e) => e.type === 'swallow'), '丸呑みの演出');
  assert.ok(!t.exp.units.includes(a), '呑まれて、消える');
  assert.equal(fxLabRun(t.c, g, 'advCall'), '冒険者が来た', 'また連れてこられる');
}

// どの子の技でも：全員の全部の技が、エラーなく出る（拘束の技は拘束から、とける）
{
  let n = 0;
  for (const id of fxLabKind('skill').girls) {
    const t = setup('skill');
    const g = fxLabGirl(t.exp, id);
    for (const a of fxLabKind('skill').actions(id)) {
      const out = runSkill(t.c, g, a.id);
      assert.equal(typeof out, 'string', `${id} ${a.id}`);
      if (t.c.bound) fxLabRun(t.c, g, 'unbind');
      n += 1;
    }
    assert.ok(t.exp.units.includes(g) || g.hp <= 0, `${id}：見せる子は残る`);
  }
  assert.ok(n > 300, `技の数 ${n}`);
}

// 2026-12-18：サキュバス学園の子（続いている搾り取り）：ボタンで出る・状態の一覧に出る・× で消える
{
  const want = {
    hipSway: [['aca:swayOn', 'on'], ['aca:swayOnce', 'swing'], ['aca:swayFinal', 'swing'], ['aca:turn', 'swing'], ['aca:end:hipSway', 'off']],
    crest: [['aca:crest1', 'stroke'], ['aca:crestAll', 'done'], ['aca:crestHarvest', 'harvest'], ['aca:crestAir', 'air']],
    cleavage: [['aca:sink', 'on'], ['aca:deeper', 'deep'], ['aca:squeeze', 'squeeze'], ['aca:end:cleavage', 'off']],
    kissMark: [['aca:kiss:level', 'kiss'], ['aca:kiss:web', 'kiss'], ['aca:suck', 'suck'], ['aca:end:kissMark', 'off']],
    toePick: [['aca:pinch', 'pinch'], ['aca:pull', 'pull'], ['aca:pluck', 'pluck'], ['aca:snap', 'snap'], ['aca:toeWave', 'wave']],
    padlock: [['aca:lock', 'on'], ['aca:leak', 'leak'], ['aca:lockStrain', 'strain'], ['aca:unlock', 'open']],
    heartHands: [['aca:hands', 'on'], ['aca:poke', 'poke'], ['aca:handsSad', 'sad'], ['aca:end:heartHands', 'off'], ['aca:hands', 'on'], ['aca:handsCatch', 'catch']],
    hipDrop: [['aca:drop', 'drop'], ['aca:grind', 'grind'], ['aca:end:hipDrop', 'off'], ['aca:dropMiss', 'miss']],
    lickUp: [['aca:lick', 'lick'], ['aca:lickFast', 'stage'], ['aca:lickTilt', 'tilt'], ['aca:end:lickUp', 'off']],
    candy: [['aca:candyIn', 'in'], ['aca:candyRoll', 'roll'], ['aca:candyTease', 'tease'], ['aca:candyOut', 'off']],
    stocking: [['aca:wrap', 'wrap'], ['aca:twist', 'twist'], ['aca:wring', 'wring'], ['aca:twirl', 'twirl'], ['aca:end:stocking', 'off']],
    flick: [['aca:flickAim', 'aim'], ['aca:flick:level', 'flick'], ['aca:flick:web', 'flick'], ['aca:flickBig', 'flick'], ['aca:flickOpen', 'open'], ['aca:end:flick', 'off']],
    // 3 回目の 6 人（2026-12-19）
    fanService: [['aca:fan:heart', 'fan'], ['aca:fan:beckon', 'fan'], ['aca:fan:point', 'fan'], ['aca:fanOshi:up', 'oshi'], ['aca:fanOshi:down', 'cool'], ['aca:fanWink', 'wink'], ['aca:end:fanService', 'off']],
    bustPress: [['aca:pressOn', 'on'], ['aca:pressAdd', 'stage'], ['aca:pressTease', 'tease'], ['aca:end:bustPress', 'off']],
    pafu: [['aca:pafu:level', 'pafu'], ['aca:pafu:web', 'pafu'], ['aca:pafuFast', 'fast'], ['aca:pafuStop', 'stop'], ['aca:pafuPout', 'pout'], ['aca:end:pafu', 'off'], ['aca:pafu:level', 'pafu'], ['aca:pafuHarvest', 'harvest']],
    thighPinch: [['aca:thighOn', 'on'], ['aca:thighSqueeze', 'squeeze'], ['aca:thighTease', 'tease'], ['aca:end:thighPinch', 'off']],
    heartbeat: [['aca:beatOn', 'on'], ['aca:beatSync', 'synced'], ['aca:beatOnce', 'beat'], ['aca:beatDrift', 'drift'], ['aca:beatHide', 'hide'], ['aca:end:heartbeat', 'off']],
    stringPull: [['aca:stringOn', 'pinch'], ['aca:stringStretch', 'stretch'], ['aca:stringSlurp', 'slurp'], ['aca:stringThick', 'slurp'], ['aca:stringShh', 'shh'], ['aca:end:stringPull', 'off'], ['aca:stringOn', 'pinch'], ['aca:stringSnap', 'snap']],
    // 4 回目（2026-12-19）
    scale: [['aca:scaleOn', 'on'], ['aca:turn', 'weigh'], ['aca:scaleSeize:level', 'seize'], ['aca:scaleSeize:web', 'seize'], ['aca:scaleTight', 'tight'], ['aca:scaleTease', 'tease'], ['aca:scaleRage', 'rage'], ['aca:scaleSeize', 'seize'], ['aca:end:scale', 'off']],
    bosom: [['aca:bosomOn', 'on'], ['aca:turn', 'warm'], ['aca:bosomMelt', 'melt'], ['aca:bosomStop', 'stop'], ['aca:turn', 'keep'], ['aca:bosomClose', 'close'], ['aca:end:bosom', 'off'], ['aca:bosomOn', 'on'], ['aca:bosomHarvest', 'harvest']],
    thighClamp: [['aca:clampOn', 'on'], ['aca:clampSqueeze', 'squeeze'], ['aca:clampTight', 'tight'], ['aca:turn', 'squeeze'], ['aca:clampTease', 'tease'], ['aca:end:thighClamp', 'off'], ['aca:clampOn', 'on'], ['aca:clampHarvest', 'harvest']],
    lift: [['aca:liftOn', 'on'], ['aca:liftBounce', 'bounce'], ['aca:liftBounce:2', 'bounce'], ['aca:liftBounce:3', 'bounce'], ['aca:turn', 'bounce'], ['aca:liftTease', 'tease'], ['aca:end:lift', 'off']]
  };
  for (const [kind, steps] of Object.entries(want)) {
    const t = setup(kind);
    fxLabBoost(t.save);
    const g = t.e0;
    const ev = [];
    t.c.on('aca', (e) => { if (e.key === kind) ev.push(e.phase); });
    for (const [id, phase] of steps) {
      const n0 = ev.length;
      const out = fxLabRun(t.c, g, id);
      assert.equal(typeof out, 'string', `${kind} ${id}`);
      assert.ok(ev.slice(n0).includes(phase), `${kind} ${id} → ${phase}（${ev.slice(n0).join(',') || 'なし'}：${out}）`);
    }
    assert.deepEqual(fxLabKind(kind).actions(g.speciesId).map((a) => a.id).filter((id) => !steps.some(([s]) => s === id) && !['aca:turn', 'aca:end:crest', 'aca:keyDrop'].includes(id)), [], `${kind}：ボタンは、ぜんぶ確かめた`);
  }
  // 状態の一覧に出て、× で消える
  const t = setup('padlock');
  fxLabRun(t.c, t.e0, 'aca:lock');
  const row = fxLabStates(t.c).find((r) => r.id === 'fx:aca:padlock');
  assert.ok(row && row.label.includes('南京錠'), '状態の一覧に、錠の行');
  assert.equal(fxLabRemove(t.c, 'fx:aca:padlock'), '消した');
  assert.equal(t.c.padlockOn(), false);
  fxLabRun(t.c, t.e0, 'aca:lock');
  assert.equal(fxLabRun(t.c, t.e0, 'aca:keyDrop'), '鍵が落ちて、錠が外れた');
  // まとめて消す：続いている搾り取りも
  fxLabRun(t.c, t.e0, 'aca:lock');
  fxLabClearAll(t.c);
  assert.equal(t.c.acaList().length, 0, 'ぜんぶ消す：学園の子の状態も');
}

// 2026-12-19：水泳部のボタンは、金的・もみほぐしの中（ほぐれのハート・ほぐし蹴り）
{
  for (const kind of ['kick', 'knead']) {
    assert.ok(fxLabKind(kind).girls.includes('kneadKickSwimmer'), `${kind}：水泳部を選べる`);
    const ids = fxLabKind(kind).actions('kneadKickSwimmer').map((a) => a.id);
    assert.ok(ids.includes('aca:loosenAdd'), `${kind}：水泳部には「ほぐれ +1」`);
    assert.ok(!fxLabKind(kind).actions(fxLabKind(kind).girls.find((id) => id !== 'kneadKickSwimmer')).some((a) => a.id.startsWith('aca:')), `${kind}：ほかの子には、出ない`);
    const t = setup(kind);
    const g = fxLabGirl(t.exp, 'kneadKickSwimmer');
    const ev = [];
    t.c.on('aca', (e) => { if (e.key === 'loosen') ev.push(e.phase); });
    for (const id of ids) assert.equal(typeof runSkill(t.c, g, id), 'string', `${kind} ${id}（水泳部）`);
    assert.ok(ev.includes('add'), `${kind}：ハートが灯る`);
    fxLabClearAll(t.c);
  }
  // もむ → ハート → 蹴る → はじける
  const t = setup('knead');
  const g = fxLabGirl(t.exp, 'kneadKickSwimmer');
  const ev = [];
  t.c.on('aca', (e) => { if (e.key === 'loosen') ev.push(e.phase); });
  fxLabRun(t.c, g, 'knead:rub');
  assert.equal(t.c.aca('loosen')?.hearts, 1, 'もむと、ハートが 1 つ');
  assert.ok(fxLabStates(t.c).some((r) => r.id === 'fx:aca:loosen'), '状態の一覧に、ほぐれの行');
  fxLabRun(t.c, g, 'aca:loosenAdd');
  assert.equal(t.c.aca('loosen')?.hearts, 2);
  fxLabRun(t.c, g, 'aca:swimKick');
  assert.equal(t.c.aca('loosen'), null, '蹴ると、ハートは、はじける');
  assert.ok(ev.includes('burst'));
  fxLabClearAll(t.c);
}

// ぜんぶの種類の ぜんぶのボタンが、最初の子でエラーなく動く
for (const K of FX_LAB_KINDS) {
  const t = setup(K.id);
  for (const a of K.actions(t.e0.speciesId)) assert.equal(typeof runSkill(t.c, t.e0, a.id), 'string', `${K.id} ${a.id}`);
  fxLabClearAll(t.c);
}

console.log('test-fx-lab: ok');
