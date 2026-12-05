// File: src/data/stageGuests.js
// ステージごとのゲスト（2026-12-05。docs/final-girls/stage-guests.md）
//   ほかのステージの子が、そのステージに合う理由をもって、まざって出る（全体の balance.dungeon.guestShare ぐらい。data/stages.js の stageGuests）
//   combos：そのステージの子 ＋ ゲストの組（data/girlCombos.js の guest）。片方が湧くと、相方を連れてきやすい（invite 0.5）
//   屋敷（ステージ 4）は、部屋ごとのゲスト（data/mansionRooms.js の MANSION_GUESTS・MANSION_COMBOS）。ここはその全員をまとめたもの
//   淫魔城（ステージ 5）は、部屋の組（data/castleRooms.js の CASTLE_COMBOS）にも入れてある
//   ボスは来ない
import { MANSION_GUESTS } from './mansionRooms.js';

export const STAGE_GUESTS = {
  // 迷宮：深いところから、下見に来た子（実習の見習い・新人メイド・あしうら、城からの使いの首輪の小悪魔）
  dungeon: {
    theme: '深いところから、下見に来た子',
    girls: ['traineeSuccubus', 'nekoMaid', 'soleImp', 'collarImp'],
    combos: ['firstPractice', 'maidTraining', 'collarDelivery']
  },
  // 草原：野原へ、遊びに来た子（ピクニックの子・昼寝のくっつき・お屋敷のミルク・草むらに隠れる猫）
  meadow: {
    theme: '野原へ、遊びに来た子',
    girls: ['peachGal', 'plumpGal', 'clingBunny', 'milkMama', 'hushCat'],
    combos: ['meadowNap', 'pastureMilk', 'grassSecret']
  },
  // 繁華街：夜の街に、出稼ぎに来た子（踊り子・バニー・お尻のお姉さん・人形のショーウィンドウ、城の客引き・海賊・満員のお姉さん）
  district: {
    theme: '夜の街に、出稼ぎに来た子',
    girls: ['fallenDancer', 'sexyBunny', 'hipOnee', 'latexDoll', 'bellGirl', 'pirate', 'crowdOnee'],
    combos: ['streetBell', 'pocketPlead', 'lastTrain']
  },
  // 屋敷：部屋ごとに、その部屋に合う子（data/mansionRooms.js）
  mansion: {
    theme: 'お屋敷に招かれた客',
    girls: [...new Set(Object.values(MANSION_GUESTS).flat())],
    combos: []
  },
  // 淫魔城：城に召し上げられた子（お屋敷のトレーナー・仮面のシスター・ミルクのお姉さん、繁華街の魔女・ひとりじめのお姉さん、迷宮の堕ちたシスター）
  brothel: {
    theme: '城に召し上げられた子',
    girls: ['tamer', 'maskedNun', 'milkMama', 'shrinkWitch', 'pamperOnee', 'fallenSister'],
    combos: ['collarHandover', 'veiledConfession', 'shrinkLesson']
  }
};
