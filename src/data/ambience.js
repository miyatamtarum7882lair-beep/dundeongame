// File: src/data/ambience.js
// マップごとの環境音（2026-12-28。docs/ambience.md）。鳴らすのは core/ambience.js。録音は assets/ambience/<名前>.ogg（作り方と出どころは tools/ambience-sources.mjs・assets/CREDITS.md）
//   どれも、本物の場所で録った音か、映画用に録った本物の音。合成音は使わない（利用者の決まり）
//   マップの名前は data/atmosphere.js の ATMOS と同じ。天候・時刻（景色）と、聞こえる音を合わせる
import { atmosKeyOf, atmosSpecOf } from './atmosphere.js';

/** 録音の一覧。beds：流し続ける（つなぎ目の無い輪）・shots：ときどき鳴る */
export const AMB_FILES = {
  // 流し続ける
  cave: '溶岩洞のしずく', spring: '地下のわき水', rainRoof: '天窓をたたく雨', rainStreet: '古い町の路地の雨', storm: '窓の外の雨と風', brook: '岩を落ちる小さな水', river: '山の流れ',
  lapping: '木の桟橋に寄せる水', waves: '鎌倉の波', hotSpring: '温泉の水車', tubWater: '湯船にそそぐ湯', bubbles: '泡立つ水', pot: 'ぽこぽこと煮える音（泥の池）',
  birds: '日本の森の小鳥', birdsBrook: '沢のある林の小鳥', crickets: '遠くのこおろぎ', bellInsects: '秋吉台の夜の虫', frogs: 'アマガエル', cicadas: '晩夏のツクツクボウシ',
  grassWind: '草原の風', leafWind: '梢の風', gale: '窓ガラスごしの強い風', campfire: '焚き火', hearth: '暖炉', candles: 'ろうそくのはぜる音',
  tavern: '酒場のざわめき', dinner: '食事の席のざわめき', hallCrowd: '広間のざわめき', chapelAir: '石の聖堂の空気', clock: '大聖堂の柱時計', smallClock: '置き時計', windBells: '寺の風鈴',
  // ときどき鳴る
  owl1: 'ふくろう', owl2: 'ふくろう', crows: '夕方のからす', gull1: 'カモメ', gull2: 'カモメ', thunder1: '遠雷', thunder2: '遠雷', churchBell: '教会の鐘', templeBell: '三井寺の鐘',
  chain1: '鎖', chain2: '鎖', creak1: '重い扉のきしみ', creak2: '重い扉のきしみ', floor1: '床板のきしみ', floor2: '床板のきしみ', floor3: '床板のきしみ', page1: '本のページ', page2: '本のページ',
  dish1: '食器', dish2: 'びんとグラス', coin1: '硬貨', coin2: '硬貨', chips1: '賭け札', chips2: '賭け札', scrub: 'たわしと水'
};

const OWL = ['owl1', 'owl2'], GULL = ['gull1', 'gull2'], THUNDER = ['thunder1', 'thunder2'], CHAIN = ['chain1', 'chain2'], CREAK = ['creak1', 'creak2'], FLOOR = ['floor1', 'floor2', 'floor3'], PAGE = ['page1', 'page2'], DISH = ['dish1', 'dish2'], COIN = ['coin1', 'coin2'], CHIPS = ['chips1', 'chips2'];

/**
 * マップの表：[beds, shots]
 *   bed：[録音, 大きさ, { lp：こもり（Hz。壁や窓の向こう）, at：'day'・'night'（その時刻だけ）}]
 *   shot：[録音（配列なら、毎回どれか）, 大きさ, [間の秒 最小, 最大], { lp, at, pan：左右の広さ }]
 *   大きさは、録音をそろえた大きさ（−30 LUFS）に掛ける。1 つのマップで、合わせて 1 前後
 */
export const AMBIENCE = {
  dungeon: {
    _: [[['cave', 0.8]]],
    stone: [[['cave', 0.9], ['chapelAir', 0.35]], [[CREAK, 0.3, [28, 60], { lp: 1600 }]]],
    prison: [[['storm', 0.8, { lp: 2400 }], ['cave', 0.45]], [[CHAIN, 0.35, [16, 36], { lp: 3200 }], [THUNDER, 0.4, [35, 80], { lp: 700 }]]],
    bath: [[['tubWater', 0.55, { lp: 5200 }], ['cave', 0.5]]],
    library: [[['candles', 0.8], ['chapelAir', 0.45]], [[PAGE, 0.35, [12, 30]], [FLOOR, 0.28, [22, 48], { lp: 2600 }]]],
    boss: [[['chapelAir', 0.6], ['cave', 0.4], ['gale', 0.35, { lp: 900 }]]]
  },
  meadow: {
    _: [[['leafWind', 0.7], ['birds', 0.6, { at: 'day' }], ['crickets', 0.5, { at: 'night' }]]],
    meadow: [[['grassWind', 0.8], ['birds', 0.5, { at: 'day' }], ['crickets', 0.45, { at: 'night' }]]],
    forest: [[['leafWind', 0.7], ['birdsBrook', 0.6, { at: 'day' }], ['crickets', 0.5, { at: 'night' }]], [[OWL, 0.4, [18, 44], { at: 'night', lp: 2400 }]]],
    riverside: [[['river', 0.75], ['rainStreet', 0.3], ['birds', 0.45, { at: 'day' }], ['frogs', 0.4, { at: 'night' }]]],
    flowerField: [[['grassWind', 0.6], ['birds', 0.7, { at: 'day' }], ['crickets', 0.5, { at: 'night' }]]],
    boss: [[['leafWind', 0.6], ['crickets', 0.5]], [[OWL, 0.4, [16, 40], { lp: 2200 }]]]
  },
  isle: { _: [[['campfire', 0.5], ['grassWind', 0.45, { lp: 2400 }], ['windBells', 0.3]]] },   // 拠点の浮島：高い所の風・星の火・どこかの風鈴（2026-12-28。虫やふくろうは、雲の上にはいない）
  district: {
    _: [[['hallCrowd', 0.6, { lp: 1200 }]]],
    plaza: [[['hallCrowd', 0.6, { lp: 1500 }], ['brook', 0.5]], [['churchBell', 0.25, [60, 130], { lp: 1500 }]]],
    rain: [[['rainStreet', 1], ['hallCrowd', 0.25, { lp: 800 }]], [[THUNDER, 0.35, [40, 90], { lp: 600 }]]],
    slum: [[['cave', 0.4], ['gale', 0.45, { lp: 1200 }], ['tavern', 0.3, { lp: 700 }]], [[CREAK, 0.35, [18, 40], { lp: 2200 }]]],
    club: [[['hallCrowd', 0.65, { lp: 2600 }]], [[DISH, 0.2, [14, 34]]]],
    tavern: [[['tavern', 0.85], ['hearth', 0.45]], [[DISH, 0.35, [6, 18]]]],
    casino: [[['hallCrowd', 0.75]], [[CHIPS, 0.4, [6, 16]], [COIN, 0.35, [9, 24]]]]
  },
  mansion: {
    _: [[['smallClock', 0.4], ['chapelAir', 0.3]]],
    hall: [[['clock', 0.6], ['gale', 0.3, { lp: 800 }]], [[FLOOR, 0.3, [20, 44], { lp: 3000 }]]],
    bath: [[['tubWater', 0.6, { lp: 5600 }], ['lapping', 0.35, { lp: 2000 }]]],
    shrine: [[['bellInsects', 0.6], ['leafWind', 0.45]], [['templeBell', 0.4, [45, 95], { lp: 2200, pan: 0.4 }]]],
    lab: [[['bubbles', 0.8], ['candles', 0.35]]],
    library: [[['smallClock', 0.5], ['birds', 0.4, { lp: 1800 }]], [[PAGE, 0.38, [10, 26]], [FLOOR, 0.22, [26, 60], { lp: 2600 }]]],
    garden: [[['crickets', 0.6], ['brook', 0.45]], [[OWL, 0.35, [22, 52], { lp: 2000 }]]],
    greenhouse: [[['rainRoof', 0.85], ['birds', 0.45, { lp: 4200 }]]],
    ballroom: [[['chapelAir', 0.45], ['candles', 0.4], ['hallCrowd', 0.25, { lp: 700 }]]],
    music: [[['crickets', 0.35, { lp: 3800 }], ['candles', 0.35], ['chapelAir', 0.25]], [[FLOOR, 0.22, [26, 60], { lp: 2600 }]]],
    chapel: [[['candles', 0.6], ['chapelAir', 0.6]], [['churchBell', 0.22, [55, 120], { lp: 1100 }]]],
    punish: [[['storm', 0.75, { lp: 1900 }], ['cave', 0.3]], [[CHAIN, 0.38, [14, 32], { lp: 3600 }], [THUNDER, 0.35, [40, 90], { lp: 600 }]]],
    kitchen: [[['pot', 0.6], ['hearth', 0.6], ['birds', 0.25, { lp: 2200 }]], [[DISH, 0.3, [9, 24]]]],
    laundry: [[['tubWater', 0.5], ['birds', 0.5, { lp: 3600 }]], [['scrub', 0.35, [12, 30]]]],
    portrait: [[['gale', 0.45, { lp: 1100 }], ['clock', 0.25, { lp: 1200 }]], [[FLOOR, 0.35, [14, 34]], [CREAK, 0.22, [40, 90], { lp: 1400 }]]],
    clock: [[['clock', 0.85], ['smallClock', 0.35], ['gale', 0.3, { lp: 1000 }]]],
    dining: [[['hearth', 0.7], ['smallClock', 0.25]], [[DISH, 0.28, [12, 30]]]],
    dorm: [[['crickets', 0.35, { lp: 3400 }], ['smallClock', 0.35]], [[FLOOR, 0.28, [20, 46], { lp: 2600 }]]],
    throne: [[['chapelAir', 0.6], ['candles', 0.35], ['gale', 0.35, { lp: 900 }]]]
  },
  brothel: {
    _: [[['chapelAir', 0.5], ['candles', 0.35]]],
    gate: [[['crickets', 0.45], ['leafWind', 0.5], ['brook', 0.35]], [[OWL, 0.32, [26, 60], { lp: 1900 }]]],
    servants: [[['pot', 0.5], ['tubWater', 0.35, { lp: 3600 }]], [['scrub', 0.28, [16, 40]], [DISH, 0.25, [14, 34]]]],
    academy: [[['smallClock', 0.45], ['crickets', 0.35, { lp: 3400 }]], [[PAGE, 0.3, [14, 34]], [FLOOR, 0.25, [24, 54], { lp: 2600 }]]],
    greatHall: [[['dinner', 0.7], ['hearth', 0.45]], [[DISH, 0.32, [8, 22]]]],
    gallery: [[['hallCrowd', 0.45, { lp: 1500 }], ['candles', 0.35]], [[FLOOR, 0.28, [20, 46], { lp: 2800 }]]],
    milkery: [[['cave', 0.6], ['spring', 0.6]], [[CHAIN, 0.28, [20, 46], { lp: 2600 }]]],
    overlook: [[['candles', 0.6], ['gale', 0.4, { lp: 1000 }]], [[CREAK, 0.2, [36, 80], { lp: 1400 }]]],
    corridor: [[['gale', 0.45, { lp: 900 }], ['candles', 0.5]], [[FLOOR, 0.3, [16, 38], { lp: 3000 }]]],
    mirrorHall: [[['chapelAir', 0.65], ['gale', 0.3, { lp: 1200 }]]],
    throne: [[['chapelAir', 0.55], ['hearth', 0.5], ['gale', 0.3, { lp: 800 }]]]
  },
  east: {
    _: [[['leafWind', 0.5], ['bellInsects', 0.45]]],
    onsen: [[['hotSpring', 0.8], ['cicadas', 0.35, { at: 'day' }], ['bellInsects', 0.35, { at: 'night' }]]],
    inn: [[['bellInsects', 0.4, { lp: 5200 }], ['brook', 0.4, { lp: 5200 }]], [[FLOOR, 0.32, [16, 38]]]],
    apothecary: [[['windBells', 0.5], ['pot', 0.4], ['cicadas', 0.35, { at: 'day' }], ['bellInsects', 0.3, { at: 'night' }]]],
    sakura: [[['leafWind', 0.65], ['bellInsects', 0.4], ['windBells', 0.18, { lp: 4200 }]]],
    lakeside: [[['lapping', 0.7], ['frogs', 0.45], ['bellInsects', 0.3]]],
    pavilion: [[['bellInsects', 0.5], ['leafWind', 0.5]], [['templeBell', 0.45, [40, 85], { lp: 2600, pan: 0.4 }]]]
  },
  academy: {
    _: [[['cicadas', 0.5], ['leafWind', 0.35]]],
    classWing: [[['cicadas', 0.45, { lp: 3000 }], ['smallClock', 0.35]], [[FLOOR, 0.22, [24, 54], { lp: 2600 }]]],
    clinicLab: [[['bubbles', 0.4], ['cicadas', 0.35, { lp: 2400 }], ['smallClock', 0.3]]],
    gymField: [[['cicadas', 0.55], ['grassWind', 0.4]], [['crows', 0.35, [18, 44]]]],
    poolBeach: [[['waves', 1]], [[GULL, 0.3, [14, 36]]]],
    canteen: [[['dinner', 0.5], ['pot', 0.45]], [[DISH, 0.32, [7, 20]]]],
    bookMusic: [[['smallClock', 0.45], ['cicadas', 0.35, { lp: 2400 }]], [[PAGE, 0.38, [9, 24]]]],
    dormShrine: [[['cicadas', 0.5, { at: 'day' }], ['bellInsects', 0.5, { at: 'night' }], ['leafWind', 0.45]], [['crows', 0.3, [26, 60], { at: 'day', lp: 3600 }], ['templeBell', 0.3, [60, 120], { lp: 1500, pan: 0.4 }]]],
    councilRoom: [[['clock', 0.4], ['cicadas', 0.3, { lp: 2000, at: 'day' }], ['crickets', 0.3, { lp: 3000, at: 'night' }]], [[PAGE, 0.25, [18, 44]]]]
  },
  // 花ひらく水の都（2026-12-30）：岸をたたく水。遠くの鐘は、間を長く
  lagoon: {
    _: [[['lapping', 0.8], ['leafWind', 0.2]], [['churchBell', 0.2, [90, 200], { lp: 1100, pan: 0.5 }]]],
    lilyGarden: [[['lapping', 0.6], ['frogs', 0.25], ['bellInsects', 0.35]], [['churchBell', 0.18, [90, 200], { lp: 1000, pan: 0.5 }]]],
    floatMarket: [[['lapping', 0.75], ['hallCrowd', 0.22, { lp: 900 }]], [[FLOOR, 0.2, [18, 40], { lp: 2600 }], [DISH, 0.18, [14, 34]]]],
    canalRow: [[['lapping', 0.85], ['bellInsects', 0.2]], [['churchBell', 0.22, [80, 170], { lp: 1200, pan: 0.5 }]]],
    fountainCourt: [[['brook', 0.75], ['lapping', 0.4]], [['churchBell', 0.2, [90, 200], { lp: 1100, pan: 0.5 }]]],
    glassHouse: [[['brook', 0.4], ['bellInsects', 0.3, { lp: 2800 }], ['lapping', 0.4]]],
    boatInn: [[['lapping', 1]], [[FLOOR, 0.32, [12, 30]], [CREAK, 0.16, [34, 80], { lp: 1500 }]]],
    moonPalace: [[['lapping', 0.7], ['bellInsects', 0.35]], [['churchBell', 0.25, [70, 150], { lp: 1100, pan: 0.5 }]]]
  }
};

/**
 * 音の出どころ（2026-12-29。dungeon/ambienceSpots.js）：その録音が、マップの何から聞こえるか
 *   of：置き物（dungeon/tiles.js の DECO の名前）・fire：拠点の星の火・edge：壁ぎわ（こずえ・草むら・窓）。of が無い階では edge
 *   wide：場所によらず、いつも聞こえている分（0〜1。大きいほど、向きが弱い）・sky：地上の音（地下では遠くなる）
 *   ここに無い録音（雨・風・石の部屋の空気・遠雷・遠くの鐘）は、いままでどおり、どこからともなく
 */
export const AMB_FROM = {
  // 水
  cave: { of: ['WATER', 'STEAM'], wide: 0.65 }, spring: { of: ['WATER', 'TUB', 'CAULDRON'], wide: 0.35 }, brook: { of: ['FOUNTAIN', 'WFOUNT', 'WATER', 'LAKE', 'ONSEN'], wide: 0.3 }, river: { of: ['WATER'], wide: 0.55 },
  lapping: { of: ['LAKE', 'WATER', 'ONSEN'], wide: 0.6 }, waves: { of: ['LAKE'], wide: 0.7 }, hotSpring: { of: ['ONSEN'], wide: 0.35 }, tubWater: { of: ['TUB', 'WATER', 'ONSEN'], wide: 0.3 },
  bubbles: { of: ['CAULDRON', 'TDESK'], wide: 0.3 }, pot: { of: ['CAULDRON', 'KCOUNTER', 'KUSURI', 'TABLE'], wide: 0.35 },
  // 鳥・虫・風鈴
  birds: { of: ['SAKURA'], edge: true, wide: 0.55, sky: true }, birdsBrook: { edge: true, wide: 0.55, sky: true }, crickets: { edge: true, wide: 0.6, sky: true }, bellInsects: { edge: true, wide: 0.6, sky: true },
  frogs: { of: ['WATER', 'LAKE'], wide: 0.6, sky: true }, cicadas: { of: ['SAKURA'], edge: true, wide: 0.55, sky: true }, windBells: { of: ['KUSURI', 'LANTERN'], wide: 0.4, sky: true },
  // 火・時計・人ごえ
  campfire: { fire: true, wide: 0.25 }, hearth: { of: ['COUNTER', 'CANDELA', 'BARREL'], wide: 0.45 }, candles: { of: ['CANDELA', 'ALTAR', 'SHELF', 'PIANO'], wide: 0.5 },
  clock: { of: ['GCLOCK', 'COG'], wide: 0.35 }, smallClock: { of: ['GCLOCK', 'DESK', 'BBOARD', 'BOOKCASE', 'SHELF'], wide: 0.5 },
  tavern: { of: ['TTABLE', 'COUNTER'], wide: 0.5, sky: true }, dinner: { of: ['TABLE', 'TDESK', 'CANDELA'], wide: 0.5 }, hallCrowd: { of: ['DANCE', 'CTABLE', 'STALL'], wide: 0.5, sky: true },
  // ときどき鳴る
  owl1: { edge: true, sky: true }, crows: { edge: true, sky: true }, gull1: { of: ['LAKE'], sky: true }, templeBell: { of: ['SHRINE', 'YASHIRO'], sky: true },
  chain1: { of: ['BARS', 'HCAGE', 'CAULDRON'] }, creak1: { of: ['ROOMDOOR', 'SHACK_WALL'], edge: true }, floor1: { edge: true }, page1: { of: ['SHELF', 'BOOKCASE', 'DESK', 'TDESK'] },
  dish1: { of: ['TTABLE', 'COUNTER', 'TABLE', 'KCOUNTER', 'TDESK', 'CTABLE'] }, coin1: { of: ['CTABLE'] }, chips1: { of: ['CTABLE'] }, scrub: { of: ['TUB'] }
};

/** 日のある時刻（鳥・セミ）。ほかは夜（虫・ふくろう・カエル） */
const DAY = new Set(['morning', 'noon', 'golden', 'sunset']);

/**
 * そのマップ・その階の環境音（core/ambience.js の setScene へ）。表に無いステージは null
 * @returns {{ key: string, beds: object[], shots: object[] } | null}
 */
export function ambienceOf(map, floor = 1) {
  const k = atmosKeyOf(map);
  if (!k || !AMBIENCE[k[0]]) return null;
  const [st, id] = k, [beds, shots = []] = AMBIENCE[st][id] ?? AMBIENCE[st]._;
  const now = DAY.has(atmosSpecOf(map, floor)?.time) ? 'day' : 'night';
  const on = (o) => !o?.at || o.at === now;
  return {
    key: `${st}:${id}:${now}`,
    beds: beds.filter(([, , o]) => on(o)).map(([b, gain, o]) => ({ id: b, gain, lp: o?.lp })),
    shots: shots.filter(([, , , o]) => on(o)).map(([s, gain, every, o]) => ({ id: Array.isArray(s) ? s[0] : s, of: Array.isArray(s) ? s : [s], gain, every, lp: o?.lp, pan: o?.pan }))
  };
}
