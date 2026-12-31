// File: src/data/fourCombos.js
// もと仲間の 4 人（data/fourGirls.js）の組み合わせ（2026-12-31。docs/four-girls.md）。data/girlCombos.js が、うしろに足す（項目の書き方は、そちらの頭を見る）
//   それぞれの本拠地の子と組む：屋敷 2・繁華街 1・東洋の町 3（東洋の町の組は、これが初めて。data/comboHome.js）
//   もとの相性（仲間だったときの、ステージごとの相方）を引きついだ：ふたりじめ・敏感投げキッス
//   やきもち焼きの子の組（ふたりじめ・やきもち按摩）は、片方を叩くと、もう片方が強くなる（jealous）
//   演出は battle/comboShows.js。主人公はしゃべらない（女の子が、気持ちを代わりに言う）
import { W, ST } from './comboParts.js';

export const FOUR_COMBOS = [
  // ---- 夢見の屋敷 ----
  {
    id: 'careShift', members: ['maidAlly', 'jitoMaid'], name: 'お世話の当番表', attr: 'hand', shapes: ['heart', 'note'], show: 'careShift',
    ai: 'wave', climax: false, syn: ['mend', 'soak'],
    intro: ['本日のお世話は、わたしたちが交代で♡', '……当番表です。お休みの欄は、ございません'],
    texts: ['お拭きします♡', '……記録します', 'あーん♡', '……交代です', 'おひざへ♡', '……異常なし', 'もう一杯♡'],
    finish: '当番は、朝まで続きます♡ ……お休みは、ございませんよ',
    chant: ['はい、交代です♡', '……本日の弱点、三つめ', 'お口の端、お拭きしますね♡', '……次は、わたしの番です', '当番表、明日のぶんまで埋まりました♡'],
    fx: [W('hand'), ST('limp', 3), { do: 'relay' }]
  },
  {
    id: 'bothMine', members: ['maidAlly', 'pamperOnee'], name: 'ふたりじめ', attr: 'bust', shapes: ['heart', 'ribbon'], show: 'bothMine',
    ai: 'pincer', climax: true, syn: ['pincer', 'mend'], jealous: true,
    intro: ['ご主人様のお世話は、わたしの役目です。……むぅ', 'あら、この子を甘やかすのは、わたしよ？'],
    texts: ['わたしのです♡', 'わたしのよ♡', 'お茶をどうぞ♡', 'お膝にいらっしゃい', 'むぅ……♡', 'よしよし♡', 'お世話します♡'],
    finish: '……では、ふたりで、ひとりじめにいたしましょう♡',
    chant: ['わたしのほうが、お上手です♡', 'あら、顔がゆるんだのは、わたしの番よ', 'むぅ……もう一度、勝負です', 'どちらの腕も、ほどけないわね♡', 'ご主人様、どちらがお好きですか？♡'],
    fx: [W('bust'), W('hand', 7), ST('dependent', 3)],
    mark: 'ふたりじめされ癖',
    event: {
      title: 'ふたりの、ひとりじめ',
      see: '「ご主人様は、わたしの……」「いいえ、この子は、わたしの」',
      tease: ['右の耳には、ていねいなささやき。左の耳には、甘いため息', '「お世話なら、負けません」……指先が、髪をすいていく', '「甘やかすなら、負けないわ」……胸もとに、頭を抱えこまれる'],
      peak: '「「……どちらでも、いいですよね？♡」」',
      after: '「おあいこです。……では、もう一回戦♡」',
      fx: [W('bust', 14), W('hand', 14)]
    }
  },
  // ---- 淫魔の繁華街 ----
  {
    id: 'tunedKiss', members: ['gyaruAlly', 'kissBunny'], name: '敏感投げキッス', attr: 'mouth', shapes: ['lips', 'star'], show: 'tunedKiss',
    ai: 'bait', climax: true, syn: ['breath', 'gaze'],
    intro: ['おにーさん、感度あげといたから♡ ……いっちゃって〜', 'まかせて♡ ……とっておきの、投げるね'],
    texts: ['びびびっ♡', 'ちゅっ♡', 'はい、もう一段〜', 'んー……ちゅっ♡', '効いてる効いてる♡', 'もういっかい♡', 'ウケる♡'],
    finish: 'キス一発で、とろけちゃった♡ ……ね、言ったとおりでしょ〜',
    chant: ['キス、あと何発もつかな〜♡', 'ちゅっ♡ ……あ、いまの効いた', '感度、下げてあげな〜い♡', 'つぎは、どこに投げよっかな♡', 'よけたら、もう一段あげるね〜♡'],
    fx: [{ at: 'start', do: 'density', n: 12 }, W('mouth'), ST('weakExposed', 2)],
    mark: '投げキッスで腰くだけの癖',
    event: {
      title: '一発勝負',
      see: '「キス一発で、おにーさんが負けるか、賭けよ♡」「のった♡」',
      tease: ['桃色の魔法が、耳の先から、つま先まで広がっていく', '「まだだよ？ ……投げるまねだけ♡」……それだけで、膝が折れる', '「はい、本番。……ん〜……」……飛んできた唇が、ゆっくり、近づいてくる'],
      peak: '「「ちゅっ♡ ……はい、一発〜♡」」',
      after: '「賭けになんないじゃん♡ ……どっちも、負けるほうに賭けてたし」',
      fx: [W('mouth', 21), { do: 'density', n: 20 }]
    }
  },
  // ---- 東洋の町 ----
  {
    id: 'footParlor', members: ['chinaAlly', 'pandaMaid'], name: '茶館の足つぼ', attr: 'foot', shapes: ['star', 'bubble'], show: 'footParlor',
    ai: 'ambush', climax: false, syn: ['soak', 'mend'],
    intro: ['はい、いらっしゃ〜い。……足つぼ、二名体制で〜す笑', 'お茶、飲んで待っててね。……足は、こっちに出して'],
    texts: ['ぐりっ♡', 'ふみふみ♡', 'ここ、胃のツボ〜', 'がまん、がまん', '痛い？ うそ〜笑', 'えらいえらい♡', 'はい、反対〜'],
    finish: 'はい、おしま〜い。……立てる？ 立てないか笑',
    chant: ['ぐりぐり〜♡', 'ふみ、ふみ♡', '足のうら、正直だね〜笑', 'お茶のおかわり、置いとくね', 'もう、歩いて帰れないね♡'],
    fx: [W('foot'), ST('footTamed', 3), ST('limp', 2)]
  },
  {
    id: 'whichDarling', members: ['loverAlly', 'yuFox'], name: '恋人は、どの子でしょう', attr: 'mouth', shapes: ['heart', 'paw'], show: 'whichDarling',
    ai: 'stalk', climax: true, syn: ['gaze', 'pincer'],
    intro: ['ダーリン。……わたしのこと、ちゃんと見分けられるよね？', 'ふふ。では、わたしたちが、みんなで恋人のふりをしましょう♡'],
    texts: ['こっちだよ♡', 'いいえ、こちら♡', 'ちりん♡', 'にゃ♡ ……にせもの？', 'ほんもの、どれ？', 'だきしめて？♡', 'はずれ♡'],
    finish: 'はずれ♡ ……恋人を間違えた罰、うけてもらうにゃ',
    chant: ['いまの子、わたしじゃないよ？', 'どの子の胸が、いちばんあたたかい？♡', 'ちりん♡ ……鈴は、ひとつだけ', '間違えるたびに、ひとり増えるの♡', 'むぅ……。ぜんぶ、わたしにすればいいのに'],
    fx: [{ at: 'start', do: 'clone', who: 1, n: 2 }, W('gaze'), ST('dreamFog', 3)],
    mark: '恋人を見分けられない癖',
    event: {
      title: '恋人あて',
      see: '「目をとじて、十数えて？ ……そのあいだに、まざるね♡」',
      tease: ['目をあけると、同じ笑顔が、いくつも並んでいる', '「わたしだよ？」「わたしだよ？」……どの腕も、同じようにあたたかい', '「ほら、早く選んで。……選ぶまで、みんなで抱きしめてるね♡」'],
      peak: '「「「せいかいは……ぜんぶ、恋人♡」」」',
      after: '「まちがえても、いいの。……もう、だれにも渡さないから」',
      fx: [W('gaze', 21), W('mouth', 14)]
    }
  },
  {
    id: 'jealousMassage', members: ['chinaAlly', 'loverAlly'], name: 'やきもち按摩', attr: 'hand', shapes: ['heart', 'dot'], show: 'jealousMassage',
    ai: 'bait', climax: false, syn: ['avenge', 'pincer'], jealous: true,
    intro: ['肩、もんだげる〜。……後ろの子、めっちゃ見てるけど笑', 'ダーリン？ ……その手、だれの？'],
    texts: ['もみもみ〜', 'むぅ……', 'ツボ、見っけ', '上書き♡', 'はいはい笑', 'ぎゅー♡', 'ゆるんだね〜'],
    finish: 'はい、まんなかで、ふにゃふにゃ〜。……取り合い、続けていいよ笑',
    chant: ['そこ、わたしがもむの……！', 'あは、力入りすぎ。……恋だね〜笑', 'ダーリン、こっちのほうが気持ちいいよね？', '前はわたし、後ろは猫ちゃんね〜', 'むぅぅ……もう一回、上書き♡'],
    fx: [W('hand'), W('tempt', 7), ST('limp', 2), ST('handLed', 2)]
  }
];
