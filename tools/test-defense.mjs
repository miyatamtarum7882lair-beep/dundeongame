// File: tools/test-defense.mjs
// 防御力（2026-12-29。docs/defense.md・battle/defense.js・battle/combatDefense.js）
//   ・レベルでは変わらない・はじめの値（旅の服）で、削られる我慢はちょうど ×1・100 で 0 のときの半分
//   ・効くのは、削られる我慢だけ：吸われる経験値・限界の絶頂ゲージ・絶頂の最中には、効かない
//   ・触れない技・最上位技には、半分だけ。女の子のウェブの「すり抜ける」も足す（上限まで）
//   ・守りくずれ：重なる・戻る・拘束中は進まない・不動の心で防ぐ・消える道具
//   ・防具（傷むほど下がる）・レリック・武器・鍛錬・状態異常・身構え・堕ち度・勇者のウェブの守りの道
//   ・敵の選び方：守りが固いと、守りくずし・触れない技を選びやすい
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { defenseMul, defenseOf, defenseParts, defBreakOf } from '../src/battle/defense.js';
import { isSoftSkill, DEF_BREAK_SKILLS, defenseSkillLines } from '../src/data/defenseSkills.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { ARMORS, makeArmor, makeWeaponItem, WEAPON_ITEMS } from '../src/data/equipment.js';
import { RELICS } from '../src/data/relics.js';
import { STATUSES } from '../src/data/conditioning.js';
import { ENEMIES } from '../src/data/enemies.js';
import { HERO_WEB, HERO_CATS } from '../src/data/heroWeb.js';
import { BASE_UPGRADES } from '../src/data/shopCatalog.js';
import { heroNodeDef, heroLapGain, heroLapDesc, HERO_SEED, buyHeroNode, heroNodeOwned } from '../src/battle/heroWeb.js';
import { ownedHeroNodes } from '../src/battle/spill/common.js';
import { layoutFor } from '../src/data/webLayout.js';
import { minorNodesOf } from '../src/data/girlWebAuto.js';
import { rimNodes } from '../src/data/girlWebRim.js';
import { applyTrain, setTrainLv, trainLv, trainDefense } from '../src/battle/heroTrain.js';

const D = B.defense;
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}（${a} / ${b}）`);
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

function setup({ up = {}, level = 300, stage = 'mansion' } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = stage;
  save.currentRun.floor = 2;
  Object.assign(save.currentRun.hero, { level, hpLevel: level, mp: 10000, maxMp: 10000 });
  save.persistent.baseUpgrades = { ...save.persistent.baseUpgrades, ...up };
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(2);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  exp.refresh();
  Object.assign(save.currentRun.hero, { mp: 10000, maxMp: 10000 });
  return { save, exp, c: exp.combat, run: save.currentRun, p: save.persistent };
}

// ---- 計算 ----
near(defenseMul(D.base, 0, B), 1, '旅の服だけなら ×1');
near(defenseMul(D.base, D.softPierce, B), 1, '触れない技でも、旅の服だけなら ×1');
near(defenseMul(100, 0, B) / defenseMul(0, 0, B), 0.5, '防御力 100 で、0 のときの半分');
assert.ok(defenseMul(-40, 0, B) > defenseMul(0, 0, B), '0 より下がると、多く削られる');
assert.ok(defenseMul(120, D.softPierce, B) > defenseMul(120, 0, B), '触れない技には、効きにくい');
for (let d = D.min; d < D.max; d += 5) assert.ok(defenseMul(d + 5, 0, B) < defenseMul(d, 0, B), `${d}：上がるほど、いつも減る`);

// ---- レベルでは変わらない ----
for (const lv of [1, 300, 5000, 9999]) assert.equal(setup({ level: lv }).c.heroDefense(), D.base, `Lv${lv} でも同じ`);

// ---- 効くのは、我慢だけ ----
{
  const s = setup();
  s.c.heroDefense = () => 220;
  assert.ok(s.c.defMul({}) < 0.4, `固い守り ×${s.c.defMul({}).toFixed(2)}`);
  s.run.limit = { turns: 1 };
  assert.equal(s.c.defMul({}), 1, '限界の絶頂ゲージには、効かない');
  s.run.limit = null;
  s.c.climax.isClimax = () => true;
  assert.equal(s.c.defMul({}), 1, '絶頂の最中には、効かない');
}
// 経験値：同じ技・同じくじで、防御力だけ変えても、吸われる量は同じ。我慢は減り方が変わる
{
  const hit = (def, rare = null) => {
    const s = setup({ level: 3000 });
    if (rare) { s.p.rareSkills = { [rare]: true }; s.p.rareEquip = rare; }
    s.c.heroDefense = () => def;
    return withRandom(0.42, () => s.c.drainHeroExp(2)).lost;
  };
  assert.ok(hit(0) > 0, '経験値は吸われる');
  assert.equal(hit(0), hit(300), '吸われる経験値・レベルは、防御力で変わらない');
  assert.ok(Math.abs(hit(0, 'rareReason') / hit(0) - B.rareSkills.reasonMul) < 0.02, `鋼の理性：経験値の分は、これまでどおり（${hit(0, 'rareReason')} / ${hit(0)}）`);
}

// ---- 触れない技・最上位技・女の子のウェブ ----
{
  const s = setup();
  const soft = Object.keys(SKILL_DEFS).filter(isSoftSkill);
  assert.ok(soft.length > 60, `触れない技 ${soft.length}`);
  assert.ok(soft.every((id) => SKILL_DEFS[id].category !== 'bind'), '拘束は、触れる技');
  assert.equal(s.c.defPierceOf({ skillId: soft[0] }), D.softPierce);
  const ult = Object.keys(SKILL_DEFS).find((id) => SKILL_DEFS[id].ultimate);
  assert.ok(s.c.defPierceOf({ skillId: ult }) >= D.ultimatePierce, '最上位技');
  for (const id of Object.keys(DEF_BREAK_SKILLS)) { assert.ok(SKILL_DEFS[id], `${id}：技がある`); assert.ok(defenseSkillLines(id, B).some((t) => t.includes('守りくずれ')), `${id}：説明`); }
  for (const e of ENEMIES) {
    const m = minorNodesOf(e.id);
    const R = rimNodes(e.id);
    const all = [...Object.values(m).flat(), ...Object.values(R).flatMap((z) => [...z.edges, ...z.rims])];
    assert.ok(all.some((n) => n.effects.some((x) => x.kind === 'defBreak') && n.desc.includes('守りくずれ')), `${e.id}：ウェブに守りくずし`);
    assert.ok(all.some((n) => n.effects.some((x) => x.kind === 'defPierce') && n.desc.includes('防御力')), `${e.id}：ウェブに、すり抜ける`);
  }
  // 伸びきったウェブでも、無視できるのは上限まで
  s.p.skillTrees = { kissDevil: { pts: { charm: 5000, cruel: 5000, tease: 5000 }, complete: true } };
  const e = s.exp.spawnEnemy('kissDevil', s.exp.hero.tx + 1, s.exp.hero.ty, 300);
  const pw = s.c.defPierceOf({ e });
  assert.ok(pw >= 0.15 && pw <= D.pierceMax, `ウェブの分 ${pw}`);
}

// ---- 守りくずれ ----
{
  const s = setup();
  const e = s.exp.spawnEnemy('maidImp', s.exp.hero.tx + 1, s.exp.hero.ty, 300) ?? s.exp.spawnEnemy('kissDevil', s.exp.hero.tx + 1, s.exp.hero.ty, 300);
  const always = Object.keys(DEF_BREAK_SKILLS).find((id) => DEF_BREAK_SKILLS[id] === 1);
  for (let i = 1; i <= D.break.max + 2; i++) s.c.defBreakBySkill(e, always);
  assert.equal(defBreakOf(s.save).n, D.break.max, '重なるのは、上限まで');
  assert.equal(s.c.heroDefense(), D.base - D.break.per * D.break.max);
  assert.ok(s.c.conditions.entries().some((r) => r.id === 'defBreak' && r.desc[0].includes('防御力')), '状態の欄に出る');
  for (let i = 0; i < D.break.turns; i++) s.c.defBreakTick();
  assert.equal(defBreakOf(s.save).n, D.break.max - 1, `${D.break.turns} ターンで、1 つ戻る`);
  s.c.conditions.clearStatuses();
  assert.equal(defBreakOf(s.save), null, '浄めの雫などで、消える');
  s.c.conditions.blockStatus = () => true;
  assert.equal(s.c.addDefBreak(1, e), 0, '不動の心で、かからない');
  s.c.conditions.blockStatus = null;
  s.run.limit = { turns: 1 };
  assert.equal(s.c.addDefBreak(1, e), 0, '限界のあいだは、かからない（もう、守りは関係ない）');
}

// ---- 身につけるもの・状態異常・身構え・堕ち度・鍛錬 ----
{
  const s = setup();
  s.p.equipment.armor = makeArmor('knightArmor');
  const full = s.c.heroDefense();
  assert.equal(full, D.base + ARMORS.knightArmor.def, '防具');
  s.p.equipment.armor.dur = 1;
  assert.ok(s.c.heroDefense() < full && s.c.heroDefense() > D.base, '傷むほど、守りが薄くなる');
  s.p.equipment.armor = null;
  for (const [id, a] of Object.entries(ARMORS)) assert.ok(Number.isFinite(a.def), `${id}：防御力が決まっている`);
  assert.ok(Object.values(RELICS).some((r) => r.eff?.def > 0) && Object.values(RELICS).some((r) => r.eff?.def < 0), 'レリックにも、上がるもの・下がるもの');
  assert.ok(Object.values(RELICS).every((r) => r.eff?.drainMul == null), 'レリックに、前の「吸われる量」の倍率は残っていない');
  const w = Object.keys(WEAPON_ITEMS).find((id) => WEAPON_ITEMS[id].eff?.def > 0);
  s.run.hero.weaponItem = makeWeaponItem(w);
  s.run.hero.weapon = WEAPON_ITEMS[w].type;
  assert.equal(s.c.heroDefense(), D.base + WEAPON_ITEMS[w].eff.def, '武器');
  s.run.hero.weaponItem = null;
  s.c.guarding = true;
  assert.equal(s.c.heroDefense(), D.base + D.guard, '身構え');
  s.c.guarding = false;
  s.p.runFall = 3;
  assert.equal(s.c.heroDefense(), D.base + 3 * D.fallPer, '堕ち度');
  s.p.runFall = 0;
  const st = Object.keys(STATUSES).find((id) => STATUSES[id].def < 0);
  s.c.conditions.addStatus(st, 3);
  assert.equal(s.c.heroDefense(), D.base + STATUSES[st].def, `状態異常「${STATUSES[st].name}」`);
  s.c.conditions.clearStatuses();
  setTrainLv(s.p, 'def', 10);
  assert.equal(trainDefense(s.p, B), 10 * B.heroTrain.def.per);
  assert.equal(s.c.heroDefense(), D.base + 10 * B.heroTrain.def.per, '鍛錬');
  const e = s.exp.spawnEnemy('kissDevil', s.exp.hero.tx + 1, s.exp.hero.ty, 300);
  assert.ok(s.c.harvestTake(e, 'def', null, 2, { quiet: true }) > 0 && trainLv(s.p, 'def') === 8, '鍛えた防御力は、搾り取られる');
  applyTrain(s.p, B, { def: 3 }, { force: true });
  assert.equal(trainLv(s.p, 'def'), 11);
}

// ---- 勇者のウェブの守りの道 ----
{
  const L = layoutFor(HERO_SEED);
  for (const z of ['charm', 'cruel', 'tease']) {
    assert.equal(HERO_WEB[z].guard.length, 7);
    HERO_WEB[z].guard.forEach((n, i) => {
      const id = `${z}G${i}`;
      assert.equal(L.byId[id]?.kind, 'guard', `${id}：ウェブにある`);
      assert.equal(heroNodeDef(id), n);
      assert.equal(n.cat, 'def');
      for (const [up, lv] of Object.entries(n.ups)) assert.ok(BASE_UPGRADES[up] && lv <= BASE_UPGRADES[up].max, `${id}：${up} ${lv}`);
      assert.ok(heroLapDesc(id).length > 0, `${id}：周の説明`);
    });
    assert.ok(L.edges.some(([a, b]) => a === `${z}M1` && b === `${z}G0`), '大きなノード 2 から、守りの道へ');
  }
  assert.ok(HERO_CATS.def);
  // どのノードも、根もとからたどって開ける
  const p = createDefaultSave().persistent;
  p.rp = 1e8;
  for (let g = 0; g < 400; g++) if (!L.nodes.some((n) => n.id !== 'c' && buyHeroNode(p, n.id).ok)) break;
  for (const z of ['charm', 'cruel', 'tease']) for (let i = 0; i < 7; i++) assert.ok(heroNodeOwned(p, `${z}G${i}`), `${z}G${i} を開けた`);
  assert.ok(ownedHeroNodes(p).includes('cruelG0'), '守りの道も、吸われる候補に入る');
  assert.ok(heroLapGain('cruelG0').defUp > 0, '周回で伸びる');

  const V = B.baseUpgradeValues;
  const a = setup({ up: { defUp: 10, defLast: 1, defGuard: 8 } });
  assert.equal(a.c.heroDefense(), D.base + 10 * V.defUp, '守りの心得');
  a.run.hero.mp = a.run.hero.maxMp * (D.lastAt - 0.01);
  assert.equal(a.c.heroDefense(), D.base + 10 * V.defUp + V.defLast, '土壇場の守り');
  a.run.hero.mp = a.run.hero.maxMp;
  a.c.guarding = true;
  assert.equal(a.c.heroDefense(), D.base + 10 * V.defUp + D.guard + 8 * V.defGuard, '身構えの型');
  const b = setup({ up: { defGear: 8, defMend: 2, defFit: 1, defSteady: 2, defFirm: 2, defWin: 3 } });
  b.p.equipment.armor = makeArmor('ironPlate');
  b.p.equipment.armor.dur = 1;
  assert.equal(b.c.heroDefense(), D.base + Math.round(ARMORS.ironPlate.def * (1 + 8 * V.defGear)), '防具の手入れ・仕立て直し：傷んでも下がらない');
  b.p.equipment.armor = null;
  const st = Object.keys(STATUSES).find((id) => STATUSES[id].def < 0);
  b.c.conditions.addStatus(st, 3);
  assert.equal(b.c.heroDefense(), D.base + Math.round(STATUSES[st].def * (1 - 2 * V.defSteady)), '動じない心');
  b.c.conditions.clearStatuses();
  assert.equal(b.c.defBreakTurns(), D.break.turns - 2, '立てなおし');
  b.c.winGuard();
  assert.equal(b.c.heroDefense(), D.base + 3 * V.defWin, '勝ちの勢い');
}

// ---- 敵の選び方 ----
{
  const s = setup();
  const soft = Object.keys(SKILL_DEFS).find((id) => isSoftSkill(id) && !(DEF_BREAK_SKILLS[id] > 0));
  const hard = Object.keys(SKILL_DEFS).find((id) => !isSoftSkill(id) && !(DEF_BREAK_SKILLS[id] > 0) && SKILL_DEFS[id].category !== 'bind');
  const mk = () => [{ skillId: soft, weight: 1 }, { skillId: hard, weight: 1 }, { skillId: Object.keys(DEF_BREAK_SKILLS)[1], weight: 1 }];
  const a0 = mk();
  s.c.defenseWeights({}, a0);
  assert.ok(a0.every((a) => a.weight === 1), 'はじめの防御力なら、選び方は変わらない');
  s.c.heroDefense = () => 160;
  const a1 = mk();
  s.c.defenseWeights({}, a1);
  assert.ok(a1[0].weight > 1 && a1[1].weight === 1 && a1[2].weight > 1, '固いと、触れない技・守りくずしが増える');
  assert.ok(a1[0].weight <= D.ai.max);
}
assert.equal(defenseOf(createDefaultSave(), B), D.base);
assert.equal(defenseParts(createDefaultSave(), B)[0].id, 'base');
console.log('defense: ok');
