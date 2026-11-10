// File: src/data/skillStagesWave5.js
// 追加キャラ4体（オリジナル）の技の演出台本。書式は skillStages.js / skillStagesWave1.js の先頭を参照。
import { gentleCue, touch, drainFlow, bind, finisher } from './skillStagesWave3.js';

// 選択肢付き技：始まりの誘い → 受け入れたら染まる／断ったら身構える
function choice({ intro, give, accepted, extraHit = [], resistText = '振り払った' }) {
  return {
    flashSec: 0.3,
    durationSec: 2.0,
    hits: { count: 2, startSec: 0.7, endSec: 1.3 },
    hitNumbers: false,
    se: [{ at: 'start', id: '$skill' }, { at: 'end', id: 'temptAccept', when: 'accepted' }],
    fx: [
      { at: 'start', id: 'callout', anchor: 'enemyHead', text: intro, color: '$main', size: 24, oy: -28, life: 1.6 },
      { at: 'hit', id: 'swirl', anchor: 'hero', shapes: ['heart', 'heartLine'], colors: ['$main', '$sub'], count: 10, r0: 90, r1: 24, turns: 0.9, life: 0.8, size: [5, 9] },
      ...extraHit,
      { at: 'end', id: 'callout', text: give, color: '$glow', size: 24, when: '!resisted' },
      { at: 'end', id: 'ring', anchor: 'hero', r: 64, color: '#ffd1e8', width: 5, alpha: 0.8, when: 'resisted' },
      { at: 'end', id: 'callout', text: resistText, color: '#ffd1e8', size: 22, when: 'resisted' },
      { at: 'end', id: 'wash', color: '$main', alpha: 0.28, mode: 'full', life: 1.4, when: 'accepted' },
      { at: 'end', id: 'callout', anchor: 'enemyHead', text: accepted, color: '$main', size: 22, oy: -36, life: 1.8, when: 'accepted' },
      gentleCue
    ]
  };
}

// 連打の技（指さばき・ぱふぱふ・つま先）：texts を順に出す
function flurry({ count, dur, texts, shapes, se = '$skill', ring = false, extra = [] }) {
  return {
    flashSec: 0.3,
    durationSec: dur,
    hits: { count, startSec: 0.4, endSec: dur - 0.4 },
    hitNumbers: false,
    se: [{ at: 'hit', id: se, gain: 0.7, gainEnd: 1.0 }],
    fx: [
      { at: 'hit', id: 'burst', anchor: 'heroHead', shapes, colors: ['$main', '$sub', '$glow'], count: 7, speed: [60, 160], size: [4, 8], life: 0.6, gravity: -40 },
      { at: 'hit', id: 'callout', texts, color: '$main', size: 22, ox: 50, oy: -24 },
      { at: 'hit', ...drainFlow({ shapes: ['dot', ...shapes] }) },
      ...(ring ? [{ at: 'hit', id: 'ring', anchor: 'heroFeet', r: 80, squash: 0.45, color: '$main', width: 5, alpha: 0.7, life: 0.4 }] : []),
      { at: 'end', id: 'flash', color: '$main', alpha: 0.25 },
      ...extra
    ]
  };
}

export const WAVE5_STAGES = {
  // ======================================================================
  // いじわる海賊メイド：金貨の光と、器用な指先
  // ======================================================================
  pirateFingerTwirl: touch({ shapes: ['star', 'heart'] }),
  treasureGropeHold: bind({ text: 'お宝、み～っけ♡ ……ぜんぶ、まさぐってあげる', shapes: ['star', 'heart'], style: 'star' }),
  quickPickpocket: {
    flashSec: 0.25,
    durationSec: 1.2,
    hits: { count: 1, startSec: 0.55 },
    se: [{ at: 'hit', id: '$skill' }],
    fx: [
      { at: 'start', id: 'speedLines', color: '$main', count: 30, alpha: 0.4 },
      { at: 'hit', id: 'burst', anchor: 'heroHead', shapes: ['star', 'dot'], colors: ['#ffd36b', '$main', '#ffffff'], count: 14, speed: [80, 200], size: [4, 8], life: 0.7, glow: true },
      { at: 'hit', ...drainFlow({ shapes: ['star', 'dot'], colors: ['#ffd36b', '$main'], count: 12 }) },
      { at: 'hit', id: 'callout', anchor: 'enemyHead', text: 'はい、いただき♡', color: '$main', size: 22, oy: -28 }
    ]
  },
  holdHandsOffer: choice({ intro: '手、つないであげよっか？ ……あったかいよ？♡', give: '指を絡めたい…', accepted: 'はい、指きり♡ ……もう離さないから', resistText: '手を引っ込めた',
    extraHit: [{ at: 'hit', id: 'burst', anchor: 'hero', shapes: ['heart', 'petal'], colors: ['$main', '#ffd36b'], count: 8, speed: [30, 80], size: [4, 7], life: 0.9, gravity: -40 }] }),
  tenFingerTease: flurry({ count: 10, dur: 2.4, texts: ['つー♡', 'くりっ♡', 'こちょ♡', 'すり♡', 'ほらほら♡'], shapes: ['petal', 'heart', 'star'] }),
  plunderHands: finisher({ intro: '海賊の流儀、教えてあげる……ぜーんぶ、略奪♡', outro: 'お宝、ごちそうさま♡ ……また盗みに来てあげる', shapes: ['star', 'heart'], style: 'star' }),

  // ======================================================================
  // 甘やかし銀髪メイド：白い花と、やわらかな光
  // ======================================================================
  maidBustWelcome: touch({ shapes: ['heart', 'petal'], impact: 22 }),
  muniServiceHold: bind({ text: 'はい、ご主人様……むにむにで、お包みいたしますね♡', shapes: ['heart', 'petal'] }),
  restOffer: choice({ intro: 'お疲れでしょう？ ……少し、お休みになりませんか？♡', give: '休みたい…', accepted: 'おやすみなさいませ、ご主人様……♡', resistText: '首を振った',
    extraHit: [{ at: 'hit', id: 'cloud', colors: ['#ffffff', '$sub'], count: 10, r: [10, 40], life: 1.2, spread: 26, lift: 14 }] }),
  goodBoyPat: {
    flashSec: 0.2,
    durationSec: 1.6,
    hits: { count: 2, startSec: 0.5, endSec: 1.1 },
    hitNumbers: false,
    se: [{ at: 'hit', id: '$skill' }],
    fx: [
      { at: 'hit', id: 'burst', anchor: 'heroHead', shapes: ['heart', 'petal'], colors: ['$main', '#ffffff'], count: 8, speed: [30, 80], size: [5, 8], life: 1.0, gravity: -30 },
      { at: 'hit', id: 'callout', texts: ['いい子、いい子……♡', 'よく頑張りましたね♡'], color: '$main', size: 22, ox: 40, oy: -28 },
      gentleCue
    ]
  },
  muniSandwich: flurry({ count: 3, dur: 2.0, texts: ['むにっ♡', 'むにゅ……♡', 'むにむに～♡'], shapes: ['heart', 'bubble'], ring: true }),
  blissfulService: finisher({ intro: 'ご主人様のすべて、わたくしがお世話いたします……♡', outro: 'もう、わたくしなしでは眠れませんね……♡', shapes: ['heart', 'petal'] }),

  // ======================================================================
  // わるい猫コスプレイヤー：ピンクのファーと、怒りマーク
  // ======================================================================
  catPawPoke: touch({ shapes: ['heart', 'star'] }),
  softSnareHold: bind({ text: 'つーかまえた♡ ……やわらかいでしょ？ もう逃げられないね', shapes: ['heart', 'bubble'] }),
  provokeTaunt: choice({ intro: 'ねえ、イライラしてる？♡ よわよわおにーさん', give: 'イライラする…', accepted: 'あはっ、イライラしてる～♡ ……あたしで、解消させてあげよっか', resistText: '聞き流した',
    extraHit: [{ at: 'hit', id: 'callout', anchor: 'heroHead', text: 'ムカッ', color: '#ff3f5e', size: 24, oy: -10 }] }),
  toeTeasePoke: flurry({ count: 4, dur: 1.8, texts: ['ちょんっ♡', 'ちょんちょん♡', 'ほらほら～♡', 'イライラする？♡'], shapes: ['heart', 'star'] }),
  ventRelief: flurry({ count: 4, dur: 2.2, texts: ['イライラ、煮詰めて♡', 'ぱふっ……どろっ♡', '濃くなってきた♡', 'ぜんぶ吸ってあげる♡'], shapes: ['heart', 'bubble'], ring: true,
    extra: [{ at: 'start', id: 'callout', anchor: 'enemyHead', text: 'イライラ、経験値ごと煮詰めてあげる♡', color: '$main', size: 22, oy: -30 },
      { at: 'hit', id: 'cloud', colors: ['#ffb347', '$main'], count: 6, r: [10, 30], life: 0.9, spread: 24, lift: 14 }] }),
  wholeBodySnare: finisher({ intro: 'イライラも経験値も、ぐつぐつ煮詰めて……極濃にしてから、ぜんぶ吸ってあげる♡', outro: 'はい、極濃いただき♡ ……わる～い子にハマっちゃったね、おにーさん', shapes: ['heart', 'bubble'], style: 'star' }),

  // ======================================================================
  // ふわとろ女子大生：やわらかな桃色の波
  // ======================================================================
  fuwaTouch: touch({ shapes: ['heart', 'bubble'], impact: 22 }),
  techniqueHold: bind({ text: 'ほら、力抜いて？ ……あたし、こういうの上手なんだから♡', shapes: ['heart', 'bubble'] }),
  tryMeOffer: choice({ intro: 'ねえ、試してみる？ ……あたしのテク、すごいよ？♡', give: '試してみたい…', accepted: 'ふふ、素直じゃん♡ ……いっぱい教えてあげる', resistText: '断った' }),
  cleavagePress: {
    flashSec: 0.25,
    durationSec: 1.3,
    hits: { count: 1, startSec: 0.45 },
    se: [{ at: 'hit', id: '$skill' }],
    windup: [{ at: 'start', id: 'tileMark', color: '$main', life: 1.0 }],
    fx: [
      { at: 'hit', id: 'impact', size: 60, color: '$glow', life: 0.3 },
      { at: 'hit', id: 'ring', anchor: 'heroFeet', r: 100, squash: 0.4, color: '$main', width: 8, alpha: 0.8, life: 0.5 },
      { at: 'hit', id: 'shake', power: 0.8 },
      { at: 'hit', id: 'burst', anchor: 'hero', shape: 'heart', colors: ['$main', '$sub', '$glow'], count: 14, speed: [100, 240], size: [5, 10], life: 0.7 },
      { at: 'hit', id: 'callout', text: 'むにゅぅ……♡', color: '$main', size: 36, wobble: 0.08 }
    ]
  },
  techPafu: flurry({ count: 5, dur: 2.4, texts: ['ぱふっ♡', 'ぱふぱふ♡', 'ここ、弱いでしょ？♡', '上手でしょ？♡', 'とろけちゃえ♡'], shapes: ['heart', 'bubble'], ring: true }),
  meltDownPafu: finisher({ intro: 'とろけきるまで、やめてあげない……♡', outro: 'もう、あたしのテクなしじゃ無理でしょ？♡', shapes: ['heart', 'bubble'] })
};
