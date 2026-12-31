// File: tools/test-stage4-foxes.mjs
// 2026-12-01：ステージ 4 の狐の 3 人と分身（battle/girls/stage4/foxes.js・foxClones.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { clonesOfFox } from '../src/battle/girls/stage4/foxClones.js';
import { chebyshev } from '../src/dungeon/gridMath.js';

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
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const K = GIRL_KITS;

// ---- もみくちゃの狐：分身の術で前後左右に。分身を叩くと、こぼれて分身が拾う。本体が倒れると、分身も消える ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('bustFox', t.hero.tx + 2, t.hero.ty, 30);
  K.bustFox.skillHit.call(t.c, e, { skillId: 'bfClone' });
  const cl = clonesOfFox(t.c, e);
  assert.ok(cl.length >= 3, `分身が出た（${cl.length}）`);
  assert.ok(cl.every((u) => u.decoyLook === 'ghost' && u.hp < e.hp && chebyshev(u.tx, u.ty, t.hero.tx, t.hero.ty) === 1), '主人公のまわりに、透けた弱い分身');
  assert.ok(K.bustFox.bindMul.call(t.c, e, { skillId: 'bfMob' }) > 1.5, '分身もみくちゃは、まわりの分身の数だけ強い');
  // 分身の術は、分身は使わない
  const acts = [{ skillId: 'bfClone', weight: 1 }];
  K.bustFox.weights.call(t.c, cl[0], acts, 1);
  assert.equal(acts[0].weight, 0, '分身は、分身を出さない');
  const s0 = t.c.spills().length;
  withRandom(0.1, () => K.bustFox.damaged.call(t.c, cl[0], 10));
  assert.ok(t.c.spills().length <= s0 && (e.bodyPts ?? 0) > 0, '分身を叩くと、こぼれて分身が拾う（本体が育つ）');
  // とどめの一撃では、拾わない（2026-12-31。拾って HP が戻り、倒したはずの分身が残ることがあった）
  const s1 = t.c.spills().length;
  cl[1].hp = 0;
  withRandom(0.1, () => K.bustFox.damaged.call(t.c, cl[1], 10));
  assert.equal(cl[1].hp, 0);
  assert.ok(t.c.spills().length > s1, 'こぼれは、床に残る');
  e.hp = 0;
  K.bustFox.killed.call(t.c, e);
  assert.equal(clonesOfFox(t.c, e).length, 0, '本体が倒れると、分身も消える');
}
// ---- 牡丹の狐：分身の行列。身代わり（叩いたのは分身） ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('peonyFox', t.hero.tx + 1, t.hero.ty, 30);
  e.setDir(1, 0);
  K.peonyFox.skillHit.call(t.c, e, { skillId: 'pfSig' });
  assert.ok(clonesOfFox(t.c, e).length >= 1, '分身の行列');
  // 影を残して、抜け出す・牡丹の庭（2026-12-29）
  const p0 = { x: e.tx, y: e.ty };
  K.peonyFox.skillHit.call(t.c, e, { skillId: 'pfDecoy' });
  assert.ok(e.tx !== p0.x || e.ty !== p0.y, '身代わりの術：抜け出す');
  assert.ok(clonesOfFox(t.c, e).some((u) => u.tx === p0.x && u.ty === p0.y), '元の所に、分身が残る');
  e.domainLearned = true;   // 牡丹の庭は、魔性の子の蜜室（2026-12-30）
  assert.ok(t.c.girlDomainOpen(e), '9×9 の牡丹の庭');
  assert.ok(t.c.heroDomain('garden') && K.peonyFox.drainMul.call(t.c, e) > 1, '牡丹の庭の中では、彼女の技が強い');
  const at = { x: e.tx, y: e.ty };
  const r = withRandom(0.1, () => K.peonyFox.defendSelf.call(t.c, e));
  assert.ok(r?.dodge && (e.tx !== at.x || e.ty !== at.y), '叩かれると、分身と入れ替わる');
}
// ---- 千年の狐：入れ替え・偽物の狐火・化かしの宝箱・しっぽ ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('oldFox', t.hero.tx + 3, t.hero.ty, 30);
  K.oldFox.skillHit.call(t.c, e, { skillId: 'ofClone' });
  const cl = clonesOfFox(t.c, e);
  assert.ok(cl.length >= 1, '化かしの分身');
  K.oldFox.skillHit.call(t.c, e, { skillId: 'ofSwap' });
  assert.ok(chebyshev(t.hero.tx, t.hero.ty, e.tx, e.ty) <= 2, '入れ替えで、本体の目の前へ');
  // 分身の狐火は偽物
  const mp0 = t.c.hs.mp;
  t.c.shotHit(cl[0], 'oldFox', { size: 1, power: 1 });
  assert.equal(t.c.hs.mp, mp0, '分身の狐火は、当たっても何も起きない');
  // 化かしの宝箱
  K.oldFox.skillHit.call(t.c, e, { skillId: 'ofTrick' });
  const pk = t.exp.pickups.find((p) => p.fox === e.id);
  assert.ok(pk, '偽の宝箱');
  const n0 = clonesOfFox(t.c, e).length;
  t.exp.checkPickup(pk.x, pk.y);
  assert.ok(clonesOfFox(t.c, e).length >= n0, '触れると、分身に囲まれる');
  // しっぽ：分身が拾った雫で増える
  const c0 = clonesOfFox(t.c, e)[0];
  const tiles = [];
  for (let dy = -1; dy <= 1 && tiles.length < 3; dy++) for (let dx = -1; dx <= 1 && tiles.length < 3; dx++) if (t.exp.map.isWalkable(c0.tx + dx, c0.ty + dy)) tiles.push({ x: c0.tx + dx, y: c0.ty + dy });
  for (const p of tiles) t.c.spillDrop(p, 10, 1, 0);   // 別々のマス（同じマスは 1 つにまとまる）
  K.oldFox.turnEnd.call(t.c);
  assert.ok(t.c.meter('oldFox.tails') >= 1, 'しっぽが増えた');
}
console.log('test-stage4-foxes: ok');
