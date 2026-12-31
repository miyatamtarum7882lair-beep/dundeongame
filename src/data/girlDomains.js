// File: src/data/girlDomains.js
// 女の子ごとの蜜室（2026-12-30。利用者：「基本 9×9 マスがその子の蜜室になり、マップそのものを変える」）。説明は docs/girl-domains.md
//   使えるのは、魔性の子（スキルウェブの中央が開いた子）だけ。開くのは battle/combatGirlDomain.js・開くときの見せ場は data/domainStages.js・地形を変えるのは dungeon/domainGround.js・描くのは ui/domain/
//   1 人 1 行：[見た目（ui/domain/looks.js）, 蜜室の名前, 効き目（下の DOMAIN_TRAITS）, 開くときのひとこと, 色（あれば）]
//     効き目は 1〜2 つ。どの子の蜜室でも、その子のウェブがぜんぶ開いて、技が蜜室のどこへでも届く（data/balance/systems.js の girlDomain）
//   名前は場所の名前。せりふは、その子らしく、短く。経験値や我慢が、中にいるだけで減る効き目は、作らない（docs/skill-kinds.md）

/**
 * 効き目：label 図鑑と記録に出す言葉・row 中にいるあいだの札（ui/domain/plate.js）に出す、短い言葉・val その右の数。数値は B.girlDomain.traits（間取りで育つと、変わる）
 *   どの蜜室にも共通の「吸われる経験値 ×2」は、ここには書かない（battle/combatDomainSense.js）
 */
export const DOMAIN_TRAITS = {
  mire: { label: '濃い床は、1 マスに 2 ターン', row: '濃い床で止まる', val: () => '2 ターン' },      // 沈む床・見とれる床：色の濃いマスだけ
  hop: { label: '置き物から、置き物へ現れる', row: '置き物から現れる' },        // 鏡・とばり・本棚の陰から出てくる
  swift: { label: '2 マスずつ動く', row: '速く動く', val: (n) => `${n.steps + 1} マス` },
  mend: { label: '傷が、ふさがっていく', row: '傷がふさがる', val: (n) => `+${Math.round(n.hpRate * 1000) / 10}%` },
  guard: { label: '攻撃が、通りにくい', row: '攻撃が通りにくい', val: (n) => `×${n.mul}` },
  reach: { label: '離れていても、触れてくる', row: '離れても触れてくる', val: (n) => `+${n.add} マス` },        // となりでしか使えない技も、離れて届く
  hold: { label: '捕まると、ほどきにくい', row: 'ほどきにくい', val: (n) => `×${n.mul}` },
  gather: { label: 'こぼれた経験値が、集まっていく', row: 'こぼれを集める', val: (n) => `${n.max} こ` },
  crowd: { label: 'まわりの子が集まるほど、多く吸われる', row: '集まるほど増える', val: (n) => `+${n.add}` },
  heat: { label: '経験値が、濃くなっていく', row: '濃くなっていく', val: (n) => `+${n.density}` },
  sure: { label: '技を、よけられない', row: 'よけられない' },
  dice: { label: '賽の目で、吸われる量が決まる', row: '賽の目' },         // 開いたときに 1 回だけ振る
  swell: { label: 'こぼれると広がり、叩くと縮む', row: 'こぼすと広がる', val: (n, z) => `${2 * z.r + 1}×${2 * z.r + 1}` }     // 5×5 で開き、11×11 まで
};

const TABLE = {
  // ---- ステージ 1 ----
  thiefChan: ['vault', '盗品の隠れ家', ['gather', 'swift'], 'ここにある物、ぜーんぶあたしの♡ あなたのぶんも、置いてってね'],
  kissDevil: ['void', 'キスマークの夜空', ['sure'], 'どこ見ても、くちびるだよ？ ……逃げ場、ないね♡'],
  peachGal: ['garden', 'もも畑の昼下がり', ['heat', 'gather'], 'ここ、あたしのもも畑っ！ 好きなだけ、休んでって♪', { base: '#8cc46a', bloom: '#ff9fb8' }],
  jitoMaid: ['manor', 'ご主人様の仕置き部屋', ['sure'], '……お部屋の支度が、できました。もう、出られませんよ'],
  sweetOnee: ['boudoir', '甘やかしの間', ['hold', 'mend'], 'おつかれさま。ここなら、だれも怒らないからね'],
  fallenSister: ['chapel', '懺悔の床', ['mire'], 'ひざまずきなさい。……ここは、わたくしの聖堂です', { base: '#4a3a5e' }],
  fallenDancer: ['stage', '堕落の舞台', ['mire', 'swift'], '幕が上がるわ。……あなたの席は、舞台の上よ'],
  pinkBreathImp: ['steam', '桃色の吐息だまり', ['heat'], 'ふーっ……♡ お部屋いっぱい、あたしの息だよ'],
  bustSuccubus: ['throne', 'サキュバスの謁見室', ['reach'], 'ようこそ、私のお部屋へ。……まずは、ご挨拶からね♡'],
  plumpGal: ['club', 'ギャルのたまり場', ['hold'], 'うちの部屋、せまいけど。……くっつけば、入れるっしょ♡', { base: '#4a2c50' }],
  nekoMaid: ['manor', '猫だまりの客間', ['gather', 'swift'], 'ここ、わたしの縄張りにゃ。落ちてる物は、ぜんぶもらうにゃ♪'],
  soleImp: ['lace', 'あしうらの遊び場', ['mire'], 'ぜんぶ、あたしが歩いた床だよ。……踏まれてるのと、同じだね♡'],
  sexyBunny: ['casino', 'バニーの特等席', ['sure'], '特等席へご案内～♡ ……お帰りは、あちらじゃなくて、ないの'],
  traineeSuccubus: ['lab', 'はじめての蜜室', ['swell', 'heat'], 'で、できた……！ 先輩、見ててください。わたしの蜜室です！'],
  bustOnee: ['nursery', 'お昼寝の部屋', ['hold', 'mend'], 'お布団、あたためておいたよ。……ほら、おいで'],
  hipOnee: ['throne', 'お姉さんの椅子部屋', ['guard'], '座る場所なら、あるでしょう？ ……私の、足もとに'],
  hipThief: ['alley', '抜け道だらけの路地', ['hop'], '出口は、どれでしょう。……ぜんぶ、あたしに続いてるけど♪'],
  nigiIdol: ['stage', 'にぎにぎ握手会場', ['reach', 'crowd'], '今日は貸し切り握手会っ！ ……手、離すの禁止だよ♡'],
  thighBunny: ['boudoir', 'むちもものひざ枕', ['hold'], '枕、いっぱい並べたの。……どれも、あたしのひざだけど♡'],
  princess: ['throne', 'おひめさまの大広間', ['crowd', 'guard'], 'ここは、わたくしのお城。……跪くところから、始めましょう？'],
  // ---- ステージ 2・3 ----
  witchSuccubus: ['witch', '魔女の釜の底', ['heat', 'sure'], 'ようこそ、お鍋の中へ。……ことこと、煮えてきたわね'],
  kissBunny: ['club', '投げキッスの花道', ['sure'], '花道のどこにいても、ちゃーんと届けてあげる♡'],
  hypnoSister: ['chapel', '清らかな鐘楼', ['mire', 'sure'], '目を閉じて。……鐘の音だけ、聞いていてくださいね'],
  twinAngel: ['heaven', 'ささやきの雲間', ['sure', 'crowd'], '右も左も、わたしたちの声。……迷子になっても、いいんだよ'],
  twinDevil: ['void', '内緒ばなしの闇', ['reach', 'crowd'], 'まっくらでしょ？ ……耳もとにいるの、だーれだ'],
  meltBunny: ['steam', 'とろとろ蒸し風呂', ['heat', 'mire'], 'あっつーい……♡ ここ、ぜんぶとけちゃうの'],
  bigHipBunny: ['club', '大きなバニーの指定席', ['guard', 'mire'], 'せまくしちゃって、ごめんね？ ……でも、どかないの♡'],
  pleadBunny: ['nursery', 'おねだり部屋', ['hold'], 'もうちょっとだけ、いて？ ……ドアは、しまっておいたから'],
  backBunny: ['mirror', '背中合わせの鏡部屋', ['hop'], 'うしろ、ふり向いてごらん。……ほら、またうしろ♡'],
  loveBunny: ['garden', 'ふたりきりの花園', ['mend', 'sure'], 'ここね、ふたりのために作ったの。……だれも、来ないよ'],
  pamperOnee: ['boudoir', 'ひとりじめの寝室', ['hold', 'guard'], '外のことは、忘れましょうね。……私だけ見ていれば、いいの'],
  shrinkWitch: ['witch', '小人の箱庭', ['mire'], 'あら、床が広いでしょう？ ……あなたが、小さいのよ', { base: '#4a3a6a' }],
  gooGirl: ['goo', '黒い粘液の沼', ['swell', 'mire'], 'とぷん……。ここは、ぜんぶ、わたし。……どこを踏んでも、わたし'],
  clingBunny: ['boudoir', 'くっつき毛布', ['hold', 'swift'], 'さむいから、毛布の中ね。……あたしつきの♡', { base: '#c08a5a' }],
  casinoBunny: ['casino', '負けられない賭場', ['dice'], 'さあ、張って張って。……賭けるのは、あなた自身だけどね♡'],
  // ---- ステージ 4 ----
  headMaid: ['manor', 'メイド長の執務室', ['crowd', 'sure'], '本日より、こちらがお客様のお部屋でございます。……鍵は、私が'],
  brattyMaid: ['manor', 'ネコメイドの遊び部屋', ['swift', 'gather'], 'にゃはっ、入ってきちゃった～。……おもちゃは、キミだよｗ'],
  wetMaid: ['pool', '水びたしの洗濯場', ['mire', 'heat'], 'あらあら、あふれちゃいました。……いっしょに、濡れましょうか'],
  skirtMaid: ['mirror', 'たくし上げの衣装部屋', ['sure'], '鏡だらけで、困るでしょう？ ……どこを見ても、わたくしです'],
  maskedNun: ['chapel', '沈黙の礼拝室', ['hold', 'sure'], '……。……ここでは、声も、祈りも、届きません', { base: '#32284a' }],
  glassSaint: ['goo', 'スライムの標本室', ['mire', 'heat'], '瓶の蓋、ぜんぶ開けておいたの。……みんな、おなかがすいているわ', { base: '#2a1d3e', deep: '#5e9a4c', shine: '#c8f7a8' }],
  tamer: ['gym', 'しつけの広場', ['crowd', 'reach'], 'はい、おすわり。……この輪の中では、ボクの言うことを聞くんだよ', { base: '#c49458' }],
  hoseOnee: ['lace', 'パンスト織りの間', ['mire'], '床まで、薄いナイロンだよ。……足、すべるでしょ', { kind: 'sole', base: '#3a323c' }],
  milkMama: ['nursery', 'ベビーサークル', ['hold', 'heat'], 'はーい、ここから出ちゃだめでちゅよ～', { kind: 'cradle' }],
  secretarySucc: ['office', '終わらない残業室', ['hold', 'sure'], '定時？ ……この部屋の時計には、針がありませんの'],
  latexDoll: ['rubber', 'ゴム張りの箱', ['hold', 'guard'], '……命令ヲ、確認。コノ部屋ニ、出口ハ、アリマセン'],
  smugAngel: ['heaven', '天使の採点室', ['sure'], 'ここでは、わたしが神さま。……はい、0 点♪'],
  veilDancer: ['stage', 'ヴェールの舞台', ['mire', 'hop'], '舞台へ、どうぞ。……幕が下りるまで、帰れないの', { kind: 'stage', base: '#a8733c' }],
  bustFox: ['shrine', 'もみくちゃ稲荷', ['crowd', 'reach'], '参拝ありがと～♡ ……押さないでね？ 押すけど'],
  peonyFox: ['garden', '牡丹の庭', ['hop', 'mend'], '咲きなんし。……ここは、ぜんぶ、わっちの庭', { kind: 'garden', base: '#5c8a4e', bloom: '#ff6f9f' }],
  oldFox: ['shrine', '千年の社', ['hop', 'sure'], '千年ぶんの化かし、受けてみるかえ？', { base: '#5a3a30' }],
  // ---- ステージ 5 ----
  queenSucc: ['throne', '女王さまの謁見の間', ['crowd', 'sure'], '頭が高いわ。……ここでは、床を見ていなさい'],
  hushCat: ['alley', 'ないしょの屋根裏', ['hop', 'swift'], 'しーっ……。ここ、だれにも教えてないんだから'],
  dragonMiko: ['vault', '竜の宝物庫', ['gather', 'guard'], 'ここにある物は、髪の毛一本まで我のもの。……そなたもじゃ'],
  lickOnee: ['void', '見せつけの暗室', ['reach'], '灯りは、これだけ。……ちゃんと、見ていてね'],
  dropoutMage: ['lab', '暴走した実験室', ['dice', 'heat'], 'わわっ、また失敗……！ と、止まらないんですけど!?'],
  crestGal: ['club', 'ネオンの刻印部屋', ['heat', 'sure'], '光ってんの、ぜんぶウチの紋。……キミにも、移っちゃうかもね'],
  fallingAngel: ['heaven', '羽根の落ちる雲', ['mend', 'heat'], 'わたしの雲、少し黒くなっちゃった。……いっしょに、落ちる？'],
  scentBunny: ['garden', '残り香の温室', ['heat', 'sure'], '深呼吸して。……もう、わたしの匂いしかしないでしょ', { base: '#5f8a58', bloom: '#ff5f7f' }],
  squatBunny: ['manor', 'しゃがみ待ちの控え室', ['guard', 'crowd'], '次のかた、どうぞ。……といっても、ずっとあなたの番ですけど'],
  whiteSucc: ['heaven', '純白のゆりかご', ['mend', 'hold'], '真っ白でしょう？ ……汚すのも、洗うのも、私の役目よ'],
  bellGirl: ['shrine', '鈴なりの境内', ['crowd', 'sure'], 'りん、りん……。鳴るたび、みんな、こっちに来るよ'],
  crowdOnee: ['train', '終わらない満員電車', ['hold', 'crowd'], '次の駅？ ……この電車、止まらないの'],
  copyImp: ['mirror', 'まねっこの鏡', ['hop'], 'あたしがキミで、キミがあたし。……どっちが本物でしょー？'],
  prefect: ['classroom', '風紀指導室', ['sure', 'mire'], '廊下は走らない。この部屋では……歩くのも、許可制です'],
  clawFiend: ['throne', '爪あとの玉座の間', ['crowd', 'reach'], 'ここは妾の口の中と同じじゃ。……噛まれぬだけ、ありがたく思え', { kind: 'throne', base: '#4a1f5a' }],
  collarImp: ['cell', '首輪の飼育部屋', ['hold', 'reach'], 'リードの長さは、この部屋のぶんだけ。……お散歩、しよ？'],
  rainOnee: ['rain', 'やまない雨の街角', ['mire', 'heat'], '……まだ、やまないね。傘、もう少し入っていきなよ', { kind: 'umbrella' }],
  pirate: ['deck', '海賊船の甲板', ['gather', 'swift'], 'ようこそ、あたしの船へ！ ……降りる港は、ないけどね'],
  seniorWitch: ['classroom', '上級生の特別教室', ['crowd', 'mire'], 'ここは教室。……先生の言うことは、聞くのよ', { kind: 'classroom' }],
  bully: ['alley', '呼び出しの校舎裏', ['guard', 'hold'], 'ちゃんと来たじゃん。……だれも来ないよ、ここ'],
  peachHorn: ['boudoir', '姉妹の寝室', ['mend', 'hold'], 'ベッド、空いてるよ？ ……ずーっと、空けてあったの', { kind: 'bed' }],
  violetHorn: ['boudoir', '妹の寝台', ['reach', 'hold'], '……お姉ちゃんには、ないしょ。鍵、かけちゃった', { base: '#6a4a9a' }],
  pinkSaint: ['chapel', '桃色の大聖堂', ['mend', 'sure'], 'お赦しします。……ここで、何度でも', { base: '#c86aa0' }],
  // ---- 召喚の子 ----
  tongueFiend: ['goo', '深紅の蜜の沼', ['mire', 'reach'], 'ようこそ、あたしのお皿の上へ。……ぺろりと、いただくからね♡', { base: '#7a1f4a', deep: '#c23a78', shine: '#ffd0e4' }],
  hornNun: ['chapel', '背教の地下聖堂', ['crowd', 'sure'], '祈りなさい。……聞いているのは、神さまではないけれど', { base: '#5a1f30' }],
  goldEmpress: ['vault', '黄金の宮殿', ['gather', 'crowd'], '床も壁も、わらわの金じゃ。……そなたの値も、つけてやろう'],
  throneHips: ['throne', '目かくしの玉座の間', ['guard', 'mire'], '……見えなくても、わかる。あなたの足音、もう逃げてない', { base: '#2c4a8a' }],
  roseBride: ['garden', '薔薇園の式場', ['mend', 'reach'], '誓いの場所へ、ようこそ。……花びらの数だけ、誓ってね', { base: '#4f7a4a', bloom: '#e02060' }],
  moonWolf: ['moon', '銀月の狩り場', ['swift', 'sure'], '月が出た。……走れ。追いつくまでが、狩りだ'],
  tailMaw: ['goo', 'しっぽの巣穴', ['reach', 'gather'], 'ここ、しっぽのおうちなの。……ごはんの時間だよ', { base: '#4a2a6a', deep: '#8a4ab0', shine: '#f0c8ff' }],
  // ---- 東洋の町 ----
  sealNymph: ['shrine', 'おあずけの札の庭', ['mire', 'guard'], 'お札は、八十一枚。……ぜんぶはがすまで、おあずけです', { base: '#7a5a78' }],
  yuFox: ['moon', '幻の湖畔', ['hop', 'guard'], 'この景色、どこまでが夢か……当ててみせて？', { base: '#3e5a8a' }],
  fallenPaladin: ['chapel', '誓いを捨てた聖堂', ['guard', 'reach'], 'この剣を置いた場所だ。……おまえも、ここで置いていけ', { base: '#6a5a40' }],
  nurseImp: ['infirmary', '注射の順番待ち', ['sure', 'mend'], '次のかたー♡ ……って、あなたしかいないんだけどね'],
  pandaMaid: ['washitsu', 'お世話係の茶館', ['hold', 'mend'], 'お茶が入ったよ。……今日は、帰らないお客さんだね'],
  goldBikini: ['beach', '黄金の砂浜', ['mire', 'heat'], 'ウチのプライベートビーチ♡ ……日が沈むまで、いてよね', { base: '#f0cf80' }],
  // ---- サキュバス学園 ----
  hipSwayDancer: ['stage', '舞姫のお披露目台', ['mire', 'sure'], '一曲、おつきあいくださいな。……終わりは、私が決めますけど'],
  brushSensei: ['washitsu', '墨の香りの書道室', ['sure', 'heat'], '背すじを伸ばして。……この部屋の紙は、あなたですよ', { ink: true }],
  cleavageWitch: ['witch', '帽子の中の魔女部屋', ['hold', 'reach'], '私の帽子の中へ、いらっしゃい。……底は、ないのよ'],
  kissmarkCheer: ['gym', '応援団の特設席', ['crowd', 'mend'], 'フレー、フレーッ！ ……応援してるの、相手のほうだけどね！'],
  toeGymnast: ['gym', '新体操の演技面', ['reach', 'swift'], '13 メートル四方、ぜんぶあたしの演技面。……見ててね？', { base: '#cfe0f4' }],
  padlockMaid: ['cell', '南京錠の部屋', ['hold', 'sure'], '鍵、ぜーんぶ飲んじゃった。……うそ。でも、開けないよ？'],
  heartHandsMaid: ['cafe', 'ハートの特別室', ['heat', 'mend'], 'おかえりなさいませ♡ ……おでかけは、もう、なしですよ？'],
  hipDropNurse: ['infirmary', '保健室の奥のベッド', ['guard', 'mend'], '顔色が悪いわね。……今日はもう、ここで休んでいきなさい'],
  lickClerk: ['cafe', '閉店後の購買部', ['gather', 'reach'], 'もう閉店だよ。……だから、お客さんは、あなただけ', { base: '#8a6ab0' }],
  candyBunny: ['candy', '飴玉の小屋', ['mire', 'heat'], 'ぴょん。……あまーい床、くっつくでしょ？'],
  stockingHonor: ['lab', '優等生の調合室', ['heat', 'sure'], '分量は、完璧です。……あなたの足どりも、計算どおり'],
  flickRunner: ['gym', 'ひとりじめのトラック', ['swift', 'sure'], 'このコース、あたしの庭だから！ ……ゴールは、ないよ？', { base: '#c8604a' }],
  fanserviceIdol: ['stage', '貸し切りライブ', ['crowd', 'sure'], '今日の客席、キミひとり！ ……歌もハートも、ぜんぶあげる♡'],
  pressChemist: ['lab', '化学部の密閉室', ['hold', 'guard'], '換気扇は止めた。……さて、実験を始めようか'],
  pafuMaid: ['cafe', 'ふわふわメイド喫茶', ['mend', 'hold'], '特別メニュー、入りまーす♪ ……お会計は、できませんよ？'],
  thighSensei: ['washitsu', '古文の間', ['hold', 'mire'], '「籠もる」と書いて、なんと読みますか。……今の、あなたです'],
  heartbeatLibrarian: ['library', '心音の閉架書庫', ['mire', 'sure'], 'しずかに。……ここでは、鼓動しか、聞こえないの'],
  stringSensei: ['classroom', '解の出ない教室', ['reach', 'mire'], '出口までの距離を、求めなさい。……答えは「なし」よ'],
  bustPresident: ['office', '生徒会長の天秤室', ['sure', 'crowd'], '採決を取ります。……あなたの退室に、賛成の者は？', { base: '#3a4a86' }],
  kneadKickSwimmer: ['pool', '貸し切りプール', ['mire', 'swift'], '足、つかないでしょ。……大丈夫、ほぐしてあげるから'],
  bosomMiko: ['shrine', '狐巫女の奥の院', ['mend', 'hold'], '奥の院へ、ようこそ。……ぬくもりは、逃がしませぬ'],
  thighClampAdventurer: ['alley', '冒険部の秘密基地', ['hold', 'swift'], 'ここ、うちの秘密基地！ ……入ったら、もう隊員だからね', { base: '#8a7a58' }],
  liftGal: ['beach', '放課後の臨海コート', ['swift', 'reach'], '砂の上、走りにくいっしょ？ ……あたしは、慣れてるけど'],
  // ---- 花ひらく水の都（2026-12-30。data/lagoonGirls.js） ----
  sweetsBunny: ['candy', '売り切れないお菓子屋', ['gather', 'guard'], '閉店時間は、ありません♡ ……ぜんぶ食べるまで、帰れませんよ？'],
  shoeCat: ['alley', '片方だけの靴屋', ['hop', 'reach'], '……片方、どこかにいった。見つかるまで、出られないよ', { base: '#4a5878' }],
  beddingOnee: ['boudoir', '朝の来ない天蓋', ['hold', 'mend'], '朝は、来ないの。……だから、もう起きなくていいのよ♡', { base: '#8a7ac8' }],
  powderImp: ['mirror', '粉雪の鏡台', ['heat', 'swift'], 'ようこそ、お化粧室へ♡ ……真っ白にして、桃色に染めてあげる', { base: '#c888b0' }],
  jewelSeer: ['void', '星見の宝石箱', ['sure', 'dice'], '箱の中から、星は見えまして？ ……出口は、見えませんけれど', { base: '#241c54' }],
  rougeVampire: ['manor', '映らない化粧室', ['hold', 'mend'], 'この部屋の鏡に、映るのはあなただけ。……よく、見ていてあげる', { base: '#5a1830' }],
  tapeCat: ['lace', '出られない試着室', ['swift', 'gather'], 'カーテン、しめたにゃ♡ ……似合うのが決まるまで、出さないよ', { base: '#2f6a66' }],
  windupLady: ['nursery', '人形たちの茶会', ['crowd', 'guard'], 'お茶会へ、ようこそ。……お席は、もう決まっておりますの', { base: '#8fa8e0' }],
  nailArtist: ['cafe', '乾くまでのサロン', ['sure', 'heat'], '乾くまで、お手はそのままで。……ええ、ずっとです♡', { base: '#ffc4b8' }],
  ferryCaptain: ['deck', '岸に着かない渡し舟', ['crowd', 'reach'], '本船は、どこの岸にも着きません。……おつかまりください', { base: '#6a7aa8' }],
  roseWitch: ['garden', '真夜中の薔薇園', ['gather', 'heat'], '真夜中にだけ、咲く園よ。……あなたが負けるほど、よく咲くの', { base: '#4a3050' }],
  wrapBunny: ['boudoir', 'ほどけない包み', ['guard', 'reach'], 'つ、包んじゃいました……。り、リボン、ほどかないでくださいね', { base: '#e8a0c8' }],
  railingGal: ['beach', '日の暮れない夕涼み', ['mire', 'sure'], 'ここ、ずーっと夕方なんだよね♡ ……帰る時間、来ないよ？', { base: '#e8a070' }],
  flowerWolf: ['garden', '満月の花畑', ['swift', 'hop'], '今夜は満月！ ……ここ、ぜーんぶ、追いかけっこの場所だよ♡', { base: '#5a8a6a' }],
  parasolSuccubus: ['moon', 'お得意さまの月の間', ['hold', 'heat'], 'お得意さまだけの、お部屋ですわ。……月が沈むまで、どうぞ♡'],
  // ---- もと仲間の 4 人（2026-12-31。data/fourGirls.js） ----
  maidAlly: ['manor', '外出禁止のご主人様の部屋', ['hold', 'crowd'], 'お部屋の支度が、できました♡ ……外のことは、もう、お忘れくださいね', { base: '#a86a88' }],
  gyaruAlly: ['club', '負け顔アルバムの部屋', ['heat', 'sure'], 'じゃーん、わたしの部屋♡ ……壁の写真、ぜ〜んぶ、おにーさんの負け顔', { base: '#5a3a68' }],
  chinaAlly: ['washitsu', '骨抜きの施術院', ['sure', 'hold'], 'はい、いらっしゃ〜い。……帰り道？ 骨がないと、無理じゃない？笑', { base: '#4a3a70' }],
  loverAlly: ['boudoir', 'ふたりの小さなおうち', ['hold', 'reach'], '「ただいま」って、言って？ ……ここ、わたしたちのおうちだよ♡', { base: '#e89ab0' }],
  // ---- 堕ちた仲間 ----
  fallenPriest: ['chapel', '帰れない祈り場', ['mend', 'hold'], '……もう、帰らなくていいんですよ。ここで、いっしょに'],
  fallenMage: ['witch', '書きかえた魔法陣', ['heat', 'sure'], '見て、ぜんぶ書きかえたの。……あなたを、出さない式に'],
  fallenMonk: ['gym', '果たし合いの道場', ['swift', 'hold'], '勝ったら、出してあげる。……でも、もう、勝てないでしょ？', { base: '#a8784a' }]
};

/** ウェブも技も持たない、おまけの子の蜜室（表に無い子） */
const FALLBACK = ['void', 'ふたりきりの闇', ['heat'], 'ここには、もう、だれも来ないよ'];

const cache = new Map();
/** その子の蜜室：{ look, name, traits, line, kind（その子のしくみが見る種類）, tone（色） } */
export function girlDomainOf(speciesId) {
  if (cache.has(speciesId)) return cache.get(speciesId);
  const [look, name, traits, line, opt = {}] = TABLE[speciesId] ?? FALLBACK;
  const { kind = 'girl', ...tone } = opt;
  const d = Object.freeze({ species: speciesId, look, name, traits: Object.freeze([...traits]), line, kind, tone: Object.freeze(tone) });
  cache.set(speciesId, d);
  return d;
}
export const GIRL_DOMAIN_IDS = Object.keys(TABLE);

/** 蜜室の技。前からその子の技だったもの（魔性になるまで使えない）は、その技のまま。ほかの子は、みんなで使う 1 つ */
export const DOMAIN_SKILL = 'girlDomain';
const OWN_SKILL = { milkMama: 'mmCradle', veilDancer: 'vdStage', peachHorn: 'phBed', rainOnee: 'roUmbrella', peonyFox: 'pfGarden' };
export const domainSkillOf = (speciesId) => OWN_SKILL[speciesId] ?? DOMAIN_SKILL;
const ALL_SKILLS = new Set([DOMAIN_SKILL, ...Object.values(OWN_SKILL)]);
export const isDomainSkill = (skillId) => ALL_SKILLS.has(skillId);
