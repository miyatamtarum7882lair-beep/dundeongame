// File: src/data/lagoonGirls.js
// 花ひらく水の都の 15 人（2026-12-30。docs/new-girls-3/design.md・water-city.md 5 章）の、技の表。
//   書き方は東洋の町（data/eastGirls.js）と同じ。stage5Girls.js が、この表もいっしょに読んで、技の定義・数値・演出・台詞・ウェブを作る。
//   見た目と花は data/lagoonGirlDesigns.js。しくみは battle/girls/lagoon/（岸の子 shore.js・橋の子 bridge.js）と battle/combatLagoon.js（床に残る物）
//
//   この 15 人の決まり（利用者：テンポを落とさない）
//     ・看板の攻めは、1 ターン前に床が光って、次のターンに終わる。長い演出も、待つ・数える・選ぶ場面も足さない
//     ・答えは、前へ進む・横へ 1 歩・叩く のどれか。じっとしているのが正解になる技は作らない。足が止まるのは、長くて 1 ターン
//     ・動かされるのは 3 マスまで
//     ・女の子らしさは、していること（お菓子を配る・リボンを結ぶ・おめかしをする）と、手つき・小物で見せる
//   15 人は、はじめから魔性（蜜室を開ける。battle/girls/lagoon/common.js）。数値はすべて仮
//
// 表の書き方：[技の ID, 名前, 部位, 型, 台詞（使うとき）, 中身の一文]（stage5Girls.js の頭を見る）

export const LAGOON_TABLE = {
  // #1 菓子舟のバニー【橋・苺の花】：お菓子のワゴンを押してくる（こぼす）
  sweetsBunny: {
    color: '#ff8fa8', sig: 'ひと口、どうぞ',
    skills: [
      ['swbTap', 'トレイでとん', 'hip', 'atk', ['はい、ご注文の品です♡', 'おっと、とん♡', 'こちら、焼きたてです', 'お席、あいてますよ？']],
      ['swbHold', '売り子のぎゅー', 'hip', 'bind', 'つかまえた♡ ……試食、まだ終わってませんよ？'],
      ['swbTaste', 'あーん', 'mouth', 'single', 'はい、あ〜ん♡ ……ね、甘いでしょう？', '小さなフォークが、口もとへ運ばれる。甘さが、胸の奥まで広がっていく……'],
      ['swbCream', 'クリームのお裾分け', 'mouth', 'single', 'あ、ついちゃいました。……動かないでくださいね', '頬についたクリームを、指先がそっとぬぐっていく……'],
      ['swbShow', 'ショーケースの笑顔', 'hip', 'pose', 'どれにします？ ……ふふ、さっきから、わたしばっかり見てません？'],
      ['swbBig', '特製パフェの大盛り', 'mouth', 'big', '特製の大盛りです♡ ……のこしちゃ、だめですからね？'],
      ['swbAsk', '試食、いかがですか？', 'mouth', 'ask', ['試食、いかがですか？ ……ひと口だけ。ほんとに、ひと口だけです♡', 'お味見、まだですよね？ ……ひとつ、こちらで食べていきませんか♡']],
      ['swbSig', 'ひと口、どうぞ', 'hip', 'sig', ['ワゴン、通りま〜す♡', 'よけないと、全身お菓子になっちゃいますよ？']],
      ['swbAlt', '砂糖のひとふり', 'hand', 'alt', 'ぱらぱら……♡ 仕上げです', '粉砂糖が、雪のように降りかかる……'],
      ['swbUlt', '閉店まで食べ放題', 'mouth', 'ult', '今夜は、食べ放題です♡ ……お代は、あとでまとめていただきますね'],
      ['swbCenter', '菓子舟のバニー・終わらないおやつ', 'mouth', 'center', 'おかわり、まだまだありますよ。……ずーっと、あーんしてあげます♡']
    ]
  },
  // #2 橋下の猫メイド【橋・すずらん】：台や橋の下をくぐって、足もとから出てくる（背後取り）
  shoeCat: {
    color: '#e8f0ff', sig: 'はいてみる？',
    skills: [
      ['shcTap', 'かかとでこつん', 'foot', 'atk', ['……こつん', '……足もと、見てなかったでしょ', '……にゃ', '……そこ、危ないよ']],
      ['shcHold', '足首のつかまえっこ', 'foot', 'bind', '……つかまえた。はい、反対の足も出して'],
      ['shcLace', 'ひも結び', 'foot', 'single', '……動かないで。ひも、結んであげてるとこ', '足もとにしゃがんだ彼女が、ていねいに靴ひもを結んでいく……'],
      ['shcWhisper', '橋の下からのないしょ話', 'mouth', 'single', '……ねえ。上じゃなくて、こっち', '足もとの暗がりから、小さな声が、耳の奥まで届く……'],
      ['shcToe', 'つま先ならべ', 'foot', 'pose', '……どっちの靴が似合うと思う？ 足、よく見て'],
      ['shcBig', 'ぴったりの一足', 'foot', 'big', '……ぴったり。もう、ほかの靴、はけないね♡'],
      ['shcAsk', 'こっち、来てみる？', 'foot', 'ask', ['……橋の下、涼しいよ。こっち、来てみる？', '……足、冷えてない？ ……橋の下、来たら、あっためてあげる']],
      ['shcSig', 'はいてみる？', 'foot', 'sig', ['……足もと、もらうね', '……片足、上げてみて', '……しー。……下だよ']],
      ['shcAlt', 'つま先の水はね', 'foot', 'alt', '……えい', 'つま先が水をはねて、しずくが胸もとまで飛んでくる……'],
      ['shcUlt', '足もとの独り占め', 'foot', 'ult', '……だれにも、教えない。ここは、わたしたちだけの場所'],
      ['shcCenter', '橋下の猫メイド・脱げない靴', 'foot', 'center', '……その靴、もう脱げないの。歩くたびに、わたしのこと思い出すよ♡']
    ]
  },
  // #3 天蓋舟のお姉さん【岸・睡蓮】：カーテンの中から、引き入れる（待ち伏せ）
  beddingOnee: {
    color: '#c9b6ff', sig: '寝ごこち、たしかめて？',
    skills: [
      ['bdoPat', '枕でぽふ', 'bust', 'atk', ['ぽふ……♡', 'ん、おはよう', 'あら、起こされちゃった', 'ふわぁ……えい']],
      ['bdoHug', '毛布の抱っこ', 'bust', 'bind', '毛布、かけるわね。……このまま、いっしょに寝ちゃいましょ？'],
      ['bdoLull', '子守歌', 'mouth', 'single', 'ねんねん……♡ ほら、まぶた、重くなってきた', '低くやわらかい歌声が、肩の力をほどいていく……'],
      ['bdoTuck', 'お布団をかける', 'bust', 'single', '風邪、ひいちゃうわ。……ね？', '日なたの匂いの布団が、ふわりと肩にかけられる……'],
      ['bdoYawn', 'のびをする', 'bust', 'pose', 'ん〜……♡ よく寝た。……となり、まだ温かいわよ'],
      ['bdoBig', '二度寝のお誘い', 'bust', 'big', '今日は、もう起きなくていいの。……ね、ぜんぶ預けちゃいなさい♡'],
      ['bdoAsk', 'ひざ、貸してあげましょうか', 'bust', 'ask', ['お疲れでしょう？ ……ひざ、貸してあげましょうか', 'ふわぁ……。となり、あいてるわよ。……少しだけ、休んでいく？']],
      ['bdoSig', '寝ごこち、たしかめて？', 'bust', 'sig', ['カーテン、開けるわね……♡', 'ふわぁ……いらっしゃい、こっち']],
      ['bdoAlt', '枕投げ', 'hand', 'alt', 'えいっ♡ ……ふふ、当たった', 'ふかふかの枕が飛んできて、顔が甘い匂いに埋まる……'],
      ['bdoUlt', '朝寝坊の決まり', 'mouth', 'ult', '朝は、来ないことにしましたから。……ゆっくり、ね？'],
      ['bdoCenter', '天蓋舟のお姉さん・さめない夢', 'bust', 'center', '起きなくて、いいのよ。……夢の中でも、抱っこしていてあげる♡']
    ]
  },
  // #4 おしろいの小悪魔【橋・おしろい花】：粉をはたいて、扇に広げる（こぼす）
  powderImp: {
    color: '#ff9fd8', sig: 'ぽんぽん',
    skills: [
      ['pwiPuff', 'パフでぽん', 'hip', 'atk', ['ぽんっ♡', 'はい、じっとして？', 'もうちょい、ぽん♡', 'かわいくなーれ♡']],
      ['pwiHold', 'お化粧中の通せんぼ', 'hip', 'bind', 'だーめ、まだ途中♡ ……動いたら、はみ出しちゃうでしょ？'],
      ['pwiBlush', '紅をひとさし', 'hand', 'single', 'ちょっとだけ、紅をさすね♡', '小指の先が、頬をすうっとなでていく……'],
      ['pwiMirror', '手鏡を見せる', 'hip', 'single', 'ほら、見て見て♡ ……とろけた顔してる', '手鏡の中の自分と、目が合う。頬が、すっかり桃色になっている……'],
      ['pwiTwirl', 'くるりとお披露目', 'hip', 'pose', 'どう？ 今日のわたし、完ぺきでしょ♡ ……ほら、もっと見て'],
      ['pwiBig', '仕上げのひとはたき', 'hip', 'big', 'はい、かわいくなった♡ ……そんな顔、だれに見せるの？'],
      ['pwiAsk', 'おめかし、してあげよっか', 'hip', 'ask', ['おめかし、してあげよっか？ ……目、つむって♡', 'その顔、もったいな〜い♡ ……ひと塗りだけ、させて？']],
      ['pwiSig', 'ぽんぽん', 'hip', 'sig', ['目、つむってたほうがいいよ〜？♡', 'パフ、たっぷりつけちゃった♡']],
      ['pwiAlt', '香り粉のひと吹き', 'mouth', 'alt', 'ふーっ♡', '手のひらの粉が、ひと吹きで、甘い霧になる……'],
      ['pwiUlt', '満開の粉雪', 'hip', 'ult', 'みーんな、わたし色に染めちゃうね♡'],
      ['pwiCenter', 'おしろいの小悪魔・落ちないお化粧', 'hip', 'center', 'このお化粧、一生落ちないの♡ ……ずっと、わたしのかわいい子でいてね']
    ]
  },
  // #5 星読みの占い師【岸・桔梗】：進む先を読んで、宝石の光を落とす（間合い・レベル）
  jewelSeer: {
    color: '#8f8cff', sig: '三つの宝石',
    skills: [
      ['jwsTouch', '指輪のひとなで', 'hand', 'atk', ['見えていましたよ', '……こちらでしょう？', '冷たい指でしょう', '運命ですもの']],
      ['jwsHold', '手相を拝見', 'hand', 'bind', '手を、お貸しなさい。……あら、負ける線が、とても長いこと'],
      ['jwsBall', '指輪ごしの目', 'bust', 'single', 'ほら……未来のあなたが、うなずいていますよ', '青い石の中の自分が、こちらを見て、とろけた顔で笑っている……'],
      ['jwsGem', '石えらび', 'hand', 'single', 'あなたに似合う石は……そう、いちばん、溶けやすいの', '指先の宝石が、胸の上で、ゆっくり光る……'],
      ['jwsVeil', 'ベールの下の微笑み', 'bust', 'pose', 'お知りになりたいのでしょう？ ……わたくしの、心の中も'],
      ['jwsBig', '星の巡りあわせ', 'bust', 'big', '今宵、あなたの星は落ちます。……わたくしの、手の中へ'],
      ['jwsAsk', '占ってさしあげましょうか', 'hand', 'ask', ['占ってさしあげましょうか？ ……お代は、ほんの少しのお力で', 'お手を、見せていただけます？ ……今夜のあなたが、書いてありますの']],
      ['jwsSig', '三つの宝石', 'hand', 'sig', ['次の一歩は……そこですね', '石が、あなたの行き先を知っておりますの']],
      ['jwsAlt', '流れ星', 'hand', 'alt', 'ほら、願いごとを……もう、間に合いませんね', '小さな星がひとつ、胸の真ん中に落ちてくる……'],
      ['jwsUlt', '満天の予言', 'bust', 'ult', '夜空のどこを読んでも、答えはひとつ。……あなたは、負けます♡'],
      ['jwsCenter', '星読みの占い師・外れない予言', 'bust', 'center', '予言は、外れたことがありませんの。……あなたは、ずっとわたくしのもの♡']
    ]
  },
  // #6 水鏡の吸血鬼【岸・彼岸花】：ひと噛みの跡から、いつまでも元気をもらう（溜めて収穫）
  rougeVampire: {
    color: '#e0305a', sig: 'ためし塗り',
    skills: [
      ['rgvPeck', '紅のひと押し', 'mouth', 'atk', ['ちゅ♡', 'あら、ついたわ', 'もう一度、いいこと？', '動かないでちょうだい']],
      ['rgvHold', '上着の内がわ', 'mouth', 'bind', '上着の中へ、いらっしゃい。……だれにも、見えなくてよ'],
      ['rgvLip', '紅えらび', 'hand', 'single', 'どの色が似合うかしら。……あなたの頬で、試させて？', '口紅の先が、頬に一本、線を引いていく……'],
      ['rgvNibble', '首すじの甘噛み', 'mouth', 'single', 'ほんの、ひと口。……ね？', '冷たい唇が首すじにふれて、熱が、すうっと抜けていく……'],
      ['rgvPout', '映らない水鏡', 'mouth', 'pose', 'ねえ、はみ出してない？ ……見て。もっと、近くで'],
      ['rgvBig', '赤い晩餐', 'mouth', 'big', '今夜の晩餐は、あなた一人で十分よ。……いただくわ♡'],
      ['rgvAsk', '鏡の代わりになって？', 'mouth', 'ask', ['わたくし、鏡に映らないの。……鏡の代わりに、なってくださる？', '喉が、かわいたの。……ほんのひと口、いただけて？']],
      ['rgvSig', 'ためし塗り', 'mouth', 'sig', ['そのままで、いらして。……いま、行くわ', 'その首すじに、決めたわ♡']],
      ['rgvAlt', '投げた紅', 'hand', 'alt', '受けとって？ ……ふふ、ついた', '小さな紅の入れ物が飛んできて、胸もとに赤い跡がつく……'],
      ['rgvUlt', '夜明けまでの化粧直し', 'mouth', 'ult', '夜明けまで、何度でも塗りなおすわ。……あなたの上で'],
      ['rgvCenter', '水鏡の吸血鬼・消えない紅', 'mouth', 'center', 'その跡は、もう消えなくてよ。……どこにいても、いただけるもの♡']
    ]
  },
  // #7 採寸の猫メイド【橋・鉄線】：巻き尺を引いて、橋の上を駆けぬける（こぼす）
  tapeCat: {
    color: '#7fd0c0', sig: 'はい、採寸♡',
    skills: [
      ['tpcTap', '巻き尺でぴしっ', 'hand', 'atk', ['ぴしっ、にゃ♡', 'はい、背すじにゃ！', 'じっとしてにゃ', 'あと一か所にゃ！']],
      ['tpcHold', '巻き尺のぐるぐる', 'hand', 'bind', 'ぐるぐるぐる〜♡ ……はい、これで逃げられないにゃ'],
      ['tpcChest', '胸まわりの採寸', 'hand', 'single', '胸まわり……わ、どきどきしてるにゃ♡', '巻き尺が胸をひと回りして、鼓動まで測られてしまう……'],
      ['tpcWaist', '腰まわりの採寸', 'hip', 'single', '腰まわり……ふんふん。逃げ腰、っと。書いたにゃ♡', '巻き尺を持った手が、するりと腰に回される……'],
      ['tpcSpin', '仮縫いのくるり', 'hip', 'pose', '見て見て、新作にゃ♡ ……くるっと回ると、かわいいでしょ'],
      ['tpcBig', '全身のお仕立て', 'hand', 'big', '全身、ぜーんぶ測るにゃ♡ ……息、止めてて？'],
      ['tpcAsk', '一着、仕立ててあげるにゃ', 'hand', 'ask', ['きみに一着、仕立ててあげるにゃ♡ ……だから、両手、上げて？', 'その上着、肩が合ってないにゃ。……測りなおすから、こっち来るにゃ♡']],
      ['tpcSig', 'はい、採寸♡', 'hip', 'sig', ['位置について……にゃ♡', '一気に測るにゃ！ ……そこ、動かないでにゃ']],
      ['tpcAlt', '待ち針のちくり', 'hand', 'alt', 'ちくっ。……あ、ごめんにゃ♡', '小さな針の先が、いちばん弱い所を、かすめていく……'],
      ['tpcUlt', '大いそぎの試着会', 'hip', 'ult', '次、次！ ……脱がなくていいから、上から、ぜんぶ着てにゃ♡'],
      ['tpcCenter', '採寸の猫メイド・ぴったりの檻', 'hand', 'center', 'きみの形は、もう覚えたにゃ。……どこへ行っても、ぴったりつかまえてあげる♡']
    ]
  },
  // #8 着せかえの令嬢【岸・矢車菊】：お人形のように、ほかの子をおめかしして送り出す（術師・レベル）
  windupLady: {
    color: '#6fa0ff', sig: 'おめかし',
    skills: [
      ['wdlTap', '靴先のおしおき', 'foot', 'atk', ['お行儀が悪くてよ', 'まあ、しわになりますわ', 'そこへ、お立ちなさい', 'よろしくて？']],
      ['wdlHold', '着せかえの順番', 'foot', 'bind', '次は、あなたの番ですわ。……お人形は、動かないものよ？'],
      ['wdlRibbon', 'リボンの結びなおし', 'hand', 'single', 'あら、曲がっていてよ。……直してさしあげる', '細い指が襟もとに伸びて、リボンをゆっくり結びなおす……'],
      ['wdlTea', 'お茶のひと口', 'mouth', 'single', 'お茶が冷めてしまいますわ。……さ、どうぞ', '小さなカップが口もとに運ばれて、甘い香りに頭がぼうっとする……'],
      ['wdlCurtsy', '優雅なお辞儀', 'foot', 'pose', 'ごきげんよう。……ひざまずいて、ごあいさつなさい？'],
      ['wdlBig', 'お気に入りの一体', 'foot', 'big', '決めましたわ。……あなたを、いちばんのお気に入りにしてあげる♡'],
      ['wdlAsk', 'わたくしのお人形に、おなり', 'foot', 'ask', ['わたくしのお人形に、おなりなさい？ ……毎日、かわいがってさしあげる', 'お着がえ、なさっていきません？ ……あなたの分も、用意してありますの']],
      ['wdlSig', 'おめかし', 'foot', 'sig', ['さ、こちらへ。……おめかしの時間ですわ', '動かないで。……すぐ、きれいになりますわ']],
      ['wdlAlt', '髪をとかす', 'hand', 'alt', 'じっとして。……もつれていますわ', '柄の長いくしが伸びてきて、髪をやさしくとかしていく……'],
      ['wdlUlt', '人形たちの行進', 'foot', 'ult', 'さあ、みんなで行っていらっしゃい。……今日の遊び相手は、あの方よ'],
      ['wdlCenter', '着せかえの令嬢・飾り棚のいちばん上', 'foot', 'center', '飾り棚の、いちばん上へ。……もう、だれにも触らせませんわ♡']
    ]
  },
  // #9 爪塗りのお姉さん【岸・鳳仙花】：手を取って、爪を塗る。乾くまでは、力いっぱい振れない（術師）
  nailArtist: {
    color: '#ff7a6a', sig: '動かないでくださいね',
    skills: [
      ['nlaTap', '指先でつん', 'hand', 'atk', ['はい、つん♡', '爪、伸びてますよ？', 'あ、ささくれ', 'お手入れ、しましょ？']],
      ['nlaHold', '両手のおあずかり', 'hand', 'bind', '両手とも、おあずかりしますね。……乾くまで、わたしのです♡'],
      ['nlaBuff', '爪みがき', 'hand', 'single', 'つやつやになりますよ〜♡', '指を一本ずつ、ていねいに磨かれて、力が抜けていく……'],
      ['nlaCream', 'ハンドクリーム', 'hand', 'single', 'がんばってる手ですね。……休ませてあげます', 'あたたかい手のひらが、指の間まで、ゆっくりほぐしていく……'],
      ['nlaShow', '塗りたての十本', 'hand', 'pose', '見てください、塗りたて♡ ……この指で、なでてほしい？'],
      ['nlaBig', '極上のお手入れ', 'hand', 'big', '指先から、とかしてあげますね。……もう、握れないでしょう？♡'],
      ['nlaAsk', 'お手入れ、していきますか？', 'hand', 'ask', ['お手入れ、していきますか？ ……手の中のもの、いちど置いてくださいね', '指先、荒れてますよ？ ……少しだけ、見せてくださいな♡']],
      ['nlaSig', '動かないでくださいね', 'hand', 'sig', ['お手を、拝借しますね♡', 'すぐ済みますから。……両手、そのままで♡']],
      ['nlaAlt', 'ふーっと乾かす', 'mouth', 'alt', 'ふーっ……♡ ほら、動かないの', '塗りたての爪に、細い息が、ゆっくり吹きかけられる……'],
      ['nlaUlt', 'とっておきの桃色', 'hand', 'ult', 'とっておきの色、使っちゃいますね。……似合いすぎて、もう戦えませんよ♡'],
      ['nlaCenter', '爪塗りのお姉さん・乾かない桃色', 'hand', 'center', 'この色、ずっと乾かないんです。……ずっと、手をつないでいましょうね♡']
    ]
  },
  // #10 渡し場の船長【橋・白百合】：合図ひとつで、みんなを寄せる（群れ・溜めて収穫）
  ferryCaptain: {
    color: '#5a78c8', sig: 'みなさま、ご乗船ください',
    skills: [
      ['frcOar', 'ご案内のひと押し', 'foot', 'atk', ['乗船券は、お持ちですか', '綱のおそばは、危のうございます', '出航でございます', '右手を、ご覧ください']],
      ['frcMoor', '舫い綱のひと巻き', 'foot', 'bind', '舫い綱を、ひと巻き。……降りる港は、ございませんよ'],
      ['frcSalute', '帽子のご挨拶', 'hip', 'single', '本船の船長でございます。……お見知りおきを♡', '帽子のつばの下から、まっすぐな目がこちらを見つめる……'],
      ['frcRock', '船のひと揺れ', 'hip', 'single', 'ただいま、少し揺れました。……わざとでは、ございません', '足もとがぐらりと傾いて、彼女の腕の中へ倒れこんでしまう……'],
      ['frcPose', '舳先の立ち姿', 'hip', 'pose', '進路、よし。……お客さま、見とれていらっしゃいますね？'],
      ['frcBig', '貸し切りの夜行便', 'foot', 'big', '本日は、お客さまの貸し切りでございます♡ ……朝まで、停まりませんので'],
      ['frcAsk', '近道の便が、ございますが', 'hip', 'ask', ['近道の便が、ございますが。……お乗りになりますか？', 'お急ぎの方は、こちらへどうぞ。……いちばん早い便が、まもなく出ます']],
      ['frcSig', 'みなさま、ご乗船ください', 'foot', 'sig', ['まもなく、出航でございます', 'みなさま、前へお進みください']],
      ['frcAlt', '汽笛の合図', 'mouth', 'alt', 'ぼーっ、と。……出航の合図でございます', '低い笛の音が、お腹の底まで、びりびりとひびく……'],
      ['frcUlt', '満員の最終便', 'foot', 'ult', '最終便、満員でございます。……お詰めあわせのうえ、どうぞ♡'],
      ['frcCenter', '渡し場の船長・着かない船', 'foot', 'center', '次の岸は、ございません。……ごゆっくり、どうぞ♡']
    ]
  },
  // #11 薔薇流しの魔女【岸・薔薇】：主人公が吸われるたび、薔薇が咲く（誘い上手・溜めて収穫）
  roseWitch: {
    color: '#d8407a', sig: '花びらの口づけ',
    skills: [
      ['rswTap', '薔薇の枝でとん', 'hand', 'atk', ['とん♡ ……痛くは、ないでしょう？', 'ひとひら、どうぞ', 'よい香りでしょう？', 'うふふ、赤くなった']],
      ['rswHold', '蔓のひと巻き', 'bust', 'bind', '蔓が、あなたを気に入ったみたい。……ええ、わたしも'],
      ['rswScent', '薔薇の香り', 'bust', 'single', '深く、吸ってごらんなさい。……ほら、おとなしくなった', '濃い薔薇の香りが、頭の奥までしみこんでいく……'],
      ['rswPetal', '花びらを唇に', 'mouth', 'single', '目を閉じて。……いま、触れたのは花びらよ？ たぶん、ね', '唇に、やわらかいものがふれる。花びらか、それとも……'],
      ['rswHat', '帽子のつばの下', 'mouth', 'pose', '知りたい？ ……薔薇が、どうして増えるのか'],
      ['rswBig', '花束の抱擁', 'bust', 'big', 'まあ、こんなに贈ってくれて。……ぜんぶ、あなたが負けた数よ♡'],
      ['rswAsk', '一輪、差し上げましょうか', 'hand', 'ask', ['一輪、差し上げましょうか。……代わりに、少しだけいただくけれど', 'いい夜ね。……薔薇の香り、もう少し近くで、いかが？']],
      ['rswSig', '花びらの口づけ', 'mouth', 'sig', ['お行き。……あの人の、唇まで', '今夜の花びらは、あなたに贈るわ♡']],
      ['rswAlt', '花びらの吹雪', 'hand', 'alt', 'お行きなさい、かわいい子たち', '花びらが風に乗って、いっせいに頬をなでていく……'],
      ['rswUlt', '満開の夜', 'bust', 'ult', '今夜、ぜんぶ咲かせてしまいましょう。……あなたの負けで♡'],
      ['rswCenter', '薔薇流しの魔女・枯れない花束', 'bust', 'center', 'もう、枯れることはないわ。……あなたが、贈りつづけてくれるもの♡']
    ]
  },
  // #12 花束のバニー【橋・かすみ草】：通り道に、リボンを張る（恥ずかしがり・レベル）
  wrapBunny: {
    color: '#ffb8e0', sig: 'リボンがけ',
    skills: [
      ['wrbTap', '花束でぽふ', 'foot', 'atk', ['え、えいっ……！', 'わ、当たっちゃった', 'ご、ごめんなさいっ', 'ち、近いですっ']],
      ['wrbHold', 'こんがらがったリボン', 'foot', 'bind', 'あ、あれ？ ……ど、どうしよう、いっしょに結んじゃいました……♡'],
      ['wrbCard', '小さなカード', 'hand', 'single', 'あの、これ……よ、読んでくださいっ', '震える手で渡されたカードに、「好き」とだけ書いてある……'],
      ['wrbBow', '大きなちょう結び', 'hand', 'single', 'う、動かないでください……曲がっちゃうので', '胸もとに、大きなちょう結びが、きゅっと結ばれる……'],
      ['wrbShy', '花束で顔をかくす', 'foot', 'pose', 'こ、この花束ですか……？ ……だれに、もらってもらえるんでしょう、これ'],
      ['wrbBig', '特別包装', 'hand', 'big', 'と、特別に……ぜんぶ、包んじゃいます……っ♡'],
      ['wrbAsk', 'も、もらってくれますか……？', 'hand', 'ask', ['も、もらってくれますか……？ ……は、花束の、ことです。たぶん', 'あ、あの、花束……重くて。……ちょ、ちょっとだけ、持ってもらえますか？']],
      ['wrbSig', 'リボンがけ', 'foot', 'sig', ['こ、ここに、結んじゃいます……っ', 'り、リボン、伸ばしますね……！']],
      ['wrbAlt', 'リボンのひと投げ', 'hand', 'alt', 'と、とんでって……！', 'くるくるほどけたリボンが飛んできて、手首にからまる……'],
      ['wrbUlt', '贈り物の山', 'hand', 'ult', 'こ、こんなに用意しちゃいました……。ぜんぶ、受けとってください♡'],
      ['wrbCenter', '花束のバニー・ほどけない贈り物', 'hand', 'center', 'もう、ほどかないでくださいね。……わたしがもらった、贈り物なので♡']
    ]
  },
  // #13 欄干のギャル【橋・ハイビスカス】：座ったまま、脚で通せんぼ（どっしり・こぼす）
  railingGal: {
    color: '#ff8a3c', sig: '足もと、注意♡',
    skills: [
      ['rlgKick', 'つま先でちょん', 'foot', 'atk', ['ほい、つん♡', '座ったままで失礼〜', 'とおせんぼ〜♡', 'え、よけないんだ？']],
      ['rlgHold', '脚の通せんぼ', 'foot', 'bind', 'はい、通行止め〜♡ ……急いでる？ 知らな〜い'],
      ['rlgIce', '氷菓子のひと口', 'mouth', 'single', 'ひと口いる？ ……あ、そっち見てたんだ。へぇ〜♡', '溶けかけの氷菓子をすすめられて、目のやり場に困る……'],
      ['rlgDrip', '冷たいしずく', 'hand', 'single', 'あ、たれちゃった。……冷たかった？', '溶けたしずくが首すじに落ちて、体が跳ねる……'],
      ['rlgSwing', '脚をぶらぶら', 'foot', 'pose', 'え〜？ べつに、ひまなだけ〜。……でも、目、ずっと追ってるね♡'],
      ['rlgBig', '特等席の見物', 'foot', 'big', 'ここからの眺め、最高〜♡ ……ほら、もっと困った顔、見せて？'],
      ['rlgAsk', 'となり、座ってく？', 'foot', 'ask', ['となり、座ってく？ ……ちょっと休むだけ。ね、いいっしょ♡', 'ね〜、暑くない？ ……氷菓子、ひと口あげる。こっち来なよ♡']],
      ['rlgSig', '足もと、注意♡', 'foot', 'sig', ['脚、のばすよ〜♡', 'よいしょ、っと。……よけてみ？']],
      ['rlgAlt', '氷のかけら', 'hand', 'alt', 'ほい、パス♡', '小さな氷のかけらが、襟もとから背中へすべり落ちる……'],
      ['rlgUlt', '夕涼みの主役', 'foot', 'ult', 'みんな〜、こっち来て〜♡ ……この人、いま、めっちゃおもしろいから'],
      ['rlgCenter', '欄干のギャル・通れない橋', 'foot', 'center', 'もう、向こうに渡んなくていいっしょ♡ ……ここで、ずっとあたしと涼んでよ']
    ]
  },
  // #14 花冠の狼【橋・月見草】：匂いにつられて、物も水路も跳びこえてくる（溜めて収穫）
  flowerWolf: {
    color: '#ffd45e', sig: 'いただきます',
    skills: [
      ['fwfPaw', '両手でぽん', 'hand', 'atk', ['わふっ♡', 'つかまえた！', 'くんくん……', 'ここだ！']],
      ['fwfHold', 'うれしい飛びつき', 'hand', 'bind', 'つかまえた♡ ……わ、すごくいい匂い。離さないよ？'],
      ['fwfSniff', 'くんくん', 'mouth', 'single', 'ここも……ここも、いい匂い♡', '首もとに鼻先がすり寄せられて、くすぐったさに力が抜ける……'],
      ['fwfCrown', '花冠をかぶせる', 'hand', 'single', 'はい、おそろい♡ ……似合うよ！', '編みたての花冠が頭にのせられて、甘い匂いに包まれる……'],
      ['fwfTail', 'しっぽをぶんぶん', 'hand', 'pose', 'ねえ、遊んでいかない？ ……しっぽ、止まんないんだけど♡'],
      ['fwfBig', 'ごちそうの時間', 'mouth', 'big', 'いい匂い！ ……ねえ、今夜のごちそう、きみにしていい？♡'],
      ['fwfAsk', 'なでてくれる？', 'hand', 'ask', ['ねえ、なでてくれない？ ……たっぷりね。途中でやめるのは、なし！', 'ねえ、競走しない？ ……負けたほうが、なでる係ね♡']],
      ['fwfSig', 'いただきます', 'hand', 'sig', ['狙い、さだめた！ ……いくよ？', 'じっとしてて♡ ……ひと跳びだから！']],
      ['fwfAlt', '遠ぼえ', 'mouth', 'alt', 'わおーん♡ ……聞こえた？', '遠くまで届く声が、胸の奥を、びりびりふるわせる……'],
      ['fwfUlt', '満月の追いかけっこ', 'hand', 'ult', '今夜は、朝まで追いかけっこ♡ ……ほら、逃げて逃げて！'],
      ['fwfCenter', '花冠の狼・おなかいっぱいの夜', 'mouth', 'center', 'おなか、いっぱい……でも、明日もきみがいいな♡ ……ずっと、そばにいてね']
    ]
  },
  // #15 月傘のサキュバス【岸・月下美人】：ゆっくり近づいて、手まねきひとつで引き寄せる（べったり・溜めて収穫）
  parasolSuccubus: {
    color: '#dfe6ff', sig: 'さわってみる？',
    skills: [
      ['prsTap', '日傘の先でつん', 'hip', 'atk', ['あら、ごめんなさい？', 'お近くへ、どうぞ', '……つかまえましたわ', '月が、きれいですわね']],
      ['prsHold', '傘の下の抱擁', 'bust', 'bind', '傘の下へ、いらっしゃい。……二人分には、少しせまいけれど'],
      ['prsSleeve', '袖のさわり心地', 'bust', 'single', 'いい手ざわりでしょう。……手、離せなくなりまして？', 'なめらかな布にふれた手が、どうしても離れない……'],
      ['prsShade', '傘の影', 'hip', 'single', 'まぶしいでしょう？ ……影の中に、いらっしゃい', '傘の影がゆっくり重なって、まわりの音が遠くなる……'],
      ['prsSpin', '日傘をまわす', 'hip', 'pose', 'くるり、くるり。……ほら、目が回ってまいりましたわ'],
      ['prsBig', '月夜のお得意さま', 'bust', 'big', 'お得意さまには、特別に。……ぜんぶ、お忘れになるまで♡'],
      ['prsAsk', '少し、歩きませんか', 'hip', 'ask', ['少し、歩きませんか。……月が隠れるまで、で結構ですから', '月が、明るい夜ですこと。……傘の下、半分、空けてございますわ']],
      ['prsSig', 'さわってみる？', 'hip', 'sig', ['お手を、どうぞ♡ ……すぐ、そこですわ', 'お近くで、ご覧になりませんこと？']],
      ['prsAlt', '月の雫', 'hand', 'alt', 'ひとしずく、差し上げますわ', '傘の先から光のしずくが落ちて、胸の上で溶ける……'],
      ['prsUlt', '満月のお見送り', 'bust', 'ult', 'お帰りは、あちらですわ。……でも、まだ帰りたくないのでしょう？'],
      ['prsCenter', '月傘のサキュバス・明けない散歩', 'bust', 'center', '夜は、明けませんの。……いつまでも、二人でお散歩しましょう♡']
    ]
  }
};

export const LAGOON_IDS = Object.keys(LAGOON_TABLE);

/** 敵の一覧（data/enemies.js）：[名前, おもな部位, 部位の並び] */
export const LAGOON_ENEMY = {
  sweetsBunny: ['菓子舟のバニー', 'hip', ['hip', 'mouth']],
  shoeCat: ['橋下の猫メイド', 'foot', ['foot', 'mouth']],
  beddingOnee: ['天蓋舟のお姉さん', 'mouth', ['mouth', 'bust']],
  powderImp: ['おしろいの小悪魔', 'hip', ['hip']],
  jewelSeer: ['星読みの占い師', 'hand', ['hand', 'bust']],
  rougeVampire: ['水鏡の吸血鬼', 'mouth', ['mouth', 'hand']],
  tapeCat: ['採寸の猫メイド', 'hand', ['hand', 'hip']],
  windupLady: ['着せかえの令嬢', 'foot', ['foot']],
  nailArtist: ['爪塗りのお姉さん', 'hand', ['hand']],
  ferryCaptain: ['渡し場の船長', 'hip', ['hip', 'foot']],
  roseWitch: ['薔薇流しの魔女', 'mouth', ['mouth', 'bust', 'hand']],
  wrapBunny: ['花束のバニー', 'foot', ['foot', 'hand']],
  railingGal: ['欄干のギャル', 'foot', ['foot', 'hand']],
  flowerWolf: ['花冠の狼', 'hand', ['hand', 'mouth']],
  parasolSuccubus: ['月傘のサキュバス', 'hip', ['hip', 'bust']]
};

// ふつうの型の数値（girlSkillKit.js の numsOf）から変えるところ。range：その子の間合い（看板は、床の届く広さに合わせる）
export const LAGOON_NUMS_OVERRIDE = {
  swbSig: { range: 4 }, shcSig: { range: 3 }, bdoSig: { range: 1 }, pwiSig: { range: 3 }, jwsSig: { range: 7 },
  rgvSig: { range: 3 }, tpcSig: { range: 5 }, wdlSig: { range: 9 }, nlaSig: { range: 2 }, frcSig: { range: 9 },
  rswSig: { range: 4 }, wrbSig: { range: 6 }, rlgSig: { range: 2 }, fwfSig: { range: 4 }, prsSig: { range: 3 },
  // 岸の子の、離れて使う技（水路の幅は 5 マス以上あるので、向こう岸までは届かない）
  jwsBall: { mpRate: 0.06, range: 4, evade: 0.2 }, jwsGem: { mpRate: 0.06, range: 3, evade: 0.15 },
  rswScent: { mpRate: 0.06, range: 3, evade: 0.15 }, prsShade: { mpRate: 0.06, range: 3, evade: 0.15 },
  bdoLull: { mpRate: 0.05, range: 4, evade: 0.2 }, nlaBuff: { mpRate: 0.07, range: 2 },
  shcWhisper: { mpRate: 0.05, range: 3, evade: 0.15 }, wdlTea: { mpRate: 0.06, range: 2, evade: 0.1 },
  wrbCard: { mpRate: 0.06, range: 3, evade: 0.2 }, wrbBow: { mpRate: 0.06, range: 2, evade: 0.1 },
  // 欄干のギャル：座ったまま、脚が 2 マス先まで届く
  rlgKick: { hpRate: 0.03, mpRate: 0.045, range: 2 }, rlgIce: { mpRate: 0.07, range: 2, evade: 0.1 }, rlgDrip: { mpRate: 0.06, range: 2, evade: 0.15 },
  frcSalute: { mpRate: 0.05, range: 3, evade: 0.15 }
};

// 技 → その技で出すコマ（data/motions.js の SKILL_MOTIONS に足す）。見出しは data/lagoonGirlDesigns.js の labels と同じ対応：
//   skill_signature＝看板・得意技。書いていない技は、ほかの子と同じ（見せる技・誘いは charm のコマ。依頼文の charm が、その子の見せる技そのもの）
export const LAGOON_SKILL_MOTIONS = {
  ...Object.fromEntries(Object.values(LAGOON_TABLE).flatMap((d) => d.skills.filter(([, , , kind]) => ['big', 'sig', 'ult', 'center'].includes(kind)).map(([id]) => [id, 'skill_signature']))),
  rlgSwing: 'skill_tell'   // 欄干のギャルだけは、依頼文の skill_tell が「脚をぶらぶらさせる」コマ
};

/**
 * 当てる技の、絵の動きと拍（data/strikeFx.js の型）。名前のとおりの動きにする（吹きかける＝whisper・なでる＝caress・抱きよせる＝smother・香り＝sway か whisper）
 */
export const LAGOON_SKILL_FX = Object.fromEntries(Object.entries({
  swbTaste: ['kiss', 'double'], swbCream: ['caress', 'trickle'], swbBig: ['smother', 'build'], swbAlt: ['sway', 'trickle'], swbUlt: ['kiss', 'build'], swbCenter: ['smother', 'longCharge'],
  shcLace: ['press', 'linger'], shcWhisper: ['whisper', 'linger'], shcToe: ['sway', 'wave'], shcBig: ['press', 'sink'], shcAlt: ['pop', 'double'], shcUlt: ['tread', 'wave'], shcCenter: ['press', 'longCharge'],
  bdoLull: ['whisper', 'wave'], bdoTuck: ['smother', 'linger'], bdoBig: ['smother', 'sink'], bdoAlt: ['pop', 'heavy2'], bdoUlt: ['whisper', 'linger'], bdoCenter: ['smother', 'longCharge'],
  pwiBlush: ['caress', 'linger'], pwiMirror: ['hypno', 'heartbeat'], pwiBig: ['press', 'build'], pwiAlt: ['whisper', 'wave'], pwiUlt: ['sway', 'trickle'], pwiCenter: ['smother', 'sink'],
  jwsBall: ['hypno', 'wave'], jwsGem: ['caress', 'heartbeat'], jwsBig: ['charge', 'longCharge'], jwsAlt: ['pop', 'trickle'], jwsUlt: ['hypno', 'linger'], jwsCenter: ['charge', 'sink'],
  rgvLip: ['caress', 'linger'], rgvNibble: ['suck', 'linger'], rgvBig: ['suck', 'longCharge'], rgvAlt: ['pop', 'double'], rgvUlt: ['kiss', 'trickle'], rgvCenter: ['suck', 'sink'],
  tpcChest: ['caress', 'double'], tpcWaist: ['press', 'double'], tpcBig: ['caress', 'build'], tpcAlt: ['pop', 'double'], tpcUlt: ['sway', 'build'], tpcCenter: ['press', 'linger'],
  wdlRibbon: ['caress', 'linger'], wdlTea: ['whisper', 'heartbeat'], wdlBig: ['press', 'sink'], wdlAlt: ['caress', 'trickle'], wdlUlt: ['sway', 'steady'], wdlCenter: ['press', 'longCharge'],
  nlaBuff: ['caress', 'trickle'], nlaCream: ['press', 'linger'], nlaBig: ['caress', 'longCharge'], nlaAlt: ['whisper', 'linger'], nlaUlt: ['caress', 'wave'], nlaCenter: ['press', 'sink'],
  frcSalute: ['sway', 'double'], frcRock: ['sway', 'wave'], frcBig: ['smother', 'linger'], frcAlt: ['whisper', 'double'], frcUlt: ['press', 'build'], frcCenter: ['sway', 'longCharge'],
  rswScent: ['whisper', 'wave'], rswPetal: ['kiss', 'linger'], rswBig: ['smother', 'sink'], rswAlt: ['sway', 'trickle'], rswUlt: ['whisper', 'longCharge'], rswCenter: ['smother', 'linger'],
  wrbCard: ['pop', 'heartbeat'], wrbBow: ['press', 'heartbeat'], wrbBig: ['press', 'build'], wrbAlt: ['pop', 'double'], wrbUlt: ['caress', 'build'], wrbCenter: ['press', 'longCharge'],
  rlgIce: ['lick', 'linger'], rlgDrip: ['caress', 'trickle'], rlgBig: ['press', 'heavy2'], rlgAlt: ['pop', 'double'], rlgUlt: ['sway', 'wave'], rlgCenter: ['press', 'sink'],
  fwfSniff: ['whisper', 'double'], fwfCrown: ['caress', 'heartbeat'], fwfBig: ['kiss', 'build'], fwfAlt: ['whisper', 'wave'], fwfUlt: ['pop', 'build'], fwfCenter: ['smother', 'sink'],
  prsSleeve: ['press', 'linger'], prsShade: ['hypno', 'wave'], prsBig: ['smother', 'linger'], prsAlt: ['charge', 'trickle'], prsUlt: ['sway', 'wave'], prsCenter: ['smother', 'longCharge'],
  // 見せる技・ふつうの技・誘い（書かないと、部位から自動で決まり、名前と合わない）
  swbTap: ['pop', 'double'], pwiPuff: ['pop', 'double'], tpcTap: ['pop', 'double'], frcOar: ['pop', 'double'], prsTap: ['pop', 'double'], swbShow: ['sway', 'wave'], pwiTwirl: ['sway', 'wave'], tpcSpin: ['sway', 'wave'], rlgSwing: ['sway', 'wave'], bdoYawn: ['sway', 'linger'], rgvPout: ['sway', 'linger'], wdlCurtsy: ['sway', 'linger'], frcPose: ['sway', 'linger'], wrbShy: ['sway', 'heartbeat'], fwfTail: ['sway', 'double'], jwsVeil: ['hypno', 'linger'], prsSpin: ['hypno', 'wave'], rswHat: ['whisper', 'linger'], bdoAsk: ['whisper', 'linger'], frcAsk: ['whisper', 'linger'], prsAsk: ['whisper', 'linger'], shcAsk: ['whisper', 'linger'], pwiAsk: ['caress', 'linger'], fwfHold: ['smother', 'heartbeat']
}).map(([id, [motion, pulse]]) => [id, { motion, pulse }]));

/**
 * 看板の攻め（床の予告）。pattern 'kit'：光るマスは、その子のしくみの strikeTiles が決める（battle/girls/lagoon/）。
 *   mpRate は我慢を減らす割合・hint は、どうすればよいか（頭の上の一言）・mark は、主人公ではなく味方を光らせる合図（当たりは無い）
 */
const K = (hint, mpRate, more = {}) => ({ pattern: 'kit', delay: 1, mpRate, hint, awake: null, ...more });
export const LAGOON_SIG_SETUP = {
  swbSig: K('ワゴンが来る――横へ 1 歩', 0.08),
  shcSig: K('足もとから――叩くか、光の外へ 1 歩', 0.06, { status: { id: 'footTamed', turns: 2 } }),
  bdoSig: K('カーテンが開く――叩くか、光の外へ 1 歩', 0.05),
  pwiSig: K('粉が舞う――叩くか、光の外へ 1 歩', 0.09),
  jwsSig: K('進む先に、宝石――横へ 1 歩', 0.13),
  rgvSig: K('飛んでくる――横へ 1 歩', 0.12),
  tpcSig: K('駆けぬけてくる――横へ 1 歩', 0.08),
  wdlSig: K('光った子か、令嬢を叩く', 0, { mark: true }),
  nlaSig: K('手を取られる――叩くか、光の外へ 1 歩', 0.07),
  frcSig: K('出航の合図――船長を叩けば、止まる', 0, { mark: true }),
  rswSig: K('花びらの帯――光の外へ 1 歩', 0.13),
  wrbSig: K('リボンが張られる――張られたら、叩いて切る', 0, { mark: true }),
  rlgSig: K('脚が来る――光の外へ 1 歩', 0.08, { status: { id: 'footTamed', turns: 2 } }),
  fwfSig: K('跳びかかってくる――横へ 1 歩', 0.08),
  prsSig: K('手まねき――ふみこむか、離れる', 0.1)
};

/** しくみの数値（balance の girls）。kit は battle/girls/lagoon/ が読む。育つと増えるところは、data/girlWebs6.js のノード */
export const LAGOON_GIRL_CFG = {
  sweetsBunny: { body: { hip: true, bounce: 'back' }, kit: { cartMul: 0.5, cartLen: 4, cartBack: 2, cartDensity: 14, tasteDensity: 6, scentTurns: 0, scentDensity: 8, askDensity: 16 } },
  shoeCat: { kit: { backMul: 1.5, dive: 1, diveEvery: 4, laceTurns: 2, askDensity: 14 } },
  beddingOnee: { body: { bust: true }, kit: { reach: 1, firstMul: 2, lullDensity: 6 } },
  powderImp: { body: { hip: true, bounce: 'back' }, kit: { auraR: 2, auraDensity: 3, fanLen: 3, spill: 1, dustTurns: 1, dustDensity: 8, askDensity: 18 } },
  jewelSeer: { body: { bust: true }, kit: { gems: 3, levels: 0.8, askLevels: 0.4 } },
  rougeVampire: { body: { bust: true }, kit: { flyLen: 3, markTurns: 6, markHeal: 0.05, biteHeal: 0.08, selfHeal: 0.04, askTurns: 3 } },
  tapeCat: { body: { hip: true, bounce: 'back' }, kit: { dashLen: 5, bounces: 0, spill: 1, duoSteps: 1, gapTurns: 1, askDensity: 14 } },
  windupLady: { kit: { guardMul: 0.8, dressN: 1, dressR: 4, dressTurns: 2, askLevels: 0.4 } },
  nailArtist: { body: { bust: true }, kit: { reach: 2, wetHits: 2, wetMul: 0.5, tendHeal: 0.03, askHits: 1 } },
  ferryCaptain: { body: { hip: true, bounce: 'back' }, kit: { callSteps: 2, callR: 8, boatR: 24, boatFar: 5, askSteps: 1 } },
  roseWitch: { body: { bust: true }, kit: { roseStart: 0, roseMax: 5, rosePer: 0.08, petalLen: 4, askRoses: 1 } },
  wrapBunny: { kit: { shyHp: 0.5, ribbonN: 1, ribbonAhead: 3, ribbonTurns: 5, ribbonDensity: 16, ribbonLevels: 0.4, askLevels: 0.3 } },
  railingGal: { kit: { rowHalf: 1, rowDeep: 2, spill: 1, dripDensity: 6, askDensity: 14 } },
  flowerWolf: { kit: { keenDensity: 50, keenSteps: 1, leapLen: 4, missGap: 1, sniffDensity: 6, askDensity: 16 } },
  parasolSuccubus: { body: { bust: true, hip: true, bounce: 'back' }, kit: { calmMul: 1.25, fastSteps: 2, beckonR: 3, askPull: 1 } }
};

/**
 * この 15 人の絵ができるまで借りる、いまの子の絵（data/girlLooks.js。{ 子のID: 絵のID }）。
 *   絵ができた子は、ここから行を消す（docs/girls/prompts/lagoon/README.md）
 */
export const LAGOON_ART = {
  sweetsBunny: 'kissBunny', shoeCat: 'brattyMaid', beddingOnee: 'pamperOnee', powderImp: 'copyImp', jewelSeer: 'cleavageWitch',
  rougeVampire: 'violetHorn', tapeCat: 'nekoMaid', windupLady: 'princess', nailArtist: 'secretarySucc', ferryCaptain: 'rainOnee',
  roseWitch: 'witchSuccubus', wrapBunny: 'loveBunny', railingGal: 'crestGal', flowerWolf: 'moonWolf', parasolSuccubus: 'whiteSucc'
};
