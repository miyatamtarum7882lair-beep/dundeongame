// File: src/data/castleCast.js
// 淫魔城（ステージ 5）の、地図ごとの顔ぶれ（2026-12-05 作り直し。docs/final-girls/castle-rebuild.md）
//   どの地図も、同じ子がまんべんなく出るのをやめて、その場所らしい子が出るようにした
//   residents  その地図の住人（出現率の倍率）。ここに無い城の子は、others 倍（めったに出ない）
//   guests     その地図にだけ来る、ほかのステージの子（城に召し上げられた子）。出現の share（全体に占める割合）
//   combos     看板の組：その地図では、1 組は必ずそろって湧く（そろえられる組のうち 1 つ）
//   watchers   下の階の大階段の見張り [ふつう, もっと強い]（どちらの階段になるかは、くじ）
//   enemyAdd   敵の数の上のせ（地図が広いので）
//   数値は仮
export const CASTLE_CAST_CFG = { others: 0.2, guestShare: 0.14, signature: 1, roomCombos: 1 };

export const CASTLE_CAST = {
  gate: {
    residents: { bellGirl: 3, scentBunny: 2.5, squatBunny: 2, hushCat: 2, pirate: 1.5, crestGal: 1 },
    guests: ['kissBunny'], combos: ['streetBell', 'scentQueue'], enemyAdd: 1
  },
  servants: {
    residents: { squatBunny: 3, crestGal: 3, bellGirl: 2, scentBunny: 2, lickOnee: 2, rainOnee: 2 },
    guests: ['jitoMaid', 'nekoMaid'], combos: ['maidTraining', 'crestTongue', 'scentQueue'],
    watchers: ['squatBunny', 'prefect'], enemyAdd: 1
  },
  academy: {
    residents: { seniorWitch: 3, prefect: 3, dropoutMage: 3, bully: 2.5, copyImp: 1.5 },
    guests: ['shrinkWitch'], combos: ['shrinkLesson', 'remedialDemo', 'afterSchool'], enemyAdd: 1
  },
  greatHall: {
    residents: { queenSucc: 2.5, crowdOnee: 3, bellGirl: 2.5, lickOnee: 2, crestGal: 1.5, pirate: 1.5 },
    guests: ['veilDancer', 'fallenDancer'], combos: ['banquetDance', 'bellRush', 'crestTongue'],
    watchers: ['crowdOnee', 'queenSucc'], enemyAdd: 1
  },
  gallery: {
    residents: { fallingAngel: 3, whiteSucc: 3, hushCat: 2, copyImp: 1.5, queenSucc: 1.5 },
    guests: ['maskedNun', 'hypnoSister'], combos: ['veiledConfession', 'almsCleansing'], enemyAdd: 1
  },
  milkery: {
    residents: { collarImp: 3, squatBunny: 2.5, pirate: 2, crowdOnee: 2, bully: 1.5 },
    guests: ['tamer', 'milkMama'], combos: ['collarHandover', 'milkSqueeze', 'lootTribute'],
    watchers: ['collarImp', 'pirate'], enemyAdd: 1
  },
  overlook: {
    residents: { scentBunny: 3, hushCat: 2.5, rainOnee: 2.5, lickOnee: 2, crestGal: 1.5 },
    guests: ['pinkBreathImp'], combos: ['scentQueue', 'secretShelter'], enemyAdd: 1
  },
  corridor: {
    residents: { peachHorn: 3, violetHorn: 3, rainOnee: 2, hushCat: 2, whiteSucc: 1.5, queenSucc: 1.5 },
    guests: ['pamperOnee', 'sweetOnee'], combos: ['jealousPamper', 'hornBedtime', 'secretShelter'],
    watchers: ['violetHorn', 'queenSucc'], enemyAdd: 1   // 見張りは、城の重臣
  },
  mirrorHall: {
    residents: { copyImp: 3, queenSucc: 2.5, whiteSucc: 2, violetHorn: 2, peachHorn: 1.5 },
    guests: ['twinAngel', 'twinDevil'], combos: ['throneFootrest', 'castleLords', 'hoardCopy'], enemyAdd: 1
  },
  throne: { residents: {}, guests: [], combos: [] }
};

/** その地図の出現率（spawnWeightsFor の結果を、地図の顔ぶれで直す）。roster：城の子 */
export function castleCastWeights(weights, mapId, roster) {
  const C = CASTLE_CAST[mapId];
  if (!C || !Object.keys(C.residents).length) return weights;
  const K = CASTLE_CAST_CFG;
  const inRoster = new Set(roster);
  const out = {};
  for (const [id, w] of Object.entries(weights)) {
    if (!(w > 0) || !inRoster.has(id)) { out[id] = 0; continue; }
    out[id] = w * (C.residents[id] ?? K.others);
  }
  // ゲスト：城の子の合計に対して guestShare になるよう、等分
  const home = Object.values(out).reduce((a, b) => a + b, 0);
  const guests = (C.guests ?? []).filter((id) => id in weights);
  if (guests.length && home > 0) {
    const each = (home * K.guestShare) / (1 - K.guestShare) / guests.length;
    for (const id of guests) out[id] = each;
  }
  return out;
}

/** 城にくるゲストの全員（data/stageGuests.js の淫魔城） */
export const CASTLE_ALL_GUESTS = [...new Set(Object.values(CASTLE_CAST).flatMap((c) => c.guests ?? []))];
