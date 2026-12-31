// File: tools/test-stage-guests.mjs
// 2026-12-05：ステージごとのゲスト（data/stageGuests.js）と、ゲストとの組（data/girlCombos.js の guest・battle/comboShows.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_COMBOS } from '../src/data/girlCombos.js';
import { COMBO_SHOWS } from '../src/battle/comboShows.js';
import { COMBO_STYLES } from '../src/battle/comboStyles.js';
import { STAGE_GUESTS } from '../src/data/stageGuests.js';
import { STAGES_BY_ID, stageGuests, stageRoster, spawnWeightsFor } from '../src/data/stages.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';

const COMBO = Object.fromEntries(GIRL_COMBOS.map((c) => [c.id, c]));
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

// ---- 表：ゲストは、ほかのステージの子（ボスでない）。出現の重みがつく。決めていない子は出ない ----
for (const [stageId, G] of Object.entries(STAGE_GUESTS)) {
  const no = STAGES_BY_ID[stageId].no;
  if (STAGES_BY_ID[stageId].final) { assert.deepEqual([G.girls, G.combos], [[], []], '淫魔城：ゲストはいない（ウェブの育った子が来る。test-castle-cast.mjs）'); continue; }
  assert.ok(G.theme && (G.girls.length >= 4 || G.fill?.length >= 4), `${stageId}：ゲストの顔ぶれ`);   // 自分の子がまだいないステージ（水の都）は、仮の顔ぶれ（fill）だけでよい
  for (const id of G.girls) {
    const e = ENEMIES_BY_ID[id];
    assert.ok(e && !e.boss && (e.stage ?? 1) !== no, `${stageId}：${id} は、ほかのステージの子`);
  }
  // 2026-12-15：自分の子がまだいないステージ（東洋の町）は、ゲストでなく仮の顔ぶれ（fill）がステージの子になる
  const ownYet = Object.values(ENEMIES_BY_ID).some((e) => (e.stage ?? 1) === no);
  if (!ownYet && G.fill) {
    assert.deepEqual([...stageRoster(stageId)].sort(), [...new Set(G.fill)].filter((id) => ENEMIES_BY_ID[id]).sort(), `${stageId}：仮の顔ぶれ`);
    assert.ok(G.girls.every((id) => G.fill.includes(id)), `${stageId}：ゲストは仮の顔ぶれの中`);
    continue;
  }
  assert.deepEqual([...stageGuests(stageId)].sort(), [...new Set(G.girls)].sort(), `${stageId}：決めたゲストだけ`);
  const w = spawnWeightsFor(createDefaultSave().persistent, B, stageId);
  for (const id of G.girls) assert.ok(w[id] > 0, `${stageId}：${id} が出る`);
  const roster = stageRoster(stageId);
  for (const [id, v] of Object.entries(w)) if (v > 0) assert.ok(roster.has(id) || G.girls.includes(id), `${stageId}：${id} は、ステージの子かゲスト`);
  // 組：そのステージの子 ＋ ゲスト
  for (const cid of G.combos) {
    const c = COMBO[cid];
    assert.ok(c && c.guest === stageId, `${stageId}：${cid}`);
    assert.ok(c.members.some((m) => roster.has(m)), `${cid}：そのステージの子がいる`);
    assert.ok(c.members.some((m) => G.girls.includes(m)), `${cid}：ゲストがいる`);
    if (c.duet) continue;   // 水の都の組は、長い見せ場のかわりに、床の光が重なる（tools/test-lagoon-combos.mjs）
    const S = COMBO_SHOWS[c.show];
    assert.ok(S?.start && S.hit && S.finish && COMBO_STYLES[S.style], `${cid}：固有の演出と動きの型`);
  }
}
assert.deepEqual(GIRL_COMBOS.filter((c) => c.guest).map((c) => c.id).sort(), Object.values(STAGE_GUESTS).flatMap((G) => G.combos).sort(), 'ゲストとの組は、どれも、どこかのステージの表にある');

function setup(stageId, B1 = B) {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  save.currentRun.gold = 1000;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B1, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}

// ---- どの組も、技が最後まで出る。弱さが進む ----
for (const E of GIRL_COMBOS.filter((c) => c.guest && !c.duet)) {
  const t = setup(E.guest);
  const units = E.members.map((m, i) => t.exp.spawnEnemy(m, t.hero.tx + [1, -1, 0][i], t.hero.ty + [0, 0, 1][i], 20));
  assert.ok(units.every(Boolean), `${E.id}：みんな出た`);
  const third = units[2] ? { entry: E, unit: units[2] } : null;   // 3 人組（2026-12-10：ゲストとの 3 人組ができた）
  const combo = t.c.comboOf(units[0], units[1], third);
  assert.equal(t.c.comboEntry(combo)?.id, E.id, `${E.id}：組として選ばれる`);
  const weak0 = JSON.stringify(t.save.persistent.weak ?? {});
  t.c.comboAttack(units[0], units[1], { third });
  assert.notEqual(JSON.stringify(t.save.persistent.weak ?? {}), weak0, `${E.id}：弱さが進む`);
  const gear = (id) => (t.run.relics ?? []).some((r) => r.id === id);
  if (E.id === 'collarDelivery' || E.id === 'collarHandover') assert.ok(gear('petCollar'), `${E.id}：ペットの首輪`);
  if (E.id === 'streetBell') assert.ok(gear('bellCollar'), '鈴の首輪');
  if (E.id === 'pocketPlead') assert.ok(t.run.gold < 1000, 'お金を盗まれる');
}

// ---- 階の始め：そのステージの子が湧くと、ゲストの相方を連れてくる（ゲストの相方が何人もいる子がいるので、1 階に来る組の数の上限は外して見る）----
const noCap = { ...B, girlCombo: { ...B.girlCombo, invite: { ...B.girlCombo.invite, maxPerFloor: 9 } } };
for (const E of GIRL_COMBOS.filter((c) => c.guest && !c.duet)) {
  const t = setup(E.guest, noCap);
  const roster = stageRoster(E.guest);
  const host = E.members.find((m) => roster.has(m));
  const guest = E.members.find((m) => m !== host);
  t.exp.spawnEnemy(host, t.hero.tx + 3, t.hero.ty, 20);
  withRandom(0, () => t.c.synergyInvite());
  assert.ok(t.exp.units.some((u) => u.kind === 'enemy' && u.speciesId === guest), `${E.id}：${host} が ${guest} を連れてきた`);
}
console.log('stage guests: ok');
