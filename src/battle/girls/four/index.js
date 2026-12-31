// File: src/battle/girls/four/index.js
// もとは連れて歩ける仲間だった 4 人の、敵としてのしくみ（2026-12-31。docs/four-girls.md）。1 人 1 ファイル・みんなで使う道具は common.js・技の表と数値は data/fourGirls.js
import { FOUR_TABLE } from '../../../data/fourGirls.js';
import { maidAllyKit } from './maid.js';
import { gyaruAllyKit } from './gyaru.js';
import { chinaAllyKit } from './china.js';
import { loverAllyKit } from './lover.js';

/** 誘いの技は、選ぶ窓を出さずに、ふつうの技として当たる：当たったら「乗った」・よけたら「断った」（水の都の子と同じ。lagoon/index.js） */
function withAsk(kit) {
  const ask = FOUR_TABLE[kit.id].skills.find((s) => s[3] === 'ask')[0], plain = (c) => !c.B.temptation.choiceSkills?.includes(ask);
  return {
    ...kit,
    skillHit(e, pl) { kit.skillHit.call(this, e, pl); if (pl.skillId === ask && plain(this)) kit.choice.call(this, e, ask, 'accept'); },
    skillMissed(e, skillId) { if (skillId === ask && plain(this)) kit.choice.call(this, e, ask, 'resist'); }
  };
}

export const FOUR_KITS = Object.fromEntries([maidAllyKit, gyaruAllyKit, chinaAllyKit, loverAllyKit].map((k) => [k.id, withAsk(k)]));
