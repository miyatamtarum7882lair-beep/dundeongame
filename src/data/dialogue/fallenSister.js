// File: src/data/dialogue/fallenSister.js
// 堕ちたシスターの台詞（docs/girls/fallenSister.md 7 章）。無口でクール。短い敬語。一人称「わたくし」、主人公は「あなた」→ 数が少ないと「迷える方」
export const SISTER_DIALOGUE = {
  choice: {
    skillId: 'sisterPray',
    intro: 'お祈りの時間です。ひざまずいてください',
    resistLabel: '首を振る',
    acceptLabel: 'ひざまずく',
    resistLine: '……そうですか',
    acceptLine: '……よろしい。では、数えます',
    timeoutLine: '……迷っていますね。数えて、差し上げます'
  },
  speech: '……数えます。五つ',
  skillLines: {
    sisterStep: { use: ['……失礼します', '動かないで'] },
    sisterDecree: { use: ['あと、三つです', '……数えますね'] },
    sisterKneel: { use: ['お祈りの姿勢を'] },
    sisterJudge: { windup: '……ゼロです', use: ['赦しは、ありません'] },
    sisterSig: { windup: '鐘が、鳴ります', use: ['……ひとつ'] },
    sisterSlit: { use: ['……見ても、構いませんよ'] },
    sisterUltSaint: { windup: '数え終わりました', use: ['聖譚を、始めます'] },
    sisterUltDoom: { windup: '終わりの日まで', use: ['……ゼロ'] }
  },
  lines: {
    complete: '終わりの日まで、数えて差し上げます',
    bind: ['動かないでください', '……数えていますから'],
    idle: ['……', '見ていますよ', 'まだ、数えています'],
    request: ['……ひざまずきますか？', 'お祈りを'],
    requestAccept: '……よろしい',
    requestRefuse: '……そうですか',
    climaxStart: ['……数え終わりました', 'お疲れさまでした'],
    drain: ['……ひとつ、ふたつ', '数えています。まだ、出ますね', '動かないで。……数え直しになります', '赦しは、ありません。ぜんぶ、出してください', '……静かに。数が、乱れます', 'もう少しです。……ゼロまで'],
    defeat: ['……お疲れさまでした。もう一度、数えますね', '赦しは、ありませんでした'],
    lowMp: '……もう、数えるほどもありませんね',
    danger: '……あと、ひとつです',
    familiar: [['……また、いらしたのですね'], ['数え直しです'], ['迷える方……今日も、数えて差し上げます']],
    climax_declared: ['……ゼロです', '数えたとおりです', '赦しは、ありません。……お疲れさまでした'],
    climax_bind: ['脚の中で……静かに果てましたね', '動かないでと、言いましたのに'],
    climax_skill: ['……失礼しました'],
    climax_counted: ['……ゼロ。数えたとおりです', '……よくできました。ゼロで、果てましたね', 'ゼロ。……はい、そこまでです']
  },
  // しくみの台詞（battle/girls/fallenSister.js）
  sys: {
    count: ['あと、五つ', 'あと、四つ', 'あと、三つです', '……二つ', '一つ。お祈りを'],
    zero: '……ゼロです。赦しは、ありません',
    hit: '……数え直しです',
    killed: '……主よ。今日は、ここまでです'
  }
};
