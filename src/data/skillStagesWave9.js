// File: src/data/skillStagesWave9.js
// 強敵17体（第5弾）の技の演出台本。書式は skillStages.js / skillStagesWave1.js の先頭を参照。
//   仕掛けの技（setup）は、ここではなく battle/combatGimmick.js が演出する
import { touch, finisher } from './skillStagesWave3.js';
import { flurry, heavy } from './skillStagesWave7.js';

// 二段攻め：ひとつめの部位と、ふたつめの部位を交互に（胸・口の子など）
function twoStep({ dur = 2.4, texts, shapes = ['heart', 'lips'], extra = [] }) {
  return flurry({ count: 4, dur, texts, shapes, ring: true, extra });
}

export const WAVE9_STAGES = {
  // ---- ゆるふわ紫ねこさん ----
  nekoPawRub: touch({ shapes: ['heart', 'fluff'], impact: 22 }),
  nekoBustPillow: flurry({ count: 4, dur: 2.4, texts: ['ふにゃあ……♡', 'むにゅ～ん', 'おひるね、しよ？', 'ごろごろ……♡'], shapes: ['heart', 'fluff'], ring: true }),
  nekoNapFeast: finisher({ intro: 'ふあぁ……♡ キミのぜんぶ、まくらにして、おひるねするねぇ', outro: 'おやすみ……ずぅっと、ボクの胸の中で♡', shapes: ['fluff', 'heart'], style: 'star' }),

  // ---- 危険信号フードさん ----
  hoodBump: touch({ shapes: ['heart', 'star'], impact: 24 }),
  blindsideCleavage: flurry({ count: 4, dur: 2.2, texts: ['うしろ、がら空き♡', 'むぎゅっ', 'ほら、逃げ場ないじゃん', '警告したよね？♡'], shapes: ['heart', 'star'], ring: true }),
  cautionFullPress: finisher({ intro: '危険、危険……♡ おにーさん、もう立入禁止の内側だよ', outro: 'はい、確保♡ ……二度と出られないね', shapes: ['star', 'heart'], style: 'star' }),

  // ---- 濡れ髪のお姉さま ----
  dripTouch: touch({ shapes: ['heart', 'dot'], impact: 20 }),
  wetCleavageSlide: flurry({ count: 4, dur: 2.4, texts: ['ぬるっ……♡', 'すべって、落ちて', '谷間の奥まで', 'あら、溺れそう？'], shapes: ['dot', 'heart', 'bubble'], ring: true }),
  drownInCleavage: finisher({ intro: '坊や……息を止めて。わたくしの谷間の底まで、沈めてあげる', outro: 'ふふ……もう浮かんでこられないわね♡', shapes: ['bubble', 'heart'], style: 'heart' }),

  // ---- ジト目ツインテさん ----
  jitoStep: touch({ shapes: ['heart', 'star'], impact: 24 }),
  jitoHeelColumn: heavy({ text: '……じと。ふみっ', shapes: ['heart', 'ribbon'], power: 0.9 }),
  jitoSisterPress: finisher({ intro: '……ミクのこと、見てたでしょ。罰。お姉ちゃんで、上書き', outro: '……じと。もう、ミクより先に、わたしを見ること', shapes: ['heart', 'ribbon'], style: 'heart' }),

  // ---- 舌出しバニーさん ----
  bunnyLick: touch({ shapes: ['lips', 'heart'], impact: 20 }),
  straightKiss: heavy({ text: 'ちゅっ♡ どストライク～', shapes: ['lips', 'heart'], power: 0.6, mark: false }),
  pafuKissDouble: twoStep({ texts: ['ぱふっ♡', 'ちゅっ♡', 'ぱふぱふっ♡', 'べろぉ……♡'], shapes: ['heart', 'lips'] }),
  bunnyTongueParadise: finisher({ intro: 'ねぇザコくん、ベロ、見て？ ……ぜーんぶ、舐めとってあげる♡', outro: 'ごちそーさま♡ ザコくんの味、もう覚えちゃった', shapes: ['lips', 'heart'], style: 'heart' }),

  // ---- 角の女帝さま ----
  heelTap: touch({ shapes: ['heart', 'ribbon'], impact: 26 }),
  heelRain: heavy({ text: '降り注げ、妾のヒール', shapes: ['ribbon', 'heart', 'star'], power: 1.1, mark: false }),
  kneelDecree: heavy({ text: '跪け', shapes: ['ribbon', 'heart'], power: 1.3, mark: false }),
  empressFootThrone: finisher({ intro: '頭が高い。……そう、その高さ。妾の足を置くのに、ちょうど良い', outro: '良い椅子であった。……下僕、次も呼んでやろう', shapes: ['ribbon', 'heart'], style: 'star' }),

  // ---- 八重歯わんこ ----
  puppyNibble: touch({ shapes: ['heart', 'lips'], impact: 20 }),
  fangDash: flurry({ count: 3, dur: 2.0, texts: ['センパーイ！♡', 'かぷっ♡', 'はむはむ……っす♡'], shapes: ['lips', 'heart'] }),
  puppyDevotion: finisher({ intro: 'センパイ、うち……もう待てないっす！ ぜんぶ、ちょうだい♡', outro: 'へへ……センパイの経験値、うちのごほうびっす♡', shapes: ['lips', 'heart'], style: 'heart' }),

  // ---- ハート手バニーさん ----
  heartPoke: touch({ shapes: ['heart', 'heartLine'], impact: 20 }),
  heartHandBeam: heavy({ text: 'ハート、どーん♡', shapes: ['heart', 'heartLine', 'star'], power: 0.7, mark: false }),
  heartHandFinale: finisher({ intro: 'お兄さん、ハートの真ん中……ここ、空いてるよ？ 入っておいで♡', outro: 'えへへ、ハートの中に閉じ込めちゃった♡', shapes: ['heart', 'heartLine'], style: 'heart' }),

  // ---- 舌なめずりの悪魔メイド ----
  glovedLick: touch({ shapes: ['lips', 'heart'], impact: 20 }),
  tongueBarrage: flurry({ count: 5, dur: 2.4, texts: ['れろ……♡', 'じゅる……', 'お味見です', 'れろれろ……♡', 'ご主人さま、おいしい……'], shapes: ['lips', 'heart'], ring: true }),
  demonMaidFullCourse: finisher({ intro: '前菜、主菜、デザート……♡ ご主人さまのフルコース、いただきますね', outro: 'ごちそうさまでした♡ ……食後の一杯も、いただけますか？', shapes: ['lips', 'heart'], style: 'heart' }),

  // ---- 赤リボンのメイドさん ----
  ribbonTug: touch({ shapes: ['ribbon', 'heart'], impact: 20 }),
  teaPartyInvite: flurry({ count: 2, dur: 1.6, texts: ['お茶会、いかがですか？', 'みなさーん♡'], shapes: ['ribbon', 'heart'] }),
  ribbonWrapPafu: flurry({ count: 4, dur: 2.2, texts: ['きゅっ♡', '結んじゃいますね', 'ほどけませんよ？', 'むにゅ……♡'], shapes: ['ribbon', 'heart'], ring: true }),
  ribbonBowFinale: finisher({ intro: '旦那さま、リボンをかけて……わたしへの、贈り物になってくださいね', outro: 'はい、蝶結び♡ ……ずっと、わたしのものです', shapes: ['ribbon', 'heart'], style: 'heart' }),

  // ---- 紅眼の淫魔令嬢 ----
  crimsonLick: touch({ shapes: ['lips', 'heart'], impact: 22 }),
  succubusBreath: heavy({ text: 'はぁ……♡ 吸って、おバカさん', shapes: ['heart', 'bubble', 'lips'], power: 0.8, mark: false }),
  crimsonNightBanquet: finisher({ intro: '今宵の晩餐は、あなた。……口と胸、どちらから召し上がられたいのかしら', outro: 'ごきげんよう、おバカさん。……紅い夜は、まだ明けなくてよ', shapes: ['heart', 'lips'], style: 'star' }),

  // ---- もふもふ狼娘 ----
  fluffyPawStroke: touch({ shapes: ['fluff', 'heart'], impact: 18 }),
  moonlitPounce: heavy({ text: 'がおー……なんて♡ つかまえた', shapes: ['fluff', 'heart', 'star'], power: 1.0, mark: false }),
  gentleLevelDrain: flurry({ count: 4, dur: 2.6, texts: ['こわくないよー♡', 'よしよし……', 'ほら、レベル出そうね', 'じょうずじょうず♡'], shapes: ['fluff', 'heart'], ring: true }),
  wolfFullMoonDrain: finisher({ hits: 12, dur: 4.2, intro: 'だいじょうぶ、こわくないよー♡ ……ぜんぶ、ぜーんぶ、出しちゃおうね', outro: 'えらかったねぇ♡ ……レベル、空っぽになっちゃったね', shapes: ['fluff', 'heart'], style: 'star' }),

  // ---- ベレー帽の小悪魔 ----
  beretPoke: touch({ shapes: ['heart', 'star'], impact: 20 }),
  fingerLickTease: heavy({ text: 'ぺろっ♡ ……ねぇ、見とれた？', shapes: ['lips', 'heart'], power: 0.6, mark: false }),
  beretFullPrank: finisher({ intro: 'いたずら、大成功～♡ おにーさん、最後のいたずら……受け取ってね', outro: 'あはっ、ひっかかった♡ おにーさんって、ほんっとチョロい', shapes: ['star', 'lips'], style: 'star' }),

  // ---- むちむち桃色インプ ----
  impBounce: touch({ shapes: ['heart', 'bubble'], impact: 26 }),
  impBustSmother: flurry({ count: 4, dur: 2.4, texts: ['ぽよん♡', 'むぎゅ～……', 'うずまって♡', 'ぽわぽわ～'], shapes: ['heart', 'bubble'], ring: true }),
  impPeachParadise: finisher({ intro: 'キミ、ちっちゃくてかわいい～♡ ぜんぶ、胸の中にしまっちゃうね', outro: 'ぽわぁ……♡ キミの経験値、あったかぁい', shapes: ['bubble', 'heart'], style: 'heart' }),

  // ---- ニヤけ顔の淫魔 ----
  smirkTouch: touch({ shapes: ['heart', 'star'], impact: 20 }),
  smirkBackPress: flurry({ count: 4, dur: 2.2, texts: ['うしろ、取ったー♡', 'ざこさん、ざこさん♡', 'むにゅ……', 'にやにや♡'], shapes: ['heart', 'star'], ring: true }),
  smirkTotalMockery: finisher({ intro: 'ねえ、自分で分かってる？ ……ざこさんは、ずーっとあたしの下♡', outro: 'はい、完全ざこ認定♡ にやにや……', shapes: ['heart', 'star'], style: 'star' }),

  // ---- しーっの猫お姉さん ----
  shushFingerTouch: touch({ shapes: ['heart', 'dot'], impact: 16 }),
  shadowWhisper: twoStep({ texts: ['しー……', 'つー……♡', 'ふぅ……♡', 'ないしょ、だよ'], shapes: ['heart', 'lips'] }),
  silentGlovePlay: flurry({ count: 4, dur: 2.2, texts: ['……', 'すり……', 'にぎ……♡', 'しー……'], shapes: ['heart', 'dot'], ring: true }),
  shushSecretNight: finisher({ intro: 'しー……。声、出しちゃだめだよ。……ないしょで、ぜんぶもらうから', outro: '……ふふ。今夜のことは、キミとわたしの、ないしょ', shapes: ['heart', 'lips'], style: 'heart' }),

  // ---- ぽしょぽしょ悪魔の双子 ----
  twinEarTouch: touch({ shapes: ['heart', 'lips'], impact: 16 }),
  stereoWhisper: twoStep({ texts: ['（ささめ）おにーさん……', '（ひそか）……ぽしょぽしょ♡', '（ささめ）右と', '（ひそか）左から♡'], shapes: ['lips', 'heart'] }),
  heartCutoutPafu: flurry({ count: 4, dur: 2.2, texts: ['ハートの窓から……', 'ぱふっ♡', 'のぞいて？', 'えへへ♡'], shapes: ['heart', 'bubble'], ring: true }),
  twinStereoHeaven: finisher({ intro: '（ささめ）おにーさん、右から……（ひそか）……左からも♡ ぜんぶ、聞こえてるよね？', outro: '（ささめ）ごちそうさま♡（ひそか）……また、ふたりで囁いてあげる', shapes: ['lips', 'heart'], style: 'heart' })
};
