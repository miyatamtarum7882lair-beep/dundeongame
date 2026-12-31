// File: tools/test-floor-traps.mjs
// 床のトラップ（docs/traps.md・data/floorTraps.js・battle/combatFloorTraps.js）
//   20 種類（良い効果 3 割・悪い効果とイベント 7 割）。踏むまで分からない。夢の地図で見える
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { FLOOR_TRAPS, FLOOR_TRAP_IDS, GOOD_TRAP_IDS, BAD_TRAP_IDS } from '../src/data/floorTraps.js';
import { ITEMS } from '../src/data/shopCatalog.js';
import { STATUSES } from '../src/data/conditioning.js';

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 400, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}

// ---- 21 種類（2026-12-01：ハートの檻を足した）・良い効果 6 ----
assert.equal(FLOOR_TRAP_IDS.length, 21, '21 種類');
assert.equal(GOOD_TRAP_IDS.length, 6, '良い効果 6（3 割）');
assert.equal(BAD_TRAP_IDS.length, 15, '悪い効果とイベント 15');
assert.ok(BAD_TRAP_IDS.filter((id) => FLOOR_TRAPS[id].event).length >= 4, 'イベントがある');
assert.equal(B.floorTraps.goodRate, 0.25);   // 2026-12-01：悪い罠を多く

// ---- 階に隠れている。踏むまで分からない ----
{
  const t = setup();
  const list = t.exp.floorTraps;
  assert.ok(list.length >= B.floorTraps.perFloor.min, `階にトラップがある（${list.length}）`);
  assert.ok(list.every((k) => !k.revealed), 'はじめは見えない');
  assert.ok(list.every((k) => FLOOR_TRAPS[k.id]), '中身がある');
  const start = t.exp.floorStart;
  assert.ok(list.every((k) => Math.abs(k.x - start.x) + Math.abs(k.y - start.y) >= B.floorTraps.minStartDist), '来た階段のそばには置かない');
  // たくさんの階で、良い効果が、およそ goodRate（ぶれは 0.1 まで。階が少ないと、たまたま外れて落ちる）
  let good = 0;
  let all = 0;
  for (let i = 0; i < 110; i++) {
    t.exp.startFloor(1);
    for (const k of t.exp.floorTraps) { all++; if (FLOOR_TRAPS[k.id].good) good++; }
  }
  assert.ok(Math.abs(good / all - B.floorTraps.goodRate) < 0.1, `良い効果の割合 ${(good / all).toFixed(2)}`);
}

// ---- 夢の地図 ----
{
  const t = setup();
  assert.ok(ITEMS.dreamMap, '夢の地図');
  t.save.persistent.consumables.dreamMap = 1;
  const r = t.c.eco.useItem('dreamMap');
  assert.ok(r.ok, r.message);
  assert.ok(t.exp.floorTraps.every((k) => k.revealed), 'すべて見える');
  t.save.persistent.consumables.dreamMap = 1;
  assert.equal(t.c.eco.canUseItem('dreamMap'), false, '同じ階で 2 度は使えない');
}

// ---- 踏むと 1 回だけ効いて消える ----
{
  const t = setup();
  const k = { x: t.hero.tx + 1, y: t.hero.ty, id: 'healSpring', revealed: false };
  t.exp.floorTraps = [k];
  const mp = t.c.hs.mp;
  assert.ok(t.c.stepFloorTrap(k.x, k.y));
  assert.ok(t.c.hs.mp > mp, '癒やしの泉：MP が回復');
  assert.equal(t.exp.floorTraps.length, 0, '踏んだら消える');
  assert.equal(t.c.stepFloorTrap(k.x, k.y), false);
}

// ---- 20 種類すべて、踏める（エラーにならない）。悪い効果は脱出のクリック数を変えない状態だけ ----
for (const id of FLOOR_TRAP_IDS) {
  const t = setup();
  t.exp.units = t.exp.units.filter((u) => u.kind === 'hero');
  const g = t.exp.spawnEnemy('kissDevil', t.hero.tx + 4, t.hero.ty, 30);
  if (g) g.lured = false;
  const statuses = new Set((t.save.currentRun.heroStatus?.statuses ?? []).map((s) => s.id));
  t.c.triggerFloorTrap({ x: t.hero.tx, y: t.hero.ty, id });
  assert.ok(t.logs.some((l) => l.kind === (FLOOR_TRAPS[id].good ? 'floorTrapGood' : 'floorTrapBad')), `${id}：ログ`);
  for (const s of t.save.currentRun.heroStatus?.statuses ?? []) {
    if (statuses.has(s.id)) continue;
    assert.ok(!STATUSES[s.id]?.mult?.escapeNeed, `${id}：${s.id} は脱出のクリック数を変えない`);
  }
}

// ---- 悪い効果・イベント：女の子に負けるきっかけ ----
{
  const t = setup();
  t.exp.units = t.exp.units.filter((u) => u.kind === 'hero');
  const g = t.exp.spawnEnemy('kissDevil', t.hero.tx + 6, t.hero.ty, 30);
  g.lured = false;
  t.c.triggerFloorTrap({ id: 'alarmBell' });
  assert.equal(g.lured, true, '呼び鈴：居場所を知られる');
  const n0 = t.exp.units.filter((u) => u.kind === 'enemy').length;
  t.c.triggerFloorTrap({ id: 'summonCircle' });
  t.c.triggerFloorTrap({ id: 'lostGirl' });
  assert.ok(t.exp.units.filter((u) => u.kind === 'enemy').length >= n0 + 1, '召喚陣・迷子：女の子が出る');
  t.c.triggerFloorTrap({ id: 'pitfall' });
  assert.ok(t.c.conditions.has('pinned'), '蜜壺の穴：動けない');
  assert.ok(t.save.currentRun.trapPit, '蜜壺の穴：はまっているあいだ、毎ターンこぼれる');
}
{
  const t = setup();
  t.exp.units = t.exp.units.filter((u) => u.kind === 'hero');
  t.c.triggerFloorTrap({ id: 'mimicChest' });
  assert.ok(t.c.bound, '怪しい宝箱：中の女の子に、そのまま捕まる');
}
{
  const t = setup();
  t.exp.units = t.exp.units.filter((u) => u.kind === 'hero');
  // 主人公から離れた、歩いて行ける、まわりの空いた床に女の子を置く（閉じた牢の中の子の所へは、飛ばないので）
  let spot = null;
  for (let y = 0; y < t.exp.map.h && !spot; y++) for (let x = 0; x < t.exp.map.w && !spot; x++) {
    const d = Math.max(Math.abs(x - t.hero.tx), Math.abs(y - t.hero.ty));
    if (d >= 4 && d <= 10 && t.exp.map.isWalkable(x, y) && t.exp.walkableFromHero(x, y) && !t.exp.unitAt(x, y) && t.c.freeTilesAround(x, y, 1, 1, true).length >= 3) spot = { x, y };
  }
  const g = t.exp.spawnEnemy('peachGal', spot.x, spot.y, 30);
  t.c.triggerFloorTrap({ id: 'warp' });
  assert.ok(Math.max(Math.abs(g.tx - t.hero.tx), Math.abs(g.ty - t.hero.ty)) <= 1, '誘いの転移陣：女の子のすぐそばへ');
}

console.log('floor traps: ok');
