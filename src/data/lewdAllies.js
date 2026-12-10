// File: src/data/lewdAllies.js
// エロ味方（2026-12-10。docs/lewd-allies.md）：仲間がさらわれて戻らなかったら、その子のいた場所に現れる、味方の女の子。
//   メイド（maidAlly）＝僧侶ちゃんのあと・おっぱいギャル（gyaruAlly）＝魔法使いちゃんのあと・黒チャイナ（chinaAlly）＝武闘家ちゃんのあと。
//   戦いでは助けない。連れていくと損しかない：そばで誘惑し（我慢は削るが、自分では果てさせない＝生殺し）、
//   悪い選択肢へ誘い、敵の女の子とこすり合わせて強くし、ステージごとの相性のいい子と組み合わせ技を仕掛ける。
//   育つほど（ウェブ）、拠点が、この子たちに浸食されていく（INVASION）。
//   しくみは battle/combatLewdAlly.js、数値は balance.lewdAllies（仮）、拠点の画面は ui/lewdAllyView.js
//   保存：persistent.lewdAllies[id] = { met, join, web: { pts: { <枝>: 点 }, core }, runs, teases }
//         currentRun.lewdAllies = { [id]: { status: 'ACTIVE', t, ... } }・currentRun.lewdStacks = { doting, sense, relax }
import { COMPANION_IDS } from './companions.js';

export const LEWD_ALLY_IDS = ['maidAlly', 'gyaruAlly', 'chinaAlly'];
/** 仲間の ID → 、その子のあとに現れるエロ味方 */
export const ALLY_OF = { priest: 'maidAlly', mage: 'gyaruAlly', monk: 'chinaAlly' };

export const LEWD_ALLIES = {
  maidAlly: {
    id: 'maidAlly', base: 'priest', name: 'ご奉仕メイドちゃん', short: 'メイドちゃん', spriteId: 'maidAlly',
    color: '#ff9fc8', ring: '#ff5fa8', glow: '#ffe0ee',
    charmAttrs: ['bust', 'hand', 'mouth'],
    sign: { key: 'care', label: 'お世話', stack: 'doting', stackLabel: '甘やかされ' },
    role: '僧侶ちゃんのあとに来たメイド。僧侶ちゃんがしてくれなかったお世話を、ぜんぶしてくれる。……そして、冒険をあきらめさせる',
    memento: '僧侶ちゃんの白いヘッドドレス（そのまま付けている）',
    tent: { cloth: '#2a1a2e', shade: '#1c1020', trim: '#ffffff', flag: '#ff9fc8', inner: '255,190,220', mark: '♡' }
  },
  gyaruAlly: {
    id: 'gyaruAlly', base: 'mage', name: 'おっぱいギャルちゃん', short: 'ギャルちゃん', spriteId: 'gyaruAlly',
    color: '#ffc85a', ring: '#ff6fae', glow: '#fff0c8',
    charmAttrs: ['bust', 'mouth', 'hip'],
    sign: { key: 'magic', label: '感度の魔法', stack: 'sense', stackLabel: '敏感' },
    role: '魔法使いちゃんのあとに来たギャル。あの子に無かった大きな胸で、悪い選択へ誘う。感度を上げる魔法を覚えて、勇者くんを敏感にする',
    memento: '魔法使いちゃんの本（感度の魔法だけ、覚えた）',
    tent: { cloth: '#e8b838', shade: '#b88a20', trim: '#ff6fae', flag: '#ff6fae', inner: '255,220,170', mark: '♥' }
  },
  chinaAlly: {
    id: 'chinaAlly', base: 'monk', name: '黒チャイナのおねえさん', short: 'チャイナさん', spriteId: 'chinaAlly',
    color: '#b69cff', ring: '#8a6bff', glow: '#e6dcff',
    charmAttrs: ['hand', 'hip', 'bust'],
    sign: { key: 'massage', label: 'マッサージ', stack: 'relax', stackLabel: 'ほぐれ' },
    role: '武闘家ちゃんのあとに来た拳法家。マッサージが得意。ほぐされるほど、力が抜けて、振りほどけなくなる',
    memento: '武闘家ちゃんの金の髪飾り（そのまま付けている）',
    tent: { cloth: '#1c1a2a', shade: '#12101c', trim: '#b69cff', flag: '#8a6bff', inner: '200,180,255', mark: '☯' }
  }
};

/** 台詞（主人公は話さない。気持ちは、この子たちが代わりに言う） */
const LINES = {
  maidAlly: {
    appear: ['……あの方のお部屋、空いてしまいましたね。この飾りは、わたしがお預かりします', '今日から、わたしがご主人様のお世話係です。……あの方がしなかったこと、ぜんぶ、して差し上げますね♡', '冒険なんて、もう、がんばらなくていいんですよ？'],
    greet: ['おかえりなさいませ、ご主人様♡ ……お疲れでしょう？ ひざ、空いていますよ', 'むぅ……ずいぶん遅いお帰りでしたね。ほかの子の匂いがします', 'ご主人様、今日はもう、お出かけになりませんよね……？'],
    join: ['はい♡ どこまでも、お供します。……お世話、たくさんさせてくださいね', 'ご主人様のおそばが、わたしの持ち場ですから♡', 'お弁当も、ハンカチも、ひざまくらも、ぜんぶ用意しました♡'],
    stay: ['むぅ……置いていかれるんですか。……早く帰ってきてくださいね。お布団、温めておきます', 'わかりました。……帰ってきたら、たくさん甘やかしますからね♡', 'いってらっしゃいませ。……ほんとうは、行かないでほしいです'],
    floor: ['ご主人様、足もとにお気をつけて♡ ……おんぶしましょうか？', 'こんな所、ご主人様には似合いません……早く帰りましょう？', '汗をおかきですね。あとで、ぜんぶ拭いて差し上げます♡'],
    press: ['お疲れですよね……少し、寄りかかってください♡', 'むぅ……ご主人様の腕、わたし専用です', 'こうしていると、落ち着くでしょう……？', 'あ……当たっていますか？ ……お世話の一部です♡'],
    pressEdge: ['……ここまでです♡ メイドは、ご主人様をお疲れにさせませんから', 'いけません、ご主人様♡ ……続きは、ほかの子にお任せします', 'ぎりぎりで止めるのも、お世話のうちです♡'],
    whisper: ['（もう、がんばらなくていいんですよ……♡）', '（ご主人様は、甘やかされるのがお好きなんですよね……？）', '（あの方は、こんなこと、してくれませんでしたよね……♡）', '（冒険より、わたしのひざのほうが、気持ちいいですよ？）'],
    voice: ['（ご主人様の代わりに申しますね。「もっと甘やかされたい」……でしょう？♡）', '（「もう帰りたい」……って、お顔に書いてありますよ♡）', '（「負けても、いいかな」……ふふ、わたしは、それでもお仕えします♡）'],
    collude: ['この方、甘やかされると、すぐにとろけてしまうんです♡', 'ご主人様は、胸がお好きなんです。……どうぞ♡', 'わたしが押さえておきますので、ごゆっくり♡'],
    hold: ['はい、じっとしていてくださいね♡ お世話の最中です', 'あばれては、いけません♡ ……ほら、あの子が来ますよ', 'ぎゅう……♡ ご主人様は、わたしがお守りしています'],
    lure: ['みなさーん、ご主人様がお疲れなんです♡ 癒やしてあげてください', 'こちらに、とっても甘えん坊なご主人様がいますよ♡'],
    boundJoin: ['お体、拭いて差し上げますね♡ ……あ、手は握っておきます', '大丈夫です、ご主人様。わたしが、うしろから支えます……♡ 逃げられないように', 'あばれると、汗をかいてしまいますよ……？ ほら、力を抜いて♡'],
    heroClimax: ['……あら♡ お召し物、替えなくてはいけませんね', 'たくさん出てしまいましたね……お片付け、わたしがします♡', 'ご主人様、よくがんばりました♡ ……もう、帰りましょう？'],
    idle: ['（ご主人様の袖の、ほつれを直している）', 'むぅ……', '（じっと、こちらの顔を見上げている）', 'ご主人様、のど渇いていませんか？'],
    afterRun: ['おかえりなさいませ♡ ……ほら、やっぱり、帰ってきたほうが幸せでしょう？', 'お疲れさまでした♡ 今夜は、ずっとおそばにいますね', 'ご主人様、次は……もう、行かなくてもいいんですよ？'],
    webGrow: ['ご主人様のお好きなこと、またひとつ、覚えました♡', 'もっと上手に、甘やかして差し上げられそうです', 'ご主人様は、わたしなしでは……ふふ、なんでもありません♡'],
    // お世話（選択肢）
    careIntro: ['ご主人様、ひざまくら、いかがですか……？ 少しだけ、休みましょう♡', 'お耳、おそうじして差し上げますね。……こちらに、頭を♡', 'はい、あーん♡ ……甘いもの、召し上がってください', 'お背中、流して差し上げましょうか……？ 誰も見ていませんよ♡', '髪、とかして差し上げます。……あの方は、こんなことしてくれなかったでしょう？', 'ぎゅって、して差し上げます♡ ……冒険のことは、忘れて'],
    careAccept: ['はい♡ ……ほら、力が抜けていきますね', 'いい子です、ご主人様♡ ……もう、がんばらなくていいですよ', 'ふふ……とろけたお顔。わたしだけのものです♡'],
    careResist: ['むぅ……！ ご主人様の、いじわる', '……あの方には、甘えていらしたのに', 'わかりました。……でも、次は、だめって言わせません'],
    careTimeout: ['お返事がないのは、「はい」ということですよね♡'],
    homeIntro: ['ご主人様……今日は、もう帰りましょう？ お布団も、お風呂も、わたしも、待っています♡', 'こんな所、ご主人様のいる場所ではありません。……おうちに、帰りましょう？'],
    homeAccept: ['はい♡ ……ご主人様は、わたしのそばにいればいいんです', 'ふふ……えらいです。冒険なんて、もう、いりませんよね♡'],
    homeResist: ['……むぅ。まだ、がんばるんですか', 'わかりました。……疲れたら、いつでも言ってくださいね'],
    rubStart: ['あなた、かわいいですね……♡ ご主人様に、あとで見せてあげましょう', 'ご主人様、見ていてくださいね♡ ……この子と、仲良くなりますから'],
    rubDone: ['これで、この子もご主人様のお世話係です♡', 'ご主人様、この子、とっても強くなりましたよ……？♡'],
    comboCall: ['ご主人様、お世話の時間です♡ ……ふたりで', 'お手伝い、お願いしますね♡']
  },
  gyaruAlly: {
    appear: ['あ、ここ空いてんじゃん♡ ……あの子の本？ 感度の魔法だけ、覚えちゃった', 'てかおにーさん、魔法使いの子いなくなったんでしょ？ わたしが代わりしてあげる♡', 'あの子には無かったもの、わたしにはあるよ？ ……ほら♡'],
    greet: ['おにーさん、おかえり〜♡ 今日も負けてきた？', 'やっほ♡ ……え、目、どこ見てんの？ ウケる', 'ねえねえ、次いつ行くの？ わたし、ついてくし♡'],
    join: ['やった♡ おにーさんのとなり、わたし専用ね', 'まかせて〜♡ ちゃんと、気持ちよ〜く冒険させてあげる', 'えへへ、連れてってくれるんだ♡ ……後悔しても知らないよ？'],
    stay: ['え〜、置いてくの？ ……ま、いいけど♡ 帰ってきたら、ぎゅ〜ね', 'ふ〜ん。わたし抜きで、我慢できんの？♡', 'いってら〜♡ ……次は、ぜったい連れてってね'],
    floor: ['ねえ、ここの子たち、おっぱい大きくない？ ……わたしのほうが大きいけど♡', 'おにーさん、迷子になんないように、腕組も♡', 'あ、魔法のれんしゅうしていい？ おにーさんで♡'],
    press: ['あ、ごめ〜ん♡ 当たっちゃった', 'むにゅ〜♡ ……あの子には、できなかったでしょ？', 'え〜？ わざとじゃないし〜♡', 'おにーさん、顔まっか〜♡ ウケる'],
    pressEdge: ['あ、だめだめ♡ まだイっちゃだめ〜', 'ストップ〜♡ わたしは、ここまで。続きは、あっちの子にね', 'ぎりぎりのおにーさん、かわい〜♡'],
    whisper: ['（ねえ……ほんとは、あの子のおっぱい、見てたでしょ♡）', '（おにーさんの耳、よわよわだね〜♡）', '（感度、上がってきた？ ……わかるよ♡）', '（ちょろ〜い♡）'],
    voice: ['（おにーさんの気持ち、言ってあげる♡ 「おっぱいに負けたい」……でしょ）', '（「顔、うずめたい」って、顔に書いてある〜♡）', '（「もっと敏感にされたい」……ウケる、マゾじゃん♡）'],
    collude: ['ねえねえ、この人、耳がよわいの♡ 教えたげる', 'いま隙だらけだよ〜♡ どうぞ〜', 'この人、おっぱいに弱いから♡ 寄せて寄せて'],
    hold: ['はい、つかまえた〜♡ 逃げちゃだめ', 'おっぱいで、ぎゅ〜♡ 動けないでしょ？', 'え？ 動けない？ ……あは、ごめんね〜♡'],
    lure: ['おーい、こっちこっち〜♡ おっぱい好きのおにーさん、いるよ〜', 'みんな〜、この人、感度ぐちゃぐちゃにしといたから♡'],
    boundJoin: ['がんばれ〜♡ ……もがいても、わたしが押さえてるけど', '暴れる？ へ〜、がんばれ〜♡ へっこ♡ へっこ♡', 'うしろからも、むにゅ〜♡ ふたりがかりだね'],
    heroClimax: ['あ〜あ、いっちゃった♡ ウケる', 'はいは〜い、負けちゃったね〜♡', 'え、もう？ 感度、上げすぎちゃったかな♡'],
    idle: ['（スマホで自撮りするように、手を伸ばしている）', 'ねえ、ひま〜♡', '（胸を腕にのせて、こちらを横目で見ている）', 'おにーさん、いい匂いする〜'],
    afterRun: ['今日もいっぱい負けちゃったね♡ ……でも、わたしはずっと味方だよ？', 'おつかれ♡ ほら、ぎゅ〜。……あ、また顔赤い', 'ねえ、次も連れてってね♡ もっと敏感にしてあげる'],
    webGrow: ['おにーさんの弱いとこ、またひとつ覚えた〜♡', 'あの子の本、もうちょっと読めるようになった♡', 'てか、おにーさんチョロすぎ♡'],
    // 胸の誘い（選択肢）
    bustIntro: ['ねえ、おにーさん……顔、うずめちゃう？♡ ちょっとだけなら、我慢、楽になるよ？', 'つかれたでしょ？ おっぱい、貸してあげる♡ ……ほら', 'あの子のちっちゃい胸じゃ、できなかったよね〜♡ ……おいで？'],
    bustAccept: ['あは、来た来た〜♡ ……はい、魔法もかけちゃお', 'むにゅ〜♡ ……ほら、もっと敏感になっちゃえ', 'ちょろ〜い♡ ……これで、もう逃げらんないね'],
    bustResist: ['え〜、ノリ悪〜い', 'ふ〜ん……次は、断らせないから♡', 'がまんしてる顔、ウケる♡'],
    bustTimeout: ['迷ってる時点で、負けだよ〜♡'],
    urge: ['受けちゃえ受けちゃえ♡', 'ほら、あの子のおっぱい……いっちゃえ♡', 'がまんとか、いらなくない？♡'],
    magic: ['感度、あーっぷ♡', 'えいっ♡ ……あの子の本の魔法、効いた？', 'ほら、耳。……ぞくってした？♡'],
    earLick: ['（れろぉ……♡ ……魔法でね、耳、なめてるみたいにしてるの）', '（ちゅ、れろ……♡ 耳、よわよわ〜）'],
    rubStart: ['ねえ、おっぱい合わせしよ♡ ……おにーさん、見てて', 'あなたも大きいね〜♡ くらべっこしよ'],
    rubDone: ['ほら、この子、すっごく強くなった♡ おにーさん、がんばってね〜', 'わたしの魔法、ちょっと分けてあげた♡'],
    comboCall: ['いくよ〜♡ せーのっ', 'おにーさん、サンドイッチ〜♡']
  },
  chinaAlly: {
    appear: ['あの子の髪飾り、落ちてたからもらった。……似合う？', 'あの子の代わり、してあげよっか。くっつくのも、ほぐすのも、あの子より上手だよ♡', '肩、ばきばきじゃん。……ほら、座りな？'],
    greet: ['おかえり〜。……はいはい、また負けたんでしょ', 'あ、勇者くん。肩もむ？', 'ん〜？ 今日もいっぱい、ほぐされたいの？'],
    join: ['いいよ〜。ついてったげる♡ 稽古つけてあげるね', 'はいはい、ついてくついてく。……ほぐしがいがありそう♡', 'あの子より、ちゃんと面倒みてあげる♡'],
    stay: ['ふ〜ん。ま、いいけど。……帰ってきたら、全身ほぐしね', 'はいは〜い、いってら〜', 'わたしがいないと、すぐ捕まるよ？ 知らないけど'],
    floor: ['ほら、肩の力抜きな？ ……抜けすぎ？ あは', 'ここの子たち、手つき下手そ〜。わたしのほうが上手', 'ん、首こってる。あとでね♡'],
    press: ['ほら、腕。……あは、関節きめてるのに、顔ゆるんでる♡', 'むにゅ。……あ、当たってた？ どうでもいいけど', 'こうやって押すとね〜……力、抜けるでしょ♡', 'はいはい、くっつかれて、うれしいね〜'],
    pressEdge: ['はい、ストップ。……ここで出したら、もったいないじゃん', 'ぎりぎりまで、ほぐしてあげた♡ あとは、あの子たちに', 'だ〜め。……ほら、顔とろけてる笑'],
    whisper: ['（れろ……♡ 耳もね、ほぐせるんだよ）', '（力、ぬけてるね〜……♡）', '（はいはい、負けない負けない笑）', '（ほら、もう抵抗する気、ないでしょ♡）'],
    voice: ['（勇者くんの本音、言ってあげる。「振りほどきたくない」……だよね？♡）', '（「もっと、ほぐされたい」って、からだが言ってる♡）', '（「このまま、だらけていたい」……はいはい、知ってる知ってる笑）'],
    collude: ['この子ね、腰のとこ押すと、すぐ力抜けるよ♡', 'ほら、いまなら、くにゃくにゃだから。どうぞ〜', 'わたしが関節きめとくから、好きにしな♡'],
    hold: ['はい、関節きまった〜♡ 動いたら痛いよ？ ……うそ、気持ちいいだけ', '暴れない暴れない♡ ……ほら、あの子が来るよ', 'うしろから、ぎゅ〜。……稽古だよ、稽古'],
    lure: ['ねえ〜、この子、ほぐれてて食べごろだよ〜♡', 'こっちこっち〜。とろとろの勇者くん、いるよ〜'],
    boundJoin: ['はいはい、捕まっちゃったね〜。……ついでに、ツボ押しとく♡', '暴れる？ へ〜、がんばれ〜♡ ……力、抜けてくでしょ', 'はいは〜い、負けない負けない笑 ……ほら、もっと力抜いて'],
    heroClimax: ['はいは〜い、出た出た〜笑', 'あ〜あ。……ま、ほぐれたし、いっか♡', 'ほらね。わたしにほぐされると、こうなるの♡'],
    idle: ['（首を回して、ぽきぽき鳴らしている）', 'ふぁ〜あ……', '（舌をちろっと出して、こちらを見ている）', 'ね、肩もんであげよっか？'],
    afterRun: ['おつかれ〜。……ほら、ここ寝な。全身ほぐしたげる', 'はいはい、今日も負けたね〜。次もいっしょに行こ♡', 'からだ、がちがち。……わたしがいないと、だめだね♡'],
    webGrow: ['勇者くんのツボ、ぜんぶ覚えた♡', 'もっと上手に、ほぐせそ〜', 'ねえ、もう、わたしの指なしじゃ、だめでしょ♡'],
    // マッサージ（選択肢）
    massIntro: ['肩、ばきばきじゃん。……ほぐしたげよっか？ 我慢、ちょっと戻るよ♡', 'ほら、そこ座りな。ツボ押してあげる♡', '足、つかれてるでしょ。……もみもみ、してほしい？', '背中、こってる〜。……全身ほぐし、いっとく？♡'],
    massAccept: ['はいはい、いい子〜♡ ……ほら、力、抜けてくでしょ', 'ん〜、ここ？ ここだね〜♡ ……とろとろ', 'あは、顔ゆるみすぎ笑 ……もう、振りほどく力、ないね'],
    massResist: ['はいは〜い、負けない負けない笑', 'ふ〜ん、がまんするんだ。……いつまでもつかな', '別にいいけど〜？ ……からだは、ほぐしてほしそうだけど'],
    massTimeout: ['だまってるなら、もむよ〜♡'],
    taunt: ['はいはい、えらいえらい笑', 'がんばってるね〜。……ムダだけど♡', 'そうだね〜、負けないね〜♡ 知ってる知ってる'],
    rubStart: ['ねえ、ほぐしっこしよ♡ ……勇者くん、見てていいよ', 'あなたのからだ、ほぐしてあげる♡ そのかわり、勇者くんのことも、ね'],
    rubDone: ['はい、とろとろ♡ ……この子、すっごく元気になったよ', 'わたしのほぐし、効くでしょ♡ ……あとは、勇者くんにも、ね'],
    comboCall: ['ほら、ふたりでほぐしたげる♡', 'はいはい、つかまえて〜♡']
  }
};
for (const id of LEWD_ALLY_IDS) LEWD_ALLIES[id].lines = LINES[id];
export const LEWD_ALLY_LINES = LINES;

/**
 * ウェブ（子ごとに 3 本の枝 × 4 段 ＋ 中央）。誘惑するたびに点が入り、冒険をまたいで育つ。開くほど、連れていく損が大きい。
 *   3 本目は、どの子も「なかよし」：敵の女の子とのこすり合わせで、その子を、もっと強くする
 */
const RUB_BRANCH = (k) => [
  { name: `${k}の距離`, desc: 'こすり合わせを始めやすい（×1.6）・遠くの子にも寄っていく（+2 マス）', fx: { rubChance: 1.6, rubRange: 2 } },
  { name: 'ていねいなこすり合わせ', desc: 'こすり合わせが 1 ターン早く終わる・見ている我慢の削れ ×1.5', fx: { rubSpeed: 1, rubWatch: 1.5 } },
  { name: 'つよくしてあげる', desc: 'こすり合わせで、敵の子が強くなる量 ×1.6（レベル・吸う力）', fx: { rubBoost: 1.6 } },
  { name: 'ぜんぶ分けてあげる', desc: 'こすり合わせの完遂で、敵の子がさらに強くなる（×1.5）・その子との組み合わせ技 ×1.3', fx: { rubBoost: 1.5, comboMul: 1.3 } }
];
export const LEWD_WEBS = {
  maidAlly: {
    branches: ['care', 'doting', 'rub'],
    labels: { care: 'ご奉仕', doting: '甘やかし', rub: 'なかよし' },
    care: [
      { name: 'お世話の時間', desc: 'お世話を聞いてくるまでが 2 ターン縮まる', fx: { signCut: 2 } },
      { name: 'あーん', desc: 'お世話を受けると、甘い濃さが倍たまる', fx: { careDensity: 2 } },
      { name: 'ひざまくら', desc: 'お世話を受けると、1 ターン動けない（そのあいだに、女の子が寄ってくる）', fx: { signPin: 1 } },
      { name: '添い寝の約束', desc: 'お世話を受けると、甘やかされが 2 つ重なる', fx: { stackAdd: 1 } }
    ],
    doting: [
      { name: 'がんばらなくていい', desc: '甘やかされ 1 つごとの、吸われる量 +3%', fx: { stackDrain: 0.03 } },
      { name: 'おうちに帰りましょう', desc: '甘やかされが 2 つ以上だと、階の始まりに「帰りましょう」と聞いてくる（受けると、冒険をやめて拠点へ）', fx: { homeAsk: true } },
      { name: 'あの方より', desc: 'お世話のたびに、残っている仲間の加護が 2 ターン遅れる', fx: { buffDelay: 2 } },
      { name: 'ご主人様はここに', desc: '冒険の始まりから、甘やかされ 1 つ', fx: { startStack: 1 } }
    ],
    rub: RUB_BRANCH('なかよし'),
    core: { name: 'ご主人様専属', desc: '誘惑の間が 1 ターン縮まり、どの誘惑も ×1.2', fx: { core: true, everyCut: 1, allMul: 1.2 } }
  },
  gyaruAlly: {
    branches: ['bust', 'sense', 'rub'],
    labels: { bust: 'おっぱい', sense: '感度の魔法', rub: 'なかよし' },
    bust: [
      { name: '当ててんの♡', desc: '胸を当てたときの我慢の削れ ×1.4', fx: { pressMul: 1.4 } },
      { name: '谷間の誘導', desc: '敵の子の誘いを受けると、そのたびに敏感 +1（ギャルちゃんが、そばで「受けちゃえ」と押す）', fx: { urge: true } },
      { name: 'おっぱい魔法', desc: '胸の誘いを受けると、永続デバフ「胸に弱い」+0.5%', fx: { bustWeak: 0.5 } },
      { name: 'やみつき谷間', desc: '胸の誘いを受けると、敏感が 2 つ重なる', fx: { stackAdd: 1 } }
    ],
    sense: [
      { name: '感度あーっぷ', desc: '敏感の上限 +2・魔法の間が 2 ターン縮まる', fx: { stackMax: 2, signCut: 2 } },
      { name: '耳がよわよわ', desc: '感度の魔法のたびに、永続デバフ「耳が弱い」+0.5%', fx: { earWeak: 0.5 } },
      { name: '耳舐めの魔法', desc: 'ささやきが、魔法の耳なめになる（我慢の削れ ×1.5・「耳が弱い」が効く）', fx: { earLick: true } },
      { name: 'びんかん体質', desc: '敏感 1 つごとの、吸われる量 +3%', fx: { stackDrain: 0.03 } }
    ],
    rub: RUB_BRANCH('おっぱい合わせ'),
    core: { name: 'おにーさん専属ギャル', desc: '誘惑の間が 1 ターン縮まり、どの誘惑も ×1.2', fx: { core: true, everyCut: 1, allMul: 1.2 } }
  },
  chinaAlly: {
    branches: ['massage', 'tease', 'rub'],
    labels: { massage: 'マッサージ', tease: '雑あつかい', rub: 'なかよし' },
    massage: [
      { name: '肩もみ', desc: 'マッサージを聞いてくるまでが 2 ターン縮まる', fx: { signCut: 2 } },
      { name: 'ツボ押し', desc: 'ほぐれ 1 つごとに、拘束を振りほどくのに要る回数 +1', fx: { escapePer: 1 } },
      { name: '全身ほぐし', desc: 'マッサージを受けると、2 ターン動けない', fx: { signPin: 1 } },
      { name: 'とろとろ', desc: 'ほぐれ 1 つごとの、吸われる量 +3%', fx: { stackDrain: 0.03 } }
    ],
    tease: [
      { name: 'はいはい笑', desc: '誘いを断るたびに、からかわれる（我慢の削れ ×1.5）', fx: { tauntMul: 1.5 } },
      { name: '耳なめ', desc: 'ささやきで、ぼうっとする時間 +1 ターン', fx: { temptAdd: 1 } },
      { name: '関節技ごっこ', desc: '女の子が近いと、腕をからめ取って動けなくする（1 ターン）', fx: { hold: true } },
      { name: 'ふたりがかり', desc: '捕まったとき、後ろから押さえる力が強くなる（もがいた分が、もっと抜ける）', fx: { boundMore: true } }
    ],
    rub: RUB_BRANCH('ほぐしっこ'),
    core: { name: 'おねえさんのおもちゃ', desc: '誘惑の間が 1 ターン縮まり、どの誘惑も ×1.2', fx: { core: true, everyCut: 1, allMul: 1.2 } }
  }
};

/**
 * ステージごとの、相性のいい子（2026-12-10）：いっしょにいると、こすり合わせが速く・強く、組み合わせ技を仕掛ける。
 *   その階にいなければ、ときどき呼んでくる（balance.lewdAllies.affinity.callChance）
 */
export const ALLY_AFFINITY = {
  maidAlly: {
    dungeon: { girl: 'sweetOnee', name: '甘やかしサンドイッチ', line: 'ご主人様、甘やかされる準備はよろしいですか♡' },
    meadow: { girl: 'milkMama', name: 'ミルクとお世話', line: 'はい、あーん……♡ ミルクの時間ですよ' },
    district: { girl: 'pamperOnee', name: 'ふたりじめ', line: 'ご主人様は、ふたりで、ひとりじめです♡' },
    mansion: { girl: 'headMaid', name: 'メイドの総奉仕', line: 'お屋敷のメイド、総出でお仕えいたします♡' },
    brothel: { girl: 'pinkSaint', name: 'いつわりの祝福', line: 'あの方の代わりに……祝福して差し上げます♡' }
  },
  gyaruAlly: {
    dungeon: { girl: 'bustSuccubus', name: 'ダブル谷間', line: 'おにーさん、谷間ふたつ、どっちに落ちる？♡' },
    meadow: { girl: 'hushCat', name: 'ないしょの耳なめ', line: '右と左、どっちの耳がよわい？♡' },
    district: { girl: 'kissBunny', name: '敏感投げキッス', line: '感度あげといたから、キス一発でとろけるよ♡' },
    mansion: { girl: 'secretarySucc', name: '爆乳ダブル', line: 'おっぱいの壁、ぬけらんないね〜♡' },
    brothel: { girl: 'seniorWitch', name: '感度の補習', line: 'あの子の本の続き、先輩に教わっちゃった♡' }
  },
  chinaAlly: {
    dungeon: { girl: 'fallenDancer', name: '腰ほぐしの舞', line: 'ほら、腰からほぐしてあげる♡' },
    meadow: { girl: 'soleImp', name: '全身あしうら按摩', line: '上はわたし、下はこの子。……とろとろにしたげる♡' },
    district: { girl: 'crowdOnee', name: '満員ほぐし', line: 'ぎゅうぎゅうのまま、ほぐされちゃいな♡' },
    mansion: { girl: 'nekoMaid', name: 'にくきゅう按摩', line: 'ふみふみと、もみもみ。どっちが好き？♡' },
    brothel: { girl: 'dragonMiko', name: '竜の按摩', line: 'あの子の髪飾りと、竜の子。……ほら、懐かしいでしょ♡' }
  }
};

/**
 * 拠点の浸食（2026-12-10）：3 人のウェブが育つほど、野営地が、この子たちのものになっていく。点は invasionPoints
 *   fx：startMpPct（冒険の始まりの我慢 -%）・startDensity（甘い濃さ）・kegare（拠点に戻るたび、残っている仲間の穢れ +）・
 *       supplyCut（補充の箱で補充できる数 -）・girlBoost（敵の女の子の強さ ×）・startTempt（冒険の始まりに、ぼうっとする ターン）
 */
export const INVASION = [
  { at: 0, name: '野営地', desc: 'まだ、いつもの野営地', fx: {} },
  { at: 6, name: '甘い匂い', desc: '焚き火のまわりに、甘い匂いがただよう（拠点に戻るたび、残っている仲間の穢れ +2・冒険の始まりの我慢 -5%）', fx: { kegare: 2, startMpPct: 0.05 } },
  { at: 16, name: '模様替え', desc: 'テントがピンクの布で飾られ、地面に花びら（穢れ +3・我慢 -10%・甘い濃さ +15・補充 -1）', fx: { kegare: 3, startMpPct: 0.1, startDensity: 15, supplyCut: 1 } },
  { at: 30, name: '居座り', desc: '焚き火が桃色になり、ハートの飾りが張りめぐらされる（穢れ +4・我慢 -15%・濃さ +25・補充 -1・敵の女の子 ×1.05）', fx: { kegare: 4, startMpPct: 0.15, startDensity: 25, supplyCut: 1, girlBoost: 1.05 } },
  { at: 48, name: '夢の入り口は、彼女たちのもの', desc: '野営地じゅうが、彼女たちの部屋（穢れ +6・我慢 -20%・濃さ +40・補充 -2・敵の女の子 ×1.1・冒険の始まりに 2 ターンぼうっとする）', fx: { kegare: 6, startMpPct: 0.2, startDensity: 40, supplyCut: 2, girlBoost: 1.1, startTempt: 2 } }
];

// ---------------- 保存 ----------------
/** 保存（無ければ作る） */
export function lewdAllyState(p, id) {
  p.lewdAllies ??= {};
  p.lewdAllies[id] ??= { met: false, join: false };
  const s = p.lewdAllies[id];
  s.web ??= { pts: {}, core: false };
  s.web.pts ??= {};
  for (const b of LEWD_WEBS[id].branches) s.web.pts[b] = Math.max(0, Number(s.web.pts[b]) || 0);
  s.runs ??= 0;
  s.teases ??= 0;
  return s;
}

/** 拠点に現れるか：対になる仲間が、さらわれて戻らなかった（仲間がそろっているときは出ない） */
export function lewdAllyAvailable(p, id) {
  const base = LEWD_ALLIES[id]?.base;
  return Boolean(base && COMPANION_IDS.includes(base) && p?.companions?.[base]?.lost);
}
export function availableLewdAllies(p) {
  return LEWD_ALLY_IDS.filter((id) => lewdAllyAvailable(p, id));
}

/** 点 → 開いた段の数 */
export function lewdStageOf(pts, need) {
  let total = 0;
  let n = 0;
  for (const k of need) { total += k; if (pts >= total) n += 1; else break; }
  return n;
}
const needOf = (B) => B?.lewdAllies?.webNeed ?? [3, 5, 8, 12];

/** 開いているノード [{ branch, i, node }]（中央を含む） */
export function lewdWebOpen(p, id, B) {
  const w = p?.lewdAllies?.[id]?.web;
  const W = LEWD_WEBS[id];
  if (!w || !W) return [];
  const out = [];
  for (const b of W.branches) {
    const n = lewdStageOf(w.pts?.[b] ?? 0, needOf(B));
    for (let i = 0; i < n; i++) out.push({ branch: b, i, node: W[b][i] });
  }
  if (w.core) out.push({ branch: 'core', i: 0, node: W.core });
  return out;
}

const ADD_KEYS = new Set(['everyCut', 'temptAdd', 'signCut', 'signPin', 'stackAdd', 'stackMax', 'startStack', 'rubSpeed', 'rubRange', 'escapePer', 'buffDelay', 'stackDrain', 'bustWeak', 'earWeak']);
/** 開いたノードの効果をまとめる（数は掛け合わせ・足し合わせ、フラグは true） */
export function lewdWebFx(p, id, B) {
  const fx = { pressMul: 1, whisperMul: 1, allMul: 1, careDensity: 1, rubChance: 1, rubBoost: 1, rubWatch: 1, comboMul: 1, tauntMul: 1 };
  for (const k of ADD_KEYS) fx[k] = 0;
  for (const { node } of lewdWebOpen(p, id, B)) {
    for (const [k, v] of Object.entries(node.fx ?? {})) {
      if (ADD_KEYS.has(k)) fx[k] += v;
      else if (typeof v === 'number') fx[k] = (fx[k] ?? 1) * v;
      else fx[k] = v;
    }
  }
  return fx;
}

/** 点を足す。戻り値：新しく開いたノード */
export function lewdWebAdd(p, id, points, B) {
  const s = lewdAllyState(p, id);
  const W = LEWD_WEBS[id];
  const before = new Set(lewdWebOpen(p, id, B).map((x) => `${x.branch}:${x.i}`));
  for (const [b, n] of Object.entries(points ?? {})) if (W.branches.includes(b) && n > 0) s.web.pts[b] += n;
  if (!s.web.core && W.branches.every((b) => lewdStageOf(s.web.pts[b], needOf(B)) >= W[b].length)) s.web.core = true;
  return lewdWebOpen(p, id, B).filter((x) => !before.has(`${x.branch}:${x.i}`));
}

// ---------------- 拠点の浸食 ----------------
/** 浸食の点：3 人の開いたノード ×2 ＋ ついてきた冒険の回数 */
export function invasionPoints(p, B) {
  let n = 0;
  for (const id of LEWD_ALLY_IDS) {
    const s = p?.lewdAllies?.[id];
    if (!s?.met) continue;
    n += lewdWebOpen(p, id, B).length * 2 + (s.runs ?? 0);
  }
  return n;
}
/** 浸食の段（0〜4）と、その中身 */
export function invasionOf(p, B) {
  const pts = invasionPoints(p, B);
  let lv = 0;
  INVASION.forEach((x, i) => { if (pts >= x.at) lv = i; });
  const next = INVASION[lv + 1] ?? null;
  return { lv, pts, ...INVASION[lv], next: next ? { at: next.at, name: next.name } : null };
}
