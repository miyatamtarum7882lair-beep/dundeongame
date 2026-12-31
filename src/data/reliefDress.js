// File: src/data/reliefDress.js
// 登れる構造物の仕上げ（2026-12-28）：マップごとの、階段の手すり・角の柱形・壁のくぼみ・ふちの低い囲い・灯
//   前は、高台も階段も「材料の絵を貼った箱」で、角も面も平らだった。出っ張りとくぼみを付けて、建物として見えるようにする
//   描くのは ui/relief/dress.js（面のくぼみの絵は ui/relief/nicheArt.js）。箱と段の材料は ui/relief/styles.js
//
//   pier  … 角と、長い面の柱形：{ mat 材料（ui/relief/columnArt.js の胴）, c 色, l 明るい色, d 暗い色, a 金具の色, every 何マスごと, w 太さの半分, out 出っ張り, over 飾り }
//   niche … 面のくぼみ：{ k: [種類…], step 何マスごと, a 差し色, glow 灯の色 rgb }。種類は nicheArt.js の NICHES
//   plinth… 面の足もとの出っ張りの色（無ければ、付けない）
//   rail  … 階段の手すり：{ k 作り, c 色, p 親柱の色（無ければ c）, cap 親柱の頭（ball・heart・lamp・pyramid・flat）, a 差し色, h 高さ }
//           作り … baluster 石の手すり子・post 木の柵・bars 鉄の格子・pipe 丸い管・rope 綱・velvet 房の綱・giboshi 朱塗りの欄干・bamboo 竹
//   rim   … 高い所のふちの、低い囲い（またいで飛び降りられる高さ。立つ子の足もとを隠さない）：{ k, c, a, h, min この高さ（段の数）から }
//           種類 … merlon 石の狭間・curb 立ち上がり・low 手すりの低いもの（rail と同じ作り）・tufts 草と花・chain 鎖・neon 光る管
//   lamp  … 階段の下の親柱にともす灯の色 rgb（無ければ、灯りなし）
//   corner… 高台の角の上の飾り：ball・heart・pot 花の鉢・pyramid・lantern・none

const GOLD = '#e2b456';
const pier = (mat, c, l, d, a = GOLD, o = {}) => ({ mat, c, l, d, a, every: 3, w: 7, out: 3.5, ...o });
const niche = (k, o = {}) => ({ k: [].concat(k), step: 3, a: '#ff8fc8', glow: '255,170,210', ...o });
const rail = (k, c, o = {}) => ({ k, c, cap: 'ball', h: 25, ...o });
const rim = (k, c, o = {}) => ({ k, c, h: 11, min: 2, ...o });

export const RELIEF_DRESS = {
  // ================ ステージ 1 地下迷宮 ================
  'dungeon:stone': { pier: pier('drum', '#6d5f8a', '#a294c2', '#362c4e'), niche: niche(['candle', 'crest', 'arch'], { glow: '255,140,205' }), plinth: '#7a6a9c', rail: rail('baluster', '#8d7db0', { cap: 'heart', a: '#ff8cc8' }), rim: rim('merlon', '#8375a6'), lamp: '255,140,205', corner: 'pyramid' },
  'dungeon:prison': { pier: pier('iron', '#4c4660', '#8b84a4', '#201b2c', '#b0a8c8', { every: 2 }), niche: niche('grate', { step: 2 }), plinth: '#575070', rail: rail('bars', '#6b6482', { cap: 'pyramid' }), rim: rim('chain', '#6b6482', { a: '#a39cba', h: 13 }), corner: 'pyramid' },
  'dungeon:bath': { pier: pier('tile', '#edcfdb', '#fff2f7', '#a87a92', '#5fc0c4'), niche: niche(['lion', 'crest'], { a: '#7fd4d8' }), plinth: '#f2dbe6', rail: rail('baluster', '#f0dce6', { cap: 'ball' }), rim: rim('curb', '#f6e4ee', { h: 5 }), corner: 'pot' },
  'dungeon:library': { pier: pier('timber', '#7a5232', '#b07e4c', '#382110', '#d9a84e'), niche: null, plinth: '#5e3c22', rail: rail('post', '#9a6c42', { cap: 'lamp', p: '#7a5232' }), rim: rim('low', '#9a6c42', { h: 13 }), lamp: '255,206,140', corner: 'ball' },
  'dungeon:aqueduct': { pier: pier('drum', '#6f8791', '#a9c0c6', '#2c3f49'), niche: niche(['arch', 'lion'], { a: '#7fd4d8' }), plinth: '#7f98a2', rail: rail('baluster', '#9fb6be', { cap: 'ball', a: '#ff8cc8' }), rim: rim('curb', '#a9c0c6', { h: 6 }), corner: 'pot' },   // 2026-12-31
  'dungeon:fungus': { niche: niche(['mushroom', 'roots'], { step: 2 }), plinth: null, rail: rail('rope', '#5e4a50', { cap: 'flat', a: '#b89a9c' }), rim: rim('low', '#75695c', { h: 7 }), lamp: '140,240,214', corner: 'none' },
  'dungeon:boss': { pier: pier('flute', '#8d7cae', '#cbbbe4', '#43345f', '#ff9ccc', { every: 2 }), niche: niche('crest'), plinth: '#9c8abf', rail: rail('baluster', '#b0a0d0', { cap: 'heart', a: '#ff8cc8' }), rim: rim('low', '#b0a0d0', { h: 12 }), lamp: '255,150,210', corner: 'heart' },
  // 桃色の回廊（吹き抜け）と、淫魔城の大階段
  'balcony': { pier: pier('flute', '#e2b8cc', '#fff0f6', '#8d5c78'), niche: niche('crest'), plinth: '#f0d4e0', rail: rail('baluster', '#f2d6e2', { cap: 'ball' }), rim: null, corner: 'none' },
  'grand': { pier: pier('flute', '#c98aa6', '#ffe0ec', '#5c2a42', GOLD, { every: 2 }), niche: niche(['crest', 'candle']), plinth: '#e8c2d2', rail: rail('baluster', '#f0d2de', { cap: 'lamp', a: GOLD }), rim: null, lamp: '255,190,150', corner: 'none' },

  // ================ ステージ 2 甘い香りの草原 ================
  'meadow:meadow': { niche: niche(['burrow', 'roots'], { step: 2 }), rail: rail('post', '#9a7a50', { cap: 'flat', p: '#7a5c3a' }), rim: rim('tufts', '#5fa648', { a: '#ffd6ea', h: 12 }), corner: 'none' },
  'meadow:forest': { niche: niche(['roots', 'mushroom', 'burrow'], { step: 2 }), rail: rail('rope', '#6e5438', { cap: 'flat', a: '#b89a68' }), rim: rim('tufts', '#3f7a46', { a: '#ff9cc0', mush: true, h: 12 }), lamp: '255,180,220', corner: 'none' },
  'meadow:riverside': { niche: niche(['roots', 'spring'], { step: 2 }), rail: rail('post', '#8d8272', { cap: 'flat', p: '#6e6456' }), rim: rim('tufts', '#5c9a58', { a: '#cfe8ff', reed: true, h: 16 }), corner: 'none' },
  'meadow:flowerField': { niche: niche(['burrow', 'vine'], { step: 2 }), rail: rail('post', '#f2e6ee', { cap: 'heart', a: '#ff8fbf' }), rim: rim('tufts', '#6aa84c', { a: '#ff9cc8', bloom: true, h: 13 }), corner: 'none' },

  'meadow:windmill': { niche: null, rail: rail('post', '#9a7a50', { cap: 'flat', p: '#7a5c3a' }), rim: rim('tufts', '#8fae4a', { a: '#ffe08a', h: 12 }), corner: 'none' },   // 2026-12-31：段は石垣
  'meadow:ruins': { niche: niche(['roots', 'arch'], { step: 2 }), rail: rail('baluster', '#a8b098', { cap: 'ball' }), rim: rim('tufts', '#5c9450', { a: '#ffd6ea', h: 11 }), corner: 'none' },

  // ================ ステージ 3 淫魔の繁華街 ================
  'city:plaza': { pier: pier('drum', '#6e6684', '#a49cbc', '#352f48', '#ff7ac4'), niche: niche(['window', 'poster', 'window'], { step: 2, glow: '255,150,210' }), plinth: '#7d7596', rail: rail('bars', '#4b4168', { cap: 'heart', a: '#ff6fc0' }), rim: rim('low', '#4b4168', { h: 13 }), lamp: '255,140,210', corner: 'lantern' },
  'city:rain': { pier: pier('concrete', '#585a70', '#8b8ea6', '#2a2c3c', '#7ad8ff'), niche: niche(['vent', 'shutter'], { step: 2 }), plinth: '#4a4c60', rail: rail('pipe', '#7e84a0', { cap: 'flat', a: '#e8d860' }), rim: rim('low', '#7e84a0', { h: 13 }), lamp: '140,200,255', corner: 'none' },
  'city:slum': { pier: pier('timber', '#6d5140', '#9d7b60', '#2b1d14', '#c98352'), niche: niche(['boards', 'crates', 'poster'], { step: 2 }), plinth: '#4c3a30', rail: rail('pipe', '#7d6252', { cap: 'flat', a: '#c98352' }), rim: rim('chain', '#6d5347', { a: '#b89a80', h: 14 }), lamp: '255,190,120', corner: 'none' },
  'city:club': { pier: pier('neon', '#241536', '#4b2f6b', '#0d0718', '#ff5fc4', { every: 2 }), niche: niche(['speaker', 'neonHeart'], { step: 2 }), plinth: '#3a2a54', rail: rail('pipe', '#6a5a86', { cap: 'flat', a: '#ff5fc4', neon: '255,90,190' }), rim: rim('neon', '#ff6fcf', { h: 6 }), corner: 'none' },
  'city:tavern': { pier: pier('timber', '#74482a', '#a9713f', '#331a0c', '#e0ab4c', { every: 2 }), niche: niche(['barrels', 'bottles'], { step: 2 }), plinth: '#5a3820', rail: rail('post', '#a06e40', { cap: 'lamp', p: '#74482a' }), rim: rim('low', '#a06e40', { h: 13 }), lamp: '255,196,120', corner: 'lantern' },
  'city:rooftop': { pier: pier('concrete', '#565a72', '#8c92b0', '#262a3c', '#b48aff'), niche: niche(['vent', 'shutter'], { step: 2 }), plinth: '#4a4e66', rail: rail('pipe', '#7a82a8', { cap: 'flat', a: '#b48aff', neon: '122,200,255' }), rim: rim('low', '#7a82a8', { h: 13 }), lamp: '150,180,255', corner: 'none' },   // 屋上のネオン（2026-12-31）：塔屋の、換気口とシャッター・ネオンの手すり
  'city:casino': { pier: pier('marble', '#8c1f3a', '#d2506e', '#3d0716', '#ffcf62'), niche: niche('crest'), plinth: '#d8b060', rail: rail('velvet', '#d8b060', { a: '#c02a50' }), rim: rim('low', '#d8b060', { h: 12 }), corner: 'ball' },

  // ================ ステージ 4 夢見の屋敷 ================
  'mansion:hall': { pier: pier('flute', '#e6c4d4', '#fff4f8', '#96667f'), niche: niche(['crest', 'mirror']), plinth: '#f0dce6', rail: rail('baluster', '#f2dfe8', { cap: 'heart', a: '#ff8fc0' }), rim: rim('low', '#f2dfe8', { h: 12 }), lamp: '255,200,170', corner: 'pot' },
  'mansion:bath': { pier: pier('tile', '#ecc6d6', '#fff2f7', '#a1738b', '#6cc7cf'), niche: niche(['lion', 'crest'], { a: '#7fd0d8' }), plinth: '#f6e8f0', rail: rail('baluster', '#f6eaf2'), rim: rim('curb', '#fbf2f8', { h: 5 }), corner: 'pot' },
  'mansion:shrine': { niche: niche(['lanternHole'], { step: 3, glow: '255,180,110' }), rail: rail('giboshi', '#c23a34', { a: '#e9bd57' }), rim: rim('low', '#c23a34', { h: 13 }), lamp: '255,170,110', corner: 'lantern' },
  'mansion:lab': { pier: pier('iron', '#544a74', '#9488ba', '#221c36', '#c48aff', { every: 2 }), niche: niche(['tank', 'vent'], { step: 2 }), plinth: '#4a4268', rail: rail('pipe', '#8a80ae', { cap: 'flat', a: '#c48aff', neon: '190,120,255' }), rim: rim('low', '#8a80ae', { h: 13 }), lamp: '196,130,255', corner: 'none' },
  'mansion:library': { pier: pier('timber', '#6c4428', '#a4713f', '#2e180a', '#e2b052'), niche: null, plinth: '#54341c', rail: rail('post', '#9a6438', { cap: 'lamp', p: '#6c4428' }), rim: rim('low', '#9a6438', { h: 13 }), lamp: '255,206,140', corner: 'ball' },
  'mansion:garden': { pier: pier('brick', '#9a8a84', '#d8ccc4', '#4a3e3a', '#ff9cc8'), niche: niche(['vine', 'lion'], { a: '#9ad8e0' }), plinth: '#c4bcb4', rail: rail('baluster', '#dcd4ce', { cap: 'pot' }), rim: rim('tufts', '#58964a', { a: '#ff9cc8', bloom: true }), corner: 'pot' },
  'mansion:greenhouse': { pier: pier('iron', '#c8d8cc', '#ffffff', '#6f8a7a', '#8fd08a'), niche: niche(['vine', 'grate']), plinth: '#b8c8ba', rail: rail('bars', '#d5e2d8', { cap: 'pot' }), rim: rim('tufts', '#4e8a4a', { a: '#ffb0d4', bloom: true }), corner: 'pot' },
  'mansion:ballroom': { pier: pier('flute', '#f2e6d6', '#fffdf6', '#a58b6c', '#f0bf4f', { every: 2 }), niche: niche('crest', { step: 2, a: '#f0c860' }), plinth: '#f4e6d2', rail: rail('baluster', '#f6ead8', { cap: 'lamp', a: GOLD }), rim: rim('low', '#f6ead8', { h: 12 }), lamp: '255,214,150', corner: 'heart' },
  'mansion:music': { pier: pier('flute', '#cdb8e4', '#f7efff', '#69528c', '#f0c25e'), niche: niche('lyre', { a: '#f0c25e' }), plinth: '#d8c8ec', rail: rail('velvet', '#e0b85a', { a: '#8a4ab0' }), rim: rim('low', '#d8c8ec', { h: 12 }), corner: 'ball' },
  'mansion:chapel': { pier: pier('marble', '#a49dbe', '#ded8ee', '#4c4668', '#ffd57c', { every: 2 }), niche: niche(['glass', 'candle'], { step: 2 }), plinth: '#b8b0ce', rail: rail('baluster', '#cec6e0', { cap: 'lamp', a: GOLD }), rim: rim('low', '#cec6e0', { h: 12 }), lamp: '255,214,150', corner: 'none' },
  'mansion:punish': { pier: pier('drum', '#6d4a60', '#a0788e', '#2e1826', '#ff7dbb', { every: 2 }), niche: niche(['grate', 'ring'], { step: 2 }), plinth: '#5e4454', rail: rail('bars', '#5c4a5a', { cap: 'pyramid' }), rim: rim('chain', '#5c4a5a', { a: '#a890a0', h: 13 }), corner: 'pyramid' },
  'mansion:kitchen': { pier: pier('brick', '#a2624c', '#cf9076', '#4c241a', '#d9b27a'), niche: niche(['oven', 'bottles'], { step: 2 }), plinth: '#b89070', rail: rail('post', '#b98a58', { cap: 'ball' }), rim: rim('low', '#b98a58', { h: 12 }), corner: 'none' },
  'mansion:laundry': { pier: pier('timber', '#c9b393', '#efdfc4', '#70593e', '#7fb6d6'), niche: niche(['baskets', 'crest'], { step: 2, a: '#8ac4e4' }), plinth: '#c8d6e2', rail: rail('post', '#e6eef4', { cap: 'ball', a: '#8ab4d8' }), rim: rim('low', '#e6eef4', { h: 12 }), corner: 'none' },
  'mansion:portrait': { pier: pier('marble', '#5a2c46', '#a86488', '#250c1b', '#e6b650'), niche: niche(['frame', 'crest'], { step: 2 }), plinth: '#a87a3a', rail: rail('post', '#a06a40', { cap: 'lamp', p: '#7a4a2c', a: GOLD }), rim: rim('low', '#a06a40', { h: 12 }), lamp: '255,206,140', corner: 'heart' },
  'mansion:clock': { pier: pier('iron', '#8a6d42', '#dcb873', '#3a2a14', '#ffd98a', { every: 2 }), niche: niche('gears', { step: 2 }), plinth: '#7a5c34', rail: rail('bars', '#b08a4a', { cap: 'ball' }), rim: rim('low', '#b08a4a', { h: 13 }), corner: 'ball' },
  'mansion:dining': { pier: pier('timber', '#5a2f22', '#97573c', '#26100a', '#e8b855'), niche: niche(['crest', 'bottles'], { a: '#e8b855' }), plinth: '#d8c0b8', rail: rail('baluster', '#ecd8d0', { cap: 'ball', a: GOLD }), rim: rim('low', '#ecd8d0', { h: 12 }), corner: 'pot' },
  'mansion:throne': { pier: pier('spiral', '#c75c96', '#ffc3e0', '#5e1f48', '#ffd479', { every: 2 }), niche: niche('curtain'), plinth: '#f0c2d6', rail: rail('baluster', '#f8dce8', { cap: 'heart', a: '#ff6fb0' }), rim: rim('low', '#f8dce8', { h: 12 }), lamp: '255,170,210', corner: 'heart' },

  // ================ ステージ 5 淫魔城 ================
  'castle:bedchamber': { pier: pier('velvet', '#b02a62', '#ff7fb0', '#4b0a28', '#f3c55c'), niche: niche('curtain'), plinth: '#e0a0bc', rail: rail('velvet', '#e6b54e', { a: '#d03a78', cap: 'heart' }), rim: rim('low', '#e6b54e', { h: 12 }), lamp: '255,160,200', corner: 'heart' },
  'castle:mirror': { pier: pier('chrome', '#a9a4d8', '#ffffff', '#3c3668', '#ffb0dc'), niche: niche('mirror', { step: 2 }), plinth: '#cfc6f2', rail: rail('baluster', '#e4dcfa', { a: '#ffb0dc' }), rim: rim('curb', '#ece4ff', { h: 5 }), corner: 'ball' },
  'castle:bath': { pier: pier('tile', '#bcd2ea', '#f2faff', '#5e7ca4', '#ff9cd0'), niche: niche('lion', { a: '#8fd8f0' }), plinth: '#d6e6f4', rail: rail('baluster', '#dfeaf6'), rim: rim('curb', '#eaf4ff', { h: 5 }), corner: 'pot' },
  'castle:treasury': { pier: pier('marble', '#c89c44', '#ffe9a0', '#6a4a14', '#ffffff', { every: 2 }), niche: niche(['chest', 'crest'], { step: 2, a: '#ffe08a' }), plinth: '#e8c060', rail: rail('baluster', '#f2ce70', { cap: 'heart', a: '#ff7ab0' }), rim: rim('low', '#f2ce70', { h: 12 }), lamp: '255,220,140', corner: 'ball' },
  'castle:dungeon': { pier: pier('drum', '#5c5268', '#8f849e', '#241e2e', '#ff86c4', { every: 2 }), niche: niche(['grate', 'ring'], { step: 2 }), plinth: '#4e4658', rail: rail('bars', '#5c5270', { cap: 'pyramid' }), rim: rim('merlon', '#6e647c'), corner: 'pyramid' },
  'castle:incense': { pier: pier('lacquer', '#7a2e66', '#d880b8', '#34102a', '#f0c25a'), niche: niche(['censer', 'curtain'], { step: 2, glow: '255,150,220' }), plinth: '#a85a8c', rail: rail('giboshi', '#a83a80', { a: '#f0c25a' }), rim: rim('low', '#a83a80', { h: 12 }), lamp: '255,150,220', corner: 'lantern' },
  'castle:classroom': { pier: pier('timber', '#6e4e3a', '#a87c54', '#33221a', '#d8b060'), niche: niche(['bottles', 'crest'], { a: '#d8b060' }), plinth: '#5a3e2e', rail: rail('post', '#a87c54', { cap: 'ball', p: '#6e4e3a' }), rim: rim('low', '#a87c54', { h: 12 }), corner: 'ball' },
  'castle:flesh': { pier: pier('velvet', '#c04a70', '#ffa8c0', '#5a1430', '#ffb3c6'), niche: niche('curtain', { a: '#ffb3c6' }), plinth: '#e08aa4', rail: rail('velvet', '#e8a0b4', { a: '#c83a64', cap: 'heart' }), rim: rim('curb', '#ffb8cc', { h: 5 }), corner: 'heart' },
  'castle:garden': { pier: pier('brick', '#8a7a84', '#c8bcc4', '#40343c', '#ff9cc8'), niche: niche(['vine', 'lion'], { a: '#9ad8e0' }), plinth: '#b0a4ac', rail: rail('baluster', '#d0c8cc', { cap: 'pot' }), rim: rim('tufts', '#4e8a48', { a: '#ff9cc8', bloom: true }), lamp: '255,170,210', corner: 'pot' },
  'castle:banquet': { pier: pier('timber', '#6a2c24', '#b06048', '#2c0e0a', '#ffb020'), niche: niche(['bottles', 'crest'], { a: '#ffb020' }), plinth: '#a86a50', rail: rail('baluster', '#e8c8b8', { cap: 'lamp', a: '#ffb020' }), rim: rim('low', '#e8c8b8', { h: 12 }), lamp: '255,196,130', corner: 'pot' },
  'castle:milking': { pier: pier('iron', '#7a6474', '#c4a8b8', '#33242e', '#ff9cd0', { every: 2 }), niche: niche(['tank', 'vent'], { step: 2 }), plinth: '#6e5a68', rail: rail('pipe', '#c0a8b6', { cap: 'flat', a: '#ff9cd0', neon: '255,140,200' }), rim: rim('low', '#c0a8b6', { h: 13 }), corner: 'none' },

  // ================ 東洋の町 ================
  'city:onsen': { pier: pier('timber', '#5a3e28', '#8f6a48', '#24160c', '#3a2a1c'), niche: niche(['lattice', 'lanternHole'], { step: 2, glow: '255,190,120' }), plinth: '#6e665c', rail: rail('bamboo', '#b89a58', { cap: 'flat', p: '#6e4e30' }), rim: rim('low', '#b89a58', { h: 13 }), lamp: '255,190,120', corner: 'lantern' },
  'city:inn': { pier: pier('timber', '#6a4a30', '#a47a50', '#2c1a0e', '#c79a4a'), niche: niche(['shoji', 'lanternHole'], { step: 2, glow: '255,214,160' }), plinth: '#4a3220', rail: rail('giboshi', '#8a5a38', { a: '#c79a4a' }), rim: rim('low', '#8a5a38', { h: 13 }), lamp: '255,206,140', corner: 'lantern' },
  'city:apothecary': { pier: pier('timber', '#5e4430', '#94704e', '#281a10', '#7fb070'), niche: niche(['drawers', 'lattice'], { step: 2, a: '#7fb070' }), plinth: '#4c3828', rail: rail('post', '#94704e', { cap: 'flat', p: '#5e4430' }), rim: rim('low', '#94704e', { h: 13 }), lamp: '255,200,130', corner: 'lantern' },
  'city:sakura': { niche: niche(['lanternHole', 'roots'], { step: 3, glow: '255,180,200' }), rail: rail('giboshi', '#c4403a', { a: '#e9bd57' }), rim: rim('tufts', '#6a9a50', { a: '#ffc0dc', bloom: true }), lamp: '255,180,200', corner: 'lantern' },
  'city:lakeside': { pier: pier('timber', '#8a6a4a', '#c09a6e', '#3e2a18', '#e6d4a8'), niche: niche(['buoy', 'boards'], { step: 2, a: '#ff8fa8' }), plinth: '#7a6048', rail: rail('rope', '#8a6a4a', { cap: 'flat', a: '#e6d4a8' }), rim: rim('low', '#8a6a4a', { h: 13 }), lamp: '255,206,150', corner: 'none' },
  'city:bamboo': { niche: niche('roots', { step: 3 }), rail: rail('bamboo', '#a8b860', { cap: 'flat', p: '#5e7a34' }), rim: rim('tufts', '#5e8a48', { a: '#a8d88c' }), lamp: '255,206,150', corner: 'lantern' },   // 2026-12-31
  'city:festival': { rail: rail('giboshi', '#c4403a', { a: '#e9bd57' }), rim: rim('tufts', '#4e6e4a', { a: '#8ab07a' }), lamp: '255,180,110', corner: 'lantern' },
  'city:pavilion': { pier: pier('lacquer', '#c93a34', '#f2766a', '#5f1014', '#e9bd57'), niche: niche('lanternHole'), rail: rail('giboshi', '#c4403a', { a: '#e9bd57' }), rim: rim('low', '#c4403a', { h: 13 }), lamp: '255,190,130', corner: 'lantern' },

  // ================ サキュバス学園 ================
  'city:classWing': { pier: pier('concrete', '#cfc4b4', '#f6efe4', '#8a7e6e', '#ff9cc8'), niche: niche(['lockers', 'notice'], { step: 2 }), plinth: '#a89a88', rail: rail('pipe', '#b8c0cc', { cap: 'flat', a: '#ff9cc8' }), rim: rim('low', '#b8c0cc', { h: 13 }), corner: 'none' },
  'city:clinicLab': { pier: pier('tile', '#e4eaf0', '#ffffff', '#94a4b4', '#ff9cc8'), niche: niche(['cabinet', 'vent'], { step: 2, a: '#ff8fb8' }), plinth: '#c4d0da', rail: rail('pipe', '#c0ccd8', { cap: 'flat', a: '#ff9cc8' }), rim: rim('low', '#c0ccd8', { h: 13 }), corner: 'none' },
  'city:gymField': { pier: pier('timber', '#b88450', '#e6b47a', '#5e3c1c', '#ff7ab0', { every: 2 }), niche: niche(['mats', 'balls'], { step: 2 }), plinth: '#8a6038', rail: rail('pipe', '#e8ecf2', { cap: 'flat', a: '#ff7ab0' }), rim: rim('low', '#e8ecf2', { h: 13 }), corner: 'none' },
  'city:poolBeach': { pier: pier('tile', '#9fd8e0', '#e8fbff', '#4a94a4', '#ffffff'), niche: niche(['buoy', 'towels'], { step: 2, a: '#ff7a9a' }), plinth: '#e6f2f4', rail: rail('pipe', '#f0f6fa', { cap: 'flat', a: '#5ac0d8' }), rim: rim('low', '#f0f6fa', { h: 13 }), corner: 'none' },
  'city:canteen': { pier: pier('timber', '#c08a54', '#ecc08a', '#63401e', '#ff9cb0'), niche: niche(['bottles', 'menu'], { step: 2 }), plinth: '#8e6238', rail: rail('post', '#e0b076', { cap: 'ball', p: '#c08a54' }), rim: rim('low', '#e0b076', { h: 13 }), lamp: '255,206,150', corner: 'pot' },
  'city:bookMusic': { pier: pier('timber', '#5a3426', '#94604a', '#26130c', '#d8b060', { every: 2 }), niche: niche(['books', 'lyre'], { step: 2, a: '#e0ba66' }), plinth: '#45271c', rail: rail('post', '#8a5638', { cap: 'lamp', p: '#5a3426', a: GOLD }), rim: rim('low', '#8a5638', { h: 13 }), lamp: '255,206,140', corner: 'ball' },
  'city:dormShrine': { niche: niche(['lanternHole', 'vine'], { step: 3, glow: '255,190,130' }), rail: rail('giboshi', '#c4403a', { a: '#e9bd57' }), rim: rim('tufts', '#5f9648', { a: '#ffc0dc', bloom: true }), lamp: '255,190,130', corner: 'lantern' },
  'city:councilRoom': { pier: pier('timber', '#5a3024', '#94584a', '#26100c', '#e2b456', { every: 2 }), niche: niche('crest'), plinth: '#7a4a38', rail: rail('velvet', '#e2b456', { a: '#a81e3c' }), rim: rim('low', '#8a5638', { h: 12 }), corner: 'heart' },

};

/** そのマップの仕上げ（id：ui/relief/styles.js の作りの名前。無ければ null） */
export const reliefDressOf = (id) => RELIEF_DRESS[id] ?? null;

/**
 * 骨組みの台（櫓・物見・見張り台・足場。dungeon/relief/structures.js の yagura）の作り：地形ごと
 *   kind … log 丸太・timber 角材・iron 鉄骨・steel 白い鉄の管／c 骨・d 筋かい・deck 床板・roof 屋根（cone 茅葺き・tile 瓦・canvas 日よけの布・none）
 *   roofC 屋根の色・roofA 屋根の差し色／hang 吊るすもの（bell 半鐘・lamp 灯・flag 旗・heart ハートの看板）／under 台の下の荷物（crate 木箱・barrel 樽・hay わら・buoy 浮き輪・none）
 */
export const FRAME_STYLES = {
  prison: { kind: 'iron', c: '#4c4660', d: '#6b6482', deck: '#3e394e', roof: 'none', hang: 'lamp', glow: '255,110,170', under: 'crate' },
  stone: { kind: 'timber', c: '#6a4c34', d: '#7e5c40', deck: '#8a684a', roof: 'none', hang: 'lamp', glow: '255,150,205', under: 'barrel' },
  library: { kind: 'timber', c: '#6c4428', d: '#8a5c38', deck: '#9a6c42', roof: 'none', hang: 'lamp', glow: '255,206,140', under: 'crate' },
  aqueduct: { kind: 'timber', c: '#5c5650', d: '#746c62', deck: '#837a6e', roof: 'none', hang: 'lamp', glow: '255,206,160', under: 'barrel' },
  fungus: { kind: 'log', c: '#5c4a3e', d: '#78604e', deck: '#88705a', roof: 'none', hang: 'lamp', glow: '140,240,214', under: 'crate' },
  windmill: { kind: 'log', c: '#7a5a3a', d: '#94704a', deck: '#a88458', roof: 'cone', roofC: '#c8a860', roofA: '#c2583e', hang: 'flag', under: 'hay' },
  ruins: { kind: 'log', c: '#6a5c44', d: '#84745a', deck: '#988668', roof: 'cone', roofC: '#8a9a5a', roofA: '#6c7a44', hang: 'flag', under: 'crate' },
  meadow: { kind: 'log', c: '#7a5a3a', d: '#94704a', deck: '#a88458', roof: 'cone', roofC: '#c8a860', roofA: '#8a6c34', hang: 'flag', under: 'hay' },
  forest: { kind: 'log', c: '#5e4630', d: '#785a3c', deck: '#8c6c48', roof: 'cone', roofC: '#6f8a4a', roofA: '#ff9cc0', hang: 'lamp', glow: '255,180,220', under: 'barrel' },
  riverside: { kind: 'log', c: '#756553', d: '#8d7b66', deck: '#a08c72', roof: 'canvas', roofC: '#f0e4d2', roofA: '#7ab0d8', hang: 'lamp', glow: '255,206,150', under: 'barrel' },
  plaza: { kind: 'iron', c: '#4b4168', d: '#6a5e8c', deck: '#54486e', roof: 'canvas', roofC: '#e88ac0', roofA: '#ffe6f2', hang: 'heart', glow: '255,110,200', under: 'crate' },
  rain: { kind: 'iron', c: '#4e5166', d: '#6c7088', deck: '#4a4c5e', roof: 'canvas', roofC: '#4a6a9a', roofA: '#8ac4ff', hang: 'lamp', glow: '140,200,255', under: 'crate' },
  rooftop: { kind: 'iron', c: '#4a5070', d: '#6e769a', deck: '#565e80', roof: 'none', hang: 'heart', glow: '180,138,255', under: 'crate' },   // 屋上のネオン（2026-12-31）
  slum: { kind: 'iron', c: '#6d5347', d: '#8a6a58', deck: '#7a5c44', roof: 'canvas', roofC: '#8a7a62', roofA: '#5c4a3a', hang: 'lamp', glow: '255,190,120', under: 'crate' },
  tavern: { kind: 'timber', c: '#74482a', d: '#8c5c38', deck: '#a06e40', roof: 'none', hang: 'lamp', glow: '255,196,120', under: 'barrel' },
  onsen: { kind: 'timber', c: '#4a3222', d: '#6a4a32', deck: '#8a6644', roof: 'tile', roofC: '#4a4658', roofA: '#8a8498', hang: 'bell', under: 'barrel' },
  inn: { kind: 'timber', c: '#5a3e28', d: '#7a5638', deck: '#96704a', roof: 'tile', roofC: '#4e4452', roofA: '#8a7e90', hang: 'lamp', glow: '255,206,140', under: 'crate' },
  apothecary: { kind: 'timber', c: '#4e3826', d: '#6c5038', deck: '#8a6a48', roof: 'tile', roofC: '#46444e', roofA: '#807c8c', hang: 'bell', under: 'crate' },
  sakura: { kind: 'timber', c: '#b83a34', d: '#8a2824', deck: '#c03048', roof: 'canvas', roofC: '#d83a4c', roofA: '#fff2ea', hang: 'lamp', glow: '255,190,160', under: 'none' },
  lakeside: { kind: 'log', c: '#8a6a4a', d: '#a4825c', deck: '#b89468', roof: 'canvas', roofC: '#f4e8d8', roofA: '#ff8fa8', hang: 'lamp', glow: '255,206,150', under: 'buoy' },
  bamboo: { kind: 'log', c: '#6e8a44', d: '#8aa858', deck: '#a4b070', roof: 'none', hang: 'bell', under: 'none' },   // 竹のやぐら（2026-12-31）
  classWing: { kind: 'steel', c: '#c8d0da', d: '#98a4b2', deck: '#b8a890', roof: 'none', hang: 'none', under: 'crate' },
  gymField: { kind: 'steel', c: '#f0f2f6', d: '#ff8fb4', deck: '#d8b078', roof: 'canvas', roofC: '#ffffff', roofA: '#ff7ab0', hang: 'flag', under: 'none' },
  poolBeach: { kind: 'steel', c: '#fafcff', d: '#ff8f9a', deck: '#e8d0a8', roof: 'canvas', roofC: '#ffffff', roofA: '#ff6f8a', hang: 'flag', under: 'buoy' },
  dormShrine: { kind: 'timber', c: '#6a4a30', d: '#84603e', deck: '#a07a50', roof: 'tile', roofC: '#50485a', roofA: '#8c8298', hang: 'bell', under: 'none' },
  gate: { kind: 'timber', c: '#5a4658', d: '#74607a', deck: '#7e6a80', roof: 'none', hang: 'lamp', glow: '255,150,210', under: 'barrel' }
};
export const frameStyleOf = (terrain) => FRAME_STYLES[terrain] ?? FRAME_STYLES.stone;
