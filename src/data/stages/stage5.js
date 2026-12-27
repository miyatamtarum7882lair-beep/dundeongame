// File: src/data/stages/stage5.js
// 最後のステージの 23 人（docs/final-girls/design.md）の技の演出台本。data/stage5Girls.js の表から作る（ステージ 4 と同じ書き方）
import { GIRL5_TABLE as STAGE5_TABLE } from '../stage5Girls.js';   // 召喚の子（2026-12-12）・東洋の町の子（2026-12-15）も
import { stageOf } from './tableStage.js';

const rowStage = stageOf(['また、いらしてね♡', 'おやすみなさい……♡']);   // 最上位技の終わりの一言

export const STAGE5_STAGES = {};
for (const g of Object.values(STAGE5_TABLE)) for (const s of g.skills) STAGE5_STAGES[s[0]] = rowStage(g, s);
