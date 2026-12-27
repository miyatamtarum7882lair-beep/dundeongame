// File: src/data/comboSkills.js
// 組み合わせ技（二人の連携技。必殺技と同じくらいの演出と効果）。battle/combatCombo.js が使う。
//   固有：特定の二人だけが持つ技（COMBOS）。いちばん強い
//   まとまり：同じまとまり（enemyGroups.js）の二人の技（GROUP_COMBOS）
//   汎用：どの二人でも使える技。二人がこすり合わせた部位で決まる（GENERIC_COMBOS）
// 項目
//   name：技名／attr：演出の部位／shapes：散る形
//   intro：[一人目の台詞, 二人目の台詞]（始まり）／texts：一撃ごとの言葉（二人が交互に）／finish：決めの台詞
//   status：決まったときにかかる状態 { id, turns }
//   chant：連携拘束の「せーの♡」のたびの掛け声（二人で交互に）
//   effect：まとまりの技の追加効果（combatUnite.uniteEffect）
//   density：濃くする量の倍率（省略 1）

import { GIRL_PAIRS } from './girlCombos.js';

const G = (name, attr, shapes, intro, texts, finish, status, chant, extra = {}) => ({ name, attr, shapes, intro, texts, finish, status, chant, ...extra });

// ---- 汎用（こすり合わせた部位で決まる。部位が違えば mixed） ----
export const GENERIC_COMBOS = {
  mouth: G('ダブルキス・ふたり占め', 'mouth', ['lips', 'heart'],
    ['右のほっぺ、もーらい♡', 'じゃあ、左はわたし♡'],
    ['ちゅっ♡', 'ちゅぅ♡', '右から♡', '左から♡', 'ちゅぱ♡', 'んむ♡', 'ちゅるっ♡'],
    'ふたりで、ちゅぅぅ……っ♡ ごちそうさま', { id: 'gazeLocked', turns: 3 },
    ['せーの、ちゅっ♡', 'こんどは、こっち♡', 'ふたりで吸っちゃお♡', '息つぎ、させてあげない♡', 'くちびる、どっちが好き？']),
  bust: G('前後ぱふぱふサンド', 'bust', ['heart', 'bubble'],
    ['前から、ぱふっ♡', '後ろからも、むにゅっ♡'],
    ['むにゅ♡', 'ぱふっ♡', 'ぎゅぅ♡', '前から♡', '後ろから♡', 'むにむに♡', '溺れちゃえ♡'],
    '前も後ろも、おっぱいでいっぱい……♡', { id: 'limp', turns: 3 },
    ['せーの、ぱふっ♡', 'ぎゅ～っ♡', 'はさんで、しぼって♡', '前と後ろで、むにゅー♡', '顔、どこにも逃げられないね♡']),
  hip: G('ダブルヒップ・サンドプレス', 'hip', ['heart', 'star'],
    ['おしりで、はさんであげる♡', 'ぎゅ～って、つぶしちゃお♡'],
    ['ずしっ♡', 'むぎゅ♡', 'どすん♡', '右から♡', '左から♡', 'ぐりぐり♡'],
    'おしりとおしりで、ぺちゃんこ♡', { id: 'pinned', turns: 1 },
    ['せーの、むぎゅっ♡', 'ずっしり♡', 'はさんで、ぐりぐり♡', '右と左で、ぎゅうぅ♡', 'もう、ぺったんこ♡']),
  foot: G('左右からの踏みしだき', 'foot', ['heart', 'ribbon'],
    ['右足は、わたしね♡', '左足は、わたし♡'],
    ['ふみっ♡', 'ぐりっ♡', 'ぎゅっ♡', 'ふみふみ♡', 'ぐりぐり♡', 'すりすり♡'],
    'ふたりの足で、とろとろ♡', { id: 'slowed', turns: 3 },
    ['せーの、ふみっ♡', 'ぐりぐり～♡', 'ふたりで踏んであげる♡', '右、左、右……♡', 'ふたり分の重さだよ♡']),
  hand: G('四本の手のくすぐり搾り', 'hand', ['petal', 'heart', 'star'],
    ['手は、四本あるよ？♡', 'ぜんぶ、触ってあげる♡'],
    ['つー♡', 'くりっ♡', 'こちょ♡', 'すり♡', 'にぎにぎ♡', 'しこしこ♡', 'ほらほら♡'],
    'ぜんぶの指で、しぼりきった♡', { id: 'weakened', turns: 3 },
    ['せーの、にぎっ♡', '四本で、ぎゅっ♡', 'どっちの手が好き？♡', 'くすぐったい？ ……やめないよ♡', '指、二十本ぶん♡']),
  mixed: G('上と下からの同時責め', 'bust', ['heart', 'heartLine'],
    ['上は、わたしが♡', '下は、わたしね♡'],
    ['上から♡', '下から♡', 'いっしょに♡', 'むにゅ♡', 'ちゅっ♡', 'ぎゅっ♡'],
    '上も下も、もう逃げられない♡', { id: 'dependent', turns: 3 },
    ['せーの♡', '上と下から、いっしょに♡', 'どっちで出しちゃう？♡', '上に気を取られたら、下から♡', 'ほら、どっちも気持ちいいね♡'])
};

// ---- まとまり（enemyGroups.js の名前と effect はそのまま。演出の言葉を足す） ----
export const GROUP_COMBOS = {};

// ---- 固有（特定の二人だけ。members の順で intro・texts の言い手が決まる） ----
//   2026-11-28：女の子の組（data/girlCombos.js）の 2 人組。3 人組は battle/combatGirlCombo.js が別に扱う
export const COMBOS = GIRL_PAIRS;

export const pairKey = (a, b) => [a, b].sort().join('|');
export const COMBO_BY_PAIR = Object.fromEntries(COMBOS.map((c) => [pairKey(...c.members), c]));
export const COMBO_BY_ID = Object.fromEntries(COMBOS.map((c) => [c.id, c]));

/** その二人の固有組み合わせ技（なければ null） */
export function uniqueComboOf(raceA, raceB) {
  return COMBO_BY_PAIR[pairKey(raceA, raceB)] ?? null;
}

/** その子が持っている固有組み合わせ技 */
export function combosOfRace(raceId) {
  return COMBOS.filter((c) => c.members.includes(raceId));
}
