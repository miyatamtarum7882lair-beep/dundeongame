// File: src/data/stage5Girls.js
// 最後のステージ（淫魔城。2026-12-05：大娼館 桃源楼からリワーク）の 23 人（2026-12-05。docs/final-girls/design.md）の、技の表。
//   書き方はステージ 4（data/stage4Girls.js）と同じ。この表から、技の定義・数値・演出（stages/stage5.js）・台詞（dialogue/stage5.js）・ウェブ（girlWebs6.js）を作る。
//   しくみの数値は STAGE5_GIRL_CFG（balance の girls）。しくみは battle/girls/stage5/
//
// 表の書き方：[技の ID, 名前, 部位, 型, 台詞（使うとき）, 中身の一文]
//   型：atk 通常攻撃 / bind 拘束技 / single 一撃の技 / pose 見せる技 / big 得意技 / ask 誘い / sig 看板の攻め（床の予告） /
//       alt ウェブで覚える技 / ult ウェブの必殺技 / center ウェブの中央の技
//   native：生まれつきのエリートの能力（balance.elite.traits の id。全員エリートとして出る。design.md 1 章）

// 最後のステージの子の攻めの強さ（ステージ 4 の 1.9 より強い）。数値は仮
//   2026-12-05：自動プレイ Lv5000・30 回（種 11）：屋敷は 平均 2.0 階・246 ターンで負け、淫魔城は 2.2 で 1.8 階・213 ターン（最後のステージのほうが早い）。
//   2.6 にすると 2.6 階・248 ターンで、かえって長くもった（理由はまだ調べていない）。なので 2.2 のまま
import { SUMMON_TABLE, SUMMON_NUMS_OVERRIDE, SUMMON_SIG_SETUP, SUMMON_PULL, SUMMON_GIRL_CFG } from './summonGirls.js';
import { EAST_TABLE, EAST_NUMS_OVERRIDE, EAST_GIRL_CFG } from './eastGirls.js';
import { ACADEMY_TABLE, ACADEMY_NUMS_OVERRIDE, ACADEMY_GIRL_CFG } from './academyGirls.js';

export const STAGE5_POWER = 2.2;
const P = (x) => Math.round(x * STAGE5_POWER * 1000) / 1000;

export const STAGE5_TABLE = {
  // 1 女王さまサキュバス：命令に従わせ、従っても破っても証を刻む
  queenSucc: {
    color: '#c02060', sig: '命令の札', native: ['gaze', 'packLeader'],
    skills: [
      ['qsHeel', 'ヒールの一撃', 'foot', 'atk', ['跪きなさい', 'あら、いい子♡', '頭が高いわ', 'ほら、ヒールよ']],
      ['qsTread', '踏みつけ', 'foot', 'bind', '誰が動いていいと言ったの？ ……足の下で、おとなしくしてなさい'],
      ['qsRub', '足裏で塗りこむ', 'foot', 'bind', 'こぼしたものは、足で寄せておくわ。……わたしの方へ'],
      ['qsOrder', '跪きなさい', 'foot', 'single', '跪きなさい。……命令よ', '命令の声が、膝から力を抜く……'],
      ['qsWhip', '鞭のしなり', 'hand', 'single', '背いたわね？', '鞭のしなりが、遠くから届く……'],
      ['qsLook', '見下ろし', 'foot', 'pose', 'ほら、見上げなさい。……足の裏まで'],
      ['qsBig', '足置きの玉座', 'foot', 'big', 'さあ、ご褒美よ♡ ……わたしの足置きになりなさい'],
      ['qsAsk', '従いなさい', 'foot', 'ask', '従いなさい。……そうすれば、踏んであげる♡'],
      ['qsSig', '命令の札', 'foot', 'sig'],
      ['qsAlt', 'ヒールの先', 'foot', 'alt', 'つま先まで、味わいなさい', 'ヒールの先が、胸をなぞって下りていく……'],
      ['qsUlt', '女王の謁見', 'foot', 'ult', '皆、見ていなさい。……わたしの足置きよ'],
      ['qsCenter', '女王の戴冠・永遠の足置き', 'foot', 'center', 'その顔、証として残しておくわ。……永遠に♡']
    ]
  },
  // 2 ないしょの猫娘：仲間の目の届かない所へ連れ出す
  hushCat: {
    color: '#ffb040', sig: 'しーっ', native: ['swift', 'elusive'],
    skills: [
      ['hcPaw', 'ねこパンチ', 'bust', 'atk', ['しーっ♡', 'にゃっ', 'ないしょね♡', 'にゃーん']],
      ['hcHush', 'ないしょのぎゅー', 'mouth', 'bind', 'しーっ……声、出しちゃだめ。みんなに聞こえちゃう'],
      ['hcLick', '舌でぺろり', 'mouth', 'single', 'ぺろっ……ないしょね♡', 'ざらざらの舌が、耳をなぞる……'],
      ['hcMimic', '「たすけて」', 'mouth', 'single', '……たすけて', '仲間の声がして振り向くと、背中を取られた……'],
      ['hcPeek', 'のぞきこみ', 'bust', 'pose', 'あの子、きみのこと探してるよ？ ……戻らなくていいの？'],
      ['hcBig', 'ふたりだけの秘密', 'mouth', 'big', 'ね、まだ戻らないで。……ふたりだけの、秘密♡'],
      ['hcAsk', 'ないしょで、こっち来て', 'mouth', 'ask', 'しーっ……ないしょで、こっち来て♡'],
      ['hcSig', 'しーっ', 'mouth', 'sig'],
      ['hcAlt', '物陰のぎゅー', 'bust', 'alt', 'ここなら、だれも来ないよ', '物陰で、胸をぎゅっと押しつけられる……'],
      ['hcUlt', 'ないしょの夜', 'mouth', 'ult', 'みんなには、ないしょね……ずーっと'],
      ['hcCenter', '魔物娘の秘密・帰れない夜', 'mouth', 'center', 'もう、戻らなくていいよね？ ……ここが、きみのおうち♡']
    ]
  },
  // 3 はだしの竜娘【ユニーク】：床の雫を、巣の宝物庫に集める
  dragonMiko: {
    color: '#ff7a50', sig: '桃色の竜の息', unique: true, native: ['regen', 'guardian', 'leech'],
    skills: [
      ['dmTail', '尾の一撃', 'bust', 'atk', ['ぬしよ', 'ほれ', 'こぼせ、こぼせ', 'ふむ']],
      ['dmPillow', '抱き枕', 'bust', 'bind', 'ぬしは、わらわの抱き枕じゃ。……逃がさんぞ♡'],
      ['dmHunt', '宝探し', 'bust', 'bind', 'こぼれたものは、そのまま宝物庫へ。……ぜんぶ、わらわの宝じゃ'],
      ['dmBreath', '桃色の竜の息', 'mouth', 'single', 'ふぅー……♡', '甘い竜の息が、まわりごと包む……'],
      ['dmCarry', '宝ごと', 'bust', 'single', 'ぬしごと、巣へ持ち帰るとしよう', '軽々と抱えられて、巣へ運ばれていく……'],
      ['dmHoard', '宝の山', 'bust', 'pose', '見よ、この宝の山。……ぜんぶ、ぬしからこぼれたものじゃ'],
      ['dmBig', '竜の抱擁', 'bust', 'big', 'ぬしごと、しまってしまおう♡'],
      ['dmAsk', '返してほしいか', 'bust', 'ask', '返してほしいか？ ……ならば、巣へ来い♡'],
      ['dmSig', '桃色の竜の息', 'mouth', 'sig'],
      ['dmAlt', '竜の尾巻き', 'bust', 'alt', 'ほれ、巻いてやろう', '太い尾が、胸ごと体に巻きつく……'],
      ['dmUlt', '竜の眠り', 'bust', 'ult', '宝を抱いて、眠るとしよう……ぬしもな'],
      ['dmCenter', '魔物娘の宝・竜の巣ごもり', 'bust', 'center', 'もう、ぬしもわらわの宝じゃ。……ずっと抱いて眠る♡']
    ]
  },
  // 4 見せなめのお姉さん：離れていても、音と想像で削る
  lickOnee: {
    color: '#4080ff', sig: '見せなめ', native: ['allure', 'thorns'],
    skills: [
      ['loTip', '舌先', 'mouth', 'atk', ['ん……♡', 'れろ', '想像した？', 'ちゅぱ']],
      ['loLick', 'なめとり', 'mouth', 'bind', '想像してたの、これでしょ？ ……ぜんぶ、なめとってあげる'],
      ['loEar', '耳の奥まで', 'mouth', 'single', '……音、聞こえる？', '耳の奥まで、湿った音が入ってくる……'],
      ['loCount', '舌で数える', 'mouth', 'single', 'いち、に……♡', '舌がひと数えごとに、こぼさせる……'],
      ['loShow', '見せなめ', 'mouth', 'pose', 'いま、何を想像したの？ ……そう、それ♡'],
      ['loBig', '全部、想像どおり', 'mouth', 'big', 'ほら、答え合わせ。……全部、想像どおりでしょ♡'],
      ['loAsk', '指、貸して？', 'mouth', 'ask', 'ねえ、指、貸して？ ……想像より、すごいから'],
      ['loSig', '見せなめ', 'mouth', 'sig'],
      ['loAlt', '指のしゃぶり', 'mouth', 'alt', '見てて。……こう、するの', '指をしゃぶる舌の動きから、目が離せない……'],
      ['loUlt', '想像の檻', 'mouth', 'ult', 'もう、想像しかできないね……♡'],
      ['loCenter', 'おねえさんの舌・想像の中で', 'mouth', 'center', '目を閉じても、わたしの舌しか浮かばないでしょ？ ……ずっと♡']
    ]
  },
  // 5 落ちこぼれ魔導師：失敗魔法のくじ。どの目も主人公の損
  dropoutMage: {
    color: '#b050ff', sig: '失敗魔法のくじ', native: ['caller', 'gourmet'],
    skills: [
      ['dpBonk', '杖でぽかり', 'bust', 'atk', ['えいっ！', 'あ、ごめんなさい！', 'わわっ！', 'せ、せんぱい！']],
      ['dpFeed', '魔力の補給', 'bust', 'bind', 'せんぱいの魔力、ちょっとだけ補給させてください……！'],
      ['dpLeak', '魔力漏れ', 'bust', 'bind', 'あ、あれ？ 止まらない……せんぱいから、こぼれちゃってます！'],
      ['dpFail', '失敗魔法', 'bust', 'single', 'えいっ！ ……あっ', '失敗した魔法が、なぜかこちらに降りかかる……'],
      ['dpSeal', '封印の練習', 'bust', 'single', '封印の練習、させてください！', '練習の封印が、技に絡みつく……'],
      ['dpOops', 'あわあわ', 'bust', 'pose', 'あ、あれ？ また失敗……ご、ごめんなさい！'],
      ['dpBig', '大失敗', 'bust', 'big', 'ぜ、ぜんぶ出ちゃいました……！'],
      ['dpAsk', '練習台になってください', 'bust', 'ask', 'せんぱい、練習台になってください！ ……ちょっとだけですから'],
      ['dpSig', '失敗魔法のくじ', 'bust', 'sig'],
      ['dpAlt', 'せんぱいの技、借ります', 'bust', 'alt', 'せんぱいの技、ちょっと借りますね！ ……あっ', '写し取った技が、暴発してこぼれる……'],
      ['dpUlt', '暴走魔法', 'bust', 'ult', 'と、止まりません……！ せんぱい、受けとめて！'],
      ['dpCenter', '学園の誓い・卒業の大魔法', 'bust', 'center', 'やっと、成功しました……せんぱいの全部、いただく魔法♡']
    ]
  },
  // 6 淫紋ギャル：育つ淫紋。どの子に吸われても光る
  crestGal: {
    color: '#ff40a0', sig: '淫紋の光', native: ['swift', 'gourmet'],
    skills: [
      ['cgNail', 'ネイルでつん', 'bust', 'atk', ['つん♡', 'おにーさん', 'はい、ここ♡', '光った～']],
      ['cgCarve', '刻みこみ', 'bust', 'bind', 'じっとしてて～。……はい、刻んだ♡'],
      ['cgTrace', 'ハートのなぞり', 'bust', 'single', 'ここ、なぞったら……ほら♡', '下腹のハートをなぞられて、こぼれる……'],
      ['cgGlow', '淫紋の光', 'bust', 'single', 'あ、また光った♡', '淫紋が光って、胸の奥がうずく……'],
      ['cgShow', 'おそろいの紋', 'bust', 'pose', 'ほら、ウチのとおそろい♡ ……光ってるよ？'],
      ['cgBig', '淫紋の満開', 'bust', 'big', 'ぜーんぶ、ウチの色♡'],
      ['cgAsk', 'もう一個、刻ませて？', 'bust', 'ask', 'ねえ、もう一個刻ませて？ ……かわいくしてあげるから'],
      ['cgSig', '淫紋の光', 'bust', 'sig'],
      ['cgAlt', '紋のうずき', 'bust', 'alt', 'ウチ以外でも、感じちゃうんだ？', '離れていても、紋がうずいて我慢が溶ける……'],
      ['cgUlt', '淫紋の共鳴', 'bust', 'ult', 'どこにいても、わかるよ。……紋が呼んでるもん'],
      ['cgCenter', 'ギャルの刻印・一生消えない紋', 'bust', 'center', 'もう一生、ウチの色だよ♡ ……消えないからね']
    ]
  },
  // 7 堕ちかけの天使：助けてくれる。助けた分は「借り」
  fallingAngel: {
    color: '#80d0ff', sig: '取り立ての天秤', native: ['regen', 'veil'],
    skills: [
      ['faStroke', '羽でなでる', 'bust', 'atk', ['大丈夫ですか？', 'よしよし', '勇者さま♡', '借り、ひとつ']],
      ['faHug', '天使の抱擁', 'bust', 'bind', '助けてあげたぶん……少しだけ、返してくださいね？'],
      ['faHide', '羽の中', 'bust', 'bind', '羽の中に、しまっておきますね。……こぼれたものも'],
      ['faBless', '祝福', 'bust', 'single', 'みなさん、がんばって♡', '祝福の光が、女の子たちを癒やしていく……'],
      ['faTally', '借りの帳簿', 'bust', 'single', 'えっと、借りが、こんなに……', '天秤が傾いて、胸の奥が重くなる……'],
      ['faHalo', '光の輪', 'bust', 'pose', '助けてあげましょうか？ ……いつでも、言ってくださいね'],
      ['faBig', '堕天', 'bust', 'big', 'ごめんなさい……もう、天使じゃいられないの'],
      ['faAsk', '助けてあげましょうか', 'bust', 'ask', '助けてあげましょうか？ ……もちろん、無料じゃないですけど♡'],
      ['faSig', '取り立ての天秤', 'bust', 'sig'],
      ['faAlt', '黒い羽', 'bust', 'alt', '……返してもらいますね', '黒く染まった羽が、胸ごと包みこむ……'],
      ['faUlt', '取り立て', 'bust', 'ult', '借りは、ちゃんと返してもらいます。……ぜんぶ'],
      ['faCenter', '小悪魔の堕天・永遠の借り', 'bust', 'center', 'もう、一生かかっても返せませんね♡ ……ずっと、わたしのもの']
    ]
  },
  // 8 香りのバニー：残り香で、濃くして、呼び寄せる
  scentBunny: {
    color: '#e03050', sig: '香りの檻', native: ['allure', 'beckon'],
    skills: [
      ['sbPush', '胸で押す', 'bust', 'atk', ['嗅いで？', 'ふふっ', '深呼吸♡', 'いい匂い？']],
      ['sbHug', '香りの抱擁', 'bust', 'bind', 'ほら、胸の中で深呼吸。……いい匂いでしょ♡'],
      ['sbMelt', '香りでとろかす', 'bust', 'single', 'とろけちゃった？', '甘い香りに、体の奥からとろかされる……'],
      ['sbTrail', '残り香', 'bust', 'single', 'わたしの通ったあと、いい匂いでしょ？', '残り香を吸いこむたびに、濃くなっていく……'],
      ['sbArms', '腕を上げる', 'bust', 'pose', 'ほら、嗅いで？ ……ここ、いちばん濃いの♡'],
      ['sbBig', '香りの檻', 'bust', 'big', 'もう、逃げられないわね。……香りの中で、ぜんぶ出して♡'],
      ['sbAsk', 'ほら、嗅いで', 'bust', 'ask', 'ほら、嗅いで？ ……近くで、思いきり♡'],
      ['sbSig', '香りの檻', 'bust', 'sig'],
      ['sbAlt', '香りの手招き', 'bust', 'alt', 'みんな、この匂いをたどって来るのよ', '香りに誘われて、女の子たちが集まってくる……'],
      ['sbUlt', '香りの宴', 'bust', 'ult', 'みんな、いらっしゃい。……今日のごちそうは、この子'],
      ['sbCenter', 'バニーの香水・染みつく匂い', 'bust', 'center', 'もう、わたしの匂いしか分からないでしょ？ ……ずっと♡']
    ]
  },
  // 9 しゃがみバニーメイド：座られているあいだ、みんなが順番に吸う
  squatBunny: {
    color: '#c0c8e0', sig: '次の方どうぞ', native: ['packLeader', 'guardian'],
    skills: [
      ['sqPush', 'お尻で押す', 'hip', 'atk', ['失礼いたします', 'えいっ♡', 'お席へどうぞ', 'ずっしり♡']],
      ['sqSit', 'お尻の下', 'hip', 'bind', 'お客さまは、わたくしの下でお待ちくださいね♡'],
      ['sqDrop', '腰を落とす', 'hip', 'bind', '少し、体重をかけますね。……こぼれたものは、順番に'],
      ['sqWeight', '重み', 'hip', 'single', 'ずっしり、ですね♡', 'お尻の重みが、少しずつ圧をためていく……'],
      ['sqNext', '次の方どうぞ', 'hip', 'single', 'はい、次の方どうぞ♡', '女の子たちが、列になって並びはじめる……'],
      ['sqSquat', 'しゃがみ見せ', 'hip', 'pose', 'こちらの席、空いておりますよ♡'],
      ['sqBig', '特等席', 'hip', 'big', '本日の主役は、お客さまです♡ ……皆さま、どうぞ'],
      ['sqAsk', 'お席へどうぞ', 'hip', 'ask', 'お疲れでしょう？ ……お席へどうぞ。わたくしの、下に♡'],
      ['sqSig', '次の方どうぞ', 'hip', 'sig'],
      ['sqAlt', 'タイツのお尻', 'hip', 'alt', 'ほら、すべすべでございましょう？', 'タイツのお尻が、顔に押しつけられる……'],
      ['sqUlt', '満席', 'hip', 'ult', '本日は、満席でございます♡'],
      ['sqCenter', 'バニーの給仕・終わらない順番', 'hip', 'center', '順番は、ずっと続きますよ。……お客さまが、空っぽになるまで♡']
    ]
  },
  // 10 純白のサキュバス：弱さや穢れを清めるふりをして、持っていく
  whiteSucc: {
    color: '#f0f0ff', sig: '白い器', native: ['veil', 'regen'],
    skills: [
      ['wsHand', '白い手', 'bust', 'atk', ['迷える方', 'さあ', '清めましょう', 'いただきます']],
      ['wsWing', '白い羽の抱擁', 'bust', 'bind', 'では、わたくしが直接……器へいただきますね'],
      ['wsWash', '洗い流し', 'bust', 'bind', '洗い流してさしあげます。……こぼれたものは、白くなりますね'],
      ['wsLamb', '迷える子へ', 'bust', 'single', 'あなたの仲間も、清めてさしあげましょう', '白い光が、仲間をやさしく包む……'],
      ['wsPure', '清めの光', 'bust', 'single', 'その弱さ、清めてさしあげます♡', '清めの光に、抵抗が溶けていく……'],
      ['wsVessel', '白い器', 'bust', 'pose', '清めたものは……わたくしが、大切にいただきますね'],
      ['wsBig', '純白の洗礼', 'bust', 'big', 'すべて、白く……♡'],
      ['wsAsk', '清めてさしあげましょうか', 'bust', 'ask', '清めてさしあげましょうか？ ……楽になれますよ'],
      ['wsSig', '白い器', 'bust', 'sig'],
      ['wsAlt', '白い羽のかけら', 'bust', 'alt', 'ひとひら、どうぞ', '白い羽が降って、胸に溶ける……'],
      ['wsUlt', '器の分配', 'bust', 'ult', 'みなさんにも、おすそわけしましょう♡'],
      ['wsCenter', 'サキュバスの聖杯・真っ白な器', 'bust', 'center', 'あなたの全部、白い器に注いでくださいね♡']
    ]
  },
  // 11 鈴の子：鈴の音を、階をまたいで追ってくる
  bellGirl: {
    color: '#ffd040', sig: '鈴の合図', native: ['caller', 'packLeader'],
    skills: [
      ['bgShake', '鈴のひと振り', 'bust', 'atk', ['ちりん♪', 'えへへ', 'みーつけた♪', 'ちりりん♡']],
      ['bgJingle', 'ちりんちりん', 'bust', 'bind', 'ちりんちりん♪ ……ほら、みんな聞こえてるよ'],
      ['bgBell', '鈴をつける', 'bust', 'single', 'はい、鈴♪ ……どこにいても聞こえるよ', '首もとに、小さな鈴をつけられた……'],
      ['bgBeat', '鈴の拍子', 'bust', 'single', 'いち、に、ちりん♪', '拍に合わせて、揺らされてこぼれる……'],
      ['bgCall', '鈴の合図', 'bust', 'pose', 'みんな～、こっちだよ♪'],
      ['bgBig', '鈴の行進', 'bust', 'big', 'みんな、こっちだよ♪ ……せーので、ぎゅー♡'],
      ['bgAsk', 'いっしょに鳴らそ？', 'bust', 'ask', 'ねえ、いっしょに鳴らそ？ ……次の階でも、鳴らしてね'],
      ['bgSig', '鈴の合図', 'bust', 'sig'],
      ['bgAlt', '鈴の音の輪', 'bust', 'alt', 'ちりーん……♡', 'ハートの形の音の輪が、広がって届く……'],
      ['bgUlt', '鈴の大合奏', 'bust', 'ult', 'みんなで鳴らそう♪ ……きみの音で'],
      ['bgCenter', 'アイドルの鈴・どこまでも', 'bust', 'center', 'もう、どこにも逃げられないよ。……ずっと、聞こえてるから♪']
    ]
  },
  // 12 満員のお姉さん：通路を人混みで埋める
  crowdOnee: {
    color: '#5a4060', sig: '満員の輪', native: ['swift', 'packLeader'],
    skills: [
      ['coPass', 'すれ違い', 'hip', 'atk', ['ごめんなさい', '狭くて……♡', 'あら、失礼', '押さないで……♡']],
      ['coPack', '満員の密着', 'hip', 'bind', '動けないわね。……わたしも、動けないの♡'],
      ['coSqueeze', '押しくら', 'hip', 'bind', 'お尻で、ぎゅっ。……こぼれても、拾えないわね'],
      ['coCrowd', '人混み', 'hip', 'single', '混んでますね……♡', '人混みに押されて、お尻が押しつけられる……'],
      ['coHerd', 'こちらへどうぞ', 'hip', 'single', 'こちらへどうぞ', 'お尻で押されて、通路へ押しやられる……'],
      ['coRail', 'つり革', 'hip', 'pose', '次の駅まで、このままね……♡'],
      ['coBig', '満員の輪', 'hip', 'big', 'もう、降りられないわね♡'],
      ['coAsk', '詰めてもらえます？', 'hip', 'ask', 'すみません、もう少し詰めてもらえます？ ……わたしのほうへ'],
      ['coSig', '満員の輪', 'hip', 'sig'],
      ['coAlt', '後ろからの圧', 'hip', 'alt', 'うしろ、ごめんなさいね', '後ろから、お尻がぐっと押しつけられる……'],
      ['coUlt', '終点まで', 'hip', 'ult', '終点まで、ずっとこのままよ♡'],
      ['coCenter', 'おねえさんの通勤・降りられない朝', 'hip', 'center', '毎朝、同じ車両で会いましょうね♡ ……ずっと']
    ]
  },
  // 13 まねっこ小悪魔（2026-12-06 作り直し）：口と胸の小悪魔。胸で見とれさせて、耳舐め魔法と唇で吸う（まねっこのしくみは無くした）
  copyImp: {
    color: '#40a0ff', sig: '小悪魔のちゅー', native: ['gourmet', 'elusive'],
    skills: [
      ['ciPunch', 'ちゅっ', 'mouth', 'atk', ['ちゅっ♡', 'ざこおにいちゃん♡', 'ちゅー♡', 'おにいちゃん♡']],
      ['ciHands', 'ぎゅーっ', 'bust', 'bind', 'ぎゅーってしてあげる♡ ……おにいちゃんの顔、あたしの胸にうずまってるよ？'],
      ['ciCopy', '耳もとで、ちゅー', 'mouth', 'single', 'おにいちゃん、耳かして？ ……ちゅっ♡', '耳もとに小さな唇が吸いついて、力が抜ける……'],
      ['ciWeak', '吸いつき', 'mouth', 'single', 'ここ、弱いでしょ？ ……ちゅうちゅうしてあげる', '唇に吸いつかれて、こぼれる……'],
      ['ciMirror', 'ちらっ', 'bust', 'pose', '見たいの？ ……ちょっとだけだよ♡'],
      ['ciBig', '小悪魔のおっぱいまくら', 'bust', 'big', 'おにいちゃん、ここ♡ ……おっぱいでぎゅーってしたまま、ちゅーしてあげる'],
      ['ciAsk', 'ちゅー、してほしい？', 'mouth', 'ask', 'ねえ、ちゅー、してほしい？ ……お願いしたら、してあげる♡'],
      ['ciSig', '小悪魔のちゅー', 'mouth', 'sig'],
      ['ciAlt', '投げちゅー', 'mouth', 'alt', 'とどけ～♡ ちゅっ', 'ハートの投げキッスが、まっすぐ飛んでくる……'],
      ['ciUlt', '胸の中で、ちゅー', 'bust', 'ult', '逃がさないよ♡ ……胸の中で、ずーっとちゅーしてあげる'],
      ['ciCenter', '小悪魔の魅了・おにいちゃん陥落', 'mouth', 'center', 'もう、あたしのことしか考えられないね♡ ……ざこおにいちゃん']
    ]
  },
  // 14 風紀委員長：違反を数えて、居残りさせる
  prefect: {
    color: '#a0a0c0', sig: '違反ノート', native: ['gaze', 'caller'],
    skills: [
      ['prGuide', '耳もとの注意', 'mouth', 'atk', ['止まりなさい', '一つ目ね', '違反よ', '記録します']],
      ['prReflect', '反省の時間', 'bust', 'bind', '座りなさい。……反省の時間よ。わたしの胸の中で'],
      ['prCheck', '持ち物検査', 'bust', 'single', '持ち物検査です', '胸を押しつけられながら探られて、こぼれたものを没収される……'],
      ['prEscort', '連行', 'bust', 'single', '来なさい。……居残りの部屋へ', '腕を胸に抱えこまれて、空き教室へ連れていかれる……'],
      ['prNote', '違反ノート', 'mouth', 'pose', '廊下は走らない。……ふふ、書いておくわね'],
      ['prBig', '停学', 'bust', 'big', 'しばらく、ここから出さないわ'],
      ['prAsk', '反省文、書きなさい', 'mouth', 'ask', '反省文、書きなさい。……書き終わるまで、耳もとで読み上げてあげる'],
      ['prSig', '違反ノート', 'mouth', 'sig'],
      ['prAlt', '反省文', 'mouth', 'alt', '書き終わるまで、技は禁止です', '耳もとで反省文を読み上げられて、技が封じられる……'],
      ['prUlt', '居残り', 'bust', 'ult', '三つたまったわね。……居残りよ'],
      ['prCenter', '学園の規律・卒業まで居残り', 'bust', 'center', '卒業まで、わたしが指導してあげる。……毎日、放課後に']
    ]
  },
  // 15 爪の大悪魔【ユニーク】：動かない。階じゅうの子が、献上しに来る
  clawFiend: {
    color: '#8020a0', sig: '爪の手', unique: true, native: ['guardian', 'packLeader', 'regen'],
    skills: [
      ['cfPinch', '爪でつまむ', 'bust', 'atk', ['虫め', 'ふふ', '近う寄れ', '献上せよ']],
      ['cfCage', '爪の檻', 'bust', 'bind', '爪の届く所まで、来たな。……胸の中で、肥えるがよい'],
      ['cfTaste', '献上品の味見', 'bust', 'bind', '味見じゃ。……こぼれたものは、部下に拾わせよう'],
      ['cfClaw', '爪の手', 'hand', 'single', '爪の届く所まで、来い', '大きな爪の手に掴まれて、玉座の前へ引き寄せられる……'],
      ['cfSole', '足裏の下賜', 'foot', 'single', '足の裏を賜ろう', '玉座から伸びた足の裏が、顔に押しつけられる……'],
      ['cfThrone', '玉座の頬杖', 'bust', 'pose', '持ってまいれ。……今日の献上品は、よく肥えておる'],
      ['cfBig', '御前', 'bust', 'big', '皆の者、見ておれ'],
      ['cfAsk', '献上せよ', 'bust', 'ask', '虫よ、自ら献上されに来い。……褒美をやろう'],
      ['cfSig', '爪の手', 'hand', 'sig'],
      ['cfAlt', '踏みしだき', 'foot', 'alt', '足元が、お似合いじゃ', '黒い足の裏に、ゆっくり踏みしだかれる……'],
      ['cfUlt', '献上の宴', 'bust', 'ult', '皆、持ってまいれ。……宴じゃ'],
      ['cfCenter', 'サキュバスの玉座・永遠の献上品', 'bust', 'center', 'そなたは、永遠に我の献上品じゃ……♡']
    ]
  },
  // 16 首輪の小悪魔：飼い主になって、上納させる
  collarImp: {
    color: '#ff60b0', sig: '首輪のリード', native: ['thorns', 'frenzy'],
    skills: [
      ['ckNip', '甘噛み', 'mouth', 'atk', ['かぷっ♡', 'ペットくん', 'おすわり♡', 'いい子♡']],
      ['ckTrain', 'ペットのしつけ', 'mouth', 'bind', 'おすわり。……首輪、引っぱっちゃうよ？'],
      ['ckPaw', 'お手', 'mouth', 'single', 'はい、お手♡', '手を取られて舐められ、こぼれる……'],
      ['ckWalk', 'お散歩', 'mouth', 'single', 'お散歩いこ♡', '首輪を引かれて、ずるずると引き寄せられる……'],
      ['ckLend', '貸し出し', 'mouth', 'pose', 'ほかの子に吸わせてあげよっか？ ……もちろん、お代はもらうけど'],
      ['ckBig', 'お散歩コース', 'mouth', 'big', 'みんなに、ごあいさつしよ？'],
      ['ckAsk', '首輪、つけてあげる', 'mouth', 'ask', '首輪、似合うと思うな♡ ……つけてあげる'],
      ['ckSig', '首輪のリード', 'mouth', 'sig'],
      ['ckAlt', '首すじのキス', 'mouth', 'alt', 'あたしのってしるし♡', '首輪のすぐ上に、キスの跡をつけられる……'],
      ['ckUlt', '上納の日', 'mouth', 'ult', '今日は上納の日だよ♡ ……ぜーんぶ、出して'],
      ['ckCenter', '小悪魔の飼い主・一生のペット', 'mouth', 'center', '首輪、もう外さなくていいよね？ ……一生、あたしのペット♡']
    ]
  },
  // 17 雨宿りのお姉さん：傘で守るふりをして閉じこめる
  rainOnee: {
    color: '#80a0c0', sig: 'ハートの雨だれ', native: ['regen', 'allure'],
    skills: [
      ['roDrop', 'しずく', 'bust', 'atk', ['濡れちゃうよ？', 'ほら', 'ぽつん……', '行かないで']],
      ['roShare', '相合い傘', 'bust', 'bind', 'もっと寄って。……濡れちゃうから♡'],
      ['roStay', '行かないで', 'bust', 'bind', '行かないで。……雨、まだやまないよ？'],
      ['roRain', '雨だれ', 'bust', 'single', 'ぽつ、ぽつ……♡', 'ハートの雫が降って、こぼれた分が傘へ流れていく……'],
      ['roWet', '濡れたセーター', 'bust', 'single', 'びしょびしょだね……', '濡れた胸が、ぴったり押しつけられる……'],
      ['roUmbrella', '傘', 'bust', 'pose', '入っていきなよ、傘。……ほら'],
      ['roBig', 'やまない雨', 'bust', 'big', 'ずっと、ここにいよ？'],
      ['roAsk', '入っていきなよ', 'bust', 'ask', '濡れちゃうよ？ ……入っていきなよ、傘'],
      ['roSig', 'ハートの雨だれ', 'bust', 'sig'],
      ['roAlt', '雨音のささやき', 'bust', 'alt', '雨、やまないね。……やまなくて、いいのに', '雨音にまぎれて、耳もとでささやかれる……'],
      ['roUlt', '雨宿りの部屋', 'bust', 'ult', 'もう、外には出られないね♡'],
      ['roCenter', 'おねえさんの雨・ずっと雨宿り', 'bust', 'center', '晴れなくていいよ。……ずっと、わたしの傘の中♡']
    ]
  },
  // 18 女海賊：持ち物を積み荷にして、次の階へ持ち去る
  pirate: {
    color: '#a02040', sig: '略奪', native: ['swift', 'lastWish'],
    skills: [
      ['piHand', '早業', 'hand', 'atk', ['いただき♡', '坊や', 'もーらい♡', 'お宝どこだい？']],
      ['piFrisk', '身体検査', 'hand', 'bind', '動くんじゃないよ。……どこに隠してるのかな♡'],
      ['piLoot', '略奪', 'hand', 'single', 'お宝、いただき♡', '持ち物が、あっという間に積み荷にされる……'],
      ['piPocket', 'ポケットの底まで', 'hand', 'single', 'ポケットの底まで、全部さ', '手で探り尽くされて、こぼれる……'],
      ['piShow', '戦利品の見せびらかし', 'hand', 'pose', 'ほら、坊やのお宝。……似合うだろ？'],
      ['piBig', '総取り', 'hand', 'big', 'ぜーんぶ、あたいのもの♡'],
      ['piAsk', '身代金', 'hand', 'ask', '返してほしけりゃ、身代金だよ♡'],
      ['piSig', '略奪', 'hand', 'sig'],
      ['piAlt', '牙の跡', 'mouth', 'alt', 'しるしをつけとくよ', '首すじに、牙の跡をつけられる……'],
      ['piUlt', '海賊の宴', 'hand', 'ult', '野郎ども……じゃなかった、娘ども！ 宴だよ！'],
      ['piCenter', 'シーフの船出・積み荷の坊や', 'hand', 'center', '坊やも、積み荷にしちゃおっか♡ ……次の港まで']
    ]
  },
  // 19 魔法学園の上級生【系統のボス】：授業で、ほかの子を育てる
  seniorWitch: {
    color: '#8a2040', sig: '公開授業', native: ['guardian', 'packLeader', 'caller'],
    skills: [
      ['swPoint', '指し棒', 'bust', 'atk', ['はい、ここ', '見て', 'ここ、試験に出るわ', 'はい、注目']],
      ['swDemo', '実演', 'bust', 'bind', 'はい、みんな見て。ここをこうすると……ほら♡'],
      ['swLab', '実習', 'bust', 'bind', '実習よ。……こぼれたものは、生徒が拾いなさい'],
      ['swLecture', '弱点の講義', 'bust', 'single', 'この子の弱点は、ここ。覚えておいて', '弱いところを、階じゅうに教えられる……'],
      ['swRemedial', '補習', 'bust', 'single', '補習よ。返してほしければ、合格して', '覚えた力が、ひとつ取り上げられる……'],
      ['swClass', '授業を始めます', 'bust', 'pose', '授業を始めます。……今日の教材は、この子'],
      ['swBig', '公開授業', 'bust', 'big', '今日の教材は、この子です♡'],
      ['swAsk', '個人授業、受ける？', 'bust', 'ask', '個人授業、受けてみる？ ……放課後、ふたりきりで'],
      ['swSig', '公開授業', 'bust', 'sig'],
      ['swAlt', '教室', 'bust', 'alt', 'ここは教室。……先生の言うことは、聞くのよ', '教室の空気に、足が重くなる……'],
      ['swUlt', '卒業試験', 'bust', 'ult', '卒業試験よ。……合格するのは、生徒のほう'],
      ['swCenter', '学園の主・永遠の教材', 'bust', 'center', 'あなたは、永遠に学園の教材よ♡ ……毎年、新入生に使うわ']
    ]
  },
  // 20 いじめっ子：主人公専門。あだ名と通せんぼ
  bully: {
    color: '#b07850', sig: '通せんぼ', native: ['thorns', 'swift'],
    skills: [
      ['byPoke', '小突く', 'hand', 'atk', ['ほらほら', 'ざーこ', 'よわっ', 'なに、その顔']],
      ['byLock', 'ヘッドロック', 'bust', 'bind', 'つかまえた♡ ……逃げられると思った？'],
      ['byKick', '蹴り飛ばし', 'foot', 'single', 'あ、ごめーん。蹴っちゃった♡', 'こぼれた雫を、目の前で蹴り飛ばされる……'],
      ['byNick', 'あだ名', 'hand', 'single', 'ねえ、すぐ出ちゃうくん♡', 'あだ名で呼ばれて、顔が熱くなる……'],
      ['byBlock', '通せんぼ', 'bust', 'pose', 'ほら、通さないよ？'],
      ['byBig', 'あたしだけの、おもちゃ', 'bust', 'big', 'ほら、泣いてみせてよ♡'],
      ['byAsk', 'おかえり♡', 'hand', 'ask', 'おかえり♡ ……ほかの子に吸われて、すっきりした？'],
      ['bySig', '通せんぼ', 'bust', 'sig'],
      ['byAlt', '最後のひとつ', 'hand', 'alt', 'それ、最後のひとつ？ ……ちょうだい', '最後に残ったものを、狙って奪われる……'],
      ['byUlt', 'いじめの時間', 'bust', 'ult', 'あんたをいじめていいのは、あたしだけなんだけど？'],
      ['byCenter', '学園のいじめっ子・卒業しても', 'bust', 'center', '卒業しても、ずーっといじめてあげる♡ ……あんたは、あたしのおもちゃ']
    ]
  },
  // 21 桃角のサキュバス（姉）：ベッドで甘やかして溶かす
  peachHorn: {
    color: '#ff88c0', sig: 'ベッドの誘い', native: ['allure', 'veil'],
    skills: [
      ['phKiss', 'なでなで', 'mouth', 'atk', ['よしよし♡', 'ちゅっ', 'がんばったね♡', 'おいで♡']],
      ['phHold', '抱っこ', 'bust', 'bind', 'おねえちゃんのとこ、おいで♡ ……もう、がんばらなくていいよ'],
      ['phBed', 'ベッド', 'bust', 'single', 'ベッド、空いてるよ？', 'ふかふかのベッドが、すぐそばに現れる……'],
      ['phCarry', '抱っこしてベッドへ', 'bust', 'single', 'はい、ベッドまで抱っこ♡', '抱き上げられて、ベッドまで運ばれていく……'],
      ['phLie', '寝そべり', 'bust', 'pose', 'こっちおいで～。……ほら、ここ空いてる♡'],
      ['phBig', 'おやすみの挟み撃ち', 'bust', 'big', 'おやすみ、ぼく♡'],
      ['phAsk', 'ちょっと休んでいこ？', 'bust', 'ask', 'つかれたでしょ？ ……ちょっと、休んでいこ？'],
      ['phSig', 'ベッドの誘い', 'bust', 'sig'],
      ['phAlt', '投げキッス', 'mouth', 'alt', 'ちゅっ♡ ……届いた？', 'ハートの投げキッスが、離れていても届く……'],
      ['phUlt', 'せーの♡', 'bust', 'ult', '妹ちゃん、いくよ？ ……せーの♡'],
      ['phCenter', 'サキュバスの寝室・ずっとおやすみ', 'bust', 'center', 'もう、起きなくていいよ。……おねえちゃんが、ずっと抱っこしてる♡']
    ]
  },
  // 22 紫角のサキュバス（妹）：溶けたところを、吸い上げる
  violetHorn: {
    color: '#8040c0', sig: '吸い上げ', native: ['leech', 'frenzy'],
    skills: [
      ['vhTrace', '指先', 'hand', 'atk', ['姉さん', 'ふうん', 'ここね', 'いただくわ']],
      ['vhSiphon', '吸い上げ', 'bust', 'bind', 'ここからは、わたしの番。……全部、吸い上げるわ'],
      ['vhWring', '搾りきり', 'hand', 'bind', '搾りきるわ。……こぼれたものも、残さず'],
      ['vhFinger', '指のなぞり', 'hand', 'single', 'ここ、弱いのね', '指先で、弱いところをなぞられる……'],
      ['vhPress', '胸の重み', 'bust', 'single', '姉さん、いい具合ね', '胸の重みで、ゆっくり押しつぶされる……'],
      ['vhGaze', '冷たい視線', 'bust', 'pose', 'とろけた顔……わたしに見せて'],
      ['vhBig', 'おやすみの挟み撃ち', 'bust', 'big', 'おやすみ、あなた'],
      ['vhAsk', 'わたしの番', 'hand', 'ask', '姉さんばかり、ずるいわ。……わたしにも、ちょうだい？'],
      ['vhSig', '吸い上げ', 'bust', 'sig'],
      ['vhAlt', '能力の収穫', 'hand', 'alt', 'その力、いただくわ', '指先から、力が吸い上げられていく……'],
      ['vhUlt', 'せーの', 'bust', 'ult', '姉さん、いくわよ。……せーの'],
      ['vhCenter', 'サキュバスの寝室・朝まで吸い上げ', 'bust', 'center', '朝まで、吸い上げてあげる。……一滴も、残さずに']
    ]
  },
  // 23 桃色の聖女【最終ボス】：冒険で失ったものを、ぜんぶ数え直す
  pinkSaint: {
    color: '#ff70c0', sig: '総決算', boss: true, final: true, native: ['gaze', 'packLeader', 'regen', 'gourmet'],
    skills: [
      ['psTouch', '慈しみ', 'bust', 'atk', ['迷い子さん', 'さあ', '許します', 'ひとつ']],
      ['psEmbrace', '抱擁', 'bust', 'bind', 'この冒険で、たくさん失いましたね。……全部、受けとめてあげます'],
      ['psPenance', '懺悔', 'mouth', 'bind', 'お名前を呼びましょう。……ひとりずつ、こぼしてくださいね'],
      ['psBless', '祝福', 'bust', 'single', '楽にしてあげますね♡', '祝福の光で、我慢が戻る。……借りとして'],
      ['psPray', '祈りの口づけ', 'mouth', 'single', '祈りましょう。……技は、もういりません', '祈りの言葉ごと唇でふさがれて、技が封じられる……'],
      ['psConfess', '告解', 'mouth', 'pose', '全部、数えてあげます。……あなたが失ったもの'],
      ['psBig', '洗礼', 'bust', 'big', 'さあ、最後のお祈りを♡'],
      ['psAsk', '祝福を受けますか', 'bust', 'ask', '祝福を、受けますか？ ……すべて、許してあげます'],
      ['psSig', '総決算', 'bust', 'sig'],
      ['psAlt', '祈りの光', 'bust', 'alt', '光を、あなたに', 'ハートの光の玉が、ゆっくり飛んでくる……'],
      ['psUlt', '聖堂', 'bust', 'ult', 'ここは聖堂。……すべての弱さが、ここでは倍になります'],
      ['psCenter', '桃色の聖女・おかえりなさい', 'bust', 'center', 'よく、ここまで失いましたね。……おかえりなさい♡']
    ]
  }
};

// こぼれ技・こぼれ拘束（design.md 4 章の「こぼれ」）。data/spillSkills.js が読む
export const STAGE5_SPILL_SKILLS = ['hcLick', 'loCount', 'cgTrace', 'sbMelt', 'bgBeat', 'ciWeak', 'prCheck', 'ckPaw', 'roRain', 'piPocket', 'byKick'];
export const STAGE5_SPILL_BINDS = {
  qsRub: { line: 'こぼしたものは、足で寄せておくわ。……わたしの方へ' },
  dmHunt: { line: 'こぼれたものは、そのまま宝物庫へ。……ぜんぶ、わらわの宝じゃ' },
  dpLeak: { line: 'と、止まらない……！ せんぱい、ぜんぶこぼれちゃってます！' },
  faHide: { line: '羽の中に、しまっておきますね。……返してほしければ、わたしを倒して？' },
  sqDrop: { line: '腰を落としますね。……こぼれたものは、列の方から順番に' },
  wsWash: { line: '洗い流してさしあげます。……白い雫は、わたくしの器へ' },
  coSqueeze: { line: 'お尻で、ぎゅっ。……人混みの中じゃ、拾えないわね' },
  cfTaste: { line: '味見じゃ。……こぼれたものは、部下が献上しに来る' },
  roStay: { line: '行かないで。……こぼれた分は、雨が傘まで運んでくれるから' },
  swLab: { line: '実習よ。……こぼれたものは、生徒が拾いなさい' },
  vhWring: { line: '搾りきるわ。……こぼれたものも、残さず' },
  psPenance: { line: 'お名前を呼びましょう。……ひとりずつ、その子の分だけ' }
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

// ---- 技の数値（balance の skills に足す） ----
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
// 表の型のままでは合わない技の数値（遠くから届く技・吸うより仕掛ける技）
const NUMS_OVERRIDE = {
  qsOrder: { mpRate: 0.03, range: 5, evade: 0.1 },     // 命令（3〜5 マス）
  qsWhip: { range: 3, evade: 0.15 },                   // 鞭のしなり（3 マス先まで）
  hcMimic: { mpRate: 0.03, range: 5, evade: 0.1 },     // 声真似
  dmBreath: { range: 5, evade: 0.2 },                  // 竜の息
  dmCarry: { mpRate: 0.03, range: 1 },                 // 宝ごと（運ぶ）
  loEar: { range: 2, evade: 0.15 },
  dpFail: { mpRate: 0.03, range: 4, evade: 0.15 },     // 失敗魔法（くじ）
  dpSeal: { mpRate: 0.02, range: 4, evade: 0.1 },      // 封印の練習
  cgGlow: { mpRate: 0.05, range: 6, evade: 0.1 },      // 淫紋の光（離れていても）
  faBless: { mpRate: 0.01, range: 4, evade: 0 },       // 祝福（女の子を癒やす）
  faTally: { mpRate: 0.04, range: 4, evade: 0.1 },
  sbTrail: { range: 3, evade: 0.15 },
  sqNext: { mpRate: 0.02, range: 4, evade: 0 },        // 次の方どうぞ（呼び寄せ）
  wsLamb: { mpRate: 0.01, range: 5, evade: 0 },        // 仲間を清める
  wsPure: { mpRate: 0.04, range: 3, evade: 0.1 },
  bgBell: { mpRate: 0.03, range: 3, evade: 0.15 },     // 鈴をつける
  bgCall: { range: 6, evade: 0.05 },
  coHerd: { mpRate: 0.03, range: 3, evade: 0.15 },     // 追い込み
  // まねっこ小悪魔（2026-12-06）：口と胸の魅力で、ほかの子より強い
  ciPunch: { hpRate: 0.03, mpRate: 0.06, range: 1 }, ciHands: { mpRate: 0.15, range: 1 },
  ciCopy: { mpRate: 0.1, range: 2, evade: 0.15 }, ciWeak: { mpRate: 0.1, range: 1 }, ciMirror: { mpRate: 0.07, range: 3, evade: 0.2, allyCharm: 18 },
  ciBig: { mpRate: 0.6, expRate: 0.06, range: 1 }, ciAlt: { mpRate: 0.08, range: 5, evade: 0.2 }, ciUlt: { mpRate: 0.48, expRate: 0.06, range: 1, windup: true, evade: 0.1, allyCharm: 30 },
  ciCenter: { mpRate: 0.8, expRate: 0.09, range: 1 },
  prCheck: { range: 1 },
  prEscort: { mpRate: 0.03, range: 1 },                // 連行（運ぶ）
  prNote: { mpRate: 0.02, range: 6, evade: 0.05 },     // 違反ノート（見ている）
  cfClaw: { mpRate: 0.05, range: 6, evade: 0.15 },     // 爪の手（引き寄せ）
  cfSole: { range: 2, evade: 0.1 },
  clWalk: { mpRate: 0.03, range: 3, evade: 0.1 },      // お散歩（引く）
  roRain: { range: 6, evade: 0.2 },                    // 雨だれ
  piLoot: { mpRate: 0.04, range: 1 },
  swLecture: { mpRate: 0.03, range: 6, evade: 0.05 },  // 弱点の講義
  swRemedial: { mpRate: 0.03, range: 3, evade: 0.1 },  // 補習（上書き）
  swClass: { range: 5, evade: 0.05 },
  byKick: { range: 2, evade: 0.15 },
  byName: { mpRate: 0.04, range: 4, evade: 0.1 },      // あだ名
  phBed: { mpRate: 0.02, range: 4, evade: 0 },         // ベッドを置く
  phCarry: { mpRate: 0.03, range: 1 },                 // 抱っこしてベッドへ（運ぶ）
  phAlt: { range: 6, evade: 0.2 },                     // 投げキッス
  psBless: { mpRate: 0.01, range: 4, evade: 0 },       // 祝福（我慢を戻す。借り）
  psPray: { mpRate: 0.03, range: 5, evade: 0.1 },      // 祈り（封印）
  psAlt: { range: 6, evade: 0.2 }                      // 祈りの光
};

// 召喚の子 7 人（2026-12-12。data/summonGirls.js）も、同じ表の書き方で作る。STAGE5_TABLE は最後のステージの 23 人のまま
// 東洋の町の子 6 人（2026-12-15。data/eastGirls.js）も
// サキュバス学園の子（2026-12-18。data/academyGirls.js）も
export const GIRL5_TABLE = { ...STAGE5_TABLE, ...SUMMON_TABLE, ...EAST_TABLE, ...ACADEMY_TABLE };
Object.assign(NUMS_OVERRIDE, SUMMON_NUMS_OVERRIDE, EAST_NUMS_OVERRIDE, ACADEMY_NUMS_OVERRIDE);

export const STAGE5_SKILL_DEFS = {};
export const STAGE5_SKILL_NUMS = {};
for (const g of Object.values(GIRL5_TABLE)) {
  for (const [id, , attr, kind] of g.skills) {
    STAGE5_SKILL_DEFS[id] = kind === 'sig' ? sigDef(attr, g.sig) : defOf(kind, attr);
    if (kind === 'sig' && SUMMON_SIG_SETUP[id]) Object.assign(STAGE5_SKILL_DEFS[id].setup, SUMMON_SIG_SETUP[id]);
    const n = { ...numsOf(kind), ...(NUMS_OVERRIDE[id] ?? {}) };
    STAGE5_SKILL_NUMS[id] = { ...n, ...(n.mpRate != null ? { mpRate: P(n.mpRate) } : {}), ...(n.expRate != null ? { expRate: P(n.expRate) } : {}) };
  }
}
// 引き寄せの技（いまのしくみ：skillTypes.js。女の子が引く。主人公は自分では歩かない）
for (const id of ['cfClaw', 'ckWalk', 'coHerd', ...SUMMON_PULL]) STAGE5_SKILL_DEFS[id].pull = true;

/** 子の技を、型で引く（enemies.js の normalSkill などを作る） */
export function stage5Skills(girlId) {
  const s = GIRL5_TABLE[girlId].skills;
  const of = (kind) => s.filter((x) => x[3] === kind).map((x) => x[0]);
  return {
    normalSkill: of('atk')[0],
    bindSkills: of('bind'),
    skills: [...of('single'), ...of('pose'), ...of('big'), ...of('ask'), ...of('sig')],
    choiceSkill: of('ask')[0],
    alt: of('alt')[0], ult: of('ult')[0], center: of('center')[0]
  };
}

/** 生まれつきのエリートの能力（無ければ null） */
export function nativeTraitsOf(girlId) {
  return GIRL5_TABLE[girlId]?.native ?? null;
}

// ---- しくみの数値（balance の girls に足す）。数値は仮 ----
//   body：大きな胸・お尻（battle/combatBigBody.js）。kit：その子の看板のしくみ（battle/girls/stage5/）
export const STAGE5_GIRL_CFG = {
  queenSucc: { body: { bust: true }, kit: { orderTurns: 2, obeyDrain: 0.1, obeyFootWeak: 1, whipMp: 0.12, bigAt: 5 } },
  hushCat: { body: { bust: true }, kit: { hiddenMul: 1.5, kegareBack: 3, bigKegare: 6 } },
  dragonMiko: { body: { bust: true, bounce: 'front' }, kit: { nestR: 2, hoardDrain: 0.02, hoardMax: 30, nestBindMul: 1.5 } },
  lickOnee: { kit: { imagineMax: 20, imaginePerShot: 1, earMul: 2, weakEvery: 10 } },
  dropoutMage: { body: { bust: true }, kit: { sealTurns: 3, shrinkTurns: 3 } },
  crestGal: { body: { bust: true }, kit: { densityMul: [1.3, 1.6, 2], drainAdd: [0.1, 0.2, 0.35] } },
  fallingAngel: { body: { bust: true }, kit: { debtAt: 0.6, maxGifts: 3, collectMul: 2 } },
  scentBunny: { body: { bust: true }, kit: { trailTurns: 6, densityPerTurn: 8, askMul: 1.5 } },
  squatBunny: { body: { hip: true, bounce: 'back', block: true }, kit: { escapeAdd: 2, queueSec: 3 } },
  whiteSucc: { body: { bust: true }, kit: { cleanseWeak: 7, vesselMax: 30, resistPer: 0.01 } },
  bellGirl: { body: { bust: true }, kit: { bellMax: 3 } },
  crowdOnee: { body: { hip: true, block: true }, kit: { cloneMax: 4, packMul: 1.3 } },
  copyImp: { body: { bust: true }, kit: { lickMul: 1.5, gazeMul: 1.4, peekGaze: 2 } },   // lickMul：耳をなめているあいだの口の技・gazeMul：見とれているあいだの口の技・peekGaze：胸の技のあと見とれるターン
  prefect: { body: { bust: true }, kit: { detentionAt: 3, sealTurns: 3, suspendAt: 5, suspendTurns: 8 } },
  clawFiend: { body: { bust: true, bounce: 'front' }, kit: { throneR: 3, tributeHp: 0.02, clawRange: 6, soleMp: 0.03 } },
  collarImp: { kit: { tributePct: 0.02 } },
  rainOnee: { body: { bust: true }, kit: { umbrellaR: 1, wetTurns: 3, wetDensity: 12 } },
  pirate: { kit: { cargoMax: 3 } },
  seniorWitch: { body: { bust: true }, kit: { classR: 3, studentMul: 2 } },
  bully: { body: { bust: true }, kit: { nickDrain: 0.08, nickMax: 6 } },
  peachHorn: { body: { bust: true }, kit: { bedTurns: 8 } },
  violetHorn: { body: { bust: true }, kit: {} },
  pinkSaint: { body: { bust: true, hip: true, bounce: 'front' }, kit: { phase: [0.7, 0.35] } }
};
Object.assign(STAGE5_GIRL_CFG, SUMMON_GIRL_CFG, EAST_GIRL_CFG, ACADEMY_GIRL_CFG);   // 召喚の子（2026-12-12）・東洋の町の子（2026-12-15）
