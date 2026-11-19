// 織り直しの祭壇（battle/webTrade.js）：雪辱ポイントで、永続デバフ・敵のウェブを消す／敵のウェブを開いてポイントを少しもらう（消せなくなる）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { addTreePoints, treeComplete, webOpenCount, treeSkillsOf } from '../src/battle/skillTree.js';
import { zoneSteps, zoneState, eraseWebNode, sellWebNode, eraseNodeCost, eraseWeakStep } from '../src/battle/webTrade.js';
import { generateBaseMap } from '../src/dungeon/baseMap.js';

const T = B.webTrade;
assert.ok(T.sellGain < T.eraseBase, 'もらえるポイントは、消す値段よりずっと少ない');
assert.equal(zoneSteps(B).length, 9, 'ゾーンのノード 8 つ ＋ 伸びきり');

// ---- 永続デバフを消す ----
{
  const p = createDefaultSave().persistent;
  p.weak = { bust: 14 };
  p.rp = 10;
  assert.equal(eraseWeakStep(p, 'bust', B).ok, false, 'ポイントが足りない');
  p.rp = 100;
  const r = eraseWeakStep(p, 'bust', B);
  assert.ok(r.ok);
  assert.equal(p.weak.bust, 7, '7% 消えた');
  assert.equal(p.rp, 100 - T.weakStepCost);
  eraseWeakStep(p, 'bust', B);
  assert.equal(p.weak.bust, undefined);
  assert.equal(eraseWeakStep(p, 'bust', B).ok, false, 'もう無い');
}

// ---- 敵のウェブのノードを消す ----
{
  const p = createDefaultSave().persistent;
  addTreePoints(p, 'kissDevil', { charm: 60, cruel: 60, tease: 60 }, B);
  assert.equal(treeComplete(p, 'kissDevil'), true);
  p.rp = 1000;
  const n0 = webOpenCount(p, 'kissDevil', B);
  const z0 = zoneState(p, 'kissDevil', 'charm', B);
  assert.equal(z0.opened, 9);
  const cost = eraseNodeCost(p, 'kissDevil', 'charm', B);
  assert.equal(cost, T.eraseBase + T.erasePerStep * 8, '後ろのノードほど高い');
  const r = eraseWebNode(p, 'kissDevil', 'charm', B);
  assert.ok(r.ok);
  assert.equal(p.rp, 1000 - cost);
  assert.equal(zoneState(p, 'kissDevil', 'charm', B).opened, 8);
  assert.equal(treeComplete(p, 'kissDevil'), false, '伸びきりを消すと、ブリッジと中央が閉じる');
  assert.ok(webOpenCount(p, 'kissDevil', B) < n0);
  const ultBefore = treeSkillsOf(p, 'kissDevil', B).length;
  for (let i = 0; i < 8; i++) assert.ok(eraseWebNode(p, 'kissDevil', 'charm', B).ok);
  assert.equal(zoneState(p, 'kissDevil', 'charm', B).opened, 0, 'ゾーンを空にできる');
  assert.ok(treeSkillsOf(p, 'kissDevil', B).length < ultBefore, '覚えた技も消える');
  assert.equal(eraseWebNode(p, 'kissDevil', 'charm', B).ok, false, '開いたノードが無い');
  p.rp = 0;
  assert.equal(eraseWebNode(p, 'kissDevil', 'cruel', B).ok, false, 'ポイントが足りない');
}

// ---- 開いてポイントをもらう（少なめ。あとで消すこともできるが、損をする） ----
{
  const p = createDefaultSave().persistent;
  p.rp = 500;
  const r = sellWebNode(p, 'peachGal', 'tease', B);
  assert.ok(r.ok);
  assert.equal(p.rp, 500 + T.sellGain, '少しもらえる');
  assert.equal(zoneState(p, 'peachGal', 'tease', B).opened, 1);
  const e = eraseWebNode(p, 'peachGal', 'tease', B);
  assert.ok(e.ok, '自分で開いたノードも、消せる');
  assert.equal(zoneState(p, 'peachGal', 'tease', B).opened, 0);
  assert.ok(p.rp < 500, '開いて消すと、ポイントは減る（得はしない）');
  assert.ok(T.eraseBase > T.sellGain);
  // 負けて開いた分も、もちろん消せる
  addTreePoints(p, 'peachGal', { tease: 10 }, B);
  assert.ok(eraseWebNode(p, 'peachGal', 'tease', B).ok, '負けて開いた分も消せる');
  // 売り続けると、中央まで開く
  const q = createDefaultSave().persistent;
  let complete = false;
  for (const zone of ['charm', 'cruel', 'tease']) for (let i = 0; i < 9; i++) complete = sellWebNode(q, 'jitoMaid', zone, B).complete || complete;
  assert.ok(complete && treeComplete(q, 'jitoMaid'), '売って伸ばしても、中央まで開く');
  assert.equal(q.rp, T.sellGain * 27);
  assert.equal(sellWebNode(q, 'jitoMaid', 'charm', B).ok, false, '伸びきったら、もう開けない');
}

// ---- 拠点に祭壇がある ----
{
  const m = generateBaseMap(['kissDevil'], [{ id: 'dungeon' }]);
  assert.ok(m.props.some((pr) => pr.kind === 'webAltar'), '織り直しの祭壇');
  const occupied = new Set(m.props.map((pr) => `${pr.x},${pr.y}`));
  assert.equal(occupied.size, m.props.length, '置き物が重ならない');
}

console.log('web trade: ok');
