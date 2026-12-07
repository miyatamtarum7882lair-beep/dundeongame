// File: src/battle/combatShared.js
// Combat のメソッド群で共有する台詞・小さな関数。

export const SO_CRIT = (B) => B.critical.showOffMul;

// 絶頂のあと、余韻の中で
export const ENCORE_AFTER = [
  'はぁ……♡ いっぱい出たね。……でも、まだ欲しそうな顔してる',
  'ふふ、ぴくぴくしてる……かわいい♡',
  'ねえ、こっち見て？ ……まだ、終わりたくないでしょ'
];
// おかわりの誘い
export const ENCORE_INVITE = [
  'ねえ……もう一回、しよ？♡ 今度は、もっとゆっくり吸ってあげる',
  'まだ残ってるでしょ？ ぜんぶ、ちょうだい……♡',
  'ほら、おいで？ ……自分から来てくれたら、もっと気持ちよくしてあげる',
  '余韻が消える前に、もう一回……ね？♡'
];

// チャームポイントを見せつけてくる声（部位ごと）
export const SHOW_OFF_LINES = {
  mouth: ['ほら、唇……見て？ ちゅってしたら、どうなっちゃうかな♡', 'ん～っ♡ ……今、キスされるとこ想像したでしょ', 'この唇で、ぜんぶ吸ってあげるのに♡'],
  bust: ['ほら、見て♡ ……ここ、好きでしょ？', 'むにゅって、してみたい？ ふふ、だーめ♡', '谷間、見すぎ♡ 顔、真っ赤だよ？'],
  hand: ['この指、見て……♡ からめたら、もう離せないよ？', 'ほら、おいで？ 手、つないであげる♡', 'ゆびさき、なぞってほしい？'],
  hip: ['ほら……お尻、見て？ ふりふり♡', '後ろ姿、ずっと見てたでしょ♡', 'ここに座られたら、もう動けないね？'],
  foot: ['太もも、見て……♡ 挟まれたい？', 'ほら、脚……すべすべでしょ？', '踏んでほしいって顔、してる♡'],
  all: ['ほら、見て♡', 'ねえ、どこ見てるの？ ……ふふ']
};

// HP が 0 になったあと、吸い尽くされるあいだの声（後ろほど深い）
export const HARVEST_LINES = [
  'まだ終わりじゃないよ？ ……ほら、もっと出して♡',
  'みんなで、ちょっとずつ……ううん、ぜんぶもらうね♡',
  'ふふ、レベル、どんどん下がってく♡ 気持ちいいね？',
  'からっぽになっても、離してあげない……♡',
  'ごちそうさま♡ ……次も、ちゃんと負けに来てね？'
];
// 触れたがりの手袋で、攻撃のたびにチャームポイントへ触れられた敵の声
export const TOUCH_GEAR_LINES = {
  mouth: ['ん……♡ 唇、触りたかったの？', 'ふふ、攻撃するふりして、唇なぞってる♡', 'その指、舐めちゃおっか♡'],
  bust: ['きゃっ♡ ……むにゅって、したね？', '殴るんじゃなくて、揉みにきたんだ♡', 'ほら、もっと沈めていいよ？♡'],
  hand: ['ぎゅっ♡ ……手、つなぎたかったんだ', '攻撃なのに、指からめてくるんだ♡', 'にぎにぎ……♡ 離してあげない'],
  hip: ['ひゃん♡ お尻、撫でたでしょ', 'ふふ、またお尻に手が来た♡', 'そんなに触りたいなら、押し付けてあげる♡'],
  foot: ['くすぐった……♡ 脚、好きなんだ？', '攻撃しながら太もも撫でるの、えっち♡', 'その手、踏んじゃおっかな♡']
};
export const ALLY_NAMES = { priest: '僧侶', mage: '魔法使い' };

export function attackTag(dx, dy) {
  if (Math.abs(dx) >= Math.abs(dy)) return 'attack_side';
  return dy > 0 ? 'attack_down' : 'attack_up';
}
export function bindTag(dx, dy) {
  // 2026-12-07：相手が奥（上のマス）なら、手前から背中を向けて抱きつく bind_up
  return Math.abs(dx) >= Math.abs(dy) ? 'bind_side' : dy < 0 ? 'bind_up' : 'bind_down';
}

// 拘束中に、自分から触れてしまったときの声（回数で甘くなる）
export const BOUND_TOUCH_LINES = {
  mouth: ['ん……♡ 唇、さわっちゃうんだ', 'ふふ、指まで吸ってあげる♡', 'もう、自分から求めてるね……♡ ちゅっ'],
  bust: ['あんっ……♡ 自分から触っちゃうの？', 'ほら、もっと沈めて？ むにゅ～って♡', 'もう手、離せないね……♡ ぜんぶ吸ってあげる'],
  hand: ['ん、手、にぎり返してくれるの？♡', '指、からめちゃお……♡', 'ほら、もう離さないよ？'],
  hip: ['ひゃんっ……♡ どこ触ってるの？', 'ふふ、もっと、ぎゅってしていいよ♡', '自分から触って……ほんとにカモだね♡'],
  foot: ['くすぐったい……♡ 脚、好きなんだ？', 'ほら、すりすり……♡', '触るたびに、とろけてくね♡']
};

// メソッド群をクラスへ取り込む（クラス定義と同じく列挙されない形で）
export function mixin(cls, ...groups) {
  for (const g of groups) {
    for (const [k, desc] of Object.entries(Object.getOwnPropertyDescriptors(g))) {
      if (Object.prototype.hasOwnProperty.call(cls.prototype, k)) throw new Error('mixin: duplicate ' + k);
      Object.defineProperty(cls.prototype, k, { ...desc, enumerable: false });
    }
  }
  return cls;
}
