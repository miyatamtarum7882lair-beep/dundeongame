// 淫魔城の、地図ごとの顔ぶれ（2026-12-05。data/castleCast.js）：住人・その地図だけのゲスト・看板の組・見張り・階をまたぐ子
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { CASTLE_CAST, CASTLE_ALL_GUESTS, castleCastWeights } from '../src/data/castleCast.js';
import { CASTLE_FLOOR_ORDER } from '../src/data/brothelFloors.js';
import { CASTLE_LEVEL } from '../src/dungeon/castleLevels.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { COMBO_BY_ID2 } from '../src/data/girlCombos.js';
import { stageRoster, spawnWeightsFor } from '../src/data/stages.js';
import { STAGE_GUESTS } from '../src/data/stageGuests.js';
import { DECO } from '../src/dungeon/tiles.js';

const roster = stageRoster('brothel');
// ---- データ ----
for (const V of CASTLE_FLOOR_ORDER) {
  const C = CASTLE_CAST[V.id];
  assert.ok(C, `${V.id}：顔ぶれ`);
  for (const id of Object.keys(C.residents)) assert.ok(roster.has(id) && !ENEMIES_BY_ID[id].boss, `${V.id}：住人 ${id} は城の子`);
  for (const id of C.guests) assert.ok(ENEMIES_BY_ID[id] && ENEMIES_BY_ID[id].stage !== 5 && !ENEMIES_BY_ID[id].boss, `${V.id}：ゲスト ${id}`);
  for (const cid of C.combos) {
    const c = COMBO_BY_ID2[cid];
    assert.ok(c, `${V.id}：組 ${cid}`);
    for (const m of c.members) assert.ok(C.residents[m] || C.guests.includes(m) || roster.has(m), `${V.id}：${cid} の ${m} は、この地図に出られる`);
  }
  if (V.level === 'lower') assert.equal(C.watchers?.length, 2, `${V.id}：見張りは 2 人`);
  if (V.id !== 'throne') assert.ok(V.enemyAdd > 0, `${V.id}：敵の数の上のせ`);
}
assert.deepEqual([...STAGE_GUESTS.brothel.girls].sort(), [...CASTLE_ALL_GUESTS].sort(), '淫魔城のゲストは、地図ごとのゲストの全員');

// ---- 出現率：住人が出やすく、ほかの地図のゲスト・ほかのステージの子は出ない ----
{
  const base = spawnWeightsFor(createDefaultSave().persistent, B, 'brothel');
  const w = castleCastWeights(base, 'academy', roster);
  assert.ok(w.seniorWitch > w.pirate * 5, '学び舎は、上級生が出やすい');
  assert.ok(w.shrinkWitch > 0, '学び舎のゲスト');
  assert.equal(w.tamer, 0, 'ほかの地図のゲストは来ない');
  assert.equal(w.thiefChan ?? 0, 0, 'ほかのステージの子は来ない');
  assert.equal(castleCastWeights(base, 'throne', roster), base, '最上階は、そのまま');
}

function setup(floor) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  save.currentRun.floor = floor;
  save.currentRun.brothelTop = 10;
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.combat.on('later', ({ fn }) => fn());
  exp.startFloor(floor);
  return { save, exp, run: save.currentRun };
}
const warpHero = (exp, x, y) => { exp.hero.tx = x; exp.hero.ty = y; exp.hero.fromX = x; exp.hero.fromY = y; exp.refresh(); };

// ---- 実際の湧き：その地図に出てよい子だけ・看板の組がそろう・見張りは決まった子 ----
for (let f = 1; f <= 9; f++) {
  let sig = 0;
  const REP = 6;
  for (let rep = 0; rep < REP; rep++) {
    const { exp } = setup(f);
    const V = exp.brothelVariant;
    const C = CASTLE_CAST[V.id];
    const ok = new Set([...roster, ...C.guests]);
    const enemies = exp.units.filter((u) => u.kind === 'enemy' && u.decoyOf == null && !ENEMIES_BY_ID[u.speciesId]?.npcOnly);
    for (const u of enemies) assert.ok(ok.has(u.speciesId) || u.pairSpawned || u.sisterOf != null, `${V.id}：${u.speciesId} は、この地図に出てよい子`);
    if (enemies.some((u) => C.combos.includes(u.comboId))) sig += 1;
    if (V.level === 'lower') {
      const ws = exp.units.filter((u) => u.watchPost);
      for (const u of ws) assert.equal(u.speciesId, C.watchers[u.watchPost.strong ? 1 : 0], `${V.id}：見張り`);
      if (V.vip) assert.ok(ws.some((u) => u.name.startsWith('重臣・')), '寝室の回廊の強い見張りは、城の重臣');
    }
  }
  // 2026-12-29：1 回ごとに 99.7% そろう。5/6 だと、数千回に 1 回、くじの偶然で落ちていた
  assert.ok(sig >= REP - 2, `${f} 階：看板の組がそろう（${sig}/${REP}）`);
}

// ---- 階をまたぐ子：下の階の子が大階段を上ってくる ----
{
  const { exp, run } = setup(3);
  const L = exp.castleLv;
  const below = exp.castleBelow();
  assert.ok(below, '下の階を読みこんである');
  const X = CASTLE_LEVEL.cross;
  const keep = { ...X };
  Object.assign(X, { climbChance: 1, climbGap: 0, climbRange: 999 });
  const n0 = exp.units.filter((u) => u.kind === 'enemy').length;
  let came = null;
  for (let t = 0; t < 200 && !came; t++) {
    exp.turnCount += 1;
    exp.castleCrossTurn();
    came = exp.units.find((u) => u.castleCrossed === 'climb');
  }
  Object.assign(X, keep);
  assert.ok(came, '下の階の子が、大階段を上ってきた');
  assert.ok(!below.units.includes(came), '下の階からは、いなくなる');
  assert.ok(came.lured, '主人公を追ってくる');
  assert.ok(L.halls.some((sh) => came.tx >= sh.x0 - 3 && came.tx <= sh.x1 + 3 && Math.abs(came.ty - sh.yTop) <= 4), '大階段の上に出る');
  assert.ok(exp.units.filter((u) => u.kind === 'enemy').length > n0);
  assert.equal(run.floor, 3);
}

// ---- 階をまたぐ子：吹き抜けの真下に立つと、上の階の子が飛び降りてくる ----
{
  const { exp, run } = setup(3);
  const L3 = exp.castleLv;
  const sh = L3.halls[0];
  // 下の階へ（大階段を下りる）
  warpHero(exp, sh.cx, sh.yBot); exp.castleStepHall(sh.cx, sh.yBot); exp.busySec = 0; exp.castleTick();
  assert.equal(run.floor, 2);
  const up = exp.castleCache[3];
  assert.ok(up, '上の階は、しまってある');
  const um = up.f.map;
  // 吹き抜けの真下で、下の階でも歩ける床
  let spot = null;
  for (let i = 0; i < um.w * um.h && !spot; i++) {
    const x = i % um.w; const y = (i - x) / um.w;
    if (um.decoAt(x, y) === DECO.VOID && exp.map.isWalkable(x, y) && !exp.unitAt(x, y) && !(exp.map.height && exp.map.height[i])) spot = { x, y };
  }
  assert.ok(spot, '吹き抜けの真下の床');
  warpHero(exp, spot.x, spot.y);
  // 縁に、上の階の子を置く
  const girl = up.units.find((u) => u.kind === 'enemy' && u.hp > 0 && !u.watchPost && !u.boss && u.decoyOf == null);
  assert.ok(girl);
  girl.tx = spot.x; girl.ty = spot.y;
  const X = CASTLE_LEVEL.cross;
  const keep = { ...X };
  Object.assign(X, { dropChance: 1, dropGap: 0 });
  exp.turnCount += 1;
  exp.castleCrossTurn();
  Object.assign(X, keep);
  const came = exp.units.find((u) => u.castleCrossed === 'drop');   // 縁のそばにいた子のだれか
  assert.ok(came, '上の階の子が、飛び降りてきた');
  assert.ok(!up.units.includes(came), '上の階からは、いなくなる');
  assert.ok(Math.max(Math.abs(came.tx - exp.hero.tx), Math.abs(came.ty - exp.hero.ty)) <= 2, '主人公のそば');
}
console.log('castle cast: ok');
