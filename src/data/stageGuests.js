// File: src/data/stageGuests.js
// ステージごとのゲスト（2026-12-05。docs/final-girls/stage-guests.md）
//   ほかのステージの子が、そのステージに合う理由をもって、まざって出る（全体の balance.dungeon.guestShare ぐらい。data/stages.js の stageGuests）
//   combos：そのステージの子 ＋ ゲストの組（data/girlCombos.js の guest）。片方が湧くと、相方を連れてきやすい（invite 0.5）
//   屋敷（ステージ 4）は、部屋ごとのゲスト（data/mansionRooms.js の MANSION_GUESTS・MANSION_COMBOS）。ここはその全員をまとめたもの
//   淫魔城（ステージ 5）は、地図ごとのゲストと看板の組（data/castleCast.js）。ここはその全員をまとめたもの
//   ボスは来ない
import { MANSION_GUESTS } from './mansionRooms.js';
import { CASTLE_ALL_GUESTS } from './castleCast.js';

export const STAGE_GUESTS = {
  // 2026-12-10：子の出るステージを付け替えた（data/enemies.js の RESTAGE）。組み合わせの改革（docs/combo-reform.md）で、組がそのステージでそろうように、ゲストを足した
  // 迷宮：深いところから、下見に来た子（実習の見習い・あしうら・お屋敷のねこみみメイド・城の淫紋ギャル・堕ちたシスターの昔の仲間）
  dungeon: {
    theme: '深いところから、下見に来た子',
    girls: ['traineeSuccubus', 'soleImp', 'nekoMaid', 'crestGal', 'hypnoSister'],
    combos: ['firstPractice', 'spillPick', 'crestTongue', 'hypnoBell', 'fallenClergy']
  },
  // 草原：野原へ、遊びに来た子（ピクニックの子・昼寝のくっつき・迷宮の首輪の小悪魔・ひとりじめしに来たお姉さん）
  meadow: {
    theme: '野原へ、遊びに来た子',
    girls: ['peachGal', 'plumpGal', 'clingBunny', 'collarImp', 'pamperOnee'],
    combos: ['meadowNap', 'collarHandover', 'peachRain', 'hipWall', 'watchedCling', 'twoMamas']
  },
  // 繁華街：夜の街に、出稼ぎに来た子（踊り子・バニー・お尻のお姉さん・人形のショーウィンドウ・草原の鈴の子・夜のお店の甘やかしお姉さん・路地の猫・首輪の売り子）
  district: {
    theme: '夜の街に、出稼ぎに来た子',
    girls: ['fallenDancer', 'sexyBunny', 'hipOnee', 'latexDoll', 'bellGirl', 'sweetOnee', 'hushCat', 'collarImp'],
    combos: ['streetBell', 'drunkDance', 'bellRush', 'drunkPamper', 'pamperRelay', 'pamperHell', 'lootTribute', 'secretShelter']
  },
  // 屋敷：部屋ごとに、その部屋に合う子（data/mansionRooms.js）
  mansion: {
    theme: 'お屋敷に招かれた客',
    girls: [...new Set(Object.values(MANSION_GUESTS).flat())],
    combos: []
  },
  // 淫魔城：城に召し上げられた子。地図ごとに、その場所に合う子だけが来る（2026-12-05 作り直し。data/castleCast.js）
  brothel: {
    theme: '城に召し上げられた子',
    girls: CASTLE_ALL_GUESTS,
    combos: ['veiledConfession', 'milkSqueeze', 'jealousPamper', 'remedialDemo', 'afterSchool', 'scentQueue']   // 2026-12-10 改革：落ちこぼれ魔導師・香りのバニー（城のゲスト）との組も
  },
  // 東洋の町（2026-12-15）：町の 6 人（data/eastGirls.js）と、町に来た理由のある子
  //   街区ごとの出やすさは data/terrainCast.js の east
  east: {
    theme: '東洋の町に来た子',
    girls: ['bustFox', 'peonyFox', 'oldFox', 'shrinkWitch', 'milkMama', 'fallenSister', 'veilDancer', 'bellGirl', 'pirate', 'dragonMiko'],
    combos: []
  },
  // サキュバス学園（2026-12-19）：学園の 23 人（data/academyGirls.js）と、学園に通う・見学に来た子
  //   区画ごとの出やすさは data/terrainCast.js の academy
  academy: {
    theme: '学園に通う子・見学に来た子',
    girls: ['prefect', 'seniorWitch', 'bully', 'dropoutMage', 'traineeSuccubus', 'nigiIdol'],
    combos: ['dressCheck', 'witchLesson', 'libraryTutor', 'nurseIntern', 'idolUnit', 'patrolTrio']   // 2026-12-20：学園のゲストとの組（data/academyCombos.js）。いじめっ子は、組に入らない
  },
  // 花ひらく水の都（2026-12-30）：この都の 15 人（data/lagoonGirls.js）と、水辺が似合う、遊びに来た子。組は、この都の子と組むものだけ（data/lagoonCombos.js の guest: 'lagoon'）
  lagoon: {
    theme: '水の都へ、遊びに来た子',
    girls: ['sealNymph', 'veilDancer', 'goldBikini', 'pirate', 'sexyBunny'],
    combos: ['canopyVeil', 'twoCaptains', 'galEvening', 'starAndSeal', 'bunnyParade']
  }
};
