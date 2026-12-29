// 勇者のスキルウェブの周回（2026-11-29。battle/heroWeb.js・balance.heroWebLaps）
//   ぜんぶ開くと 2 周目 → 3 周目。周のノードは段を上乗せ（上限を越える）・値段は 1 周目 × costMul・糸をたどる・ごほうび
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { layoutFor, HERO_LAYOUT_SEED } from '../src/data/webLayout.js';
import {
  heroNodeAvailable, heroNodeOwned, buyHeroNode, heroWebView, heroNodeCost, heroLapsDone, heroLapNow, heroNodeLap, heroLapGain, heroLapDesc, heroOpenCount, autoBuyHeroWeb
} from '../src/battle/heroWeb.js';
import { heroDreamLevel } from '../src/battle/heroBonus.js';
import { defenseParts } from '../src/battle/defense.js';
import { heroAttackUpMul } from '../src/battle/heroUps.js';

const L = layoutFor(HERO_LAYOUT_SEED);
const lapIds = L.nodes.map((n) => n.id).filter((id) => id !== 'c' && !id.startsWith('r:'));

/** いまの周で開けるものを、開けなくなるまで開く */
function buyAll(p) {
  const done0 = heroLapsDone(p);
  for (let guard = 0; guard < 400 && heroLapsDone(p) === done0; guard++) {
    const id = lapIds.find((x) => heroNodeAvailable(p, x).ok);
    if (!id) return;
    const r = buyHeroNode(p, id);
    assert.ok(r.ok, `${id}：${r.message ?? ''}`);
  }
}

const save = createDefaultSave();
const p = save.persistent;
p.rp = 1e9;
assert.equal(heroLapNow(p), 1, 'はじめは 1 周目');
assert.equal(heroNodeAvailable(p, 'charmM0').ok, true);
buyAll(p);
assert.ok(lapIds.every((id) => heroNodeOwned(p, id)), '1 周目をぜんぶ開いた');
assert.equal(heroLapsDone(p), 1, '1 周目を回り終えた');
assert.equal(heroLapNow(p), 2, '2 周目');

// 2 周目：糸をたどる（中央の隣から）・値段は 1 周目より高い・段は上限を越えて上乗せ
{
  const v = heroWebView(p);
  assert.ok(v.lapColor && v.lap === 2, '周の色');
  assert.ok(heroOpenCount(p) <= 1, '2 周目は、まだ開いていない（中央とレアスキルのほかは）');
  const first = lapIds.find((id) => heroNodeAvailable(p, id).ok);
  assert.ok(first, '2 周目で開けるノードがある');
  const far = lapIds.find((id) => /X3$/.test(id));
  assert.equal(heroNodeAvailable(p, far).ok, false, '糸でつながっていないノードは、まだ開けない');
  const hp0 = p.baseUpgrades.maxHp;
  const id = lapIds.find((x) => heroLapGain(x).maxHp);
  assert.ok(heroLapDesc(id).includes('最大 HP'), `説明：${heroLapDesc(id)}`);
  buyAll(p);
  assert.ok(p.baseUpgrades.maxHp > hp0, `最大 HP の段が上限を越えた（${hp0} → ${p.baseUpgrades.maxHp}）`);
  assert.equal(heroNodeLap(p, id), 2);
  assert.equal(p.baseUpgrades.resistAll ?? 0, 0, '心の鎧は 2026-12-16 にやめた（どのノードも上げない）');
  assert.ok(!Object.keys(heroLapGain(id)).some((k) => ['bindGuard', 'densityCool', 'patienceWard', 'resistAll'].includes(k)), '吸われる量を減らす強化は、周でも伸ばさない');
  assert.equal(p.baseUpgrades.unlockFist, 1, '武器の開放は 1 のまま（代わりにゾーンの強化）');
  assert.ok(heroLapGain('charmM0').attackUp > 0, '武器の開放の周は、攻めの心得');
}
assert.equal(heroLapsDone(p), 2, '2 周目を回り終えた');
const lvl2 = heroDreamLevel(p, B);
const atk2 = heroAttackUpMul(save, B, null);
assert.ok(lvl2 > heroDreamLevel({ baseUpgrades: p.baseUpgrades }, B), 'ごほうび：入るときのレベル');

// 3 周目：もっと高い。回り終えると打ち止め
{
  const id = lapIds.find((x) => heroNodeAvailable(p, x).ok);
  const save2 = createDefaultSave();
  const p2 = save2.persistent;
  p2.rp = 1e9;
  buyAll(p2);
  assert.ok(heroNodeCost(p, id) > heroNodeCost(p2, id), '3 周目は 2 周目より高い');
  buyAll(p);
}
assert.equal(heroLapsDone(p), 3, '3 周目を回り終えた');
assert.equal(lapIds.some((id) => heroNodeAvailable(p, id).ok), false, '3 周で打ち止め');
assert.ok(heroDreamLevel(p, B) > lvl2 || heroDreamLevel(p, B) >= (B.battle.heroLevelMax ?? 9999), '3 周目のごほうび：レベル');
assert.ok(heroAttackUpMul(save, B, null) > atk2, '3 周目のごほうび：攻撃');
assert.ok(defenseParts(save, B).some((r) => r.id === 'lap' && r.value > 0), '3 周目のごほうび：防御力');
assert.equal(heroWebView(p).lapsDone, 3);

// ---- 自動振り分け：予定（dryRun）は何も変えない・安いノードから・ポイントが尽きるまで ----
{
  const q = createDefaultSave().persistent;
  q.rp = 3000;
  const plan = autoBuyHeroWeb(q, { dryRun: true });
  assert.ok(plan.ids.length > 0 && q.rp === 3000 && !heroNodeOwned(q, plan.ids[0]), '予定だけ（まだ開かない）');
  const res = autoBuyHeroWeb(q);
  assert.deepEqual(res.ids, plan.ids, '予定どおりに開く');
  assert.equal(q.rp, 3000 - res.cost, 'ポイントを払った');
  assert.ok(res.ids.filter((id) => id !== 'c').every((id) => heroNodeOwned(q, id)), '開いた');
  assert.ok(!lapIds.concat(['c']).some((id) => heroNodeAvailable(q, id).ok && heroNodeCost(q, id) <= q.rp), '開けるものが残っていない');
  const firstC = res.ids.indexOf('c');
  if (firstC >= 0) assert.ok(res.ids.slice(firstC).every((id) => id === 'c'), '中央は、ノードを開き終えてから');
}

console.log('hero web laps: ok');
