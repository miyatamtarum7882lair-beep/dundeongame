// File: src/data/dialogue/fallenDancer.js
// 堕ちた踊り子の台詞（docs/girls/fallenDancer.md 7 章）。歌うような、甘い口調。一人称「あたし」、主人公は「お客さん」→ 熱狂が高いと「あたしの虜さん」
export const DANCER_DIALOGUE = {
  choice: {
    skillId: 'dancerAsk',
    intro: 'ねえ、いっしょに踊りましょ？ 舞台の上で♡',
    resistLabel: '目をそらす',
    acceptLabel: '手を取る',
    resistLine: 'つれないなぁ。……でも、見てたでしょ？',
    acceptLine: 'ふふ、いい子。座って？',
    timeoutLine: '迷ってる顔も、かわいいね'
  },
  speech: 'あら、お客さん？ いちばん前、空いてるよ♡',
  skillLines: {
    dancerHip: { use: ['えいっ♡', 'しゃらん♡'] },
    dancerTurn: { use: ['見て？', 'ほら、こっち♡'] },
    dancerBell: { use: ['しゃらん、しゃらん♡'] },
    dancerShow: { windup: 'いちばん前で、見せてあげる', use: ['ぜんぶ、腰で受けとめてあげる♡'] },
    dancerSig: { windup: 'さあ、ショーの時間よ', use: ['あたしの舞台へ、ようこそ♡'] },
    dancerBack: { use: ['こっち、こっち♡'] },
    dancerUltNight: { windup: '千夜ぶん、踊ってあげる', use: ['ゆーら、ゆーら♡'] },
    dancerUltFinale: { windup: 'この舞台からは、もう降りられないよ', use: ['終幕よ♡'] }
  },
  lines: {
    complete: 'この舞台からは、もう降りられないよ',
    bind: ['座らせてもらうね', 'ゆーら、ゆーら……♡'],
    idle: ['ほら、見て？', 'しゃらん♡', 'もっと近くで、見ていいよ'],
    request: ['ねえ、踊ろ？', 'もっと近くに来て？'],
    requestAccept: 'ふふ、いい子♡',
    requestRefuse: 'つれないなぁ',
    climaxStart: ['はい、ご来場ありがとうございました♡', 'いい顔……最前列の特権だね'],
    drain: ['ゆーら、ゆーら……ほら、腰に合わせて出しちゃお', 'しゃらん、しゃらん♡ まだ終わらないよ', 'いちばん前の席、気持ちいいでしょ？', 'もっと見て。もっと出して♡', 'アンコール、まだまだあるからね', 'ふふ、拍手のかわりに、ぜんぶちょうだい'],
    defeat: ['あーあ、今夜は休演……また見に来てね', '次の公演も、最前列で待ってるよ♡'],
    lowMp: 'もう立てない？ 座ったまま見てていいよ♡',
    ultBind: ['座らせてもらうね……ここからは、特別公演♡', 'はい、最前列から動かないでね'],
    danger: 'ほら、こっちに来ちゃいなよ',
    familiar: [['あら、また来てくれたの？'], ['常連さんだね♡'], ['あたしの虜さん、おかえりなさい']],
    climax_gaze: ['見とれたまま出しちゃった？ ふふ', '踊りだけで、こんなに……♡', '目、離せなかったでしょ？'],
    climax_selfAccept: ['自分から舞台に上がってきたんだもんね♡', 'いい子……ちゃんと踊れたね'],
    climax_skill: ['しゃらん♡ お見事']
  },
  sys: {
    dazzle: 'ほら、目が離せない♡',
    cheer: 'みんな、いくよ〜♡ しゃらん、しゃらん！',
    show: 'ふふ……もう、目が離せないでしょ？',
    capture: 'おいで。舞台の上まで',
    hit: 'もう、乱暴なお客さん',
    killed: 'あーあ、今夜は休演……また見に来てね'
  }
};
