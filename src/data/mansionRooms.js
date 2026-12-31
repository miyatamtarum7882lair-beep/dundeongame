// File: src/data/mansionRooms.js
// ステージ 4「夢見の屋敷」の部屋と棟（2026-12-01。docs/new-stage4/plan.md 2・3 章）
//   1 つの階は、いくつもの部屋でできていて、部屋ごとに種類がある。棟（階のくじ）が、出やすい部屋を決める
//   部屋の床の色・置き物は dungeon/mansionRooms.js、しくみは battle/combatMansion.js
//   ※ 屋敷ぜんたいのしくみ（おもてなし・お屋敷の決まり・メイドの巡回・主の鍵）は、あとで

// 部屋の種類。id の並び（index + 1）は、地図の部屋の番号（kindMap）。0 は廊下
//   floor：床の色 [a, b]（市松）・line：床の模様の色／label：部屋の名前（階の始めの知らせ・札）／openAir：空の下の場所（その階は、始まりの場所も客室にしない）
export const MANSION_ROOMS = [
  { id: 'hall', label: '玄関ホール', floor: ['#5a1f33', '#541c30'], line: '#c9a24a' },
  { id: 'guest', label: '客室', floor: ['#6a3350', '#64304b'], line: '#e7a8c8' },
  { id: 'dining', label: '大食堂', floor: ['#4a3a4a', '#d8cfd8'], line: '#8a7a8a', checker: true },
  { id: 'bath', label: '大浴場', floor: ['#5d7f96', '#58798f'], line: '#a9d2e6' },
  { id: 'lab', label: '魔女の研究室', floor: ['#2e2440', '#2a2139'], line: '#9b6bff' },
  { id: 'library', label: '書庫', floor: ['#4a3324', '#452f21'], line: '#6b4a32' },
  { id: 'garden', label: '庭園', floor: null, line: null, grass: true, openAir: true },
  { id: 'shrine', label: '狐の社', floor: ['#6b6256', '#655c51'], line: '#c23b3b', openAir: true },
  // 2026-12-01（2 回目）：残りの 10 種類
  { id: 'portrait', label: '肖像画の回廊', floor: ['#4a2030', '#451d2d'], line: '#c9a24a' },
  { id: 'kitchen', label: '厨房', floor: ['#d9d2c8', '#cfc7bc'], line: '#8a8070', checker: true },
  { id: 'laundry', label: '洗濯場', floor: ['#7c8a96', '#76838f'], line: '#c9d6e0' },
  { id: 'ballroom', label: '舞踏室', floor: ['#5a4a2a', '#52432a'], line: '#ffd36b' },
  { id: 'music', label: '音楽室', floor: ['#3e2a4a', '#3a2745'], line: '#d8b8ff' },
  { id: 'chapel', label: '礼拝堂', floor: ['#4f4a5e', '#4a4558'], line: '#ffe6a0' },
  { id: 'punish', label: 'お仕置き部屋', floor: ['#2a1a22', '#26171f'], line: '#ff4fa3' },
  { id: 'dorm', label: 'メイドの寮', floor: ['#5e4a3e', '#58463a'], line: '#e8c8a8' },
  { id: 'clock', label: '時計塔', floor: ['#3a3440', '#36303c'], line: '#c9a24a' },
  { id: 'greenhouse', label: '温室', floor: null, line: null, grass: true }
];
export const MANSION_ROOM_BY_ID = Object.fromEntries(MANSION_ROOMS.map((r, i) => [r.id, { ...r, index: i + 1 }]));
/** どの棟にも出る部屋の重み（base）と、1 つの階の上限（max）。棟の部屋（rooms）は、重み ×wingMul（同じ階に、いろいろな部屋が混ざるように） */
export const MANSION_MIX = {
  base: { hall: 0.5, guest: 1.5, dining: 1, bath: 1, lab: 1, library: 1, garden: 1, shrine: 0.7, portrait: 1, kitchen: 0.8, laundry: 0.8, ballroom: 0.8, music: 0.8, chapel: 0.7, punish: 0.6, dorm: 0.8, clock: 0.6, greenhouse: 0.8 },
  max: { hall: 1, guest: 3, dining: 2, bath: 1, lab: 2, library: 2, garden: 2, shrine: 1, portrait: 2, kitchen: 1, laundry: 1, ballroom: 1, music: 1, chapel: 1, punish: 1, dorm: 1, clock: 1, greenhouse: 1 },
  wingMul: 3
};
/** 廊下（部屋でない床）の床：寄せ木の板 */
export const MANSION_CORRIDOR = { floor: ['#3d2a2f', '#39272c'], line: '#2b1d21' };

// 棟（階のくじ）：rooms の重みで、部屋の種類を選ぶ。must：その棟の顔になる部屋（1 つは必ず）
export const MANSION_WINGS = {
  front: { label: '表の棟', must: 'hall', rooms: { hall: 1, guest: 3, dining: 2, portrait: 2 } },
  servants: { label: '使用人の棟', must: 'kitchen', rooms: { kitchen: 2, laundry: 2, dorm: 2, punish: 1 } },
  prayer: { label: '祈りの棟', must: 'chapel', rooms: { chapel: 2, music: 2, portrait: 2 } },
  soiree: { label: '夜会の棟', must: 'ballroom', rooms: { ballroom: 2, dining: 2, music: 2 } },
  clock: { label: '時計の棟', must: 'clock', rooms: { clock: 2, library: 2, portrait: 1 } },
  bath: { label: '湯の棟', must: 'bath', rooms: { bath: 2, guest: 3, dining: 1 } },
  witch: { label: '魔女の棟', must: 'lab', rooms: { lab: 2, library: 3, greenhouse: 2 } },
  garden: { label: '庭の棟', must: 'garden', rooms: { garden: 3, shrine: 1, greenhouse: 2 } },
  shrine: { label: '社の棟', must: 'shrine', rooms: { shrine: 1, garden: 2, library: 1, guest: 1 } }
};
/**
 * 部屋が得意な子（2026-12-01）：その部屋にいる子の一部が、この子たちに入れ替わる（favChance。屋敷の子だけ・ユニークとボスは入れ替えない）
 *   その部屋のしくみと、相性がよい子
 */
export const MANSION_FAVORITES = {
  // 2026-12-10：メイドさん（観察して記録する）・ねこみみメイド（つまみ食い）が屋敷の子に。ミルクのお姉さん・トレーナーは草原の子になったので、ゲストへ
  // 2026-12-31：ご奉仕メイドちゃん（お出迎え・お食事・寝かしつけ）
  hall: ['brattyMaid', 'wetMaid', 'skirtMaid', 'jitoMaid', 'maidAlly'], guest: ['secretarySucc', 'jitoMaid', 'maidAlly'], dining: ['wetMaid', 'brattyMaid', 'nekoMaid', 'maidAlly'],
  bath: ['wetMaid', 'hoseOnee'], lab: ['latexDoll', 'smugAngel', 'glassSaint'], library: ['secretarySucc', 'maskedNun', 'jitoMaid'],
  garden: ['peonyFox', 'veilDancer'], shrine: ['bustFox', 'peonyFox'], portrait: ['smugAngel', 'secretarySucc'],
  kitchen: ['brattyMaid', 'skirtMaid', 'nekoMaid'], laundry: ['skirtMaid', 'wetMaid', 'nekoMaid'], ballroom: ['veilDancer', 'peonyFox'],
  music: ['veilDancer', 'smugAngel'], chapel: ['maskedNun'], punish: ['hoseOnee', 'brattyMaid'], dorm: ['brattyMaid', 'skirtMaid', 'wetMaid', 'nekoMaid', 'maidAlly'],
  clock: ['latexDoll', 'secretarySucc', 'jitoMaid'], greenhouse: ['peonyFox']
};
export const MANSION_FAV_CHANCE = 0.5;

/**
 * ほかのステージの子（ゲスト。2026-12-03）：その部屋に合う、ステージ 1〜3 の子。部屋にいる子の一部（balance.stages.mansion.mix.guestChance）が入れ替わる
 *   ボスは来ない。組み合わせ（MANSION_COMBOS）の相方になる子も、ここに入れておく
 */
export const MANSION_GUESTS = {
  hall: ['fallenSister', 'traineeSuccubus', 'tamer'], guest: ['sweetOnee', 'pamperOnee', 'milkMama'], dorm: ['traineeSuccubus', 'thiefChan', 'tamer', 'hipThief'],   // 2026-12-10：メイドさん・ねこみみメイドは屋敷の子になった
  bath: ['meltBunny', 'sweetOnee', 'bustOnee', 'bustSuccubus', 'milkMama', 'lickOnee'],
  shrine: ['kissDevil', 'shrinkWitch', 'bustSuccubus', 'sweetOnee'],
  lab: ['gooGirl', 'witchSuccubus', 'shrinkWitch', 'meltBunny', 'soleImp'],
  library: ['twinAngel', 'twinDevil', 'backBunny', 'witchSuccubus', 'pinkBreathImp', 'dropoutMage'],
  garden: ['peachGal', 'nigiIdol', 'thighBunny', 'pinkBreathImp', 'bustSuccubus', 'tamer', 'scentBunny'],
  greenhouse: ['pinkBreathImp', 'sweetOnee', 'nigiIdol', 'peachGal', 'milkMama', 'scentBunny'],
  ballroom: ['fallenDancer', 'bustSuccubus', 'meltBunny', 'bellGirl'],
  music: ['twinAngel', 'twinDevil', 'bustOnee', 'pinkBreathImp', 'fallenDancer', 'milkMama'],
  chapel: ['hypnoSister', 'fallenSister', 'fallenDancer'],
  punish: ['pamperOnee', 'clingBunny', 'shrinkWitch', 'loveBunny', 'tamer', 'collarImp'],
  kitchen: ['hipThief', 'thiefChan', 'plumpGal', 'pleadBunny', 'soleImp'],
  laundry: ['hipThief', 'thighBunny', 'bigHipBunny', 'hipOnee', 'soleImp'],
  portrait: ['kissBunny', 'kissDevil', 'backBunny'],
  clock: ['witchSuccubus', 'fallenSister', 'traineeSuccubus', 'sexyBunny', 'shrinkWitch', 'dropoutMage'],
  dining: ['pleadBunny', 'sweetOnee', 'pamperOnee', 'loveBunny', 'milkMama']
};

/**
 * 部屋の組み合わせ（2026-12-03）：その部屋で、組み合わせ技（data/girlCombos.js）の組が、そろって湧く（mix.comboChance・1 つの階で mix.comboMax 組まで）
 *   組は、そばにいるだけで相乗効果が効き、となりで組み合わせ技を放つ。メイド長（ボス）の組は入れない
 */
//   2026-12-04：ゲストとの組（屋敷の子 ＋ ステージ 1〜3 の子。data/girlCombos.js の後ろの 12 組）を足した
export const MANSION_COMBOS = {
  // 2026-12-10 改革：屋敷の子が 1 人もいない組（ゲストどうし）は、その子たちのステージへ返した（docs/combo-reform.md）
  // 2026-12-31：ご奉仕メイドちゃんの組（data/fourCombos.js の careShift・bothMine）
  hall: ['wetThighCage', 'walkiesPaw', 'kittenTraining', 'maidTraining', 'careShift'], guest: ['cradleFootrest', 'agelessLullaby', 'scoreSummon', 'bothMine'], dorm: ['wetThighCage', 'stealUse', 'kittenTraining', 'maidTraining', 'catMaids', 'careShift'],
  bath: ['cradleFootrest', 'latherPafu', 'wetThighCage'],
  shrine: ['foxPair', 'foxWedding', 'bustContest', 'agelessLullaby'],
  lab: ['slimeBed', 'expFeast', 'dollhouse'],
  library: ['scoreSummon', 'secretaryLog', 'careShift'],
  garden: ['walkiesPaw', 'peonyStage', 'bustContest'],
  greenhouse: ['thousandLullaby', 'agelessLullaby', 'peonyStage'],
  ballroom: ['puppetDance', 'peonyStage', 'veilFever', 'banquetDance'],
  music: ['thousandLullaby', 'veilFever', 'puppetDance'],
  chapel: ['confessSanctify', 'hypnoConfession'],
  punish: ['walkiesPaw', 'kittenTraining', 'catMaids'],
  kitchen: ['stealUse', 'spillPick', 'pleadDuet', 'thieves', 'catMaids'],
  laundry: ['wetThighCage', 'stockingStomp', 'footTrio'],
  portrait: ['scoreSummon', 'scoredKisses'],
  clock: ['scoreSummon', 'judgeRecord', 'secretaryLog', 'dollhouse'],
  dining: ['pleadDuet', 'catMaids', 'secretaryLog', 'bothMine']
};

/**
 * 部屋の地の利（2026-12-04）：組み合わせ技を、その組の部屋（MANSION_COMBOS に入っている部屋）で放つと、本領発揮。
 *   技が強くなり（balance.stages.mansion.comboRoom.mul）、部屋のしくみと連動した効果が足される（fx は data/girlCombos.js の効果と同じ形）
 *   主人公か、先導の子が、その部屋にいるとき。text：画面の知らせ・log：記録
 *   roomMeter：部屋の値（nobose 大浴場ののぼせ・drowse 音楽室の眠気）を n 進める（満タンで、いつもの湯あたり・寝落ち）
 *   call：近くの子 n 人に気づかれる・bell：時計塔の鐘（階じゅうに居場所を知られる）
 */
export const MANSION_ROOM_COMBO = {
  hall: { text: '玄関ホールで、総出のお出迎え', log: 'メイドたちに呼ばれて、まわりの子が集まってくる', fx: [{ do: 'call', n: 2 }, { do: 'status', id: 'charmed', turns: 2 }] },
  guest: { text: '客室のベッドの上で', log: 'ベッドに寝かされて、離れられなくなった', fx: [{ do: 'status', id: 'dependent', turns: 3 }, { do: 'weak', id: 'afterglow', pct: 6 }] },
  dining: { text: '大食堂で、お代をいただきます', log: 'ごちそうのお代を払わされた', fx: [{ do: 'gold', pct: 0.06 }, { do: 'density', n: 20 }] },
  bath: { text: '湯けむりの中で、のぼせる', log: '湯気の中の組み合わせ技で、のぼせが一気にたまった', fx: [{ do: 'roomMeter', key: 'nobose', n: 3 }] },
  lab: { text: '魔法陣の上で、ちいちゃく', log: '研究室の薬で小さくされ、経験値が濃くなった', fx: [{ do: 'shrink', turns: 4 }, { do: 'density', n: 60 }] },
  library: { text: '本棚の影で、目隠し', log: '本棚の影で、見通しを奪われた', fx: [{ do: 'blind', turns: 2 }] },
  garden: { text: '花の香りに、まどわされる', log: '花壇の香りで、頭がぼんやりした', fx: [{ do: 'status', id: 'dreamFog', turns: 2 }, { do: 'density', n: 10 }] },
  greenhouse: { text: '蔓に、足をからめとられる', log: '温室の蔓に巻きつかれた', fx: [{ do: 'status', id: 'pinned', turns: 1 }, { do: 'density', n: 15 }] },
  shrine: { text: '狐の社で、化かされる', log: '社の狐火に化かされた', fx: [{ do: 'status', id: 'dreamFog', turns: 3 }] },
  portrait: { text: '肖像画たちに、見られている', log: '額縁の目が、ぜんぶこちらを見ている', fx: [{ do: 'status', id: 'gazeLocked', turns: 3 }] },
  kitchen: { text: '厨房で、味見される', log: '味見のついでに、経験値を濃くされた', fx: [{ do: 'density', n: 30 }, { do: 'spill', n: 1, chance: 0.5 }] },
  laundry: { text: 'シーツの陰に、くるまれる', log: '洗いたてのシーツにくるまれて、近くの子を呼ばれた', fx: [{ do: 'status', id: 'pinned', turns: 1 }, { do: 'call', n: 3 }] },
  ballroom: { text: '舞踏室の真ん中へ、誘われる', log: '踊りの輪の真ん中で、目が離せない', fx: [{ do: 'status', id: 'gazeLocked', turns: 2 }, { do: 'status', id: 'charmed', turns: 2 }] },
  music: { text: '子守歌に、まぶたが重くなる', log: '子守歌の中の組み合わせ技で、眠気が一気にたまった', fx: [{ do: 'roomMeter', key: 'drowse', n: 3 }] },
  chapel: { text: '礼拝堂で、懺悔させられる', log: '祭壇の前で、弱みをさらされた（動けない）', fx: [{ do: 'status', id: 'pinned', turns: 2 }, { do: 'status', id: 'weakExposed', turns: 3 }] },
  punish: { text: '独房で、檻に入れられる', log: 'お仕置き部屋で、檻に閉じこめられた', fx: [{ do: 'cage', hp: 3, turns: 6, drain: 0.02 }] },
  dorm: { text: 'メイドの寮で、着替えさせられる', log: '寮で、メイド服を着せられた', fx: [{ do: 'gear', who: 0, id: 'maidDress' }, { do: 'status', id: 'handLed', turns: 2 }] },
  clock: { text: '時計塔の鐘が、鳴りひびく', log: '鐘の音で、階じゅうに居場所を知られた', fx: [{ do: 'bell' }, { do: 'relay' }] }
};

/** 階ごとの棟：1 階は表の棟。最後の階（主の間）も表の棟。あいだは、くじ（同じ棟は続けない） */
export function mansionWingOf(floor, last, rnd = Math.random, prev = null) {
  if (floor <= 1 || floor >= last) return 'front';
  const ids = Object.keys(MANSION_WINGS).filter((id) => id !== 'front' && id !== prev);
  return ids[Math.floor(rnd() * ids.length)];
}
