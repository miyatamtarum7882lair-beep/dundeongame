// File: src/data/soloScenesCD.js
// 果て方 C・D の台詞（どちらも、突然果ててしまうので「責め」は無い。[果てる瞬間の一言, 余韻]）
//   GAZE（C・見とれて果てる）：触れられてもいない、軽い技で果ててしまった。「こんな攻撃でイっちゃったの？」
//   BURST（D・暴発）：焦らされたまま逃げたのに、何でもない一撃で暴発してしまった。「逃げられたと思った？」
export const SOLO_GAZE = {};

export const SOLO_BURST = {};

// 共通の台詞は [果てる瞬間, 余韻] の組を並べ、1 組を引く
const GAZE_GENERIC = [
  ['え……こんな攻撃で、イっちゃったの？', '触ってもいないのに……情けない♡'],
  ['え、いまので？ ……見とれてただけだよね？', 'ぽーっとしてるうちに、ぜんぶ出ちゃった♡'],
  ['うそ……軽く当てただけなのに？', 'わたしを見てただけで、負けちゃったね♡']
];
const BURST_GENERIC = [
  ['逃げられたと思った？ ……ほら、暴発♡', '焦らされたまま逃げるから、こうなるの♡'],
  ['あれ、もう？ ……ぷっ、暴発♡', 'まだ濃いの、いっぱい残ってるのに……もったいない♡'],
  ['ちょんって当てただけで……あはっ♡', '我慢してたつもり？ ……ぜんぶ、顔に出てたよ']
];

/** C・D の台詞 { peak, after } */
export function cdLinesFor(speciesId, kind) {
  const list = kind === 'gaze' ? SOLO_GAZE[speciesId] ?? GAZE_GENERIC : SOLO_BURST[speciesId] ?? BURST_GENERIC;
  const [peak, after] = Array.isArray(list[0]) ? list[Math.floor(Math.random() * list.length)] : list;
  return { peak, after };
}
