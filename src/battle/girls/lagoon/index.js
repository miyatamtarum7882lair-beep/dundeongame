// File: src/battle/girls/lagoon/index.js
// 花ひらく水の都の子 15 人のしくみ（2026-12-30）。岸の子は shore.js・橋の子は bridge.js・投げた小物が当たったときは shots.js・みんなで使う道具は common.js
import { LAGOON_TABLE } from '../../../data/lagoonGirls.js';
import { beddingOneeKit, jewelSeerKit, rougeVampireKit, windupLadyKit, nailArtistKit, roseWitchKit, parasolSuccubusKit } from './shore.js';
import { sweetsBunnyKit, shoeCatKit, powderImpKit, tapeCatKit, ferryCaptainKit, wrapBunnyKit, railingGalKit, flowerWolfKit } from './bridge.js';
import { LAGOON_SHOT_HOOKS } from './shots.js';

/**
 * 誘いの技は、選ぶ窓を出さずに、ふつうの技として当たる（B.temptation.choiceSkills に無い）。
 *   当たったら「乗った」・よけたら「断った」として、その子の誘いの答え（kit.choice）を起こす。窓を出す技にしたときは、窓のほうが起こす
 */
function withAsk(kit) {
  const ask = LAGOON_TABLE[kit.id].skills.find((s) => s[3] === 'ask')[0], plain = (c) => !c.B.temptation.choiceSkills?.includes(ask);
  return {
    ...kit,
    skillHit(e, pl) { kit.skillHit.call(this, e, pl); if (pl.skillId === ask && plain(this)) kit.choice.call(this, e, ask, 'accept'); },
    skillMissed(e, skillId) { if (skillId === ask && plain(this)) kit.choice.call(this, e, ask, 'resist'); }
  };
}

/** 投げた小物が当たったとき（shots.js）も、いっしょに */
export const LAGOON_KITS = Object.fromEntries([
  sweetsBunnyKit, shoeCatKit, beddingOneeKit, powderImpKit, jewelSeerKit, rougeVampireKit, tapeCatKit, windupLadyKit,
  nailArtistKit, ferryCaptainKit, roseWitchKit, wrapBunnyKit, railingGalKit, flowerWolfKit, parasolSuccubusKit
].map((k) => [k.id, { ...withAsk(k), ...LAGOON_SHOT_HOOKS[k.id] }]));
