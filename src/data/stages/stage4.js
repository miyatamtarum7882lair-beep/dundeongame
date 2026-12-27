// File: src/data/stages/stage4.js
// ステージ 4 の 16 人（docs/stage4/design.md）の技の演出台本。data/stage4Girls.js の表から作る（ステージ 3 と同じ書き方）
import { STAGE4_TABLE } from '../stage4Girls.js';
import { stageOf } from './tableStage.js';

const rowStage = stageOf(['また、いらしてね♡', 'おやすみなさい……♡']);   // 最上位技の終わりの一言

export const STAGE4_STAGES = {};
for (const g of Object.values(STAGE4_TABLE)) for (const s of g.skills) STAGE4_STAGES[s[0]] = rowStage(g, s);
