// File: src/data/comboSchemes.js
// 組み合わせの企み（2026-12-07。battle/combatPlot.js・docs/girls/combo-schemes.md）
//   組の二人（三人）がそろうと、ひそひそ相談して「企み」を立てる。数ターンの予告のあと、企みが動きだす。
//   予告のあいだに組の子を叩けば、企みを崩せる。
//   kind：strike 組み合わせ技／deadEnd 行き止まりへ追い込む／trip 転ばせて座る／cage 3 人でハートの檻／show 仲間・冒険者を捕まえて見せつける／bell 催眠の鐘（仲間が敵に回る）

/** 組ごとに決まった企み（書かれていない組は、状況で選ぶ：combatPlot.js の schemeKindFor） */
export const SCHEME_OF = {
  tripSit: 'trip',
  deadEndHips: 'deadEnd',
  hypnoBell: 'bell',
  heartNet: 'cage',
  bustSea: 'cage',
  hipWall: 'cage',
  watchedCling: 'show',
  judgeRecord: 'show',
  // 2026-12-07 追加
  wetThighCage: 'room',
  dollhouse: 'room',
  walkiesPaw: 'deadEnd',
  stockingStomp: 'deadEnd',
  throneFootrest: 'tripBust',
  maidTraining: 'tripBust',
  grassSecret: 'tripMouth',
  bellRush: 'stairs',
  collarHandover: 'stairs',
  crestTongue: 'showOff',
  scoredKisses: 'showOff',
  sleepEar: 'showOff'
};

/** 企みごとの名前と、相談の台詞（members の順に言う。3 人目が無ければ 2 つまで） */
export const SCHEMES = {
  strike: {
    label: null,   // 組の名前（組み合わせ技の名前）を出す
    plan: ['ねえ……二人で、一緒にやっちゃお♡', 'いいよ♡ せーので、ね', '三人なら、もっとすごいよ♡'],
    go: 'せーの……♡'
  },
  deadEnd: {
    label: '行き止まりへ',
    plan: ['あっちの奥、行き止まりだよね……♡', 'ふふ、じゃあ二人で押していこ♡'],
    go: 'ほら、もう後ろは壁だよ♡',
    cornered: '逃げ場、なくなっちゃったね♡'
  },
  trip: {
    label: '転ばせて、座る',
    plan: ['わたしが、足を払うから……♡', 'そしたら、わたしが上に座ってあげる♡'],
    go: 'えいっ♡ 足もと、お留守だよ',
    sit: 'よいしょ……♡ ふふ、起き上がれないね'
  },
  cage: {
    label: 'ハートの檻',
    plan: ['三人で、囲んじゃお♡', 'いいね、逃げ道ぜんぶ、ふさいで……', '真ん中で、ゆっくり吸ってあげる♡'],
    go: 'はい、閉じ込めた♡'
  },
  show: {
    label: '見せつけ',
    plan: ['わたし、あっちの子を捕まえてくる♡', 'じゃあわたしは、勇者くんに見せてあげる♡'],
    caught: 'つーかまえた♡ ……ほら、見てるよ？',
    hold: 'ほら、ちゃんと見て♡ あの子、あんなにされてる……'
  },
  bell: {
    label: '催眠の鐘',
    plan: ['鐘を鳴らせば、あの子は……♡', 'ふふ、勇者さまの味方じゃなくなる♡'],
    ring: 'カーン……♡ さあ、目を閉じて……'
  },

  // ---- 見せ方の違い（2026-12-07）。base のしくみで動き、札と台詞だけが変わる ----
  // 屋敷（ステージ 4）：二人で、お部屋に閉じこめる（檻）
  room: {
    base: 'cage',
    label: 'お部屋に閉じこめ',
    plan: ['このお部屋、鍵がかかるの……♡', 'じゃあ、扉はわたしがふさぐね♡'],
    go: 'はい、ご案内♡ もう出られませんよ'
  },
  // 淫魔城（ステージ 5）：大階段の踊り場へ追いこむ（行き止まり）
  stairs: {
    base: 'deadEnd',
    label: '踊り場へ追いこみ',
    plan: ['踊り場の隅……あそこ、逃げ場がないの♡', 'ふふ、ゆっくり上へ押していこ♡'],
    go: 'ほら、一段ずつ……後ろは、もう壁♡',
    cornered: '踊り場の隅っこ、ついちゃったね♡'
  },
  // 足の子が払って、胸の子がのしかかる
  tripBust: {
    base: 'trip',
    label: '転ばせて、のしかかる',
    plan: ['わたしが足を払うから……♡', '倒れたら、胸で押さえこんであげる♡'],
    go: 'えいっ♡ 足もと、お留守だよ',
    sit: 'むぎゅ……♡ ほら、胸の下で、じっとして'
  },
  // 足の子が払って、口の子が覆いかぶさる
  tripMouth: {
    base: 'trip',
    label: '転ばせて、くちづけ',
    plan: ['わたしが足を払うから……♡', 'そしたら、上から唇、ふさいであげる♡'],
    go: 'えいっ♡ 足もと、お留守だよ',
    sit: 'ちゅ……♡ 倒れたまま、逃げられないね'
  },
  // 胸と口の組：捕まえた子の前で、見せつける
  showOff: {
    base: 'show',
    label: '目の前で、見せつけ',
    plan: ['あの子、捕まえて……勇者くんの目の前で♡', 'わたしは勇者くんの顔、押さえててあげる♡'],
    caught: 'ほら、勇者くん♡ こっち、見て？',
    hold: '目、そらしちゃだめ……ちゃんと見て♡'
  }
};

/** 屋敷・淫魔城の子の見せ方（ステージごと）。組ごとの指定（SCHEME_OF）が先 */
export const STAGE_SCHEME = { 4: 'room', 5: 'stairs' };
/** 足の子が払ったあと、上に来る子の部位ごとの見せ方 */
export const TRIP_BY_ATTR = { hip: 'trip', bust: 'tripBust', mouth: 'tripMouth' };

/** 相方を呼ぶ声・駆けつけた声 */
export const CALL_LINES = ['来て♡ ……いいカモがいるの', 'ねえ、こっちこっち♡ 二人で遊ぼ', 'おいで～♡ 獲物、見つけちゃった'];
export const ARRIVE_LINES = ['呼んだ？ ……あら、いい子じゃない♡', 'お待たせ♡ どこ？ ……あ、いた♡', 'ふふ、二人なら逃がさないね♡'];
/** 呼び声が途切れた・企みを崩された */
export const CALL_BROKEN = ['いたっ……もう、呼べなかったじゃない', 'ちょっと！ 邪魔しないでよ……'];
export const PLAN_BROKEN = ['あーあ、ばれちゃった……', 'もう、せっかく考えたのに……'];

/** 催眠の鐘で、敵に回った仲間の声（勇者さまの気持ちを、代わりに言う） */
export const BELL_LINES = [
  '……勇者さま、もう、がまんしなくて、いいんですよ……',
  '……ほら、力を抜いて……わたしが、ぜんぶ、出させてあげます……',
  '……勇者さまも、ほんとうは、こうされたいんですよね……？'
];
