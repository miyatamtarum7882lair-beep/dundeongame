// File: src/data/stages/stage3.js
// ステージ 3 の 15 人（docs/stage3/design.md）の技の演出台本。data/stage3Girls.js の表から作る。書式は data/skillStages.js の先頭
//   看板の攻め（sig）は、名前だけ（演出は combatSignature.js）
import { touch, bind, single, finisher, choice } from '../stageTemplates.js';
import { STAGE3_TABLE } from '../stage3Girls.js';

const t = (texts, color) => touch({ shapes: ['heart'], impact: 14, extra: [{ at: 'hit', id: 'callout', texts, color, size: 17, ox: 40, oy: -30 }] });
const fin = (hits, dur, intro, outro, wash) => finisher({ hits, dur, intro, outro, shapes: ['heart', 'star'], style: 'heart',
  extra: [{ at: 'start', id: 'wash', color: wash, alpha: 0.4, mode: 'full', life: dur - 0.2, inSec: 0.3 }] });
const WASH = '#2a1020';

function stageOf(g, [id, name, , kind, line, text]) {
  const first = Array.isArray(line) ? line[0] : line;
  switch (kind) {
    case 'atk': return { name, ...t(line, g.color) };
    case 'bind': return { name, ...bind({ text: line, shapes: ['heart'] }) };
    case 'single': case 'alt': return { name, ...single({ pre: first, text: text ?? '……', shapes: ['heart'] }) };
    case 'pose': return { name, ...single({ pre: first, text: 'その姿から、目が離せない……', shapes: ['heart'] }) };
    case 'big': return { name, ...fin(12, 3.8, first, '……ごちそうさま♡', WASH) };
    case 'ult': return { name, ...fin(14, 4.0, first, 'また、来てね♡', WASH) };
    case 'center': return { name, ...fin(16, 4.4, first, 'おやすみ……♡', '#1a0a14') };
    case 'ask': return { name, ...choice({ intro: first, give: '気づくと、体が引き寄せられていく……', accepted: 'ふふ……いい子♡', resistText: '首を振った' }) };
    case 'sig': return { name };
    default: return { name };
  }
}

export const STAGE3_STAGES = {
  casWager: { name: 'ひと勝負', ...choice({ intro: 'ひと勝負、いかがです？', give: '白い手袋の指先で、コインがきらめく……', accepted: 'そうこなくては♡', resistText: '首を振った' }) },
  lvConfess: { name: '告白', ...choice({ intro: 'ねえ……すき。つきあって？', give: '胸の前のハートが、まっすぐこちらを向く……', accepted: 'えへへ……両想い、だね♡', resistText: '首を振った' }) }
};
for (const g of Object.values(STAGE3_TABLE)) for (const s of g.skills) STAGE3_STAGES[s[0]] = stageOf(g, s);
