// File: src/data/brothelFloors.js
// 最後のステージ：淫魔城の階（7 層。2026-12-05：大娼館 桃源楼からリワーク。docs/final-girls/castle-design.md）。
//   1 階はいつも「城門の大広間」（いろいろな部屋がまざる）、2〜6 階は下の 9 種類から重ならないように選ぶ（2026-12-05：どの部屋も同じ種類。入った瞬間に、その階と分かる）。7 階（いちばん上）は「城の主の間」（ボスの階）。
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
    dungeon: { rooms: { min: 9, max: 12, attempts: 200, minSize: 5, maxSize: 7 }, halls: { min: 1, max: 1, minW: 11, maxW: 13, minH: 8, maxH: 9 }, corridorWidth: { min: 2, max: 2 } },   // 大広間：天蓋の寝台の高座（名所）
    mirrorRate: 0.08, doorRate: 1, nominate: 0.4, bells: [2, 3]
  },
  {
    id: 'mirrorHall', name: '魔鏡の間', color: '#c9b8ff',
    desc: '壁一面が魔鏡の大広間。技は鏡で跳ね返る。真ん中の大きな魔鏡を割れば、鏡はぜんぶ曇る（弁償は高い）',
    dungeon: { halls: { min: 1, max: 1, minW: 17, maxW: 19, minH: 11, maxH: 13 }, rooms: { min: 3, max: 4, attempts: 120, minSize: 6, maxSize: 8 } },
    mirrorRate: 0.7, doorRate: 0.5, nominate: 0.3, bells: [1, 2], grandMirror: true
  },
  {
    id: 'bathhouse', name: '淫魔の浴場', color: '#9fe3ff',
    desc: '湯けむりの立つ浴場。部屋のまん中に湯船、沈んだ湯殿。濡れた床の上では、吸われる量が増える。湯けむりで遠くは見えない',
    dungeon: { fovRadius: 5, rooms: { min: 5, max: 7, attempts: 160, minSize: 7, maxSize: 10 } },
    mirrorRate: 0.08, doorRate: 0.6, nominate: 0.35, bells: [2, 2], zones: { zone: 'wet', n: 4, r: 2 }
  },
  {
    id: 'counter', name: '宝物庫', color: '#ffe08a',
    desc: '城に貢がれたお金が積まれた宝物庫。金貨の山に登れば、上から見わたせる。結界を張る「城の重臣」が番をしている。行商ちゃんが売店を開いている',
    dungeon: { rooms: { min: 5, max: 7, attempts: 160, minSize: 7, maxSize: 10 } },
    mirrorRate: 0.08, doorRate: 0.7, nominate: 0.3, bells: [4, 5], merchant: true, bellTipMul: 2, vip: true
  },
  {
    id: 'captives', name: '地下牢', color: '#9fd0ff',
    desc: '城の地下の牢。鉄格子の牢が並び、魔力の檻の中で、淫魔たちが見せつけてくる。捕らわれた冒険者が吸われていて、助け出せば、お礼をもらえる。床には枷が隠れている',
    dungeon: { fovRadius: 6, rooms: { min: 7, max: 9, attempts: 200, minSize: 7, maxSize: 9 }, corridorWidth: { min: 1, max: 2 } },
    mirrorRate: 0, doorRate: 1, nominate: 0.2, bells: [1, 2], captives: [2, 3], lattice: true, latticeRate: 0.5, showOffMul: 1.5
  },
  {
    id: 'incense', name: '魔香の間', color: '#ff8fc0',
    desc: '甘い魔香が焚かれた部屋。香りの中にいると、経験値が濃くなっていく。煙で、目の前しか見えない',
    dungeon: { fovRadius: 4 },
    mirrorRate: 0.08, doorRate: 0.7, nominate: 0.45, bells: [2, 2], zones: { zone: 'mist', n: 3, r: 3 }
  },
  // 2026-12-05（部屋の種類。data/castleRooms.js）：魔導の学び舎と、生々しい階（raw：城の上のほうにだけ出る）
  {
    id: 'academy', name: '魔導の学び舎', color: '#b89bff',
    desc: '城の中の、淫魔の学び舎。段々の講義室と、机の列。机に座ると、補習が始まる。先輩・風紀委員・落ちこぼれが、待っている',
    dungeon: { rooms: { min: 5, max: 7, attempts: 160, minSize: 8, maxSize: 11 } },
    mirrorRate: 0.05, doorRate: 0.8, nominate: 0.3, bells: [1, 2]
  },
  {
    id: 'fleshDepths', name: '肉の深層', color: '#ff5f86', raw: true,
    desc: '城の奥は、生きている。壁も床も、脈打つ桃色の肉。肉の柱と、肉のくぼみ。壁のそばを歩くと、揉みこまれる。いちばん奥は、城の胎内',
    dungeon: { fovRadius: 6, rooms: { min: 6, max: 8, attempts: 160, minSize: 7, maxSize: 10 }, corridorWidth: { min: 2, max: 3 } },
    mirrorRate: 0, doorRate: 0.3, nominate: 0.4, bells: [0, 1]
  },
  {
    id: 'milkery', name: '搾りの工房', color: '#ffb3d9', raw: true,
    desc: '捕らえた獲物から、経験値を搾り取る工房。搾りの台が並び、頭の上には吊り通路。嬌声が絶えない。搾った分は、城の蓄えになる',
    dungeon: { rooms: { min: 5, max: 7, attempts: 160, minSize: 8, maxSize: 11 } },
    mirrorRate: 0.05, doorRate: 0.6, nominate: 0.3, bells: [1, 1], captives: [1, 2]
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

/**
 * その冒険の 2 階からの並び（重ならないように選ぶ。いちばん上の階は城の主の間なので、使わない）
 *   生々しい階（raw）は、4 階より上にだけ出る。主の間のすぐ下の階は、かならず生々しい階（城の奥ほど、生きている。2026-12-05）
 */
export function rollBrothelOrder(rnd = Math.random, n = 6) {
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const raw = shuffle(BROTHEL_FLOORS.filter((f) => f.raw).map((f) => f.id));
  const plain = shuffle(BROTHEL_FLOORS.filter((f) => !f.raw).map((f) => f.id));
  const out = new Array(n).fill(null);
  const top = Math.max(0, n - 2);   // 主の間のすぐ下の階（n = 6 なら 6 階）
  out[top] = raw.shift() ?? plain.shift();
  const rest = shuffle([...plain]);
  const upper = shuffle([...raw, ...rest.splice(0, Math.max(0, top - 2 + 1))]);   // 4 階から上の残り：生々しい階もまざる
  for (let i = 0; i < n; i++) {
    if (out[i]) continue;
    out[i] = i >= 2 ? upper.shift() ?? rest.shift() : rest.shift() ?? upper.shift();
  }
  return out.map((id) => id ?? BROTHEL_FLOORS[0].id);
}

/** その階の種類（1 階は城門の大広間・いちばん上は城の主の間。run.brothelTop：いちばん上の階。無ければ 7） */
export function brothelFloorOf(run, floor) {
  if (floor <= 1) return BROTHEL_LOBBY;
  if (floor >= (run?.brothelTop ?? 7)) return BROTHEL_THRONE;
  return BROTHEL_BY_ID[run?.brothelOrder?.[floor - 2]] ?? BROTHEL_FLOORS[(floor - 2) % BROTHEL_FLOORS.length];
}

/** 選ぶ画面の札の絵（2026-12-05） */
export const BROTHEL_ICONS = { corridor: '🛏', mirrorHall: '🪞', bathhouse: '♨', counter: '💰', captives: '⛓', incense: '🕯', academy: '📖', fleshDepths: '❤', milkery: '🍼' };

/**
 * 2 階からは、階段で 2 種類のマップから選ぶ（2026-12-05）。floor：次の階
 *   候補：決まっていた階（brothelOrder）と、この冒険でまだ通っていないもう 1 つ。生々しい階は 4 階から。主の間のすぐ下は、生々しい階を優先
 *   選べないとき（2 階より下・主の間・ほかに無い）は空
 */
export function brothelChoices(run, floor, rnd = Math.random) {
  const top = run?.brothelTop ?? 7;
  if (!run?.brothelOrder || floor < 2 || floor >= top) return [];
  const i = floor - 2;
  const def = run.brothelOrder[i];
  const used = new Set(run.brothelOrder.slice(0, i));
  const pool = BROTHEL_FLOORS.filter((f) => f.id !== def && !used.has(f.id) && (floor >= 4 || !f.raw));
  const raw = pool.filter((f) => f.raw);
  const cand = floor === top - 1 && raw.length ? raw : pool;
  if (!cand.length) return [];
  const alt = cand[Math.floor(rnd() * cand.length)].id;
  return rnd() < 0.5 ? [def, alt] : [alt, def];
}

/** 選んだ階を、その階に（並びの後ろにあれば入れ替える。重ならない） */
export function chooseBrothelFloor(run, floor, id) {
  const order = run?.brothelOrder;
  if (!order || !BROTHEL_BY_ID[id] || floor < 2) return;
  const i = floor - 2;
  const j = order.indexOf(id);
  if (j === i) return;
  if (j > i) [order[i], order[j]] = [order[j], order[i]];
  else order[i] = id;
}
