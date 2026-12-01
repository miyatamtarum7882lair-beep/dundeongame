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
      ['hmTouch', 'お手を拝借', 'hand', 'atk', ['失礼いたします', 'お手を']],
      ['hmBind', 'ご奉仕の抱擁', 'bust', 'bind', '動かないでくださいね'],
      ['hmTidy', 'お片付け', 'hip', 'bind', '散らかしたものは、片付けませんと'],
      ['hmHip', 'お尻の給仕', 'hip', 'single', 'お次は、こちら', '大きなお尻が、ゆっくり下りてくる……'],
      ['hmOrder', '言いつけ', 'mouth', 'single', '走らないでくださいね', '静かな声が、背すじに刺さる……'],
      ['hmCall', 'お呼び出し', 'hand', 'pose', 'お呼びでございます'],
      ['hmBig', 'フルコース', 'bust', 'big', '最後のお品は……あなたの全部'],
      ['hmAsk', 'お茶のお誘い', 'mouth', 'ask', 'お茶でも、いかがです？ ……わたくしと'],
      ['hmSig', '献立の予告', 'hip', 'sig'],
      ['hmAlt', '脚のおもてなし', 'foot', 'alt', 'どうぞ、足もとへ', '長い脚が、ゆっくり絡みつく……'],
      ['hmUlt', '総動員', 'bust', 'ult', '皆さん、お客様です'],
      ['hmCenter', 'メイドの誓い・全身のご奉仕', 'bust', 'center', 'あなたの全部、いただきます']
    ]
  },
  brattyMaid: {
    color: '#ff5fa8', sig: '肉球のしるし',
    skills: [
      ['bmPaw', '猫パンチ', 'hand', 'atk', ['えいっ', 'にゃーん']],
      ['bmPin', '胸でおさえこみ', 'bust', 'bind', '動いちゃだめ～'],
      ['bmSteal', '武器どろぼう', 'hand', 'single', 'これ、もらってくね♡', '猫の手が、手の中のものをはたき落とす……'],
      ['bmPlay', 'じゃれつき', 'hand', 'single', 'ほらほら～', '猫の手で、何度もはたかれる……'],
      ['bmMimic', 'まねっこ', 'hand', 'single', 'ごしゅじんの技、こうでしょ？', '奪われた武器で、まねをされる……'],
      ['bmBait', '取りに来て？', 'bust', 'pose', 'ほら、ここ'],
      ['bmBig', 'ねこばば', 'bust', 'big', 'ぜーんぶ、あたしの'],
      ['bmAsk', 'なでてもいいよ？', 'hand', 'ask', 'なでてもいいよ？ ……ちょっとだけね'],
      ['bmSig', '肉球のしるし', 'hand', 'sig'],
      ['bmTail', 'しっぽでくすぐり', 'hand', 'alt', 'こしょこしょ～', 'ふわふわのしっぽが、首すじをなぞる……'],
      ['bmUlt', '谷間にしまっちゃう', 'bust', 'ult', 'これも、あたしの'],
      ['bmCenter', 'メイドの誓い・ご主人様ごっこ', 'bust', 'center', '今日から、あたしがご主人様ね']
    ]
  },
  wetMaid: {
    color: '#40b0e0', sig: 'ハートの雨',
    skills: [
      ['wmPat', 'ぺたっ', 'mouth', 'atk', ['つめたい？', 'ちゅっ']],
      ['wmSqueeze', '絞り', 'bust', 'bind', 'ぎゅーっ'],
      ['wmHug', 'びしょ濡れの抱擁', 'bust', 'bind', '離しませんよ'],
      ['wmSplash', 'ハートのしぶき', 'mouth', 'single', 'はい、びしょびしょ', '濡れたハートが、顔じゅうに弾ける……'],
      ['wmBounce', '跳ねキッス', 'mouth', 'single', 'うしろ、失礼します', '壁で跳ねたキスが、背中に当たる……'],
      ['wmPuddle', '水たまり', 'bust', 'pose', 'すべりますよ？'],
      ['wmBig', 'しぶきの嵐', 'mouth', 'big', 'ぜんぶ、受けとめて♡'],
      ['wmAsk', 'ふいてあげます', 'bust', 'ask', 'びしょびしょですね……ふいてあげます'],
      ['wmSig', 'ハートの雨', 'mouth', 'sig'],
      ['wmCurve', '曲がるキッス', 'mouth', 'alt', 'そっちに逃げても、だめ', '飛んできたキスが、くいっと曲がる……'],
      ['wmUlt', 'びしょ濡れのご奉仕', 'bust', 'ult', '絞ってあげますね'],
      ['wmCenter', 'メイドの誓い・溺れるキス', 'mouth', 'center', 'もう、わたしのキスでしか息ができませんね']
    ]
  },
  skirtMaid: {
    color: '#8a6ad0', sig: 'スカートの影',
    skills: [
      ['smSweep', 'すそ払い', 'foot', 'atk', ['失礼', 'あら']],
      ['smThigh', '太ももの檻', 'foot', 'bind', '逃がしません'],
      ['smChest', '胸の給仕', 'bust', 'bind', 'お口、開けて'],
      ['smPeek', 'ちら見せ', 'foot', 'single', 'もう少し、上まで……見たいですか？', 'たくし上げたスカートから、太ももがのぞく……'],
      ['smCrush', '太ももの押しつぶし', 'foot', 'single', 'きゅっ', '太い太ももに挟まれて、押し出される……'],
      ['smPull', '太ももで引き寄せ', 'foot', 'pose', 'こちらへ'],
      ['smBig', 'たくし上げの極み', 'foot', 'big', 'いちばん上まで、見せてあげます'],
      ['smAsk', 'ご覧になります？', 'foot', 'ask', 'ご覧になります？ ……もっと近くで'],
      ['smSig', 'スカートの影', 'foot', 'sig'],
      ['smServe', '胸のおもてなし', 'bust', 'alt', 'どうぞ、召し上がれ', 'ブラウスを押し上げる胸が、顔に寄せられる……'],
      ['smUlt', 'メイド長の右腕', 'foot', 'ult', 'メイド長に代わって、お仕置きです'],
      ['smCenter', 'メイドの誓い・太ももの奥', 'foot', 'center', 'もう、太ももの間から出られませんね']
    ]
  },
  maskedNun: {
    color: '#7a50c0', sig: '罪の数え',
    skills: [
      ['mnBless', 'お尻の祝福', 'hip', 'atk', ['……', 'しーっ']],
      ['mnPunish', 'お仕置き', 'hip', 'bind', '赦します'],
      ['mnAlms', 'お尻の喜捨', 'hip', 'single', '捧げなさい', '押しつぶされて、経験値がこぼれる……'],
      ['mnHush', '沈黙の指', 'mouth', 'single', 'しーっ', 'マスク越しの指が、唇にあてられる……'],
      ['mnRoom', '懺悔室', 'hip', 'pose', 'ふたりきりです'],
      ['mnBig', 'マスクを外す', 'mouth', 'big', '……ここからは、口で'],
      ['mnAsk', '告解', 'hip', 'ask', '告白しなさい'],
      ['mnSig', '罪の数え', 'hip', 'sig'],
      ['mnSit', 'お尻の衝撃', 'hip', 'alt', '……座ります', '大きなお尻が、床ごと沈む……'],
      ['mnUlt', '赦しの下敷き', 'hip', 'ult', '重さも、赦しのうちです'],
      ['mnCenter', '堕落の契り・懺悔の夜', 'hip', 'center', 'あなたの罪は、ぜんぶお尻で清めます']
    ]
  },
  glassSaint: {
    color: '#b070e0', sig: 'ステンドグラスの光', unique: true,
    skills: [
      ['gsHug', '祝福の抱擁', 'bust', 'atk', ['さあ', '光の中へ']],
      ['gsAltar', '胸の祭壇', 'bust', 'bind', 'ここに、ひざまずいて'],
      ['gsRain', '祝福の雨', 'bust', 'single', '光を浴びて', '色ガラスの光で、その色の部位から雫がこぼれる……'],
      ['gsSanctify', '聖別', 'bust', 'single', 'きれい……', 'こぼれた雫が、胸の飾りに吸いこまれる……'],
      ['gsChapel', '聖堂', 'bust', 'pose', '光の中へ、いらっしゃい'],
      ['gsGlass', 'ガラスの結界', 'bust', 'pose', '出られませんよ'],
      ['gsBig', '告白の窓', 'bust', 'big', 'あなたの全部を、映して'],
      ['gsAsk', '光の中へ', 'bust', 'ask', '光の中へ、いらっしゃい……'],
      ['gsSig', 'ステンドグラスの光', 'bust', 'sig'],
      ['gsHeart', '色ガラスのハート', 'bust', 'alt', '受けとめて', '色ガラスのハートが、胸に刺さる……'],
      ['gsUlt', '聖女の抱擁', 'bust', 'ult', '赦してあげる。胸の中で'],
      ['gsCenter', '堕落の契り・光の聖堂', 'bust', 'center', 'あなたの雫は、すべてわたくしの飾り']
    ]
  },
  tamer: {
    color: '#ffb020', sig: 'しつけの合図',
    skills: [
      ['tmPat', 'よしよし', 'hip', 'atk', ['いい子', 'えらいね～']],
      ['tmLap', 'ひざの上', 'hip', 'bind', 'おいで'],
      ['tmRub', 'おなかなでなで', 'hip', 'single', 'よーしよしよし', 'なでまわされて、経験値がこぼれる……'],
      ['tmSit', 'おすわり', 'hip', 'single', 'おすわり♡', '体が、勝手に座りこむ……'],
      ['tmCall', '呼び戻し', 'hip', 'pose', '戻っておいで～'],
      ['tmTreat', 'ごほうび', 'hip', 'pose', 'ほら、ごほうび'],
      ['tmBig', 'しつけ完了', 'hip', 'big', 'もう、わたしのだね'],
      ['tmAsk', '首輪、つけてみる？', 'hip', 'ask', '首輪、つけてみる？ ……似合うと思うな'],
      ['tmSig', 'しつけの合図', 'hip', 'sig'],
      ['tmPush', 'お尻で押しのけ', 'hip', 'alt', 'はい、どいて～', 'お尻で、ぐいっと押される……'],
      ['tmUlt', 'お手とおかわり', 'hip', 'ult', 'お手。……おかわり♡'],
      ['tmCenter', 'ギャルのノリ・いちばんの子', 'hip', 'center', 'ずっと、わたしのいい子でいてね']
    ]
  },
  hoseOnee: {
    color: '#606070', sig: '天井の足裏',
    skills: [
      ['hsPoke', 'つま先でつん', 'foot', 'atk', ['ほら', 'ふふっ']],
      ['hsPress', '足裏で押さえる', 'foot', 'bind', '動かないの'],
      ['hsSqueeze', '足裏の搾り', 'foot', 'bind', 'ぜーんぶ、押し出してあげる'],
      ['hsStomp', '踏みこぼし', 'foot', 'single', 'ぎゅっ', '足の裏で踏まれて、雫がこぼれる……'],
      ['hsRest', '足置き', 'foot', 'pose', 'はい、足置き'],
      ['hsBig', '塗りこみ', 'foot', 'big', 'くっついたの、ぜーんぶ返してあげる……中に'],
      ['hsAsk', '足の裏、好きでしょ？', 'foot', 'ask', '足の裏、好きでしょ？ ……顔、乗せてあげよっか'],
      ['hsSig', '天井の足裏', 'foot', 'sig'],
      ['hsTrace', '踏み跡', 'foot', 'alt', 'あーあ、跡ついちゃった', '踏まれた跡が、床に残る……'],
      ['hsUlt', '足裏の領域', 'foot', 'ult', 'ここ、ぜんぶあたしの足の下'],
      ['hsCenter', 'おねえさんの包容・足裏の天国', 'foot', 'center', 'もう、足の裏しか見えないでしょ？']
    ]
  },
  milkMama: {
    color: '#ffc0d0', sig: 'ミルクの香り',
    skills: [
      ['mmPat', 'よしよし', 'bust', 'atk', ['えらいわね', 'よしよし']],
      ['mmHold', '抱っこ', 'bust', 'bind', 'はい、ぎゅー'],
      ['mmMelt', '抱っこでとろとろ', 'bust', 'bind', 'ちいちゃい体じゃ、こらえられないわね'],
      ['mmShrink', 'ちいさくなあれ', 'bust', 'single', 'ほら、ちいちゃくなっちゃった', '体が、どんどん小さくなっていく……'],
      ['mmLull', '子守歌', 'mouth', 'single', 'ねんねん……', 'やさしい歌声で、まぶたが重くなる……'],
      ['mmCradle', 'ゆりかご', 'bust', 'pose', 'ここで休んでいきなさい'],
      ['mmBig', 'ねんねのドレイン', 'bust', 'big', 'おやすみ、ぼうや'],
      ['mmAsk', 'ひざ枕', 'bust', 'ask', 'ひざ、空いてるわよ？'],
      ['mmSig', 'ミルクの香り', 'bust', 'sig'],
      ['mmWeight', '胸の重み', 'bust', 'alt', 'よいしょ', '大きな胸が、上からのしかかる……'],
      ['mmUlt', 'ママの胸', 'bust', 'ult', 'ママのおっぱいで、おやすみ'],
      ['mmCenter', 'おねえさんの包容・永遠のねんね', 'bust', 'center', 'もう、ずっとちいちゃいままでいいのよ']
    ]
  },
  secretarySucc: {
    color: '#d040a0', sig: 'ラブレター',
    skills: [
      ['scDoc', '胸もとの書類', 'bust', 'atk', ['こちらに目を通して', 'あら']],
      ['scDesk', '机の上', 'bust', 'bind', 'お話、しましょう'],
      ['scStamp', '押印', 'bust', 'single', 'ここに、判を', '胸で押されて、経験値がこぼれる……'],
      ['scOvertime', '残業', 'mouth', 'single', 'まだ帰さない', '耳もとで、甘くささやかれる……'],
      ['scSend', '転送', 'bust', 'pose', '別のお部屋へ'],
      ['scCall', '呼び出し', 'bust', 'pose', 'いらして'],
      ['scBig', '重役会議', 'bust', 'big', 'みなさん、お集まりください'],
      ['scAsk', '契約書', 'hand', 'ask', 'サインを。……ここに'],
      ['scSig', 'ラブレター', 'bust', 'sig'],
      ['scButton', 'はち切れボタン', 'bust', 'alt', 'あら、ボタンが', '弾けたボタンが、ハートになって飛んでくる……'],
      ['scUlt', '社長室', 'bust', 'ult', 'ここからは、私の時間'],
      ['scCenter', '淫夢の玉座・永久契約', 'bust', 'center', 'あなたはもう、私のもの']
    ]
  },
  latexDoll: {
    color: '#9a80e0', sig: '同期の予告',
    skills: [
      ['lxStick', '吸着', 'bust', 'atk', ['ぴた', '……']],
      ['lxCling', '密着', 'bust', 'bind', '……離れません'],
      ['lxVacuum', '真空密着', 'bust', 'bind', '……吸い出します'],
      ['lxSync', '同期', 'bust', 'single', '同期、開始', '動きを、まねられている……'],
      ['lxString', '操り糸', 'hand', 'single', 'お借りします', '見えない糸が、指に絡みつく……'],
      ['lxReboot', '再起動', 'bust', 'pose', '再起動……完了'],
      ['lxBig', '全身密着', 'bust', 'big', 'マスターと、ひとつに'],
      ['lxAsk', '命令を', 'bust', 'ask', 'マスター、命令を。……抱きしめて、と'],
      ['lxSig', '同期の予告', 'bust', 'sig'],
      ['lxBounce', '弾力', 'bust', 'alt', 'ぽよん', '叩いた手が、胸に弾き返される……'],
      ['lxUlt', '吸着の繭', 'bust', 'ult', 'マスターを、包みます'],
      ['lxCenter', '魔物娘の宴・終わらない同期', 'bust', 'center', 'マスターの全部、記録しました']
    ]
  },
  smugAngel: {
    color: '#c040c0', sig: '恋の矢の雨',
    skills: [
      ['saPeck', 'ほっぺにちゅ', 'mouth', 'atk', ['ちゅ♡ ざこ', 'はい、ざこ～']],
      ['saWrap', '羽でくるむ', 'bust', 'bind', 'はい、つかまえた'],
      ['saRain', 'ざこのキスの雨', 'mouth', 'single', 'ちゅちゅちゅ♡', 'キスの雨で、経験値がこぼれる……'],
      ['saScore', '採点', 'mouth', 'single', 'はい、いまの 12 点～', '点数をつけられて、からかわれる……'],
      ['saBless', 'さかさまの祝福', 'bust', 'single', '回復？ してあげる♡', '祝福の光が、吸いこむ光に変わる……'],
      ['saCage', '天使の檻', 'mouth', 'pose', '出られないでしょ？'],
      ['saBig', 'ざこ認定', 'mouth', 'big', 'みんなー、この人ざこだよ～'],
      ['saAsk', 'なでなでしてあげよっか？', 'bust', 'ask', 'なでなでしてあげよっか？ ……ざこには、特別に'],
      ['saSig', '恋の矢の雨', 'mouth', 'sig'],
      ['saSway', '揺らして誘う', 'bust', 'alt', 'ほら、見たいんでしょ？', '目の前で、胸を揺らされる……'],
      ['saUlt', '天使のおしおき', 'mouth', 'ult', 'ざこには、おしおき♡'],
      ['saCenter', '小悪魔の悪だくみ・永遠のざこ', 'mouth', 'center', 'ずーっと、あたしのざこでいてね']
    ]
  },
  veilDancer: {
    color: '#e0b060', sig: '踊りの拍',
    skills: [
      ['vdSleeve', '袖なで', 'bust', 'atk', ['ふわ', 'こちらへ']],
      ['vdLegs', '脚のからみ', 'foot', 'bind', '踊りましょう'],
      ['vdStep', '足の拍の踏み', 'foot', 'single', 'たん、たん', '拍に合わせて踏まれて、雫がこぼれる……'],
      ['vdStage', '舞台', 'bust', 'pose', '舞台へ、どうぞ'],
      ['vdCircle', '踊りの輪', 'foot', 'pose', 'みんなで'],
      ['vdBig', '千夜の舞', 'bust', 'big', '最後まで、見ていて'],
      ['vdAsk', '一緒に、踊りましょう', 'bust', 'ask', '一緒に、踊りましょう？'],
      ['vdSig', '踊りの拍', 'foot', 'sig'],
      ['vdVeil', '投げヴェール', 'bust', 'alt', 'ふわり……', 'ハート模様のヴェールが、顔にかかる……'],
      ['vdUlt', '胸と脚の舞', 'bust', 'ult', '胸の拍、脚の拍……どちらも、あなたのため'],
      ['vdCenter', 'ステージの熱狂・終わらない宴', 'bust', 'center', '踊りは、まだ終わらないわ']
    ]
  },
  bustFox: {
    color: '#e8c070', sig: '谷間の影',
    skills: [
      ['bfPush', '胸でどーん', 'bust', 'atk', ['ほれ', 'どーん']],
      ['bfBury', '埋める', 'bust', 'bind', '埋まれ埋まれ♡'],
      ['bfMob', '分身もみくちゃ', 'bust', 'bind', 'みんなで、ぎゅー'],
      ['bfClone', '分身の術', 'bust', 'single', '増えるぞ', '同じ顔の狐が、ふっと増える……'],
      ['bfHug', '抱き寄せ', 'bust', 'single', 'こっちじゃ', '両腕で、胸の中へ引き寄せられる……'],
      ['bfLost', '谷間の迷子', 'bust', 'pose', 'どっち向いとる？'],
      ['bfBig', '四方もみくちゃ', 'bust', 'big', '逃げ場なしじゃ♡'],
      ['bfAsk', '埋まりたいか？', 'bust', 'ask', '埋まりたいか？ ……正直に言うてみ'],
      ['bfSig', '谷間の影', 'bust', 'sig'],
      ['bfCarry', '胸で挟んで運ぶ', 'bust', 'alt', 'ちょいと運ぶぞ', '胸に挟まれたまま、持ち上げられる……'],
      ['bfUlt', '千の谷間', 'bust', 'ult', '前も後ろも、うちの胸じゃ'],
      ['bfCenter', '魔物娘の宴・狐のもみくちゃ祭り', 'bust', 'center', 'もう、胸の中から出さんぞ']
    ]
  },
  peonyFox: {
    color: '#ff8fb0', sig: '分身の行列',
    skills: [
      ['pfHip', '腰でとん', 'hip', 'atk', ['あら', 'ぬし']],
      ['pfParade', '行列の囲い', 'hip', 'bind', '通さんせん'],
      ['pfScatter', '牡丹散らし', 'hip', 'single', '散りなんし', '花びらと一緒に、雫がこぼれる……'],
      ['pfDecoy', '身代わり', 'hip', 'single', 'それは、影', '叩いたのは、分身だった……'],
      ['pfGarden', '牡丹の庭', 'bust', 'pose', '咲きなんし'],
      ['pfGlance', '流し目', 'bust', 'pose', '……'],
      ['pfBig', '牡丹の床', 'bust', 'big', 'ぬしを、花で埋めてあげる'],
      ['pfAsk', 'こっちへ来なんし', 'bust', 'ask', 'ぬし、こっちへ来なんし'],
      ['pfSig', '分身の行列', 'hip', 'sig'],
      ['pfPetal', '牡丹のハートの花びら', 'bust', 'alt', 'ひらひら', 'ハートの花びらが、甘く香る……'],
      ['pfUlt', '百花の行列', 'hip', 'ult', 'お供が、みんなぬしを待っておりんす'],
      ['pfCenter', '魔物娘の宴・牡丹の夜', 'bust', 'center', 'ぬしはもう、わっちの花']
    ]
  },
  oldFox: {
    color: '#d0a030', sig: '狐火', unique: true,
    skills: [
      ['ofPuff', '胸でぽふ', 'bust', 'atk', ['小僧', 'ほれ']],
      ['ofTail', '尾で包む', 'bust', 'bind', '千年ぶんの、ぬくもりじゃ'],
      ['ofSweep', '尾払い', 'bust', 'single', 'ほれ、こぼれた', 'しっぽで払われて、雫がこぼれる……'],
      ['ofClone', '化かしの分身', 'bust', 'single', 'どれが本物か、当ててみよ', 'まったく同じ姿の狐が、並んで笑う……'],
      ['ofSwap', '入れ替え', 'bust', 'pose', '入れ替わってしもうたのう'],
      ['ofTrick', '化かしの宝箱', 'bust', 'pose', 'ほう、触るか'],
      ['ofBig', '九尾', 'bust', 'big', 'わらわの全部を、見せてやろう'],
      ['ofAsk', 'ぬくもりが欲しいか？', 'bust', 'ask', 'ぬくもりが欲しいか？ ……尾の中は、あたたかいぞ'],
      ['ofSig', '狐火', 'bust', 'sig'],
      ['ofWeight', '胸の重み', 'bust', 'alt', 'ほれ、のしかかるぞ', '千年の重みが、上からのしかかる……'],
      ['ofUlt', '化かしの宴', 'bust', 'ult', 'どれも本物、どれも偽物じゃ'],
      ['ofCenter', '魔物娘の宴・千年の夜', 'bust', 'center', '千年に一度の獲物じゃ。……逃がさんぞ']
    ]
  }
};

// こぼれ技・こぼれ拘束（docs/stage4/design.md 3-5）。data/spillSkills.js が読む
export const STAGE4_SPILL_SKILLS = ['bmPlay', 'wmSplash', 'smCrush', 'mnAlms', 'gsRain', 'tmRub', 'hsStomp', 'scStamp', 'saRain', 'vdStep', 'pfScatter', 'ofSweep'];
export const STAGE4_SPILL_BINDS = {
  hmTidy: { line: '散らかしたものは、片付けませんと。……皆さん、拾って' },
  wmHug: { line: '離しませんよ。……こぼれたのは、床を滑っていきますね' },
  smThigh: { line: '太ももの間に落ちたものは、拾わせません' },
  hsSqueeze: { line: 'ぜーんぶ、足の裏にくっつけてあげる' },
  mmMelt: { line: 'ちいちゃい体じゃ、こらえられないわね……ぜんぶ、こぼしちゃいなさい', small: true },
  lxVacuum: { line: '……吸い出します。こぼれたものも、回収します' },
  bfMob: { line: 'みんなで、ぎゅー♡ ……こぼれたのは、分身がもらうぞ' },
  pfParade: { line: '通さんせん。……こぼれた分は、お供がいただきんす' }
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
  hmCall: { range: 12, evade: 0 },        // お呼び出し：どこからでも
  tmCall: { range: 8, evade: 0.1 },       // 呼び戻し
  scSend: { range: 5, evade: 0.15 },      // 転送
  scCall: { range: 10, evade: 0 },        // 呼び出し（ラブレターの印があれば）
  ofSwap: { range: 6, evade: 0.15 },      // 入れ替え
  bfHug: { range: 3, evade: 0.15 },       // 抱き寄せ
  smPull: { range: 3, evade: 0.15 },      // 太ももで引き寄せ
  wmBounce: { range: 4, evade: 0.2 },     // 跳ねキッス
  gsHeart: { range: 4, evade: 0.2 },      // 色ガラスのハート
  vdVeil: { range: 4, evade: 0.2 },       // 投げヴェール
  pfPetal: { range: 4, evade: 0.2 },      // 花びら
  scButton: { range: 3, evade: 0.2 },     // はち切れボタン
  mmShrink: { mpRate: 0.03, range: 2, evade: 0.15 },   // ちいさくなあれ（吸うより、縮める）
  bmSteal: { mpRate: 0.03, range: 1, evade: 0.15 }      // 武器どろぼう（吸うより、奪う）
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
  brattyMaid: { body: { bust: true }, steal: { fleeTurns: 3, dropChance: 0.35, rankDrain: 0.08, hoardRange: 3 } },
  wetMaid: { body: { bust: true }, wet: { tileTurns: 6, shotWet: 8, skillWet: 10, squeezeMul: 1, spillPer: 35 } },
  skirtMaid: { body: { bust: true, hip: true }, skirt: { peekStep: 15, gazeAt: 30 } },
  maskedNun: { body: { hip: true, bounce: 'back', block: true }, kit: { sinAt: 4, sinDrain: 0.15 } },
  glassSaint: { body: { bust: true }, kit: { chapelTurns: 6, chapelSpill: 0.4, gemDrain: 0.08 } },
  tamer: { body: { hip: true, block: true }, kit: { tamePer: 12, afterObey: 40, sitMp: 0.08, trainPer: 0.05, trainMax: 0.3 } },
  hoseOnee: { body: { hip: true }, kit: { restTurns: 4, solePer: 0.2, soleDomainMul: 1.3 } },
  milkMama: { body: { bust: true }, kit: { shrinkTurns: 4, cradleTurns: 6, restMp: 0.05, sleepAfter: 2, sleepTurns: 2 } },
  secretarySucc: { body: { bust: true } },
  latexDoll: { body: { bust: true, bounce: 'front' }, kit: { syncTurns: 4, stickTurns: 3, stickMp: 0.03, rebootHp: 0.4 } },
  smugAngel: { body: { bust: true }, kit: { scorePer: 10, zakoAt: 30, lowDrain: 0.4, cageMul: 1.2 } },
  veilDancer: { body: { bust: true, hip: true }, kit: { stageTurns: 6 } },
  bustFox: { body: { bust: true, bounce: 'front' }, fox: { hpMul: 0.3, max: 3, reach: 1, cloneSpill: 0.5, mobPer: 0.25 } },
  peonyFox: { body: { bust: true, hip: true, block: true }, fox: { hpMul: 0.3, max: 4, reach: 1, parade: 2, decoyChance: 0.35 } },
  oldFox: { body: { bust: true }, fox: { hpMul: 0.35, max: 3, reach: 1, offerPerTail: 3, tailDrain: 0.06 } }
};
