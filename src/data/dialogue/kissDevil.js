// File: src/data/dialogue/kissDevil.js
// キス小悪魔の台詞（docs/girls/kissDevil.md 8 章）。甘い小悪魔。一人称「わたし」、主人公は「あなた」→ 印が深いと「わたしの、かわいい人」
export const KISS_DIALOGUE = {
  choice: {
    skillId: 'kissAsk',
    intro: 'ねえ……キスしてほしい？ 目、閉じて？♡',
    resistLabel: '顔をそむける',
    acceptLabel: '目を閉じる',
    resistLine: 'むぅ、よけないでよ〜',
    acceptLine: 'ふふ、いい子……ちゅ〜♡',
    timeoutLine: '待ってたんでしょ？ ……ちゅ♡'
  },
  speech: 'あ、見つけた♡ ねえ、キスしよ？',
  skillLines: {
    kissPeck: { use: ['ちゅ♡ ……あは、顔あか〜い', 'ちゅっ♡'] },
    kissTriple: { windup: 'ちゅ、ちゅ、ちゅ〜……', use: ['ちゅ、ちゅ、ちゅ〜♡'] },
    kissHoming: { use: ['逃げてもムダだよ♡'] },
    kissVacuum: { use: ['ぜーんぶ、吸ってあげる♡', 'ん……ちゅ〜〜っ♡'] },
    kissRain: { windup: 'キスの雨、降らせちゃお♡', use: ['ちゅ、ちゅ、ちゅ……♡'] },
    kissPrison: { windup: 'ねえ、ここから出たい？', use: ['もう、出られないよ？♡'] },
    kissSoul: { use: ['魂まで、ちゅ〜♡'] },
    kissStorm: { windup: 'もっと、もっと降らせちゃう♡', use: ['ちゅ〜〜♡'] }
  },
  lines: {
    complete: 'あなたのくちびるも、経験値も、ぜーんぶわたしの♡',   // 完全体の子が現れたとき（combatTree.js の treeEncounter）
    bind: ['離さないよ？', 'はい、つかまえた♡ ……ちゅ♡'],
    idle: ['ねえ、キスしよ？', 'わたしのくちびる、見てて♡', 'くすくす……♡'],
    request: ['ねえ、もっとキスしたい……♡', 'ちゅ〜ってしたら、楽になるよ？'],
    requestAccept: 'ふふ、素直でかわいい♡',
    requestRefuse: 'むぅ……じゃあ、勝手にしちゃお♡',
    climaxStart: ['ん……ちゅ〜〜っ♡', 'はい、ぜーんぶ吸っちゃった♡'],
    defeat: ['……ごちそうさま♡ もう一回、しよ？', 'あなたのくちびるも、経験値も、ぜーんぶわたしの♡'],
    lowMp: 'あと一回キスしたら……ね？♡',
    danger: 'ねえ、ほんとにいいの？ わたしのキスなしじゃ、いられなくなっちゃうよ？♡',
    familiar: [['また来たの？ ……キスしに？♡'], ['くちびる、覚えてるでしょ？'], ['もう、わたしを見ただけで、くちびるが震えてる♡']],
    // 絶頂のしかたごと。得意な 2 つ（技で果てる・見とれ）は厚く
    climax_skill: ['ん……ちゅ〜〜っ♡ ごちそうさま', 'バキュームキスで、出ちゃったね♡', 'ぜーんぶ、吸い出しちゃった♡'],
    climax_gaze: ['くちびる見てるだけで、出ちゃったの？♡', 'ふふ、見とれちゃって……かわいい♡'],
    climax_bind: ['キスしたまま、出ちゃった♡'],
    climax_crowd: ['ふふ、二人じめ、だね♡'],
    climax_afterglow: ['まだ、ちゅ〜ってできるよね？']
  },
  // しくみの台詞（battle/girls/kissDevil.js）
  sys: {
    mark3: '目、そらせないでしょ？ わたしのくちびる、見てて♡',
    mark4: 'そうそう、こっちおいで……♡',
    mark5: 'はい、つかまえた♡ もう、動けないね',
    killed: 'キス、もっとしたかったのに……',
    again: '……もう一回、しよ？',
    hit: 'いたっ……もう、乱暴なんだから'
  }
};
