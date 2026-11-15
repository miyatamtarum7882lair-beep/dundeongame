// File: src/data/softness.js
// 敵ごとのチャームポイントの柔らかさ（0〜100）。キーは部位（mouth / bust / hand / hip / foot）。
// 柔らかいほど、吸われる量が多く、クリティカル（フラッシュバック）が出やすく、その威力も大きい。
// 永続能力「蕩ける柔肌」で、さらに柔らかくなる。値は自由に調整してよい
export const SOFTNESS = {
  kitten: { mouth: 60 },   // 小悪魔キトゥン
  blackRibbon: { mouth: 62 },   // 黒髪リボンちゃん
  pinkFox: { hip: 71 },   // ピンク髪きつねちゃん
  thiefGirl: { hip: 76 },   // シーフちゃん
  mikuGirl: { mouth: 66 },   // ミクちゃん
  pleadingBunny: { mouth: 64 },   // おねだりバニー
  angelGirl: { bust: 82 },   // 天使ちゃん
  blondeBunny: { bust: 92 },   // グラマーバニーさん
  blueHairGal: { bust: 85, foot: 61 },   // 青髪ギャル（胸・足）
  darkSister: { foot: 69 },   // シスターさん
  dreamLady: { mouth: 76, bust: 86, foot: 80 },   // 夢見のお姉さん
  kissHunter: { mouth: 88 },   // キスハンター
  littleDevilLady: { bust: 87, foot: 70 },   // 小悪魔お嬢さん
  pamperingLady: { foot: 82 },   // 甘やかしレディ
  powerBunny: { bust: 62 },   // 怪力バニーさん
  silverFoxMaid: { foot: 67 },   // 銀狐メイドさん
  velvetBunny: { hip: 90 },   // ベルベットバニー
  whisperDevil: { mouth: 65 },   // ぽしょぽしょ悪魔ちゃん
  demonicChinaGirl: { bust: 90, hand: 55 },   // 魔性のチャイナ娘
  sakuraEnchantress: { hip: 86 },   // 見返りの妖女
  tricksterDevil: { foot: 66 },   // ずるっこ悪魔ちゃん
  blondeMaid: { bust: 83, foot: 61 },   // 金髪メイドさん
  sweetBunny: { bust: 85 },   // 甘やかしバニー
  yandereGirl: { hip: 80 },   // ヤンデレちゃん
  littleDevilMaid: { bust: 83, mouth: 69 },   // 小悪魔メイドさん
  jiangshiGirl: { bust: 87, hand: 49 },   // キョンシーちゃん
  silverDevil: { bust: 75, mouth: 69 },   // 白銀の小悪魔
  expressionlessSuccubus: { foot: 78 },   // 無表情サキュバス
  sweetCatMaid: { bust: 87 },   // あまあま猫耳メイド
  demonicLady: { bust: 83, mouth: 71 },   // 魔性のお嬢様
  mischievousDevil: { hand: 63, bust: 87, mouth: 73 },   // いじわる小悪魔ちゃん
  shyIdol: { bust: 91, mouth: 72 },   // 控えめアイドル
  corruptionLady: { hip: 88 },   // 堕落のお姉さん
  pinkSuccubus: { bust: 90 },   // 桃髪サキュバス
  curvyLittleDevil: { hip: 92 },   // むちむち小悪魔
  bluePrincess: { bust: 84, mouth: 71, hand: 60 },   // 青髪プリンセス
  blackSister: { hip: 90 },   // 黒衣のシスター
  silverBunny: { bust: 86, hand: 66 },   // 白銀バニー
  assertiveMaid: { bust: 92, mouth: 83 },   // 強引な桃髪メイド
  amaamaOtete: { hand: 78 },   // いじわる海賊メイド
  muniMuni: { bust: 96 },   // 甘やかし銀髪メイド
  cosplayer: { bust: 90, hand: 80, mouth: 82, foot: 76 },   // わるい猫コスプレイヤー（体ぜんぶがやわらかい）
  chapatsuJD: { bust: 98 },   // ふわとろ女子大生（いちばんやわらかい胸）
  majo: { mouth: 92, bust: 94 },   // とろけ舌のエルフ魔女
  odoriko: { hip: 93, foot: 80 },   // ベールの踊り子
  teisatu: { bust: 92, foot: 86 },   // 取り締まり婦警（太もも）
  tia: { bust: 94 },   // ひとなつっこい金髪ギャル
  yellowHip: { hip: 99 },   // もちもちおしりのお姉さん（いちばんやわらかいおしり）
  silverBob: { bust: 92, hand: 80 },   // 銀髪の吸血鬼
  whipDemoness: { bust: 95, hand: 72, mouth: 84 },   // 鞭と爪の魔族のお姉さん
  fangTwintail: { hand: 80, bust: 90, foot: 82 },   // 八重歯ツインテ
  mercenary: { bust: 96, foot: 88 },   // ゴーグルの盗賊お姉さん
  backlessBeauty: { hip: 96 },   // 背中見せの黒髪お姉さん
  succubusNun: { bust: 97, foot: 82, mouth: 86 },   // 堕ちたシスター淫魔
  heartEyeDevil: { bust: 99, mouth: 85 },   // ハート目のおっぱいサキュバス（胸がとても強い）
  nurse: { bust: 95, hand: 84 },   // 片目隠れの看護師
  latexGal: { hip: 98 },   // エナメルの銀髪ギャル
  bedroomDevil: { bust: 92, hand: 78 },   // 見習いサキュバス
  roseMaid: { bust: 90, mouth: 88 },   // 薔薇のゴスロリメイド
  angelSister: { bust: 88, hand: 80 },   // 堕ちた見習いシスター
  indigoIdol: { foot: 92, bust: 86 },   // 堕ちた駆け出しアイドル
  pinkCat: { bust: 94, mouth: 80 },   // 堕ちた猫耳の冒険者
  // 強敵・第5弾
  lilacNeko: { bust: 95 },
  cautionHood: { bust: 96 },
  wetSilverLady: { bust: 98 },
  jitoTwintail: { foot: 90, bust: 96 },
  tongueBunny: { bust: 95, mouth: 92 },
  hornedEmpress: { foot: 97 },
  fangPuppy: { mouth: 90 },
  heartHandBunny: { bust: 94 },
  crimsonDemonMaid: { mouth: 96 },
  ribbonMaid: { bust: 94 },
  crimsonTwintail: { mouth: 95, bust: 98 },
  furWolf: { hand: 93 },
  beretDevil: { mouth: 90 },
  momoImp: { bust: 99 },
  smirkSuccubus: { bust: 96 },
  shushCat: { hand: 92, mouth: 90 },
  whisperTwins: { mouth: 93, bust: 92 },
  // 強敵・第6弾（気まぐれ猫・密着小悪魔の胸は 100。お尻の子は、ずっしり柔らかい）
  shackleAne: {foot: 92, bust: 90},
  leashImo: {foot: 90, mouth: 88},
  peachHorn: {bust: 96, mouth: 88},
  violetHorn: {bust: 97, hand: 86},
  tasteAo: {mouth: 95, hand: 82},
  tasteKii: {mouth: 93, bust: 88},
  streamerGal: {foot: 94, bust: 92},
  kunoichi: {bust: 96, mouth: 86, foot: 90},
  casinoBunny: {hip: 99},
  whimCat: {bust: 100, mouth: 90, foot: 92},
  secretaryBunny: {bust: 97, hand: 84},
  maskDJ: {bust: 96, hand: 86},
  bunChina: {mouth: 88, foot: 95, bust: 96, hand: 86},
  foxMiko: {hip: 99, hand: 84},
  clingyDevil: {bust: 100, mouth: 88},
  poleBunny: {hip: 98, foot: 92},
  sheerFairy: {hip: 92, hand: 84},
  fallenTutor: {hip: 99, foot: 92},
  maskedNun: {hip: 99},
  barBunny: {hip: 99},
  nappingMaid: {hip: 98, mouth: 88},
  headMaid: {hip: 99}
};
