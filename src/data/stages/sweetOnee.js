// File: src/data/stages/sweetOnee.js
// 甘やかしお姉さん（docs/girls/sweetOnee.md）の技の演出台本。書式は data/skillStages.js の先頭
import { touch, bind, single, finisher, choice } from '../stageTemplates.js';

const CREAM = '#fff1d6';

export const SWEET_STAGES = {
  sweetPat: {
    name: 'なでなで',
    ...touch({ shapes: ['heart'], impact: 14, extra: [{ at: 'hit', id: 'callout', texts: ['よしよし、がんばったね', 'えらいえらい♡', 'いい子、いい子'], color: '$main', size: 17, ox: 40, oy: -30 }] })
  },
  sweetHold: {
    name: '恋人つなぎ',
    ...bind({ text: '手、つなご？ ……ほら、離さないから', shapes: ['heart'], extraPulse: [{ id: 'burst', anchor: 'heroHead', shapes: ['heart'], colors: [CREAM, '$main'], count: 2, speed: [10, 40], size: [4, 7], life: 0.8, gravity: -40 }] })
  },
  sweetBeckon: {
    name: 'おいでおいでの手招き',
    ...single({ pre: 'こっちにいらっしゃい', text: 'ふらふらと、近づいてしまう……', shapes: ['heart'] })
  },
  sweetHeart: {
    name: '指先ハートの贈りもの',
    ...single({ pre: 'はい、お姉さんから♡', text: 'あったかい……', shapes: ['heart', 'heartLine'] })
  },
  sweetDrain: {
    name: 'とろとろ甘やかしドレイン',
    ...finisher({ hits: 12, dur: 3.8, intro: 'いい子ね……ぜーんぶ、出していいのよ', outro: 'はい、よくできました♡', shapes: ['heart'], style: 'heart',
      extra: [{ at: 'start', id: 'wash', color: CREAM, alpha: 0.3, mode: 'full', life: 3.6, inSec: 0.4 }] })
  },
  sweetRest: {
    name: 'もう、休みましょう？',
    ...choice({ intro: 'がんばったね。お姉さんのお膝で、休んでいいのよ', give: '膝枕に、吸いこまれそう……', accepted: 'いい子ね……おやすみなさい♡', resistText: '首を振った' })
  },
  sweetSig: { name: 'よしよしの子守唄' },
  sweetSpot: { name: '偽の休憩所' },
  sweetUltPat: {
    name: '極上の手のなでなで',
    ...finisher({ hits: 8, dur: 3.0, intro: 'お姉さんの手、あったかいでしょう？', outro: '……もう、なにも考えなくていいのよ', shapes: ['heart'], style: 'heart' })
  },
  sweetUltHug: {
    name: 'ぜんぶ受けとめる抱擁',
    ...finisher({ hits: 16, dur: 4.4, intro: 'ぜんぶ、受けとめてあげる', outro: '……ずっと、甘えていいのよ', shapes: ['heart', 'star'], style: 'heart',
      extra: [{ at: 'start', id: 'wash', color: '#ffb3c8', alpha: 0.42, mode: 'full', life: 4.2, inSec: 0.4 }] })
  },
  sweetUltLull: { name: '二重のよしよし子守唄' }
};
