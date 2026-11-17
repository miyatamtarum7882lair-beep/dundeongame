// File: src/data/stages/kissDevil.js
// キス小悪魔（docs/girls/kissDevil.md）の技の演出台本。書式は data/skillStages.js の先頭
import { touch, bind, single, finisher, flurry, choice } from '../stageTemplates.js';

const PURPLE = '#b04fff';

export const KISS_STAGES = {
  kissPeck: {
    name: 'ちゅっ',
    ...touch({ shapes: ['lips', 'heart'], extra: [{ at: 'hit', id: 'callout', texts: ['ちゅ♡', 'ちゅっ♡', 'あは、顔あか〜い'], color: '$main', size: 18, ox: 40, oy: -30 }] })
  },
  kissHug: {
    name: '抱きしめキス',
    ...bind({ text: '離さないよ？ ……ちゅ♡', shapes: ['lips', 'heart'], extraPulse: [{ id: 'burst', anchor: 'heroHead', shapes: ['lips'], colors: ['$main', PURPLE], count: 2, speed: [20, 50], size: [5, 8], life: 0.6, gravity: -50 }] })
  },
  kissTriple: {
    name: '投げキッス三連射',
    ...flurry({ count: 3, dur: 1.6, texts: ['ちゅ♡', 'ちゅ♡', 'ちゅ〜♡'], shapes: ['lips', 'heart'], se: 'kissAir' })
  },
  kissHoming: {
    name: 'どこまでも追いかけキス',
    ...single({ pre: '逃げてもムダだよ♡', text: 'つかまえた♡', shapes: ['lips', 'heart'] })
  },
  kissVacuum: {
    name: '深吸いバキュームキス',
    ...finisher({ hits: 12, dur: 3.6, intro: 'ぜーんぶ、吸ってあげる♡', outro: '……ごちそうさま♡', shapes: ['lips', 'heart'], style: 'heart',
      se: [{ at: 'hit', id: 'vacuumKiss', every: 2, gain: 0.8 }],
      extra: [{ at: 'hit', id: 'shake', every: 4, power: 0.3 }, { at: 'start', id: 'wash', color: PURPLE, alpha: 0.2, mode: 'edge', life: 3.4, inSec: 0.3 }] })
  },
  kissRain: { name: '降りそそぐキスの雨' },
  kissAsk: {
    name: 'キスしてほしい？',
    ...choice({ intro: 'ねえ……キスしてほしい？', give: 'くちびるが、近づいてくる……', accepted: 'ふふ、いい子……ちゅ〜♡', resistText: '顔をそむけた' })
  },
  kissPrison: {
    name: '閉じこめる、くちびるの檻',
    ...finisher({ hits: 8, dur: 3.0, intro: 'もう、出られないよ？♡', outro: 'くちびるの檻に、閉じこめられた……', shapes: ['lips', 'heart'], style: 'heart' })
  },
  kissSoul: {
    name: '魂まで吸うバキュームキス',
    ...finisher({ hits: 16, dur: 4.4, intro: '魂まで、ちゅ〜♡', outro: '……ぜんぶ、わたしのもの♡', shapes: ['lips', 'heart', 'star'], style: 'heart',
      se: [{ at: 'hit', id: 'vacuumKiss', every: 2, gain: 0.9 }],
      extra: [{ at: 'hit', id: 'shake', every: 3, power: 0.4 }, { at: 'start', id: 'wash', color: '#5a0f3f', alpha: 0.4, mode: 'full', life: 4.2, inSec: 0.3 }] })
  },
  kissStorm: { name: 'キスの大嵐' }
};
