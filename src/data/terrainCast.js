// File: src/data/terrainCast.js
// マップ（地形）ごとの、よく出る子（2026-12-10。docs/enemy-restage.md）
//   迷宮・草原・繁華街：その地形らしい子の出やすさの倍率（ここに無い子は ×1）。数値は仮
//   屋敷は部屋ごと（data/mansionRooms.js の MANSION_FAVORITES）。淫魔城は、ウェブの育った子が来る（battle/castleCall.js）
import { LAGOON_SHORE } from './lagoonCast.js';

export const TERRAIN_CAST = {
  dungeon: {
    prison: { collarImp: 3, thiefChan: 1.5, queenSucc: 1.5 },       // 牢獄：首輪とペット・牢の女王（2026-12-31）
    bath: { lickOnee: 3, sweetOnee: 1.5 },                          // 霧の浴場：湯気の向こうの音と想像
    library: { dropoutMage: 3, twinAngel: 2.5, twinDevil: 2.5 },    // 崩れた書庫：失敗魔法・棚の陰のささやき
    aqueduct: { lickOnee: 2.5, thiefChan: 2, clawFiend: 1.5 },      // 地下水路（2026-12-31）：水音にまぎれる声・向こう岸からのいたずら・奥にひそむ大悪魔
    fungus: { sweetOnee: 2.5, dropoutMage: 2 }                      // 光るきのこの洞：甘い胞子・灯りの陰の実験
  },
  meadow: {
    meadow: { tamer: 2.5, milkMama: 2, bellGirl: 2 },               // 草原：お散歩・牧場・どこまでも鳴る鈴
    forest: { hushCat: 3 },                                         // 森：目の届かない所へ連れ出す
    riverside: { milkMama: 2, bellGirl: 1.5 },
    flowerField: { scentBunny: 3 },                                 // お花畑：香り
    windmill: { milkMama: 2.5, bellGirl: 2, tamer: 1.5 },           // 風車の丘（2026-12-31）：麦と牧場・風にのる鈴
    ruins: { hushCat: 2.5, scentBunny: 1.5 }                        // 苔むした遺跡：壁の陰へ連れ出す
  },
  district: {
    rain: { rainOnee: 3 },                                          // 雨の裏通り：傘に入っていきなよ
    club: { crowdOnee: 3, gyaruAlly: 3, squatBunny: 2.5, crestGal: 2 },   // 地下のクラブ：満員・ギャル・店のバニーメイド・淫紋のギャル（2026-12-31）
    plaza: { crowdOnee: 2, gyaruAlly: 2 },
    tavern: { pirate: 3, squatBunny: 2 },                           // 酒場：お宝と港の話・お酌のバニーメイド（2026-12-31）
    slum: { pirate: 2, crestGal: 2 },
    arcade: { crowdOnee: 2, gyaruAlly: 2 },                         // アーケード通り：人ごみ・街で遊ぶギャル（2026-12-31）
    rooftop: { rainOnee: 1.5 }                                      // 屋上のネオン：夜空の下の、傘の子（2026-12-31）
  },
  // 東洋の町（2026-12-15）：街区に合う子。町の子（data/eastGirls.js の 6 人・2026-12-31 から黒チャイナのおねえさんと恋人ねこちゃんも）は、合う街区で ×3。仙女は、どの街区にも
  east: {
    onsen: { yuFox: 3, bustFox: 2, peonyFox: 2 },                   // 露天風呂：幻の九尾（九尾の一族）
    inn: { pandaMaid: 3, peachHorn: 2.5, violetHorn: 2.5, oldFox: 2, chinaAlly: 2, milkMama: 1.5 },   // 宿の座敷：お世話係・添い寝の姉妹・按摩の出張（2026-12-31）
    apothecary: { nurseImp: 3, chinaAlly: 3, shrinkWitch: 3, fallenSister: 2 },   // 薬屋通り：診療所のナース・ツボとお香の店・小さくする薬の魔女（2026-12-31）
    sakura: { fallenPaladin: 3, veilDancer: 2, bellGirl: 1.5, loverAlly: 3 },     // 夜桜の舞台：堕ちた聖騎士・舞台の踊り手・お祭りの鈴・お花見デート（2026-12-31）
    lakeside: { goldBikini: 3, pirate: 2, loverAlly: 2 },           // 湖畔の浜：金ビキニのギャル・船を着けた海賊・浜のデート（2026-12-31）
    bamboo: { dragonMiko: 3, oldFox: 2, peonyFox: 1.5, sealNymph: 1.5, fallenSister: 1.5 },   // 竹林の小道：林に住む竜娘と狐・仙女（2026-12-31）
    festival: { copyImp: 3, bellGirl: 2.5, loverAlly: 2, pandaMaid: 1.5, veilDancer: 1.5, dragonMiko: 1.5 },   // 縁日の参道：お祭りの鈴と、お面のまねっこ小悪魔・社の竜娘・縁日のデート（2026-12-31）
    pavilion: { dragonMiko: 2.5, sealNymph: 2 }                     // 楼閣の庭：社の竜娘・楼閣の仙女
  },
  // サキュバス学園（2026-12-19。docs/academy/stage.md）：区画に合う子。学園の子は 22 人と多いので、看板の倍率は高め（×4〜5）。ゲスト（data/stageGuests.js）も、合う区画に
  academy: {
    classWing: { brushSensei: 4, stringSensei: 4, thighSensei: 4, pafuMaid: 4, prefect: 2, bully: 2 },                 // 教室棟：先生たちと、学園祭のメイド喫茶
    clinicLab: { hipDropNurse: 4, pressChemist: 4, stockingHonor: 4, cleavageWitch: 4, seniorWitch: 2, dropoutMage: 2, shrinkWitch: 2 },   // 保健室と理科室：保健の先生・化学部長・優等生・魔法薬学の魔女
    gymField: { toeGymnast: 4, flickRunner: 4, thighClampAdventurer: 4, kissmarkCheer: 4 },                           // 体育館とグラウンド：運動部と応援団
    poolBeach: { kneadKickSwimmer: 5, liftGal: 5, kissmarkCheer: 1.5, thighClampAdventurer: 1.5 },                    // プールと臨海の浜：水泳部・臨海学校のギャル
    canteen: { lickClerk: 5, heartHandsMaid: 5, pafuMaid: 2, candyBunny: 2 },                                         // 購買と調理室：購買部・メイド
    bookMusic: { heartbeatLibrarian: 4, fanserviceIdol: 4, hipSwayDancer: 4, nigiIdol: 2, seniorWitch: 1.5 },         // 図書室と音楽室：図書委員・軽音部のアイドル・舞姫
    dormShrine: { padlockMaid: 4, candyBunny: 4, bosomMiko: 4, traineeSuccubus: 2, copyImp: 2 },                                  // 寮と裏庭の社：寮のメイド・飼育委員・狐巫女
    councilRoom: { stockingHonor: 3, padlockMaid: 2, prefect: 3 }                                                     // 生徒会室：生徒会長のそばに、優等生と風紀委員長
  },
  // 花ひらく水の都（2026-12-30）：橋の子。岸の子は、花の数だけ別に置く（dungeon/shoreGirls.js）ので、ここでは少なめに
  lagoon: Object.fromEntries(Object.entries({
    lilyGarden: { shoeCat: 3, flowerWolf: 3, wrapBunny: 2, whiteSucc: 2 },   // 睡蓮の庭：葉の下の猫・花冠の狼・白い花の純白（2026-12-31）
    floatMarket: { sweetsBunny: 3, ferryCaptain: 2, tapeCat: 2 },   // 水上の市場：お菓子と布の売り子・荷を渡す船長
    canalRow: { tapeCat: 3, shoeCat: 3, railingGal: 2 },            // 運河の家並み：二人組の猫メイド・欄干で休む子
    fountainCourt: { powderImp: 3, wrapBunny: 3, fallingAngel: 2.5, sweetsBunny: 1.5 },   // 噴水の宮：お化粧・花束・舞いおりた天使（2026-12-31）
    glassHouse: { wrapBunny: 3, flowerWolf: 3, powderImp: 2 },      // 硝子の温室：花の子
    boatInn: { ferryCaptain: 3, railingGal: 3, tapeCat: 1.5 },      // 舟の宿
    moonPalace: { whiteSucc: 2.5, fallingAngel: 2, ferryCaptain: 2, powderImp: 2, flowerWolf: 2 }    // 月の水殿：白い水殿の二人（2026-12-31）
  }).map(([k, v]) => [k, { ...Object.fromEntries(LAGOON_SHORE.map((id) => [id, 0.15])), ...v }]))
};

/** その地形の倍率（無ければ null） */
export function terrainCastOf(stageId, terrain) {
  return TERRAIN_CAST[stageId ?? 'dungeon']?.[terrain] ?? null;
}
