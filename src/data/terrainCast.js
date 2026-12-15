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
  },
  // 東洋の町（2026-12-15）：街区に合う子。町の 6 人（data/eastGirls.js）は、街区ごとに 1 人が看板（×3）。仙女は、どの街区にも
  east: {
    onsen: { yuFox: 3, bustFox: 2, peonyFox: 2 },                   // 露天風呂：幻の九尾（九尾の一族）
    inn: { pandaMaid: 3, oldFox: 2, shrinkWitch: 1.5, milkMama: 1.5 },   // 宿の座敷：お世話係と、小さくする魔法
    apothecary: { nurseImp: 3, fallenSister: 2 },                   // 薬屋通り：診療所のナース
    sakura: { fallenPaladin: 3, veilDancer: 2, bellGirl: 1.5 },     // 夜桜の舞台：堕ちた聖騎士・舞台の踊り手・お祭りの鈴
    lakeside: { goldBikini: 3, pirate: 2 },                         // 湖畔の浜：金ビキニのギャル・船を着けた海賊
    pavilion: { sealNymph: 2, dragonMiko: 2 }                       // 楼閣の庭：楼閣の仙女・社の巫女
  }
};

/** その地形の倍率（無ければ null） */
export function terrainCastOf(stageId, terrain) {
  return TERRAIN_CAST[stageId ?? 'dungeon']?.[terrain] ?? null;
}
