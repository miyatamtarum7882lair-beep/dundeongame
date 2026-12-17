// File: tools/test-skill-own.mjs
// 2026-12-17：技そのものの演出（data/strikeFx.js の SKILL_OWN・battle/combatSkillOwn.js）。
//   注射・分身・札・鎖の技は、チャームポイントの絵を出さず、その演出が技そのもの。しくみは演出の山で起こし、終わってから二度は起こさない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SKILL_OWN, OWN_TIMING, ownFxOf } from '../src/data/strikeFx.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { ONOMA_BY_MOTION } from '../src/data/onomatopoeia.js';
import { SE_TABLE } from '../src/data/seTable.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  save.currentRun.floor = 2;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(2);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  const ev = { strikes: [], syringe: [], fx: [], se: [] };
  exp.combat.on('charmStrike', (o) => ev.strikes.push(o));
  exp.combat.on('syringe', (o) => ev.syringe.push(o));
  exp.combat.on('fx', (f) => ev.fx.push(f));
  exp.combat.on('se', (o) => ev.se.push(o.id));
  return { exp, c: exp.combat, hero: exp.hero, ev };
}
const play = (t) => { for (let i = 0; i < 400 && t.c.director.busy(); i++) t.c.director.update(0.05); };
/** 当たる技にする（よけ・フラッシュバックの抽選を外す） */
function use(t, e, id) {
  const rnd = Math.random;
  Math.random = () => 0.99;
  try { t.c.useSkill(e, id, {}); } finally { Math.random = rnd; }
  play(t);
}

// ---- 表：どの型にも、拍・オノマトペがある。技は、ちゃんとある技 ----
for (const [id, own] of Object.entries(SKILL_OWN)) {
  assert.ok(SKILL_DEFS[id], `${id} は技の一覧にある`);
  assert.equal(SKILL_DEFS[id].category, 'special', `${id} は必殺技`);
  const O = OWN_TIMING[own];
  assert.ok(O && O.at.length >= 1 && O.lead >= (O.cast ?? 0) - 0.3, `${own} の拍`);
  assert.ok(ONOMA_BY_MOTION[own]?.length, `${own} のオノマトペ`);
  assert.equal(ownFxOf(id), own);
}
for (const id of ['cloneSplit', 'chainTug', 'whipLash']) assert.ok(SE_TABLE[id], `新しい SE ${id}`);

// ---- 注射：チャームポイントの絵は出さず、注射が技そのもの。おくすりは 1 回だけ ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('nurseImp', t.hero.tx + 1, t.hero.ty, 30);
  e.noticed = true;
  const plan = t.c.strikePlan('niShot', false, e);
  assert.equal(plan.own, 'inject');
  assert.deepEqual(plan.at, OWN_TIMING.inject.at, '拍は、押し子に合わせる');
  use(t, e, 'niShot');
  assert.equal(t.ev.strikes.length, 0, 'チャームポイントの絵は出さない');
  const shots = t.ev.syringe.filter((s) => s.target === 'web' && s.add > 0);
  assert.equal(shots.length, 1, '注射は 1 回');
  assert.equal(t.c.eastDose(), 1, 'おくすりは 1 つ（終わってから、もう一度は打たない）');
}
// ---- ふつうの手の技：チャームポイントの絵は出る（手は、やわらかくしないだけ） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('nurseImp', t.hero.tx + 1, t.hero.ty, 30);
  e.noticed = true;
  use(t, e, 'niAlt');
  assert.equal(t.ev.strikes.length, 1, 'ふつうの技は、チャームポイントの絵');
  assert.ok(!SKILL_OWN.niAlt);
}
// ---- 分身の術：本体がぶれて、分身が本体から分かれ出る ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('yuFox', t.hero.tx + 2, t.hero.ty, 30);
  t.exp.turnCount += 3;   // 階の始まりの子には、登場の演出を出さない
  e.noticed = true;
  const before = t.exp.units.length;
  use(t, e, 'yfClone');
  await Promise.resolve();
  assert.equal(t.ev.strikes.length, 0, 'チャームポイントの絵は出さない');
  const clones = t.exp.units.filter((u) => u.foxCloneOf === e.id);
  assert.ok(clones.length >= 1 && t.exp.units.length > before, '分身が出た');
  assert.ok(t.ev.se.includes('cloneSplit'), '分身の音');
  for (const cl of clones) {
    assert.equal(cl.appearFx?.kind, 'split', '分身は、本体から分かれ出る');
    assert.deepEqual(cl.appearFx.from, { x: e.tx, y: e.ty });
  }
}
// ---- 鎖：その子の手から、主人公へ鎖。拍ごとに、ちゃりっ ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('nurseImp', t.hero.tx + 2, t.hero.ty, 30);
  e.noticed = true;
  const strike = { own: 'tether', at: OWN_TIMING.tether.at, cast: 0 };
  t.c.ownSkillCast(e, { skillId: 'geChain' }, strike, 0.5);
  const tether = t.ev.fx.find((f) => f.type === 'tether');
  assert.ok(tether && tether.style === 'chain' && tether.beats.length === 3, '鎖が、拍の数だけ引く');
  assert.ok(t.ev.se.filter((id) => id === 'chainTug').length >= 3, '引くたびに、鎖の音');
  t.ev.fx.length = 0;
  t.c.ownSkillCast(e, { skillId: 'qsWhip' }, { own: 'whip', at: OWN_TIMING.whip.at, cast: 0 }, 0.5);
  assert.equal(t.ev.fx.find((f) => f.type === 'tether')?.style, 'whip', '鞭');
}
console.log('skill-own: ok');
