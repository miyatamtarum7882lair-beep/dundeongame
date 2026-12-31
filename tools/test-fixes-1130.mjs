// File: tools/test-fixes-1130.mjs
// 2026-11-30：第 1 段の直し
//   こぼれ技・行動予告（雫を拾うのも予告で）／組み合わせ技の印（二人の間）／組の相方を連れてくる確率／
//   余韻（遠距離攻撃が効かない・危険度 0）／拾い戻しはそのマスだけ／失った能力のアイコン／吸われる瞬間のデバフ表示
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_COMBOS } from '../src/data/girlCombos.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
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
  return { save, exp, c: exp.combat, hero: exp.hero };
}

// ---- 雫を拾うのも、予告で（予告と違う動きをしない）・こぼれ技を構えた子は、拾わずにこぼしに来る ----
{
  const t = setup();
  const g = t.exp.spawnEnemy('nekoMaid', t.hero.tx + 3, t.hero.ty, 30);
  t.c.spills().push({ x: t.hero.tx + 3, y: t.hero.ty + 1, kind: 'exp', exp: 5, units: 1, count: 1, size: 1, born: 0 });
  const tile = withRandom(0, () => t.c.spillSeekPlan(g, 3, { kind: 'move' }));
  assert.ok(tile, '接近の予告なら、拾いに行く予告に変わりうる');
  assert.equal(withRandom(0, () => t.c.spillSeekPlan(g, 3, { kind: 'special', skillId: 'nekoScratch' })), null, '技を予告している子は、拾いに行かない');
  const s = t.exp.spawnEnemy('soleImp', t.hero.tx - 3, t.hero.ty, 30);
  t.c.spills().push({ x: t.hero.tx - 3, y: t.hero.ty + 1, kind: 'exp', exp: 5, units: 1, count: 1, size: 1, born: 0 });
  assert.equal(withRandom(0, () => t.c.spillSeekPlan(s, 3, { kind: 'special', skillId: 'soleTap' })), null, 'こぼれ技を構えた子は、拾わずにこぼしに来る');
  // 予告どおりに動く
  withRandom(0, () => t.c.planIntents());
  const it = g.intent;
  if (it?.kind === 'spillPick') {
    const before = { x: g.tx, y: g.ty };
    withRandom(0, () => t.c.enemyDecide(g, { dist: 3, sees: true }));
    assert.notDeepEqual({ x: g.tx, y: g.ty }, before, '予告「こぼれを拾う」どおり、雫へ歩く');
  }
  assert.ok(g.planned, '予告を決めた子');
}
// ---- 組み合わせ技の印：二人の間 ----
{
  const t = setup();
  const a = t.exp.spawnEnemy('thiefChan', t.hero.tx + 3, t.hero.ty - 1, 30);
  const b = t.exp.spawnEnemy('nekoMaid', t.hero.tx + 3, t.hero.ty + 1, 30);
  const m = t.c.comboMarkTile(a, b);
  assert.ok(m, '構えた子が離れていても、印が出る');
  assert.ok(Math.max(Math.abs(m.x - a.tx), Math.abs(m.y - a.ty)) <= 2 && Math.max(Math.abs(m.x - b.tx), Math.abs(m.y - b.ty)) <= 2, `二人の間（${JSON.stringify(m)}）`);
}
// ---- 組の相方を連れてくる確率 ----
{
  assert.ok(B.girlCombo.invite.pairChance >= 0.6 && B.girlCombo.invite.trioChance >= 0.5);
  assert.ok(GIRL_COMBOS.every((c) => c.invite == null || c.invite > 0));
}
// ---- 余韻：遠距離攻撃が効かない・危険度 0 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('loveBunny', t.hero.tx + 3, t.hero.ty, 30);
  e.noticed = true;
  assert.ok(t.c.threatTarget() > 0);
  t.c.climax.afterglowLeft = 3;
  assert.equal(t.c.threatTarget(), 0, '余韻：危険度 0');
  const mp0 = t.c.hs.mp;
  (t.exp.shots ??= []).push({ owner: e.id, sp: 'loveBunny', fx: e.tx, fy: e.ty, tx: t.hero.tx, ty: t.hero.ty, t: 0, dur: 0.1, power: 1, grow: 0, size: 1, area: 0 });
  t.c.shotsUpdate(0.2);
  assert.equal(t.c.hs.mp, mp0, '余韻：遠距離攻撃が効かない');
}
// ---- 拾い戻しは、そのマスだけ ----
{
  const t = setup();
  const T = { x: t.hero.tx + 2, y: t.hero.ty };
  t.c.spills().push({ x: T.x, y: T.y, kind: 'exp', exp: 5, units: 0, count: 1, size: 1 }, { x: T.x + 1, y: T.y, kind: 'exp', exp: 5, units: 0, count: 1, size: 1 });
  t.save.persistent.baseUpgrades = { ...(t.save.persistent.baseUpgrades ?? {}), reclaim: 1 };
  t.c.spillHeroStep(T.x, T.y);
  assert.equal(t.c.spills().length, 1, 'となりは拾わない');
}
// ---- 失った能力のアイコン・吸われる瞬間のデバフ ----
{
  const t = setup();
  const fx = [];
  t.c.on('fx', (x) => fx.push(x));
  for (const k of ['maxMp', 'guard', 'resist', 'maxMana']) t.c.lossPopup(k, 10, { attr: 'mouth' });
  assert.deepEqual(fx.filter((x) => x.type === 'damage').map((x) => x.style), ['maxMp', 'guard', 'resist', 'maxMana'], 'アイコンつきの数字');
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  fx.length = 0;
  const b = { skillId: 'kdHold', unit: e };
  t.c.conditions.gain('charmBrain', 20);
  t.c.pulseDebuffShow(e, b);
  t.c.pulseDebuffShow(e, b);
  assert.ok(fx.filter((x) => x.type === 'callout' && /%$/.test(x.text)).length <= 1, '同じ % なら、2 回目は出さない');
}
console.log('test-fixes-1130: ok');
