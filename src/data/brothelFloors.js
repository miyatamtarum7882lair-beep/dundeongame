// File: src/data/brothelFloors.js
// 最後のステージ：淫魔城（2026-12-05 作り直し。docs/final-girls/castle-rebuild.md）
//   6 階層・10 枚の地図。上へ上へと登っていき、いちばん上で城の主が待つ。
//     第 1 階層：城門前（庭。1 枚）
//     第 2〜5 階層：下の階と上の階の 2 枚。下の階の西と東に大階段（それぞれに見張りの強い子が 1 人）。
//       上の階のまん中は吹き抜け（下の階が透けて見える）。落とし穴・吹き抜けの縁から落ちると、真下の階へ。上の階の奥の階段で、次の階層へ
//     第 6 階層：最上階（城の主の間。1 枚）
//   中の名前（brothel・lobby など）は、セーブとテストのため、そのまま。
//   どの階にも共通：寝室の扉（札：空き部屋・お楽しみ中・お待ちかね）・魔鏡（技が跳ね返る／結界が映る）・召使いの鈴・貢ぎ物
//   項目
//     level       'single'（1 枚の階層）・'lower'（下の階。大階段が 2 つ）・'upper'（上の階。吹き抜け・落とし穴）
//     dungeon     地形・敵の数の上書き（balance.dungeon ＜ stages.brothel.dungeon ＜ ここ）
//     mirrorRate  部屋の壁のうち、鏡張りになる割合
//     doorRate    扉のある部屋の割合（大広間には付かない）
//     nominate    敵のいる部屋が「指名待ち」になる割合（ほかは「接客中」）
//     bells       呼び鈴の数 [最小, 最大]
//     zones       館の場（湯けむり・お香）{ zone, n, r }。combatGimmick の場と同じ効き目
//     captives    捕まっている冒険者（NPC）。吸われている。助けると、お礼
//     merchant    行商ちゃん（館の売店）が必ずいる
//     vip         結界を張る強敵が「城の重臣」（エリート）になる
//     grandMirror 大広間の真ん中の大きな姿見
//     greeters    お出迎えの列の人数
//     favor       よく出る子（×3）。ふつうは使わない：地図ごとの顔ぶれは data/castleCast.js
//     数値は仮
import { CASTLE_CAST } from './castleCast.js';
/** 第 1 階層：城門前（庭）。1 枚。城を外から見上げる。奥の城門（上り階段）から、城の中へ */
export const BROTHEL_LOBBY = {
  id: 'gate', name: '城門前', color: '#9fe39f', level: 'single', tier: 1,
  desc: '城の前の庭。芝と花壇と生け垣の迷路。見上げると、淫魔の城がそびえている。侍女たちが、門の前で出迎える',
  dungeon: { rooms: { min: 7, max: 9, attempts: 200, minSize: 7, maxSize: 11 }, halls: { min: 1, max: 1, minW: 16, maxW: 18, minH: 10, maxH: 12 }, fovRadius: 14, noticeRadius: 14 },   // 城門前は見通しがよい（2026-12-05）
  mirrorRate: 0, doorRate: 0, nominate: 0, bells: [1, 1], greeters: [2, 3], merchant: true
};

/** 第 2〜5 階層（下の階・上の階） */
export const BROTHEL_FLOORS = [
  {
    id: 'servants', name: '使用人の区画', color: '#ffd6ec', level: 'lower', tier: 2,
    desc: '城の使用人たちの区画。メイドの詰所・厨房・洗濯場。西と東の大階段の上は、学び舎。階段には、見張りが 1 人ずつ',
    dungeon: { rooms: { min: 9, max: 11, attempts: 220, minSize: 6, maxSize: 9 } },
    castleLayout: { leafMax: [28, 24], leafMin: [9, 7], stop: [0, 0, 0.4, 0.75], galleries: [3, 3, 2] },   // 使用人の区画：大きな広間 2〜3 と、詰所・厨房などの小部屋（2026-12-08。dungeon/castleLayout.js）
    mirrorRate: 0.05, doorRate: 0.7, nominate: 0.35, bells: [3, 4]
  },
  {
    id: 'academy', name: '魔導の学び舎', color: '#b89bff', level: 'upper', tier: 2,
    desc: '使用人の区画の上の学び舎。まん中は吹き抜けで、下の区画が見える。机に座ると、補習。縁に立つと、落とされる',
    dungeon: { rooms: { min: 6, max: 8, attempts: 200, minSize: 8, maxSize: 11 }, halls: { min: 1, max: 1, minW: 24, maxW: 28, minH: 14, maxH: 16 } },
    mirrorRate: 0.05, doorRate: 0.6, nominate: 0.3, bells: [1, 2]
  },
  {
    id: 'greatHall', name: '大広間', color: '#ffb020', level: 'lower', tier: 3,
    desc: '城の大広間。宴の卓がならび、客の淫魔たちが見物している。宴の真ん中で、見世物にされる',
    dungeon: { rooms: { min: 6, max: 8, attempts: 200, minSize: 8, maxSize: 12 }, halls: { min: 1, max: 2, minW: 18, maxW: 22, minH: 11, maxH: 13 } },
    castleLayout: { columns: [{ frac: 0.26, leafMax: [16, 16], leafMin: [8, 7], stop: [0, 0, 0.35, 0.7] }, { frac: 0.48, leafMax: [28, 32], leafMin: [16, 12], stop: [0, 0.2, 0.9] }, { frac: 0.26, leafMax: [16, 16], leafMin: [8, 7], stop: [0, 0, 0.35, 0.7] }] },   // 大広間：まん中に、とても大きな宴の広間
    mirrorRate: 0.1, doorRate: 0.5, nominate: 0.3, bells: [2, 3], grandMirror: true
  },
  {
    id: 'gallery', name: '楽士の桟敷', color: '#ffe6a0', level: 'upper', tier: 3,
    desc: '大広間を見下ろす桟敷。楽士の歌と調べで、我慢がほどけていく。吹き抜けの縁から、宴のまん中へ落とされる',
    dungeon: { rooms: { min: 5, max: 7, attempts: 200, minSize: 7, maxSize: 10 }, halls: { min: 1, max: 1, minW: 24, maxW: 28, minH: 14, maxH: 16 } },
    mirrorRate: 0.2, doorRate: 0.5, nominate: 0.3, bells: [1, 2], merchant: true
  },
  {
    id: 'milkery', name: '搾精場', color: '#ffb3d9', level: 'lower', tier: 4, raw: true,
    desc: '捕らえた冒険者たちから、経験値を搾り取る場所。搾りの台がならび、嬌声が絶えない。助け出せば、お礼をもらえる。空いた台は、あなたの分',
    dungeon: { rooms: { min: 7, max: 9, attempts: 200, minSize: 8, maxSize: 11 } },
    castleLayout: { columns: [{ frac: 0.26, leafMax: [16, 12], leafMin: [8, 7], stop: [0, 0, 0.3, 0.7], galleries: [3, 2] }, { frac: 0.48, leafMax: [26, 24], leafMin: [13, 11], stop: [0, 0.15, 0.8], galleries: [3, 3] }, { frac: 0.26, leafMax: [16, 12], leafMin: [8, 7], stop: [0, 0, 0.3, 0.7], galleries: [3, 2] }] },   // 搾精場：まん中に大きな搾りの広間（吹き抜け）、両翼に、捕まった冒険者が吸われている搾りの個室（2026-12-08）
    mirrorRate: 0.05, doorRate: 0.6, nominate: 0.3, bells: [1, 1], captives: [4, 6]
  },
  {
    id: 'overlook', name: '見下ろしの桟敷', color: '#ff8fc0', level: 'upper', tier: 4, raw: true,
    desc: '搾精場を見下ろす桟敷。搾った経験値の香りが、下から立ちのぼる。ここで落ちたら、空いた搾りの台の上',
    dungeon: { rooms: { min: 5, max: 7, attempts: 200, minSize: 7, maxSize: 10 }, halls: { min: 1, max: 1, minW: 24, maxW: 28, minH: 14, maxH: 16 } },
    mirrorRate: 0.05, doorRate: 0.6, nominate: 0.4, bells: [1, 1], zones: { zone: 'mist', n: 2, r: 2 }
  },
  {
    id: 'corridor', name: '寝室の回廊', color: '#ff9fd0', level: 'lower', tier: 5,
    desc: '長い廊下に、淫魔たちの寝室がずらりと並ぶ。扉の札を見て、開けるか回り道するか。大階段の見張りは、城の重臣',
    dungeon: { rooms: { min: 11, max: 14, attempts: 260, minSize: 5, maxSize: 7 }, halls: { min: 1, max: 1, minW: 11, maxW: 13, minH: 8, maxH: 9 }, corridorWidth: { min: 2, max: 2 } },
    castleLayout: { columns: [{ frac: 0.28, leafMax: [17, 8], leafMin: [8, 6], stop: [0, 0, 0, 0.3], galleries: [2] }, { frac: 0.44, leafMax: [24, 26], leafMin: [14, 10], stop: [0, 0.2, 0.85] }, { frac: 0.28, leafMax: [17, 8], leafMin: [8, 6], stop: [0, 0, 0, 0.3], galleries: [2] }] },   // 寝室の回廊：両翼に寝室の列、まん中に大きな広間（上の階は、魔鏡に囲まれた吹き抜け）
    mirrorRate: 0.08, doorRate: 1, nominate: 0.4, bells: [2, 3], vip: true
  },
  {
    id: 'mirrorHall', name: '魔鏡の吹き抜け', color: '#c9b8ff', level: 'upper', tier: 5,
    desc: '寝室の回廊の上。吹き抜けを囲む壁は、一面の魔鏡。技は鏡で跳ね返る。奥の階段の先は、城の主の間',
    dungeon: { rooms: { min: 4, max: 6, attempts: 200, minSize: 6, maxSize: 9 }, halls: { min: 1, max: 1, minW: 24, maxW: 28, minH: 14, maxH: 16 } },
    mirrorRate: 0.7, doorRate: 0.5, nominate: 0.3, bells: [1, 2]
  }
];

/** 第 6 階層：最上階（城の主の間。ボスの階）。大きな広間の奥に玉座。扉・鈴・場は無く、まわりは魔鏡 */
export const BROTHEL_THRONE = {
  id: 'throne', name: '城の主の間', color: '#ff5fb0', level: 'single', tier: 6,
  desc: '城のいちばん上。玉座の間の奥で、城の主が待っている。壁は魔鏡で、技が跳ね返る',
  dungeon: { rooms: { min: 2, max: 3, attempts: 120, minSize: 5, maxSize: 7 }, halls: { min: 1, max: 1, minW: 19, maxW: 21, minH: 13, maxH: 15 }, enemiesPerFloor: { min: 3, max: 4, perFloor: 0 } },
  mirrorRate: 0.5, doorRate: 0, nominate: 0, bells: [0, 0], throne: true
};

/** 階の並び（1 階 = 城門前 … 10 階 = 城の主の間） */
export const CASTLE_FLOOR_ORDER = [BROTHEL_LOBBY, ...BROTHEL_FLOORS, BROTHEL_THRONE];
// 上の階は、ひとつ前（下の階）の間取りを写す（dungeon/generate.js。2026-12-05 作り直し 2）
CASTLE_FLOOR_ORDER.forEach((V, i) => { if (V.level === 'upper') V.below = CASTLE_FLOOR_ORDER[i - 1]; });
// 地図ごとの顔ぶれ（data/castleCast.js）：敵の数の上のせ
CASTLE_FLOOR_ORDER.forEach((V) => { V.enemyAdd ??= CASTLE_CAST[V.id]?.enemyAdd ?? 0; });

/** 階層（塔の断面図・階の名前） */
export const CASTLE_TIERS = [
  { no: 1, name: '城門前', color: '#9fe39f' },
  { no: 2, name: '使用人の棟', color: '#ffd6ec' },
  { no: 3, name: '大広間', color: '#ffb020' },
  { no: 4, name: '搾精場', color: '#ffb3d9' },
  { no: 5, name: '寝室の塔', color: '#ff9fd0' },
  { no: 6, name: '最上階', color: '#ff5fb0' }
];

export const BROTHEL_BY_ID = Object.fromEntries(CASTLE_FLOOR_ORDER.map((f) => [f.id, f]));

/** その冒険の並び（2026-12-05 作り直し：決まった並び。2〜9 階の id） */
export function rollBrothelOrder(rnd = Math.random, n = 8) {
  void rnd;
  return BROTHEL_FLOORS.map((f) => f.id).slice(0, n);
}

/** その階の種類（1 階は城門前・いちばん上は城の主の間） */
export function brothelFloorOf(run, floor) {
  if (floor <= 1) return BROTHEL_LOBBY;
  if (floor >= (run?.brothelTop ?? CASTLE_FLOOR_ORDER.length)) return BROTHEL_THRONE;
  return CASTLE_FLOOR_ORDER[floor - 1] ?? BROTHEL_FLOORS[(floor - 2) % BROTHEL_FLOORS.length];
}

/** その階の階層と、下・上 { tier, level, pair }。pair：同じ階層のもう 1 枚の階（無ければ null） */
export function castleLevelOf(run, floor) {
  const V = brothelFloorOf(run, floor);
  const level = V.level ?? 'single';
  const pair = level === 'lower' ? floor + 1 : level === 'upper' ? floor - 1 : null;
  return { tier: CASTLE_TIERS[(V.tier ?? 1) - 1] ?? CASTLE_TIERS[0], level, pair, V };
}

/** 選ぶ画面の札の絵 */
export const BROTHEL_ICONS = { gate: '🌹', servants: '🧹', academy: '📖', greatHall: '🍷', gallery: '🎻', milkery: '🍼', overlook: '👁', corridor: '🛏', mirrorHall: '🪞' };

/** 2026-12-05 作り直し：階段で階を選ぶことは、もう無い（大階段 2 つで選ぶ） */
export function brothelChoices() {
  return [];
}

/** 互換のため（何もしない） */
export function chooseBrothelFloor() {}
