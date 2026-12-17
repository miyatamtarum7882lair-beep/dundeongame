// File: src/data/stages/stage1b.js
// ステージ 1 の後半の 5 人（docs/girls/<子のID>.md）の技の演出台本。書式は data/skillStages.js の先頭
//   床の予告（setup）の技は、名前だけ（演出は combatSignature.js）
import { touch, bind, single, finisher, choice } from '../stageTemplates.js';

const VIOLET = '#9a7bff';
const GOLD = '#ffd36b';
const PEACH = '#ffb3c8';

export const STAGE1B_STAGES = {
  // ---- 堕ちたシスター ----
  sisterStep: { name: '踏みしめ', ...touch({ shapes: ['heart'], impact: 14, extra: [{ at: 'hit', id: 'callout', texts: ['……失礼します', '動かないで', '……ひとつ'], color: VIOLET, size: 17, ox: 40, oy: -30 }] }) },
  sisterLegs: { name: '脚絡め', ...bind({ text: '動かないでください。……数えますので', shapes: ['heart'] }) },
  sisterDecree: { name: '宣告', ...single({ pre: 'あと、三つです', text: '数が、減っていく……', shapes: ['heartLine'] }) },
  sisterKneel: { name: 'ひざまずかせ', ...single({ pre: 'お祈りの姿勢を', text: '肩を、足で押し下げられた……', shapes: ['heart'] }) },
  sisterJudge: {
    name: '審判の踏みしめ',
    ...finisher({ hits: 12, dur: 3.8, intro: '……ゼロです。赦しは、ありません', outro: '……お疲れさまでした', shapes: ['heart', 'star'], style: 'heart',
      extra: [{ at: 'start', id: 'wash', color: '#2a1838', alpha: 0.4, mode: 'full', life: 3.6, inSec: 0.3 }] })
  },
  sisterPray: { name: 'お祈りの時間です', ...choice({ intro: 'ひざまずいてください。……数えて、差し上げます', give: '膝が、勝手に折れそうになる……', accepted: '……よろしい。では、数えます', resistText: '首を振った' }) },
  sisterSig: { name: '終課の鐘' },
  sisterSlit: { name: 'スリットの誘い', ...single({ pre: '……見ても、構いませんよ', text: '脚から、目が離せない……', shapes: ['heart'] }) },
  sisterUltSaint: {
    name: '最後の審判、踏みしめの聖譚',
    ...finisher({ hits: 14, dur: 4.0, intro: '数え終わりました。……聖譚を、始めます', outro: '……アーメン', shapes: ['heart', 'star'], style: 'heart',
      extra: [{ at: 'start', id: 'wash', color: '#3a1f55', alpha: 0.45, mode: 'full', life: 3.8, inSec: 0.3 }] })
  },
  sisterUltDoom: {
    name: '終わりの日の踏みしめ',
    ...finisher({ hits: 16, dur: 4.4, intro: '終わりの日まで、数えて差し上げます', outro: '……ゼロ。ゼロ。ゼロ', shapes: ['heart', 'star'], style: 'heart',
      extra: [{ at: 'start', id: 'wash', color: '#1a0f28', alpha: 0.5, mode: 'full', life: 4.2, inSec: 0.3 }] })
  },

  // ---- 堕ちた踊り子 ----
  dancerHip: { name: 'お尻ぶつけ', ...touch({ shapes: ['heart'], impact: 16, extra: [{ at: 'hit', id: 'callout', texts: ['えいっ♡', 'しゃらん♡', 'ほら、揺れてる？'], color: GOLD, size: 17, ox: 40, oy: -30 }] }) },
  dancerSeat: { name: 'お尻の座布団', ...bind({ text: '座らせてもらうね……ゆーら、ゆーら♡', shapes: ['heart'] }) },
  dancerTurn: { name: '流し目のターン', ...single({ pre: '見て？', text: '踊りに、目を奪われる……', shapes: ['heart', 'star'] }) },
  dancerBell: { name: 'コインの鈴音' },
  dancerShow: {
    name: '腰振り搾りの舞',
    ...finisher({ hits: 12, dur: 3.8, intro: 'いちばん前で、見せてあげる', outro: 'はい、ご来場ありがとうございました♡', shapes: ['heart', 'star'], style: 'heart',
      extra: [{ at: 'start', id: 'wash', color: '#5a1a10', alpha: 0.35, mode: 'full', life: 3.6, inSec: 0.4 }] })
  },
  dancerAsk: { name: 'いっしょに踊りましょ？', ...choice({ intro: 'ねえ、いっしょに踊りましょ？ 舞台の上で♡', give: '手を、取ってしまいそう……', accepted: 'ふふ、いい子。座って？', resistText: '目をそらした' }) },
  dancerSig: { name: '熱砂の舞台' },
  dancerBack: { name: '振り返りの流し目', ...single({ pre: 'こっち、こっち♡', text: '背中ごしの流し目に、くらっとする……', shapes: ['heart'] }) },
  dancerUltNight: {
    name: '千夜の腰振り',
    ...finisher({ hits: 14, dur: 4.0, intro: '千夜ぶん、腰で踊ってあげる', outro: '……まだ、一夜目だよ？', shapes: ['heart', 'star'], style: 'heart' })
  },
  dancerUltFinale: {
    name: '堕ちた舞姫の終幕',
    ...finisher({ hits: 16, dur: 4.4, intro: 'この舞台からは、もう降りられないよ', outro: '終幕……でも、次の公演も、お客さんだけのものよ', shapes: ['heart', 'star'], style: 'heart',
      extra: [{ at: 'start', id: 'wash', color: '#7a2a10', alpha: 0.45, mode: 'full', life: 4.2, inSec: 0.4 }] })
  },

  // ---- 桃色吐息小悪魔 ----
  impPuff: { name: 'ふーっ', ...touch({ shapes: ['heart'], impact: 10, extra: [{ at: 'hit', id: 'callout', texts: ['ふぅ〜……', 'あま〜いでしょ？', 'ふー♡'], color: PEACH, size: 17, ox: 40, oy: -30 }] }) },
  impKiss: { name: 'くちうつしの吐息', ...bind({ text: 'いっしょに吸お？ ……ふぅ〜♡', shapes: ['heart'] }) },
  impRain: { name: '桃色の霧雨' },
  impRing: { name: '吐息のリング' },
  impOcean: {
    name: 'とろとろ吐息の海',
    ...finisher({ hits: 12, dur: 3.8, intro: '部屋ごと、とろけよ？', outro: 'えへへ〜……とろとろだね〜', shapes: ['heart'], style: 'heart',
      extra: [{ at: 'start', id: 'wash', color: PEACH, alpha: 0.4, mode: 'full', life: 3.6, inSec: 0.5 }] })
  },
  impAsk: { name: 'いっしょに吸お？', ...choice({ intro: 'ねえ、いっしょに吸お〜？ くちうつしで♡', give: '甘い匂いに、顔が近づいていく……', accepted: 'えへへ、いただきま〜す♡', resistText: '息を止めた' }) },
  impSig: { name: '桃色吐息の嵐' },
  impUltStorm: { name: '桃色吐息の大嵐' },
  impUltWorld: {
    name: '世界ごと、とろける吐息',
    ...finisher({ hits: 16, dur: 4.4, intro: 'ねえ、もう、どこもかしこも桃色だよ〜？', outro: 'ず〜っと、いっしょにとろけてよ〜', shapes: ['heart'], style: 'heart',
      extra: [{ at: 'start', id: 'wash', color: '#ff9ab8', alpha: 0.5, mode: 'full', life: 4.2, inSec: 0.5 }] })
  },

  // ---- おっぱいサキュバス ----
  succPafu: { name: 'ぱふぱふ', ...touch({ shapes: ['heart'], impact: 14, extra: [{ at: 'hit', id: 'callout', texts: ['はい、ぱふぱふ〜♡', 'どう？ やわらかいでしょ', 'ざーこ♡'], color: '#ff3355', size: 17, ox: 40, oy: -30 }] }) },
  succSqueeze: { name: 'おっぱい挟み', ...bind({ text: '逃げらんないね？ ……ほら、おっぱいの中♡', shapes: ['heart'] }) },
  succShow: { name: 'おっぱい自慢' },
  succPull: { name: '谷間の誘惑' },
  succWakarase: {
    name: 'わからせぱふぱふ',
    ...finisher({ hits: 12, dur: 3.8, intro: 'おっぱいに負けるとこ、見せて？', outro: 'よわよわ〜♡ また胸に弱くなっちゃったね', shapes: ['heart'], style: 'heart',
      extra: [{ at: 'start', id: 'wash', color: '#5a0a1f', alpha: 0.4, mode: 'full', life: 3.6, inSec: 0.3 }] })
  },
  succAsk: { name: 'さわりたいんでしょ？', ...choice({ intro: 'さわりたいんでしょ？ ほら♡', give: '手が、胸のほうへ伸びていく……', accepted: 'あはっ、自分から来た〜♡ ざーこ', resistText: '手を引っこめた' }) },
  succSig: { name: 'おっぱいでわからせ' },
  succUltFlood: { name: 'おっぱい大洪水' },
  succUltQueen: {
    name: 'おっぱいの女王',
    ...finisher({ hits: 16, dur: 4.4, intro: 'もう、おっぱいのことしか考えらんないでしょ？', outro: 'ひざまずきなさい。おっぱいの女王様に♡', shapes: ['heart', 'star'], style: 'heart',
      extra: [{ at: 'start', id: 'wash', color: '#7a0a2a', alpha: 0.5, mode: 'full', life: 4.2, inSec: 0.3 }] })
  },

  // ---- むちむちギャル ----
  plumpHug: { name: 'むぎゅっ', ...touch({ shapes: ['heart'], impact: 14, extra: [{ at: 'hit', id: 'callout', texts: ['ぎゅー♡', 'むちむちでしょ？', 'え、やば♡'], color: '#ff6f9f', size: 17, ox: 40, oy: -30 }] }) },
  plumpHold: { name: 'むちむち全身ホールド', ...bind({ text: '逃がさないよ〜？ ぜーんぶ、包んであげる', shapes: ['heart'] }) },
  plumpThigh: { name: '太ももサンド', ...single({ pre: 'はい、捕まえた', text: '太ももに挟まれて、脚が動かない……', shapes: ['heart'] }) },
  plumpCome: { name: 'ここ、おいで', ...single({ pre: 'ほら、ここ空いてるよ？', text: 'むっちりした太ももから、目が離せない……', shapes: ['heart'] }) },
  plumpWatch: {
    name: '特等席の観賞',
    ...finisher({ hits: 12, dur: 3.8, intro: 'イくとこ、ちゃんと見せて？', outro: '見ちゃった〜♡ ね、もっかい見せて？', shapes: ['heart'], style: 'heart',
      extra: [{ at: 'start', id: 'wash', color: '#5a1a3a', alpha: 0.35, mode: 'full', life: 3.6, inSec: 0.4 }] })
  },
  plumpAsk: { name: 'ぎゅーってされたいっしょ？', ...choice({ intro: 'ぎゅーってされたいっしょ？ ほら、おいで♡', give: '腕の中に、吸いこまれそう……', accepted: 'やったぁ♡ ぎゅー！', resistText: '一歩下がった' }) },
  plumpSig: { name: 'むちむちプレス' },
  plumpUltWrap: {
    name: '全身むちむち大包囲',
    ...finisher({ hits: 14, dur: 4.0, intro: 'ぜーんぶ、むちむちで包んじゃお♡', outro: 'ね、キミのイく顔、超かわいかった', shapes: ['heart'], style: 'heart' })
  },
  plumpUltSeat: {
    name: 'むちむちの特等席',
    ...finisher({ hits: 16, dur: 4.4, intro: 'キミのイく顔、ウチがいちばん知ってるよ♡', outro: 'また見せてね？ ……何回でも♡', shapes: ['heart', 'star'], style: 'heart',
      extra: [{ at: 'start', id: 'wash', color: '#7a2a4a', alpha: 0.45, mode: 'full', life: 4.2, inSec: 0.4 }] })
  }
};
