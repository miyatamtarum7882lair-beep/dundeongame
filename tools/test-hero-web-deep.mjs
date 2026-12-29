// 勇者のスキルウェブの深層（2026-12-07。data/heroWeb.js の deep・deepBridges・battle/heroUps.js）
//   形（ゾーンごとに大 6・小 6、Z5 は要石、隣のゾーンとの深層の橋）・開く順・それぞれの効き目
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { layoutFor, HERO_LAYOUT_SEED, webNodeInfo } from '../src/data/webLayout.js';
import { heroNodeDef, heroNodeAvailable, heroNodeOwned, buyHeroNode, heroWebView, autoBuyHeroWeb } from '../src/battle/heroWeb.js';
import { HERO_WEB } from '../src/data/heroWeb.js';
import { BASE_UPGRADES } from '../src/data/shopCatalog.js';
import { STATUSES } from '../src/data/conditioning.js';
import { heroAttackUpMul, heroKeyBladeCrit, heroRegenMul, heroVialMul, heroOfferPlus, heroAfterglowAdd, heroEscapeInvulnTurns } from '../src/battle/heroUps.js';
import { heroDreamLevel } from '../src/battle/heroBonus.js';
import { defenseOf } from '../src/battle/defense.js';
import { ownedHeroNodes } from '../src/battle/spill/common.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const ZONES = ['charm', 'cruel', 'tease'];

// ---- 形 ----
{
  const L = layoutFor(HERO_LAYOUT_SEED);
  assert.equal(L.nodes.filter((n) => n.kind === 'deep').length, 15, '深層の大きなノード（要石を除く）');
  assert.equal(L.nodes.filter((n) => n.kind === 'deepKey').length, 3, '要石は 3 つ');
  assert.equal(L.nodes.filter((n) => n.kind === 'deepMinor').length, 18, '深層の小さなノード');
  assert.equal(L.nodes.filter((n) => n.kind === 'deepBridge').length, 3, '深層の橋');
  assert.ok(L.nodes.length >= 100, `ノードの数 ${L.nodes.length}`);
  for (const n of L.nodes) assert.ok(heroNodeDef(n.id), `${n.id} の中身`);
  const v = heroWebView(createDefaultSave().persistent);
  for (const n of L.nodes) assert.ok(webNodeInfo(v, n.id, HERO_LAYOUT_SEED)?.node, `${n.id}：画面に出す中身`);
  for (const z of ZONES) {
    assert.ok(L.edges.some(([a, b]) => a === `${z}X3` && b === `${z}Z0`), `${z}：外周の先から深層へ`);
    assert.ok(L.edges.some(([a, b]) => b === `${z}V0` && a === `${z}Y3`), `${z}：深層の橋は、外周の小さなノードから`);
  }
  // ノードどうしが重ならない（描いたときに見分けられる）
  for (let i = 0; i < L.nodes.length; i++) for (let j = i + 1; j < L.nodes.length; j++) {
    const a = L.nodes[i]; const b = L.nodes[j];
    assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 40, `${a.id} と ${b.id} が近すぎる`);
  }
  for (const n of L.nodes) assert.ok(Math.hypot(n.x, n.y) < L.radius, `${n.id} がウェブの外に出ない`);
  // 中身の段は、強化の上限を越えない
  const defs = [...ZONES.flatMap((z) => [...HERO_WEB.deep[z].major, ...HERO_WEB.deep[z].minor]), ...Object.values(HERO_WEB.deepBridges)];
  assert.equal(defs.length, 39);
  for (const def of defs) for (const [up, lv] of Object.entries(def.ups)) assert.ok(BASE_UPGRADES[up] && lv <= BASE_UPGRADES[up].max, `${def.name}：${up} ${lv}`);
}

// ---- 開く順：外周のいちばん外（X3）の先に、深層。深層の橋は、どちらの側からでも ----
{
  const p = createDefaultSave().persistent;
  p.rp = 1e7;
  assert.equal(heroNodeAvailable(p, 'charmZ0').ok, false, 'X3 が無いと、深層へは行けない');
  for (const id of ['charmM0', 'charmM1', 'charmM2', 'charmM3', 'charmX0', 'charmX1', 'charmX2', 'charmX3']) assert.ok(buyHeroNode(p, id).ok, id);
  assert.ok(heroNodeAvailable(p, 'charmZ0').ok, '深層へ');
  for (let i = 0; i < 6; i++) assert.ok(buyHeroNode(p, `charmZ${i}`).ok, `charmZ${i}`);
  assert.equal(p.baseUpgrades.keyBlade, 1, '要石「勇者の覚醒」');
  assert.ok(heroNodeOwned(p, 'charmZ5'));
  // 深層の橋（tease → charm）：charm の W2 からでも開ける
  assert.equal(heroNodeAvailable(p, 'teaseV0').ok, false);
  for (const id of ['charmW0', 'charmW1', 'charmW2']) assert.ok(buyHeroNode(p, id).ok, id);
  assert.ok(heroNodeAvailable(p, 'teaseV0').ok, '隣のゾーンの深層からも、橋へ');
  assert.ok(buyHeroNode(p, 'teaseV0').ok);
  assert.equal(p.baseUpgrades.quietStep, 1);
  // ぜんぶ開ける（自動振り分け）
  const q = createDefaultSave().persistent;
  q.rp = 1e8;
  autoBuyHeroWeb(q, { center: false });
  for (const n of layoutFor(HERO_LAYOUT_SEED).nodes) if (n.id !== 'c') assert.ok(heroNodeOwned(q, n.id), `${n.id} も開ける`);
  const owned = ownedHeroNodes(q);
  assert.ok(owned.includes('cruelZ5') && owned.includes('teaseW5'), 'こぼれる・奪われるノードにも、深層が入る');
}

// ---- 効き目 ----
{
  const save = createDefaultSave();
  const p = save.persistent;
  const before = { atk: heroAttackUpMul(save, B, { elite: true, hp: 5, maxHp: 10 }), lvl: heroDreamLevel(p, B), def: defenseOf(save, B), esc: heroEscapeInvulnTurns(save, B) };
  p.baseUpgrades = { eliteHunt: 5, keyBlade: 1, regenUp: 4, vialUp: 4, skillOffer: 1, relicOffer: 1, patienceWard: 5, dreamDepth: 6, keyHeart: 1, escapeGrace: 1 };
  const V = B.baseUpgradeValues;
  assert.ok(Math.abs(heroAttackUpMul(save, B, { elite: true, hp: 5, maxHp: 10 }) - before.atk * (1 + V.eliteHunt * 5)) < 1e-9, '狩りの心得：エリートに');
  assert.equal(heroAttackUpMul(save, B, { hp: 5, maxHp: 10 }), 1, 'ふつうの子には効かない');
  assert.ok(withRandom(0, () => heroKeyBladeCrit(p, B)) && !withRandom(0.99, () => heroKeyBladeCrit(p, B)), '勇者の覚醒：確率で会心');
  assert.equal(heroRegenMul(p, B), 2, '癒しの息吹');
  assert.ok(Math.abs(heroVialMul(p, B) - 1.4) < 1e-9, '小瓶の心得');
  assert.equal(heroOfferPlus(p, B, 'skillOffer'), 1, '技能の目利き');
  assert.equal(heroOfferPlus(p, B, 'relicOffer'), 1, '宝の目利き');
  assert.equal(defenseOf(save, B), before.def, '我慢の耐え（2026-12-16：吸われる量を減らすのはやめた。段が残っていても効かない）');
  assert.equal(heroDreamLevel(p, B), before.lvl + 300, '夢の深み');
  assert.equal(heroAfterglowAdd(p, B), B.heroWebDeep.heartAfterglow, '鋼の心');
  assert.equal(heroEscapeInvulnTurns(save, B), before.esc + 1, '抜け出しの間合い');
}

function setup(ups, floor = 2) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'dungeon';
  save.currentRun.floor = floor;
  Object.assign(save.currentRun.hero, { level: 3000, startLevel: 3000, hpLevel: 3000, mp: 100, maxMp: 1000 });
  save.persistent.baseUpgrades = ups;
  const exp = new Exploration(B, save);
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hs: save.currentRun.hero };
}

// ---- 階を降りたとき：旅の極意（我慢）・階の癒し（HP）・静かな足取り（捕まらない） ----
{
  const t = setup({ keyRoad: 1, floorMend: 1, quietStep: 1 });
  t.hs.mp = 100;
  t.exp.startFloor(2);
  t.hs.hp = 1;
  const mp0 = t.hs.mp;
  t.c.deepFloorGifts();
  assert.ok(t.hs.mp > mp0, `旅の極意：我慢が戻る（${mp0} → ${t.hs.mp}）`);
  assert.ok(t.hs.hp > 1, '階の癒し：HP が戻る');
  assert.ok(t.c.escapeInvulnTurns >= B.heroWebDeep.quietTurns, '静かな足取り：しばらく捕まらない');
  const u = setup({}, 2);
  u.exp.startFloor(2);
  u.hs.mp = 100;
  u.c.deepFloorGifts();
  assert.equal(u.hs.mp, 100, '持っていなければ、戻らない');
  assert.equal(u.c.escapeInvulnTurns, 0);
}

// ---- 惑わされぬ心：一時状態のターンが短くなる ----
{
  const id = Object.keys(STATUSES).find((k) => !STATUSES[k].stun) ?? Object.keys(STATUSES)[0];
  const t = setup({ statusWard: 2 });
  t.exp.startFloor(2);
  t.c.conditions.addStatus(id, 4);
  assert.equal(t.c.conditions.run.statuses.find((s) => s.id === id)?.turns, 2, '4 ターン → 2 ターン');
  t.c.conditions.run.statuses = [];
  t.c.conditions.addStatus(id, 1);
  assert.equal(t.c.conditions.run.statuses.find((s) => s.id === id)?.turns, 1, '1 ターンより短くはならない');
}

// ---- 鋼の心：果て終わったあとの余韻が 1 ターン長い ----
{
  const turnsWith = (ups) => {
    const t = setup(ups);
    t.exp.startFloor(2);
    let turns = null;
    t.c.on('afterglowStart', ({ turns: n }) => { turns = n; });
    t.c.climax.afterglowFixed = null;
    t.c.climax.phase = 'climax';
    t.c.climax.finish();
    return turns;
  };
  assert.equal(turnsWith({ keyHeart: 1 }), turnsWith({}) + B.heroWebDeep.heartAfterglow, '余韻 +1 ターン');
}
console.log('hero web deep: ok');
