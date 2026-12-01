// File: tools/test-stage4-maids.mjs
// 2026-12-01：ステージ 4 のメイドの 3 人（battle/girls/stage4/）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { weaponGone } from '../src/battle/heroBonus.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.hero.setDir(1, 0);
  exp.refresh();
  const c = exp.combat;
  c.offerChoice = () => false;
  c.evadeChance = () => 0;
  c.telegraphDodged = () => false;
  return { save, exp, c, hero: exp.hero, run: save.currentRun };
}
const play = (c) => { for (let i = 0; i < 600 && c.director.busy(); i++) c.director.update(0.05); };

// ---- ネコメイド：武器を奪って素手に。叩くと落とし、踏めば取り戻せる。ランクが下がる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('brattyMaid', t.hero.tx + 1, t.hero.ty, 30);
  e.hp = e.maxHp = 1e9;
  withRandom(0.5, () => { t.c.useSkill(e, 'bmSteal', {}); play(t.c); });
  assert.equal(t.run.hero.stolenBy, e.id, '武器を奪われた');
  assert.ok(weaponGone(t.save), '素手になる');
  assert.equal(t.c.gearCount('catToy'), 1, '猫じゃらしを持たされる');
  assert.ok(t.c.meter('brattyMaid.rank') >= 2, 'ご主人様ランクが下がる');
  assert.ok(GIRL_KITS.brattyMaid.act.call(t.c, e), '奪ったあとは逃げる');
  // 叩くと、ときどき落とす
  withRandom(0.1, () => GIRL_KITS.brattyMaid.damaged.call(t.c, e, 10));
  const pk = t.exp.pickups.find((p) => p.kind === 'myWeapon');
  assert.ok(pk && t.run.hero.stolenBy == null && weaponGone(t.save), '武器を落とした（拾うまで素手）');
  t.exp.checkPickup(pk.x, pk.y);
  assert.ok(!weaponGone(t.save), '踏んで、取り戻した');
  assert.equal(t.c.gearCount('catToy'), 0, '猫じゃらしは外れる');
}
// ---- ネコメイド：取りに来て？ 拾いに乗ると、そのまま捕まる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('brattyMaid', t.hero.tx + 2, t.hero.ty, 30);
  t.run.hero.stolenBy = e.id;
  GIRL_KITS.brattyMaid.skillHit.call(t.c, e, { skillId: 'bmBait' });
  const pk = t.exp.pickups.find((p) => p.kind === 'myWeapon' && p.bait === e.id);
  assert.ok(pk, '罠の武器が置かれた');
  t.hero.moveTo(pk.x, pk.y);
  t.exp.checkPickup(pk.x, pk.y);
  assert.ok(!weaponGone(t.save) && t.c.bound, '取り戻したが、そのまま捕まった');
}
// ---- 濡れたメイド：投げキッスの落ちたマスが濡れる。絞り終わると、濡れ度のぶんこぼれる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('wetMaid', t.hero.tx + 3, t.hero.ty, 30);
  GIRL_KITS.wetMaid.shotLand.call(t.c, e, { sp: 'wetMaid', tx: t.hero.tx, ty: t.hero.ty + 1 });
  assert.ok(t.c.terrainAt(t.hero.tx, t.hero.ty + 1, 'slick').length, '落ちたマスが濡れた床になる');
  for (let i = 0; i < 8; i++) GIRL_KITS.wetMaid.shotHit.call(t.c, e);
  assert.ok(t.c.meter('wetMaid.wet') >= 60, '当たるたびに濡れる');
  assert.ok(GIRL_KITS.wetMaid.bindMul.call(t.c, e, { skillId: 'wmSqueeze' }) > 1.5, '絞りは、濡れ度のぶん強い');
  const s0 = t.c.spills().length;
  GIRL_KITS.wetMaid.bindEnd.call(t.c, e, { skillId: 'wmSqueeze' }, 'escape');
  assert.ok(t.c.spills().length > s0 && t.c.meter('wetMaid.wet') === 0, '絞り終わると、こぼれて濡れ度は 0');
}
// ---- たくし上げのメイド：太ももの間に落ちた雫は拾えない。倒すと拾える ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('skirtMaid', t.hero.tx + 1, t.hero.ty, 30);
  for (let i = 0; i < 2; i++) GIRL_KITS.skirtMaid.skillHit.call(t.c, e, { skillId: 'smPeek' });
  assert.ok(t.c.meter('skirtMaid.peek') >= 30 && t.c.conditions.has('gazeLocked'), 'たくし上げが高いと、見とれる');
  t.c.spillFrom(e, 2, { near: true, noCallout: true });
  GIRL_KITS.skirtMaid.bindSecond.call(t.c, e, { skillId: 'smThigh' });
  const locked = t.c.spills().filter((s) => s.lockedBy === e.id);
  assert.ok(locked.length > 0, '太ももの間に落ちた');
  const s = locked[0];
  assert.equal(t.c.spillHeroStep(s.x, s.y), false, '主人公は拾えない');
  e.hp = 0;
  GIRL_KITS.skirtMaid.killed.call(t.c, e);
  assert.ok(t.c.spillHeroStep(s.x, s.y), '倒すと、拾える');
}
console.log('test-stage4-maids: ok');
