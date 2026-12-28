// File: src/data/climaxFlows.js
// 技で果てる「その子のシーン」の流れの型（2026-11-22）。どの型も「濃くして → 収穫する」の形。
//   型ごとに、絶頂の前の「濃くしていく段」（beats）の並び・長さ・動きが違う。段ごとに経験値が濃くなり（dens：技の何回分か・
//   pct：いまの濃さの割合）、そのぶん絶頂の吸い上げは短く・一度に濃く（balance.js の solo.flow。短くても minSec 秒は続く）。
//   段の書式：
//     sec   ：その段の長さ（秒）       k     ：一枚絵の動きの強さ（0〜1）  speed：動きの速さの倍率
//     hold  ：止める（寸止め。動きが止まり、鼓動だけ）
//     tense ：張りつめる（動きは止めず、まわりがピンクに脈打ち、鼓動）
//     away  ：離れる（気まぐれ。一枚絵が引いて、動かない）
//     taps  ：その段のあいだに鳴らす回数（吸われる音。sync：動きの拍を、鳴る拍に合わせる。tapAttr：鳴らす部位。own はその子の音）
//     counts：数える（大きな数字と、鼓動の音。back：数を戻す）
//     se    ：段に入ったときの音      sfx   ：一枚絵の横の大きな言葉   dens・pct：濃くなる量
//     focus・zoom：寄り（書かなければ、段が進むほど寄る）
//   その子の型は B.girls.<子>.flow、台詞は FLOW_LINES（段と同じ数）。台詞の無い子は、いままでの流れ（見抜き → 責め 3 つ）
//   加勢（まれ）：仲のいい子がそばにいると、最後の段の前に、その子が加わる（FLOW_FRIENDS。主役の魅力を引き立てる役）
//   仕組みは battle/combatSolo.js（soloFlowBeat）、画面は ui/soloSceneView.js

import { STAGE1_FLOW_LINES, STAGE1_FLOW_FRIENDS } from './stage1Rework.js';

export const FLOW_TYPES = {
  // 踏みつけ拍子：ドチュッの拍が、だんだん速くなる。いちばん速くなったところで足を上げて止め、踏み抜く
  stomp: {
    label: '踏みつけ拍子',
    beats: [
      { sec: 3.2, k: 0.3, taps: 2, sync: true, sfx: 'ふみっ', dens: 1 },
      { sec: 3.0, k: 0.45, taps: 4, sync: true, sfx: 'ふみ、ふみ♡', dens: 1.5 },
      { sec: 2.8, k: 0.6, taps: 7, sync: true, sfx: 'ふみふみふみ♡', dens: 2 },
      { sec: 2.6, k: 0.85, taps: 12, sync: true, sfx: 'ドチュドチュ♡', dens: 3, pct: 0.05 },
      { sec: 3.0, hold: true, sfx: '……♡', dens: 1.5, pct: 0.06 }
    ]
  },
  // 寸止め往復：果てる寸前で止めるのを 3 回。止めるたびに、ぐっと濃くなる。最後に、一気に
  edgeLoop: {
    label: '寸止め往復',
    beats: [
      { sec: 3.0, k: 0.35, sfx: 'ゆっくり……', dens: 1 },
      { sec: 3.0, hold: true, sfx: 'ぴたっ', dens: 2, pct: 0.06 },
      { sec: 2.8, k: 0.55, sfx: 'もう一回♡', dens: 1 },
      { sec: 3.2, hold: true, sfx: 'ぴたっ', dens: 2.5, pct: 0.08 },
      { sec: 2.8, k: 0.75, sfx: 'いちばん、濃く……', dens: 1.5 },
      { sec: 3.4, hold: true, sfx: 'ぴたっ', dens: 3, pct: 0.1 }
    ]
  },
  // 数える：「あと 10 秒」と数え、途中で数を戻す。0 の合図で果てる（数が減るほど、鼓動が速く強く）
  count: {
    label: '数える',
    beats: [
      { sec: 3.3, k: 0.3, counts: [10, 9, 8], dens: 1 },
      { sec: 2.6, k: 0.4, counts: [7, 6], dens: 1.5 },
      { sec: 3.2, k: 0.3, counts: [5, 10], back: true, tense: true, dens: 2, pct: 0.06 },
      { sec: 3.2, k: 0.55, counts: [9, 8, 7, 6, 5], dens: 2 },
      { sec: 3.9, k: 0.75, counts: [4, 3, 2], tense: true, dens: 2.5, pct: 0.08 },
      { sec: 2.8, hold: true, counts: [1], dens: 1.5 }
    ]
  },
  // 締めつけ：一段ごとに、ぎゅっと締めて逃げ場をなくす。締めきったまま待って、最後に搾る
  squeeze: {
    label: '締めつけ',
    beats: [
      { sec: 3.2, k: 0.25, taps: 1, tapAttr: 'own', sfx: 'ぎゅっ', dens: 1 },
      { sec: 3.2, k: 0.4, taps: 2, tapAttr: 'own', sfx: 'ぎゅうっ', dens: 1.5 },
      { sec: 3.2, k: 0.55, taps: 3, tapAttr: 'own', sfx: 'ぎゅうううっ', dens: 2, pct: 0.05 },
      { sec: 3.0, hold: true, sfx: '締めきった♡', dens: 2.5, pct: 0.07 },
      { sec: 2.6, k: 0.8, taps: 4, tapAttr: 'own', sfx: '搾り出し♡', dens: 2 }
    ]
  },
  // 許可待ち：動きは止めないまま「まだ許していない」と止めておき、許しの一言で果てる
  permit: {
    label: '許可待ち',
    beats: [
      { sec: 3.0, k: 0.35, sfx: 'まだよ', dens: 1 },
      { sec: 3.0, k: 0.2, tense: true, sfx: 'まだ、だめ', dens: 2, pct: 0.05 },
      { sec: 3.0, k: 0.5, sfx: '勝手に出したら……', dens: 1.5 },
      { sec: 3.2, k: 0.25, tense: true, sfx: '許していなくてよ', dens: 2.5, pct: 0.07 },
      { sec: 3.0, k: 0.65, sfx: 'もう少し……', dens: 1.5 },
      { sec: 3.0, hold: true, sfx: '……', dens: 2.5, pct: 0.08 }
    ]
  },
  // あやし：子守唄のゆっくりした拍。気づかないうちに濃くなり、眠るように果てる
  lull: {
    label: 'あやし',
    beats: [
      { sec: 3.4, k: 0.25, speed: 0.45, se: 'pamperHum', sfx: 'よしよし', dens: 1 },
      { sec: 3.4, k: 0.3, speed: 0.45, sfx: 'ねんね♡', dens: 1.5 },
      { sec: 3.4, k: 0.4, speed: 0.5, sfx: 'とろとろ……', dens: 2, pct: 0.05 },
      { sec: 3.4, k: 0.45, speed: 0.45, tense: true, sfx: 'すぅ……', dens: 2.5, pct: 0.07 },
      { sec: 2.8, hold: true, sfx: 'おやすみ♡', dens: 2 }
    ]
  },
  // 押しつぶし：重みが、だんだん深く沈んでくる。乗ったまま待って、最後にドスン
  press: {
    label: '押しつぶし',
    beats: [
      { sec: 3.2, k: 0.35, taps: 1, sfx: 'ずしっ', dens: 1, zoom: 1.08 },
      { sec: 3.2, k: 0.5, taps: 2, sfx: 'ずしっ、ずしっ', dens: 1.5, zoom: 1.14 },
      { sec: 3.2, k: 0.65, taps: 3, sfx: 'むぎゅう……', dens: 2, pct: 0.05, zoom: 1.22 },
      { sec: 3.0, hold: true, sfx: '乗ったまま♡', dens: 2.5, pct: 0.07, zoom: 1.3 },
      { sec: 2.2, k: 0.9, taps: 1, sfx: 'ドスンッ', dens: 2, zoom: 1.38 }
    ]
  },
  // 不意打ち：気をそらしているうちに……気づいたときには、もう手遅れ（一度に大きく濃くなる）
  sudden: {
    label: '不意打ち',
    beats: [
      { sec: 3.0, k: 0.12, focus: 0.1, sfx: 'ん〜？', dens: 0.5 },
      { sec: 3.0, k: 0.15, focus: 0.15, sfx: 'なにもしてないよ〜', dens: 1 },
      { sec: 1.6, k: 1, taps: 4, focus: 0.7, sfx: 'もらいっ♡', dens: 4, pct: 0.1 },
      { sec: 3.0, hold: true, sfx: 'もう遅いよ♡', dens: 2, pct: 0.06 }
    ]
  },
  // 見せつけ：触れずに、見せるだけ。目が離せないまま、どんどん濃くなる
  show: {
    label: '見せつけ',
    beats: [
      { sec: 3.2, k: 0.1, se: 'idolSparkle', sfx: 'じーっ', dens: 1 },
      { sec: 3.2, k: 0.15, sfx: 'ほら、ここ', dens: 1.5 },
      { sec: 3.2, k: 0.2, tense: true, sfx: '見てるだけで……', dens: 2, pct: 0.05 },
      { sec: 3.2, k: 0.25, tense: true, sfx: '触ってないのに♡', dens: 2.5, pct: 0.07 },
      { sec: 3.0, hold: true, sfx: 'まばたき、禁止♡', dens: 2 }
    ]
  },
  // 気まぐれ：責めては「ぷいっ」と離れて、また戻ってくる。拍がそろわない
  whim: {
    label: '気まぐれ',
    beats: [
      { sec: 3.0, k: 0.4, taps: 2, sfx: 'すりすり', dens: 1 },
      { sec: 2.6, away: true, sfx: 'ぷいっ', dens: 1.5, pct: 0.04 },
      { sec: 3.0, k: 0.55, taps: 5, sfx: 'やっぱり戻るにゃ', dens: 1.5 },
      { sec: 2.6, away: true, sfx: 'あきたにゃ〜', dens: 2, pct: 0.06 },
      { sec: 3.0, k: 0.75, taps: 8, sfx: 'うそにゃ♡', dens: 2 },
      { sec: 2.8, hold: true, sfx: 'にゃふ……♡', dens: 1.5 }
    ]
  }
};

// その子の台詞（主人公はしゃべらない。女の子が、主人公の心の中を代わりに言う）。beats は型の段と同じ数
export const FLOW_LINES = {
  soleImp: {
    see: 'くすくす♡ おにーさん、もう立ってられないんだ？ ……じゃあ、足の裏で、ぜんぶ踏み出してあげる',
    beats: [
      'まずは、ゆっくり……ふみっ。……あは、いまの、びくってした♡',
      'ふみ、ふみ……♡ 拍に合わせて、ほら。経験値が、足の裏のほうに寄ってきてる',
      'ちょっと速くするね？ ふみふみふみ……♡ おにーさんの顔、とろけてきた',
      'ドチュドチュドチュ……♡ 踏まれるたびに、濃くなっていくの、わかる？',
      '……ストップ♡ 足、高く上げたまま、待っててあげる。次で踏み抜いたら、ぜんぶ出ちゃうね？'
    ],
    peak: 'せーのっ……踏・み・ぬ・きっ♡',
    after: 'ごちそうさま♡ ……おにーさん、もう足の裏なしじゃ、だめだね？'
  },
  traineeSuccubus: {
    see: 'あ、あの……その顔、教本に載ってました。「限界の顔」……ですよね？ れ、練習させてください……っ',
    beats: [
      'えっと……こう、ですよね？ ゆっくり、ゆっくり……',
      'あっ、いま、びくってしました……！ と、止めます……っ。……先輩が、ここで止めると濃くなるって',
      '……落ち着きました？ じゃあ、もう一回……さっきより、少しだけ強く♡',
      'ま、また出そうになってる……！ 止めますっ。……すごい、さっきより、ずっと濃くなってます',
      '三回目です……先輩は、三回目がいちばん濃くなるって……えいっ♡',
      '……止めて、……数えて、……はい。もう、いいですよね？ わたし、ちゃんとできてますよね……？'
    ],
    peak: '習ったとおりに……ぜんぶ、出してください♡',
    after: 'あ、ありがとうございました……っ！ ……あの、また、練習台になってくれますか？'
  },
  nigiIdol: {
    see: 'はーい、次のかた〜♡ ……あれ？ きみ、もう顔まっかだよ？ じゃあ、特別な握手会、はじめよっか',
    beats: [
      '握手会は 10 秒だよ♡ じゅう、きゅう、はち……ぎゅっ♡',
      'なな、ろく……ねえ、目、そらしちゃだめだよ？',
      'ご……あっ、まだ出しちゃだめ〜。はい、もう一回、じゅうから♡',
      'きゅう、はち、なな、ろく、ご……握るたびに、濃くなってるね♡',
      'よん……さん……に……ほら、我慢してる顔、いちばんかわいい',
      'いち…………♡'
    ],
    peak: 'ぜろっ♡ はい、出しちゃえ♡',
    after: 'はい、握手会おしまい♡ ……また並んでね？ きみの顔、ぜんぶ覚えちゃったから'
  },
  thighBunny: {
    see: 'あ、もう、ふらふらだね〜。……いいよ、太ももで休んでいって？ ぎゅってしてあげる',
    beats: [
      'ぎゅっ……♡ やわらかいでしょ？ 大丈夫、痛くないよ〜',
      'ぎゅうっ……♡ もうちょっとだけ、締めるね？ ……ふふ、太ももの中で、熱くなってきた',
      'ぎゅうううっ……♡ ほら、もう抜けられないね。逃げ場、ぜんぶふさいじゃった',
      '……締めきったまま、待っててあげる♡ 太ももの中で、どんどん濃くなってるの、わかる？',
      'じゃあ……ゆっくり、搾り出してあげるね♡'
    ],
    peak: 'ぎゅ〜〜〜っ♡ はい、ぜんぶ出しちゃお？',
    after: 'えへへ、ちゃんと出せたね♡ ……また、太ももで休みにおいで？'
  },
  princess: {
    see: 'あら……もう、限界のお顔。けれど、勝手に果てることは許しませんわ。わたくしの許しを、待ちなさい',
    beats: [
      'ちゅ……♡ まだよ。わたくしがよいと言うまで、出してはいけませんの',
      'まあ、もう震えていますの？ ……まだ、だめ。下僕は、待つものですわ',
      'ちゅ、ちゅう……♡ 勝手に出したら、お仕置きですわよ？',
      '……我慢しているお顔、悪くありませんわ。もっと見せなさい。まだ、許していなくてよ',
      'ふふ……そろそろ、ですわね。もう少し……あと少しだけ、我慢なさい',
      '…………'
    ],
    peak: 'よろしくてよ。……お出しなさい♡',
    after: 'よくできましたわ。……あなたは、わたくしの許しがないと果てられない下僕ですの'
  },
  bustOnee: {
    see: 'あらあら、がんばりすぎちゃったのね。……いいのよ、お姉さんの胸で、ねんねしましょうね',
    beats: [
      'よしよし……♪ ほら、お顔をうずめて。……ゆっくり、ゆっくり',
      'ねんねん、ころり……♡ あったかいでしょう？ 力、抜いていいのよ',
      'とろとろになってきたわね……♡ 負けたくないって力も、ほら、ほどけていく',
      'すぅ……すぅ……♡ そう、そのまま。お姉さんが、ぜんぶ受けとめてあげるから',
      '……おやすみなさい♡ 目を閉じたまま、出しちゃいましょうね'
    ],
    peak: 'はい、いい子ね……ぜんぶ、どうぞ♡',
    after: 'ちゃんと、ねんねできたわね♡ ……お姉さんの胸、また貸してあげる'
  },
  hipOnee: {
    see: '……あら、坊や。もう立っていられないの？ いいわ、お尻の下で、反省なさい',
    beats: [
      'ずしっ……♡ 重いでしょう？ まだ、ほんの少し乗っただけよ',
      'ずしっ、ずしっ……♡ 逃げようとしても、むだよ。お尻の下が、お似合いね',
      'むぎゅう……♡ ほら、もっと深く。坊やの経験値、押し出されてきたわ',
      '……乗ったまま、動いてあげない♡ お尻の下で、どんどん濃くなっていきなさい',
      'じゃあ……仕上げよ'
    ],
    peak: 'ドスンッ……♡ お尻の下で、ぜんぶ出しなさい',
    after: '反省、できたかしら？ ……坊やは、もう私のお尻の下でしか果てられないわね'
  },
  hipThief: {
    see: 'おにいさん、どうしたの〜？ ふらふらだね♡ ……ねえ、ちょっと、あっち見て？',
    beats: [
      'ん〜？ なんでもないよ〜。ほら、あっちあっち♡',
      'うちはなにもしてないよ〜？ ……くすくす',
      'もらいっ♡ ……あはっ、気づくの、遅〜い♡',
      'もう遅いよ♡ おにいさんの経験値、お尻でぜんぶ、はさんじゃった'
    ],
    peak: 'はい、いただき〜♡ ぜんぶ、ちょうだい？',
    after: 'ごちそうさま〜♡ ……おにいさん、また追いかけてきてね？'
  },
  sexyBunny: {
    see: 'お客さま、ずいぶんお疲れのご様子で。……どうぞ、こちらをご覧ください。触れずに、おもてなしいたします',
    beats: [
      'じーっと、ご覧ください♡ ……まばたきは、なさらないで',
      'ほら、ここでございます。……お客さまの視線、とても熱いですね',
      '見ていらっしゃるだけで……ふふ、もう、濃くなってきておりますよ？',
      '触れてもおりませんのに……お客さま、お顔がとろけていらっしゃいます♡',
      'まばたき、禁止でございます♡ ……そのまま、目を離さずに'
    ],
    peak: 'では……見たまま、どうぞ♡',
    after: 'ご来店、ありがとうございました♡ ……お客さまは、もう胸元から目が離せませんね'
  },
  nekoMaid: {
    see: 'ごしゅじん、もうへろへろにゃ？ ……ふーん。じゃあ、ちょっとだけ、かまってあげるにゃ',
    beats: [
      'すりすり……♡ ごしゅじんの手、あったかいにゃ',
      'ぷいっ。……あきたにゃ〜。ごしゅじん、そこで待ってるにゃ',
      'やっぱり戻るにゃ♡ すりすり、しこしこ……ほら、さっきより濃くなってるにゃ',
      'ぷいっ。……あれ？ ごしゅじん、寂しそうな顔してるにゃ？',
      'うそにゃ♡ ほら、もっと強くしてあげるにゃ',
      'にゃふ……♡ いま出したら、ぜーんぶ、みゃーのおやつにゃ'
    ],
    peak: 'にゃっ♡ はい、いただきますにゃ〜♡',
    after: 'ごちそうさまにゃ♡ ……ごしゅじん、また遊んであげてもいいにゃ'
  },
  ...STAGE1_FLOW_LINES   // ステージ 1 の 10 人（data/stage1Rework.js）
};

// 加勢（まれ）：仲のいい子（[主役][加勢する子] の台詞）。主役の魅力を引き立てる役
//   バニーの先輩と後輩／お尻の師匠と弟子／見習いサキュバスと、教え役のお姉さん／おひめさまと、お付きのメイド／アイドルと、いたずら好きのファン
export const FLOW_FRIENDS = {
  sexyBunny: { thighBunny: 'せんぱいのおもてなし、すごいでしょ〜？ わたしも、太ももで押さえててあげるね♡' },
  thighBunny: { sexyBunny: 'まあ、上手になりましたね。……お客さま、この子の太もも、特等席でございますよ♡' },
  hipOnee: { hipThief: 'お姉さまのお尻、すごいでしょ〜？ うちが、逃げ道ふさいでおくね♡' },
  hipThief: { hipOnee: '……あの子のお尻、私が仕込んだのよ。坊や、ちゃんと味わいなさい' },
  traineeSuccubus: { bustOnee: 'あらあら、上手よ♡ ……ほら、ここで止めると、もっと濃くなるのよ。お姉さんが、うしろから押さえていてあげる' },
  bustOnee: { traineeSuccubus: 'お、お姉さん、すごいです……っ。わ、わたし、手を握っておきますね……！' },
  princess: { nekoMaid: 'おひめさまのお許し、待つにゃ♡ ごしゅじん、みゃーが押さえててあげるにゃ' },
  nekoMaid: { princess: 'まあ、わたくしのメイドに、そんなお顔をさせられて。……下僕にふさわしいですわ♡' },
  nigiIdol: { soleImp: 'アイドルの握手会、すごいでしょ〜？ くすくす、足でもふみふみしてあげる♡' },
  soleImp: { nigiIdol: 'ふふ、いい顔してるね♡ わたしが手を握っててあげる。……ほら、もっと踏まれちゃえ♡' },
  ...STAGE1_FLOW_FRIENDS   // ステージ 1 の 10 人（data/stage1Rework.js）
};

/** 加勢してくれる子（主役と仲のいい子の ID の並び） */
export const flowFriendsOf = (leadId) => Object.keys(FLOW_FRIENDS[leadId] ?? {});

/** 加勢の段（最後の段の前に入る）。その子が、主役の魅力を引き立てる */
export function assistStep(leadId, friend, B) {
  const line = FLOW_FRIENDS[leadId]?.[friend.speciesId];
  if (!line) return null;
  const A = B.solo.flow.assist;
  return { kind: 'tease', assist: true, speaker: friend.name, friendId: friend.speciesId, text: line, sfx: '加勢♡', sec: A.sec, k: 0.7, tense: true, dens: A.dens, pct: A.pct };
}

/**
 * その子の流れ（型と台詞がそろっていれば）。steps はシーンの「責め」の段（kind: 'tease'）として使う
 * @returns {{ type: string, label: string, lines: object, steps: object[] }|null}
 */
export function flowFor(speciesId, B, { friend = null } = {}) {
  const cfg = B.girls?.[speciesId];
  const T = FLOW_TYPES[cfg?.flow];
  const L = FLOW_LINES[speciesId];
  if (!T || !L) return null;
  let steps = T.beats.map((b, i) => ({
    ...b, kind: 'tease', text: L.beats[i] ?? '……♡', sfx: L.sfx?.[i] ?? b.sfx ?? null,
    tapAttr: b.tapAttr === 'own' ? cfg.drainSound ?? null : b.tapAttr ?? null
  }));
  const help = friend ? assistStep(speciesId, friend, B) : null;
  if (help) steps.splice(steps.length - 1, 0, help);
  const n = steps.length;
  steps = steps.map((s, i) => ({
    ...s, i, flowIndex: i,
    focus: s.away ? 0 : s.focus ?? B.solo.charmFocus.tease * 3 * ((i + 1) / n),
    zoom: s.away ? 0.96 : s.zoom ?? 1.04 + 0.14 * ((i + 1) / n)
  }));
  return { type: cfg.flow, label: T.label, lines: { see: L.see, peak: L.peak, after: L.after, ...(L.drain ? { drain: L.drain } : {}) }, steps, friend: help ? friend : null };
}
