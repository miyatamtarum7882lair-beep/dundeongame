// File: src/data/stages/jitoMaid.js
// メイドさん（docs/girls/jitoMaid.md）の技の演出台本。書式は data/skillStages.js の先頭
import { touch, bind, single, finisher, choice } from '../stageTemplates.js';

const BLUE = '#8fa3c8';

export const MAID_STAGES = {
  maidStepOn: {
    name: 'お足元の確認',
    ...touch({ shapes: ['heart'], extra: [{ at: 'hit', id: 'callout', texts: ['失礼いたします', '……お足元に、ご注意を', 'ここ、ですよね？'], color: '$main', size: 17, ox: 40, oy: -30 }] })
  },
  maidKnee: {
    name: '膝ぐりぐり',
    ...bind({ text: '……ここ、ですよね？', shapes: ['heart', 'heartLine'], extraPulse: [{ id: 'ring', anchor: 'heroFeet', r: 50, squash: 0.45, color: BLUE, width: 3, alpha: 0.5, life: 0.4 }] })
  },
  maidReport: {
    name: '弱点の観察記録、読み上げ',
    ...single({ pre: '記録によりますと――', text: '弱点を、読み上げられた……', shapes: ['heart', 'star'],
      extra: [{ at: 'hit', id: 'burst', anchor: 'heroHead', shapes: ['dot'], colors: [BLUE, '#ffffff'], count: 8, speed: [40, 100], size: [3, 5], life: 0.7 }] })
  },
  maidZone: {
    name: 'ちらり絶対領域',
    ...choice({ intro: '……どこを見ておられるのですか', give: '脚から、目が離せない……', accepted: '……記録しておきます', resistText: '目をそらした' })
  },
  maidTrip: {
    name: '先回りの足払い',
    ...single({ pre: 'そちらへ行かれると、思っておりました', text: '足を、払われた……', shapes: ['heart', 'star'] })
  },
  maidSig: { name: '本日の弱点' },
  maidDeclare: { name: '果てる宣言' },
  maidUltLeg: {
    name: '脚組みかえの見せつけ',
    ...finisher({ hits: 10, dur: 3.4, intro: 'お見苦しいところを……', outro: '……記録、完了です', shapes: ['heart', 'heartLine'], style: 'heart' })
  },
  maidUltKnee: {
    name: '全力の膝ぐりぐりご奉仕',
    ...bind({ text: 'ご奉仕、いたします', shapes: ['heart', 'heartLine', 'star'],
      extraStart: [{ id: 'wash', color: '#3a3550', alpha: 0.4, mode: 'full', life: 1.6, inSec: 0.1 }],
      extraPulse: [{ id: 'ring', anchor: 'heroFeet', r: 70, squash: 0.45, color: '$main', width: 5, alpha: 0.7, life: 0.4 }] })
  },
  maidUltReport: { name: '二重予告の本日の弱点' }
};
