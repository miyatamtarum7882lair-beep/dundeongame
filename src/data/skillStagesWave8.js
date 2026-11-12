// File: src/data/skillStagesWave8.js
// 堕ちた冒険者3人（第4弾）の技の演出台本。書式は skillStages.js / skillStagesWave1.js の先頭を参照。
//   choice / flurry の型は skillStagesWave7.js と同じ
import { touch, bind, finisher } from './skillStagesWave3.js';
import { choice, flurry } from './skillStagesWave7.js';

export const WAVE8_STAGES = {
  // ---- 堕ちた見習いシスター ----
  prayerHandTouch: touch({ shapes: ['heart', 'star'], impact: 20 }),
  halfWingHold: bind({ text: '捕まえました……♡ 片方だけの翼で、ぎゅっと', shapes: ['fluff', 'heart'], style: 'star' }),
  prayTogetherOffer: choice({ intro: '勇者さま……一緒に、お祈りしませんか……？', give: '一緒に祈りたい…', accepted: '誓ってくださいましたね……♡ もう、わたしと一緒に堕ちるしかありません', resistText: '祈りを断った',
    extraHit: [{ at: 'hit', id: 'burst', anchor: 'hero', shapes: ['fluff', 'star'], colors: ['#ffffff', '$accent'], count: 10, speed: [30, 80], size: [4, 7], life: 1.0, gravity: 20 }] }),
  fallenHymn: flurry({ count: 3, dur: 2.0, texts: ['ら……ら……♡', '主よ……ごめんなさい……♡', 'いっしょに、歌って？'], shapes: ['note', 'heart'],
    extra: [{ at: 'start', id: 'cloud', colors: ['#ffffff', '$main'], count: 10, r: [12, 40], life: 1.4, spread: 30, lift: 16 }] }),
  halfWingPafu: flurry({ count: 4, dur: 2.2, texts: ['むにゅ……♡', '誓いの、しるしです', 'あたたかいでしょう？', 'ぜんぶ、捧げて……♡'], shapes: ['heart', 'fluff'], ring: true }),
  fallenSaintEmbrace: finisher({ intro: '勇者さま……わたしと一緒に、どこまでも堕ちましょう……♡', outro: '……これが、わたしの新しい祈りです♡', shapes: ['fluff', 'heart'], style: 'star' }),

  // ---- 堕ちた駆け出しアイドル ----
  stageStepKick: touch({ shapes: ['note', 'heart'], impact: 22 }),
  encoreThighHold: bind({ text: 'つかまえたっ♡ アンコールは、太ももの間で！', shapes: ['note', 'heart'] }),
  frontRowOffer: choice({ intro: '勇者さん、最前列……空いてるよ？', give: '最前列で見たい…', accepted: 'やったぁ♡ 今日から勇者さんは、わたしの推し……じゃなくて、わたしが推しね♡', resistText: '最前列を断った',
    extraHit: [{ at: 'hit', id: 'burst', anchor: 'hero', shapes: ['note', 'star'], colors: ['$sub', '$main'], count: 10, speed: [40, 100], size: [4, 7], life: 1.0, gravity: -20 }] }),
  skirtWink: flurry({ count: 2, dur: 1.6, texts: ['ひらっ♡', 'ぱちっ☆'], shapes: ['note', 'heart'] }),
  thighSandwichLive: flurry({ count: 4, dur: 2.2, texts: ['むにっ♡', 'はさんじゃう♡', 'サビいくよー！', 'もっと声出して♡'], shapes: ['note', 'heart'], ring: true }),
  finaleThighPress: finisher({ intro: 'それじゃあ最後の曲……勇者さんの経験値で、フィナーレ♡', outro: '最高のライブだったね♡ ……次も、最前列で見ててね', shapes: ['note', 'heart'], style: 'star' }),

  // ---- 堕ちた猫耳の冒険者 ----
  nekoPawPunch: touch({ shapes: ['heart', 'fluff'], impact: 20 }),
  fluffyBustHold: bind({ text: 'つーかまーえたっ♡ ねこは、獲物を離さないの', shapes: ['fluff', 'heart'] }),
  peaceNyanOffer: choice({ intro: 'ぴーす♡ ……ねえ、触ってみる？', give: '触ってみたい…', accepted: 'にゃは♡ 印、つけちゃった。もう、あたしの獲物だよ', resistText: 'そっぽを向いた',
    extraHit: [{ at: 'hit', id: 'burst', anchor: 'hero', shapes: ['fluff', 'heart'], colors: ['$main', '$glow'], count: 10, speed: [40, 100], size: [4, 7], life: 1.0, gravity: 20 }] }),
  pounceLick: flurry({ count: 3, dur: 1.8, texts: ['にゃっ！', 'ぺろっ♡', 'ぺろぺろ……♡'], shapes: ['lips', 'heart'] }),
  nekoBustSmother: flurry({ count: 4, dur: 2.2, texts: ['むぎゅーっ♡', 'ふかふかでしょ？', 'ごろごろ……♡', 'いただきまーす♡'], shapes: ['heart', 'fluff'], ring: true }),
  hungryCatFeast: finisher({ intro: 'お腹ぺこぺこ……♡ 勇者さま、ぜーんぶ、いただきまーす', outro: 'ごちそうさまっ♡ ……また、お腹すいたら来るね', shapes: ['fluff', 'heart'], style: 'star' })
};
