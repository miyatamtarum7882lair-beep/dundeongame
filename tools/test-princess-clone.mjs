// File: tools/test-princess-clone.mjs
// 2026-11-22：おひめさまの分身（ふつうの階）。強め（HP ×field.hpMul・吸う量 ×field.power）、まわりにほかの子がいなければ分身も分身を出す
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { clonesOf, fieldSplitReady, spawnClone } from '../src/battle/girls/princess.js';

const C = B.girls.princess.clone;
const F = C.field;
const kit = GIRL_KITS.princess;

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  Object.assign(save.currentRun.hero, { level: 3000, startLevel: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hero: exp.hero };
}
const free = (t, dx) => t.exp.freeNear(t.hero.tx + dx, t.hero.ty);

// ---- ふつうの階の分身：強め ----
{
  const t = setup();
  const p = free(t, 3);
  const u = t.exp.spawnEnemy('princess', p.x, p.y, 30);
  const q = free(t, -3);
  const n = t.exp.spawnEnemy('nekoMaid', q.x, q.y, 30);
  assert.ok(u.clone && u.fieldClone, 'ふつうの階の分身');
  const full = n.maxHp;   // 同じレベルのふつうの子
  assert.ok(u.maxHp >= Math.round(full * F.hpMul * 0.8), `HP ×${F.hpMul}（${u.maxHp} / ${full}）`);
  assert.ok(Math.abs(u.girlBoost - F.power) < 1e-9 && Math.abs(t.c.girlUnitMul(u) - F.power) < 1e-9, `吸う量 ×${F.power}`);
}

// ---- まわりにほかの子がいなければ、分身も分身を出す ----
{
  const t = setup();
  const p = free(t, 2);
  const u = t.exp.spawnEnemy('princess', p.x, p.y, 30);
  assert.ok(fieldSplitReady(t.c, u), 'ひとりなら、分身を出せる');
  const acts = [{ skillId: 'himeSplit', weight: 1 }, { skillId: 'himeKiss', weight: 1 }];
  kit.weights.call(t.c, u, acts, 2);
  assert.equal(acts[0].weight, F.splitWeight, '分身を出したがる');
  // 分身を出す
  kit.skillHit.call(t.c, u, { skillId: 'himeSplit' });
  const list = clonesOf(t.c);
  assert.equal(list.length, 2, '分身が増えた');
  const child = list.find((x) => x !== u);
  assert.ok(child.fieldClone && Math.abs(child.girlBoost - F.power) < 1e-9, '出した分身も、強め');
  assert.equal(child.maxHp, u.maxHp, 'HP の割合は一度だけ（二重に減らない）');
  assert.ok(!fieldSplitReady(t.c, u), `出したあとは ${F.splitEvery} ターン空ける`);
  t.exp.turnCount += F.splitEvery;
  assert.ok(fieldSplitReady(t.c, u), '間が空いたら、また');
  // ほかの子が近くにいると、出さない（分身どうしは数えない）
  const q = t.exp.freeNear(u.tx + 2, u.ty);
  const neko = t.exp.spawnEnemy('nekoMaid', q.x, q.y, 30);
  assert.ok(!fieldSplitReady(t.c, u), 'ほかの子がいると、出さない');
  const acts2 = [{ skillId: 'himeSplit', weight: 1 }];
  kit.weights.call(t.c, u, acts2, 2);
  assert.equal(acts2[0].weight, 0);
  t.exp.removeUnit(neko);
  // その階で出せる回数
  t.exp.turnCount += F.splitEvery;
  t.save.currentRun.himeFieldSplits = { floor: t.c.floorKey(), n: F.perFloor };
  assert.ok(!fieldSplitReady(t.c, u), `その階で ${F.perFloor} 回まで`);
  t.save.currentRun.himeFieldSplits = null;
  // 数の上限
  while (clonesOf(t.c).length < F.maxTotal) spawnClone(t.c, u, F.maxTotal);
  assert.ok(!fieldSplitReady(t.c, u), `その階で ${F.maxTotal} 体まで`);
}

// ---- 本体のいる階（舞踏会）の分身は、いままでどおり ----
{
  const t = setup();
  t.save.currentRun.floor = t.exp.dcfg.floorsPerDungeon;
  const boss = t.exp.placeStageBoss(t.exp.dcfg.floorsPerDungeon);
  const c1 = spawnClone(t.c, boss);
  assert.ok(c1 && c1.clone && !c1.fieldClone, '舞踏会の分身');
  assert.equal(c1.girlBoost ?? 1, 1, '強めない');
  const hp = t.exp.spawnEnemy('nekoMaid', t.exp.freeNear(boss.tx + 3, boss.ty).x, t.exp.freeNear(boss.tx + 3, boss.ty).y, boss.level).maxHp;
  assert.ok(c1.maxHp >= Math.round(hp * C.hpMul * 0.8), `HP ×${C.hpMul}（二重に減らない：${c1.maxHp} / ${hp}）`);
  assert.ok(!fieldSplitReady(t.c, c1), '舞踏会の分身は、自分では分身を出さない');
}
console.log('princess clone: ok');
