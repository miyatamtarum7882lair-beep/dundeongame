// File: tools/test-web-trade.mjs
// どの周にいても、選んだ子の育ちだけをまとめて戻す。
import assert from 'node:assert/strict';
import { ENEMIES } from '../src/data/enemies.js';
import { FALLEN_WEBS } from '../src/data/fallenWebs.js';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { webOpenCount, treeComplete } from '../src/battle/skillTree.js';
import { zoneSteps, resetGirlPlan, resetGirl, resetGirlEffects } from '../src/battle/webTrade.js';
import { generateBaseMap } from '../src/dungeon/baseMap.js';
import { socketsOf } from '../src/battle/girlSockets.js';
import { planOpen } from '../src/battle/domainPlan.js';

const p = createDefaultSave().persistent;
const id = 'peachGal';
assert.equal(zoneSteps(B).length, 11 * B.skillTree.laps.max);
assert.equal(resetGirl(p, 'unknown').ok, false);
assert.equal(resetGirlPlan(p, id).cost, 0);
p.rp = 1000;
assert.equal(resetGirl(p, id).ok, false);
p.skillTrees[id] = { pts: { charm: 1 } };
const small = resetGirlPlan(p, id);
assert.equal(small.cost, 1);
for (const key of [id, 'kissDevil']) {
  p.skillTrees[key] = { pts: { charm: 2665, cruel: 2665, tease: 2665 }, complete: true };
  p.domainPlans[key] = { door: 4000, floor: 4000, inner: 4000 };
  (p.girlSockets ??= {})[key] = [{ kind: 'rare', id: 'rareBlade', lv: 1 }];
  p.girlLooks[key] = { style: 'short' };
  p.codex.entries[key] = { seen: true, defeats: 3 };
}
p.stats.defeatCount = 4;
const plan = resetGirlPlan(p, id);
assert.equal(plan.lap, 10);
assert.ok(plan.cost > small.cost && plan.cost >= 180 && plan.cost <= 240);
assert.ok(plan.sockets && plan.rooms);
assert.ok(resetGirlEffects(p, id).length > 0 && resetGirlEffects(p, id).length <= 3);
p.rp = plan.cost - 1;
const before = structuredClone(p);
assert.equal(resetGirl(p, id).ok, false);
assert.deepEqual(p, before, '残高不足なら一切変わらない');
p.rp++;
assert.deepEqual(resetGirl(p, id), { ok: true, cost: plan.cost });
assert.equal(p.rp, 0);
for (const key of ['girlSockets', 'skillTrees', 'domainPlans']) {
  assert.equal(p[key][id], undefined);
  assert.deepEqual(p[key].kissDevil, before[key].kissDevil);
}
assert.equal(webOpenCount(p, id, B), 0);
assert.ok(!treeComplete(p, id));
assert.equal(planOpen(p, id, B).n, 0);
assert.ok(socketsOf(p, id).every((s) => !s));
for (const key of ['stats', 'codex', 'girlLooks', 'baseUpgrades']) assert.deepEqual(p[key], before[key]);
p.rp = 1000;
assert.equal(resetGirl(p, id).ok, false);
p.girlSockets[id] = [{ kind: 'skill', id: 'dash' }];
assert.ok(resetGirl(p, id).ok, '枠だけでも戻せる');

{
  const m = generateBaseMap(['kissDevil'], [{ id: 'dungeon' }]);
  assert.ok(m.props.some((pr) => pr.kind === 'webAltar'), '織り直しの祭壇');
  const occupied = new Set(m.props.map((pr) => `${pr.x},${pr.y}`));
  assert.equal(occupied.size, m.props.length, '置き物が重ならない');
}

// 仲間用の別のウェブを持つ子を除き、全員が同じ操作で戻る。
for (const girl of ENEMIES) {
  const q = createDefaultSave().persistent;
  const key = girl.id;
  q.rp = 1000;
  q.skillTrees[key] = { pts: { charm: 2665, cruel: 2665, tease: 2665 }, complete: true };
  if (FALLEN_WEBS[key]) {
    assert.equal(resetGirl(q, key).ok, false);
    continue;
  }
  assert.ok(resetGirlEffects(q, key).length > 0, key);
  assert.deepEqual(resetGirl(q, key), { ok: true, cost: plan.cost }, key);
  assert.equal(q.rp, 1000 - plan.cost);
}
console.log('web trade: ok');
