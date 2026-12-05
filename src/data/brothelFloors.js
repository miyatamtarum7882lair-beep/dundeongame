// File: src/data/brothelFloors.js
// 最後のステージ：淫魔城の階（7 層。2026-12-05：大娼館 桃源楼からリワーク。docs/final-girls/castle-design.md）。
//   1 階はいつも「城門の大広間」、2〜6 階は下の 10 種類から重ならないように選ぶ。7 階（いちばん上）は「城の主の間」（ボスの階）。
//   中の名前（brothel・lobby など）は、セーブとテストのため、大娼館のまま。
//   どの階にも共通：寝室の扉（札：空き部屋・お楽しみ中・お待ちかね）・魔鏡（技が跳ね返る／結界が映る）・召使いの鈴・貢ぎ物
//   項目
//     dungeon     地形・敵の数の上書き（balance.dungeon ＜ stages.brothel.dungeon ＜ ここ）
//     mirrorRate  部屋の壁のうち、鏡張りになる割合
//     doorRate    扉のある部屋の割合（大広間には付かない）
//     nominate    敵のいる部屋が「指名待ち」になる割合（ほかは「接客中」）
//     bells       呼び鈴の数 [最小, 最大]
//     zones       館の場（湯けむり・お香）{ zone, n, r }。combatGimmick の場と同じ効き目
//     lattice     格子：扉の代わりに、壊せる格子（結界）がはまっている。中の子は見せつけてくる
//     captives    捕まっている冒険者（NPC）。接客中の部屋で吸われている。助けると、お礼
//     merchant    行商ちゃん（館の売店）が必ずいる
//     vip         結界を張る強敵が「指名ナンバーワン」（エリート）になる
//     grandMirror 大広間の真ん中の大きな姿見（割ると、その階の鏡がぜんぶ曇る）
//     greeters    お出迎えの列の人数（ロビー）
//     showOffMul  見せつけの来やすさ
//     equipMul    床に落ちている装備の多さ／goldPiles お金の山の追加
//     enemyAdd    敵の数の上乗せ
export const BROTHEL_LOBBY = {
  id: 'lobby', name: '城門の大広間', color: '#ffb3d9',
  desc: '城の入り口の大広間。淫魔の侍女たちが並んで、出迎えてくれる。列の前を通ると見せつけられ、背を向けると後ろから狙われる',
  dungeon: { rooms: { min: 4, max: 5, attempts: 120, minSize: 6, maxSize: 9 }, halls: { min: 1, max: 1, minW: 15, maxW: 18, minH: 9, maxH: 11 } },
  mirrorRate: 0.2, doorRate: 0.6, nominate: 0.3, bells: [2, 2], greeters: [4, 6], merchant: true
};

export const BROTHEL_FLOORS = [
  {
    id: 'corridor', name: '寝室の回廊', color: '#ff9fd0',
    desc: '長い廊下に、淫魔たちの寝室がずらりと並ぶ。扉の札を見て、開けるか回り道するか',
    dungeon: { rooms: { min: 9, max: 12, attempts: 200, minSize: 5, maxSize: 7 }, halls: { min: 0, max: 0, minW: 13, maxW: 13, minH: 9, maxH: 9 }, corridorWidth: { min: 2, max: 2 } },
    mirrorRate: 0.15, doorRate: 1, nominate: 0.4, bells: [2, 3]
  },
  {
    id: 'mirrorHall', name: '魔鏡の間', color: '#c9b8ff',
    desc: '壁一面が魔鏡の大広間。技は鏡で跳ね返る。真ん中の大きな魔鏡を割れば、鏡はぜんぶ曇る（弁償は高い）',
    dungeon: { halls: { min: 1, max: 1, minW: 17, maxW: 19, minH: 11, maxH: 13 }, rooms: { min: 3, max: 4, attempts: 120, minSize: 6, maxSize: 8 } },
    mirrorRate: 0.7, doorRate: 0.5, nominate: 0.3, bells: [1, 2], grandMirror: true
  },
  {
    id: 'vipSuite', name: '重臣の間', color: '#ffd36b',
    desc: '城の重臣たちの部屋。結界を張る「城の重臣」が待っている',
    dungeon: { rooms: { min: 4, max: 5, attempts: 120, minSize: 8, maxSize: 11 }, halls: { min: 0, max: 0, minW: 13, maxW: 13, minH: 9, maxH: 9 } },
    mirrorRate: 0.35, doorRate: 1, nominate: 0.5, bells: [1, 1], vip: true
  },
  {
    id: 'bathhouse', name: '淫魔の浴場', color: '#9fe3ff',
    desc: '湯けむりの立つ浴場。濡れた床の上では、吸われる量が増える。湯けむりで遠くは見えない',
    dungeon: { fovRadius: 5 },
    mirrorRate: 0.25, doorRate: 0.6, nominate: 0.35, bells: [2, 2], zones: { zone: 'wet', n: 4, r: 2 }
  },
  {
    id: 'dressing', name: '衣装室', color: '#ff7ac8',
    desc: '衣装と小物がしまわれた部屋が並ぶ。装備がよく落ちているが、着替え中の淫魔たちが多い',
    mirrorRate: 0.4, doorRate: 0.9, nominate: 0.3, bells: [1, 2], equipMul: 2.5, favor: []
  },
  {
    id: 'banquet', name: '宴の大広間', color: '#ffb020',
    desc: '酒と料理の並ぶ大きな宴会場。女の子がとても多いが、お金もたくさん落ちている',
    dungeon: { halls: { min: 2, max: 2, minW: 13, maxW: 16, minH: 9, maxH: 11 } },
    mirrorRate: 0.2, doorRate: 0.4, nominate: 0.3, bells: [2, 2], enemyAdd: 3, goldPiles: 4
  },
  {
    id: 'counter', name: '宝物庫', color: '#ffe08a',
    desc: '城に貢がれたお金が積まれた宝物庫。行商ちゃんが売店を開いている。召使いの鈴が多く、チップも弾む',
    mirrorRate: 0.2, doorRate: 0.7, nominate: 0.3, bells: [4, 5], merchant: true, bellTipMul: 2
  },
  {
    id: 'captives', name: '地下牢', color: '#9fd0ff',
    desc: '城に捕らわれた冒険者たちが、牢の寝室で吸われている。助け出せば、お礼をもらえる',
    mirrorRate: 0.25, doorRate: 1, nominate: 0.2, bells: [2, 2], captives: [2, 3]
  },
  {
    id: 'incense', name: '魔香の間', color: '#ff8fc0',
    desc: '甘い魔香が焚かれた部屋。香りの中にいると、経験値が濃くなっていく。煙で、目の前しか見えない',
    dungeon: { fovRadius: 4 },
    mirrorRate: 0.3, doorRate: 0.7, nominate: 0.45, bells: [2, 2], zones: { zone: 'mist', n: 3, r: 3 }
  },
  {
    id: 'lattice', name: '檻の陳列室', color: '#ff4f9a',
    desc: '魔力の檻の中で、淫魔たちが自分を見せている。檻は叩けば壊れるが、壊すと中の子が出てくる。見せつけがとても多い',
    mirrorRate: 0.25, doorRate: 0.9, nominate: 0, bells: [2, 2], lattice: true, showOffMul: 1.8
  }
];

/** いちばん上の階：城の主の間（ボスの階。2026-12-05）。大きな広間の奥に玉座。扉・鈴・場は無く、まわりは魔鏡 */
export const BROTHEL_THRONE = {
  id: 'throne', name: '城の主の間', color: '#ff5fb0',
  desc: '城のいちばん上。玉座の間の奥で、城の主が待っている。壁は魔鏡で、技が跳ね返る',
  dungeon: { rooms: { min: 2, max: 3, attempts: 120, minSize: 5, maxSize: 7 }, halls: { min: 1, max: 1, minW: 19, maxW: 21, minH: 13, maxH: 15 }, enemiesPerFloor: { min: 3, max: 4, perFloor: 0 } },
  mirrorRate: 0.5, doorRate: 0, nominate: 0, bells: [0, 0], throne: true
};

export const BROTHEL_BY_ID = Object.fromEntries([BROTHEL_LOBBY, ...BROTHEL_FLOORS, BROTHEL_THRONE].map((f) => [f.id, f]));

/** その冒険の 2 階からの並び（10 種類から重ならないように選ぶ。いちばん上の階は城の主の間なので、使わない） */
export function rollBrothelOrder(rnd = Math.random, n = 6) {
  const ids = BROTHEL_FLOORS.map((f) => f.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids.slice(0, n);
}

/** その階の種類（1 階は城門の大広間・いちばん上は城の主の間。run.brothelTop：いちばん上の階。無ければ 7） */
export function brothelFloorOf(run, floor) {
  if (floor <= 1) return BROTHEL_LOBBY;
  if (floor >= (run?.brothelTop ?? 7)) return BROTHEL_THRONE;
  return BROTHEL_BY_ID[run?.brothelOrder?.[floor - 2]] ?? BROTHEL_FLOORS[(floor - 2) % BROTHEL_FLOORS.length];
}
