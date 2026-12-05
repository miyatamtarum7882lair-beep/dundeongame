// File: src/data/castleMaps.js
// 淫魔城の 2〜6 階、9 つのマップの作り（2026-12-05。docs/final-girls/castle-maps.md）
//   theme：その階の部屋の種類（data/castleRooms.js）
//   relief：高低差（dungeon/terrainRelief.js）。weights 大きな立体構造の出やすさ・landmark その階の名所（1 つ）・min〜max 数・basement 地下室の確率・tall 天井の高い広間
//   carve：地形の仕掛け（dungeon/castleRooms.js）。pool 湯船・prison 牢の列・pillars 肉の柱・desks 机の列
//   props：部屋に置く立体の置き物（壁のマス。見通しは DECO ごと。ui/castle3d.js）{ deco, per：部屋ごとの数, where：'corner' 角・'wall' 奥の壁ぞい・'inner' 中 }
//   pal：高台・段・窪地の色（ui/dungeonView.levelsRowPersp）
//   ambient：その階の環境音（SE。every 秒おき [最小, 最大]）・step：主人公の足音（SE）
//   数値は仮
export const CASTLE_MAPS = {
  bedchamber: {
    relief: { weights: { dais: 2, mezzanine: 0.6, loft: 1 }, landmark: 'canopy', min: 2, max: 3, basement: 0.2, tall: 0.3 },
    props: [{ deco: 'WARDROBE', per: 1, where: 'wall' }, { deco: 'CANDELA', per: 1, where: 'corner' }],
    pal: { face: '#6a2048', side: '#4a1434', edge: '#ff9fd0', stair: { tread: '#c0306e', riser: '#7a1840', side: '#4a1030' }, pitWall: '#4a1030', pitNorth: '#6a1c40' },
    ambient: { se: 'ambBedchamber', every: [5, 9] }, step: 'stepCarpet'
  },
  mirror: {
    relief: { weights: { imperial: 3, mezzanine: 2, dais: 0.6 }, landmark: 'showStage', min: 2, max: 3, basement: 0, tall: 1 },
    props: [{ deco: 'BUST', per: 2, where: 'wall' }, { deco: 'CANDELA', per: 2, where: 'corner' }],
    pal: { face: '#4a4470', side: '#36325a', edge: '#e8e0ff', stair: { tread: '#c9b8ff', riser: '#7a6ab0', side: '#4a4470' }, pitWall: '#36325a', pitNorth: '#4a4470' },
    ambient: { se: 'ambMirror', every: [6, 10] }, step: 'stepMarble'
  },
  bath: {
    relief: { weights: { arena: 3, terrace: 1, dais: 0.5 }, landmark: null, min: 2, max: 3, basement: 0, tall: 0.5 },
    carve: 'pool',
    props: [{ deco: 'TUB', per: 1, where: 'corner' }],
    pal: { face: '#4a5a7a', side: '#3a4866', edge: '#cfeeff', stair: { tread: '#9fc8e0', riser: '#5a7896', side: '#3a4866' }, pitWall: '#3a5a78', pitNorth: '#5a7896' },
    ambient: { se: 'ambBath', every: [3, 6] }, step: 'stepWet'
  },
  treasury: {
    relief: { weights: { ziggurat: 3, dais: 1.5, terrace: 0.6 }, landmark: null, min: 3, max: 4, basement: 0.3, tall: 0.4 },
    props: [{ deco: 'HCAGE', per: 1, where: 'corner' }, { deco: 'BUST', per: 1, where: 'wall' }],
    pal: { face: '#8a6a24', side: '#6a4e18', edge: '#ffe08a', stair: { tread: '#e0b84a', riser: '#9a7428', side: '#6a4e18' }, pitWall: '#5a4218', pitNorth: '#7a5a20' },
    ambient: { se: 'ambTreasury', every: [5, 9] }, step: 'stepCoin'
  },
  dungeon: {
    relief: { weights: { arena: 1, bridge: 1.5, loft: 1 }, landmark: null, min: 1, max: 2, basement: 1, tall: 0 },
    carve: 'prison',
    props: [{ deco: 'HCAGE', per: 1, where: 'inner' }],
    pal: { face: '#3a343e', side: '#2a252e', edge: '#8a7a9a', stair: { tread: '#6a6070', riser: '#3e3844', side: '#2a252e' }, pitWall: '#26222a', pitNorth: '#38323e' },
    ambient: { se: 'ambDungeon', every: [4, 8] }, step: 'stepStone'
  },
  incense: {
    relief: { weights: { dais: 2.5, ziggurat: 0.8, arena: 0.8 }, landmark: null, min: 2, max: 3, basement: 0.2, tall: 0.5 },
    props: [{ deco: 'CAULDRON', per: 1, where: 'inner' }, { deco: 'CANDELA', per: 1, where: 'corner' }],
    pal: { face: '#5a2650', side: '#40183a', edge: '#ff8fc0', stair: { tread: '#a04880', riser: '#6a2a58', side: '#40183a' }, pitWall: '#40183a', pitNorth: '#5a2650' },
    ambient: { se: 'ambIncense', every: [4, 7] }, step: 'stepCarpet'
  },
  classroom: {
    relief: { weights: { terrace: 3, dais: 1.5 }, landmark: null, min: 2, max: 3, basement: 0, tall: 0.6 },
    carve: 'desks',
    props: [{ deco: 'SHELF', per: 2, where: 'wall' }],
    pal: { face: '#4a3a5e', side: '#382a4a', edge: '#d8c8ff', stair: { tread: '#8a6a52', riser: '#5a4232', side: '#3a2a20' }, pitWall: '#382a4a', pitNorth: '#4a3a5e' },
    ambient: { se: 'ambClassroom', every: [6, 11] }, step: 'stepWood'
  },
  flesh: {
    relief: { weights: { arena: 2.5, ziggurat: 2, dais: 0.5 }, landmark: null, min: 2, max: 4, basement: 0.4, tall: 0 },
    carve: 'pillars',
    props: [],
    pal: { face: '#a0344e', side: '#7a2038', edge: '#ffb3c6', stair: { tread: '#c85070', riser: '#8a2a44', side: '#6a1830' }, pitWall: '#6a1830', pitNorth: '#8a2a44' },
    ambient: { se: 'ambFlesh', every: [2.5, 5] }, step: 'stepFlesh'
  },
  // 2026-12-05（作り直し）：城門前の庭・大広間（宴）
  garden: {
    relief: { weights: { terrace: 2, dais: 1 }, landmark: null, min: 1, max: 2, basement: 0, tall: 0 },
    props: [{ deco: 'HCAGE', per: 1, where: 'corner' }],
    pal: { face: '#3e6a3a', side: '#2a4e28', edge: '#ffd6ec', stair: { tread: '#c9c0b0', riser: '#8a8070', side: '#5a5448' }, pitWall: '#2a4e28', pitNorth: '#3e6a3a' },
    ambient: { se: 'ambCastle', every: [9, 15] }, step: 'stepCarpet'
  },
  banquet: {
    relief: { weights: { dais: 2.5, mezzanine: 1.5, imperial: 1 }, landmark: 'showStage', min: 2, max: 3, basement: 0, tall: 0.8 },
    props: [{ deco: 'CANDELA', per: 2, where: 'corner' }, { deco: 'BUST', per: 1, where: 'wall' }],
    pal: { face: '#5a2a3a', side: '#401c2a', edge: '#ffb020', stair: { tread: '#b04050', riser: '#702838', side: '#401c2a' }, pitWall: '#401c2a', pitNorth: '#5a2a3a' },
    ambient: { se: 'ambTreasury', every: [6, 10] }, step: 'stepMarble'
  },
  milking: {
    relief: { weights: { mezzanine: 3, bridge: 2.5, loft: 1 }, landmark: null, min: 2, max: 4, basement: 0.3, tall: 0.6 },
    props: [{ deco: 'TUB', per: 1, where: 'wall' }, { deco: 'CAULDRON', per: 1, where: 'corner' }],
    pal: { face: '#4a3e46', side: '#362c34', edge: '#ffb3d9', stair: { tread: '#7a6a72', riser: '#4a3e46', side: '#2e262c' }, pitWall: '#2e262c', pitNorth: '#4a3e46' },
    ambient: { se: 'ambMilking', every: [3, 5] }, step: 'stepGrate'
  }
};

/** 1 階・城の主の間（まざった階）の音 */
export const CASTLE_MIXED_SOUND = { ambient: { se: 'ambCastle', every: [8, 14] }, step: 'stepMarble' };
