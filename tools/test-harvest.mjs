// File: tools/test-harvest.mjs
// 2026-11-30：最後まで搾り取る（battle/combatHarvest.js）
//   最後のドレインは、レベル 3 分の 1・好きな能力もいっしょに／身体検査／搾り出し（何も無ければ、強いデバフ）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { setTrainLv, trainLv } from '../src/battle/heroTrain.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800, startLevel: 3000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.map.explored?.fill(1);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, p: save.persistent, exp, c: exp.combat, hero: exp.hero };
}

// ---- 最後のドレイン：レベルは 3 分の 1・好きな能力も ----
{
  assert.ok(Math.abs(B.expDensity.finalLevelRate - 0.05 / 3) < 0.001, 'レベルは 3 分の 1');
  const t = setup();
  t.p.rp = 1000;
  const thief = t.exp.spawnEnemy('thiefChan', t.hero.tx + 1, t.hero.ty, 30);
  assert.equal(t.c.harvestTasteOf(thief), 'rp', 'シーフは雪辱ポイント');
  t.c.finalHarvest([{ unit: thief }]);
  assert.ok(t.p.rp < 1000, `雪辱ポイントも吸われる（${t.p.rp}）`);
  // 好きな能力が無ければ、いちばん多く残っているもの
  t.p.rp = 0;
  setTrainLv(t.p, 'maxMp', 30);
  const pick = t.c.harvestPick(thief);
  assert.deepEqual(pick, { kind: 'mpMax', attr: null }, '残っているものを狙う');
  t.c.finalHarvest([{ unit: thief }]);
  assert.ok(trainLv(t.p, 'maxMp') < 30, '我慢の最大値を吸われる');
  // 系統ごと
  const bunny = t.exp.spawnEnemy('bigHipBunny', t.hero.tx - 1, t.hero.ty, 30);
  assert.equal(t.c.harvestTasteOf(bunny), 'guard');
}
// ---- 身体検査 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('soleImp', t.hero.tx + 2, t.hero.ty, 30);
  assert.equal(t.c.inspectTick(), null, 'レベルが高いうちは、調べない');
  t.c.hs.level = 100;   // 3000 の 5% = 150 より下
  t.p.rp = 3000;
  setTrainLv(t.p, 'maxMp', 2);
  const fx = [];
  t.c.on('fx', (x) => fx.push(x));
  const r = t.c.inspectTick();
  assert.deepEqual(r, { kind: 'rp', attr: null }, 'いちばん多く残っている能力を見つける');
  assert.ok(fx.some((x) => x.type === 'callout' && /身体検査/.test(x.text) && x.wobble === 0), '揺らさない札で知らせる');
  assert.equal(t.c.inspectTick(), null, '毎ターンは調べない');
  void e;
}
// ---- 搾り出し ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('soleImp', t.hero.tx + 1, t.hero.ty, 30);
  assert.equal(withRandom(0, () => t.c.squeezeIntent(e, 1)), null, 'レベルが高いうちは、構えない');
  t.c.hs.level = 100;
  t.p.rp = 2000;
  t.p.resistances.mouth = 40;
  setTrainLv(t.p, 'guard.hip', 20);
  const it = withRandom(0, () => t.c.squeezeIntent(e, 1));
  assert.ok(it?.squeeze && e.squeeze, '構える（予告）');
  assert.equal(t.c.squeezeAct(e, 1), null);
  assert.ok(e.squeeze, '構えたターンは、まだ撃たない');
  t.exp.turnCount = (t.exp.turnCount ?? 0) + 1;
  const lv0 = t.c.hs.level;
  const rp0 = t.p.rp;
  t.c.squeezeAct(e, 1);
  assert.equal(t.c.hs.level, lv0, 'レベルは、こぼれない');
  assert.ok(t.p.rp < rp0 || t.p.resistances.mouth < 40 || trainLv(t.p, 'guard.hip') < 20, '能力がこぼれる');
  const kinds = new Set(t.c.spills().map((s) => s.kind));
  assert.ok(['rp', 'resist', 'guard'].some((k) => kinds.has(k)), `床に能力の雫（${[...kinds].join(',')}）`);
  // 何も残っていない：強いデバフ
  const u = setup();
  const g = u.exp.spawnEnemy('soleImp', u.hero.tx + 1, u.hero.ty, 30);
  u.c.hs.level = 100;
  u.p.rp = 0;
  for (const a of Object.keys(u.p.resistances)) u.p.resistances[a] = 0;
  withRandom(0, () => u.c.squeezeIntent(g, 1));
  u.exp.turnCount = (u.exp.turnCount ?? 0) + 1;
  u.c.squeezeAct(g, 1);
  assert.ok(u.c.conditions.has('limp') && u.c.conditions.has('weakExposed'), '空っぽ：骨抜き・弱点むき出し');
  // 離れていれば、空振り
  const w = setup();
  const h = w.exp.spawnEnemy('soleImp', w.hero.tx + 1, w.hero.ty, 30);
  w.c.hs.level = 100;
  w.p.rp = 2000;
  withRandom(0, () => w.c.squeezeIntent(h, 1));
  w.exp.turnCount = (w.exp.turnCount ?? 0) + 1;
  w.c.squeezeAct(h, B.harvest.squeeze.range + 2);
  assert.equal(w.p.rp, 2000, '離れていれば、空振り');
}
console.log('test-harvest: ok');
