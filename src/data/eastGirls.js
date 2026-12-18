// File: src/data/eastGirls.js
// 東洋の町（エクストラステージ）の子 6 人（2026-12-15。docs/new-girls-2/design.md 3 版）の、技の表。
//   書き方は最後のステージ（data/stage5Girls.js）と同じ。stage5Girls.js が、この表もいっしょに読んで、技の定義・数値・演出・台詞・ウェブを作る。
//   クリア後のステージなので、その子だけのしくみ（看板）を強めにした。HP・レベル・吸う量・拘束・我慢を削る量は、ふつうの子と同じ（design.md 2 章）。
//   しくみは battle/girls/east/index.js と battle/combatEast.js。HUD の演出は ui/sealTagFx.js・ringStrokeFx.js・syringeFx.js・tipScratchFx.js。数値はすべて仮
//
// 表の書き方：[技の ID, 名前, 部位, 型, 台詞（使うとき）, 中身の一文]（stage5Girls.js の頭を見る）

export const EAST_TABLE = {
  // 1 おあずけ札の仙女：濃さの管の先に「禁」の札。限界にはなるが、果てられない（濃さだけ溜まる）。はがれた瞬間、まとめて
  sealNymph: {
    color: '#ff8fd8', sig: 'おあずけの舞',
    skills: [
      ['snHip', 'お尻でぽん', 'hip', 'atk', ['まだ、だーめ♡', 'えいっ♡', 'ぽふっ♡', 'お尻で、おあずけ♡']],
      ['snWrap', '羽衣の巻きつき', 'hip', 'bind', '羽衣で、ぐるぐる……♡ ほら、もう動けない。……でも、まだ出しちゃだめ'],
      ['snSeal', 'おあずけの札', 'hip', 'single', 'はい、ぺたっ♡ ……これで、出せないね', '「禁」の札が、経験値の濃さの管の先に、ぺたりと貼りつく……'],
      ['snBell', '鈴の札', 'hip', 'single', '背中に、鈴の札♡ ……歩くたびに、ちりん、ちりん', '背中に、小さな鈴のついた札を貼られた……'],
      ['snPeel', '札はがし', 'hip', 'single', 'そろそろ、いいかな？ ……はがしてあげる♡', '札の端を、指先でつまんで……びりっ'],
      ['snTurn', '振り返り', 'hip', 'pose', 'ねえ、見て？ ……振り返ってあげたんだから♡'],
      ['snBig', '仙女の腰かけ', 'hip', 'big', 'ちょっと、座らせてね♡ ……お尻の下で、おあずけ'],
      ['snAsk', 'もう少しだけ、おあずけ♡', 'hip', 'ask', 'ね、もう少しだけ、おあずけ♡ ……そのほうが、濃くなるよ？'],
      ['snSig', 'おあずけの舞', 'hip', 'sig'],
      ['snAlt', '羽衣のくすぐり', 'hip', 'alt', 'ふわふわ～♡', '透ける羽衣の端が、首すじをくすぐっていく……'],
      ['snUlt', '仙境のおあずけ', 'hip', 'ult', 'みんな、見ててね♡ ……この人、ずーっとおあずけ'],
      ['snCenter', '仙女の札・千年のおあずけ', 'hip', 'center', 'もう、札がなくても出せないね♡ ……わたしがいいって言うまで']
    ]
  },
  // 2 幻の九尾（名前は仮）：分身が得意。分身を一度に 2 体（最大 4）。叩かれると、分身と入れ替わる
  yuFox: {
    color: '#8fc8ff', sig: '幻の行列',
    skills: [
      ['yfPaw', 'ふわふわの袖', 'bust', 'atk', ['ふふ、こっち♡', 'どれが本物でしょう？', 'こっちも、わたし♡', 'ふわっ♡']],
      ['yfTail', 'しっぽ巻き', 'hip', 'bind', '透けたしっぽで、くるくる……♡ ほら、もう、どこにも行けない'],
      ['yfClone', '分身の術', 'bust', 'single', 'ひとつ、ふたつ……♡ ほら、わたしが増えた', '指で印を結ぶと、ぽわん、と同じ姿が現れた……'],
      ['yfBury', '胸うずめ', 'bust', 'single', 'おいで♡ ……胸の中で、迷子になって', '大きな胸に顔を沈められて、前が見えない……'],
      ['yfLook', '見返り', 'hip', 'pose', 'ねえ、どっちを見てるの？ ……ぜんぶ、わたしよ♡'],
      ['yfBig', '九尾の抱擁', 'bust', 'big', 'みんなで、ぎゅーっ♡ ……本物も分身も、ぜんぶで抱いてあげる'],
      ['yfAsk', 'どれが本物か、当ててみて？', 'bust', 'ask', 'どれが本物か、当ててみて？ ……目を閉じて、待っててもいいのよ♡'],
      ['yfSig', '幻の行列', 'bust', 'sig'],
      ['yfAlt', '九本のしっぽ', 'hip', 'alt', 'しっぽ、ふりふり♡', '透けた青いしっぽが、九本まとめて頬をなでる……'],
      ['yfUlt', '百鬼の幻', 'bust', 'ult', 'みんな、わたし♡ ……さあ、どこを向いても、わたし'],
      ['yfCenter', '幻の九尾・終わらない化かし', 'bust', 'center', 'もう、本物なんてどうでもいいよね？ ……ずっと、化かされてて♡']
    ]
  },
  // 3 堕ちた聖騎士：指わっか。見えているあいだ、離れた所から、指の輪で濃さの管をしごく
  fallenPaladin: {
    color: '#ffd36b', sig: '聖印の輪',
    skills: [
      ['fpTap', '指先のつん', 'hand', 'atk', ['はい、ちっちゃ～い♡', '騎士の情けよ', 'つんっ♡', 'ほら、騎士の指先']],
      ['fpCape', 'ケープの抱擁', 'hand', 'bind', 'ケープの中に、しまってあげる♡ ……騎士の抱擁よ'],
      ['fpTongue', '舌の誓い', 'mouth', 'single', 'れーっ……♡ 誓いの、ひと舐め', '突き出した舌が、唇をなぞって誓いを立てる……'],
      ['fpSquat', '聖騎士のしゃがみ', 'mouth', 'pose', 'ほら、しゃがんで待っててあげる。……どうする？'],
      ['fpBig', 'わっかの刑', 'hand', 'big', '判決、わっかの刑♡ ……しごいて、舐めて、ぜんぶ没収'],
      ['fpAsk', 'お口に、どうぞ♡', 'mouth', 'ask', 'お口に、どうぞ♡ ……騎士が、ぜんぶ受けとめてあげる'],
      ['fpSig', '聖印の輪', 'hand', 'sig'],
      ['fpAlt', '指わっかの祈り', 'hand', 'alt', 'ちっちゃいの、お祈りしてあげる♡', '指で作った輪が、ゆっくり上下して……'],
      ['fpUlt', '堕ちた叙任式', 'mouth', 'ult', '皆の前で、叙任式♡ ……この人は、今日からわっかの騎士'],
      ['fpCenter', '堕ちた聖騎士・永遠の誓い', 'mouth', 'center', '誓って？ ……一生、わたしのわっかの中で']
    ]
  },
  // 4 注射の小悪魔ナース：勇者のウェブに注射（ノードが濃さに溶けこむ）・堕ち度のハートに注射（堕落の効き目）
  nurseImp: {
    color: '#e060d0', sig: '深夜の回診',
    skills: [
      ['niPalp', '触診', 'hand', 'atk', ['はーい、診ますね～♡', 'ここ、痛い？', 'ふむふむ……♡', 'はい、そこ触りまーす']],
      ['niSteth', '聴診', 'bust', 'bind', 'もしもーし♡ ……心臓、どきどきしてる。胸で、聴いてあげる'],
      ['niShot', 'ちくっ♡', 'hand', 'single', 'はーい、ちくっとしますよ～♡', '勇者のウェブに、針がちくっと刺さる……'],
      ['niFall', '堕ちるおくすり', 'hand', 'single', 'こっちのハートにも、おくすり♡', '堕ち度のハートに、紫の薬が流しこまれる……'],
      ['niChart', 'カルテを見せる', 'bust', 'pose', 'ほら、きみのカルテ♡ ……ここが、いちばん弱いんだって'],
      ['niBig', 'おねむの注射', 'hand', 'big', 'おやすみの時間ですよ～♡ ……おねむの注射、打っちゃうね'],
      ['niAsk', 'もう一本、打っとこっか？', 'hand', 'ask', 'もう一本、打っとこっか？ ……ほら、腕、出して♡'],
      ['niSig', '深夜の回診', 'hand', 'sig'],
      ['niAlt', 'エナメルの手袋', 'hand', 'alt', 'きゅっ、きゅっ♡', 'エナメルの手袋で、指を一本ずつなぞられる……'],
      ['niUlt', '集団検診', 'bust', 'ult', 'みんなー、検診の時間でーす♡ ……この人から、診てあげて'],
      ['niCenter', '小悪魔ナース・終わらない入院', 'hand', 'center', 'もう、退院できないね♡ ……ずーっと、わたしの患者さん']
    ]
  },
  // 5 お世話係のチャイナメイド：小さくするのが得意（10 ターン）。小さいと抱っこ・足裏ふみふみ
  pandaMaid: {
    color: '#9fd0ff', sig: 'ふみふみ行進',
    skills: [
      ['pmSole', '足の裏のご挨拶', 'foot', 'atk', ['よちよち♡', 'はーい、ご挨拶でちゅ', 'ふみっ♡', 'あんよで、ぺちっ♡']],
      ['pmLap', 'パンストの脚まくら', 'foot', 'bind', 'お膝で、ねんねしましょうね♡ ……パンストの脚まくらでちゅよ'],
      ['pmHold', '抱っこ', 'foot', 'bind', 'はーい、抱っこ♡ ……あんよは、もうしなくていいでちゅよ'],
      ['pmShrink', 'ちっちゃくしまちゅ', 'foot', 'single', 'ちっちゃくなーれ♡ ……ほら、赤ちゃんでちゅね', '手のひらの白い光の輪が、体をきゅうっと縮めていく……'],
      ['pmShow', '足裏見せ', 'foot', 'pose', 'ほら、あんよの裏♡ ……これで、ふみふみしてあげまちゅ'],
      ['pmBig', 'ふみふみのお世話', 'foot', 'big', 'ふみふみの時間でちゅよ～♡ ……足の裏で、ぜーんぶお世話してあげまちゅ'],
      ['pmAsk', '哺乳瓶', 'foot', 'ask', 'ミルクの時間でちゅよ～♡ ……ほら、あーん'],
      ['pmSig', 'ふみふみ行進', 'foot', 'sig'],
      ['pmAlt', '足の指つまみ', 'foot', 'alt', 'きゅっ♡', 'パンストの足の指が丸まって、指先をつまむ……'],
      ['pmUlt', 'お世話係の総出', 'foot', 'ult', 'みなさーん、赤ちゃんのお世話でちゅよ♡ ……順番に、ふみふみしてあげて'],
      ['pmCenter', 'お世話係・ずっと赤ちゃん', 'foot', 'center', 'もう、大きくならなくていいでちゅよ♡ ……ずーっと、ここで']
    ]
  },
  // 6 金ビキニのギャル：先っぽカリカリ（濃さの管の先を、ネイルで。ゲージが大きく上がる）・たまたまもみもみ
  goldBikini: {
    color: '#ffc23a', sig: 'ギャルのたまり場',
    skills: [
      ['gbNail', 'ネイルのつんつん', 'hand', 'atk', ['ざこ♡', 'つんつん♡', 'カリッ♡', 'ほら、ネイル♡']],
      ['gbLock', '谷間ロック', 'bust', 'bind', 'はい、谷間ロック♡ ……ぬけらんないっしょ'],
      ['gbScratch', '先っぽカリカリ', 'hand', 'single', '先っぽ、カリカリ、カリカリ……♡', '長いネイルの指先で、濃さの管の先っぽを、カリカリ、カリカリ……'],
      ['gbSnap', 'ひもの、ぱちん', 'bust', 'single', 'ひも、ぱちんっ♡', 'ビキニのひもを、目の前でぱちんと弾かれる……'],
      ['gbLean', '前かがみ', 'bust', 'pose', 'ねえ、どこ見てんの？ ……ざこ♡'],
      ['gbBig', 'ギャルの谷間', 'bust', 'big', 'ギャルの谷間で、ぜんぶ出しちゃえ♡'],
      ['gbAsk', '先っぽ、もっとカリカリしてほしい？', 'hand', 'ask', '先っぽ、もっとカリカリしてほしい？ ……言えたら、してあげる♡'],
      ['gbSig', 'ギャルのたまり場', 'bust', 'sig'],
      ['gbAlt', 'ネイルのなぞり', 'hand', 'alt', 'つーっ♡', '長いネイルが、胸から下へ、ゆっくりなぞっていく……'],
      ['gbUlt', 'ギャルの公開処刑', 'bust', 'ult', 'みんな見て～♡ ……こいつ、先っぽだけでこんなんなるの'],
      ['gbCenter', '金ビキニのギャル・一生ざこ', 'bust', 'center', '一生、ざこでいなよ♡ ……先っぽ、ずっとカリカリしてあげるから']
    ]
  }
};

export const EAST_IDS = Object.keys(EAST_TABLE);
export const isEastGirl = (id) => Boolean(EAST_TABLE[id]);

// 名前と、チャームポイント（enemies.js。ステージ 6 ＝東洋の町）
export const EAST_ENEMY = {
  sealNymph: ['おあずけ札の仙女', 'hip', ['hip']],
  yuFox: ['幻の九尾', 'bust', ['bust', 'hip']],
  fallenPaladin: ['堕ちた聖騎士', 'mouth', ['mouth', 'hand']],
  nurseImp: ['注射の小悪魔ナース', 'bust', ['bust', 'hand']],
  pandaMaid: ['お世話係のチャイナメイド', 'foot', ['foot']],
  goldBikini: ['金ビキニのギャル', 'bust', ['bust', 'hand']]
};

// 表の型のままでは合わない技の数値（stage5Girls.js の NUMS_OVERRIDE に足す）。看板の技は、予告 1 ターン（windup）
export const EAST_NUMS_OVERRIDE = {
  snSeal: { mpRate: 0.02, range: 3, evade: 0.1, windup: true },    // おあずけの札（3 マス・予告）
  snBell: { mpRate: 0.02, range: 3, evade: 0.15 },                 // 鈴の札
  snPeel: { mpRate: 0.02, range: 3, evade: 0, windup: true },      // 札はがし（予告）
  yfClone: { mpRate: 0.01, range: 4, evade: 0, windup: true },     // 分身の術（印を結ぶ予告）
  niShot: { mpRate: 0.02, range: 2, evade: 0.1, windup: true },    // ちくっ♡（注射器が光る予告）
  niFall: { mpRate: 0.02, range: 2, evade: 0.1, windup: true },    // 堕ちるおくすり
  pmShrink: { mpRate: 0.02, range: 3, evade: 0.1, windup: true },  // ちっちゃくしまちゅ（白い光の輪の予告）
  gbScratch: { mpRate: 0.03, range: 1, evade: 0, windup: true },   // 先っぽカリカリ（ネイルを見せる予告。離れればよけられる）
  gbSnap: { mpRate: 0.06, range: 2, evade: 0.15 }
};

// 技 → その技で出すコマ（data/stages/stage5.js の SKILL_MOTIONS に足す。絵が無いコマは、元の動きで出る）
export const EAST_SKILL_MOTIONS = {
  snSeal: 'skill_cast', snBell: 'skill_cast', snPeel: 'skill_cast', snTurn: 'skill_hip', snBig: 'skill_hip', snSig: 'skill_hip',
  yfClone: 'skill_clone', yfSig: 'skill_clone',
  fpTongue: 'skill_kiss', fpAsk: 'skill_kiss',
  niShot: 'skill_cast', niFall: 'skill_cast', niBig: 'skill_cast',
  pmShrink: 'skill_cast', pmShow: 'skill_stomp', pmBig: 'skill_stomp', pmSig: 'skill_stomp'
};

// ---- しくみの数値（balance の girls に足す）。数値は仮。強めにしてあるのは、ここ（看板）だけ ----
//   sealNymph：sealTurns 札のターン・sealMul 札のあいだ濃くなる量・heldSec 拘束の中で、底についたまま何秒で札をはがすか・heldDensity その毎秒の濃さ・
//     bellTurns 鈴の札・bellR 鈴で寄ってくるマス・askTurns／askDensity 誘いを受けたとき
//   yuFox：cloneMax 分身の上限・clonePer 一度に出す数・hpMul 分身の HP・swapEvery 入れ替わりの間隔（ターン）・hugPer 抱擁のとなりの分身 1 体ごと・tailPer しっぽ巻きの同じ・askClones
//   fallenPaladin：ringR 届くマス・ringEvery 何ターンに 1 回・ringDensity 1 回の濃さ・ringMax 重なり・ringStackAdd 重なり 1 つごとの増え方
//   nurseImp：doseMax おくすりの上限・fallTurns／fallMul 堕ち度のハートの注射（fallInject：注射で上がる堕ち度の段・fallSwellMax／fallSwellMul：堕ち度がいっぱいのときの、ハートの肥大。2026-12-18）・chartMul カルテの部位・askDose
//   pandaMaid：shrinkTurns 小さくする長さ・smallMul 小さいあいだの技・escapeMul 小さいあいだの抜け出す手間・askTurns／askMp／askDensity 哺乳瓶
//   goldBikini：scratchDensity カリカリ 1 回の濃さ・scratchN 回数・kneadSyn もみもみの重ね 1 つごと・askScratch 誘いのカリカリ（回）
export const EAST_GIRL_CFG = {
  sealNymph: { body: { hip: true, bounce: 'back' }, kit: { sealTurns: 8, sealMul: 1.4, heldSec: 8, heldDensity: 3, bellTurns: 6, bellR: 7, askTurns: 3, askDensity: 30 } },
  yuFox: { body: { bust: true, hip: true }, kit: { cloneMax: 4, clonePer: 2, hpMul: 0.3, swapEvery: 4, hugPer: 0.3, tailPer: 0.2, askClones: 2 } },
  fallenPaladin: { body: { bust: true }, kit: { ringR: 5, ringEvery: 2, ringDensity: 9, ringMax: 4, ringStackAdd: 0.5 } },
  nurseImp: { body: { bust: true }, kit: { doseMax: 3, fallTurns: 6, fallMul: 1.5, fallInject: 1, fallSwellMax: 3, fallSwellMul: 0.2, chartMul: 1.25, askDose: 2 } },
  pandaMaid: { kit: { shrinkTurns: 10, smallMul: 1.3, escapeMul: 1.5, askTurns: 4, askMp: 0.15, askDensity: 40 } },
  goldBikini: { body: { bust: true }, kit: { scratchDensity: 14, scratchN: 3, kneadSyn: 0.3, askScratch: 2 } }
};

// 絵が無い子に、似た子の絵を貸す（data/girlLooks.js）。2026-12-15：6 人とも絵が届いた（髪型は依頼文の id）ので空
export const EAST_ART = {};
