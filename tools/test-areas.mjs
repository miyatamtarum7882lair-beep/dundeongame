// File: tools/test-areas.mjs
// 2026-11-30：ステージの特別な区画（battle/combatAreas.js）：地下のクラブの大ステージ・雨の裏通りの粘液の溜まり場
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { DECO } from '../src/dungeon/tiles.js';

function enter(terrain) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: null };
  freshDreamHero(save);
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  save.currentRun.nextTerrain = terrain;
  save.currentRun.nextExit = 'night';
  const r = Math.random;
  let first = true;
  Math.random = () => { if (first) { first = false; return 0.999; } return r(); };
  try { exp.startFloor(2); } finally { Math.random = r; }
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  exp.map.isVisible = () => true;
  return { save, exp, c, hero: exp.hero };
}
const heroTo = (exp, x, y) => { exp.hero.tx = x; exp.hero.ty = y; exp.hero.fromX = x; exp.hero.fromY = y; exp.refresh(); };

// ---- 生成：雨の裏通りには粘液の溜まり場、クラブのステージは大きい ----
{
  let pools = 0;
  for (let s = 1; s <= 8; s++) {
    const g = generateFloor(s * 7919, 2, B, {}, {}, null, 'district', null, { terrain: 'rain' });
    const n = g.deco.filter((d) => d === DECO.SLIME).length;
    if (n) pools += 1;
    const info = g.info ?? g.district?.info ?? null;
    void info;
  }
  assert.ok(pools >= 6, `粘液の溜まり場がある（${pools}/8）`);
  const g = generateFloor(4242, 2, B, {}, {}, null, 'district', null, { terrain: 'club' });
  const st = g.deco.filter((d) => d === DECO.CSTAGE).length;
  assert.ok(st >= 36, `大ステージ（${st} マス）`);
}
// ---- 粘液の溜まり場 ----
{
  const { exp, c, hero } = enter('rain');
  const pools = exp.district?.info?.rain?.pools ?? [];
  assert.ok(pools.length >= 1, '溜まり場の情報');
  const p = pools[0];
  for (const u of exp.units.filter((u) => u.kind === 'enemy')) exp.units.splice(exp.units.indexOf(u), 1);
  const t = p.tiles[0];
  heroTo(exp, t.x, t.y);
  assert.ok(c.onSlime(hero.tx, hero.ty));
  const fx = [];
  c.on('fx', (f) => fx.push(f));
  c.areaStep(t.x, t.y);
  assert.ok(fx.some((f) => f.type === 'callout' && /粘液の溜まり場/.test(f.text)), '踏むと知らせる');
  assert.equal(c.areaSpillAdd(), B.areas.rain.slime.spillAdd, '上にいると、こぼれやすい');
  const mp0 = c.hs.mp;
  const n0 = exp.units.filter((u) => u.kind === 'enemy').length;
  c.areaTurn();
  assert.ok(c.hs.mp < mp0, '我慢が削れる');
  assert.ok(exp.units.filter((u) => u.kind === 'enemy').length > n0 && p.spawned, '粘液の子が這い出てくる');
  const goo = exp.units.find((u) => u.speciesId === B.areas.rain.slime.spawn);
  if (goo && c.onSlime(goo.tx, goo.ty)) assert.ok(c.areaPowerMul(goo) > 1, '溜まり場の上の子は強い');
  const n1 = exp.units.filter((u) => u.kind === 'enemy').length;
  c.areaTurn();
  assert.equal(exp.units.filter((u) => u.kind === 'enemy').length, n1, '這い出るのは 1 回');
}
// ---- 大ステージ ----
{
  const { exp, c, hero } = enter('club');
  const st = exp.district?.info?.club?.stage;
  assert.ok(st && st.w >= 10 && st.h >= 3, '大ステージ');
  for (const u of exp.units.filter((u) => u.kind === 'enemy')) exp.units.splice(exp.units.indexOf(u), 1);
  const dancer = exp.spawnEnemy('sexyBunny', st.x + 1, st.y + 1, 30);
  assert.ok(c.onClubStage(dancer.tx, dancer.ty) && c.areaPowerMul(dancer) > 1, 'ステージの上の子は強い');
  // ステージの前（ステージの上の端から 2 マス上）
  heroTo(exp, st.x + Math.floor(st.w / 2), st.y - 2);
  const fx = [];
  c.on('fx', (f) => fx.push(f));
  const mp0 = c.hs.mp;
  for (let i = 0; i < B.areas.club.show.every; i++) c.areaTurn();
  assert.ok(fx.some((f) => f.type === 'callout' && /ショータイム/.test(f.text)), 'ショータイム');
  assert.ok(c.hs.mp < mp0 && c.conditions.has('gazeLocked'), '見とれて、我慢が削れる');
  // 舞台に上げられる
  heroTo(exp, st.x + 3, st.y + 1);
  c.areaStep(hero.tx, hero.ty);
  assert.ok(fx.some((f) => f.type === 'callout' && /舞台に、上げられた/.test(f.text)), '舞台に上げられた');
  assert.equal(c.areaSpillAdd(), B.areas.club.onStage.spillAdd);
}
console.log('test-areas: ok');
