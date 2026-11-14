// File: src/data/finisherSignatures.js
// その子だけの必殺技（シグネチャー）。finisherStyles.js の型（部位ごと）より優先する。
//   motif：一撃ごと・締めの演出の型（battle/finisherFx.js）／glyph：始まりに主人公の足元へ出る紋様（ui/fxShapes.js の形）
//   se：一撃ごとの音（seTable.js）／colors：粒の色（無ければその子の色）／shapes：散る形
//   hits・spread：攻撃回数と、最初から最後の一撃までの秒数（吸う量の合計は回数に関係なく同じ）
//   texts：一撃ごとの言葉／finish：締めの言葉
const P = '#ff7ac0';
const GOLD = '#ffd36b';
const W = '#ffffff';

export const FINISHER_SIGNATURES = {
  kitten: {
    motif: 'kiss', label: '小悪魔の連続ちゅー', hits: 7, spread: 2.0, se: 'kittenBlowKiss', glyph: 'heart',
    texts: ['ちゅっ♡', 'ざぁこ♡', 'ちゅ♡ よわよわ♡', 'ちゅぅ♡', 'もう降参？♡'],
    finish: 'ざぁこ♡ ざぁこ♡ ……ぜーんぶ、ちゅーで吸っちゃった', shapes: ['lips', 'heart', 'star']
  },
  blackRibbon: {
    motif: 'breath', label: '桃色吐息・とろみ漬け', hits: 5, spread: 2.4, se: 'peachBreath',
    texts: ['ふぅー……♡', 'はぁ……♡', '桃の匂い、するでしょ……♡', 'ふーっ……♡'],
    finish: '頭の中まで、桃色……♡', shapes: ['fluff', 'heart', 'petal'], colors: ['#ff9ccf', '#ffc2e0', '#ffe0f0']
  },
  pinkFox: {
    motif: 'crush', label: '九尾落とし', hits: 3, spread: 1.2, se: 'foxHipAttack', glyph: 'fox',
    texts: ['しっぽでふわっ♡', 'どすっ♡', 'もう一回、どすんっ♡'],
    finish: 'きつねのお尻の下、似合ってるよ♡', shapes: ['fluff', 'heart', 'star'], colors: ['#ff9ccf', '#ffe0b0', W]
  },
  thiefGirl: {
    motif: 'steal', label: 'ハートジャック・連続スリ', hits: 6, spread: 1.8, se: 'thiefSwipe',
    texts: ['いただきっ♡', 'これも♡', 'あれも♡', 'ポケットの中も♡', '心も♡'],
    finish: 'ぜーんぶ、盗んじゃった♡', shapes: ['coin', 'heart', 'star'], colors: [GOLD, P, W]
  },
  mikuGirl: {
    motif: 'song', label: 'ラブソング・キッスメドレー', hits: 8, spread: 2.6, se: 'musicBox',
    texts: ['ら～♡', 'ちゅっ♡', 'お兄さん♡', 'ら、ら～♡', 'ちゅぅ♡'],
    finish: 'ずっとずっと、ミクの歌だけ聴いててね♡', shapes: ['note', 'heart', 'lips'], colors: ['#4fe0d0', P, W]
  },
  pleadingBunny: {
    motif: 'plead', label: 'おねだり百連発', hits: 9, spread: 2.4, se: 'shyPlea',
    texts: ['おねがい♡', 'ちょうだい♡', 'もうちょっと♡', 'ね？ ね？♡', 'おねがいおねがい♡'],
    finish: 'えへへ……ぜんぶ、もらっちゃった♡', shapes: ['heart', 'ribbon', 'bubble']
  },
  angelGirl: {
    motif: 'holy', label: '堕天の祝福シャワー', hits: 6, spread: 2.4, se: 'holyChime', glyph: 'cross',
    texts: ['祝福を♡', 'ふわっ……♡', '羽根で、なでなで♡', 'もっと堕ちて♡'],
    finish: 'ほら、もう天国には戻れないね♡', shapes: ['feather', 'heart', 'star'], colors: [W, '#ffe9a8', '#ff9ccf']
  },
  blondeBunny: {
    motif: 'squeeze', label: 'クイーンズ谷間プレス', hits: 4, spread: 2.2, se: 'pafuBounce',
    texts: ['いらっしゃい♡', 'むにゅ～♡', 'ぱふっ、ぱふっ♡', 'まだ出してあげない♡'],
    finish: '谷間の中で、おやすみなさい♡', shapes: ['heart', 'bubble'], colors: [GOLD, P, W]
  },
  blueHairGal: {
    motif: 'muchi', label: 'むちむち太もも挟み', hits: 5, spread: 1.8, se: 'muchiPress',
    texts: ['むちっ♡', 'はさんじゃお♡', 'むっちむち～♡', '逃げらんないっしょ♡'],
    finish: 'むちむちに、溺れちゃったね♡', shapes: ['heart', 'bubble', 'star'], colors: ['#4fa8ff', P, W]
  },
  darkSister: {
    motif: 'count', label: '懺悔のカウントダウン', hits: 5, spread: 3.0, se: 'countBell', glyph: 'cross',
    texts: ['5', '4', '3', '2', '1'],
    finish: '0。……懺悔なさい', shapes: ['cross', 'bell', 'feather'], colors: ['#d8c8ff', W, '#8a5cff']
  },
  dreamLady: {
    motif: 'dream', label: '夢の檻の子守唄', hits: 5, spread: 3.0, se: 'harpLullaby', glyph: 'moon',
    texts: ['ねんね……♡', 'ゆら……ゆら……♡', 'おやすみなさい……♡', 'いい子ね……♡'],
    finish: 'ずっと、夢の中でいっしょ♡', shapes: ['moon', 'star', 'fluff'], colors: ['#a8b8ff', '#e6d6ff', '#ffd6ec']
  },
  kissHunter: {
    motif: 'mark', label: 'キスマーキング・全身狩り', hits: 8, spread: 1.8, se: 'hunterKiss',
    texts: ['ここに印♡', 'ここも♡', 'ちゅぅっ♡', '逃がさない♡', '狩り、続行♡'],
    finish: '狩り、完了♡ ごちそうさま', shapes: ['lips', 'heart', 'heartLine'], colors: ['#ff2a6a', P, W]
  },
  littleDevilLady: {
    motif: 'stomp', label: 'ロイヤル・ヒールステップ', hits: 4, spread: 2.2, se: 'ladyStepSe', glyph: 'crown',
    texts: ['ひざまずきなさい♡', '頭が高いわ♡', 'ほら、もっと低く♡', 'わたくしの靴を見なさい♡'],
    finish: 'あなたは、わたくしの所有物♡', shapes: ['crown', 'star', 'heart'], colors: [GOLD, '#c050ff', W]
  },
  pamperingLady: {
    motif: 'pamper', label: '甘やかし膝枕ゆりかご', hits: 5, spread: 2.6, se: 'pamperPat',
    texts: ['いいこいいこ♡', 'がんばったね……♡', 'よしよし♡', 'もう頑張らなくていいの♡'],
    finish: 'ずーっと、ここにいなさい♡', shapes: ['heart', 'fluff', 'ribbon'], colors: ['#ffb3c8', '#fff0d0', W]
  },
  powerBunny: {
    motif: 'rocket', label: 'バニーロケット・フルスイング', hits: 2, spread: 1.0, se: 'rocketImpact',
    texts: ['いっくよー！♡', 'どーーん♡'],
    finish: 'えへへ、受け止めきれなかったね♡', shapes: ['star', 'heart'], colors: [GOLD, P, W]
  },
  silverFoxMaid: {
    motif: 'collect', label: '魔力徴収・定期便', hits: 6, spread: 2.0, se: 'collectStomp', glyph: 'coin',
    texts: ['徴収♡', 'お支払いを♡', 'こちらも徴収♡', '延滞料です♡', 'まだ残高がございます♡'],
    finish: 'お支払い、ありがとうございました♡', shapes: ['coin', 'heart', 'fluff'], colors: ['#d8e0ff', GOLD, W]
  },
  velvetBunny: {
    motif: 'press', label: 'ベルベット・重圧ヒップ', hits: 3, spread: 2.0, se: 'wallPress',
    texts: ['ずしっ♡', '重いでしょ♡', 'ずぅん……♡'],
    finish: 'ほら、もう立ち上がれない♡', shapes: ['heart', 'star'], colors: ['#9a2a70', P, '#ffd6ec']
  },
  whisperDevil: {
    motif: 'whisper', label: 'ぽしょぽしょ百連', hits: 10, spread: 2.6, se: 'whisperPosho',
    texts: ['ぽしょ……♡', 'よわいね……♡', 'ないしょ……♡', 'ほら、聞こえる？♡', 'もっとこっち……♡', 'すき？……♡'],
    finish: 'もう、わたしの声しか聞こえないね♡', shapes: ['heartLine', 'dot'], colors: ['#c8a2ff', P, W]
  },
  demonicChinaGirl: {
    motif: 'harvest', label: '妖手・百花繚乱', hits: 9, spread: 2.0, se: 'handDrain',
    texts: ['いただくヨ♡', 'ここ弱いネ♡', 'くりっ♡', 'すりすりヨ♡', 'ほら、もっと♡'],
    finish: 'ごちそうさまヨ♡', shapes: ['petal', 'heart', 'coin'], colors: ['#ff3b5c', GOLD, W]
  },
  sakuraEnchantress: {
    motif: 'petals', label: '千本桜・見返り', hits: 6, spread: 2.4, se: 'sakuraWind',
    texts: ['ふりっ♡', '見て……♡', '花びらの中へ♡', '振り向いて……♡'],
    finish: '振り向いてくれるのは、もうわたしだけよ♡', shapes: ['petal', 'heart'], colors: ['#ffc0d8', P, W]
  },
  tricksterDevil: {
    motif: 'trick', label: 'ずるっこ・どっきりトラップ', hits: 6, spread: 2.0, se: 'trapSpring',
    texts: ['うっそー♡', 'ひっかかった♡', 'こっちだよ♡', 'また引っかかった♡'],
    finish: 'ほーら、ぜんぶ罠でした♡', shapes: ['card', 'star', 'heart'], colors: [W, '#d0104f', '#a050ff']
  },
  blondeMaid: {
    motif: 'surround', label: 'メイド隊・完全包囲', hits: 5, spread: 2.0, se: 'maidChorus',
    texts: ['確保♡', '右、確保♡', '左も確保♡', '逃げ道、ございません♡'],
    finish: '永遠にお仕えいたします♡', shapes: ['ribbon', 'heart'], colors: [GOLD, '#2a2a40', W]
  },
  sweetBunny: {
    motif: 'reward', label: 'ごほうびなでなで無限', hits: 6, spread: 2.4, se: 'pamperHum',
    texts: ['えらいえらい♡', 'ごほうび♡', 'もうひとつ♡', 'がんばったね♡'],
    finish: 'ずーっと、ごほうびの中♡', shapes: ['star', 'heart', 'ribbon'], colors: [GOLD, '#ff9ccf', W]
  },
  yandereGirl: {
    motif: 'obsess', label: 'ずっと一緒の鎖', hits: 7, spread: 2.6, se: 'yandereWhisper',
    texts: ['すき', 'すき♡', 'すきすき', 'どこにも行かないで', 'すきすきすき♡', 'ずっと'],
    finish: 'これで永遠に、わたしだけのもの♡', shapes: ['chain', 'heart'], colors: ['#a00038', '#ff3b6b', '#300010']
  },
  littleDevilMaid: {
    motif: 'service', label: 'ご奉仕フルコース', hits: 6, spread: 2.2, se: 'teacupClink',
    texts: ['まずはお茶を♡', 'あーん♡', 'ちゅっ♡', 'ご奉仕です♡'],
    finish: 'ご奉仕、完了です♡', shapes: ['ribbon', 'lips', 'bell'], colors: ['#2a2a40', P, W]
  },
  jiangshiGirl: {
    motif: 'seal', label: 'お札ぺたぺた・永久封印', hits: 6, spread: 2.2, se: 'talismanSlap', glyph: 'talisman',
    texts: ['ぺたっ♡', 'ぺたぺた♡', 'もう動けない♡', 'カチコチ♡'],
    finish: 'ずっといっしょ、カチコチ♡', shapes: ['talisman', 'heart'], colors: ['#ffe27a', '#ff3b5c', W]
  },
  silverDevil: {
    motif: 'stamp', label: '白銀の命令おねだり', hits: 5, spread: 2.0, se: 'heartStampSe',
    texts: ['ちょうだい♡', '命令♡', 'ほら♡', '言うこと聞いて♡', 'はやく♡'],
    finish: 'ほら、言うこと聞けたね♡', shapes: ['heart', 'star'], colors: ['#e8f0ff', P, W]
  },
  expressionlessSuccubus: {
    motif: 'cold', label: '無表情の完全踏破', hits: 6, spread: 2.0, se: 'coldTick',
    texts: ['……ぐり', '……ぐりぐり', '……抵抗、不要', '……まだ', '……ぐり'],
    finish: '……完了。', shapes: ['star', 'dot'], colors: ['#b8c8ff', W, '#8a8aff']
  },
  sweetCatMaid: {
    motif: 'paw', label: 'にゃんにゃん肉球ご奉仕', hits: 7, spread: 2.2, se: 'catPurr', glyph: 'paw',
    texts: ['にゃん♡', 'ふみふみ♡', 'にゃ～♡', 'ごろごろ♡', 'お世話するにゃ♡'],
    finish: 'もうお世話なしじゃ無理にゃ♡', shapes: ['paw', 'heart'], colors: ['#ffb3d9', W, P]
  },
  demonicLady: {
    motif: 'gaze', label: '魔眼・永劫凝視', hits: 4, spread: 2.4, se: 'gazeLock', glyph: 'eye',
    texts: ['見つめて♡', '逸らさないで♡', 'もっと深く……♡', 'わたくしだけを♡'],
    finish: 'ふふ、永遠にわたくしの僕♡', shapes: ['eye', 'heart'], colors: ['#c050ff', '#ff3b8a', W]
  },
  mischievousDevil: {
    motif: 'probe', label: '弱点ぜんぶ見っけ', hits: 8, spread: 2.0, se: 'insultGiggle',
    texts: ['見っけ♡', 'ここも♡', 'ほらほら♡', 'ここ弱いでしょ♡', 'ぜーんぶ知ってる♡'],
    finish: 'レベル、すっからかん♡', shapes: ['star', 'heart'], colors: ['#ff4040', P, W]
  },
  shyIdol: {
    motif: 'beam', label: 'センターステージ・ラブビーム', hits: 6, spread: 2.4, se: 'heartBeam',
    texts: ['見てて♡', 'あなただけに……♡', 'ビーム♡', 'もっと見て♡'],
    finish: 'アンコール、ずっと続けるね♡', shapes: ['note', 'star', 'heart'], colors: ['#ffb3ff', '#7af0ff', W]
  },
  corruptionLady: {
    motif: 'sink', label: '堕落の沈み込み', hits: 4, spread: 2.6, se: 'fallSting',
    texts: ['堕ちて♡', 'もっと深く♡', 'いっしょに……♡', '底まで♡'],
    finish: 'もう這い上がれないわね♡', shapes: ['heart', 'drop'], colors: ['#8a0050', '#ff4fa3', '#2a0018']
  },
  pinkSuccubus: {
    motif: 'vacuum', label: '魔力吸精・ポンプ', hits: 7, spread: 2.2, se: 'succubusSuck',
    texts: ['じゅるっ♡', 'もっと♡', 'じゅるるっ♡', 'おいし♡', 'まだ出る♡'],
    finish: '吸っても吸っても、まだ出るね♡', shapes: ['heart', 'drop', 'dot'], colors: [P, '#c8a2ff', W]
  },
  curvyLittleDevil: {
    motif: 'peek', label: '絶対視線・ヒップ日食', hits: 5, spread: 2.2, se: 'peekWink',
    texts: ['見て見て♡', 'ほら、こっち♡', '目、離せないね♡', 'ふりふり♡'],
    finish: '最後まで見てたね、えらい♡', shapes: ['eye', 'heart', 'star'], colors: ['#ff5fa8', '#2a0820', W]
  },
  bluePrincess: {
    motif: 'royal', label: '王女の徴収令', hits: 5, spread: 2.0, se: 'royalBell', glyph: 'crown',
    texts: ['献上なさい', 'もっと', '王女の命令です', 'まだ足りないわ'],
    finish: '献上、ご苦労さま♡', shapes: ['crown', 'coin'], colors: ['#7ab8ff', GOLD, W]
  },
  blackSister: {
    motif: 'judgment', label: '神罰の聖座', hits: 3, spread: 2.0, se: 'repentToll', glyph: 'cross',
    texts: ['重みで裁きます', 'ずしん', '悔い改めなさい'],
    finish: '裁きは、下されました', shapes: ['cross', 'star'], colors: ['#3a3a58', GOLD, W]
  },
  silverBunny: {
    motif: 'hug', label: '前後ぎゅっ・白銀収奪', hits: 5, spread: 2.0, se: 'squeezeHug',
    texts: ['背中も♡', '前も♡', 'ぎゅっ♡', 'ぜんぶもらうね♡'],
    finish: '白銀に、染まっちゃったね♡', shapes: ['heart', 'star'], colors: ['#e8f0ff', P, W]
  },
  assertiveMaid: {
    motif: 'pull', label: '強引エスコート・寝室直行', hits: 4, spread: 2.0, se: 'maidBell',
    texts: ['こちらへ♡', 'さあ、参りましょう♡', 'お手を♡', 'もうすぐですよ♡'],
    finish: 'ようこそ、永遠のお部屋へ♡', shapes: ['ribbon', 'heart'], colors: [P, '#2a2a40', W]
  },
  amaamaOtete: {
    motif: 'steal', label: 'いじわる略奪ハンド', hits: 7, spread: 2.0, se: 'pouchRummage',
    texts: ['いただき♡', 'お宝見っけ♡', '指でつーっ♡', 'これも略奪♡'],
    finish: '略奪完了♡ もう何も残ってないね', shapes: ['coin', 'star', 'heart'], colors: [GOLD, '#40c0ff', W]
  },
  muniMuni: {
    motif: 'squeeze', label: 'むにむにサンド', hits: 4, spread: 2.4, se: 'squeezeHug',
    texts: ['むにっ♡', 'おやすみなさいませ♡', 'むにむに♡', 'ぎゅ～♡'],
    finish: 'おやすみなさいませ、永遠に……♡', shapes: ['heart', 'bubble', 'fluff'], colors: ['#e0e8ff', '#ff9ccf', W]
  },
  chapatsuJD: {
    motif: 'melt', label: 'ふわとろ極上テク', hits: 5, spread: 2.2, se: 'bustRub',
    texts: ['むにゅ♡', 'とろ～♡', '上手でしょ？♡', 'ここ、好きでしょ♡'],
    finish: 'ほら、上手だったでしょ？♡', shapes: ['heart', 'drop', 'bubble'], colors: ['#ffb070', P, W]
  },
  majo: {
    motif: 'lick', label: '千年の味見', hits: 6, spread: 2.4, se: 'tasteLick', glyph: 'flame',
    texts: ['れろ♡', '味見♡', 'れろれろ……♡', 'いいお味♡'],
    finish: 'ごちそうさま……永遠に、わたしの常備食よ♡', shapes: ['drop', 'star', 'flame'], colors: ['#9cff7a', P, '#e6d6ff']
  },
  odoriko: {
    motif: 'dance', label: '真夜中のロンド', hits: 7, spread: 2.8, se: 'idolSparkle', glyph: 'bell',
    texts: ['しゃらん♡', 'くるっ♡', 'しゃらら♡', '見とれて♡', 'もう一曲♡'],
    finish: 'お粗末さまでした……永遠に、わたしの観客です♡', shapes: ['ribbon', 'bell', 'petal'], colors: [GOLD, '#ff5fa8', W]
  },
  teisatu: {
    motif: 'capture', label: '取り調べ・身体検査', hits: 5, spread: 2.0, se: 'lockClick', glyph: 'chain',
    texts: ['確保♡', '動かないで♡', '身体検査です♡', '黙秘は不利ですよ♡'],
    finish: '収監完了です♡', shapes: ['chain', 'star'], colors: ['#4060ff', '#ff3b5c', W]
  },
  tia: {
    motif: 'selfie', label: 'ゼロ距離ぱふぱふ自撮り', hits: 5, spread: 2.0, se: 'idolSparkle',
    texts: ['はい、チーズ♡', 'パシャ♡', 'もう一枚～♡', '盛れた～♡'],
    finish: 'ずっ友確定～♡', shapes: ['star', 'heart'], colors: [GOLD, '#ff9ccf', W]
  },
  yellowHip: {
    motif: 'crush', label: '着払いヒップドロップ', hits: 3, spread: 1.6, se: 'dokkan',
    texts: ['お届けものです♡', 'どすっ♡', '受け取りのサインを♡'],
    finish: 'おやすみなさい……おしりの下で、永遠に♡', shapes: ['heart', 'star', 'fluff'], colors: ['#ffe27a', '#ff9ccf', W]
  },
  silverBob: {
    motif: 'bite', label: '真祖の吸血', hits: 5, spread: 2.4, se: 'bindSuck', glyph: 'bat',
    texts: ['こくん♡', 'いただきます……♡', 'こくっ……♡', 'おいしい……♡'],
    finish: 'これで、永遠にわたしのものです……♡', shapes: ['bat', 'drop', 'fang'], colors: ['#c0103a', P, '#2a0010']
  },
  whipDemoness: {
    motif: 'whip', label: '千夜の寸止め鞭', hits: 8, spread: 2.6, se: 'punishSlap',
    texts: ['ぴしっ♡', 'まだダメ♡', 'ぴしっ！', 'イかせない♡', '我慢なさい♡'],
    finish: 'ほら、やっと許してあげる……♡', shapes: ['star', 'heart'], colors: ['#ff2050', '#ffd6ec', '#400010']
  },
  fangTwintail: {
    motif: 'punk', label: 'パンク・搾りライブ', hits: 6, spread: 1.8, se: 'uniteStrike',
    texts: ['にひっ♡', 'ワン、ツー♡', '搾るよ～♡', 'ノってる？♡'],
    finish: 'あはっ、完売～♡', shapes: ['note', 'fang', 'star'], colors: ['#ff3b8a', '#40ffd0', W]
  },
  mercenary: {
    motif: 'sweep', label: '大盗賊・根こそぎ強奪', hits: 4, spread: 1.8, se: 'snatchUse',
    texts: ['動かないで♡', '根こそぎ♡', 'ポイントも♡', 'ぜんぶ♡'],
    finish: '強奪完了♡ もう何も残ってないね', shapes: ['coin', 'star'], colors: [GOLD, '#ff9040', W]
  },
  backlessBeauty: {
    motif: 'sway', label: '黄金の後ろ姿', hits: 5, spread: 2.6, se: 'heelStep',
    texts: ['……見てて', '……ゆら', '……まだ見てる？', '……ふりっ♡'],
    finish: '……ずっと、見てていいよ', shapes: ['chain', 'star', 'heart'], colors: [GOLD, '#1a1a1a', W]
  },
  succubusNun: {
    motif: 'ritual', label: '黒ミサの大聖堂', hits: 5, spread: 2.6, se: 'repentToll', glyph: 'cross',
    texts: ['アーメン♡', '鐘が鳴ります♡', '祈りなさい♡', '堕ちなさい♡'],
    finish: '主よ……この子羊は、わたくしがいただきました♡', shapes: ['flame', 'cross', 'bat'], colors: ['#8a2aff', '#ff3b8a', '#1a0020']
  },
  heartEyeDevil: {
    motif: 'bounce', label: '無限谷間・たぷんっ', hits: 5, spread: 2.0, se: 'pafuBounce',
    texts: ['たぷんっ♡', 'ばいーん♡', 'たぷたぷ♡', 'おっぱい天国♡'],
    finish: 'ずっと、おっぱいの中にいようね♡', shapes: ['heart', 'bubble'], colors: ['#ff3b8a', '#ffb3d9', W]
  },
  nurse: {
    motif: 'heal', label: '集中治療・吸って治して', hits: 6, spread: 2.4, se: 'kissSample', glyph: 'cross',
    texts: ['採取♡', 'はい、回復♡', 'また採取♡', '注射しますね♡'],
    finish: '退院は、ありません♡', shapes: ['cross', 'heart', 'drop'], colors: ['#7affc0', P, W]
  },
  latexGal: {
    motif: 'shine', label: 'エナメル尻の座布団', hits: 3, spread: 1.6, se: 'hipBounce',
    texts: ['ぎゅむっ♡', 'てかてか♡', 'すわり心地、さいこ～'],
    finish: 'あんた、一生うちの座布団ね', shapes: ['streak', 'star', 'heart'], colors: ['#d0d8ff', '#ff3b8a', W]
  },
  bedroomDevil: {
    motif: 'practice', label: '卒業試験・吸精', hits: 5, spread: 2.4, se: 'kissAir',
    texts: ['えいっ♡', 'あれ？ えいっ♡', 'できた……♡', 'もっと上手に……♡'],
    finish: '卒業、です……♡', shapes: ['heart', 'star', 'lips'], colors: ['#ff9ccf', '#c8a2ff', W]
  },
  roseMaid: {
    motif: 'rose', label: '薔薇園のご奉仕', hits: 5, spread: 2.4, se: 'teacupClink', glyph: 'rose',
    texts: ['お茶をどうぞ♡', '薔薇の香り♡', 'むにゅ♡', 'いけないご主人様♡'],
    finish: 'ずっと、わたくしがお世話いたします……♡', shapes: ['rose', 'petal', 'heart'], colors: ['#c0103a', P, '#2a0010']
  },
  // 堕ちた冒険者（第4弾）
  angelSister: {
    motif: 'holy', label: '片翼の祈り', hits: 5, spread: 2.4, se: 'featherHug', glyph: 'cross',
    texts: ['主よ……♡', '一緒に……♡', 'こわくないです♡', '堕ちましょう♡'],
    finish: 'これで、ずっと一緒です……♡', shapes: ['feather', 'cross', 'heart'], colors: ['#3a3a58', W, '#ff9ccf']
  },
  indigoIdol: {
    motif: 'song', label: 'ワンマンライブ・太ももアンコール', hits: 6, spread: 2.4, se: 'thighSquish',
    texts: ['むにっ♡', '最前列だよ♡', 'コール！♡', 'もう一曲♡'],
    finish: 'アンコール、アンコール……♡ ずっと最前列ね', shapes: ['note', 'star', 'heart'], colors: ['#5a4aff', '#ff9ccf', W]
  },
  pinkCat: {
    motif: 'pounce', label: '狩りの夜・飛びかかり', hits: 5, spread: 2.0, se: 'catBreath', glyph: 'paw',
    texts: ['にゃっ！♡', 'つかまえた♡', 'ぺろっ♡', 'ごはん♡'],
    finish: 'ごちそうさま……♡ ずっと、あたしのごはんね', shapes: ['paw', 'fang', 'heart'], colors: [P, '#ffd6ec', W]
  },
  // 強敵・第5弾
  lilacNeko: {
    motif: 'pamper', label: 'おひるね胸まくら', hits: 5, spread: 2.6, se: 'catPurr', glyph: 'paw',
    texts: ['ふにゃ……♡', 'むにゅ～ん', 'おやすみ～', 'ごろごろ♡'],
    finish: 'おやすみ……ずぅっと、ボクの胸の中で♡', shapes: ['fluff', 'heart', 'paw'], colors: ['#b98cff', '#f1e8ff', W]
  },
  cautionHood: {
    motif: 'capture', label: '立入禁止・確保', hits: 5, spread: 2.0, se: 'lockClick', glyph: 'chain',
    texts: ['はい、確保♡', 'むぎゅっ', '逃げ道なし', '危険でーす♡'],
    finish: '永久に、立入禁止の内側ね♡', shapes: ['star', 'heart', 'chain'], colors: ['#ffd23f', '#ff4f6e', W]
  },
  wetSilverLady: {
    motif: 'sink', label: '谷間の深海', hits: 5, spread: 2.6, se: 'manaDrip', glyph: 'moon',
    texts: ['ぬるっ……♡', '沈んで', '息を止めて', 'もっと深く♡'],
    finish: 'ふふ……もう浮かんでこられないわね♡', shapes: ['bubble', 'heart', 'dot'], colors: ['#7fd3ff', '#eef8ff', P]
  },
  jitoTwintail: {
    motif: 'stomp', label: 'お姉ちゃんのじと踏み', hits: 4, spread: 1.8, se: 'heelStep',
    texts: ['……ふみっ', '……じと', '……ミクの分', '……むぎゅ'],
    finish: '……じと。わたしだけ見てて', shapes: ['ribbon', 'heart', 'star'], colors: ['#3fd6c9', '#e6fffb', P]
  },
  tongueBunny: {
    motif: 'lick', label: '投げキッス千本・べろちゅー', hits: 8, spread: 2.4, se: 'kittenBlowKiss', glyph: 'heart',
    texts: ['ちゅっ♡', 'べぇ～♡', 'ぱふっ♡', 'れろぉ♡', 'どストライク♡'],
    finish: 'ザコくんの味、もう覚えちゃった♡', shapes: ['lips', 'heart', 'star'], colors: ['#ff6fa8', '#ffd36b', W]
  },
  hornedEmpress: {
    motif: 'royal', label: '女帝の足置き台', hits: 4, spread: 2.2, se: 'royalBell', glyph: 'crown',
    texts: ['跪け', 'ぐりっ', '頭が高い', '良い高さだ'],
    finish: '生涯、妾の足置き台じゃ', shapes: ['ribbon', 'heart', 'star'], colors: [GOLD, '#c0204a', W]
  },
  fangPuppy: {
    motif: 'bite', label: 'わんこの全力甘噛み', hits: 6, spread: 2.0, se: 'kittenTouch', glyph: 'paw',
    texts: ['かぷっ♡', 'はむはむ', 'センパイ♡', 'もっとっす！'],
    finish: 'センパイの経験値、うちのごほうびっす♡', shapes: ['fang', 'heart', 'paw'], colors: ['#8fd0ff', P, W]
  },
  heartHandBunny: {
    motif: 'beam', label: 'ラブハート・ビーム', hits: 5, spread: 2.0, se: 'heartBeam', glyph: 'heart',
    texts: ['ハート♡', 'どーん♡', 'ぎゅっ♡', 'こっち見て♡'],
    finish: 'ハートの中に、閉じ込めちゃった♡', shapes: ['heart', 'heartLine', 'star'], colors: ['#ff6fae', '#9fe0a8', W]
  },
  crimsonDemonMaid: {
    motif: 'service', label: '悪魔メイドのフルコース', hits: 7, spread: 2.6, se: 'tasteLick', glyph: 'bat',
    texts: ['お味見を♡', 'れろ……', 'じゅる……♡', 'おいしゅうございます', 'もうひと皿'],
    finish: 'ごちそうさまでした、ご主人さま♡', shapes: ['lips', 'heart', 'star'], colors: ['#ff3f8e', '#3f7fff', W]
  },
  ribbonMaid: {
    motif: 'hug', label: '紅いリボンの贈り物', hits: 5, spread: 2.4, se: 'teacupClink', glyph: 'heart',
    texts: ['きゅっ♡', '結びますね', 'ほどけません♡', 'むにゅ♡'],
    finish: '蝶結び、完成です♡', shapes: ['ribbon', 'heart', 'petal'], colors: ['#d0203a', '#ff5a6e', W]
  },
  crimsonTwintail: {
    motif: 'gaze', label: '紅月の晩餐', hits: 6, spread: 2.4, se: 'peachBreath', glyph: 'moon',
    texts: ['はぁ……♡', '吸って', 'おバカさん♡', '紅く染まって', 'お果てなさい'],
    finish: 'ごきげんよう。紅い夜は、まだ明けなくてよ', shapes: ['heart', 'lips', 'petal'], colors: ['#ff2d5a', '#b01040', W]
  },
  furWolf: {
    motif: 'heal', label: 'こわくないよ・満月の搾り取り', hits: 6, spread: 2.8, se: 'pamperPat', glyph: 'moon',
    texts: ['こわくないよー♡', 'よしよし', 'レベル出そうね♡', 'じょうずじょうず', 'ぜんぶ、ね♡'],
    finish: 'えらかったねぇ♡ ……もう、なんにも残ってないね', shapes: ['fluff', 'heart', 'paw'], colors: ['#c58bff', '#f6eeff', P]
  },
  beretDevil: {
    motif: 'trick', label: '小悪魔の大いたずら', hits: 6, spread: 2.0, se: 'insultGiggle',
    texts: ['ぺろっ♡', 'ひっかかった♡', 'チョロ～い', 'つんつん♡'],
    finish: 'いたずら大成功～♡', shapes: ['star', 'lips', 'heart'], colors: ['#c070ff', '#8fff7a', W]
  },
  momoImp: {
    motif: 'muchi', label: '桃色楽園・うずまり', hits: 4, spread: 2.4, se: 'pafuBounce', glyph: 'heart',
    texts: ['ぽよん♡', 'むぎゅ～', 'うずまって♡', 'ぽわぽわ～'],
    finish: 'キミの経験値、あったかぁい♡', shapes: ['bubble', 'heart', 'fluff'], colors: ['#ff8fc0', '#fff0f6', W]
  },
  smirkSuccubus: {
    motif: 'surround', label: '完全ざこ認定', hits: 6, spread: 2.2, se: 'insultGiggle', glyph: 'eye',
    texts: ['ざこさん♡', 'にやにや', 'うしろ取った♡', 'ざーこ♡'],
    finish: 'はい、一生ざこさん♡', shapes: ['heart', 'star', 'heartLine'], colors: ['#ff4fa3', '#c0104a', W]
  },
  shushCat: {
    motif: 'whisper', label: 'ないしょの夜', hits: 5, spread: 2.6, se: 'whisperPosho',
    texts: ['しー……', 'すり……♡', 'ないしょ', 'ふぅ……♡'],
    finish: '……今夜のことは、ないしょ', shapes: ['heart', 'dot', 'lips'], colors: ['#ffb84a', '#3fd6c9', W]
  },
  whisperTwins: {
    motif: 'obsess', label: '双子のステレオ囁き', hits: 6, spread: 2.4, se: 'whisperPosho',
    texts: ['（ささめ）ぽしょ', '（ひそか）ぽしょ♡', '（ささめ）右から', '（ひそか）左から♡'],
    finish: '（ささめ）もう、わたしたちの声しか（ひそか）……聞こえないね♡', shapes: ['lips', 'heart', 'bubble'], colors: ['#ff8fc8', '#2a5a6a', W]
  },
  // 強敵・第6弾
  shackleAne: {motif: 'capture', label: '鎖の双子・つながれた天国', hits: 5, spread: 2.2, se: 'lockClick', glyph: 'chain', texts: ['じゃらっ♡', 'つかまえた', 'きゅっ', 'もう逃げられない'], finish: 'つながれたまま、ずっと二人のもの♡', shapes: ['chain', 'heart', 'star'], colors: ['#c9a6ff', '#ff6fae', '#ffffff']},
  leashImo: {motif: 'capture', label: 'おさんぽリード・ずっと', hits: 5, spread: 2, se: 'lockClick', glyph: 'chain', texts: ['くいっ♡', 'こっちこっち', 'いい子♡', 'わんわん？'], finish: 'もう、首輪はずさないからね～♡', shapes: ['chain', 'heart', 'ribbon'], colors: ['#ff8fc8', '#c9a6ff', '#ffffff']},
  peachHorn: {motif: 'hug', label: '左右からぎゅっ・ハート合わせ', hits: 6, spread: 2.4, se: 'pafuBounce', glyph: 'heart', texts: ['右から♡', '左から♡', 'ぎゅ～っ', 'ぱふっ♡'], finish: '二人でひとつ……あなたも、ひとつにしてあげた♡', shapes: ['heart', 'bubble', 'star'], colors: ['#ff6f9a', '#9a7fff', '#ffffff']},
  violetHorn: {motif: 'pamper', label: 'すみれ色のとどめ', hits: 5, spread: 2.2, se: 'pamperHum', glyph: 'heart', texts: ['……なでなで', '……むにゅ', '……ふふ', '……おやすみ'], finish: '……すみれ色に、染まっちゃったね', shapes: ['petal', 'heart', 'bubble'], colors: ['#9a7fff', '#ff6f9a', '#ffffff']},
  tasteAo: {motif: 'lick', label: '……ぜんぶ、あじみ', hits: 5, spread: 2, se: 'tasteLick', texts: ['……ぺろ', '……あじみ', '……しるし', '……あまい'], finish: '……おいしかった', shapes: ['lips', 'dot', 'heart'], colors: ['#7fc8ff', '#ff6fa8', '#ffffff']},
  tasteKii: {motif: 'bite', label: '美食の双子・フルコース', hits: 7, spread: 2.4, se: 'deepDrainKiss', texts: ['いただきまーす♡', 'おかわり！', 'もぐもぐ♡', 'デザート♡', 'まだまだ！'], finish: '完食～♡ また味見させてね', shapes: ['lips', 'heart', 'star'], colors: ['#ffc46b', '#ff6fa8', '#ffffff']},
  streamerGal: {motif: 'selfie', label: 'バズり確定・神回', hits: 6, spread: 2.4, se: 'idolSparkle', glyph: 'eye', texts: ['はい、ドアップ♡', 'コメ欄やば', 'スパチャ♡', '神回！'], finish: 'バズり確定～♡ 切り抜き、いっぱい作られちゃうね', shapes: ['star', 'heart', 'dot'], colors: ['#ff7ac8', '#ffffff', '#1e1e24']},
  kunoichi: {motif: 'trick', label: 'くノ一秘伝・桃色吸精', hits: 6, spread: 2.4, se: 'missWhoosh', glyph: 'talisman', texts: ['にんっ♡', 'うしろだよ', '影縫い', 'むぎゅっ'], finish: '任務完了♡ ……あなたの経験値、里に持って帰るね', shapes: ['star', 'lips', 'heart'], colors: ['#ff9f6b', '#ff4f6e', '#ffffff']},
  casinoBunny: {motif: 'crush', label: 'オールイン・ヒッププレス', hits: 5, spread: 2.6, se: 'dokkan', glyph: 'coin', texts: ['ずしっ♡', 'ベット', '大当たり', 'まだどきませんわ'], finish: '配当は、あなたの全部。……ごちそうさま', shapes: ['star', 'heart', 'dot'], colors: ['#3fd6c9', '#ff7ac0', '#ffffff']},
  whimCat: {motif: 'hug', label: 'ねこの抱っこ天国', hits: 6, spread: 2.6, se: 'pafuBounce', glyph: 'paw', texts: ['むにゅうっ♡', 'とりかえしたい？', 'ぎゅーっ', 'にゃは♡'], finish: 'もう返してあげなーい。かわりに、あたしの胸あげる♡', shapes: ['paw', 'heart', 'bubble'], colors: ['#ffcf6b', '#ff7ac0', '#ffffff']},
  secretaryBunny: {motif: 'seal', label: '定時後のご奉仕', hits: 5, spread: 2.2, se: 'countBell', glyph: 'bell', texts: ['確認いたします', '残業です', '処理いたします', '……完了'], finish: '本日の業務、完了。あなたの経験値は、こちらで処理いたします', shapes: ['star', 'heart', 'dot'], colors: ['#6b8fff', '#3fd6e0', '#ffffff']},
  maskDJ: {motif: 'song', label: 'アンコール・ドロップ', hits: 6, spread: 2.4, se: 'musicBox', texts: ['……♪', 'ドンッ', '……♪', 'ドロップ♡'], finish: '……♪ フロア、満員', shapes: ['note', 'heart', 'star'], colors: ['#ffe14f', '#3fd6c9', '#ffffff']},
  bunChina: {motif: 'squeeze', label: '百穴同時・極楽', hits: 6, spread: 2.4, se: 'chinaGong', texts: ['ハイヤッ', 'ここのツボ', '効くネ？', '極楽ヨ♡'], finish: 'アイヤ、もう全身、気持ちいいツボになっちゃったネ', shapes: ['star', 'heart', 'dot'], colors: ['#ff6f8f', '#e8c36a', '#ffffff']},
  foxMiko: {motif: 'crush', label: '狐の嫁入り', hits: 5, spread: 2.6, se: 'foxHipAttack', glyph: 'fox', texts: ['ずっしり', 'お供えじゃ', 'こん♡', 'まだ乗っておるぞえ'], finish: 'これで夫婦じゃ。……もう、帰り道は無いぞえ', shapes: ['fluff', 'heart', 'star'], colors: ['#ff7a9a', '#e8c36a', '#ffffff']},
  clingyDevil: {motif: 'hug', label: 'ぜったい離さない', hits: 6, spread: 2.6, se: 'muchiPress', glyph: 'heart', texts: ['ぴったり♡', 'むにゅうっ', 'はなさない', 'ずーっと'], finish: 'ね？ 離れられなくなったでしょ♡', shapes: ['heart', 'bubble', 'star'], colors: ['#ff8fb8', '#c0104a', '#ffffff']},
  poleBunny: {motif: 'sway', label: 'ポールダンス・フィナーレ', hits: 5, spread: 2.6, se: 'hipBounce', texts: ['くるっ', 'ずしっ♡', '見てて', 'フィナーレ'], finish: 'ずっと見てたね♡ ……お代は、全部', shapes: ['star', 'heart', 'dot'], colors: ['#ffffff', '#ff6fae', '#3a3a48']},
  sheerFairy: {motif: 'shine', label: '妖精のゆりかご', hits: 5, spread: 2.4, se: 'dreamFloat', glyph: 'moon', texts: ['ふわぁ', 'きらきら', 'ふわり', 'ねんね'], finish: 'ふわふわ……もう、地面に戻れないね', shapes: ['star', 'heart', 'dot'], colors: ['#e6c8ff', '#9fe3ff', '#ffffff']},
  fallenTutor: {motif: 'crush', label: '個人授業', hits: 5, spread: 2.6, se: 'wallPress', glyph: 'cross', texts: ['はい、ここ', 'ずしっ♡', '居残りね', 'よくできました'], finish: 'はい、よくできました♡ ……明日も、居残りね', shapes: ['heart', 'star', 'dot'], colors: ['#ff6fae', '#4a4a5a', '#ffffff']},
  maskedNun: {motif: 'holy', label: '黒い告解室', hits: 5, spread: 2.6, se: 'repentToll', glyph: 'cross', texts: ['罪をひとつ', 'ずっしり', '懺悔を', '赦しは無い'], finish: '赦しは、ありません。……罪は、ずっと残るの', shapes: ['star', 'heart', 'dot'], colors: ['#e8c36a', '#c0204a', '#ffffff']},
  barBunny: {motif: 'crush', label: '閉店後のお会計', hits: 5, spread: 2.6, se: 'dokkan', glyph: 'coin', texts: ['ずしっ', 'ツケよ', 'お会計', 'まいど'], finish: 'まいど。……またツケで飲みにいらっしゃい', shapes: ['star', 'heart', 'dot'], colors: ['#c08b5a', '#a35cff', '#ffffff']},
  nappingMaid: {motif: 'pamper', label: '永遠のお昼寝', hits: 5, spread: 2.6, se: 'harpLullaby', glyph: 'moon', texts: ['ねんねん', 'ずしっ……', 'おやすみ', 'まだ眠って'], finish: 'ずっと、わたくしの下で、お眠りくださいませ', shapes: ['note', 'heart', 'star'], colors: ['#c9c9e8', '#ff8fc8', '#ffffff']},
  headMaid: {motif: 'service', label: 'メイド長のフルサービス', hits: 6, spread: 2.6, se: 'maidBell', glyph: 'crown', texts: ['お座りなさい', 'ずしっ', '総員', 'お受け取りを'], finish: 'ご満足いただけましたね。……では、お代を', shapes: ['star', 'heart', 'dot'], colors: ['#e0304f', '#e8c36a', '#ffffff']}
};
