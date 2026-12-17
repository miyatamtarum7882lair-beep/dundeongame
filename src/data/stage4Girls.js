// File: src/data/stage4Girls.js
// ステージ 4（大娼館 桃源楼）の 16 人（2026-12-01。docs/stage4/design.md）の、技の表。
//   この表から、技の定義（skills.js）・技の数値（balance.js の skills）・技の名前と演出（stages/stage4.js）・技の台詞（dialogue/stage4.js）を作る。
//   しくみの数値は STAGE4_GIRL_CFG（balance.js の girls）。しくみは battle/girls/stage4/<子のID>.js
//
// 表の書き方：[技の ID, 名前, 部位, 型, 台詞（使うとき）, 中身の一文]（ステージ 3 と同じ）
//   型：atk 通常攻撃 / bind 拘束技 / single 一撃の技 / pose 見せる技（離れていても） / big 得意技（その子のシーン） /
//       ask 誘い / sig 看板の攻め（床の予告） / alt ウェブで覚える技 / ult ウェブの必殺技 / center ウェブの中央の技
//   spill：こぼれ技（SPILL）・こぼれ拘束（SPILL_BIND）は、下の一覧に技の ID を書く

// ステージ 4 の子の攻めの強さ（ステージ 3 の 1.7 より、少し強い）。自動プレイ（Lv5000）で合わせる
export const STAGE4_POWER = 1.9;
const P = (x) => Math.round(x * STAGE4_POWER * 1000) / 1000;

export const STAGE4_TABLE = {
  headMaid: {
    color: '#c0304f', sig: '献立の予告', boss: true,
    skills: [
      ['hmTouch', 'お手を拝借', 'hand', 'atk', ['失礼いたします', 'お手を', 'お行儀よく', 'お手を拝借']],
      ['hmBind', 'ご奉仕の抱擁', 'bust', 'bind', '動かないでくださいね。……ご奉仕の最中です'],
      ['hmTidy', 'お片付け', 'hip', 'bind', '散らかしたものは、片付けませんと'],
      ['hmHip', 'お尻の給仕', 'hip', 'single', 'お次は、こちら', '大きなお尻が、ゆっくり下りてくる……'],
      ['hmOrder', '言いつけ', 'mouth', 'single', '走らないでくださいね', '静かな声が、背すじに刺さる……'],
      ['hmCall', 'お呼び出し', 'hand', 'pose', 'お呼びでございます'],
      ['hmBig', 'フルコース', 'bust', 'big', '最後のお品は……あなたの全部でございます♡'],
      ['hmAsk', 'お茶のお誘い', 'mouth', 'ask', 'お茶でも、いかがです？ ……わたくしと、ふたりきりで'],
      ['hmSig', '献立の予告', 'hip', 'sig'],
      ['hmAlt', '脚のおもてなし', 'foot', 'alt', 'どうぞ、足もとへ', '長い脚が、ゆっくり絡みつく……'],
      ['hmUlt', '総動員', 'bust', 'ult', '皆さん、お客様です'],
      ['hmCenter', 'メイドの誓い・全身のご奉仕', 'bust', 'center', 'あなたの全部、いただきます。……残さず♡']
    ]
  },
  brattyMaid: {   // 2026-12-02：遠隔耳舐め魔法を中心に作り直し（技の ID はそのまま）
    color: '#ff5fa8', sig: 'ざらざら舌のしるし',
    skills: [
      ['bmPaw', '耳ぺろ', 'mouth', 'atk', ['ぺろっ♡', 'にゃーん', 'ざーこ♡', 'ぺろぺろ～']],
      ['bmPin', '耳なめおさえこみ', 'mouth', 'bind', '動いちゃだめ～♡ ……耳、なめほうだい'],
      ['bmSnatch', '耳打ち', 'mouth', 'single', 'ざーこ♡ ……ざーこ♡', '耳もとで、何度もささやかれる……'],
      ['bmPlay', 'むにゅっと押しつけ', 'bust', 'single', 'ほらほら～、さわりたいんでしょ？', '胸を、顔にむにゅっと押しつけられる……'],   // 2026-12-03：手（じゃれつき）から胸に
      ['bmBait', '耳かして？', 'mouth', 'pose', 'ねえ、耳かして？ ……遠くからでも、なめてあげる♡'],
      ['bmBig', '耳イキさせ', 'mouth', 'big', 'ほら、耳だけで……イっちゃえ、ざこ♡'],
      ['bmAsk', '耳そうじ、してあげよっか？', 'mouth', 'ask', '耳そうじ、してあげよっか？ ……舌で♡'],
      ['bmSig', 'ざらざら舌のしるし', 'mouth', 'sig'],
      ['bmTail', '両耳なめ', 'mouth', 'alt', 'こっちの耳も～♡', '魔法の舌が、もう片方の耳にも届く……'],
      ['bmUlt', '耳の奥まで', 'mouth', 'ult', 'ぜんぶ、耳から吸い出してあげる♡'],
      ['bmCenter', 'メイドの誓い・一生、耳なめ係', 'mouth', 'center', 'これから毎日、耳なめてあげる♡ ……ざこご主人さま']
    ]
  },
  wetMaid: {
    color: '#40b0e0', sig: 'ハートの雨',
    skills: [
      ['wmPat', 'ぺたっ', 'mouth', 'atk', ['つめたい？', 'ちゅっ', 'あ、当たっちゃった', 'ぴちゃっ♡']],
      ['wmSqueeze', '絞り', 'bust', 'bind', 'ぎゅーっ'],
      ['wmHug', 'びしょ濡れの抱擁', 'bust', 'bind', '離しませんよ……いいこだから♡'],
      ['wmSplash', 'ハートのしぶき', 'mouth', 'single', 'はい、びしょびしょ', '濡れたハートが、顔じゅうに弾ける……'],
      ['wmBounce', '跳ねキッス', 'mouth', 'single', 'うしろ、失礼します', '壁で跳ねたキスが、背中に当たる……'],
      ['wmPuddle', '水たまり', 'bust', 'pose', 'すべりますよ？'],
      ['wmBig', 'しぶきの嵐', 'mouth', 'big', 'ぜんぶ、受けとめて♡'],
      ['wmAsk', 'ふいてあげます', 'bust', 'ask', 'びしょびしょですね……ふいてあげます♡'],
      ['wmSig', 'ハートの雨', 'mouth', 'sig'],
      ['wmCurve', '曲がるキッス', 'mouth', 'alt', 'そっちに逃げても、だめ', '飛んできたキスが、くいっと曲がる……'],
      ['wmUlt', 'びしょ濡れのご奉仕', 'bust', 'ult', '絞ってあげますね'],
      ['wmCenter', 'メイドの誓い・溺れるキス', 'mouth', 'center', 'もう、わたしのキスでしか息ができませんね……♡']
    ]
  },
  skirtMaid: {
    color: '#8a6ad0', sig: 'スカートの影',
    skills: [
      ['smSweep', 'すそ払い', 'foot', 'atk', ['失礼', 'あら', 'ご覧になって？', 'ふわり']],
      ['smThigh', '太ももの檻', 'foot', 'bind', '逃がしません。……ずっと、見たかったのでしょう？'],
      ['smChest', '胸の給仕', 'bust', 'bind', 'お口、開けて'],
      ['smPeek', 'ちら見せ', 'foot', 'single', 'もう少し、上まで……見たいですか？', 'たくし上げたスカートから、太ももがのぞく……'],
      ['smCrush', '太ももの押しつぶし', 'foot', 'single', 'きゅっ', '太い太ももに挟まれて、押し出される……'],
      ['smPull', '太ももで引き寄せ', 'foot', 'pose', 'こちらへ'],
      ['smBig', 'たくし上げの極み', 'foot', 'big', 'いちばん上まで、見せてあげます'],
      ['smAsk', 'ご覧になります？', 'foot', 'ask', 'ご覧になります？ ……もっと近くで'],
      ['smSig', 'スカートの影', 'foot', 'sig'],
      ['smServe', '胸のおもてなし', 'bust', 'alt', 'どうぞ、召し上がれ', 'ブラウスを押し上げる胸が、顔に寄せられる……'],
      ['smUlt', 'メイド長の右腕', 'foot', 'ult', 'メイド長に代わって、お仕置きです'],
      ['smCenter', 'メイドの誓い・太ももの奥', 'foot', 'center', 'もう、太ももの間から出られませんね♡']
    ]
  },
  maskedNun: {
    color: '#7a50c0', sig: '見てしまった罪',
    skills: [
      ['mnBless', 'お尻の祝福', 'hip', 'atk', ['……', 'しーっ', '……祝福を', '……見ましたね']],
      ['mnPunish', 'お尻の懺悔', 'hip', 'bind', '……見ましたね。お尻の下で、懺悔なさい'],
      ['mnAlms', 'お尻の喜捨', 'hip', 'single', '捧げなさい', '押しつぶされて、経験値がこぼれる……'],
      ['mnHush', '沈黙の指', 'mouth', 'single', 'しーっ', 'マスク越しの指が、唇にあてられる……'],
      ['mnRoom', '懺悔室', 'hip', 'pose', 'ふたりきりです'],
      ['mnBig', 'マスクを外す', 'mouth', 'big', '……ここからは、口で'],
      ['mnAsk', '告解', 'hip', 'ask', '……告白しなさい。何を、考えていたか'],
      ['mnSig', '見てしまった罪', 'hip', 'sig'],
      ['mnSit', 'お尻の衝撃', 'hip', 'alt', '……座ります', '大きなお尻が、床ごと沈む……'],
      ['mnUlt', '赦しの下敷き', 'hip', 'ult', '重さも、赦しのうちです'],
      ['mnCenter', '堕落の契り・懺悔の夜', 'hip', 'center', 'あなたの罪は、ぜんぶお尻で清めます']
    ]
  },
  // 2026-12-01：ステンドグラスの聖女 → ドレインスライムの魔女（id は glassSaint のまま）。お腹のドレインスライムを植えて、育てて、咲かせる
  glassSaint: {
    color: '#a060e0', sig: 'スライムの苗床', unique: true,
    skills: [
      ['gsTouch', 'スライムの指先', 'hand', 'atk', ['ぬるっ♡', 'お腹の子は、元気？', 'いい子ね', 'ぷるん♡']],
      ['gsHug', 'スライムの抱擁', 'bust', 'bind', 'お腹の子と、いっしょにぎゅー♡ ……ほら、育ってる'],
      ['gsDrip', 'スライムの雫', 'mouth', 'single', 'あーん……♡', '口に垂らされたスライムが、お腹へ流れこむ……'],
      ['gsSpread', 'スライムまき', 'hand', 'single', 'ほら、こぼれちゃう♡', 'まかれたスライムに、経験値をからめとられて、こぼれる……'],
      ['gsLull', 'お腹の子守歌', 'mouth', 'pose', 'ねんねん、お腹の子……早く大きくなあれ♡'],
      ['gsBig', '早咲きの儀', 'bust', 'big', 'もう待てない……咲かせてあげる、ぜんぶ♡'],
      ['gsAsk', 'お腹、なでてあげる', 'bust', 'ask', 'お腹の子、なでてあげましょうか……♡'],
      ['gsSig', 'スライムの苗床', 'bust', 'sig'],
      ['gsSlime', 'スライムの投げ雫', 'mouth', 'alt', '受けとめて♡', 'ぷるぷるのスライムが、顔に張りつく……'],
      ['gsUlt', 'スライムの宴', 'bust', 'ult', 'みんな、ごはんの時間よ♡'],
      ['gsCenter', '淫夢の玉座・終わらない苗床', 'bust', 'center', 'また、植えてあげる……何度でも♡']
    ]
  },
  tamer: {
    color: '#ffb020', sig: 'しつけの合図',
    skills: [
      ['tmPat', 'よしよし', 'hip', 'atk', ['いい子', 'えらいね～', 'よしよし♡', 'おすわり']],
      ['tmLap', 'ひざの上', 'hip', 'bind', 'おいで～♡ ひざの上、いい子の席だよ'],
      ['tmRub', 'おなかなでなで', 'hip', 'single', 'よーしよしよし', 'なでまわされて、経験値がこぼれる……'],
      ['tmSit', 'おすわり', 'hip', 'single', 'おすわり♡', '体が、勝手に座りこむ……'],
      ['tmCall', '呼び戻し', 'hip', 'pose', '戻っておいで～'],
      ['tmTreat', 'ごほうび', 'hip', 'pose', 'ほら、ごほうび'],
      ['tmBig', 'しつけ完了', 'hip', 'big', 'もう、わたしのだね♡ いい子いい子'],
      ['tmAsk', '首輪、つけてみる？', 'hip', 'ask', '首輪、つけてみる？ ……似合うと思うな♡'],
      ['tmSig', 'しつけの合図', 'hip', 'sig'],
      ['tmPush', 'お尻で押しのけ', 'hip', 'alt', 'はい、どいて～', 'お尻で、ぐいっと押される……'],
      ['tmUlt', 'お手とおかわり', 'hip', 'ult', 'お手。……おかわり♡'],
      ['tmCenter', 'ギャルのノリ・いちばんの子', 'hip', 'center', 'ずっと、わたしのいい子でいてね♡']
    ]
  },
  hoseOnee: {
    color: '#606070', sig: '天井の足裏',
    skills: [
      ['hsPoke', 'つま先でつん', 'foot', 'atk', ['ほら', 'ふふっ', 'つん♡', 'ここ？']],
      ['hsPress', '足裏で押さえる', 'foot', 'bind', '動かないの。……足置きでしょ？'],
      ['hsSqueeze', '足裏の搾り', 'foot', 'bind', 'ぜーんぶ、押し出してあげる'],
      ['hsStomp', '踏みこぼし', 'foot', 'single', 'ぎゅっ', '足の裏で踏まれて、雫がこぼれる……'],
      ['hsRest', '足置き', 'foot', 'pose', 'はい、足置き。……顔、動かさないでね♡'],
      ['hsBig', '塗りこみ', 'foot', 'big', 'くっついたの、ぜーんぶ返してあげる……中に'],
      ['hsAsk', '足の裏、好きでしょ？', 'foot', 'ask', '足の裏、好きでしょ？ ……顔、乗せてあげよっか♡'],
      ['hsSig', '天井の足裏', 'foot', 'sig'],
      ['hsTrace', '地下室へご招待', 'foot', 'alt', '下に、いいお部屋があるの♡ ……案内してあげる', '抱え上げられ、地下室の牢へ運ばれる……'],   // 2026-12-02：地下室の番人（地下室が無い階では、パンストの跡）
      ['hsUlt', '地下のおしおき部屋', 'foot', 'ult', 'ここ、ぜんぶあたしの足の下。……地下では、逃げられないよ？'],
      ['hsCenter', 'おねえさんの包容・足裏の天国', 'foot', 'center', 'もう、足の裏しか見えないでしょ？ ……ぼく♡']
    ]
  },
  milkMama: {
    color: '#ffc0d0', sig: 'ミルクの香り',
    skills: [
      ['mmPat', 'よしよし', 'bust', 'atk', ['えらいでちゅね～', 'よしよし', 'いいこいいこ', 'ねんね♡']],
      ['mmHold', '抱っこ', 'bust', 'bind', 'はい、ぎゅー♡ 力、抜いていいのよ'],
      ['mmMelt', '抱っこでとろとろ', 'bust', 'bind', 'ちいちゃい体じゃ、こらえられないでちゅね～'],
      ['mmShrink', 'ちいさくなあれ', 'bust', 'single', 'ほら、ちいちゃくなっちゃった', '体が、どんどん小さくなっていく……'],
      ['mmBaby', '赤ちゃん言葉', 'mouth', 'single', 'はーい、ばぶばぶでちゅね～♡', '赤ちゃん言葉で話しかけられ、頭の中まで、ちいちゃくなる……'],
      ['mmCradle', 'ベビーサークル', 'bust', 'pose', 'はーい、ここから出ちゃだめでちゅよ～'],
      ['mmBig', 'ミルクのお時間', 'bust', 'big', 'はーい、ミルクのお時間でちゅよ～♡ ……ぜんぶ、ママにちょうだいね'],
      ['mmAsk', 'ひざ枕', 'bust', 'ask', 'ひざ、空いてるわよ？ ……おいで♡'],
      ['mmSig', 'ミルクの香り', 'bust', 'sig'],
      ['mmWeight', '胸の重み', 'bust', 'alt', 'よいしょ', '大きな胸が、上からのしかかる……'],
      ['mmUlt', 'ママの胸', 'bust', 'ult', 'ママのおっぱいで、ばぶばぶしましょうね♡'],
      ['mmCenter', 'おねえさんの包容・永遠のバブ', 'bust', 'center', 'もう、ずっとちいちゃいままでいいのよ……♡']
    ]
  },
  secretarySucc: {   // 2026-12-03：爆乳サキュバスに作り直し（秘書の要素は消した。技の ID はそのまま。しくみは girls/stage4/bigBust.js）
    color: '#ff4fa3', sig: '乳揺れの予告',
    skills: [
      ['scDoc', 'たぷたぷビンタ', 'bust', 'atk', ['えいっ♡', 'たぷんっ', 'ゆさっ♡', 'ぽよん']],
      ['scDesk', 'ぱふぱふ埋め', 'bust', 'bind', 'ほぉら、おいで。……谷間で、息して？'],
      ['scStamp', 'のしかかり乳', 'bust', 'single', 'つぶしちゃお♡', '重たい爆乳が、上からのしかかって、経験値が押し出される……'],
      ['scOvertime', 'おっぱい催眠', 'bust', 'single', 'ほら、見て。……ゆさ、ゆさ……♡', '目の前で、爆乳がゆっくり揺れる。目が、離せない……'],
      ['scSend', 'おっぱい封印', 'bust', 'pose', 'スキルなんて、谷間にしまっちゃお♡'],
      ['scCall', '谷間の呼び声', 'bust', 'pose', 'こっち、おいで？ ……ここ、あいてるよ♡'],
      ['scBig', '爆乳プレス', 'bust', 'big', 'ぜーんぶ、おっぱいで、しぼってあげる♡'],
      ['scAsk', 'さわりたい？', 'bust', 'ask', 'さわりたいんでしょ？ ……いいよ、両手で、どうぞ♡'],
      ['scSig', '乳揺れの予告', 'bust', 'sig'],
      ['scButton', 'はち切れボタン', 'bust', 'alt', 'あ、ボタンが', '弾けたボタンが、ハートになって飛んでくる……'],
      ['scUlt', '乳圧の檻', 'bust', 'ult', '左右から、ぎゅーっ♡ ……もう、出られないね'],
      ['scCenter', '爆乳の玉座・永遠のぱふぱふ', 'bust', 'center', 'ずっと、ここにいていいの。……おっぱいの中に、ずっと♡']
    ]
  },
  latexDoll: {
    color: '#9a80e0', sig: '同期の予告',
    skills: [
      ['lxStick', '吸着', 'bust', 'atk', ['ぴた', '……', '吸着', '……捕捉']],
      ['lxCling', '密着', 'bust', 'bind', '……離れません。密着を、継続'],
      ['lxVacuum', '真空密着', 'bust', 'bind', '……吸い出します'],
      ['lxSync', '同期', 'bust', 'single', '同期、開始。……マスターの感覚と、つなぎます', '人形と、感覚がつながる……'],
      ['lxString', '操り糸', 'hand', 'single', 'お借りします', '見えない糸が、指に絡みつく……'],
      ['lxReboot', '再起動', 'bust', 'pose', '再起動……完了'],
      ['lxBig', '全身密着', 'bust', 'big', '……マスターと、ひとつに。カウント、開始'],
      ['lxAsk', '命令を', 'bust', 'ask', 'マスター、命令を。……「抱きしめて」と、言ってください'],
      ['lxSig', '同期の予告', 'bust', 'sig'],
      ['lxBounce', '弾力', 'bust', 'alt', 'ぽよん', '叩いた手が、胸に弾き返される……'],
      ['lxUlt', '吸着の繭', 'bust', 'ult', 'マスターを、包みます'],
      ['lxCenter', '魔物娘の宴・終わらない同期', 'bust', 'center', '……マスターの全部、記録しました。永久保存です']
    ]
  },
  smugAngel: {
    color: '#c040c0', sig: '恋の矢の雨',
    skills: [
      ['saPeck', 'ほっぺにちゅ', 'mouth', 'atk', ['ちゅ♡ ざこ', 'はい、ざこ～', '減点～', 'ちゅっ♡']],
      ['saWrap', '羽でくるむ', 'bust', 'bind', 'はい、つかまえた♡ ざこは、羽の中'],
      ['saRain', 'ざこのキスの雨', 'mouth', 'single', 'ちゅちゅちゅ♡', 'キスの雨で、経験値がこぼれる……'],
      ['saScore', '採点', 'mouth', 'single', 'はい、いまの 12 点～', '点数をつけられて、からかわれる……'],
      ['saBless', 'さかさまの祝福', 'bust', 'single', '回復？ してあげる♡', '祝福の光が、吸いこむ光に変わる……'],
      ['saCage', '天使の檻', 'mouth', 'pose', '出られないでしょ？'],
      ['saBig', 'ざこ認定', 'mouth', 'big', 'みんなー、この人ざこだよ～ｗ'],
      ['saAsk', 'なでなでしてあげよっか？', 'bust', 'ask', 'なでなでしてあげよっか？ ……ざこには、特別に♡'],
      ['saSig', '恋の矢の雨', 'mouth', 'sig'],
      ['saSway', '揺らして誘う', 'bust', 'alt', 'ほら、見たいんでしょ？', '目の前で、胸を揺らされる……'],
      ['saUlt', '天使のおしおき', 'mouth', 'ult', 'ざこには、おしおき♡'],
      ['saCenter', '小悪魔の悪だくみ・永遠のざこ', 'mouth', 'center', 'ずーっと、あたしのざこでいてね♡']
    ]
  },
  veilDancer: {
    color: '#e0b060', sig: '踊りの拍',
    skills: [
      ['vdSleeve', '袖なで', 'bust', 'atk', ['ふわ', 'こちらへ', 'しゃらん', 'たんっ']],
      ['vdLegs', '脚のからみ', 'foot', 'bind', '踊りましょう。……わたしだけ、見ていて'],
      ['vdStep', '足の拍の踏み', 'foot', 'single', 'たん、たん', '拍に合わせて踏まれて、雫がこぼれる……'],
      ['vdStage', '舞台', 'bust', 'pose', '舞台へ、どうぞ'],
      ['vdCircle', '踊りの輪', 'foot', 'pose', 'みんなで'],
      ['vdBig', '千夜の舞', 'bust', 'big', '最後まで、見ていて……♡'],
      ['vdAsk', '一緒に、踊りましょう', 'bust', 'ask', '一緒に、踊りましょう？ ……わたしだけ、見て♡'],
      ['vdSig', '踊りの拍', 'foot', 'sig'],
      ['vdVeil', '投げヴェール', 'bust', 'alt', 'ふわり……', 'ハート模様のヴェールが、顔にかかる……'],
      ['vdUlt', '胸と脚の舞', 'bust', 'ult', '胸の拍、脚の拍……どちらも、あなたのため'],
      ['vdCenter', 'ステージの熱狂・終わらない宴', 'bust', 'center', '踊りは、まだ終わらないわ']
    ]
  },
  bustFox: {
    color: '#e8c070', sig: '谷間の影',
    skills: [
      ['bfPush', '胸でどーん', 'bust', 'atk', ['ほれ', 'どーん', 'ぽふん♡', 'ほっほっ']],
      ['bfBury', '埋める', 'bust', 'bind', '埋まれ埋まれ♡'],
      ['bfMob', '分身もみくちゃ', 'bust', 'bind', 'みんなで、ぎゅー'],
      ['bfClone', '分身の術', 'bust', 'single', '増えるぞ', '同じ顔の狐が、ふっと増える……'],
      ['bfHug', '抱き寄せ', 'bust', 'single', 'こっちじゃ', '両腕で、胸の中へ引き寄せられる……'],
      ['bfLost', '谷間の迷子', 'bust', 'pose', 'どっち向いとる？'],
      ['bfBig', '四方もみくちゃ', 'bust', 'big', '逃げ場なしじゃ♡ ほれ、ぜんぶ胸の中'],
      ['bfAsk', '埋まりたいか？', 'bust', 'ask', '埋まりたいか？ ……正直に言うてみ♡'],
      ['bfSig', '谷間の影', 'bust', 'sig'],
      ['bfCarry', '胸で挟んで運ぶ', 'bust', 'alt', 'ちょいと運ぶぞ', '胸に挟まれたまま、持ち上げられる……'],
      ['bfUlt', '千の谷間', 'bust', 'ult', '前も後ろも、うちの胸じゃ'],
      ['bfCenter', '魔物娘の宴・狐のもみくちゃ祭り', 'bust', 'center', 'もう、胸の中から出さんぞ']
    ]
  },
  peonyFox: {
    color: '#ff8fb0', sig: '分身の行列',
    skills: [
      ['pfHip', '袖でとん', 'bust', 'atk', ['あら', 'ぬし', 'ほほ', 'こちらへ']],
      ['pfParade', '行列の囲い', 'bust', 'bind', '通しんせん'],
      ['pfScatter', '牡丹散らし', 'bust', 'single', '散りなんし', '花びらと一緒に、雫がこぼれる……'],
      ['pfDecoy', '身代わり', 'bust', 'single', 'それは、影', '叩いたのは、分身だった……'],
      ['pfGarden', '牡丹の庭', 'bust', 'pose', '咲きなんし'],
      ['pfGlance', '流し目', 'bust', 'pose', '……'],
      ['pfBig', '牡丹の床', 'bust', 'big', 'ぬしを、花で埋めてあげんす♡'],
      ['pfAsk', 'こっちへ来なんし', 'bust', 'ask', 'ぬし、こっちへ来なんし♡'],
      ['pfSig', '分身の行列', 'bust', 'sig'],
      ['pfPetal', '牡丹のハートの花びら', 'bust', 'alt', 'ひらひら', 'ハートの花びらが、甘く香る……'],
      ['pfUlt', '百花の行列', 'bust', 'ult', 'お供がみんな、ぬしを待っておりんす'],
      ['pfCenter', '魔物娘の宴・牡丹の夜', 'bust', 'center', 'ぬしはもう、わっちの花']
    ]
  },
  oldFox: {
    color: '#d0a030', sig: '狐火', unique: true,
    skills: [
      ['ofPuff', '胸でぽふ', 'bust', 'atk', ['小僧', 'ほれ', 'ほっほ', 'ぽふっ']],
      ['ofTail', '尾で包む', 'bust', 'bind', '千年ぶんの、ぬくもりじゃ'],
      ['ofSweep', '尾払い', 'bust', 'single', 'ほれ、こぼれた', 'しっぽで払われて、雫がこぼれる……'],
      ['ofClone', '化かしの分身', 'bust', 'single', 'どれが本物か、当ててみよ', 'まったく同じ姿の狐が、並んで笑う……'],
      ['ofSwap', '入れ替え', 'bust', 'pose', '入れ替わってしもうたのう'],
      ['ofTrick', '化かしの宝箱', 'bust', 'pose', 'ほう、触るか'],
      ['ofBig', '九尾', 'bust', 'big', 'わらわの全部を、見せてやろう……♡'],
      ['ofAsk', 'ぬくもりが欲しいか？', 'bust', 'ask', 'ぬくもりが欲しいか？ ……尾の中は、あたたかいぞ♡'],
      ['ofSig', '狐火', 'bust', 'sig'],
      ['ofWeight', '胸の重み', 'bust', 'alt', 'ほれ、のしかかるぞ', '千年の重みが、上からのしかかる……'],
      ['ofUlt', '化かしの宴', 'bust', 'ult', 'どれも本物、どれも偽物じゃ'],
      ['ofCenter', '魔物娘の宴・千年の夜', 'bust', 'center', '千年に一度の獲物じゃ♡ ……逃がさんぞ']
    ]
  }
};

// こぼれ技・こぼれ拘束（docs/stage4/design.md 3-5）。data/spillSkills.js が読む
export const STAGE4_SPILL_SKILLS = ['bmPlay', 'wmSplash', 'smCrush', 'mnAlms', 'gsSpread', 'tmRub', 'hsStomp', 'scStamp', 'saRain', 'vdStep', 'pfScatter', 'ofSweep'];
export const STAGE4_SPILL_BINDS = {
  hmTidy: { line: '散らかしたものは、片付けませんと。……皆さん、拾って' },
  wmHug: { line: '離しませんよ。……こぼれたのは、床を滑っていきますね' },
  smThigh: { line: '太ももの間に落ちたものは、拾わせません' },
  hsSqueeze: { line: 'ぜーんぶ、足の裏にくっつけてあげる' },
  mmMelt: { line: 'ちいちゃい体じゃ、こらえられないわね……ぜんぶ、こぼしちゃいなさい', small: true },
  lxVacuum: { line: '……吸い出します。こぼれたものも、回収します' },
  bfMob: { line: 'みんなで、ぎゅー♡ ……こぼれたのは、分身がもらうぞ' },
  pfParade: { line: '通しんせん。……こぼれた分は、お供がいただきんす' }
};

// ---- 技の定義（skills.js に足す） ----
const V = { category: 'special' };
const SE = { bust: 'bustRub', hip: 'hipBounce', foot: 'footPress', hand: 'pamperPat', mouth: 'kissAir' };
const BIG_SE = { bust: 'pafuDrain', hip: 'hipBounce', foot: 'footPress', hand: 'pamperPat', mouth: 'deepDrainKiss' };
function defOf(kind, attr) {
  switch (kind) {
    case 'atk': return { category: 'attack', attr, fx: attr === 'mouth' ? 'kiss' : 'embrace', se: SE[attr] };
    case 'bind': return { category: 'bind', attr, fx: 'embrace', se: SE[attr] };
    case 'single': case 'alt': return { ...V, attr, fx: attr === 'mouth' ? 'kiss' : 'embrace', se: SE[attr], motion: 'attack_down' };
    case 'pose': return { ...V, attr, fx: 'pose', se: 'warning', motion: 'charm' };
    case 'big': return { ...V, attr, fx: 'embrace', se: BIG_SE[attr], motion: 'skill_signature', windupSe: 'warning' };
    case 'ult': case 'center': return { ...V, attr, fx: 'embrace', se: BIG_SE[attr], motion: 'skill_signature', windupSe: 'warning', ultimate: true };
    case 'ask': return { ...V, attr, fx: 'pose', se: 'temptAccept', motion: 'charm', resist: 'dodge' };
    default: return null;
  }
}
function sigDef(attr, label) {
  return { ...V, attr, fx: 'pose', se: 'warning', motion: 'skill_signature', windupSe: 'warning',
    setup: { kind: 'strike', pattern: 'charm', charm: attr, delay: 2, mpRate: P(0.12), attr, label, awake: { mpRate: P(0.2) } } };
}

// ---- 技の数値（balance.js の skills に足す） ----
function numsOf(kind) {
  switch (kind) {
    case 'atk': return { hpRate: 0.03, mpRate: 0.045, range: 1 };
    case 'bind': return { mpRate: 0.11, range: 1 };
    case 'single': return { mpRate: 0.07, range: 1 };
    case 'alt': return { mpRate: 0.06, range: 2, evade: 0.2 };
    case 'pose': return { mpRate: 0.05, range: 3, evade: 0.2, allyCharm: 14 };
    case 'big': return { mpRate: 0.46, expRate: 0.05, range: 1 };
    case 'ask': return { mpRate: 0.06, range: 3, evade: 0.1, allyCharm: 18 };
    case 'sig': return { range: 4 };
    case 'ult': return { mpRate: 0.36, expRate: 0.05, range: 1, windup: true, evade: 0.1, allyCharm: 30 };
    case 'center': return { mpRate: 0.62, expRate: 0.07, range: 1 };
    default: return {};
  }
}
// 表の型のままでは合わない技の数値
const NUMS_OVERRIDE = {
  hmCall: { range: 3, evade: 0.1 },       // お呼び出し（2026-12-02：遠くからは理不尽なので、近くから）
  tmCall: { range: 3, evade: 0.1 },       // 呼び戻し（2026-12-02：近くから）
  scSend: { mpRate: 0.03, range: 4, evade: 0.15 },   // おっぱい封印（2026-12-03）
  scCall: { mpRate: 0.03, range: 5, evade: 0.1 },    // 谷間の呼び声（引き寄せ。2026-12-03）
  scOvertime: { mpRate: 0.04, range: 3, evade: 0.15 },   // おっぱい催眠（揺らして見せる。吸うより、催眠）
  ofSwap: { range: 6, evade: 0.15 },      // 入れ替え
  bfClone: { mpRate: 0.01, range: 3, evade: 0 },   // 分身の術（2026-12-02：前は射程 1 で、隣にいるときしか使えず、ほとんど出なかった）
  ofClone: { mpRate: 0.01, range: 4, evade: 0 },   // 化かしの分身（同上）
  bfHug: { range: 3, evade: 0.15 },       // 抱き寄せ
  smPull: { range: 3, evade: 0.15 },      // 太ももで引き寄せ
  wmBounce: { range: 4, evade: 0.2 },     // 跳ねキッス
  gsSlime: { range: 4, evade: 0.2 },      // スライムの投げ雫
  gsLull: { mpRate: 0.02, range: 5, evade: 0.1 },   // お腹の子守歌（吸うより、育てる）
  vdVeil: { range: 4, evade: 0.2 },       // 投げヴェール
  pfPetal: { range: 4, evade: 0.2 },      // 花びら
  scButton: { range: 3, evade: 0.2 },     // はち切れボタン
  lxSync: { mpRate: 0.02, range: 3, evade: 0.1 },   // 同期（2026-12-01：3 マス先から。吸うより、つなぐ）
  mmShrink: { mpRate: 0.03, range: 2, evade: 0.15 },   // ちいさくなあれ（吸うより、縮める）
  bmSnatch: { mpRate: 0.03, range: 3, evade: 0.1 },     // 耳打ち（2026-12-02。前は横取り。少し離れても、耳もとへ）
  bmBait: { range: 6, evade: 0.05 }                     // 耳かして？（遠くから。すぐに耳舐めの魔法が届く）
};

export const STAGE4_SKILL_DEFS = {};
export const STAGE4_SKILL_NUMS = {};
for (const g of Object.values(STAGE4_TABLE)) {
  for (const [id, , attr, kind] of g.skills) {
    STAGE4_SKILL_DEFS[id] = kind === 'sig' ? sigDef(attr, g.sig) : defOf(kind, attr);
    const n = { ...numsOf(kind), ...(NUMS_OVERRIDE[id] ?? {}) };
    STAGE4_SKILL_NUMS[id] = { ...n, ...(n.mpRate != null ? { mpRate: P(n.mpRate) } : {}), ...(n.expRate != null ? { expRate: P(n.expRate) } : {}) };
  }
}
// 引き寄せ・すり抜けの技（いまのしくみ：skillTypes.js）
STAGE4_SKILL_DEFS.bfHug.pull = true;
STAGE4_SKILL_DEFS.smPull.pull = true;

/** 子の技を、型で引く（enemies.js の normalSkill などを作る） */
export function stage4Skills(girlId) {
  const s = STAGE4_TABLE[girlId].skills;
  const of = (kind) => s.filter((x) => x[3] === kind).map((x) => x[0]);
  return {
    normalSkill: of('atk')[0],
    bindSkills: of('bind'),
    skills: [...of('single'), ...of('pose'), ...of('big'), ...of('ask'), ...of('sig')],
    choiceSkill: of('ask')[0],
    alt: of('alt')[0], ult: of('ult')[0], center: of('center')[0]
  };
}

// ---- しくみの数値（balance.js の girls に足す）。数値は仮。しくみの中身は battle/girls/stage4/ と battle/combatBigBody.js ----
//   body：大きな胸・お尻（docs/stage4/design.md 3-6）。bust・hip は育つ部位、bounce は弾き返す向き（front：正面／back：背中）
export const STAGE4_GIRL_CFG = {
  headMaid: { body: { bust: true, hip: true, bounce: 'back' }, kit: { ruleTurns: 2, dishMul: 1.2 } },
  brattyMaid: { body: { bust: true }, kit: { earDrain: 0.006, decay: 3, limpAt: 30, zakoAt: 70, dodge: 0.3, askEar: 30, bindEar: 4, bigKeep: 40, earHit: { bmPaw: 4, bmSnatch: 10, bmSig: 8, bmTail: 12, bmUlt: 25, bmCenter: 35 },
    keep: { min: 3, max: 4, notice: 8, teaseChance: 0.18 },   // 2026-12-03：間合いを保つ（お尻シーフのように。近づくと下がる・離れると寄る。ときどき胸を見せて立ち止まる）
    hesit: { chance: 0.6, limpBonus: 0.15, fall: 0.2, min: 0.2, mp: 0.03, slip: 2, weakEvery: 3 },   // 近づいて叩こうとすると、胸でためらわせる（ダメージなし・我慢が削れる・そのあと下がる）
    yarn: { chance: 0.3, max: 2, pinTurns: 1, ear: 15 },   // 毛糸玉の罠：下がるとき、ときどき置いていく。踏むと足がからまり、飛びこんできた胸で押しつけられ、両耳をなめられる
    lick: { recastSec: 2, aimSec: 1.0, range: 6, tickSec: 0.5, mpRate: 0.02, earSoft: 50, earPer: 2, bothAt: 50, bothMul: 1.6, weakEvery: 4, weakPct: 1, weakFloorMax: 8, deepEvery: 6, deepMax: 5, deepWeakMul: 0.5, deepFaster: 0.25, deepFloorAdd: 2, limitSpill: 0.2, atkPerSec: 0.015, atkMin: 0.3 } } },   // 2026-12-02：遠隔耳舐め魔法が中心（girls/stage4/earLick.js）。前はご主人様ランク・横取り・おあずけ
  wetMaid: { body: { bust: true }, wet: { tileTurns: 6, shotWet: 8, skillWet: 10, squeezeMul: 1, spillPer: 35 } },
  skirtMaid: { body: { bust: true, hip: true }, skirt: { peekStep: 15, gazeAt: 30 } },
  maskedNun: { body: { hip: true, bounce: 'back', block: true }, kit: { sinAt: 4, sinDrain: 0.15, lookRange: 4, showBack: 0.45, spillPerSin: 1 } },   // お尻を見てしまった罪（2026-12-01）
  glassSaint: { body: { bust: true }, kit: { feedHit: 3, lullFeed: 8, askFeed: 10, bindFeedPerSec: 1, earlyAt: 40, replantTurns: 60, slimeDrain: 0.2, keepAway: 0.5, ultFeed: 15, centerFeed: 20 } },   // ドレインスライムの魔女（2026-12-01）
  tamer: { body: { hip: true, block: true }, kit: { tamePer: 12, afterObey: 40, sitMp: 0.08, trainPer: 0.05, trainMax: 0.3 } },
  hoseOnee: { body: { hip: true }, kit: { restTurns: 4, pinTurns: 2, solePer: 0.2, soleDomainMul: 1.3, traceR: 1, traceTurns: 5, runAt: 0.5, runMul: 1.3, runSolePer: 0.1, homeMul: 1.4, cellar: {} } },   // 2026-12-01 作り直し。2026-12-02：地下室の番人（homeMul：地下室の床にいると技が強い。cellar：牢の数値の上書き。balance.cellar）
  milkMama: { body: { bust: true }, kit: { shrinkTurns: 4, cradleTurns: 6, restMp: 0.04, babyMul: 1, smallMul: 1.5, babyHit: { mmPat: 6, mmShrink: 14, mmBaby: 18, mmWeight: 8, mmSig: 10, mmUlt: 20, mmCenter: 30 }, bindSec: 3, meltSec: 5, askBaby: 25, roomBaby: 8, decay: 3, fussAt: 30, toddleAt: 60, fallAt: 100, drainPer: 0.004, smallAttack: 0.6, fallKeep: 35, smallScale: [0.6, 0.5, 0.42] } },   // 2026-12-02：バブ化に特化（寝落ちは無くした）
  secretarySucc: { body: { bust: true, bounce: 'front' }, kit: { hypno: { near: 3, passive: 4, sway: 24, atk: 6, shot: 12, bind: 7, decay: 5, gazeAt: 45, warnAt: 80, fullAt: 100, keep: 35, pull: 3, gazeTurns: 2, hesitMax: 0.6, stallMax: 0.5, sealTurns: 3, itemsAt: 60, callPull: 3 } } },   // 2026-12-03：爆乳サキュバス（乳催眠。しくみは girls/stage4/bigBust.js）
  latexDoll: { body: { bust: true, bounce: 'front' }, kit: { stickTurns: 3, stickMp: 0.03, rebootHp: 0.4, lureRange: 6, flirtMp: 0.03, flirtDensity: 12, flirtWeak: 0.5, flirtSpill: 0.35 } },   // 同期（2026-12-01 作り直し）
  smugAngel: { body: { bust: true }, kit: { scorePer: 10, zakoAt: 30, lowDrain: 0.4, cageMul: 1.2 } },
  veilDancer: { body: { bust: true, hip: true }, kit: { stageTurns: 6 } },
  bustFox: { body: { bust: true, bounce: 'front' }, fox: { hpMul: 0.3, max: 3, reach: 1, cloneSpill: 0.5, mobPer: 0.25 } },
  peonyFox: { body: { bust: true }, fox: { hpMul: 0.3, max: 4, reach: 1, parade: 2, decoyChance: 0.35 } },
  oldFox: { body: { bust: true }, fox: { hpMul: 0.35, max: 3, reach: 1, offerPerTail: 3, tailDrain: 0.06 } }
};
