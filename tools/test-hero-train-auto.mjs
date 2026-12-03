// File: tools/test-hero-train-auto.mjs
// 2026-12-04：鍛錬の柱の自動振り分け（battle/heroTrain.autoTrain）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { TRAIN_KEYS, trainLv, trainCost, autoTrain, trainAutoState } from '../src/battle/heroTrain.js';

const fresh = (rp) => ({ rp });

// 均等：ポイントを使い切る手前まで、どれも同じくらい上がる
{
  const p = fresh(5000);
  const r = autoTrain(p, B, { mode: 'even' });
  assert.ok(r.n > 0 && r.spent === 5000 - p.rp, '使った分だけ減る');
  const cheapest = Math.min(...TRAIN_KEYS.map((k) => trainCost(B, k, trainLv(p, k))));
  assert.ok(p.rp < cheapest, '払えるものが残っていない');
  const ratios = TRAIN_KEYS.map((k) => trainLv(p, k) / (k === 'maxMp' ? B.heroTrain.maxMp.max : B.heroTrain.guard.max));
  assert.ok(Math.max(...ratios) - Math.min(...ratios) < 0.02, `均等：${ratios}`);
}
// 我慢を厚く：我慢の最大値が抜きん出る
{
  const p = fresh(5000);
  autoTrain(p, B, { mode: 'mp' });
  assert.ok(trainLv(p, 'maxMp') / B.heroTrain.maxMp.max > 2 * trainLv(p, 'guard.bust') / B.heroTrain.guard.max, '我慢が厚い');
}
// 抵抗を厚く
{
  const p = fresh(5000);
  autoTrain(p, B, { mode: 'guard' });
  assert.ok(trainLv(p, 'guard.hip') / B.heroTrain.guard.max > 2 * trainLv(p, 'maxMp') / B.heroTrain.maxMp.max, '抵抗が厚い');
}
// 半分だけ・自動から外したもの
{
  const p = fresh(4000);
  trainAutoState(p).skip = ['guard.foot', 'maxMp'];
  const r = autoTrain(p, B, { frac: 0.5 });
  assert.ok(r.spent <= 2000 && p.rp >= 2000, '半分まで');
  assert.equal(trainLv(p, 'guard.foot'), 0);
  assert.equal(trainLv(p, 'maxMp'), 0);
  assert.ok(trainLv(p, 'guard.mouth') > 0);
}
// 上限：すべて上限なら何もしない・ポイントが無ければ何もしない
{
  const p = fresh(1e12);
  autoTrain(p, B);
  for (const k of TRAIN_KEYS) assert.equal(trainLv(p, k), k === 'maxMp' ? B.heroTrain.maxMp.max : B.heroTrain.guard.max);
  assert.equal(autoTrain(p, B).n, 0);
  assert.equal(autoTrain(fresh(0), B).n, 0);
}
console.log('test-hero-train-auto: ok');
