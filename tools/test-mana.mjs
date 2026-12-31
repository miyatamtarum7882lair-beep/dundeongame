// File: tools/test-mana.mjs
// 使用・回復と敵の技を、実際のターン・当たり・床の拾得から確かめる。保存領域はテスト内だけ。
import assert from 'node:assert/strict';
import { plainFloor } from './testFixtures.mjs';
import { B } from '../src/data/balance.js';
import { createDefaultSave, newRunHero } from '../src/data/saveSchema.js';
import { importSaveText } from '../src/core/storage.js';
import { readKeep, writeKeepText } from '../src/core/runKeep.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE } from '../src/dungeon/tiles.js';
import { ENEMIES } from '../src/data/enemies.js';
import { MANA_SKILLS, manaSkillNote } from '../src/data/manaSkills.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { SKILL_STAGES } from '../src/data/skillStages.js';
import { isIndirect } from '../src/data/indirectSkills.js';
import { skillParams, skillLevelDiff } from '../src/data/runSkills.js';
import { manaCostMul } from '../src/battle/heroBonus.js';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
performance.now = () => 1000;

function setup(species = 'kissDevil') {
  const save = createDefaultSave(), run = save.currentRun;
  run.hero = newRunHero(save.persistent, B.battle.levelUp, 300);
  run.runSkills = { barrier: 1, heal: 1 };
  run.skillSlots = ['barrier', 'heal'];
  save.persistent.baseUpgrades.deepBreath = 1;
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  plainFloor(exp);
  exp.arena = null;
  const m = exp.map, x = Math.floor(m.w / 2), y = Math.floor(m.h / 2);
  for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) {
    const n = (y + j) * m.w + x + i;
    m.tiles[n] = TILE.FLOOR;
    m.deco[n] = 0;
    if (m.height) m.height[n] = 0;
  }
  Object.assign(m, { columns: null, posts: null, columnLinks: null, stairMeta: null, arches: null, bridges: null, skyBridges: null });
  m.isVisible = () => true;
  exp.traps = [];
  exp.units = [exp.hero];
  exp.hero.moveTo(x, y);
  exp.hero.beginTurn();
  const e = exp.spawnEnemy(species, x + 1, y, 30);
  e.appearFx = null;
  exp.refresh();
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  return { save, run, h: c.hs, c, exp, e };
}

{
  const { h, c, e, run } = setup();
  assert.equal(h.mana, B.mana.max);
  assert.equal(h.maxMana, B.mana.max);
  assert.equal(c.heroSkill('heal'), '我慢は満タン');
  assert.equal(h.mana, h.maxMana, '不発で払わない');
  assert.equal(c.heroSkill('barrier'), null);
  assert.equal(c.heroSkill('barrier'), null, '続けて使える');
  assert.equal(h.mana, 4);
  assert.equal(c.heroSkill('heal'), '魔力が足りない（あと 20）');
  assert.equal(h.mana, 4);
  c.endTurn();
  assert.equal(h.mana, 6, '隣に敵がいても 2 戻る');
  c.restoreMana(h.maxMana);
  assert.equal(h.mana, h.maxMana);
  c.later = () => {};
  c.escOne(e, { kind: 'copy' });
  assert.match(c.skillBlocked('barrier'), /写し取られ/);
  for (let i = 0; i < B.escalation.copy.turns; i++) c.magicTick();
  assert.equal(c.skillBlocked('barrier'), null);
  assert.deepEqual(run.skillCopied, {});
}

{
  const { c, save, run, h } = setup();
  for (const [id, cost] of Object.entries({ backstep: 16, lunge: 16, whirl: 28, barrier: 48, thunder: 60, deepBreath: 24 })) {
    assert.equal(c.skillMana(id), cost, id);
  }
  run.runSkills.quickMind = 2;
  run.relics = [{ id: 'sandGlass' }];
  run.runSkills.heal = 2;
  const mul = manaCostMul(save, B);
  assert.equal(c.skillMana('heal'), Math.round(24 * 0.85 * 0.8 * 0.7));
  assert.equal(c.skillMana('deepBreath'), Math.round(24 * 0.8 * 0.7));
  const diff = skillLevelDiff(B, 'heal', 1, 2, mul);
  assert.equal(diff.find((d) => d.label === '消費魔力').after, String(c.skillMana('heal')));
  // 最大割引でも、6 ターン分の回復を含めた予算から、閃光は 2 回まで。封印との交互使用もできない。最大魔力がいくつでも同じ（器の強化・初期能力で増えるので）
  for (const max of [B.mana.max, 280, 500]) {
    const budget = max + B.mana.perTurn * 6;
    const flash = skillParams(B, 'flash', 3, mul, max);
    assert.ok(Math.floor(budget / flash.mana) * flash.stun <= 6, `閃光（最大魔力 ${max}）`);
    for (const id of ['seal', 'stealth']) {
      const cost = skillParams(B, id, 3, mul, max).mana;
      assert.ok(cost * 2 > budget && cost + flash.mana > budget, `${id}（最大魔力 ${max}）`);
    }
  }
  h.maxMana = 280;
  run.runSkills.flash = 1;
  assert.equal(c.skillMana('flash'), Math.round(280 * 0.54 * 0.8 * 0.7) < Math.round(280 * 0.38) ? Math.round(280 * 0.38) : Math.round(280 * 0.54 * 0.8 * 0.7), '画面に出る数も、いまの最大魔力から');
  h.maxMana = B.mana.max;
  run.heroStatus.statuses = [{ id: 'relicSealed' }];
  assert.equal(c.skillMana('heal'), Math.round(24 * 0.85 * 0.8));
}

// 直接当たる技だけ。1 人につき 1 技。8 ステージに分散している（2026-12-31：淫魔城に残る子は、城の主だけ。ほかの子は、ウェブが育つと城にも来る）。
{
  const byStage = new Map(), seen = new Set();
  const { c, h } = setup();
  for (const [id, rate] of Object.entries(MANA_SKILLS)) {
    const owners = ENEMIES.filter((e) => e.skills.includes(id) || e.normalSkill === id);
    assert.equal(owners.length, 1, id);
    const owner = owners[0];
    assert.ok(!seen.has(owner.id), id);
    seen.add(owner.id);
    byStage.set(owner.stage, (byStage.get(owner.stage) ?? 0) + 1);
    assert.ok(!isIndirect(id) && SKILL_STAGES[id].hits.count > 0, id);
    assert.ok(rate >= 0.1 && rate <= 0.25);
    assert.ok(manaSkillNote(id).includes(Math.round(rate * 100) + '%'));
    h.mana = h.maxMana = 200;
    assert.equal(c.drainMana(id), Math.round(rate * h.maxMana));
  }
  assert.equal(byStage.size, 8);
  assert.ok(seen.size >= 20 && seen.size <= 30);
  for (const [stage, n] of byStage) assert.ok(stage === 5 ? n === 1 : n >= 2 && n <= 4, `ステージ ${stage}：魔力を奪う技 ${n}`);
  h.mana = 3;
  const before = { ...h, mana: 0 };
  assert.equal(c.drainMana('kissVacuum'), 3);
  assert.equal(c.drainMana('kissVacuum'), 0);
  assert.deepEqual(h, before, '我慢や経験値からは取らない');
}
{
  const { c, h, e } = setup();
  const pops = [];
  c.on('fx', (fx) => { if (fx.type === 'callout' && fx.text.startsWith('魔力 -')) pops.push(fx.text); });
  c.onStageHit({ payload: { e, skillId: 'kissVacuum', def: SKILL_DEFS.kissVacuum, blocked: true }, stage: SKILL_STAGES.kissVacuum }, 0);
  assert.equal(h.mana, h.maxMana, '防いだ場合');
  c.evadeChance = () => 0;
  c.useSkill(e, 'kissVacuum', {});
  for (let i = 0; i < 300 && c.director.busy(); i++) c.director.update(0.1);
  assert.equal(h.mana, h.maxMana - 15);
  assert.deepEqual(pops, ['魔力 -15'], '連続攻撃でも一度だけ表示');
}

{
  const { c, h, e, exp } = setup();
  c.spillFrom(e, 1);
  assert.equal(h.mana, h.maxMana, 'ふつうのまき散らしでは減らない');
  c.startBound(e, 'kissHug', true, { answer: 'accept', drainMul: 1 });
  assert.ok(c.bound);
  h.mana = B.deepBreath.mana - 1;
  assert.match(c.heroBreath(), /魔力が足りない/);
  assert.ok(!c.bound.breathUsed);
  c.restoreMana(h.maxMana);
  assert.equal(c.heroBreath(), null);
  c.magicTick();
  assert.equal(h.mana, h.maxMana - B.deepBreath.mana, '拘束中は回復しない');
  const before = h.mana;
  c.spillFrom(e, 1, { quiet: true });
  const s = c.spills().find((v) => v.kind === 'mana');
  assert.ok(s && s.amt >= 8 && s.amt <= 15);
  assert.equal(before - h.mana, s.amt);
  assert.ok(c.spillHeroStep(s.x, s.y));
  assert.equal(h.mana, before);
  c.spillPick(exp.hero, s, { hero: true });
  assert.equal(h.mana, before, '二重に拾えない');
}
{
  const { c, h, e } = setup('witchSuccubus');
  c.spillSkillDone(e, { skillId: 'wchBig', spillSerial0: 0 });
  const mana = c.spills().filter((s) => s.kind === 'mana');
  assert.equal(mana.length, 1);
  const left = h.mana;
  assert.equal(left, h.maxMana - mana[0].amt);
  const before = { ...e };
  c.spillPick(e, mana[0]);
  assert.ok(!c.spills().includes(mana[0]));
  assert.deepEqual({ ...e }, before);
  assert.equal(h.mana, left);
  c.spillTiles = () => [];
  assert.equal(c.spillMana(), null);
  assert.equal(h.mana, left, '置けないときは減らない');
}

{
  const old = createDefaultSave();
  old.version = 17;
  old.currentRun.seed = 42;
  old.currentRun.entryHero = { level: 1, exp: 0 };
  old.currentRun.hero.mp = 17;
  old.currentRun.skillCd = { heal: 10 };
  delete old.currentRun.hero.mana;
  delete old.currentRun.hero.maxMana;
  const save = importSaveText(JSON.stringify(old));
  writeKeepText(JSON.stringify({ ...old, floor: 2 }));
  for (const s of [save, readKeep(save).data]) {
    assert.equal(s.currentRun.hero.mana, s.currentRun.hero.maxMana);
    assert.equal(s.currentRun.hero.maxMana, B.mana.max + s.currentRun.hero.upMana);
    assert.equal(s.currentRun.hero.mp, 17);
    assert.ok(!('skillCd' in s.currentRun));
  }
  save.currentRun.hero.mana = 0;
  assert.equal(importSaveText(JSON.stringify(save)).currentRun.hero.mana, 0);
}
console.log('魔力の消費・回復・吸収・拾得・引き継ぎ OK');
