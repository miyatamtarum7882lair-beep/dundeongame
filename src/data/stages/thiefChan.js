// File: src/data/stages/thiefChan.js
// シーフちゃん（docs/girls/thiefChan.md）の技の演出台本。書式は data/skillStages.js の先頭
import { touch, bind, single, finisher, choice, drainFlow } from '../stageTemplates.js';

const GOLD = '#ffd36b';

export const THIEF_STAGES = {
  thiefPick: {
    name: 'スリ',
    ...touch({ shapes: ['heart', 'star'], extra: [
      { at: 'hit', id: 'callout', texts: ['ちょっと借りるね♡', 'いただき〜♡', '返さないけど♡'], color: '$main', size: 18, ox: 40, oy: -30 },
      { at: 'hit', id: 'burst', anchor: 'heroHead', shapes: ['star', 'dot'], colors: [GOLD, '#ffffff'], count: 5, speed: [50, 120], size: [3, 6], life: 0.5 }
    ] })
  },
  thiefBackHold: {
    name: '背面ホールド',
    ...bind({
      text: '経験値だせだせ〜♡',
      shapes: ['heart', 'heartLine'],
      extraStart: [{ id: 'wash', color: '#7a0050', alpha: 0.28, mode: 'edge', life: 1.4, inSec: 0.05 }],
      extraPulse: [{ id: 'burst', anchor: 'heroHead', shapes: ['star'], colors: [GOLD], count: 2, speed: [20, 50], size: [3, 5], life: 0.6, gravity: -50 }]
    })
  },
  thiefKiss: {
    name: '心盗みの投げキッス',
    ...single({
      pre: 'その心、もーらい♡',
      text: 'ハート、盗まれた……♡',
      shapes: ['heart', 'lips'],
      extra: [
        { at: 'hit', id: 'flow', from: 'heroHead', to: 'enemyHead', shapes: ['heart'], colors: ['$main', GOLD], count: 4, life: 0.5, spanSec: 0.2, arc: 30, size: [6, 10], glow: true }
      ]
    })
  },
  thiefPeek: {
    name: '谷間のお宝ちらり見せ',
    ...choice({
      intro: 'これ、なーんだ♡',
      give: '目が、離せない……',
      accepted: '見たいなら、もっと近く来なよ♡',
      resistText: '目をそらした',
      extraHit: [{ at: 'hit', id: 'burst', anchor: 'enemyHead', oy: 30, shapes: ['star', 'heart'], colors: [GOLD, '#ffffff', '$main'], count: 10, speed: [40, 120], size: [4, 8], life: 0.8, gravity: -30 }]
    })
  },
  thiefShadow: {
    name: '忍び足の背後取り',
    ...single({ pre: 'どこ見てんの〜？', text: 'みーつけた♡', shapes: ['heart', 'heartLine'] })
  },
  thiefSig: { name: 'うしろから抱きつき' },
  thiefUltHold: {
    name: '全搾りの背面ホールド',
    ...bind({
      text: 'ぜんぶ出して♡',
      shapes: ['heart', 'heartLine', 'star'],
      extraStart: [
        { id: 'wash', color: '#5a0f3f', alpha: 0.42, mode: 'full', life: 1.8, inSec: 0.1 },
        { id: 'callout', text: '――全搾りの背面ホールド', color: GOLD, size: 22, oy: -64 }
      ],
      extraPulse: [{ id: 'ring', anchor: 'hero', r: 70, squash: 0.5, color: GOLD, width: 4, alpha: 0.6 }]
    })
  },
  thiefUltHeart: {
    name: '大怪盗のハート泥棒',
    ...finisher({ hits: 10, dur: 3.6, intro: 'ハート、ぜーんぶ盗んじゃお♡', outro: '……心まで、盗まれた', shapes: ['heart', 'lips', 'star'],
      extra: [{ at: 'hit', ...drainFlow({ shapes: ['heart'], colors: [GOLD, '$main'], count: 3 }) }] })
  },
  thiefUltVault: {
    name: '胸元の金庫、大開放',
    ...finisher({ hits: 12, dur: 3.8, intro: '金庫、開けちゃう♡', outro: 'ぜーんぶ、見せてあげた♡', shapes: ['star', 'heart'],
      extra: [{ at: 'start', id: 'burst', anchor: 'enemyHead', oy: 30, shapes: ['star', 'dot', 'heart'], colors: [GOLD, '#ffffff', '$main'], count: 40, speed: [80, 260], size: [4, 10], life: 1.2, glow: true }] })
  }
};
