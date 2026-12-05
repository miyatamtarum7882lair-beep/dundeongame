// File: src/data/girlCombos.js
// 女の子の組み合わせ（2026-11-28。docs/girls/combos.md）。2 人組・3 人組。ステージは問わない。
//   battle/combatGirlCombo.js が使う。組み合わせ技そのもの（カットイン・連撃・決め・連携拘束）は battle/combatCombo.js
//
// 項目
//   id・members（並び＝役。0 番が先導・前／1 番が本命・後ろ。3 人組は 3 人）
//   name・attr（演出の部位）・shapes（散る形）
//   ai：二人の動き方（pincer 挟み撃ち・bait 囮・guard 護衛・herd 追い込み・wave 波状・ambush 待ち伏せ）
//   invite：片方が湧いたとき、相方を連れてくる確率（ステージを問わない。省略：2 人組 0.35・3 人組 0.2）
//   climax：その技で我慢が尽きたら果てるか（false なら我慢 1 で止まる＝焦らし。そのぶんデバフが重い）
//   syn：そばにいるだけで効く相乗効果（data/enemySynergies.js の種類）
//   intro・texts・finish・chant：掛け合いの台詞（主人公はしゃべらない。女の子が気持ちを代わりに言う）
//   fx：技の効果（下の「効果」の並び）。at：'start'（連撃の前）・'hit'（一撃ごと）・'finish'（決め。省略時）
//   event：果てたときの専用イベント（climax のときだけ）。{ title, see, tease[], peak, after, fx }
//   mark：果てたときに刻まれる、その組の癖（永続デバフ。段ごとに、その組の技が強くなる）
//
// 効果（do）
//   status { id, turns }           一時状態（data/conditioning.js）
//   weak { id, pct }               永続デバフ「◯◯に弱い」を pct 進める（data/weaknesses.js）
//   meter { key, n, max }          その子のしくみの値（中毒・恋心・依存など）を n 進める
//   cage { hp, turns, drain }      二人でハートの檻（主人公のまわり 8 マスの結界）。中にいるあいだ、毎ターン我慢を drain ずつ
//   blind { turns }                目隠し：見通しが 1 マス
//   shrink { turns }               小さくされる（小さいあいだ、経験値・能力をまき散らしやすい）
//   spill { n, chance, piece, web } まき散らし：経験値を n つぶん（piece：技能も・web：ウェブのノードも）
//   pick { range }                 組の子が、まわりのこぼれを拾う（拾った子が育つ）
//   swallow { who, range }         その子が、まわりのこぼれた能力を飲み込む（ずっと戻らない）
//   expTo { who }                  この技で吸った経験値を、ぜんぶその子が浴びる（その子がよく育つ）
//   web { who, points }            その子のスキルウェブが大きく進む
//   power { who, mul }             その子が、その階のあいだ強くなる（吸う量 ×mul）
//   steal { goldPct }              お金を盗まれる（盗んだ子は、目の前で数えて見せる）
//   lure { who }                   その子が、すぐに誘ってくる（見せつけ）
//   earLock { who }                その子が、耳に吸い付く（耳拘束）
//   relay {}                       交代搾り：連携拘束を抜けた瞬間、相方がすぐに拘束し直す（1 回）
//   copy { from, to }              to の子が、from の子の得意技を、まねして撃つ
//   gold { pct }                   お金を払わされる
//   density { n }                  経験値が n 濃くなる
//   jealous（組の項目）             片方を叩くと、もう片方が嫉妬して強くなる（その階のあいだ）

// 専用イベントの文：「」で始まらない文は地の文なので、（）で囲む（画面は、括弧のついた文をそのまま出す）
const narr = (t) => (t && !/^[「（]/.test(t) ? `（${t}）` : t);
const P = (o) => ({
  invite: null, syn: [], fx: [], climax: false, ...o,   // invite：連れてくる確率（null なら balance.girlCombo.invite の pairChance・trioChance。2026-11-30）
  ...(o.event ? { event: { ...o.event, see: narr(o.event.see), tease: o.event.tease.map(narr), peak: narr(o.event.peak), after: narr(o.event.after) } } : {})
});
const W = (id, pct = 14) => ({ do: 'weak', id, pct });
const M = (key, n, max = 100) => ({ do: 'meter', key, n, max });
const ST = (id, turns) => ({ do: 'status', id, turns });

export const GIRL_COMBOS = [
  // ================= 2 人組 =================
  P({
    id: 'heartDuet', members: ['pleadBunny', 'loveBunny'], name: 'ハートの檻の二重奏', attr: 'bust', shapes: ['heart', 'heartLine'],
    ai: 'pincer', climax: true, syn: ['pincer', 'breath'],
    intro: ['ねえ、お願い……逃げないで？', 'わたしたちの檻の中に、いて♡'],
    texts: ['お願い♡', 'すき♡', 'もっと♡', '離れないで♡', 'ぎゅー♡', 'ずっと、ここ♡', 'わたしたちだけ見て♡'],
    finish: '檻の中なら、ずっといっしょ♡',
    chant: ['せーの、すき♡', 'お願い、ちょうだい♡', 'ふたりの檻で、ね♡'],
    fx: [{ at: 'start', do: 'cage', hp: 4, turns: 8, drain: 0.03 }, W('tempt'), M('pleadBunny.plead', 2, 5), M('loveBunny.love', 30), ST('dependent', 4)],
    mark: '檻の中の恋人癖',
    event: {
      title: '檻の中の告白',
      see: '「ねえ……もう、檻から出たくないでしょ？」',
      tease: ['「お願い、ずっとここにいて？」……おねだりバニーが、指をからめてくる', '「わたしのこと、好きって言って？」……両想いのバニーが、胸に抱きよせる', '「「……言えないなら、体で答えて♡」」'],
      peak: '「「好き、って……出しちゃった♡」」',
      after: '「これでもう、わたしたちの恋人だね♡」',
      fx: [M('loveBunny.love', 100), M('pleadBunny.plead', 5, 5), W('tempt', 21)]
    }
  }),
  P({
    id: 'backStain', members: ['witchSuccubus', 'backBunny'], name: '後ろで搾って、前を汚す', attr: 'hand', shapes: ['heart', 'dot'],
    ai: 'bait', climax: true, syn: ['taste', 'pincer'],
    intro: ['ほら、前を見て。……あたしの胸、見てなさい', '後ろは、わたしの手が、ぜんぶ♡'],
    texts: ['しこ……♡', 'ほら、前に出して♡', 'しゅっ、しゅっ♡', 'あたしにかけたいんでしょ？', 'がまん、できる？♡', 'もうすぐ、ね♡'],
    finish: '前の子に、ぜんぶ浴びせちゃった……♡',
    chant: ['後ろから、しこしこ♡', '前で、受けとめてあげる', 'せーの、どぴゅ♡'],
    fx: [{ at: 'hit', do: 'expTo', who: 0 }, W('hand'), ST('limp', 3), { do: 'power', who: 0, mul: 1.2 }],
    mark: '後ろから搾られ癖',
    event: {
      title: '媚薬の浴びせ',
      see: '「後ろから押さえてて。……ぜんぶ、あたしが浴びるから」',
      tease: ['背後のバニーが、両手でゆっくりとしごき上げる', '「我慢してる顔、かわいい♡ 前の子に、見られてるよ」', '「ほら、あたしの胸に……出しなさい」'],
      peak: '「あはっ……自分の経験値で、あたしがどろどろ♡」',
      after: '「これ、ぜんぶ媚薬にして、あとで飲ませてあげる」',
      fx: [{ do: 'web', who: 0, points: 60 }, { do: 'power', who: 0, mul: 1.35 }, W('hand', 21)]
    }
  }),
  P({
    id: 'bustPrison', members: ['bustOnee', 'bustSuccubus'], name: '前後のおっぱい牢獄', attr: 'bust', shapes: ['heart', 'bubble'],
    ai: 'pincer', climax: true, syn: ['soft', 'pincer'],
    intro: ['前から、ぱふっ♡', '後ろからも、むにゅぅ♡'],
    texts: ['むにゅ♡', 'ぱふっ♡', '前から♡', '後ろから♡', '溺れちゃえ♡', '息、できる？♡', 'おっぱいだけ見てて♡'],
    finish: '前も後ろも、おっぱい……もう、なしじゃだめね♡',
    chant: ['せーの、ぱふっ♡', 'ぎゅ～っ♡', '挟んで、しぼって♡'],
    fx: [M('bustSuccubus.addict', 35), W('bust'), ST('limp', 3)],
    mark: 'おっぱい牢獄の癖',
    event: {
      title: 'おっぱい負けの宣告',
      see: '「顔、真っ赤……もう、おっぱいのことしか考えられないのね」',
      tease: ['前からも後ろからも、柔らかさに押しつぶされる', '「ほら、言っていいのよ。おっぱいに負けました、って」', '「言えないの？ じゃあ、体に言わせてあげる♡」'],
      peak: '「「はい、おっぱい負け……♡」」',
      after: '「これからは、胸を見るたびに思い出すわね♡」',
      fx: [M('bustSuccubus.addict', 100), W('bust', 21), W('bustSlave', 10)]
    }
  }),
  P({
    id: 'blindBreath', members: ['nigiIdol', 'pinkBreathImp'], name: '目隠しの吐息', attr: 'mouth', shapes: ['heartLine', 'bubble'],
    ai: 'guard', climax: false, syn: ['breath', 'gaze'],
    intro: ['だーれだ♡ ……手、離してあげない', '見えないあいだに、ふぅ～っ♡'],
    texts: ['ふぅ～♡', 'どこ吸われてるか、わかる？', 'ぎゅっ（手を握る）', 'はぁ……♡', '見えないと、敏感だね', 'ふーっ♡'],
    finish: '見えないまま、とろけちゃったね♡',
    chant: ['だーれだ♡', 'ふぅ～っ♡', '手、離さないよ♡'],
    fx: [{ at: 'start', do: 'blind', turns: 4 }, W('mouth', 21), ST('dreamFog', 5)]
  }),
  P({
    id: 'tripSit', members: ['soleImp', 'bigHipBunny'], name: '足払いと尻敷き', attr: 'hip', shapes: ['heart', 'star'],
    ai: 'herd', climax: true, syn: ['hunt', 'pincer'],
    intro: ['えいっ、足払い♡', '転んだところに……どすんっ♡'],
    texts: ['どすん♡', 'ぐりぐり♡', 'にゅっこにゅっこ♡', '重い？♡', '動けないね♡', '足の裏も、ほら♡'],
    finish: '座布団のできあがり♡',
    chant: ['せーの、どすん♡', 'ぐりぐり～♡', '足でもほぐしてあげる♡'],
    fx: [{ at: 'start', do: 'status', id: 'charmed', turns: 2 }, W('hip'), W('foot', 7), M('soleImp.loose', 30), M('bigHipBunny.craze', 30)],
    mark: '尻敷かれ癖',
    event: {
      title: '座布団にされる',
      see: '「動けないね♡ ……じゃあ、このまま」',
      tease: ['大きなお尻に座られたまま、足の裏で胸をほぐされる', '「顔、お尻の下でとろけてる♡」', '「ほら、座布団は、おとなしく出すの」'],
      peak: '「「お尻の下で、ぴゅっ♡」」',
      after: '「次も、座布団になりにきてね♡」',
      fx: [W('hip', 21), { do: 'spill', n: 2 }]
    }
  }),
  P({
    id: 'danceBait', members: ['fallenDancer', 'thiefChan'], name: '踊りの囮', attr: 'hip', shapes: ['star', 'heart'],
    ai: 'bait', climax: false, syn: ['gaze', 'hunt'],
    intro: ['ほら、こっち見て♡ 腰、揺らしてあげる', '……見とれてるあいだに、後ろ、もーらい♡'],
    texts: ['ふりふり♡', 'つかまえた♡', '見とれてた？', 'ちょろいなぁ♡', 'まだ、こっち見てる♡', 'カモ、決定♡'],
    finish: '前で見とれて、後ろで盗まれて……かわいいカモ♡',
    chant: ['ふりふり♡', '後ろから、ぎゅっ♡', 'よそ見、だーめ♡'],
    fx: [M('thiefChan.kamo', 25), M('fallenDancer.fever', 25), W('gaze', 21), ST('gazeLocked', 4)]
  }),
  P({
    id: 'stealUse', members: ['nekoMaid', 'hipThief'], name: '盗んで、使う', attr: 'hand', shapes: ['star', 'heart'],
    ai: 'wave', climax: false, syn: ['hunt', 'taste'],
    intro: ['にゃ～♡ そのお財布、いただきにゃ', 'お尻で気を引いてるうちにね♡'],
    texts: ['すりっ♡', 'にゃっ♡', 'ほら、こっち♡', 'もーらい♡', '数えてみる？♡', 'これで、何しよっか♡'],
    finish: 'きみのお金で、きみを買っちゃった♡',
    chant: ['にゃ～♡', 'お尻で、ぎゅっ♡', 'もっと出して♡'],
    fx: [{ do: 'steal', goldPct: 0.25 }, ST('handLed', 4), W('hand', 21)]
  }),
  P({
    id: 'drunkPamper', members: ['meltBunny', 'sweetOnee'], name: 'とろけさせて、甘やかす', attr: 'hand', shapes: ['bubble', 'heart'],
    ai: 'guard', climax: true, syn: ['mend', 'breath'],
    intro: ['とろ～ん……お尻、熱いでしょ？', 'よしよし、とろけちゃったね♡ 甘えていいのよ'],
    texts: ['とろ～♡', 'よしよし♡', 'ふわふわ？', 'いい子いい子♡', 'もう一杯♡', 'お顔、ゆるゆる♡'],
    finish: 'とろけて甘えて、もう立てないね♡',
    chant: ['よしよし♡', 'とろ～ん♡', '甘えて、出しちゃお♡'],
    fx: [M('meltBunny.melt', 40), M('sweetOnee.relief', 30), ST('limp', 4), W('hand')],
    mark: 'とろけ甘え癖',
    event: {
      title: 'とろけきって膝枕',
      see: '「あらあら、もう起きられないのね。……膝、貸してあげる」',
      tease: ['甘やかしお姉さんの膝枕で、頭をなでられる', 'とろけバニーのお尻の熱で、体の芯までとろける', '「出したいって、顔に書いてあるわよ……いい子ね」'],
      peak: '「「はい、よしよし……ぴゅってしちゃった♡」」',
      after: '「とろけがさめても、甘えにきていいのよ」',
      fx: [M('meltBunny.melt', 100), W('afterglow', 14)]
    }
  }),
  P({
    id: 'tinyPillow', members: ['shrinkWitch', 'clingBunny'], name: 'ちいさな抱き枕', attr: 'bust', shapes: ['heart', 'star'],
    ai: 'pincer', climax: true, syn: ['pincer', 'soft'],
    intro: ['ちっちゃくなぁれ♡', 'わぁ、ちっちゃい！ 抱き枕にしちゃお♡'],
    texts: ['ぎゅ～♡', 'ちっちゃ～い♡', 'こぼれてるよ？', 'むにゅ♡', '離してあげない♡', 'ぽろぽろ♡'],
    finish: '小さい体から、いっぱいこぼれちゃったね♡',
    chant: ['ぎゅ～っ♡', 'ちっちゃくなぁれ♡', 'もっとこぼして♡'],
    fx: [{ at: 'start', do: 'shrink', turns: 6 }, { at: 'hit', do: 'spill', n: 1, chance: 0.5 }, ST('limp', 4), W('bust')],
    mark: '抱き枕にされ癖',
    event: {
      title: '抱き枕のまま',
      see: '「ちっちゃいから、胸の谷間にすっぽり♡」',
      tease: ['くっつきバニーの胸に、小さな体ごと抱きしめられる', '「ほら、こぼれてる。経験値も、技も、ぜんぶ」', '「小さいままで、出しちゃえ♡」'],
      peak: '「「ちっちゃいのに、こんなに……♡」」',
      after: '「床、きみのでいっぱい。拾うの、手伝わないよ？」',
      fx: [{ do: 'spill', n: 4, piece: true }]
    }
  }),
  P({
    id: 'thighHipRelay', members: ['thighBunny', 'hipOnee'], name: '太ももとお尻の交代', attr: 'hip', shapes: ['heart', 'ribbon'],
    ai: 'wave', climax: true, syn: ['revive', 'power'],
    intro: ['太ももで、はさんであげる♡', 'ほどけたら、次はわたしのお尻ね'],
    texts: ['むちっ♡', '交代♡', 'ぎゅっ♡', 'まだまだ♡', '休ませないわよ', 'はい、もう一回♡'],
    finish: '交代しながら、しぼりきり♡',
    chant: ['むちっ♡', 'はい、交代♡', '休ませない♡'],
    fx: [{ do: 'relay' }, W('hip'), W('foot', 7)],
    mark: '交代で搾られ癖',
    event: {
      title: '交代でしぼりきり',
      see: '「逃げようとしたの？ ……じゃあ、次はわたし」',
      tease: ['太ももがほどけた瞬間、お尻が落ちてくる', '「ほら、休む間なんて、あげない」', '「交代、交代……もう、出すしかないわね」'],
      peak: '「「交代のあいだに、ぴゅっ♡」」',
      after: '「次は、どっちで出したい？」',
      fx: [W('hip', 14), W('foot', 14)]
    }
  }),
  P({
    id: 'loveJealous', members: ['loveBunny', 'pamperOnee'], name: '恋とひとりじめ', attr: 'bust', shapes: ['heart', 'heartLine'],
    ai: 'pincer', climax: true, syn: ['avenge', 'guard'], jealous: true,
    intro: ['この人は、わたしの彼氏なの！', 'あら、わたしにしか甘えられない子よ？'],
    texts: ['わたしの♡', 'わたしのよ♡', 'こっち向いて♡', 'こっちでしょ？', 'すき♡', 'ひとりじめ♡'],
    finish: 'どっちも選べないなら……ふたりで、ね♡',
    chant: ['わたしの♡', 'いいえ、わたしの♡', '取り合いっこ♡'],
    fx: [M('loveBunny.love', 30), M('pamperOnee.depend', 30), W('bust'), ST('dependent', 4)],
    mark: '取り合われ癖',
    event: {
      title: '取り合いの果て',
      see: '「「どっちが好きか、体に聞いてあげる」」',
      tease: ['左右から腕を引かれ、胸に押しつけられる', '「わたしのほうで、出すよね？」「いいえ、わたしの膝の上よ」', '「「……ずるい。じゃあ、いっしょに♡」」'],
      peak: '「「ふたりのもの、だね♡」」',
      after: '「次は、ちゃんと選んでね？ ……選べないくせに♡」',
      fx: [M('loveBunny.love', 100), M('pamperOnee.depend', 100), W('bust', 14)]
    }
  }),
  P({
    id: 'pleadDuet', members: ['pleadBunny', 'nekoMaid'], name: 'おねだりの二重奏', attr: 'hand', shapes: ['heart', 'star'],
    ai: 'wave', climax: false, syn: ['taste', 'hunt'],
    intro: ['ねえ、ちょうだい？', 'にゃ～、わたしにもちょうだい♡'],
    texts: ['ちょうだい♡', 'にゃ♡', 'もうひとつ♡', 'いいでしょ？', 'お願い♡', 'ありがとにゃ♡'],
    finish: '断れないの、知ってるよ♡',
    chant: ['ちょうだい♡', 'にゃ～♡', 'もっと♡'],
    fx: [{ do: 'steal', goldPct: 0.2 }, { do: 'lure', who: 0 }, W('tempt', 21)]
  }),
  P({
    id: 'sweetMist', members: ['pinkBreathImp', 'peachGal'], name: '甘い匂いのもや', attr: 'mouth', shapes: ['bubble', 'heart'],
    ai: 'ambush', climax: false, syn: ['breath', 'taste'],
    intro: ['はぁ～……もや、広げちゃお♡', 'あたしの匂いも、まぜちゃお～♡'],
    texts: ['はぁ～♡', 'くんくん♡', '甘いでしょ？', 'もや、濃いね♡', 'とろとろ♡', '吸って、吸って♡'],
    finish: '甘いもやの中で、とけちゃえ♡',
    chant: ['はぁ～♡', 'いい匂い♡', '吸って♡'],
    fx: [M('peachGal.melt', 30), ST('dreamFog', 5), W('mouth', 21), { do: 'density', n: 60 }]
  }),
  P({
    id: 'judgeRecord', members: ['fallenSister', 'jitoMaid'], name: '審判と記録', attr: 'foot', shapes: ['star', 'heart'],
    ai: 'guard', climax: true, syn: ['power', 'gaze'],
    intro: ['審判の時間です。……数えましょう', '記録いたします。お見苦しい顔も、すべて'],
    texts: ['さん♡', '記録♡', 'に♡', '見ておりますよ', 'いち……♡', '踏んで差し上げます'],
    finish: '審判、確定。……記録にも、残りました',
    chant: ['数えます', '記録します', '踏みます♡'],
    fx: [M('fallenSister.count', -1, 10), M('jitoMaid.watch', 1, 5), W('count'), W('foot', 7)],
    mark: '審判の記録癖',
    event: {
      title: '記録された審判',
      see: '「最後の数え。……メイドさん、記録を」',
      tease: ['「さん……に……」シスターの声に合わせて、足で踏まれる', '「表情、しっかり記録しております」', '「いち。……はい、どうぞ」'],
      peak: '「「ぜろ。……記録、完了です」」',
      after: '「この記録、次に会ったときに読み上げますね」',
      fx: [W('count', 14), W('foot', 14)]
    }
  }),
  P({
    id: 'lipRain', members: ['kissBunny', 'kissDevil'], name: '唇の雨', attr: 'mouth', shapes: ['lips', 'heart'],
    ai: 'guard', climax: false, syn: ['gaze', 'breath'],
    intro: ['ちゅっ♡ 投げちゃお～', 'あたしの印も、つけてあげる♡'],
    texts: ['ちゅっ♡', 'ちゅぅ♡', '跡、増えたね♡', 'ほっぺ♡', '首すじ♡', '耳も、もーらい♡'],
    finish: '唇の跡で、いっぱい♡ ……耳、いただきます',
    chant: ['ちゅっ♡', 'ちゅぅ♡', 'もっと、跡つけよ♡'],
    fx: [M('kissBunny.lips', 2, 5), M('kissDevil.mark', 2, 5), { do: 'earLock', who: 0 }, W('mouth', 21)]
  }),
  P({
    id: 'backFront', members: ['kissBunny', 'backBunny'], name: '背中に胸、前に唇', attr: 'mouth', shapes: ['lips', 'heart'],
    ai: 'bait', climax: false, syn: ['pincer', 'gaze'],
    intro: ['こっち見て、おにーさん♡ ちゅっ♡', '……背中、がら空き♡ むにゅ'],
    texts: ['ちゅっ♡', 'むにゅ♡', '前と後ろ、どっち？', 'ちゅぅ♡', 'ぎゅー♡', '力、抜けてきた♡'],
    finish: '前を見てたら、後ろから。……ずるいでしょ♡',
    chant: ['ちゅっ♡', '後ろから、むにゅ♡', 'どっち向いてもだめ♡'],
    fx: [ST('limp', 3), W('hand', 21), { do: 'earLock', who: 0 }]
  }),
  P({
    id: 'deadEndHips', members: ['hipThief', 'bigHipBunny'], name: '行き止まりのお尻', attr: 'hip', shapes: ['heart', 'star'],
    ai: 'herd', climax: true, syn: ['hunt', 'pincer'],
    intro: ['こっちこっち～♡ 行き止まりだよ', 'じゃあ、壁とお尻で、はさんじゃお♡'],
    texts: ['むぎゅ♡', 'どすん♡', '逃げ道ないね♡', 'ぐりぐり♡', '壁、冷たい？', 'お尻はあったかいよ♡'],
    finish: '壁とお尻で、ぺちゃんこ♡',
    chant: ['むぎゅ♡', '壁に、ぐいっ♡', 'はさんで、ぐりぐり♡'],
    fx: [ST('charmed', 2), W('hip'), M('bigHipBunny.craze', 40)],
    mark: '行き止まり癖',
    event: {
      title: '行き止まりで、ぺちゃんこ',
      see: '「もう、どこにも逃げられないね♡」',
      tease: ['行き止まりの壁に、二つのお尻で押しつけられる', '「お尻、すき？ ……顔に書いてある♡」', '「ほら、壁ドンならぬ、お尻ドン♡」'],
      peak: '「「お尻のあいだで、ぴゅっ♡」」',
      after: '「行き止まりを見るたびに、思い出してね♡」',
      fx: [W('hip', 21)]
    }
  }),
  P({
    id: 'pamperRelay', members: ['pamperOnee', 'sweetOnee'], name: '依存の二人', attr: 'hand', shapes: ['heart', 'bubble'],
    ai: 'wave', climax: true, syn: ['mend', 'revive'],
    intro: ['いい子ね、こっちにいらっしゃい', '疲れたら、次はわたしの番よ♡'],
    texts: ['よしよし♡', 'えらいね♡', '交代♡', 'もう大丈夫', '甘えて♡', 'わたしたちだけで、いいの'],
    finish: 'もう、わたしたちがいないとだめね♡',
    chant: ['よしよし♡', 'はい、交代♡', '甘えて、出して♡'],
    fx: [{ do: 'relay' }, M('pamperOnee.depend', 30), M('sweetOnee.relief', 30), ST('dependent', 5), W('hand'), W('afterglow', 7)],
    mark: '甘やかし漬けの癖',
    event: {
      title: '甘やかし漬け',
      see: '「もう、がんばらなくていいのよ」',
      tease: ['ひとりじめのお姉さんの胸と、甘やかしお姉さんの手に、交互に包まれる', '「ほかの子のところなんて、行かないわよね？」', '「いい子……ぜんぶ、ここで出していいのよ」'],
      peak: '「「はい、よくできました♡」」',
      after: '「つらくなったら、いつでも帰ってらっしゃい」',
      fx: [M('pamperOnee.depend', 100), M('sweetOnee.relief', 100), W('afterglow', 14)]
    }
  }),
  P({
    id: 'sleepEar', members: ['bustOnee', 'twinAngel'], name: '眠らせて、耳', attr: 'bust', shapes: ['bubble', 'lips'],
    ai: 'pincer', climax: true, syn: ['breath', 'soft'],
    intro: ['ねんねしましょうね……おっぱいの中で', '眠ったら、耳はわたしのもの♡'],
    texts: ['ねんね♡', 'ふぅ～♡', 'むにゅ♡', 'ちゅぷ♡', 'すやすや♡', 'いい子♡'],
    finish: '夢の中で、耳までとろとろ♡',
    chant: ['ねんね♡', 'ふぅ～♡', '夢の中で、出そうね♡'],
    fx: [ST('charmed', 2), M('bustOnee.amae', 30), { do: 'earLock', who: 1 }, W('ear')],
    mark: '眠り耳癖',
    event: {
      title: '夢の中の耳キス',
      see: '「寝ちゃった……♡ じゃあ、耳、いただきます」',
      tease: ['おっぱいの中で、まぶたが重くなる', '眠ったまま、耳の中までちゅぷちゅぷと舐められる', '「起きなくていいよ。夢の中で出して♡」'],
      peak: '「「おやすみ……ぴゅっ♡」」',
      after: '「起きたら、耳だけおぼえてるよ♡」',
      fx: [W('ear', 21)]
    }
  }),
  P({
    id: 'copyBeam', members: ['traineeSuccubus', 'sexyBunny'], name: 'まねっこビーム', attr: 'bust', shapes: ['star', 'heart'],
    ai: 'guard', climax: false, syn: ['power', 'gaze'],
    intro: ['先輩、見ててください……！', 'いいわ。わたくしの技、まねしてごらんなさい'],
    texts: ['えいっ♡', 'こうですか？', 'お上手ですわ', 'もっと胸を張って', 'できた……♡', 'ビーム♡'],
    finish: '先輩の技、覚えちゃいました♡',
    chant: ['えいっ♡', 'まねっこ♡', 'ビーム♡'],
    fx: [{ do: 'copy', from: 1, to: 0 }, M('traineeSuccubus.conf', 30), W('bust', 21)]
  }),
  P({
    id: 'gooPotion', members: ['gooGirl', 'witchSuccubus'], name: '粘液の媚薬', attr: 'mouth', shapes: ['bubble', 'heart'],
    ai: 'ambush', climax: true, syn: ['taste', 'soak'],
    intro: ['……とろ、とろ', 'その粘液、媚薬にしてあげる♡'],
    texts: ['とろ……', 'ぬるっ♡', '溶けてく♡', 'れろぉ……', '中まで♡', 'しみこむ♡'],
    finish: '粘液ごと、媚薬漬け♡',
    chant: ['とろ……', 'れろぉ♡', 'しみこんで♡'],
    fx: [ST('weakExposed', 4), W('mouth')],
    mark: '媚薬の粘液癖',
    event: {
      title: '媚薬の粘液漬け',
      see: '「……つかまえた。もう、ぬけない」',
      tease: ['黒い粘液が、体を足元から包んでいく', 'ウィッチの唾液が垂れて、粘液が桃色に光る', '「自分の力が溶けてくの、気持ちいいでしょ？」'],
      peak: '「「とろけて、ぜんぶ……♡」」',
      after: '「……おいしかった。また、こぼして」',
      fx: [{ do: 'spill', n: 2, piece: true, web: true }, { do: 'swallow', who: 0, range: 4 }, { do: 'web', who: 1, points: 40 }]
    }
  }),
  P({
    id: 'hypnoBell', members: ['hypnoSister', 'fallenSister'], name: '催眠の鐘', attr: 'bust', shapes: ['star', 'heartLine'],
    ai: 'guard', climax: true, syn: ['gaze', 'power'],
    intro: ['ペンダントを見て……ゆらゆら', '鐘の音に合わせて。……さん'],
    texts: ['ゆらゆら♡', 'カーン……', '見て……', 'に……', '何も考えないで', 'いち……'],
    finish: '鐘の音で、自分から……ね♡',
    chant: ['ゆらゆら', 'カーン……', '自分から、どうぞ♡'],
    fx: [M('hypnoSister.hypno', 40), W('count', 7), ST('gazeLocked', 4)],
    mark: '鐘の催眠癖',
    event: {
      title: '鐘の音で自分から',
      see: '「もう、目が離せませんね。……鐘が鳴ったら、どうするか分かりますね？」',
      tease: ['胸のペンダントが揺れるたび、頭が白くなる', '「カーン……」鐘の音に、体が勝手に応える', '「さあ、自分から……差し出しなさい」'],
      peak: '「「カーン……♡」」',
      after: '「鐘の音を聞くたびに、思い出しますよ」',
      fx: [M('hypnoSister.hypno', 100), W('tempt', 21)]
    }
  }),
  P({
    id: 'watchedCling', members: ['plumpGal', 'clingBunny'], name: '特等席の行き止まり', attr: 'bust', shapes: ['heart', 'star'],
    ai: 'herd', climax: true, syn: ['gaze', 'guard'],
    intro: ['ほら、捕まえてて～。あたし、特等席で見てるから♡', 'うん！ ぎゅ～って、離さない♡'],
    texts: ['ぎゅ～♡', '見てるよ～♡', '顔、ゆるい♡', 'むにゅ♡', 'もっと見せて♡', 'かわいい顔～♡'],
    finish: '見られながら、とろとろ～♡',
    chant: ['ぎゅ～♡', '見てるよ♡', 'もっと♡'],
    fx: [M('plumpGal.thrill', 30), W('gaze'), ST('limp', 3)],
    mark: '見物され癖',
    event: {
      title: '見られながら',
      see: '「ねえねえ、出すとこ、ちゃんと見せて？」',
      tease: ['くっつきバニーに腕ごと胸に挟まれて、動けない', 'むちむちギャルが、目の前で頬杖をついて見ている', '「あ、いまの顔いい～♡ もうすぐでしょ？」'],
      peak: '「「見ちゃった♡」」',
      after: '「次も、特等席で見せてね～♡」',
      fx: [W('gaze', 21)]
    }
  }),
  P({
    id: 'secretHands', members: ['twinDevil', 'nigiIdol'], name: '意地悪なないしょ話', attr: 'hand', shapes: ['heartLine', 'heart'],
    ai: 'pincer', climax: false, syn: ['pincer', 'breath'],
    intro: ['ないしょ話、しよっか。……命令は、逆だよ？', 'じゃあ、手はつないだままね♡'],
    texts: ['こっち……じゃなくて♡', 'にぎにぎ♡', 'ないしょ♡', '逆だってば♡', '手、離さない♡', 'ばーか♡'],
    finish: '命令もできないし、手も離せない♡',
    chant: ['ないしょ♡', 'にぎにぎ♡', '逆だよ♡'],
    fx: [ST('handLed', 4), M('twinAngel.train', 20), W('hand', 21)]
  }),
  P({
    id: 'vipService', members: ['casinoBunny', 'sexyBunny'], name: 'VIP のおもてなし', attr: 'bust', shapes: ['star', 'heart'],
    ai: 'guard', climax: true, syn: ['power', 'guard'],
    intro: ['VIP のお客さまには、特別なおもてなしを', 'わたくしの胸で、お相手いたしますわ'],
    texts: ['いかが？', 'むにゅ♡', 'お代は……', 'こちらで♡', 'ベットなさいます？', 'お支払いを♡'],
    finish: 'お代は、胸で頂戴いたしました♡',
    chant: ['ベット♡', 'むにゅ♡', 'お支払いを♡'],
    fx: [{ do: 'gold', pct: 0.3 }, W('bust')],
    mark: 'VIP 癖',
    event: {
      title: 'お支払いは胸で',
      see: '「お手持ちが足りないようですね。……では、体でお支払いを」',
      tease: ['二人の胸に、左右から挟まれる', '「チップは、こちらに出していただけます？」', '「ほら、もう少しで精算ですわ」'],
      peak: '「「お支払い、確かに♡」」',
      after: '「またのお越しを、お待ちしております」',
      fx: [{ do: 'gold', pct: 0.3 }, W('bust', 14)]
    }
  }),
  P({
    id: 'tinyGuest', members: ['shrinkWitch', 'bigHipBunny'], name: 'ちいさなお客さま', attr: 'hip', shapes: ['heart', 'star'],
    ai: 'herd', climax: true, syn: ['pincer', 'hunt'],
    intro: ['ちっちゃくなぁれ♡', 'ちっちゃいお客さま、いらっしゃ～い♡ どすん♡'],
    texts: ['どすん♡', 'ちっちゃ♡', 'こぼれた♡', 'つぶれちゃう？', 'ぐりぐり♡', 'ぽろぽろ♡'],
    finish: 'お尻の下で、ぜんぶこぼれちゃった♡',
    chant: ['どすん♡', 'ちっちゃくなぁれ♡', 'もっとこぼして♡'],
    fx: [{ at: 'start', do: 'shrink', turns: 6 }, { at: 'hit', do: 'spill', n: 1, chance: 0.6 }, W('hip')],
    mark: 'お尻の下の小人癖',
    event: {
      title: 'お尻の下でこぼす',
      see: '「ちっちゃいから、すっぽり入っちゃう♡」',
      tease: ['小さな体が、大きなお尻の下に埋もれる', '「動くたびに、ぽろぽろこぼれてる♡」', '「ほら、出しちゃえ。床にぜんぶ♡」'],
      peak: '「「お尻の下で、ぴゅっ♡」」',
      after: '「こぼれたの、ぜんぶもらっちゃおっと」',
      fx: [{ do: 'spill', n: 5, piece: true }]
    }
  }),
  P({
    id: 'stompPotion', members: ['soleImp', 'witchSuccubus'], name: '踏みこぼしの媚薬', attr: 'foot', shapes: ['heart', 'dot'],
    ai: 'herd', climax: true, syn: ['taste', 'soak'],
    intro: ['にゅっこにゅっこ♡ ほら、こぼれた', 'こぼれた雫、媚薬にしてあげる♡'],
    texts: ['にゅっこ♡', 'ぽたっ♡', 'れろぉ……', 'こぼれた♡', 'ほらまた♡', '拾わないの？'],
    finish: '自分の雫で、とろとろ♡',
    chant: ['にゅっこ♡', 'ぽたっ♡', 'もっとこぼして♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.7 }, M('soleImp.loose', 30), W('foot')],
    mark: '踏みこぼし癖',
    event: {
      title: 'こぼれた自分の上で',
      see: '「見て、床。ぜんぶ、きみの経験値だよ」',
      tease: ['こぼれた雫の上に押し倒され、足の裏でほぐされる', '「媚薬になった自分の経験値、しみてくるでしょ？」', '「ほら、もっとこぼして……ここで出しちゃえ♡」'],
      peak: '「「自分の雫の上で、ぴゅっ♡」」',
      after: '「こぼれ癖、ついちゃったね♡」',
      fx: [{ do: 'spill', n: 4 }, W('spillHabit', 100)]
    }
  }),
  P({
    id: 'spillPick', members: ['thiefChan', 'nekoMaid'], name: 'こぼれ拾い', attr: 'hand', shapes: ['star', 'heart'],
    ai: 'wave', climax: false, syn: ['hunt', 'taste'],
    intro: ['ちょっと揺すったら、ほら、こぼれた♡', 'にゃ！ 拾うの、得意にゃ♡'],
    texts: ['すりっ♡', 'ぽろっ♡', 'もーらい♡', 'にゃっ♡', 'これも♡', 'ごちそうさまにゃ♡'],
    finish: 'こぼれた技も、ぜんぶ拾っちゃった♡',
    chant: ['すりっ♡', 'ぽろっ♡', '拾うにゃ♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.5, piece: true }, { do: 'pick', range: 4 }, W('hand', 21)]
  }),
  P({
    id: 'drunkDance', members: ['meltBunny', 'fallenDancer'], name: 'とろけの舞でばらまく', attr: 'hip', shapes: ['star', 'bubble'],
    ai: 'bait', climax: false, syn: ['gaze', 'breath'],
    intro: ['とろ～ん……いっしょに踊ろ？', 'とろけたまま、腰を振って♡'],
    texts: ['くるっ♡', 'とろ～♡', 'こぼれてる♡', 'ふりふり♡', 'ゆらゆら♡', 'ばらまいちゃえ♡'],
    finish: '踊るたびに、ぽろぽろ♡',
    chant: ['くるっ♡', 'ふりふり♡', 'こぼして♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.5 }, M('meltBunny.melt', 30), M('fallenDancer.fever', 30), W('hip', 21)]
  }),
  P({
    id: 'tinyAll', members: ['shrinkWitch', 'soleImp'], name: '小さな体から、ぜんぶ', attr: 'foot', shapes: ['heart', 'dot'],
    ai: 'herd', climax: true, syn: ['taste', 'pincer'],
    intro: ['ちっちゃくなぁれ♡', 'ちっちゃいと、足で全部ふめちゃう♡'],
    texts: ['ふみっ♡', 'ぽろっ♡', 'ちっちゃ♡', 'にゅっこ♡', '技もこぼれた♡', 'ぜーんぶ♡'],
    finish: '小さな体から、ぜんぶこぼれちゃう♡',
    chant: ['ふみっ♡', 'ちっちゃくなぁれ♡', 'ぜんぶ出して♡'],
    fx: [{ at: 'start', do: 'shrink', turns: 6 }, { at: 'hit', do: 'spill', n: 1, chance: 0.6, piece: true }, W('foot')],
    mark: '小さくこぼす癖',
    event: {
      title: 'ぜんぶ、こぼれる',
      see: '「足の裏で、ころころ転がしてあげる♡」',
      tease: ['小さな体を、足の裏でころころ転がされる', '「ほら、技も、ウェブも、こぼれてるよ」', '「もう、からっぽになっちゃえ♡」'],
      peak: '「「ぜーんぶ、ぴゅっ♡」」',
      after: '「床がきらきら。……ぜんぶ、きみのだったんだよ？」',
      fx: [{ do: 'spill', n: 5, piece: true, web: true }, W('spillHabit', 100)]
    }
  }),
  P({
    id: 'gooSwallow', members: ['gooGirl', 'hipThief'], name: 'こぼれを飲み込む', attr: 'mouth', shapes: ['bubble', 'star'],
    ai: 'ambush', climax: false, syn: ['hunt', 'soak'],
    intro: ['お尻でゆすって、こぼしちゃお♡', '……こぼれたの、ぜんぶ、飲む'],
    texts: ['ゆさゆさ♡', 'こくん……', 'ぽろっ♡', 'ごくん', 'もっと♡', '……おいしい'],
    finish: 'こぼれた技は、もう粘液の中……♡',
    chant: ['ゆさゆさ♡', 'こくん', 'もっと♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.6, piece: true }, { do: 'swallow', who: 0, range: 5 }, W('mouth', 21)]
  }),

  P({
    id: 'jackpotSpill', members: ['casinoBunny', 'hipThief'], name: '総取りのばらまき', attr: 'bust', shapes: ['star', 'heart'],
    ai: 'bait', climax: false, syn: ['hunt', 'taste'],
    intro: ['賭け金は、あなたの経験値で♡', 'こぼれたチップは、あたしが拾うね♡'],
    texts: ['ベット♡', 'じゃらっ♡', 'ばらまき♡', 'もーらい♡', '総取り♡', 'まだ賭ける？'],
    finish: 'テーブルの上は、ぜんぶハウスのもの♡',
    chant: ['ベット♡', 'じゃらっ♡', 'もーらい♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.6, piece: true }, { do: 'pick', range: 5 }, { do: 'gold', pct: 0.1 }, W('bust', 21)]
  }),
  P({
    id: 'peachRain', members: ['peachGal', 'bigHipBunny'], name: 'お尻の雨', attr: 'hip', shapes: ['heart', 'dot'],
    ai: 'pincer', climax: true, syn: ['pincer', 'soak'],
    intro: ['ももの嵐、いっくよ～♡', '大きなお尻も、降ってくるよ♡'],
    texts: ['ぶるんっ♡', 'どすっ♡', 'ぽろっ♡', 'ふりふり♡', 'こぼれた♡', 'もう一回♡'],
    finish: 'お尻の雨で、ぜんぶ飛び散っちゃった♡',
    chant: ['ぶるんっ♡', 'どすっ♡', 'こぼして♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.7 }, M('bigHipBunny.craze', 30), W('hip')],
    mark: 'お尻の雨に打たれる癖',
    event: {
      title: 'お尻の雨の下で',
      see: '「前からももが、後ろから大きなお尻が……降ってくるよ♡」',
      tease: ['前後から、お尻がかわるがわる落ちてくる', '「落ちるたびに、ぽろぽろこぼれてる♡」', '「床、きみの経験値で水たまりだね」'],
      peak: '「「お尻の雨で、ぴゅっ♡」」',
      after: '「こぼれた分は、二人で山分け♡」',
      fx: [{ do: 'spill', n: 5, piece: true }, { do: 'pick', range: 6 }, W('hip', 21)]
    }
  }),
  P({
    id: 'backGoo', members: ['backBunny', 'gooGirl'], name: '背中で搾って、粘液で受ける', attr: 'hand', shapes: ['bubble', 'heartLine'],
    ai: 'pincer', climax: false, syn: ['pincer', 'soak'],
    intro: ['うしろから、しごいてあげる♡', '……こぼれたの、ぜんぶ受け止める'],
    texts: ['しこっ♡', 'とろ……', 'ぽろっ♡', 'こくん', 'まだ出る♡', '……ごくん'],
    finish: 'こぼれた技は、もう粘液の中……♡',
    chant: ['しこっ♡', 'とろ……', 'こくん'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.6, piece: true }, { do: 'swallow', who: 1, range: 4 }, ST('charmed', 2), W('hand', 21)]
  }),
  P({
    id: 'pafuBottle', members: ['bustOnee', 'witchSuccubus'], name: 'ぱふぱふの搾り瓶', attr: 'bust', shapes: ['heart', 'bubble'],
    ai: 'guard', climax: true, syn: ['breath', 'taste'],
    intro: ['よしよし、胸の中においで♡', 'その胸の中で、搾り瓶にしてあげる♡'],
    texts: ['ぱふっ♡', 'ぎゅっ♡', 'とろっ♡', 'こぼれた♡', '媚薬♡', 'もっと♡'],
    finish: '胸の谷間から、とろとろこぼれちゃう♡',
    chant: ['ぱふっ♡', 'ぎゅっ♡', 'こぼして♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.6 }, W('bust'), ST('dependent', 3)],
    mark: '胸の搾り瓶癖',
    event: {
      title: '四つの胸の搾り瓶',
      see: '「前も後ろも、胸。……どこにも逃げられないわね♡」',
      tease: ['やわらかな胸に挟まれ、ゆっくり搾られる', '「こぼれた雫は、ぜんぶ媚薬にしてあげる」', '「よしよし……ぜんぶ出していいのよ」'],
      peak: '「「胸の中で、ぴゅっ♡」」',
      after: '「こぼれた分は、媚薬の瓶にしまっておくわね♡」',
      fx: [{ do: 'spill', n: 4 }, W('bust', 21), W('spillHabit', 100)]
    }
  }),
  P({
    id: 'meltShrink', members: ['meltBunny', 'shrinkWitch'], name: 'とろけて、小さくこぼす', attr: 'hip', shapes: ['bubble', 'dot'],
    ai: 'herd', climax: true, syn: ['breath', 'taste'],
    intro: ['とろ～ん……座らせて？', '小さくおなりなさい。座りやすいように'],
    texts: ['とろ～♡', 'ぺたん♡', 'ちっちゃ♡', 'ぽろっ♡', 'あつい？', 'こぼれてる♡'],
    finish: '小さな椅子から、ぜんぶとろけて出ちゃう♡',
    chant: ['とろ～♡', 'ちっちゃ♡', 'こぼして♡'],
    fx: [{ at: 'start', do: 'shrink', turns: 5 }, { at: 'hit', do: 'spill', n: 1, chance: 0.6 }, M('meltBunny.melt', 30), W('hip')],
    mark: '小さな椅子癖',
    event: {
      title: '小さな椅子',
      see: '「ちょうどいい大きさ。……座るわよ」',
      tease: ['小さくされた体の上に、熱いお尻が二つ', '「あつい？ とろけちゃう？」', '「ほら、座られるたびに、こぼれてる」'],
      peak: '「「お尻の下で、とろっ♡」」',
      after: '「いい椅子ね。また座ってあげる」',
      fx: [{ do: 'spill', n: 4, piece: true }, M('meltBunny.melt', 60), W('spillHabit', 100)]
    }
  }),
  P({
    id: 'wakaraseStage', members: ['bustSuccubus', 'fallenDancer'], name: 'わからせの舞台', attr: 'bust', shapes: ['star', 'heart'],
    ai: 'bait', climax: false, syn: ['gaze', 'power'],
    intro: ['舞台の上で、わからせてあげる♡', 'みんな見てるよ。踊りながら、ほら♡'],
    texts: ['わからせ♡', 'くるっ♡', 'ぱふっ♡', 'ぽろっ♡', '見られてる♡', 'まき散らしちゃえ♡'],
    finish: '舞台いっぱいに、ばらまいちゃったね♡',
    chant: ['わからせ♡', 'くるっ♡', 'ばらまいて♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.5 }, M('bustSuccubus.addict', 20), M('fallenDancer.fever', 30), W('bust', 21)]
  }),
  // ================= 3 人組 =================
  P({
    id: 'heartNet', members: ['pleadBunny', 'loveBunny', 'pamperOnee'], name: 'ハートの包囲網', attr: 'bust', shapes: ['heart', 'heartLine'],
    ai: 'pincer', climax: true, syn: ['pincer', 'breath'],
    intro: ['お願い、ここにいて？', 'すき♡', 'わたしたちだけで、いいでしょう？'],
    texts: ['お願い♡', 'すき♡', 'よしよし♡', 'ずっと♡', 'いい子♡', 'わたしたちの♡', '離さない♡'],
    finish: '三人の檻の中で、ずっと♡',
    chant: ['お願い♡', 'すき♡', 'よしよし♡'],
    fx: [{ at: 'start', do: 'cage', hp: 5, turns: 8, drain: 0.04 }, M('loveBunny.love', 30), M('pleadBunny.plead', 2, 5), M('pamperOnee.depend', 30), ST('dependent', 5), W('tempt')],
    mark: '三人の恋人癖',
    event: {
      title: '三人の恋人',
      see: '「「「三人とも、恋人にしてくれるよね？」」」',
      tease: ['おねだりに、告白に、甘やかし……三方から囲まれる', '「わたしたちのこと、ぜんぶ好きって言って」', '「言えないなら……ここで出して、答えにしてね」'],
      peak: '「「「好き、の印……♡」」」',
      after: '「これで三人とも、きみの恋人。……逃げたら、泣いちゃうよ？」',
      fx: [M('loveBunny.love', 100), M('pleadBunny.plead', 5, 5), M('pamperOnee.depend', 100), W('tempt', 21)]
    }
  }),
  P({
    id: 'bustSea', members: ['bustOnee', 'bustSuccubus', 'sexyBunny'], name: 'おっぱいの海', attr: 'bust', shapes: ['heart', 'bubble'],
    ai: 'pincer', climax: true, syn: ['soft', 'power'],
    intro: ['前から♡', '後ろから♡', '正面からは、ビームですわ'],
    texts: ['むにゅ♡', 'ぱふっ♡', 'ビーム♡', '溺れる？', 'まだまだ♡', 'おっぱいの海♡', '沈んで♡'],
    finish: 'おっぱいの海に、沈んじゃった♡',
    chant: ['ぱふっ♡', 'むにゅ♡', 'ビーム♡'],
    fx: [M('bustSuccubus.addict', 50), W('bust', 21), ST('limp', 4)],
    mark: 'おっぱいの海の癖',
    event: {
      title: 'おっぱいに溺れる',
      see: '「もう息継ぎもできないのね。……いい子」',
      tease: ['前も後ろも上も、胸、胸、胸', '「ビームを浴びながら、谷間で溺れなさい」', '「ほら、おっぱいの海の底で……出して♡」'],
      peak: '「「「おっぱいで、ぴゅっ♡」」」',
      after: '「もう、陸には戻れませんわね」',
      fx: [M('bustSuccubus.addict', 100), W('bustSlave', 14)]
    }
  }),
  P({
    id: 'thieves', members: ['thiefChan', 'nekoMaid', 'hipThief'], name: '盗賊団', attr: 'hand', shapes: ['star', 'heart'],
    ai: 'wave', climax: false, syn: ['hunt', 'taste'],
    intro: ['盗賊団、参上♡', 'にゃ！', 'ぜーんぶ、いただき♡'],
    texts: ['すりっ♡', 'にゃっ♡', 'お尻で、どん♡', 'もーらい♡', 'ぽろっ♡', '分け前♡', 'ごちそうさま♡'],
    finish: 'お金も技も、盗賊団のもの♡',
    chant: ['すりっ♡', 'にゃっ♡', 'どん♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.5, piece: true }, { do: 'steal', goldPct: 0.35 }, { do: 'pick', range: 5 }, W('hand', 21)]
  }),
  P({
    id: 'footTrio', members: ['soleImp', 'thighBunny', 'jitoMaid'], name: '足の三重奏', attr: 'foot', shapes: ['heart', 'ribbon'],
    ai: 'herd', climax: true, syn: ['hunt', 'power'],
    intro: ['転んじゃえ♡', '太ももで、はさんで♡', '踏んで差し上げます。記録しながら'],
    texts: ['ふみっ♡', 'むちっ♡', '記録♡', 'にゅっこ♡', 'ぐりぐり♡', '見ておりますよ', 'ぎゅっ♡'],
    finish: '三人の足で、ぜんぶほぐれました',
    chant: ['ふみっ♡', 'むちっ♡', '記録♡'],
    fx: [{ at: 'start', do: 'status', id: 'footTamed', turns: 4 }, W('foot', 21), M('jitoMaid.watch', 2, 5)],
    mark: '踏まれ記録癖',
    event: {
      title: '踏まれた記録',
      see: '「仰向けに。……記録を始めます」',
      tease: ['足の裏、太もも、黒いストッキング……三つの足に囲まれる', '「踏まれて喜ぶ顔、記録しました」', '「さあ、最後のページです」'],
      peak: '「「「ふみっ……♡」」」',
      after: '「この記録、製本しておきますね」',
      fx: [W('foot', 21)]
    }
  }),
  P({
    id: 'hipWall', members: ['peachGal', 'bigHipBunny', 'hipOnee'], name: 'お尻の壁', attr: 'hip', shapes: ['heart', 'star'],
    ai: 'herd', climax: true, syn: ['pincer', 'guard'],
    intro: ['いい匂いでしょ～♡', 'どすん♡', '逃げ道は、お尻でふさいだわ'],
    texts: ['むぎゅ♡', 'どすん♡', 'くんくん♡', 'ぐりぐり♡', 'お尻の部屋♡', '出口なし♡', 'ぺちゃんこ♡'],
    finish: 'お尻の部屋に、閉じこめちゃった♡',
    chant: ['むぎゅ♡', 'どすん♡', 'ぐりぐり♡'],
    fx: [{ at: 'start', do: 'status', id: 'charmed', turns: 2 }, W('hip', 21), M('peachGal.melt', 30), M('bigHipBunny.craze', 30)],
    mark: 'お尻の部屋の癖',
    event: {
      title: 'お尻の部屋',
      see: '「三方ぜんぶ、お尻。……どこ向いても、お尻だよ♡」',
      tease: ['三つのお尻に、四方をふさがれる', '「甘い匂い、熱さ、重さ……ぜんぶ感じて」', '「ほら、お尻の部屋の中で出しちゃえ♡」'],
      peak: '「「「お尻で、ぴゅっ♡」」」',
      after: '「また、お尻の部屋に遊びにきてね♡」',
      fx: [W('hip', 21)]
    }
  }),
  P({
    id: 'whisperChoir', members: ['twinAngel', 'twinDevil', 'pinkBreathImp'], name: 'ささやきの合唱', attr: 'mouth', shapes: ['lips', 'bubble'],
    ai: 'pincer', climax: true, syn: ['breath', 'pincer'],
    intro: ['右は、わたし♡', '左は、わたし♡', 'まんなかは、吐息♡'],
    texts: ['ふぅ～♡', 'ないしょ♡', 'はぁ～♡', 'いい子♡', 'ばーか♡', '聞こえる？', 'ちゅぷ♡'],
    finish: '三人の声しか、聞こえないね♡',
    chant: ['ふぅ～♡', 'ないしょ♡', 'はぁ～♡'],
    fx: [{ at: 'start', do: 'blind', turns: 3 }, { do: 'earLock', who: 0 }, W('ear', 21), ST('dreamFog', 5)],
    mark: '合唱の耳癖',
    event: {
      title: '合唱の中で',
      see: '「「「……せーの」」」',
      tease: ['右の耳、左の耳、そして正面から、甘い吐息', '「命令。……出しちゃだめ」「うそ、出して♡」', '「どっちの声に従う？ ……どっちでも、いいよ♡」'],
      peak: '「「「ぴゅっ……♡」」」',
      after: '「静かになったら、きっと、わたしたちの声を思い出すね」',
      fx: [W('ear', 21), M('twinAngel.train', 40)]
    }
  }),
  P({
    id: 'tinyToy', members: ['shrinkWitch', 'clingBunny', 'plumpGal'], name: '小さな玩具', attr: 'bust', shapes: ['heart', 'star'],
    ai: 'pincer', climax: true, syn: ['gaze', 'soft'],
    intro: ['ちっちゃくなぁれ♡', 'つかまえた！', 'あたしは見てる～♡'],
    texts: ['ちっちゃ♡', 'ぎゅ～♡', '見てるよ～♡', 'ぽろっ♡', 'こぼれた♡', 'おもちゃ♡', 'かわいい♡'],
    finish: '小さな玩具から、ぽろぽろ♡',
    chant: ['ぎゅ～♡', '見てる♡', 'こぼして♡'],
    fx: [{ at: 'start', do: 'shrink', turns: 8 }, { at: 'hit', do: 'spill', n: 1, chance: 0.6, piece: true }, W('gaze'), W('bust', 7)],
    mark: '玩具にされ癖',
    event: {
      title: '玩具のまま',
      see: '「ちっちゃい玩具、三人で遊ぼ♡」',
      tease: ['小さな体を、胸の谷間でもみくちゃにされる', '「あ、こぼれた！ ……ほらまた」', '「見ててあげるから、ぜんぶ出しちゃえ～♡」'],
      peak: '「「「ちっちゃいのに、いっぱい♡」」」',
      after: '「床、玩具の中身でいっぱいだね」',
      fx: [{ do: 'spill', n: 6, piece: true, web: true }]
    }
  }),
  P({
    id: 'pamperHell', members: ['sweetOnee', 'pamperOnee', 'meltBunny'], name: '甘やかし地獄', attr: 'hand', shapes: ['bubble', 'heart'],
    ai: 'guard', climax: true, syn: ['mend', 'revive'],
    intro: ['よしよし♡', 'わたしだけに、甘えて', 'とろ～ん……いっしょに、とろけよ♡'],
    texts: ['よしよし♡', 'いい子♡', 'とろ～♡', 'えらいね♡', '甘えて♡', 'もう、大丈夫', 'とろけて♡'],
    finish: '甘やかされすぎて、もう戻れないね♡',
    chant: ['よしよし♡', 'いい子♡', 'とろ～♡'],
    fx: [M('sweetOnee.relief', 30), M('pamperOnee.depend', 30), M('meltBunny.melt', 30), ST('limp', 5), W('afterglow')],
    mark: '甘やかし地獄の癖',
    event: {
      title: '三人の膝の上',
      see: '「三人ぶんの膝枕。……ぜいたくね」',
      tease: ['頭、背中、足……三人の膝と手に包まれる', '「戦わなくていいのよ。ここにいれば」', '「とろとろのまま、出しちゃいなさい」'],
      peak: '「「「よくできました♡」」」',
      after: '「いつでも、ここに帰ってきていいのよ」',
      fx: [M('sweetOnee.relief', 100), M('pamperOnee.depend', 100), M('meltBunny.melt', 100)]
    }
  }),
  P({
    id: 'fallenClergy', members: ['hypnoSister', 'fallenSister', 'fallenDancer'], name: '堕ちた聖職', attr: 'bust', shapes: ['star', 'heartLine'],
    ai: 'guard', climax: true, syn: ['gaze', 'power'],
    intro: ['ペンダントを見て……', '審判を始めます', '祭壇の上で、踊ってあげる♡'],
    texts: ['ゆらゆら♡', 'さん……', 'ふりふり♡', 'に……', '見て……', 'いち……', '祈りなさい'],
    finish: '祭壇の上で、自分から差し出しましたね',
    chant: ['ゆらゆら', 'カーン……', 'ふりふり♡'],
    fx: [M('hypnoSister.hypno', 40), M('fallenDancer.fever', 30), M('fallenSister.count', -1, 10), W('count'), ST('gazeLocked', 5)],
    mark: '祭壇の捧げ物癖',
    event: {
      title: '祭壇の上で',
      see: '「捧げ物は、祭壇の上へ。……さあ」',
      tease: ['催眠のペンダント、審判の数え、舞台の腰つき', '「祈りなさい。そして、自分から捧げなさい」', '「さん、に、いち……」'],
      peak: '「「「捧げ物を、受け取りました♡」」」',
      after: '「次の礼拝も、お待ちしています」',
      fx: [M('hypnoSister.hypno', 100), W('tempt', 21)]
    }
  }),
  P({
    id: 'spillParade', members: ['soleImp', 'bigHipBunny', 'hipThief'], name: 'こぼれ祭り', attr: 'hip', shapes: ['heart', 'star'],
    ai: 'herd', climax: true, syn: ['taste', 'hunt'],
    intro: ['にゅっこにゅっこ♡ お祭り始めよ', '大きなお尻で、どすん♡', 'こぼれたのは、ぜんぶ拾ってあげる♡'],
    texts: ['にゅっこ♡', 'どすん♡', 'いただき♡', 'ぽろっ♡', 'わっしょい♡', 'まだまだ♡', 'もーらい♡'],
    finish: 'こぼれ祭り、大盛況♡',
    chant: ['にゅっこ♡', 'どすん♡', 'わっしょい♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.7, piece: true }, { do: 'pick', range: 6 }, M('soleImp.loose', 30), W('hip'), W('foot')],
    mark: 'こぼれ祭りの神輿癖',
    event: {
      title: 'こぼれ祭り',
      see: '「お祭りだよ♡ 主役は、こぼれるきみ」',
      tease: ['足の裏でほぐされ、大きなお尻で押し出され', 'こぼれたそばから、拾われていく', '「わっしょい♡ まだまだ出るよね？」'],
      peak: '「「「わっしょい、ぴゅっ♡」」」',
      after: '「お祭り、また来年も……ううん、次の階でもね♡」',
      fx: [{ do: 'spill', n: 6, piece: true, web: true }, { do: 'pick', range: 8 }, W('spillHabit', 100)]
    }
  }),
  P({
    id: 'spillBank', members: ['casinoBunny', 'gooGirl', 'backBunny'], name: 'こぼれの胴元', attr: 'bust', shapes: ['bubble', 'star'],
    ai: 'ambush', climax: false, syn: ['soak', 'pincer'],
    intro: ['賭け金は、こぼれた分でけっこうです♡', '……こぼれたのは、ぜんぶ預かる', 'うしろから、もっと搾ってあげる♡'],
    texts: ['ベット♡', 'しこっ♡', 'こくん', 'ぽろっ♡', '預かります♡', 'ごくん', 'ハウスの勝ち♡'],
    finish: '預かったものは、お返ししません♡',
    chant: ['ベット♡', 'しこっ♡', 'こくん'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.6, piece: true }, { do: 'swallow', who: 1, range: 5 }, { do: 'gold', pct: 0.15 }, W('bust', 21), W('hand', 14)]
  }),
  P({
    id: 'expFeast', members: ['witchSuccubus', 'soleImp', 'gooGirl'], name: '経験値の宴', attr: 'foot', shapes: ['heart', 'bubble'],
    ai: 'ambush', climax: true, syn: ['taste', 'soak'],
    intro: ['宴の始まりよ♡', 'にゅっこにゅっこ♡ こぼしちゃえ', '……こぼれたのは、わたしが飲む'],
    texts: ['にゅっこ♡', 'ぽたっ♡', 'れろぉ……', 'こくん', 'こぼれた♡', '媚薬♡', 'ごくん'],
    finish: 'こぼれた経験値で、宴の始まり♡',
    chant: ['にゅっこ♡', 'れろぉ♡', 'こくん'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.6, piece: true }, W('foot')],
    mark: '宴の盃癖',
    event: {
      title: 'こぼれた全部を、三人で',
      see: '「床いっぱいのごちそう。……さあ、三人でいただきましょう」',
      tease: ['足の裏でほぐされ、経験値がとめどなくこぼれる', 'こぼれた雫は媚薬に変わり、粘液がそれを飲み込んでいく', '「最後の一滴まで、こぼしなさい♡」'],
      peak: '「「「かんぱい♡」」」',
      after: '「ごちそうさま。……また、宴を開きましょう」',
      fx: [{ do: 'spill', n: 6, piece: true, web: true }, { do: 'swallow', who: 2, range: 5 }, { do: 'web', who: 0, points: 60 }, W('spillHabit', 100)]
    }
  }),
  // ================= 夢見の屋敷（ステージ 4）の組（2026-12-01）。show：組ごとの固有の演出（battle/comboShows.js） =================
  //   新しい効果：carry { to: 'fountain'|'partner', who }（運ぶ）・gear { who, id }（付けられ物）・under { who, part, turns }（下敷き）・clone { who, n }（狐の分身）
  P({
    id: 'wetThighCage', members: ['wetMaid', 'skirtMaid'], name: '濡れた太ももの檻', attr: 'foot', shapes: ['drop', 'heart'], show: 'wetThighCage',
    ai: 'pincer', climax: true, syn: ['pincer', 'soak'],
    intro: ['ちゅっ♡ ……ほら、びしょびしょ', '濡れたまま、太ももの間へどうぞ'],
    texts: ['ちゅっ♡', 'ぎゅっ（太もも）', 'ぬるっ♡', 'ぎゅうっ♡', 'こぼれた？', '拾わせません', 'もっと奥♡'],
    finish: '濡れた太ももの間に、ぜんぶ落としましたね♡',
    chant: ['ちゅっ♡', 'ぎゅっ♡', 'ぬるっ♡'],
    fx: [{ at: 'start', do: 'meter', key: 'wetMaid.wet', n: 40, max: 100 }, { at: 'hit', do: 'spill', n: 1, chance: 0.5 }, { do: 'meter', key: 'skirtMaid.peek', n: 30, max: 60 }, W('foot'), W('mouth', 7), ST('limp', 3)],
    mark: '濡れ太もも癖',
    event: {
      title: 'びしょ濡れの太ももで',
      see: '「投げキッスで濡れた体を……太ももで、ぎゅっと絞りましょうか」',
      tease: ['濡れたメイドの唇が、首すじを何度もついばむ', 'たくし上げたスカートの奥、濡れた太ももに、きつく挟まれる', '「こぼれたものは、太ももの間に。……もう、拾えませんね」'],
      peak: '「「ぎゅうっ……♡ 出ちゃいましたね♡」」',
      after: '「次も、濡らしてから挟んであげます」',
      fx: [{ do: 'spill', n: 3 }, W('foot', 21)]
    }
  }),
  P({
    id: 'walkiesPaw', members: ['tamer', 'brattyMaid'], name: 'お散歩と、お手', attr: 'hand', shapes: ['paw', 'heart'], show: 'walkiesPaw',
    ai: 'herd', climax: false, syn: ['hunt', 'gaze'],
    intro: ['はい、首輪♡ お散歩の時間だよ', 'にゃは、ご主人さま、わんちゃんになっちゃった♡'],
    texts: ['お手♡', 'おかわり♡', 'よしよし♡', 'こっちだよ♡', 'ふせ♡', 'いい子♡', 'にゃは♡'],
    finish: 'お散歩、上手にできたね♡ ……もう、リードがないと歩けないよね',
    chant: ['お手♡', 'おすわり♡', 'にゃは♡'],
    fx: [{ do: 'gear', who: 0, id: 'collarLeash' }, { do: 'meter', key: 'tamer.tame', n: 40, max: 100 }, { do: 'meter', key: 'brattyMaid.ear', n: 25, max: 100 }, W('hand', 14), ST('handLed', 4)]
  }),
  P({
    id: 'cradleFootrest', members: ['milkMama', 'hoseOnee'], name: 'ゆりかごと足置き', attr: 'bust', shapes: ['heart', 'star'], show: 'cradleFootrest',
    ai: 'guard', climax: true, syn: ['soft', 'mend'],
    intro: ['ちいちゃくなぁれ……ばぶばぶ♡', '小さい子は、足の裏で、なでなでしてあげる'],
    texts: ['ばぶ♡', 'ふみっ♡', 'ちっちゃいね♡', 'ぎゅっ（足の裏）', 'いいこ♡', 'ぽろっ', 'むにゅ♡'],
    finish: '小さいまま、胸と足の裏で、とろとろ♡',
    chant: ['ばぶ♡', 'ふみっ♡', 'ちいちゃいね♡'],
    fx: [{ at: 'start', do: 'shrink', turns: 6 }, { at: 'hit', do: 'spill', n: 1, chance: 0.45 }, W('bust'), W('foot', 7), ST('limp', 3)],
    mark: 'ゆりかご足置き癖',
    event: {
      title: '胸に抱かれて、足の裏で',
      see: '「ちいちゃくなったね。……ほら、ママの胸の上で、ばぶばぶ」',
      tease: ['ミルクのお姉さんの胸に、小さな体ごと沈められる', 'パンストの足の裏が、上から、ゆっくり押しつけられる', '「出していいのよ……ちいちゃいんだから」'],
      peak: '「「はい、赤ちゃんみたいに……ぴゅっ♡」」',
      after: '「大きくなっても、また小さくしてあげる」',
      fx: [{ do: 'spill', n: 3, piece: true }, W('bust', 21)]
    }
  }),
  P({
    id: 'confessSanctify', members: ['maskedNun', 'glassSaint'], name: '懺悔と苗床', attr: 'hip', shapes: ['cross', 'star'], show: 'confessSanctify',
    ai: 'ambush', climax: true, syn: ['guard', 'taste'],
    intro: ['……告解室へ。罪を、吐き出しなさい', '吐き出した罪は、お腹の子のごはんにしましょうね♡'],
    texts: ['懺悔を♡', '罪がひとつ', '吐き出して', 'ごはん♡', 'ほら、もっと', '育って♡', '……許しません'],
    finish: '懺悔した罪は、ぜんぶスライムのごはん',
    chant: ['懺悔を', '育って', '罪を♡'],
    fx: [{ at: 'start', do: 'cage', hp: 5, turns: 6, drain: 0.03 }, { at: 'hit', do: 'spill', n: 1, chance: 0.5 }, { do: 'pick', range: 4 }, { do: 'meter', key: 'maskedNun.sin', n: 3, max: 10 }, W('hip'), W('tempt', 7)],
    mark: '懺悔の癖',
    event: {
      title: '告解室の苗床',
      see: '「罪は、体から出すものです。……さあ、膝をついて」',
      tease: ['シスターのお尻が、背中にゆっくり乗ってくる', '魔女が、こぼれた雫をスライムに飲ませて、お腹へ戻していく', '「最後の罪まで、吐き出しなさい」'],
      peak: '「「……ごちそうさま♡」」',
      after: '「また罪をためたら、ここへ来なさい」',
      fx: [{ do: 'spill', n: 3 }, { do: 'pick', range: 5 }, W('hip', 21)]
    }
  }),
  P({
    id: 'foxPair', members: ['bustFox', 'peonyFox'], name: '二匹の狐のもみくちゃ', attr: 'bust', shapes: ['heart', 'petal'], show: 'foxPair',
    ai: 'pincer', climax: true, syn: ['pincer', 'soft'],
    intro: ['ほれ、分身たちも、みんなでぎゅー♡', '牡丹の香りで、目がくらむでしょう？'],
    texts: ['もみっ♡', 'むぎゅ♡', 'こっちも♡', 'どれが本物？', 'ぱふっ♡', '牡丹♡', 'もみくちゃ♡'],
    finish: 'どれが本物か分からないまま、おっぱいの海で、こぼしきり♡',
    chant: ['もみっ♡', 'むぎゅ♡', 'こん♡'],
    fx: [{ at: 'start', do: 'clone', who: 0, n: 2 }, { at: 'hit', do: 'spill', n: 1, chance: 0.4 }, { do: 'pick', range: 4 }, W('bust'), ST('gazeLocked', 3)],
    mark: '狐のもみくちゃ癖',
    event: {
      title: '狐の群れの中で',
      see: '「分身も、本物も……みーんな、きみにぎゅっ♡」',
      tease: ['前も後ろも、狐の胸に押しつぶされる', '牡丹の香りで、どれが本物か、わからなくなる', '「こぼれたのは、分身が拾ってくれるわ」'],
      peak: '「「こーん……♡ もみくちゃのまま、ぴゅっ♡」」',
      after: '「また、群れの中へおいで」',
      fx: [{ do: 'spill', n: 4 }, { do: 'pick', range: 6 }, W('bust', 21)]
    }
  }),
  P({
    id: 'thousandLullaby', members: ['oldFox', 'milkMama'], name: '千年のよしよし', attr: 'bust', shapes: ['moon', 'heart'], show: 'thousandLullaby',
    ai: 'guard', climax: false, syn: ['soft', 'breath'],
    intro: ['よしよし……千年ぶんの、甘やかしじゃ', 'ママの胸の上で、ばぶばぶしましょ'],
    texts: ['よしよし♡', 'むにゅ♡', 'ばぶばぶ……', 'おもたい？', 'あったかいでしょ', 'ちいちゃいのう♡', 'よしよし'],
    finish: '胸の重みの下で、赤子のように、もう動けぬ',
    chant: ['よしよし♡', 'ばぶ♡', 'ちいちゃい'],
    fx: [{ do: 'under', who: 0, part: 'bust', turns: 3 }, { at: 'start', do: 'shrink', turns: 4 }, W('bust', 14), { do: 'density', n: 60 }]
  }),
  P({
    id: 'scoreSummon', members: ['smugAngel', 'secretarySucc'], name: '採点と谷間', attr: 'bust', shapes: ['heart', 'card'], show: 'scoreSummon',
    ai: 'bait', climax: false, syn: ['gaze', 'hunt'],
    intro: ['はい、ざこ認定♡ 減点ね', 'ざこくんは、こっちの谷間で補習ね♡'],
    texts: ['−10点♡', 'ざーこ♡', '谷間へ♡', 'おいで', 'また減点', 'ぷぷっ', 'ぱふっ♡'],
    finish: '赤点のざこさんは、おっぱいで補習ね♡',
    chant: ['ざーこ♡', '谷間へ♡', '減点♡'],
    fx: [{ do: 'carry', to: 'partner', who: 1 }, { do: 'meter', key: 'smugAngel.score', n: 25, max: 100 }, W('bust', 14), W('gaze', 7), ST('gazeLocked', 3)]
  }),
  P({
    id: 'puppetDance', members: ['latexDoll', 'veilDancer'], name: '操り糸の舞', attr: 'bust', shapes: ['ribbon', 'note'], show: 'puppetDance',
    ai: 'wave', climax: false, syn: ['gaze', 'power'],
    intro: ['……糸、つなぎました。踊ってください', 'さあ、わたしと同じ拍で♡'],
    texts: ['くいっ', 'ステップ♡', 'くるり', '胸の拍♡', '足の拍♡', '……同期', 'しゃらん♡'],
    finish: '糸に引かれて、ずっと、わたしの舞台で踊るの',
    chant: ['くいっ', 'しゃらん♡', '同期'],
    fx: [{ do: 'carry', to: 'partner', who: 1 }, { do: 'gear', who: 1, id: 'goldAnklet' }, ST('gazeLocked', 3), W('gaze', 14), W('bust', 7)]
  }),
  P({
    id: 'backWash', members: ['headMaid', 'wetMaid'], name: 'お背中、お流しします', attr: 'bust', shapes: ['bubble', 'heart'], show: 'backWash',
    ai: 'herd', climax: true, syn: ['soak', 'taste'],
    intro: ['お客さま、お湯の支度ができております', '泡で、お背中……いえ、全部、お流ししますね♡'],
    texts: ['ごしごし♡', 'あわあわ♡', 'ざぶん', 'ぬるっ♡', '流しますね', '絞ります', '泉へ♡'],
    finish: '泡といっしょに、ぜんぶ泉へ流れていきました',
    chant: ['ごしごし♡', 'ざぶん', 'あわあわ♡'],
    fx: [{ at: 'start', do: 'carry', to: 'fountain', who: 0 }, { at: 'hit', do: 'spill', n: 1, chance: 0.4 }, W('bust'), W('mouth', 7)],
    mark: 'お風呂でお世話され癖',
    event: {
      title: '泉の湯船で',
      see: '「湯加減はいかがですか。……では、お体を、隅々まで」',
      tease: ['メイド長の手のひらが、泡ごと全身をなぞっていく', '濡れたメイドの胸が、背中を、ゆっくり上下する', '「出たものは、泉へ。……屋敷の皆のために」'],
      peak: '「「……はい、きれいに流れました♡」」',
      after: '「また、お湯をご用意しておきますね」',
      fx: [{ do: 'spill', n: 3 }, W('bust', 21)]
    }
  }),
  P({
    id: 'peonyStage', members: ['peonyFox', 'veilDancer'], name: '牡丹の舞台', attr: 'bust', shapes: ['petal', 'note'], show: 'peonyStage',
    ai: 'ambush', climax: false, syn: ['gaze', 'breath'],
    intro: ['花道を、お通りなんし', 'ヴェールの向こうで、胸を揺らしてあげる♡'],
    texts: ['ゆらり♡', 'しゃらん', '牡丹♡', 'ふりふり♡', '花道♡', 'ほら、見て', 'くるり'],
    finish: '花道の真ん中で、見とれたまま、動けなんし',
    chant: ['ゆらり♡', 'しゃらん', '牡丹♡'],
    fx: [ST('gazeLocked', 4), W('bust', 14), W('gaze', 14), { do: 'density', n: 80 }]
  }),
  // ---- 3 人組 ----
  P({
    id: 'maidService', members: ['headMaid', 'brattyMaid', 'skirtMaid'], name: 'メイド総出のご奉仕', attr: 'hand', shapes: ['heart', 'ribbon'], show: 'maidService',
    ai: 'herd', climax: true, syn: ['power', 'soak'],
    intro: ['皆さん、お客さまのご奉仕を', 'にゃは、ご主人さま、たーっぷりお世話してあげる♡', '……太ももで、お支えします'],
    texts: ['お世話します', 'にゃ♡', 'ぎゅっ', 'お手を', 'もみっ♡', 'お膝に', 'ご奉仕♡'],
    finish: 'お客さまは、屋敷の召使いになりました',
    chant: ['ご奉仕♡', 'にゃ♡', 'ぎゅっ'],
    fx: [{ do: 'gear', who: 0, id: 'servantCollar' }, { at: 'hit', do: 'spill', n: 1, chance: 0.35 }, W('hand'), W('bust', 7), ST('handLed', 4)],
    mark: '召使いの癖',
    event: {
      title: '召使いの誓い',
      see: '「今日から、あなたは館の者。……三人で、しつけて差し上げます」',
      tease: ['メイド長の手が、あごを持ち上げる', 'ネコメイドの胸が、腕を抱えこむ', 'たくし上げのメイドの太ももが、足を絡めとる'],
      peak: '「「「……ご奉仕、完了です♡」」」',
      after: '「明日からも、よろしくお願いいたしますね」',
      fx: [{ do: 'spill', n: 4, piece: true }, W('hand', 21)]
    }
  }),
  P({
    id: 'foxWedding', members: ['oldFox', 'bustFox', 'peonyFox'], name: '狐の嫁入り', attr: 'bust', shapes: ['petal', 'heart'], show: 'foxWedding',
    ai: 'pincer', climax: true, syn: ['pincer', 'soft'],
    intro: ['狐の嫁入りじゃ。……婿どのは、そなた', 'お嫁さんたちで、ぎゅーっとしてあげる♡', '行列の真ん中へ、お通りなんし'],
    texts: ['こん♡', 'むぎゅ♡', '嫁入り♡', 'ぱふっ', '三々九度', 'こーん♡', 'もう婿どの'],
    finish: '狐火の行列で、婿入り……もう、社から帰れぬのう',
    chant: ['こん♡', 'こーん♡', '嫁入り♡'],
    fx: [{ at: 'start', do: 'clone', who: 1, n: 2 }, { at: 'hit', do: 'spill', n: 1, chance: 0.45 }, { do: 'pick', range: 5 }, W('bust'), ST('charmed', 2)],
    mark: '狐の婿の癖',
    event: {
      title: '狐火の祝言',
      see: '「三々九度の代わりに……三人の胸で、契りを結ぶのじゃ」',
      tease: ['狐火の行列の中、三人の胸に順番に抱かれる', '分身たちが、こぼれた雫を、ひとつ残らず拾っていく', '「婿どの、出してよいぞ」'],
      peak: '「「「こーん……♡ 契り、完了」」」',
      after: '「これで、そなたは狐の婿じゃ」',
      fx: [{ do: 'spill', n: 5, piece: true }, { do: 'pick', range: 6 }, W('bust', 21)]
    }
  }),

  // ================= 屋敷のゲストとの組（2026-12-04）：屋敷の子 ＋ ステージ 1〜3 の子。部屋（data/mansionRooms.js の MANSION_COMBOS）で、そろって湧く =================
  P({
    id: 'latherPafu', members: ['wetMaid', 'bustOnee'], name: '泡のぱふぱふ洗い', attr: 'bust', shapes: ['bubble', 'heart'], show: 'latherPafu',
    ai: 'pincer', climax: true, syn: ['soft', 'soak'],
    intro: ['ちゅっ♡ ……さあ、お背中から濡らしますね', 'あらあら、泡だらけ。お姉さんの胸で、流してあげる'],
    texts: ['ちゅっ♡', 'あわあわ♡', 'ぱふっ♡', 'ぬるっ', 'むにゅ♡', 'ごしごし♡', '泡のなかで、ね'],
    finish: '泡と胸の間で、すっかり洗い流されちゃったわね♡',
    chant: ['ちゅっ♡', 'あわあわ♡', 'ぱふっ♡'],
    fx: [{ at: 'start', do: 'meter', key: 'wetMaid.wet', n: 35, max: 100 }, { at: 'hit', do: 'spill', n: 1, chance: 0.35 }, M('bustOnee.amae', 25), W('bust'), W('mouth', 7), ST('limp', 3)],
    mark: '泡のぱふぱふ癖',
    event: {
      title: '湯けむりの泡洗い',
      see: '「投げキッスで濡らして……あとは、お姉さんの泡で、ぜんぶ」',
      tease: ['濡れたメイドの唇が、泡のついた首すじを、何度もついばむ', '泡だらけの大きな胸に、顔ごと包まれて、ゆっくり左右に洗われる', '「我慢しているの、泡の上からでも分かるわ。……流しちゃいましょ？」'],
      peak: '「「はい、ぱふっ……♡ 泡といっしょに、出ちゃいましたね」」',
      after: '「次のお風呂も、ふたりで洗ってあげます」',
      fx: [{ do: 'spill', n: 3 }, W('bust', 21)]
    }
  }),
  P({
    id: 'twoMamas', members: ['milkMama', 'pamperOnee'], name: 'ふたりのママ', attr: 'bust', shapes: ['heart', 'moon'], show: 'twoMamas',
    ai: 'guard', climax: true, syn: ['mend', 'soft'],
    intro: ['ばぶばぶ……ママのところへ、おいで♡', 'だめ、この子はわたしだけの赤ちゃんなんだから'],
    texts: ['ばぶ♡', 'よしよし♡', 'ママよ♡', 'わたしのよ', 'ねんね♡', 'ちいちゃいね', 'どっちのママ？'],
    finish: 'ふたりのママに挟まれて、もう、ひとりじゃ眠れないね♡',
    chant: ['ばぶ♡', 'よしよし♡', 'ねんね♡'],
    fx: [{ at: 'start', do: 'shrink', turns: 5 }, { do: 'meter', key: 'milkMama.baby', n: 30, max: 100 }, M('pamperOnee.depend', 30), W('bust'), ST('dependent', 4)],
    mark: 'ふたりのママ癖',
    event: {
      title: 'ママの取りあい',
      see: '「ほら、こっちのおっぱい♡」「だめ、わたしの胸で眠るの」',
      tease: ['小さくされた体を、ふたりの胸の間で、かわりばんこに抱きなおされる', '片方が頭をなでるあいだ、もう片方が耳もとで「ひとりじめ」とささやく', '「赤ちゃんなんだから、我慢しなくていいのよ」'],
      peak: '「「よしよし……♡ ちゃんと出せて、えらいね」」',
      after: '「次はどっちのママにする？ ……決められないよね」',
      fx: [{ do: 'spill', n: 2, piece: true }, M('pamperOnee.depend', 40), W('bust', 21)]
    }
  }),
  P({
    id: 'kittenTraining', members: ['tamer', 'nekoMaid'], name: '子猫のしつけ', attr: 'hand', shapes: ['paw', 'heart'], show: 'kittenTraining',
    ai: 'herd', climax: false, syn: ['hunt', 'gaze'],
    intro: ['はい、しつけの時間。……先輩に、ならってね', 'にゃ。ご主人さま、子猫のポーズ、するにゃ♡'],
    texts: ['お手♡', 'にゃ♡', 'ごろーん', 'いい子♡', 'すりすり♡', 'まて', 'よし♡'],
    finish: 'もう、首輪を見ただけで、お手しちゃうね♡',
    chant: ['お手♡', 'にゃ♡', 'よし♡'],
    fx: [{ do: 'meter', key: 'tamer.tame', n: 35, max: 100 }, W('hand'), ST('handLed', 4)]
  }),
  P({
    id: 'hypnoConfession', members: ['maskedNun', 'hypnoSister'], name: '催眠の告解', attr: 'mouth', shapes: ['cross', 'heart'], show: 'hypnoConfession',
    ai: 'ambush', climax: true, syn: ['gaze', 'breath'],
    intro: ['告解室へ、どうぞ。……罪を、数えましょう', 'こちらの目を、見て。……ほら、なんでも話せる'],
    texts: ['懺悔を♡', 'ゆらゆら', '罪を、ひとつ', 'もっと深く', 'お許しを', 'ぼんやり♡', 'ぜんぶ言って'],
    finish: '催眠のなかで、ぜんぶ懺悔してしまいましたね♡',
    chant: ['懺悔を♡', 'ゆらゆら♡', 'お許しを♡'],
    fx: [{ at: 'start', do: 'meter', key: 'maskedNun.sin', n: 30, max: 100 }, M('hypnoSister.hypno', 30), W('gaze'), W('mouth', 7), ST('dreamFog', 3)],
    mark: '催眠告解の癖',
    event: {
      title: '格子ごしの懺悔',
      see: '「格子の向こうで……ゆらゆら揺れる十字架を、見ていてください」',
      tease: ['揺れる十字架を見ているうちに、隠していたことを、ひとつずつ口に出させられる', 'マスクのシスターが、罪の数だけ、格子ごしに指で触れてくる', '「最後の罪は……ここで、我慢できなかったこと、ですね」'],
      peak: '「「はい……お許しします♡」」',
      after: '「また、懺悔しに来るのでしょう？」',
      fx: [{ do: 'meter', key: 'maskedNun.sin', n: 40, max: 100 }, W('gaze', 21)]
    }
  }),
  P({
    id: 'slimeBed', members: ['glassSaint', 'gooGirl'], name: '粘液の苗床', attr: 'hip', shapes: ['bubble', 'drop'], show: 'slimeBed',
    ai: 'ambush', climax: true, syn: ['taste', 'soak'],
    intro: ['いらっしゃい。……透明な苗床へ、ようこそ', 'くろいの、ぬるぬる。いっしょに、とけよ？'],
    texts: ['ぬるっ♡', 'とぷん', 'すいとる♡', 'とろとろ', 'ちゅるっ', 'あったかい', 'のみこむ♡'],
    finish: 'こぼれたものは、ぜんぶ、ふたりの粘液の中♡',
    chant: ['ぬるっ♡', 'とぷん♡', 'のみこむ♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.5 }, { do: 'swallow', who: 1, range: 5 }, W('hip'), W('spillHabit', 10), ST('limp', 3)],
    mark: '粘液の苗床癖',
    event: {
      title: '透明な苗床に沈む',
      see: '「力を抜いて……透明なスライムの中へ、沈んでください」',
      tease: ['透明なスライムに、腰から下を、ゆっくり飲み込まれていく', '黒い粘液が、こぼれた雫を見つけては、ちゅるっと吸い取っていく', '「出したもの、ぜんぶ、苗床の栄養になりますから」'],
      peak: '「「とぷん……♡ 飲み込みました」」',
      after: '「また、苗床に横になりに来てくださいね」',
      fx: [{ do: 'spill', n: 3, piece: true }, { do: 'swallow', who: 1, range: 6 }, W('hip', 21)]
    }
  }),
  P({
    id: 'secretaryLog', members: ['secretarySucc', 'jitoMaid'], name: '谷間の記録係', attr: 'bust', shapes: ['card', 'heart'], show: 'secretaryLog',
    ai: 'bait', climax: false, syn: ['gaze', 'power'],
    intro: ['予定表によると……いまから、谷間を見る時間です♡', '……見ましたね。記録しておきます'],
    texts: ['ご予定♡', 'じーっ', '記録', 'たぷん♡', '何秒見た？', '追記します', '見すぎです'],
    finish: '谷間を見た回数、ぜんぶ記録しました。……今日も、新記録です',
    chant: ['ご予定♡', 'じーっ', '記録♡'],
    fx: [{ do: 'meter', key: 'secretarySucc.hypno', n: 30, max: 100 }, M('jitoMaid.watch', 30), W('gaze'), W('bust', 7), ST('gazeLocked', 3)]
  }),
  P({
    id: 'scoredKisses', members: ['smugAngel', 'kissDevil'], name: '採点されるキスマーク', attr: 'mouth', shapes: ['lips', 'star'], show: 'scoredKisses',
    ai: 'wave', climax: true, syn: ['taste', 'gaze'],
    intro: ['では、採点をはじめまーす♡', 'キスマーク、ひとつ付けるごとに、点数ね♡'],
    texts: ['ちゅっ♡', '10 点♡', 'ちゅー♡', '減点', 'もう一個♡', 'ざぁこ♡', '満点ちかい？'],
    finish: 'キスマークだらけで、点数は……ふふ、赤点♡',
    chant: ['ちゅっ♡', '10 点♡', 'ざぁこ♡'],
    fx: [{ at: 'hit', do: 'meter', key: 'kissDevil.mark', n: 1, max: 5 }, { do: 'meter', key: 'smugAngel.score', n: 30, max: 100 }, W('mouth'), W('tempt', 7), ST('charmed', 2)],
    mark: 'キスマーク採点癖',
    event: {
      title: '肖像画の前の採点',
      see: '「肖像画のみなさんにも、見ていてもらいましょう♡」',
      tease: ['額縁の並ぶ回廊で、首すじから胸へ、キスマークを順番に付けられる', '天使が、キスマークが増えるたびに、わざと大きな声で点数を読みあげる', '「ほら、あと一個で……我慢できなくなったら、赤点ね♡」'],
      peak: '「「ちゅっ……♡ はい、赤点でーす」」',
      after: '「追試は、いつでも受けつけてあげる♡」',
      fx: [M('kissDevil.mark', 2, 5), W('mouth', 21)]
    }
  }),
  P({
    id: 'veilFever', members: ['veilDancer', 'fallenDancer'], name: 'ヴェールと熱の二人舞', attr: 'hip', shapes: ['ribbon', 'heart'], show: 'veilFever',
    ai: 'wave', climax: true, syn: ['power', 'gaze'],
    intro: ['ヴェールの向こうで……一曲、いかが？', 'うふふ、熱くなってきたでしょう？ もっと、くっついて'],
    texts: ['ひらり♡', 'くるっ', 'ふわっ', '熱い♡', 'ゆらゆら', 'もっと近く', 'ほら、くるっ♡'],
    finish: 'ヴェールに包まれて、熱に浮かされたまま、踊りきっちゃったね♡',
    chant: ['ひらり♡', 'くるっ♡', '熱い♡'],
    fx: [{ do: 'meter', key: 'fallenDancer.fever', n: 30, max: 100 }, { at: 'hit', do: 'spill', n: 1, chance: 0.3 }, { do: 'pick', range: 4 }, W('hip'), ST('charmed', 3)],
    mark: 'ヴェールの熱の癖',
    event: {
      title: '舞踏室の真ん中で',
      see: '「最後の一曲は……ふたりで、あなたを真ん中に」',
      tease: ['ヴェールが目の前を何度も横切り、そのたびに、腰を押し当てられる', '踊り子の熱い息が、くるりと回るたびに、耳もとをかすめていく', '「足もとがふらついてる。……もう、立っていられないね」'],
      peak: '「「くるっ……♡ はい、おしまい」」',
      after: '「次の曲も、真ん中で踊ってもらうね」',
      fx: [{ do: 'spill', n: 3 }, { do: 'pick', range: 5 }, W('hip', 21)]
    }
  }),
  P({
    id: 'dollhouse', members: ['latexDoll', 'shrinkWitch'], name: '小さな着せ替え人形', attr: 'hand', shapes: ['star', 'ribbon'], show: 'dollhouse',
    ai: 'guard', climax: false, syn: ['guard', 'soak'],
    intro: ['……オキガエ、シマス', 'ちいちゃくして、お人形さんにしてあげる'],
    texts: ['きゅっ', 'ちいちゃい♡', 'オキガエ', 'ぴったり', 'かわいい♡', 'うごかないで', 'もう一着'],
    finish: '小さくされて、着せ替えられて……もう、ふたりのお人形さん♡',
    chant: ['きゅっ', 'ちいちゃい♡', 'オキガエ♡'],
    fx: [{ at: 'start', do: 'shrink', turns: 6 }, { do: 'gear', who: 0, id: 'maidDress' }, W('hand'), ST('limp', 3)]
  }),
  P({
    id: 'stockingStomp', members: ['hoseOnee', 'soleImp'], name: 'パンストと足裏の踏みこぼし', attr: 'foot', shapes: ['heart', 'dot'], show: 'stockingStomp',
    ai: 'pincer', climax: true, syn: ['pincer', 'soak'],
    intro: ['ほら、パンストの足の裏で、なでなでしてあげる', 'あたしは素足で、ふみふみ♡ こぼしちゃえ'],
    texts: ['ふみっ♡', 'すりっ', 'ぎゅっ', 'ふみふみ♡', 'こぼれた？', 'あーあ♡', 'もっと踏む？'],
    finish: 'パンストと素足に挟まれて、ぜんぶ踏みこぼしちゃったね♡',
    chant: ['ふみっ♡', 'すりっ♡', 'あーあ♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.45 }, M('soleImp.loose', 30), W('foot'), W('spillHabit', 7), ST('limp', 3)],
    mark: '踏みこぼし癖',
    event: {
      title: '洗いたてのシーツの上で',
      see: '「洗いたてのシーツに寝かせて……ふたりの足で、ね」',
      tease: ['パンストの足の裏が、上から、ゆっくり押しつけられる', '素足の小悪魔が、反対側から、つま先でいたずらしてくる', '「シーツ、また汚しちゃうの？ ……いいよ、また洗うから」'],
      peak: '「「ふみっ……♡ 出ちゃった」」',
      after: '「洗濯物、増やしてくれてありがとう♡」',
      fx: [{ do: 'spill', n: 4 }, W('foot', 21)]
    }
  }),
  P({
    id: 'bustContest', members: ['bustFox', 'bustSuccubus'], name: '狐とサキュバスの胸くらべ', attr: 'bust', shapes: ['heart', 'petal'], show: 'bustContest',
    ai: 'pincer', climax: true, syn: ['soft', 'power'],
    intro: ['どっちの胸が大きいか……そなたに決めてもらうのじゃ', 'うふふ、比べるまでもないと思うけど♡'],
    texts: ['むぎゅ♡', 'ぱふっ', 'こっち♡', 'たぷん', 'こーん♡', 'どっち？', 'もっと比べて'],
    finish: '比べてるうちに、胸のことしか考えられなくなったのう♡',
    chant: ['むぎゅ♡', 'ぱふっ♡', 'どっち？'],
    fx: [{ at: 'start', do: 'clone', who: 0, n: 1 }, M('bustSuccubus.addict', 25), W('bust'), W('bustSlave', 7), ST('charmed', 2)],
    mark: '胸くらべの癖',
    event: {
      title: '胸くらべの判定',
      see: '「さあ、判定の時間じゃ。……顔を、ここへ」',
      tease: ['右から狐の胸、左からサキュバスの胸に、顔をかわりばんこに沈められる', '狐の分身まで加わって、どこを向いても、胸しかない', '「決められないなら……出したほうの勝ち、ね♡」'],
      peak: '「「むぎゅうっ……♡ 引き分け♡」」',
      after: '「勝負がつくまで、何度でも比べるのじゃ」',
      fx: [{ do: 'spill', n: 3 }, M('bustSuccubus.addict', 30), W('bust', 21)]
    }
  }),
  P({
    id: 'agelessLullaby', members: ['oldFox', 'sweetOnee'], name: '千年と、いまのよしよし', attr: 'bust', shapes: ['moon', 'heart'], show: 'agelessLullaby',
    ai: 'guard', climax: false, syn: ['mend', 'breath'],
    intro: ['千年ぶんのよしよしじゃ。……ほれ、膝においで', 'がんばったね。いまだけは、甘えていいんだよ'],
    texts: ['よしよし♡', 'ねんね', 'こーん', 'いい子♡', 'ぽんぽん', 'おやすみ', 'えらいね♡'],
    finish: '千年と、いまの、ふたりぶんのよしよし……もう、起きなくていいよ♡',
    chant: ['よしよし♡', 'ぽんぽん♡', 'ねんね♡'],
    fx: [{ do: 'under', who: 0, part: 'bust', turns: 2 }, M('sweetOnee.relief', 30), W('bust'), W('afterglow', 7), ST('dependent', 3)]
  }),
  // ================= 淫魔城（最後のステージ）の組（2026-12-05。docs/final-girls/combos.md）。show：組ごとの固有の演出（battle/comboShows.js） =================
  //   その子のしくみ（たまっていくもの・付けられ物・領域）を、二人・三人で重ねる。いじめっ子は、主人公専門なので組に入らない（取り巻きを作らない）
  P({
    id: 'throneFootrest', members: ['clawFiend', 'queenSucc'], name: '玉座の足置き', attr: 'foot', shapes: ['heart', 'star'], show: 'throneFootrest',
    ai: 'guard', climax: true, syn: ['guard', 'power'],
    intro: ['持ってまいれ。……ほう、女王が連れてきたか', '跪きなさい。……玉座の前よ'],
    texts: ['跪きなさい', '踏むわよ♡', '献上品じゃ', 'もっと低く', 'ふふ、よく肥えておる', '足置きの分際で♡', '顔を上げなさい'],
    finish: '玉座の前で、二人の足の下……似合っているわ♡',
    chant: ['跪け', '踏むわよ♡', '献上じゃ'],
    fx: [{ at: 'start', do: 'meter', key: 'queenSucc.obey', n: 2, max: 9 }, { do: 'meter', key: 'clawFiend.tribute', n: 6, max: 40 }, W('foot'), ST('footTamed', 3)],
    mark: '玉座の足置き癖',
    event: {
      title: '二人の足の下で',
      see: '「爪で掴んで、玉座の前へ。……さあ女王、好きに踏むがよい」',
      tease: ['爪の大悪魔の足の裏が、頭の上に、退屈そうに乗せられる', '女王さまのヒールが、胸の上で、ゆっくり円を描く', '「献上品の顔、よく見えるわ。……我慢してるつもり？」'],
      peak: '「「はい、献上♡」」',
      after: '「明日も、玉座の前に這ってきなさい」',
      fx: [W('foot', 21), { do: 'web', who: 0, points: 3 }]
    }
  }),
  P({
    id: 'hornBedtime', members: ['peachHorn', 'violetHorn'], name: '桃と紫の添い寝', attr: 'bust', shapes: ['heart', 'moon'], show: 'hornBedtime',
    ai: 'pincer', climax: true, syn: ['soft', 'pincer'],
    intro: ['おねむの時間だよ♡ ……ベッド、こっち', 'おねえちゃんと、わたしの間にどうぞ'],
    texts: ['よしよし♡', 'ぎゅー♡', '右も♡', '左も♡', 'とろーん♡', 'おやすみ♡', 'まだ起きてる？'],
    finish: '二人の間で、すやすや……そのまま、ぜんぶ出しちゃったね♡',
    chant: ['よしよし♡', 'ぎゅー♡', 'おやすみ♡'],
    fx: [{ at: 'start', do: 'status', id: 'dreamFog', turns: 2 }, { at: 'hit', do: 'spill', n: 1, chance: 0.35 }, W('bust'), ST('limp', 3)],
    mark: '姉妹の添い寝癖',
    event: {
      title: '桃と紫のあいだで',
      see: '「ベッドへ運んで……右からと、左から。ね、おねえちゃん」',
      tease: ['桃角の子の胸に、顔ごと沈められる', '紫角の子の手が、背中から、ゆっくりなでおろす', '「眠いの？ ……寝ていいよ。そのまま、出していいから」'],
      peak: '「「おやすみ……ぴゅっ♡」」',
      after: '「また、二人で寝かしつけてあげる」',
      fx: [{ do: 'spill', n: 3 }, W('bust', 21)]
    }
  }),
  P({
    id: 'remedialDemo', members: ['seniorWitch', 'dropoutMage'], name: '補習の実演', attr: 'bust', shapes: ['star', 'heart'], show: 'remedialDemo',
    ai: 'guard', climax: false, syn: ['guard', 'mend'],
    intro: ['では、実演します。……落ちこぼれさん、よく見ていて', 'は、はいっ！ 先輩の、お手本……！'],
    texts: ['ここが弱点です', 'はい、ここ♡', '失敗しました……！', 'ちっちゃく……なっちゃった', 'よく見て', '復習です♡', 'もう一回♡'],
    finish: '実演、おしまい。……落ちこぼれさん、ちゃんと覚えましたね？',
    chant: ['ここです♡', 'えいっ！', 'はい、復習'],
    fx: [{ at: 'start', do: 'shrink', turns: 4 }, { do: 'web', who: 1, points: 3 }, W('bust'), W('hand', 7), ST('weakExposed', 3)]
  }),
  P({
    id: 'crestTongue', members: ['crestGal', 'lickOnee'], name: '淫紋と見せなめ', attr: 'mouth', shapes: ['lips', 'heart'], show: 'crestTongue',
    ai: 'bait', climax: true, syn: ['gaze', 'breath'],
    intro: ['ね、お腹の淫紋、見て？ ……光ってるでしょ', '見てて。……ほら、ここ、なめたら、どうなると思う？'],
    texts: ['れろ……♡', '光った♡', '想像した？', 'どくん♡', 'もっと見て', 'れろれろ♡', 'また光った♡'],
    finish: '想像だけで、淫紋まで光っちゃった♡',
    chant: ['れろ♡', 'どくん♡', '光った♡'],
    fx: [{ do: 'gear', who: 0, id: 'lewdCrest' }, { do: 'meter', key: 'lickOnee.imagine', n: 6, max: 20 }, { do: 'density', n: 40 }, W('mouth'), W('gaze', 7)],
    mark: '淫紋の見せなめ癖',
    event: {
      title: '光る淫紋と、見せなめ',
      see: '「淫紋に、なめるとこ見せてあげる。……想像して？」',
      tease: ['ギャルのお腹の淫紋が、どくん、どくんと桃色に脈打つ', 'お姉さんの舌が、目の前で、ゆっくり何かをなぞる', '「ね、いま何を想像した？ ……淫紋、正直だよ」'],
      peak: '「「見てただけで……出ちゃった♡」」',
      after: '「次は、もっと近くで見せてあげる」',
      fx: [W('mouth', 21), { do: 'spill', n: 2 }]
    }
  }),
  P({
    id: 'almsCleansing', members: ['fallingAngel', 'whiteSucc'], name: '施しと清め', attr: 'bust', shapes: ['heart', 'cross'], show: 'almsCleansing',
    ai: 'guard', climax: false, syn: ['mend', 'soft'],
    intro: ['疲れたでしょう？ ……少し、わけてあげる', 'その弱さ、清めてさしあげます♡'],
    texts: ['はい、施し♡', '清めます', '楽になった？', 'そのぶん、借りね', '白く……', 'いただきます♡', 'もう少し、清めましょう'],
    finish: '楽になったでしょう？ ……借りと、器のぶん、ちゃんといただきました',
    chant: ['施し♡', '清め♡', 'いただきます'],
    fx: [{ do: 'meter', key: 'whiteSucc.vessel', n: 10, max: 30 }, { do: 'web', who: 0, points: 2 }, W('tempt'), ST('weakExposed', 3)]
  }),
  P({
    id: 'lootTribute', members: ['pirate', 'collarImp'], name: '略奪と上納', attr: 'hand', shapes: ['star', 'heart'], show: 'lootTribute',
    ai: 'wave', climax: false, syn: ['hunt', 'taste'],
    intro: ['いただき♡ ……積み荷、ちょうだい', '首輪、つけよっか。……上納、よろしくね♡'],
    texts: ['いただき♡', 'チャリン♡', '首輪♡', 'もう一枚', 'おすわり♡', 'ぜんぶ、あたいの', '稼いでね♡'],
    finish: 'お財布も首輪も、もう、あたいたちのもの♡',
    chant: ['いただき♡', 'チャリン♡', 'おすわり♡'],
    fx: [{ do: 'steal', goldPct: 0.12 }, { do: 'gear', who: 1, id: 'petCollar' }, W('hand'), ST('handLed', 3)]
  }),
  P({
    id: 'secretShelter', members: ['hushCat', 'rainOnee'], name: 'ないしょの雨宿り', attr: 'mouth', shapes: ['drop', 'heart'], show: 'secretShelter',
    ai: 'ambush', climax: true, syn: ['soak', 'breath'],
    intro: ['しーっ……みんなには、ないしょ', '雨、やまないね。……入っていきなよ'],
    texts: ['しーっ♡', 'ぽつ、ぽつ', 'ぺろっ♡', '聞こえちゃうよ', '傘の中、せまいね', 'ないしょ♡', '行かないで'],
    finish: '雨の音で、みんなには聞こえなかったね……ないしょ♡',
    chant: ['しーっ♡', 'ぽつぽつ', 'ないしょ♡'],
    fx: [{ at: 'start', do: 'cage', hp: 3, turns: 6, drain: 0.03 }, { do: 'blind', turns: 2 }, W('mouth'), ST('dreamFog', 2)],
    mark: 'ないしょの雨宿り癖',
    event: {
      title: '傘の下の、ないしょ',
      see: '「傘の中なら、仲間からも見えないよ。……しーっ」',
      tease: ['雨音にまぎれて、猫娘のざらざらの舌が、耳をなぞる', 'お姉さんのセーターの胸に、濡れた顔を押しつけられる', '「声、出したら、みんなに聞こえちゃうね♡」'],
      peak: '「「しーっ……ぴゅっ♡」」',
      after: '「また雨の日に、ないしょで、ね」',
      fx: [W('mouth', 21), { do: 'spill', n: 2 }]
    }
  }),
  P({
    id: 'scentQueue', members: ['squatBunny', 'scentBunny'], name: '香りの順番待ち', attr: 'hip', shapes: ['heart', 'bubble'], show: 'scentQueue',
    ai: 'guard', climax: true, syn: ['soft', 'breath'],
    intro: ['はい、次の方どうぞ♡ ……お席は、わたくしの下', '残り香、たっぷり吸ってから、並んでね'],
    texts: ['次の方♡', 'すーっ……', 'ずっしり♡', 'いい匂い？', '順番です', 'もう一周♡', 'まだ並んでますよ'],
    finish: 'お尻の下で、香りに溺れて……お客さま、本日の主役でした♡',
    chant: ['次の方♡', 'すーっ♡', 'ずっしり♡'],
    fx: [{ at: 'start', do: 'under', who: 0, part: 'hip', turns: 3 }, { do: 'density', n: 60 }, { at: 'hit', do: 'spill', n: 1, chance: 0.4 }, W('hip'), ST('limp', 3)],
    mark: '順番待ちの香り癖',
    event: {
      title: '香りの中の順番待ち',
      see: '「香りでとろとろにしてから……お尻の下で、順番に」',
      tease: ['香りのバニーの残り香が、鼻の奥まで甘く満ちる', 'しゃがんだお尻が、ゆっくり体重をかけてくる', '「次の方、どうぞ♡ ……まだ、ずーっと並んでますよ」'],
      peak: '「「はい、お次……ぴゅっ♡」」',
      after: '「明日も、列の先頭でお待ちしてます」',
      fx: [{ do: 'spill', n: 3 }, W('hip', 21)]
    }
  }),
  P({
    id: 'bellRush', members: ['bellGirl', 'crowdOnee'], name: '鈴の満員電車', attr: 'hip', shapes: ['star', 'heart'], show: 'bellRush',
    ai: 'herd', climax: false, syn: ['hunt', 'pincer'],
    intro: ['ちりん♡ ……鈴、つけてあげる', 'ごめんね、満員なの。……押さないで？'],
    texts: ['ちりん♡', 'むぎゅっ', '押さないで♡', 'どこにいても、聞こえるよ', 'ぎゅうぎゅう', 'ちりりん♡', '降りられないね'],
    finish: '鈴の音で、みんな集まってきちゃった♡ ……満員だね',
    chant: ['ちりん♡', 'むぎゅっ', 'ぎゅうぎゅう'],
    fx: [{ do: 'gear', who: 0, id: 'bellCollar' }, { do: 'meter', key: 'bellGirl.bell', n: 1, max: 3 }, { do: 'lure', who: 1 }, W('crowd'), W('hip', 7)]
  }),
  P({
    id: 'hoardCopy', members: ['dragonMiko', 'copyImp'], name: '宝物庫のちゅー', attr: 'bust', shapes: ['star', 'heart'], show: 'hoardCopy',
    ai: 'bait', climax: false, syn: ['taste', 'power'],
    intro: ['宝物庫へ、ようこそ。……ぜんぶ、置いていけ', '宝物庫で、ちゅーしてあげる♡ ……ぜんぶ置いていってね'],
    texts: ['いただくぞ', 'ちゅっ♡', 'こぼれた', '拾っとくね♡', '宝物じゃ', 'もう一回♡', 'ぜんぶ、巣へ'],
    finish: 'こぼれたものは、ぜんぶ宝物庫へ。……小悪魔のちゅーも、よく効いた',
    chant: ['いただくぞ', 'ちゅっ♡', '宝物じゃ'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.5 }, { do: 'pick', range: 4 }, { do: 'earLock', who: 1 }, { do: 'meter', key: 'dragonMiko.hoard', n: 5, max: 30 }, W('bust'), ST('gazeLocked', 2)]
  }),
  // ---- 3 人組 ----
  P({
    id: 'fallenChapel', members: ['pinkSaint', 'whiteSucc', 'fallingAngel'], name: '堕ちた聖堂の祈り', attr: 'bust', shapes: ['cross', 'heart'], show: 'fallenChapel',
    ai: 'guard', climax: true, syn: ['mend', 'revive'],
    intro: ['祈りましょう。……あなたの負けを、数えながら', 'わたくしが、清めて', 'わたしが、施してあげる'],
    texts: ['祈りを♡', '清めます', '施し♡', 'あと、ひとつ', '白く……', '数えましょう', '懺悔して？'],
    finish: '祈りは、届きました。……あなたの負けは、ぜんぶ記録しましたよ',
    chant: ['祈りを', '清め♡', '施し♡'],
    fx: [{ at: 'start', do: 'status', id: 'dreamFog', turns: 2 }, { do: 'meter', key: 'whiteSucc.vessel', n: 10, max: 30 }, { do: 'web', who: 0, points: 4 }, W('bust'), W('tempt', 7), ST('weakExposed', 3)],
    mark: '堕ちた聖堂の祈り癖',
    event: {
      title: '三人の祈りの中で',
      see: '「ひざまずいて。……三人で、あなたのために祈ります」',
      tease: ['桃色の聖女が、胸に抱いて、負けた数を耳元で数えあげる', '純白のサキュバスの羽が、背中から、白く包みこむ', '堕ちかけの天使が、額に口づけて「楽になって」とささやく'],
      peak: '「「「アーメン……♡」」」',
      after: '「また、祈りに来てくださいね。何度でも」',
      fx: [W('bust', 21), { do: 'spill', n: 3, web: true }]
    }
  }),
  P({
    id: 'castleLords', members: ['clawFiend', 'queenSucc', 'violetHorn'], name: '城の主たちの宴', attr: 'foot', shapes: ['heart', 'star'], show: 'castleLords',
    ai: 'guard', climax: true, syn: ['guard', 'power'],
    intro: ['皆の者、見ておれ', '跪きなさい。……宴の主役よ', 'ふふ、わたしは、上から見てるね'],
    texts: ['献上じゃ', '踏むわよ♡', '見てるよ', 'もっと低く', 'いい顔♡', '宴の主役♡', 'まだ足りぬ'],
    finish: '宴の主役は、玉座の前で、三人の下……ふふ、よく似合う',
    chant: ['献上じゃ', '跪け♡', '見てるよ'],
    fx: [{ at: 'start', do: 'carry', to: 'partner', who: 0 }, { do: 'meter', key: 'clawFiend.tribute', n: 8, max: 40 }, { do: 'meter', key: 'queenSucc.obey', n: 2, max: 9 }, W('foot'), ST('footTamed', 3)],
    mark: '城の宴の足置き癖',
    event: {
      title: '玉座の宴',
      see: '「玉座の前へ連れて参れ。……今宵の宴の、主役じゃ」',
      tease: ['爪の大悪魔が玉座から足を伸ばし、足の裏で顔を撫でる', '女王さまのヒールが、背中の上で拍子をとる', '紫角のサキュバスが上からのぞきこみ「ほら、みんな見てるよ」とささやく'],
      peak: '「「「献上♡」」」',
      after: '「次の宴にも、這ってくるがよい」',
      fx: [W('foot', 21), { do: 'web', who: 0, points: 4 }]
    }
  }),
  P({
    id: 'afterSchool', members: ['seniorWitch', 'prefect', 'dropoutMage'], name: '放課後の居残り', attr: 'hand', shapes: ['card', 'star'], show: 'afterSchool',
    ai: 'herd', climax: false, syn: ['hunt', 'guard'],
    intro: ['では、居残りの授業を始めます', '違反、三つ。……残りなさい', 'せ、先輩！ 今日こそ、失敗しません……！'],
    texts: ['はい、ここ', '違反♡', '失敗しました……！', '記録しました', '復習です', 'ちっちゃく……', 'まだ終わりませんよ'],
    finish: '居残り、おしまい。……明日も、残ってもらいますね',
    chant: ['復習です', '違反♡', 'えいっ！'],
    fx: [{ at: 'start', do: 'cage', hp: 5, turns: 8, drain: 0.02 }, { do: 'meter', key: 'prefect.violation', n: 1, max: 9 }, { do: 'web', who: 2, points: 3 }, W('hand'), W('tempt', 7), ST('handLed', 3)]
  }),
  // ================= ステージごとのゲストとの組（2026-12-05。data/stageGuests.js・docs/final-girls/stage-guests.md） =================
  //   guest：その組が「ゲストの組」として出るステージ。そのステージの子 ＋ ほかのステージから来た子。invite を高めにして、そろいやすく
  // ---- 迷宮（ステージ 1）：深いところから、下見に来た子 ----
  P({
    id: 'firstPractice', guest: 'dungeon', members: ['bustSuccubus', 'traineeSuccubus'], name: '先輩サキュバスの実習', attr: 'bust', shapes: ['heart', 'star'], show: 'firstPractice',
    ai: 'guard', climax: true, invite: 0.5, syn: ['guard', 'soft'],
    intro: ['はい、今日の実習台は、この子よ。……よく見ててね', 'は、はいっ先輩！ ……よろしくお願いします、実習台さん♡'],
    texts: ['ここよ♡', 'こ、ここですか？', 'むにゅ♡', 'じょうず♡', 'もっと押しつけて', 'えいっ♡', '実習台さん、がんばって'],
    finish: '実習、合格♡ ……実習台さんのおかげね',
    chant: ['ここよ♡', 'えいっ♡', 'むにゅ♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.3 }, { do: 'web', who: 1, points: 2 }, W('bust'), ST('limp', 3)],
    mark: '実習台の癖',
    event: {
      title: '実習台',
      see: '「胸はね、こうやって、顔ごと包むの。……はい、やってみて」',
      tease: ['先輩の大きな胸に、顔をうずめられたまま、後輩の手が、ぎこちなく胸をなぞる', '「先輩、この人、ぴくってしました！」「そう、そこが弱いところ。ノートに書いておきなさい」', '「実習台さん、もうちょっとだけ、がまんしててくださいね……合格したいので♡」'],
      peak: '「「はい、実習、合格♡」」',
      after: '「次の実習も、あなたにお願いするね」',
      fx: [{ do: 'spill', n: 2 }, W('bust', 21)]
    }
  }),
  P({
    id: 'maidTraining', guest: 'dungeon', members: ['jitoMaid', 'nekoMaid'], name: '新人メイドの研修', attr: 'hand', shapes: ['paw', 'heart'], show: 'maidTraining',
    ai: 'herd', climax: false, invite: 0.5, syn: ['hunt', 'mend'],
    intro: ['……新人。ご主人さまの、お世話のしかた。見てて', 'はいにゃ、先輩！ ご主人さま、おとなしくしててくださいにゃ♡'],
    texts: ['……こう', 'こうですかにゃ？', '……ちがう', 'ふきふき♡', 'にゃ♡', '……よし', 'ご主人さま、じっとして'],
    finish: '……研修、おしまい。ご主人さま、新人に甘いですね',
    chant: ['……こう', 'にゃ♡', '……よし'],
    fx: [{ at: 'start', do: 'status', id: 'handLed', turns: 3 }, W('hand'), ST('dependent', 3)]
  }),
  P({
    id: 'collarDelivery', guest: 'dungeon', members: ['kissDevil', 'collarImp'], name: 'お城からの首輪', attr: 'mouth', shapes: ['lips', 'heart'], show: 'collarDelivery',
    ai: 'bait', climax: true, invite: 0.5, syn: ['breath', 'hunt'],
    intro: ['ちゅっ♡ ……ねえ、お城から、プレゼントが来てるよ', 'お届けものでーす♡ ……サイズ、ぴったりだと思うよ'],
    texts: ['ちゅっ♡', 'かちっ♡', 'ほら、つけて', 'ちゅ……♡', '似合う♡', 'お城で待ってるって', 'ぺっと♡'],
    finish: 'キスしてるあいだに、首輪、ついちゃったね♡ ……お城で待ってるって',
    chant: ['ちゅっ♡', 'かちっ♡', 'ぺっと♡'],
    fx: [{ at: 'start', do: 'gear', who: 1, id: 'petCollar' }, W('mouth'), ST('charmed', 2)],
    mark: '首輪の口づけ癖',
    event: {
      title: '首輪の試着',
      see: '「キスで、気をそらしてるうちに……はい、かちっ♡」',
      tease: ['小悪魔の唇が、何度も何度も、首すじと唇を行き来する', 'そのあいだに、首のまわりで、冷たい輪が、かちりと閉じる', '「ほら、首輪つけたまま、キスされてる。……お城の子たちに、見せたいなあ」'],
      peak: '「「はい、お届け、完了♡」」',
      after: '「首輪、外しちゃだめだよ。……お城で、ちゃんと確かめるから」',
      fx: [W('mouth', 21), { do: 'web', who: 1, points: 2 }]
    }
  }),
  // ---- 草原（ステージ 2）：野原へ、遊びに来た子 ----
  P({
    id: 'meadowNap', guest: 'meadow', members: ['thighBunny', 'clingBunny'], name: '草むらのひざまくら', attr: 'hip', shapes: ['petal', 'heart'], show: 'meadowNap',
    ai: 'pincer', climax: false, invite: 0.5, syn: ['soft', 'pincer'],
    intro: ['おひるね、しよ♡ ……ふともも、空いてるよ', 'じゃあ、わたしは横から……ぎゅーってする♡'],
    texts: ['むちっ♡', 'ぎゅー♡', 'おひるね♡', 'すりすり', 'あったかい♡', 'はなれないよ', 'ねんね♡'],
    finish: 'ひざまくらと、くっつき……もう、起き上がれないね♡',
    chant: ['むちっ♡', 'ぎゅー♡', 'ねんね♡'],
    fx: [{ at: 'start', do: 'status', id: 'dreamFog', turns: 2 }, W('hip'), ST('limp', 3)]
  }),
  P({
    id: 'pastureMilk', guest: 'meadow', members: ['bustOnee', 'milkMama'], name: '牧場のミルクのみ', attr: 'bust', shapes: ['drop', 'heart'], show: 'pastureMilk',
    ai: 'guard', climax: true, invite: 0.5, syn: ['soft', 'mend'],
    intro: ['お外で飲むミルクは、おいしいのよ。……ほら、こっち', 'お屋敷から、しぼりたてを持ってきたの。……甘えていいのよ'],
    texts: ['ごくごく♡', 'むにゅ♡', 'あーん♡', 'よしよし', 'もっと飲んで', 'おかわり♡', 'お日さま、きもちいいね'],
    finish: '草の上で、ミルクと胸に挟まれて……すっかり、赤ちゃんね♡',
    chant: ['あーん♡', 'むにゅ♡', 'ごくごく♡'],
    fx: [{ at: 'start', do: 'shrink', turns: 3 }, W('bust'), ST('dependent', 3)],
    mark: '牧場のミルク癖',
    event: {
      title: '草の上の授乳',
      see: '「シートを敷いて……はい、お姉さんたちのあいだに、ごろん」',
      tease: ['ふたつの大きな胸に、右と左から、顔をはさまれる', '「ミルク、こぼれてるわよ。……あらあら、下のほうまで」', '「赤ちゃんは、がまんしなくていいの。……お日さまの下で、ぜんぶ出しちゃいなさい」'],
      peak: '「「はい、ごくん……♡ じょうずに出せたね」」',
      after: '「また、ピクニックしましょうね。……今度は、もっと遠くまで」',
      fx: [{ do: 'spill', n: 2 }, W('bust', 21)]
    }
  }),
  P({
    id: 'grassSecret', guest: 'meadow', members: ['soleImp', 'hushCat'], name: '草むらのないしょ', attr: 'foot', shapes: ['paw', 'petal'], show: 'grassSecret',
    ai: 'ambush', climax: false, invite: 0.5, syn: ['hunt', 'breath'],
    intro: ['しーっ……草むらの中なら、だれにも見えないよ', 'あしのうら、こっち♡ ……ないしょで、ふみふみしてあげる'],
    texts: ['しーっ♡', 'ふみふみ', 'くちゅ♡', 'ないしょね', 'ぐりぐり♡', '声、がまん', 'にゃ♡'],
    finish: '草むらの中で、ないしょで……もう、くせになっちゃったね♡',
    chant: ['しーっ♡', 'ふみふみ', 'ないしょ♡'],
    fx: [{ at: 'start', do: 'earLock', who: 1 }, W('foot'), W('ear', 7), ST('footTamed', 3)]
  }),
  // ---- 繁華街（ステージ 3）：夜の街に、出稼ぎに来た子 ----
  P({
    id: 'streetBell', guest: 'district', members: ['kissBunny', 'bellGirl'], name: '客引きの鈴', attr: 'mouth', shapes: ['lips', 'star'], show: 'streetBell',
    ai: 'bait', climax: true, invite: 0.5, syn: ['breath', 'gaze'],
    intro: ['ちゅっ♡ ……おにいさん、寄ってって♡', 'ちりんっ♡ ……一名さま、ごあんなーい♡'],
    texts: ['ちゅっ♡', 'ちりん♡', '寄ってって', 'こっちこっち♡', 'ちりりん♡', 'ちゅ♡', 'ごあんない♡'],
    finish: 'キスと鈴に引かれて……お店の奥まで、来ちゃったね♡',
    chant: ['ちゅっ♡', 'ちりん♡', 'ごあんない♡'],
    fx: [{ at: 'start', do: 'gear', who: 1, id: 'bellCollar' }, { do: 'lure', who: 0 }, W('mouth'), W('tempt', 7), ST('charmed', 2)],
    mark: '客引きの鈴癖',
    event: {
      title: '一名さま、ごあんない',
      see: '「投げキッスで、足を止めて……鈴で、お店の奥まで♡」',
      tease: ['ネオンの下で、バニーの投げキッスが、何度も唇に届く', 'ちりん、ちりん……首の鈴が鳴るたびに、足が、勝手にお店のほうへ', '「お代は、経験値でいいよ♡ ……ほら、もう払う準備、できてるね」'],
      peak: '「「ちりんっ♡ ……お会計でーす♡」」',
      after: '「また来てね♡ ……鈴の音がしたら、思い出して」',
      fx: [W('mouth', 21), W('tempt', 14)]
    }
  }),
  P({
    id: 'pocketPlead', guest: 'district', members: ['pleadBunny', 'pirate'], name: 'おねだりの身ぐるみ', attr: 'hand', shapes: ['heart', 'star'], show: 'pocketPlead',
    ai: 'pincer', climax: false, invite: 0.5, syn: ['pincer', 'power'],
    intro: ['ねえ、お願い……ちょっとだけ、ちょうだい？', 'へへっ、そのあいだに……財布は、いただきだよ'],
    texts: ['お願い♡', 'ちょうだい♡', 'いただき', 'ちゃりん♡', 'もうちょっと', 'へへっ', 'ありがと♡'],
    finish: 'おねだりに見とれてるあいだに、すっからかん♡',
    chant: ['お願い♡', 'いただき', 'ちゃりん♡'],
    fx: [{ do: 'steal', goldPct: 0.15 }, W('hand'), W('tempt', 7), ST('handLed', 3)]
  }),
  P({
    id: 'lastTrain', guest: 'district', members: ['clingBunny', 'crowdOnee'], name: '終電の満員', attr: 'bust', shapes: ['heart', 'dot'], show: 'lastTrain',
    ai: 'herd', climax: true, invite: 0.5, syn: ['pincer', 'soft'],
    intro: ['きゃっ……揺れるね。……くっついちゃうけど、いい？', '満員だから、しかたないわよね。……ほら、押されちゃう♡'],
    texts: ['ぎゅう♡', 'むにゅ', 'ごめんね♡', '揺れるね', '動けないね', 'もっと奥へ', 'ぎゅうぎゅう♡'],
    finish: '終電の満員で、前も後ろも……降りる駅、過ぎちゃったね♡',
    chant: ['ぎゅう♡', 'むにゅ', '揺れるね'],
    fx: [{ at: 'start', do: 'cage', hp: 4, turns: 6, drain: 0.025 }, W('bust'), W('crowd', 7), ST('limp', 3)],
    mark: '満員の押しつけ癖',
    event: {
      title: '降りられない終電',
      see: '「前から、くっつきバニー。後ろから、満員のお姉さん。……動けないわね」',
      tease: ['電車が揺れるたびに、前の胸と、後ろの胸に、交互に押しつぶされる', '「声、出しちゃだめよ。……まわり、みんな見てるんだから」', '「つぎの駅まで、がまんできる？ ……あら、もう無理そう」'],
      peak: '「「はい、終点……♡ 出ちゃったね」」',
      after: '「明日の終電も、同じ車両でね」',
      fx: [{ do: 'spill', n: 2 }, W('crowd', 14), W('bust', 14)]
    }
  }),
  // ---- 淫魔城（ステージ 5）：城に召し上げられた子 ----
  P({
    id: 'collarHandover', guest: 'brothel', members: ['collarImp', 'tamer'], name: '首輪の引き渡し', attr: 'hand', shapes: ['paw', 'heart'], show: 'collarHandover',
    ai: 'herd', climax: false, invite: 0.5, syn: ['hunt', 'guard'],
    intro: ['お屋敷から来たトレーナーさんに、引き渡しまーす♡', 'はい、受け取りました。……しつけは、ここからよ'],
    texts: ['おすわり', 'かちっ♡', 'お手', 'いい子', 'ぐいっ♡', 'まて', 'よし♡'],
    finish: '首輪ごと、引き渡されちゃったね。……新しいご主人さまに、ごあいさつ♡',
    chant: ['おすわり', 'かちっ♡', 'よし♡'],
    fx: [{ at: 'start', do: 'gear', who: 0, id: 'petCollar' }, W('hand'), ST('footTamed', 3), ST('dependent', 3)]
  }),
  P({
    id: 'veiledConfession', guest: 'brothel', members: ['fallingAngel', 'maskedNun'], name: '仮面の告解', attr: 'mouth', shapes: ['cross', 'heart'], show: 'veiledConfession',
    ai: 'guard', climax: true, invite: 0.5, syn: ['guard', 'breath'],
    intro: ['わたし……まだ、堕ちきってないの。……一緒に、祈って？', '……告解なさい。堕ちかけの天使と、ふたりで聞きます'],
    texts: ['……告白を', 'ゆるして♡', 'ちゅ……', 'もっと話して', '……罪です', 'いっしょに堕ちよ', 'アーメン♡'],
    finish: '告解のたびに、ふたりで堕ちていく……罪は、ぜんぶ、あなたのせい♡',
    chant: ['……告白を', 'ゆるして♡', 'アーメン♡'],
    fx: [{ at: 'start', do: 'earLock', who: 1 }, W('mouth'), W('ear', 7), ST('weakExposed', 3)],
    mark: '仮面の告解癖',
    event: {
      title: '告解室の、ふたり',
      see: '「格子の向こうに、仮面のシスター。……となりに、堕ちかけの天使」',
      tease: ['仮面のシスターの唇が、格子ごしに、耳もとで「罪を」とささやく', '堕ちかけの天使が、羽で目をふさぎながら、そっと唇を重ねる', '「告白するたびに、わたしの羽、黒くなるの。……あなたのせいよ？」'],
      peak: '「「……ゆるします♡」」',
      after: '「また、告解にいらっしゃい。……罪が、たまったころに」',
      fx: [W('mouth', 21), W('ear', 14)]
    }
  }),
  P({
    id: 'shrinkLesson', guest: 'brothel', members: ['seniorWitch', 'shrinkWitch'], name: 'ちいさくする補習', attr: 'hand', shapes: ['star', 'heart'], show: 'shrinkLesson',
    ai: 'guard', climax: false, invite: 0.5, syn: ['guard', 'mend'],
    intro: ['今日は、外部の先生に来ていただきました。……ちいさくする魔法です', 'ふふ、よろしくね。……さあ、ちいさくなろうか'],
    texts: ['ちいさく♡', 'はい、ここ', 'もっと♡', '手のひらサイズ', 'よく見て', '復習よ', 'かわいい♡'],
    finish: '補習、おしまい。……手のひらの上で、よくがんばったわね♡',
    chant: ['ちいさく♡', 'はい、ここ', '復習よ'],
    fx: [{ at: 'start', do: 'shrink', turns: 5 }, { at: 'hit', do: 'spill', n: 1, chance: 0.3 }, W('hand'), ST('weakExposed', 3)]
  }),
  // ---- 淫魔城の地図ごとのゲストとの組（2026-12-05 作り直し。data/castleCast.js） ----
  P({
    id: 'banquetDance', guest: 'brothel', members: ['bellGirl', 'veilDancer'], name: '宴の余興', attr: 'hip', shapes: ['ribbon', 'star'], show: 'banquetDance',
    ai: 'herd', climax: false, invite: 0.5, syn: ['gaze', 'hunt'],
    intro: ['ちりん♡ ……宴の余興、はじまるよ', 'ヴェールの向こう、見ていてね。……目を、はなさないで'],
    texts: ['ちりん♡', 'ひらり', '見てて♡', 'くるっ', 'ほら、こっち', 'ちりりん♡', '拍手は？'],
    finish: '余興の主役は、見とれて動けないあなた。……客席のみんな、笑ってるよ♡',
    chant: ['ちりん♡', 'ひらり', '見てて♡'],
    fx: [{ do: 'meter', key: 'bellGirl.bell', n: 1, max: 3 }, W('gaze'), W('hip', 7), ST('gazeLocked', 3)]
  }),
  P({
    id: 'milkSqueeze', guest: 'brothel', members: ['milkMama', 'squatBunny'], name: '授乳と搾り', attr: 'bust', shapes: ['drop', 'heart'], show: 'milkSqueeze',
    ai: 'guard', climax: true, invite: 0.5, syn: ['soft', 'mend'],
    intro: ['はーい、お乳の時間よ♡ ……吸っていていいからね', '下は、わたくしが搾っておきますね♡ ……ご安心を'],
    texts: ['ちゅう、ちゅう♡', 'いい子ね', 'ぎゅっ', 'ずっしり♡', '搾れてますよ', 'もっと吸って', 'ぴゅっ♡'],
    finish: '吸っているあいだに、ぜんぶ搾られちゃった。……お乳と、交換ね♡',
    chant: ['ちゅう♡', 'ぎゅっ', 'ぴゅっ♡'],
    fx: [{ at: 'start', do: 'under', who: 1, part: 'hip', turns: 3 }, { at: 'hit', do: 'spill', n: 1, chance: 0.4 }, W('bust'), W('hip', 7), ST('dependent', 3)],
    mark: '授乳搾りの癖',
    event: {
      title: '搾りの台の、ふたり',
      see: '「お乳を吸わせながら……下は、バニーさんが搾ってあげる」',
      tease: ['ミルクのお姉さんが、頭を胸に抱きよせる。「はい、ちゅうちゅうして♡」', 'しゃがんだバニーが、ゆっくり腰を落として、下から搾りはじめる', '「吸うたびに、下から出ていくの。……ね、気持ちいいでしょう？」'],
      peak: '「「はい、搾れた♡」」',
      after: '「空いた台は、あなたの分。……また、吸いにおいで」',
      fx: [{ do: 'spill', n: 3 }, W('bust', 21)]
    }
  }),
  P({
    id: 'jealousPamper', guest: 'brothel', members: ['pamperOnee', 'violetHorn'], name: '甘やかしの取り合い', attr: 'hand', shapes: ['heart', 'moon'], show: 'jealousPamper',
    ai: 'pincer', climax: true, invite: 0.5, syn: ['pincer', 'soft'],
    intro: ['この子は、わたしが甘やかすの。……ね？', 'あら、わたしの寝室に来た子よ？ ……返してもらうわ'],
    texts: ['こっちよ♡', 'わたしの', 'よしよし', 'かぷっ', '取らないで', 'どっちが好き？', 'ふたりで♡'],
    finish: '取り合いのあいだに、どっちにも甘えて果てちゃった。……ずるい子♡',
    chant: ['こっちよ♡', 'わたしの', 'ふたりで♡'],
    fx: [{ at: 'start', do: 'earLock', who: 1 }, W('ear'), W('hand', 7), ST('dependent', 3)],
    mark: '取り合いの甘え癖',
    event: {
      title: '寝室の、取り合い',
      see: '「甘やかしのお姉さんと、紫の角の淫魔。……どっちに甘えるの？」',
      tease: ['右から、お姉さんが「よしよし、こっちにおいで」と頭をなでる', '左から、紫の角の淫魔が「その子、わたしのよ」と耳をかむ', '「「どっちが好きなの？ ……言わなくていいわ。顔に、両方って書いてある♡」」'],
      peak: '「「ふたりのものね♡」」',
      after: '「次は、どっちの寝室に来る？」',
      fx: [{ do: 'spill', n: 2 }, W('ear', 21)]
    }
  })
];



export const COMBO_BY_ID2 = Object.fromEntries(GIRL_COMBOS.map((c) => [c.id, c]));
export const GIRL_PAIRS = GIRL_COMBOS.filter((c) => c.members.length === 2);
export const GIRL_TRIOS = GIRL_COMBOS.filter((c) => c.members.length >= 3);

/** その子が入っている組（2 人組・3 人組） */
export function combosWith(speciesId) {
  return GIRL_COMBOS.filter((c) => c.members.includes(speciesId));
}
