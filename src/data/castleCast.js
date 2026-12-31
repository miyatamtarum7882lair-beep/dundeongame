// File: src/data/castleCast.js
// 淫魔城に来る子（2026-12-31 作り直し。docs/final-girls/castle-rebuild.md「顔ぶれ」）
//   利用者の決定：「ステージ５は、基本的に一番スキルウェブが育っているキャラが出てくるという仕様」
//   ・女の子のウェブの育った順に、上から called 人。冒険を始めたときに決まり、その冒険のあいだは変わらない
//   ・どの地図に出るかは、組の相手と、場所の好み（下の CASTLE_PLACES）で決まる
//   ・大階段の見張りは、上から 8 人。いちばん育った子が、最上階の手前の重臣
//   決め方は battle/castleCall.js。ここは、数と好みの表だけ
//   前は、城にしか出ない子が 14 人いて、地図ごとに手で決めていた。その子たちは、ほかのステージへ移った（data/enemies.js の RESTAGE）
export const CASTLE_CAST_CFG = {
  called: 18,                 // 来る人数
  perMap: 6,                  // 1 枚の地図の顔ぶれ（組の相方は、別に足す）
  maps: [[6, 4], [12, 3], [18, 2]],   // [何番目まで, 何枚の地図に出るか]：育った子ほど、あちこちで会う
  comboMax: 3,                // 1 枚の地図の組（育った子どうしの組から）
  signature: 1,               // そのうち、必ずそろって湧く組の数
  growthWeight: 1.5,          // いちばん育った子の出やすさ（1 ＋ この数）
  mateWeight: 0.5             // 組の相方として来た子の出やすさ
};

/**
 * 場所の好み：その地図に合う系統・部位。合う子ほど、その地図に入りやすい（来るか来ないかは、変わらない）
 *   watch：大階段の見張り [ふつう, もっと強い] が、育った順の何番目か（どちらの階段になるかは、くじ）
 *   enemyAdd：敵の数の上のせ（地図が広いので）
 */
export const CASTLE_PLACES = {
  gate: { lineages: ['bunny', 'thief', 'gal'], parts: ['hip'], enemyAdd: 1 },                              // 城門前：庭のお出迎え
  servants: { lineages: ['maid', 'thief'], parts: ['hand'], watch: [8, 7], enemyAdd: 1 },                  // 使用人の区画
  academy: { lineages: ['school'], parts: ['hand', 'foot'], enemyAdd: 1 },                                 // 魔導の学び舎
  greatHall: { lineages: ['idol', 'gal'], parts: ['foot', 'hip'], watch: [6, 5], enemyAdd: 1 },            // 大広間：宴
  gallery: { lineages: ['fallen'], parts: ['mouth'], enemyAdd: 1 },                                        // 楽士の桟敷：礼拝堂
  milkery: { lineages: ['onee', 'monster'], parts: ['bust'], watch: [4, 3], enemyAdd: 1 },                 // 搾精場
  overlook: { lineages: ['imp', 'monster', 'bunny'], parts: ['mouth'], enemyAdd: 1 },                      // 見下ろしの桟敷
  corridor: { lineages: ['succubus', 'onee'], parts: ['bust'], watch: [2, 1], enemyAdd: 1 },               // 寝室の回廊
  mirrorHall: { lineages: ['imp', 'succubus', 'idol'], parts: ['mouth', 'foot'], enemyAdd: 1 },            // 魔鏡の吹き抜け
  throne: { lineages: [], parts: [] }
};
/** 顔ぶれを決める地図（最上階は、城の主と、来る子の全員から） */
export const CASTLE_CAST_MAPS = Object.keys(CASTLE_PLACES).filter((id) => id !== 'throne');

/**
 * 城に来た子の、エリートの能力（balance.elite.traits の id）。城では全員がエリート（オーラは系統の色）
 *   生まれつきの能力を持つ子（data/stage5Girls.js の native）は、自分の能力のまま。ほかの子は、系統で決まる（同じ子なら、いつも同じ）
 */
export const CASTLE_TRAITS = {
  thief: ['swift', 'lastWish'], imp: ['gourmet', 'elusive'], maid: ['guardian', 'packLeader'], succubus: ['leech', 'allure'],
  gal: ['swift', 'gourmet'], onee: ['regen', 'allure'], fallen: ['veil', 'regen'], idol: ['caller', 'packLeader'],
  bunny: ['allure', 'beckon'], monster: ['regen', 'thorns'], school: ['gaze', 'caller']
};

/** 育ちが同じときの順番：前に城にいた子から（まだだれも育っていないときの、城の顔ぶれ） */
export const CASTLE_REGULARS = [
  'queenSucc', 'violetHorn', 'clawFiend', 'peachHorn', 'dragonMiko', 'whiteSucc', 'crestGal', 'squatBunny', 'fallingAngel',
  'seniorWitch', 'prefect', 'copyImp', 'shrinkWitch', 'bully', 'veilDancer', 'collarImp', 'maskedNun', 'pamperOnee',
  'tamer', 'milkMama', 'scentBunny', 'lickOnee', 'jitoMaid', 'nekoMaid', 'dropoutMage', 'bellGirl', 'crowdOnee', 'hushCat', 'rainOnee', 'pirate'
];
