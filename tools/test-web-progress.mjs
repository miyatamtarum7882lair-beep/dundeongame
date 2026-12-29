// File: tools/test-web-progress.mjs
// 2026-12-09：スキルウェブが進んだ演出（ui/webProgress.js・webProgressToast.js・webRecapView.js）
//   ・戦闘で進むと webProgress が出て、前と後の開き具合から、新しく開いたノードが分かる（音はノードだけなら webStep）
//   ・冒険の始めの snapshot と比べて、進んだ数が合う
//   ・並べ方（lineages.js の席）を変えても、全体図の位置が作り直せて、進んだノードの位置がすべて取れる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { SYNTH } from '../src/core/audio.js';
import { WEB_SLOTS } from '../src/data/lineages.js';
import { webSnapshot, webSnapshotAll, webDiff, webTotalOf, orderFromCenter, webLapSize } from '../src/battle/webProgress.js';
import { layoutFor } from '../src/data/webLayout.js';
import { buildWebWorld } from '../src/ui/webWorld.js';

for (const id of ['webStep', 'webRecap']) {
  assert.ok(SE_TABLE[id], `表に ${id}`);
  assert.equal(typeof SYNTH[SE_TABLE[id].synth], 'function', `合成音 ${id}`);
}

function setup() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  const ev = { prog: [], se: [] };
  exp.combat.on('webProgress', (x) => ev.prog.push(x));
  exp.combat.on('se', (s) => ev.se.push(s.id));
  return { save, exp, c: exp.combat, hero: exp.hero, ev };
}

// ---- 戦闘：少し進む → 知らせ。新しく開いたノードだけ ----
{
  const t = setup();
  const start = webSnapshotAll(t.save.persistent, B);
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.treeGain(e, { charm: 30, cruel: 0, tease: 0 }, e);
  const x = t.ev.prog.find((p) => p.speciesId === 'kissDevil');
  assert.ok(x, '進んだら webProgress');
  const d = webDiff(x.before, x.after, 'kissDevil');
  assert.ok(d.gained > 0 && d.fresh.length === d.gained, `新しく開いたノード ${d.gained}`);
  for (const id of d.fresh) assert.ok(layoutFor('kissDevil').byId[id], `ノードの位置がある：${id}`);
  assert.ok(!t.ev.se.includes('webNode'), 'ノードだけなら、重い音は鳴らさない（右上の知らせが webStep を鳴らす）');
  const order = orderFromCenter('kissDevil', d.fresh);
  const r = (id) => Math.hypot(layoutFor('kissDevil').byId[id].x, layoutFor('kissDevil').byId[id].y);
  for (let i = 1; i < order.length; i++) assert.ok(r(order[i - 1]) <= r(order[i]), '中央に近い順');

  // 2 回目：前の知らせのあとから数える
  t.ev.prog.length = 0;
  t.c.treeGain(e, { charm: 0, cruel: 30, tease: 0 }, e);
  const y = t.ev.prog.find((p) => p.speciesId === 'kissDevil');
  const d2 = webDiff(y.before, y.after, 'kissDevil');
  assert.ok(d2.fresh.every((id) => !x.after.ids.includes(id)), '前に光ったノードは、もう光らせない');

  // 冒険の終わり：始めと比べた数 = 知らせの合計（このテストでは kissDevil だけ。中央が開くと仲間にも伝わるので、全員で数える）
  const end = webSnapshotAll(t.save.persistent, B);
  const gained = Object.keys(end).reduce((n, id) => n + webDiff(start[id], end[id], id).gained, 0);
  const tot = Object.keys(end).reduce((n, id) => n + webTotalOf(end[id], id) - webTotalOf(start[id], id), 0);
  assert.equal(gained, tot, '進んだ数と、合計の差が合う');
  assert.ok(gained >= d.gained + d2.gained, '冒険の終わりの数');
}

// ---- 周をまたいだ：新しい周のノードを光らせ、1 周分を足して数える ----
{
  const size = webLapSize('kissDevil');
  const before = { laps: 0, ids: ['c'] };
  const after = { laps: 1, ids: ['c'] };
  const d = webDiff(before, after, 'kissDevil');
  assert.equal(d.lapUp, 1);
  assert.equal(d.gained, size, '1 周分');
}

// ---- 中央まで一気に：ブリッジ・中央の音は、いつも通り ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.treeGain(e, { charm: 999, cruel: 999, tease: 999 }, e);
  assert.ok(t.ev.se.includes('webCore'), '中央：webCore');
  const x = t.ev.prog.find((p) => p.speciesId === 'kissDevil');
  assert.equal(x.rank, 3);
  assert.ok(webSnapshot(t.save.persistent, 'kissDevil', B).ids.length > 20);
}

// ---- 並べ方を変えても：全体図を作り直せて、どの子の位置も数で取れる ----
{
  const saved = [...WEB_SLOTS];
  try {
    WEB_SLOTS.reverse();
    const moved = WEB_SLOTS.splice(0, 3);
    WEB_SLOTS.push(...moved);
    const w = buildWebWorld();
    const ok = (v) => Number.isFinite(v);
    const { worldSlots } = await import('../src/battle/webWorldLayout.js');
    assert.ok(w.places.length === worldSlots().length && worldSlots().length > saved.length, '席の数は同じ（系統の席＋系統の外の区画）');
    for (const pl of w.places) {
      assert.ok(ok(pl.x) && ok(pl.y), `位置：${pl.seed}`);
      assert.ok(pl.x >= w.bounds.minX && pl.x <= w.bounds.maxX && pl.y >= w.bounds.minY && pl.y <= w.bounds.maxY, `範囲の中：${pl.seed}`);
    }
    for (const lin of Object.keys(w.cores)) assert.ok(ok(w.cores[lin].x) && ok(w.cores[lin].y), `系統の真ん中：${lin}`);
  } finally {
    WEB_SLOTS.splice(0, WEB_SLOTS.length, ...saved);
  }
}

console.log('web progress: ok');
