// プレイヤー（勇者）のスキルウェブ（data/heroWeb.js・battle/heroWeb.js）：雪辱ポイントで開く。
//   中央の「勇者の力の解放」は何度でも（開始レベル +100）。糸でつながったノードだけ開ける。ブリッジは両隣のゾーンの外側が要る
//   効き目と持っているかは、拠点の強化の段（敵に吸われると閉じる）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { BASE_UPGRADES } from '../src/data/shopCatalog.js';
import { HERO_WEB } from '../src/data/heroWeb.js';
import { heroNodeDef, heroNodeOwned, heroNodeCost, heroNodeAvailable, buyHeroNode, heroWebView, heroOpenCount } from '../src/battle/heroWeb.js';
import { layoutFor } from '../src/ui/webDraw.js';
import { webNodeInfo } from '../src/ui/webDraw.js';

// すべてのノードに中身があり、上げる強化は実在する
for (const n of layoutFor('hero').nodes) {
  const d = heroNodeDef(n.id);
  assert.ok(d, `${n.id} に中身がある`);
  if (n.id !== 'c' && !n.id.startsWith('r:')) for (const [up, lv] of Object.entries(d.ups)) assert.ok(BASE_UPGRADES[up] && lv <= BASE_UPGRADES[up].max, `${n.id}：${up} ${lv}`);
}
// 武器の開放は、すべて武器のゾーンにある
for (const w of ['unlockFist', 'unlockSpear', 'unlockBow', 'unlockStaff']) assert.ok(HERO_WEB.charm.major.some((n) => n.ups[w]), `${w} は武器のゾーン`);

const p = createDefaultSave().persistent;
p.rp = 0;
// はじめ：中央だけ開ける。中央とつながった内側のノードも開ける。外側はつながっていない
assert.equal(heroNodeAvailable(p, 'c').ok, true);
assert.equal(heroNodeAvailable(p, 'charmM0').ok, true, '中央とつながっている');
assert.equal(heroNodeAvailable(p, 'charmM1').ok, false, 'つながっていない');
assert.equal(buyHeroNode(p, 'charmM0').ok, false, 'ポイントが足りない');
// 中央：勇者の力の解放（何度でも）
p.rp = 10000;
const c0 = heroNodeCost(p, 'c');
assert.equal(c0, BASE_UPGRADES.heroPower.cost(0));
assert.ok(buyHeroNode(p, 'c').ok);
assert.ok(buyHeroNode(p, 'c').ok);
assert.equal(p.baseUpgrades.heroPower, 2, '中央は何度でも開ける（1 回ごとに開始レベル +100）');
// 拳の開放 → つながった先へ
const cost = heroNodeCost(p, 'charmM0');
assert.equal(cost, BASE_UPGRADES.unlockFist.cost(0), '値段は拠点の強化と同じ');
assert.ok(buyHeroNode(p, 'charmM0').ok);
assert.equal(p.baseUpgrades.unlockFist, 1, '拳を持っていけるようになる');
assert.ok(heroNodeOwned(p, 'charmM0'));
assert.equal(buyHeroNode(p, 'charmM0').ok, false, 'もう開いている');
assert.equal(heroNodeAvailable(p, 'charmM1').ok, true, '開いたノードとつながった先は開ける');
assert.equal(heroNodeAvailable(p, 'charmm0').ok, true);
// 拳の熟練：2 段分の値段
assert.equal(heroNodeCost(p, 'charmm0'), BASE_UPGRADES.mastery_fist.cost(0) + BASE_UPGRADES.mastery_fist.cost(1));
// ブリッジ：両隣のゾーンのいちばん外の大きなノードが要る
assert.equal(heroNodeAvailable(p, 'b:charm').ok, false);
p.baseUpgrades.unlockStaff = 1;   // 武器の外側
p.baseUpgrades.maxHp = 10; p.baseUpgrades.resistAll = 8;   // 心の外側
assert.equal(heroNodeAvailable(p, 'b:charm').ok, true, '両方そろうと、ブリッジが開ける');
assert.ok(buyHeroNode(p, 'b:charm').ok);
assert.equal(p.baseUpgrades.battleSense, 2);
// 敵に吸われて段が下がると、ノードも閉じる
p.baseUpgrades.maxHp = 9;
assert.equal(heroNodeOwned(p, 'cruelM3'), false, '吸われると閉じる');
assert.equal(heroNodeAvailable(p, 'cruelM3').ok, true, 'また開ける');
assert.ok(heroNodeCost(p, 'cruelM3') === BASE_UPGRADES.maxHp.cost(9), '足りない段の分だけ払う');
// 画面用の view：敵のウェブと同じ形で描ける
const v = heroWebView(p);
assert.equal(v.branches.length, 3);
assert.equal(v.zoneLabels.charm, '武器');
const info = webNodeInfo(v, 'charmM0', 'hero');
assert.ok(info.got && info.head.startsWith('武器') && info.icon === 'weapon');
assert.ok(heroOpenCount(p) >= 4);

console.log('hero web: ok');

// ---- 第 4 段階：補充の箱・階段の気配・索敵 ----
{
  const { refillItems, refillTargets } = await import('../src/battle/refill.js');
  const q = createDefaultSave().persistent;
  q.consumables.manaVial = 0;
  assert.deepEqual(refillTargets(q, B), B.refill[0]);
  const r1 = refillItems(q, B);
  assert.equal(q.consumables.manaVial, 1, 'はじめは小瓶 1 まで');
  assert.equal(r1.length, 1);
  assert.deepEqual(refillItems(q, B), [], '何度調べても、決めた数より増えない');
  q.consumables.manaVial = 9;
  refillItems(q, B);
  assert.equal(q.consumables.manaVial, 9, '多く持っていれば、そのまま');
  q.baseUpgrades.refill = 3;
  refillItems(q, B);
  assert.equal(q.consumables.lurePerfume, 1, '補充の心得 III：誘惑の香水も');
  assert.equal(q.consumables.charmAmulet, 2);
  // 勇者のウェブ：道具と探索のゾーンに、索敵・階段の気配・補充の心得
  const ups = ['teaseM0', 'teaseM2', 'teaseM3', 'teasem0', 'teasem2', 'teaseM1', 'teasem1', 'teasem3'].map((id) => heroNodeDef(id).ups);
  assert.ok(ups.some((u) => u.searchSense === 3) && ups.some((u) => u.stairSense === 2) && ups.some((u) => u.refill === 3));
}
{
  // 階段の気配：段ごとに早く分かる
  const { Exploration } = await import('../src/dungeon/exploration.js');
  const save = createDefaultSave();
  save.persistent.baseUpgrades.stairSense = 2;
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  const need = B.explore.revealStairsTurns - 2 * B.explore.stairSensePer;
  exp.floorTurns = () => need - 1;
  exp.checkRevealStairs();
  assert.equal(Boolean(exp.stairsRevealed), false);
  exp.floorTurns = () => need;
  exp.checkRevealStairs();
  assert.equal(exp.stairsRevealed, true, `${need} ターンで階段が分かる`);
}
console.log('hero web stage 4: ok');
