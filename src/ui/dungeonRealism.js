// File: src/ui/dungeonRealism.js
// ステージ 1（地下迷宮）のマップの作りこみ（2026-12-17）：1 マップずつ。まずは「石の回廊」（terrain: stone）
//   ・段の面の石積み（reliefFaceArt）：高台の手前・横の面を、のっぺりした一色ではなく、色むらと面取りのある切り石に
//   ・水たまり：床のぬれ（床の絵に）と、水面の映りこみ（画面に。キャラ・壁・燭台が上下逆に映る。遠い側ほど よく映す）。
//     歩くと波紋、ときどき天井からの しずくの波紋
//   ・光の差しこみ：天井の割れ目から、斜めの光の柱（体積のある光・中の筋・舞うほこり）と、床の光だまり
//   ・古い鏡：部屋の奥の壁に、金の額の鏡。前に立つキャラが左右逆に映る（鏡の奥ほど小さく）。ガラスのくもり・照りが流れる
//   映りこみは、平らな鏡の決まりどおり：床の水面なら「高さ h の点 → 高さ −h の点」、壁の鏡なら「鏡の面で前後を折り返した点」を、同じカメラで写す
import { artCache } from './drawKit.js';
import { DECO } from '../dungeon/tiles.js';
import { EAST_LOOKS } from './realism/eastLooks.js';
import { ACADEMY_LOOKS } from './realism/academyLooks.js';
import { LAGOON_LOOKS } from './realism/lagoonLooks.js';

export const art = artCache();

/**
 * マップごとの作りこみ（無ければ null）。puddle・shaft・mirror：部屋ごとに出る割合／underPuddle：地下の通路のマスに水たまりが出る割合
 *   face：段の面の絵（stone 切り石／brick 牢の荒い石積み／tile 浴場の釉薬のタイル／books 本棚）。stone・mortar：その色
 *   water・sheen：水たまりの色と照り／waterCap・caustic：地下の水面の色と、水底のゆらめき／canalWall：水路のふちの石
 *   beam：光の色／shaftBars：高窓の鉄格子から差す（床の光に格子の影）／mist：湯気の中の光（ほこりのかわりに、ゆっくり上る湯気）／dust：舞うほこりの数
 *   shaftPer：大きな部屋は、この広さごとに光の柱を 1 本ふやす（4 本まで）／okDeco：水たまり・光を置いてよい床の飾り
 *   bridge：地下の橋の形（ui/span3d.js）／hot：地下の湯から湯気が立つ
 */
const LOOKS = {
  // 2026-12-18：石の回廊の地上は乾いた石の回廊（水たまりは出さない）。水は地下（地下水路・地下貯水槽）だけ
  stone: { puddle: 0, underPuddle: 0.2, shaft: 0.62, mirror: 0.3, face: 'stone', stone: ['#56476e', '#4c3e64', '#5e4e78', '#463a5c'], mortar: '#2a2038', water: '20,10,40', sheen: '190,160,235', beam: '255,224,244', bridge: 'stone' },
  // 牢獄の区画：天井から水がしたたる、じめじめした牢。光は高窓の鉄格子から、青白く。鏡は無い
  prison: { puddle: 0.5, underPuddle: 0.25, shaft: 0.55, mirror: 0, face: 'brick', stone: ['#4a4458', '#423c50', '#544c62', '#3c3648'], mortar: '#1a1622', water: '14,12,24', sheen: '176,168,214', beam: '222,218,255', shaftBars: true,
    waterCap: ['#26303c', '#28283a', '#1a1828'], caustic: '150,196,176', canalWall: '#3a3446', canalNorth: '#4a4458', bridge: 'iron' },
  // 霧の浴場：床はどこもぬれている（湯気の床の上にも）。湯気に差す、やわらかい光。脱衣所の姿見
  bath: { puddle: 0.95, underPuddle: 0.35, shaft: 0.5, mirror: 0.5, face: 'tile', stone: ['#ecd2de', '#f4dce6', '#e2c4d4', '#efd6e2'], mortar: '#b8949e', water: '70,24,60', sheen: '255,206,234', beam: '255,236,246', mist: true, hot: true,
    okDeco: [DECO.STEAM], waterCap: ['#3c2a5e', '#4a2c64', '#2c1e48'], caustic: '255,168,222', canalWall: '#b48aa2', canalNorth: '#caa2b8', bridge: 'lacquer' },
  // 崩れた書庫：紙が傷むので水は無い。高窓から、金色のほこりの舞う光
  library: { puddle: 0, underPuddle: 0, shaft: 0.85, mirror: 0, face: 'books', stone: ['#6e4a2e', '#5e3e26', '#7a5434', '#523620'], mortar: '#24160c', water: '20,10,30', sheen: '230,200,170', beam: '255,224,170', dust: 44,
    okDeco: [DECO.BOOKS], bridge: 'wood' },
  // 地下水路（2026-12-31）：天井の割れ目からの光が、水と橋に何本も。床は、水ぎわだけぬれている
  aqueduct: { puddle: 0.45, underPuddle: 0.35, shaft: 0.35, mirror: 0, face: 'stone', stone: ['#56707a', '#4c646e', '#607c86', '#465c66'], mortar: '#1a272f', water: '8,34,44', sheen: '176,232,236', beam: '232,248,238', dust: 18,
    waterCap: ['#17424c', '#1c4e58', '#123640'], caustic: '150,236,226', canalWall: '#4a626c', canalNorth: '#5e7882', bridge: 'stone' },
  // 光るきのこの洞（2026-12-31）：日の光は差さない。きのこの灯りだけ。床のくぼみに、水がたまる
  fungus: { puddle: 0.4, underPuddle: 0.3, shaft: 0.12, mirror: 0, face: 'stone', stone: ['#625648', '#564c42', '#6e6252', '#4c4238'], mortar: '#201a16', water: '8,26,38', sheen: '140,240,214', beam: '190,250,232', dust: 20,
    waterCap: ['#0f3a46', '#144450', '#0c2e3a'], caustic: '130,250,220', canalWall: '#4c4252', canalNorth: '#5c5062', bridge: 'wood' },
  // 吹き抜けの大広間（最後の階）：高い天窓から、何本もの光の柱。大きな姿見
  boss: { puddle: 0, underPuddle: 0, shaft: 1, shaftPer: 40, mirror: 0.6, face: 'stone', stone: ['#5c4c7a', '#524470', '#665684', '#4a3e66'], mortar: '#2a2038', water: '20,10,40', sheen: '200,170,240', beam: '255,218,238', dust: 30, bridge: 'stone' }
};
/**
 * ステージ 2（甘い香りの草原。2026-12-18）：外なので、鏡は無い。outdoor：水たまりには夜空と木の影が映る（壁・燭台のかわりに）
 *   shaftTop：光の口の高さ（壁の高さに掛ける。森の梢のすき間から差す月の光）／reflWall：地下の水に映る、土の壁の色
 *   水たまりは、合う所だけ：川辺＝ぬかるみ／森＝小道のぬかるみ／草原・お花畑は乾いた地面（地下の水だけ）
 */
const MEADOW_LOOKS = {
  meadow: { outdoor: true, mud: '58,40,22', puddle: 0, underPuddle: 0.12, shaft: 0, mirror: 0, water: '16,20,34', sheen: '186,196,236', beam: '214,222,255', reflWall: '66,50,40',
    okDeco: [DECO.PATH], waterCap: ['#1a2a38', '#1e2e42', '#14202c'], caustic: '150,214,230', canalWall: '#4a3a2c', canalNorth: '#5a4634', bridge: 'wood' },
  // 森：小道のぬかるみ。梢のすき間から、青白い月の光の柱（木漏れ月）と、舞う蛍のような光の粒
  forest: { outdoor: true, mud: '48,32,18', puddle: 0.4, underPuddle: 0.2, shaft: 0.55, shaftTop: 1.9, mirror: 0, water: '12,18,24', sheen: '170,190,226', beam: '206,220,255', dust: 26, reflWall: '56,42,32',
    okDeco: [DECO.PATH], waterCap: ['#16282a', '#1a2e30', '#102022'], caustic: '140,220,200', canalWall: '#3e3024', canalNorth: '#4c3a2c', bridge: 'wood' },
  // 川辺：土手のぬかるみ（多め）。地下の川は、青い水
  riverside: { outdoor: true, mud: '62,48,30', puddle: 0.75, underPuddle: 0.3, shaft: 0, mirror: 0, water: '14,22,38', sheen: '190,206,246', beam: '214,226,255', reflWall: '60,56,60',
    okDeco: [DECO.PATH], waterCap: ['#1a3046', '#1e3650', '#142638'], caustic: '150,210,250', canalWall: '#46424c', canalNorth: '#56525e', bridge: 'wood' },
  // お花畑：乾いた花の地面（水たまりは出さない）。球根の地下室も乾いている
  flowerField: { outdoor: true, puddle: 0, underPuddle: 0, shaft: 0, mirror: 0, water: '20,14,30', sheen: '230,200,236', beam: '255,226,246', reflWall: '70,50,40', okDeco: [DECO.PATH], bridge: 'wood' }
};
/**
 * ステージ 3（淫魔の繁華街。2026-12-18）：city：外の水たまりには、夜の街（建物の影・窓とネオンの色）が映る
 *   puddleDeco：その床の飾りのマス（雨の裏通りの「踏むと音が鳴る水たまり」）を、そのまま映る水たまりに（部屋ごとの水たまりは出さない）
 *   水たまりは合う所だけ：雨の裏通り＝水たまりのマス／広場＝噴水のまわりの、雨上がりの水たまり（少し）／スラム＝路地のぬかるみ／
 *   酒場＝こぼれたお酒（琥珀色）／クラブ・カジノは乾いた床（壁の鏡）
 */
const DISTRICT_LOOKS = {
  plaza: { lamp: '255,200,150', outdoor: true, city: true, puddle: 0.3, underPuddle: 0.2, shaft: 0, mirror: 0, water: '18,10,34', sheen: '255,176,228', beam: '220,214,255', reflWall: '64,52,80',
    okDeco: [DECO.PAVE, DECO.ROAD], waterCap: ['#1c2440', '#22284a', '#141a30'], caustic: '160,200,255', canalWall: '#4a4058', canalNorth: '#5a5068', bridge: 'stone' },
  rain: { lamp: '200,214,255', outdoor: true, city: true, puddle: 0, puddleDeco: DECO.PUDDLE, underPuddle: 0.4, shaft: 0, mirror: 0, water: '12,8,28', sheen: '255,160,230', beam: '214,220,255', reflWall: '50,46,70',
    okDeco: [DECO.ROAD, DECO.EAVES, DECO.PUDDLE], waterCap: ['#16203a', '#1a2442', '#10182c'], caustic: '150,190,255', canalWall: '#3c3848', canalNorth: '#4c4858', bridge: 'iron' },
  slum: { lamp: '255,180,120', outdoor: true, city: true, mud: '44,32,26', puddle: 0.5, streetPuddle: 0.022, underPuddle: 0.3, shaft: 0, mirror: 0, water: '16,12,20', sheen: '220,170,210', beam: '214,220,255', reflWall: '58,48,44',
    okDeco: [DECO.LANE], waterCap: ['#1e2228', '#24262c', '#16181e'], caustic: '160,190,170', canalWall: '#3e3632', canalNorth: '#4c443e', bridge: 'wood' },
  club: { lamp: '255,110,210', puddle: 0, underPuddle: 0, shaft: 0, mirror: 0.6, water: '20,8,30', sheen: '255,150,230', beam: '255,170,230', reflWall: '60,30,70',
    okDeco: [DECO.CLUB, DECO.DANCE], canalWall: '#3a2a48', canalNorth: '#4a3a58', bridge: 'iron' },
  tavern: { lamp: '255,190,120', puddle: 0.35, underPuddle: 0.12, shaft: 0, mirror: 0.45, water: '96,52,12', sheen: '255,214,150', beam: '255,220,170', reflWall: '72,48,30',
    okDeco: [DECO.TAVERN, DECO.PLANK], canalWall: '#4a3424', canalNorth: '#5a4030', bridge: 'wood' },
  // 屋上のネオン（2026-12-31）：雨上がりの水たまりに、夜空とネオンの色。アーケード通りは、屋根の下なので乾いている（表に入れない）
  rooftop: { lamp: '180,160,255', outdoor: true, city: true, puddle: 0.42, underPuddle: 0, shaft: 0, mirror: 0, water: '92,74,150', sheen: '255,186,236', beam: '214,220,255', reflWall: '60,56,86', okDeco: [DECO.ROOFTOP], bridge: 'iron' },
  casino: { puddle: 0, underPuddle: 0, shaft: 0, mirror: 0.5, water: '20,8,30', sheen: '255,200,150', beam: '255,220,180', okDeco: [DECO.CARPET], bridge: 'stone' }
};

/**
 * ステージ 4（夢見の屋敷。2026-12-18）：部屋の種類の階ごと（map.mansionLook。1 階の玄関 hall・主の間 throne）
 *   水たまりは合う所だけ：大浴場＝ぬれたタイル／洗濯場＝石けん水（suds：泡）／研究室＝こぼれた薬／大食堂＝こぼれたワイン／厨房＝流しの水／
 *   庭園・狐の社＝外の水たまり（夜空が映る）／温室＝水やりのあと／お仕置き部屋＝したたる水。ほかは乾いた床
 *   鏡：舞踏室（鏡の間）・大浴場の姿見・大食堂・音楽室・肖像画の回廊・玄関・主の間。高窓の壁には掛けない（map.mansionWindows）
 *   beams：光の柱ごとの色（礼拝堂のステンドグラス。stained：床に色ガラスの模様）／lamp：地下の吊り灯
 */
const MANSION_LOOKS = {
  hall: { lamp: '255,200,150', puddle: 0, underPuddle: 0.15, shaft: 0.3, mirror: 0.45, water: '20,10,40', sheen: '230,200,240', beam: '224,228,255', dust: 18, reflWall: '74,40,70', bridge: 'stone' },
  bath: { lamp: '255,190,220', puddle: 0.95, underPuddle: 0.35, shaft: 0.45, mirror: 0.5, water: '196,120,176', sheen: '255,206,234', beam: '255,236,246', mist: true, hot: true, reflWall: '120,90,120',
    okDeco: [DECO.STEAM], waterCap: ['#3c2a5e', '#4a2c64', '#2c1e48'], caustic: '255,168,222', canalWall: '#b48aa2', canalNorth: '#caa2b8', bridge: 'lacquer' },
  shrine: { lamp: '255,150,90', outdoor: true, puddle: 0.35, underPuddle: 0.15, shaft: 0, mirror: 0, water: '66,82,150', sheen: '255,190,170', beam: '255,200,170', reflWall: '80,40,40',
    okDeco: [DECO.BLOOM], waterCap: ['#1c2234', '#22283c', '#141a28'], caustic: '255,170,140', canalWall: '#5a3030', canalNorth: '#6a3a3a', bridge: 'lacquer' },
  lab: { lamp: '190,140,255', puddle: 0.35, underPuddle: 0.2, shaft: 0, mirror: 0.3, water: '150,60,214', glow: true, sheen: '200,150,255', beam: '210,180,255', reflWall: '60,40,90',
    waterCap: ['#2c1a48', '#341e54', '#20123a'], caustic: '190,140,255', canalWall: '#3a2a48', canalNorth: '#4a3a58', bridge: 'iron' },
  library: { lamp: '255,214,150', puddle: 0, underPuddle: 0, shaft: 0.85, mirror: 0, water: '20,10,30', sheen: '230,200,170', beam: '255,224,170', dust: 44, reflWall: '80,56,36',
    okDeco: [DECO.BOOKS], bridge: 'wood' },
  garden: { lamp: '255,210,160', outdoor: true, puddle: 0.45, underPuddle: 0.2, shaft: 0, mirror: 0, water: '60,78,140', sheen: '186,196,236', beam: '214,222,255', reflWall: '50,60,44',
    waterCap: ['#1a3046', '#1e3650', '#142638'], caustic: '150,210,250', canalWall: '#4a4a52', canalNorth: '#5a5a64', bridge: 'stone' },
  greenhouse: { lamp: '220,255,200', puddle: 0.5, underPuddle: 0, shaft: 0.7, mirror: 0, water: '96,150,136', sheen: '200,240,210', beam: '214,240,255', dust: 20, reflWall: '50,80,56', bridge: 'wood' },
  ballroom: { lamp: '255,214,150', puddle: 0, underPuddle: 0.1, shaft: 0.35, mirror: 0.95, water: '40,20,10', sheen: '255,214,150', beam: '224,228,255', dust: 16, reflWall: '96,74,40',
    okDeco: [DECO.DANCE], bridge: 'wood' },
  music: { puddle: 0, underPuddle: 0, shaft: 0.35, mirror: 0.35, water: '20,10,40', sheen: '216,184,255', beam: '230,214,255', dust: 14, reflWall: '62,42,74', bridge: 'stone' },
  chapel: { lamp: '255,220,160', puddle: 0, underPuddle: 0.1, shaft: 0.9, shaftPer: 110, mirror: 0, water: '20,14,30', sheen: '255,230,170', beam: '255,226,170', dust: 30, reflWall: '76,72,94',
    beams: ['255,120,170', '150,170,255', '255,214,120', '190,130,255', '140,230,200'], stained: true, okDeco: [DECO.GLASS], bridge: 'stone' },
  punish: { lamp: '255,110,190', puddle: 0.3, underPuddle: 0.25, shaft: 0.5, mirror: 0, water: '120,50,90', sheen: '255,130,200', beam: '222,218,255', shaftBars: true, reflWall: '60,30,44',
    waterCap: ['#26202c', '#2a2234', '#1a1622'], caustic: '230,150,200', canalWall: '#3a2a34', canalNorth: '#4a3644', bridge: 'iron' },
  kitchen: { lamp: '255,210,160', puddle: 0.3, underPuddle: 0.15, shaft: 0, mirror: 0, water: '120,140,170', sheen: '230,240,255', beam: '255,236,210', reflWall: '110,100,90',
    waterCap: ['#1a2a38', '#1e3040', '#14202c'], caustic: '170,214,240', canalWall: '#4a4440', canalNorth: '#5a544e', bridge: 'wood' },
  laundry: { lamp: '220,236,255', puddle: 0.85, underPuddle: 0.3, shaft: 0.4, mirror: 0, water: '130,160,200', sheen: '226,240,255', beam: '236,244,255', mist: true, suds: true, reflWall: '96,108,120',
    waterCap: ['#2a3a50', '#30425a', '#1e2c3e'], caustic: '200,230,255', canalWall: '#56606a', canalNorth: '#68727c', bridge: 'iron' },
  portrait: { lamp: '255,214,150', puddle: 0, underPuddle: 0, shaft: 0.6, mirror: 0.3, water: '20,10,40', sheen: '230,200,170', beam: '214,222,255', dust: 22, reflWall: '74,32,48', bridge: 'stone' },
  clock: { lamp: '255,220,170', puddle: 0, underPuddle: 0, shaft: 0.6, mirror: 0, water: '20,10,40', sheen: '230,210,170', beam: '255,236,200', dust: 30, reflWall: '58,52,64', okDeco: [DECO.PENDULUM], bridge: 'iron' },
  dining: { lamp: '255,200,150', puddle: 0.2, underPuddle: 0.1, shaft: 0, mirror: 0.5, water: '150,30,60', sheen: '255,170,190', beam: '255,226,200', reflWall: '74,58,74', bridge: 'wood' },
  throne: { puddle: 0, underPuddle: 0, shaft: 1, shaftPer: 40, mirror: 0.6, water: '20,10,40', sheen: '255,190,230', beam: '255,218,238', dust: 30, reflWall: '90,40,80', bridge: 'stone' }
};
/**
 * ステージ 5（淫魔城。2026-12-18）：マップごと（map.castleLook ＝ data/brothelFloors.js の id）。鏡は、城の魔鏡（DECO.MIRROR）が映す（reflectMirrorUnits）ので、足さない
 *   水たまりは合う所だけ：城門前＝雨上がりの庭（夜空が映る）／使用人の区画＝洗い場の水／大広間＝こぼれた葡萄酒／搾精場＝こぼれた経験値の雫（桃色に光る）
 *   光：学び舎＝高窓の月の光／大広間＝高窓の光／楽士の桟敷＝舞台の色の光（beams）／搾精場＝格子窓の光／見下ろしの桟敷＝お香の靄の光／魔鏡の吹き抜け・主の間＝何本もの光
 */
const CASTLE_LOOKS = {
  gate: { outdoor: true, puddle: 0.45, underPuddle: 0.2, shaft: 0, mirror: 0, water: '60,72,130', sheen: '255,190,230', beam: '214,222,255', reflWall: '50,40,60',
    waterCap: ['#1a2440', '#1e2a4a', '#141a30'], caustic: '160,200,255', canalWall: '#4a4458', canalNorth: '#5a5468', bridge: 'stone' },
  servants: { puddle: 0.3, underPuddle: 0.25, shaft: 0.3, mirror: 0, water: '130,160,200', sheen: '226,240,255', beam: '236,226,255', mist: true, reflWall: '70,50,70',
    waterCap: ['#2a3a50', '#30425a', '#1e2c3e'], caustic: '200,230,255', canalWall: '#4a3e4a', canalNorth: '#5a4c5a', bridge: 'iron' },
  academy: { puddle: 0, underPuddle: 0, shaft: 0.55, mirror: 0, water: '20,10,40', sheen: '216,200,255', beam: '214,222,255', dust: 30, reflWall: '60,48,80', bridge: 'stone' },
  greatHall: { puddle: 0.3, underPuddle: 0, shaft: 0.45, mirror: 0, water: '150,30,60', sheen: '255,170,190', beam: '255,226,200', dust: 20, reflWall: '80,40,50', bridge: 'stone' },
  gallery: { puddle: 0, underPuddle: 0, shaft: 0.6, mirror: 0, water: '20,10,40', sheen: '255,230,170', beam: '255,226,170', beams: ['255,214,120', '255,150,210', '214,180,255'], dust: 26, reflWall: '80,70,50', bridge: 'stone' },
  milkery: { puddle: 0.55, underPuddle: 0, shaft: 0.45, mirror: 0, water: '210,90,160', sheen: '255,180,225', beam: '255,190,230', shaftBars: true, glow: true, reflWall: '74,50,66', bridge: 'iron' },
  overlook: { puddle: 0, underPuddle: 0, shaft: 0.5, mirror: 0, water: '40,14,40', sheen: '255,170,220', beam: '255,170,220', mist: true, reflWall: '80,40,70', bridge: 'stone' },
  corridor: { puddle: 0, underPuddle: 0, shaft: 0.2, mirror: 0, water: '40,10,30', sheen: '255,160,210', beam: '255,190,220', dust: 14, reflWall: '90,30,60', bridge: 'stone' },
  mirrorHall: { puddle: 0, underPuddle: 0, shaft: 0.6, mirror: 0, water: '20,10,40', sheen: '220,200,255', beam: '226,214,255', beams: ['226,214,255', '255,190,230'], dust: 24, reflWall: '60,56,90', bridge: 'stone' },
  throne: { puddle: 0, underPuddle: 0, shaft: 1, shaftPer: 40, mirror: 0, water: '30,8,30', sheen: '255,170,220', beam: '255,190,230', dust: 30, reflWall: '90,30,70', bridge: 'stone' }
};
/** 屋敷の階の、橋の形（ui/span3d.js。2026-12-18）：書庫は木・時計塔は鉄・狐の社は朱塗り。ほかは大理石 */
export const MANSION_SPAN = { library: 'wood', clock: 'iron', shrine: 'lacquer', bath: 'lacquer', garden: 'stone', greenhouse: 'wood' };
const TOWN_LOOKS = { east: EAST_LOOKS, academy: ACADEMY_LOOKS, lagoon: LAGOON_LOOKS };
export function realismOf(map) {
  if (!map || map.look) return null;
  if (map.stageId === 'meadow') return MEADOW_LOOKS[map.terrain] ?? null;   // ボスの庭（boss）は、これまでどおり
  if (map.stageId === 'district') return DISTRICT_LOOKS[map.terrain] ?? null;
  if (map.mansionLook) return MANSION_LOOKS[map.mansionLook] ?? null;   // 2026-12-18：ステージ 4
  if (map.castleLook) return CASTLE_LOOKS[map.castleLook] ?? null;   // 2026-12-18：ステージ 5
  const town = TOWN_LOOKS[map.stageId];   // 2026-12-31：東洋の町・学園・水の都
  if (town) return town[map.terrain] ?? null;
  if (map.stageId !== 'dungeon') return null;
  return LOOKS[map.terrain] ?? null;
}

