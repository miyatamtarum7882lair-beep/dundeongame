// File: src/data/stageGuests.js
// ステージごとのゲスト（2026-12-05。docs/final-girls/stage-guests.md）
//   ほかのステージの子が、そのステージに合う理由をもって、まざって出る（全体の balance.dungeon.guestShare ぐらい。data/stages.js の stageGuests）
//   combos：そのステージの子 ＋ ゲストの組（data/girlCombos.js の guest）。片方が湧くと、相方を連れてきやすい（invite 0.5）
//   屋敷（ステージ 4）は、部屋ごとのゲスト（data/mansionRooms.js の MANSION_GUESTS・MANSION_COMBOS）。ここはその全員をまとめたもの
//   淫魔城（ステージ 5）には、ゲストはいない：ウェブのいちばん育った子が、どのステージからでも来る（2026-12-31。battle/castleCall.js）
//   ボスは来ない
import { MANSION_GUESTS } from './mansionRooms.js';

export const STAGE_GUESTS = {
  // 2026-12-10：子の出るステージを付け替えた（data/enemies.js の RESTAGE）。組み合わせの改革（docs/combo-reform.md）で、組がそのステージでそろうように、ゲストを足した
  // 迷宮：深いところから、下見に来た子（実習の見習い・あしうら・お屋敷のねこみみメイド・淫紋ギャル・堕ちたシスターの昔の仲間）と、地の底の女王と大悪魔に会いに来た二人（2026-12-31：竜娘・妹サキュバス）
  dungeon: {
    theme: '深いところから、下見に来た子',
    girls: ['traineeSuccubus', 'soleImp', 'nekoMaid', 'crestGal', 'hypnoSister', 'dragonMiko', 'violetHorn'],
    combos: ['firstPractice', 'spillPick', 'crestTongue', 'hypnoBell', 'fallenClergy', 'crestSeal', 'castleLords', 'dragonClaw']
  },
  // 草原：野原へ、遊びに来た子（ピクニックの子・昼寝のくっつき・迷宮の首輪の小悪魔・ひとりじめしに来たお姉さん・牧場を手伝うバニーメイド）
  meadow: {
    theme: '野原へ、遊びに来た子',
    girls: ['peachGal', 'plumpGal', 'clingBunny', 'collarImp', 'pamperOnee', 'squatBunny'],
    combos: ['meadowNap', 'collarHandover', 'peachRain', 'hipWall', 'watchedCling', 'twoMamas', 'scentQueue', 'milkSqueeze']
  },
  // 繁華街：夜の街に、出稼ぎに来た子（踊り子・バニー・お尻のお姉さん・人形のショーウィンドウ・草原の鈴の子・夜のお店の甘やかしお姉さん・路地の猫・首輪の売り子・香りの売り子・見せなめのお姉さん）
  district: {
    theme: '夜の街に、出稼ぎに来た子',
    girls: ['fallenDancer', 'sexyBunny', 'hipOnee', 'latexDoll', 'bellGirl', 'sweetOnee', 'hushCat', 'collarImp', 'scentBunny', 'lickOnee'],
    combos: ['streetBell', 'drunkDance', 'bellRush', 'drunkPamper', 'pamperRelay', 'pamperHell', 'lootTribute', 'secretShelter']
  },
  // 屋敷：部屋ごとに、その部屋に合う子（data/mansionRooms.js）
  mansion: {
    theme: 'お屋敷に招かれた客',
    girls: [...new Set(Object.values(MANSION_GUESTS).flat())],
    combos: []
  },
  // 淫魔城：ウェブのいちばん育った子たちが、ステージの子（data/stages.js の stageRoster）。ゲストは、いない
  brothel: { theme: '城に招かれた子', girls: [], combos: [] },
  // 東洋の町（2026-12-15）：町の子（data/eastGirls.js の 6 人と、2026-12-31 に移ってきた子）と、町に来た理由のある子
  //   街区ごとの出やすさは data/terrainCast.js の east
  east: {
    theme: '東洋の町に来た子',
    girls: ['bustFox', 'peonyFox', 'oldFox', 'milkMama', 'fallenSister', 'veilDancer', 'bellGirl', 'pirate', 'pamperOnee'],
    combos: ['jealousPamper', 'flagRace']
  },
  // サキュバス学園（2026-12-19）：学園の子（data/academyGirls.js の 23 人と、2026-12-31 に移ってきた風紀委員長・上級生・いじめっ子）と、補習に来た子・見学に来た子
  //   区画ごとの出やすさは data/terrainCast.js の academy
  academy: {
    theme: '補習に来た子・見学に来た子',
    girls: ['dropoutMage', 'traineeSuccubus', 'nigiIdol', 'shrinkWitch', 'copyImp'],
    combos: ['libraryTutor', 'nurseIntern', 'idolUnit', 'remedialDemo', 'afterSchool', 'shrinkLesson', 'disciplineCopy', 'tinyToy']   // いじめっ子は、組に入らない
  },
  // 花ひらく水の都（2026-12-30）：この都の子（data/lagoonGirls.js の 15 人と、2026-12-31 に移ってきた純白のサキュバス・堕ちかけの天使）と、水辺が似合う、遊びに来た子。組は、この都の子と組むものだけ
  lagoon: {
    theme: '水の都へ、遊びに来た子',
    girls: ['sealNymph', 'veilDancer', 'goldBikini', 'pirate', 'sexyBunny', 'maskedNun'],
    combos: ['canopyVeil', 'twoCaptains', 'galEvening', 'starAndSeal', 'bunnyParade', 'veiledConfession']
  }
};
