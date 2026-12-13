// File: tools/test-squeeze-values.mjs
// 2026-12-13：耐性のぴゅっぴゅ（ui/statSqueezeFx.js）
//   ・大・中・小で、搾る回数が変わる（小 2・中 3・大 5）
//   ・見せる値は、搾るたびに下がるだけ（戻らない）。最後は、ちょうど搾られたあとの値。出した「−数」の合計 ＝ 減った量
//   ・同じ能力が続けて来て回数が増えても、値は戻らない
//   ・順番待ちのあいだは、HUD に、搾られる前の値を見せる（heldValue）
import assert from 'node:assert/strict';
import { StatSqueezeFx } from '../src/ui/statSqueezeFx.js';

function run(fx, sec, onFrame) {
  for (let t = 0; t < sec; t += 1 / 60) { fx.update(1 / 60); onFrame?.(); }
}
for (const [tier, pulses] of [['small', 2], ['mid', 3], ['big', 5]]) {
  const fx = new StatSqueezeFx({ font: 'x' });
  fx.push({ kind: 'resist', attr: 'bust', before: 20, after: 9, tier });
  fx.update(0);
  const j = fx.job;
  assert.equal(j.pulses, pulses, `${tier}：${pulses} 回`);
  const seen = [];
  run(fx, 8, () => { if (fx.job) seen.push(fx.valueOf(fx.job)); });
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] <= seen[i - 1], `${tier}：値が戻らない`);
  assert.equal(seen[seen.length - 1], 9, `${tier}：最後は、搾られたあとの値`);
}
// −数の合計
{
  const fx = new StatSqueezeFx({ font: 'x' });
  fx.push({ kind: 'resist', attr: 'hip', before: 13, after: 2, tier: 'mid' });
  const nums = [];
  const seenT = new Set();
  run(fx, 8, () => {
    for (const t of fx.texts) {
      if (seenT.has(t)) continue;
      seenT.add(t);
      const m = /−(\d+)/.exec(t.text);
      if (m) nums.push(Number(m[1]));
    }
  });
  assert.equal(nums.reduce((a, b) => a + b, 0), 11, '出した「−数」の合計 ＝ 減った量');
}
// 搾っている途中で、同じ能力がもう一度：回数は増えるが、値は戻らない
{
  const fx = new StatSqueezeFx({ font: 'x' });
  fx.push({ kind: 'resist', attr: 'bust', before: 20, after: 14, tier: 'mid' });
  const seen = [];
  let pushed = false;
  run(fx, 9, () => {
    if (fx.job) seen.push(fx.valueOf(fx.job));
    if (!pushed && fx.job?.done === 2) { pushed = true; fx.push({ kind: 'resist', attr: 'bust', before: 14, after: 8, tier: 'big' }); }
  });
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i] <= seen[i - 1], '途中で増えても、値が戻らない');
  assert.equal(seen[seen.length - 1], 8);
}
// 順番待ち：HUD は、搾られる前の値
{
  const fx = new StatSqueezeFx({ font: 'x' });
  fx.push({ kind: 'resist', attr: 'bust', before: 20, after: 14 });
  fx.push({ kind: 'resist', attr: 'hip', before: 30, after: 25 });
  fx.update(0.01);
  assert.equal(fx.heldValue('resist.hip'), 30, '順番待ちの尻は、搾られる前の値');
  assert.equal(fx.heldValue('resist.bust'), null, '取り出している胸は、HUD に出さない');
  fx.push({ kind: 'atk', attr: 'bust', before: 1, after: 0.8 });
  assert.ok(Math.abs(fx.heldAtkFactor() - 1.25) < 1e-9, '攻撃力も、搾られる前に戻して見せる');
}
console.log('test-squeeze-values ok');
