// File: src/data/balance.js
// すべての暫定値はここに集約する。コードへ直書きしない。値は読み取り専用。
// 2026-12-04：中身は src/data/balance/*.js に分けた（描画・戦闘・お金・女の子・しくみ・成長・音・探索・画面表示）。ここで 1 つの B に組み立てて凍らせる
import { STAGE1_REWORK_CFG } from './stage1Rework.js';
import { MANA } from './balance/mana.js';
import { VIEW } from './balance/view.js';
import { BATTLE } from './balance/battle.js';
import { ECONOMY } from './balance/economy.js';
import { GIRLS } from './balance/girls.js';
import { SYSTEMS } from './balance/systems.js';
import { GROWTH } from './balance/growth.js';
import { AUDIO } from './balance/audio.js';
import { EXPLORE } from './balance/explore.js';
import { DISPLAY } from './balance/display.js';
import { DEFENSE } from './balance/defense.js';
import { withoutHits } from './indirectSkills.js';
/** ステージ 1 の作り直し（data/stage1Rework.js）を、girls.<子> に重ねる（凍らせる前に） */
function withStage1Rework(b) {
  for (const [id, cfg] of Object.entries(STAGE1_REWORK_CFG)) b.girls[id] = { ...(b.girls[id] ?? {}), ...cfg };
  return b;
}
function deepFreeze(obj) {
  for (const value of Object.values(obj)) {
    if (value && typeof value === 'object') deepFreeze(value);
  }
  return Object.freeze(obj);
}

// 直接は攻めない技（分身・蜜室・結界 など。2026-12-29）は、我慢も経験値も減らさない：当たりの数値を取り除く
export const B = deepFreeze(withStage1Rework({ ...VIEW, ...BATTLE, ...ECONOMY, ...GIRLS, ...SYSTEMS, ...GROWTH, ...AUDIO, ...EXPLORE, ...DISPLAY, ...DEFENSE, mana: MANA, skills: withoutHits(BATTLE.skills) }));

export default B;
