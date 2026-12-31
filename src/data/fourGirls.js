// File: src/data/fourGirls.js
// もとは連れて歩ける仲間だった 4 人（ご奉仕メイドちゃん・おっぱいギャルちゃん・黒チャイナのおねえさん・恋人ねこちゃん）の、敵としての技の表（2026-12-31。docs/four-girls.md）。
//   利用者の決定で、連れて歩くしくみはやめて、性格と手口を引きついだ敵に作り直した。書き方は水の都の子（data/lagoonGirls.js）と同じで、stage5Girls.js がいっしょに読む。
//   見た目は data/companionDesigns.js（絵の ID はそのまま）。しくみは battle/girls/four/
//
//   4 人の決まり
//     ・誘いは、乗るたびに次の段へ進む（コース）。窓は出さない（当たれば乗った・よければ断った）
//     ・看板の攻めは、1 ターン前に床が光る。どれも 1 歩で外へ出られる（帰り道・写真の枠・足もと・鈴）
//     ・もう 1 つの持ち味は、見れば分かるものだけ（やきもち・そそのかす・ほぐす）
//   出るステージがちがうので、強さは子ごと（power：そのステージの子と同じ）。数値はすべて仮
//
// 表の書き方：[技の ID, 名前, 部位, 型, 台詞（使うとき）, 中身の一文]（stage5Girls.js の頭を見る）
import { STAGE3_POWER } from './stage3Girls.js';
import { STAGE4_POWER } from './stage4Girls.js';

export const FOUR_TABLE = {
  // ご奉仕メイドちゃん【夢見の屋敷】：ていねいで甘い。お世話をして、冒険をあきらめさせる。やきもち焼き
  maidAlly: {
    color: '#ff9fc8', sig: '帰りましょう', power: STAGE4_POWER,
    skills: [
      ['mdaWipe', 'お顔ふき', 'hand', 'atk', ['お顔、お拭きしますね♡', 'はい、じっとしてください', 'あら、ここにも汗が……♡', 'きれいになりました♡ ……もう一度']],
      ['mdaHold', 'お世話の腕の中', 'bust', 'bind', 'はい、じっとしていてくださいね♡ ……お世話の、最中です'],
      ['mdaBlind', 'だーれだ', 'hand', 'single', 'だーれだ♡ ……ふふ。わたし、です', '目の前が、やわらかい手でふさがれる。耳もとで、小さく笑う声がする……'],
      ['mdaBell', 'ご報告のベル', 'mouth', 'single', 'ちりん♡ ……みなさま、ご主人様は、こちらです', '小さなベルの音が、廊下の奥まで届いていく……'],
      ['mdaShow', 'エプロンの紐', 'bust', 'pose', '……エプロンの紐、ほどけてしまいました。結んでいただけますか？♡'],
      ['mdaBig', 'お世話の上書き', 'bust', 'big', 'むぅ……。ほかの子の匂い、ひとつも残しませんからね♡'],
      ['mdaAsk', 'ご奉仕のフルコース', 'hand', 'ask', ['お疲れでしょう？ ご奉仕、お受けになりませんか♡', 'ひと品だけ、です。……ふふ、みなさま、そうおっしゃいます']],
      ['mdaSig', '帰りましょう', 'hand', 'sig', ['もう、帰りましょう？ ……お手を、どうぞ', '冒険は、ここまで。……お送りいたします']],
      ['mdaAlt', '襟をなおす指', 'hand', 'alt', 'あら、襟が。……動かないでくださいね♡', '首すじを、細い指がゆっくりなぞっていく……'],
      ['mdaUlt', '冒険のおしまい', 'mouth', 'ult', '剣も、冒険も、もうおしまい♡ ……あとは、わたしに、ぜんぶお任せください'],
      ['mdaCenter', 'ご奉仕メイドちゃん・ずっと、おそばに', 'bust', 'center', '朝も、昼も、夜も。……ずっと、わたしのお世話の中です♡']
    ]
  },
  // おっぱいギャルちゃん【淫魔の繁華街】：ノリが軽い。悪いほうを選ぶように、そそのかす。感度の魔法が得意
  gyaruAlly: {
    color: '#ffc85a', sig: 'はい、チーズ', power: STAGE3_POWER,
    skills: [
      ['gyaTap', 'むにゅタッチ', 'bust', 'atk', ['あ、ごめ〜ん♡ 当たっちゃった', 'むにゅ〜♡', 'え〜？ わざとじゃないし〜♡', 'おにーさん、顔まっか〜♡']],
      ['gyaHold', '腕はさみのぎゅー', 'bust', 'bind', 'はい、ロック〜♡ ……おにーさんの腕、もう、わたしのね'],
      ['gyaMagic', '感度の魔法', 'hand', 'single', 'びびびっ♡ ……はい、感度あーっぷ', '指先から飛んだ桃色の光が、胸の奥で、ぱちぱちはじける……'],
      ['gyaHeart', 'ハート目の魔法', 'mouth', 'single', 'こっち見て〜？ ……はい、ハート目♡', '彼女の瞳から、目が離せない。まわりの音が、遠くなっていく……'],
      ['gyaWink', '前かがみのウインク', 'bust', 'pose', 'ん〜？ ……おにーさん、いま、どこ見てた？♡'],
      ['gyaBig', 'むぎゅ〜の刑', 'bust', 'big', '負けた人は、むぎゅ〜の刑で〜す♡ ……え、うれしそうじゃん'],
      ['gyaAsk', 'じゃんけんしよ', 'hand', 'ask', ['じゃんけんしよ♡ 勝ったら、通してあげる〜', 'ね、じゃんけん。……負けたら、罰ゲームだよ？♡']],
      ['gyaSig', 'はい、チーズ', 'bust', 'sig', ['はい、こっち見て〜♡ 撮るよ〜', '負け顔、いただき〜♡ ……はい、笑って']],
      ['gyaAlt', 'ガムぱちん', 'mouth', 'alt', 'ぷく〜…… ぱちんっ♡', 'ふくらんだガムが目の前ではじけて、甘い匂いが顔にかかる……'],
      ['gyaUlt', '全身びんかんタイム', 'hand', 'ult', '感度、まんた〜ん♡ ……いま触ったら、どうなっちゃうかな〜？'],
      ['gyaCenter', 'おっぱいギャルちゃん・魔法のさいごのページ', 'bust', 'center', 'あ、最後のページまで開いちゃった♡ ……これ、もう解けないやつ〜']
    ]
  },
  // 黒チャイナのおねえさん【東洋の町】：雑にからかう。余裕。ツボと気で、力を抜いていく
  chinaAlly: {
    color: '#b69cff', sig: '足もと、お留守',
    skills: [
      ['chnPoke', 'ツボをつん', 'hand', 'atk', ['つん。……あは、脇腹、弱〜い笑', 'はいはい、すきだらけ〜', 'とんっ。……いまの、見えた？', 'ほい、ここも〜']],
      ['chnHold', '関節のからめとり', 'hand', 'bind', 'はい、関節きまった〜。……痛くしないよ。気持ちいいだけ笑'],
      ['chnTsubo', '脱力のツボ', 'hand', 'single', 'ここ押すと、力、抜けるんだよね〜。……ほら笑', '背中の一点を、親指がゆっくり押しこむ。指先から、力がほどけていく……'],
      ['chnQi', '気の吸い出し', 'hand', 'single', 'はい、深呼吸〜。……吐いた気は、もらっとくね', '胸に当てられた手のひらへ、あたたかいものが、すうっと流れていく……'],
      ['chnKick', '蹴りの素振り', 'foot', 'pose', 'ほっ。……あ、いま、脚見てたでしょ笑'],
      ['chnBig', '全身ほぐし', 'hand', 'big', 'はい、力抜いて〜。……勇者くん、全身ガッチガチだよ？ ぜんぶ抜いたげる笑'],
      ['chnAsk', '肩、もんだげよっか', 'hand', 'ask', ['疲れてるでしょ。肩、もんだげよっか', 'ほら、座んなよ。……ちょっとだけ、ね？']],
      ['chnSig', '足もと、お留守', 'foot', 'sig', ['足もと、お留守だよ〜笑', 'はい、よそ見しない。……ころぶよ？']],
      ['chnAlt', 'お香のけむり', 'hand', 'alt', 'ふぅ……。いい匂いでしょ。ねむくなるやつ〜', '細いけむりが、ゆらゆらと、顔のまわりにまとわりつく……'],
      ['chnUlt', '点穴・お人形', 'hand', 'ult', '点穴、三つめ〜。……はい、もう動けない。お人形の、できあがり笑'],
      ['chnCenter', '黒チャイナのおねえさん・骨抜き', 'hand', 'center', '骨、ぜ〜んぶ抜いといた。……立てる？ 無理でしょ笑']
    ]
  },
  // 恋人ねこちゃん【東洋の町】：「ダーリン」。一途で重い。ほかの子にも仲間にも、やきもち（「泥棒猫」）
  loverAlly: {
    color: '#ff6f9e', sig: 'さみしい鈴',
    skills: [
      ['lvrRub', 'ほっぺ、ぴとっ', 'bust', 'atk', ['ぴとっ……♡', 'えへへ、くっついちゃった', 'ダーリン、こっち見て？', 'にゃ♡ ……つかまえた']],
      ['lvrHug', 'うしろからぎゅー', 'bust', 'bind', 'うしろから、ぎゅー……♡ もう、どこにも行っちゃだめ'],
      ['lvrKiss', 'つま先立ちのキス', 'mouth', 'single', 'ん……♡ えへへ、とどいた', 'つま先立ちの彼女が、そっと唇をかさねる。鈴が、ちりん、と鳴る……'],
      ['lvrShoo', '泥棒猫！', 'hand', 'single', 'しっしっ。……そこ、わたしの場所だよ？', 'となりにいた子の場所へ、彼女がするりと入りこむ……'],
      ['lvrHeart', '両手のハート', 'hand', 'pose', 'ダーリン、見て見て？ ……これ、ダーリンのぶん♡'],
      ['lvrBig', 'すき、すき、だいすき', 'mouth', 'big', 'すき。すき。だ〜いすき……♡ ねえ、ちゃんと、聞いてる？'],
      ['lvrAsk', '恋人になって？', 'mouth', 'ask', ['わたしの恋人に、なってくれる？ ……うん、って言って？', '手、つないで？ ……だめって言ったら、泣いちゃうかも']],
      ['lvrSig', 'さみしい鈴', 'bust', 'sig', ['……どうして、そんなに離れてるの？', 'ちりん。……ダーリン、こっち。こっちだよ？']],
      ['lvrAlt', 'わたしのキスマーク', 'mouth', 'alt', 'ちゅぅ……♡ これで、だれが見ても、わたしのダーリン', '首すじに、あたたかい跡がひとつ、残される……'],
      ['lvrUlt', '恋人宣言', 'mouth', 'ult', 'ここにいるみんなに、言うね？ ……この人、わたしの恋人です♡'],
      ['lvrCenter', '恋人ねこちゃん・ずっといっしょ', 'bust', 'center', '朝も、夜も、夢の中も。……ね、ずーっと、いっしょだよ♡']
    ]
  }
};

export const FOUR_IDS = Object.keys(FOUR_TABLE);

/** 敵の一覧（data/enemies.js）：[名前, おもな部位, 部位の並び, ステージ（3 淫魔の繁華街・4 夢見の屋敷・6 東洋の町）] */
export const FOUR_ENEMY = {
  maidAlly: ['ご奉仕メイドちゃん', 'hand', ['hand', 'bust', 'mouth'], 4],
  gyaruAlly: ['おっぱいギャルちゃん', 'bust', ['bust', 'hand', 'mouth'], 3],
  chinaAlly: ['黒チャイナのおねえさん', 'hand', ['hand', 'foot'], 6],
  loverAlly: ['恋人ねこちゃん', 'mouth', ['mouth', 'bust', 'hand'], 6]
};

// ふつうの型の数値（girlSkillKit.js の numsOf）から変えるところ。range：その子の間合い
export const FOUR_NUMS_OVERRIDE = {
  mdaBell: { range: 7 }, mdaSig: { range: 2 },
  gyaMagic: { mpRate: 0.06, range: 3, evade: 0.15 }, gyaHeart: { mpRate: 0.05, range: 3, evade: 0.2 }, gyaSig: { range: 4 },
  chnQi: { mpRate: 0.07, range: 2, evade: 0.1 }, chnSig: { range: 1 },
  lvrShoo: { range: 6 }, lvrSig: { range: 5 }
};

// 技 → その技で出すコマ（data/motions.js の SKILL_MOTIONS に足す）。4 人の絵は、技（cast）・しぐさ（gesture_lewd）が多いので、技の中身に合うコマを選ぶ。
//   書いていない技は、ほかの子と同じ（見せる技・誘いは charm）。絵に無い動きは、data/motions.js の MOTION_ALIAS が、いまある絵で補う
export const FOUR_SKILL_MOTIONS = {
  ...Object.fromEntries(Object.values(FOUR_TABLE).flatMap((d) => d.skills.filter(([, , , kind]) => ['big', 'sig', 'ult', 'center'].includes(kind)).map(([id]) => [id, 'skill_signature']))),
  mdaBell: 'gesture_lewd', mdaAsk: 'cast',        // 人差し指を唇に（ないしょの報告）・ハンカチを差し出す
  gyaMagic: 'cast', gyaHeart: 'cast', gyaUlt: 'cast',   // 指のハートと、こちらを指さす魔法
  chnTsubo: 'cast', chnQi: 'cast',                // 手のひらを前へ
  lvrShoo: 'cast', lvrHeart: 'cast'               // 両手で押し出す・両手のハート
};

/** 当てる技の、絵の動きと拍（data/strikeFx.js の型）。名前のとおりの動きにする */
export const FOUR_SKILL_FX = Object.fromEntries(Object.entries({
  mdaWipe: ['caress', 'double'], mdaBlind: ['press', 'linger'], mdaShow: ['sway', 'linger'], mdaBig: ['smother', 'sink'], mdaAsk: ['caress', 'heartbeat'], mdaAlt: ['caress', 'trickle'], mdaUlt: ['whisper', 'linger'], mdaCenter: ['smother', 'longCharge'],
  gyaTap: ['pop', 'double'], gyaMagic: ['charge', 'double'], gyaHeart: ['hypno', 'wave'], gyaWink: ['sway', 'double'], gyaBig: ['smother', 'build'], gyaAsk: ['pop', 'heartbeat'], gyaAlt: ['whisper', 'double'], gyaUlt: ['charge', 'build'], gyaCenter: ['smother', 'longCharge'],
  chnPoke: ['pop', 'double'], chnTsubo: ['press', 'sink'], chnQi: ['suck', 'linger'], chnKick: ['sway', 'double'], chnBig: ['press', 'wave'], chnAsk: ['caress', 'linger'], chnAlt: ['sway', 'wave'], chnUlt: ['press', 'heavy2'], chnCenter: ['press', 'longCharge'],
  lvrRub: ['press', 'double'], lvrKiss: ['kiss', 'linger'], lvrHeart: ['sway', 'heartbeat'], lvrBig: ['kiss', 'build'], lvrAsk: ['whisper', 'heartbeat'], lvrAlt: ['kiss', 'trickle'], lvrUlt: ['kiss', 'longCharge'], lvrCenter: ['smother', 'heartbeat']
}).map(([id, [motion, pulse]]) => [id, { motion, pulse }]));

/**
 * 看板の攻め（床の予告）。pattern 'kit'：光るマスは、その子のしくみの strikeTiles が決める（battle/girls/four/）。
 *   mpRate は我慢を減らす割合・hint は、どうすればよいか（頭の上の一言）
 */
const K = (hint, mpRate, more = {}) => ({ pattern: 'kit', delay: 1, mpRate, hint, awake: null, ...more });
export const FOUR_SIG_SETUP = {
  mdaSig: K('帰り道が光る――道の外へ 1 歩', 0.07),
  gyaSig: K('写真の枠――枠の外へ 1 歩', 0.08),
  chnSig: K('足払いが来る――うしろへ 1 歩', 0.07, { status: { id: 'tripped', turns: 1 } }),
  lvrSig: K('鈴が鳴る――ねこちゃんのほうへ 1 歩', 0.08)
};

/** しくみの数値（balance の girls）。kit は battle/girls/four/ が読む。育つと増えるところは、data/girlWebsFour.js のノード */
export const FOUR_GIRL_CFG = {
  // courseDensity：コース 1 品ごとの濃さ・courseStep：1 回で進む品の数・wayLen：連れもどされるマス・bell…：ベルの届く広さ・来る人数・寄る歩数・jealous…：やきもち
  maidAlly: { kit: { courseDensity: 16, courseStep: 1, wayLen: 3, bellR: 8, bellN: 2, bellSteps: 2, blindTurns: 2, blindSteps: 1, jealousR: 5, jealousTurns: 5, jealousMul: 1.3 } },
  // magicStep：1 回で進む感度の段・magicDensity：濃さ・urge…：そそのかす（ほかの子の誘いに乗ると、感度が上がる）・photo…：写真を見た子が元気になる広さとターン
  gyaruAlly: { body: { bust: true }, kit: { magicStep: 1, magicDensity: 12, weakTurns: 3, heartSteps: 2, urgeR: 6, urgeDensity: 8, photoR: 6, photoTurns: 3, askDensity: 14 } },
  // qi…：吸った気を渡す広さ・人数・治る割合・元気なターン・tsuboTurns：力が抜けるターン・sweepSteps：足払いのあと寄ってくる歩数・looseMul：ほぐれているあいだの、彼女の吸う量
  chinaAlly: { kit: { tsuboTurns: 2, qiR: 6, qiN: 1, qiHeal: 0.12, qiTurns: 3, sweepSteps: 1, looseMul: 1.2, courseDensity: 14, courseStep: 1 } },
  // stage…：恋人の段・jealousMax：ためるやきもち・escapePer：やきもち 1 つぶん、抜け出しにくくなる割合・bellPull：鈴で引き寄せるマス・shooKegare：追い払われた仲間の穢れ
  loverAlly: { kit: { stageDensity: 14, stageStep: 1, stageWeak: 2, jealousR: 6, jealousMax: 3, escapePer: 0.15, bellPull: 3, bellLen: 5, shooKegare: 2 } }
};
