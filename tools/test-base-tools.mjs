// File: tools/test-base-tools.mjs
// 2026-12-23：拠点の小さな用事（src/ui/baseTools.js。main.js から切り出し）：浄化の泉（2 回で確定）・ちからもどし薬
import assert from 'node:assert/strict';
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { B } = await import('../src/data/balance.js');
const { createDefaultSave } = await import('../src/data/saveSchema.js');
const { heroStartLevel } = await import('../src/battle/heroBonus.js');
const { createBaseTools } = await import('../src/ui/baseTools.js');

function setup() {
  const save = createDefaultSave();
  const log = [], se = [], fx = [];
  let refreshed = 0;
  const hero = { kind: 'hero' };
  const exploration = { base: true, units: [], hero };
  const combat = { body: () => ({ x: 0, y: 0 }), head: () => ({ x: 0, y: -80 }), fx: (o) => fx.push(o.type) };
  const clock = { time: 100 };
  const t = createBaseTools({ B, save, clock, audio: { playSE: (id) => se.push(id) }, floatLog: { push: (l) => log.push(l.text) }, exploration, combat, refreshBaseHero: () => { refreshed++; } });
  return { ...t, save, log, se, fx, exploration, combat, clock, refreshed: () => refreshed };
}

// ちからもどし薬：吸われていなければ、何も変えない
{
  const s = setup();
  const info = s.heroLevelInfo();
  assert.equal(info.can, false);
  assert.equal(info.before, info.after);
  s.drinkLevelPotion();
  assert.deepEqual(s.se, ['tick']);
  assert.ok(s.log[0].includes('吸われた力は無い'));
  assert.equal(s.refreshed(), 0);
}
// 敵に吸われた「勇者の力の解放」の段が、戻る
{
  const s = setup();
  const p = s.save.persistent;
  const full = heroStartLevel(p, B);
  p.heroReturnLevel = full - 2;
  const info = s.heroLevelInfo();
  assert.equal(info.carry, 2);
  assert.equal(info.after, full);
  assert.ok(info.can && info.after > info.before);
  s.drinkLevelPotion();
  assert.equal(p.heroReturnLevel, undefined);
  assert.equal(s.heroLevelInfo().can, false, '2 回は戻らない');
  assert.equal(s.refreshed(), 1);
  assert.ok(s.se.includes('learn') && s.fx.includes('callout'));
}
// 吸われたまま持ち帰ったレベルも、戻る
{
  const s = setup();
  const p = s.save.persistent;
  const start = heroStartLevel(p, B);
  p.heroReturnLevel = Math.max(1, start - 5);
  const info = s.heroLevelInfo();
  assert.equal(info.carry, start - info.before);
  assert.ok(info.can);
  s.drinkLevelPotion();
  assert.equal(p.heroReturnLevel, undefined);
  assert.equal(s.heroLevelInfo().before, start);
}
// 浄化の泉：1 回めは確かめるだけ。3 秒以内にもう 1 回で、消える。間があくと、はじめから
{
  const s = setup();
  s.save.persistent.weak = { a: 1, b: 2 };
  s.wipeDebuffsAtBase();
  assert.equal(Object.keys(s.save.persistent.weak).length, 2, '1 回めは消さない');
  s.clock.time += 4;
  s.wipeDebuffsAtBase();
  assert.equal(Object.keys(s.save.persistent.weak).length, 2, '間があいたら、確かめ直す');
  s.clock.time += 1;
  s.wipeDebuffsAtBase();
  assert.equal(Object.keys(s.save.persistent.weak ?? {}).length, 0, '続けて 2 回で消える');
  assert.equal(s.combat.debuffEpoch, 1, '重なる堕落を数え直す');
}
console.log('base tools: ok');
