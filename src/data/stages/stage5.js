// File: src/data/stages/stage5.js
// 最後のステージの 23 人（docs/final-girls/design.md）の技の演出台本。data/stage5Girls.js の表から作る（ステージ 4 と同じ書き方）
import { touch, bind, single, finisher, choice } from '../stageTemplates.js';
import { GIRL5_TABLE as STAGE5_TABLE } from '../stage5Girls.js';   // 召喚の子（2026-12-12）・東洋の町の子（2026-12-15）も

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
    case 'ult': return { name, ...fin(14, 4.0, first, 'また、いらしてね♡', WASH) };
    case 'center': return { name, ...fin(16, 4.4, first, 'おやすみなさい……♡', '#1a0a14') };
    case 'ask': return { name, ...choice({ intro: first, give: '気づくと、体が引き寄せられていく……', accepted: 'ふふ……いい子♡', resistText: '首を振った' }) };
    default: return { name };
  }
}

export const STAGE5_STAGES = {};
for (const g of Object.values(STAGE5_TABLE)) for (const s of g.skills) STAGE5_STAGES[s[0]] = stageOf(g, s);
