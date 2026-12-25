// File: src/ui/dungeonRealism.js
// ステージ 1（地下迷宮）のマップの作りこみ（2026-12-17）：1 マップずつ。まずは「石の回廊」（terrain: stone）
//   ・段の面の石積み（reliefFaceArt）：高台の手前・横の面を、のっぺりした一色ではなく、色むらと面取りのある切り石に
//   ・水たまり：床のぬれ（床の絵に）と、水面の映りこみ（画面に。キャラ・壁・燭台が上下逆に映る。遠い側ほど よく映す）。
//     歩くと波紋、ときどき天井からの しずくの波紋
//   ・光の差しこみ：天井の割れ目から、斜めの光の柱（体積のある光・中の筋・舞うほこり）と、床の光だまり
//   ・古い鏡：部屋の奥の壁に、金の額の鏡。前に立つキャラが左右逆に映る（鏡の奥ほど小さく）。ガラスのくもり・照りが流れる
//   映りこみは、平らな鏡の決まりどおり：床の水面なら「高さ h の点 → 高さ −h の点」、壁の鏡なら「鏡の面で前後を折り返した点」を、同じカメラで写す
import { TILE, DECO } from '../dungeon/generate.js';
import { stairAt } from '../dungeon/levels.js';
import { tileHash } from './mapRealism.js';
import { spanAt } from './span3d.js';
import { chasmAt } from './stage1Craft.js';
import { torchAt, solidAt } from './dungeon3d.js';
import { cryptPropAt, roomDeco } from './crypt3d.js';
import { gpuCache } from './gpuReset.js';   // 2026-12-18：GPU が戻ったら、覚えた絵を捨てる
import { canMake } from '../core/util.js';
import { glFx, glPlates, glQuad, glSceneFlush } from './glScene.js';
import { heartPath } from './voidScenery.js';

const cache = gpuCache(new Map());
function art(key, w, h, paint) {
  let c = cache.get(key);
  if (c) return c;
  c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  paint(c.getContext('2d'));
  cache.set(key, c);
  return c;
}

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
  bath: { lamp: '255,190,220', puddle: 0.95, underPuddle: 0.35, shaft: 0.45, mirror: 0.5, water: '70,24,60', sheen: '255,206,234', beam: '255,236,246', mist: true, hot: true, reflWall: '120,90,120',
    okDeco: [DECO.STEAM], waterCap: ['#3c2a5e', '#4a2c64', '#2c1e48'], caustic: '255,168,222', canalWall: '#b48aa2', canalNorth: '#caa2b8', bridge: 'lacquer' },
  shrine: { lamp: '255,150,90', outdoor: true, puddle: 0.35, underPuddle: 0.15, shaft: 0, mirror: 0, water: '16,18,30', sheen: '255,190,170', beam: '255,200,170', reflWall: '80,40,40',
    okDeco: [DECO.BLOOM], waterCap: ['#1c2234', '#22283c', '#141a28'], caustic: '255,170,140', canalWall: '#5a3030', canalNorth: '#6a3a3a', bridge: 'lacquer' },
  lab: { lamp: '190,140,255', puddle: 0.35, underPuddle: 0.2, shaft: 0, mirror: 0.3, water: '46,16,70', sheen: '200,150,255', beam: '210,180,255', reflWall: '60,40,90',
    waterCap: ['#2c1a48', '#341e54', '#20123a'], caustic: '190,140,255', canalWall: '#3a2a48', canalNorth: '#4a3a58', bridge: 'iron' },
  library: { lamp: '255,214,150', puddle: 0, underPuddle: 0, shaft: 0.85, mirror: 0, water: '20,10,30', sheen: '230,200,170', beam: '255,224,170', dust: 44, reflWall: '80,56,36',
    okDeco: [DECO.BOOKS], bridge: 'wood' },
  garden: { lamp: '255,210,160', outdoor: true, puddle: 0.45, underPuddle: 0.2, shaft: 0, mirror: 0, water: '16,20,34', sheen: '186,196,236', beam: '214,222,255', reflWall: '50,60,44',
    waterCap: ['#1a3046', '#1e3650', '#142638'], caustic: '150,210,250', canalWall: '#4a4a52', canalNorth: '#5a5a64', bridge: 'stone' },
  greenhouse: { lamp: '220,255,200', puddle: 0.5, underPuddle: 0, shaft: 0.7, mirror: 0, water: '14,30,24', sheen: '200,240,210', beam: '214,240,255', dust: 20, reflWall: '50,80,56', bridge: 'wood' },
  ballroom: { lamp: '255,214,150', puddle: 0, underPuddle: 0.1, shaft: 0.35, mirror: 0.95, water: '40,20,10', sheen: '255,214,150', beam: '224,228,255', dust: 16, reflWall: '96,74,40',
    okDeco: [DECO.DANCE], bridge: 'wood' },
  music: { puddle: 0, underPuddle: 0, shaft: 0.35, mirror: 0.35, water: '20,10,40', sheen: '216,184,255', beam: '230,214,255', dust: 14, reflWall: '62,42,74', bridge: 'stone' },
  chapel: { lamp: '255,220,160', puddle: 0, underPuddle: 0.1, shaft: 0.9, shaftPer: 110, mirror: 0, water: '20,14,30', sheen: '255,230,170', beam: '255,226,170', dust: 30, reflWall: '76,72,94',
    beams: ['255,120,170', '150,170,255', '255,214,120', '190,130,255', '140,230,200'], stained: true, okDeco: [DECO.GLASS], bridge: 'stone' },
  punish: { lamp: '255,110,190', puddle: 0.3, underPuddle: 0.25, shaft: 0.5, mirror: 0, water: '30,8,20', sheen: '255,130,200', beam: '222,218,255', shaftBars: true, reflWall: '60,30,44',
    waterCap: ['#26202c', '#2a2234', '#1a1622'], caustic: '230,150,200', canalWall: '#3a2a34', canalNorth: '#4a3644', bridge: 'iron' },
  kitchen: { lamp: '255,210,160', puddle: 0.3, underPuddle: 0.15, shaft: 0, mirror: 0, water: '40,46,60', sheen: '230,240,255', beam: '255,236,210', reflWall: '110,100,90',
    waterCap: ['#1a2a38', '#1e3040', '#14202c'], caustic: '170,214,240', canalWall: '#4a4440', canalNorth: '#5a544e', bridge: 'wood' },
  laundry: { lamp: '220,236,255', puddle: 0.85, underPuddle: 0.3, shaft: 0.4, mirror: 0, water: '40,56,84', sheen: '226,240,255', beam: '236,244,255', mist: true, suds: true, reflWall: '96,108,120',
    waterCap: ['#2a3a50', '#30425a', '#1e2c3e'], caustic: '200,230,255', canalWall: '#56606a', canalNorth: '#68727c', bridge: 'iron' },
  portrait: { lamp: '255,214,150', puddle: 0, underPuddle: 0, shaft: 0.6, mirror: 0.3, water: '20,10,40', sheen: '230,200,170', beam: '214,222,255', dust: 22, reflWall: '74,32,48', bridge: 'stone' },
  clock: { lamp: '255,220,170', puddle: 0, underPuddle: 0, shaft: 0.6, mirror: 0, water: '20,10,40', sheen: '230,210,170', beam: '255,236,200', dust: 30, reflWall: '58,52,64', okDeco: [DECO.PENDULUM], bridge: 'iron' },
  dining: { lamp: '255,200,150', puddle: 0.2, underPuddle: 0.1, shaft: 0, mirror: 0.5, water: '70,8,24', sheen: '255,170,190', beam: '255,226,200', reflWall: '74,58,74', bridge: 'wood' },
  throne: { puddle: 0, underPuddle: 0, shaft: 1, shaftPer: 40, mirror: 0.6, water: '20,10,40', sheen: '255,190,230', beam: '255,218,238', dust: 30, reflWall: '90,40,80', bridge: 'stone' }
};
/**
 * ステージ 5（淫魔城。2026-12-18）：マップごと（map.castleLook ＝ data/brothelFloors.js の id）。鏡は、城の魔鏡（DECO.MIRROR）が映す（reflectMirrorUnits）ので、足さない
 *   水たまりは合う所だけ：城門前＝雨上がりの庭（夜空が映る）／使用人の区画＝洗い場の水／大広間＝こぼれた葡萄酒／搾精場＝こぼれた経験値の雫（桃色に光る）
 *   光：学び舎＝高窓の月の光／大広間＝高窓の光／楽士の桟敷＝舞台の色の光（beams）／搾精場＝格子窓の光／見下ろしの桟敷＝お香の靄の光／魔鏡の吹き抜け・主の間＝何本もの光
 */
const CASTLE_LOOKS = {
  gate: { outdoor: true, puddle: 0.45, underPuddle: 0.2, shaft: 0, mirror: 0, water: '16,18,34', sheen: '255,190,230', beam: '214,222,255', reflWall: '50,40,60',
    waterCap: ['#1a2440', '#1e2a4a', '#141a30'], caustic: '160,200,255', canalWall: '#4a4458', canalNorth: '#5a5468', bridge: 'stone' },
  servants: { puddle: 0.3, underPuddle: 0.25, shaft: 0.3, mirror: 0, water: '40,56,84', sheen: '226,240,255', beam: '236,226,255', mist: true, reflWall: '70,50,70',
    waterCap: ['#2a3a50', '#30425a', '#1e2c3e'], caustic: '200,230,255', canalWall: '#4a3e4a', canalNorth: '#5a4c5a', bridge: 'iron' },
  academy: { puddle: 0, underPuddle: 0, shaft: 0.55, mirror: 0, water: '20,10,40', sheen: '216,200,255', beam: '214,222,255', dust: 30, reflWall: '60,48,80', bridge: 'stone' },
  greatHall: { puddle: 0.3, underPuddle: 0, shaft: 0.45, mirror: 0, water: '70,8,24', sheen: '255,170,190', beam: '255,226,200', dust: 20, reflWall: '80,40,50', bridge: 'stone' },
  gallery: { puddle: 0, underPuddle: 0, shaft: 0.6, mirror: 0, water: '20,10,40', sheen: '255,230,170', beam: '255,226,170', beams: ['255,214,120', '255,150,210', '214,180,255'], dust: 26, reflWall: '80,70,50', bridge: 'stone' },
  milkery: { puddle: 0.55, underPuddle: 0, shaft: 0.45, mirror: 0, water: '110,30,80', sheen: '255,180,225', beam: '255,190,230', shaftBars: true, glow: true, reflWall: '74,50,66', bridge: 'iron' },
  overlook: { puddle: 0, underPuddle: 0, shaft: 0.5, mirror: 0, water: '40,14,40', sheen: '255,170,220', beam: '255,170,220', mist: true, reflWall: '80,40,70', bridge: 'stone' },
  corridor: { puddle: 0, underPuddle: 0, shaft: 0.2, mirror: 0, water: '40,10,30', sheen: '255,160,210', beam: '255,190,220', dust: 14, reflWall: '90,30,60', bridge: 'stone' },
  mirrorHall: { puddle: 0, underPuddle: 0, shaft: 0.6, mirror: 0, water: '20,10,40', sheen: '220,200,255', beam: '226,214,255', beams: ['226,214,255', '255,190,230'], dust: 24, reflWall: '60,56,90', bridge: 'stone' },
  throne: { puddle: 0, underPuddle: 0, shaft: 1, shaftPer: 40, mirror: 0, water: '30,8,30', sheen: '255,170,220', beam: '255,190,230', dust: 30, reflWall: '90,30,70', bridge: 'stone' }
};
/** 屋敷の階の、橋の形（ui/span3d.js。2026-12-18）：書庫は木・時計塔は鉄・狐の社は朱塗り。ほかは大理石 */
export const MANSION_SPAN = { library: 'wood', clock: 'iron', shrine: 'lacquer', bath: 'lacquer', garden: 'stone', greenhouse: 'wood' };
export function realismOf(map) {
  if (!map || map.look) return null;
  if (map.stageId === 'meadow') return MEADOW_LOOKS[map.terrain] ?? null;   // ボスの庭（boss）は、これまでどおり
  if (map.stageId === 'district') return DISTRICT_LOOKS[map.terrain] ?? null;
  if (map.mansionLook) return MANSION_LOOKS[map.mansionLook] ?? null;   // 2026-12-18：ステージ 4
  if (map.castleLook) return CASTLE_LOOKS[map.castleLook] ?? null;   // 2026-12-18：ステージ 5
  if (map.stageId !== 'dungeon') return null;
  return LOOKS[map.terrain] ?? null;
}

// ---------------- 段の面の石積み ----------------
/**
 * 高台の手前・横の面に貼る絵（幅 T・高さ 2 段ぶん）。段の数の半分だけ重ねて貼る（stories）。
 *   左右のはしでつながる（となりのマスと続く）。切り石ごとに色むら・上と左の面取りの光・下と右の陰・欠け・苔
 */
export function reliefFaceArt(look, T, RH) {
  if (!canMake() || !look) return null;
  const H = Math.round(RH * 2);
  if (look.face === 'brick') return art(`reliefB:${look.stone.join()}:${T}:${H}`, T, H, (g) => brickFace(g, look, T, H));
  if (look.face === 'tile') return art(`reliefT:${look.stone.join()}:${T}:${H}`, T, H, (g) => tileFace(g, look, T, H));
  if (look.face === 'books') return art(`reliefK:${look.stone.join()}:${T}:${H}`, T, H, (g) => booksFace(g, look, T, H));
  return art(`relief:${look.stone.join()}:${T}:${H}`, T, H, (g) => {
    g.fillStyle = look.mortar;
    g.fillRect(0, 0, T, H);
    const rows = 4;
    const rh = H / rows;
    const bw = T / 2;
    for (let r = 0; r < rows; r++) {
      const y0 = r * rh;
      const off = r % 2 ? bw / 2 : 0;
      for (let k = -1; k < 3; k++) {
        const x0 = off + k * bw;
        const v = tileHash(r, k + 7, 9101);
        const col = look.stone[Math.floor(v * look.stone.length)];
        for (const sx of [x0, x0 - T, x0 + T]) {   // 左右のはしで、つながるように
          if (sx + bw < 0 || sx > T) continue;
          const ax = sx + 1, ay = y0 + 1, w = bw - 2, h = rh - 2;
          g.fillStyle = col;
          g.fillRect(ax, ay, w, h);
          // 石の面の、ゆるいふくらみ（まん中が少し明るい）
          const gr = g.createLinearGradient(0, ay, 0, ay + h);
          gr.addColorStop(0, 'rgba(255,240,255,0.10)');
          gr.addColorStop(0.5, 'rgba(255,240,255,0.02)');
          gr.addColorStop(1, 'rgba(10,0,20,0.22)');
          g.fillStyle = gr;
          g.fillRect(ax, ay, w, h);
          g.fillStyle = 'rgba(255,236,255,0.28)';   // 上と左の面取り
          g.fillRect(ax, ay, w, 1);
          g.fillStyle = 'rgba(255,236,255,0.14)';
          g.fillRect(ax, ay, 1, h);
          g.fillStyle = 'rgba(8,0,18,0.5)';   // 下と右の陰
          g.fillRect(ax, ay + h - 1.5, w, 1.5);
          g.fillStyle = 'rgba(8,0,18,0.3)';
          g.fillRect(ax + w - 1, ay, 1, h);
          for (let d = 0; d < 6; d++) {   // ざらつき
            const px = ax + tileHash(r * 9 + d, k, 9102) * w;
            const py = ay + tileHash(k * 5 + d, r, 9103) * h;
            g.fillStyle = d % 2 ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.18)';
            g.fillRect(px, py, 1.5, 1);
          }
          if (v > 0.78) {   // 欠け（角が落ちて、奥の暗さ）
            g.fillStyle = 'rgba(10,0,20,0.55)';
            g.beginPath(); g.moveTo(ax + w, ay); g.lineTo(ax + w - 5, ay); g.lineTo(ax + w, ay + 4); g.closePath(); g.fill();
          }
        }
      }
    }
    // 下の段の目地に、苔と桃色の小さな花（下ほど湿る）
    for (let d = 0; d < 7; d++) {
      const px = tileHash(d, 3, 9104) * T;
      const py = H - 1 - tileHash(3, d, 9105) * rh * 0.8;
      g.fillStyle = d % 3 === 0 ? 'rgba(255,140,200,0.55)' : 'rgba(90,120,80,0.45)';
      g.fillRect(px, py, d % 3 === 0 ? 1.5 : 2.5, 1.5);
    }
    const wet = g.createLinearGradient(0, H * 0.55, 0, H);
    wet.addColorStop(0, 'rgba(10,0,24,0)');
    wet.addColorStop(1, 'rgba(10,0,24,0.28)');
    g.fillStyle = wet;
    g.fillRect(0, H * 0.55, T, H * 0.45);
  });
}

/** 牢の荒い石積み：大きく不ぞろいな石・深い目地・鉄の輪と、そこから垂れる錆・しみ出した水の筋 */
function brickFace(g, look, T, H) {
  g.fillStyle = look.mortar;
  g.fillRect(0, 0, T, H);
  const rows = 3;
  const rh = H / rows;
  for (let r = 0; r < rows; r++) {
    const y0 = r * rh;
    // 石の幅は、行ごとに不ぞろい（2〜3 個。はしでつながる）
    const n = 2 + (r % 2);
    const cuts = [0];
    for (let k = 1; k < n; k++) cuts.push(Math.round((k / n + (tileHash(r, k, 9111) - 0.5) * 0.18) * T));
    cuts.push(T);
    const off = r % 2 ? Math.round(T * 0.3) : 0;
    for (let k = 0; k < n; k++) {
      const v = tileHash(r, k, 9112);
      const col = look.stone[Math.floor(v * look.stone.length)];
      const w = cuts[k + 1] - cuts[k] - 3;
      for (const sx of [cuts[k] + off, cuts[k] + off - T]) {
        const ax = sx + 1.5, ay = y0 + 1.5, hh = rh - 3;
        if (ax > T || ax + w < 0) continue;
        g.fillStyle = col;
        g.beginPath();   // 角の欠けた、いびつな石
        g.moveTo(ax + 2, ay); g.lineTo(ax + w - 1, ay + 1); g.lineTo(ax + w, ay + hh - 2); g.lineTo(ax + w - 3, ay + hh); g.lineTo(ax + 1, ay + hh - 1); g.lineTo(ax, ay + 3); g.closePath();
        g.fill();
        const gr = g.createLinearGradient(0, ay, 0, ay + hh);
        gr.addColorStop(0, 'rgba(235,225,255,0.12)');
        gr.addColorStop(1, 'rgba(0,0,10,0.3)');
        g.fillStyle = gr;
        g.fill();
        g.fillStyle = 'rgba(230,220,255,0.2)';
        g.fillRect(ax + 2, ay, w - 3, 1);
        for (let d = 0; d < 9; d++) {   // あばた
          g.fillStyle = d % 3 ? 'rgba(0,0,8,0.25)' : 'rgba(255,255,255,0.07)';
          g.fillRect(ax + tileHash(r * 7 + d, k, 9113) * w, ay + tileHash(k * 3 + d, r, 9114) * hh, 2, 1.5);
        }
      }
    }
  }
  // 鉄の輪（上の段）と、そこから垂れる錆
  const rx = T * (0.3 + 0.4 * tileHash(5, 5, 9115));
  const rust = g.createLinearGradient(0, rh * 0.6, 0, H);
  rust.addColorStop(0, 'rgba(150,70,40,0.5)');
  rust.addColorStop(1, 'rgba(120,50,30,0)');
  g.fillStyle = rust;
  g.fillRect(rx - 2, rh * 0.6, 4, H * 0.7);
  g.fillRect(rx + 3, rh * 0.8, 2, H * 0.4);
  g.strokeStyle = '#2a2430';
  g.lineWidth = 2.2;
  g.beginPath(); g.ellipse(rx, rh * 0.62, 4.5, 5.5, 0, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(190,180,210,0.45)';
  g.lineWidth = 0.8;
  g.beginPath(); g.ellipse(rx, rh * 0.62, 4.5, 5.5, 0, Math.PI * 1.1, Math.PI * 1.7); g.stroke();
  g.fillStyle = '#2a2430';
  g.fillRect(rx - 2, rh * 0.62 - 7.5, 4, 3);
  // しみ出した水の筋（下ほど濃く、ぬれて光る）
  for (let k = 0; k < 3; k++) {
    const x = tileHash(k, 9, 9116) * T;
    const wg = g.createLinearGradient(0, 0, 0, H);
    wg.addColorStop(0, 'rgba(10,6,20,0)');
    wg.addColorStop(1, 'rgba(10,6,20,0.35)');
    g.fillStyle = wg;
    g.fillRect(x, H * (0.2 + 0.3 * tileHash(9, k, 9117)), 2.5, H);
    g.fillStyle = 'rgba(200,200,255,0.12)';
    g.fillRect(x + 0.5, H * 0.75, 1, H * 0.25);
  }
  const wet = g.createLinearGradient(0, H * 0.5, 0, H);
  wet.addColorStop(0, 'rgba(6,4,16,0)');
  wet.addColorStop(1, 'rgba(6,4,16,0.4)');
  g.fillStyle = wet;
  g.fillRect(0, H * 0.5, T, H * 0.5);
}
/** 浴場の釉薬のタイル：白桃色の四角いタイル（照りと目地）。上に桃色の帯とハートのタイル、下は湯気の水滴とぬれ */
function tileFace(g, look, T, H) {
  g.fillStyle = look.mortar;
  g.fillRect(0, 0, T, H);
  const n = 4;
  const s = T / n;
  const rows = Math.ceil(H / s);
  for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) {
    const x = c * s, y = r * s;
    const band = r === 1;
    const v = tileHash(r, c, 9121);
    g.fillStyle = band ? (c % 2 ? '#e88ab4' : '#f4a6c8') : look.stone[Math.floor(v * look.stone.length)];
    g.fillRect(x + 1, y + 1, s - 2, s - 2);
    const gr = g.createLinearGradient(x, y, x + s, y + s);   // 釉薬の照り（左上が明るい）
    gr.addColorStop(0, 'rgba(255,255,255,0.45)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.08)');
    gr.addColorStop(1, 'rgba(120,60,90,0.18)');
    g.fillStyle = gr;
    g.fillRect(x + 1, y + 1, s - 2, s - 2);
    g.fillStyle = 'rgba(255,255,255,0.7)';
    g.fillRect(x + 2.5, y + 2.5, s * 0.3, 1);
    if (band && c % 2 === 0) { g.fillStyle = '#fff0f6'; heartPath(g, x + s / 2, y + s / 2, s * 0.2); g.fill(); }
  }
  // 湯気の水滴（下ほど多い）と、ぬれた照り
  for (let d = 0; d < 16; d++) {
    const x = tileHash(d, 1, 9122) * T, y = H * (0.35 + 0.65 * tileHash(1, d, 9123));
    g.fillStyle = 'rgba(255,255,255,0.55)';
    g.fillRect(x, y, 1.2, 1.6);
    g.fillStyle = 'rgba(120,60,90,0.25)';
    g.fillRect(x, y + 1.6, 1.2, 0.8);
  }
  const wet = g.createLinearGradient(0, H * 0.6, 0, H);
  wet.addColorStop(0, 'rgba(160,80,120,0)');
  wet.addColorStop(1, 'rgba(160,80,120,0.22)');
  g.fillStyle = wet;
  g.fillRect(0, H * 0.6, T, H * 0.4);
}
/** 本棚の面：木の枠と棚板。背表紙（色・幅・高さ・金の帯がばらばら。ところどころ傾き、抜けた所） */
function booksFace(g, look, T, H) {
  g.fillStyle = look.mortar;
  g.fillRect(0, 0, T, H);
  const shelves = 3;
  const sh = H / shelves;
  const COL = ['#8a2a3a', '#2e4a6e', '#3a5a3a', '#6a3a6a', '#a8743a', '#c24a7a', '#4a3a2a', '#2a5a5a', '#9a5a2a'];
  for (let r = 0; r < shelves; r++) {
    const y1 = (r + 1) * sh - 3;   // 棚板の上
    const ib = g.createLinearGradient(0, r * sh, 0, y1);   // 棚の奥の暗さ
    ib.addColorStop(0, '#120a06');
    ib.addColorStop(1, '#24160c');
    g.fillStyle = ib;
    g.fillRect(2, r * sh, T - 4, sh - 3);
    let x = 3;
    let k = 0;
    while (x < T - 4) {
      const bw = 2.5 + tileHash(r, k, 9131) * 3.5;
      if (x + bw > T - 3) break;
      if (tileHash(k, r, 9132) < 0.07) { x += bw + 1; k++; continue; }   // 抜けた所
      const bh = sh * (0.62 + 0.3 * tileHash(r * 3, k, 9133));
      const col = COL[Math.floor(tileHash(k, r * 5, 9134) * COL.length)];
      const lean = tileHash(r, k * 7, 9135) < 0.08 ? 2.5 : 0;
      g.save();
      g.translate(x + bw / 2, y1);
      if (lean) g.rotate(0.22);
      g.fillStyle = col;
      g.fillRect(-bw / 2, -bh, bw, bh);
      g.fillStyle = 'rgba(255,255,255,0.18)';
      g.fillRect(-bw / 2, -bh, 0.8, bh);
      g.fillStyle = 'rgba(0,0,0,0.3)';
      g.fillRect(bw / 2 - 0.8, -bh, 0.8, bh);
      if (tileHash(k, r, 9136) < 0.55) { g.fillStyle = 'rgba(230,190,90,0.8)'; g.fillRect(-bw / 2, -bh + 2.5, bw, 1); g.fillRect(-bw / 2, -4, bw, 1); }
      g.restore();
      x += bw + (lean ? 2 : 0.4);
      k++;
    }
    // 棚板
    g.fillStyle = '#7a5434';
    g.fillRect(0, y1, T, 3);
    g.fillStyle = 'rgba(255,220,170,0.35)';
    g.fillRect(0, y1, T, 0.8);
  }
  // 枠の柱（左右）
  for (const x of [0, T - 2.5]) {
    g.fillStyle = '#5e3e26';
    g.fillRect(x, 0, 2.5, H);
    g.fillStyle = 'rgba(255,220,170,0.2)';
    g.fillRect(x, 0, 0.8, H);
  }
}

// ---------------- 置き場所（地図ごとに 1 回） ----------------
const placeCache = new WeakMap();
function floorOk(map, x, y, look = null) {
  if (x < 1 || y < 1 || x >= map.w - 1 || y >= map.h - 1) return false;
  const i = y * map.w + x;
  if (map.tiles[i] !== TILE.FLOOR || (map.deco[i] && !look?.okDeco?.includes(map.deco[i]))) return false;
  if (map.height && map.height[i] !== 0) return false;
  return !stairAt(map, x, y) && !spanAt(map, x, y) && !chasmAt(map, x, y);
}
function inDeco(d, x, y) {
  if (!d) return false;
  if (d.type === 'rug') return x >= d.x0 - 1 && x < d.x1 + 1 && y >= d.y0 - 1 && y < d.y1 + 1;
  if (d.type === 'circle') return Math.hypot(x + 0.5 - d.cx, y + 0.5 - d.cy) <= d.r + 1.2;
  return false;
}
function places(map, look, T) {
  let P = placeCache.get(map);
  if (P && P.T === T) return P;
  P = { T, puddles: [], shafts: [], mirrors: new Map(), water: [], sun: null };
  { const r0 = map.rooms?.[0] ?? { x: 1, y: 1 }; P.sun = { x: -T * (0.3 + 0.45 * tileHash(r0.x, r0.y, 9308)) * (tileHash(r0.y, r0.x, 9309) < 0.5 ? 1 : -1), y: -T * (0.8 + 0.3 * tileHash(r0.x, 3, 9310)) }; }   // 階ごとの光の向き
  if (map.light) P.sun = { x: map.light.sun.x * T * (0.85 + 0.3 * tileHash(3, map.w, 9308)), y: map.light.sun.y * T };   // 2026-12-24：時刻の光の向き（ui/atmosphere.js。その階の光は、ぜんぶ同じ向き）
  placeUnder(map, look, T, P);
  if (look.puddleDeco != null) puddlesFromDeco(map, look, T, P);
  if (look.streetPuddle) streetPuddles(map, look, T, P);
  const rooms = (map.rooms ?? []).filter((r) => !r.blocker && r.w >= 3 && r.h >= 3);
  rooms.forEach((room, ri) => {
    const rd = roomDeco(map, room);
    const okN = (x, y) => { for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!floorOk(map, x + dx, y + dy, look)) return false; return true; };
    // 水たまり（浴場のように、どこもぬれている所は、部屋に 2〜3 つ）
    const h = tileHash(room.x, room.y, 9201);
    const n = !look.puddle ? 0 : look.puddle >= 0.9 ? (h < 0.5 ? 3 : 2) : h < look.puddle * 0.4 ? 2 : h < look.puddle ? 1 : 0;
    for (let k = 0; k < n; k++) {
      for (let t = 0; t < 10; t++) {
        const tx = room.x + 1 + Math.floor(tileHash(room.x + k * 7 + t, room.y + ri, 9202) * Math.max(1, room.w - 2));
        const ty = room.y + 1 + Math.floor(tileHash(room.x + ri, room.y + k * 5 + t, 9203) * Math.max(1, room.h - 2));
        if (!okN(tx, ty) || inDeco(rd, tx, ty) || P.puddles.some((p) => Math.abs(p.tx - tx) < 3 && Math.abs(p.ty - ty) < 3)) continue;
        const s = tileHash(tx, ty, 9204);
        const cx = (tx + 0.5 + (tileHash(tx, ty, 9205) - 0.5) * 0.3) * T;
        const cy = (ty + 0.5 + (tileHash(ty, tx, 9206) - 0.5) * 0.3) * T;
        const blobs = [{ dx: 0, dy: 0, rx: T * (0.62 + 0.25 * s), ry: T * (0.4 + 0.14 * s) }];
        const m = 2 + Math.floor(tileHash(tx, ty, 9207) * 3);
        for (let b = 0; b < m; b++) {
          const a = tileHash(tx + b, ty, 9208) * Math.PI * 2;
          const d = T * (0.3 + 0.25 * tileHash(tx, ty + b, 9209));
          blobs.push({ dx: Math.cos(a) * d, dy: Math.sin(a) * d * 0.65, rx: T * (0.22 + 0.22 * tileHash(b, tx, 9210)), ry: T * (0.16 + 0.14 * tileHash(ty, b, 9211)) });
        }
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const b of blobs) { x0 = Math.min(x0, cx + b.dx - b.rx); x1 = Math.max(x1, cx + b.dx + b.rx); y0 = Math.min(y0, cy + b.dy - b.ry); y1 = Math.max(y1, cy + b.dy + b.ry); }
        P.puddles.push({ tx, ty, cx, cy, blobs, x0, x1, y0, y1, seed: s, drip: 2.5 + 4 * tileHash(ty, tx, 9212), under: false, lv: 0 });
        break;
      }
    }
    // 光の差しこみ（広めの部屋。shaftPer：大きな部屋ほど本数をふやす）
    const nShaft = room.w * room.h >= 16 && tileHash(room.x, room.y, 9301) < look.shaft ? Math.min(4, 1 + (look.shaftPer ? Math.floor((room.w * room.h) / look.shaftPer) : 0)) : 0;
    for (let ns = 0; ns < nShaft; ns++) {
      for (let t = 0; t < 14; t++) {
        const tx = room.x + 1 + Math.floor(tileHash(room.x + t + ns * 31, room.y, 9302) * Math.max(1, room.w - 2));
        const ty = room.y + 1 + Math.floor(tileHash(room.x, room.y + t + ns * 17, 9303) * Math.max(1, room.h - 2));
        if (!floorOk(map, tx, ty, look) || P.shafts.some((q) => Math.abs(q.tx - tx) + Math.abs(q.ty - ty) < 4)) continue;
        const s = tileHash(tx, ty, 9304);
        P.shafts.push({ tx, ty, wx: (tx + 0.5) * T, wy: (ty + 0.5) * T, w: T * (0.62 + 0.3 * s), d: T * (0.42 + 0.2 * tileHash(ty, tx, 9305)), lean: { x: P.sun.x * (0.94 + 0.12 * tileHash(tx, 1, 9306)), y: P.sun.y * (0.94 + 0.12 * tileHash(1, ty, 9307)) }, seed: s * 100, under: false, lv: 0, beam: look.beams ? look.beams[Math.floor(tileHash(tx, ty, 9311) * look.beams.length)] : null });   // 光は同じ空から：階の中の柱は、ほぼ平行
        break;
      }
    }
    // 古い鏡（部屋の奥の壁。前が 3 マス以上ひらけている所）
    if (tileHash(room.x, room.y, 9401) < look.mirror) {
      const y = room.y - 1;
      const cand = [];
      for (let x = room.x + 1; x < room.x + room.w - 1; x++) {
        if (y < 1 || map.tiles[y * map.w + x] !== TILE.WALL || !solidAt(map, x, y) || map.deco[y * map.w + x]) continue;
        if (torchAt(map, x, y) || cryptPropAt(map, x, y)) continue;
        if (map.height && map.height[y * map.w + x] !== 0) continue;
        if (map.mansionWindows?.has(y * map.w + x)) continue;   // 屋敷の高窓（2026-12-18）
        if (!(floorOk(map, x, y + 1, look) && floorOk(map, x, y + 2, look) && floorOk(map, x, y + 3, look))) continue;
        if (torchAt(map, x - 1, y) && torchAt(map, x + 1, y)) continue;
        cand.push(x);
      }
      if (cand.length) {
        const x = cand[Math.floor(tileHash(room.x, room.y, 9402) * cand.length)];
        P.mirrors.set(y * map.w + x, { x, y, v: Math.floor(tileHash(x, y, 9403) * 2) });
      }
    }
  });
  placeCache.set(map, P);
  return P;
}
/** 細い路地のぬかるみ（2026-12-18 スラム街）：部屋が小さく、3×3 の床が無い街。路地のマスに、まばらに小さな水たまり（路地の向きに長く） */
function streetPuddles(map, look, T, P) {
  for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) {
    if (!floorOk(map, x, y, look) || tileHash(x, y, 9251) >= look.streetPuddle) continue;
    if (P.puddles.some((p) => Math.abs(p.tx - x) + Math.abs(p.ty - y) < 5)) continue;
    const ew = floorOk(map, x - 1, y, look) && floorOk(map, x + 1, y, look);
    const s = tileHash(x, y, 9252);
    const cx = (x + 0.5) * T, cy = (y + 0.5) * T;
    const blobs = [{ dx: 0, dy: 0, rx: T * (ew ? 0.46 + 0.1 * s : 0.32), ry: T * (ew ? 0.24 : 0.38 + 0.08 * s) }, { dx: T * 0.2 * (s < 0.5 ? -1 : 1), dy: T * 0.08, rx: T * 0.2, ry: T * 0.14 }];
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const b of blobs) { x0 = Math.min(x0, cx + b.dx - b.rx); x1 = Math.max(x1, cx + b.dx + b.rx); y0 = Math.min(y0, cy + b.dy - b.ry); y1 = Math.max(y1, cy + b.dy + b.ry); }
    P.puddles.push({ tx: x, ty: y, cx, cy, blobs, x0, x1, y0, y1, seed: s, drip: 3 + 3 * s, under: false, lv: 0 });
  }
}
/** 床の飾りのマス（look.puddleDeco）のかたまりごとに、1 つの水たまり（マスごとのブロブ。2026-12-18 雨の裏通り） */
function puddlesFromDeco(map, look, T, P) {
  const seen = new Uint8Array(map.w * map.h);
  for (let k = 0; k < map.w * map.h; k++) {
    if (seen[k] || map.deco[k] !== look.puddleDeco || map.tiles[k] !== TILE.FLOOR || (map.height && map.height[k] !== 0)) continue;
    const group = [];
    const st = [k];
    seen[k] = 1;
    while (st.length && group.length < 8) {
      const j = st.pop();
      group.push(j);
      const x = j % map.w, y = (j - x) / map.w;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h) continue;
        const n = ny * map.w + nx;
        if (seen[n] || map.deco[n] !== look.puddleDeco || map.tiles[n] !== TILE.FLOOR || (map.height && map.height[n] !== 0)) continue;
        seen[n] = 1;
        st.push(n);
      }
    }
    const pts = group.map((j) => ({ x: j % map.w, y: Math.floor(j / map.w) }));
    const cx = (pts.reduce((a, q) => a + q.x, 0) / pts.length + 0.5) * T;
    const cy = (pts.reduce((a, q) => a + q.y, 0) / pts.length + 0.5) * T;
    const blobs = pts.map((q, n) => {
      const s = tileHash(q.x, q.y, 9241);
      return { dx: (q.x + 0.5) * T - cx + (s - 0.5) * T * 0.2, dy: (q.y + 0.5) * T - cy + (tileHash(q.y, q.x, 9242) - 0.5) * T * 0.16, rx: T * (0.5 + 0.12 * s), ry: T * (0.34 + 0.08 * tileHash(n, q.x, 9243)) };
    });
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const b of blobs) { x0 = Math.min(x0, cx + b.dx - b.rx); x1 = Math.max(x1, cx + b.dx + b.rx); y0 = Math.min(y0, cy + b.dy - b.ry); y1 = Math.max(y1, cy + b.dy + b.ry); }
    const s = tileHash(pts[0].x, pts[0].y, 9244);
    P.puddles.push({ tx: pts[0].x, ty: pts[0].y, cx, cy, blobs, x0, x1, y0, y1, seed: s, drip: 1.6 + 2.4 * s, under: false, lv: 0, rain: true });
  }
}
/**
 * 地下（map.under。dungeon/terrainRelief.js）の水と光：水路・水槽の水面（四角）・通路の小さな水たまり・天井の格子から差しこむ光
 *   水面は、通路より WATER_DROP だけ低い
 */
function placeUnder(map, look, T, P) {
  const U = map.under;
  if (!U || !U.depth) return;
  const lv = -U.depth;
  for (const r of U.water ?? []) {
    P.water.push({ rect: r, x0: r.x * T, x1: (r.x + r.w) * T, y0: r.y * T, y1: (r.y + r.h) * T, tx: r.x + (r.w >> 1), ty: r.y + (r.h >> 1), lv, axis: r.w >= r.h ? 'ew' : 'ns', seed: tileHash(r.x, r.y, 9220), under: true, kind: U.kind, flow: Boolean(U.flow) });
  }
  // 通路の水たまり（1 マス幅の通路にも入るよう、小さめ・通路の向きに長く）
  const walks = U.walks ?? [];
  const isWalk = (x, y) => walks.some((q) => q.x === x && q.y === y);
  for (const q of walks) {
    if (tileHash(q.x, q.y, 9221) >= (look.underPuddle ?? 0)) continue;
    if (P.puddles.some((p) => Math.abs(p.tx - q.x) + Math.abs(p.ty - q.y) < 3)) continue;
    const ew = isWalk(q.x - 1, q.y) || isWalk(q.x + 1, q.y);
    const s = tileHash(q.x, q.y, 9222);
    const cx = (q.x + 0.5) * T, cy = (q.y + 0.5) * T;
    const blobs = [{ dx: 0, dy: 0, rx: T * (ew ? 0.42 + 0.12 * s : 0.3), ry: T * (ew ? 0.22 : 0.36 + 0.1 * s) }];
    blobs.push({ dx: (ew ? 0.28 : 0.06) * T * (s < 0.5 ? -1 : 1), dy: (ew ? 0.05 : 0.22) * T, rx: T * 0.2, ry: T * 0.14 });
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const b of blobs) { x0 = Math.min(x0, cx + b.dx - b.rx); x1 = Math.max(x1, cx + b.dx + b.rx); y0 = Math.min(y0, cy + b.dy - b.ry); y1 = Math.max(y1, cy + b.dy + b.ry); }
    P.puddles.push({ tx: q.x, ty: q.y, cx, cy, blobs, x0, x1, y0, y1, seed: s, drip: 2 + 3 * tileHash(q.y, q.x, 9223), under: true, lv });
  }
  // 天井の格子から差しこむ光：トンネル（水路・回廊）は 2〜3 か所（橋・通り抜けと通路）・部屋は水のまん中（水の無い部屋は、捧げの泉の上）。地下室は無し
  const spots = U.shape === 'tunnel' ? [...[...(U.bridges ?? []), ...(U.cross ?? [])].filter((_, k) => k % 2 === 0), ...walks.filter((q) => tileHash(q.x, q.y, 9224) < 0.06)].slice(0, 3)
    : U.shape === 'chamber' ? (U.water?.[0] ? [{ x: U.water[0].x + (U.water[0].w >> 1), y: U.water[0].y + (U.water[0].h >> 1) }] : [{ x: U.cx, y: U.cy }]) : [];
  for (const q of spots) {
    const s = tileHash(q.x, q.y, 9225);
    P.shafts.push({ tx: q.x, ty: q.y, wx: (q.x + 0.5) * T, wy: (q.y + 0.5) * T, w: T * 0.55, d: T * 0.42, lean: { x: -T * (0.15 + 0.15 * s), y: -T * (0.3 + 0.15 * s) }, seed: s * 100, under: true, lv, grate: true });
  }
}
export function puddlesOf(map, look, T) { return look ? places(map, look, T).puddles : []; }
export function waterOf(map, look, T) { return look ? places(map, look, T).water : []; }
export function shaftsOf(map, look, T) { return look ? places(map, look, T).shafts : []; }
export function mirrorAt(map, look, T, x, y) { return look ? places(map, look, T).mirrors.get(y * map.w + x) ?? null : null; }

const inView = (p, xa, xb, ya, yb) => p.tx >= xa - 2 && p.tx <= xb + 2 && p.ty >= ya - 2 && p.ty <= yb + 2;

// ---------------- 水たまり ----------------
/** 床の絵（真上から。ワールドの座標）に：まわりの湿り・水の暗さ */
export function drawPuddleFloor(g, map, look, T, xa, xb, ya, yb) {
  if (!canMake() || !look) return;
  for (const p of puddlesOf(map, look, T)) {
    if (p.under || !inView(p, xa, xb, ya, yb) || !map.explored[p.ty * map.w + p.tx]) continue;
    wetPatch(g, p, look, map.visible[p.ty * map.w + p.tx] ? 1 : 0.55);
  }
}
function wetPatch(g, p, look, vis) {
  g.save();
  g.fillStyle = look.mud ? `rgba(${look.mud},${(0.42 * vis).toFixed(3)})` : `rgba(6,0,16,${(0.16 * vis).toFixed(3)})`;   // 湿り（石が濃く見える）。草原は、まわりのぬかるみの泥（2026-12-18）
  g.beginPath();
  for (const b of p.blobs) { g.moveTo(p.cx + b.dx + b.rx * 1.3, p.cy + b.dy); g.ellipse(p.cx + b.dx, p.cy + b.dy, b.rx * 1.3, b.ry * 1.35, 0, 0, Math.PI * 2); }
  g.fill();
  g.fillStyle = `rgba(${look.water},${(0.5 * vis).toFixed(3)})`;
  g.beginPath();
  for (const b of p.blobs) { g.moveTo(p.cx + b.dx + b.rx, p.cy + b.dy); g.ellipse(p.cx + b.dx, p.cy + b.dy, b.rx, b.ry, 0, 0, Math.PI * 2); }
  g.fill();
  if (look.glow) {   // 搾精場（2026-12-18）：こぼれた経験値の雫。桃色にほのかに光る
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.fillStyle = `rgba(255,120,200,${(0.16 * vis).toFixed(3)})`;
    g.beginPath();
    for (const b of p.blobs) { g.moveTo(p.cx + b.dx + b.rx * 0.7, p.cy + b.dy); g.ellipse(p.cx + b.dx, p.cy + b.dy, b.rx * 0.7, b.ry * 0.7, 0, 0, Math.PI * 2); }
    g.fill();
    g.restore();
  }
  if (look.suds) {   // 洗濯場の石けん水（2026-12-18）：ふちに寄った泡のつぶ（白・照り）
    for (const [bi, b] of p.blobs.entries()) {
      const n = 5 + Math.floor(tileHash(bi, p.tx, 9261) * 5);
      for (let k = 0; k < n; k++) {
        const a = tileHash(p.tx + k, p.ty + bi, 9262) * Math.PI * 2;
        const rr = 0.72 + 0.3 * tileHash(k, bi + p.ty, 9263);
        const bx = p.cx + b.dx + Math.cos(a) * b.rx * rr, by = p.cy + b.dy + Math.sin(a) * b.ry * rr;
        const r = 1.4 + 2.6 * tileHash(bi, k + p.tx, 9264);
        g.fillStyle = `rgba(245,250,255,${(0.55 * vis).toFixed(3)})`;
        g.beginPath(); g.arc(bx, by, r, 0, Math.PI * 2); g.fill();
        g.fillStyle = `rgba(255,190,230,${(0.5 * vis).toFixed(3)})`;   // 泡の虹色の照り（桃色）
        g.beginPath(); g.arc(bx - r * 0.3, by - r * 0.35, r * 0.35, 0, Math.PI * 2); g.fill();
      }
    }
  }
  g.restore();
}
/** 地下の床のマス（sx, sy）の絵に、そのマスにかかる水たまりのぬれを（低い床の絵。dungeonView.levelsRowPersp の capOf から） */
export function drawPuddleCap(g, map, look, T, sx, sy) {
  if (!canMake() || !look || !map.under) return;
  for (const p of puddlesOf(map, look, T)) {
    if (!p.under || Math.abs(p.tx - sx) > 1 || Math.abs(p.ty - sy) > 1) continue;
    g.save();
    g.beginPath(); g.rect(sx * T, sy * T, T, T); g.clip();
    wetPatch(g, p, look, 1);
    g.restore();
  }
}

/** 水面が通路より低い量（地下の水路・水槽。ワールドの高さ） */
export const WATER_DROP = 14;

const ripples = [];   // { x, y（ワールド）, t0, big }
const lastTile = new Map();
function inPuddle(p, wx, wy, k = 1.05) {
  for (const b of p.blobs) {
    const dx = (wx - p.cx - b.dx) / (b.rx * k);
    const dy = (wy - p.cy - b.dy) / (b.ry * k);
    if (dx * dx + dy * dy <= 1) return true;
  }
  return false;
}
/** 水面の形（画面の点の列）：水たまりはブロブ、水路・水槽は四角。hw：水面の高さ */
function patchPath(g, P, p, camX, camYt, hw) {
  g.beginPath();
  if (p.rect) {
    const q = [P.ground(p.x0 - camX, p.y0 - camYt, hw), P.ground(p.x1 - camX, p.y0 - camYt, hw), P.ground(p.x1 - camX, p.y1 - camYt, hw), P.ground(p.x0 - camX, p.y1 - camYt, hw)];
    q.forEach((a, k) => (k ? g.lineTo(a.x, a.y) : g.moveTo(a.x, a.y)));
    g.closePath();
    return;
  }
  for (const b of p.blobs) {
    const N = 18;
    for (let k = 0; k <= N; k++) {
      const a = (k / N) * Math.PI * 2;
      const q = P.ground(p.cx + b.dx + Math.cos(a) * b.rx - camX, p.cy + b.dy + Math.sin(a) * b.ry - camYt, hw);
      if (k === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y);
    }
    g.closePath();
  }
}

/**
 * 水面の映りこみ（画面に。床を貼ったあと、壁・キャラの前）：水たまり・地下の水路と水槽。
 *   ctx：{ map, look, P, T, RH, camX, camY, camYt, time, WH, units: [{ unit, v, q, fx, fy, hf }]（fx・fy：足もとの、カメラからの座標。hf：立っている床の高さ）, under（主人公が地下にいる）, fade }
 *   平らな鏡の決まり：水面の高さ hw に対して、高さ h の点は 2hw − h に映る
 */
export function drawPuddleReflections(g, ctx) {
  const { map, look, P, T, camX, camYt, time, WH, units } = ctx;
  if (!canMake() || !look) return;
  const RH = ctx.RH ?? 30;
  const under = Boolean(ctx.under);
  const pud = puddlesOf(map, look, T).filter((p) => p.under === under);
  const wat = under ? waterOf(map, look, T) : [];
  if (!pud.length && !wat.length) return;
  // 歩くと波紋（水たまりのマスへ入ったとき）
  for (const d of units) {
    const u = d.unit;
    const key = u.tx * 4096 + u.ty;
    if (lastTile.get(u.id) === key) continue;
    lastTile.set(u.id, key);
    const wx = (u.tx + 0.5) * T, wy = (u.ty + 0.5) * T;
    for (const p of pud) if (Math.abs(p.tx - u.tx) <= 2 && Math.abs(p.ty - u.ty) <= 2 && inPuddle(p, wx, wy, 1.2)) { ripples.push({ x: wx, y: wy, t0: time, big: true }); ripples.push({ x: wx, y: wy, t0: time + 0.18, big: false }); break; }
  }
  if (lastTile.size > 400) lastTile.clear();
  for (let i = ripples.length - 1; i >= 0; i--) if (time - ripples[i].t0 > 1.6 || ripples[i].t0 - time > 1) ripples.splice(i, 1);
  for (const p of [...wat, ...pud]) {
    const i0 = p.ty * map.w + p.tx;
    if (!map.explored[i0]) continue;
    const vis = map.visible[i0];
    const base = p.lv * RH;   // 立っている床の高さ
    const hw = p.rect ? base - WATER_DROP : base;   // 水面
    const a0 = P.ground(p.x0 - camX, p.y0 - camYt, hw);
    const a1 = P.ground(p.x1 - camX, p.y1 - camYt, hw);
    if ((a0.z != null && a0.z <= 1) || (a1.z != null && a1.z <= 1)) continue;
    if (a1.y < -40 || a0.y > 4000 || a1.x < -400 || a0.x > 4000) continue;
    const fade = (ctx.fade ? ctx.fade(p.ty) : 1) * (vis ? 1 : 0.45);
    if (fade <= 0) continue;
    g.save();
    if (fade < 1) g.globalAlpha *= fade;
    patchPath(g, P, p, camX, camYt, hw);
    g.clip();
    const top = P.ground((p.x0 + p.x1) / 2 - camX, p.y0 - camYt, hw);
    const bot = P.ground((p.x0 + p.x1) / 2 - camX, p.y1 - camYt, hw);
    const bx0 = Math.min(a0.x, P.ground(p.x0 - camX, p.y1 - camYt, hw).x) - 4;
    const bx1 = Math.max(a1.x, P.ground(p.x1 - camX, p.y0 - camYt, hw).x) + 4;
    const by0 = top.y - 4, bh = bot.y - top.y + 8;
    // 1. 水面の照り（遠い側ほど、よく映す）
    const gr = g.createLinearGradient(0, top.y, 0, bot.y);
    gr.addColorStop(0, `rgba(${look.sheen},${p.rect ? 0.22 : 0.34})`);
    gr.addColorStop(0.55, `rgba(${look.sheen},0.10)`);
    gr.addColorStop(1, `rgba(${look.sheen},0.03)`);
    g.fillStyle = gr;
    g.fillRect(bx0, by0, bx1 - bx0, bh);
    if (vis && look.outdoor && !under) outdoorReflect(g, ctx, p, hw, bx0, bx1, top, bot);   // 外：夜空と木の影（2026-12-18）
    if (vis) {
      // 2. 奥の壁（手前を向いた面）と燭台：高さ h → 2hw − h（外の水たまりは、壁のかわりに夜空と木の影）
      const tyMin = Math.floor(p.y0 / T) - 5, tyMax = look.outdoor && !under ? tyMin - 1 : Math.floor(p.y0 / T);
      const txMin = Math.floor(p.x0 / T) - 1, txMax = Math.floor((p.x1 - 1) / T) + 1;
      for (let y = tyMin; y <= tyMax; y++) {
        if (y < 0 || y + 1 >= map.h) continue;
        for (let x = Math.max(0, txMin); x <= Math.min(map.w - 1, txMax); x++) {
          const i = y * map.w + x;
          const j = i + map.w;
          if (map.tiles[i] !== TILE.WALL || map.deco[i] === 10 || !map.explored[i]) continue;
          if (map.tiles[j] === TILE.WALL && map.deco[j] !== 10) continue;
          const yw = (y + 1) * T - camYt;
          const hb = under ? base : 0;               // 壁の足もと
          const hTop = under ? 0 : WH * 0.9;          // 壁の上（地下は、地上の床の高さまで）
          const r0 = 2 * hw - hb, r1 = 2 * hw - hTop;
          const q0 = P.ground(x * T - camX, yw, r0), q1 = P.ground((x + 1) * T - camX, yw, r0);
          const q2 = P.ground((x + 1) * T - camX, yw, r1), q3 = P.ground(x * T - camX, yw, r1);
          const wg = g.createLinearGradient(0, q0.y, 0, q3.y);
          wg.addColorStop(0, `rgba(${look.reflWall ?? '70,56,100'},0.5)`);   // 2026-12-18：草原の地下は土の色
          wg.addColorStop(0.6, 'rgba(40,30,64,0.32)');
          wg.addColorStop(1, 'rgba(20,10,40,0)');
          g.fillStyle = wg;
          g.beginPath(); g.moveTo(q0.x, q0.y); g.lineTo(q1.x, q1.y); g.lineTo(q2.x, q2.y); g.lineTo(q3.x, q3.y); g.closePath(); g.fill();
          g.strokeStyle = 'rgba(14,6,26,0.35)';   // 目地の横線（壁の石積みが、さかさに）
          g.lineWidth = 1;
          g.beginPath();
          for (let hh = 24; hh < (hTop - hb) * 0.8; hh += 24) { const a = P.ground(x * T - camX, yw, r0 - hh), b = P.ground((x + 1) * T - camX, yw, r0 - hh); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); }
          g.stroke();
          if (!under && torchAt(map, x, y)) {
            const f = P.ground(x * T + T / 2 - camX, yw, 2 * hw - Math.min(WH * 0.6, 110));
            const flick = 1 + 0.08 * Math.sin(time * 9 + x * 31 + y) + 0.05 * Math.sin(time * 15.3 + x * 7);
            g.save();
            g.globalCompositeOperation = 'lighter';
            g.translate(f.x + Math.sin(time * 2.3 + x) * 1.2 * f.s, f.y);
            g.scale(1, 2.6);
            const R = 14 * f.s * flick;
            const rg = g.createRadialGradient(0, 0, 0, 0, 0, R);
            rg.addColorStop(0, 'rgba(255,200,230,0.75)');
            rg.addColorStop(0.35, 'rgba(255,140,200,0.4)');
            rg.addColorStop(1, 'rgba(255,120,190,0)');
            g.fillStyle = rg;
            g.fillRect(-R, -R, R * 2, R * 2);
            g.restore();
          }
        }
      }
      // 3. キャラ（水面で上下に折り返す。奥の子から）
      const near = units.filter((d) => d.fx + camX > p.x0 - T * 0.9 && d.fx + camX < p.x1 + T * 0.9 && d.fy + camYt > p.y0 - T * 3.2 && d.fy + camYt < p.y1 + T * 0.6 && Math.abs(d.hf - base) < RH * 1.5);
      near.sort((a, b) => a.fy - b.fy);
      for (const d of near) {
        const qr = P.ground(d.fx, d.fy, 2 * hw - d.hf);
        if (qr.z != null && qr.z <= 1) continue;
        g.save();
        g.globalAlpha *= p.rect ? 0.55 : 0.62;
        const wob = Math.sin(time * (p.rect ? 3.1 : 2.2) + p.seed * 9 + d.fy * 0.02) * (p.rect ? 1.6 : 0.8) * qr.s;
        g.translate(qr.x + wob, qr.y);
        g.scale(qr.s, -qr.s * 0.94);
        g.translate(-qr.x, -qr.y);
        d.v.x = qr.x; d.v.y = qr.y;
        d.v.noShadow = true;
        try { d.v.draw(g); } finally { d.v.noShadow = false; }
        g.restore();
      }
    }
    // 4. 水の色（映りこみを沈める）・ゆらぐ照りの筋
    g.fillStyle = `rgba(${look.water},${p.rect ? 0.12 : 0.16})`;
    g.fillRect(bx0, by0, bx1 - bx0, bh);
    g.save();
    g.globalCompositeOperation = 'lighter';
    if (p.rect) {
      // 流れる水：流れの向きに、明るい筋がゆっくり流れる（水槽は、ゆらぐだけ）
      const flow = p.flow;
      const ew = p.axis === 'ew';
      const len = ew ? p.x1 - p.x0 : p.y1 - p.y0;
      const wid = ew ? p.y1 - p.y0 : p.x1 - p.x0;
      for (let k = 0; k < Math.max(6, Math.round(len / T) * 4); k++) {
        const lane = (0.15 + 0.7 * tileHash(k, Math.round(p.seed * 99), 9231)) * wid;
        const sp = flow ? 26 + 18 * tileHash(k, 7, 9232) : 0;
        const along = (((tileHash(k, 3, 9233) * len + time * sp) % len) + len) % len;
        const sl = T * (0.25 + 0.3 * tileHash(k, 5, 9234));
        const a = (0.14 + 0.1 * Math.sin(time * 1.7 + k * 1.3)) * (flow ? 1 : 0.7);
        const wx0 = ew ? p.x0 + along : p.x0 + lane, wy0 = ew ? p.y0 + lane : p.y0 + along;
        const qa = P.ground(wx0 - camX, wy0 - camYt, hw), qb = P.ground((ew ? wx0 + sl : wx0) - camX, (ew ? wy0 : wy0 + sl) - camYt, hw);
        g.strokeStyle = `rgba(255,232,250,${a.toFixed(3)})`;
        g.lineWidth = Math.max(1, 1.3 * qa.s);
        g.beginPath(); g.moveTo(qa.x, qa.y); g.lineTo(qb.x, qb.y); g.stroke();
      }
    } else {
      for (let k = 0; k < 3; k++) {
        const yy = top.y + (bot.y - top.y) * (0.2 + 0.25 * k) + Math.sin(time * 0.9 + k * 2 + p.seed * 5) * 1.5;
        g.fillStyle = `rgba(255,230,250,${(0.05 + 0.03 * Math.sin(time * 1.3 + k)).toFixed(3)})`;
        g.fillRect(bx0 + (bx1 - bx0) * (0.15 + 0.1 * k), yy, (bx1 - bx0) * (0.4 - 0.08 * k), Math.max(1, top.s * 1.2));
      }
    }
    g.restore();
    // 5. 波紋（歩いた所・天井からのしずく）。水たまりだけ
    if (!p.rect) {
      const drip = (time + p.seed * 7) % p.drip;
      const rs = ripples.filter((r) => r.x > p.x0 - T && r.x < p.x1 + T && r.y > p.y0 - T && r.y < p.y1 + T && time >= r.t0);
      if (drip < 1.4) {
        const n = Math.floor((time + p.seed * 7) / p.drip);
        const b = p.blobs[0];
        rs.push({ x: p.cx + (tileHash(n, p.tx, 9501) - 0.5) * b.rx * 1.2, y: p.cy + (tileHash(p.ty, n, 9502) - 0.5) * b.ry * 1.2, t0: time - drip, big: false });
      }
      for (const r of rs) {
        const age = time - r.t0;
        for (let w = 0; w < (r.big ? 3 : 2); w++) {
          const a2 = age - w * 0.22;
          if (a2 <= 0) continue;
          const R = (r.big ? T * 0.75 : T * 0.45) * Math.min(1, a2 / 1.1) ** 0.7;
          const al = (r.big ? 0.55 : 0.4) * Math.max(0, 1 - a2 / 1.25) * (1 - w * 0.25);
          if (al <= 0.01) continue;
          g.strokeStyle = `rgba(255,226,246,${al.toFixed(3)})`;
          g.lineWidth = Math.max(1, 1.3 * top.s);
          g.beginPath();
          for (let k = 0; k <= 20; k++) {
            const a = (k / 20) * Math.PI * 2;
            const q = P.ground(r.x + Math.cos(a) * R - camX, r.y + Math.sin(a) * R * 0.9 - camYt, hw);
            if (k === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y);
          }
          g.stroke();
        }
      }
    }
    g.restore();
    // 6. ふちの光（遠い側の水ぎわに、細い照り）
    g.save();
    if (fade < 1) g.globalAlpha *= fade;
    g.strokeStyle = 'rgba(255,232,250,0.22)';
    g.lineWidth = Math.max(1, top.s);
    g.beginPath();
    if (p.rect) {
      const a = P.ground(p.x0 - camX, p.y0 - camYt + 1, hw), b = P.ground(p.x1 - camX, p.y0 - camYt + 1, hw);
      g.moveTo(a.x, a.y); g.lineTo(b.x, b.y);
    } else {
      const b = p.blobs[0];
      for (let k = 0; k <= 12; k++) {
        const a = Math.PI + (k / 12) * Math.PI * 0.95 + 0.05;
        const q = P.ground(p.cx + b.dx + Math.cos(a) * b.rx * 0.98 - camX, p.cy + b.dy + Math.sin(a) * b.ry * 0.98 - camYt, hw);
        if (k === 0) g.moveTo(q.x, q.y); else g.lineTo(q.x, q.y);
      }
    }
    g.stroke();
    g.restore();
    if (p.rect && look.hot) hotSteam(g, P, p, camX, camYt, hw, time, fade);
  }
}
/**
 * 外の水たまりの映りこみ（2026-12-18。ステージ 2）：夜空（遠い側ほど濃く・星のまたたき・月の照り）と、奥の木の影（幹と梢が、さかさに）。
 *   ctx.treeAt：木の立つマスか（ui/meadow3d.js）。水面の形で切りぬいた中で呼ぶ
 */
function outdoorReflect(g, ctx, p, hw, bx0, bx1, top, bot) {
  const { map, P, T, camX, camYt, time } = ctx;
  if (ctx.look?.city) { cityReflect(g, ctx, p, hw, bx0, bx1, top, bot); return; }
  const sky = g.createLinearGradient(0, top.y, 0, bot.y);
  sky.addColorStop(0, 'rgba(52,46,112,0.6)');
  sky.addColorStop(0.6, 'rgba(30,26,70,0.34)');
  sky.addColorStop(1, 'rgba(16,12,40,0.16)');
  g.fillStyle = sky;
  g.fillRect(bx0, top.y - 4, bx1 - bx0, bot.y - top.y + 8);
  // 奥の木の影（水たまりの北 1〜4 行の木）
  if (ctx.treeAt) {
    const txa = Math.floor(p.x0 / T) - 1, txb = Math.floor((p.x1 - 1) / T) + 1;
    for (let y = Math.floor(p.y0 / T) - 4; y <= Math.floor(p.y0 / T) - 1; y++) for (let x = txa; x <= txb; x++) {
      if (y < 0 || !ctx.treeAt(map, x, y)) continue;
      const wx = (x + 0.5 + (tileHash(x, y, 71) - 0.5) * 0.5) * T - camX, wy = (y + 0.8) * T - camYt;
      const a = P.ground(wx, wy, 2 * hw), b = P.ground(wx, wy, 2 * hw - 70), c = P.ground(wx, wy, 2 * hw - 150);
      if (a.z != null && a.z <= 1) continue;
      g.fillStyle = 'rgba(6,12,10,0.5)';
      const tw = 6 * a.s;
      g.beginPath(); g.moveTo(a.x - tw, a.y); g.lineTo(a.x + tw, a.y); g.lineTo(b.x + tw * 0.7, b.y); g.lineTo(b.x - tw * 0.7, b.y); g.closePath(); g.fill();
      g.beginPath(); g.ellipse(c.x, c.y, T * 0.85 * c.s, T * 0.6 * c.s, 0, 0, Math.PI * 2); g.fill();
    }
  }
  // 星のまたたき・月の照り
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 5; k++) {
    const u = tileHash(k, Math.round(p.seed * 97), 9611), v = tileHash(Math.round(p.seed * 53), k, 9612);
    const q = P.ground(p.x0 + (p.x1 - p.x0) * u - camX, p.y0 + (p.y1 - p.y0) * v * 0.7 - camYt, hw);
    const tw = 0.5 + 0.5 * Math.sin(time * (1.3 + k * 0.4) + k * 2 + p.seed * 9);
    g.fillStyle = 'rgba(230,236,255,' + (0.25 + 0.5 * tw).toFixed(3) + ')';
    g.fillRect(q.x - 0.8, q.y - 0.8, 1.6, 1.6);
  }
  const m = P.ground(p.x0 + (p.x1 - p.x0) * (0.3 + 0.4 * tileHash(3, Math.round(p.seed * 31), 9613)) - camX, p.y0 + (p.y1 - p.y0) * 0.3 - camYt, hw);
  const R = T * 0.5 * m.s;
  const mg = g.createRadialGradient(m.x, m.y, 0, m.x, m.y, R);
  mg.addColorStop(0, 'rgba(240,236,255,0.32)');
  mg.addColorStop(1, 'rgba(240,236,255,0)');
  g.fillStyle = mg;
  g.beginPath(); g.ellipse(m.x, m.y, R, R * 0.45, 0, 0, Math.PI * 2); g.fill();
  g.restore();
}
/**
 * 夜の街の映りこみ（2026-12-18。ステージ 3）：もやった桃色の夜空・奥の建物の影（さかさ）・窓の明かりとネオンの色が、縦ににじんで映る。
 *   雨の水たまりは、ときどき雨粒の波紋（ripple は drawPuddleReflections の しずく）
 */
function cityReflect(g, ctx, p, hw, bx0, bx1, top, bot) {
  const { map, P, T, camX, camYt, time } = ctx;
  const sky = g.createLinearGradient(0, top.y, 0, bot.y);
  sky.addColorStop(0, 'rgba(90,40,110,0.55)');
  sky.addColorStop(0.6, 'rgba(50,24,76,0.32)');
  sky.addColorStop(1, 'rgba(20,10,40,0.14)');
  g.fillStyle = sky;
  g.fillRect(bx0, top.y - 4, bx1 - bx0, bot.y - top.y + 8);
  const NEON = ['255,90,200', '120,200,255', '255,200,90', '190,120,255'];
  const txa = Math.floor(p.x0 / T) - 1, txb = Math.floor((p.x1 - 1) / T) + 1;
  const WH = ctx.WH ?? 128;
  for (let y = Math.floor(p.y0 / T) - 4; y <= Math.floor(p.y0 / T) - 1; y++) for (let x = txa; x <= txb; x++) {
    if (y < 0 || x < 0 || x >= map.w || y + 1 >= map.h) continue;
    const i = y * map.w + x;
    if (map.tiles[i] !== TILE.WALL || map.deco[i] || (map.height && map.height[i] < 0)) continue;
    if (map.tiles[i + map.w] === TILE.WALL) continue;   // 通りに面した建物の面だけ
    const yw = (y + 1) * T - camYt;
    const q0 = P.ground(x * T - camX, yw, 2 * hw), q1 = P.ground((x + 1) * T - camX, yw, 2 * hw);
    const q2 = P.ground((x + 1) * T - camX, yw, 2 * hw - WH), q3 = P.ground(x * T - camX, yw, 2 * hw - WH);
    if (q0.z != null && q0.z <= 1) continue;
    g.fillStyle = 'rgba(14,8,24,0.6)';
    g.beginPath(); g.moveTo(q0.x, q0.y); g.lineTo(q1.x, q1.y); g.lineTo(q2.x, q2.y); g.lineTo(q3.x, q3.y); g.closePath(); g.fill();
    // 窓の明かり・ネオン：縦ににじむ
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 2; k++) {
      if (tileHash(x * 3 + k, y, 9621) > 0.75) continue;
      const col = NEON[Math.floor(tileHash(x, y + k, 9622) * NEON.length)];
      const u = 0.2 + 0.6 * tileHash(x, k, 9623);
      const hgt = WH * (0.3 + 0.5 * tileHash(k, x + y, 9624));
      const c = P.ground(x * T + T * u - camX, yw, 2 * hw - hgt);
      const flick = 0.75 + 0.25 * Math.sin(time * (1.1 + k * 0.7) + x * 3 + y);
      const rw = T * 0.16 * c.s, rh = T * 0.5 * c.s;
      const gr = g.createLinearGradient(0, c.y - rh, 0, c.y + rh);
      gr.addColorStop(0, `rgba(${col},0)`);
      gr.addColorStop(0.5, `rgba(${col},${(0.62 * flick).toFixed(3)})`);
      gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr;
      g.fillRect(c.x - rw, c.y - rh, rw * 2, rh * 2);
    }
    g.restore();
  }
}
/** 地下の湯の湯気（水面から、やわらかい白桃色のかたまりが、ゆらぎながら上って消える） */
function hotSteam(g, P, p, camX, camYt, hw, time, fade) {
  const n = Math.max(4, Math.round(((p.x1 - p.x0) * (p.y1 - p.y0)) / (48 * 48)) * 3);
  g.save();
  if (fade < 1) g.globalAlpha *= fade;
  for (let k = 0; k < n; k++) {
    const per = 4 + 3 * tileHash(k, 1, 9261);
    const ph = ((time + tileHash(k, 2, 9262) * per) % per) / per;   // 0 → 1：上りながら消える
    const wx = p.x0 + (p.x1 - p.x0) * tileHash(k, 3, 9263) + Math.sin(time * 0.6 + k) * 6;
    const wy = p.y0 + (p.y1 - p.y0) * tileHash(k, 4, 9264);
    const q = P.ground(wx - camX, wy - camYt, hw + ph * 70);
    if (q.z != null && q.z <= 1) continue;
    const R = (10 + 18 * ph) * q.s;
    const al = 0.26 * Math.sin(ph * Math.PI);
    const rg = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, R);
    rg.addColorStop(0, `rgba(255,236,246,${al.toFixed(3)})`);
    rg.addColorStop(1, 'rgba(255,236,246,0)');
    g.fillStyle = rg;
    g.fillRect(q.x - R, q.y - R, R * 2, R * 2);
  }
  g.restore();
}

/**
 * 水路・水槽の水面の絵（真上から・T × T・毎フレーム）。暗い水に、底のゆらめき。流れは描かない（流れの筋は映りこみの中で）
 *   使い回しのキャンバス（persp.flat ですぐに貼る）
 */
let waterCv = null;
export function waterCapArt(look, T, x, y, time) {
  if (!canMake()) return null;
  waterCv ??= document.createElement('canvas');
  if (waterCv.width !== T) { waterCv.width = T; waterCv.height = T; }
  const g = waterCv.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0);
  const wc = look.waterCap ?? ['#2c3a6e', '#33306a', '#241c4c'];
  const gr = g.createLinearGradient(0, 0, 0, T);
  gr.addColorStop(0, wc[0]);
  gr.addColorStop(0.5, wc[1]);
  gr.addColorStop(1, wc[2]);
  g.fillStyle = gr;
  g.fillRect(0, 0, T, T);
  // 水底のゆらめく光（となりのマスとつながるよう、ワールドの座標で）
  for (let k = 0; k < 5; k++) {
    const wx = x * T + ((tileHash(x, y, 9241 + k) * T + Math.sin(time * 0.7 + k) * 6) % T);
    const wy = y * T + tileHash(y, x, 9246 + k) * T + Math.cos(time * 0.6 + k * 2) * 4;
    const R = T * (0.18 + 0.12 * tileHash(k, x, 9251));
    const rg = g.createRadialGradient(wx - x * T, wy - y * T, 0, wx - x * T, wy - y * T, R);
    rg.addColorStop(0, `rgba(${look.caustic ?? '170,200,255'},${(0.16 + 0.07 * Math.sin(time * 1.3 + k + x)).toFixed(3)})`);
    rg.addColorStop(1, `rgba(${look.sheen},0)`);
    g.fillStyle = rg;
    g.fillRect(0, 0, T, T);
  }
  return waterCv;
}

// ---------------- 光の差しこみ ----------------
/** 床の光だまり（床の絵に。足し合わせ） */
export function drawShaftPools(g, map, look, T, xa, xb, ya, yb, time) {
  if (!canMake() || !look) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  for (const s of shaftsOf(map, look, T)) {
    if (s.under || !inView(s, xa, xb, ya, yb) || !map.explored[s.ty * map.w + s.tx]) continue;
    const vis = map.visible[s.ty * map.w + s.tx] ? 1 : 0.4;
    const br = (0.9 + 0.1 * Math.sin(time * 0.35 + s.seed)) * vis;
    const w = s.w * 0.62, d = s.d * 0.62;
    const col = beamOf(map, look, s);
    g.save();
    g.translate(s.wx, s.wy);
    g.scale(1, d / w);
    const R = w * 2.1;   // 2026-12-24：まわりの石に、広くやわらかく照り返す
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, R);
    gr.addColorStop(0, `rgba(${col},${(0.34 * br).toFixed(3)})`);
    gr.addColorStop(0.35, `rgba(${col},${(0.2 * br).toFixed(3)})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(-R, -R, R * 2, R * 2);
    g.restore();
    if (!look.stained) {   // 光の落ちた形（天井の割れ目・窓の形。ふちは少しぼける）。光の向きへ、ななめにのびる
      const pa = poolArt(look.shaftBars ? 'bars' : look.outdoor ? 'leaf' : 'crack', Math.floor(s.seed) % 3, col);
      const sk = -(s.lean.x / Math.max(1, Math.abs(s.lean.y))) * 0.55;
      g.save();
      g.imageSmoothingEnabled = true;
      g.translate(s.wx, s.wy);
      g.transform(1, 0, sk, 1, 0, 0);
      g.globalAlpha = 0.62 * br;
      g.drawImage(pa, -w * 1.5, -d * 1.55, w * 3, d * 3.1);
      g.restore();
    }
    if (look.stained && look.beams) {   // 礼拝堂のステンドグラス（2026-12-18）：床の光だまりに、ひし形の色ガラスの模様と、鉛の線
      g.save();
      g.beginPath(); g.ellipse(s.wx, s.wy, w * 0.98, d * 0.98, 0, 0, Math.PI * 2); g.clip();
      const cell = w * 0.42;
      for (let j = -3; j <= 3; j++) for (let k2 = -3; k2 <= 3; k2++) {
        const px = s.wx + (j + (k2 % 2 ? 0.5 : 0)) * cell, py = s.wy + k2 * cell * (d / w) * 0.5;
        const c = look.beams[Math.abs(j * 3 + k2 * 5 + Math.floor(s.seed)) % look.beams.length];
        g.fillStyle = `rgba(${c},${(0.2 * br).toFixed(3)})`;
        g.beginPath(); g.moveTo(px, py - cell * 0.5 * (d / w)); g.lineTo(px + cell * 0.5, py); g.lineTo(px, py + cell * 0.5 * (d / w)); g.lineTo(px - cell * 0.5, py); g.closePath(); g.fill();
      }
      g.globalCompositeOperation = 'source-over';
      g.strokeStyle = `rgba(10,4,20,${(0.28 * br).toFixed(3)})`;
      g.lineWidth = 1.2;
      for (let j = -4; j <= 4; j++) { g.beginPath(); g.moveTo(s.wx + j * cell - w, s.wy - d); g.lineTo(s.wx + j * cell + w, s.wy + d); g.moveTo(s.wx + j * cell + w, s.wy - d); g.lineTo(s.wx + j * cell - w, s.wy + d); g.stroke(); }
      g.restore();
    }
  }
  g.restore();
}

/** 光の色（2026-12-24）：色ガラスは、その色。ほかは、その階の時刻の光（map.light）、無ければマップの表の色 */
const beamOf = (map, look, s) => s.beam ?? map.light?.beam ?? look.beam;
/** 床に落ちた光の形（96×64。白に近い光の色。ふちはぼける）：crack 天井の割れ目・bars 鉄格子の窓・leaf 梢のすき間 */
function poolArt(kind, v, col) {
  return art(`pool:${kind}:${v}:${col}`, 96, 64, (g) => {
    const soft = (paint) => { for (const [b, a] of [[5, 0.35], [2, 0.75]]) { g.save(); g.filter = `blur(${b}px)`; g.globalAlpha = a; g.fillStyle = `rgb(${col})`; paint(); g.restore(); } };
    if (kind === 'bars') soft(() => { for (let j = 0; j < 4; j++) { g.fillRect(21 + j * 14, 15, 10, 15); g.fillRect(21 + j * 14, 34, 10, 15); } });
    else if (kind === 'leaf') soft(() => { for (let k = 0; k < 11; k++) { g.beginPath(); g.ellipse(48 + (tileHash(k, v, 9651) - 0.5) * 54, 32 + (tileHash(v, k, 9652) - 0.5) * 30, 4 + 9 * tileHash(k, v, 9653), 3 + 5 * tileHash(k, v, 9654), tileHash(k, 2, 9655) * 3, 0, Math.PI * 2); g.fill(); } });
    else soft(() => { g.beginPath(); for (let k = 0; k < 11; k++) { const a = (k / 11) * Math.PI * 2; const r = 0.72 + 0.34 * tileHash(k, v, 9656); const x = 48 + Math.cos(a) * 27 * r, y = 32 + Math.sin(a) * 17 * r; if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); g.fill(); });
  });
}
/**
 * 光の柱の絵（64×128。上が濃く、下へ消える・左右のふちはぼける・中に、ほこりの濃淡の筋）。bars：鉄格子のすき間ごとの筋
 */
function beamArt(kind, v, col) {   // GPU は、なめらかに引きのばさない（ui/glScene.js は、画素をそのまま写す）ので、2D の 2 倍の細かさで
  return art(`beam:${kind}:${v}:${col}`, BEAM_W, BEAM_H, (g, w = BEAM_W, h = BEAM_H) => {
    for (let x = 0; x < w; x++) {
      const u = (x + 0.5) / w;
      const e = Math.min(1, u / 0.3, (1 - u) / 0.3);
      let a = e * e * (3 - 2 * e);
      if (kind === 'bars') a *= 0.35 + 0.65 * Math.max(0, Math.sin(u * Math.PI * 8 - 0.4)) ** 0.7;
      else a *= 0.62 + 0.24 * Math.sin(u * 17 + v * 2) + 0.2 * Math.sin(u * 39 + v * 5);
      const gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, `rgba(${col},0)`);   // 上の口：闇からにじみ出る（前は、横一文字に切れていた）
      gr.addColorStop(0.1, `rgba(${col},${(a * 0.72).toFixed(3)})`);
      gr.addColorStop(0.5, `rgba(${col},${(a * 0.4).toFixed(3)})`);
      gr.addColorStop(0.85, `rgba(${col},${(a * 0.2).toFixed(3)})`);
      gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr;
      g.fillRect(x, 0, 1, h);
    }
  });
}

const BEAM_W = 128, BEAM_H = 256;
/** まるい光（真ん中が濃く、ふちで消える。createRadialGradient の 0 → R と同じ）：GPU で貼る用 */
function glowArt(col) {
  return art(`shaftGlow:${col}`, 128, 128, (g) => {
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, `rgba(${col},1)`);
    rg.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = rg;
    g.fillRect(0, 0, 128, 128);
  });
}

/** その行に、光の柱があるか */
export function shaftRowHas(map, look, T, y, under = false) {
  return look ? shaftsOf(map, look, T).some((s) => s.ty === y && s.under === under) : false;
}
/**
 * 光の柱（行ごと。その行の壁のあと、キャラの前）：天井の割れ目（高さ Hc）から床の光だまりへ、斜めの光。
 *   体積：上の口と床の口を結んだ外形を、足し合わせで淡く。中に細い筋が数本（ゆっくり明るさが変わる）・舞うほこり
 */
export function drawShaftRow(g, ctx, y) {
  const { map, look, P, T, camX, camYt, time, WH } = ctx;
  if (!canMake() || !look) return;
  const under = Boolean(ctx.under);
  const RH = ctx.RH ?? 30;
  // 2026-12-25：地上の柱は、壁といっしょに GPU へためる（前は、柱のある行ごとに、ためた壁を画面いっぱいに貼ってから、2D で描いていた。1 コマ 2 回）。
  //   地下の柱（床の光だまり・格子の影の縞）は、2D のまま
  const gl = !under && glPlates();
  if (!gl) glSceneFlush(g); else glFx();
  for (const s of shaftsOf(map, look, T)) {
    if (s.ty !== y || s.under !== under || !map.explored[s.ty * map.w + s.tx]) continue;
    // 光の口（天井。地下は、地上の床の高さの格子）と、光が落ちる面（床・水面）の高さ
    const hb = s.lv * RH - (map.deco[s.ty * map.w + s.tx] === 10 ? WATER_DROP : 0);
    const Hc = s.under ? 0 : WH * 1.08 * (look.shaftTop ?? 1);   // shaftTop：森の梢のすき間（2026-12-18）
    const vis = map.visible[s.ty * map.w + s.tx] ? 1 : 0.35;
    // 主人公が光の柱のなか・すぐ後ろにいるときは、薄く（姿が白くかすまないように。2026-12-24）
    const hd = ctx.hero && ctx.hero.y < s.ty + 0.6 && ctx.hero.y > s.ty - 3.5 ? Math.abs(ctx.hero.x + 0.5 - s.wx / T) : 9;
    const fade = (ctx.fade ? ctx.fade(y) : 1) * vis * (0.16 + 0.84 * Math.max(0, Math.min(1, (hd - 1) / 1.2)));
    if (fade <= 0) continue;
    const tcx = s.wx + s.lean.x, tcy = s.wy + s.lean.y;
    const G = (wx, wy, h) => P.ground(wx - camX, wy - camYt, h);
    const corner = (u, v, k) => {   // k：0 天井・1 床
      const w = s.w * (0.5 + 0.12 * k), d = s.d * (0.5 + 0.12 * k);
      const cx = tcx + (s.wx - tcx) * k, cy = tcy + (s.wy - tcy) * k;
      return G(cx + (u - 0.5) * 2 * w, cy + (v - 0.5) * 2 * d, hb + (Hc - hb) * (1 - k));
    };
    const pts = [];
    for (const k of [0, 1]) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) pts.push(corner(u, v, k));
    if (pts.some((q) => q.z != null && q.z <= 1)) continue;
    const top = G(tcx, tcy, Hc), bot = G(s.wx, s.wy, hb);
    const br = (0.85 + 0.15 * Math.sin(time * 0.35 + s.seed)) * fade * (s.under ? 0.6 : 1);   // 地下の格子からの光は、細く淡く
    g.save();
    g.globalCompositeOperation = 'lighter';
    if (s.under) {
      // 地下：床（水面）の光だまりは、ここで（地下の床は、床の絵に描かないので）。格子の影の縞も
      const N = 20;
      const rx = s.w * 0.75, ry = s.d * 0.75;
      g.beginPath();
      for (let j = 0; j <= N; j++) { const a = (j / N) * Math.PI * 2; const q = G(s.wx + Math.cos(a) * rx, s.wy + Math.sin(a) * ry, hb); if (j) g.lineTo(q.x, q.y); else g.moveTo(q.x, q.y); }
      g.closePath();
      const pg = g.createRadialGradient(bot.x, bot.y, 0, bot.x, bot.y, rx * bot.s * 1.1);
      pg.addColorStop(0, `rgba(${beamOf(map, look, s)},${(0.3 * br).toFixed(3)})`);
      pg.addColorStop(1, `rgba(${beamOf(map, look, s)},0)`);
      g.fillStyle = pg;
      g.fill();
      g.save();
      g.clip();
      g.globalCompositeOperation = 'source-over';
      g.fillStyle = `rgba(10,0,24,${(0.18 * br).toFixed(3)})`;
      for (let j = -2; j <= (look.outdoor ? -3 : 2); j++) {   // 格子の影（草原のほら穴は、根のすき間から差すので格子は無し。2026-12-18）
        const a = G(s.wx + j * rx * 0.36, s.wy - ry, hb), b = G(s.wx + j * rx * 0.36, s.wy + ry, hb);
        const bw = Math.max(1, 2.2 * bot.s);
        g.beginPath(); g.moveTo(a.x - bw, a.y); g.lineTo(a.x + bw, a.y); g.lineTo(b.x + bw, b.y); g.lineTo(b.x - bw, b.y); g.closePath(); g.fill();
      }
      g.restore();
    }
    // 2026-12-24：前は、くっきりした外形を塗った「ガラスの筒」に見えた。ふちのぼけた光の絵を、上の口から床へ、ななめに貼る（広い淡い光 ＋ 中の濃い光 ＋ ゆっくり動く筋）
    const bars = look.shaftBars && !s.under;
    const kind = bars ? 'bars' : 'soft';
    const shaft = (im, u0, u1, a) => {
      if (a <= 0.004) return;
      const tl = corner(u0, 0.5, 0), tr = corner(u1, 0.5, 0), bl = corner(u0, 0.5, 1), br2 = corner(u1, 0.5, 1);
      const m0 = { x: (tl.x + tr.x) / 2, y: (tl.y + tr.y) / 2 }, m1 = { x: (bl.x + br2.x) / 2, y: (bl.y + br2.y) / 2 };
      const wd = ((tr.x - tl.x) + (br2.x - bl.x)) / 2;
      if (gl) {
        glQuad(im, { x: m0.x - wd / 2, y: m0.y }, { x: m0.x + wd / 2, y: m0.y }, { x: m1.x + wd / 2, y: m1.y }, { x: m1.x - wd / 2, y: m1.y }, 0, 0, BEAM_W, BEAM_H, [1, 1, 1, Math.min(1, a)], 'light');
        return;
      }
      g.save();
      g.globalAlpha = Math.min(1, a);
      g.imageSmoothingEnabled = true;
      g.transform(wd / BEAM_W, 0, (m1.x - m0.x) / BEAM_H, (m1.y - m0.y) / BEAM_H, m0.x - wd / 2, m0.y);
      g.drawImage(im, 0, 0);
      g.restore();
    };
    const glow = (x, y1, R, col, a) => {
      if (gl) { glQuad(glowArt(col), { x: x - R, y: y1 - R }, { x: x + R, y: y1 - R }, { x: x + R, y: y1 + R }, { x: x - R, y: y1 + R }, 0, 0, 128, 128, [1, 1, 1, a], 'light'); return; }
      const rg = g.createRadialGradient(x, y1, 0, x, y1, R);
      rg.addColorStop(0, `rgba(${col},${a.toFixed(3)})`);
      rg.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = rg;
      g.fillRect(x - R, y1 - R, R * 2, R * 2);
    };
    const bc = beamOf(map, look, s);
    const v = Math.floor(s.seed) % 3;
    shaft(beamArt('soft', v, bc), -0.65, 1.65, 0.3 * br);
    shaft(beamArt(kind, v, bc), -0.12, 1.12, 0.62 * br);
    if (!bars) for (let k = 0; k < 2; k++) { const c0 = 0.5 + 0.34 * Math.sin(time * (0.11 + 0.05 * k) + k * 2.6 + s.seed); shaft(beamArt('soft', (v + k + 1) % 3, '255,244,248'), c0 - 0.14, c0 + 0.14, (0.16 + 0.07 * Math.sin(time * (0.4 + 0.2 * k) + s.seed)) * br); }
    // 湯気の中の光（霧の浴場）：光の中を、やわらかい湯気のかたまりが、ゆっくり上る
    if (look.mist && !s.under) {
      for (let k = 0; k < 9; k++) {
        const per = 6 + 4 * tileHash(k, s.tx, 9621);
        const kk = 1 - ((time + tileHash(k, 1, 9622) * per) % per) / per;   // 下から上へ
        const c0 = corner(0.2 + 0.6 * tileHash(k, s.ty, 9623) + 0.08 * Math.sin(time * 0.4 + k), 0.3 + 0.4 * tileHash(s.ty, k, 9624), kk);
        const R = (14 + 12 * tileHash(k, 5, 9625)) * c0.s;
        const al = 0.12 * Math.sin(kk * Math.PI) * br;
        if (al <= 0.01) continue;
        glow(c0.x, c0.y, R, '255,240,248', al);
      }
    }
    // 舞うほこり（光の中だけ、ゆっくり漂う）
    for (let k = 0; k < (look.dust ?? 22); k++) {
      const u = tileHash(k, s.tx, 9611), v = tileHash(s.ty, k, 9612);
      const sp = 0.012 + 0.02 * tileHash(k, k, 9613);
      const kk = ((tileHash(k, 3, 9614) + time * sp) % 1 + 1) % 1;   // 上から下へ、ゆっくり
      const uu = u + 0.06 * Math.sin(time * 0.5 + k);
      const vv = v + 0.06 * Math.cos(time * 0.43 + k * 1.3);
      const c0 = corner(uu, vv, kk);
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(time * (0.8 + 0.6 * u) + k));
      const edge = Math.min(1, kk / 0.12, (1 - kk) / 0.12);
      const al = 0.6 * tw * edge * br;
      if (al <= 0.02) continue;
      const r = Math.max(0.8, 1.4 * c0.s);
      const l = c0.x - r / 2, t = c0.y - r / 2;
      if (gl) { glQuad(null, { x: l, y: t }, { x: l + r, y: t }, { x: l + r, y: t + r }, { x: l, y: t + r }, 0, 0, 0, 0, [1, 0.965, 0.988, al], 'light'); continue; }
      g.fillStyle = `rgba(255,246,252,${al.toFixed(3)})`;
      g.fillRect(l, t, r, r);
    }
    // 天井の割れ目（窓）の光
    glow(top.x, top.y, 26 * top.s, '255,246,252', 0.45 * br);
    g.restore();
  }
}
/** 明かりの地図に足す光（床の光だまり・光の柱のなか）。at(wx, wy, h)：画面の点 */
export function shaftLights(map, look, T, xa, xb, ya, yb, at, k, WH, under = false, RH = 30) {
  const out = [];
  if (!look) return out;
  for (const s of shaftsOf(map, look, T)) {
    if (s.under !== Boolean(under) || !inView(s, xa, xb, ya, yb) || !map.explored[s.ty * map.w + s.tx]) continue;
    const vis = map.visible[s.ty * map.w + s.tx] ? 1 : 0.4;
    const hb = s.lv * RH;
    const Hc = s.under ? 0 : WH * 1.08 * (look.shaftTop ?? 1);   // shaftTop：森の梢のすき間（2026-12-18）
    const f = at(s.wx, s.wy, hb);
    const bc = beamOf(map, look, s);
    out.push({ x: f.x, y: f.y, r: s.w * 2.4 * f.s * k, ry: s.d * 2.2 * f.s * k, i: 0.95 * vis, col: bc, glow: 0.12 * vis });
    out.push({ x: f.x, y: f.y - T * 0.3 * f.s * k, r: T * 4.2 * f.s * k, ry: T * 2.4 * f.s * k, i: 0.26 * vis, col: bc, glow: 0.03 * vis });   // 2026-12-24：まわりへの照り返し
    for (const t of [0.25, 0.5, 0.75]) {   // 光の柱のなか（柱そのものが、闇に沈まないように）
      const m = at(s.wx + s.lean.x * t, s.wy + s.lean.y * t, hb + (Hc - hb) * t);
      out.push({ x: m.x, y: m.y, r: s.w * 1.3 * m.s * k, i: 0.5 * vis, col: bc, glow: 0 });
    }
  }
  return out;
}

// ---------------- 古い鏡 ----------------
const MIRROR = { inset: 0.15, h0: 30, h1: 168, arch: 0.5 };
/** 鏡のガラスの外形（壁の面の上の点の列。ワールド：x・高さ） */
function glassOutline(x0, x1, h0, h1, grow = 0) {
  const ax = x0 - grow, bx = x1 + grow;
  const r = (bx - ax) / 2;
  const hs = h1 - r * 0.9 + grow;
  const pts = [[ax, h0 - grow], [bx, h0 - grow], [bx, hs]];
  for (let k = 1; k < 14; k++) {
    const a = (k / 14) * Math.PI;
    pts.push([ax + r + Math.cos(a) * r, hs + Math.sin(a) * r * 0.9]);
  }
  pts.push([ax, hs]);
  return pts;
}
/**
 * 壁の鏡（壁を描いたあと）。ctx：{ map, P, T, camX, camY, camYt, time, units, alpha, dim, heroLight }
 *   鏡の面（壁の南の面）で、前のキャラを前後に折り返して写す（奥ほど小さく・左右逆）
 */
/** 壁の鏡に映るキャラ（鏡の面 ymR で前後に折り返す。鏡から遠い子＝鏡の奥の子から。左右逆）。cx：鏡のまん中（カメラからの座標） */
function reflectUnits(g, P, T, units, ymR, cx, spread = 1.2) {
  const near = units.filter((d) => d.fy > ymR - T * 0.2 && d.fy < ymR + T * 6.5 && Math.abs(d.fx - cx) < T * (spread + (d.fy - ymR) / T * 0.45));
  near.sort((a, b) => b.fy - a.fy);
  for (const d of near) {
    const qm = P.ground(d.fx, 2 * ymR - d.fy, 0);
    if (qm.z != null && qm.z <= 1) continue;
    g.save();
    g.globalAlpha *= 0.82;
    g.translate(qm.x, qm.y);
    g.scale(-qm.s, qm.s);
    g.translate(-qm.x, -qm.y);
    d.v.x = qm.x; d.v.y = qm.y;
    d.v.noShadow = true;
    try { d.v.draw(g); } finally { d.v.noShadow = false; }
    g.restore();
    if (d.unit.kind === 'hero') {   // 主人公の手もとの明かりも映る
      const R = 40 * qm.s;
      g.save();
      g.globalCompositeOperation = 'lighter';
      const lg = g.createRadialGradient(qm.x, qm.y - 30 * qm.s, 0, qm.x, qm.y - 30 * qm.s, R);
      lg.addColorStop(0, 'rgba(255,190,225,0.22)');
      lg.addColorStop(1, 'rgba(255,190,225,0)');
      g.fillStyle = lg;
      g.fillRect(qm.x - R, qm.y - 30 * qm.s - R, R * 2, R * 2);
      g.restore();
    }
  }
}
/**
 * 淫魔城の魔鏡（2026-12-18。ui/brothel3d.drawBrothelWallPersp の鏡の面）：ガラス（quad：四隅）の中に、前のキャラを映す。
 *   x, y：鏡の壁のマス。ctx：{ P, T, camX, camYt, units }。映ったあとに、魔鏡の薄紫を少し重ねる
 */
export function reflectMirrorUnits(g, ctx, x, y, quad) {
  if (!canMake() || !ctx?.units?.length) return;
  const { P, T, camX, camYt, units } = ctx;
  const ymR = (y + 1) * T - camYt + 0.6;
  const cx = x * T - camX + T / 2;
  if (!units.some((d) => d.fy > ymR - T * 0.2 && d.fy < ymR + T * 6.5 && Math.abs(d.fx - cx) < T * 4)) return;
  g.save();
  g.beginPath(); g.moveTo(quad[0].x, quad[0].y); for (let i = 1; i < quad.length; i++) g.lineTo(quad[i].x, quad[i].y); g.closePath();
  g.clip();
  reflectUnits(g, P, T, units, ymR, cx, 0.9);
  g.fillStyle = 'rgba(201,184,255,0.16)';   // 魔鏡の薄紫
  g.fill();
  g.restore();
}

export function drawMirrorPersp(g, ctx, m) {
  const { P, T, camX, camYt, time, units } = ctx;
  if (!canMake()) return;
  const ymR = (m.y + 1) * T - camYt + 0.6;   // 鏡の面（カメラからの座標）
  const xL = m.x * T - camX + T * MIRROR.inset, xR = (m.x + 1) * T - camX - T * MIRROR.inset;
  const W = (pts) => pts.map(([wx, h]) => P.ground(wx, ymR, h));
  const glass = W(glassOutline(xL, xR, MIRROR.h0, MIRROR.h1));
  if (glass.some((q) => q.z != null && q.z <= 1)) return;
  const frame = W(glassOutline(xL, xR, MIRROR.h0, MIRROR.h1, 7));
  const path = (pts) => { g.beginPath(); pts.forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y))); g.closePath(); };
  const s = glass[0].s;
  g.save();
  if (ctx.alpha < 1) g.globalAlpha *= ctx.alpha;
  // 額の影（壁に落ちる）
  g.fillStyle = 'rgba(6,0,14,0.45)';
  path(frame.map((q) => ({ x: q.x + 3 * s, y: q.y + 4 * s })));
  g.fill();
  // ガラス：奥の部屋（暗い）
  g.save();
  path(glass);
  g.clip();
  let gy0 = Infinity, gy1 = -Infinity, gx0 = Infinity, gx1 = -Infinity;
  for (const q of glass) { gy0 = Math.min(gy0, q.y); gy1 = Math.max(gy1, q.y); gx0 = Math.min(gx0, q.x); gx1 = Math.max(gx1, q.x); }
  const bg = g.createLinearGradient(0, gy0, 0, gy1);
  bg.addColorStop(0, ctx.dim ? '#0c0814' : '#1a1230');
  bg.addColorStop(0.62, ctx.dim ? '#120c1c' : '#2a1e44');
  bg.addColorStop(1, ctx.dim ? '#16101e' : '#3a2c52');
  g.fillStyle = bg;
  g.fillRect(gx0 - 2, gy0 - 2, gx1 - gx0 + 4, gy1 - gy0 + 4);
  if (!ctx.dim) {
    // 映った床（鏡の奥へ続く床：遠いほど暗い）と、床の目地
    const fl = [P.ground(xL - T * 2, ymR - 1, 0), P.ground(xR + T * 2, ymR - 1, 0), P.ground(xR + T * 2, ymR - T * 5, 0), P.ground(xL - T * 2, ymR - T * 5, 0)];
    const fg = g.createLinearGradient(0, fl[0].y, 0, fl[2].y);
    fg.addColorStop(0, 'rgba(110,90,140,0.55)');
    fg.addColorStop(1, 'rgba(40,28,64,0.2)');
    g.fillStyle = fg;
    path(fl);
    g.fill();
    g.strokeStyle = 'rgba(20,10,34,0.4)';
    g.lineWidth = 1;
    g.beginPath();
    for (let k = 1; k <= 5; k++) { const a = P.ground(xL - T * 2, ymR - k * T * 0.5, 0), b = P.ground(xR + T * 2, ymR - k * T * 0.5, 0); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); }
    g.stroke();
    reflectUnits(g, P, T, units, ymR, (xL + xR) / 2);   // 映ったキャラ（2026-12-18：城の魔鏡でも使う）
    // ガラスの色（ほんのり桃色）・ふちのくもり（古い鏡の銀のはがれ）
    g.fillStyle = 'rgba(255,180,225,0.07)';
    g.fillRect(gx0 - 2, gy0 - 2, gx1 - gx0 + 4, gy1 - gy0 + 4);
    for (let k = 0; k < 9; k++) {
      const u = tileHash(m.x, k, 9701), v = tileHash(k, m.y, 9702);
      const edge = u < 0.5 ? u * 0.3 : 1 - (1 - u) * 0.3;
      const q = P.ground(xL + (xR - xL) * edge, ymR, MIRROR.h0 + (MIRROR.h1 - MIRROR.h0) * v);
      const R = (5 + 7 * tileHash(k, k, 9703)) * q.s;
      const sg = g.createRadialGradient(q.x, q.y, 0, q.x, q.y, R);
      sg.addColorStop(0, 'rgba(200,180,200,0.22)');
      sg.addColorStop(1, 'rgba(200,180,200,0)');
      g.fillStyle = sg;
      g.fillRect(q.x - R, q.y - R, R * 2, R * 2);
    }
    // 流れる照り（斜めの光の帯）
    const ph = ((time * 0.08 + m.x * 0.13) % 1.6) - 0.3;
    const sx = gx0 + (gx1 - gx0) * ph;
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.translate(sx, (gy0 + gy1) / 2);
    g.rotate(-0.5);
    const bw = (gx1 - gx0) * 0.18;
    const sh = g.createLinearGradient(-bw, 0, bw, 0);
    sh.addColorStop(0, 'rgba(255,240,250,0)');
    sh.addColorStop(0.5, 'rgba(255,240,250,0.16)');
    sh.addColorStop(1, 'rgba(255,240,250,0)');
    g.fillStyle = sh;
    g.fillRect(-bw, -(gy1 - gy0), bw * 2, (gy1 - gy0) * 2);
    g.fillStyle = 'rgba(255,240,250,0.06)';
    g.fillRect(bw * 1.4, -(gy1 - gy0), bw * 0.5, (gy1 - gy0) * 2);
    g.restore();
  }
  // ふちの内がわの陰（ガラスの厚み）
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.lineWidth = Math.max(1.5, 4 * s);
  path(glass);
  g.stroke();
  g.restore();
  // 額（金と桃色の飾り）：外形をぬって、ガラスの所を抜く
  g.save();
  g.beginPath();
  frame.forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
  g.closePath();
  glass.slice().reverse().forEach((q, k) => (k ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)));
  g.closePath();
  const top = P.ground((xL + xR) / 2, ymR, MIRROR.h1 + 7), bot = P.ground((xL + xR) / 2, ymR, MIRROR.h0 - 7);
  const fgd = g.createLinearGradient(0, top.y, 0, bot.y);
  if (ctx.dim) { fgd.addColorStop(0, '#4a3a24'); fgd.addColorStop(1, '#2e2216'); } else { fgd.addColorStop(0, '#f2d27a'); fgd.addColorStop(0.4, '#c09040'); fgd.addColorStop(0.7, '#e8c066'); fgd.addColorStop(1, '#8a6228'); }
  g.fillStyle = fgd;
  g.fill('evenodd');
  g.strokeStyle = ctx.dim ? 'rgba(0,0,0,0.5)' : 'rgba(90,50,20,0.8)';
  g.lineWidth = Math.max(1, 1.2 * s);
  path(frame);
  g.stroke();
  if (!ctx.dim) {
    g.strokeStyle = 'rgba(255,246,210,0.7)';   // 額の内がわの照り
    g.lineWidth = Math.max(1, 1 * s);
    path(W(glassOutline(xL, xR, MIRROR.h0, MIRROR.h1, 2.5)));
    g.stroke();
  }
  // 額の上の飾り：ハートの宝石
  const crest = P.ground((xL + xR) / 2, ymR, MIRROR.h1 + 9);
  g.fillStyle = ctx.dim ? '#3a2a1c' : '#d8a848';
  heartPath(g, crest.x, crest.y, 11 * crest.s);
  g.fill();
  g.fillStyle = ctx.dim ? '#4a1a34' : '#ff4fa3';
  heartPath(g, crest.x, crest.y + 0.5 * crest.s, 7 * crest.s);
  g.fill();
  if (!ctx.dim) {
    g.fillStyle = 'rgba(255,255,255,0.75)';
    g.fillRect(crest.x - 3 * crest.s, crest.y - 2.5 * crest.s, 1.6 * crest.s, 1.6 * crest.s);
    const gl = 0.25 + 0.12 * Math.sin(time * 1.4 + m.x);
    g.globalCompositeOperation = 'lighter';
    const R = 18 * crest.s;
    const cg = g.createRadialGradient(crest.x, crest.y, 0, crest.x, crest.y, R);
    cg.addColorStop(0, `rgba(255,120,200,${gl.toFixed(3)})`);
    cg.addColorStop(1, 'rgba(255,120,200,0)');
    g.fillStyle = cg;
    g.fillRect(crest.x - R, crest.y - R, R * 2, R * 2);
    g.globalCompositeOperation = 'source-over';
  }
  // 足もとの小さな棚（ろうそく台）
  const sh0 = P.ground(xL - 4, ymR, MIRROR.h0 - 8), sh1 = P.ground(xR + 4, ymR, MIRROR.h0 - 8);
  const sh2 = P.ground(xR + 4, ymR + 7, MIRROR.h0 - 8), sh3 = P.ground(xL - 4, ymR + 7, MIRROR.h0 - 8);
  g.fillStyle = ctx.dim ? '#2a2016' : '#7a5a30';
  path([sh0, sh1, sh2, sh3]);
  g.fill();
  g.fillStyle = ctx.dim ? '#1a120c' : '#4a3018';
  path([sh3, sh2, P.ground(xR + 4, ymR + 7, MIRROR.h0 - 13), P.ground(xL - 4, ymR + 7, MIRROR.h0 - 13)]);
  g.fill();
  g.restore();
  g.restore();   // 2026-12-24：外がわの分（前は抜けていて、鏡の濃さが残り、鏡より手前の壁・主人公まで薄くなっていた）
}

/** 地下の水面の明かり（明かりの地図に。水が闇に沈まないよう、水面がほんのり光を返す）。主人公が地下にいるときだけ */
/**
 * 地下の灯り（2026-12-18 ステージ 3）：街の地下には燭台が無いので、通路の壁ぎわに吊り灯（look.lamp の色）。地下にいるときだけ
 *   灯の位置は、通路のマスのうち、となりが壁のマス（壁に掛ける）。4〜5 マスに 1 つ
 */
export function underLampSpots(map, look) {
  const U = map.under;
  if (!U || !look?.lamp) return [];
  if (U._lamps) return U._lamps;
  const out = [];
  const wallN = (x, y) => y > 0 && map.tiles[(y - 1) * map.w + x] === TILE.WALL;
  for (const q of U.walks ?? []) {
    if (!wallN(q.x, q.y) || out.some((p) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y) < 3)) continue;
    if (tileHash(q.x, q.y, 9701) < 0.75) out.push({ x: q.x, y: q.y });
  }
  if (!out.length && U.walks?.length) out.push(U.walks[Math.floor(U.walks.length / 2)]);
  U._lamps = out;
  return out;
}
export function underLampLights(map, look, T, xa, xb, ya, yb, at, k, RH, time) {
  const out = [];
  const lv = -(map.under?.depth ?? 6) * RH;
  for (const q of underLampSpots(map, look)) {
    if (q.x < xa - 2 || q.x > xb + 2 || q.y < ya - 2 || q.y > yb + 1 || !map.explored[q.y * map.w + q.x]) continue;
    const flick = 1 + 0.05 * Math.sin(time * 7 + q.x * 13 + q.y) + 0.03 * Math.sin(time * 13.1 + q.x);
    const dim = map.visible[q.y * map.w + q.x] ? 1 : 0.55;
    const f = at((q.x + 0.5) * T, (q.y + 0.3) * T, lv);
    out.push({ x: f.x, y: f.y, r: T * 2.8 * f.s * k * flick, ry: T * 1.5 * f.s * k * flick, i: 0.9 * dim, col: look.lamp, glow: 0.1 * dim });
    const w = at((q.x + 0.5) * T, q.y * T + 2, lv + 70);
    out.push({ x: w.x, y: w.y, r: T * 1.5 * w.s * k * flick, i: 0.95 * dim, col: look.lamp, glow: 0.3 * dim });
  }
  return out;
}
export function waterLights(map, look, T, xa, xb, ya, yb, at, k, RH = 30) {
  const out = [];
  for (const p of waterOf(map, look, T)) {
    const r = p.rect;
    const hw = p.lv * RH - WATER_DROP;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
      if ((x + y) % 2 || x < xa - 2 || x > xb + 2 || y < ya - 2 || y > yb + 1 || !map.explored[y * map.w + x]) continue;
      const q = at((x + 0.5) * T, (y + 0.5) * T, hw);
      out.push({ x: q.x, y: q.y, r: T * 1.25 * q.s * k, ry: T * 0.9 * q.s * k, i: map.visible[y * map.w + x] ? 0.42 : 0.2, col: look.caustic ?? '170,190,255', glow: 0.03 });
    }
  }
  return out;
}
