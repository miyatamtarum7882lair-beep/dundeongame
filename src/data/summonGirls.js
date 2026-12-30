// File: src/data/summonGirls.js
// 召喚の子 7 人（2026-12-12。docs/summon-girls/design.md）の、技の表。
//   書き方は最後のステージ（data/stage5Girls.js）と同じ。stage5Girls.js が、この表もいっしょに読んで、技の定義・数値・演出・台詞・ウェブを作る。
//   ふだんは出ない（召喚でだけ。battle/combatSummon.js）。ボス級（レベル・HP はボスと同じ・生まれつきのエリートの能力 3 つ）。
//   しくみは battle/girls/summon/。数値はすべて仮
//
// 表の書き方：[技の ID, 名前, 部位, 型, 台詞（使うとき）, 中身の一文]（stage5Girls.js の頭を見る）
//   tail：しっぽのある子（耐性をしっぽでちゅうちゅう吸う。ui/statSqueezeFx.js の「しっぽ」の型。値はしっぽの先の形）

export const SUMMON_TABLE = {
  // 1 舌の大悪魔：舌の届く間合い（3 マス）。舐めとったぶん、主人公のレベルが目の前で移る
  tongueFiend: {
    color: '#e0307a', sig: '舐めとりの雨', native: ['gaze', 'leech', 'regen'], summon: true, tail: 'heart',
    skills: [
      ['tfLick', '舌先のひと舐め', 'mouth', 'atk', ['ほら、レベル、垂れてるよ♡', 'れろぉ……♡', 'れろっ♡', 'ひと舐め、もらい♡']],
      ['tfCoil', '舌巻きのキス', 'mouth', 'bind', 'ん～……舌、巻きつけちゃお。ほら、レベル、こっちに流れてくる♡'],
      ['tfReach', '届く舌', 'mouth', 'single', 'そこ、届くよ？ ……れろっ♡', '長い舌が、3 マス先から伸びてきて、首すじを舐め上げる……'],
      ['tfDoppyun', 'まとめてどっぴゅん♡', 'mouth', 'single', 'ぜーんぶ束ねて……れろっ♡ まとめて、どっぴゅん♡', '長い舌が、耐性をぜんぶ束ねて巻きつき、根もとから舐め上げる……'],
      ['tfSlurp', '垂れたの、ちょうだい', 'mouth', 'single', 'こぼれてるよ？ もったいな～い♡', '舌先で、こぼれた経験値をすくい取られる……'],
      ['tfPose', '舌見せ', 'mouth', 'pose', 'ほら、この舌。……これで、ぜんぶ舐めとってあげる♡'],
      ['tfBig', '大悪魔の深いキス', 'mouth', 'big', '口、あけて♡ ……奥まで、ぜんぶ吸ってあげる'],
      ['tfAsk', '漏らせ♡', 'mouth', 'ask', '漏らせ♡ ……ほら、我慢なんかやめて、ぜんぶ漏らしちゃえ'],
      ['tfSig', '舐めとりの雨', 'mouth', 'sig'],
      ['tfAlt', '舌の首輪', 'bust', 'alt', '胸と舌で、はさんであげる♡', '大きな胸に顔を挟まれたまま、舌が首に巻きつく……'],
      ['tfUlt', '大悪魔の舐め尽くし', 'mouth', 'ult', 'みんな、見てて♡ ……この子のレベル、ぜーんぶ舐めとるから'],
      ['tfCenter', '大悪魔の舌・底なしの口づけ', 'mouth', 'center', 'もう、なんにも残ってないね♡ ……でも、まだ舐めるよ？']
    ]
  },
  // 2 角の背教シスター：懺悔。受け入れた・果てた数が「罪」になり、罪が多いほど技が重い
  hornNun: {
    color: '#b01838', sig: '祈りの奪取', native: ['guardian', 'regen', 'gaze'], summon: true, tail: 'devil',
    skills: [
      ['hnPalm', '祝福の抱擁', 'bust', 'atk', ['主の御前ですよ♡', 'さあ、胸に', '祝福を♡', '迷える方に、抱擁を']],
      ['hnConfess', '告解室', 'bust', 'bind', '胸に顔を埋めて……さあ、告白なさい。「負けたい」と♡'],
      ['hnRosary', '数珠の祈り', 'hand', 'single', 'ひとつ、ふたつ……祈りを数えましょう', '数珠をからめた指が、手の甲を撫でる……'],
      ['hnHymn', '堕落の聖歌', 'mouth', 'single', 'ラ……♡ 聞こえますか？ あなたを堕とす歌', '甘い聖歌が、耳の奥から力を抜いていく……'],
      ['hnDoppyun', 'まとめてどっぴゅん♡', 'bust', 'single', '抗う力は、すべて主に捧げましょう。……まとめて、どっぴゅん♡', 'ヴェールの胸に、耐性をぜんぶ束ねて挟みこまれる……'],
      ['hnPose', 'ヴェールの奥', 'bust', 'pose', 'ヴェールの奥、のぞきたいのでしょう？ ……罪深い方♡'],
      ['hnBig', '懺悔の谷間', 'bust', 'big', 'すべて告白なさい。……谷間の中で、ぜんぶ赦してさしあげます'],
      ['hnAsk', '赦し', 'bust', 'ask', '赦しましょう。……さあ、主の胸に、身をゆだねなさい♡'],
      ['hnSig', '祈りの奪取', 'bust', 'sig'],
      ['hnAlt', '尾の十字', 'bust', 'alt', '悪魔の尾で、十字を切ってさしあげます', '細い尾が、胸の上で十字を描いて、力を吸っていく……'],
      ['hnUlt', '背教のミサ', 'bust', 'ult', '皆さま、ご覧なさい。……この方の、堕ちる瞬間を'],
      ['hnCenter', '背教の聖母・永遠の告解', 'bust', 'center', 'もう、告白することもありませんね♡ ……あなたは、ずっとここで']
    ]
  },
  // 3 黄金の女帝：買い取り（お金 → 装備 → レベル）。金の鎖で引き寄せる
  goldEmpress: {
    color: '#d0a020', sig: '黄金の雨', native: ['guardian', 'packLeader', 'regen'], summon: true,
    skills: [
      ['geFur', '毛皮のひと撫で', 'bust', 'atk', ['値踏みしてあげる♡', 'ふぅん', '手ざわりは、悪くないわね', '安いわね♡']],
      ['geBuy', '買い取り', 'bust', 'bind', '胸に抱いてあげる。……そのかわり、払ってもらうわ♡'],
      ['geChain', '金の鎖', 'hand', 'single', 'こっちにいらっしゃい。……鎖が、似合うわよ', '金の鎖が首に巻きつき、彼女のほうへ引き寄せられる……'],
      ['geHeel', '網タイツの脚', 'foot', 'single', '脚も、高いのよ？ ……特別に、触れさせてあげる', '網タイツの脚が、すねをなぞり上げる……'],
      ['geDoppyun', 'まとめてどっぴゅん♡', 'bust', 'single', 'まとめて買い取ってあげる。……耐性、ぜんぶね♡', '毛皮の胸の谷間に、耐性の束を、ぜんぶしまいこまれる……'],
      ['gePose', '値札', 'bust', 'pose', '値段をつけてあげる♡ ……安いわね'],
      ['geBig', '女帝の胸の金庫', 'bust', 'big', 'ぜんぶ、ここにしまってあげる。……あなたの価値ごと'],
      ['geAsk', 'あなたを買うわ', 'bust', 'ask', 'あなたを買うわ。……いくらでも払ってあげる。だから、わたしのものになりなさい♡'],
      ['geSig', '黄金の雨', 'bust', 'sig'],
      ['geAlt', '金の首輪', 'foot', 'alt', '持ち物には、印をつけないと', '足先で、金の首輪をかちりと留められる……'],
      ['geUlt', '黄金の競売', 'bust', 'ult', 'さあ、皆さま。この子に、値段をつけてちょうだい'],
      ['geCenter', '黄金の女帝・永久の所有', 'bust', 'center', 'もう、あなたに値段はつかないわ。……だって、わたしのものだもの♡']
    ]
  },
  // 4 目かくしの玉座：階に玉座を作り、運んで、上から押しつぶす。レベルの数字が入れ替わる
  throneHips: {
    color: '#3060d0', sig: '目かくしの手さぐり', native: ['guardian', 'regen', 'packLeader'], summon: true,
    skills: [
      ['thBump', 'お尻のひと押し', 'hip', 'atk', ['……どいて', '……じゃま', '……むにっ', '……座る場所、確認']],
      ['thCrush', '押しつぶし', 'hip', 'bind', '……座るわ。早く、出して。……レベル'],
      ['thCarry', '玉座へ', 'hip', 'single', '……運ぶ。じっとして', '抱え上げられて、玉座まで運ばれていく……'],
      ['thSway', '揺れる腰', 'hip', 'single', '……見なくていい。感じて', '大きなお尻が、目の前でゆっくり揺れる……'],
      ['thDoppyun', 'まとめてどっぴゅん♡', 'hip', 'single', '……まとめて。……どっぴゅん', '大きなお尻の下に、耐性の束ごと敷かれて、押しつぶされる……'],
      ['thPose', 'エナメルの光', 'hip', 'pose', '……見てる。目かくしでも、わかる'],
      ['thBig', '玉座の重み', 'hip', 'big', '……全体重。……逃げられない'],
      ['thAsk', '座って', 'hip', 'ask', '……座って。玉座に。……下に、だけど'],
      ['thSig', '目かくしの手さぐり', 'hand', 'sig'],
      ['thAlt', '太ももの枷', 'hip', 'alt', '……挟む', '太ももで、顔を左右から挟みこまれる……'],
      ['thUlt', '玉座の戴冠', 'hip', 'ult', '……みんな、見て。わたしの椅子'],
      ['thCenter', '目かくしの玉座・永遠の椅子', 'hip', 'center', '……もう、ずっと椅子。……いい子']
    ]
  },
  // 5 薔薇園の花嫁：誓い。そばにいるだけでメロメロが重なり、10 で溢れるとハートの檻
  roseBride: {
    color: '#ff6fa8', sig: '薔薇のブーケ', native: ['swift', 'gaze', 'regen'], summon: true, tail: 'cat',
    skills: [
      ['rbHug', 'ぎゅーっ', 'bust', 'atk', ['だーいすき♡', 'えへへ', 'ぎゅーっ♡', '旦那さま♡']],
      ['rbVow', '誓いのキス', 'mouth', 'bind', '誓いのキス、しましょ？ ……んっ♡ もう一回♡'],
      ['rbPetal', '薔薇の花びら', 'bust', 'single', '花びら、あげる♡', '甘い薔薇の香りの花びらが、胸元に降りそそぐ……'],
      ['rbTail', '猫の尾のおねだり', 'bust', 'single', 'しっぽ、からめちゃう♡', '猫の尾が腕に巻きついて、甘えるように締めつける……'],
      ['rbDoppyun', 'まとめてどっぴゅん♡', 'bust', 'single', 'ぜーんぶ、わたしにちょうだい♡ まとめて、どっぴゅん♡', 'ドレスの胸に抱きしめられて、耐性の束ごと、ぎゅーっと搾られる……'],
      ['rbPose', '花嫁の微笑み', 'bust', 'pose', 'ねえ、似合う？ ……あなたのための、ドレスなの'],
      ['rbBig', '花嫁の抱擁', 'bust', 'big', 'ずっと、ずーっと、離さないから♡'],
      ['rbAsk', 'ずっと一緒', 'bust', 'ask', 'ずっと一緒にいてくれますよね？ ……ね♡'],
      ['rbSig', '薔薇のブーケ', 'bust', 'sig'],
      ['rbAlt', '指輪の交換', 'hand', 'alt', '手、出して。……指輪、はめてあげる', '指をからめられて、薔薇の指輪をはめられる……'],
      ['rbUlt', '薔薇園の結婚式', 'bust', 'ult', 'みんな、祝って♡ ……今日から、この人はわたしの'],
      ['rbCenter', '薔薇園の花嫁・永遠の誓い', 'bust', 'center', '病める時も、健やかな時も。……ずっと、わたしの中で♡']
    ]
  },
  // 6 月夜の狼：思い出撮り。負けた・受け入れた・果てた場面を撮る。写しの数だけ、階の子が強くなる
  moonWolf: {
    color: '#a0b0e0', sig: '見せびらかし', native: ['swift', 'packLeader', 'gaze'], summon: true, tail: 'wolf',
    skills: [
      ['mwPaw', '肉球タッチ', 'hand', 'atk', ['いい顔♡', 'ぱしゃっ', 'ぷにっ♡', 'こっち向いて？']],
      ['mwPhoto', 'いっしょに撮ろ', 'bust', 'bind', '肩、寄せて？ ……いっしょに撮ろ♡ はい、ぱしゃっ'],
      ['mwFlash', 'フラッシュ', 'bust', 'single', 'こっち向いて♡', 'フラッシュが光って、負けた顔を撮られた……'],
      ['mwFur', 'ふさふさの尾', 'hand', 'single', 'ほら、もふもふ♡', 'ふさふさの尾で包まれて、力が抜けていく……'],
      ['mwDoppyun', 'まとめてどっぴゅん♡', 'bust', 'single', 'ぱしゃっ♡ ……まとめてどっぴゅんする顔、撮ってあげる', 'レースの胸に、耐性の束を挟まれて……フラッシュのたびに、ぴゅっぴゅと出ていく……'],
      ['mwPose', '撮った写し', 'bust', 'pose', 'ほら、見て。……これ、さっきのきみ♡'],
      ['mwBig', '夜の撮影会', 'bust', 'big', '今夜は、ずっと撮影会♡ ……いっぱい、残そうね'],
      ['mwAsk', 'もう 1 枚', 'bust', 'ask', 'ねえ、もう 1 枚。……いいでしょ？'],
      ['mwSig', '見せびらかし', 'bust', 'sig'],
      ['mwAlt', '首輪のリード', 'hand', 'alt', 'お散歩の写真も、撮らなきゃ', '首輪のリードを手に、指先でほっぺをつつかれる……'],
      ['mwUlt', '月夜の写真集', 'bust', 'ult', 'みんなに配るね♡ ……タイトルは「負けたきみ」'],
      ['mwCenter', '月夜の狼・永遠のアルバム', 'bust', 'center', 'ぜんぶ、保存した。……もう、逃げられないね♡']
    ]
  },
  // 7 尾の口のサキュバス：4 マス先から尾で呑みこむ。呑まれているあいだ、秒ごとに吸われる
  tailMaw: {
    color: '#a070e0', sig: '尾の影', native: ['swift', 'leech', 'gaze'], summon: true, tail: 'maw',
    skills: [
      ['tmwLick', 'ねっとり舐め', 'mouth', 'atk', ['ん～♡', 'れろ……', 'あむっ♡', 'ぺろっ♡']],
      ['tmwKiss', 'ふたつの口', 'mouth', 'bind', '尾っぽで呑んだまま、こっちの口でも……ちゅっ♡'],
      ['tmwSwallow', '尾の丸呑み', 'mouth', 'single', 'ほーら、尾っぽで、ぱくっ♡', '尾の口が伸びてきて、下半身をまるごと呑みこまれた……'],
      ['tmwBite', '甘噛み', 'mouth', 'single', 'かぷっ♡', '尾の口に、腕をやさしく甘噛みされる……'],
      ['tmwDoppyun', 'まとめてどっぴゅん♡', 'mouth', 'single', '尾っぽで束ごと、ちゅーっ……まとめて、どっぴゅん♡', '尾の口に、耐性の束をまるごと咥えられて、吸い上げられる……'],
      ['tmwPose', '尾の口あけ', 'mouth', 'pose', 'ほら、中、見る？ ……入りたくなったでしょ'],
      ['tmwBig', '底なしの尾', 'mouth', 'big', '奥まで、どうぞ♡ ……もう、出られないけど'],
      ['tmwAsk', '入っちゃお♡', 'mouth', 'ask', '入っちゃお♡ ……あったかいよ？ 尾っぽのなか'],
      ['tmwSig', '尾の影', 'mouth', 'sig'],
      ['tmwAlt', '羽のゆりかご', 'bust', 'alt', 'こうもりの羽で、くるんであげる', 'こうもりの羽に包まれて、ゆらゆら揺らされる……'],
      ['tmwUlt', 'ふたつの口の晩餐', 'mouth', 'ult', 'いただきまーす♡ ……上の口と、尾っぽの口で'],
      ['tmwCenter', '尾の口・永遠の胃袋', 'mouth', 'center', 'ん～……ごちそうさま。……でも、まだ出してあげない♡']
    ]
  }
};

export const SUMMON_IDS = Object.keys(SUMMON_TABLE);
export const isSummonGirl = (id) => Boolean(SUMMON_TABLE[id]);

// 召喚の子の名前と、チャームポイント（enemies.js）
export const SUMMON_ENEMY = {
  tongueFiend: ['舌の大悪魔', 'mouth', ['mouth', 'bust']],
  hornNun: ['角の背教シスター', 'bust', ['bust']],
  goldEmpress: ['黄金の女帝', 'bust', ['bust', 'foot']],
  throneHips: ['目かくしの玉座', 'hip', ['hip']],
  roseBride: ['薔薇園の花嫁', 'bust', ['bust']],
  moonWolf: ['月夜の狼', 'bust', ['bust', 'hand']],
  tailMaw: ['尾の口のサキュバス', 'mouth', ['mouth']]
};

// 表の型のままでは合わない技の数値（stage5Girls.js の NUMS_OVERRIDE に足す）。ボス級なので、ふつうの子より少し強い
export const SUMMON_NUMS_OVERRIDE = {
  tfReach: { mpRate: 0.08, range: 3, evade: 0.15 },     // 舌の届く間合い（3 マス）
  tfSlurp: { mpRate: 0.06, range: 3, evade: 0.15 },
  tfCoil: { mpRate: 0.13, range: 1 },
  hnHymn: { mpRate: 0.06, range: 4, evade: 0.15 },
  hnConfess: { mpRate: 0.13, range: 1 },
  geChain: { mpRate: 0.04, range: 5, evade: 0.15, windup: true },   // 金の鎖（予告 1 ターン・引き寄せ 2 マス）
  geBuy: { mpRate: 0.12, range: 1 },
  thCarry: { mpRate: 0.04, range: 1, windup: true },    // 玉座へ（予告 1 ターン・運ぶ）
  thSway: { mpRate: 0.08, range: 2, evade: 0.15 },
  thCrush: { mpRate: 0.14, range: 1 },
  rbPetal: { mpRate: 0.06, range: 3, evade: 0.2 },
  rbVow: { mpRate: 0.12, range: 1 },
  mwFlash: { mpRate: 0.06, range: 4, evade: 0.2 },
  mwPhoto: { mpRate: 0.12, range: 1 },
  tmwSwallow: { mpRate: 0.06, range: 4, evade: 0.1, windup: true },   // 尾の丸呑み（4 マス先・予告 1 ターン）
  tmwKiss: { mpRate: 0.12, range: 1 },
  // まとめてどっぴゅん♡（2026-12-12）：強い技なので予告 1 ターン（2 マス）
  ...Object.fromEntries(['tf', 'hn', 'ge', 'th', 'rb', 'mw', 'tmw'].map((p) => [`${p}Doppyun`, { mpRate: 0.05, range: 2, evade: 0.15, windup: true }]))
};
/** まとめてどっぴゅん♡ の技（battle/girls/summon/index.js の doppyun） */
export const DOPPYUN_SKILLS = new Set(['tf', 'hn', 'ge', 'th', 'rb', 'mw', 'tmw'].map((p) => `${p}Doppyun`));

// 看板の攻め（床の予告。2 ターン）の形：無い子は、いつもの「チャームポイントの形」
//   ring：彼女のまわり r マス（外へ出れば外れる）
export const SUMMON_SIG_SETUP = {
  tfSig: { pattern: 'area', area: { shape: 'ring', r: 3 } },   // 舐めとりの雨（まわり 3 マス）
  hnSig: { pattern: 'area', area: { shape: 'ring', r: 4 } },   // 祈りの奪取（まわり 4 マス）
  thSig: { pattern: 'area', area: { shape: 'ring', r: 2 } }    // 目かくしの手さぐり（まわり 2 マス）
};

// 引き寄せの技（女の子が引く。主人公は自分では歩かない）
export const SUMMON_PULL = ['geChain'];

// ---- しくみの数値（balance の girls に足す）。数値は仮 ----
//   common（全員）：resistMul 耐性を搾る量の倍率（ふつうの子の 2 倍）・resistPer 1 回に搾る耐性
export const SUMMON_GIRL_CFG = {
  tongueFiend: { body: { bust: true }, kit: { reach: 3, levelPerSec: 0.004, lickR: 3, askMpRate: 0.25, askBoost: 1.12 } },
  hornNun: { body: { bust: true }, kit: { sinMax: 20, sinMul: 0.05, confessLowMul: 1.6, forgiveHp: 0.05, sinWeakAt: 5 } },
  goldEmpress: { body: { bust: true }, kit: { buyGold: 0.2, levelPrice: 0.01, pullN: 2, ownedGold: 0.15, ownedEscape: 2, boostPer: 0.04 } },
  throneHips: { body: { hip: true, bounce: 'back', block: true }, kit: { throneR: 1, levelPerPress: 0.003, carryFar: 4 } },
  roseBride: { body: { bust: true }, kit: { meroMax: 10, near: 2, vowAdd: 3, cageTurns: 3, meroDrain: 0.03, askUp: 1.3 } },
  moonWolf: { body: { bust: true }, kit: { photoBoost: 0.02, photoMax: 30, showR: 99, cameraTurns: 1, cameraEvade: 0.5 } },
  tailMaw: { body: { bust: true }, kit: { swallowR: 4, perSec: 0.012, twinMul: 2, askSec: 1.5 } }
};
export const SUMMON_COMMON = { resistMul: 2, resistPer: 4, tailChance: 1 };   // 2026-12-12：resistPer 3 → 4（能力のドレインを強化）
// 全員のしくみの数値（ウェブのノードで伸びる。battle/girls/summon/index.js）
//   squeezeMul 耐性を搾る量の倍率・doppyunPer まとめてどっぴゅん♡で、耐性 1 つから搾る量・doppyunAtk／doppyunCrit 鍛えた攻撃力・会心率もいっしょに搾る段
//   bindSqueeze 拘束のはじめに搾る回数・levelSip 技が当たるたびに、レベルをひと口もらう確率
export const SUMMON_KIT_COMMON = { squeezeMul: 1, doppyunPer: 6, doppyunAtk: 0, doppyunCrit: 0, bindSqueeze: 1, levelSip: 0 };
for (const c of Object.values(SUMMON_GIRL_CFG)) c.kit = { ...SUMMON_KIT_COMMON, ...c.kit };

// 絵が無い子に、似た子の絵を貸す（data/girlLooks.js）。2026-12-12：7 人とも絵が届いた（髪型 a・b）ので空
export const SUMMON_ART = {};
