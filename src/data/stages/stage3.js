// File: src/data/stages/stage3.js
// ステージ 3 の 15 人（docs/stage3/design.md）の技の演出台本。data/stage3Girls.js の表から作る。書式は data/skillStages.js の先頭
//   看板の攻め（sig）は、名前だけ（演出は combatSignature.js）
import { choice } from '../stageTemplates.js';
import { STAGE3_TABLE } from '../stage3Girls.js';
import { stageOf } from './tableStage.js';

const rowStage = stageOf(['また、来てね♡', 'おやすみ……♡']);   // 最上位技の終わりの一言

export const STAGE3_STAGES = {
  casWager: { name: 'ひと勝負', ...choice({ intro: 'ひと勝負、いかがです？', give: '白い手袋の指先で、コインがきらめく……', accepted: 'そうこなくては♡', resistText: '首を振った' }) },
  lvConfess: { name: '告白', ...choice({ intro: 'ねえ……すき。つきあって？', give: '胸の前のハートが、まっすぐこちらを向く……', accepted: 'えへへ……両想い、だね♡', resistText: '首を振った' }) }
};
for (const g of Object.values(STAGE3_TABLE)) for (const s of g.skills) STAGE3_STAGES[s[0]] = rowStage(g, s);
