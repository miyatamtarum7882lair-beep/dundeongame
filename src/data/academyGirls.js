// File: src/data/academyGirls.js
// サキュバス学園（2 つめのエクストラステージ。docs/academy/design.md）の子の、技の表。
//   書き方は東洋の町（data/eastGirls.js）と同じ。stage5Girls.js が、この表もいっしょに読んで、技の定義・数値・演出・台詞・ウェブを作る。
//   23 人を、何回かに分けて入れる。1 回目（2026-12-18）は 6 人：
//     腰振りの舞姫（お尻・こぼし）／淫紋の書道教師（筆・溜めて収穫）／谷間の魔女（胸・レベル）／
//     キスマークの応援団長（口・経験値）／足指の新体操部（足・ウェブ）／南京錠の地雷メイド（手・絶頂ロック）
//   2 回目（2026-12-19）は 6 人：
//     ハートのお手々のメイド（手・溜めて収穫）／ヒップドロップの保健の先生（お尻・こぼし）／舐めあげの購買部（口・経験値）／
//     飴玉うさぎの飼育委員（口・レベル）／ストッキングの魔法薬学の優等生（足・ウェブ）／でこぴんの陸上部（手・こぼし）
//   3 回目（2026-12-19）は 6 人：
//     ファンサの軽音部アイドル（手・経験値）／のしかかりの化学部長（胸・こぼし）／ぱふぱふのメイド喫茶（胸・溜めて収穫）／
//     太ももの古文教師（足・ウェブ）／心音の図書委員（胸・経験値）／糸引きの数学教師（口・経験値）
//   4 回目（2026-12-19）は、のこりの 5 人：
//     胸の天秤の生徒会長【ボス】（胸・レベル）／ほぐし蹴りの水泳部（手と足・こぼし。名前は仮）／懐であたためる狐巫女（胸・溜めて収穫）／
//     太もも挟みの冒険部（足・溜めて収穫。名前は仮）／リフティングの臨海ギャル（足・こぼし）
//   看板のしくみ（搾り取り）は battle/girls/academy/<ID>.js。まとめるところ（ターン・階・絶頂・拠点）は battle/combatAcademy.js。
//   HUD の演出は ui/academyFx.js と、1 人 1 つの ui/<看板>Fx.js。数値はすべて仮
//   強めにしてあるのは、看板のしくみだけ（HP・レベル・吸う量・拘束・我慢を削る量は、ふつうの子と同じ）
//
// 表の書き方：[技の ID, 名前, 部位, 型, 台詞（使うとき）, 中身の一文]（stage5Girls.js の頭を見る）
//   看板を始める技は、型 single で、予告 1 ターン（ACADEMY_NUMS_OVERRIDE の windup）。チャームポイントの一枚絵は出さず、HUD に直接（ACADEMY_SKILL_OWN）

export const ACADEMY_TABLE = {
  // #1 腰振りの舞姫：お尻の揺れに合わせて、濃さの管が振り子のように揺れ、雫が振り出される（こぼし）
  hipSwayDancer: {
    color: '#f0b040', sig: '艶舞の輪',
    skills: [
      ['hdBump', '腰でどん', 'hip', 'atk', ['ほら、どん♡', 'よそ見しないの', 'ふふ、腰よ', 'あら、当たっちゃった']],
      ['hdHold', '金の腕輪の抱擁', 'hip', 'bind', '金の輪で、つかまえた。……背中に、ぴったりくっついてなさい'],
      ['hdSway', '腰振りの舞', 'hip', 'single', 'ほら、右……左……♡ 揺れるたびに、こぼれちゃうわね', '腰に両手をあてて、ゆっくり腰を落とす。濃さの管の横で、お尻が、ゆらり、ゆらりと揺れはじめる……'],
      ['hdOnce', '腰の一振り', 'hip', 'single', 'はい、ひと振り♡', 'くいっ、と腰がひと振り。目の前を、金の刺繍が横切っていく……'],
      ['hdBack', '背中見せ', 'hip', 'pose', '背中、きれいでしょう？ ……目が下へ下りていくの、わかるわよ'],
      ['hdBig', '艶舞', 'hip', 'big', 'さあ、艶舞よ♡ ……右、左。ふた振りぶん、こぼしなさい'],
      ['hdAsk', 'もっと、近くで見たいでしょう？', 'hip', 'ask', 'もっと、近くで見たいでしょう？ ……目の前で、振ってあげる♡'],
      ['hdSig', '艶舞の輪', 'hip', 'sig'],
      ['hdAlt', '裾のひらめき', 'hip', 'alt', 'ひらり♡', 'チャイナドレスの裾が、鼻先をかすめて、ひらりと舞う……'],
      ['hdUlt', '舞姫の千秋楽', 'hip', 'ult', 'みんな、見ていて。……この人、わたしの腰から目が離せないの'],
      ['hdCenter', '腰振りの舞姫・終わらない舞', 'hip', 'center', 'もう、目で追うだけでいいわ。……ずっと、こぼしつづけて♡']
    ]
  },
  // #2 淫紋の書道教師：濃さの管に、筆で淫紋を一画ずつ。書き上がると、果てたときにウェブごと収穫
  brushSensei: {
    color: '#ff6fa0', sig: '書き初めの間',
    skills: [
      ['brFan', '扇でぱたぱた', 'hand', 'atk', ['はい、姿勢', 'ぱたぱた♡', 'よそ見は減点ですよ', 'あら、墨がはねました']],
      ['brWrap', '羽織の巻きつき', 'hand', 'bind', '羽織で、くるり。……動くと、字が乱れますよ'],
      ['brCrest', '淫紋のひと筆', 'hand', 'single', 'とめ、はね、はらい……♡ ほら、一画', '桃色の墨をふくませた太い筆が、濃さの管の表面を、すうっとなぞる……'],
      ['brMark', '朱筆の添削', 'hand', 'single', 'ここ、直しておきますね♡', '朱の筆先が、胸の上に、ゆっくり丸を書いていく……'],
      ['brTongue', '舌見せ', 'mouth', 'pose', '筆より、こっちのほうがお好き？ ……ふふ、見るだけですよ'],
      ['brBig', '一筆入魂', 'hand', 'big', '一筆入魂♡ ……二画まとめて、書いてしまいましょう'],
      ['brAsk', '最後の一画、入れてほしい？', 'hand', 'ask', '最後の一画、入れてほしい？ ……お願いできたら、書いてあげます♡'],
      ['brSig', '書き初めの間', 'hand', 'sig'],
      ['brAlt', '筆先のくすぐり', 'hand', 'alt', 'さらさら……♡', 'やわらかい筆の先が、首すじを、さらさらとくすぐっていく……'],
      ['brUlt', '公開の書き初め', 'mouth', 'ult', 'みなさん、ごらんなさい。……この人の紋、もうすぐ書き上がりますよ'],
      ['brCenter', '淫紋の書道教師・消えない紋', 'hand', 'center', 'もう、洗っても落ちませんよ♡ ……一生、わたしの紋の下で']
    ]
  },
  // #6 谷間の魔女：レベルのオーブを胸の谷間に沈めて、レベルを溶かしとる
  cleavageWitch: {
    color: '#b070ff', sig: '谷間の夜会',
    skills: [
      ['cwPoke', '魔女のひとさし指', 'hand', 'atk', ['つん♡', 'あら、見てたでしょう', 'ふふ、どこを見ているの？', 'ほら、指先よ']],
      ['cwCape', 'ケープの包みこみ', 'bust', 'bind', 'ケープの中へ、いらっしゃい。……レースごしに、胸の音が聞こえるでしょう'],
      ['cwSink', '谷間の夜', 'bust', 'single', 'とぷん……♡ ほら、奥へ、奥へ', 'レベルのオーブが、胸の谷間に、上からとぷん、と沈められる……'],
      ['cwHug', '谷間の抱擁', 'bust', 'single', 'ここが、いちばんやわらかいのよ♡', '黒いビキニの谷間が、目の前いっぱいに近づいてくる……'],
      ['cwHat', '帽子のつばを上げる', 'bust', 'pose', '帽子の下、のぞいてみる？ ……その前に、目が胸で止まっているわよ'],
      ['cwBig', '夜の帳', 'bust', 'big', '夜の帳を下ろしましょう♡ ……もう一段、深く'],
      ['cwAsk', 'いちばん奥まで、沈んでみる？', 'bust', 'ask', 'いちばん奥まで、沈んでみる？ ……戻れなくなっても、知らないけれど♡'],
      ['cwSig', '谷間の夜会', 'bust', 'sig'],
      ['cwAlt', 'ケープのひとなで', 'bust', 'alt', 'ふわり♡', 'レースのケープの端が、頬を、ふわりとなでていく……'],
      ['cwUlt', '魔女の夜会', 'bust', 'ult', 'みなさん、今夜の主賓よ。……この人のレベル、谷間で溶かしてごらんにいれるわ'],
      ['cwCenter', '谷間の魔女・明けない夜', 'bust', 'center', 'もう、浮かんでこなくていいのよ♡ ……ずっと、谷間の底で']
    ]
  },
  // #7 キスマークの応援団長：オーブにキスマーク。唇の跡が、ちゅっ、ちゅっと経験値を吸う
  kissmarkCheer: {
    color: '#ff5fa8', sig: 'エールの輪',
    skills: [
      ['kcPom', 'ポンポンでぺしっ', 'hand', 'atk', ['ふれー♡', 'ぺしっ♡', 'がんばれ、がんばれ♡', 'ほら、エール！']],
      ['kcHug', '応援の抱きつき', 'bust', 'bind', 'つかまえたっ♡ ……この距離で、応援してあげる'],
      ['kcMark', '吸い口のキス', 'mouth', 'single', 'ちゅっ♡ ……はい、ここはわたしの', '唇が、左下のオーブに、ちゅっ、と押しあてられる。桃色のキスマークが残った……'],
      ['kcKiss', '唇でちゅっ', 'mouth', 'single', 'ちゅっ♡', '濃い桃色の唇が、頬に、ちゅっ、と触れる……'],
      ['kcBlow', '投げキッス', 'mouth', 'pose', 'ちゅっ♡ ……届いた？ いま、目で追ったでしょ'],
      ['kcBig', 'キスの雨', 'mouth', 'big', 'キスの雨、いくよー♡ ……ちゅっ、ちゅっ！'],
      ['kcAsk', 'もう一個、ちゅーしてほしい？', 'mouth', 'ask', 'もう一個、ちゅーしてほしい？ ……言えたら、してあげる♡'],
      ['kcSig', 'エールの輪', 'mouth', 'sig'],
      ['kcAlt', '指さきの投げキッス', 'mouth', 'alt', 'ちゅ♡', '唇にあてた指さきが、こちらへ、ふっと向けられる……'],
      ['kcUlt', '応援団の総がかり', 'mouth', 'ult', 'みんなー！ ……この人を、ちゅーで応援するよ♡'],
      ['kcCenter', 'キスマークの応援団長・消えない跡', 'mouth', 'center', 'もう、跡だらけ♡ ……ぜんぶ、わたしの吸い口だよ']
    ]
  },
  // #14 足指の新体操部：足の指で、ウェブのノードをつまんで、ひとつずつ抜き取る
  toeGymnast: {
    color: '#8fd8ff', sig: '床の演技',
    skills: [
      ['tgToe', 'つま先でつん', 'foot', 'atk', ['つん♡', 'んしょ', 'ほら、つま先', 'あ、当たった']],
      ['tgLegs', '脚ではさむ', 'foot', 'bind', 'んしょ……♡ 脚で、はさんじゃった。……やわらかいでしょ？'],
      ['tgPick', '足指つまみ', 'foot', 'single', 'んしょ……♡ ほら、足の指でも、つかめちゃう', '白いタイツの足が、ウェブのオーブの上からのびてきて、足の指で、ノードをひとつ、きゅっとつまむ……'],
      ['tgSole', '足の裏でなでる', 'foot', 'single', 'なで、なで♡', '白いタイツの足の裏が、胸の上を、ゆっくりなでていく……'],
      ['tgY', 'Y 字バランス', 'foot', 'pose', 'ほら、ここまで上がるの。……足の裏、見えてる？'],
      ['tgBig', '足技の演技', 'foot', 'big', '演技、始めまーす♡ ……足の指で、ひとつ、もらうね'],
      ['tgAsk', 'もうひとつ、足でとってあげよっか？', 'foot', 'ask', 'もうひとつ、足でとってあげよっか？ ……じっとしててね♡'],
      ['tgSig', '床の演技', 'foot', 'sig'],
      ['tgAlt', '足の指のにぎにぎ', 'foot', 'alt', 'にぎ、にぎ♡', '白いタイツの足の指が、目の前で、ひとつずつ動く……'],
      ['tgUlt', '団体の演技', 'foot', 'ult', 'みんなで、演技するよ♡ ……この人、足でとられるのが好きなんだって'],
      ['tgCenter', '足指の新体操部・ほどけない脚', 'foot', 'center', 'もう、足の指だけで、ぜんぶとれちゃうね♡ ……空っぽになるまで']
    ]
  },
  // #24 南京錠の地雷メイド：濃さの管の先に、ハートの南京錠（絶頂ロック）。鍵は、彼女だけ
  padlockMaid: {
    color: '#ff7ab8', sig: 'ふたりの部屋',
    skills: [
      ['pkPlush', 'ハートのぬいぐるみでぽふ', 'hand', 'atk', ['ぽふ♡', 'ねえ、こっち見て', 'ぽふ、ぽふ', 'どこ行くの？']],
      ['pkSleeve', 'ジャージの袖でぎゅう', 'bust', 'bind', 'ぎゅう……♡ 袖の中、あったかいでしょ。……どこにも、行かないよね？'],
      ['pkLock', '愛の南京錠', 'hand', 'single', 'かちゃん♡ ……鍵、わたししか持ってないよ？', 'ハートの南京錠が、濃さの管の先に、かちゃん、とかかる……'],
      ['pkHold', '手つなぎ', 'hand', 'single', '手、つなご？ ……離さないけど♡', '指をからめて、ぎゅっと手をつながれる……'],
      ['pkChin', '頬杖', 'bust', 'pose', 'ずっと、見てるよ。……目をそらしても、見てる'],
      ['pkBig', 'ずっといっしょ', 'hand', 'big', 'ずっと、いっしょ♡ ……鍵、ちょっとだけ回してあげる'],
      ['pkAsk', 'あけてほしい……？', 'hand', 'ask', 'あけてほしい……？ じゃあ、わたしの前で、ね♡'],
      ['pkSig', 'ふたりの部屋', 'hand', 'sig'],
      ['pkAlt', '小指のゆびきり', 'hand', 'alt', 'ゆびきり♡', '小指に、小指が、きゅっとからむ……'],
      ['pkUlt', 'みんなの前で、ゆびきり', 'hand', 'ult', 'みんな、聞いて。……この人の鍵、わたしが預かってるの'],
      ['pkCenter', '南京錠の地雷メイド・あかない錠', 'hand', 'center', 'もう、鍵はいらないよね♡ ……わたしの前でしか、出せないんだから']
    ]
  },
  // #3 ハートのお手々のメイド：濃さの管の先を、ハートの形の両手で包んで待つ。そのあいだに果てたら、ぜんぶ手のひらで受け止める
  heartHandsMaid: {
    color: '#7fd0ff', sig: 'ご奉仕の時間',
    skills: [
      ['hhLadle', 'おたまでこつん', 'hand', 'atk', ['こつん♡', 'えいっ', 'あ、当たりました', 'おしおきです♡']],
      ['hhApron', 'エプロンの抱きしめ', 'bust', 'bind', 'ぎゅう……♡ エプロン、やわらかいですか？ ……じっとしていてくださいね'],
      ['hhHands', 'ハートのお手々', 'hand', 'single', 'はい、ここです♡ ……こぼさないように、ちゃんと受け止めますね', '白いフリルの両手が、ハートの形に合わさって、濃さの管の先を、器のように包む……'],
      ['hhHug', '胸でぎゅう', 'bust', 'single', 'ぎゅう、です♡', '黒いビキニの胸が、エプロンごと、ぎゅうっと押しあてられる……'],
      ['hhPose', 'ハートの手', 'hand', 'pose', 'はい、ハートです♡ ……まん中、のぞいてみますか？'],
      ['hhBig', 'お手々でご奉仕', 'hand', 'big', 'ご奉仕、いたします♡ ……ちょん、ちょん'],
      ['hhAsk', 'わたしのお手々に、出してくれますか？', 'hand', 'ask', 'わたしのお手々に、出してくれますか？ ……ぜんぶ、受け止めますから♡'],
      ['hhSig', 'ご奉仕の時間', 'hand', 'sig'],
      ['hhAlt', '指さきでちょん', 'hand', 'alt', 'ちょん♡', '白いフリルの手首の、細い指さきが、鼻の先を、ちょん、とつつく……'],
      ['hhUlt', 'みんなでご奉仕', 'hand', 'ult', 'みなさん、お手伝いをお願いします。……この方、もうすぐ出ますので♡'],
      ['hhCenter', 'ハートのお手々のメイド・こぼさない手', 'hand', 'center', 'もう、お手々をどけなくていいですよね♡ ……ずっと、受け止めていますから']
    ]
  },
  // #4 ヒップドロップの保健の先生：2 つのオーブの上に、お尻が、どすん。しぶきのように、雫が飛び散る（こぼし）
  hipDropNurse: {
    color: '#c8a8f0', sig: '保健室のベッド',
    skills: [
      ['hnForehead', 'おでこぴた', 'bust', 'atk', ['あら、お熱？', 'ぴた♡', 'じっとしててね', 'はい、診せて']],
      ['hnNurse', '添い寝の看病', 'bust', 'bind', 'はーい、横になって。……先生が、添い寝で看てあげる♡'],
      ['hnDrop', 'ヒップドロップ', 'hip', 'single', 'はーい、じっとしてて……どすんっ♡', '白いナース服のお尻が、左下の 2 つのオーブの上に、どすん、と落ちてくる……'],
      ['hnBump', 'お尻でどーん', 'hip', 'single', 'どーん♡', '振り向きざまに、まるいお尻が、どーん、とぶつかってくる……'],
      ['hnShow', 'おしり見せ', 'hip', 'pose', 'あら、どこを診てほしいの？ ……ふふ、目は、うそをつかないのね'],
      ['hnBig', 'おしりの診察', 'hip', 'big', '診察のお時間よ♡ ……はい、もう一回、どすん'],
      ['hnAsk', 'もう一回、どすんってしてほしい？', 'hip', 'ask', 'もう一回、どすんってしてほしい？ ……お願いできたら、座ってあげる♡'],
      ['hnSig', '保健室のベッド', 'hip', 'sig'],
      ['hnAlt', 'お尻でとん', 'hip', 'alt', 'とん♡', 'すれ違いざまに、白いお尻が、腰を、とん、と押していく……'],
      ['hnUlt', '保健室の全員診察', 'hip', 'ult', 'みんな、手伝って。……この子、お尻で診ると、すぐ出しちゃうの'],
      ['hnCenter', 'ヒップドロップの保健の先生・どかないお尻', 'hip', 'center', 'もう、どいてあげない♡ ……ずっと、先生の下で、こぼしていなさい']
    ]
  },
  // #8 舐めあげの購買部：濃さの管を、下から上へ舐めあげる。先からあふれた雫を、舌で舐めとる（経験値）
  lickClerk: {
    color: '#a070e0', sig: '購買部の味見',
    skills: [
      ['lcFlick', 'おつりのでこぴん', 'hand', 'atk', ['はい、おつり♡', 'ぴんっ', 'まいどあり～', 'よそ見は、高くつくよ']],
      ['lcCorset', 'コルセットの抱擁', 'bust', 'bind', 'つかまえた♡ ……コルセット、きついでしょ。胸は、やわらかいけど'],
      ['lcLick', '舐めあげ', 'mouth', 'single', 'れろ～……♡ ほら、あふれてきた', '桃色の長い舌が、濃さの管の、いちばん下に、ぺたりと当てられる……'],
      ['lcTaste', 'ひと舐め', 'mouth', 'single', 'ぺろ♡', '舌の先が、頬を、下から上へ、ぺろりと舐めていく……'],
      ['lcLips', '舌なめずり', 'mouth', 'pose', 'おいしそう……♡ ……あ、いま、舌を見てたでしょ'],
      ['lcBig', '味見の時間', 'mouth', 'big', '味見の時間だよ♡ ……れろ、れろ～'],
      ['lcAsk', 'もう一回、下から舐めてほしい？', 'mouth', 'ask', 'もう一回、下から舐めてほしい？ ……言えたら、ゆっくりやってあげる♡'],
      ['lcSig', '購買部の味見', 'mouth', 'sig'],
      ['lcAlt', '舌先でちろり', 'mouth', 'alt', 'ちろ♡', '舌の先が、耳のふちを、ちろりとかすめる……'],
      ['lcUlt', '購買部の大売り出し', 'mouth', 'ult', 'みんなー、味見していいよ♡ ……この人、舐めるだけで、あふれるから'],
      ['lcCenter', '舐めあげの購買部・止まらない舌', 'mouth', 'center', 'もう、舌が止まらないや♡ ……ぜーんぶ、いただき']
    ]
  },
  // #9 飴玉うさぎの飼育委員：レベルのオーブを口にふくんで、飴玉のように転がす（レベル）
  candyBunny: {
    color: '#f0d070', sig: '飼育小屋のおやつ',
    skills: [
      ['cbEars', '耳でぺしぺし', 'hand', 'atk', ['ぺし♡', 'えい、えい', 'かまって？', 'ぺしぺし♡']],
      ['cbDoll', 'ドレスのぬいぐるみ抱き', 'bust', 'bind', 'ぎゅー……♡ ぬいぐるみみたいに、抱っこしててあげる。……動いちゃ、やだよ'],
      ['cbCandy', '飴玉', 'mouth', 'single', 'あーん……♡ はむっ', 'レベルのオーブが、両手でつままれて、くちびるの奥へ、はむっ、とふくまれる……'],
      ['cbPeck', 'ほっぺにちゅ', 'mouth', 'single', 'ちゅ♡', 'やわらかいくちびるが、頬に、ちゅ、と触れる……'],
      ['cbLook', '上目づかい', 'bust', 'pose', 'ねえ……おやつ、まだ？ ……そんな目で見ても、あげないよ？'],
      ['cbBig', 'おくちの中', 'mouth', 'big', 'おくちの中、見せてあげる♡ ……ころ、ころ'],
      ['cbAsk', 'もうちょっとだけ、舐めてていい？', 'mouth', 'ask', 'もうちょっとだけ、舐めてていい？ ……だめって言われても、舐めたいな♡'],
      ['cbSig', '飼育小屋のおやつ', 'mouth', 'sig'],
      ['cbAlt', 'くちびるをぺろり', 'mouth', 'alt', 'ぺろ♡', '小さな舌が、自分のくちびるを、ぺろりと舐める……'],
      ['cbUlt', '飼育委員のおやつの時間', 'mouth', 'ult', 'みんなー、おやつの時間だよ♡ ……この子のレベル、甘いんだから'],
      ['cbCenter', '飴玉うさぎの飼育委員・とけない飴', 'mouth', 'center', 'もう、おくちから出してあげない♡ ……とけてなくなるまで']
    ]
  },
  // #15 ストッキングの魔法薬学の優等生：ウェブのオーブをストッキングで包んで、網目からノードをこし出す（ウェブ）
  stockingHonor: {
    color: '#9a6ad0', sig: '魔法薬学の実習',
    skills: [
      ['shWand', '杖でつんつん', 'hand', 'atk', ['つん', '姿勢が悪いわ', 'ほら、集中', 'どこを見ているの']],
      ['shRobe', 'ローブの包みこみ', 'bust', 'bind', 'ローブの中に、しまっておくわ。……おとなしく、材料になりなさい'],
      ['shWrap', 'ストッキングでこす', 'foot', 'single', '脱ぎたてよ？ ……ほら、するん', '黒いストッキングの足先の袋に、ウェブのオーブが、するんと包まれる……'],
      ['shToe', 'ストッキングの足先でなでる', 'foot', 'single', 'ほら、つま先', '黒いストッキングのつま先が、胸の上を、すうっとなでていく……'],
      ['shLegs', '脚組み', 'foot', 'pose', '足の裏が見えた？ ……見ていいとは、言っていないけれど'],
      ['shBig', '秘伝のこし', 'foot', 'big', '秘伝のこし方よ。……ぎゅう、と。ほら、出た'],
      ['shAsk', 'わたしのストッキング、もう一回、入る？', 'foot', 'ask', 'わたしのストッキング、もう一回、入る？ ……ぬくもり、まだ残っているわよ'],
      ['shSig', '魔法薬学の実習', 'foot', 'sig'],
      ['shAlt', 'つま先でつつく', 'foot', 'alt', 'つん', '組んだ脚のつま先が、ひざを、つん、とつつく……'],
      ['shUlt', '公開実習', 'foot', 'ult', 'みなさん、よく見ていて。……この人のウェブ、網目でこすと、よく出るの'],
      ['shCenter', 'ストッキングの優等生・ほどけない網目', 'foot', 'center', 'もう、ほどいてあげないわ。……最後の一滴まで、こしてあげる']
    ]
  },
  // #20 でこぴんの陸上部：オーブを指先で、ぴんっ。弾かれた反対側から、雫が飛ぶ（こぼし）
  flickRunner: {
    color: '#7fd8f0', sig: '放課後のトラック',
    skills: [
      ['frKnee', '腿上げ', 'hand', 'atk', ['ほっ♡', 'いち、に！', 'ほら、よけて', 'あは、当たった']],
      ['frGoal', 'ゴールの抱きとめ', 'bust', 'bind', 'ゴール♡ ……つかまえた。息、あがってるよ？'],
      ['frFlick', 'でこぴん', 'hand', 'single', 'ぴんっ♡ ……あはは、ぷるぷるしてる', '引きしぼった指が、左下のオーブのふちに、ぴたりと当てられる……'],
      ['frLick', '舌でぺろ', 'mouth', 'single', 'ぺろ♡', '出したままの舌が、頬を、ぺろりとなでていく……'],
      ['frStretch', 'ストレッチ', 'hand', 'pose', 'んーっ……♡ ……いま、見てたでしょ。指、鳴らしとこっか'],
      ['frBig', '連続でこぴん', 'hand', 'big', '連続でいくよ♡ ……ぴん、ぴん、ぴんっ！'],
      ['frAsk', 'もう一発、いっとく？', 'hand', 'ask', 'もう一発、いっとく？ ……本気のやつ♡'],
      ['frSig', '放課後のトラック', 'hand', 'sig'],
      ['frAlt', '指でつん', 'hand', 'alt', 'つん♡', '人さし指が、おでこを、つん、と押す……'],
      ['frUlt', '陸上部の総がかり', 'hand', 'ult', 'みんなー、集合♡ ……この人、弾くと、いっぱいこぼすんだよ'],
      ['frCenter', 'でこぴんの陸上部・止まらない指', 'hand', 'center', 'もう、弾かなくても、こぼれてるじゃん♡ ……でも、弾くけどね']
    ]
  },
  // #10 ファンサの軽音部アイドル：ファンサ（ハートの手・手招き・指さし）のたびに、EXP が小さなハートになって、彼女の手のひらへ（経験値）
  fanserviceIdol: {
    color: '#f0d070', sig: 'アンコールの嵐',
    skills: [
      ['fiMic', 'マイクでつん', 'hand', 'atk', ['つん♡', 'こっち見て', 'よそ見は、だめ', 'はい、ファンサ']],
      ['fiHug', 'ハグ会', 'bust', 'bind', 'はい、ハグ会の時間♡ ……はがしは、いないよ？'],
      ['fiCall', '手招き', 'hand', 'single', 'こっち、見て♡ ……おいで、おいで', '画面のはしから、白い手がのびてきて、ひらひらと手招きする。EXP が、小さなハートになって浮かび上がる……'],
      ['fiShake', '握手会', 'hand', 'single', 'はい、握手♡', '両手で、ぎゅっと手を包まれる。やわらかくて、あたたかくて、離してくれない……'],
      ['fiHeart', 'ハートの手', 'hand', 'pose', '指で、ハート♡ ……いま、目が合ったよね？'],
      ['fiBig', 'アンコール', 'hand', 'big', 'アンコール、ありがと♡ ……もう一回、ぜんぶちょうだい'],
      ['fiAsk', '最前列、来てくれる？', 'hand', 'ask', '最前列、来てくれる？ ……いちばん近くで、見ててほしいな♡'],
      ['fiSig', 'アンコールの嵐', 'hand', 'sig'],
      ['fiAlt', '指さしウインク', 'hand', 'alt', 'ばーん♡', '指先が、まっすぐこちらを指して、ウインクがひとつ飛んでくる……'],
      ['fiUlt', '全員ファンサ', 'hand', 'ult', 'みんな、いっしょに♡ ……この子、推し変できないようにしちゃお'],
      ['fiCenter', 'ファンサの軽音部アイドル・ガチ恋の最前列', 'hand', 'center', 'もう、わたししか見えないよね♡ ……ぜんぶ、貢いで']
    ]
  },
  // #11 のしかかりの化学部長：濃さの管と 2 つのオーブの上に、ラテックスの胸が、ずっしり。体重をかけるたびに、雫が押し出される（こぼし）
  pressChemist: {
    color: '#2a2030', sig: '最大荷重の実験',
    skills: [
      ['pcPoke', '手袋のつん', 'bust', 'atk', ['反応を見る', 'つん', '……動かないで', '測定中']],
      ['pcHug', 'ラテックスの抱きしめ', 'bust', 'bind', '捕獲。……ラテックスごしでも、体温はわかるでしょう'],
      ['pcPress', '乳圧', 'bust', 'single', '荷重、開始。……ほら、乗せるわよ', '前かがみの胸が、左下の管と 2 つのオーブの上に、ずっしりと乗ってくる……'],
      ['pcLean', 'のしかかり', 'bust', 'single', '……重い？', '黒いラテックスの胸が、顔の上に、ゆっくりとのしかかってくる……'],
      ['pcLift', '胸を持ち上げる', 'bust', 'pose', '……見ているわね。重さは、このくらい。想像できる？'],
      ['pcBig', '最大荷重', 'bust', 'big', '最大荷重。……押し出されるものを、ぜんぶ記録するわ'],
      ['pcAsk', 'もう少し、体重かけていい？', 'bust', 'ask', 'もう少し、体重かけていい？ ……うなずけば、乗せてあげる'],
      ['pcSig', '最大荷重の実験', 'bust', 'sig'],
      ['pcAlt', '白衣のひるがえし', 'bust', 'alt', '……ふふ', '腰に巻いた白衣がひるがえって、黒いつやが、目の前を横切る……'],
      ['pcUlt', '化学部の合同実験', 'bust', 'ult', '全員、観察を。……この被験体、乗せるだけで出すから'],
      ['pcCenter', 'のしかかりの化学部長・押しきる荷重', 'bust', 'center', '実験は、終わらないわ。……下で、ずっと押し出されていなさい']
    ]
  },
  // #12 ぱふぱふのメイド喫茶：2 つのオーブに、胸が交互に、ぱふっ。中身が管へ溶けこんで、果てたときに、ぜんぶ彼女へ（溜めて収穫）
  pafuMaid: {
    color: '#f4a0c8', sig: 'おかわり自由のぱふぱふ',
    skills: [
      ['paMenu', 'メニューでぽふ', 'bust', 'atk', ['ぽふっ♡', 'ご注文は？', 'いらっしゃいませ', 'はい、ぽふ']],
      ['paHug', 'おかえりなさいのハグ', 'bust', 'bind', 'おかえりなさいませ、ご主人さま♡ ……ぎゅーっ、です'],
      ['paPafu', 'ぱふぱふ', 'bust', 'single', 'ぱふっ、ぱふっ♡ ……ご主人さまの中身、ふわふわで溶かしてあげますね', '両手で持った胸が、左下の 2 つのオーブへ、ぱふっ、ぱふっと、交互に弾んでくる……'],
      ['paSpell', 'おいしくなるおまじない', 'bust', 'single', 'おいしくなーれ、おいしくなーれ♡', '指のハートが、胸の前で、くるりと回る。甘い声が、耳に残る……'],
      ['paBow', 'ご奉仕の前かがみ', 'bust', 'pose', 'ご注文、うかがいます♡ ……どこを、見ているんですか？'],
      ['paBig', '特製ぱふぱふ', 'bust', 'big', '特製ぱふぱふ、入りまーす♡ ……ぱふぱふぱふぱふっ'],
      ['paAsk', 'おかわり、ぱふぱふ、いかがですか？', 'bust', 'ask', 'おかわり、ぱふぱふ、いかがですか？ ……いまなら、4 回ぶんです♡'],
      ['paSig', 'おかわり自由のぱふぱふ', 'bust', 'sig'],
      ['paAlt', 'エプロンのひらり', 'bust', 'alt', 'ひらり♡', 'フリルのエプロンが、目の前で、ひらりとめくれて戻る……'],
      ['paUlt', 'メイド喫茶の総出ご奉仕', 'bust', 'ult', 'みんな、ご奉仕の時間ですよ♡ ……このご主人さま、ぱふぱふで、すぐ溶けちゃうんです'],
      ['paCenter', 'ぱふぱふのメイド喫茶・閉店までぱふぱふ', 'bust', 'center', '閉店まで、ずっとぱふぱふです♡ ……溶けたぶんは、ぜんぶ、お会計']
    ]
  },
  // #16 太ももの古文教師：2 つのオーブを、太もものあいだにはさむ。きゅっ、と閉じるたびに、ノードがひとつ押し出される（ウェブ）
  thighSensei: {
    color: '#2a2030', sig: '太ももの補習',
    skills: [
      ['tsFan', '扇でぴしり', 'foot', 'atk', ['ぴしり', 'よそ見は、いけません', 'はい、そこ', '姿勢が悪いですよ']],
      ['tsLap', '正座の膝まくら', 'foot', 'bind', 'さあ、膝まくらです。……頭を、太ももにあずけなさい'],
      ['tsPinch', '太ももではさむ', 'foot', 'single', 'はい、きゅっ。……あらあら、またひとつ、出てきましたね', '正座をくずして、ひざがゆっくり開く。左下の 2 つのオーブが、透けるタイツの太もものあいだに、はさみこまれる……'],
      ['tsRead', '耳もとの朗読', 'mouth', 'single', '……いと、をかし♡', '耳もとで、古い歌が、ゆっくりと読み上げられる。息が、耳にかかる……'],
      ['tsLegs', '脚をくずす', 'foot', 'pose', '足がしびれました。……あら、どこを見ているのです？'],
      ['tsBig', '太ももの手習い', 'foot', 'big', '手習いの時間です。……はい、きゅっ'],
      ['tsAsk', 'もっと、奥まで、はさんでほしいのでしょう？', 'foot', 'ask', 'もっと、奥まで、はさんでほしいのでしょう？ ……言えたら、きゅっ、としてあげます'],
      ['tsSig', '太ももの補習', 'foot', 'sig'],
      ['tsAlt', 'かんざしの房', 'foot', 'alt', 'ふふ', 'かんざしの房飾りが、頬をさらりとなでていく……'],
      ['tsUlt', '古文の特別補習', 'foot', 'ult', 'みなさん、補習を手伝ってください。……この子、太ももを見せると、すぐこぼすのです'],
      ['tsCenter', '太ももの古文教師・ひらかない膝', 'foot', 'center', 'もう、膝は、ひらきません。……ずっと、あいだで、搾られていなさい']
    ]
  },
  // #17 心音の図書委員：堕ち度のハートを、彼女の鼓動に合わせる。重なっているあいだ、ひと打ちごとに、経験値がくみ出される（経験値）
  heartbeatLibrarian: {
    color: '#c8a8f0', sig: '閉館後の心音',
    skills: [
      ['hlBook', '本でぽふ', 'bust', 'atk', ['ぽふ', '……しずかに', '図書室では、おしずかに', 'めっ']],
      ['hlKnit', 'ニットの抱きしめ', 'bust', 'bind', '……つかまえた。ニットの中、あったかいでしょ'],
      ['hlBeat', '心音のポンプ', 'bust', 'single', '聴いて……？ とくん、とくん……', 'ニットの胸もとを指で引っぱって、上目づかい。堕ち度のハートの横に、桃色の大きなハートが、とくん、と灯る……'],
      ['hlRead', '耳もとの音読', 'mouth', 'single', '……つづき、読むね', '耳もとで、小さな声が、ゆっくりと文字を追う。息が、耳をくすぐる……'],
      ['hlPeek', '胸もと見せ', 'bust', 'pose', '……見た？ ……ふふ、見たよね'],
      ['hlBig', '閉館まで', 'bust', 'big', '閉館まで、まだ時間あるよ。……とくん、とくん、って、ふた打ちぶん'],
      ['hlAsk', 'もっと近くで、聴いて……？', 'bust', 'ask', 'もっと近くで、聴いて……？ ……耳、ここにあてて'],
      ['hlSig', '閉館後の心音', 'bust', 'sig'],
      ['hlAlt', 'しおりのこちょこちょ', 'bust', 'alt', 'こちょ', '本のしおりのひもが、首すじを、こちょ、となでていく……'],
      ['hlUlt', '図書委員の読み聞かせ', 'bust', 'ult', 'みんな、しずかにね。……この人、胸の音を聴かせると、ぜんぶ流れてくるの'],
      ['hlCenter', '心音の図書委員・はずれない鼓動', 'bust', 'center', 'もう、ずっと、おんなじ音。……あなたの中身、ぜんぶ、わたしの胸に流れてくる']
    ]
  },
  // #19 糸引きの数学教師：濃さの管の先をつまんで、白いとろみを、糸を引いて長くのばす。のびきった糸を、ちゅるん、とすする（経験値）
  stringSensei: {
    color: '#2a2030', sig: '放課後の特別授業',
    skills: [
      ['ssPoint', '指し棒でつん', 'hand', 'atk', ['はい、そこ', 'つん♡', 'ここ、テストに出ます', 'よそ見しないの']],
      ['ssTutor', '個別指導', 'bust', 'bind', 'はい、個別指導です。……先生のひざの上で、解きましょうね'],
      ['ssString', '糸引き', 'mouth', 'single', 'ほら、こんなにのびる……。ちゅるっ。はい、よくできました', '手袋の指先を、唇で軽くくわえて引き抜く。素手の指先が、濃さの管の先を、ちょん、とつまむ……'],
      ['ssKiss', '答え合わせのキス', 'mouth', 'single', 'はい、正解♡ ……ちゅ', 'くちびるが、おでこに、ちゅ、とふれる。カウベルが、からん、と鳴る……'],
      ['ssLips', '唇に指', 'mouth', 'pose', 'しー……。授業中ですよ？ ……どこを、見ているのかしら'],
      ['ssBig', '特別授業', 'mouth', 'big', '特別授業です♡ ……この糸、何センチのびるか、測りましょう'],
      ['ssAsk', 'この問題、解いてみる？', 'mouth', 'ask', 'この問題、解いてみる？ ……解けたら、ごほうびに、太い糸を引いてあげる'],
      ['ssSig', '放課後の特別授業', 'mouth', 'sig'],
      ['ssAlt', 'チョークのこつん', 'hand', 'alt', 'こつん♡', 'チョークの先が、おでこを、こつん、とつつく。白い粉が、ふわりと舞う……'],
      ['ssUlt', '職員室の合同授業', 'mouth', 'ult', 'みなさん、教材を見てください。……この子、糸がよくのびるんです'],
      ['ssCenter', '糸引きの数学教師・終わらない補習', 'mouth', 'center', '補習は、終わりません。……最後の一滴まで、糸にして、すすってあげます']
    ]
  },
  // #9 胸の天秤の生徒会長【ボス】：2 つのオーブを、左右の胸に乗せて量る。重いほうを、谷間ではさんで没収（レベル／ウェブ）
  bustPresident: {
    color: '#e8e8f4', sig: '生徒会室の天秤',
    skills: [
      ['bpPaper', '書類でぺしっ', 'hand', 'atk', ['ぺしっ', '規則違反です', '静粛に', 'はい、そこまで']],
      ['bpHug', '会長の抱きしめ', 'bust', 'bind', '確保しました。……胸の中で、おとなしくしていてください'],
      ['bpScale', '胸の天秤', 'bust', 'single', '重いほうから、没収します。……規則ですので', '腕を組んで、胸を持ち上げる。左下の 2 つのオーブが、左右の胸の上に、ひとつずつ乗せられる……'],
      ['bpVote', '指先の採決', 'hand', 'single', '賛成多数。……可決です', '白い指先が、目の前で、すっと上がる。視線が、指から離れない……'],
      ['bpArms', '腕組み', 'bust', 'pose', '何か、ご意見は？ ……どこを見て、おっしゃっているのかしら'],
      ['bpBig', '生徒会の決定', 'bust', 'big', '生徒会の決定です。……ただちに、没収します'],
      ['bpAsk', '公平に、両方とも、いただいてもよろしいかしら？', 'bust', 'ask', '公平に、両方とも、いただいてもよろしいかしら？ ……ご同意を'],
      ['bpSig', '生徒会室の天秤', 'bust', 'sig'],
      ['bpAlt', '飾り緒のひと撫で', 'bust', 'alt', '失礼', '金の飾り緒が、頬をさらりとなでていく……'],
      ['bpUlt', '全校集会', 'bust', 'ult', '全校のみなさん、ご覧ください。……この方は、量られるだけで、差し出します'],
      ['bpCenter', '胸の天秤の生徒会長・終わらない没収', 'bust', 'center', 'もう、量るまでもありません。……ぜんぶ、生徒会の預かりです']
    ]
  },
  // #18 ほぐし蹴りの水泳部（名前は仮）：もみほぐしで「ほぐれ」のハートを灯し、金的で、ハートごと雫にしてこぼす（こぼし。もみほぐし・金的に特化）
  kneadKickSwimmer: {
    color: '#e8eef8', sig: 'プールサイドのほぐし蹴り',
    skills: [
      ['ksSplash', '水しぶき', 'foot', 'atk', ['ばしゃっ♡', 'えいっ', 'ほら、つめたい？', 'よそ見、だめだよ']],
      ['ksTurn', 'ターンの抱きつき', 'foot', 'bind', 'つかまえた♡ ……ターンの練習、つきあってよ。脚、はなさないから'],
      ['ksKnead', 'もみほぐし', 'hand', 'single', 'もみもみ……はい、ほぐれた♡', '両手が、左下の 2 つのオーブへのびる。外側から、ぎゅっ、ぎゅっ、ともみほぐされる……'],
      ['ksKick', '蹴り上げ', 'foot', 'single', 'じゃあ……えいっ！', '長い脚が、すっと後ろへ引かれる。白いニーハイのつま先が、ねらいを定める……'],
      ['ksStretch', 'ストレッチ', 'foot', 'pose', 'んーっ……♡ ……いま、脚、見てたでしょ'],
      ['ksBig', 'ほぐし蹴り', 'foot', 'big', 'もみもみ……からの、えいっ！ ……あはは、いい音♡'],
      ['ksAsk', 'ほぐれたところ、蹴ってほしい？', 'foot', 'ask', 'ほぐれたところ、蹴ってほしい？ ……言えたら、思いっきりいくよ♡'],
      ['ksSig', 'プールサイドのほぐし蹴り', 'foot', 'sig'],
      ['ksAlt', 'サンバイザーのつば', 'hand', 'alt', 'こつん♡', '水色のサンバイザーのつばが、おでこに、こつんと当たる……'],
      ['ksUlt', '水泳部の合同練習', 'foot', 'ult', 'みんなー、練習はじめるよ。……この人、もむとすぐこぼすから、蹴り放題'],
      ['ksCenter', 'ほぐし蹴りの水泳部・終わらないインターバル', 'foot', 'center', 'もんで、蹴って、もんで、蹴って。……インターバル、ずっとつづくよ♡']
    ]
  },
  // #20 懐であたためる狐巫女：ウェブのオーブを、巫女装束の懐に抱き入れて、あたためる。溶けたノードは、果てたときに、ぜんぶ彼女へ（溜めて収穫）
  bosomMiko: {
    color: '#f0f0f8', sig: '懐のお守り',
    skills: [
      ['bmWand', '大幣でさらさら', 'bust', 'atk', ['さらさら♡', 'はらいたまえ～', 'えいっ、お祓い', 'じっとしててね']],
      ['bmSleeve', '袖の包みこみ', 'bust', 'bind', 'つかまえた♡ ……袖の中、あったかいでしょ。神さまの言うことは、聞くものだよ'],
      ['bmBosom', '懐のぬくもり', 'bust', 'single', 'ほら、あったかいでしょ♡ ……あなたのウェブ、ありがたーく溶かしてあげる', '巫女装束の胸もとを、両手で少し開いて「おいで」。左下のウェブのオーブが、懐へ、すぽっと抱き入れられる……'],
      ['bmKiss', 'お祓いの口づけ', 'mouth', 'single', 'ちゅっ♡ ……はい、お祓い', '紅の線の顔が近づいて、額に、やわらかい口づけが落ちる……'],
      ['bmOpen', '胸もとを開く', 'bust', 'pose', 'ここ、あったかいんだよ？ ……入りたそうな顔、してる'],
      ['bmBig', 'ありがたい抱擁', 'bust', 'big', 'ありがたーい抱擁だよ♡ ……ぎゅうっ。ほら、ひとつ溶けた'],
      ['bmAsk', 'もっと、奥まで入っておく？', 'bust', 'ask', 'もっと、奥まで入っておく？ ……いいよ、神さまがゆるしてあげる♡'],
      ['bmSig', '懐のお守り', 'bust', 'sig'],
      ['bmAlt', '狐の耳のぴこぴこ', 'bust', 'alt', 'ぴこっ♡', '白い狐の耳が、目の前で、ぴこぴこと動く……'],
      ['bmUlt', '狐巫女の大祓', 'bust', 'ult', 'みんな、集まって。……この人、懐に入れると、すぐ溶けるんだよ'],
      ['bmCenter', '懐であたためる狐巫女・出られない懐', 'bust', 'center', 'もう、出なくていいよ。……ずっと、懐の中で、とろとろになってて♡']
    ]
  },
  // #21 太もも挟みの冒険部（名前は仮）：濃さの管を、太ももで左右からはさんで、きゅっ、と締める。締めるたびに濃くなって、果てたときの上乗せは彼女へ（溜めて収穫）
  thighClampAdventurer: {
    color: '#f0c850', sig: '冒険部の太もも固め',
    skills: [
      ['taGauntlet', '籠手でごつん', 'foot', 'atk', ['ごつん', '脇があまい', 'ふっ', '構えが、なっていないな']],
      ['taCape', 'マントの包みこみ', 'foot', 'bind', 'つかまえた。……マントの中で、じっとしていろ。逃がす気はない'],
      ['taClamp', '太もも挟み', 'foot', 'single', 'きゅっ……。ほら、太もものあいだで、どんどん濃くなってる', 'マントを払って、脚を組みかえる。左下の濃さの管が、太もものあいだに、むにっとはさみこまれる……'],
      ['taFace', '太ももで顔をはさむ', 'foot', 'single', 'どうだ。……息、できるか？', 'ニーハイの食いこんだ太ももが、左右から、顔をはさみこむ……'],
      ['taCross', '脚の組みかえ', 'foot', 'pose', '……見ていたな。かまわない。見せているんだ'],
      ['taBig', '締めつけ', 'foot', 'big', 'もう少し、強くいくぞ。……きゅっ、きゅっ'],
      ['taAsk', 'もっと、きつく締めてほしい？', 'foot', 'ask', 'もっと、きつく締めてほしい？ ……正直に言えたら、そうしてやる'],
      ['taSig', '冒険部の太もも固め', 'foot', 'sig'],
      ['taAlt', 'マントのひるがえり', 'foot', 'alt', 'ばさっ', '白いマントが、目の前で、ばさりとひるがえる……'],
      ['taUlt', '冒険部の実地訓練', 'foot', 'ult', '全員、見ておけ。……こいつは、太ももを締めるだけで、いくらでも濃くなる'],
      ['taCenter', '太もも挟みの冒険部・ひらかない太もも', 'foot', 'center', 'もう、ひらく気はない。……あいだで、濃くなりつづけろ']
    ]
  },
  // #22 リフティングの臨海ギャル：2 つのオーブを、素足の甲で、ぽーん、ぽーんとはずませる。はずむたびに雫。3 段目は、胸でトラップ（こぼし）
  liftGal: {
    color: '#a06a48', sig: '浜辺のリフティング',
    skills: [
      ['lgSand', '砂かけ', 'foot', 'atk', ['えいっ♡', 'あはは、砂まみれ', 'ほらほら', 'よそ見すんなし']],
      ['lgHoodie', 'パーカーの抱きつき', 'bust', 'bind', 'つーかまえた♡ ……パーカーの中、入れたげる。あったかいっしょ'],
      ['lgLift', 'リフティング', 'foot', 'single', 'ぽーん、ぽーん♡ ……あはは、ぷるっぷる。ほら、こぼれてる、ざこ', '素足のつま先が、とん、とんと砂を叩く。左下のオーブが、足の甲に乗せられて、ぽーんと蹴り上げられる……'],
      ['lgSole', '足の裏でぎゅ', 'foot', 'single', 'ぎゅ～♡ ……足の裏、すきっしょ', '砂のついた素足の裏が、目の前いっぱいに押しあてられる……'],
      ['lgShow', '足の裏見せ', 'foot', 'pose', 'ほら、足の裏。……めっちゃ見んじゃん、ウケる'],
      ['lgBig', 'ビーチリフティング', 'foot', 'big', 'いくよー♡ ぽん、ぽん、ぽん、ぽーん！'],
      ['lgAsk', 'もっと遊んでほしい？', 'foot', 'ask', 'もっと遊んでほしい？ ……いいよ、胸まで上げたげる♡'],
      ['lgSig', '浜辺のリフティング', 'foot', 'sig'],
      ['lgAlt', 'サングラスのきらり', 'bust', 'alt', 'きらっ♡', '胸もとの丸いサングラスが、日ざしを、きらりとはね返す……'],
      ['lgUlt', '浜辺のビーチバレー', 'foot', 'ult', 'みんなー、ボールあるよー。……こいつの、ぷるぷるのやつ♡'],
      ['lgCenter', 'リフティングの臨海ギャル・落ちないボール', 'foot', 'center', 'ずーっと、落とさないかんね。……こぼれるのは、中身だけ♡']
    ]
  }
};

export const ACADEMY_IDS = Object.keys(ACADEMY_TABLE);
export const isAcademyGirl = (id) => Boolean(ACADEMY_TABLE[id]);
/** ステージのボス（enemies.js で boss。ステージができたら、最後の階にだけ出る。いまは、技の回想・模擬戦から） */
export const ACADEMY_BOSS = 'bustPresident';

// 名前と、チャームポイント（enemies.js。ステージ 7 ＝サキュバス学園。ステージは、まだ無い：いまは技の回想から見る）
//   チャームポイントは、看板の技で使う部位（ドット絵の設計 data/academyGirlDesigns.js の attr と同じ）
export const ACADEMY_ENEMY = {
  hipSwayDancer: ['腰振りの舞姫', 'hip', ['hip']],
  brushSensei: ['淫紋の書道教師', 'mouth', ['mouth', 'hand']],
  cleavageWitch: ['谷間の魔女', 'bust', ['bust']],
  kissmarkCheer: ['キスマークの応援団長', 'mouth', ['mouth', 'bust']],
  toeGymnast: ['足指の新体操部', 'foot', ['foot']],
  padlockMaid: ['南京錠の地雷メイド', 'hand', ['bust', 'hand']],
  heartHandsMaid: ['ハートのお手々のメイド', 'hand', ['bust', 'hand']],
  hipDropNurse: ['ヒップドロップの保健の先生', 'hip', ['bust', 'hip']],
  lickClerk: ['舐めあげの購買部', 'mouth', ['mouth', 'bust']],
  candyBunny: ['飴玉うさぎの飼育委員', 'mouth', ['mouth', 'bust']],
  stockingHonor: ['ストッキングの魔法薬学の優等生', 'foot', ['bust', 'foot']],
  flickRunner: ['でこぴんの陸上部', 'hand', ['hand', 'mouth']],
  fanserviceIdol: ['ファンサの軽音部アイドル', 'hand', ['bust', 'hand']],
  pressChemist: ['のしかかりの化学部長', 'bust', ['bust']],
  pafuMaid: ['ぱふぱふのメイド喫茶', 'bust', ['bust']],
  thighSensei: ['太ももの古文教師', 'foot', ['foot']],
  heartbeatLibrarian: ['心音の図書委員', 'bust', ['bust']],
  stringSensei: ['糸引きの数学教師', 'mouth', ['mouth', 'hand']],
  bustPresident: ['胸の天秤の生徒会長', 'bust', ['bust', 'hand']],
  kneadKickSwimmer: ['ほぐし蹴りの水泳部', 'hand', ['hand', 'foot']],          // 名前は仮（ユーザーが決める）
  bosomMiko: ['懐であたためる狐巫女', 'bust', ['bust']],
  thighClampAdventurer: ['太もも挟みの冒険部', 'foot', ['foot']],            // 名前は仮（ユーザーが決める）
  liftGal: ['リフティングの臨海ギャル', 'foot', ['foot', 'bust']]
};

// 表の型のままでは合わない技の数値（stage5Girls.js の NUMS_OVERRIDE に足す）。看板を始める技は、予告 1 ターン（windup）
export const ACADEMY_NUMS_OVERRIDE = {
  hdSway: { mpRate: 0.02, range: 3, evade: 0, windup: true },     // 腰振りの舞（3 マス・予告）
  hdOnce: { mpRate: 0.04, range: 2, evade: 0.1 },                 // 腰の一振り（すぐ、ひと振り）
  brCrest: { mpRate: 0.02, range: 4, evade: 0.1, windup: true },  // 淫紋のひと筆（筆に墨をふくませる予告）
  cwSink: { mpRate: 0.02, range: 3, evade: 0.1, windup: true },   // 谷間の夜（胸もとをつまむ予告）
  kcMark: { mpRate: 0.02, range: 4, evade: 0.1, windup: true },   // 吸い口のキス（投げキッスなら 4 マス。予告）
  tgPick: { mpRate: 0.02, range: 1, evade: 0, windup: true },     // 足指つまみ（となり。離れればよけられる）
  pkLock: { mpRate: 0.02, range: 3, evade: 0.1, windup: true },   // 愛の南京錠（錠をちらつかせる予告）
  hhHands: { mpRate: 0.02, range: 3, evade: 0.1, windup: true },  // ハートのお手々（両手でハートを作る予告）
  hnDrop: { mpRate: 0.03, range: 1, evade: 0, windup: true },     // ヒップドロップ（となり。予告のあいだに離れれば、空振り）
  lcLick: { mpRate: 0.02, range: 1, evade: 0, windup: true },     // 舐めあげ（となり。舌をゆっくり出す予告）
  cbCandy: { mpRate: 0.02, range: 1, evade: 0, windup: true },    // 飴玉（となり。口をあーんと開ける予告）
  shWrap: { mpRate: 0.02, range: 3, evade: 0.1, windup: true },   // ストッキングでこす（3 マス。脚を組みかえる予告）
  frFlick: { mpRate: 0.02, range: 1, evade: 0, windup: true },    // でこぴん（となり。指を引きしぼる予告）
  fiCall: { mpRate: 0.02, range: 6, evade: 0 },                   // 手招き（予告なし。見えていれば届く）
  pcPress: { mpRate: 0.03, range: 1, evade: 0, windup: true },    // 乳圧（となり。胸を下から持ち上げる予告）
  paPafu: { mpRate: 0.02, range: 1, evade: 0, windup: true },     // ぱふぱふ（となり。胸を両手で持って、ゆらす予告）
  tsPinch: { mpRate: 0.02, range: 1, evade: 0, windup: true },    // 太ももではさむ（となり。ひざをゆっくり開く予告）
  hlBeat: { mpRate: 0.02, range: 5, evade: 0.1, windup: true },   // 心音のポンプ（5 マス。ニットの胸もとを引っぱる予告）
  ssString: { mpRate: 0.02, range: 1, evade: 0, windup: true },   // 糸引き（となり。手袋の指先を、唇で引き抜く予告）
  bpScale: { mpRate: 0.02, range: 4, evade: 0.1, windup: true },  // 胸の天秤（4 マス。腕を組んで、胸を持ち上げる予告）
  ksKnead: { mpRate: 0.02, range: 1, evade: 0 },                  // もみほぐし（となり。予告なし：いまのもみほぐしと同じ）
  ksKick: { mpRate: 0.03, range: 1, evade: 0, windup: true },     // 蹴り上げ（となり。脚を後ろへ引く予告。離れれば、空振り）
  bmBosom: { mpRate: 0.02, range: 1, evade: 0, windup: true },    // 懐のぬくもり（となり。胸もとを開いて「おいで」の予告）
  taClamp: { mpRate: 0.02, range: 1, evade: 0, windup: true },    // 太もも挟み（となり。脚を組みかえる予告）
  lgLift: { mpRate: 0.02, range: 1, evade: 0, windup: true }      // リフティング（となり。つま先で、とん、とんの予告）
};

// 看板の技は、チャームポイントの一枚絵を出さずに、HUD に直接（data/strikeFx.js の SKILL_OWN に足す。型は 'hud'）
export const ACADEMY_SKILL_OWN = {
  hdSway: 'hud', hdOnce: 'hud', brCrest: 'hud', cwSink: 'hud', kcMark: 'hud', tgPick: 'hud', pkLock: 'hud',
  hhHands: 'hud', hnDrop: 'hud', lcLick: 'hud', cbCandy: 'hud', shWrap: 'hud', frFlick: 'hud',
  fiCall: 'hud', pcPress: 'hud', paPafu: 'hud', tsPinch: 'hud', hlBeat: 'hud', ssString: 'hud',
  bpScale: 'hud', ksKnead: 'hud', ksKick: 'hud', bmBosom: 'hud', taClamp: 'hud', lgLift: 'hud'
};

// 技 → その技で出すコマ（data/motions.js の SKILL_MOTIONS に足す。絵が無いコマは、近いコマで出る：main.js の ANIM_FALLBACK）
//   依頼文の見出し（data/academyGirlDesigns.js の labels）と同じ対応（2026-12-19 に 18 人ぶん合わせた）：
//     看板を始める技・得意技・必殺 → skill_signature（看板のコマ）／見せる技 → skill_tell（予告と同じ形）／一撃 → その子の技のコマ（skill_hip・skill_kiss など）
export const ACADEMY_SKILL_MOTIONS = {
  hdSway: 'skill_signature', hdBig: 'skill_signature', hdSig: 'skill_signature', hdOnce: 'skill_hip', hdBack: 'skill_tell',
  brCrest: 'skill_signature', brBig: 'skill_signature', brSig: 'skill_signature', brMark: 'skill_cast', brTongue: 'skill_tell',
  cwSink: 'skill_signature', cwBig: 'skill_signature', cwSig: 'skill_signature', cwHug: 'skill_signature', cwHat: 'skill_tell',
  kcMark: 'skill_signature', kcSig: 'skill_signature', kcKiss: 'skill_kiss', kcBlow: 'skill_kiss', kcBig: 'skill_kiss',
  tgPick: 'skill_signature', tgBig: 'skill_signature', tgSig: 'skill_signature', tgSole: 'skill_stomp', tgY: 'skill_tell',
  pkLock: 'skill_signature', pkSig: 'skill_signature', pkBig: 'skill_cast',
  hhHands: 'skill_signature', hhBig: 'skill_signature', hhSig: 'skill_signature', hhHug: 'skill_carry', hhPose: 'skill_tell',
  hnDrop: 'skill_signature', hnBig: 'skill_signature', hnSig: 'skill_signature', hnBump: 'skill_hip', hnShow: 'skill_tell',
  lcLick: 'skill_signature', lcBig: 'skill_signature', lcSig: 'skill_signature', lcTaste: 'skill_kiss', lcLips: 'skill_tell',
  cbCandy: 'skill_signature', cbBig: 'skill_signature', cbSig: 'skill_signature', cbPeck: 'skill_kiss',
  shWrap: 'skill_signature', shBig: 'skill_signature', shSig: 'skill_signature', shToe: 'skill_stomp', shLegs: 'skill_tell',
  frFlick: 'skill_signature', frBig: 'skill_signature', frSig: 'skill_signature', frLick: 'skill_kiss',
  fiCall: 'skill_signature', fiBig: 'skill_signature', fiSig: 'skill_signature', fiHeart: 'skill_tell', fiAlt: 'skill_cast',
  pcPress: 'skill_signature', pcLean: 'skill_signature', pcBig: 'skill_signature', pcSig: 'skill_signature', pcLift: 'skill_tell',
  paPafu: 'skill_signature', paBig: 'skill_signature', paSig: 'skill_signature', paSpell: 'skill_cast', paBow: 'skill_tell',
  tsPinch: 'skill_signature', tsBig: 'skill_signature', tsSig: 'skill_signature', tsRead: 'skill_breath', tsLegs: 'skill_tell',
  hlBeat: 'skill_signature', hlBig: 'skill_signature', hlSig: 'skill_signature', hlRead: 'skill_breath', hlPeek: 'skill_tell',
  ssString: 'skill_signature', ssBig: 'skill_signature', ssSig: 'skill_signature', ssKiss: 'skill_kiss', ssLips: 'skill_tell',
  bpScale: 'skill_signature', bpBig: 'skill_signature', bpSig: 'skill_signature', bpVote: 'skill_cast', bpArms: 'skill_tell',
  ksKnead: 'skill_signature', ksBig: 'skill_signature', ksSig: 'skill_signature', ksKick: 'skill_stomp', ksStretch: 'skill_tell',
  bmBosom: 'skill_signature', bmBig: 'skill_signature', bmSig: 'skill_signature', bmKiss: 'skill_kiss', bmOpen: 'skill_tell',
  taClamp: 'skill_signature', taBig: 'skill_signature', taSig: 'skill_signature', taFace: 'skill_signature', taCross: 'skill_tell',
  lgLift: 'skill_signature', lgBig: 'skill_signature', lgSig: 'skill_signature', lgSole: 'skill_signature', lgShow: 'skill_tell'
};

// ---- しくみの数値（balance の girls に足す）。数値は仮。強めにしてあるのは、ここ（看板）だけ ----
//   1 つぶん：こぼれの 1 つぶん（主人公のいまのレベルの 0.5% の段数。battle/combatSpill.js の spillLevels）
//   hipSwayDancer：swayTurns 揺れるターン・swayR 離れると止まるマス・swayDrops 1 回でこぼれる数 [少, 多]・finalDrops 決めの一振りの数・finalNodes 決めの一振りのノード・askTurns 誘いでのびるターン
//   brushSensei：strokes 完成までの画数・strokeEvery 何ターンに 1 画・crestR 書けるマス（見えていること）・strokeDensity 1 画の濃さ・nodeEvery 何画ごとに、溶けこむノード +1・
//     harvestMul 完成した紋で果てたときの吸われる量・dryTurns 書きかけが乾くターン・bigStrokes 一筆入魂の画数
//   cleavageWitch：sinkTurns 沈んでいるターン・levels 深さごとの、1 ターンに溶けるレベル（1 つぶんの何倍か）・deepEvery 何ターンごとに 1 段深く・smallTurns 浮かんだあと、小さく見えるターン（見た目だけ）
//   kissmarkCheer：markMax キスマークの上限（2 つのオーブで）・fadeTurns 薄れて消えるターン・suck レベルのオーブの跡 1 つが、1 ターンに吸う経験値（1 つぶんの何倍か）・
//     nodeEvery ウェブのオーブの跡が、何ターンに 1 つノードを吸うか・bigMarks キスの雨・askMarks 誘い
//   toeGymnast：pullTurns 1 つ抜くのにかかるターン・pickMax 抜き取る上限（続くのは pullTurns × pickMax ターン）・leaveR 離れると戻るマス
//   padlockMaid：lockTurns 錠のターン・leakR 鍵を回しに来るマス・leakEvery 何ターンに 1 回・leak 1 回で漏れる経験値（1 つぶんの何倍か）・leakDensity そのときの濃さ・
//     heldSec 拘束の中で、底についたまま何秒であけるか・heldDensity その毎秒の濃さ・askFall 誘いを受けたときの堕ち度
//   heartHandsMaid：handsTurns 手が待つターン・pokeDensity 1 回つつく濃さ・catchMul 手の中で果てたときの吸われる量・askTurns 誘いでのびるターン・askDensity 誘いを受けたときの濃さ・bigPokes お手々でご奉仕の回数
//   hipDropNurse：dropDrops どすんでこぼれる数 [少, 多]・dropNodes どすんのノード・sitTurns 座っているターン・sitDrops ぐりぐり 1 回の数・leaveR 離れると、どくマス・dropEvery 次のどすんまでのターン
//   lickClerk：lickEvery 段ごとの、何ターンに 1 回・lick 1 回で舐めとる経験値（1 つぶんの何倍か）・stageMul 段ごとの倍率・densityK 濃さの倍率 1 つぶんで、どれだけ増えるか・densityCap その上限・
//     lickDensity 舐めあげの濃さ・stageEvery 何回で 1 段速くなるか・lickMax おなかいっぱいになる回数・waitTurns となりにいないまま待つターン・bigLicks 味見の時間・askLicks 誘い
//   candyBunny：candyTurns ふくんでいるターン・roll 1 回転がして溶けるレベル（1 つぶんの何倍か）・leaveR 離れると出すマス・smallTurns 出したあと、小さく見えるターン（見た目だけ）・askTurns 誘いでのびるターン・bigRolls おくちの中
//   stockingHonor：wringEvery 何ターンに 1 回絞るか・wringMax 絞る回数（1 回でノード 1 つ）・leaveR 離れると、ほどけるマス
//   fanserviceIdol：fanEvery 何ターンに 1 回ファンサ・fan 1 回で吸い寄せる経験値（1 つぶんの何倍か）・oshiMax 推し度の上限・oshiMul 推し度 1 つの倍率・coolEvery 何ターンで 1 つ冷めるか・
//     fanR 届くマス（見えていること）・askOshi 誘いの推し度・bigFans アンコールの回数
//   pressChemist：stages 体重をかける段・finalNodes 押しきったときのノード・leaveR 離れると持ち上がるマス・bigStages 最大荷重の段・pressEvery 次に乗せるまでのターン（こぼれる雫は、段の数）
//   pafuMaid：pafuTurns 続けるターン・perTurn 1 ターンの回数・pafuDensity 1 回の濃さ・pafuMul 1 回で増える、果てたときの吸われる量・mulCap その上限・nodeEvery 何回ごとに、溶けこむノード +1・nodeMax その上限・
//     keepTurns やめたあと、溶けこんだぶんが残るターン・leaveR 離れると、やめるマス・bigPafu 特製ぱふぱふ・askPafu 誘い
//   thighSensei：pinchEvery 何ターンに 1 回閉じるか・pinchMax 閉じる回数（1 回でノード 1 つ）・trickle 1 回で伝う経験値（1 つぶんの何倍か）・leaveR 離れると、ひざを開くマス・askExtra 誘いでのびる回数
//   heartbeatLibrarian：syncTurns 重なるまでのターン・beatTurns 重なっているターン・beat ひと打ちでくむ経験値（1 つぶんの何倍か）・fallMul 堕ち度 1 段の倍率・driftTurns 見えないと外れるターン・
//     beatR 届くマス・askTurns 誘いでのびるターン・bigBeats 閉館まで
//   stringSensei：pullTurns 手袋をはめなおすまでのターン・stringEvery 何ターンに 1 本・slurp 1 本ですする経験値（1 つぶんの何倍か）・densityK 濃さの倍率 1 つぶんで、どれだけ増えるか・densityCap その上限・
//     slurpDensity つまむ濃さ・snapR 離れると切れるマス・askMul 誘いの太い糸
//   bustPresident：seizeEvery 何ターンに 1 回没収・seizeMax 没収の回数・seize 1 回で搾るレベル（1 つぶんの何倍か）・evenK 釣り合っているときの倍率・evenBand 釣り合いとみなす差（割合）・
//     tightMax 締めつけの段・tightMul 段ごとの没収の倍率・rageEvery ボスの体力が半分を切ったあとの間隔（おろさない）・scaleR 量れるマス（見えていること）・unseenTurns 見えないまま、何ターンでおろすか
//   kneadKickSwimmer：heartMax ほぐれのハートの上限・heartTurns ハートが消えるまでのターン（もまれるたびに数え直し）・heartDrops ハート 1 つで増える雫・nodeEvery ハート何個で、ノードの雫 +1・
//     acheAdd ほぐし蹴りのあとの「じんじん」がのびる歩数・kickEvery 金的の間隔（ふつうは balance の kick.cooldown）・stackAdd もみほぐしを重ねられる数の上乗せ・askFall 誘いを受けたときの堕ち度
//   bosomMiko：bosomTurns 抱いているターン・meltEvery 何ターンに 1 つ溶けるか・meltMax その上限・harvestMul 懐の中（溶けたぶんが残っているあいだ）で果てたときの吸われる量・
//     keepTurns 出たあと、溶けたぶんが残るターン・leaveR 離れると、懐から出るマス・bigMelt ありがたい抱擁・askMelt 誘い
//   thighClampAdventurer：clampTurns はさんでいるターン（1 ターンに 1 回締める）・clampDensity 1 回の濃さ・stageEvery 何回で 1 段強くなるか・stageMax 段の上限・stageMul 段ごとの濃さの倍率・
//     clampMul 1 回で増える、果てたときの上乗せ・mulCap その上限（上乗せのぶんは、彼女へ）・leaveR 離れると、ひらくマス・bigClamps 締めつけ・askClamps 誘い
//   liftGal：liftTurns はずませるターン・perTurn 1 ターンの回数・bounceDrops 1 回でこぼれる数・stageEvery 何回で 1 段高くなるか（3 段まで）・trapNodes 胸でトラップしたときのノード・leaveR 離れると、返すマス・bigBounces ビーチリフティング
//   flickRunner：flickDrops 1 回でこぼれる数 [少, 多]・bigEvery 何回目ごとに本気か・bigNodes 本気のノード・stageEvery 何回で 1 段強くなるか（段ごとに雫 +1）・flickMax 弾く回数・waitTurns となりにいないまま待つターン・bigFlicks 連続でこぴん
export const ACADEMY_GIRL_CFG = {
  hipSwayDancer: { body: { hip: true, bounce: 'back' }, kit: { swayTurns: 4, swayR: 4, swayDrops: [1, 2], finalDrops: 2, finalNodes: 1, askTurns: 2 } },
  brushSensei: { body: { bust: true }, kit: { strokes: 5, strokeEvery: 2, crestR: 6, strokeDensity: 8, nodeEvery: 2, harvestMul: 1.5, dryTurns: 12, bigStrokes: 2 } },
  cleavageWitch: { body: { bust: true, bounce: 'front' }, kit: { sinkTurns: 5, levels: [0.6, 1, 1.5], deepEvery: 2, smallTurns: 8 } },
  kissmarkCheer: { body: { bust: true }, kit: { markMax: 4, fadeTurns: 8, suck: 0.2, nodeEvery: 4, bigMarks: 2, askMarks: 2 } },
  toeGymnast: { kit: { pullTurns: 2, pickMax: 3, leaveR: 3 } },
  padlockMaid: { body: { bust: true }, kit: { lockTurns: 10, leakR: 4, leakEvery: 2, leak: 0.5, leakDensity: 6, heldSec: 8, heldDensity: 3, askFall: 0.5 } },
  heartHandsMaid: { body: { bust: true }, kit: { handsTurns: 6, pokeDensity: 6, catchMul: 1.4, askTurns: 4, askDensity: 20, bigPokes: 2 } },
  hipDropNurse: { body: { bust: true, hip: true, bounce: 'back' }, kit: { dropDrops: [3, 4], dropNodes: 1, sitTurns: 2, sitDrops: 1, leaveR: 1, dropEvery: 4 } },
  lickClerk: { body: { bust: true }, kit: { lickEvery: [2, 2, 1], lick: 0.3, stageMul: [1, 1.3, 1.6], densityK: 0.5, densityCap: 1.5, lickDensity: 4, stageEvery: 2, lickMax: 7, waitTurns: 3, bigLicks: 2, askLicks: 2 } },
  candyBunny: { body: { bust: true }, kit: { candyTurns: 4, roll: 0.8, leaveR: 3, smallTurns: 8, askTurns: 2, bigRolls: 2 } },
  stockingHonor: { body: { bust: true }, kit: { wringEvery: 2, wringMax: 3, leaveR: 4 } },
  flickRunner: { kit: { flickDrops: [1, 2], bigEvery: 3, bigNodes: 1, stageEvery: 2, flickMax: 6, waitTurns: 3, bigFlicks: 3 } },
  fanserviceIdol: { body: { bust: true }, kit: { fanEvery: 2, fan: 0.25, oshiMax: 5, oshiMul: 1.2, coolEvery: 8, fanR: 7, askOshi: 2, bigFans: 2 } },
  pressChemist: { body: { bust: true, bounce: 'front' }, kit: { stages: 3, finalNodes: 1, leaveR: 1, bigStages: 2, pressEvery: 5 } },
  pafuMaid: { body: { bust: true, bounce: 'front' }, kit: { pafuTurns: 8, perTurn: 2, pafuDensity: 3, pafuMul: 0.03, mulCap: 0.6, nodeEvery: 6, nodeMax: 3, keepTurns: 8, leaveR: 1, bigPafu: 4, askPafu: 4 } },
  thighSensei: { kit: { pinchEvery: 2, pinchMax: 3, trickle: 0.4, leaveR: 1, askExtra: 1 } },
  heartbeatLibrarian: { body: { bust: true }, kit: { syncTurns: 2, beatTurns: 6, beat: 0.3, fallMul: 1.15, driftTurns: 2, beatR: 6, askTurns: 3, bigBeats: 2 } },
  stringSensei: { body: { bust: true }, kit: { pullTurns: 8, stringEvery: 2, slurp: 0.5, densityK: 0.5, densityCap: 1.5, slurpDensity: 5, snapR: 3, askMul: 1.6 } },
  bustPresident: { body: { bust: true, bounce: 'front' }, kit: { seizeEvery: 3, seizeMax: 3, seize: 1.5, evenK: 0.5, evenBand: 0.06, tightMax: 3, tightMul: 1.25, rageEvery: 2, scaleR: 6, unseenTurns: 4 } },
  kneadKickSwimmer: { kit: { heartMax: 4, heartTurns: 6, heartDrops: 1, nodeEvery: 2, acheAdd: 2, kickEvery: 4, stackAdd: 1, askFall: 0.4 } },
  bosomMiko: { body: { bust: true, bounce: 'front' }, kit: { bosomTurns: 6, meltEvery: 2, meltMax: 3, harvestMul: 1.2, keepTurns: 8, leaveR: 3, bigMelt: 1, askMelt: 2 } },
  thighClampAdventurer: { kit: { clampTurns: 8, clampDensity: 6, stageEvery: 3, stageMax: 3, stageMul: 1.25, clampMul: 0.04, mulCap: 0.3, leaveR: 1, bigClamps: 2, askClamps: 2 } },
  liftGal: { body: { bust: true }, kit: { liftTurns: 6, perTurn: 2, bounceDrops: 1, stageEvery: 4, trapNodes: 1, leaveR: 1, bigBounces: 4 } }
};

// 絵が届くまで、似た子の絵を借りる（data/girlLooks.js）。届いたら、その子の行を消す（髪型は a・b：public/assets/sprites/<ID>.a.png）
export const ACADEMY_ART = {
  hipSwayDancer: 'fallenDancer',
  brushSensei: 'seniorWitch',
  cleavageWitch: 'witchSuccubus',
  kissmarkCheer: 'nigiIdol',
  toeGymnast: 'soleImp',
  padlockMaid: 'jitoMaid',
  heartHandsMaid: 'skirtMaid',
  hipDropNurse: 'nurseImp',
  lickClerk: 'lickOnee',
  candyBunny: 'scentBunny',
  stockingHonor: 'prefect',
  flickRunner: 'squatBunny',
  fanserviceIdol: 'bellGirl',
  pressChemist: 'latexDoll',
  pafuMaid: 'nekoMaid',
  thighSensei: 'hoseOnee',
  heartbeatLibrarian: 'dropoutMage',
  stringSensei: 'milkMama',
  bustPresident: 'secretarySucc',
  kneadKickSwimmer: 'thighBunny',
  bosomMiko: 'bustFox',
  thighClampAdventurer: 'fallenPaladin',
  liftGal: 'goldBikini'
};
