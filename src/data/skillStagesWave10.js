// File: src/data/skillStagesWave10.js
// 強敵22体（第6弾）の技の演出台本。書式は skillStagesWave9.js と同じ。
//   仕掛けの技（setup）は、ここではなく battle/combatGimmick.js / combatWave10.js が演出する
import { touch, finisher } from './skillStagesWave3.js';
import { flurry, heavy } from './skillStagesWave7.js';

const F = (texts, shapes = ['heart', 'star'], dur = 2.4) => flurry({ count: texts.length, dur, texts, shapes, ring: true });
// お尻のずっしり：重く、ゆっくり、何度も
const HIP = (texts) => flurry({ count: texts.length, dur: 2.8, texts, shapes: ['heart', 'star'], ring: true });

export const WAVE10_STAGES = {
  // ---- 鎖の双子 ----
  chainHeelStep: touch({ shapes: ['heart', 'chain'], impact: 24 }),
  cuffedStomp: heavy({ text: '手錠ごしに、ふみっ♡', shapes: ['heart', 'chain'], power: 0.9 }),
  chainBustLock: F(['じゃらっ♡', '寄せて……', 'むぎゅっ', 'つかまえた♡'], ['chain', 'heart']),
  chainedHeaven: finisher({ intro: 'りーど、鎖、引いて？ ……ほら、もう逃げられない', outro: 'つながれたまま、ずっと二人のもの♡', shapes: ['chain', 'heart'], style: 'heart' }),
  leashLick: touch({ shapes: ['lips', 'heart'], impact: 20 }),
  leashTug: heavy({ text: 'リード、くいっ♡ こっちおいで～', shapes: ['heart', 'ribbon'], power: 0.6, mark: false }),
  pawStepTease: F(['ふみふみ♡', 'あんよ、好き？', 'ぐりぐり～', 'えへへ♡'], ['heart', 'ribbon']),
  leashedForever: finisher({ intro: 'おねーちゃん、つかまえたよ！ ……おさんぽ、ずっと続けよ？', outro: 'もう、首輪はずさないからね～♡', shapes: ['ribbon', 'lips'], style: 'heart' }),

  // ---- 写し身の双子 ----
  peachNuzzle: touch({ shapes: ['heart', 'bubble'], impact: 22 }),
  sandwichPafu: F(['右から♡', '左から♡', 'ぎゅ～っ', 'はさんじゃった♡'], ['heart', 'bubble']),
  peachTongue: F(['ぺろっ♡', 'ねぇねぇ', 'こっち見て', 'ぺろぺろ♡'], ['lips', 'heart']),
  peachVioletParadise: finisher({ intro: 'すみれ、いくよ？ ……ハート、合わせよ♡', outro: '二人でひとつ……あなたも、ひとつにしてあげた♡', shapes: ['heart', 'bubble'], style: 'heart' }),
  violetStroke: touch({ shapes: ['heart', 'petal'], impact: 20 }),
  sandwichHands: F(['なでなで……', 'ふふ', 'もう、ふらふら？', 'ぎゅっ'], ['petal', 'heart']),
  lazyBustPillow: F(['ふわぁ……', 'もたれていいよ', 'むにゅ……', 'おやすみ？'], ['bubble', 'heart']),
  violetHeartFinale: finisher({ intro: 'もも……今日は、わたしがとどめ', outro: 'すみれ色に、染まっちゃったね', shapes: ['petal', 'heart'], style: 'star' }),

  // ---- 味見の双子 ----
  aoLick: touch({ shapes: ['lips', 'dot'], impact: 18 }),
  tasteTest: heavy({ text: '……あじみ', shapes: ['lips', 'heart'], power: 0.6, mark: false }),
  fingerTaste: F(['……ぺろ', '……ゆび', '……あまい', '……しるし'], ['lips', 'dot']),
  aoFullTasting: finisher({ intro: '……ぜんぶ、あじみする', outro: '……おいしかった。きいにも、のこしとく', shapes: ['lips', 'dot'], style: 'star' }),
  kiiNibble: touch({ shapes: ['lips', 'heart'], impact: 20 }),
  kiiSecondHelping: F(['いっただっきまーす♡', 'おかわり！', 'もぐもぐ♡', 'ごちそーさま？ まだまだ♡'], ['lips', 'heart']),
  bustDessert: F(['デザート♡', 'むにゅっ', 'あまーい♡', 'もういっこ！'], ['heart', 'bubble']),
  kiiGourmetFeast: finisher({ intro: 'お姉ちゃんの印、ぜーんぶ、いっただっきまーす♡', outro: 'フルコース、完食～♡ また味見させてね', shapes: ['lips', 'heart'], style: 'heart' }),

  // ---- 配信者ギャル ----
  streamKick: touch({ shapes: ['heart', 'star'], impact: 24 }),
  thighFrame: F(['はい、太ももアップ～', 'コメ欄やば♡', 'ガン見じゃん', 'スクショ禁止ね♡'], ['heart', 'star']),
  superChatPafu: F(['スパチャありがと♡', 'ぱふぱふ～', '赤スパ来た！', 'お礼のむぎゅっ♡'], ['heart', 'star']),
  viralFinale: finisher({ intro: 'はーい、今日のメイン企画！ 「ゲストくん、何秒で出ちゃうか」♡', outro: 'バズり確定～♡ 切り抜き、いっぱい作られちゃうね', shapes: ['star', 'heart'], style: 'star' }),

  // ---- 桃色くノ一 ----
  kunaiKiss: touch({ shapes: ['lips', 'star'], impact: 20 }),
  swallowKick: heavy({ text: '燕返し♡ にんっ', shapes: ['star', 'heart'], power: 0.8 }),
  chestWrapPress: F(['にんにん♡', 'さらし、ほどけちゃった', 'むぎゅっ', 'うしろ、取ったよ♡'], ['heart', 'ribbon']),
  kunoichiSecretArt: finisher({ intro: '秘伝・桃色吸精の術……見た人は、生きて帰さないの♡', outro: '任務完了♡ ……あなたの経験値、里に持って帰るね', shapes: ['lips', 'star'], style: 'heart' }),

  // ---- ディーラーバニー ----
  dealerHipBump: touch({ shapes: ['heart', 'star'], impact: 28 }),
  jackpotSit: HIP(['ずしっ♡', '大当たり', 'どいて差し上げない', 'まだ座ってますわ']),
  chipRainHip: F(['チップの雨♡', 'どすん', 'ずしっ', 'ベット♡'], ['star', 'heart']),
  allInHipPress: finisher({ intro: 'オールイン。……わたくしのお尻に、あなたの全部を賭けますわ', outro: '配当は、あなたの全部。……ごちそうさま', shapes: ['star', 'heart'], style: 'star' }),

  // ---- 気まぐれ猫 ----
  catBustNuzzle: touch({ shapes: ['heart', 'paw'], impact: 22 }),
  softBodyPress: F(['むにゅうっ♡', 'とりかえしたい？', 'やわらかいでしょ', 'ほら、もっと押しつけちゃう♡'], ['heart', 'paw', 'bubble'], 2.6),
  kneadingPaws: F(['ふみふみ♡', 'あんよで、ぎゅっ', 'ごろごろ', 'ふみふみ……♡'], ['paw', 'heart']),
  catTongueKiss: F(['ちゅ……ざらっ♡', 'ねこの舌だよ', 'ぺろぺろ……♡', 'くすぐったい？♡'], ['lips', 'heart', 'paw']),
  catCuddleHeaven: finisher({ intro: 'にゃは♡ 武器より、こっちのほうが好きでしょ？ ……ぎゅーっ', outro: 'もう返してあげなーい。かわりに、あたしの胸あげる♡', shapes: ['paw', 'heart'], style: 'heart' }),

  // ---- 秘書バニー ----
  clipboardTap: touch({ shapes: ['star', 'heart'], impact: 20 }),
  memoBustPress: F(['確認いたします', '胸元に、メモが', 'お読みください', '……ご覧になりましたね'], ['star', 'heart']),
  afterHoursPafu: finisher({ intro: '定時を過ぎました。……ここからは、業務外です', outro: '本日の業務、完了。あなたの経験値は、こちらで処理いたします', shapes: ['star', 'heart'], style: 'star' }),

  // ---- マスクのDJ ----
  beatTap: touch({ shapes: ['note', 'heart'], impact: 22 }),
  bassDropPress: F(['……♪', 'ドンッ', '……♪', 'ドロップ'], ['note', 'heart']),
  scratchHands: F(['キュキュッ', '……♪', 'キュッ', '……♡'], ['note', 'star']),
  encoreDrop: finisher({ intro: '……アンコール', outro: '……♪ フロア、満員', shapes: ['note', 'heart'], style: 'star' }),

  // ---- お団子チャイナ ----
  pressurePoke: touch({ shapes: ['star', 'heart'], impact: 22 }),
  qipaoKick: heavy({ text: 'ハイヤッ♡', shapes: ['star', 'heart'], power: 0.9 }),
  bunKiss: F(['ちゅっ♡', 'ここのツボ', '効くネ？', 'もう一回♡'], ['lips', 'heart']),
  qipaoBustHug: F(['ハートの窓から', 'むにゅっ', 'ツボ、ぜんぶ', 'まとめて押すヨ♡'], ['heart', 'star']),
  hundredPointsBliss: finisher({ intro: '百のツボ、ぜんぶいっぺんに押すネ……極楽ヨ♡', outro: 'アイヤ、もう全身、気持ちいいツボになっちゃったネ', shapes: ['star', 'heart'], style: 'heart' }),

  // ---- 狐の巫女さま ----
  foxTailBrush: touch({ shapes: ['fluff', 'heart'], impact: 20 }),
  shrineHipOffering: HIP(['お供えじゃ', 'ずっしり', 'ありがたく受けよ', 'まだ動かぬぞえ']),
  foxfireHands: F(['狐火じゃ', 'ほれ', 'あつかろう？', 'ゆらゆら'], ['star', 'fluff']),
  foxWeddingHip: finisher({ intro: '晴れておるのに、雨が降る……狐の嫁入りじゃ。おぬしが婿ぞえ', outro: 'これで夫婦じゃ。……もう、帰り道は無いぞえ', shapes: ['fluff', 'heart'], style: 'heart' }),

  // ---- 密着小悪魔 ----
  snuggleBust: touch({ shapes: ['heart', 'bubble'], impact: 22 }),
  cleavageLock: F(['ん～、ぴったり♡', 'むにゅうっ', '谷間ロック', 'ほどけないよ？♡'], ['heart', 'bubble'], 2.6),
  earNibble: F(['はむ♡', 'みみ……', 'はむはむ', 'ぴったり♡'], ['lips', 'heart']),
  neverLetGoPafu: finisher({ intro: 'ぜったい、ぜったい離さない……ずーっと、胸の中♡', outro: 'ね？ 離れられなくなったでしょ♡', shapes: ['heart', 'bubble'], style: 'heart' }),

  // ---- ポールダンサー兎 ----
  poleHipSway: touch({ shapes: ['heart', 'star'], impact: 26 }),
  heelPoleKick: heavy({ text: 'ポールから、ヒール♡', shapes: ['star', 'heart'], power: 0.9 }),
  lapDanceHip: HIP(['目、そらさないで', 'ずしっ♡', 'ほら、ひざの上', 'まだ終わらないよ']),
  poleDanceFinale: finisher({ intro: 'フィナーレだよ。……最後まで、目、そらさないで', outro: 'ずっと見てたね♡ ……お代は、全部', shapes: ['star', 'heart'], style: 'star' }),

  // ---- 透け衣の妖精姫 ----
  fairyHandTouch: touch({ shapes: ['star', 'dot'], impact: 16 }),
  floatingHipTease: F(['ふわぁ……♡', 'ふわり', 'こっちだよ', 'すけすけ♡'], ['star', 'heart']),
  glitterHands: F(['きらきら', 'ふわぁ', 'まぶしい？', 'きらきら♡'], ['star', 'dot']),
  fairyCradle: finisher({ intro: 'ふわぁ……ゆりかごで、ねんねしよ……♡', outro: 'ふわふわ……もう、地面に戻れないね', shapes: ['star', 'heart'], style: 'star' }),

  // ---- 堕天使の女教師 ----
  heelTapLesson: touch({ shapes: ['heart', 'star'], impact: 24 }),
  chalkboardHip: HIP(['はい、ここ大事', 'ずしっ♡', '黒板見て？', 'まだ授業中よ']),
  stockingLesson: heavy({ text: 'ストッキングの補習、始めます♡', shapes: ['heart', 'ribbon'], power: 0.7 }),
  privateLessonHip: finisher({ intro: '居残りね。……先生と、二人きりの個人授業', outro: 'はい、よくできました♡ ……明日も、居残りね', shapes: ['heart', 'star'], style: 'heart' }),

  // ---- マスクの修道女 ----
  penanceHipTap: touch({ shapes: ['heart', 'star'], impact: 26 }),
  sinWeighHip: HIP(['罪の重さよ', 'ずっしり', '数えましょう', 'まだ足りない']),
  blackConfessional: finisher({ intro: 'さあ、黒い告解室へ。……あなたの罪、全部、重ねてあげる', outro: '赦しは、ありません。……罪は、ずっと残るの', shapes: ['star', 'heart'], style: 'star' }),

  // ---- バーカウンターのバニー ----
  counterHipBump: touch({ shapes: ['heart', 'star'], impact: 26 }),
  lastCallSit: HIP(['ラストオーダーよ', 'ずしっ', 'お会計は、まだ', '座ったまま、ね']),
  barStoolHip: F(['スツール代わり', 'どすん♡', 'ずしっ', 'すわり心地は？'], ['heart', 'star']),
  closingTimeHip: finisher({ intro: '閉店時間。……ツケ、全部払ってもらうわ', outro: 'まいど。……またツケで飲みにいらっしゃい', shapes: ['star', 'heart'], style: 'star' }),

  // ---- 添い寝メイド ----
  lullabyHum: touch({ shapes: ['note', 'heart'], impact: 18 }),
  hipPillow: HIP(['おやすみなさいませ', 'ずしっ……', 'お尻まくら', 'まだ、起きなくて']),
  eternalNapHip: finisher({ intro: 'おやすみなさいませ……もう、お目覚めにならなくても', outro: 'ずっと、わたくしの下で、お眠りくださいませ', shapes: ['note', 'heart'], style: 'heart' }),

  // ---- 悪魔メイド長 ----
  trayHipBump: touch({ shapes: ['heart', 'star'], impact: 28 }),
  headMaidSeat: HIP(['お座りなさい', 'ずしっ', 'わたくしの椅子', 'まだ立たないこと']),
  masterServiceHip: finisher({ intro: 'メイド長の、フルサービス。……お客様、お覚悟を', outro: 'ご満足いただけましたね。……では、お代を', shapes: ['star', 'heart'], style: 'star' })
};
