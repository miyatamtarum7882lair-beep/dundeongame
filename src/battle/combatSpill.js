// File: src/battle/combatSpill.js
// Combat のメソッド群：踏みこぼし（2026-11-23。あしうら小悪魔）。数値は balance.js の girls.soleImp.spill（data/stage2Girls.js）
//   あしうら小悪魔の足の裏でほぐされると、主人公の持っているものがこぼれて、まわりの床に落ちる（とろっとした粘り気のあるかたまり）
//     ・こぼれ経験値（ピンク）：1 つ = 主人公のいまのレベルの unitRate（0.5%）の段数ぶん。こぼれた分は、その場で主人公から抜ける
//     ・こぼれたスキル（金）：その冒険で覚えたスキルが 1 段こぼれる（1 段なら、なくなる）
//     ・こぼれたノード（青）：主人公のスキルウェブのノードが 1 つこぼれる（そのノードは閉じる）
//   拾う：その床を踏むと拾う（主人公も、女の子も。となりのマスからは拾わない）
//     女の子が拾うと、その子が育つ（経験値・その子のスキルウェブ）。スキル・ノードは、拾われたら戻らない
//     主人公が拾うと、こぼした分が戻る
//   シーフ系統の子（シーフちゃん・お尻シーフ）は、何より先に、遠くからでも拾いに来る
//   階を移ると：拾われなかった経験値は消える。拾われなかったスキル・ノードは、主人公のもとへ戻る
//   回想・模擬戦でもこぼれる（終われば、始める前の保存データに戻る。女の子のウェブは、回想では育たない：treeGain）
import { spillDropMethods } from './spill/drop.js';
import { spillBeatMethods } from './spill/beats.js';
import { spillBindMethods } from './spill/bind.js';
import { spillPieceMethods } from './spill/pieces.js';
import { spillPickMethods } from './spill/pick.js';

export const spillMethods = {
  ...spillDropMethods,   // 床へこぼす：散る場所をえらぶ、床の経験値を置く、音の大きさ
  ...spillBeatMethods,   // いつこぼれるか：絶頂の拍、技のあと、コンビ技、続けて当たった攻撃
  ...spillBindMethods,   // 拘束でこぼす：踏み搾り・仕上げ・口移し
  ...spillPieceMethods,   // 経験値のほかに、こぼれる物：能力・スキル・勇者のウェブの点
  ...spillPickMethods,   // 床の物を拾う・拾われる：勇者が拾う、女の子が拾いに行く、戻す
};

