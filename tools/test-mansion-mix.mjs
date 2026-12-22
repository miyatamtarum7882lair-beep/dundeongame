// File: tools/test-mansion-mix.mjs
// 2026-12-03：屋敷のゲストと組み合わせ（data/mansionRooms.js・dungeon/generate.js の mansionMix）・
//   お仕置き部屋の独房の扉とお仕置きの札（battle/combatMansion.js）・ささやきの双子の片耳ずつの耳舐め（battle/girls/stage4/earLick.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { spawnWeightsFor } from '../src/data/stages.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { MANSION_GUESTS, MANSION_COMBOS, MANSION_ROOMS, MANSION_ROOM_COMBO } from '../src/data/mansionRooms.js';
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
// ネコメイドが右耳をなめていると、右耳と決まっている妹は、来られない（2026-12-20：空いている耳なら、だれでも来られる。tools/test-ear-lick.mjs）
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
  assert.equal(t.c.bmLick2 ?? null, null, '妹の耳（右）が、ふさがっているので、来ない');
}
// ---- 2026-12-04：ゲストとの組（屋敷の子 ＋ ステージ 1〜3 の子）・部屋の地の利 ----
{
  const GUEST_COMBOS = ['latherPafu', 'kittenTraining',   // 2026-12-10 改革：ふたりのママ（ミルクのお姉さん＋ひとりじめのお姉さん）は、草原の組になった
    'hypnoConfession', 'slimeBed', 'secretaryLog', 'scoredKisses', 'veilFever', 'dollhouse', 'stockingStomp', 'bustContest', 'agelessLullaby'];
  for (const id of GUEST_COMBOS) {
    const c = COMBO[id];
    assert.ok(c, `組 ${id}`);
    const st = c.members.map((m) => ENEMIES_BY_ID[m].homeStage ?? ENEMIES_BY_ID[m].stage);   // 2026-12-10：作ったときのステージ
    assert.ok(st.includes(4) && st.some((s) => s !== 4), `${id}：屋敷の子とゲストの組`);
    const rooms = Object.keys(MANSION_COMBOS).filter((r) => MANSION_COMBOS[r].includes(id));
    assert.ok(rooms.length >= 1, `${id}：湧く部屋がある`);
    for (const r of rooms) for (const m of c.members) if (ENEMIES_BY_ID[m].stage !== 4) assert.ok(MANSION_GUESTS[r].includes(m), `${id}：${m} は ${r} のゲスト`);
  }
  // 部屋の地の利：どの部屋にもある。効果は、組み合わせ技の効果の形
  const DOS = ['status', 'weak', 'meter', 'cage', 'blind', 'shrink', 'spill', 'pick', 'density', 'gold', 'gear', 'relay', 'roomMeter', 'call', 'bell'];
  for (const r of MANSION_ROOMS) {
    const R = MANSION_ROOM_COMBO[r.id];
    if (!MANSION_COMBOS[r.id]) continue;
    assert.ok(R?.text && R.log && R.fx.length, `地の利 ${r.id}`);
    for (const f of R.fx) assert.ok(DOS.includes(f.do), `地の利 ${r.id}：${f.do}`);
  }
}
/** その種類の部屋の中で、まわりが開けたマスに主人公を立たせる */
function standIn(t, kind) {
  const m = t.exp.mansion;
  const map = t.exp.map;
  const k = MANSION_ROOMS.findIndex((r) => r.id === kind) + 1;
  for (let y = 2; y < map.h - 2; y++) for (let x = 2; x < map.w - 2; x++) {
    if (m.kindMap[y * map.w + x] !== k) continue;
    let ok = true;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!map.isWalkable(x + dx, y + dy) || t.exp.unitAt(x + dx, y + dy)) ok = false;
    if (!ok) continue;
    t.hero.moveTo(x, y);
    t.exp.refresh?.();
    return true;
  }
  return false;
}
function roomCombo(terrain, kind, members) {
  const t = mansionFloor(terrain, 4242);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  t.exp.map.isVisible = () => true;
  assert.ok(standIn(t, kind), `${kind} の部屋に立つ`);
  const [a, b] = members.map((sp, i) => t.exp.spawnEnemy(sp, t.hero.tx + (i ? -1 : 1), t.hero.ty, 20));
  return { ...t, a, b };
}
{
  // 大浴場で、泡のぱふぱふ洗い：地の利（技 ×mul・のぼせが一気に）
  const t = roomCombo('bath', 'bath', ['wetMaid', 'bustOnee']);
  const combo = t.c.comboOf(t.a, t.b);
  assert.equal(t.c.comboEntry(combo).id, 'latherPafu');
  const mul0 = combo.mul;
  t.save.currentRun.nobose = 0;
  assert.equal(t.c.comboRoomBonus(combo), 'bath', '大浴場は、泡のぱふぱふ洗いの部屋');
  assert.ok(Math.abs(combo.mul - mul0 * B.stages.mansion.comboRoom.mul) < 1e-9, '地の利で、技が強い');
  assert.ok(t.save.currentRun.nobose >= 3, `のぼせが一気にたまる（${t.save.currentRun.nobose}）`);
  // 技そのものも、最後まで出る
  t.c.hs.mp = 100000;
  t.c.comboAttack(t.a, t.b);
}
{
  // 同じ組でも、ほかの部屋では地の利が無い
  const t = roomCombo('library', 'library', ['wetMaid', 'bustOnee']);
  const combo = t.c.comboOf(t.a, t.b);
  assert.equal(t.c.comboRoomBonus(combo), null, '書庫は、泡の組の部屋ではない');
}
{
  // 音楽室：眠気が一気に。時計塔：鐘で、みんなに気づかれる
  const t = roomCombo('music', 'music', ['veilDancer', 'fallenDancer']);
  t.save.currentRun.drowse = 0;
  assert.equal(t.c.comboRoomBonus(t.c.comboOf(t.a, t.b)), 'music');
  assert.ok(t.save.currentRun.drowse >= 3, '眠気が一気にたまる');
  const u = mansionFloor('clock', 4242);
  u.exp.map.isVisible = () => true;
  const far = u.exp.units.filter((q) => q.kind === 'enemy');
  for (const q of far) q.lured = false;
  u.exp.units = u.exp.units.filter((q) => q.kind !== 'enemy' || far.includes(q));
  assert.ok(standIn(u, 'clock'));
  const a = u.exp.spawnEnemy('secretarySucc', u.hero.tx + 1, u.hero.ty, 20);
  const b = u.exp.spawnEnemy('jitoMaid', u.hero.tx - 1, u.hero.ty, 20);
  assert.equal(u.c.comboRoomBonus(u.c.comboOf(a, b)), 'clock');
  assert.ok(far.length === 0 || far.every((q) => q.lured), '時計塔の鐘で、階じゅうに気づかれた');
}
console.log('test-mansion-mix: ok');
