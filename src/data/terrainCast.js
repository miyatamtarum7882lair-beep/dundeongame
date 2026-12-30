// File: src/data/terrainCast.js
// マップ（地形）ごとの、よく出る子（2026-12-10。docs/enemy-restage.md）
//   迷宮・草原・繁華街：その地形らしい子の出やすさの倍率（ここに無い子は ×1）。数値は仮
//   屋敷は部屋ごと（data/mansionRooms.js の MANSION_FAVORITES）、淫魔城は地図ごと（data/castleCast.js）
import { LAGOON_SHORE } from './lagoonCast.js';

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
  },
  // サキュバス学園（2026-12-19。docs/academy/stage.md）：区画に合う子。学園の子は 22 人と多いので、看板の倍率は高め（×4〜5）。ゲスト（data/stageGuests.js）も、合う区画に
  academy: {
    classWing: { brushSensei: 4, stringSensei: 4, thighSensei: 4, pafuMaid: 4, prefect: 2, bully: 2 },                 // 教室棟：先生たちと、学園祭のメイド喫茶
    clinicLab: { hipDropNurse: 4, pressChemist: 4, stockingHonor: 4, cleavageWitch: 4, seniorWitch: 2, dropoutMage: 2 },   // 保健室と理科室：保健の先生・化学部長・優等生・魔法薬学の魔女
    gymField: { toeGymnast: 4, flickRunner: 4, thighClampAdventurer: 4, kissmarkCheer: 4 },                           // 体育館とグラウンド：運動部と応援団
    poolBeach: { kneadKickSwimmer: 5, liftGal: 5, kissmarkCheer: 1.5, thighClampAdventurer: 1.5 },                    // プールと臨海の浜：水泳部・臨海学校のギャル
    canteen: { lickClerk: 5, heartHandsMaid: 5, pafuMaid: 2, candyBunny: 2 },                                         // 購買と調理室：購買部・メイド
    bookMusic: { heartbeatLibrarian: 4, fanserviceIdol: 4, hipSwayDancer: 4, nigiIdol: 2, seniorWitch: 1.5 },         // 図書室と音楽室：図書委員・軽音部のアイドル・舞姫
    dormShrine: { padlockMaid: 4, candyBunny: 4, bosomMiko: 4, traineeSuccubus: 2 },                                  // 寮と裏庭の社：寮のメイド・飼育委員・狐巫女
    councilRoom: { stockingHonor: 3, padlockMaid: 2, prefect: 3 }                                                     // 生徒会室：生徒会長のそばに、優等生と風紀委員長
  },
  // 花ひらく水の都（2026-12-30）：橋の子。岸の子は、花の数だけ別に置く（dungeon/shoreGirls.js）ので、ここでは少なめに
  lagoon: Object.fromEntries(Object.entries({
    lilyGarden: { shoeCat: 3, flowerWolf: 3, wrapBunny: 2 },        // 睡蓮の庭：葉の下の猫・花冠の狼
    floatMarket: { sweetsBunny: 3, ferryCaptain: 2, tapeCat: 2 },   // 水上の市場：お菓子と布の売り子・荷を渡す船長
    canalRow: { tapeCat: 3, shoeCat: 3, railingGal: 2 },            // 運河の家並み：二人組の猫メイド・欄干で休む子
    fountainCourt: { powderImp: 3, wrapBunny: 3, sweetsBunny: 1.5 }, // 噴水の宮：お化粧・花束
    glassHouse: { wrapBunny: 3, flowerWolf: 3, powderImp: 2 },      // 硝子の温室：花の子
    boatInn: { ferryCaptain: 3, railingGal: 3, tapeCat: 1.5 },      // 舟の宿
    moonPalace: { ferryCaptain: 2, powderImp: 2, flowerWolf: 2 }    // 月の水殿
  }).map(([k, v]) => [k, { ...Object.fromEntries(LAGOON_SHORE.map((id) => [id, 0.15])), ...v }]))
};

/** その地形の倍率（無ければ null） */
export function terrainCastOf(stageId, terrain) {
  return TERRAIN_CAST[stageId ?? 'dungeon']?.[terrain] ?? null;
}
