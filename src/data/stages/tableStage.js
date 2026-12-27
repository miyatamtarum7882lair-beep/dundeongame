// File: src/data/stages/tableStage.js
// 技の表（data/stage3Girls.js〜stage5Girls.js）の 1 行から、演出の台本を作る。書式は data/skillStages.js の先頭
import { touch, bind, single, finisher, choice } from '../stageTemplates.js';

const t = (texts, color) => touch({ shapes: ['heart'], impact: 14, extra: [{ at: 'hit', id: 'callout', texts, color, size: 17, ox: 40, oy: -30 }] });
const fin = (hits, dur, intro, outro, wash) => finisher({ hits, dur, intro, outro, shapes: ['heart', 'star'], style: 'heart',
  extra: [{ at: 'start', id: 'wash', color: wash, alpha: 0.4, mode: 'full', life: dur - 0.2, inSec: 0.3 }] });
const WASH = '#2a1020';

/** bye：最上位技の終わりの一言 [ult, center]。看板の攻め（sig）は、名前だけ（演出は battle/combatSignature.js） */
export const stageOf = (bye) => (g, [id, name, , kind, line, text]) => {
  const first = Array.isArray(line) ? line[0] : line;
  switch (kind) {
    case 'atk': return { name, ...t(line, g.color) };
    case 'bind': return { name, ...bind({ text: line, shapes: ['heart'] }) };
    case 'single': case 'alt': return { name, ...single({ pre: first, text: text ?? '……', shapes: ['heart'] }) };
    case 'pose': return { name, ...single({ pre: first, text: 'その姿から、目が離せない……', shapes: ['heart'] }) };
    case 'big': return { name, ...fin(12, 3.8, first, '……ごちそうさま♡', WASH) };
    case 'ult': return { name, ...fin(14, 4.0, first, bye[0], WASH) };
    case 'center': return { name, ...fin(16, 4.4, first, bye[1], '#1a0a14') };
    case 'ask': return { name, ...choice({ intro: first, give: '気づくと、体が引き寄せられていく……', accepted: 'ふふ……いい子♡', resistText: '首を振った' }) };
    case 'sig': return { name };
    default: return { name };
  }
};
