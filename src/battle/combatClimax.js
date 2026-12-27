// File: src/battle/combatClimax.js
// Combat のメソッド群：経験値の吸収・絶頂・おかわり・見せつけ・MP0 の捕獲。combat.js から Combat.prototype へ取り込む。
import { climaxExpMethods } from './climax/exp.js';
import { climaxFlowMethods } from './climax/flow.js';
import { climaxFxMethods } from './climax/fx.js';
import { encoreMethods } from './climax/encore.js';
import { selfLossMethods } from './climax/selfLoss.js';

export const climaxMethods = {
  ...climaxExpMethods,   // 絶頂で吸われる経験値：量・上限・分ける
  ...climaxFlowMethods,   // 絶頂の進み：始まるか・拍ごと・ためた分を流す・終わり
  ...climaxFxMethods,   // 絶頂の演出：ため・数えの声・放つ形・魅了の絵
  ...encoreMethods,   // 絶頂のあとの「おかわり」の誘い：出す・待つ・答える
  ...selfLossMethods,   // 見せつけ・堕ち度・自分から負けたとき
};
