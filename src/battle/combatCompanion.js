// File: src/battle/combatCompanion.js
// 同行する仲間（2026-12-03。data/companions.js・数値は balance.companions）：僧侶ちゃん・魔法使いちゃん
//   ふたりは冒険者（combatAdventurer.js）と同じしくみで、女の子に捕まって吸われる（吸っている子を叩くと放す）。
//   ちがうところ：
//     ・攻撃はしない。主人公のそばについて歩き、一定ターンごとに、僧侶ちゃんは守りの加護・魔法使いちゃんは力の魔法
//     ・吸い尽くされると、さらわれる（吸っていた子ごと、夢の奥へ消える）
//     ・次の階で救出：さらった子に、どこかで吸われている（SOS）。放させれば、また仲間に。吸い尽くされる・階を降りると、もう戻らない
//     ・助けられないまま拠点へ戻ると、その子は、もういない（persistent.companions[id].lost）
//   2026-12-03：穢れ（persistent.companions[id].kegare 0〜100）。捕まる・さらわれる・主人公が果てるのを見るほど、たまる。
//     濃いほど：早く吸い尽くされる・狙われやすい・加護や魔法の間が空く・喘ぎが早く甘くなる・堕ちかけ（80〜）は、女の子に見とれて立ち止まる
//     僧侶ちゃんが、拠点で清められる（冒険から戻るたびに 1 回。主人公の弱さか、どちらかの穢れ）。拠点に戻るたびに、少しだけ薄れる
//   2026-12-03：女の子の AI：仲間を狙う（主人公が捕まっている・はぐれている・穢れが濃いほど）・引き離す（捕まえた仲間を、主人公から引きずっていく）・
//     通せんぼ（仲間が捕まっていると、手の空いた子が、主人公と仲間のあいだをふさぐ）
//   状態：save.currentRun.companions[id] = { status: 'ACTIVE' | 'ABDUCTED' | 'RESCUE' | 'LOST', buffT, by, level, ... }

import { companionPartyMethods } from './companion/party.js';
import { companionTurnMethods } from './companion/turn.js';
import { companionHeldMethods } from './companion/held.js';
import { companionWatchMethods } from './companion/watch.js';
import { companionRescueMethods } from './companion/rescue.js';
import { companionWitchMethods } from './companion/witch.js';
import { companionFallenMethods } from './companion/fallen.js';

export const companionMethods = {
  ...companionPartyMethods,   // 仲間の出入り：冒険の始め・階の始め・さらわれる・助けた・連れて行かれた
  ...companionTurnMethods,   // 仲間の番：戦う・魔法・助太刀・待つ
  ...companionHeldMethods,   // つかまった仲間：穢れ・時間・危ない目・運ばれる・搾られるセリフ
  ...companionWatchMethods,   // 仲間が見ている：誘惑に負けた・自分から負けた・気まずさ・指輪・ささやき
  ...companionRescueMethods,   // 仲間を助けに行く：つかまる手前・見張り・助ける番
  ...companionWitchMethods,   // 魔女の仲間：共鳴・魔法の強め・乗っ取り
  ...companionFallenMethods,   // 堕ちた仲間：敵として出る階・番・倒した
};
