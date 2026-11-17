// File: src/data/soloScenesCD.js
// 果て方 C・D の台詞（どちらも、突然果ててしまうので「責め」は無い。[果てる瞬間の一言, 余韻]）
//   GAZE（C・見とれて果てる）：触れられてもいない、軽い技で果ててしまった。「こんな攻撃でイっちゃったの？」
//   BURST（D・暴発）：焦らされたまま逃げたのに、何でもない一撃で暴発してしまった。「逃げられたと思った？」
export const SOLO_GAZE = {};

export const SOLO_BURST = {};

const GAZE_GENERIC = ['え……こんな攻撃で、イっちゃったの？', '触ってもいないのに……情けない♡'];
const BURST_GENERIC = ['逃げられたと思った？ ……ほら、暴発♡', '焦らされたまま逃げるから、こうなるの♡'];

/** C・D の台詞 { peak, after } */
export function cdLinesFor(speciesId, kind) {
  const [peak, after] = (kind === 'gaze' ? SOLO_GAZE[speciesId] ?? GAZE_GENERIC : SOLO_BURST[speciesId] ?? BURST_GENERIC);
  return { peak, after };
}
