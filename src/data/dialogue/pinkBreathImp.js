// File: src/data/dialogue/pinkBreathImp.js
// 桃色吐息小悪魔の台詞（docs/girls/pinkBreathImp.md 7 章）。ゆるく、語尾が伸びる。一人称「うち」、主人公は「きみ」
export const IMP_DIALOGUE = {
  choice: {
    skillId: 'impAsk',
    intro: 'ねえ、いっしょに吸お〜？ くちうつしで♡',
    resistLabel: '息を止める',
    acceptLabel: '顔を寄せる',
    resistLine: 'え〜……じゃあ、もっと吐いちゃう〜',
    acceptLine: 'えへへ、いただきま〜す♡',
    timeoutLine: 'ふぅ〜……迷ってるあいだに、吸っちゃう〜'
  },
  speech: 'あ〜、きみだ〜。いっしょに、とろけよ〜？',
  skillLines: {
    impPuff: { use: ['ふぅ〜……', 'あま〜いでしょ？'] },
    impRain: { use: ['降らせちゃお〜'] },
    impRing: { use: ['ぐるっと、ね？'] },
    impOcean: { windup: '部屋ごと、とろけよ？', use: ['ぜ〜んぶ、吸ってあげる〜'] },
    impSig: { windup: 'ふぅ〜〜〜っ♡', use: ['とろけちゃえ〜'] },
    impUltStorm: { windup: 'もっと、もっと吐いちゃう〜', use: ['ふぅ〜♡ ふぅ〜♡'] },
    impUltWorld: { windup: 'どこもかしこも、桃色に〜', use: ['ず〜っと、いっしょ〜'] }
  },
  lines: {
    complete: 'ねえ、もう、どこもかしこも桃色だよ〜？',
    bind: ['いっしょに吸お？', 'ふぅ〜……くちうつし♡'],
    idle: ['ふぁ〜……', 'いいにおいでしょ〜', 'とろけちゃお〜？'],
    request: ['ねえ、吸お〜？', 'くちびる、ちょうだい〜'],
    requestAccept: 'えへへ〜♡',
    requestRefuse: 'え〜',
    climaxStart: ['えへへ〜……とろとろだね〜', 'あま〜い♡'],
    drain: ['ふぅ〜……ほら、もっととろけて〜', 'あま〜いの、ぜんぶちょうだい〜', 'くちびるから、ぜ〜んぶ吸ってあげる', 'えへへ、まだ出るね〜', 'もやの中、気持ちいいでしょ〜', 'いっしょに、とろとろ〜♡'],
    defeat: ['ふにゃ〜……ちょっと、休憩〜', 'えへへ〜、また吸わせてね〜'],
    lowMp: 'もう、ふにゃふにゃだね〜',
    danger: 'ふぅ〜……もう、逃げられないよ〜',
    familiar: [['あ、また来た〜'], ['きみのにおい、覚えちゃった〜'], ['いっしょに、とろけにきてくれたの〜？']],
    climax_skill: ['ふぅ〜ってしただけなのに〜♡', '吐息だけで、とろけちゃった〜', 'あま〜いでしょ？ えへへ'],
    climax_burst: ['あ〜、こぼれちゃった〜', 'とろけすぎちゃったね〜♡'],
    climax_bind: ['くちうつしのまま、とろけちゃった〜']
  },
  sys: {
    mist: 'そこ、いいにおいでしょ〜',
    hit: 'ふにゃっ……いたい〜',
    killed: 'ふにゃ〜……ちょっと、休憩〜'
  }
};
