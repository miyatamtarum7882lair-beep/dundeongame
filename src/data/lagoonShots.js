// File: src/data/lagoonShots.js
// 花ひらく水の都の 15 人の、リアルタイムの遠距離攻撃（2026-12-30。書き方は data/girlShots.js と同じ。そこで SHOTS にまとめる）
//   ほかの子はハートや投げキッスを飛ばすが、この 15 人は、その子の小物を投げる。投げキッスを持つ子は、いない（投げるのは、投げキッスを持つ子だけ、という決まり）
//   この表だけの欄
//     hold：射程の内側で、歩かずにその場から撃つ確率への倍率（無ければ 1）。橋の子は小さい（撃つだけの子にならず、いつもどおり近づいてくる）。shooterRest が見る
//     look.art：飛ぶ小物の絵（ui/lagoon/shotArt.js）・look.bit：うしろに残るかけら・look.path：飛び方（hop 小さくはねる・bounce 床ではずむ・flutter ふらふら・high 高く）
//     streak.line：連続で当たったときの、その子のせりふ（ほかの子は、行動ごとに決まった 1 つ）
//     lines.taunt 続けて当てて、溜めている・lines.miss 続いていたのに、よけられた・lines.love 恋わずらい（見とれ・刻まれた・とりこ の 3 つ）。ほかの子は、みんなで同じせりふ
//   当たったときの、その子だけの効き目は battle/girls/lagoon/shots.js。どれも、その子のいつもの性質か、看板とつながるもの。数値はすべて仮
//   この都では、ほとんどの子が撃つ：構えの間（gapSec）を、ほかの階より長くして、次から次へと飛んでこないようにする（balance.shots.multi.crowdGap）

const S = (glyph, art, size, color, trail, bit, more = {}) => ({ glyph, art, size, color, trail, bit, ...more });

export const LAGOON_SHOTS = {
  sweetsBunny: {
    label: 'できたてマカロン', kind: 'heart', grow: 'volley', growText: 'マカロンが、一度にいくつも飛んでくる', everySec: 4.2, aimSec: 0.5, speedTiles: 2.6, range: 5, mpRate: 0.026, area: 0, attr: 'mouth', hold: 0.25,
    look: S('♥', 'macaron', 1.05, '#ff8fa8', '#ffd9e2', 'crumb'),
    se: { throw: 'placeGather', fly: 'missWhoosh', hit: ['bubblePop', 'tasteLick'] },
    lines: { throw: ['焼きたて、おひとつどうぞ♡', 'はい、あーん……の、代わりです♡', 'お味見、お届けしまーす', '桃色のほうが、甘いですよ？'], hit: ['ね、甘いでしょう？ ……もう一つ、いきますね♡', 'あ、ほっぺについちゃいました♡', 'お口に合ったみたいで、うれしいです♡'],
      taunt: ['おかわり、ですね？ ……つぎは、特大にしますね♡', 'よけないんですか？ ふふ、食いしんぼうさん♡', 'じっくり焼いてますから、待っててくださいね'], miss: ['あっ……お皿から、こぼれちゃいました', 'もう、お味見だけでも、いいじゃないですか'],
      love: ['さっきから、目で追ってますよ？ ……マカロンと、わたし、どっちですか？', 'もう、ほかのお店の味じゃ、物足りないですよね♡', 'お席まで、来てくれたんですね♡ ……ゆっくり、召しあがれ'] },
    streak: { need: 4, act: 'pull', label: 'お席へご案内', line: 'お席、こちらです♡ ……つづきは、すわって食べましょ？' }
  },
  shoeCat: {
    label: '靴とばし', kind: 'heart', grow: 'size', growText: '靴が大きく・重くなる（大きくなると、まわりにも当たる）', everySec: 4.4, aimSec: 0.45, speedTiles: 2.9, range: 5, mpRate: 0.028, area: 0, attr: 'foot', hold: 0.2,
    look: S('✦', 'shoe', 1.1, '#a9c0ff', '#eef3ff', 'spark', { path: 'high' }),
    se: { throw: 'heelStep', fly: 'missWhoosh', hit: ['pressBounce', 'heelStep'] },
    lines: { throw: ['……えいっ', '……あした、天気になあれ', '……あ、脱げちゃった', '……それ、拾ってくれる？'], hit: ['……当たった。……にゃ', '……拾ったら、はかせてね', '……片方だけだと、歩けないの'],
      taunt: ['……よけないんだ。じゃあ、もう片方も', '……ゆっくり投げるね。……見てて', '……そこ、動かないの、えらい'], miss: ['……あ。……取ってきて', '……よけた。……はだしのまま、なんだけど'],
      love: ['……わたしの足もと、ずっと見てる', '……もう、わたしの足音だけで、分かるでしょ', '……来たんだ。……じゃあ、はかせて'] },
    streak: { need: 3, act: 'snatch', label: 'くつを、返して', line: '……わたしの靴、取りに来た♡ ……はかせて？' }
  },
  beddingOnee: {
    label: 'ねむりのひつじ', kind: 'heart', grow: 'size', growText: 'ひつじが大きく・ふかふかになる（大きくなると、まわりにも当たる）', everySec: 5.4, aimSec: 0.9, speedTiles: 1.5, range: 6, mpRate: 0.055, area: 0, attr: 'bust',
    look: S('☁', 'sheep', 1.8, '#d6c6ff', '#fffaff', 'fluff', { path: 'hop' }),
    se: { throw: 'catBreath', fly: 'closeBreath', hit: ['featherHug', 'muchiPress'] },
    lines: { throw: ['ひつじさん、いってらっしゃい♡', 'ひつじが、一匹……♡', 'ふわぁ……ほら、そっちへ行ったわよ', 'ふかふかよ？ ……抱っこしてみて'], hit: ['ふふ、まぶたが下りてきた♡', 'あったかいでしょう？ ……そのまま、ね', 'ひつじが、二匹……あら、もう眠いの？'],
      taunt: ['よけないのね♡ ……じゃあ、いちばん大きいひつじさん', 'ゆっくり歩いていくから、抱っこしてあげてね', 'ふふ、もう逃げる気、ないんでしょう？'], miss: ['あら、逃げられちゃった。……まだ、元気なのね', 'ひつじさん、迷子になっちゃったわ'],
      love: ['とろんとした目で、こっちを見てるわよ♡', 'もう、この子たちがいないと、眠れないわね', 'やっと来てくれた♡ ……さ、横になりましょ'] },
    streak: { need: 3, act: 'fog', label: 'ねむりの雲', line: 'ひつじが、いっぱい……♡ もう、数えなくていいのよ' }
  },
  powderImp: {
    label: 'とばしパフ', kind: 'heart', grow: 'volley', growText: 'パフが、一度にいくつも飛んでくる', everySec: 4.0, aimSec: 0.45, speedTiles: 2.6, range: 4, mpRate: 0.024, area: 0, attr: 'hip', hold: 0.2,
    look: S('●', 'puff', 1.15, '#ff9fd8', '#ffe3f3', 'dust'),
    se: { throw: 'pafuBounce', fly: 'closeBreath', hit: ['pafuBounce', 'peachBreath'] },
    lines: { throw: ['ぽーんっ♡', 'お粉、いっくよ〜♡', 'じっとしてて？ ……えいっ♡', 'よけたら、まだらになっちゃうよ？'], hit: ['あはっ、まっしろ♡', 'うん、かわいくなった♡', 'いい匂いでしょ？ ……とれないよ♡'],
      taunt: ['よけないの？ ……じゃ、もっと大きいパフにしちゃお♡', 'じーっとしてて、えらいえらい♡', 'つぎは、どこを白くしよっかな〜'], miss: ['あーっ、動いちゃだめだってば！', 'むぅ……はみだしちゃったじゃん'],
      love: ['ねえねえ、さっきから、こっちばっかり見てるよ？', 'この匂い、もうとれないね♡ ……わたしのしるし', 'きたきた♡ ……仕上げは、近くでしてあげるね'] },
    streak: { need: 4, act: 'fog', label: 'おしろいの雲', line: 'ぽんぽんぽんっ♡ ……もう、わたしの色しか見えないね' }
  },
  jewelSeer: {
    label: '宝石の光', kind: 'beam', grow: 'double', growText: '2 連射（2 発目は、よけた先を狙い直す）', everySec: 4.8, aimSec: 1.1, speedTiles: 13, range: 8, mpRate: 0.045, area: 0, attr: 'hand',
    look: S('✦', 'gem', 1.1, '#8f8cff', '#e6e4ff', 'spark'),
    se: { throw: 'heartBurst', fly: null, hit: ['heartBeam', 'markLock'], aim: 'beamCharge' },
    lines: { throw: ['光は、もう届いていますよ', 'そこにいらっしゃるのは、存じておりました', '星が、あなたを指しています', '……お動きに、なりませんね？'], hit: ['ほら、占いのとおり', '胸の奥まで、透けて見えますよ', '……よけられないと、出ておりました'],
      taunt: ['お動きになりませんね。……では、いちばん大きな星を', 'つぎの光は、ゆっくり参ります。……それでも、当たりますよ', 'よけないと、出ておりますから'], miss: ['……おや。占いにない、一歩でした', '星が、少しずれましたね'],
      love: ['目が離せない、とお顔に出ておりますよ', 'この光は、もう胸の奥に残っております', 'いらっしゃると、存じておりました。……さあ、お手を'] },
    streak: { need: 3, act: 'fullBurst', label: '星の巡り', line: 'すべての星が、そろいました。……さあ、こちらをご覧なさい♡' }
  },
  rougeVampire: {
    label: '紅のこうもり', kind: 'heart', grow: 'homing', growText: 'こうもりが、追いかけてくる（途中で、いまの場所へ曲がる）', everySec: 4.2, aimSec: 0.55, speedTiles: 2.3, range: 7, mpRate: 0.03, area: 0, attr: 'mouth',
    look: S('♥', 'bat', 1.05, '#e0305a', '#ff9fb2', 'dust', { path: 'flutter' }),
    se: { throw: 'tailFeint', fly: 'missWhoosh', hit: ['lipSmack', 'hunterKiss'] },
    lines: { throw: ['お行き、かわいい子', 'わたくしの代わりに、ひと口いただいていらっしゃい', '赤い子は、鼻が利くのよ', '逃げても、追いかけてよ？'], hit: ['……ごちそうさま♡ 届いたわ', 'ほら、跡がついた', 'その子、あなたが気に入ったみたい'],
      taunt: ['よけないのね。……よい子には、大きい子を差し上げてよ', '急がなくても、逃げないのでしょう？', 'もう一口、欲しいお顔をしていてよ'], miss: ['あら……お行儀の悪いこと', '逃げ足だけは、よろしいのね'],
      love: ['そんなに見つめて。……わたくしに、どうされたいの？', 'その跡、もう消えないわ。……わたくしのものよ', 'お迎えも待てずに、いらしたのね。……かわいい方'] },
    streak: { need: 3, act: 'snatch', label: 'ご本人の登場', line: 'お待たせしたわね。……つづきは、わたくしが♡' }
  },
  tapeCat: {
    label: 'のびる巻き尺', kind: 'beam', grow: 'double', growText: '2 連射（2 本目は、よけた先を狙い直す）', everySec: 4.4, aimSec: 0.8, speedTiles: 11, range: 5, mpRate: 0.03, area: 0, attr: 'hand', hold: 0.15,
    look: S('✦', 'tape', 1, '#7fd0c0', '#fff6d8', null),
    se: { throw: 'thiefSwipe', fly: null, hit: ['talismanSlap', 'chainTug'], aim: 'pouchRummage' },
    lines: { throw: ['しゅるるっ♡', 'そこまで、何歩かにゃ〜？', '動いたら、測りなおしにゃ！', 'はい、背すじのばして〜♡'], hit: ['つかまえたにゃ♡', 'ふむふむ……すぐそこ、っと♡', '巻きとるにゃ〜♡'],
      taunt: ['うごかないと、測りやすいにゃ〜♡', 'つぎは、ゆーっくり伸ばすにゃ', 'きみ、測られるの好きにゃ？'], miss: ['にゃっ！？ ……測りなおしにゃ', 'あーん、目盛りが読めなかったにゃ'],
      love: ['さっきから、目がこっちに寄ってるにゃ♡', 'きみの寸法、もうぜーんぶ覚えちゃったにゃ', '来たにゃ来たにゃ♡ ……ここからは、手で測るにゃ'] },
    streak: { need: 3, act: 'snatch', label: '採寸、完了', line: 'ぜーんぶ測れたにゃ♡ ……きみの、弱いところまで' }
  },
  windupLady: {
    label: '飾りボタン', kind: 'heart', grow: 'volley', growText: 'ボタンが、一度にいくつも飛んでくる', everySec: 3.8, aimSec: 0.45, speedTiles: 3.2, range: 6, mpRate: 0.024, area: 0, attr: 'hand',
    look: S('●', 'button', 0.85, '#6fa0ff', '#ffffff', 'spark'),
    se: { throw: 'pouchRummage', fly: 'missWhoosh', hit: ['ribbonTouch', 'buttonPop'] },
    lines: { throw: ['ボタンが、取れていてよ', 'お留めなさい', '受けとって、よろしくてよ', 'ひとつ、差し上げますわ'], hit: ['そう。こちらを、お向きなさい', 'よくお似合いですわ', 'まっすぐ、お立ちなさい？'],
      taunt: ['よけませんのね。……では、いちばん大きなボタンを', 'じっとしていて、えらいこと', 'ゆっくり参りますわ。……お受けなさい'], miss: ['まあ。……お行儀が、よろしくなくてよ', 'ボタンを、拾っていらっしゃい'],
      love: ['ずっと、こちらを見ていますわね。……よろしい', 'もう、わたくしの見立てた物しか、似合わなくてよ', 'ようやく、来ましたのね。……さあ、お召しかえを'] },
    streak: { need: 4, act: 'pull', label: 'お召しかえの時間', line: 'こちらへ、いらっしゃい。……お寸法を、直してさしあげる♡' }
  },
  nailArtist: {
    label: 'マニキュアの雫', kind: 'heart', grow: 'homing', growText: '雫が、追いかけてくる（途中で、いまの場所へ曲がる）', everySec: 4.2, aimSec: 0.5, speedTiles: 2.7, range: 6, mpRate: 0.026, area: 0, attr: 'hand',
    look: S('●', 'polish', 0.95, '#ff7a6a', '#ffd9d2', 'drop'),
    se: { throw: 'manaDrip', fly: 'missWhoosh', hit: ['wetPuddle', 'manaDrip'] },
    lines: { throw: ['色見本、飛ばしますね〜♡', 'この色、似合うと思うんです', '手、出してくださいね', 'あっ、こぼれちゃいました♡'], hit: ['乾くまで、動かさないでくださいね♡', 'ほら、かわいい色♡', 'にぎると、よれちゃいますよ？'],
      taunt: ['動かないでいてくれて、助かります♡ ……つぎは、たっぷりで', 'ゆっくり落としますから、そのまま、ね？', 'もしかして、塗られるの、お好きですか？'], miss: ['あっ……はみ出しちゃいました', 'もう、乾くまで動いちゃだめですってば'],
      love: ['さっきから、わたしの指先ばっかり見てます？', 'この色、もう落ちませんよ♡ ……わたしの色です', 'ご予約、ありがとうございます♡ ……お席へどうぞ'] },
    streak: { need: 4, act: 'pull', label: 'お席、空いてます', line: 'ここまで塗ったら、仕上げましょ？ ……こちらへどうぞ♡' }
  },
  ferryCaptain: {
    label: 'うきわ投げ', kind: 'heart', grow: 'size', growText: 'うきわが大きくなる（大きくなると、まわりにも当たる）', everySec: 4.8, aimSec: 0.6, speedTiles: 2.2, range: 6, mpRate: 0.026, area: 0, attr: 'hip', hold: 0.5,
    look: S('◎', 'buoy', 1.35, '#f0506a', '#ffffff', 'drop'),
    se: { throw: 'swapSpin', fly: 'missWhoosh', hit: ['latexSqueak', 'wetSplash'] },
    lines: { throw: ['落水の方へ、うきわでございます', 'おつかまりくださいませ', '安全のためでございます', 'お客さま、そちらは危のうございます'], hit: ['救助、完了でございます♡', '目印が付きました。……みなさま、あちらです', 'お離しになりませんように'],
      taunt: ['お動きにならない。……では、特大のうきわを', 'ゆっくり参ります。……お受けとりを', '遭難のご予定で、いらっしゃいますか？'], miss: ['おや、お泳ぎになれるので', '救助を、断られてしまいました'],
      love: ['お客さま、わたくしの船ばかり、ご覧になって', 'もう、わたくしの船以外には、お乗りになれませんね', 'ようこそ、ご乗船くださいました♡ ……出航いたします'] },
    streak: { need: 3, act: 'own', label: '全員、乗船', line: 'お客さまを、確保いたしました。……みなさま、どうぞ♡' }
  },
  roseWitch: {
    label: '投げ薔薇', kind: 'heart', grow: 'size', growText: '薔薇が大きく咲く（大きくなると、まわりにも当たる）', everySec: 4.4, aimSec: 0.55, speedTiles: 2.3, range: 6, mpRate: 0.028, area: 0, attr: 'bust',
    look: S('♥', 'rose', 1.05, '#d8407a', '#ff9fbf', 'petal'),
    se: { throw: 'sakuraWind', fly: 'missWhoosh', hit: ['heartBurst', 'closeBreath'] },
    lines: { throw: ['受けとってちょうだい', '棘は、抜いてあるわ。……たぶん', 'あなたに、よく似合う赤よ', 'うふふ、もう一輪'], hit: ['ほら、胸に咲いた♡', '香りが、残ったでしょう？', '受けとってくれて、うれしいわ♡'],
      taunt: ['よけないのね♡ ……じゃあ、いちばん大きく咲かせるわ', 'ゆっくり飛ばすから、胸で受けとってちょうだい', 'もう、香りに酔っているのかしら？'], miss: ['あら……花びらだけ、残ったわね', 'つれないひと。……薔薇が、泣いているわ'],
      love: ['花より、投げる手を見ているでしょう？', 'その胸に、もう根が張ったわ。……抜けないわよ♡', '薔薇の道を、歩いてきてくれたのね♡'] },
    streak: { need: 4, act: 'fog', label: '薔薇のとばり', line: 'こんなに受けとって……♡ もう、香りで前が見えないでしょう？' }
  },
  wrapBunny: {
    label: 'ブーケトス', kind: 'heart', grow: 'homing', growText: '花束が、追いかけてくる（途中で、いまの場所へ曲がる）', everySec: 4.4, aimSec: 0.6, speedTiles: 2.1, range: 7, mpRate: 0.03, area: 0, attr: 'hand', hold: 0.7,
    look: S('♥', 'bouquet', 1.25, '#ffb8e0', '#fff0f8', 'petal', { path: 'high' }),
    se: { throw: 'jiggleSway', fly: 'missWhoosh', hit: ['heartPop', 'ribbonTouch'] },
    lines: { throw: ['う、受けとってくださいっ！', 'み、見ないで投げますっ', 'え、えーいっ……！', 'つ、次の人に、しあわせを……っ'], hit: ['え、えっ……受けとって、くれた……♡', 'そ、それって……そういう、意味ですからね？', 'や、やった……♡'],
      taunt: ['よ、よけないんですか……？ じゃ、じゃあ、大きいのを……っ', 'ゆ、ゆっくり投げますから……受けとって、くださいね？', 'ま、また受けとってくれる……ってこと、ですよね？'], miss: ['あ……や、やっぱり、いらないですよね……', 'う、受けとってくれないと……泣きますっ'],
      love: ['そ、そんなに見られたら……投げられませんっ', 'も、もう、ほかの人のは、受けとっちゃだめ……です', 'き、来てくれたっ……♡ は、離しませんから'] },
    streak: { need: 3, act: 'pull', label: 'いただいたお返事', line: 'へ、返事……もらっちゃいました♡ ……こ、こっち来てくださいっ' }
  },
  railingGal: {
    label: 'ウインクの星', kind: 'heart', grow: 'double', growText: 'ウインクが、2 つつづけて飛んでくる（2 つ目は、よけた先へ）', everySec: 3.6, aimSec: 0.4, speedTiles: 3.4, range: 6, mpRate: 0.025, area: 0, attr: 'foot',
    look: S('★', 'winkStar', 0.9, '#ff8a3c', '#ffe6a8', 'spark'),
    se: { throw: 'peekWink', fly: 'missWhoosh', hit: ['heartPop', 'heartBurst'] },
    lines: { throw: ['はい、ウインク♡', 'あたしのこと、見てた？', 'ばちこーん♡', '目、合ったね〜？'], hit: ['あ、照れた〜♡', '直撃〜♡ ……いい顔〜', '目そらすの、おそ〜い♡'],
      taunt: ['え、よけないの？ ……じゃ、とびきりのいくね♡', 'ゆ〜っくり、いくよ？ ……ちゃんと見てて', 'それ、もう当たりたいやつっしょ〜♡'], miss: ['あ、目そらした〜！', 'え〜、いまの、いいウインクだったのに'],
      love: ['さっきから、あたしのことガン見じゃん♡', 'もう、あたしのじゃないと、物足りないっしょ？', 'お、来た来た♡ ……となり、あけといたよ'] },
    streak: { need: 4, act: 'pull', label: 'となり、おいで', line: 'ね〜、もうこっち来ちゃいなよ♡ ……ずっと見てたっしょ？' }
  },
  flowerWolf: {
    label: '花まり', kind: 'heart', grow: 'size', growText: '花まりが大きくなる（大きくなると、まわりにも当たる）', everySec: 4.0, aimSec: 0.4, speedTiles: 2.9, range: 6, mpRate: 0.026, area: 0, attr: 'hand', hold: 0.15,
    look: S('●', 'flowerBall', 1.05, '#ffd45e', '#fff3b8', 'petal', { path: 'bounce' }),
    se: { throw: 'jiggleSway', fly: 'pressBounce', hit: ['pressBounce', 'hipBounce'] },
    lines: { throw: ['とってきて〜♡', 'いくよー！ ……えいっ♡', 'あそぼ！ あそぼ！', 'ちゃんと、つかまえてね？'], hit: ['じょうず♡ ……じゃ、つぎはわたしが行くね！', 'わふっ♡ 匂い、ついた！', 'すごーい♡ ……もう一回！'],
      taunt: ['よけないの？ ……じゃあ、もっとおっきいの、いくよ！', 'いくよ？ いくよ？ ……せーのっ♡', 'えへへ、受けとるの、じょうず！'], miss: ['あーっ、にげたー！', 'むー……もういっかい！'],
      love: ['ずっと、わたしのまり、見てるね♡', 'この匂い、もうおぼえた！ ……どこにいても、わかるよ', 'きたーっ♡ ……いっぱい、あそぼ！'] },
    streak: { need: 3, act: 'snatch', label: 'ごほうびの飛びつき', line: 'いっぱい遊んでくれた♡ ……だいすき！' }
  },
  parasolSuccubus: {
    label: '月の輪', kind: 'heart', grow: 'area', growText: '月の輪が広がって、まわりにもかかる', everySec: 5.0, aimSec: 0.8, speedTiles: 1.7, range: 7, mpRate: 0.038, area: 0, attr: 'hip',
    look: S('◎', 'moonRing', 1.5, '#c4ceff', '#ffffff', 'spark'),
    se: { throw: 'stanceHush', fly: 'closeBreath', hit: ['peachBreath', 'gazeLock'] },
    lines: { throw: ['くるり。……月を、ひとつ', 'よけなくても、よろしいのよ？', '月明かりを、差し上げますわ', 'ゆっくり参りますわ。……あなたの所まで'], hit: ['ほら、こちらへ一歩♡', '月に、好かれましたわね', '目が、とろんとしていますわ♡'],
      taunt: ['よけませんのね♡ ……では、満月を', 'ゆっくり参りますわ。……待っていてくださるもの', 'もう、足が動きませんでしょう？'], miss: ['あら……月が、欠けてしまいましたわ', 'つれない方。……夜は、まだ長いのに'],
      love: ['月ではなくて、わたくしをご覧でしたのね', 'もう、日の下へは戻れませんわね♡', '傘の中へ、ようこそ♡ ……今夜は、帰しませんわ'] },
    streak: { need: 3, act: 'pull', label: '月の道', line: '月が、道をつくりましたわ。……さあ、傘の中へ♡' }
  }
};

/** 当たったときの、その子だけのおまけの数値（battle/girls/lagoon/shots.js）。どれも仮 */
export const LAGOON_SHOT_FX = {
  sweetsBunny: { density: 8 },                              // 濃さ
  shoeCat: { mpRate: LAGOON_SHOTS.shoeCat.mpRate },         // 背中から当たったときに、足す分のもと
  beddingOnee: { limp: 1 },                                 // 骨抜きのターン
  powderImp: { dustTurns: 1 },                              // 落ちた所に、粉が残るターン
  jewelSeer: { turns: 2, sigMul: 3 },                       // 宝石（看板）を選びやすくなるターンと、倍率
  rougeVampire: { turns: 3, heal: 0.03 },                   // 紅の跡のターンと、治る割合
  tapeCat: { steps: 2 },                                    // 巻きとって近づくマス
  nailArtist: { hits: 1 },                                  // 塗りたての回数
  ferryCaptain: { steps: 1, streakSteps: 2, streakN: 2 },   // 詰めよる歩数・つづけて当たったときの歩数と人数
  roseWitch: { roses: 1 },                                  // ふえる薔薇
  wrapBunny: { weakPct: 1 },                                // 手への弱さ（%）
  railingGal: { gaze: 1 },                                  // 見とれのターン
  flowerWolf: { turns: 3 },                                 // 足が速いターン
  parasolSuccubus: { pull: 1 }                              // 引き寄せられるマス
};
