// File: src/data/havens.js
// ボス戦の前のセーフティルーム（2026-12-30。docs/safe-room.md）：ステージごとの、空の色・光・門の向こうの声
//   場所は、拠点と同じ「星空の海に浮かぶ小島」。ひとつの形を、ステージごとの空の色で見せ分ける（ボスのいるステージだけ。ボスを足したら、ここに 1 つ足す）
//   sky：ui/isle/tint.js の色の名前 → 色（書いていない名前は、いつもの星空の色）・k：石の桃色の度合い（0〜1）
//   light：明るさの掛け算 amb・月の光 key・もや haze（data/atmosphere.js の atmosSpecOf が、拠点の値と取りかえる）・air：空気に舞う物
//   voice：門に近づくと聞こえる、ボスの声（1 回に 1 つ。主人公は話さない）

export const HAVENS = {
  meadow: {   // 草原：夜明け前。空の下のほうが、桃色に明るい
    k: 0.08,
    sky: { skyTop: '#0c1846', skyMid: '#4452a2', skyLow: '#f0a6b2', cloudLit: '#ffe6e0', cloudBody: '#b79fd2', cloudShade: '#6c5fa6', cloudDeep: '#3a3672', halo: '#ffd8c8', lamp: '#ffe6b4' },
    light: { amb: [214, 200, 226], key: '255,214,206', haze: '226,160,186' },
    air: [['petal', 16], ['stardust', 14]],
    voice: ['ごきげんよう。……お茶と口づけの支度は、もうできておりますわ♡', '早くいらっしゃい。……ひざまずく練習は、おすみですの？', 'あら、門の前で足が止まっていらっしゃる。……こわいのかしら。それとも、楽しみなのかしら？']
  },
  district: {   // 繁華街：ネオンの夜。金の灯りと、紫の雲
    k: 0.22,
    sky: { skyTop: '#0a0424', skyMid: '#3c1462', skyLow: '#c45cca', cloudLit: '#f4d2ff', cloudBody: '#a06cce', cloudShade: '#603c9c', cloudDeep: '#2e1a5c', halo: '#ff9ce8', lamp: '#ffd98a', fire: '#ffcf7a' },
    light: { amb: [212, 186, 230], key: '236,196,255', haze: '170,84,190' },
    air: [['stardust', 26], ['ember', 8]],
    voice: ['いらっしゃいませ。……今夜の最後のテーブル、お客さまのために空けてありますよ♡', '降りるなら、いまのうちですよ？ ……降りないのですね。良いお客さまです', '取り返すつもりで、いらしたのでしょう？ ……皆さま、そうおっしゃいます']
  },
  mansion: {   // 屋敷：青い真夜中。月の光が、いちばん白い
    k: 0,
    sky: { skyTop: '#020818', skyMid: '#0e2652', skyLow: '#4c7cbc', cloudLit: '#d8e8ff', cloudBody: '#7494cc', cloudShade: '#3e5998', cloudDeep: '#1c2d5a', moon: '#ffffff', halo: '#bcd6ff', lamp: '#fff0c8' },
    light: { amb: [184, 200, 236], key: '222,234,255', haze: '86,124,190' },
    air: [['stardust', 30]],
    voice: ['お席の支度は、ととのっております。……お客様は、座るだけで結構です', '靴の汚れは、落としてからお入りください。……すぐに、汚れてしまいますけれど', '迷っておいでですね。……ご安心を。負け方まで、ていねいにお教えいたします']
  },
  brothel: {   // 淫魔城：桃色の夜。雲の海まで、染まっている
    k: 0.7,
    sky: { skyTop: '#1c0626', skyMid: '#561a54', skyLow: '#dc6cac', cloudLit: '#ffd4e8', cloudBody: '#de84b4', cloudShade: '#9a447e', cloudDeep: '#5c2256', moon: '#ffd8e8', moonSea: '#ff9cc4', halo: '#ff8cc4', rock: '#bc86a8', rockDark: '#784472', lamp: '#ffc4e0', fire: '#ff8cc4', fireCore: '#fff0f8' },
    light: { amb: [232, 184, 212], key: '255,194,224', haze: '232,132,186' },
    air: [['heart', 10], ['petal', 12], ['stardust', 12]],
    voice: ['よく、ここまで来ましたね、迷い子さん。……もう、がんばらなくていいのですよ♡', '門を、開けてください。……失ったものは、ひとつ残らず、数えてあります', 'こわくありませんよ。……ほんとうは、失いに来たのでしょう？']
  },
  academy: {   // 学園：夕焼けの名残。放課後の空
    k: 0.06,
    sky: { skyTop: '#1a1448', skyMid: '#6c3c7a', skyLow: '#ff9c6c', cloudLit: '#ffe2cc', cloudBody: '#d48e9c', cloudShade: '#8c548a', cloudDeep: '#4a2c62', moon: '#fff2d8', halo: '#ffc49c', lamp: '#ffdca0' },
    light: { amb: [226, 196, 206], key: '255,214,184', haze: '226,142,128' },
    air: [['petal', 14], ['stardust', 14]],
    voice: ['ご用件は、わかっています。……量られに、いらしたのでしょう。天秤は、空けてあります', '門の前では、お静かに。……心拍が、ここまで聞こえています', '入る前に、深呼吸を一度どうぞ。……いまの我慢の重さ、記録しておきますね']
  }
};

/** そのステージの、セーフティルームの見せ方（表に無ければ null） */
export const havenOf = (stageId) => HAVENS[stageId] ?? null;
