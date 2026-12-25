// File: tools/test-trap-harvest.mjs
// 2026-12-01：罠の作り直し・口づけの像・おっぱいダイブ（battle/combatTrapHarvest.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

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
  exp.floorTraps = [];
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 6; y < exp.map.h - 6 && !s; y++) for (let x = 6; x < exp.map.w - 6 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.hero.setDir(1, 0);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const H = B.trapHarvest;

// ---- ハートの檻：動けない・弾が飛んでくる・時間で解ける ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 4, t.hero.ty + 4, 30);
  t.exp.floorTraps = [{ x: t.hero.tx, y: t.hero.ty, id: 'heartCage', revealed: false }];
  t.c.stepFloorTrap(t.hero.tx, t.hero.ty);
  assert.ok(t.c.trapCaged(), '檻にかかった');
  assert.ok(e.lured, '階じゅうに知られる');
  assert.equal(t.c.trapMoveCheck(), 'block', '檻のあいだは歩けない');
  const mp0 = t.c.hs.mp;
  for (let i = 0; i < 40; i++) { t.c.trapRealtime(0.1); t.c.shotsUpdate(0.1); }
  assert.ok(t.c.hs.mp < mp0, '檻の弾で、我慢が削られる');
  for (let i = 0; i < 80; i++) t.c.trapRealtime(0.1);
  assert.ok(!t.c.trapCaged(), `${H.cageSec} 秒で解ける`);
  assert.equal(t.c.trapMoveCheck(), null);
}
// ---- 蜜壺の穴：はまっているあいだ、毎ターンこぼれる ----
{
  const t = setup();
  t.exp.spawnEnemy('kissDevil', t.hero.tx + 4, t.hero.ty, 30);
  t.exp.floorTraps = [{ x: t.hero.tx, y: t.hero.ty, id: 'pitfall', revealed: false }];
  t.c.stepFloorTrap(t.hero.tx, t.hero.ty);
  const spilt = () => t.c.spills().reduce((a, x) => a + x.exp, 0);   // 2026-12-25：同じマスに落ちた雫は 1 つにまとまるので、数でなく量で見る（たまに落ちていた）
  const n0 = spilt();
  assert.ok(n0 > 0, 'はまった瞬間に、こぼれる');
  t.c.trapTurn();
  assert.ok(spilt() > n0, '毎ターン、こぼれる');
}
// ---- 引き寄せの鎖：毎ターン引き寄せられ、着いたら拘束 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('bustFox', t.hero.tx + 3, t.hero.ty, 30);
  t.exp.floorTraps = [{ x: t.hero.tx, y: t.hero.ty, id: 'heartShackle', revealed: false }];
  t.c.stepFloorTrap(t.hero.tx, t.hero.ty);
  assert.equal(t.run.trapChain?.by, e.id, '鎖でつながった');
  const x0 = t.hero.tx;
  t.c.trapTurn();
  assert.equal(t.hero.tx, x0 + 1, '1 マス引き寄せられた');
  t.c.trapTurn();
  t.c.trapTurn();
  assert.ok(t.c.bound, '着いたら、そのまま拘束');
}
// ---- ぬるぬるの道 → おっぱいダイブ ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('milkMama', t.hero.tx + 3, t.hero.ty, 30);
  t.exp.floorTraps = [{ x: t.hero.tx, y: t.hero.ty, id: 'slickFloor', revealed: false }];
  t.c.stepFloorTrap(t.hero.tx, t.hero.ty);
  assert.ok(t.c.terrainAt(t.hero.tx + 1, t.hero.ty, 'slick').length, 'その子のほうへ、ぬるぬるの道');
  t.hero.moveTo(t.hero.tx + 1, t.hero.ty);
  t.c.sigHeroStepped(t.hero.tx, t.hero.ty, 1, 0);
  assert.ok(t.c.bound, '胸に飛びこんで、拘束された');
  assert.ok(t.c.bound.binders.some((b) => b.unit === e));
}
// ---- 口づけの像：まっすぐ並ぶと撃つ・まわりの子が強い・叩くと壊れる ----
{
  const t = setup();
  const st = t.exp.spawn({ kind: 'prop', speciesId: 'kissStatue', name: '口づけの像', spriteId: null, color: '#ff4f7a' }, t.hero.tx + 3, t.hero.ty);
  st.prop = { kind: 'kissStatue', kissStatue: true, hp: H.statue.hp, t: 0, aim: null };
  const e = t.exp.spawnEnemy('kissDevil', st.tx, st.ty + 2, 30);
  const far = t.exp.spawnEnemy('kissDevil', st.tx - 3, st.ty - 5, 30);
  assert.equal(t.c.statuePowerMul(e), H.statue.powerMul, '像のまわりの子は、技が強い');
  assert.ok(t.c.statueSees(st, t.hero), 'まっすぐ並んでいる');
  const mp0 = t.c.hs.mp;
  for (let i = 0; i < 60; i++) { t.c.trapRealtime(0.1); t.c.shotsUpdate(0.1); }
  assert.ok(t.c.hs.mp < mp0, '投げキッスが当たる');
  const marks = t.c.statueMarks();
  assert.ok(marks >= 1, '当たると、口づけの痕が付く');
  assert.ok(t.c.statuePowerMul(e) > H.statue.powerMul, '痕が多いほど、まわりの子が強い');
  const shot0 = (t.exp.shots ?? []).length;
  t.c.statueFire(st);
  assert.ok(t.exp.shots[shot0].power > 1, '痕のぶん、像の投げキッスが重い');
  t.exp.shots.length = shot0;
  t.hero.moveTo(t.hero.tx, t.hero.ty + 1);
  assert.ok(!t.c.statueSees(st, t.hero), '並んでいなければ撃たない');
  for (let i = 0; i < H.statue.hp; i++) t.c.hitKissStatue(st);
  assert.ok(!t.exp.units.includes(st), '叩くと壊れる');
  assert.ok(e.lured, '叩くと、近くの子が気づく');
  assert.equal(t.c.statuePowerMul(e), 1);
  assert.ok(far);
}
console.log('trap harvest: ok');
