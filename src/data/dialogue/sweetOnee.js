// File: src/data/dialogue/sweetOnee.js
// 甘やかしお姉さんの台詞（docs/girls/sweetOnee.md 7 章）。やさしい。一人称「お姉さん」、主人公は「あなた」→ 安心が深いと「いい子」
//   責める言葉は言わない（言葉はずっとやさしい）
export const SWEET_DIALOGUE = {
  choice: {
    skillId: 'sweetRest',
    intro: 'がんばったね。お姉さんのお膝で、休んでいいのよ',
    resistLabel: '首を振る',
    acceptLabel: '膝枕で休む',
    resistLine: 'そう……えらいのね。でも、無理はだめよ？',
    acceptLine: 'いい子ね……おやすみなさい♡',
    timeoutLine: 'ふふ、迷ってるのね。……いらっしゃい'
  },
  speech: 'あら……疲れた顔をしてるのね。おいで？',
  skillLines: {
    sweetPat: { use: ['よしよし、がんばったね', 'えらいえらい♡'] },
    sweetBeckon: { use: ['こっちにいらっしゃい'] },
    sweetHeart: { use: ['はい、お姉さんから♡'] },
    sweetDrain: { use: ['いい子ね……ぜーんぶ、出していいのよ', '我慢しなくていいの。お姉さんが、受けとめてあげる'] },
    sweetSig: { windup: 'よしよしの時間よ', use: ['とん、とん……♡'] },
    sweetUltPat: { windup: 'お姉さんの手、あったかいでしょう？', use: ['よしよし……♡'] },
    sweetUltHug: { use: ['ぜんぶ、受けとめてあげる'] },
    sweetUltLull: { windup: 'もっと、もっと眠くなる子守唄よ', use: ['とん、とん、とん……♡'] }
  },
  lines: {
    complete: 'ずっと、甘えていいのよ。……ずっと、ね♡',   // 完全体の子が現れたとき（combatTree.js の treeEncounter）
    bind: ['手、つなご？ ……ほら、離さないから', 'よしよし……いい子ね'],
    idle: ['あら、照れてるの？ かわいい', 'おいで？ なにもしないから', 'がんばってるのね……えらいわ'],
    request: ['我慢しなくていいのよ……？', 'もう、休んでいいの'],
    requestAccept: 'いい子ね……♡',
    requestRefuse: 'そう……えらいのね',
    climaxStart: ['はい、よくできました♡', 'いっぱい出せて、えらいわね'],
    defeat: ['あらあら……また、甘えにいらっしゃいね', 'ずっと、甘えていいのよ。……ずっと、ね♡'],
    lowMp: 'もう、がんばらなくていいのよ',
    danger: '……いいのよ。お姉さんに、ぜんぶ預けて',
    familiar: [['あら、また来てくれたのね'], ['おかえりなさい。疲れたでしょう？'], ['いい子ね……お姉さんのところに、帰ってきたのね']],
    // 絶頂のしかたごと。得意な 2 つ（追い絶頂・暴発）は厚く
    climax_afterglow: ['はい、よくできました♡ ……もう一回、できるかな？', 'えらいえらい。まだ、出るでしょう？', 'いいのよ、何回でも'],
    climax_burst: ['あらあら、安心しすぎちゃったのね', '力が抜けて、こぼれちゃったのね。いい子♡', 'ふふ、我慢しなくていいって、言ったでしょう？'],
    climax_skill: ['よくできました♡'],
    climax_bind: ['手をつないだまま……かわいい']
  },
  // しくみの台詞（battle/girls/sweetOnee.js）
  sys: {
    exploit: '……ふふ。もう、大丈夫ね',
    comfort: '痛かったね……お姉さんが、よしよししてあげる',
    deep: 'いい子……お姉さんに、ぜんぶ預けて',
    hit: 'あら……照れてるの？',
    killed: 'あらあら……また、甘えにいらっしゃいね'
  }
};
