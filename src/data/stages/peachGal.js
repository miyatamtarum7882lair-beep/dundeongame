// File: src/data/stages/peachGal.js
// ももちゃん（docs/girls/peachGal.md）の技の演出台本。書式は data/skillStages.js の先頭
import { touch, bind, single, finisher, choice } from '../stageTemplates.js';

const PEACH = '#ffb3c8';

export const PEACH_STAGES = {
  peachRub: {
    name: 'すりすり',
    ...touch({ shapes: ['heart'], extra: [{ at: 'hit', id: 'callout', texts: ['すりすり〜♡', 'えへへ、くっついちゃお♡', 'あったか〜い'], color: '$main', size: 18, ox: 40, oy: -30 }] })
  },
  peachCushion: {
    name: 'ももクッション',
    ...bind({ text: 'ぎゅ〜って、していいよね？', shapes: ['heart'], extraStart: [{ id: 'wash', color: PEACH, alpha: 0.3, mode: 'full', life: 1.6, inSec: 0.1 }],
      extraPulse: [{ id: 'burst', anchor: 'heroHead', shapes: ['dot', 'heart'], colors: [PEACH, '#ffffff'], count: 3, speed: [10, 40], size: [4, 8], life: 0.9, gravity: -30 }] })
  },
  peachSwing: {
    name: 'ももふりふりアピール',
    ...single({ pre: '見て見て〜♡', text: '目が、離せない……', shapes: ['heart', 'heartLine'] })
  },
  peachMist: { name: '甘い残り香ばらまき' },
  peachBeg: {
    name: '負けちゃお♡のおねだり',
    ...choice({ intro: 'ねえ……負けちゃお？♡', give: 'あまい匂いに、くらくらする……', accepted: 'やった〜♡ おにーさん、だいすき！', resistText: 'おねだりを断った' })
  },
  peachHurricane: { name: 'ももの香りの大旋風' },
  peachDive: {
    name: 'だいすき全力ダイブ',
    ...finisher({ hits: 10, dur: 3.4, intro: 'だーいすき♡', outro: 'ぎゅ〜〜っ♡', shapes: ['heart'], style: 'heart' })
  },
  peachTempest: { name: 'ももの香りの大嵐' },
  peachTogether: {
    name: 'ふたりで負けよ♡のおねだり',
    ...finisher({ hits: 12, dur: 3.8, intro: 'いっしょに、負けよ？', outro: '……もう、がんばらなくていいじゃん♡', shapes: ['heart', 'heartLine'], style: 'heart',
      extra: [{ at: 'start', id: 'wash', color: PEACH, alpha: 0.38, mode: 'full', life: 3.6, inSec: 0.3 }] })
  }
};
