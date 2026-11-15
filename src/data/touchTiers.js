// File: src/data/touchTiers.js
// 拳で殴ったとき、チャームポイントに触れてしまう確率の段階（敵ごと・チャームポイントごと）。
//   low（低い）・mid（ふつう）・high（高い）。確率そのものは balance.js の touch.tierRate
//   胸・尻は高め（少なくとも mid）、手・足はふつう、口は低め。その子のその部位が、とても柔らかい（95 以上）と 1 段上、硬め（70 未満）と 1 段下
//   ここに無い子・部位は、TOUCH_TIER_DEFAULT（部位ごと）
//   書き換えて調整してよい（battle/touchRate.js が読む）
export const TOUCH_TIER_DEFAULT = { bust: 'high', hip: 'high', hand: 'mid', foot: 'mid', mouth: 'low' };

export const TOUCH_TIERS = {
  kitten: { mouth: 'low' },   // 小悪魔キトゥン
  blackRibbon: { mouth: 'low' },   // 黒髪リボンちゃん
  pinkFox: { hip: 'high' },   // ピンク髪きつねちゃん
  thiefGirl: { hip: 'high' },   // シーフちゃん
  mikuGirl: { mouth: 'low' },   // ミクちゃん
  pleadingBunny: { mouth: 'low' },   // おねだりバニー
  angelGirl: { bust: 'high' },   // 天使ちゃん
  blondeBunny: { bust: 'high' },   // グラマーバニーさん
  blueHairGal: { bust: 'high', foot: 'low' },   // 青髪ギャル
  darkSister: { foot: 'low' },   // シスターさん
  dreamLady: { mouth: 'low', bust: 'high', foot: 'mid' },   // 夢見のお姉さん
  kissHunter: { mouth: 'low' },   // キスハンター
  littleDevilLady: { bust: 'high', foot: 'mid' },   // 小悪魔お嬢さん
  pamperingLady: { foot: 'mid' },   // 甘やかしレディ
  powerBunny: { bust: 'mid' },   // 怪力バニーさん
  silverFoxMaid: { foot: 'low' },   // 銀狐メイドさん
  velvetBunny: { hip: 'high' },   // ベルベットバニー
  whisperDevil: { mouth: 'low' },   // ぽしょぽしょ悪魔ちゃん
  demonicChinaGirl: { bust: 'high', hand: 'low' },   // 魔性のチャイナ娘
  sakuraEnchantress: { hip: 'high' },   // 見返りの妖女
  tricksterDevil: { foot: 'low' },   // ずるっこ悪魔ちゃん
  blondeMaid: { bust: 'high', foot: 'low' },   // 金髪メイドさん
  sweetBunny: { bust: 'high' },   // 甘やかしバニー
  yandereGirl: { hip: 'high' },   // ヤンデレちゃん
  littleDevilMaid: { bust: 'high', mouth: 'low' },   // 小悪魔メイドさん
  jiangshiGirl: { bust: 'high', hand: 'low' },   // キョンシーちゃん
  silverDevil: { bust: 'high', mouth: 'low' },   // 白銀の小悪魔
  expressionlessSuccubus: { foot: 'mid' },   // 無表情サキュバス
  sweetCatMaid: { bust: 'high' },   // あまあま猫耳メイド
  demonicLady: { bust: 'high', mouth: 'low' },   // 魔性のお嬢様
  mischievousDevil: { hand: 'low', bust: 'high', mouth: 'low' },   // いじわる小悪魔ちゃん
  shyIdol: { bust: 'high', mouth: 'low' },   // 控えめアイドル
  corruptionLady: { hip: 'high' },   // 堕落のお姉さん
  pinkSuccubus: { bust: 'high' },   // 桃髪サキュバス
  curvyLittleDevil: { hip: 'high' },   // むちむち小悪魔
  bluePrincess: { bust: 'high', mouth: 'low', hand: 'low' },   // 青髪プリンセス
  blackSister: { hip: 'high' },   // 黒衣のシスター
  silverBunny: { bust: 'high', hand: 'low' },   // 白銀バニー
  assertiveMaid: { bust: 'high', mouth: 'low' },   // 強引な桃髪メイド
  amaamaOtete: { hand: 'mid' },   // いじわる海賊メイド
  muniMuni: { bust: 'high' },   // 甘やかし銀髪メイド
  cosplayer: { hand: 'mid', mouth: 'low', bust: 'high', foot: 'mid' },   // わるい猫コスプレイヤー
  chapatsuJD: { bust: 'high' },   // ふわとろ女子大生
  majo: { mouth: 'low', bust: 'high' },   // とろけ舌のエルフ魔女
  odoriko: { hip: 'high', foot: 'mid' },   // ベールの踊り子
  teisatu: { bust: 'high', foot: 'mid' },   // 取り締まり婦警
  tia: { bust: 'high' },   // ひとなつっこい金髪ギャル
  yellowHip: { hip: 'high' },   // もちもちおしりのお姉さん
  silverBob: { bust: 'high', hand: 'mid' },   // 銀髪の吸血鬼
  whipDemoness: { bust: 'high', hand: 'mid', mouth: 'low' },   // 鞭と爪の魔族のお姉さん
  fangTwintail: { hand: 'mid', bust: 'high', foot: 'mid' },   // 八重歯ツインテ
  mercenary: { bust: 'high', foot: 'mid' },   // ゴーグルの盗賊お姉さん
  backlessBeauty: { hip: 'high' },   // 背中見せの黒髪お姉さん
  succubusNun: { bust: 'high', foot: 'mid', mouth: 'low' },   // 堕ちたシスター淫魔
  heartEyeDevil: { bust: 'high', mouth: 'low' },   // ハート目のおっぱいサキュバス
  nurse: { bust: 'high', hand: 'mid' },   // 片目隠れの看護師
  latexGal: { hip: 'high' },   // エナメルの銀髪ギャル
  bedroomDevil: { bust: 'high', hand: 'mid' },   // 見習いサキュバス
  roseMaid: { bust: 'high', mouth: 'low' },   // 薔薇のゴスロリメイド
  lilacNeko: { bust: 'high' },   // ゆるふわ紫ねこさん
  cautionHood: { bust: 'high' },   // 危険信号フードさん
  wetSilverLady: { bust: 'high' },   // 濡れ髪のお姉さま
  jitoTwintail: { foot: 'mid', bust: 'high' },   // ジト目ツインテさん
  tongueBunny: { bust: 'high', mouth: 'low' },   // 舌出しバニーさん
  hornedEmpress: { foot: 'high' },   // 角の女帝さま
  fangPuppy: { mouth: 'low' },   // 八重歯わんこ
  heartHandBunny: { bust: 'high' },   // ハート手バニーさん
  crimsonDemonMaid: { mouth: 'mid' },   // 舌なめずりの悪魔メイド
  ribbonMaid: { bust: 'high' },   // 赤リボンのメイドさん
  crimsonTwintail: { mouth: 'mid', bust: 'high' },   // 紅眼の淫魔令嬢
  furWolf: { hand: 'mid' },   // もふもふ狼娘
  beretDevil: { mouth: 'low' },   // ベレー帽の小悪魔
  momoImp: { bust: 'high' },   // むちむち桃色インプ
  smirkSuccubus: { bust: 'high' },   // ニヤけ顔の淫魔
  shushCat: { hand: 'mid', mouth: 'low' },   // しーっの猫お姉さん
  whisperTwins: { mouth: 'low', bust: 'high' },   // ぽしょぽしょ悪魔の双子
  shackleAne: { foot: 'mid', bust: 'high' },   // 鎖の双子・くさり
  leashImo: { foot: 'mid', mouth: 'low' },   // 鎖の双子・りーど
  peachHorn: { bust: 'high', mouth: 'low' },   // 写し身の双子・もも
  violetHorn: { bust: 'high', hand: 'mid' },   // 写し身の双子・すみれ
  tasteAo: { mouth: 'mid', hand: 'mid' },   // 味見の双子・あお
  tasteKii: { mouth: 'low', bust: 'high' },   // 味見の双子・きい
  streamerGal: { foot: 'mid', bust: 'high' },   // 配信者ギャル
  kunoichi: { bust: 'high', mouth: 'low', foot: 'mid' },   // 桃色くノ一
  casinoBunny: { hip: 'high' },   // ディーラーバニー
  whimCat: { bust: 'high', mouth: 'mid', foot: 'mid' },   // 気まぐれ猫
  secretaryBunny: { bust: 'high', hand: 'mid' },   // 秘書バニー
  maskDJ: { bust: 'high', hand: 'mid' },   // マスクのDJ
  bunChina: { mouth: 'low', foot: 'high', bust: 'high', hand: 'mid' },   // お団子チャイナ
  foxMiko: { hip: 'high', hand: 'mid' },   // 狐の巫女さま
  clingyDevil: { bust: 'high', mouth: 'low' },   // 密着小悪魔
  poleBunny: { hip: 'high', foot: 'mid' },   // ポールダンサー兎
  sheerFairy: { hip: 'high', hand: 'mid' },   // 透け衣の妖精姫
  fallenTutor: { hip: 'high', foot: 'mid' },   // 堕天使の女教師
  maskedNun: { hip: 'high' },   // マスクの修道女
  barBunny: { hip: 'high' },   // バーカウンターのバニー
  nappingMaid: { hip: 'high', mouth: 'low' },   // 添い寝メイド
  headMaid: { hip: 'high' },   // 悪魔メイド長
};
