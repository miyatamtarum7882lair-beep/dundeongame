// File: src/data/skillStagesWave7.js
// 追加キャラ11体（第3弾）の技の演出台本。書式は skillStages.js / skillStagesWave1.js の先頭を参照。
//   choice / flurry / heavy の型は skillStagesWave6.js と同じ
import { gentleCue, touch, drainFlow, bind, finisher } from './skillStagesWave3.js';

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

// 一撃：ひとこと＋ハートが弾ける
function single({ pre, text, shapes = ['heart', 'star'], dur = 1.4, extra = [] }) {
  return {
    flashSec: 0.25,
    durationSec: dur,
    hits: { count: 1, startSec: 0.6 },
    se: [{ at: 'hit', id: '$skill' }],
    fx: [
      ...(pre ? [{ at: 'start', id: 'callout', anchor: 'enemyHead', text: pre, color: '$main', size: 22, oy: -28 }] : []),
      { at: 'hit', id: 'burst', anchor: 'heroHead', shapes, colors: ['$main', '$sub', '$glow'], count: 12, speed: [60, 160], size: [5, 9], life: 0.8 },
      { at: 'hit', id: 'callout', text, color: '$main', size: 28, wobble: 0.08 },
      ...extra,
      gentleCue
    ]
  };
}

// 回復の光（看護師）：緑白の輪と、上がるきらきら
const healGlow = [
  { at: 'start', id: 'ring', anchor: 'hero', r: 70, color: '#bff5e6', width: 5, alpha: 0.8, life: 0.8 },
  { at: 'start', id: 'burst', anchor: 'hero', shapes: ['star', 'dot'], colors: ['#bff5e6', '#ffffff', '$main'], count: 12, speed: [20, 60], size: [3, 6], life: 1.0, gravity: -60 }
];

export const WAVE7_STAGES = {
  // ======================================================================
  // 銀髪の吸血鬼：紅い瞳と、夜の紫
  // ======================================================================
  nightPalmStroke: touch({ shapes: ['heart', 'dot'] }),
  vampireCradleHold: bind({ text: 'つかまえました……♡ 夜は長いですから、ゆっくりいただきますね', shapes: ['heart', 'dot'], style: 'star' }),
  bloodSampleOffer: choice({ intro: '少しだけ……いただいてもよろしいですか？', give: '吸われたい…', accepted: 'ありがとうございます♡ では……失礼いたしますね', resistText: '首を引いた',
    extraHit: [{ at: 'hit', id: 'burst', anchor: 'heroHead', shapes: ['dot', 'heart'], colors: ['#d0304a', '$main'], count: 8, speed: [30, 80], size: [4, 7], life: 0.9, gravity: 40 }] }),
  crimsonBeckon: single({ pre: 'こちらへ……いらしてください', text: '……ふふ、いい子です♡', shapes: ['heart', 'heartLine'],
    extra: [{ at: 'start', id: 'heartProjectileFx', size: 1.0, durSec: 0.6, arcPx: 70, delay: 0.1 }] }),
  bloodPafuDrain: flurry({ count: 4, dur: 2.2, texts: ['ちゅ……♡', 'こくん……♡', '甘い……♡', 'もう少しだけ……♡'], shapes: ['heart', 'dot'], ring: true,
    extra: [{ at: 'start', id: 'callout', anchor: 'enemyHead', text: '印のところから、いただきますね', color: '$main', size: 22, oy: -30 }] }),
  eternalNightFeast: finisher({ intro: '永夜の晩餐……あなた様のすべて、今夜いただきます♡', outro: 'ごちそうさまでした……♡ また、夜にお会いしましょう', shapes: ['heart', 'dot'], style: 'star' }),

  // ======================================================================
  // 鞭と爪の魔族：黒い爪と、鞭のしなり
  // ======================================================================
  clawTrace: touch({ shapes: ['heartLine', 'heart'], impact: 22 }),
  whipBindHold: bind({ text: '逃がさないわ。……イくのは、わたしが許してから♡', shapes: ['heart', 'heartLine'], style: 'star' }),
  kneelOffer: choice({ intro: 'ほら……跪きなさい？', give: '跪きたい…', accepted: 'いい子♡ ご褒美は……ずっと、おあずけよ', resistText: '鞭を払った',
    extraHit: [{ at: 'hit', id: 'shake', power: 0.3 }] }),
  edgeWhipCrack: heavy({ text: 'ぴしっ♡ ……まだ、だめ', shapes: ['heartLine', 'star'], power: 0.6, mark: false }),
  clawBustPress: flurry({ count: 4, dur: 2.2, texts: ['つー……♡', 'むにゅ♡', '爪、こわい？♡', 'まだイかせない♡'], shapes: ['heart', 'heartLine'], ring: true,
    extra: [{ at: 'start', id: 'callout', anchor: 'enemyHead', text: '鞭の跡、なぞってあげる', color: '$main', size: 22, oy: -30 }] }),
  endlessEdgeLesson: finisher({ intro: '終わらない寸止め……泣いてお願いするまで、続けてあげる♡', outro: 'よくがんばったわね……♡ 次は、もっと長く焦らしてあげる', shapes: ['heartLine', 'heart'], style: 'star' }),

  // ======================================================================
  // 八重歯ツインテ：黒と赤のパンク
  // ======================================================================
  vSignPoke: touch({ shapes: ['star', 'heart'], impact: 20 }),
  twintailWrapHold: bind({ text: 'つーかまえたっ♡ ツインテでぐるぐる巻き～', shapes: ['heart', 'star'] }),
  peaceSignOffer: choice({ intro: 'ねぇおにぃ、いっしょにピースして？♡', give: 'ドキドキする…', accepted: 'あはっ、顔まっか～♡ ちょろすぎ', resistText: 'そっぽを向いた',
    extraHit: [{ at: 'hit', id: 'flash', color: '#ffffff', alpha: 0.4 }] }),
  thighhighStomp: flurry({ count: 4, dur: 1.8, texts: ['ふみっ♡', 'ふみふみ♡', 'ざこ足～♡', 'ぐりっ♡'], shapes: ['star', 'heart'], ring: true }),
  fangGrinPress: flurry({ count: 4, dur: 2.2, texts: ['にひっ♡', 'むぎゅ～♡', 'ドキドキしてる～♡', 'かわい～♡'], shapes: ['heart', 'star'], ring: true,
    extra: [{ at: 'start', id: 'callout', anchor: 'enemyHead', text: '顔まっかじゃん♡ ほら、むぎゅ', color: '$main', size: 22, oy: -30 }] }),
  punkRiotSqueeze: finisher({ intro: 'パンクに、ぜーんぶ搾っちゃお♡ おにぃ、覚悟～', outro: 'あはっ、からっから～♡ また遊んでね、おにぃ', shapes: ['star', 'heart'] }),

  // ======================================================================
  // ゴーグルの盗賊お姉さん：ゴーグルの金と、くすねる手
  // ======================================================================
  brushPastSquish: touch({ shapes: ['heart', 'star'], impact: 20 }),
  thighLockFrisk: bind({ text: 'はい、確保♡ ……さぁて、どこに隠してるのかな', shapes: ['heart', 'star'] }),
  stickUpOffer: choice({ intro: '動かないで。……持ち物、見せてくれる？', give: '見せたい…', accepted: '素直でよろしい♡ じゃ、ぜんぶ見せてもらうね', resistText: '懐を押さえた',
    extraHit: [{ at: 'hit', id: 'burst', anchor: 'hero', shapes: ['star', 'dot'], colors: ['#ffd36b', '$main'], count: 8, speed: [30, 90], size: [4, 7], life: 0.9 }] }),
  sweepPickpocket: heavy({ text: 'すぱっ♡ ……いただき', shapes: ['star', 'heart'], power: 0.6 }),
  lootPafuPress: flurry({ count: 4, dur: 2.2, texts: ['むにゅ♡', 'これも、もらうね♡', 'ぱふっ♡', '隙だらけ♡'], shapes: ['heart', 'star'], ring: true }),
  grandHeistHug: finisher({ intro: '大仕事の時間♡ お兄さんの全部、根こそぎいただくよ', outro: 'ぜーんぶ盗んだ♡ 取り返したかったら、追いかけてきてね', shapes: ['star', 'heart'], style: 'star' }),

  // ======================================================================
  // 背中見せの黒髪お姉さん：金のチェーンと、振り向く横顔
  // ======================================================================
  glanceBackSway: touch({ shapes: ['heart', 'petal'], impact: 22 }),
  hipSeatHold: bind({ text: '……座っても、いい？ どかないけど', shapes: ['heart', 'petal'] }),
  overShoulderOffer: choice({ intro: '……見たいの？', give: '目が移る…', accepted: '……正直なのね。じゃあ、ちゃんと見てて', resistText: '目をそらした',
    extraHit: [{ at: 'hit', id: 'burst', anchor: 'hero', shapes: ['petal', 'star'], colors: ['#ffd36b', '$main'], count: 10, speed: [30, 90], size: [4, 7], life: 1.0, gravity: -30 }] }),
  chainSwayTease: flurry({ count: 3, dur: 2.0, texts: ['しゃら……', 'ゆら……♡', 'どこ見てるの'], shapes: ['star', 'heart'] }),
  backlessHipPress: heavy({ text: 'むにっ……♡ 背中、きれいでしょ', shapes: ['heart', 'petal'], power: 0.8 }),
  goldenBackFinale: finisher({ intro: '……最後まで、わたしの後ろ姿だけ見てて', outro: '……おしまい。また、見せてあげてもいい', shapes: ['heart', 'petal'], style: 'star' }),

  // ======================================================================
  // 堕ちたシスター淫魔：ステンドグラスの光と、黒い翼
  // ======================================================================
  sinfulBlessKiss: touch({ shapes: ['lips', 'heart'] }),
  habitPafuHold: bind({ text: '迷える子羊さん……わたくしの胸の中で、すべて告白なさい♡', shapes: ['heart', 'star'], style: 'star' }),
  confessionOffer: choice({ intro: '懺悔……なさいますか？ どんな罪でも、赦してさしあげます', give: '告白したい…', accepted: 'はい、赦しましょう……♡ 代わりに、堕ちてくださいね', resistText: '祈りを拒んだ',
    extraHit: [{ at: 'hit', id: 'flash', color: '#c070ff', alpha: 0.25 }] }),
  stockingPrayerStep: flurry({ count: 4, dur: 1.8, texts: ['お祈りを♡', 'ふみっ♡', 'アーメン♡', 'ぐりぐり……♡'], shapes: ['star', 'heart'], ring: true }),
  fallenBustPrayer: flurry({ count: 4, dur: 2.2, texts: ['祈りなさい♡', 'むにゅぅ……♡', '堕ちましょう？', 'ぜんぶ、捧げて♡'], shapes: ['heart', 'star'], ring: true,
    extra: [{ at: 'start', id: 'callout', anchor: 'enemyHead', text: '堕ちたあなたに、祝福を……♡', color: '$main', size: 22, oy: -30 }] }),
  blackMassEmbrace: finisher({ intro: '黒ミサを始めます……捧げものは、あなたの経験値です♡', outro: 'これで、あなたも堕ちた信徒……♡ 毎晩、お祈りに来てくださいね', shapes: ['heart', 'star'], style: 'star' }),

  // ======================================================================
  // ハート目のおっぱいサキュバス：ピンクのハートと、重たい胸
  // ======================================================================
  heavyBustBounce: touch({ shapes: ['heart', 'bubble'], impact: 26 }),
  cleavageCaptureHold: bind({ text: 'はい、谷間にごあんな～い♡ もう出られないよ？', shapes: ['heart', 'bubble'] }),
  heartEyeOffer: choice({ intro: 'ねぇ……おっぱい、触りたい？♡', give: '触りたい…', accepted: 'えへへ♡ じゃあ、おっぱいの方から触ってあげる', resistText: '目を閉じた',
    extraHit: [{ at: 'hit', id: 'burst', anchor: 'heroHead', shapes: ['heart'], colors: ['#ff6fb5', '#ffc6e2'], count: 12, speed: [30, 90], size: [5, 9], life: 1.0, gravity: -30 }] }),
  tongueHeartKiss: single({ pre: 'ぺろっ……♡', text: 'ハート、うつっちゃった？♡', shapes: ['heart', 'lips'],
    extra: [{ at: 'start', id: 'heartProjectileFx', size: 1.2, durSec: 0.6, arcPx: 80, delay: 0.1 }] }),
  megaBustCrush: heavy({ text: 'どたぷんっ♡ 爆乳プレス～', shapes: ['heart', 'bubble'], power: 1.1 }),
  infiniteCleavage: finisher({ intro: '無限谷間……おっぱいの奥の奥まで、ぜーんぶ吸い込んであげる♡', outro: 'もう、おっぱいのことしか考えられないでしょ？♡', shapes: ['heart', 'bubble'] }),

  // ======================================================================
  // 片目隠れの看護師：白と水色、回復の光のあとで吸う
  // ======================================================================
  pulseCheckTouch: touch({ shapes: ['heart', 'star'], impact: 20 }),
  examBedHold: bind({ text: 'はい、診察台へどうぞ♡ ……暴れると、治療が長引きますよ', shapes: ['heart', 'star'] }),
  checkupOffer: choice({ intro: '顔色が悪いですね……診察、受けていきますか？', give: '診てほしい…', accepted: 'はい、元気になりましたね♡ ……では、採取を始めます', resistText: '診察を断った',
    extraHit: healGlow }),
  healingHands: {
    flashSec: 0.25,
    durationSec: 1.6,
    hits: { count: 1, startSec: 0.7 },
    se: [{ at: 'hit', id: '$skill' }],
    fx: [
      ...healGlow,
      { at: 'hit', id: 'callout', text: '痛いの痛いの……とんでけ♡', color: '$main', size: 26, wobble: 0.06 },
      { at: 'hit', id: 'burst', anchor: 'heroHead', shapes: ['heart', 'star'], colors: ['$main', '#bff5e6', '$glow'], count: 10, speed: [40, 120], size: [4, 8], life: 0.8 },
      gentleCue
    ]
  },
  bustSampleDrain: flurry({ count: 4, dur: 2.2, texts: ['ちくっとしますよ♡', 'むにゅ……♡', '採取中です', 'いっぱい出ましたね♡'], shapes: ['heart', 'bubble'], ring: true,
    extra: [{ at: 'start', id: 'callout', anchor: 'enemyHead', text: '元気なうちに、採っておきますね', color: '$main', size: 22, oy: -30 }] }),
  intensiveCarePafu: finisher({ intro: '集中治療を始めます……治して、吸って、また治して……ずっと♡', outro: '治療は終わりです♡ ……また、具合が悪くなったら来てくださいね', shapes: ['heart', 'star'], style: 'star' }),

  // ======================================================================
  // エナメルの銀髪ギャル：赤黒チェックと、つやつやの光
  // ======================================================================
  enamelHipTap: touch({ shapes: ['heart', 'star'], impact: 24 }),
  garterHipHold: bind({ text: 'はい捕まえた～。……うちのおしり、逃げらんないっしょ', shapes: ['heart', 'star'] }),
  lookBackOffer: choice({ intro: '……あんた、どこ見てんの？', give: '目が離せない…', accepted: 'ふーん、見たいんだ。……じゃ、ちゃんと見てなよ', resistText: '目をそらした',
    extraHit: [{ at: 'hit', id: 'flash', color: '#ffffff', alpha: 0.35 }] }),
  shinyBendOver: flurry({ count: 3, dur: 1.8, texts: ['ぐいっ', 'つやっ……♡', 'ほら、近いっしょ'], shapes: ['star', 'heart'], ring: true }),
  enamelHipCrush: heavy({ text: 'ぎゅむっ♡ エナメル、つめたいっしょ', shapes: ['heart', 'star'], power: 1.0 }),
  patentLeatherCage: finisher({ intro: 'エナメルの檻……あんた、もうここから出らんないよ', outro: 'はい、おしまい。……また座らせてね、あんた', shapes: ['heart', 'star'], style: 'star' }),

  // ======================================================================
  // 見習いサキュバス：小さな翼と、まだ不器用なハート
  // ======================================================================
  shakyHandTouch: touch({ shapes: ['heart', 'dot'], impact: 16 }),
  practiceHugHold: bind({ text: 'つ、つかまえました……！ えっと、このあと……吸うんですよね？', shapes: ['heart', 'dot'] }),
  practiceOffer: choice({ intro: 'れ、練習台に……なってくれますか？', give: '断れない…', accepted: 'ほ、ほんとですか！？ ……がんばりますね♡', resistText: '首を振った',
    extraHit: [{ at: 'hit', id: 'burst', anchor: 'heroHead', shapes: ['heart'], colors: ['$main', '#ffd1e8'], count: 6, speed: [20, 60], size: [3, 6], life: 0.9, gravity: -30 }] }),
  braveBlowKiss: single({ pre: 'え、えいっ……！', text: 'と、届きましたか……？♡', shapes: ['heart', 'heartLine'],
    extra: [{ at: 'start', id: 'heartProjectileFx', size: 0.8, durSec: 0.7, arcPx: 60, delay: 0.15 }] }),
  learnedPafu: flurry({ count: 4, dur: 2.2, texts: ['ぱ、ぱふ……♡', 'こう、ですよね？', 'ぱふぱふっ♡', 'できた……♡'], shapes: ['heart', 'bubble'], ring: true,
    extra: [{ at: 'start', id: 'callout', anchor: 'enemyHead', text: '先輩に、教わったとおりに……', color: '$main', size: 22, oy: -30 }] }),
  graduationDrain: finisher({ intro: 'わたしだって……一人前のサキュバスなんだから！ ぜんぶ、吸わせてください♡', outro: 'で、できました……！ ありがとうございました、おにいさん♡', shapes: ['heart', 'dot'] }),

  // ======================================================================
  // 薔薇のゴスロリメイド：赤い薔薇と、真珠の白
  // ======================================================================
  roseLipTouch: touch({ shapes: ['lips', 'petal'] }),
  pearlBustHold: bind({ text: 'お捕まえいたしました、ご主人様……♡ お茶の前に、少しだけ', shapes: ['heart', 'petal'], style: 'star' }),
  teaTimeOffer: choice({ intro: 'ご主人様……お茶の時間に、いたしますか？', give: 'お茶にしたい…', accepted: 'かしこまりました♡ ……もう、わたくしなしでは、いられませんね', resistText: 'お茶を断った',
    extraHit: [{ at: 'hit', id: 'burst', anchor: 'hero', shapes: ['petal'], colors: ['#d0203a', '$main'], count: 10, speed: [30, 80], size: [4, 7], life: 1.0, gravity: 30 }] }),
  thornWhisper: flurry({ count: 3, dur: 2.0, texts: ['ふぅ……♡', '薔薇には、棘がございます', '力を抜いて……♡'], shapes: ['petal', 'heart'],
    extra: [{ at: 'start', id: 'cloud', colors: ['#d0203a', '$main'], count: 10, r: [12, 40], life: 1.4, spread: 30, lift: 16 }] }),
  roseBustService: flurry({ count: 4, dur: 2.2, texts: ['ご奉仕いたします♡', 'むにゅ……♡', 'いかがですか？', 'もっと、甘えてくださいませ♡'], shapes: ['heart', 'petal'], ring: true }),
  eternalRoseGarden: finisher({ intro: '永遠の薔薇園へ、ご案内いたします……ご主人様♡', outro: 'これからは、ずっとわたくしのお庭で……♡', shapes: ['petal', 'heart'], style: 'star' })
};

// 第4弾（skillStagesWave8.js）でも使う
export { choice, flurry, heavy };
