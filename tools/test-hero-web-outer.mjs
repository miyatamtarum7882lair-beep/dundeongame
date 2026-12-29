// 勇者のスキルウェブの外周（2026-11-29。data/heroWeb.js の outer・data/rareSkills.js の outer・battle/heroUps.js）
//   形・開く順・それぞれの効き目・外周のレアスキル・レアスキルのまき散らし（女の子が拾うと、その子のウェブが 1 周分進む）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { layoutFor, HERO_LAYOUT_SEED } from '../src/data/webLayout.js';
import { heroNodeDef, heroNodeAvailable, heroNodeOwned, buyHeroNode, heroWebView } from '../src/battle/heroWeb.js';
import { HERO_WEB } from '../src/data/heroWeb.js';
import { RARE_SKILLS } from '../src/data/rareSkills.js';
import { BASE_UPGRADES } from '../src/data/shopCatalog.js';
import { lapsDone } from '../src/battle/skillTree.js';
import { heroAttackUpMul, heroBindDrainMul, heroClimaxHpMul, heroWeakGainMul, heroDensityMul, heroGoldMul, heroRpMul, heroComboMul, heroEscapeInvulnTurns, heroSpillSkipChance } from '../src/battle/heroUps.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

// ---- 形：外周の大きなノード・小さなノード（各ゾーン 4 つずつ）と、外周のレアスキル 6 つ ----
{
  const L = layoutFor(HERO_LAYOUT_SEED);
  assert.equal(L.nodes.filter((n) => n.kind === 'outer').length, 12);
  assert.equal(L.nodes.filter((n) => n.kind === 'outerMinor').length, 12);
  const outerRares = Object.entries(RARE_SKILLS).filter(([, r]) => r.outer);
  assert.equal(outerRares.length, 6, '外周のレアスキル 6 つ');
  assert.ok(L.nodes.length >= 64, `ノードの数 ${L.nodes.length}`);
  for (const n of L.nodes) assert.ok(heroNodeDef(n.id), `${n.id} の中身`);
  for (const z of ['charm', 'cruel', 'tease']) assert.ok(L.edges.some(([a, b]) => a === `${z}M3` && b === `${z}X0`), `${z}：ゾーンの外から外周へ`);
  for (const [, def] of [...Object.entries(HERO_WEB.outer).flatMap(([, z]) => [...z.major, ...z.minor]).entries()]) {
    for (const [up, lv] of Object.entries(def.ups)) assert.ok(BASE_UPGRADES[up] && lv <= BASE_UPGRADES[up].max, `${def.name}：${up} ${lv}`);
  }
}

// ---- 開く順：ゾーンのいちばん外（M3）を開くと、外周の X0。外周のレアスキルは X3 が要る ----
{
  const p = createDefaultSave().persistent;
  p.rp = 1e6;
  assert.equal(heroNodeAvailable(p, 'cruelX0').ok, false, 'M3 が無いと開けない');
  for (const id of ['cruelM0', 'cruelM1', 'cruelM2', 'cruelM3']) assert.ok(buyHeroNode(p, id).ok, id);
  assert.ok(heroNodeAvailable(p, 'cruelX0').ok, '外周へ');
  assert.equal(heroNodeAvailable(p, 'r:rareSecond').ok, false, 'レアスキルは、外周のいちばん外が要る');
  for (const id of ['cruelX0', 'cruelX1', 'cruelX2', 'cruelX3']) assert.ok(buyHeroNode(p, id).ok, id);
  assert.ok(heroNodeAvailable(p, 'r:rareSecond').ok);
  assert.ok(buyHeroNode(p, 'r:rareSecond').ok);
  assert.ok(heroNodeOwned(p, 'cruelX3'));
  const v = heroWebView(p);
  assert.ok(v.branches.find((b) => b.id === 'cruel').outers.every((n) => n.got), '画面にも外周');
  assert.equal(p.baseUpgrades.maxHp, 20, '体力の器は 20 段まで');
}

// ---- 効き目 ----
{
  const save = createDefaultSave();
  const p = save.persistent;
  p.baseUpgrades = { attackUp: 6, bindGuard: 4, climaxGuard: 5, heartWard: 5, densityCool: 5, goldSense: 4, rpBonus: 4, spillGuard: 4 };
  const V = B.baseUpgradeValues;
  assert.ok(Math.abs(heroAttackUpMul(save, B, { hp: 5, maxHp: 10 }) - (1 + V.attackUp * 6)) < 1e-9, '攻めの心得');
  assert.equal(heroBindDrainMul(p, B), 1, '拘束の耐え（2026-12-16：吸われる量を減らすのはやめた。段が残っていても効かない）');
  assert.equal(heroClimaxHpMul(p, B), 1, '果ての耐え（2026-12-16：やめた）');
  assert.ok(heroWeakGainMul(p, B) < 1, '弱さの壁');
  assert.equal(heroDensityMul(p, B), 1, '濃さの手綱（2026-12-16：効かない）');
  assert.ok(heroGoldMul(save, B) > 1, '金運');
  assert.ok(heroRpMul(p, B) > 1, '雪辱の心得');
  assert.equal(heroSpillSkipChance(p, B), 0, 'こぼれ止め（2026-12-16：やめた）');
  // 外周のレアスキル（冒険で持っているときだけ）
  p.rareSkills = { rareFirst: true, rareBreak: true, rareComboBreak: true, rareGoldRush: true };
  p.rareEquip = 'rareFirst';
  assert.ok(heroAttackUpMul(save, B, { hp: 10, maxHp: 10 }) > heroAttackUpMul(save, B, { hp: 5, maxHp: 10 }), '先手の極意：無傷の子に');
  p.rareEquip = 'rareBreak';
  assert.equal(heroEscapeInvulnTurns(save, B), B.rareSkills.breakTurns, '解き放ち');
  p.rareEquip = 'rareComboBreak';
  assert.equal(heroComboMul(save, B), B.rareSkills.comboMul, '組み破り');
  p.rareEquip = 'rareGoldRush';
  assert.ok(heroGoldMul(save, B) >= B.rareSkills.goldMul, '黄金の夢');
}

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  Object.assign(save.currentRun.hero, { level: 3000, startLevel: 3000, hpLevel: 3000, mp: 800, maxMp: 800, exp: 1e12 });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hero: exp.hero, p: save.persistent };
}
const put = (t, id, dx, dy = 0) => { const q = t.exp.freeNear(t.hero.tx + dx, t.hero.ty + dy); return t.exp.spawnEnemy(id, q.x, q.y, 30); };

// ---- レアスキルのまき散らし：閉じて床に落ちる。女の子が拾うと、その子のウェブが 1 周分進む ----
{
  const t = setup();
  const e = put(t, 'soleImp', 1);
  t.p.rareSkills = { rareBlade: true };
  t.p.rareEquip = 'rareBlade';
  const tile = t.c.spillTiles(1)[0];
  const s = t.c.spillRare('rareBlade', tile);
  assert.equal(s.kind, 'rare');
  assert.equal(t.p.rareSkills.rareBlade, false, 'こぼれたあいだは、閉じる');
  assert.equal(t.p.rareEquip, null, '持っていたものも、外れる');
  const laps0 = lapsDone(t.p, 'nekoMaid', B);
  const g = put(t, 'nekoMaid', -1);
  t.c.spillMouthPass = () => null;   // 口移し（そばの子へ渡す。確率）は外す：拾った子が、そのまま飲む（2026-12-04：ときどき落ちていた）
  t.c.spillPick(g, s);
  assert.equal(lapsDone(t.p, 'nekoMaid', B), laps0 + 1, '拾った子のウェブが 1 周分進んだ');
  assert.equal(t.p.rareSkills.rareBlade, false, 'もう戻らない（ウェブで開き直す）');
  t.c.spillFloorStart();
  assert.equal(t.p.rareSkills.rareBlade, false, '階を移っても、戻らない');
  void e;
}
{
  // 主人公が拾い戻す・拾われなければ階を移ると戻る
  const t = setup();
  t.p.rareSkills = { rareSeal: true, rareVow: true };
  t.p.rareEquip = 'rareSeal';
  const [a, b] = t.c.spillTiles(2);
  const s1 = t.c.spillRare('rareSeal', a);
  t.c.spillRare('rareVow', b);
  t.c.spillPick(t.hero, s1, { hero: true });
  assert.ok(t.p.rareSkills.rareSeal && t.p.rareEquip === 'rareSeal', '拾い戻すと、持ち直す');
  t.c.spillFloorStart();
  assert.ok(t.p.rareSkills.rareVow, '拾われなければ、階を移ると戻る');
}
{
  // まき散らしで、レアスキルもこぼれる（rareShare）。こぼれぬ器なら、こぼれない
  const t = setup();
  const e = put(t, 'soleImp', 1);
  t.p.rareSkills = { rareGuide: true };
  const s = withRandom(0, () => t.c.spillPiece(e, t.c.spillTiles(1)[0]));
  assert.equal(s?.kind, 'rare', 'レアスキルがこぼれた');
  const t2 = setup();
  const e2 = put(t2, 'soleImp', 1);
  t2.p.rareSkills = { rareSpillLock: true };
  t2.p.rareEquip = 'rareSpillLock';
  const n0 = t2.c.spills().length;
  withRandom(0.5, () => t2.c.spillFrom(e2, 4, { piece: true }));
  assert.ok(t2.c.spills().every((x) => x.kind === 'exp'), 'こぼれぬ器：能力はこぼれない');
  assert.ok(t2.c.spills().reduce((n, x) => n + (x.count ?? 1), 0) - n0 <= 2 * B.girls.soleImp.spill.split, 'こぼれぬ器：量が半分');
}
{
  // 拾い戻しの手（2026-11-30：効果はなくした）：拾い戻せるのは、そのマスだけ
  const t = setup();
  const e = put(t, 'soleImp', 1);
  t.p.baseUpgrades = { ...(t.p.baseUpgrades ?? {}), reclaim: 1 };
  const T = { x: t.hero.tx + 3, y: t.hero.ty };
  t.c.spills().push({ x: T.x, y: T.y, kind: 'exp', exp: 5, units: 0, count: 1, size: 1 }, { x: T.x + 1, y: T.y, kind: 'exp', exp: 5, units: 0, count: 1, size: 1 });
  t.c.spillHeroStep(T.x, T.y);
  assert.equal(t.c.spills().length, 1, 'となりのこぼれは、拾い戻さない（そのマスだけ）');
  assert.deepEqual({ x: t.c.spills()[0].x, y: t.c.spills()[0].y }, { x: T.x + 1, y: T.y });
  void e;
}
console.log('hero web outer: ok');
