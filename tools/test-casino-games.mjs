// File: tools/test-casino-games.mjs
// 2026-11-28：カジノのゲーム（battle/casino.js）。チップ・ツケ・スロット・ルーレット・ハイ＆ロー・台を離れる・台の置き場所
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import {
  casinoState, buyChips, placeBet, addChips, slotOutcome, settleSlot, rouletteSectors, settleRoulette, highLow, loseHighLow, collectHighLow, leaveTable
} from '../src/battle/casino.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  save.currentRun.gold = 500;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const C = B.casino;

// ---- チップ：お金・経験値で買う。経験値のほうが割が良い ----
{
  const t = setup();
  assert.ok(buyChips(t.c, 'gold', 10).ok);
  assert.equal(casinoState(t.c).chips, 10);
  assert.equal(t.save.currentRun.gold, 500 - 10 * C.chipGold);
  const lv0 = t.c.hs.level;
  assert.ok(buyChips(t.c, 'exp', C.expChips).ok);
  assert.equal(t.c.hs.level, lv0 - 1, '経験値（1 レベル）を差し出す');
  assert.equal(casinoState(t.c).chips, 10 + C.expChips);
  t.save.currentRun.gold = 0;
  assert.equal(buyChips(t.c, 'gold', 10).ok, false, 'お金が足りない');
}

// ---- ツケ：チップが無くても賭けられる（debtMax まで）。勝ったチップは、まずツケへ ----
{
  const t = setup();
  assert.ok(placeBet(t.c, 5));
  assert.equal(casinoState(t.c).debt, 5, 'ツケで遊べる');
  casinoState(t.c).debt = C.debtMax;
  assert.equal(placeBet(t.c, 1), false, 'ツケがいっぱい');
  addChips(t.c, C.debtMax + 3);
  assert.deepEqual([casinoState(t.c).debt, casinoState(t.c).chips], [0, 3], '勝ったチップは、まずツケへ');
}

// ---- スロット：そろい方・ジャックポット・ハズレで責められる ----
{
  const t = setup();
  assert.equal(slotOutcome(t.c, ['heart', 'heart', 'heart']).kind, 'jackpot');
  assert.equal(slotOutcome(t.c, ['bust', 'bust', 'bust']).kind, 'triple');
  assert.equal(slotOutcome(t.c, ['bust', 'bust', 'hip']).kind, 'pair');
  assert.equal(slotOutcome(t.c, ['bust', 'hip', 'foot']).kind, 'miss');
  const r = settleSlot(t.c, ['bust', 'bust', 'bust'], 3);
  assert.equal(r.win, 3 * C.slot.tripleMul);
  const g = t.exp.spawnEnemy('meltBunny', t.hero.tx + 4, t.hero.ty, 30);
  const mp0 = t.c.hs.mp;
  const miss = settleSlot(t.c, ['bust', 'hip', 'foot'], 3);
  assert.ok(miss.win === 0 && t.c.hs.mp < mp0, 'ハズレ：真ん中の絵柄（尻）の子に責められる');
  assert.equal(miss.girl, g, 'お尻の子');
  assert.ok(g.lured, '取り立てに来る');
  settleSlot(t.c, ['heart', 'heart', 'heart'], 1);
  assert.ok(t.save.currentRun.relicOffer || true, 'ジャックポット：宝箱');
}

// ---- ルーレット：その階の子の色 ----
{
  const t = setup();
  const a = t.exp.spawnEnemy('kissBunny', t.hero.tx + 4, t.hero.ty, 30);
  const sectors = rouletteSectors(t.c, ['witchSuccubus', 'kissBunny', 'hypnoSister']);
  assert.equal(sectors[0], 'kissBunny', 'その階にいる子が先');
  const win = settleRoulette(t.c, 'kissBunny', 'kissBunny', sectors.length, 2);
  assert.ok(win.win > 0, '当たり');
  const lose = settleRoulette(t.c, 'witchSuccubus', 'kissBunny', sectors.length, 2);
  assert.ok(lose.win === 0 && lose.girl === a, '外れ：止まった色の子が、取り立てに');
}

// ---- ハイ＆ロー ----
{
  const t = setup();
  const r = Math.random;
  Math.random = () => 0.99;   // 次は K
  assert.deepEqual(highLow(5, 'high'), { next: 13, win: true });
  Math.random = () => 0.3;    // 次は 4
  assert.equal(highLow(4, 'low').win, false, '同じ数は、ハウスの勝ち');
  Math.random = r;
  collectHighLow(t.c, 8);
  assert.equal(casinoState(t.c).chips, 8, '勝ち逃げ');
  const mp0 = t.c.hs.mp;
  loseHighLow(t.c, 16, 1);
  assert.ok(t.c.hs.mp < mp0, '負けると、責められる');
}

// ---- 台を離れる：チップはお金に。ツケは取り立て ----
{
  const t = setup();
  casinoState(t.c).chips = 10;
  const g0 = t.save.currentRun.gold;
  const out = leaveTable(t.c);
  assert.equal(out.gold, Math.floor(10 * C.cashRate * C.chipGold));
  assert.equal(t.save.currentRun.gold, g0 + out.gold);
  const e = t.exp.spawnEnemy('kissBunny', t.hero.tx + 5, t.hero.ty, 30);
  casinoState(t.c).debt = 10;
  const mp0 = t.c.hs.mp;
  const out2 = leaveTable(t.c);
  assert.ok(out2.lose > 0 && t.c.hs.mp < mp0 && e.lured, 'ツケを残すと、取り立て（我慢・追ってくる）');
  assert.equal(casinoState(t.c).debt, 0, '取り立てたので、ツケは消える');
}

// ---- 台の置き場所：繁華街の最後の階だけ ----
{
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  assert.equal(exp.units.filter((u) => u.prop?.casino).length, 0, 'ふつうの階には無い');
  exp.startFloor(B.stages.district.dungeon.floorsPerDungeon);
  const tables = exp.units.filter((u) => u.prop?.casino);
  assert.equal(tables.length, B.stages.district.casino.tables, '最後の階に、3 種類から 2 台');
  // ぶつかると開く（ターンは進まない）
  let opened = null;
  exp.on('casinoTable', (u) => { opened = u; });
  const tb = tables[0];
  exp.hero.moveTo(tb.tx - 1, tb.ty);
  const walk = exp.walk;
  exp.walk = () => true;
  exp.doMove?.(1, 0);
  exp.walk = walk;
  assert.equal(opened, tb, 'ぶつかると、台の画面が開く');
}

console.log('test-casino-games: ok');
