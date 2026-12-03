// File: tools/test-mansion-mix.mjs
// 2026-12-03：屋敷のゲストと組み合わせ（data/mansionRooms.js・dungeon/generate.js の mansionMix）・
//   お仕置き部屋の独房の扉とお仕置きの札（battle/combatMansion.js）・ささやきの双子の片耳ずつの耳舐め（battle/girls/stage4/earLick.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { spawnWeightsFor } from '../src/data/stages.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { MANSION_GUESTS, MANSION_COMBOS, MANSION_ROOMS } from '../src/data/mansionRooms.js';
import { GIRL_COMBOS } from '../src/data/girlCombos.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { earLickRealtime, isStereo, earLickDamaged } from '../src/battle/girls/stage4/earLick.js';
import { EAR_LICKERS, TWIN_STEREO } from '../src/data/earLickers.js';
import { trainOf } from '../src/battle/girls/stage3/twins.js';

// ---- データ：ゲストはほかのステージの子（ボスは来ない）・組み合わせはある組 ----
const COMBO = Object.fromEntries(GIRL_COMBOS.map((c) => [c.id, c]));
for (const [room, list] of Object.entries(MANSION_GUESTS)) {
  assert.ok(MANSION_ROOMS.some((r) => r.id === room), `部屋 ${room}`);
  for (const sp of list) assert.ok(ENEMIES_BY_ID[sp] && !ENEMIES_BY_ID[sp].boss && ENEMIES_BY_ID[sp].stage !== 4, `ゲスト ${sp}`);
}
for (const [room, list] of Object.entries(MANSION_COMBOS)) {
  assert.ok(MANSION_ROOMS.some((r) => r.id === room), `部屋 ${room}`);
  for (const id of list) {
    assert.ok(COMBO[id], `組 ${id}`);
    assert.ok(COMBO[id].members.every((m) => ENEMIES_BY_ID[m] && !ENEMIES_BY_ID[m].boss), `組 ${id} にボスはいない`);
  }
}

// ---- 湧き：部屋に合うゲストが混ざる・組み合わせの組がそろって湧く ----
{
  const weights = spawnWeightsFor(createDefaultSave().persistent, B, 'mansion');
  let guests = 0, combos = 0, total = 0;
  for (let s = 1; s <= 40; s++) {
    const terr = Object.keys(MANSION_COMBOS).filter((k) => B.stages.mansion.terrains[k])[s % 15];
    const g = generateFloor(s * 104729, 3, B, weights, {}, null, 'mansion', null, { terrain: terr });
    total += g.enemySpawns.length;
    guests += g.enemySpawns.filter((q) => ENEMIES_BY_ID[q.species]?.stage !== 4).length;
    const packs = new Map();
    for (const q of g.enemySpawns) if (q.comboId && q.pack >= 900) packs.set(q.pack, [...(packs.get(q.pack) ?? []), q]);
    for (const [, qs] of packs) {
      const c = COMBO[qs[0].comboId];
      assert.ok(MANSION_COMBOS[terr].includes(c.id) || MANSION_COMBOS.guest.includes(c.id), `その部屋の組（${terr}：${c.id}）`);
      assert.deepEqual(qs.map((q) => q.species).sort(), [...c.members].sort(), '組の全員がそろう');
      combos += 1;
    }
    assert.ok(packs.size <= B.stages.mansion.mix.comboMax, '組は 1 つの階で comboMax まで');
  }
  assert.ok(guests > 0 && guests < total * 0.6, `ゲストが混ざる（${guests}/${total}）`);
  assert.ok(combos >= 10, `組み合わせの組が湧く（${combos}）`);
}

// ---- お仕置き部屋：独房の扉・お仕置きの札 ----
function mansionFloor(terrain, seed = 31337) {
  const save = createDefaultSave();
  Object.assign(save.currentRun, { stageId: 'mansion', seed, nextTerrain: terrain, special: null });
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.startFloor(3);
  exp.combat.later = (_s, fn) => fn();
  return { exp, c: exp.combat, hero: exp.hero, save };
}
{
  const t = mansionFloor('punish');
  const m = t.exp.mansion;
  assert.equal(m.theme, 'punish');
  const cells = m.rooms.map((r, i) => ({ r, i })).filter((q) => q.r.kind === 'punish');
  assert.ok(cells.length >= 8, 'お仕置き部屋の階は、独房がたくさん');
  assert.ok((m.tags ?? []).length >= B.stages.mansion.cell.tags.min, 'お仕置きの札が、廊下に隠れている');
  for (const tg of m.tags) assert.equal(m.kindMap[tg.y * t.exp.map.w + tg.x], 0, '札は廊下');
  // 独房の扉：子のいる独房へ入ると、入口に結界
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const cell = cells.find((q) => t.c.mansionCellDoors(q.r).length && q.r.w >= 4 && q.r.h >= 4 && q.r.w * q.r.h <= B.stages.mansion.cell.maxArea);
  const r = cell.r;
  const inside = [];
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (t.exp.map.isWalkable(x, y)) inside.push({ x, y });
  const girl = t.exp.spawnEnemy('tamer', inside[0].x, inside[0].y, 20);
  const p = inside.at(-1);
  t.hero.moveTo(p.x, p.y);
  t.c.mansionStep(p.x, p.y);
  const doors = t.c.mansionCellDoors(r);
  assert.ok(doors.every((d) => t.c.barrierAt(d.x, d.y)?.cellDoor), '入口がぜんぶ閉まる');
  assert.equal(t.c.barrierAt(doors[0].x, doors[0].y).owner, girl.id, '扉の持ち主は中の子');
  assert.ok(girl.lured, '中の子に気づかれる');
  const n0 = t.c.barriers().length;
  t.c.mansionStep(p.x, p.y);
  assert.equal(t.c.barriers().length, n0, '同じ独房の中を歩いても、重ねて閉まらない');
  for (let k = 0; k < B.stages.mansion.cell.doorHp; k++) t.c.hitBarrier(doors[0].x, doors[0].y);
  assert.equal(t.c.barrierAt(doors[0].x, doors[0].y), null, '叩くと壊れる');
  // お仕置きの札：子のいる独房へ連れていかれて、扉が閉まる
  t.exp.barriers = [];
  m.cellReady = {};
  const tag = m.tags[0];
  t.hero.moveTo(tag.x, tag.y);
  t.c.mansionStep(tag.x, tag.y);
  assert.ok(!(m.tags ?? []).some((q) => q.x === tag.x && q.y === tag.y), '踏んだ札はなくなる');
  assert.ok(t.hero.tx >= r.x && t.hero.tx < r.x + r.w && t.hero.ty >= r.y && t.hero.ty < r.y + r.h, '子のいる独房へ運ばれる');
  assert.ok(t.c.mansionCellDoors(r).some((d) => t.c.barrierAt(d.x, d.y)), '運ばれた独房の扉が閉まる');
}
{
  const t = mansionFloor('library');
  assert.equal((t.exp.mansion.tags ?? []).length, 0, 'お仕置き部屋のない階に、札は無い');
}

// ---- ささやきの双子：片耳ずつ。そろうと双子の両耳なめ ----
function twins() {
  const save = createDefaultSave();
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const hero = exp.hero;
  const pa = exp.freeNear(hero.tx + 3, hero.ty);   // 姉（甘いほう）は右にいても、左耳をなめる
  const a = exp.spawnEnemy('twinAngel', pa.x, pa.y, 20);
  return { exp, c: exp.combat, hero, a, save };
}
const run = (t, sec) => { for (let s = 0; s < sec - 1e-9; s += 0.1) { t.c.director?.update?.(0.1); earLickRealtime(t.c, 0.1, t.c.rangedPaused()); } };
const LA = { ...B.girls.brattyMaid.kit.lick, ...EAR_LICKERS.twinAngel.lick };
{
  const t = twins();
  run(t, LA.recastSec + LA.aimSec + 0.4);
  assert.equal(t.c.bmLick?.phase, 'lick', '甘いほうがなめる');
  assert.equal(t.c.bmLick.side, 'L', '甘いほうは、右にいても左耳');
  t.c.setMeter('brattyMaid.ear', 90);
  run(t, 3);
  assert.ok(!t.c.bmLick.both, 'ひとりでは、両耳にならない');
  assert.ok(!isStereo(t.c));
  // 妹が来る：右耳。二人で両耳なめ
  const pd = t.exp.freeNear(t.hero.tx - 3, t.hero.ty);
  const d = t.exp.spawnEnemy('twinDevil', pd.x, pd.y, 20);
  const train0 = trainOf(t.c);
  const mp0 = t.c.hs.mp;
  run(t, 4);
  assert.equal(t.c.bmLick2?.owner, d.id, '妹は、2 つめの枠で');
  assert.equal(t.c.bmLick2.side, 'R', '妹は右耳');
  assert.ok(isStereo(t.c), '双子の両耳なめ');
  run(t, 3);
  assert.ok(trainOf(t.c) > train0, '両耳なめで、しつけが進む');
  const lost = mp0 - t.c.hs.mp;
  // 片方を叩くと、片耳に戻る（残ったほうが 1 つめの枠へ）
  earLickDamaged(t.c, t.a);
  assert.ok(!isStereo(t.c), '叩くと、両耳なめがほどける');
  assert.equal(t.c.bmLick?.owner, d.id, '残った妹が、1 つめの枠へ');
  assert.equal(t.c.bmLick2 ?? null, null);
  // 削れ方の比べ：同じ時間、妹だけ（片耳）と、二人（両耳）
  const solo0 = t.c.hs.mp;
  t.a.bmLickT = -999;   // 姉は、しばらくかけ直さない
  run(t, 3);
  const solo = solo0 - t.c.hs.mp;
  assert.ok(lost > solo * 1.3, `両耳なめは、片耳より強く削る（${Math.round(lost)} > ${Math.round(solo)}）`);
  assert.ok(TWIN_STEREO.mpMul > 1);
}
// ほかの耳舐めの子（ネコメイド）がなめていると、双子は 2 つめの枠に入れない（同時は双子だけ）
{
  const t = twins();
  t.exp.units = t.exp.units.filter((u) => u.kind === 'hero');
  const pm = t.exp.freeNear(t.hero.tx + 2, t.hero.ty);
  t.exp.spawnEnemy('brattyMaid', pm.x, pm.y, 20);
  const L = B.girls.brattyMaid.kit.lick;
  run(t, L.recastSec + L.aimSec + 0.3);
  assert.equal(t.c.bmLick?.species, 'brattyMaid');
  const pd = t.exp.freeNear(t.hero.tx - 3, t.hero.ty);
  t.exp.spawnEnemy('twinDevil', pd.x, pd.y, 20);
  run(t, 5);
  assert.equal(t.c.bmLick2 ?? null, null, 'ネコメイドの相方ではないので、来ない');
}
console.log('test-mansion-mix: ok');
