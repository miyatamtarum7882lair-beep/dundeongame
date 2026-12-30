// File: src/data/lagoonCast.js
// 「花ひらく水の都」に出る子（2026-12-30。docs/new-girls-3/water-city.md）。この都の 15 人は、はじめから蜜室を開ける（data/lagoonGirls.js）
//   岸の子（SHORE）：水路のそばで待ち、蜜室を水の上に開いて、近道の花を咲かせる（dungeon/shoreGirls.js・battle/combatShoreBloom.js）。1 つの階に 3 人、ちがう子
//     選ぶときの決まり：床が沈む蜜室（mire）と、小さく開いて広がる蜜室（swell）の子は入れない。渡るのに時間がかかりすぎる・向こう岸に届かない
//   橋の子（BRIDGE）：橋と広場を、ふつうに歩く子
//   花（FLOWERS）：その子の花の名前と、花びらの色・花びらの枚数（ui/lagoon/flower.js）。表に無い子は、睡蓮
import { girlDomainOf } from './girlDomains.js';

export const LAGOON_SHORE = ['beddingOnee', 'jewelSeer', 'rougeVampire', 'windupLady', 'nailArtist', 'roseWitch', 'parasolSuccubus'];
export const LAGOON_BRIDGE = ['sweetsBunny', 'shoeCat', 'powderImp', 'tapeCat', 'ferryCaptain', 'wrapBunny', 'railingGal', 'flowerWolf'];

/** 花：name 名前・petal 花びらの色（先）・deep 花びらの付け根・heart 花のまん中・n 花びらの枚数 */
const LILY = { name: '睡蓮', petal: '#ffd6ec', deep: '#e58ac6', heart: '#ffe08a', n: 12 };
export const FLOWERS = {
  beddingOnee: LILY,
  jewelSeer: { name: '桔梗', petal: '#bdb0ff', deep: '#5f4fd0', heart: '#fff0b0', n: 5 },
  rougeVampire: { name: '彼岸花', petal: '#ff7486', deep: '#a8143a', heart: '#ffd9b8', n: 16 },
  windupLady: { name: '矢車菊', petal: '#a9c0ff', deep: '#4666dc', heart: '#ffdcf0', n: 14 },
  nailArtist: { name: '鳳仙花', petal: '#ffb9b0', deep: '#e4506e', heart: '#fff0c8', n: 6 },
  roseWitch: { name: '薔薇', petal: '#ff9dbb', deep: '#c42f62', heart: '#ffc7d6', n: 13 },
  parasolSuccubus: { name: '月下美人', petal: '#f4f1ff', deep: '#a9b8f2', heart: '#fff3b0', n: 16 }
};
export const flowerOf = (id) => FLOWERS[id] ?? LILY;

/** 岸の子に選べるか：床が沈まない・小さく開かない蜜室を持つ子だけ */
export const canShore = (id) => { const d = girlDomainOf(id); return Boolean(d) && !d.traits.includes('mire') && !d.traits.includes('swell'); };

/** 岸の子のひとこと（battle/combatShoreBloom.js）。名前の無い、どの子でも言えるもの。1 つの場面で 1 回だけ */
export const SHORE_WORDS = {
  beckon: ['向こうに、行きたいんでしょ？ ……こっちなら、すぐだよ♡', 'お花、咲かせてあげよっか。……まっすぐ、渡れるよ', 'そこ、遠回りだよ？ ……ね、こっち♡'],
  ride: ['うん、こっちが近いもんね。……そういうことに、しといてあげる♡', '乗っちゃった。……ふふ、急いでるだけ、だよね？', 'まっすぐ来てくれた。……えらいのかな、弱いのかな♡'],
  bridge: ['遠回りするんだ。えらいね。……でも、いま、こっち見てたでしょ', '橋、行くんだ。……ちょっとだけ、迷ったよね？'],
  bud: ['あ、ひどい。……咲いたら、乗っちゃうから？', 'つぼみのうちに、だめにしちゃうんだ。……こわかった？'],
  back: ['半分も来たのに？ ……ふふ。つづきは、次の水路でね', '戻るの？ ……乗ったことは、覚えててね♡'],
  over: ['渡れたね。……わたしのお花、踏んで行ったんだよ♡', '行っちゃった。……急いでたのに、ゆっくりだったね？'],
  left: ['お花、置いていくね。……渡るたびに、思い出して♡']
};

/** 岸の子ごとのひとこと（場面ごとに 1 つ。その子の話し方で）。表に無い子は、上の SHORE_WORDS */
export const SHORE_BY = {
  beddingOnee: { beckon: 'ん……そっち、遠回りよ？ ……こっちで、ひと休みしていかない？', ride: 'いらっしゃい。……ゆっくりでいいのよ。急いでないでしょう？', bridge: 'あら、橋なの。……ふふ、あくびしてるあいだに、また会えるわ', bud: 'ん……起こすの、早いわよ。……まだ、つぼみなのに', back: '戻っちゃうの？ ……寝床は、あたためておくわね', over: '渡れたわね。……ふわぁ。足、少し重くなってない？', left: 'お花、置いていくわね。……眠くなったら、思い出して♡' },
  jewelSeer: { beckon: 'そちらは遠回りと、星も申しております。……こちらへ、どうぞ', ride: 'ええ、お乗りになると、出ておりました', bridge: '橋をお選びに。……いま、こちらをご覧になりましたね？', bud: 'つぼみのうちに摘まれるとは。……こわい未来でも、見えまして？', back: '引き返す。……それも、読めておりましたわ', over: '渡りきられましたね。……次の水路でも、お待ちしております', left: 'この花は、残しておきます。……踏むたびに、わたくしを♡' },
  rougeVampire: { beckon: '遠回りなんて、およしなさいな。……わたくしの花が、近くてよ', ride: '素直ね。……急いでいるだけ、ということにしてあげる', bridge: 'まあ、橋へ。……流れる水の上まで、追いかけはしなくてよ', bud: 'ひどいことをなさるのね。……咲くところを、見せたかったのに', back: '半分で、お帰り？ ……つづきは、次の水路でいただくわ', over: '渡りきったのね。……跡は、つけそこねたわ', left: '花は、置いていくわ。……赤い色を見たら、わたくしを思い出して♡' },
  windupLady: { beckon: 'まあ、そんなに遠回りを？ ……こちらへ、いらっしゃいな', ride: 'よくできました。……まっすぐ歩くお姿も、すてきですわ', bridge: '橋ですの。……お靴が汚れましてよ？', bud: 'つぼみを叩くなんて。……お行儀が悪くてよ', back: 'お戻りになるの？ ……お着がえの用意、してありましたのに', over: '渡ってしまわれましたわ。……おめかしも、まだですのに', left: 'この花は、差し上げますわ。……次は、もっとおめかしして♡' },
  nailArtist: { beckon: 'そっち、遠いですよ？ ……こっちなら、手を引いてあげます♡', ride: 'はい、お手をどうぞ。……近いほうが、いいですもんね', bridge: '橋、行っちゃうんですね。……爪、冷えちゃいますよ？', bud: 'あ……。咲いたら、きれいな色だったのに', back: '戻っちゃうんですか？ ……まだ、片手しか見てないのに', over: '渡れましたね。……次は、ゆっくり塗らせてくださいね', left: 'お花、置いていきますね。……わたしの色、忘れないで♡' },
  roseWitch: { beckon: '遠回りね。……わたしの薔薇なら、まっすぐよ', ride: 'いらっしゃい。……いい香りのするほうを、選んだのね', bridge: 'あら、橋へ？ ……振り返った顔、見えていてよ', bud: 'つぼみで摘むなんて。……惜しいことをしたわね、お互いに', back: '半分で、引き返すの？ ……香りは、もうついてしまったのに', over: '渡りきったのね。……裾に、花びらがついているわ', left: 'この花は、残してあげる。……踏むたびに、思い出してね♡' },
  parasolSuccubus: { beckon: '遠回りは、お疲れでしょう。……こちらへ、どうぞ', ride: 'ようこそ。……お急ぎでしたものね。ええ、そういうことに', bridge: '橋をお渡りに。……またのお越しを、お待ちしておりますわ', bud: 'まあ、手きびしい。……咲いたところも、ご覧いただきたかったのに', back: 'お戻りですの？ ……続きは、次の水路で承ります', over: 'お渡りになりましたね。……お見送り、いたしますわ', left: '花は、そのままに。……月の夜に、思い出してくださいませ♡' }
};
