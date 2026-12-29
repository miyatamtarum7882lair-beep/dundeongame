// File: tools/test-base-todo-light.mjs
// 拠点の「いまできること」を、毎コマ数え直さない（2026-12-19。battle/baseTodo.js・battle/heroWeb.js の autoBuyHeroWeb の確認だけの道）：
//   開けるノードの数は、自動振り分けの確認（dryRun）と同じ／雪辱ポイント・開いたノードが変わったら、数え直す／
//   確認だけのときは、セーブを書きかえない／何度呼んでも、数えるのは 1 回（ポイントがたまっていても、重くならない）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { baseTodo } from '../src/battle/baseTodo.js';
import { autoBuyHeroWeb, buyHeroNode, heroNodeAvailable, heroLapsDone } from '../src/battle/heroWeb.js';
import { layoutFor, HERO_LAYOUT_SEED } from '../src/data/webLayout.js';

const save = createDefaultSave();
const p = save.persistent;
const plan = () => autoBuyHeroWeb(p, { dryRun: true });

// 1. ポイントが無い：開けるノードは 0
p.rp = 0;
assert.equal(baseTodo(p, B).web, 0);
assert.equal(baseTodo(p, B).rp, 0);

// 2. ポイントが変わったら、数え直す（確認だけの自動振り分けと同じ数）
for (const rp of [40, 400, 4000, 40000]) {
  p.rp = rp;
  const want = plan().ids.length;
  assert.equal(baseTodo(p, B).web, want, `雪辱ポイント ${rp}`);
  assert.equal(baseTodo(p, B).web, want, '2 回目も同じ');
}
assert.ok(baseTodo(p, B).web > 0);

// 3. 確認だけのときは、セーブを書きかえない（ポイント・強化の段・周の記録・レアスキル）
{
  const before = JSON.stringify(p);
  const r = plan();
  assert.ok(r.ids.length > 0 && r.cost > 0);
  assert.equal(JSON.stringify(p), before, '確認だけで、セーブが変わらない');
  baseTodo(p, B);
  assert.equal(JSON.stringify(p), before, 'baseTodo でも変わらない');
}

// 4. ノードを開いたら、数え直す（開ける数が減る）。ポイントを同じ値に戻しても、開いたノードが違えば、数え直す
{
  const rp0 = p.rp;
  const n0 = baseTodo(p, B).web;
  const first = plan().ids[0];
  assert.ok(buyHeroNode(p, first).ok);
  const n1 = baseTodo(p, B).web;
  assert.equal(n1, plan().ids.length);
  p.rp = rp0;
  assert.equal(baseTodo(p, B).web, plan().ids.length, 'ポイントが同じでも、開いたノードが違えば数え直す');
  assert.ok(n0 >= 1);
}

// 5. ぜんぶ開いて 2 周目：周の記録・レアスキルが変わっても、確認と同じ数。確認だけでは、周が進まない
{
  p.rp = 1e9;
  const real = autoBuyHeroWeb(p, { center: false });
  assert.ok(real.ids.length > 20);
  const laps = heroLapsDone(p);
  p.rp = 5000;
  const before = JSON.stringify(p);
  const want = plan().ids.length;
  assert.equal(JSON.stringify(p), before, '周のノードの確認でも、セーブが変わらない');
  assert.equal(heroLapsDone(p), laps);
  assert.equal(baseTodo(p, B).web, want);
  if (want > 0) {
    const id = plan().ids[0];
    assert.equal(heroNodeAvailable(p, id).ok, true);
    assert.ok(buyHeroNode(p, id).ok);
    assert.equal(baseTodo(p, B).web, plan().ids.length, '周のノードを開いたあとも、数え直す');
  }
}

// 6. 何度呼んでも、数えるのは 1 回：ポイントがたまっているとき（確認 1 回が重い）に、300 回呼んでも、確認 20 回ぶんより速い
{
  const q = createDefaultSave().persistent;
  q.rp = 1e9;
  const n = layoutFor(HERO_LAYOUT_SEED).nodes.length;
  const t0 = performance.now();
  const one = autoBuyHeroWeb(q, { dryRun: true }).ids.length;
  const single = performance.now() - t0;
  assert.ok(one >= n - 1, `ぜんぶ開ける（${one} / ${n}）`);
  assert.equal(baseTodo(q, B).web, one);
  const t1 = performance.now();
  for (let i = 0; i < 300; i++) assert.equal(baseTodo(q, B).web, one);
  const many = performance.now() - t1;
  assert.ok(many < Math.max(30, single * 20), `300 回で ${many.toFixed(1)} ms（確認 1 回 ${single.toFixed(1)} ms）`);
}

// 7. セーブが無くても落ちない
assert.equal(baseTodo(null, B).web, 0);

console.log('base todo light: ok');
