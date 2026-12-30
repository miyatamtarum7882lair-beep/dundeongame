// File: src/data/lagoonCast.js
// 「花ひらく水の都」に出る子（2026-12-30。docs/new-girls-3/water-city.md）。この都の 15 人ができるまでは、いまの子の蜜室を借りる
//   岸の子（SHORE）：水路のそばで待ち、蜜室を水の上に開いて、近道の花を咲かせる（dungeon/shoreGirls.js・battle/combatShoreBloom.js）。1 つの階に 3 人、ちがう子
//     選ぶときの決まり：床が沈む蜜室（mire）と、小さく開いて広がる蜜室（swell）の子は入れない。渡るのに時間がかかりすぎる・向こう岸に届かない
//   橋の子（BRIDGE）：橋と広場を、ふつうに歩く子
//   花（FLOWERS）：その子の花の名前と、花びらの色・花びらの枚数（ui/lagoon/flower.js）。表に無い子は、睡蓮
import { girlDomainOf } from './girlDomains.js';

export const LAGOON_SHORE = ['peonyFox', 'yuFox', 'loveBunny', 'scentBunny', 'whiteSucc', 'sweetOnee', 'peachHorn', 'pamperOnee'];
export const LAGOON_BRIDGE = ['nekoMaid', 'sexyBunny', 'goldBikini', 'pirate', 'thighBunny', 'kissBunny', 'veilDancer', 'bustOnee', 'backBunny', 'skirtMaid', 'pandaMaid', 'sealNymph', 'clingBunny', 'violetHorn'];

/** 花：name 名前・petal 花びらの色（先）・deep 花びらの付け根・heart 花のまん中・n 花びらの枚数 */
const LILY = { name: '睡蓮', petal: '#ffd6ec', deep: '#e58ac6', heart: '#ffe08a', n: 12 };
export const FLOWERS = {
  peonyFox: { name: '牡丹', petal: '#ffb3cf', deep: '#d9447f', heart: '#ffd76a', n: 14 },
  yuFox: { name: '月下美人', petal: '#f4f1ff', deep: '#a9b8f2', heart: '#fff3b0', n: 16 },
  loveBunny: { name: '桃の花', petal: '#ffc4d8', deep: '#ff6f9f', heart: '#fff0a8', n: 10 },
  scentBunny: { name: '百合', petal: '#fff1f6', deep: '#f2a0c0', heart: '#f7c04e', n: 6 },
  whiteSucc: { name: '白椿', petal: '#fffafc', deep: '#e6c3d6', heart: '#ffd45e', n: 9 },
  sweetOnee: { name: '薔薇', petal: '#ff9dbb', deep: '#c42f62', heart: '#ffc7d6', n: 13 },
  peachHorn: { name: '芙蓉', petal: '#ffbfcf', deep: '#ee6f8f', heart: '#fff2b8', n: 5 },
  pamperOnee: { name: '藤', petal: '#e6ccff', deep: '#9a6be0', heart: '#fff1c0', n: 11 }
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
