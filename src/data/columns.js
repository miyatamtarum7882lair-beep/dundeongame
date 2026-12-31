// File: src/data/columns.js
// 柱とアーチ（2026-12-28）：マップごとの、柱の形・材料・立て方と、柱のあいだ・通路に渡すもの（アーチ・梁・綱）
//   前は、部屋のまん中に何も無く、床が平らに広がっていた。柱が奥へ並ぶと、手前と奥の差（奥行き）が、一目で分かる
//   置く所を決めるのは dungeon/columns.js、描くのは ui/relief/columns.js
//
// 形（STYLES の 1 つ）
//   mat … 柱の胴の絵（ui/relief/columnArt.js）：drum 切り石を積んだ柱・flute 縦みぞの柱・marble 大理石・brick れんが・timber 木・lacquer 漆塗り・concrete コンクリート・
//         tile タイル・iron 鉄・bark 生きた木の幹・neon ネオンの管・chrome 鏡のような金属・velvet ビロードを巻いた柱・spiral ねじれた柱・glass 桃色の液の入ったガラスの筒・bamboo 竹の束
//   form … round 丸・square 四角・cluster 細い柱の束（礼拝堂）／r：太さの半分（px）／H：高さ（px）
//   c・l・d・a … 胴の色・明るい色・暗い色・差し色（金具・帯）／b … 台座と柱頭の色（無ければ l）
//   base … plinth 四角い台・round 丸い台・stone 自然石・none ／ cap … abacus 四角い板・lotus 花の柱頭・scroll 渦巻き・bracket 腕木・flare 広がり・ball 玉・none
//   over … 胴の上に重ねるもの：ivy 蔦・hearts ハートの帯・gold 金の帯・rope しめ縄・chain 鎖・poster 貼り紙・vine 花の蔓・ribbon 桃色のリボン
//   broken … この割合で、折れた柱（遺跡）／lamp … 胴に掛かる灯りの色（無ければ、灯りなし）
//   link … となりの柱へ渡すもの：{ kind, h 高さ（px。下がり）, t 厚み }
//         kind：arch 丸いアーチ・point とがったアーチ・beam 梁と方杖・truss 鉄骨・rope 綱と提灯・garland 花綱・swag 垂れ幕・vine 蔦・pipe 管・nuki 貫（鳥居の横木）・pergola 藤棚の梁
//
// 立て方（MAPS の plans。上から順に、合う部屋で試す）
//   aisle 長い向きに 2 列（step：間隔・inset：壁からのすき間）・line まん中に 1 列・ring まん中を囲む・corners 四すみ・grid 碁盤の目・
//   gate 道をまたぐ 1 対（on の飾りの道に）・scatter ばらばら（n 本まで）・edge 床の種類（on）のふち
//   off：この床には立てない（マップの項目。plans とならべて書く）・vertical：aisle を、いつも南北に（奥の祭壇や玉座へ続く並び）
//   p：この立て方をする割合・min：[部屋の幅, 奥行き]・max：1 つの階で何か所まで・on：この飾りの床にだけ・link：柱のあいだに渡す・style：別の形（STYLES の名前）
//   portal … 壁から壁へ渡すアーチ（通路・部屋の入口。歩ける所はふさがない）：{ style, p 割合, gap 次までの間隔, wide 幅の上限 }

export const COLUMN_STYLES = {
  // ---------------- ステージ 1 地下迷宮 ----------------
  crypt: { mat: 'drum', form: 'round', r: 17, H: 168, c: '#6a5a86', l: '#9686b4', d: '#352a4c', a: '#e58ac0', base: 'plinth', cap: 'abacus', link: { kind: 'arch', h: 62, t: 9 } },
  jail: { mat: 'brick', form: 'square', r: 17, H: 172, c: '#575068', l: '#837a98', d: '#231d30', a: '#8f8aa6', base: 'plinth', cap: 'abacus', over: ['chain'], link: { kind: 'beam', h: 40, t: 8, iron: true } },
  thermae: { mat: 'tile', form: 'round', r: 17, H: 164, c: '#f0cfdc', l: '#ffeef5', d: '#a87a92', a: '#5fc0c4', b: '#f3dbe6', base: 'round', cap: 'flare', over: ['hearts'], link: { kind: 'arch', h: 58, t: 9 } },
  stacks: { mat: 'timber', form: 'square', r: 13, H: 170, c: '#7a5232', l: '#b07e4c', d: '#382110', a: '#d9a84e', base: 'plinth', cap: 'bracket', lamp: '255,214,150', link: { kind: 'beam', h: 44, t: 7 } },
  // 地下水路（2026-12-31）：苔のついた太い石の柱と、丸いアーチ
  sluice: { mat: 'drum', form: 'round', r: 18, H: 172, c: '#5f7a7c', l: '#93b3b0', d: '#273a40', a: '#7fd8c8', base: 'round', cap: 'abacus', over: ['ivy'], link: { kind: 'arch', h: 64, t: 10, ivy: true } },
  // 光るきのこの洞（2026-12-31）：人より大きな、光るきのこ（ui/terrains/shroom.js が描く）。glow：灯り（dungeon/floorMap.js の seeGlow・ui/view/lights.js）
  glowShroom: { mat: 'shroom', form: 'round', r: 15, H: 150, c: '#cfe9dc', l: '#f4fff8', d: '#4a6a72', a: '#7ff0d0', base: 'none', cap: 'none', glow: ['120,240,210', '170,150,255', '255,140,215'] },
  greatNave: { mat: 'flute', form: 'round', r: 23, H: 206, c: '#8d7cae', l: '#cbbbe4', d: '#43345f', a: '#ff9ccc', b: '#b3a3d0', base: 'plinth', cap: 'lotus', over: ['hearts', 'gold'], link: { kind: 'swag', h: 50, t: 5 } },
  // ---------------- ステージ 2 甘い香りの草原 ----------------
  ruin: { mat: 'flute', form: 'round', r: 15, H: 150, c: '#cfc7bb', l: '#f3eee4', d: '#7d7468', a: '#7fae5a', b: '#d8d0c4', base: 'plinth', cap: 'scroll', over: ['ivy'], broken: 0.6, link: { kind: 'arch', h: 50, t: 8, ivy: true } },
  greatTree: { mat: 'bark', form: 'round', r: 20, H: 190, c: '#5c4632', l: '#8c7050', d: '#2a1c10', a: '#6fa04c', base: 'root', cap: 'none', over: ['ivy'], link: { kind: 'vine', h: 60, t: 4 } },
  mossRuin: { mat: 'drum', form: 'round', r: 15, H: 146, c: '#8f938c', l: '#c0c6ba', d: '#4a5148', a: '#6c9a58', base: 'plinth', cap: 'abacus', over: ['ivy'], broken: 0.65, link: { kind: 'arch', h: 48, t: 8, ivy: true } },
  mooring: { mat: 'timber', form: 'round', r: 8, H: 92, c: '#7d5c3e', l: '#ab8660', d: '#3a2616', a: '#cdb184', base: 'none', cap: 'ball', over: ['rope'], lamp: '255,206,150', link: { kind: 'rope', h: 34, t: 2 } },
  pergola: { mat: 'timber', form: 'square', r: 9, H: 138, c: '#eadfd6', l: '#fffaf4', d: '#a08e84', a: '#ff8fbf', b: '#efe5dc', base: 'plinth', cap: 'bracket', over: ['vine'], link: { kind: 'pergola', h: 40, t: 8 } },
  // 風車の丘・苔むした遺跡（2026-12-31）：低い壁・柵・風車は、ui/terrains/lowWall.js・mill.js が描く（low：高さ px）
  dryStone: { mat: 'lowWall', form: 'square', r: 13, H: 30, low: 30, c: '#a89c88', l: '#d0c5ae', d: '#5c5344', a: '#86a860', base: 'none', cap: 'none' },
  woodFence: { mat: 'fence', form: 'square', r: 5, H: 44, low: 44, c: '#9a7448', l: '#c89e68', d: '#523a20', a: '#c8b070', base: 'none', cap: 'none' },
  mill: { mat: 'mill', form: 'round', r: 40, H: 232, c: '#efe4d0', l: '#fffaf0', d: '#a08a6c', a: '#c2583e', base: 'none', cap: 'none' },
  ruinWall: { mat: 'lowWall', form: 'square', r: 14, H: 58, low: 58, c: '#8f948a', l: '#c2c8b8', d: '#454c42', a: '#6f9c52', base: 'none', cap: 'none', moss: true },
  fount: { mat: 'fount', form: 'round', r: 28, H: 104, low: 104, c: '#969d8c', l: '#ccd2c0', d: '#474e44', a: '#ffb0d0', base: 'none', cap: 'none' },   // 泉のまん中の水盤（ui/terrains/meadowLook.js）
  ruinTall: { mat: 'lowWall', form: 'square', r: 15, H: 132, low: 132, c: '#959a8e', l: '#ccd2c0', d: '#474e44', a: '#6f9c52', base: 'none', cap: 'none', moss: true, tall: true },
  roseTemple: { mat: 'flute', form: 'round', r: 17, H: 168, c: '#e8dbe2', l: '#fff8fb', d: '#9a8492', a: '#ff7fb4', b: '#efe3ea', base: 'plinth', cap: 'scroll', over: ['vine'], link: { kind: 'garland', h: 44, t: 4 } },
  // ---------------- ステージ 3 淫魔の繁華街 ----------------
  adPillar: { mat: 'concrete', form: 'round', r: 19, H: 128, c: '#6d6390', l: '#9b90bf', d: '#332b52', a: '#ff6fc0', base: 'round', cap: 'dome', over: ['poster'], lamp: '255,140,210' },
  streetGate: { mat: 'iron', form: 'square', r: 9, H: 156, c: '#4b4168', l: '#8276a6', d: '#211a35', a: '#ff6fc0', base: 'plinth', cap: 'ball', link: { kind: 'neonGate', h: 58, t: 6 } },
  clubTower: { mat: 'neon', form: 'square', r: 15, H: 176, c: '#241536', l: '#4b2f6b', d: '#0d0718', a: '#ff5fc4', b: '#3a2452', base: 'plinth', cap: 'abacus', link: { kind: 'truss', h: 34, t: 8, lit: true } },
  viaduct: { mat: 'concrete', form: 'square', r: 17, H: 178, c: '#58536e', l: '#84809c', d: '#282438', a: '#c08a5a', b: '#6b6682', base: 'plinth', cap: 'flare', over: ['poster', 'stain'], link: { kind: 'pipe', h: 40, t: 8 } },
  pubPost: { mat: 'timber', form: 'square', r: 12, H: 172, c: '#74482a', l: '#a9713f', d: '#331a0c', a: '#e0ab4c', base: 'plinth', cap: 'bracket', lamp: '255,196,120', link: { kind: 'beam', h: 46, t: 8 } },
  scaffold: { mat: 'iron', form: 'round', r: 7, H: 148, c: '#6d5347', l: '#9d7b68', d: '#2b1d18', a: '#c98352', base: 'none', cap: 'none', over: ['rust'], link: { kind: 'truss', h: 30, t: 5, thin: true } },
  goldMarble: { mat: 'marble', form: 'round', r: 17, H: 178, c: '#8c1f3a', l: '#d2506e', d: '#3d0716', a: '#ffcf62', b: '#e8b54a', base: 'plinth', cap: 'lotus', over: ['gold'], link: { kind: 'arch', h: 52, t: 8, gold: true } },
  // ---------------- ステージ 4 夢見の屋敷 ----------------
  manor: { mat: 'marble', form: 'round', r: 17, H: 174, c: '#e2b9cc', l: '#fff0f6', d: '#8d5c78', a: '#e7b85c', b: '#f0d6e2', base: 'plinth', cap: 'scroll', over: ['gold'], link: { kind: 'swag', h: 46, t: 5 } },
  manorBath: { mat: 'tile', form: 'round', r: 17, H: 168, c: '#ecc6d6', l: '#fff2f7', d: '#a1738b', a: '#6cc7cf', b: '#f4dfe8', base: 'round', cap: 'lotus', over: ['hearts'], link: { kind: 'arch', h: 56, t: 9 } },
  foxShrine: { mat: 'lacquer', form: 'round', r: 13, H: 166, c: '#c93a34', l: '#f2766a', d: '#5f1014', a: '#e9bd57', b: '#2a1c20', base: 'stone', cap: 'bracket', lamp: '255,160,90', link: { kind: 'nuki', h: 40, t: 7 } },
  labTube: { mat: 'glass', form: 'round', r: 16, H: 170, c: '#ff7ec2', l: '#ffd2ec', d: '#7a2a68', a: '#9a8ab4', b: '#5b4c78', base: 'round', cap: 'flare', link: { kind: 'pipe', h: 34, t: 6 } },
  oak: { mat: 'timber', form: 'square', r: 13, H: 172, c: '#6c4428', l: '#a4713f', d: '#2e180a', a: '#e2b052', base: 'plinth', cap: 'bracket', over: ['gold'], lamp: '255,214,150', link: { kind: 'beam', h: 46, t: 7 } },
  gazebo: { mat: 'flute', form: 'round', r: 13, H: 150, c: '#e9e3e6', l: '#ffffff', d: '#9c919c', a: '#ff86b8', b: '#f3edf0', base: 'plinth', cap: 'scroll', over: ['vine'], link: { kind: 'garland', h: 42, t: 5 } },
  glasshouse: { mat: 'iron', form: 'cluster', r: 13, H: 172, c: '#e6efe8', l: '#ffffff', d: '#7f9a8a', a: '#8fd08a', b: '#d5e2d8', base: 'round', cap: 'flare', over: ['vine'], link: { kind: 'arch', h: 60, t: 4, open: true, ivy: true } },
  gildedHall: { mat: 'flute', form: 'round', r: 18, H: 178, c: '#f2e6d6', l: '#fffdf6', d: '#a58b6c', a: '#f0bf4f', b: '#f0c860', base: 'plinth', cap: 'lotus', over: ['gold'], link: { kind: 'swag', h: 52, t: 6 } },
  concert: { mat: 'flute', form: 'round', r: 16, H: 174, c: '#cdb8e4', l: '#f7efff', d: '#69528c', a: '#f0c25e', b: '#e4d5f4', base: 'plinth', cap: 'scroll', over: ['gold'], link: { kind: 'swag', h: 46, t: 5 } },
  gothic: { mat: 'marble', form: 'cluster', r: 17, H: 180, c: '#a49dbe', l: '#ded8ee', d: '#4c4668', a: '#ffd57c', b: '#beb7d4', base: 'round', cap: 'flare', link: { kind: 'point', h: 74, t: 9 } },
  dungeonPost: { mat: 'drum', form: 'square', r: 16, H: 170, c: '#6d4a60', l: '#a0788e', d: '#2e1826', a: '#ff7dbb', base: 'plinth', cap: 'abacus', over: ['chain'], link: { kind: 'beam', h: 38, t: 8, iron: true } },
  hearth: { mat: 'brick', form: 'square', r: 16, H: 168, c: '#a2624c', l: '#cf9076', d: '#4c241a', a: '#d9b27a', b: '#c4b09a', base: 'plinth', cap: 'abacus', link: { kind: 'beam', h: 42, t: 9 } },
  washPost: { mat: 'timber', form: 'square', r: 11, H: 160, c: '#c9b393', l: '#efdfc4', d: '#70593e', a: '#7fb6d6', base: 'plinth', cap: 'bracket', link: { kind: 'laundry', h: 56, t: 2 } },
  darkMarble: { mat: 'marble', form: 'round', r: 16, H: 174, c: '#5a2c46', l: '#a86488', d: '#250c1b', a: '#e6b650', b: '#d6a748', base: 'plinth', cap: 'lotus', over: ['gold'], link: { kind: 'arch', h: 50, t: 8, gold: true } },
  clockwork: { mat: 'iron', form: 'round', r: 15, H: 178, c: '#8a6d42', l: '#dcb873', d: '#3a2a14', a: '#ffd98a', b: '#a78450', base: 'round', cap: 'gear', link: { kind: 'truss', h: 34, t: 7 } },
  banquet: { mat: 'timber', form: 'round', r: 15, H: 174, c: '#5a2f22', l: '#97573c', d: '#26100a', a: '#e8b855', b: '#d9a94a', base: 'plinth', cap: 'lotus', over: ['gold'], link: { kind: 'swag', h: 48, t: 6 } },
  heartThrone: { mat: 'spiral', form: 'round', r: 21, H: 180, c: '#c75c96', l: '#ffc3e0', d: '#5e1f48', a: '#ffd479', b: '#f3c768', base: 'plinth', cap: 'lotus', over: ['hearts'], link: { kind: 'swag', h: 54, t: 6 } },
  // ---------------- ステージ 5 淫魔城 ----------------
  gatePier: { mat: 'drum', form: 'square', r: 18, H: 158, c: '#6a5f80', l: '#a094b6', d: '#2c2540', a: '#ff86c4', base: 'plinth', cap: 'pyramid', over: ['vine'], lamp: '255,170,210', link: { kind: 'garland', h: 36, t: 4 } },
  servantPost: { mat: 'brick', form: 'square', r: 18, H: 172, c: '#7d5560', l: '#ad828c', d: '#371f2a', a: '#caa06a', b: '#8f6f70', base: 'plinth', cap: 'abacus', link: { kind: 'beam', h: 42, t: 9 } },
  scholar: { mat: 'flute', form: 'round', r: 18, H: 176, c: '#a99bcf', l: '#e6ddfa', d: '#463a6e', a: '#e8c05e', b: '#c8bbe6', base: 'plinth', cap: 'scroll', over: ['gold'], link: { kind: 'point', h: 66, t: 8 } },
  grandPink: { mat: 'flute', form: 'round', r: 23, H: 182, c: '#c07a96', l: '#ffd3e2', d: '#5c2a42', a: '#f2c25a', b: '#e9b3c8', base: 'plinth', cap: 'lotus', over: ['gold', 'hearts'], link: { kind: 'arch', h: 60, t: 10, gold: true } },
  noir: { mat: 'marble', form: 'round', r: 18, H: 178, c: '#3b2f48', l: '#8c7aa2', d: '#120b1a', a: '#f0c25a', b: '#e2b04a', base: 'plinth', cap: 'lotus', over: ['gold'], link: { kind: 'swag', h: 50, t: 6 } },
  milkTube: { mat: 'glass', form: 'round', r: 19, H: 176, c: '#ff8ccb', l: '#ffe2f3', d: '#8a2f72', a: '#d6cfe0', b: '#a898b8', base: 'round', cap: 'flare', link: { kind: 'pipe', h: 36, t: 7, glow: true } },
  balconyGothic: { mat: 'marble', form: 'cluster', r: 18, H: 180, c: '#a8688e', l: '#f0bfd8', d: '#4a1f3c', a: '#ffcf74', b: '#c98cac', base: 'round', cap: 'flare', link: { kind: 'point', h: 72, t: 9 } },
  velvet: { mat: 'velvet', form: 'round', r: 18, H: 178, c: '#b02a62', l: '#ff7fb0', d: '#4b0a28', a: '#f3c55c', b: '#e6b54e', base: 'plinth', cap: 'lotus', over: ['ribbon'], link: { kind: 'swag', h: 54, t: 6 } },
  mirrorCol: { mat: 'chrome', form: 'round', r: 18, H: 178, c: '#a9a4d8', l: '#ffffff', d: '#3c3668', a: '#ffb0dc', b: '#d8d2f4', base: 'round', cap: 'flare', over: ['hearts'], link: { kind: 'arch', h: 54, t: 7, open: true } },
  queen: { mat: 'spiral', form: 'round', r: 24, H: 182, c: '#a93a78', l: '#ff9fd0', d: '#460f36', a: '#ffd06a', b: '#f1bf5c', base: 'plinth', cap: 'lotus', over: ['hearts', 'gold'], link: { kind: 'swag', h: 58, t: 7 } },
  // ---------------- 東洋の町 ----------------
  bathLog: { mat: 'timber', form: 'round', r: 11, H: 142, c: '#93704a', l: '#c79f6e', d: '#46301a', a: '#3a2a1c', base: 'stone', cap: 'bracket', lamp: '255,190,120', link: { kind: 'eaves', h: 34, t: 20 } },
  hinoki: { mat: 'timber', form: 'square', r: 11, H: 168, c: '#b58a58', l: '#e6c08a', d: '#5c3d1e', a: '#6a4a28', base: 'stone', cap: 'bracket', link: { kind: 'ranma', h: 38, t: 5 } },
  herbPost: { mat: 'timber', form: 'round', r: 9, H: 134, c: '#7c5a3a', l: '#ab8358', d: '#38240f', a: '#88a860', base: 'stone', cap: 'none', over: ['rope'], link: { kind: 'herbs', h: 44, t: 3 } },
  vermilion: { mat: 'lacquer', form: 'round', r: 12, H: 158, c: '#cf3d33', l: '#f68271', d: '#621213', a: '#1d1418', b: '#241a1e', base: 'stone', cap: 'none', link: { kind: 'torii', h: 34, t: 9 } },
  stoneLamp: { mat: 'drum', form: 'square', r: 13, H: 118, c: '#8d8a86', l: '#bcb8b0', d: '#474440', a: '#ffbf7a', base: 'plinth', cap: 'pagoda', lamp: '255,190,120' },
  pier: { mat: 'timber', form: 'round', r: 9, H: 104, c: '#6f5740', l: '#9d8264', d: '#2f2114', a: '#efe6d2', base: 'none', cap: 'ball', over: ['rope'], lamp: '255,200,140', link: { kind: 'rope', h: 34, t: 2 } },
  palace: { mat: 'lacquer', form: 'round', r: 17, H: 176, c: '#c4342f', l: '#f47a68', d: '#560d11', a: '#efc35a', b: '#2f3d5e', base: 'stone', cap: 'bracket', over: ['gold'], lamp: '255,180,110', link: { kind: 'nuki', h: 44, t: 8, gold: true } },
  // ---------------- サキュバス学園 ----------------
  schoolPier: { mat: 'concrete', form: 'square', r: 14, H: 168, c: '#ddd3c2', l: '#fbf6ea', d: '#8c8070', a: '#e58cb0', b: '#cdbfa8', base: 'plinth', cap: 'none', over: ['stripe'], link: { kind: 'beam', h: 26, t: 7, flat: true } },
  clinic: { mat: 'tile', form: 'square', r: 14, H: 166, c: '#e4edf0', l: '#ffffff', d: '#94a4ae', a: '#ff9cc4', base: 'plinth', cap: 'none', link: { kind: 'beam', h: 24, t: 7, flat: true } },
  gymTruss: { mat: 'iron', form: 'square', r: 13, H: 176, c: '#c3cad6', l: '#f0f4fa', d: '#6c7484', a: '#ff8ab8', b: '#e06a9a', base: 'plinth', cap: 'none', over: ['pad'], link: { kind: 'truss', h: 34, t: 8 } },
  floodlight: { mat: 'iron', form: 'round', r: 7, H: 210, c: '#aab2c0', l: '#e4e9f2', d: '#596070', a: '#ff8ab8', base: 'round', cap: 'flood', lamp: '255,246,220' },
  poolCol: { mat: 'tile', form: 'round', r: 14, H: 150, c: '#d3eaf4', l: '#ffffff', d: '#7ba6bc', a: '#ff9cc8', b: '#eef7fb', base: 'round', cap: 'flare', over: ['hearts'], link: { kind: 'awning', h: 30, t: 18 } },
  cafePole: { mat: 'marble', form: 'round', r: 13, H: 166, c: '#f2c9d8', l: '#fff4f8', d: '#a87a8e', a: '#c98a4a', b: '#d9a868', base: 'round', cap: 'flare', over: ['stripe'], link: { kind: 'garland', h: 38, t: 4 } },
  reading: { mat: 'timber', form: 'square', r: 14, H: 172, c: '#7e4f30', l: '#b97f4c', d: '#38200f', a: '#e6b95e', base: 'plinth', cap: 'scroll', over: ['gold'], lamp: '255,220,160', link: { kind: 'arch', h: 50, t: 8, wood: true } },
  shrineRow: { mat: 'lacquer', form: 'round', r: 11, H: 146, c: '#cc4438', l: '#f48a76', d: '#64161a', a: '#1d1418', b: '#241a1e', base: 'stone', cap: 'none', link: { kind: 'torii', h: 32, t: 8 } },
  council: { mat: 'marble', form: 'round', r: 17, H: 176, c: '#f0e4d8', l: '#ffffff', d: '#9c8672', a: '#eebb52', b: '#eec462', base: 'plinth', cap: 'lotus', over: ['gold'], link: { kind: 'swag', h: 48, t: 6 } },
  // ---------------- 花ひらく水の都 ----------------
  moonWhite: { mat: 'flute', form: 'round', r: 13, H: 156, c: '#dfe2f4', l: '#ffffff', d: '#8d90b8', a: '#ffb3d6', b: '#eef0fc', base: 'plinth', cap: 'scroll', over: ['ribbon'], link: { kind: 'garland', h: 42, t: 5 } },
  lilyBower: { mat: 'marble', form: 'round', r: 10, H: 142, c: '#eceaf8', l: '#ffffff', d: '#9a97bf', a: '#ff9fcb', b: '#f6f4ff', base: 'round', cap: 'lotus', over: ['vine'], link: { kind: 'pergola', h: 36, t: 7 } },
  waterLamp: { mat: 'iron', form: 'round', r: 6, H: 112, c: '#c9cdea', l: '#ffffff', d: '#6a6e98', a: '#ffc7de', base: 'round', cap: 'ball', lamp: '255,226,206', lampCap: '#d9b866' },
  boatMast: { mat: 'timber', form: 'round', r: 8, H: 168, c: '#c9a98a', l: '#f0d8bc', d: '#6b4c36', a: '#ffb3d2', base: 'none', cap: 'ball', over: ['ribbon'], lamp: '255,214,176', link: { kind: 'rope', h: 40, t: 2 } }
};

/** 屋敷・城の通路のアーチ */
const hallArch = (style, p = 0.6) => ({ style, p, gap: 9, wide: 3 });

/** マップごとの立て方（ステージ:マップ） */
export const COLUMN_MAPS = {
  // ステージ 1：石の回廊＝側廊のある地下の聖堂／牢＝太いれんがの柱と鉄の梁／浴場＝湯屋の列柱／書庫＝木の柱と梁／大広間＝大きな列柱
  'dungeon:stone': { style: 'crypt', plans: [{ k: 'aisle', min: [9, 7], step: 3, inset: 2, link: true, p: 0.9 }, { k: 'corners', min: [6, 6], p: 0.5 }], portal: { style: 'crypt', p: 0.55, gap: 8, wide: 3 } },
  'dungeon:prison': { style: 'jail', plans: [{ k: 'aisle', min: [9, 7], step: 4, inset: 2, link: true, p: 0.8 }, { k: 'line', min: [7, 6], step: 3, link: true, p: 0.45 }], portal: { style: 'jail', p: 0.55, gap: 8, wide: 3 } },
  'dungeon:bath': { style: 'thermae', plans: [{ k: 'ring', min: [8, 7], step: 3, inset: 2, link: true, p: 0.85 }, { k: 'corners', min: [6, 5], p: 0.6 }], portal: { style: 'thermae', p: 0.5, gap: 9, wide: 3 } },
  'dungeon:library': { style: 'stacks', plans: [{ k: 'line', min: [7, 6], step: 3, link: true, p: 0.7 }, { k: 'corners', min: [6, 6], p: 0.5 }], portal: { style: 'stacks', p: 0.5, gap: 9, wide: 3 } },
  // 2026-12-31 新しい地形：地下水路＝苔の柱とアーチ／光るきのこの洞＝洞ごとに大きなきのこ
  'dungeon:aqueduct': { style: 'sluice', plans: [{ k: 'edge', on: ['NONE'], by: ['WATER'], step: 4, link: true, max: 16 }, { k: 'corners', min: [7, 6], p: 0.5 }], portal: { style: 'sluice', p: 0.6, gap: 8, wide: 3 } },
  'dungeon:fungus': { style: 'glowShroom', plans: [{ k: 'scatter', min: [11, 9], n: 5, p: 1 }, { k: 'scatter', min: [8, 7], n: 4, p: 1 }, { k: 'scatter', min: [5, 5], n: 2, p: 1 }], portal: null },
  'dungeon:boss': { style: 'greatNave', plans: [{ k: 'aisle', min: [20, 12], step: 5, inset: 5, link: true, p: 1 }], portal: null },
  // ステージ 2：草原＝花に埋もれた神殿の跡／森＝大木と蔦のアーチ／川辺＝苔むした遺跡と、もやい杭／お花畑＝藤棚／ボスの庭＝薔薇の円堂
  'meadow:meadow': { style: 'ruin', plans: [{ k: 'aisle', min: [13, 9], step: 4, inset: 2, link: true, p: 0.6, max: 2 }, { k: 'ring', min: [9, 7], step: 4, inset: 2, link: true, p: 0.45, max: 2 }, { k: 'scatter', min: [9, 7], n: 3, p: 0.6 }] },
  'meadow:forest': { style: 'greatTree', plans: [{ k: 'corners', min: [7, 7], p: 0.7, link: true }], portal: { style: 'greatTree', p: 0.5, gap: 8, wide: 3 } },
  'meadow:riverside': { style: 'mossRuin', plans: [{ k: 'aisle', min: [13, 9], step: 4, inset: 2, link: true, p: 0.5, max: 2 }, { k: 'scatter', min: [9, 7], n: 3, p: 0.6 }, { k: 'edge', on: ['PATH'], by: ['WATER'], step: 3, style: 'mooring', link: true, max: 6 }] },
  'meadow:flowerField': { style: 'pergola', plans: [{ k: 'gate', on: ['PATH'], step: 3, link: true, max: 7 }, { k: 'aisle', min: [15, 11], step: 3, inset: 3, link: true, p: 0.55, max: 2 }, { k: 'ring', min: [11, 9], step: 3, inset: 3, link: true, p: 0.5, max: 2 }] },
  // 2026-12-31 新しい地形：風車の丘＝木の柵と石垣・風車／苔むした遺跡＝低い石の壁と、折れた柱。posts：低い壁の種類 → 形
  'meadow:windmill': { style: 'dryStone', posts: { wall: 'dryStone', fence: 'woodFence', mill: 'mill' }, plans: [] },
  'meadow:ruins': { style: 'mossRuin', posts: { wall: 'ruinWall', tall: 'ruinTall', fount: 'fount' }, plans: [{ k: 'ring', min: [9, 7], step: 4, inset: 2, link: true, p: 0.35, max: 2 }, { k: 'aisle', min: [9, 7], step: 4, inset: 2, link: true, p: 0.45, max: 2 }, { k: 'scatter', min: [7, 6], n: 2, p: 0.7 }] },
  'meadow:boss': { style: 'roseTemple', off: ['PATH'], plans: [{ k: 'ring', min: [18, 10], step: 4, inset: 2, link: true, p: 1 }, { k: 'aisle', min: [14, 7], step: 4, inset: 1, link: true, p: 1 }] },
  // ステージ 3：広場＝広告塔と、ネオンの門／クラブ＝ネオンの塔と照明の骨組み／雨の裏通り＝高架の橋脚と配管／酒場＝木の柱と梁／貧民街＝足場の鉄パイプ／カジノ＝赤い大理石と金
  'district:plaza': { style: 'adPillar', plans: [{ k: 'ring', min: [20, 14], step: 7, inset: 3, p: 1 }, { k: 'corners', min: [11, 9], p: 0.6 }], portal: { style: 'streetGate', p: 0.6, gap: 10, wide: 5 } },
  'district:club': { style: 'clubTower', plans: [{ k: 'grid', on: ['CLUB'], step: 6, link: true, max: 14 }, { k: 'edge', on: ['DANCE'], by: ['CLUB'], step: 4, link: true, max: 12 }] },
  'district:rain': { style: 'viaduct', plans: [{ k: 'grid', on: ['ROAD'], step: 6, link: true, max: 14 }], portal: { style: ['viaduct', 'streetGate'], p: 0.7, gap: 7, wide: 5 } },
  'district:tavern': { style: 'pubPost', plans: [{ k: 'aisle', min: [13, 9], step: 4, inset: 3, link: true, p: 1 }], portal: null },
  'district:slum': { style: 'scaffold', plans: [{ k: 'grid', on: ['LANE'], step: 5, max: 10 }], portal: { style: 'scaffold', p: 0.7, gap: 6, wide: 4, walls: ['SHACK_WALL', 'JUNK', 'RUBBLE'] } },
  'district:arcade': { style: 'adPillar', plans: [{ k: 'grid', on: ['ARCADE'], step: 8, max: 5 }], portal: null },   // アーケード通り（2026-12-31）：大通りのまん中に、広告塔。屋根の骨と柱は、ガラス屋根のしくみで描く（ui/arcade/roof.js）
  'district:rooftop': { style: 'washPost', plans: [{ k: 'line', min: [7, 5], step: 4, link: true, p: 0.55, max: 3 }], portal: null },   // 屋上のネオン（2026-12-31）：物干しの柱と、洗濯物の綱（看板の骨組みと、谷のふちの塀は ui/rooftop/）
  'district:casino': { style: 'goldMarble', plans: [{ k: 'aisle', min: [30, 20], step: 4, inset: 5, link: true, p: 1 }] },
  // ステージ 4：部屋の種類の階ごと
  'mansion:hall': { style: 'manor', plans: [{ k: 'aisle', min: [11, 9], step: 4, inset: 2, link: true, p: 0.9 }, { k: 'corners', min: [8, 7], p: 0.35 }], portal: hallArch('manor') },
  'mansion:bath': { style: 'manorBath', plans: [{ k: 'aisle', min: [11, 9], step: 3, inset: 2, link: true, p: 0.8 }, { k: 'corners', min: [8, 7], p: 0.5 }], portal: hallArch('manorBath') },
  'mansion:shrine': { style: 'foxShrine', plans: [{ k: 'aisle', min: [11, 9], step: 4, inset: 2, link: true, p: 0.7 }, { k: 'corners', min: [8, 7], link: true, p: 0.45 }] },
  'mansion:lab': { style: 'labTube', plans: [{ k: 'line', min: [9, 8], step: 4, link: true, p: 0.7 }, { k: 'corners', min: [8, 7], p: 0.4 }], portal: hallArch('labTube') },
  'mansion:library': { style: 'oak', plans: [{ k: 'line', min: [8, 8], step: 4, link: true, p: 0.7 }, { k: 'corners', min: [7, 7], p: 0.4 }], portal: hallArch('oak') },
  'mansion:garden': { style: 'gazebo', plans: [{ k: 'ring', min: [9, 9], step: 3, inset: 3, link: true, p: 0.8 }, { k: 'corners', min: [8, 7], p: 0.4 }] },
  'mansion:greenhouse': { style: 'glasshouse', plans: [{ k: 'aisle', min: [9, 9], step: 4, inset: 2, link: true, p: 0.8 }, { k: 'corners', min: [8, 7], p: 0.4 }], portal: hallArch('glasshouse') },
  'mansion:ballroom': { style: 'gildedHall', plans: [{ k: 'ring', min: [11, 10], step: 4, inset: 2, link: true, p: 0.95 }], portal: hallArch('gildedHall') },
  'mansion:music': { style: 'concert', plans: [{ k: 'aisle', min: [10, 8], step: 4, inset: 2, link: true, p: 0.6 }, { k: 'corners', min: [8, 7], p: 0.4 }], portal: hallArch('concert') },
  'mansion:chapel': { style: 'gothic', plans: [{ k: 'aisle', min: [9, 9], step: 3, inset: 2, link: true, p: 0.95, vertical: true }], portal: hallArch('gothic') },
  'mansion:punish': { style: 'dungeonPost', plans: [{ k: 'corners', min: [7, 6], link: true, p: 0.7 }, { k: 'line', min: [9, 8], step: 4, link: true, p: 0.5 }], portal: hallArch('dungeonPost') },
  'mansion:kitchen': { style: 'hearth', plans: [{ k: 'corners', min: [8, 7], link: true, p: 0.6 }, { k: 'line', min: [11, 7], step: 4, link: true, p: 0.5 }], portal: hallArch('hearth') },
  'mansion:laundry': { style: 'washPost', plans: [{ k: 'aisle', min: [11, 8], step: 4, inset: 2, link: true, p: 0.8 }], portal: hallArch('washPost') },
  'mansion:portrait': { style: 'darkMarble', plans: [{ k: 'aisle', min: [13, 8], step: 4, inset: 2, link: true, p: 0.9 }], portal: hallArch('darkMarble') },
  'mansion:clock': { style: 'clockwork', plans: [{ k: 'ring', min: [9, 9], step: 4, inset: 2, link: true, p: 0.8 }], portal: hallArch('clockwork') },
  'mansion:dining': { style: 'banquet', plans: [{ k: 'aisle', min: [13, 9], step: 4, inset: 1, link: true, p: 0.9 }], portal: hallArch('banquet') },
  'mansion:throne': { style: 'heartThrone', plans: [{ k: 'aisle', min: [14, 11], step: 4, inset: 2, link: true, p: 1, vertical: true }, { k: 'corners', min: [8, 7], p: 0.4 }], portal: hallArch('heartThrone') },
  // ステージ 5：前からあった 1 マスの壁の柱（角ばった箱）を、マップごとの柱に（pillars）。列になっている所は、アーチや垂れ幕でつなぐ
  'brothel:gate': { style: 'gatePier', plans: [{ k: 'aisle', min: [10, 8], step: 4, inset: 2, link: true, p: 0.8 }, { k: 'corners', min: [8, 7], p: 0.5 }], pillars: true },
  'brothel:servants': { style: 'servantPost', plans: [{ k: 'corners', min: [8, 7], p: 0.4 }], pillars: true, portal: hallArch('servantPost') },
  'brothel:academy': { style: 'scholar', plans: [{ k: 'aisle', min: [9, 8], step: 4, inset: 2, link: true, p: 0.6 }], pillars: true, portal: hallArch('scholar') },
  'brothel:greatHall': { style: 'grandPink', plans: [{ k: 'corners', min: [9, 7], p: 0.5 }], pillars: true, portal: hallArch('grandPink') },
  'brothel:gallery': { style: 'noir', plans: [{ k: 'aisle', min: [9, 8], step: 4, inset: 2, link: true, p: 0.6 }], pillars: true, portal: hallArch('noir') },
  'brothel:milkery': { style: 'milkTube', plans: [{ k: 'corners', min: [8, 7], p: 0.4 }], pillars: true, portal: hallArch('milkTube') },
  'brothel:overlook': { style: 'balconyGothic', plans: [{ k: 'aisle', min: [9, 8], step: 4, inset: 2, link: true, p: 0.5 }], pillars: true, portal: hallArch('balconyGothic') },
  'brothel:corridor': { style: 'velvet', plans: [{ k: 'corners', min: [9, 7], p: 0.5 }], pillars: true, portal: hallArch('velvet') },
  'brothel:mirrorHall': { style: 'mirrorCol', plans: [{ k: 'aisle', min: [9, 8], step: 4, inset: 2, link: true, p: 0.9 }, { k: 'corners', min: [8, 6], p: 0.7 }, { k: 'line', min: [7, 5], step: 4, link: true, p: 0.6 }], pillars: true, portal: hallArch('mirrorCol') },
  'brothel:throne': { style: 'queen', plans: [{ k: 'aisle', min: [14, 9], step: 4, inset: 2, link: true, p: 1, vertical: true }, { k: 'corners', min: [8, 7], p: 0.5 }], pillars: true, portal: hallArch('queen') },
  // 東洋の町：温泉街＝湯屋の軒を支える丸太／旅籠＝檜の柱と欄間／薬屋の路地＝薬草を干す綱／桜＝朱の鳥居の並ぶ参道／湖畔＝もやい杭と綱／楼閣＝朱の円柱
  'east:onsen': { style: 'bathLog', plans: [{ k: 'edge', on: ['PAVE'], by: ['ONSEN'], step: 4, link: true, max: 12 }, { k: 'scatter', min: [15, 12], n: 2, p: 0.8, style: 'stoneLamp' }] },
  'east:inn': { style: 'hinoki', plans: [{ k: 'line', min: [6, 5], step: 3, link: true, p: 0.5 }, { k: 'edge', on: ['PLANK'], by: ['GRAVEL'], step: 4, link: true, max: 12 }] },
  'east:apothecary': { style: 'herbPost', plans: [{ k: 'grid', on: ['ROAD'], step: 5, link: true, max: 8 }], portal: { style: 'herbPost', p: 0.6, gap: 6, wide: 4 } },
  'east:sakura': { style: 'vermilion', plans: [{ k: 'gate', on: ['PETALS'], step: 4, link: true, max: 9 }, { k: 'scatter', min: [30, 20], n: 6, p: 1, style: 'stoneLamp' }] },
  'east:lakeside': { style: 'pier', plans: [{ k: 'edge', on: ['PLANK', 'SAND'], by: ['LAKE'], step: 3, link: true, max: 14 }, { k: 'grid', on: ['PAVE', 'ROAD'], step: 6, max: 5, style: 'stoneLamp' }] },
  'east:pavilion': { style: 'palace', plans: [{ k: 'gate', on: ['PAVE'], step: 4, link: true, max: 6 }, { k: 'ring', min: [40, 24], step: 6, inset: 7, link: true, p: 1 }] },
  // 2026-12-31：竹林＝古い石灯籠／縁日＝参道の石畳をまたぐ、朱の鳥居の列
  'east:bamboo': { style: 'stoneLamp', plans: [{ k: 'grid', on: ['GROVE'], step: 5, max: 5 }], portal: null },
  'east:festival': { style: 'vermilion', plans: [{ k: 'gate', on: ['SANDO'], step: 4, link: true, max: 8 }] },
  // サキュバス学園：教室棟＝廊下の角柱／保健室と理科室＝白いタイルの柱／体育館と校庭＝鉄骨の柱と照明塔／プール＝日よけの柱／食堂＝喫茶の丸柱／図書室と音楽室＝木の柱とアーチ／寮と社＝鳥居の並び／生徒会室＝白い大理石
  'academy:classWing': { style: 'schoolPier', plans: [{ k: 'grid', on: ['HALLWAY'], step: 5, max: 14, link: true }, { k: 'line', on: ['GRAVEL'], min: [10, 3], step: 4, p: 1 }] },
  'academy:clinicLab': { style: 'clinic', plans: [{ k: 'grid', on: ['HALLWAY'], step: 5, link: true, max: 12 }, { k: 'corners', min: [10, 9], p: 0.6 }] },
  'academy:gymField': { style: 'gymTruss', plans: [{ k: 'edge', on: ['GYMFLOOR'], by: ['WALL'], step: 4, link: true, max: 14 }, { k: 'edge', on: ['GROUND', 'MOSS'], by: ['TRACK'], step: 9, max: 6, style: 'floodlight' }] },
  'academy:poolBeach': { style: 'poolCol', plans: [{ k: 'edge', on: ['POOLDECK'], by: ['POOLW'], step: 4, link: true, max: 14 }, { k: 'edge', on: ['SAND'], by: ['LAKE'], step: 5, link: true, max: 6, style: 'pier' }] },
  'academy:canteen': { style: 'cafePole', plans: [{ k: 'grid', on: ['TILEF'], step: 5, link: true, max: 14 }] },
  'academy:bookMusic': { style: 'reading', plans: [{ k: 'grid', on: ['REDCARPET'], step: 5, link: true, max: 14 }, { k: 'corners', min: [12, 9], p: 0.6 }] },
  'academy:dormShrine': { style: 'shrineRow', plans: [{ k: 'gate', on: ['PAVE', 'GRAVEL'], step: 3, link: true, max: 8 }, { k: 'grid', on: ['HALLWAY'], step: 5, max: 6, style: 'schoolPier' }] },
  'academy:councilRoom': { style: 'council', plans: [{ k: 'aisle', min: [20, 10], step: 4.4, inset: 2, link: true, p: 1 }, { k: 'gate', on: ['REDCARPET'], step: 4, link: true, max: 6 }, { k: 'grid', on: ['HALLWAY'], step: 6, max: 6 }] },
  // 花ひらく水の都：睡蓮の庭＝花の棚の東屋／市場・家並み＝街灯／噴水の宮＝白い柱の並び／温室＝鉄の柱と蔓／舟の宿＝帆柱と灯りの綱／水殿＝前庭の白い柱
  'lagoon:lilyGarden': { style: 'lilyBower', plans: [{ k: 'gate', on: ['MARBLE'], step: 5, link: true, max: 5 }] },
  'lagoon:floatMarket': { style: 'waterLamp', plans: [{ k: 'grid', on: ['PAVE'], step: 5, max: 6 }] },
  'lagoon:canalRow': { style: 'waterLamp', plans: [{ k: 'grid', on: ['PAVE', 'MARBLE'], step: 7, max: 6 }] },
  'lagoon:fountainCourt': { style: 'moonWhite', plans: [{ k: 'grid', on: ['MARBLE'], step: 4, link: true, max: 12 }] },
  'lagoon:glassHouse': { style: 'glasshouse', plans: [{ k: 'grid', on: ['TILEF'], step: 6, link: true, max: 12 }] },
  'lagoon:boatInn': { style: 'boatMast', plans: [{ k: 'grid', on: ['BOATDECK'], step: 6, link: true, max: 8 }] },
  'lagoon:moonPalace': { style: 'moonWhite', plans: [{ k: 'gate', on: ['REDCARPET', 'PAVE'], step: 3, link: true, max: 6 }] }
};

/** その階の柱の立て方（無ければ null） */
export const columnPlanOf = (stage, id) => COLUMN_MAPS[`${stage ?? 'dungeon'}:${id}`] ?? null;
