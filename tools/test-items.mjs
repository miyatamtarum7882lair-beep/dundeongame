// File: tools/test-items.mjs
// 所持制限は購入・金の宝箱をまたぐ。古い控えも店の在庫ごと読み替えられるか確かめる。
import assert from 'node:assert/strict';
import { heroArena } from './hero-arena.mjs';
import { B } from '../src/data/balance.js';
import { ITEMS } from '../src/data/shopCatalog.js';
import { createDefaultSave, SAVE_VERSION } from '../src/data/saveSchema.js';
import { importSaveText } from '../src/core/storage.js';
import { readKeep, writeKeepText } from '../src/core/runKeep.js';
import { refillItems } from '../src/battle/refill.js';
import { honeyPlan, mapReadable } from '../src/battle/items.js';

performance.now = () => 1000;
const mem = new Map();
globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };

{
  const { c, p, run, h } = heroArena();
  const items = p.consumables;
  refillItems(p, B);
  assert.equal(items.levelHoney, 0);
  assert.ok(items.dreamMap > 0);
  run.gold = 999;
  run.merchantStock = { floor: run.floor, stage: run.stageId, slots: [
    { kind: 'item', id: 'levelHoney', base: ITEMS.levelHoney.price },
    { kind: 'item', id: 'levelHoney', base: ITEMS.levelHoney.price }
  ] };
  assert.ok(c.eco.buyStock(0).ok);
  const left = run.gold;
  assert.equal(items.levelHoney, 1);
  assert.ok(!c.eco.buyStock(1).ok && !c.eco.buyItem('levelHoney').ok);
  assert.equal(left, run.gold);
  assert.ok(!c.eco.useItem('levelHoney').ok, '最大では使わない');
  h.level = 2140;
  const before = { ...h };
  assert.equal(honeyPlan(h, B).text, 'Lv 2,140 → 4,498');
  run.limit = { since: 0 };
  assert.match(c.eco.useItem('levelHoney').message, /限界/);
  assert.equal(items.levelHoney, 1);
  run.limit = null;
  assert.ok(c.eco.useItem('levelHoney').ok);
  assert.equal(h.level, 4498);
  assert.equal(h.maxMp, before.maxMp + 2358 * B.battle.levelUp.mp);
  assert.equal(h.mp, before.mp);
  assert.equal(h.mana, before.mana);
  assert.equal(items.levelHoney, 0);
  c.openGoldChest();
  assert.equal(items.levelHoney, 0, '使用後も 2 個目は入らない');
  assert.ok(!c.eco.buyStock(1).ok);
  assert.equal(left, run.gold);
}
{
  const { c, p, h } = heroArena();
  c.openChest();
  c.openRareReward();
  assert.equal(p.consumables.levelHoney, 0, '普通の宝箱やレアスキルのごほうびからは出ない');
  c.openGoldChest();
  c.openGoldChest();
  assert.equal(p.consumables.levelHoney, 1);
  h.level = 9998;
  assert.ok(c.eco.useItem('levelHoney').ok);
  assert.equal(h.level, 9999);
  assert.equal(honeyPlan(h, B).gain, 0);
  for (let level = 1; level < 9999; level++) {
    const plan = honeyPlan({ level }, B);
    assert.equal(plan.gain, Math.ceil((9999 - level) * 3 / 10));
    assert.ok(plan.after <= 9999);
  }
}
{
  const { c, exp, p, h } = heroArena();
  const map = exp.map;
  map.explored.fill(0);
  const visible = map.visible.slice();
  p.baseUpgrades.mapReading = 0;
  p.consumables.dreamMap = 2;
  exp.floorTraps = [{ x: 2, y: 2, revealed: false }];
  exp.stairsRevealed = false;
  assert.ok(!mapReadable(exp));
  assert.ok(c.eco.useItem('dreamMap').ok);
  assert.ok(mapReadable(exp) && map.explored.every(Boolean) && exp.stairsRevealed);
  assert.ok(exp.floorTraps.every((t) => t.revealed));
  assert.deepEqual(map.visible, visible, '敵が見える範囲は変えない');
  assert.ok(!c.eco.useItem('dreamMap').ok);
  exp.startFloor(2);
  assert.ok(!mapReadable(exp) && !p.baseUpgrades.mapReading, '次の階には持ち越さない');
  exp.floorTraps = [];
  assert.ok(c.eco.useItem('dreamMap').ok, '罠がなくても地図を開ける');
  p.baseUpgrades.itemUse = 0;
  h.level = 30;
  for (const id of Object.keys(ITEMS)) {
    p.consumables[id] = 1;
    assert.match(c.eco.useItem(id).message, /道具の心得/);
    assert.equal(p.consumables[id], 1);
  }
}
{
  const old = createDefaultSave();
  old.version = 21;
  old.persistent.consumables = { trapSight: 3, manaVial: 2 };
  old.persistent.baseUpgrades.finCharge = 4;
  const run = old.currentRun;
  Object.assign(run, { seed: 42, entryHero: { level: 9999 }, finGauge: 60,
    merchantStock: { slots: [{ kind: 'item', id: 'trapSight', sold: false }] } });
  const save = importSaveText(JSON.stringify(old));
  writeKeepText(JSON.stringify({ ...old, floor: 2 }));
  for (const s of [save, readKeep(save).data, importSaveText(JSON.stringify(save))]) {
    const items = s.persistent.consumables;
    assert.equal(s.version, SAVE_VERSION);
    assert.equal(items.dreamMap, 3);
    assert.ok(!('trapSight' in items));
    assert.equal(items.manaVial, 2);
    assert.equal(s.currentRun.merchantStock.slots[0].id, 'dreamMap');
    assert.equal(s.currentRun.finGauge, 50, '60 / 120 → 50 / 100');
  }
}
console.log('アイテムと階の控え OK');
