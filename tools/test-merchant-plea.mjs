// File: tools/test-merchant-plea.mjs
// 2026-12-23：行商ちゃんの引き止め（src/ui/merchantPlea.js）：何も買わずに閉じたときだけ・1 つの階で 1 回・お金が無ければ気づかう言葉・買えるものがあるかの判定
import assert from 'node:assert/strict';
import fs from 'node:fs';
globalThis.localStorage ??= { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { merchantPlea, PLEA_LINES, BROKE_LINES } = await import('../src/ui/merchantPlea.js');
const { Economy } = await import('../src/battle/economy.js');
const { CAST_STYLE } = await import('../src/data/girlLooks.js');

function setup() {
  const npc = { kind: 'npc', speciesId: 'merchant' };
  const s = { npc, said: [], anim: [], timers: [] };
  s.combat = { bound: null, defeated: null, speak: (u, l) => s.said.push([u, l]), emit: (id, o) => s.anim.push([id, o]) };
  s.exploration = { units: [npc] };
  s.close = (o = {}) => merchantPlea({ npc, bought: false, affordable: true, combat: s.combat, exploration: s.exploration, later: (sec, fn) => s.timers.push(fn), random: () => 0, ...o });
  s.run = () => { for (const fn of s.timers.splice(0)) fn(); };
  return s;
}

{ // 買えるのに、何も買わなかった：両手を合わせて、お願いする。2 回めは言わない
  const s = setup();
  assert.equal(s.close(), 'plea');
  assert.equal(s.said.length, 0, '店を閉じて、ひと呼吸おいてから');
  s.run();
  assert.deepEqual(s.said, [[s.npc, PLEA_LINES[0]]]);
  assert.equal(s.anim.length, 1);
  assert.deepEqual([s.anim[0][0], s.anim[0][1].unit, s.anim[0][1].tag], ['anim', s.npc, 'beg']);
  assert.ok(s.anim[0][1].sec > 1, '読めるあいだ、姿を見せる');
  assert.equal(s.close(), null);
}
{ // お金が足りない：姿は出さず、気づかう言葉
  const s = setup();
  assert.equal(s.close({ affordable: false }), 'broke');
  s.run();
  assert.deepEqual([s.said, s.anim], [[[s.npc, BROKE_LINES[0]]], []]);
}
{ // 買った：言わない。そのあと、見るだけで閉じても、その階では言わない
  const s = setup();
  assert.equal(s.close({ bought: true }), null);
  assert.equal(s.close(), null);
  assert.equal(s.close({ npc: undefined }), null, '相手がいない（デバッグで店だけ開いた）');
}
for (const off of [(s) => { s.exploration.units = []; }, (s) => { s.combat.bound = {}; }, (s) => { s.combat.defeated = {}; }]) {   // その間に、階を移った・つかまった・負けた
  const s = setup();
  s.close(); off(s); s.run();
  assert.deepEqual([s.said, s.anim], [[], []]);
}
{ // 買えるものがあるか
  const e = { run: { gold: 0 }, price: (base) => base * 2, itemFull: Economy.prototype.itemFull, canBuyAny: Economy.prototype.canBuyAny };
  let slots = [{ kind: 'heal', base: 30 }, { kind: 'item', id: 'manaVial', base: 10 }];
  let restore = { used: false, n: 0, price: 5 };
  e.merchantStock = () => slots; e.restoreInfo = () => restore;
  assert.equal(e.canBuyAny(), false);
  e.run.gold = e.price(10);
  assert.equal(e.canBuyAny(), true);
  e.run.honeyTaken = true;
  slots = [{ kind: 'item', id: 'levelHoney', base: 10 }];
  assert.equal(e.canBuyAny(), false, '蜜は使用後にもう 1 個買えない');
  slots = [{ kind: 'item', base: 10, sold: true }];
  assert.equal(e.canBuyAny(), false, '売り切れは数えない');
  restore = { used: false, n: 3, price: 5 };
  assert.equal(e.canBuyAny(), true, '力を呼び戻す');
  restore = { used: true, n: 3, price: 5 };
  assert.equal(e.canBuyAny(), false, 'この階では、もう済み');
}
// いま使っている髪型のシートに、この姿のコマがある
assert.ok(JSON.parse(fs.readFileSync(new URL(`../public/assets/sprites/gyousyoumaid.${CAST_STYLE.gyousyoumaid}.json`, import.meta.url))).tags.beg);
console.log('merchant plea: ok');
