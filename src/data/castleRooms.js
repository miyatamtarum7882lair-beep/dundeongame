// File: src/data/castleRooms.js
// 最後のステージ「淫魔城」の部屋（2026-12-05。docs/final-girls/castle-rooms.md）。ステージ 4 の部屋（data/mansionRooms.js）と同じ考え方
//   1 つの階は、いくつもの部屋でできていて、部屋ごとに種類がある。階の種類（data/brothelFloors.js）が「棟」になって、出やすい部屋を決める
//   部屋の色・置き物は dungeon/castleRooms.js、しくみは battle/combatCastle.js、床と壁の絵は ui/dungeonView.drawBrothelFloor・ui/brothel3d.js
//   raw：生々しい部屋（城が生きている。肉の壁・胎内・搾りの台・嬌声）。城の上の階ほど多い
//   数値は仮（balance.stages.brothel.rooms）

// 部屋の種類。id の並び（index + 1）は、地図の部屋の番号（kindMap）。0 は廊下
//   floor：床の色 [a, b]・line：床の模様の色・wall：壁の絵（ui/brothel3d.js）・label：部屋の名前
export const CASTLE_ROOMS = [
  { id: 'gate', label: '城門の広間', floor: ['#3a2244', '#352040'], line: '#c9a24a', wall: 'banner' },
  { id: 'bedchamber', label: '寝室', floor: ['#4a1c3a', '#451a36'], line: '#ff9fd0', wall: 'velvet' },
  { id: 'mirror', label: '魔鏡の間', floor: ['#2e2a44', '#2a2640'], line: '#c9b8ff', wall: 'stone' },
  { id: 'audience', label: '謁見の間', floor: ['#2e1c36', '#2a1932'], line: '#ffd36b', wall: 'banner' },
  { id: 'bath', label: '淫魔の浴場', floor: ['#3a3a5a', '#363654'], line: '#9fe3ff', wall: 'tile' },
  { id: 'wardrobe', label: '衣装室', floor: ['#4a2a3a', '#452736'], line: '#ff7ac8', wall: 'velvet' },
  { id: 'banquet', label: '宴の間', floor: ['#3e2430', '#3a212c'], line: '#ffb020', wall: 'banner' },
  { id: 'treasury', label: '宝物庫', floor: ['#3a2e1e', '#362b1c'], line: '#ffe08a', wall: 'gold' },
  { id: 'dungeon', label: '地下牢', floor: ['#262028', '#231d25'], line: '#8a7a9a', wall: 'cell' },
  { id: 'incense', label: '魔香の間', floor: ['#3a2040', '#361d3c'], line: '#ff8fc0', wall: 'incense' },
  { id: 'classroom', label: '魔導の教室', floor: ['#2a2440', '#27213c'], line: '#9b6bff', wall: 'board' },
  { id: 'chapel', label: '堕ちた礼拝堂', floor: ['#2e2a3e', '#2a273a'], line: '#ffe6a0', wall: 'glass' },
  // 生々しい部屋（raw）：城そのものが、生きて、吸ってくる
  { id: 'flesh', label: '肉の回廊', floor: ['#7a2a3e', '#73283a'], line: '#ff6f9a', wall: 'flesh', raw: true },
  { id: 'womb', label: '淫魔の胎内', floor: ['#8a2048', '#821e44'], line: '#ff4f8a', wall: 'womb', raw: true },
  { id: 'milking', label: '搾りの間', floor: ['#3a2a30', '#36272d'], line: '#ffb3d9', wall: 'tank', raw: true },
  { id: 'moan', label: '嬌声の寝所', floor: ['#4a1830', '#45162d'], line: '#ff5fa0', wall: 'curtain', raw: true },
  // 2026-12-05（作り直し）：城門前の庭（外。芝と花壇。壁は生け垣）
  { id: 'garden', label: '城門前の庭', floor: ['#2e5a32', '#2a5430'], line: '#ff9fd0', wall: 'hedge' }
];
export const CASTLE_ROOM_BY_ID = Object.fromEntries(CASTLE_ROOMS.map((r, i) => [r.id, { ...r, index: i + 1 }]));

/** どの棟にも出る部屋の重み（base）と、1 つの階の上限（max）。棟の部屋（rooms）は、重み ×wingMul */
export const CASTLE_MIX = {
  base: { gate: 0, bedchamber: 1.2, mirror: 0.8, audience: 0.7, bath: 0.7, wardrobe: 0.8, banquet: 0.8, treasury: 0.6, dungeon: 0.7, incense: 0.7, classroom: 0.7, chapel: 0.5, flesh: 0.35, womb: 0.2, milking: 0.25, moan: 0.35, garden: 0 },
  max: { garden: 0, gate: 1, audience: 1, bath: 1, treasury: 1, chapel: 1, womb: 1, milking: 2 },
  wingMul: 3
};

/**
 * 棟（階の種類 = data/brothelFloors.js の id）
 *   1 階（lobby）と城の主の間（throne）：いろいろな部屋がまざる。rooms の重みで選ぶ。must：顔の部屋（いちばん大きな部屋）・start：始まりの部屋・noRaw：生々しい部屋は出さない
 *   2〜6 階（2026-12-05）：theme の部屋だけの階（どの部屋も、廊下も、その種類）。入った瞬間に、その階と分かる。must があれば、顔の部屋だけ別（肉の深層の胎内）
 */
export const CASTLE_WINGS = {
  lobby: { must: 'gate', start: 'gate', noRaw: true, rooms: { bedchamber: 2, banquet: 2, audience: 1, wardrobe: 1, chapel: 1, incense: 1 } },
  corridor: { theme: 'bedchamber' },
  mirrorHall: { theme: 'mirror' },
  bathhouse: { theme: 'bath' },
  counter: { theme: 'treasury' },
  captives: { theme: 'dungeon' },
  incense: { theme: 'incense' },
  academy: { theme: 'classroom' },
  fleshDepths: { theme: 'flesh', must: 'womb' },
  milkery: { theme: 'milking', must: 'moan' },   // 顔の部屋は、嬌声の寝所（搾られている声が、いちばん大きな部屋から）
  throne: { must: 'audience', start: 'chapel', noRaw: true, rooms: { chapel: 1, bedchamber: 1, mirror: 1 } },
  // 2026-12-05（作り直し。data/brothelFloors.js の CASTLE_TIERS）
  gate: { theme: 'garden' },                                                                                   // 第 1 階層：城門前（庭）
  servants: { must: 'wardrobe', start: 'wardrobe', noRaw: true, rooms: { wardrobe: 2, banquet: 2, bath: 1, bedchamber: 1 } },   // 第 2 階層・下：使用人の区画（詰所・厨房・洗濯場）
  greatHall: { theme: 'banquet' },                                                                             // 第 3 階層・下：大広間（宴）
  gallery: { must: 'audience', start: 'chapel', noRaw: true, rooms: { chapel: 2, audience: 1, mirror: 1 } },  // 第 3 階層・上：楽士の桟敷
  overlook: { must: 'moan', start: 'incense', rooms: { incense: 2, moan: 2, bedchamber: 1 } }                  // 第 4 階層・上：見下ろしの桟敷
};

/** 部屋が得意な子：その部屋にいる子の一部が、この子たちに入れ替わる（CASTLE_FAV_CHANCE。ボス・ユニークは入れ替えない） */
export const CASTLE_FAVORITES = {
  // 2026-12-10：城の子の付け替え（data/enemies.js の RESTAGE）に合わせて、城に残る子で
  gate: ['queenSucc', 'squatBunny'], bedchamber: ['peachHorn', 'violetHorn', 'whiteSucc'], mirror: ['copyImp', 'queenSucc'],
  audience: ['queenSucc', 'clawFiend'], bath: ['whiteSucc', 'crestGal'], wardrobe: ['crestGal', 'squatBunny'],
  banquet: ['queenSucc', 'dragonMiko'], treasury: ['dragonMiko', 'clawFiend'], dungeon: ['clawFiend', 'bully'],
  incense: ['whiteSucc', 'copyImp'], classroom: ['seniorWitch', 'prefect', 'shrinkWitch'], chapel: ['whiteSucc', 'fallingAngel'],
  flesh: ['crestGal', 'violetHorn', 'peachHorn'], womb: ['peachHorn', 'violetHorn', 'whiteSucc'],
  milking: ['squatBunny', 'clawFiend', 'bully'], moan: ['crestGal', 'peachHorn', 'violetHorn'],
  garden: ['squatBunny', 'copyImp']
};
export const CASTLE_FAV_CHANCE = 0.45;

/** 部屋の組み合わせ：その部屋で、淫魔城の組（data/girlCombos.js）が、そろって湧く。その部屋で放つと、本領発揮（CASTLE_ROOM_COMBO） */
export const CASTLE_COMBOS = {
  audience: ['throneFootrest', 'castleLords'], bedchamber: ['hornBedtime', 'crestTongue'], classroom: ['remedialDemo', 'afterSchool'],
  chapel: ['almsCleansing', 'fallenChapel'], treasury: ['lootTribute', 'hoardCopy'], dungeon: ['lootTribute'], bath: ['secretShelter'],
  incense: ['scentQueue'], wardrobe: ['scentQueue'], banquet: ['bellRush'], mirror: ['hoardCopy'],
  flesh: ['crestTongue', 'scentQueue'], womb: ['hornBedtime', 'fallenChapel'], milking: ['lootTribute', 'throneFootrest'], moan: ['crestTongue', 'bellRush'], garden: []
};
// ゲストとの組（2026-12-05。data/stageGuests.js）：城に召し上げられた子 ＋ 城の子
for (const [room, id] of [['dungeon', 'collarHandover'], ['milking', 'collarHandover'], ['chapel', 'veiledConfession'], ['womb', 'veiledConfession'], ['classroom', 'shrinkLesson'], ['banquet', 'banquetDance'], ['milking', 'milkSqueeze'], ['bedchamber', 'jealousPamper'], ['womb', 'jealousPamper']]) CASTLE_COMBOS[room].push(id);

/**
 * 部屋の地の利：その組の部屋で組み合わせ技を放つと、技が強くなり（balance.stages.brothel.comboRoom.mul）、部屋のしくみと連動した効果が足される
 *   fx は data/girlCombos.js の効果と同じ形（combatGirlCombo.comboAtom）
 */
export const CASTLE_ROOM_COMBO = {
  audience: { text: '謁見の間で、ひざまずかされる', log: '玉座の前で、頭を下げさせられた', fx: [{ do: 'status', id: 'pinned', turns: 1 }, { do: 'status', id: 'weakExposed', turns: 3 }] },
  bedchamber: { text: '天蓋の寝台の上で', log: '寝台に寝かされて、離れられなくなった', fx: [{ do: 'status', id: 'dependent', turns: 3 }, { do: 'density', n: 20 }] },
  classroom: { text: '教壇の上で、実演台に', log: '教室じゅうの前で、実演の台にされた', fx: [{ do: 'call', n: 3 }, { do: 'density', n: 40 }] },
  chapel: { text: '堕ちた祭壇の前で', log: '祭壇の前で、弱みをさらされた', fx: [{ do: 'status', id: 'weakExposed', turns: 3 }, { do: 'status', id: 'charmed', turns: 2 }] },
  treasury: { text: '宝の山の上で、貢がされる', log: '宝物庫で、持ち物ごと貢がされた', fx: [{ do: 'gold', pct: 0.06 }, { do: 'density', n: 20 }] },
  dungeon: { text: '牢の中で、鎖につながれる', log: '牢の鎖につながれた', fx: [{ do: 'status', id: 'pinned', turns: 2 }, { do: 'call', n: 2 }] },
  bath: { text: '湯けむりの中で、のぼせる', log: '湯気の中で、頭がぼんやりした', fx: [{ do: 'status', id: 'dreamFog', turns: 2 }, { do: 'density', n: 25 }] },
  incense: { text: '魔香の煙の中で', log: '甘い煙で、経験値が濃くなった', fx: [{ do: 'density', n: 45 }] },
  wardrobe: { text: '衣装室で、着せかえられる', log: '衣装室で、小姓の衣装を着せられた', fx: [{ do: 'gear', who: 0, id: 'pageCostume' }] },
  banquet: { text: '宴の真ん中で、見世物に', log: '宴の客たちに、ぜんぶ見られた', fx: [{ do: 'call', n: 3 }, { do: 'status', id: 'charmed', turns: 2 }] },
  mirror: { text: '魔鏡に、映されながら', log: '魔鏡に、自分の情けない顔を見せられた', fx: [{ do: 'status', id: 'gazeLocked', turns: 2 }, { do: 'density', n: 20 }] },
  flesh: { text: '肉の壁に、押しこまれる', log: '脈打つ肉の壁に、からだごと埋められた', fx: [{ do: 'status', id: 'pinned', turns: 1 }, { do: 'density', n: 40 }] },
  womb: { text: '城の胎内で、溶かされる', log: '胎内の熱で、経験値がどろどろに濃くなった', fx: [{ do: 'density', n: 70 }, { do: 'weak', id: 'afterglow', pct: 6 }] },
  milking: { text: '搾りの台に、つながれる', log: '搾りの台につながれて、城の蓄えにされた', fx: [{ do: 'status', id: 'pinned', turns: 2 }, { do: 'density', n: 30 }] },
  garden: { text: '花壇の上に、押したおされる', log: '城門前の花壇で、花の香りごと押したおされた', fx: [{ do: 'status', id: 'charmed', turns: 2 }, { do: 'density', n: 15 }] },
  moan: { text: '嬌声に、かき消される', log: 'まわりの声にまぎれて、自分の声も、もう分からない', fx: [{ do: 'status', id: 'charmed', turns: 2 }, { do: 'density', n: 30 }] }
};

/** 廊下の床（部屋でない床。棟に corridor が無ければ、ふつうの石畳） */
export const CASTLE_CORRIDOR = { floor: ['#2e1c36', '#2a1932'], line: '#ff8fc0' };
