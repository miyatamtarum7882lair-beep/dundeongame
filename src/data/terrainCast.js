// File: src/data/terrainCast.js
// マップ（地形）ごとの、よく出る子（2026-12-10。docs/enemy-restage.md）
//   迷宮・草原・繁華街：その地形らしい子の出やすさの倍率（ここに無い子は ×1）。数値は仮
//   屋敷は部屋ごと（data/mansionRooms.js の MANSION_FAVORITES）、淫魔城は地図ごと（data/castleCast.js）
export const TERRAIN_CAST = {
  dungeon: {
    prison: { collarImp: 3, thiefChan: 1.5 },                       // 牢獄：首輪とペット
    bath: { lickOnee: 3, sweetOnee: 1.5 },                          // 霧の浴場：湯気の向こうの音と想像
    library: { dropoutMage: 3, twinAngel: 2.5, twinDevil: 2.5 }     // 崩れた書庫：失敗魔法・棚の陰のささやき
  },
  meadow: {
    meadow: { tamer: 2.5, milkMama: 2, bellGirl: 2 },               // 草原：お散歩・牧場・どこまでも鳴る鈴
    forest: { hushCat: 3 },                                         // 森：目の届かない所へ連れ出す
    riverside: { milkMama: 2, bellGirl: 1.5 },
    flowerField: { scentBunny: 3 }                                  // お花畑：香り
  },
  district: {
    rain: { rainOnee: 3 },                                          // 雨の裏通り：傘に入っていきなよ
    club: { crowdOnee: 3 },                                         // 地下のクラブ：満員
    plaza: { crowdOnee: 2 },
    tavern: { pirate: 3 },                                          // 酒場：お宝と港の話
    slum: { pirate: 2 }
  }
};

/** その地形の倍率（無ければ null） */
export function terrainCastOf(stageId, terrain) {
  return TERRAIN_CAST[stageId ?? 'dungeon']?.[terrain] ?? null;
}
