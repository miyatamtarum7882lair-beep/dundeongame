// File: tools/test-castle-cast.mjs
// 淫魔城に、だれが来るか（2026-12-31 作り直し。battle/castleCall.js・data/castleCast.js・docs/final-girls/castle-rebuild.md「顔ぶれ」）
//   ウェブの育った順に来る・どの地図にも組がそろう・見張りは上から 8 人・冒険のあいだは変わらない・全員エリート・階をまたぐ子
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { CASTLE_CAST_CFG, CASTLE_CAST_MAPS, CASTLE_PLACES, CASTLE_REGULARS, CASTLE_TRAITS } from '../src/data/castleCast.js';
import { CASTLE_FLOOR_ORDER } from '../src/data/brothelFloors.js';
import { castleCandidates, castleCalled, castleHeads, castlePlan, castlePlanOf, castlePlanIds, castleTraits, webGrowth } from '../src/battle/castleCall.js';
import { CASTLE_GROWN_VOICE, CASTLE_VOICE } from '../src/data/castleVoice.js';
import { CASTLE_LEVEL } from '../src/dungeon/castleLevels.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { COMBO_BY_ID2 } from '../src/data/girlCombos.js';
import { LINEAGES, LINEAGE_IDS } from '../src/data/lineages.js';
import { stageRoster } from '../src/data/stages.js';
import { DECO } from '../src/dungeon/tiles.js';

const all = castleCandidates(null, B);
const N = CASTLE_CAST_CFG.called;

// ---- データ ----
{
  assert.deepEqual(Object.keys(CASTLE_PLACES), CASTLE_FLOOR_ORDER.map((V) => V.id), 'どの地図にも、場所の好みがある');
  const deep = [];
  for (const V of CASTLE_FLOOR_ORDER) {
    const P = CASTLE_PLACES[V.id];
    for (const l of P.lineages) assert.ok(LINEAGES[l], `${V.id}：系統 ${l}`);
    if (V.id === 'throne') continue;
    assert.ok(P.lineages.length && V.enemyAdd > 0, `${V.id}：好みと、敵の数の上のせ`);
    assert.equal(Boolean(P.watch), V.level === 'lower', `${V.id}：見張りは、下の階だけ`);
    if (P.watch) { assert.ok(P.watch[0] > P.watch[1], '強い見張りのほうが、育った子'); deep.push(...P.watch); }
  }
  assert.deepEqual(deep, [8, 7, 6, 5, 4, 3, 2, 1], '見張りは、上から 8 人。奥の階層ほど、育った子');
  for (const id of CASTLE_REGULARS) assert.ok(all.includes(id), `なじみの子 ${id} は、城に来られる`);
  for (const l of LINEAGE_IDS) { assert.equal(CASTLE_TRAITS[l]?.length, 2, `${l}：エリートの能力`); for (const t of CASTLE_TRAITS[l]) assert.ok(B.elite.traits[t], `${l}：${t}`); }
  for (const id of all) {
    const e = ENEMIES_BY_ID[id];
    assert.ok(!e.boss && !e.npcOnly && !e.cloneSpawn, `${id}：ボス・召喚の子・分身は来ない`);
    assert.ok(castleTraits(id)?.length >= 2, `${id}：城では、エリート`);
  }
}

// ---- 決め方：いろいろな育ちの記録で ----
const grow = (pick) => { const p = createDefaultSave().persistent; for (const id of all) { const n = pick(id); if (n > 0) p.skillTrees[id] = { pts: { charm: n, cruel: Math.floor(n / 2), tease: 0 } }; } return p; };
{
  // だれも育っていない：なじみの子から
  assert.deepEqual(castleCalled(createDefaultSave().persistent, B), CASTLE_REGULARS.slice(0, N), 'だれも育っていないうちは、なじみの子');
  // 育った子が、かならず来る（なじみでない子でも）
  const p1 = grow((id) => ({ nekoMaid: 90, yuFox: 40, hipThief: 1 }[id] ?? 0));
  assert.deepEqual(castleCalled(p1, B).slice(0, 3), ['nekoMaid', 'yuFox', 'hipThief'], '少しでも育った子は、なじみの子より先');
  assert.ok(stageRoster('brothel', p1).has('nekoMaid') && stageRoster('brothel', p1).has('pinkSaint'), 'ステージの子：来る子と、城の主');
  // デバッグの「この子だけ出す」
  const only = grow(() => 0);
  only.debugSettings.enemySpawnWeights = Object.fromEntries(B.dungeon.enemySpecies.map((id) => [id, id === 'peachGal' ? 1 : 0]));
  assert.deepEqual(castleCalled(only, B), ['peachGal'], 'この子だけ出す');
  assert.ok(CASTLE_CAST_MAPS.every((m) => castlePlan(only, B).maps[m].girls.peachGal > 0));

  let alone = 0;
  for (let i = 0; i < 80; i++) {
    const dense = Math.random();
    const p = grow(() => (Math.random() < dense ? Math.floor(Math.random() ** 2 * 400) : 0));
    const plan = castlePlan(p, B), rank = new Map(plan.called.map((id, k) => [id, k]));
    assert.equal(plan.called.length, N, `${N} 人`);
    for (let k = 1; k < N; k++) assert.ok(webGrowth(p, plan.called[k - 1]) >= webGrowth(p, plan.called[k]), '育った順');
    const least = webGrowth(p, plan.called.at(-1));
    for (const id of all) if (!rank.has(id)) assert.ok(webGrowth(p, id) <= least, `${id} より育った子が、来ている`);
    const maps = Object.fromEntries(plan.called.map((id) => [id, 0]));
    for (const m of CASTLE_CAST_MAPS) {
      const M = plan.maps[m], ids = Object.keys(M.girls);
      assert.ok(ids.length >= CASTLE_CAST_CFG.perMap && ids.length <= CASTLE_CAST_CFG.perMap + 2, `${m}：${ids.length} 人`);
      for (const id of ids) { if (rank.has(id)) maps[id] += 1; else assert.ok(M.mates.includes(id), `${m}：${id} は、組の相方`); }
      assert.ok(M.combos.length >= 1 && M.combos.length <= CASTLE_CAST_CFG.comboMax, `${m}：組がある`);
      for (const c of M.combos) assert.ok(COMBO_BY_ID2[c].members.every((g) => M.girls[g] > 0), `${m}：${c} は、そろう`);
      for (const g of M.mates) assert.ok(COMBO_BY_ID2[M.combos[0]].members.includes(g), `${m}：相方の ${g} は、看板の組の子`);
      const W = CASTLE_PLACES[m].watch;
      assert.deepEqual(M.watchers, W ? W.map((n) => plan.called[n - 1]) : [], `${m}：見張り`);
    }
    for (const id of plan.called) assert.ok(maps[id] >= 1, `${id} は、どこかの地図にいる`);
    const mean = (a, b) => plan.called.slice(a, b).reduce((n, id) => n + maps[id], 0) / (b - a);
    assert.ok(mean(0, 6) > mean(12, 18), '育った子ほど、あちこちで会う');
    if (new Set(CASTLE_CAST_MAPS.map((m) => plan.maps[m].combos[0])).size < 7) alone += 1;
    assert.deepEqual(Object.keys(plan.maps.throne.girls), plan.called, '最上階は、来る子の全員から');
  }
  assert.ok(alone <= 8, `看板の組は、地図ごとにちがう（同じ組ばかりの城 ${alone}/80）`);
}

// ---- 冒険のあいだは、変わらない。消えた子のいる古い記録は、作り直す ----
{
  const save = createDefaultSave();
  const plan = castlePlanOf(save, B);
  save.persistent.skillTrees.peachGal = { pts: { charm: 999, cruel: 0, tease: 0 } };
  assert.equal(castlePlanOf(save, B), plan, '途中で育っても、この冒険の顔ぶれは同じ');
  assert.ok(castlePlanIds(plan).length >= N);
  plan.maps.gate.girls = { goneGirl: 1 };
  assert.equal(castlePlanOf(save, B).called[0], 'peachGal', '作り直した');
}

function setup(floor, p = null) {
  const save = createDefaultSave();
  if (p) save.persistent = p;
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

// ---- 実際の湧き：その地図の顔ぶれだけ・看板の組がそろう・見張りは決まった子・全員エリート ----
for (let f = 1; f <= 9; f++) {
  let sig = 0;
  const REP = 6;
  for (let rep = 0; rep < REP; rep++) {
    const { exp, run } = setup(f, grow(() => (Math.random() < 0.4 ? Math.floor(Math.random() * 300) : 0)));
    const V = exp.brothelVariant, C = run.castleCast.maps[V.id];
    const enemies = exp.units.filter((u) => u.kind === 'enemy' && u.decoyOf == null && !ENEMIES_BY_ID[u.speciesId]?.npcOnly);
    for (const u of enemies) {
      if (!u.watchPost && !u.pairSpawned && u.sisterOf == null) assert.ok(C.girls[u.speciesId] > 0, `${V.id}：${u.speciesId} は、この地図の顔ぶれ`);
      if (!u.pairSpawned) for (const t of castleTraits(u.speciesId)) assert.ok(u.elite?.traits.includes(t), `${V.id}：${u.speciesId} は、エリート（${t}）`);
    }
    if (enemies.some((u) => u.comboId === C.combos[0])) sig += 1;
    if (V.level === 'lower') {
      const ws = exp.units.filter((u) => u.watchPost);
      for (const u of ws) assert.equal(u.speciesId, C.watchers[u.watchPost.strong ? 1 : 0], `${V.id}：見張り`);
      if (V.vip) {
        const lead = ws.find((u) => u.name.startsWith('重臣・'));
        assert.equal(lead?.speciesId, run.castleCast.called[0], '寝室の回廊の重臣は、いちばん育った子');
      }
    }
  }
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
// ---- だれが集まっているかを、城の 1 階で知らせる（まだだれも育っていなければ、知らせない） ----
for (const grown of [false, true]) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  if (grown) for (const [i, id] of ['yuFox', 'kissDevil', 'roseWitch', 'nekoMaid'].entries()) save.persistent.skillTrees[id] = { pts: { charm: 40 - i * 5, cruel: 0, tease: 0 } };
  const names = ['yuFox', 'kissDevil', 'roseWitch'].map((id) => ENEMIES_BY_ID[id].name);
  assert.deepEqual(castleHeads(save.persistent, B), grown ? names : []);
  const exp = new Exploration(B, save), logs = [], said = [];
  exp.combat.on('log', (key, params) => logs.push([key, params]));
  exp.combat.on('skillLine', (q) => said.push(q.line));
  exp.combat.later = (_s, fn) => fn();
  exp.startFloor(1);
  assert.deepEqual(logs.filter(([k]) => k === 'castleArrive').map(([, q]) => q.names), grown ? [names.join('・')] : []);
  assert.ok(said.includes(CASTLE_VOICE.gate[0]) && (grown ? CASTLE_GROWN_VOICE.some((l) => said.includes(l)) : said.includes(CASTLE_VOICE.gate[1])), '城の主が、呼んだ子のことを言う');
}
console.log('castle cast: ok');
