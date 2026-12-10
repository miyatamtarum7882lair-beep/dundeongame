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
  // 2026-12-10：城の子の付け替え（data/enemies.js の RESTAGE。城の子は 23 人 → 15 人）。ほかのステージへ移った子は、元の地図にゲスト（城に召し上げられた子）として残す
  //   竜娘・爪の大悪魔：前はどの地図の住人でもなかった（めったに出なかった）。大広間・見下ろし・搾精場・鏡の間の住人に
  gate: {
    residents: { squatBunny: 2.5, crestGal: 2, copyImp: 2, queenSucc: 1.5, bully: 1 },
    guests: ['kissBunny', 'bellGirl', 'scentBunny'], combos: ['streetBell', 'scentQueue'], enemyAdd: 1
  },
  servants: {
    residents: { squatBunny: 3, crestGal: 2.5, bully: 2, copyImp: 1.5, prefect: 1 },
    guests: ['jitoMaid', 'nekoMaid', 'lickOnee'], combos: ['maidTraining', 'crestTongue'],
    watchers: ['squatBunny', 'prefect'], enemyAdd: 1
  },
  academy: {
    residents: { seniorWitch: 3, prefect: 3, shrinkWitch: 3, bully: 2.5, copyImp: 1 },
    guests: ['dropoutMage'], combos: ['shrinkLesson', 'remedialDemo', 'afterSchool'], enemyAdd: 1
  },
  greatHall: {
    residents: { queenSucc: 3, dragonMiko: 2.5, crestGal: 2, whiteSucc: 1.5, squatBunny: 1.5, copyImp: 1 },
    guests: ['veilDancer', 'fallenDancer', 'bellGirl', 'crowdOnee'], combos: ['banquetDance', 'bellRush', 'hoardCopy'],
    watchers: ['dragonMiko', 'queenSucc'], enemyAdd: 1
  },
  gallery: {
    residents: { fallingAngel: 3, whiteSucc: 3, copyImp: 1.5, queenSucc: 1.5, violetHorn: 1 },
    guests: ['maskedNun', 'hypnoSister'], combos: ['veiledConfession', 'almsCleansing'], enemyAdd: 1
  },
  milkery: {
    residents: { squatBunny: 3, clawFiend: 2, bully: 2, crestGal: 2, queenSucc: 1 },
    guests: ['tamer', 'milkMama', 'collarImp', 'pirate'], combos: ['collarHandover', 'milkSqueeze', 'lootTribute'],
    watchers: ['clawFiend', 'squatBunny'], enemyAdd: 1
  },
  overlook: {
    residents: { whiteSucc: 2.5, clawFiend: 2.5, dragonMiko: 2.5, copyImp: 2, crestGal: 1.5, squatBunny: 1 },
    guests: ['pinkBreathImp', 'scentBunny', 'hushCat', 'rainOnee', 'lickOnee'], combos: ['scentQueue', 'secretShelter'], enemyAdd: 1
  },
  corridor: {
    residents: { peachHorn: 3, violetHorn: 3, whiteSucc: 1.5, queenSucc: 1.5, clawFiend: 1 },
    guests: ['pamperOnee', 'sweetOnee', 'hushCat', 'rainOnee'], combos: ['jealousPamper', 'hornBedtime', 'secretShelter'],
    watchers: ['violetHorn', 'queenSucc'], enemyAdd: 1   // 見張りは、城の重臣
  },
  mirrorHall: {
    residents: { copyImp: 3, queenSucc: 2.5, whiteSucc: 2, violetHorn: 2, clawFiend: 2, peachHorn: 1.5, dragonMiko: 1.5 },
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
