// File: src/dungeon/tiles.js
// マスの種類（TILE）と、地面・壁の飾りの種類（DECO）。どのマップ作りも、ここから取る（ほかのファイルには頼らない）
export const TILE = { WALL: 0, FLOOR: 1, STAIRS: 2 };
// 地面の飾り（歩けるかどうかは変えない）。草原の小道・草むら・花畑。繁華街の道路・店の床・店の入り口
export const DECO = { NONE: 0, PATH: 1, GRASS: 2, FLOWER: 3, ROAD: 4, SHOP: 5, DOOR: 6, VEIL: 7, MIRROR: 8, ROOMDOOR: 9, WATER: 10, BRIDGE: 11, HEDGE: 12, TABLE: 13, BARS: 14, STEAM: 15, SHELF: 16, BOOKS: 17, BALCONY: 18, RAIL: 19, STEPS: 20,
  // ステージ 3 の街区（districtTerrains.js）：床＝PAVE 広場の石畳・DANCE ダンスフロア・CLUB クラブの通路・BOOTH ソファの席・EAVES 軒下・PUDDLE 水たまり・TAVERN 酒場の床・PLANK 板の廊下・LANE 路地・SHACK 小屋の中・DEBRIS 壊れたがれき・CARPET カジノの絨毯
  //   壁で見える＝FOUNTAIN 噴水・STALL 屋台・COUNTER カウンター・SOFA ソファ・TTABLE 酒場のテーブル・CTABLE カジノのテーブル／壁で見えない＝BARREL 樽・SHACK_WALL 小屋の壁・JUNK がらくた・RUBBLE がれき（2 回叩くと壊れる）
  PAVE: 21, FOUNTAIN: 22, STALL: 23, DANCE: 24, CLUB: 25, COUNTER: 26, BOOTH: 27, SOFA: 28, EAVES: 29, PUDDLE: 30, TAVERN: 31, PLANK: 32, TTABLE: 33, BARREL: 34,
  LANE: 35, SHACK: 36, SHACK_WALL: 37, JUNK: 38, RUBBLE: 39, CARPET: 40, CTABLE: 41, DEBRIS: 42, CSTAGE: 43, SLIME: 44,
  // ステージ 4「夢見の屋敷」（2026-12-01。dungeon/mansionRooms.js）：RUNE 魔法陣（床）・CAULDRON 大釜（壁・見える）・TORII 鳥居（床）・BED ベッド（床）・SHRINE 社（壁・見える）
  RUNE: 45, CAULDRON: 46, TORII: 47, BED: 48, SHRINE: 49,
  // 2 回目：PORTRAIT 肖像画（壁）・SHEET 干したシーツ（壁）・PEW 長椅子（壁・見える）・CONFESS 告解室（床）・PIANO ピアノ（壁・見える）・HORSE 木馬（壁・見える）
  //   WARDROBE 衣装棚（壁）・DRESS 着替えの床・COG 歯車（壁）・PENDULUM 振り子の床・VINE 蔓（床）・LEAF 大きな葉（壁）・CHAIR 食堂の椅子（床）・GLASS ステンドグラスの光（床）
  PORTRAIT: 50, SHEET: 51, PEW: 52, CONFESS: 53, PIANO: 54, HORSE: 55 /* 使っていない（木馬は 2026-12-02 に削除。番号は空けておく） */, WARDROBE: 56, DRESS: 57, COG: 58, PENDULUM: 59, VINE: 60, LEAF: 61, CHAIR: 62, GLASS: 63,
  // 2026-12-03：LADDER 梯子（床。高い台の壁に立てかける。dungeon/levels.js の stairMeta）
  LADDER: 64,
  // 2026-12-03：狐の社（中庭）の石灯籠・桜の木（どちらも壁。向こうが見える）
  LANTERN: 65, SAKURA: 66,
  // BLOOM：社の芝の花（床。見た目だけ。庭園の花壇 FLOWER と違い、踏んでも甘い香りはしない）
  BLOOM: 67, DESK: 68, ALTAR: 69, GLAMP: 70, ARCH: 71, CANDELA: 72, HARP: 73, TUB: 74, GCLOCK: 75, BUST: 76, HCAGE: 77, VOID: 78, CAMP: 79,
  // 2026-12-15：ステージ「東洋の町」（dungeon/eastTerrains.js・ui/east3d.js）
  //   壁で見える＝ONSEN 湯船の湯・ROCK 岩・LAKE 湖と池・PARASOL 浜の日傘・ZATAKU 座卓・KUSURI 薬草を干す棚／壁で見えない＝BAMBOO 竹の垣
  //   床＝STONES 飛び石・TATAMI 畳・GRAVEL 白い砂利・SAND 砂浜・EBUTAI 舞台の板・PETALS 花びらの小道・MOSS 苔
  ONSEN: 80, ROCK: 81, STONES: 82, BAMBOO: 83, TATAMI: 84, GRAVEL: 85, LAKE: 86, SAND: 87, PARASOL: 88, EBUTAI: 89, PETALS: 90, MOSS: 91, ZATAKU: 92, KUSURI: 93,
  // 2026-12-19：ステージ「サキュバス学園」（dungeon/academyTerrains.js・ui/academy3d.js）
  //   床＝HALLWAY 校舎の廊下・CLASSFLOOR 教室の板の床・GYMFLOOR 体育館の床・TRACK グラウンドのトラック・POOLDECK プールサイド・TILEF 白いタイル・REDCARPET 絨毯・GROUND グラウンドの土
  //   壁で見える＝SDESK 生徒の机・TDESK 長い机（教卓・実験台・調理台・食堂の机）・SICKBED 保健室のベッド・POOLW プールの水（平ら）・VAULT 跳び箱・GPIANO グランドピアノ・KCOUNTER 購買のカウンター・FLOWERBED 花壇・BENCH ベンチ・PRESDESK 生徒会長の机
  //   壁で見えない＝LOCKER ロッカー・戸棚・BOOKCASE 本棚・BBOARD 黒板のある壁（建物の壁）・YASHIRO 裏庭の社
  HALLWAY: 94, CLASSFLOOR: 95, GYMFLOOR: 96, TRACK: 97, POOLDECK: 98, TILEF: 99, REDCARPET: 100, GROUND: 101,
  SDESK: 102, TDESK: 103, SICKBED: 104, POOLW: 105, VAULT: 106, GPIANO: 107, KCOUNTER: 108, FLOWERBED: 109, BENCH: 110, PRESDESK: 111,
  LOCKER: 112, BOOKCASE: 113, BBOARD: 114, YASHIRO: 115, CAFETBL: 116, TORIIP: 117,
  // 2026-12-30：女の子の蜜室（dungeon/domainGround.js・ui/domain/）：DOMAIN 蜜室の床・DOMDEEP 濃い床（歩くと 2 ターン）・DOMPROP 蜜室の置き物（壁・見える）
  DOMAIN: 118, DOMDEEP: 119, DOMPROP: 120,
  // 2026-12-31：繁華街の「アーケード通り」「屋上のネオン」（dungeon/arcadeTerrain.js・rooftopTerrain.js）
  //   床＝ARCADE アーケードの敷石・SHOPIN 店の中・ROOFTOP 屋上の床
  //   壁で見える＝GACHA カプセル玩具の機械・SHOPSHELF 商品の棚・ACUNIT 室外機・VENTPIPE 換気の筒・ROOFGAP ビルの谷間（平ら）／壁で見えない＝WATERTANK 給水塔・SIGNBACK ネオン看板の裏
  ARCADE: 140, SHOPIN: 141, GACHA: 142, SHOPSHELF: 143, ROOFTOP: 144, ROOFGAP: 145, ACUNIT: 146, VENTPIPE: 147, WATERTANK: 148, SIGNBACK: 149,
  // 2026-12-31：東洋の町の「竹林の小道」「縁日の参道」（dungeon/bambooTerrain.js・festivalTerrain.js）
  //   床＝SANDO 参道の石畳・GROVE 林の土／壁で見える＝TSUKUBAI 手水鉢／壁で見えない＝YATAI 縁日の屋台
  SANDO: 150, GROVE: 151, TSUKUBAI: 152, YATAI: 153,
  // 2026-12-30：ステージ「花ひらく水の都」（dungeon/lagoonTerrains.js・ui/lagoon/）
  //   床＝MARBLE 白い石畳・LILYPAD 人が乗れる大きな丸い葉・PETALBR 橋になって残った花・BOATDECK 舟の甲板・PARLOR 水辺の家の中
  //   壁で見える・下は水＝FLOATLAMP 水に浮かぶ灯り・BOAT つながれた小舟／壁で見える・床の上＝DAYBED 天蓋の寝台・VANITY 水鏡の鏡台・WFOUNT 白い噴水・PLANTER 花の植えこみ
  MARBLE: 121, LILYPAD: 122, PETALBR: 123, BOATDECK: 124, PARLOR: 125, FLOATLAMP: 126, BOAT: 127, DAYBED: 128, VANITY: 129, WFOUNT: 130, PLANTER: 131 };   // CAFETBL 喫茶の丸テーブル・TORIIP 鳥居の柱（どちらも壁・見える）   // CAMP：拠点の飾り・置き物の下（壁と同じ。絵は ui/camp3d.js・ui/isle/）地のテント・荷車・焚き火など（壁。見た目は ui/camp3d.js。2026-12-06）   // VOID：淫魔城の上の階の吹き抜け（壁。見通しは通す。下の階が透けて見える。2026-12-05）   // HCAGE：お仕置き部屋の、金のハートの鳥籠（壁。見通しは通す。2026-12-03）   // BUST：肖像画の回廊の胸像（壁。見えない。2026-12-03）   // GCLOCK：時計塔の柱時計（壁。見えない。2026-12-03）   // TUB：洗濯場の洗濯桶（壁。見通しは通す。2026-12-03）   // HARP：音楽室の金の竪琴（壁。見通しは通す。2026-12-03）
/** 淫魔城：床の上に立つ置き物と吹き抜け。となりの壁は、床に面した壁として描く（角に置き物があっても黒くならない。2026-12-05） */
// 飾りの意味（続き）
//   CANDELA：舞踏室の金の大燭台（壁。見通しは通す。2026-12-03）
//   DESK：書庫の読書机（壁。見通しは通す。2026-12-03）／ALTAR：礼拝堂の祭壇（壁。見通しは通す）／GLAMP：庭園の街灯（壁。見通しは通す）／ARCH：庭園の薔薇のアーチ（床。くぐれる）
//   SLIME：雨の裏通りの粘液の溜まり場（床。2026-11-30）
//   CSTAGE：地下のクラブのステージ（床。2026-11-29）
//   吹き抜けの大広間（ステージ 1 の最後の階）：BALCONY 2 階の回廊（床）／RAIL 手すり（壁・見える）／STEPS 上がる階段（床）
//   ステージ 1 の地形（dungeonTerrains.js）：BARS 鉄格子（壁・見える）／STEAM 湯気（床）／SHELF 本棚（壁）／BOOKS 散らばった本（床）
//   TABLE：姫のお茶会の席（壁。見通しは通す）
//   HEDGE：お花畑の花の生け垣（壁。見通しは通す）
//   WATER：川辺の川・庭園の堀（壁。見通しは通す）／BRIDGE：橋
//   VEIL：夢魔の寝室の、移り変わる通路（薄絹の道）／MIRROR：大娼館の鏡張りの壁（技が跳ね返る。2 回の体当たりで割れて曇る）／ROOMDOOR：大娼館の個室の扉（閉じていると向こうが見えない）

export const CASTLE_OPEN_DECO = new Set([DECO.HEDGE, DECO.CANDELA, DECO.WARDROBE, DECO.BUST, DECO.HCAGE, DECO.CAULDRON, DECO.TUB, DECO.DESK, DECO.SHELF, DECO.BARS, DECO.VOID]);

export const ROOT_OPEN_DECO = new Set([DECO.HEDGE]);
