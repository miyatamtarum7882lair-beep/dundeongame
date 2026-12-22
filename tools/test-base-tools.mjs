// File: tools/test-base-tools.mjs
// 2026-12-23：拠点の小さな用事（src/ui/baseTools.js。main.js から切り出し）：掛け合い・浄化の泉（2 回で確定）・レベルもどし薬
import assert from 'node:assert/strict';
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { B } = await import('../src/data/balance.js');
const { createDefaultSave } = await import('../src/data/saveSchema.js');
const { heroStartLevel } = await import('../src/battle/heroBonus.js');
const { CAMP_BANTER, BANTER_TEMPTED_AT } = await import('../src/data/dialogue/campBanter.js');
const { createBaseTools } = await import('../src/ui/baseTools.js');

function setup() {
  const save = createDefaultSave();
  const log = [], se = [], fx = [], said = [], timers = [];
  let refreshed = 0;
  const hero = { kind: 'hero' };
  const exploration = { base: true, units: [], hero };
  const combat = { body: () => ({ x: 0, y: 0 }), head: () => ({ x: 0, y: -80 }), fx: (o) => fx.push(o.type), speak: (u, t) => said.push([u.speciesId, t]) };
  const clock = { time: 100 };
  const t = createBaseTools({ B, save, clock, later: (sec, fn) => timers.push({ sec, fn }), audio: { playSE: (id) => se.push(id) }, floatLog: { push: (l) => log.push(l.text) }, exploration, combat, refreshBaseHero: () => { refreshed++; } });
  return { ...t, save, log, se, fx, said, timers, exploration, combat, clock, refreshed: () => refreshed };
}

// レベルもどし薬：吸われていなければ、何も変えない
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
  p.baseUpgrades.heroPower = 3;
  const full = heroStartLevel(p, B);
  p.baseUpgrades.heroPower = 1;
  p.heroPowerDrained = 2;
  const info = s.heroLevelInfo();
  assert.equal(info.drained, 2);
  assert.equal(info.after, full);
  assert.ok(info.can && info.after > info.before);
  s.drinkLevelPotion();
  assert.equal(p.baseUpgrades.heroPower, 3);
  assert.equal(p.heroPowerDrained, 0);
  assert.equal(s.heroLevelInfo().can, false, '2 回は戻らない');
  assert.equal(s.refreshed(), 1);
  assert.ok(s.se.includes('learn') && s.fx.includes('callout'));
}
// 吸われたまま持ち帰ったレベルも、戻る
{
  const s = setup();
  const p = s.save.persistent;
  p.baseUpgrades.heroPower = 3;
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
// 掛け合い：組が無ければ、時間を取らない。いれば 2 人が順に話す。穢れが濃いと、揺れている台詞
{
  const random = Math.random;
  try {
    Math.random = () => 0;
    const [c, a] = Object.entries(CAMP_BANTER).flatMap(([x, o]) => Object.keys(o).map((y) => [x, y])).find(([x, y]) => CAMP_BANTER[x][y].tempted?.length);
    const none = setup();
    assert.equal(none.campBanter(1), 1);
    assert.equal(none.timers.length, 0);
    for (const [kegare, key] of [[0, 'wary'], [BANTER_TEMPTED_AT, 'tempted']]) {
      const s = setup();
      s.exploration.units = [{ kind: 'buddy', speciesId: c }, { kind: 'buddy', speciesId: a }];
      s.save.persistent.companions = { ...s.save.persistent.companions, [c]: { ...s.save.persistent.companions?.[c], kegare } };
      assert.equal(s.campBanter(1), 6.2);
      assert.deepEqual(s.timers.map((q) => q.sec), [1, 3.6]);
      for (const q of s.timers) q.fn();
      assert.deepEqual(s.said, [[c, CAMP_BANTER[c][a][key][0][0]], [a, CAMP_BANTER[c][a][key][0][1]]], `${key} の台詞`);
      s.exploration.base = false;
      for (const q of s.timers) q.fn();
      assert.equal(s.said.length, 2, '拠点を出たら、話さない');
    }
  } finally { Math.random = random; }
}
console.log('base tools: ok');
