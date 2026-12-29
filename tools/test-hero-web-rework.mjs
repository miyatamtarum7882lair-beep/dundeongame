// File: tools/test-hero-web-rework.mjs
// 2026-12-16：勇者のスキルウェブの作り直し
//   ・必殺のノード（F0〜F2）が各ゾーンにある・中身・糸（大きなノード 2 から）
//   ・吸われる量を減らすノードが無い（心の鎧・拘束の耐え・濃さの手綱・我慢の耐え）。我慢の最大値のノードはある
//   ・色分け（cat → HERO_CATS の色）。heroNodeColor・heroWebView の color
//   ・必殺の強化：溜めの呼吸（満タンまでのターン）・備えの構え（始めのゲージ）・残り火（撃ったあと残る）・間合い・威力・振り切る心
//   ・吸われたノード（冒険の始めの写しと比べて）：view の lost・lostRatio
//   ・描き方（ui/heroWebDraw.js）が、ふつう・吸われた・小さいときに例外なく描ける
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { HERO_WEB, HERO_CATS } from '../src/data/heroWeb.js';
import { BASE_UPGRADES } from '../src/data/shopCatalog.js';
import { heroNodeDef, heroNodeColor, heroWebView, heroOwnedIds, heroNodeOwned, autoBuyHeroWeb, HERO_SEED, heroLapGain } from '../src/battle/heroWeb.js';
import { drawWeb } from '../src/ui/webDraw.js';
import { layoutFor, webNodeInfo } from '../src/data/webLayout.js';
import { drawHeroWeb } from '../src/ui/heroWebDraw.js';
import { drawMeltNode, meltPalette } from '../src/ui/meltNode.js';
import { ownedHeroNodes } from '../src/battle/spill/common.js';

const L = layoutFor(HERO_SEED);
const zones = ['charm', 'cruel', 'tease'];

// ---- 必殺のノード ----
for (const z of zones) {
  assert.equal(HERO_WEB[z].fin.length, 3, `${z}：必殺のノード 3 つ`);
  for (let i = 0; i < 3; i++) {
    const id = `${z}F${i}`;
    assert.ok(L.byId[id], `${id} がウェブにある`);
    assert.equal(L.byId[id].kind, 'fin');
    assert.equal(heroNodeDef(id), HERO_WEB[z].fin[i]);
    assert.equal(heroNodeDef(id).cat, 'fin');
    assert.ok(Object.keys(heroNodeDef(id).ups).every((u) => BASE_UPGRADES[u]), `${id}：強化がある`);
  }
  assert.ok(L.edges.some(([a, b]) => a === `${z}M1` && b === `${z}F0`), '大きなノード 2 から必殺のノードへ');
  assert.ok(L.edges.some(([a, b]) => a === `${z}F1` && b === `${z}F2`));
}

// ---- 吸われる量を減らすノードが無い・我慢の最大値はある ----
const DRAIN_DOWN = ['resistAll', 'bindGuard', 'densityCool', 'patienceWard', 'climaxGuard', 'spillGuard'];
const allIds = L.nodes.map((n) => n.id).filter((id) => id !== 'c' && !id.startsWith('r:'));
for (const id of allIds) {
  const def = heroNodeDef(id);
  assert.ok(def, `${id} の中身`);
  assert.ok(!Object.keys(def.ups ?? {}).some((u) => DRAIN_DOWN.includes(u)), `${id}「${def.name}」は、吸われる量を減らさない`);
  assert.ok(HERO_CATS[def.cat], `${id}「${def.name}」に色分けがある`);
}
assert.ok(allIds.some((id) => heroNodeDef(id).ups?.maxMp), '我慢の最大値のノードはある');
for (const u of DRAIN_DOWN) assert.ok(BASE_UPGRADES[u].retired && BASE_UPGRADES[u].noDrain, `${u}：やめた（吸われもしない）`);
assert.ok(new Set(allIds.map((id) => heroNodeDef(id).cat)).size >= 6, '色は 6 種類以上');

// ---- 同じ強化を上げるノードは、段が増えていく（たどる順に）----
{
  const chain = (ids, up) => ids.map((id) => heroNodeDef(id).ups[up]);
  for (const z of zones) {
    const [a, b2, c] = chain([`${z}F0`, `${z}F1`, `${z}F2`], Object.keys(heroNodeDef(`${z}F0`).ups)[0]).map((v) => v ?? 0);
    assert.ok(c > a || b2 === undefined, `${z}：必殺の I → II で強くなる`);
  }
}

// ---- 色 ----
assert.equal(heroNodeColor('charmF0'), HERO_CATS.fin.color);
assert.equal(heroNodeColor('cruelM0'), HERO_CATS.hp.color);
assert.equal(heroNodeColor('cruelM1'), HERO_CATS.mp.color);
assert.equal(heroNodeColor('teaseM0'), HERO_CATS.explore.color);
{
  const v = heroWebView(createDefaultSave().persistent);
  assert.equal(v.hero, true);
  assert.equal(webNodeInfo(v, 'charmF0', HERO_SEED).color, HERO_CATS.fin.color, 'ウェブの絵の色も、色分け');
  assert.equal(webNodeInfo(v, 'cruelm1', HERO_SEED).color, HERO_CATS.mp.color);
}
assert.notEqual(meltPalette('#ffd23f').mid, meltPalette('#4fb4ff').mid, '溶けるノードの色も、色ごと');

// ---- 吸われたノード ----
{
  const p = createDefaultSave().persistent;
  p.rp = 1e7;
  autoBuyHeroWeb(p, { center: false });
  const start = heroOwnedIds(p);
  assert.ok(start.length > 40, `たくさん開いた（${start.length}）`);
  assert.ok(start.includes('charmF2') && start.includes('teaseF1'), '必殺のノードも開く');
  assert.ok(ownedHeroNodes(p).includes('cruelF0'), '吸われる候補に、必殺のノードも入る');
  const v0 = heroWebView(p, { start });
  assert.equal(v0.lostCount, 0);
  p.baseUpgrades.finCharge = 0;   // 溜めの呼吸 I・II・III を吸われた
  p.baseUpgrades.maxMp = 2;
  const v1 = heroWebView(p, { start });
  assert.ok(v1.lostCount >= 3, `吸われた数（${v1.lostCount}）`);
  assert.ok(v1.lostRatio > 0 && v1.lostRatio < 1);
  assert.equal(webNodeInfo(v1, 'cruelF0', HERO_SEED).lost, true, '吸われたノードは lost');
  assert.equal(webNodeInfo(v1, 'cruelF0', HERO_SEED).got, false);
  assert.equal(webNodeInfo(v1, 'charmF0', HERO_SEED).lost, false);

  // 描き方：ふつう・吸われた・小さい（例外なく）
  let calls = 0;
  const g = new Proxy({}, { get: (t, k) => (k === 'measureText' ? () => ({ width: 10 }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop() {} }) : (k in t ? t[k] : () => { calls += 1; })), set: (t, k, v) => { t[k] = v; return true; } });
  drawHeroWeb(g, v0, { x: 200, y: 200, scale: 0.3, seed: HERO_SEED, time: 1 });
  drawHeroWeb(g, v1, { x: 200, y: 200, scale: 0.3, seed: HERO_SEED, time: 1, hover: 'cruelF0' });
  drawHeroWeb(g, v1, { x: 30, y: 30, scale: 0.03, seed: HERO_SEED, time: 1 });
  const before = calls;
  drawWeb(g, v1, { x: 200, y: 200, scale: 0.3, seed: HERO_SEED, time: 1 });
  assert.ok(calls > before, 'drawWeb から、勇者のウェブの描き方へ');
  drawMeltNode(g, 10, 10, 6, { melt: 0.8, color: HERO_CATS.fin.color, dir: 0, speed: 0.5 });
}

// ---- 必殺の強化 ----
function setup(up = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  save.currentRun.floor = 2;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  save.persistent.baseUpgrades = { ...save.persistent.baseUpgrades, ...up };
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(2);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  exp.refresh();
  return { save, exp, c: exp.combat, run: save.currentRun };
}
{
  const base = setup();
  const need0 = base.c.finNeed();
  assert.equal(need0, B.heroFinisher.gaugeTurns, 'ふだんは 150 ターン');
  assert.equal(base.c.finGauge(), 0, 'ふだんは空から');
  const t = setup({ finCharge: 4, finStart: 2 });
  assert.equal(t.c.finNeed(), Math.round(need0 * 0.8), '溜めの呼吸 II：-20%');
  assert.equal(t.c.finGauge(), Math.round(t.c.finNeed() * 0.4), '備えの構え II：40% から');
  t.c.finTurn();
  assert.equal(t.run.finGauge, Math.round(t.c.finNeed() * 0.4) + 1, '始めの分から、たまっていく');
  const k = setup({ finKeep: 1, finRange: 2, finPower: 5 });
  k.run.finGauge = k.c.finNeed();
  let mul = null;
  let R = null;
  k.c.weaponSkillDmg = (m) => { mul = m; return 1; };
  k.c.finFireFx = (_f, _t, r) => { R = r; };
  k.c.finFire();
  assert.equal(k.run.finGauge, Math.round(k.c.finNeed() * 0.25), '残り火 I：25% 残る');
  assert.equal(R, (B.heroFinisher.range ?? 3) + 2, '必殺の間合い II：+2 マス');
  void mul;
  const m0 = setup();
  let mul0 = null;
  m0.c.weaponSkillDmg = (m) => { mul0 = m; return 1; };
  m0.c.finFireFx = () => {};
  m0.c.visibleEnemies = () => [m0.exp.spawnEnemy('kissDevil', m0.exp.hero.tx + 1, m0.exp.hero.ty, 30)];
  m0.run.finGauge = m0.c.finNeed();
  m0.c.skillHit = () => {};
  m0.c.finFire();
  const m1 = setup({ finPower: 5 });
  let mul1 = null;
  m1.c.weaponSkillDmg = (m) => { mul1 = m; return 1; };
  m1.c.finFireFx = () => {};
  m1.c.visibleEnemies = () => [m1.exp.spawnEnemy('kissDevil', m1.exp.hero.tx + 1, m1.exp.hero.ty, 30)];
  m1.c.skillHit = () => {};
  m1.run.finGauge = m1.c.finNeed();
  m1.c.finFire();
  assert.ok(Math.abs(mul1 / mul0 - 1.5) < 1e-9, `必殺の冴え I：威力 +50%（${mul0} → ${mul1}）`);
  assert.equal(heroLapGain('charmF2').finPower > 0, true, '周回で、必殺の心得も伸びる');
}
// 振り切る心：上乗せが増える
{
  const a = setup();
  const b = setup({ finResist: 2 });
  for (const t of [a, b]) {
    t.run.finGauge = t.c.finNeed();
    t.c.skillSay = () => {};
    t.c.finTemptAnswer(null, { answer: 'resist' });
  }
  assert.ok((b.run.finBonus ?? 0) > (a.run.finBonus ?? 0), `振り切る心：上乗せ（${a.run.finBonus} → ${b.run.finBonus}）`);
}
assert.ok(!heroNodeOwned(createDefaultSave().persistent, 'charmF0'));
console.log('hero web rework: ok');
