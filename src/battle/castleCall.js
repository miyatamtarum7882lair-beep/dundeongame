// File: src/battle/castleCall.js
// 淫魔城に、だれが来るか（2026-12-31。数と場所の好みは data/castleCast.js・docs/final-girls/castle-rebuild.md）
//   castleCalled：ウェブの育った順の、来る子（図鑑・全体図の印にも使う）
//   castlePlan：地図ごとの顔ぶれ・組・見張り。冒険を始めたときに 1 度だけ作って、currentRun.castleCast に持つ（続きから遊んでも同じ）
//     1. 来る子どうしの組を、合う地図へ 1 組ずつ置く
//     2. 残りの枠を、場所の好みで埋める（育った子ほど、多くの地図に出る）
//     3. 地図ごとに、看板の組を 1 つ決める（なるべく、地図ごとにちがう組）。無い地図には、だれかの相方を呼ぶ（来る子でなくても、その地図にだけ来る）
//   画面に依存しない
import { ENEMIES, ENEMIES_BY_ID } from '../data/enemies.js';
import { GIRL_COMBOS } from '../data/girlCombos.js';
import { lineageOf } from '../data/lineages.js';
import { CASTLE_CAST_CFG, CASTLE_CAST_MAPS, CASTLE_PLACES, CASTLE_REGULARS, CASTLE_TRAITS } from '../data/castleCast.js';

const REGULAR = new Map(CASTLE_REGULARS.map((id, i) => [id, i]));

/** 城に来られる子：ふつうに出る子だけ（ボス・召喚でだけ出る子・分身・仲間だった子は来ない）。デバッグの「この子だけ出す」にも従う */
export function castleCandidates(p, B) {
  const d = p?.debugSettings ?? {}, on = new Set(B.dungeon.enemySpecies);
  const debug = (id) => (d.stageSpawnWeights?.brothel?.[id] ?? d.enemySpawnWeights?.[id] ?? 1) > 0;
  return ENEMIES.filter((e) => on.has(e.id) && !e.boss && !e.npcOnly && !e.cloneSpawn && !e.unique && debug(e.id)).map((e) => e.id);
}

/** その子のウェブの育ち（3 つの道の点の合計。周をまたいで、ずっと増える） */
export function webGrowth(p, id) {
  return Object.values(p?.skillTrees?.[id]?.pts ?? {}).reduce((n, v) => n + Math.max(0, Number(v) || 0), 0);
}

/** 淫魔城に来る子（育った順）。育ちが同じなら、城のなじみの子から */
export function castleCalled(p, B, n = CASTLE_CAST_CFG.called) {
  const all = castleCandidates(p, B), order = new Map(all.map((id, i) => [id, i]));
  const key = (id) => REGULAR.get(id) ?? 1000 + order.get(id);
  return all.sort((a, b) => webGrowth(p, b) - webGrowth(p, a) || key(a) - key(b)).slice(0, n);
}

/** 城に来る子のうち、いちばん育っている子（名前。まだだれも育っていなければ、空）：出撃の小窓・城の 1 階の知らせ */
export function castleHeads(p, B, n = 3) {
  return castleCalled(p, B, n).filter((id) => webGrowth(p, id) > 0).map((id) => ENEMIES_BY_ID[id].name);
}

/** その地図に、どれだけ合うか（0〜3） */
export function placeTaste(mapId, id) {
  const P = CASTLE_PLACES[mapId], e = ENEMIES_BY_ID[id];
  if (!P || !e) return 0;
  return (P.lineages.includes(lineageOf(id)) ? 2 : 0) + ((e.sourceAttrs ?? [e.attr]).some((a) => P.parts.includes(a)) ? 1 : 0);
}

const castleCombos = (ok) => GIRL_COMBOS.filter((c) => c.members.every((m) => ok.has(m)));

/**
 * 地図ごとの顔ぶれ
 * @returns {{ called: string[], maps: Record<string, { girls: Record<string, number>, mates: string[], combos: string[], watchers: string[] }> }}
 *   girls：子 → 出やすさ（相方も入る）・mates：組の相方として呼ばれた子
 */
export function castlePlan(p, B, rnd = Math.random) {
  const K = CASTLE_CAST_CFG;
  const called = castleCalled(p, B), rank = new Map(called.map((id, i) => [id, i]));
  const all = new Set(castleCandidates(p, B));
  const left = new Map(called.map((id, i) => [id, (K.maps.find(([to]) => i < to) ?? K.maps.at(-1))[1]]));
  const cast = Object.fromEntries(CASTLE_CAST_MAPS.map((m) => [m, new Set()]));
  const mates = Object.fromEntries(CASTLE_CAST_MAPS.map((m) => [m, new Set()]));
  const first = new Map();   // 地図 → はじめに置いた組
  const age = (c) => c.members.reduce((n, m) => n + (rank.get(m) ?? called.length + 4), 0) / c.members.length;   // 小さいほど、育った子の組
  const put = (m, id) => { cast[m].add(id); left.set(id, (left.get(id) ?? 0) - 1); };
  const taste = (m, ids) => ids.reduce((n, id) => n + placeTaste(m, id), 0) / ids.length;
  const pick = (list, score) => list.map((v) => [score(v) + rnd() * 0.5, v]).sort((a, b) => b[0] - a[0])[0]?.[1] ?? null;

  // 1. 来る子どうしの組：育った子の組から、いちばん合う、まだ組の無い地図へ
  for (const c of castleCombos(new Set(called)).sort((a, b) => age(a) - age(b))) {
    const m = pick(CASTLE_CAST_MAPS.filter((id) => !first.has(id) && cast[id].size + c.members.length <= K.perMap && c.members.every((g) => cast[id].has(g) || left.get(g) > 0)), (id) => taste(id, c.members));
    if (!m) continue;
    for (const g of c.members) if (!cast[m].has(g)) put(m, g);
    first.set(m, c.id);
  }
  // 2. 残りの枠：いちばん合う組み合わせ（子 × 地図）から
  const pairs = called.flatMap((g) => CASTLE_CAST_MAPS.map((m) => ({ g, m, s: placeTaste(m, g) + rnd() })));
  for (const { g, m } of pairs.sort((a, b) => b.s - a.s)) if (left.get(g) > 0 && !cast[m].has(g) && cast[m].size < K.perMap) put(m, g);
  for (const m of CASTLE_CAST_MAPS) {
    for (const g of [...called].sort((a, b) => left.get(b) - left.get(a) || rank.get(a) - rank.get(b))) {
      if (cast[m].size >= K.perMap) break;
      if (!cast[m].has(g)) put(m, g);
    }
  }
  // 3. 看板の組：もうそろっている組 → だれかの相方を呼ぶ組。なるべく、ほかの地図とちがう組で
  const taken = new Set(first.values()), open = castleCombos(all);
  const lacks = (c, m) => c.members.filter((g) => !cast[m].has(g)).length;
  for (const m of CASTLE_CAST_MAPS) {
    if (first.has(m)) continue;
    const c = pick(open.filter((q) => lacks(q, m) < q.members.length), (q) => -lacks(q, m) * 40 - age(q) - (taken.has(q.id) ? 60 : 0));
    if (!c) continue;
    first.set(m, c.id);
    taken.add(c.id);
    for (const g of c.members) if (!cast[m].has(g)) { cast[m].add(g); mates[m].add(g); }
  }

  const top = Math.max(1, ...called.map((id) => webGrowth(p, id))), grown = called.some((id) => webGrowth(p, id) > 0);
  const weigh = (id) => (rank.has(id) ? 1 + (grown ? (webGrowth(p, id) / top) * K.growthWeight : 0) : K.mateWeight);
  const maps = Object.fromEntries(CASTLE_CAST_MAPS.map((m) => {
    const combos = open.filter((c) => !lacks(c, m)).sort((a, b) => (b.id === first.get(m)) - (a.id === first.get(m)) || age(a) - age(b)).slice(0, K.comboMax).map((c) => c.id);   // はじめが、看板の組
    const girls = Object.fromEntries([...cast[m]].map((id) => [id, mates[m].has(id) ? K.mateWeight : weigh(id)]));
    return [m, { girls, mates: [...mates[m]], combos, watchers: (CASTLE_PLACES[m].watch ?? []).map((n) => called[n - 1]).filter(Boolean) }];
  }));
  maps.throne = { girls: Object.fromEntries(called.map((id) => [id, weigh(id)])), mates: [], combos: [], watchers: [] };
  return { called, maps };
}

/** その冒険の顔ぶれ（無ければ、いま作って、冒険の記録に持つ）。消えた子のいる古い記録は、作り直す */
export function castlePlanOf(save, B) {
  const run = save.currentRun, had = run.castleCast;
  if (had?.called?.length && had.maps && CASTLE_CAST_MAPS.every((m) => Object.keys(had.maps[m]?.girls ?? {}).length && Object.keys(had.maps[m].girls).every((id) => ENEMIES_BY_ID[id]))) return had;
  run.castleCast = castlePlan(save.persistent, B);
  return run.castleCast;
}
/** 顔ぶれの全員（来る子と、組の相方） */
export const castlePlanIds = (plan) => [...new Set([...(plan?.called ?? []), ...Object.values(plan?.maps ?? {}).flatMap((m) => Object.keys(m.girls))])];

/** 城での、エリートの能力（生まれつきがあれば、それ） */
export const castleTraits = (id) => ENEMIES_BY_ID[id]?.native ?? CASTLE_TRAITS[lineageOf(id)] ?? null;

/** その地図の出現率（敵ID → 重み） */
export function castleWeights(plan, mapId, species) {
  const girls = plan?.maps?.[mapId]?.girls ?? {};
  return Object.fromEntries(species.map((id) => [id, girls[id] ?? 0]));
}
