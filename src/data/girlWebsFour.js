// File: src/data/girlWebsFour.js
// もと仲間の 4 人（data/fourGirls.js。2026-12-31）のスキルウェブ。作り方は、最後のステージからの子と同じ（data/girlWebs6.js の web）
//   MECH：その子のしくみの数値（battle/girls/four/ が読む）を変えるノード。固有の道の 1・3 段目と、系統の道の 5 段目に入る
//   主人公が動かされるマス（連れもどし・鈴）は、育っても 3 マスまで。動けないターンも増やさない
import { web } from './girlWebs6.js';
import { cfgAdd, N } from './girlWebParts.js';

const SPEC = {
  maidAlly: { branchNames: { charm: '手と胸の道', cruel: 'メイドの道', tease: 'フルコースの道' }, favorite: ['bind', 'skill'], st: ['limp', 'dreamFog'], kiwami: 'ご奉仕の極み', words: ['お世話の手', 'おそばのメイド', 'フルコース'] },
  gyaruAlly: { branchNames: { charm: '胸と手の道', cruel: 'ギャルの道', tease: '感度の道' }, favorite: ['skill', 'gaze'], st: ['gazeLocked', 'weakExposed'], kiwami: '負け顔の極み', words: ['むぎゅ〜', '街角のギャル', '感度'] },
  chinaAlly: { branchNames: { charm: '手と足の道', cruel: 'おねえさんの道', tease: 'ツボの道' }, favorite: ['skill', 'bind'], st: ['handLed', 'limp'], kiwami: '骨抜きの極み', words: ['ほぐす指', 'からかい上手', 'ツボ'] },
  loverAlly: { branchNames: { charm: '唇と胸の道', cruel: '魔物娘の道', tease: '恋人の道' }, favorite: ['bind', 'gaze'], st: ['gazeLocked', 'manaLeak'], kiwami: 'ずっといっしょの極み', words: ['つま先立ちの唇', '恋人ねこ', '恋人'] }
};

const MECH = {
  maidAlly: [
    N('急ぎのお給仕', 'フルコースが、1 回で 2 品進む', cfgAdd('kit.courseStep', 1, { max: 2 })),
    N('総出のお迎え', 'ベルで来る子 +1 人', cfgAdd('kit.bellN', 1, { max: 4 })),
    N('遠くまで見ています', 'やきもちに気づくマス +2・続くターン +2', cfgAdd('kit.jealousR', 2, { max: 9 }), cfgAdd('kit.jealousTurns', 2, { max: 9 }))
  ],
  gyaruAlly: [
    N('二段あげ', '感度の魔法が、1 回で 2 段進む', cfgAdd('kit.magicStep', 1, { max: 2 })),
    N('みんなで見るアルバム', '写真を見た子が、元気なターン +2', cfgAdd('kit.photoTurns', 2, { max: 7 })),
    N('どこでも受けちゃえ♡', 'そそのかしの届くマス +2・濃くなる量 +4', cfgAdd('kit.urgeR', 2, { max: 10 }), cfgAdd('kit.urgeDensity', 4, { max: 20 }))
  ],
  chinaAlly: [
    N('みんなに気を', '気を渡す子 +1 人', cfgAdd('kit.qiN', 1, { max: 3 })),
    N('深いツボ', '脱力のツボが 1 ターン長い', cfgAdd('kit.tsuboTurns', 1, { max: 4 })),
    N('足払いの名人', '足を払ったあと、まわりの子が寄る歩数 +1', cfgAdd('kit.sweepSteps', 1, { max: 3 }))
  ],
  loverAlly: [
    N('とんとん拍子', '恋人の段が、1 回で 2 つ進む', cfgAdd('kit.stageStep', 1, { max: 2 })),
    N('もっと、やきもち', 'ためられるやきもち +1', cfgAdd('kit.jealousMax', 1, { max: 5 })),
    N('よく響く鈴', '鈴の届くマス +1', cfgAdd('kit.bellLen', 1, { max: 7 }))
  ]
};

export const FOUR_TREES = Object.fromEntries(Object.entries(SPEC).map(([id, spec]) => {
  const w = web(id, spec), [a, b, c] = MECH[id];
  w.tease[0] = a; w.tease[2] = b; w.cruel[4] = c;
  return [id, w];
}));
