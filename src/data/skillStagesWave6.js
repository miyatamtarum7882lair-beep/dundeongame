// File: src/data/skillStagesWave6.js
// 追加キャラ5体（オリジナル・第2弾）の技の演出台本。書式は skillStages.js / skillStagesWave1.js の先頭を参照。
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

// 連打の技：texts を順に出す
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

// 重い一撃（ヒップドロップ・プレス）：足元に印 → どしん
function heavy({ text, shapes = ['heart', 'star'], power = 0.9, mark = true }) {
  return {
    flashSec: 0.25,
    durationSec: 1.3,
    hits: { count: 1, startSec: 0.5 },
    se: [{ at: 'hit', id: '$skill' }],
    ...(mark ? { windup: [{ at: 'start', id: 'tileMark', color: '$main', life: 1.0 }] } : {}),
    fx: [
      { at: 'hit', id: 'impact', size: 64, color: '$glow', life: 0.3 },
      { at: 'hit', id: 'ring', anchor: 'heroFeet', r: 110, squash: 0.4, color: '$main', width: 8, alpha: 0.8, life: 0.5 },
      { at: 'hit', id: 'shake', power },
      { at: 'hit', id: 'burst', anchor: 'hero', shapes, colors: ['$main', '$sub', '$glow'], count: 14, speed: [100, 240], size: [5, 10], life: 0.7 },
      { at: 'hit', id: 'callout', text, color: '$main', size: 36, wobble: 0.08 }
    ]
  };
}

export const WAVE6_STAGES = {
  // ======================================================================
  // とろけ舌のエルフ魔女：紫の魔力と、とろりとした吐息
  // ======================================================================
  witchLick: touch({ shapes: ['lips', 'heart'] }),
  tongueSpellHold: bind({ text: 'つかまえた、坊や……♡ その魔力、ゆっくり味見してあげる', shapes: ['lips', 'heart'], style: 'star' }),
  tasteTestOffer: choice({ intro: 'ねえ坊や……ちょっとだけ、味見させて？♡', give: '味見されたい…', accepted: 'ふふ、いい子……♡ 舌の上で、とろかしてあげる', resistText: '首を振った',
    extraHit: [{ at: 'hit', id: 'burst', anchor: 'heroHead', shapes: ['lips', 'dot'], colors: ['$main', '#c9a6ff'], count: 8, speed: [30, 80], size: [4, 7], life: 0.9, gravity: -40 }] }),
  okSignCharm: {
    flashSec: 0.25,
    durationSec: 1.5,
    hits: { count: 1, startSec: 0.7 },
    se: [{ at: 'hit', id: '$skill' }],
    fx: [
      { at: 'start', id: 'callout', anchor: 'enemyHead', text: '……これ、なーんだ？♡', color: '$main', size: 22, oy: -28 },
      { at: 'start', id: 'heartProjectileFx', size: 1.1, durSec: 0.6, arcPx: 80, delay: 0.1 },
      { at: 'hit', id: 'burst', anchor: 'heroHead', shapes: ['heart', 'lips'], colors: ['$main', '$sub', '$glow'], count: 12, speed: [60, 160], size: [5, 9], life: 0.8 },
      { at: 'hit', id: 'callout', text: 'れろぉ……♡', color: '$main', size: 30, wobble: 0.08 }
    ]
  },
  lickSpellBreath: flurry({ count: 3, dur: 2.0, texts: ['ふぅ……♡', 'はぁ……♡', 'あなたの魔力、甘い……♡'], shapes: ['bubble', 'heart'],
    extra: [{ at: 'start', id: 'cloud', colors: ['#c9a6ff', '$main'], count: 12, r: [12, 42], life: 1.4, spread: 30, lift: 16 }] }),
  grandTasteRitual: finisher({ intro: '大魔女の味見儀式……坊やの魔力、一滴残らず、いただくわ♡', outro: 'ごちそうさま……♡ とっても、おいしかったわよ', shapes: ['lips', 'heart'], style: 'star' }),

  // ======================================================================
  // ベールの踊り子：金の装飾と、揺れる腰
  // ======================================================================
  veilHipSway: touch({ shapes: ['heart', 'petal'], impact: 22 }),
  danceHipHold: bind({ text: '逃がしません……♡ わたしの踊りが終わるまで、ここにいて', shapes: ['heart', 'petal'] }),
  privateDanceOffer: choice({ intro: '旅のお方……踊り、見ていかれますか？♡', give: '目が離せない…', accepted: 'ふふ……最後まで、目を逸らさないでくださいね', resistText: '目を伏せた',
    extraHit: [{ at: 'hit', id: 'burst', anchor: 'hero', shapes: ['petal', 'star'], colors: ['#ffd36b', '$main'], count: 10, speed: [30, 90], size: [4, 7], life: 1.0, gravity: -30 }] }),
  barefootStep: flurry({ count: 4, dur: 1.8, texts: ['とんっ♡', 'ととんっ♡', 'くるり♡', 'ふみっ♡'], shapes: ['star', 'heart'], ring: true }),
  bellyRollGrind: flurry({ count: 4, dur: 2.2, texts: ['ゆら……♡', 'くねっ♡', 'こねこね……♡', '見とれてる……？♡'], shapes: ['heart', 'petal'], ring: true,
    extra: [{ at: 'start', id: 'callout', anchor: 'enemyHead', text: '目を逸らしたら……だめ', color: '$main', size: 22, oy: -30 }] }),
  midnightRondo: finisher({ intro: '真夜中の輪舞……あなたが倒れるまで、踊り続けます♡', outro: 'お粗末さまでした……♡ また、見に来てくださいね', shapes: ['heart', 'petal'], style: 'star' }),

  // ======================================================================
  // 取り締まり婦警：警告灯の光と、手錠の音
  // ======================================================================
  patdownPress: touch({ shapes: ['heart', 'star'], impact: 22 }),
  arrestHold: bind({ text: '確保しました。……抵抗すると、取り調べが長くなりますよ？♡', shapes: ['heart', 'star'], style: 'star' }),
  questioningOffer: choice({ intro: 'そこのあなた。……少し、お話よろしいですか？', give: '従いたい…', accepted: 'ご協力、感謝します♡ ……では、署までご同行を', resistText: '目をそらした',
    extraHit: [{ at: 'hit', id: 'flash', color: '#4f7bff', alpha: 0.2 }, { at: 'hit', id: 'flash', color: '#ff4f6a', alpha: 0.2 }] }),
  thighCuffLock: heavy({ text: 'カチャッ……♡ 太ももで、拘束します', shapes: ['heart', 'star'], power: 0.6 }),
  bodyCheckPress: flurry({ count: 4, dur: 2.2, texts: ['動かないで♡', 'むぎゅ……♡', 'ここも、検査します', '隠しても無駄です♡'], shapes: ['heart', 'bubble'], ring: true,
    extra: [{ at: 'start', id: 'callout', anchor: 'enemyHead', text: '念入りに、調べさせてもらいます', color: '$main', size: 22, oy: -30 }] }),
  custodyPress: finisher({ intro: '容疑者の経験値、すべて押収します……取り調べは、無期限です♡', outro: '押収完了。……また、取り調べさせてくださいね♡', shapes: ['heart', 'star'] }),

  // ======================================================================
  // ひとなつっこい金髪ギャル：きらきらと、ピンクのハート
  // ======================================================================
  galHugTouch: touch({ shapes: ['heart', 'star'], impact: 22 }),
  clingyCuddleHold: bind({ text: 'つかまえた～♡ もう、離してあげないからねっ', shapes: ['heart', 'star'] }),
  selfieOffer: choice({ intro: 'ねね、いっしょに写真撮ろ？ ほら、もっとこっち来て♡', give: '近づきたい…', accepted: 'はい、ちーず♡ ……あは、距離ゼロ～', resistText: '一歩下がった',
    extraHit: [{ at: 'hit', id: 'flash', color: '#ffffff', alpha: 0.5 }] }),
  friendlyLeanIn: {
    flashSec: 0.25,
    durationSec: 1.4,
    hits: { count: 1, startSec: 0.6 },
    se: [{ at: 'hit', id: '$skill' }],
    fx: [
      { at: 'hit', id: 'burst', anchor: 'heroHead', shapes: ['heart', 'star'], colors: ['$main', '$sub', '$glow'], count: 12, speed: [60, 160], size: [5, 9], life: 0.8 },
      { at: 'hit', id: 'callout', text: 'ん～？ どこ見てたの？♡', color: '$main', size: 28, wobble: 0.08 },
      gentleCue
    ]
  },
  zeroDistancePafu: flurry({ count: 5, dur: 2.4, texts: ['ぎゅ～っ♡', 'ぱふっ♡', 'ぱふぱふ～♡', '油断しすぎ～♡', 'あったかいっしょ？♡'], shapes: ['heart', 'bubble'], ring: true }),
  bestieMeltdown: finisher({ intro: 'これからはずーっと一緒だよ？ ……ね、キミ♡', outro: 'あは、もうあたしなしじゃ無理っしょ？♡', shapes: ['heart', 'star'] }),

  // ======================================================================
  // もちもちおしりのお姉さん：黄色いハートと、どしんと重いおしり
  // ======================================================================
  hipBumpDelivery: touch({ shapes: ['heart', 'star'], impact: 24 }),
  parcelHipHold: bind({ text: 'つかまえました……♡ おしりの下から、出られませんよ', shapes: ['heart', 'star'] }),
  signHereOffer: choice({ intro: '……さっきから、おしりばっかり見てますよね。……触ってみます？', give: '触ってみたい…', accepted: 'ふふ……もちもちでしょう？♡ じゃあ、もっと近くで', resistText: '目をそらした',
    extraHit: [{ at: 'hit', id: 'burst', anchor: 'hero', shapes: ['star', 'heart'], colors: ['#ffd23f', '$main'], count: 8, speed: [30, 80], size: [4, 7], life: 0.9, gravity: -30 }] }),
  wallHipPin: heavy({ text: 'むぎゅっ……♡ 壁とおしりで、はさんじゃいます', power: 0.7, mark: false }),
  expressHipDrop: heavy({ text: 'ずどんっ♡ もちもちヒップドロップ', power: 1.0 }),
  cashOnDeliveryHip: finisher({ intro: 'おしりの下で、ゆっくりしていってください……ぜんぶ、出るまで♡', outro: 'ごちそうさまでした……♡ また、おしりの下に来てくださいね', shapes: ['heart', 'star'], style: 'star' })
};
