// File: tools/test-hero-web.mjs
// 初期開放と武器・補充・探索の実効値。
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { BASE_UPGRADES } from '../src/data/shopCatalog.js';
import { HERO_WEB } from '../src/data/heroWeb.js';
import { heroNodeDef, heroNodeOwned, loseHeroNode, regainHeroNode, heroWebView, heroOpenCount } from '../src/battle/heroWeb.js';
import { layoutFor } from '../src/data/webLayout.js';
import { webNodeInfo } from '../src/data/webLayout.js';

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
assert.equal(heroOpenCount(p), layoutFor('hero').nodes.length - 1);
assert.equal(p.baseUpgrades.unlockFist, 1);
const prev = loseHeroNode(p, 'charmM0', 'spill');
assert.equal(p.baseUpgrades.unlockFist, 0);
assert.equal(heroNodeOwned(p, 'charmM0'), false);
assert.ok(regainHeroNode(p, prev));
assert.equal(p.baseUpgrades.unlockFist, 1);
assert.equal(p.rp, 0);
const v = heroWebView(p);
assert.equal(v.zoneLabels.charm, '武器');
const info = webNodeInfo(v, 'charmM0', 'hero');
assert.ok(info.got && info.ring === 3 && info.icon === 'weapon');
console.log('hero web: ok');

// ---- 第 4 段階：補充の箱・階段の気配・索敵 ----
{
  const { refillItems, refillTargets } = await import('../src/battle/refill.js');
  const q = createDefaultSave().persistent;
  q.baseUpgrades.refill = 0;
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
  assert.equal(q.consumables.dreamMap, 2, '補充の心得 III：夢の地図も');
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
