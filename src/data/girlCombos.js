// File: src/data/girlCombos.js
// 女の子の組み合わせ（2026-11-28。docs/girls/combos.md）。2 人組・3 人組。2026-12-10 改革：組は、そろうステージでだけ組む（data/comboHome.js・docs/combo-reform.md）
//   battle/combatGirlCombo.js が使う。組み合わせ技そのもの（カットイン・連撃・決め・連携拘束）は battle/combatCombo.js
//
// 項目
//   id・members（並び＝役。0 番が先導・前／1 番が本命・後ろ。3 人組は 3 人）
//   name・attr（演出の部位）・shapes（散る形）
//   ai：二人の動き方（pincer 挟み撃ち・bait 囮・guard 護衛・herd 追い込み・wave 波状・ambush 待ち伏せ・
//       2026-12-10：leash 鎖（0 番のとなりにくっついて歩く）・stalk つけ回し（正面にいると背中へ回る）・surround 取り囲み（等間隔に散る）・crowd 押しくら（相方と並んで押しよせる））
//   invite：片方が湧いたとき、相方を連れてくる確率（その組がそろうステージだけ。省略：2 人組 0.35・3 人組 0.2）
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
//   leash { who, turns, range, drain } その子と鎖でつながる。range マスより離れると、毎ターン引っぱられて我慢 drain（2026-12-10）
//   trail { turns, n }             匂い・鈴の音が残る。毎ターン、近くの子 n 人に居場所を知られる（2026-12-10）
//   pinch { turns, density, finalMul, range, parts, tip, mode } ふたりはさみ：組の子のチャームポイントが、濃さの管を左右からはさんで、毎ターン、濃くする（2026-12-20。学園の組）
//   jealous（組の項目）             片方を叩くと、もう片方が嫉妬して強くなる（その階のあいだ）

import { ACADEMY_COMBOS } from './academyCombos.js';
import { LAGOON_COMBOS } from './lagoonCombos.js';
import { TOWN_COMBOS } from './townCombos.js';
import { FOUR_COMBOS } from './fourCombos.js';
import { W, ST } from './comboParts.js';

// 専用イベントの文：「」で始まらない文は地の文なので、（）で囲む（画面は、括弧のついた文をそのまま出す）
const narr = (t) => (t && !/^[「（]/.test(t) ? `（${t}）` : t);
const P = (o) => ({
  invite: null, syn: [], fx: [], climax: false, ...o,   // invite：連れてくる確率（null なら balance.girlCombo.invite の pairChance・trioChance。2026-11-30）
  ...(o.event ? { event: { ...o.event, see: narr(o.event.see), tease: o.event.tease.map(narr), peak: narr(o.event.peak), after: narr(o.event.after) } } : {})
});
const M = (key, n, max = 100) => ({ do: 'meter', key, n, max });

export const GIRL_COMBOS = [
  // ================= 2 人組 =================
  P({
    id: 'heartDuet', members: ['pleadBunny', 'loveBunny'], name: 'ハートの檻の二重奏', attr: 'bust', shapes: ['heart', 'heartLine'],
    ai: 'pincer', climax: true, syn: ['pincer', 'breath'],
    intro: ['お願い、です……逃げないで、ください', 'わたしたちの檻の中に、いて♡'],
    texts: ['お願い♡', 'すき♡', 'もっと♡', '離れないで♡', 'ぎゅー♡', 'ずっと、ここ♡', 'わたしたちだけ見て♡'],
    finish: '檻の中なら、ずっといっしょ♡',
    chant: ['せーの、すき♡', 'お願い、ちょうだい♡', 'ふたりの檻で、ね♡', '檻の鍵、もう捨てちゃった', '出たくない顔、してる♡'],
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
    intro: ['ほら、前を見て。……あたしの胸、見てなさい', '後ろは、わたしの手で、ぜんぶしてあげる♡'],
    texts: ['しこ……♡', 'ほら、前に出して♡', 'しゅっ、しゅっ♡', 'あたしにかけたいんでしょ？', 'がまん、できる？♡', 'もうすぐ、ね♡'],
    finish: '前の子に、ぜんぶ浴びせちゃった……♡',
    chant: ['後ろから、しこしこ♡', '前で、受けとめてあげる', 'せーの、どぴゅ♡', '前を見たまま、我慢してね', 'あと少しで、前にかかるね♡'],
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
    id: 'bustPrison', members: ['plumpGal', 'bustSuccubus'], name: '前後のおっぱい牢獄', attr: 'bust', shapes: ['heart', 'bubble'], show: 'bustPrison',
    ai: 'pincer', climax: true, syn: ['soft', 'pincer'],
    intro: ['牢屋の中で、前から、むちっ♡', '後ろからも、むにゅぅ♡ ……鍵は、おっぱいの中'],
    texts: ['むにゅ♡', 'むちっ♡', '前から♡', '後ろから♡', '鉄格子より、やわらかいでしょ？', '息、できる？♡', 'おっぱいだけ見てて♡'],
    finish: '前も後ろも、おっぱいの牢屋……出られないね♡',
    chant: ['せーの、むにゅっ♡', 'ぎゅ～っ♡', '挟んで、しぼって♡', '出口は、谷間の奥だよ♡', '鉄格子より、逃げにくいね'],
    fx: [M('bustSuccubus.addict', 35), M('plumpGal.thrill', 25), W('bust'), ST('limp', 3)],
    mark: 'おっぱい牢獄の癖',
    event: {
      title: 'おっぱい負けの宣告',
      see: '「顔、真っ赤……もう、おっぱいのことしか考えられないのね」',
      tease: ['牢屋の壁ぎわで、前からも後ろからも、柔らかさに押しつぶされる', '「ほら、言っていいよ？ おっぱいに負けました、って」', '「言えないの？ じゃあ、体に言わせてあげる♡」'],
      peak: '「「はい、おっぱい負け……♡」」',
      after: '「これからは、胸を見るたびに、この牢屋を思い出すのよ♡」',
      fx: [M('bustSuccubus.addict', 100), W('bust', 21), W('bustSlave', 10)]
    }
  }),
  P({
    id: 'blindBreath', members: ['sweetOnee', 'pinkBreathImp'], name: '目隠しの吐息', attr: 'mouth', shapes: ['heartLine', 'bubble'], show: 'blindBreath',
    ai: 'stalk', climax: false, syn: ['breath', 'gaze'],
    intro: ['だーれだ♡ ……こわくないよ、お姉さんの手だから', '見えないあいだに、ふぅ～っ♡'],
    texts: ['ふぅ～♡', 'どこ吸われてるか、わかる？', 'いいこ、いいこ♡', 'はぁ……♡', '見えないと、敏感だね', 'ふーっ♡'],
    finish: '見えないまま、とろけちゃったね♡ ……まだ、手は離さない',
    chant: ['だーれだ♡', 'ふぅ～っ♡', 'いいこにしてて♡', '次は、どこに吐息かな？', '見えないほうが、感じるね♡'],
    fx: [{ at: 'start', do: 'blind', turns: 4 }, M('sweetOnee.relief', 20), W('mouth', 21), ST('dreamFog', 5)]
  }),
  P({
    id: 'tripSit', members: ['soleImp', 'hipOnee'], name: '足払いと尻敷き', attr: 'hip', shapes: ['heart', 'star'], show: 'tripSit',
    ai: 'herd', climax: true, syn: ['hunt', 'pincer'],
    intro: ['えいっ、足払い♡ 草の上なら、痛くないでしょ', '転んだところに……どすんっ♡'],
    texts: ['どすん♡', 'ぐりぐり♡', 'にゅっこにゅっこ♡', '重い？♡', '動けないね♡', '足の裏も、ほら♡'],
    finish: '草原の座布団、できあがり♡',
    chant: ['せーの、どすん♡', 'ぐりぐり～♡', '足でもほぐしてあげる♡', '座布団は、動かないの♡', '起きようとしても、どすん'],
    fx: [{ at: 'start', do: 'status', id: 'charmed', turns: 2 }, W('hip'), W('foot', 7), M('soleImp.loose', 30)],
    mark: '尻敷かれ癖',
    event: {
      title: '座布団にされる',
      see: '「動けないね♡ ……じゃあ、このまま」',
      tease: ['お尻お姉さんに座られたまま、足の裏で胸をほぐされる', '「顔、お尻の下でとろけてる♡」', '「ほら、座布団は、おとなしく出すの」'],
      peak: '「「座布団から、ぴゅっ♡ ……お行儀わるーい」」',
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
    chant: ['ふりふり♡', '後ろから、ぎゅっ♡', 'よそ見、だーめ♡', '前ばっかり見てるね♡', 'ポケット、軽くなってるよ？'],
    fx: [M('thiefChan.kamo', 25), M('fallenDancer.fever', 25), W('gaze', 21), ST('gazeLocked', 4)]
  }),
  P({
    id: 'stealUse', members: ['nekoMaid', 'hipThief'], name: '盗んで、使う', attr: 'hand', shapes: ['star', 'heart'],
    ai: 'wave', climax: false, syn: ['hunt', 'taste'],
    intro: ['にゃ～♡ そのお財布、いただきにゃ', 'お尻で気を引いてるうちにね♡'],
    texts: ['すりっ♡', 'にゃっ♡', 'ほら、こっち♡', 'もーらい♡', '数えてみる？♡', 'これで、何しよっか♡'],
    finish: 'ごしゅじんのお金で、ごしゅじんを買っちゃったにゃ♡',
    chant: ['にゃ～♡', 'お尻で、ぎゅっ♡', 'もっと出して♡', 'ちゃりん、ちゃりん♡', 'お財布、どんどん軽くなるね'],
    fx: [{ do: 'steal', goldPct: 0.25 }, ST('handLed', 4), W('hand', 21)]
  }),
  P({
    id: 'drunkPamper', guest: 'district', members: ['meltBunny', 'sweetOnee'], name: 'とろけさせて、甘やかす', attr: 'hand', shapes: ['bubble', 'heart'], show: 'drunkPamper',
    ai: 'guard', climax: true, syn: ['mend', 'breath'],
    intro: ['とろ～ん……お尻、熱いでしょ？', 'よしよし、とろけちゃったね♡ 甘えていいのよ'],
    texts: ['とろ～♡', 'よしよし♡', 'ふわふわ？', 'いい子いい子♡', 'もう一杯♡', 'お顔、ゆるゆる♡'],
    finish: 'とろけて甘えて、もう立てないね♡',
    chant: ['よしよし♡', 'とろ～ん♡', '甘えて、出しちゃお♡', 'ふにゃふにゃだね♡', 'もう、立たなくていいの'],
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
    id: 'tinyPillow', members: ['shrinkWitch', 'peachHorn'], name: 'ちいさな抱き枕', attr: 'bust', shapes: ['heart', 'moon'], show: 'tinyPillow',
    ai: 'pincer', climax: true, syn: ['pincer', 'soft'],
    intro: ['ちっちゃくなぁれ♡', 'わあ、ちょうどいい大きさ♡ 今夜は、おねえちゃんの抱き枕ね'],
    texts: ['ぎゅ～♡', 'ちっちゃ～い♡', 'こぼれてるよ？', 'むにゅ♡', '離してあげない♡', 'おやすみ♡'],
    finish: '小さい体から、いっぱいこぼれちゃったね♡',
    chant: ['ぎゅ～っ♡', 'ちっちゃくなぁれ♡', 'おやすみ♡', 'こぼれる音、聞こえる？', 'ちっちゃいから、離さない♡'],
    fx: [{ at: 'start', do: 'shrink', turns: 6 }, { at: 'hit', do: 'spill', n: 1, chance: 0.5 }, ST('limp', 4), W('bust')],
    mark: '抱き枕にされ癖',
    event: {
      title: '抱き枕のまま',
      see: '「ちっちゃいから、胸の谷間にすっぽり♡」',
      tease: ['寝室の姉サキュバスの胸に、小さな体ごと抱きしめられる', '「ほら、こぼれてる。経験値も、技も、ぜんぶ」', '「小さいままで、出しちゃえ♡」'],
      peak: '「「ちっちゃいのに、こんなに……♡」」',
      after: '「寝室の床、おちびさんのでいっぱいね。拾うのは、手伝わないわよ？」',
      fx: [{ do: 'spill', n: 4, piece: true }]
    }
  }),
  P({
    id: 'thighHipRelay', members: ['thighBunny', 'hipOnee'], name: '太ももとお尻の交代', attr: 'hip', shapes: ['heart', 'ribbon'],
    ai: 'wave', climax: true, syn: ['revive', 'power'],
    intro: ['太ももで、はさんであげる♡', 'ほどけたら、次は私のお尻。……どうぞ？'],
    texts: ['むちっ♡', '交代♡', 'ぎゅっ♡', 'まだまだ♡', '休ませないわよ', 'はい、もう一回♡'],
    finish: '交代しながら、しぼりきり♡',
    chant: ['むちっ♡', 'はい、交代♡', '休ませない♡', '逃げても、すぐ次の番', 'むちっ、どすん♡'],
    fx: [{ do: 'relay' }, W('hip'), W('foot', 7)],
    mark: '交代で搾られ癖',
    event: {
      title: '交代でしぼりきり',
      see: '「逃げようとしたの？ ……はい、残念。次は私」',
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
    chant: ['わたしの♡', 'いいえ、わたしの♡', '取り合いっこ♡', 'どっちが好きなの？', '迷ってる顔も、すき♡'],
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
    intro: ['あの……ちょっとだけ、ください……？', 'にゃ～、みゃーにもちょうだい♡'],
    texts: ['ちょうだい♡', 'にゃ♡', 'もうひとつ♡', 'いいでしょ？', 'お願い♡', 'ありがとにゃ♡'],
    finish: '断れないの、知ってるよ♡',
    chant: ['ちょうだい♡', 'にゃ～♡', 'もっと♡', 'だめって、言えないね♡', 'もうひとつだけ、ね？'],
    fx: [{ do: 'steal', goldPct: 0.2 }, { do: 'lure', who: 0 }, W('tempt', 21)]
  }),
  P({
    id: 'sweetMist', members: ['pinkBreathImp', 'peachGal'], name: '甘い匂いのもや', attr: 'mouth', shapes: ['bubble', 'heart'],
    ai: 'ambush', climax: false, syn: ['breath', 'taste'],
    intro: ['はぁ～……もや、広げちゃお♡', 'うちの匂いも、まぜていいでしょ～？ えへへ♡'],
    texts: ['はぁ～♡', 'くんくん♡', '甘いでしょ？', 'もや、濃いね♡', 'とろとろ♡', '吸って、吸って♡'],
    finish: '甘いもやの中で、とけちゃえ♡',
    chant: ['はぁ～♡', 'いい匂い♡', '吸って♡', '息を止めても、むだだよ♡', 'もや、もっと濃くしよ'],
    fx: [M('peachGal.melt', 30), ST('dreamFog', 5), W('mouth', 21), { do: 'density', n: 60 }]
  }),
  P({
    id: 'judgeRecord', members: ['fallenSister', 'jitoMaid'], name: '審判と記録', attr: 'foot', shapes: ['star', 'heart'],
    ai: 'guard', climax: true, syn: ['power', 'gaze'],
    intro: ['審判の時間です。……数えましょう', '記録いたします。お見苦しい顔も、すべて'],
    texts: ['さん♡', '記録♡', 'に♡', '見ておりますよ', 'いち……♡', '踏んで差し上げます'],
    finish: '審判、確定。……記録にも、残りました',
    chant: ['数えます', '記録します', '踏みます♡', 'お顔、記録に残します', 'あと、いくつでしょう'],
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
    id: 'lipRain', members: ['lickOnee', 'kissDevil'], name: '唇の雨', attr: 'mouth', shapes: ['lips', 'heart'], show: 'lipRain',
    ai: 'guard', climax: false, syn: ['gaze', 'breath'],
    intro: ['ほら、見てて……舌、こんなに動くの♡', 'わたしの印も、つけちゃお♡'],
    texts: ['ちゅっ♡', 'れろ……♡', '跡、増えたね♡', 'ほっぺ♡', '首すじ♡', '耳も、もーらい♡'],
    finish: '唇と舌の跡で、いっぱい♡ ……耳、いただきます',
    chant: ['ちゅっ♡', 'れろぉ♡', 'もっと、跡つけよ♡', '跡、数えてみる？', 'まだ空いてるとこ、ある♡'],
    fx: [M('kissDevil.mark', 2, 5), { do: 'earLock', who: 0 }, W('mouth', 21), ST('gazeLocked', 3)]
  }),
  P({
    id: 'backFront', members: ['kissBunny', 'backBunny'], name: '背中に胸、前に唇', attr: 'mouth', shapes: ['lips', 'heart'],
    ai: 'bait', climax: false, syn: ['pincer', 'gaze'],
    intro: ['こっち見て、おにーさん♡ ちゅっ♡', '……背中、がら空き♡ むにゅ'],
    texts: ['ちゅっ♡', 'むにゅ♡', '前と後ろ、どっち？', 'ちゅぅ♡', 'ぎゅー♡', '力、抜けてきた♡'],
    finish: '前を見てたら、後ろから。……ずるいでしょ♡',
    chant: ['ちゅっ♡', '後ろから、むにゅ♡', 'どっち向いてもだめ♡', '前を向いたら、後ろ♡', '振り向いたら、ちゅっ♡'],
    fx: [ST('limp', 3), W('hand', 21), { do: 'earLock', who: 0 }]
  }),
  P({
    id: 'deadEndHips', members: ['crowdOnee', 'bigHipBunny'], name: '行き止まりのお尻', attr: 'hip', shapes: ['heart', 'star'], show: 'deadEndHips',
    ai: 'crowd', climax: true, syn: ['hunt', 'pincer'],
    intro: ['すみません、通りまーす……あ、行き止まり♡', 'じゃあ、壁とお尻で、はさんじゃお♡'],
    texts: ['むぎゅ♡', 'どすん♡', '逃げ道ないね♡', 'ぐりぐり♡', '壁、冷たい？', 'お尻はあったかいよ♡'],
    finish: '路地裏の壁とお尻で、ぺちゃんこ♡',
    chant: ['むぎゅ♡', '壁に、ぐいっ♡', 'はさんで、ぐりぐり♡', '逃げ道、お尻でふさいだ♡', 'もっと、ぺちゃんこにしよ'],
    fx: [ST('charmed', 2), W('hip'), M('bigHipBunny.craze', 40), W('crowd', 7)],
    mark: '行き止まり癖',
    event: {
      title: '行き止まりで、ぺちゃんこ',
      see: '「もう、どこにも逃げられないね♡」',
      tease: ['路地の行き止まりで、二つのお尻に押しつけられる', '「満員電車より、せまいでしょ？」', '「ほら、壁ドンならぬ、お尻ドン♡」'],
      peak: '「「はい、お尻ドンで……ぴゅっ♡」」',
      after: '「行き止まりを見るたびに、思い出してね♡」',
      fx: [W('hip', 21)]
    }
  }),
  P({
    id: 'pamperRelay', guest: 'district', members: ['pamperOnee', 'sweetOnee'], name: '依存の二人', attr: 'hand', shapes: ['heart', 'bubble'], show: 'pamperRelay',
    ai: 'wave', climax: true, syn: ['mend', 'revive'],
    intro: ['いい子ね、こっちにいらっしゃい', 'ほどけても、次はお姉さんの番よ♡'],
    texts: ['よしよし♡', 'えらいね♡', '交代♡', 'もう大丈夫', '甘えて♡', 'わたしたちだけで、いいの'],
    finish: 'もう、わたしたちがいないとだめね♡',
    chant: ['よしよし♡', 'はい、交代♡', '甘えて、出して♡', '逃げても、次のお膝♡', '休んでいいの。ここで、ね'],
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
    id: 'sleepEar', members: ['dropoutMage', 'twinAngel'], name: '眠らせて、耳', attr: 'mouth', shapes: ['bubble', 'lips'], show: 'sleepEar',
    ai: 'pincer', climax: true, syn: ['breath', 'soft'],
    intro: ['えっと、眠りの呪文……今日は、ちゃんと効いた！', 'おやすみなさい……耳は、わたしがもらうね'],
    texts: ['すぅ……♡', 'ねむねむ♡', 'ひそひそ……♡', '起きちゃだめ', '夢の中でも、ささやくよ', 'ふぅ……♡'],
    finish: '眠ったまま、耳だけ起きてるね♡',
    chant: ['ねむれ、ねむれ♡', 'ひそひそ……♡', 'お耳、ちょうだい♡', '起きちゃ、だーめ', '夢の中でも、ささやくよ♡'],
    fx: [ST('charmed', 2), M('twinAngel.train', 20), { do: 'earLock', who: 1 }, W('ear')],
    mark: '眠り耳癖',
    event: {
      title: '夢の中の耳キス',
      see: '「眠ってるのに、耳だけ、ぴくぴくしてる……♡」',
      tease: ['書庫の床で、落ちこぼれ魔導師の膝に頭をのせられる', '「呪文が効いたの、はじめてです……せんぱいのおかげです！」', '「夢の中で、ぜんぶ出しちゃお？」……耳の奥で、双子がささやく'],
      peak: '「「……おやすみ、ぴゅっ♡」」',
      after: '「起きたら、また眠らせてあげるね」',
      fx: [W('ear', 21)]
    }
  }),
  P({
    id: 'copyBeam', members: ['traineeSuccubus', 'sexyBunny'], name: 'まねっこビーム', attr: 'bust', shapes: ['star', 'heart'],
    ai: 'guard', climax: false, syn: ['power', 'gaze'],
    intro: ['先輩、見ててください……！', 'かしこまりました。お手本、よくご覧くださいね♡'],
    texts: ['えいっ♡', 'こうですか？', 'お上手です♡', 'もっと胸を張って', 'できた……♡', 'ビーム♡'],
    finish: '先輩の技、覚えちゃいました♡',
    chant: ['えいっ♡', 'まねっこ♡', 'ビーム♡', 'もう一回、お手本どおり♡', 'いまの、効きました？'],
    fx: [{ do: 'copy', from: 1, to: 0 }, M('traineeSuccubus.conf', 30), W('bust', 21)]
  }),
  P({
    id: 'gooPotion', members: ['gooGirl', 'witchSuccubus'], name: '粘液の媚薬', attr: 'mouth', shapes: ['bubble', 'heart'],
    ai: 'ambush', climax: true, syn: ['taste', 'soak'],
    intro: ['……とろ、とろ', 'その粘液、媚薬にしてあげる♡'],
    texts: ['とろ……', 'ぬるっ♡', '溶けてく♡', 'れろぉ……', '中まで♡', 'しみこむ♡'],
    finish: '粘液ごと、媚薬漬け♡',
    chant: ['とろ……', 'れろぉ♡', 'しみこんで♡', 'とけて、とけて……', '媚薬、まわってきた？'],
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
    id: 'hypnoBell', guest: 'dungeon', members: ['hypnoSister', 'fallenSister'], name: '催眠の鐘', attr: 'bust', shapes: ['star', 'heartLine'], show: 'hypnoBell',
    ai: 'guard', climax: true, syn: ['gaze', 'power'],
    intro: ['ペンダントを見て……ゆらゆら', '鐘の音に合わせて。……さん'],
    texts: ['ゆらゆら♡', 'カーン……', '見て……', 'に……', '何も考えないで', 'いち……'],
    finish: '鐘の音で、自分から……ね♡',
    chant: ['ゆらゆら', 'カーン……', '自分から、どうぞ♡', 'もう、考えなくていいの', 'カーン……ほら、また'],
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
    id: 'watchedCling', guest: 'meadow', members: ['plumpGal', 'thighBunny'], name: '特等席の行き止まり', attr: 'foot', shapes: ['heart', 'star'], show: 'watchedCling',
    ai: 'herd', climax: true, syn: ['gaze', 'guard'],
    intro: ['ウチ、特等席で見てる～♡', 'じゃあ、太ももで、つかまえちゃお♡'],
    texts: ['むちっ♡', 'はさんだ♡', '見られてるよ？', 'ぎゅー♡', '顔、真っ赤♡', 'ほどけないね♡'],
    finish: '太ももの中で、見られながら……♡',
    chant: ['むちむち♡', '見ててね♡', 'ぎゅ～っ♡', '顔、ぜんぶ見えてる♡', 'はさまれて、見られて♡'],
    fx: [M('plumpGal.thrill', 30), W('gaze'), W('foot', 7), ST('limp', 3)],
    mark: '見物され癖',
    event: {
      title: '見られながら',
      see: '「ほら、ちゃんとウチの目を見て……出すとこ、見せて？」',
      tease: ['むちももバニーの太ももに、はさまれたまま動けない', '「うわ～、そんな顔するんだ♡」……むちむちギャルが、すぐ前にしゃがみこむ', '「見てるよ？ ぜんぶ、見てる♡」'],
      peak: '「「見られながら、ぴゅっ♡」」',
      after: '「特等席、最高だった～♡ また見せてね」',
      fx: [W('gaze', 21)]
    }
  }),
  P({
    id: 'secretHands', members: ['hushCat', 'nigiIdol'], name: '意地悪なないしょ話', attr: 'hand', shapes: ['heartLine', 'heart'], show: 'secretHands',
    ai: 'stalk', climax: false, syn: ['pincer', 'breath'],
    intro: ['しーっ……後ろ、取っちゃった', 'じゃあ、手はわたしが、にぎにぎ♡'],
    texts: ['しーっ♡', 'にぎにぎ♡', 'ないしょだよ', 'ここ、弱いでしょ', 'だれにも言わない♡', 'ぎゅっ♡'],
    finish: 'ないしょで、ぜんぶ握られちゃったね♡',
    chant: ['しーっ♡', 'にぎにぎ♡', 'ないしょ、ね♡', '声、出したらばれちゃう', 'ここ、ぎゅってすると……♡'],
    fx: [ST('handLed', 4), W('hand', 21), W('ear', 7)]
  }),
  P({
    id: 'vipService', members: ['casinoBunny', 'sexyBunny'], name: 'VIP のおもてなし', attr: 'bust', shapes: ['star', 'heart'],
    ai: 'guard', climax: true, syn: ['power', 'guard'],
    intro: ['VIP のお客さまには、特別なおもてなしを', 'では、わたしの胸で、お相手いたします♡'],
    texts: ['いかが？', 'むにゅ♡', 'お代は……', 'こちらで♡', 'ベットなさいます？', 'お支払いを♡'],
    finish: 'お代は、胸で頂戴いたしました♡',
    chant: ['ベット♡', 'むにゅ♡', 'お支払いを♡', 'お代、まだ足りません♡', 'もう一勝負、いかが？'],
    fx: [{ do: 'gold', pct: 0.3 }, W('bust')],
    mark: 'VIP 癖',
    event: {
      title: 'お支払いは胸で',
      see: '「お手持ちが足りないようですね。……では、体でお支払いを」',
      tease: ['二人の胸に、左右から挟まれる', '「チップは、こちらに出していただけます？」', '「精算まで、あと少しでございます」'],
      peak: '「「お支払い、確かに♡」」',
      after: '「またのお越しを、お待ちしております」',
      fx: [{ do: 'gold', pct: 0.3 }, W('bust', 14)]
    }
  }),
  P({
    id: 'stompPotion', members: ['soleImp', 'traineeSuccubus'], name: '踏みこぼしの媚薬', attr: 'foot', shapes: ['heart', 'dot'], show: 'stompPotion',
    ai: 'herd', climax: true, syn: ['taste', 'soak'],
    intro: ['見習いちゃん、見ててね！ 足の裏で、ふみふみ♡', 'こ、こぼれたら、わたしが媚薬にしてみます……！'],
    texts: ['ふみっ♡', 'こぼれた♡', 'これ、薬になるかな？', 'もうひと踏み♡', '練習、練習♡', 'ぐりっ♡'],
    finish: 'こぼれたのぜんぶ、練習の材料になっちゃった♡',
    chant: ['ふみふみ♡', 'こぼして♡', 'もう一回、練習♡', 'こぼれたら、材料ね♡', '踏まれるの、待ってる顔♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.7 }, M('soleImp.loose', 30), M('traineeSuccubus.conf', 20), W('foot')],
    mark: '踏みこぼし癖',
    event: {
      title: 'こぼれた自分の上で',
      see: '「見て、草の上……おにーさんの、こんなにこぼれてる♡」',
      tease: ['こぼれた経験値の上で、足の裏に踏まれつづける', '「見習いのわたしでも、ちゃんと搾れた……♡」', '「最後は、いっしょに踏んであげよ？」'],
      peak: '「「ふみっ……ぴゅっ♡」」',
      after: '「実習の記録に、書いておきますね♡」',
      fx: [{ do: 'spill', n: 4 }, W('spillHabit', 100)]
    }
  }),
  P({
    id: 'spillPick', guest: 'dungeon', members: ['thiefChan', 'nekoMaid'], name: 'こぼれ拾い', attr: 'hand', shapes: ['star', 'heart'], show: 'spillPick',
    ai: 'wave', climax: false, syn: ['hunt', 'taste'],
    intro: ['ちょっと揺すったら、ほら、こぼれた♡', 'にゃ！ 拾うの、得意にゃ♡'],
    texts: ['すりっ♡', 'ぽろっ♡', 'もーらい♡', 'にゃっ♡', 'これも♡', 'ごちそうさまにゃ♡'],
    finish: 'こぼれた技も、ぜんぶ拾っちゃった♡',
    chant: ['すりっ♡', 'ぽろっ♡', '拾うにゃ♡', 'ほら、また落ちた♡', '拾ったぶん、もう返さない'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.5, piece: true }, { do: 'pick', range: 4 }, W('hand', 21)]
  }),
  P({
    id: 'drunkDance', guest: 'district', members: ['meltBunny', 'fallenDancer'], name: 'とろけの舞でばらまく', attr: 'hip', shapes: ['star', 'bubble'], show: 'drunkDance',
    ai: 'bait', climax: false, syn: ['gaze', 'breath'],
    intro: ['とろ～ん……いっしょに踊ろ？', 'とろけたまま、腰を振って♡'],
    texts: ['くるっ♡', 'とろ～♡', 'こぼれてる♡', 'ふりふり♡', 'ゆらゆら♡', 'ばらまいちゃえ♡'],
    finish: '踊るたびに、ぽろぽろ♡',
    chant: ['くるっ♡', 'ふりふり♡', 'こぼして♡', 'ゆらゆら、ぽろぽろ♡', '目で追うたびに、こぼれる'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.5 }, M('meltBunny.melt', 30), M('fallenDancer.fever', 30), W('hip', 21)]
  }),
  P({
    id: 'gooSwallow', members: ['gooGirl', 'pirate'], name: 'こぼれを飲み込む', attr: 'mouth', shapes: ['bubble', 'star'], show: 'gooSwallow',
    ai: 'ambush', climax: false, syn: ['hunt', 'soak'],
    intro: ['……おいで。こぼしたら、ぜんぶ、のむ', 'お宝は、山分けだよ。あたいが半分、粘液ちゃんが半分'],
    texts: ['ごくっ♡', 'こぼれた♡', 'お宝だ♡', 'のんじゃう', '分け前♡', 'ぷるん……'],
    finish: 'こぼれたお宝、ぜんぶ、のみこんじゃった♡',
    chant: ['ごくっ♡', 'こぼして♡', '山分け♡', 'お宝、また落ちた', 'ぜんぶ、おなかの中'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.6, piece: true }, { do: 'swallow', who: 0, range: 5 }, W('mouth', 21)]
  }),

  P({
    id: 'jackpotSpill', members: ['casinoBunny', 'hipThief'], name: '総取りのばらまき', attr: 'bust', shapes: ['star', 'heart'],
    ai: 'bait', climax: false, syn: ['hunt', 'taste'],
    intro: ['賭け金は、お客さまの経験値で♡', 'こぼれたチップは、うちが拾うね～♡'],
    texts: ['ベット♡', 'じゃらっ♡', 'ばらまき♡', 'もーらい♡', '総取り♡', 'まだ賭ける？'],
    finish: 'テーブルの上は、ぜんぶハウスのもの♡',
    chant: ['ベット♡', 'じゃらっ♡', 'もーらい♡', 'じゃらじゃら♡', '負けても、やめられないね'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.6, piece: true }, { do: 'pick', range: 5 }, { do: 'gold', pct: 0.1 }, W('bust', 21)]
  }),
  P({
    id: 'peachRain', guest: 'meadow', members: ['peachGal', 'hipThief'], name: 'お尻の雨', attr: 'hip', shapes: ['heart', 'dot'], show: 'peachRain',
    ai: 'pincer', climax: true, syn: ['pincer', 'soak'],
    intro: ['ピクニックのおやつは、おにーさん♡ えへへ', 'こぼれたのは、ぜんぶ、うちがもらうね～'],
    texts: ['ぷるん♡', 'ぺちっ♡', 'こぼれた♡', 'もーらい♡', 'お尻の雨だよ', 'ぴちゃっ♡'],
    finish: 'お尻の雨で、びしょびしょ♡ こぼれたぶんは、ぜんぶ盗まれちゃったね',
    chant: ['ぷるんっ♡', 'ぺちぺち♡', 'こぼして、こぼして♡', 'もっと降らせて♡', 'ぺちっ、ぽろっ♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.7 }, M('peachGal.melt', 30), { do: 'pick', range: 5 }, W('hip')],
    mark: 'お尻の雨に打たれる癖',
    event: {
      title: 'お尻の雨の下で',
      see: '「空、見えないね……お尻でいっぱい♡」',
      tease: ['ももちゃんのお尻が、顔の上で、ぷるんと弾む', '「こぼれたのは、ぜんぶうちのポケットへ♡」', '「ほら、最後の一滴まで、降らせて？」'],
      peak: '「「お尻の雨の下で、ぴゅっ♡」」',
      after: '「次のピクニックも、来てね♡ ……おやつとして」',
      fx: [{ do: 'spill', n: 5, piece: true }, { do: 'pick', range: 6 }, W('hip', 21)]
    }
  }),
  P({
    id: 'backGoo', members: ['backBunny', 'gooGirl'], name: '背中で搾って、粘液で受ける', attr: 'hand', shapes: ['bubble', 'heartLine'],
    ai: 'pincer', climax: false, syn: ['pincer', 'soak'],
    intro: ['うしろから、しごいてあげる♡', '……こぼれたの、ぜんぶ受け止める'],
    texts: ['しこっ♡', 'とろ……', 'ぽろっ♡', 'こくん', 'まだ出る♡', '……ごくん'],
    finish: 'こぼれた技は、もう粘液の中……♡',
    chant: ['しこっ♡', 'とろ……', 'こくん', 'まだ、出るよね？', 'こぼれた技、ごくん'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.6, piece: true }, { do: 'swallow', who: 1, range: 4 }, ST('charmed', 2), W('hand', 21)]
  }),
  P({
    id: 'pafuBottle', members: ['rainOnee', 'witchSuccubus'], name: 'ぱふぱふの搾り瓶', attr: 'bust', shapes: ['heart', 'drop'], show: 'pafuBottle',
    ai: 'guard', climax: true, syn: ['breath', 'taste'],
    intro: ['雨、やむまで……ここで、ぱふぱふしてよっか', 'しずくは、瓶にいただくわ♡'],
    texts: ['ぱふっ♡', 'ぽたっ♡', '雨音、聞こえる？', 'ひとしずく♡', 'まだ、やまないね', 'ぽたぽた♡'],
    finish: '雨やどりのあいだに、瓶がいっぱい♡',
    chant: ['ぱふっ♡', 'ぽたっ♡', '雨、やまないね♡', 'しずく、もうひとつ♡', '雨音で、声は聞こえないよ'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.6 }, W('bust'), ST('dependent', 3)],
    mark: '胸の搾り瓶癖',
    event: {
      title: '軒下の搾り瓶',
      see: '「雨の音で、声、聞こえないから……いいよ？」',
      tease: ['軒下で、雨宿りのお姉さんの胸に顔をうずめる', '「しずく、ひとつも落とさないでね？」……ウィッチサキュバスが、瓶をかまえる', '「ほら、雨といっしょに♡」'],
      peak: '「「ぽたっ……ぴゅっ♡」」',
      after: '「この瓶には、ぼうやの名前を書いておくわね♡」',
      fx: [{ do: 'spill', n: 4 }, W('bust', 21), W('spillHabit', 100)]
    }
  }),
  P({
    id: 'wakaraseStage', members: ['bustSuccubus', 'fallenDancer'], name: 'わからせの舞台', attr: 'bust', shapes: ['star', 'heart'],
    ai: 'bait', climax: false, syn: ['gaze', 'power'],
    intro: ['舞台の上で、わからせてあげる♡', 'みんな見てるよ。踊りながら、ほら♡'],
    texts: ['わからせ♡', 'くるっ♡', 'ぱふっ♡', 'ぽろっ♡', '見られてる♡', 'まき散らしちゃえ♡'],
    finish: '舞台いっぱいに、ばらまいちゃったね♡',
    chant: ['わからせ♡', 'くるっ♡', 'ばらまいて♡', 'みんなに見られてる♡', 'わかった？ まだ？'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.5 }, M('bustSuccubus.addict', 20), M('fallenDancer.fever', 30), W('bust', 21)]
  }),
  // ================= 3 人組 =================
  P({
    id: 'heartNet', members: ['pleadBunny', 'loveBunny', 'pamperOnee'], name: 'ハートの包囲網', attr: 'bust', shapes: ['heart', 'heartLine'],
    ai: 'surround', climax: true, syn: ['pincer', 'breath'],
    intro: ['お願い……ここに、いてください', 'すき♡', 'わたしたちだけで、いいでしょう？'],
    texts: ['お願い♡', 'すき♡', 'よしよし♡', 'ずっと♡', 'いい子♡', 'わたしたちの♡', '離さない♡'],
    finish: '三人の檻の中で、ずっと♡',
    chant: ['お願い♡', 'すき♡', 'よしよし♡', '三人とも、選んで？', 'どこにも行かないで♡'],
    fx: [{ at: 'start', do: 'cage', hp: 5, turns: 8, drain: 0.04 }, M('loveBunny.love', 30), M('pleadBunny.plead', 2, 5), M('pamperOnee.depend', 30), ST('dependent', 5), W('tempt')],
    mark: '三人の恋人癖',
    event: {
      title: '三人の恋人',
      see: '「「「三人とも、恋人にしてくれるよね？」」」',
      tease: ['おねだりに、告白に、甘やかし……三方から囲まれる', '「わたしたちのこと、ぜんぶ好きって言って」', '「言えないなら……ここで出して、答えにしてね」'],
      peak: '「「「好き、の印……♡」」」',
      after: '「これで三人とも、あなたの恋人。……逃げたら、泣いちゃうよ？」',
      fx: [M('loveBunny.love', 100), M('pleadBunny.plead', 5, 5), M('pamperOnee.depend', 100), W('tempt', 21)]
    }
  }),
  P({
    id: 'bustSea', members: ['bustOnee', 'milkMama', 'sexyBunny'], name: 'おっぱいの海', attr: 'bust', shapes: ['heart', 'bubble'], show: 'bustSea',
    ai: 'surround', climax: true, syn: ['soft', 'power'],
    intro: ['右から、ぱふっ♡', '左から、ミルクの香り……♡', 'まんなかの特等席で、溺れてくださいね♡'],
    texts: ['むにゅ♡', 'ぱふっ♡', 'ミルク、飲む？', '溺れちゃえ♡', 'ぎゅー♡', '息つぎ、させてあげない♡'],
    finish: '三つのおっぱいの海で、溺れちゃったね♡',
    chant: ['せーの、ぱふっ♡', 'ぎゅ～っ♡', '波が来るよ♡', 'どっちが上か、わかる？', 'もう一回、沈もうね♡'],
    fx: [M('bustOnee.amae', 30), W('bust', 21), ST('limp', 4)],
    mark: 'おっぱいの海の癖',
    event: {
      title: 'おっぱいに溺れる',
      see: '「顔、どこにあるか、わからないね♡」',
      tease: ['六つのふくらみに、三方から呑みこまれる', '「ミルク、飲みながら、出しちゃう？」', '「溺れて、しずんで……ほら、底まで♡」'],
      peak: '「「「おっぱいの海で、ぴゅっ♡」」」',
      after: '「牧場に来るたびに、溺れにきてね♡」',
      fx: [M('bustOnee.amae', 100), W('bustSlave', 14)]
    }
  }),
  P({
    id: 'thieves', members: ['thiefChan', 'nekoMaid', 'hipThief'], name: '盗賊団', attr: 'hand', shapes: ['star', 'heart'],
    ai: 'wave', climax: false, syn: ['hunt', 'taste'],
    intro: ['盗賊団、参上♡', 'にゃ！', 'ぜーんぶ、いただき♡'],
    texts: ['すりっ♡', 'にゃっ♡', 'お尻で、どん♡', 'もーらい♡', 'ぽろっ♡', '分け前♡', 'ごちそうさま♡'],
    finish: 'お金も技も、盗賊団のもの♡',
    chant: ['すりっ♡', 'にゃっ♡', 'どん♡', '盗賊団の、取り分♡', 'ポケット、からっぽ？'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.5, piece: true }, { do: 'steal', goldPct: 0.35 }, { do: 'pick', range: 5 }, W('hand', 21)]
  }),
  P({
    id: 'footTrio', members: ['soleImp', 'thighBunny', 'jitoMaid'], name: '足の三重奏', attr: 'foot', shapes: ['heart', 'ribbon'],
    ai: 'surround', climax: true, syn: ['hunt', 'power'],
    intro: ['転んじゃえ♡', '太ももで、はさんで♡', '踏んで差し上げます。記録しながら'],
    texts: ['ふみっ♡', 'むちっ♡', '記録♡', 'にゅっこ♡', 'ぐりぐり♡', '見ておりますよ', 'ぎゅっ♡'],
    finish: '三人の足で、ぜーんぶほぐれちゃったね♡',
    chant: ['ふみっ♡', 'むちっ♡', '記録♡', '足の下で、とろけて', 'ぐりぐり、ふみふみ♡'],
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
    id: 'hipWall', guest: 'meadow', members: ['peachGal', 'hipOnee', 'hipThief'], name: 'お尻の壁', attr: 'hip', shapes: ['heart', 'star'], show: 'hipWall',
    ai: 'crowd', climax: true, syn: ['pincer', 'guard'],
    intro: ['こっちも、お尻♡', 'こちらも、お尻。……どうぞ？', 'はい、お尻の部屋のできあがり～♡'],
    texts: ['むぎゅ♡', 'ぐいっ♡', 'どっち向いても、お尻♡', 'ぷるん♡', '逃げ道、ないね', 'ぐりぐり♡'],
    finish: 'お尻の壁の中で、ぺちゃんこ♡',
    chant: ['むぎゅ～♡', 'ぐいぐい♡', 'せまくしちゃお♡', 'お尻の壁、もう一枚♡', '息、できてる？'],
    fx: [{ at: 'start', do: 'status', id: 'charmed', turns: 2 }, W('hip', 21), M('peachGal.melt', 30)],
    mark: 'お尻の部屋の癖',
    event: {
      title: 'お尻の部屋',
      see: '「三人ぶんのお尻で、お部屋になっちゃった♡」',
      tease: ['三つのお尻が、すきまなく押しよせる', '「どこに顔、うずめたい？」', '「ぜんぶに、だよね♡」'],
      peak: '「「「むぎゅ～っ……お尻の部屋で、出ちゃった♡」」」',
      after: '「また、閉じこめてあげる♡」',
      fx: [W('hip', 21)]
    }
  }),
  P({
    id: 'whisperChoir', members: ['twinAngel', 'twinDevil', 'pinkBreathImp'], name: 'ささやきの合唱', attr: 'mouth', shapes: ['lips', 'bubble'],
    ai: 'surround', climax: true, syn: ['breath', 'pincer'],
    intro: ['右は、わたし♡', '左は、わたし♡', 'まんなかは、吐息♡'],
    texts: ['ふぅ～♡', 'ないしょ♡', 'はぁ～♡', 'いい子♡', 'ばーか♡', '聞こえる？', 'ちゅぷ♡'],
    finish: '三人の声しか、聞こえないね♡',
    chant: ['ふぅ～♡', 'ないしょ♡', 'はぁ～♡', '右と左、どっちを聞く？', 'ほら、何も考えないで♡'],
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
    id: 'tinyToy', guest: 'academy', members: ['shrinkWitch', 'prefect', 'copyImp'], name: '小さな玩具', attr: 'bust', shapes: ['heart', 'star'], show: 'tinyToy',
    ai: 'surround', climax: true, syn: ['gaze', 'soft'],
    intro: ['ちっちゃくなぁれ♡', '校内に、おもちゃの持ちこみは禁止です。……没収します', 'じゃあ、まねっこ♡ 没収でーす♡'],
    texts: ['つんつん♡', 'ちっさ♡', 'こぼれた～', 'まねっこ♡', '没収です', 'ぽろぽろ♡'],
    finish: '没収された玩具、いっぱいこぼして、遊ばれちゃった♡',
    chant: ['つんつん♡', 'ちっちゃくなぁれ♡', 'まねっこ♡', '没収品、確認中♡', 'ころころ、ころがそ♡'],
    fx: [{ at: 'start', do: 'shrink', turns: 8 }, { at: 'hit', do: 'spill', n: 1, chance: 0.6, piece: true }, W('gaze'), W('bust', 7)],
    mark: '玩具にされ癖',
    event: {
      title: '玩具のまま',
      see: '「休み時間は、まだまだあるよ？」',
      tease: ['風紀委員室の机の上で、三人に囲まれて、指先でころがされる', '「没収品は、きちんと調べないと。……ここも、ここも」……風紀委員長が、ペンの先でつつく', '「まねっこ、まねっこ♡ ……つんつん」'],
      peak: '「「「おもちゃから、ぴゅっ♡」」」',
      after: '「返してほしければ、明日も風紀委員室へ来なさい」',
      fx: [{ do: 'spill', n: 6, piece: true, web: true }]
    }
  }),
  P({
    id: 'pamperHell', guest: 'district', members: ['sweetOnee', 'pamperOnee', 'meltBunny'], name: '甘やかし地獄', attr: 'hand', shapes: ['bubble', 'heart'], show: 'pamperHell',
    ai: 'guard', climax: true, syn: ['mend', 'revive'],
    intro: ['よしよし♡', 'わたしだけに、甘えて', 'とろ～ん……いっしょに、とろけよ♡'],
    texts: ['よしよし♡', 'いい子♡', 'とろ～♡', 'えらいね♡', '甘えて♡', 'もう、大丈夫', 'とろけて♡'],
    finish: '甘やかされすぎて、もう戻れないね♡',
    chant: ['よしよし♡', 'いい子♡', 'とろ～♡', 'もう、戦わなくていいの', 'ほら、甘えんぼさん♡'],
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
    id: 'fallenClergy', guest: 'dungeon', members: ['hypnoSister', 'fallenSister', 'fallenDancer'], name: '堕ちた聖職', attr: 'bust', shapes: ['star', 'heartLine'], show: 'fallenClergy',
    ai: 'guard', climax: true, syn: ['gaze', 'power'],
    intro: ['ペンダントを見て……', '審判を始めます', '祭壇の上で、踊ってあげる♡'],
    texts: ['ゆらゆら♡', 'さん……', 'ふりふり♡', 'に……', '見て……', 'いち……', '祈りなさい'],
    finish: '祭壇の上で、自分から差し出しましたね',
    chant: ['ゆらゆら', 'カーン……', 'ふりふり♡', 'さん、に、いち……', '自分から、捧げて♡'],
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
    id: 'spillParade', members: ['soleImp', 'thighBunny', 'hipThief'], name: 'こぼれ祭り', attr: 'foot', shapes: ['heart', 'star'], show: 'spillParade',
    ai: 'herd', climax: true, syn: ['taste', 'hunt'],
    intro: ['わっしょい♡ 踏んで、こぼして', '太ももで、はさんで、しぼって♡', 'こぼれたのは、ぜんぶ拾うよ～♡'],
    texts: ['わっしょい♡', 'ふみっ♡', 'むちっ♡', 'こぼれた♡', 'もーらい♡', 'お祭りだよ♡'],
    finish: 'こぼれ祭り、大成功♡',
    chant: ['わっしょい♡', 'こぼして♡', 'もーらい♡', '神輿、もっと揺らそ♡', 'こぼしたぶんだけ、お祭り'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.7, piece: true }, { do: 'pick', range: 6 }, M('soleImp.loose', 30), W('foot'), W('hip', 7)],
    mark: 'こぼれ祭りの神輿癖',
    event: {
      title: 'こぼれ祭り',
      see: '「神輿は、きみ♡ わっしょい、わっしょい」',
      tease: ['足の裏と太ももに、かわるがわる搾られる', '「ほら、こぼれた。拾っちゃお♡」', '「最後は、いちばん大きいの、こぼそうね♡」'],
      peak: '「「「わっしょい……ぴゅっ♡」」」',
      after: '「お祭りの売り上げ、ぜんぶ、わたしたちの♡」',
      fx: [{ do: 'spill', n: 6, piece: true, web: true }, { do: 'pick', range: 8 }, W('spillHabit', 100)]
    }
  }),
  P({
    id: 'spillBank', members: ['casinoBunny', 'gooGirl', 'backBunny'], name: 'こぼれの胴元', attr: 'bust', shapes: ['bubble', 'star'],
    ai: 'ambush', climax: false, syn: ['soak', 'pincer'],
    intro: ['賭け金は、こぼれた分でけっこうです♡', '……こぼれたのは、ぜんぶ預かる', 'うしろから、もっと搾ってあげる♡'],
    texts: ['ベット♡', 'しこっ♡', 'こくん', 'ぽろっ♡', '預かります♡', 'ごくん', 'ハウスの勝ち♡'],
    finish: '預かったものは、お返ししません♡',
    chant: ['ベット♡', 'しこっ♡', 'こくん', '預かり金、増えました♡', 'まだ、賭けられますね？'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.6, piece: true }, { do: 'swallow', who: 1, range: 5 }, { do: 'gold', pct: 0.15 }, W('bust', 21), W('hand', 14)]
  }),
  P({
    id: 'expFeast', members: ['witchSuccubus', 'glassSaint', 'gooGirl'], name: '経験値の宴', attr: 'bust', shapes: ['heart', 'bubble'], show: 'expFeast',
    ai: 'ambush', climax: true, syn: ['taste', 'soak'],
    intro: ['研究室へ、ようこそ。……実験台さん', 'こぼれたものは、わたしのスライムが', '……のむ'],
    texts: ['ぽたっ♡', 'こぼれた♡', 'じゅるっ', '実験、成功♡', 'もっと、こぼして', 'ごくっ'],
    finish: 'こぼれたぜんぶ、三人で、いただきました♡',
    chant: ['かんぱい♡', 'こぼして♡', 'ごくっ♡', 'もう一杯、注いで？', 'おいしい盃ね♡'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.6, piece: true }, W('bust')],
    mark: '宴の盃癖',
    event: {
      title: 'こぼれた全部を、三人で',
      see: '「さあ、宴の始まりよ。盃は……ぼうや♡」',
      tease: ['魔法陣の上で、こぼれた経験値がスライムに吸いこまれていく', '「お腹の子にも、少し分けてあげて？」', '「……ぜんぶ、のむ」'],
      peak: '「「「かんぱい……ぴゅっ♡」」」',
      after: '「次の宴も、盃になってね♡」',
      fx: [{ do: 'spill', n: 6, piece: true, web: true }, { do: 'swallow', who: 2, range: 5 }, { do: 'web', who: 0, points: 60 }, W('spillHabit', 100)]
    }
  }),
  // ================= 夢見の屋敷（ステージ 4）の組（2026-12-01）。show：組ごとの固有の演出（battle/comboShows.js） =================
  //   新しい効果：carry { to: 'fountain'|'partner', who }（運ぶ）・gear { who, id }（付けられ物）・under { who, part, turns }（下敷き）・clone { who, n }（狐の分身）
  P({
    id: 'wetThighCage', members: ['wetMaid', 'skirtMaid'], name: '濡れた太ももの檻', attr: 'foot', shapes: ['drop', 'heart'], show: 'wetThighCage',
    ai: 'pincer', climax: true, syn: ['pincer', 'soak'],
    intro: ['ちゅっ♡ ……ほら、びしょびしょ', '濡れたまま、太ももの間へどうぞ'],
    texts: ['ちゅっ♡', '太もも、ぎゅっ♡', 'ぬるっ♡', 'ぎゅうっ♡', 'こぼれた？', '拾わせません', 'もっと奥♡'],
    finish: '濡れた太ももの間に、ぜんぶ落としましたね♡',
    chant: ['ちゅっ♡', 'ぎゅっ♡', 'ぬるっ♡', '濡らして、ぎゅっ♡', '落としたものは、拾わせません'],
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
    intro: ['はい、首輪♡ お散歩の時間だよ', 'にゃは、ごしゅじん、わんちゃんになっちゃった～♡ ざーこ'],
    texts: ['お手♡', 'おかわり♡', 'よしよし♡', 'こっちだよ♡', 'ふせ♡', 'いい子♡', 'にゃは♡'],
    finish: 'お散歩、上手にできたね♡ ……もう、リードがないと歩けないよね',
    chant: ['お手♡', 'おすわり♡', 'にゃは♡', 'リード、ひっぱるよ♡', 'しっぽ振ってる顔～'],
    fx: [{ do: 'gear', who: 0, id: 'collarLeash' }, { do: 'meter', key: 'tamer.tame', n: 40, max: 100 }, { do: 'meter', key: 'brattyMaid.ear', n: 25, max: 100 }, W('hand', 14), ST('handLed', 4)]
  }),
  P({
    id: 'cradleFootrest', members: ['milkMama', 'hoseOnee'], name: 'ゆりかごと足置き', attr: 'bust', shapes: ['heart', 'star'], show: 'cradleFootrest',
    ai: 'guard', climax: true, syn: ['soft', 'mend'],
    intro: ['ちいちゃくなぁれ……ばぶばぶ♡', '小さい子は、足の裏で、なでなでしてあげる'],
    texts: ['ばぶ♡', 'ふみっ♡', 'ちっちゃいね♡', '足の裏で、ぎゅっ', 'いいこ♡', 'ぽろっ', 'むにゅ♡'],
    finish: '小さいまま、胸と足の裏で、とろとろ♡',
    chant: ['ばぶ♡', 'ふみっ♡', 'ちいちゃいね♡', 'ママの胸と、足の裏♡', 'ちいちゃいの、ふみふみ'],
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
    chant: ['懺悔を', '育って', '罪を♡', '罪が、またひとつ', 'お腹の子が、待っています'],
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
    intro: ['ほれ、分身たちも、みんなでぎゅー♡', '牡丹の香りで、目がくらみなんしたか？'],
    texts: ['もみっ♡', 'むぎゅ♡', 'こっちも♡', 'どれが本物？', 'ぱふっ♡', '牡丹♡', 'もみくちゃ♡'],
    finish: 'どれが本物か分からんまま、胸の海でこぼしきりじゃ♡',
    chant: ['もみっ♡', 'むぎゅ♡', 'こん♡', '本物は、どーれだ♡', '前も後ろも、狐♡'],
    fx: [{ at: 'start', do: 'clone', who: 0, n: 2 }, { at: 'hit', do: 'spill', n: 1, chance: 0.4 }, { do: 'pick', range: 4 }, W('bust'), ST('gazeLocked', 3)],
    mark: '狐のもみくちゃ癖',
    event: {
      title: '狐の群れの中で',
      see: '「分身も、本物も……みーんなで、坊にぎゅっ♡」',
      tease: ['前も後ろも、狐の胸に押しつぶされる', '牡丹の香りで、どれが本物か、わからなくなる', '「こぼれたのは、分身が拾うておくぞ♡」'],
      peak: '「「こーん……♡ もみくちゃのまま、ぴゅっ♡」」',
      after: '「また、群れの中へ来るんじゃぞ♡」',
      fx: [{ do: 'spill', n: 4 }, { do: 'pick', range: 6 }, W('bust', 21)]
    }
  }),
  P({
    id: 'thousandLullaby', members: ['oldFox', 'milkMama'], name: '千年のよしよし', attr: 'bust', shapes: ['moon', 'heart'], show: 'thousandLullaby',
    ai: 'guard', climax: false, syn: ['soft', 'breath'],
    intro: ['よしよし……千年ぶんの、甘やかしじゃ', 'ママの胸の上で、ばぶばぶしましょ'],
    texts: ['よしよし♡', 'むにゅ♡', 'ばぶばぶ……', 'おもたい？', 'あったかいでしょ', 'ちいちゃいのう♡', 'よしよし'],
    finish: '胸の重みの下で、赤子のように……もう動けぬのう',
    chant: ['よしよし♡', 'ばぶ♡', 'ちいちゃい', '重たくて、動けないね', 'ねんねの時間♡'],
    fx: [{ do: 'under', who: 0, part: 'bust', turns: 3 }, { at: 'start', do: 'shrink', turns: 4 }, W('bust', 14), { do: 'density', n: 60 }]
  }),
  P({
    id: 'scoreSummon', members: ['smugAngel', 'secretarySucc'], name: '採点と谷間', attr: 'bust', shapes: ['heart', 'card'], show: 'scoreSummon',
    ai: 'bait', climax: false, syn: ['gaze', 'hunt'],
    intro: ['はい、ざこ認定♡ 減点ね', '減点されちゃった？ ……じゃあ、谷間で補習ね♡'],
    texts: ['−10点♡', 'ざーこ♡', '谷間へ♡', 'おいで', 'また減点', 'ぷぷっ', 'ぱふっ♡'],
    finish: '赤点のざこさんは、おっぱいで補習ね♡',
    chant: ['ざーこ♡', '谷間へ♡', '減点♡', '谷間で、補習♡', '点数、まだ下がるよ？'],
    fx: [{ do: 'carry', to: 'partner', who: 1 }, { do: 'meter', key: 'smugAngel.score', n: 25, max: 100 }, W('bust', 14), W('gaze', 7), ST('gazeLocked', 3)]
  }),
  P({
    id: 'puppetDance', members: ['latexDoll', 'veilDancer'], name: '操り糸の舞', attr: 'bust', shapes: ['ribbon', 'note'], show: 'puppetDance',
    ai: 'wave', climax: false, syn: ['gaze', 'power'],
    intro: ['……糸、つなぎました。踊ってください', 'さあ、わたしと同じ拍で♡'],
    texts: ['くいっ', 'ステップ♡', 'くるり', '胸の拍♡', '足の拍♡', '……同期', 'しゃらん♡'],
    finish: '糸に引かれて、ずっと、わたしの舞台で踊るの',
    chant: ['くいっ', 'しゃらん♡', '同期', '糸を、もう一本', '拍に、合わせて♡'],
    fx: [{ do: 'carry', to: 'partner', who: 1 }, { do: 'gear', who: 1, id: 'goldAnklet' }, ST('gazeLocked', 3), W('gaze', 14), W('bust', 7)]
  }),
  P({
    id: 'backWash', members: ['headMaid', 'wetMaid'], name: 'お背中、お流しします', attr: 'bust', shapes: ['bubble', 'heart'], show: 'backWash',
    ai: 'herd', climax: true, syn: ['soak', 'taste'],
    intro: ['お客さま、お湯の支度ができております', '泡で、お背中……いえ、全部、お流ししますね♡'],
    texts: ['ごしごし♡', 'あわあわ♡', 'ざぶん', 'ぬるっ♡', '流しますね', '絞ります', '泉へ♡'],
    finish: '泡といっしょに、ぜんぶ泉へ流れていきました',
    chant: ['ごしごし♡', 'ざぶん', 'あわあわ♡', '隅々まで、お流しします', '泉へ、流しましょう'],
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
    finish: '花道の真ん中で見とれて……ぬし、もう動けんせん♡',
    chant: ['ゆらり♡', 'しゃらん', '牡丹♡', '見とれて、足が止まる', '花道へ、もう一歩'],
    fx: [ST('gazeLocked', 4), W('bust', 14), W('gaze', 14), { do: 'density', n: 80 }]
  }),
  // ---- 3 人組 ----
  P({
    id: 'maidService', members: ['headMaid', 'brattyMaid', 'skirtMaid'], name: 'メイド総出のご奉仕', attr: 'hand', shapes: ['heart', 'ribbon'], show: 'maidService',
    ai: 'herd', climax: true, syn: ['power', 'soak'],
    intro: ['皆さん、お客さまのご奉仕を', 'にゃは、ごしゅじん、たーっぷりお世話してあげる～♡', '……太ももで、お支えします'],
    texts: ['お世話します', 'にゃ♡', 'ぎゅっ', 'お手を', 'もみっ♡', 'お膝に', 'ご奉仕♡'],
    finish: 'お客さまは、屋敷の召使いになりました',
    chant: ['ご奉仕♡', 'にゃ♡', 'ぎゅっ', 'お世話は、三人がかり', 'お客さま、おとなしく♡'],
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
    intro: ['狐の嫁入りじゃ。……婿どのは、そなた', '嫁たちみんなで、ぎゅーっとしてやろう♡', '行列の真ん中へ、お通りなんし'],
    texts: ['こん♡', 'むぎゅ♡', '嫁入り♡', 'ぱふっ', '三々九度', 'こーん♡', 'もう婿どの'],
    finish: '狐火の行列で、婿入り……もう、社から帰れぬのう',
    chant: ['こん♡', 'こーん♡', '嫁入り♡', '三々九度、もう一杯', '狐火の行列じゃ'],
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
    finish: '泡と胸の間で、すっかり洗い流されちゃいましたね♡',
    chant: ['ちゅっ♡', 'あわあわ♡', 'ぱふっ♡', '泡で、ぬるっ♡', '流しちゃいましょ♡'],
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
    id: 'twoMamas', guest: 'meadow', members: ['milkMama', 'pamperOnee'], name: 'ふたりのママ', attr: 'bust', shapes: ['heart', 'moon'], show: 'twoMamas',
    ai: 'guard', climax: true, syn: ['mend', 'soft'],
    intro: ['ばぶばぶ……ママのところへ、おいで♡', 'だめ、この子はわたしだけの赤ちゃんなんだから'],
    texts: ['ばぶ♡', 'よしよし♡', 'ママよ♡', 'わたしのよ', 'ねんね♡', 'ちいちゃいね', 'どっちのママ？'],
    finish: 'ふたりのママに挟まれて、もう、ひとりじゃ眠れないね♡',
    chant: ['ばぶ♡', 'よしよし♡', 'ねんね♡', 'ママがふたりで、ぎゅー', 'がまんしなくて、いいの'],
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
    intro: ['はい、しつけの時間。……先輩に、ならってね', 'にゃ。ごしゅじんも、みゃーのまねして、子猫のポーズにゃ♡'],
    texts: ['お手♡', 'にゃ♡', 'ごろーん', 'いい子♡', 'すりすり♡', 'まて', 'よし♡'],
    finish: 'もう、首輪を見ただけで、お手しちゃうね♡',
    chant: ['お手♡', 'にゃ♡', 'よし♡', 'まて、のあとで……よし♡', 'おなか見せて、ごろん♡'],
    fx: [{ do: 'meter', key: 'tamer.tame', n: 35, max: 100 }, W('hand'), ST('handLed', 4)]
  }),
  P({
    id: 'hypnoConfession', members: ['maskedNun', 'hypnoSister'], name: '催眠の告解', attr: 'mouth', shapes: ['cross', 'heart'], show: 'hypnoConfession',
    ai: 'ambush', climax: true, syn: ['gaze', 'breath'],
    intro: ['告解室へ、どうぞ。……罪を、数えましょう', 'こちらの目を、見て。……ほら、なんでも話せる'],
    texts: ['懺悔を♡', 'ゆらゆら', '罪を、ひとつ', 'もっと深く', 'お許しを', 'ぼんやり♡', 'ぜんぶ言って'],
    finish: '催眠のなかで、ぜんぶ懺悔してしまいましたね♡',
    chant: ['懺悔を♡', 'ゆらゆら♡', 'お許しを♡', '隠しごと、もうひとつ', '目を、そらさないで'],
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
    chant: ['ぬるっ♡', 'とぷん♡', 'のみこむ♡', '沈んで、沈んで', 'こぼれたの、ちゅるっ'],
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
    chant: ['ご予定♡', 'じーっ', '記録♡', 'また、見ましたね', '見た回数、追記します'],
    fx: [{ do: 'meter', key: 'secretarySucc.hypno', n: 30, max: 100 }, M('jitoMaid.watch', 30), W('gaze'), W('bust', 7), ST('gazeLocked', 3)]
  }),
  P({
    id: 'scoredKisses', members: ['smugAngel', 'kissDevil'], name: '採点されるキスマーク', attr: 'mouth', shapes: ['lips', 'star'], show: 'scoredKisses',
    ai: 'wave', climax: true, syn: ['taste', 'gaze'],
    intro: ['では、採点をはじめまーす♡', 'キスマーク、ひとつ付けるごとに、点数ね♡'],
    texts: ['ちゅっ♡', '10 点♡', 'ちゅー♡', '減点', 'もう一個♡', 'ざぁこ♡', '満点ちかい？'],
    finish: 'キスマークだらけなのに、点数は……はい、赤点♡',
    chant: ['ちゅっ♡', '10 点♡', 'ざぁこ♡', 'もう一個、付けちゃお', 'はい、減点♡'],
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
    intro: ['ヴェールの向こうで……一曲、いかが？', 'ほら、熱くなってきたでしょ、お客さん？ もっと、くっついて♡'],
    texts: ['ひらり♡', 'くるっ', 'ふわっ', '熱い♡', 'ゆらゆら', 'もっと近く', 'ほら、くるっ♡'],
    finish: 'ヴェールに包まれて、熱に浮かされたまま、踊りきっちゃったね♡',
    chant: ['ひらり♡', 'くるっ♡', '熱い♡', 'もっと近くで、ね', '足もと、ふらふら♡'],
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
    intro: ['……お着替え、します。腕を、上げてください', 'ちいちゃくなって、わたくしのお人形さんになりなさい'],
    texts: ['きゅっ', 'ちいちゃい♡', 'お着替え', 'ぴったり', 'かわいい♡', 'うごかないで', 'もう一着'],
    finish: '縮小、着せ替え、完了。……マスターは、ふたりのお人形です',
    chant: ['きゅっ', 'ちいちゃい♡', 'お着替え♡', '次のお洋服♡', 'じっとして、お人形さん'],
    fx: [{ at: 'start', do: 'shrink', turns: 6 }, { do: 'gear', who: 0, id: 'maidDress' }, W('hand'), ST('limp', 3)]
  }),
  P({
    id: 'stockingStomp', members: ['hoseOnee', 'soleImp'], name: 'パンストと足裏の踏みこぼし', attr: 'foot', shapes: ['heart', 'dot'], show: 'stockingStomp',
    ai: 'pincer', climax: true, syn: ['pincer', 'soak'],
    intro: ['ほら、パンストの足の裏で、なでなでしてあげる', 'あたしは素足で、ふみふみ♡ こぼしちゃえ'],
    texts: ['ふみっ♡', 'すりっ', 'ぎゅっ', 'ふみふみ♡', 'こぼれた？', 'あーあ♡', 'もっと踏む？'],
    finish: 'パンストと素足に挟まれて、ぜんぶ踏みこぼしちゃったね♡',
    chant: ['ふみっ♡', 'すりっ♡', 'あーあ♡', 'また踏みこぼした♡', '上と横から、ふみふみ'],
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
    intro: ['どっちの胸が大きいか……そなたに決めてもらうのじゃ', 'え～、比べるまでもないでしょ？ ほらほら～♡'],
    texts: ['むぎゅ♡', 'ぱふっ', 'こっち♡', 'たぷん', 'こーん♡', 'どっち？', 'もっと比べて'],
    finish: '比べてるうちに、胸のことしか考えられなくなったのう♡',
    chant: ['むぎゅ♡', 'ぱふっ♡', 'どっち？', '決められないね♡', 'もう一回、比べて'],
    fx: [{ at: 'start', do: 'clone', who: 0, n: 1 }, M('bustSuccubus.addict', 25), W('bust'), W('bustSlave', 7), ST('charmed', 2)],
    mark: '胸くらべの癖',
    event: {
      title: '胸くらべの判定',
      see: '「さあ、判定の時間じゃ。……顔を、ここへ」',
      tease: ['右から狐の胸、左からサキュバスの胸に、顔をかわりばんこに沈められる', '狐の分身まで加わって、どこを向いても、胸しかない', '「決められないなら……出しちゃったほうの胸が勝ち、ね♡」'],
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
    chant: ['よしよし♡', 'ぽんぽん♡', 'ねんね♡', 'がんばった、がんばった', 'まぶた、重たいね♡'],
    fx: [{ do: 'under', who: 0, part: 'bust', turns: 2 }, M('sweetOnee.relief', 30), W('bust'), W('afterglow', 7), ST('dependent', 3)]
  }),
  // ================= 淫魔城（最後のステージ）の組（2026-12-05。docs/final-girls/combos.md）。show：組ごとの固有の演出（battle/comboShows.js） =================
  //   その子のしくみ（たまっていくもの・付けられ物・領域）を、二人・三人で重ねる。いじめっ子は、主人公専門なので組に入らない（取り巻きを作らない）
  P({
    id: 'throneFootrest', members: ['clawFiend', 'queenSucc'], name: '玉座の足置き', attr: 'foot', shapes: ['heart', 'star'], show: 'throneFootrest',
    ai: 'guard', climax: true, syn: ['guard', 'power'],
    intro: ['持ってまいれ。……ほう、女王が連れてきたか', '跪きなさい。……玉座の前よ'],
    texts: ['跪きなさい', '踏むわよ♡', '献上品じゃ', 'もっと低く', 'ふふ、よく肥えておる', '足置きの分際で♡', '顔を上げなさい'],
    finish: '玉座の前で、二人の足の下……よう似合うておるぞ',
    chant: ['跪け', '踏むわよ♡', '献上じゃ', '頭が高い', '足の下が、お似合い'],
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
    id: 'hornBedtime', members: ['peachHorn', 'violetHorn'], name: '姉妹の添い寝', attr: 'bust', shapes: ['heart', 'moon'], show: 'hornBedtime',
    ai: 'stalk', climax: true, syn: ['soft', 'pincer'],
    intro: ['おねむの時間だよ♡ ……ベッド、こっち', '姉さんと、わたしの間にどうぞ'],
    texts: ['よしよし♡', 'ぎゅー♡', '右も♡', '左も♡', 'とろーん♡', 'おやすみ♡', 'まだ起きてる？'],
    finish: '二人の間で、すやすや……そのまま、ぜんぶ出しちゃったね♡',
    chant: ['よしよし♡', 'ぎゅー♡', 'おやすみ♡', 'まぶた、とろーん♡', '右から、左から♡'],
    fx: [{ at: 'start', do: 'status', id: 'dreamFog', turns: 2 }, { at: 'hit', do: 'spill', n: 1, chance: 0.35 }, W('bust'), ST('limp', 3)],
    mark: '姉妹の添い寝癖',
    event: {
      title: '姉と妹のあいだで',
      see: '「ベッドへ運んで……右からと、左から。ね、姉さん」',
      tease: ['姉の胸に、顔ごと沈められる', '妹の手が、背中から、ゆっくりなでおろす', '「眠いの？ ……寝ていいよ。そのまま、出していいから」'],
      peak: '「「おやすみ……ぴゅっ♡」」',
      after: '「また、二人で寝かしつけてあげる」',
      fx: [{ do: 'spill', n: 3 }, W('bust', 21)]
    }
  }),
  P({
    id: 'remedialDemo', guest: 'academy', members: ['seniorWitch', 'dropoutMage'], name: '補習の実演', attr: 'bust', shapes: ['star', 'heart'], show: 'remedialDemo',
    ai: 'guard', climax: false, syn: ['guard', 'mend'],
    intro: ['では、実演します。……落ちこぼれさん、よく見ていて', 'は、はいっ！ 先輩の、お手本……！'],
    texts: ['ここが弱点です', 'はい、ここ♡', '失敗しました……！', 'ちっちゃく……なっちゃった', 'よく見て', '復習です♡', 'もう一回♡'],
    finish: '実演、おしまい。……落ちこぼれさん、ちゃんと覚えましたね？',
    chant: ['ここです♡', 'えいっ！', 'はい、復習', '弱点は、ここ', 'もう一回、実演♡'],
    fx: [{ at: 'start', do: 'shrink', turns: 4 }, { do: 'web', who: 1, points: 3 }, W('bust'), W('hand', 7), ST('weakExposed', 3)]
  }),
  P({
    id: 'crestTongue', guest: 'dungeon', members: ['crestGal', 'lickOnee'], name: '淫紋と見せなめ', attr: 'mouth', shapes: ['lips', 'heart'], show: 'crestTongue',
    ai: 'bait', climax: true, syn: ['gaze', 'breath'],
    intro: ['ね、お腹の淫紋、見て？ ……光ってるでしょ', '見てて。……ほら、ここ、なめたら、どうなると思う？'],
    texts: ['れろ……♡', '光った♡', '想像した？', 'どくん♡', 'もっと見て', 'れろれろ♡', 'また光った♡'],
    finish: '想像だけで、淫紋まで光っちゃった♡',
    chant: ['れろ♡', 'どくん♡', '光った♡', '想像、止まらないね', '紋、また濃くなった♡'],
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
    id: 'almsCleansing', duet: { twist: 'two', hint: '施しと、清め――空いている方へ 1 歩' }, members: ['fallingAngel', 'whiteSucc'], name: '施しと清め', attr: 'bust', shapes: ['heart', 'cross'], show: 'almsCleansing',
    ai: 'guard', climax: false, syn: ['mend', 'soft'],
    intro: ['疲れたでしょう？ ……少し、わけてあげますね', 'その弱さ、清めてさしあげます♡'],
    texts: ['はい、施し♡', '清めます', '楽になった？', 'そのぶん、借りね', '白く……', 'いただきます♡', 'もう少し、清めましょう'],
    finish: '楽になったでしょう？ ……借りと、器のぶん、ちゃんといただきました',
    chant: ['施し♡', '清め♡', 'いただきます', '楽になって、いいの', '借りが、またひとつ'],
    fx: [{ do: 'meter', key: 'whiteSucc.vessel', n: 10, max: 30 }, { do: 'web', who: 0, points: 2 }, W('tempt'), ST('weakExposed', 3)]
  }),
  P({
    id: 'lootTribute', guest: 'district', members: ['pirate', 'collarImp'], name: '略奪と上納', attr: 'hand', shapes: ['star', 'heart'], show: 'lootTribute',
    ai: 'wave', climax: false, syn: ['hunt', 'taste'],
    intro: ['いただき♡ ……積み荷、ちょうだい', '首輪、つけよっか。……上納、よろしくね♡'],
    texts: ['いただき♡', 'チャリン♡', '首輪♡', 'もう一枚', 'おすわり♡', 'ぜんぶ、あたいの', '稼いでね♡'],
    finish: 'お財布も首輪も、もう、あたいたちのもの♡',
    chant: ['いただき♡', 'チャリン♡', 'おすわり♡', '上納、ありがと♡', '積み荷、まだある？'],
    fx: [{ do: 'steal', goldPct: 0.12 }, { do: 'gear', who: 1, id: 'petCollar' }, W('hand'), ST('handLed', 3)]
  }),
  P({
    id: 'secretShelter', guest: 'district', members: ['hushCat', 'rainOnee'], name: 'ないしょの雨宿り', attr: 'mouth', shapes: ['drop', 'heart'], show: 'secretShelter',
    ai: 'stalk', climax: true, syn: ['soak', 'breath'],
    intro: ['しーっ……みんなには、ないしょ', '雨、やまないね。……入っていきなよ'],
    texts: ['しーっ♡', 'ぽつ、ぽつ', 'ぺろっ♡', '聞こえちゃうよ', '傘の中、せまいね', 'ないしょ♡', '行かないで'],
    finish: '雨の音で、みんなには聞こえなかったね……ないしょ♡',
    chant: ['しーっ♡', 'ぽつぽつ', 'ないしょ♡', '雨音に、まぎれて', '仲間には、見えないよ'],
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
    id: 'scentQueue', guest: 'meadow', members: ['squatBunny', 'scentBunny'], name: '香りの順番待ち', attr: 'hip', shapes: ['heart', 'bubble'], show: 'scentQueue',
    ai: 'guard', climax: true, syn: ['soft', 'breath'],
    intro: ['はい、次の方どうぞ♡ ……お席は、わたくしの下', '残り香、たっぷり吸ってから、並んでね'],
    texts: ['次の方♡', 'すーっ……', 'ずっしり♡', 'いい匂い？', '順番です', 'もう一周♡', 'まだ並んでますよ'],
    finish: 'お尻の下で、香りに溺れて……お客さま、本日の主役でした♡',
    chant: ['次の方♡', 'すーっ♡', 'ずっしり♡', '列は、まだ続きます', '匂いで、とろとろ♡'],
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
    id: 'bellRush', guest: 'district', members: ['bellGirl', 'crowdOnee'], name: '鈴の満員電車', attr: 'hip', shapes: ['star', 'heart'], show: 'bellRush',
    ai: 'herd', climax: false, syn: ['hunt', 'pincer'],
    intro: ['ちりん♡ ……鈴、つけてあげる', 'ごめんね、満員なの。……押さないで？'],
    texts: ['ちりん♡', 'むぎゅっ', '押さないで♡', 'どこにいても、聞こえるよ', 'ぎゅうぎゅう', 'ちりりん♡', '降りられないね'],
    finish: '鈴の音で、みんな集まってきちゃった♡ ……満員だね',
    chant: ['ちりん♡', 'むぎゅっ', 'ぎゅうぎゅう', '鈴の音で、また来た♡', '次の駅も、満員'],
    fx: [{ do: 'gear', who: 0, id: 'bellCollar' }, { do: 'meter', key: 'bellGirl.bell', n: 1, max: 3 }, { do: 'lure', who: 1 }, W('crowd'), W('hip', 7), { do: 'trail', turns: 6, n: 1 }]
  }),
  P({
    id: 'hoardCopy', members: ['dragonMiko', 'copyImp'], name: '宝物庫のちゅー', attr: 'bust', shapes: ['star', 'heart'], show: 'hoardCopy',
    ai: 'bait', climax: false, syn: ['taste', 'power'],
    intro: ['宝物庫へ、ようこそ。……ぜんぶ、置いていけ', 'おにいちゃん、ちゅーしてあげる♡ ……こぼれたら、宝物庫行きね'],
    texts: ['いただくぞ', 'ちゅっ♡', 'こぼれた', '拾っとくね♡', '宝物じゃ', 'もう一回♡', 'ぜんぶ、巣へ'],
    finish: 'こぼれたものは、ぜんぶわらわの宝物庫へ。……小悪魔のちゅー、よう効いたのう',
    chant: ['いただくぞ', 'ちゅっ♡', '宝物じゃ', 'こぼれた、拾った♡', 'ぜんぶ、宝物庫へ'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.5 }, { do: 'pick', range: 4 }, { do: 'earLock', who: 1 }, { do: 'meter', key: 'dragonMiko.hoard', n: 5, max: 30 }, W('bust'), ST('gazeLocked', 2)]
  }),
  // ---- 3 人組 ----
  P({
    id: 'fallenChapel', members: ['pinkSaint', 'whiteSucc', 'fallingAngel'], name: '堕ちた聖堂の祈り', attr: 'bust', shapes: ['cross', 'heart'], show: 'fallenChapel',
    ai: 'guard', climax: true, syn: ['mend', 'revive'],
    intro: ['祈りましょう。……あなたの負けを、数えながら', 'わたくしが、清めて', 'わたしが、施してあげますね'],
    texts: ['祈りを♡', '清めます', '施し♡', 'あと、ひとつ', '白く……', '数えましょう', '懺悔して？'],
    finish: '祈りは、届きました。……あなたの負けは、ぜんぶ記録しましたよ',
    chant: ['祈りを', '清め♡', '施し♡', '負けを、もうひとつ', 'アーメン♡'],
    fx: [{ at: 'start', do: 'status', id: 'dreamFog', turns: 2 }, { do: 'meter', key: 'whiteSucc.vessel', n: 10, max: 30 }, { do: 'web', who: 0, points: 4 }, W('bust'), W('tempt', 7), ST('weakExposed', 3)],
    mark: '堕ちた聖堂の祈り癖',
    event: {
      title: '三人の祈りの中で',
      see: '「ひざまずいて。……三人で、あなたのために祈ります」',
      tease: ['慈愛の聖女が、胸に抱いて、負けた数を耳元で数えあげる', '純白のサキュバスの羽が、背中から、白く包みこむ', '堕ちかけの天使が、額に口づけて「楽になって」とささやく'],
      peak: '「「「アーメン……♡」」」',
      after: '「また、祈りに来てくださいね。何度でも」',
      fx: [W('bust', 21), { do: 'spill', n: 3, web: true }]
    }
  }),
  P({
    id: 'castleLords', guest: 'dungeon', members: ['clawFiend', 'queenSucc', 'violetHorn'], name: '城の主たちの宴', attr: 'foot', shapes: ['heart', 'star'], show: 'castleLords',
    ai: 'surround', climax: true, syn: ['guard', 'power'],
    intro: ['皆の者、見ておれ', '跪きなさい。……宴の主役よ', 'わたしは、上から眺めているわ'],
    texts: ['献上じゃ', '踏むわよ♡', '見てるよ', 'もっと低く', 'いい顔♡', '宴の主役♡', 'まだ足りぬ'],
    finish: '宴の主役は、玉座の前で三人の下。……よう似合うておる',
    chant: ['献上じゃ', '跪け♡', '見てるよ', '宴の主役は、足の下', '頭を、もっと低く'],
    fx: [{ at: 'start', do: 'carry', to: 'partner', who: 0 }, { do: 'meter', key: 'clawFiend.tribute', n: 8, max: 40 }, { do: 'meter', key: 'queenSucc.obey', n: 2, max: 9 }, W('foot'), ST('footTamed', 3)],
    mark: '城の宴の足置き癖',
    event: {
      title: '玉座の宴',
      see: '「玉座の前へ連れて参れ。……今宵の宴の、主役じゃ」',
      tease: ['爪の大悪魔が玉座から足を伸ばし、足の裏で顔を撫でる', '女王さまのヒールが、背中の上で拍子をとる', '寝室の妹サキュバスが上からのぞきこみ「ほら、みんな見ているわ」とささやく'],
      peak: '「「「献上♡」」」',
      after: '「次の宴にも、這ってくるがよい」',
      fx: [W('foot', 21), { do: 'web', who: 0, points: 4 }]
    }
  }),
  P({
    id: 'afterSchool', guest: 'academy', members: ['seniorWitch', 'prefect', 'dropoutMage'], name: '放課後の居残り', attr: 'hand', shapes: ['card', 'star'], show: 'afterSchool',
    ai: 'herd', climax: false, syn: ['hunt', 'guard'],
    intro: ['では、居残りの授業を始めます', '違反、三つ。……残りなさい', 'せ、先輩！ 今日こそ、失敗しません……！'],
    texts: ['はい、ここ', '違反♡', '失敗しました……！', '記録しました', '復習です', 'ちっちゃく……', 'まだ終わりませんよ'],
    finish: '居残り、おしまい。……明日も、残ってもらいますね',
    chant: ['復習です', '違反♡', 'えいっ！', '居残り、延長です', '違反、もうひとつ'],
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
    chant: ['ここよ♡', 'えいっ♡', 'むにゅ♡', '実習台さん、がまん♡', 'そこ、弱いところ'],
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
    id: 'maidTraining', members: ['jitoMaid', 'nekoMaid'], name: '新人メイドの研修', attr: 'hand', shapes: ['paw', 'heart'], show: 'maidTraining',
    ai: 'herd', climax: false, invite: 0.5, syn: ['hunt', 'mend'],
    intro: ['……新人。ご主人さまの、お世話のしかた。見てて', 'はいにゃ、先輩！ ごしゅじん、おとなしくしててにゃ♡'],
    texts: ['……こう', 'こうですかにゃ？', '……ちがう', 'ふきふき♡', 'にゃ♡', '……よし', 'ご主人さま、じっとして'],
    finish: '……研修、おしまい。ご主人さま、新人に甘いですね',
    chant: ['……こう', 'にゃ♡', '……よし', 'お世話、もう一度', '……そう、上手'],
    fx: [{ at: 'start', do: 'status', id: 'handLed', turns: 3 }, W('hand'), ST('dependent', 3)]
  }),
  P({
    id: 'collarDelivery', members: ['kissDevil', 'collarImp'], name: 'お城からの首輪', attr: 'mouth', shapes: ['lips', 'heart'], show: 'collarDelivery',
    ai: 'leash', climax: true, invite: 0.5, syn: ['breath', 'hunt'],
    intro: ['ちゅっ♡ ……ねえ、お城から、プレゼントが来てるよ', 'お届けものでーす♡ ……サイズ、ぴったりだと思うよ'],
    texts: ['ちゅっ♡', 'かちっ♡', 'ほら、つけて', 'ちゅ……♡', '似合う♡', 'お城で待ってるって', 'ぺっと♡'],
    finish: 'キスしてるあいだに、首輪、ついちゃったね♡ ……お城で待ってるって',
    chant: ['ちゅっ♡', 'かちっ♡', 'ぺっと♡', '首輪、似合ってる♡', 'キスの間に、かちっ'],
    fx: [{ at: 'start', do: 'gear', who: 1, id: 'petCollar' }, W('mouth'), ST('charmed', 2), { do: 'leash', who: 1, turns: 8, range: 3, drain: 0.04 }],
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
    chant: ['むちっ♡', 'ぎゅー♡', 'ねんね♡', 'お日さま、ぽかぽか', 'もう、起きなくていいよ'],
    fx: [{ at: 'start', do: 'status', id: 'dreamFog', turns: 2 }, W('hip'), ST('limp', 3)]
  }),
  P({
    id: 'pastureMilk', members: ['bustOnee', 'milkMama'], name: '牧場のミルクのみ', attr: 'bust', shapes: ['drop', 'heart'], show: 'pastureMilk',
    ai: 'guard', climax: true, invite: 0.5, syn: ['soft', 'mend'],
    intro: ['お外で飲むミルクは、おいしいのよ。……ほら、こっち', 'お屋敷から、しぼりたてを持ってきたの。……甘えていいのよ'],
    texts: ['ごくごく♡', 'むにゅ♡', 'あーん♡', 'よしよし', 'もっと飲んで', 'おかわり♡', 'お日さま、きもちいいね'],
    finish: '草の上で、ミルクと胸に挟まれて……すっかり、赤ちゃんね♡',
    chant: ['あーん♡', 'むにゅ♡', 'ごくごく♡', 'おかわり、する？', '赤ちゃんみたいね♡'],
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
    id: 'grassSecret', members: ['soleImp', 'hushCat'], name: '草むらのないしょ', attr: 'foot', shapes: ['paw', 'petal'], show: 'grassSecret',
    ai: 'stalk', climax: false, invite: 0.5, syn: ['hunt', 'breath'],
    intro: ['おにーさん、あしのうら、こっち♡ ……ふみふみしてあげる', 'しーっ……草むらの中なら、だれにも見えないよ'],
    texts: ['しーっ♡', 'ふみふみ', 'くちゅ♡', 'ないしょね', 'ぐりぐり♡', '声、がまん', 'にゃ♡'],
    finish: '草むらの中で、ないしょで……もう、くせになっちゃったね♡',
    chant: ['しーっ♡', 'ふみふみ', 'ないしょ♡', '草むらで、ぐりぐり♡', '声、がまんしてね'],
    fx: [{ at: 'start', do: 'earLock', who: 1 }, W('foot'), W('ear', 7), ST('footTamed', 3)]
  }),
  // ---- 繁華街（ステージ 3）：夜の街に、出稼ぎに来た子 ----
  P({
    id: 'streetBell', guest: 'district', members: ['kissBunny', 'bellGirl'], name: '客引きの鈴', attr: 'mouth', shapes: ['lips', 'star'], show: 'streetBell',
    ai: 'bait', climax: true, invite: 0.5, syn: ['breath', 'gaze'],
    intro: ['ちゅっ♡ ……おにーさん、寄ってって♡', 'ちりんっ♡ ……一名さま、ごあんなーい♡'],
    texts: ['ちゅっ♡', 'ちりん♡', '寄ってって', 'こっちこっち♡', 'ちりりん♡', 'ちゅ♡', 'ごあんない♡'],
    finish: 'キスと鈴に引かれて……お店の奥まで、来ちゃったね♡',
    chant: ['ちゅっ♡', 'ちりん♡', 'ごあんない♡', '一名さま、奥へ♡', 'お代は、経験値で'],
    fx: [{ at: 'start', do: 'gear', who: 1, id: 'bellCollar' }, { do: 'lure', who: 0 }, W('mouth'), W('tempt', 7), ST('charmed', 2), { do: 'trail', turns: 5, n: 1 }],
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
    id: 'pocketPlead', members: ['pleadBunny', 'pirate'], name: 'おねだりの身ぐるみ', attr: 'hand', shapes: ['heart', 'star'], show: 'pocketPlead',
    ai: 'pincer', climax: false, invite: 0.5, syn: ['pincer', 'power'],
    intro: ['あの、お願いです……ちょっとだけ、ください……', 'へへっ、そのあいだに……財布は、いただきだよ'],
    texts: ['お願い♡', 'ちょうだい♡', 'いただき', 'ちゃりん♡', 'もうちょっと', 'へへっ', 'ありがと♡'],
    finish: 'おねだりに見とれてるあいだに、すっからかん♡',
    chant: ['お願い♡', 'いただき', 'ちゃりん♡', 'もうちょっとだけ……', 'ポケット、空っぽ♡'],
    fx: [{ do: 'steal', goldPct: 0.15 }, W('hand'), W('tempt', 7), ST('handLed', 3)]
  }),
  P({
    id: 'lastTrain', members: ['clingBunny', 'crowdOnee'], name: '終電の満員', attr: 'bust', shapes: ['heart', 'dot'], show: 'lastTrain',
    ai: 'crowd', climax: true, invite: 0.5, syn: ['pincer', 'soft'],
    intro: ['きゃっ……揺れるね。……くっついちゃうけど、いい？', '満員だから、しかたないわよね。……ほら、押されちゃう♡'],
    texts: ['ぎゅう♡', 'むにゅ', 'ごめんね♡', '揺れるね', '動けないね', 'もっと奥へ', 'ぎゅうぎゅう♡'],
    finish: '終電の満員で、前も後ろも……降りる駅、過ぎちゃったね♡',
    chant: ['ぎゅう♡', 'むにゅ', '揺れるね', '降りる駅、過ぎたね', 'カーブで、むぎゅっ'],
    fx: [{ at: 'start', do: 'cage', hp: 4, turns: 6, drain: 0.025 }, W('bust'), W('crowd', 7), ST('limp', 3)],
    mark: '満員の押しつけ癖',
    event: {
      title: '降りられない終電',
      see: '「前から、くっつきバニー。後ろから、わたし。……動けないわね」',
      tease: ['電車が揺れるたびに、前の胸と、後ろの胸に、交互に押しつぶされる', '「声、出しちゃだめよ。……まわり、みんな見てるんだから」', '「つぎの駅まで、がまんできる？ ……あら、もう無理そう」'],
      peak: '「「はい、終点……♡ 出ちゃったね」」',
      after: '「明日の終電も、同じ車両でね」',
      fx: [{ do: 'spill', n: 2 }, W('crowd', 14), W('bust', 14)]
    }
  }),
  // ---- 淫魔城（ステージ 5）：城に召し上げられた子 ----
  P({
    id: 'collarHandover', guest: 'meadow', members: ['collarImp', 'tamer'], name: '首輪の引き渡し', attr: 'hand', shapes: ['paw', 'heart'], show: 'collarHandover',
    ai: 'leash', climax: false, invite: 0.5, syn: ['hunt', 'guard'],
    intro: ['お屋敷から来たトレーナーさんに、引き渡しまーす♡', 'はい、受け取りました。……しつけは、ここからよ'],
    texts: ['おすわり', 'かちっ♡', 'お手', 'いい子', 'ぐいっ♡', 'まて', 'よし♡'],
    finish: '首輪ごと、引き渡されちゃったね。……新しいご主人さまに、ごあいさつ♡',
    chant: ['おすわり', 'かちっ♡', 'よし♡', 'リード、短くするね', '新しいご主人さまよ'],
    fx: [{ at: 'start', do: 'gear', who: 0, id: 'petCollar' }, W('hand'), ST('footTamed', 3), ST('dependent', 3), { do: 'leash', who: 1, turns: 10, range: 3, drain: 0.04 }]
  }),
  P({
    id: 'veiledConfession', guest: 'lagoon', duet: { twist: 'guest', hint: '祈りと、告解――空いている方へ 1 歩' }, members: ['fallingAngel', 'maskedNun'], name: '仮面の告解', attr: 'mouth', shapes: ['cross', 'heart'], show: 'veiledConfession',
    ai: 'guard', climax: true, invite: 0.5, syn: ['guard', 'breath'],
    intro: ['わたし……まだ、堕ちきっていないんです。……一緒に、祈ってくれますか？', '……告解なさい。堕ちかけの天使と、ふたりで聞きます'],
    texts: ['……告白を', 'ゆるして♡', 'ちゅ……', 'もっと話して', '……罪です', 'いっしょに堕ちよ', 'アーメン♡'],
    finish: '告解のたびに、ふたりで堕ちていく……罪は、ぜんぶ、あなたのせい♡',
    chant: ['……告白を', 'ゆるして♡', 'アーメン♡', '罪を、もうひとつ', 'いっしょに、堕ちて'],
    fx: [{ at: 'start', do: 'earLock', who: 1 }, W('mouth'), W('ear', 7), ST('weakExposed', 3)],
    mark: '仮面の告解癖',
    event: {
      title: '告解室の、ふたり',
      see: '格子の向こうに、仮面のシスター。となりに、堕ちかけの天使',
      tease: ['仮面のシスターの唇が、格子ごしに、耳もとで「罪を」とささやく', '堕ちかけの天使が、羽で目をふさぎながら、そっと唇を重ねる', '「告白を聞くたびに、わたしの羽、黒くなるんです。……あなたのせいですよ？」'],
      peak: '「「……ゆるします♡」」',
      after: '「また、告解にいらっしゃい。……罪が、たまったころに」',
      fx: [W('mouth', 21), W('ear', 14)]
    }
  }),
  P({
    id: 'shrinkLesson', guest: 'academy', members: ['seniorWitch', 'shrinkWitch'], name: 'ちいさくする補習', attr: 'hand', shapes: ['star', 'heart'], show: 'shrinkLesson',
    ai: 'guard', climax: false, invite: 0.5, syn: ['guard', 'mend'],
    intro: ['今日は、外部の先生に来ていただきました。……ちいさくする魔法です', 'よろしくお願いするわ。……さあ、ちいさくなりなさい'],
    texts: ['ちいさく♡', 'はい、ここ', 'もっと♡', '手のひらサイズ', 'よく見て', '復習よ', 'かわいい♡'],
    finish: '補習、おしまい。……手のひらの上で、よくがんばったわね♡',
    chant: ['ちいさく♡', 'はい、ここ', '復習よ', '手のひらに、のせて', 'もっと、ちいさく♡'],
    fx: [{ at: 'start', do: 'shrink', turns: 5 }, { at: 'hit', do: 'spill', n: 1, chance: 0.3 }, W('hand'), ST('weakExposed', 3)]
  }),
  // ---- 2026-12-05 に、淫魔城のゲストとの組として作ったもの（2026-12-31：淫魔城には、組の相方ごと、だれでも来る。ふだんは、それぞれのステージで） ----
  P({
    id: 'banquetDance', members: ['bellGirl', 'veilDancer'], name: '宴の余興', attr: 'hip', shapes: ['ribbon', 'star'], show: 'banquetDance',
    ai: 'herd', climax: false, invite: 0.5, syn: ['gaze', 'hunt'],
    intro: ['ちりん♡ ……宴の余興、はじまるよ', 'ヴェールの向こう、見ていてね。……目を、はなさないで'],
    texts: ['ちりん♡', 'ひらり', '見てて♡', 'くるっ', 'ほら、こっち', 'ちりりん♡', '拍手は？'],
    finish: '余興の主役は、見とれて動けないきみ。……客席のみんな、笑ってるよ♪',
    chant: ['ちりん♡', 'ひらり', '見てて♡', '客席、わいてるよ♪', '見とれて、動けない'],
    fx: [{ do: 'meter', key: 'bellGirl.bell', n: 1, max: 3 }, W('gaze'), W('hip', 7), ST('gazeLocked', 3)]
  }),
  P({
    id: 'milkSqueeze', guest: 'meadow', members: ['milkMama', 'squatBunny'], name: '授乳と搾り', attr: 'bust', shapes: ['drop', 'heart'], show: 'milkSqueeze',
    ai: 'guard', climax: true, invite: 0.5, syn: ['soft', 'mend'],
    intro: ['はーい、お乳の時間よ♡ ……吸っていていいからね', '下は、わたくしが搾っておきますね♡ ……ご安心を'],
    texts: ['ちゅう、ちゅう♡', 'いい子ね', 'ぎゅっ', 'ずっしり♡', '搾れてますよ', 'もっと吸って', 'ぴゅっ♡'],
    finish: '吸っているあいだに、ぜんぶ搾られちゃった。……お乳と、交換ね♡',
    chant: ['ちゅう♡', 'ぎゅっ', 'ぴゅっ♡', '吸うたび、搾られる', '上と下で、交換♡'],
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
    id: 'jealousPamper', guest: 'east', members: ['pamperOnee', 'violetHorn'], name: '甘やかしの取り合い', attr: 'hand', shapes: ['heart', 'moon'], show: 'jealousPamper',
    ai: 'pincer', climax: true, invite: 0.5, syn: ['pincer', 'soft'],
    intro: ['この子は、わたしが甘やかすの。……ね？', 'あら、わたしの寝室に来た子よ？ ……返してもらうわ'],
    texts: ['こっちよ♡', 'わたしの', 'よしよし', 'かぷっ', '取らないで', 'どっちが好き？', 'ふたりで♡'],
    finish: '取り合いのあいだに、どっちにも甘えて果てちゃった。……ずるい子♡',
    chant: ['こっちよ♡', 'わたしの', 'ふたりで♡', 'どっちに甘えるの？', '顔に、両方って書いてる'],
    fx: [{ at: 'start', do: 'earLock', who: 1 }, W('ear'), W('hand', 7), ST('dependent', 3)],
    mark: '取り合いの甘え癖',
    event: {
      title: '寝室の、取り合い',
      see: '「わたしの膝と、紫の角の子の寝室。……どっちに甘えるの？」',
      tease: ['右から、お姉さんが「よしよし、こっちにおいで」と頭をなでる', '左から、紫の角の淫魔が「その子、わたしのよ」と耳をかむ', '「「どっちが好きなの？ ……言わなくていいわ。顔に、両方って書いてある♡」」'],
      peak: '「「ふたりのものね♡」」',
      after: '「次は、どっちの寝室に来る？」',
      fx: [{ do: 'spill', n: 2 }, W('ear', 21)]
    }
  }),
  // ================= 2026-12-10 改革で足した組（docs/combo-reform.md） =================
  // 迷宮：牢番の三人（首輪・盗み・キス）／湯けむりの見せなめ（浴場）／本棚の影のないしょ実験（書庫）
  P({
    id: 'prisonKeepers', members: ['collarImp', 'thiefChan', 'kissDevil'], name: '牢番の三人', attr: 'mouth', shapes: ['heart', 'star'], show: 'prisonKeepers',
    ai: 'surround', climax: true, syn: ['pincer', 'hunt'],
    intro: ['見回りの時間でーす♡ 首輪、つけまーす', '持ち物検査も、しちゃうね♡', '検査のしるし、ちゅっ♡'],
    texts: ['かちっ♡', 'もーらい♡', 'ちゅっ♡', '動かないの', '牢屋に、ようこそ', 'ぐいっ♡'],
    finish: '首輪も、お財布も、唇も……ぜんぶ、牢番のもの♡',
    chant: ['かちっ♡', 'もーらい♡', 'ちゅっ♡', '見回りの時間♡', '鎖、短くするよ'],
    fx: [{ at: 'start', do: 'leash', who: 0, turns: 8, range: 2, drain: 0.04 }, { do: 'steal', goldPct: 0.05 }, M('kissDevil.mark', 1, 5), M('thiefChan.kamo', 20), W('mouth'), ST('charmed', 2)],
    mark: '牢番に飼われる癖',
    event: {
      title: '牢屋の夜の見回り',
      see: '「見回りのたびに、ここに来てあげるね♡」',
      tease: ['首輪の鎖を引かれ、鉄格子に背中をつけさせられる', '「お財布、空っぽ♡ じゃあ、ほかのもので払って？」……シーフちゃんが、胸を押しつける', '「しるし、もうひとつ♡」……キス小悪魔が、首すじに吸いつく'],
      peak: '「「「見回り、ごくろうさま……ぴゅっ♡」」」',
      after: '「明日の見回りも、待っててね♡ 首輪は、つけたまま」',
      fx: [M('kissDevil.mark', 3, 5), W('mouth', 21), { do: 'gold', pct: 0.05 }]
    }
  }),
  P({
    id: 'bathLick', members: ['sweetOnee', 'lickOnee'], name: '湯けむりの見せなめ', attr: 'mouth', shapes: ['bubble', 'lips'], show: 'bathLick',
    ai: 'ambush', climax: true, syn: ['soak', 'gaze'],
    intro: ['のぼせちゃう前に、お姉さんの膝においで♡', '……見てて。この舌で、どこを洗ってあげよっか'],
    texts: ['よしよし♡', 'れろ……♡', 'ちゃぷ♡', '湯気で、見えにくい？', 'ちゃんと、見て♡', 'あったかいね♡'],
    finish: '湯けむりの中で、とろとろ……♡',
    chant: ['ちゃぷ♡', 'れろぉ♡', 'よしよし♡', 'のぼせちゃう？', '湯気の向こうで、れろ'],
    fx: [{ at: 'start', do: 'status', id: 'dreamFog', turns: 3 }, M('sweetOnee.relief', 30), W('mouth'), W('gaze', 7), ST('limp', 3)],
    mark: '湯けむりの見せなめ癖',
    event: {
      title: 'のぼせるまで',
      see: '「顔、真っ赤……お湯のせい？ それとも、舌のせい？」',
      tease: ['湯船のふちで、甘やかしお姉さんに膝まくらされる', '「ほら、見て。……次は、ここ」……見せなめのお姉さんが、舌をゆっくり動かす', '「がまんしないで、いいのよ♡」'],
      peak: '「「のぼせちゃったね……♡ お湯より熱いの、出ちゃった」」',
      after: '「湯冷めしないように、また来てね♡」',
      fx: [W('mouth', 21), M('sweetOnee.relief', 60)]
    }
  }),
  P({
    id: 'bookWhisper', members: ['twinDevil', 'dropoutMage'], name: '本棚の影のないしょ実験', attr: 'mouth', shapes: ['heartLine', 'star'], show: 'bookWhisper',
    ai: 'stalk', climax: false, syn: ['breath', 'gaze'],
    intro: ['しーっ……本棚の影で、実験しよ', 'えっと、この呪文……ちゃんと効くかな……？'],
    texts: ['ひそひそ♡', 'あれ？ 効いた？', 'いじわるしちゃお', 'ふーっ♡', '実験台さん♡', 'もう一回♡'],
    finish: '実験、大成功……♡ 記録、とっとくね',
    chant: ['ひそひそ♡', 'えいっ♡', 'もう一回♡', '本棚の影で、ないしょ', '実験、続けるね'],
    fx: [{ at: 'start', do: 'blind', turns: 3 }, M('twinAngel.train', 20), W('ear'), W('tempt', 7), ST('dreamFog', 4)]
  }),
  // 草原：花畑のかくれんぼ（香り＋ないしょ）／牧場の品評会（鈴・ミルク・しつけ）
  P({
    id: 'flowerHide', members: ['scentBunny', 'hushCat'], name: '花畑のかくれんぼ', attr: 'mouth', shapes: ['bubble', 'heart'], show: 'flowerHide',
    ai: 'stalk', climax: false, syn: ['breath', 'hunt'],
    intro: ['いい匂い、するでしょ？ ……どこにいるか、わかる？', 'しーっ……後ろだよ'],
    texts: ['くんくん♡', 'しーっ♡', 'みーつけた', 'いい匂い♡', 'ふりむいちゃ、だめ', 'ちゅっ♡'],
    finish: '花の匂いのする方へ、ついてきちゃったね♡',
    chant: ['くんくん♡', 'しーっ♡', 'みーつけた♡', '匂いのほうへ、おいで', '後ろ、気づいた？'],
    fx: [{ do: 'trail', turns: 6, n: 1 }, W('tempt'), W('ear', 7), ST('dreamFog', 4)]
  }),
  P({
    id: 'pastureShow', members: ['bellGirl', 'milkMama', 'tamer'], name: '牧場の品評会', attr: 'bust', shapes: ['heart', 'star'], show: 'pastureShow',
    ai: 'surround', climax: true, syn: ['soft', 'power'],
    intro: ['ちりん♡ 品評会、はじまるよ～', 'まずは、ミルクで、いいこいいこ♡', 'はい、おすわり。……いいこ'],
    texts: ['ちりん♡', 'ごくごく♡', 'おすわり', 'いいこ♡', '一等賞、とれるかな', 'ちりりん♡'],
    finish: '品評会、一等賞♡ ……首に、リボンつけてあげる',
    chant: ['ちりん♡', 'いいこ♡', 'おすわり♡', '審査員さん、見てる♡', 'ミルク、もうひと口'],
    fx: [{ at: 'start', do: 'leash', who: 2, turns: 8, range: 3, drain: 0.04 }, { do: 'shrink', turns: 4 }, W('bust'), ST('dependent', 4)],
    mark: '品評会の一等賞癖',
    event: {
      title: '一等賞の搾りたて',
      see: '「一等賞の子は、みんなの前で、搾ってもらうの♡」',
      tease: ['草の上で、トレーナーに首輪の鎖を短く持たれる', '「ミルク、のんで？ ……ほら、ちゅうちゅう♡」', '「ちりん、ちりん♡ ……みんな、見てるよ～」'],
      peak: '「「「一等賞、搾りたて……ぴゅっ♡」」」',
      after: '「来年の品評会も、出てね♡」',
      fx: [W('bust', 21), ST('dependent', 6)]
    }
  }),
  // 屋敷：ねこねこご奉仕（ねこみみメイド＋生意気なネコメイド）
  P({
    id: 'catMaids', members: ['nekoMaid', 'brattyMaid'], name: 'ねこねこご奉仕', attr: 'hand', shapes: ['paw', 'heart'], show: 'catMaids',
    ai: 'stalk', climax: false, syn: ['hunt', 'pincer'],
    intro: ['ごしゅじん、お背中……とったにゃ', 'じゃ、前はあたしね～。ねこ二匹にはさまれて、ざーこ♡'],
    texts: ['にゃ♡', 'ふみふみ♡', 'ざーこ♡', 'ごろごろ♡', 'ご奉仕です', 'ぺろっ♡'],
    finish: 'ねこ二匹のご奉仕、終わりにゃ♡ ……お代は、あとで',
    chant: ['にゃ♡', 'ふみふみ♡', 'ごろごろ♡', '前と後ろで、ご奉仕', 'ねこ二匹に、はさまれて♡'],
    fx: [{ do: 'steal', goldPct: 0.04 }, W('hand'), W('tempt', 7), ST('handLed', 4)]
  }),
  // 淫魔城：風紀の取り締まり（風紀委員長＋いじめっ子）／竜と爪の狩り（見晴らし台）／淫紋の刻印式（大広間）
  P({
    id: 'disciplineCopy', guest: 'academy', members: ['prefect', 'copyImp'], name: '風紀の取り締まり', attr: 'mouth', shapes: ['card', 'heart'], show: 'disciplineCopy',
    ai: 'leash', climax: false, syn: ['guard', 'gaze'],
    intro: ['服装違反です。……指導を始めます', 'ふくそういはんです♡ ……まねっこで、押さえとくね'],
    texts: ['違反です', 'いはんです♡', '動かない', 'まねっこ♡', '記録しました', 'もう一回'],
    finish: '指導、終了。……反省文は、体で書きなさい',
    chant: ['違反です', 'いはんです♡', '反省して♡', '違反、追加です', '鎖から、離れない'],
    fx: [{ at: 'start', do: 'leash', who: 0, turns: 8, range: 2, drain: 0.05 }, W('gaze'), W('tempt', 7), ST('limp', 3)]
  }),
  P({
    id: 'dragonClaw', guest: 'dungeon', members: ['dragonMiko', 'clawFiend'], name: '竜と爪の狩り', attr: 'bust', shapes: ['star', 'heart'], show: 'dragonClaw',
    ai: 'stalk', climax: true, syn: ['hunt', 'power'],
    intro: ['見つけたぞ、ぬし。……宝は、どこに隠しておる？', 'くく……竜が見つけ、我が爪で捕らえる'],
    texts: ['がおっ♡', 'つかまえた', 'ぜんぶ、置いていけ', 'ぎりっ♡', '逃げられない', 'いただくぞ'],
    finish: '狩りは、しまいじゃ。……獲物は、わらわの宝物庫へ',
    chant: ['がおっ♡', 'つかまえた♡', '逃がさない♡', '獲物、追いつめた', '宝物、また落ちた'],
    fx: [{ at: 'hit', do: 'spill', n: 1, chance: 0.5 }, { do: 'pick', range: 5 }, W('bust'), ST('charmed', 2)],
    mark: '竜と爪の獲物癖',
    event: {
      title: '見晴らし台の獲物',
      see: '「高いところなら、だれも助けに来ぬぞ」',
      tease: ['見晴らし台のふちで、竜娘のはだしに踏みつけられる', '「宝物、ここにもあった♡」……竜娘が、こぼれた経験値を抱きしめる', '「さあ、最後の一滴まで、狩らせてもらおうか」……爪の大悪魔が、あごを持ち上げる'],
      peak: '「「獲物から、ぴゅっ♡」」',
      after: '「次の狩りでも、見つけてやるぞ♡」',
      fx: [{ do: 'spill', n: 4, piece: true }, { do: 'pick', range: 8 }, W('bust', 21)]
    }
  }),
  P({
    id: 'crestSeal', guest: 'dungeon', members: ['queenSucc', 'crestGal'], name: '淫紋の刻印式', attr: 'foot', shapes: ['heart', 'star'], show: 'crestSeal',
    ai: 'leash', climax: true, syn: ['power', 'gaze'],
    intro: ['ひざまずきなさい。……刻印式を始めるわ', 'はーい、女王さまの紋、きざんじゃうね♡ おそろいだよ'],
    texts: ['ひざまずいて', 'じわっ♡', '光ってきた♡', 'いいこね', 'おそろい♡', 'もっと、濃く'],
    finish: '刻印、完了。……もう、わたくしのものよ',
    chant: ['ひざまずいて♡', 'じわっ♡', 'おそろい♡', '紋、また光った♡', '動くと、鎖が鳴るわよ'],
    fx: [{ at: 'start', do: 'leash', who: 0, turns: 10, range: 3, drain: 0.05 }, { do: 'density', n: 20 }, W('foot'), W('tempt', 7), ST('limp', 3)],
    mark: '淫紋の刻印癖',
    event: {
      title: '刻印の宴',
      see: '「みんな、見て。……新しい紋が、光るところ」',
      tease: ['大広間のまんなかで、女王さまの足もとにひざまずかされる', '「ほら、ここ。ウチとおそろいの紋、光ってきた♡」……淫紋ギャルが、下腹をなぞる', '「さあ、紋が完成するまで……出しなさい」'],
      peak: '「「刻印……ぴゅっ♡」」',
      after: '「その紋が光るたびに、ここへ戻ってくるのよ」',
      fx: [{ do: 'density', n: 40 }, W('foot', 21), W('tempt', 14)]
    }
  }),
  // ================= サキュバス学園（2026-12-20。data/academyCombos.js・docs/academy/combos.md）=================
  ...ACADEMY_COMBOS.map(P),
  // ================= 花ひらく水の都（2026-12-30。data/lagoonCombos.js・docs/new-girls-3/combos.md）：この都では、床の光が重なる「重ね看板」になる（battle/combatLagoonDuo.js） =================
  ...LAGOON_COMBOS.map(P),
  // ================= 相手のいなかった子の組（2026-12-31。data/townCombos.js）：東洋の町 3・繁華街 1 =================
  ...TOWN_COMBOS.map(P),
  // ================= もと仲間の 4 人（2026-12-31。data/fourCombos.js・docs/four-girls.md）：屋敷 2・繁華街 1・東洋の町 3 =================
  ...FOUR_COMBOS.map(P)
];

export const COMBO_BY_ID2 = Object.fromEntries(GIRL_COMBOS.map((c) => [c.id, c]));
export const GIRL_PAIRS = GIRL_COMBOS.filter((c) => c.members.length === 2);
export const GIRL_TRIOS = GIRL_COMBOS.filter((c) => c.members.length >= 3);

/** その子が入っている組（2 人組・3 人組） */
export function combosWith(speciesId) {
  return GIRL_COMBOS.filter((c) => c.members.includes(speciesId));
}
