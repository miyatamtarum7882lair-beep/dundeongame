// レアスキル（data/rareSkills.js・battle/rareSkill.js）と、ゲームオーバーの選択肢（battle/defeatChoice.js）
//   レアスキル：勇者のウェブのブリッジの先。開くには、つながったブリッジが要る。冒険に持っていけるのは 1 つだけ
//   選択肢：悔しさを刻む（雪辱ポイント多め）・そのまま・記憶を薄める（この冒険で入ったウェブの点を半分戻す。ポイント少なめ）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { RARE_SKILLS, RARE_IDS } from '../src/data/rareSkills.js';
import { rareOn, rareEquipped } from '../src/battle/rareSkill.js';
import { heroNodeAvailable, heroNodeCost, buyHeroNode, pressRareNode, heroWebView } from '../src/battle/heroWeb.js';
import { HERO_WEB } from '../src/data/heroWeb.js';
import { layoutFor, webNodeInfo } from '../src/ui/webDraw.js';
import { fallRpMul } from '../src/data/fallBlessings.js';
import { treeState } from '../src/battle/skillTree.js';
import { applyDefeatChoice, choiceRp } from '../src/battle/defeatChoice.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}
const giveBridge = (p, br) => {
  const d = HERO_WEB.bridges[br];
  p.baseUpgrades ??= {};
  for (const [up, lv] of Object.entries(d.ups)) p.baseUpgrades[up] = lv;
};

// ---- ウェブの形：ブリッジの先に 2 つずつ ----
{
  const L = layoutFor('hero');
  const rares = L.nodes.filter((n) => n.kind === 'rare');
  assert.equal(rares.length, RARE_IDS.length);
  // 2026-11-29：外周のレアスキル（outer）は、そのゾーンの外周のいちばん外（X3）とつながる
  for (const n of rares) {
    const from = RARE_SKILLS[n.rare].outer ? `${RARE_SKILLS[n.rare].outer}X3` : `b:${RARE_SKILLS[n.rare].bridge}`;
    assert.ok(L.edges.some(([a, b]) => a === from && b === n.id), `${n.id} は ${from} とつながる`);
  }
  assert.equal(layoutFor('kissDevil').nodes.filter((n) => n.kind === 'rare').length, 0, '女の子のウェブには無い');
}

// ---- 開く（2026-11-24：常に持つのはやめた。開くと、冒険の中の金の宝箱から出る） ----
{
  const p = createDefaultSave().persistent;
  p.rp = 5000;
  assert.equal(heroNodeAvailable(p, 'r:rareReason').ok, false, 'ブリッジが無いと開けない');
  giveBridge(p, 'cruel');
  assert.ok(heroNodeAvailable(p, 'r:rareReason').ok);
  assert.equal(heroNodeCost(p, 'r:rareReason'), B.rareSkills.cost);
  assert.ok(buyHeroNode(p, 'r:rareReason').ok);
  assert.equal(p.rp, 5000 - B.rareSkills.cost);
  assert.equal(rareEquipped(p), null, '開いただけでは、持たない');
  assert.ok(pressRareNode(p, 'r:rareSeal').ok);
  assert.equal(rareEquipped(p), null);
  assert.equal(pressRareNode(p, 'r:rareReason').ok, false, '開いたものを押しても、何も起きない');
  assert.equal(p.rp, 5000 - 2 * B.rareSkills.cost);
  const v = heroWebView(p);
  assert.equal(webNodeInfo(v, 'r:rareSeal', 'hero').got, true);
  assert.equal(webNodeInfo(v, 'r:rareBlade', 'hero').got, false);
}

// ---- 効き目 ----
{
  // 鋼の理性・弱さの封印
  const t = setup();
  const p = t.save.persistent;
  p.weak = { mouth: 70 };
  const base = t.c.weakDrainMul('mouth');
  p.rareSkills = { rareReason: true, rareSeal: true };
  p.rareEquip = 'rareReason';
  assert.ok(Math.abs(t.c.weakDrainMul('mouth') / base - B.rareSkills.reasonMul) < 1e-9, '鋼の理性：吸われる量 ×0.85');
  p.rareEquip = 'rareSeal';
  assert.ok(Math.abs((t.c.weakDrainMul('mouth') - 1) / (base - 1) - B.rareSkills.sealMul) < 1e-9, '弱さの封印：弱さで増えた分が半分');
  // 雪辱の誓い
  const q = createDefaultSave().persistent;
  const r0 = fallRpMul(q, B);
  q.rareSkills = { rareVow: true };
  q.rareEquip = 'rareVow';
  assert.ok(Math.abs(fallRpMul(q, B) / r0 - B.rareSkills.vowRpMul) < 1e-9, '雪辱の誓い：雪辱ポイント ×1.5');
}
{
  // 不屈：1 度だけ HP 1 でこらえる
  const t = setup();
  const p = t.save.persistent;
  p.rareSkills = { rareEndure: true };
  p.rareEquip = 'rareEndure';
  t.c.hs.hp = 3;
  assert.equal(t.c.rareEndureLoss(5), 2, 'HP 1 が残る');
  assert.ok(t.logs.some((l) => l.kind === 'rareEndure'));
  assert.equal(t.c.rareEndureLoss(5), 5, '2 度目は効かない');
  const u = setup();
  u.save.persistent.rareSkills = { rareEndure: true };
  u.save.persistent.rareEquip = 'rareEndure';
  u.c.hs.hp = 10;
  assert.equal(u.c.rareEndureLoss(4), 4, '倒れないなら、そのまま（使わない）');
  assert.ok(!u.save.currentRun.rareEndureUsed);
}
{
  // 導きの星：階に入ってすぐ、階段が分かる
  const t = setup();
  t.exp.arena = null;
  t.exp.stairsRevealed = false;
  t.exp.checkRevealStairs();
  assert.equal(t.exp.stairsRevealed, false, 'ふつうは、すぐには分からない');
  t.save.persistent.rareSkills = { rareGuide: true };
  t.save.persistent.rareEquip = 'rareGuide';
  assert.ok(rareOn(t.save, 'rareGuide'));
  t.exp.checkRevealStairs();
  assert.equal(t.exp.stairsRevealed, true, '導きの星：すぐ分かる');
  assert.ok(t.logs.some((l) => l.kind === 'stairsGuide'));
}

// ---- ゲームオーバーの選択肢 ----
{
  // この冒険で入ったウェブの点を覚えている
  const t = setup();
  t.exp.arena = null;
  const p = t.save.persistent;
  treeState(p, 'kissDevil').pts.charm = 20;   // 前の冒険までの分
  t.c.treeGain('kissDevil', { charm: 10, cruel: 4 });
  assert.deepEqual(t.save.currentRun.webGain.kissDevil, { charm: 10, cruel: 4 });
  const pending = { rpBase: 40, webGain: structuredClone(t.save.currentRun.webGain) };
  // 記憶を薄める：入った分の半分を戻す。ポイントは少ない
  p.rp = 40;
  const r = applyDefeatChoice(p, pending, 'forget', B);
  assert.equal(treeState(p, 'kissDevil').pts.charm, 25, '前の分は残り、この冒険の分が半分戻る');
  assert.equal(treeState(p, 'kissDevil').pts.cruel, 2);
  assert.equal(p.rp, choiceRp('forget', 40, B));
  assert.equal(r.rpDelta, choiceRp('forget', 40, B) - 40);
  // 悔しさを刻む：ポイントが多い。ウェブはそのまま
  const q = createDefaultSave().persistent;
  q.rp = 40;
  treeState(q, 'kissDevil').pts.charm = 30;
  applyDefeatChoice(q, pending, 'vow', B);
  assert.equal(q.rp, choiceRp('vow', 40, B));
  assert.ok(q.rp > 40);
  assert.equal(treeState(q, 'kissDevil').pts.charm, 30, 'ウェブは育ったまま');
}
{
  // 負けると、選択肢が回想に出る。選ぶのは 1 回だけ
  const t = setup();
  t.exp.arena = null;
  let recap = null;
  t.c.on('defeatRecap', (info) => { recap = info; });
  t.c.treeGain('peachGal', { tease: 6 });
  t.c.defeated = { raceId: 'kissDevil', skillId: 'levelDrainKiss', attr: 'mouth', name: 'kissDevil' };
  const rp0 = t.save.persistent.rp ?? 0;
  t.c.finalizeDefeat();
  assert.ok(recap?.choice, '回想に選択肢がある');
  assert.equal(recap.choice.webTotal, 6);
  const base = t.save.persistent.rp - rp0;
  assert.equal(recap.choice.rpBase, base);
  const before = treeState(t.save.persistent, 'peachGal').pts.tease;
  t.c.chooseDefeat('forget');
  assert.equal(treeState(t.save.persistent, 'peachGal').pts.tease, before - 6 * (1 - B.defeatChoice.forget.webKeep));
  assert.equal(t.c.chooseDefeat('vow'), null, '選べるのは 1 回だけ');
}

console.log('rare skills & defeat choice: ok');

// ---- 金の宝箱：開いたレアスキルから 2 つ。1 回の冒険で 1 つ。拠点に戻るとポイントになって消える ----
{
  const { resetRun } = await import('../src/core/storage.js');
  const t = setup();
  const p = t.save.persistent;
  const offers = [];
  t.c.on('rareOffer', (o) => offers.push(o));
  const relicOffers = [];
  t.c.on('relicOffer', (o) => relicOffers.push(o));
  t.c.openGoldChest();
  assert.equal(offers.length, 0, '何も開いていなければ、ふつうの宝箱');
  assert.equal(relicOffers.length, 1);
  t.save.currentRun.relicOffer = null;
  p.rareSkills = { rareBlade: true, rareReason: true, rareVow: true };
  t.c.openGoldChest();
  assert.equal(offers.length, 1);
  assert.equal(offers[0].options.length, B.rareSkills.offer);
  assert.ok(t.c.chooseRare(offers[0].options[0]));
  assert.equal(rareEquipped(p), offers[0].options[0]);
  t.c.openGoldChest();
  assert.ok(!offers[1].options.includes(rareEquipped(p)), 'いま持っているものは出ない');
  assert.ok(t.c.chooseRare(offers[1].options[0]));
  assert.equal(rareEquipped(p), offers[1].options[0], '持ち替え');
  const rp0 = p.rp ?? 0;
  t.exp.cashOutGold('retreat');
  assert.equal(p.rp - rp0, B.rareSkills.rpOnReturn, '拠点に戻ると、ポイントに');
  resetRun(t.save);
  assert.equal(rareEquipped(p), null, '冒険が終わると消える');
  // 中ほどの階には、金の宝箱が置かれる
  const { makeFloorPickups } = await import('../src/battle/pickups.js');
  const mid = Math.ceil(t.exp.dcfg.floorsPerDungeon / 2);
  t.exp.arena = null;
  const pk = makeFloorPickups(t.exp, { start: { x: 0, y: 0 }, goldSpots: [] }, mid, B);
  assert.ok(pk.some((x) => x.kind === 'chest' && x.item.tier === 'gold'), '中ほどの階に金の宝箱');
}
console.log('gold chest: ok');
