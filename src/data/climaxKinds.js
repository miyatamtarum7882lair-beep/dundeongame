// File: src/data/climaxKinds.js
// 絶頂のしかた（docs/rework-plan.md 6 章）。名前・色・演出の形・台詞。数値は balance.js の climaxKinds・deepClimax。
//   どの種類になるかは battle/climaxKind.js の classifyClimax。演出は battle/climaxKind.js の showClimaxKind
//   lines：絶頂させた子の台詞（主人公は話さない。気持ちは女の子が代弁する）。子ごとの台詞は
//          ENEMY_DIALOGUE[子].lines['climax_<種類>'] に書けば、そちらを使う
//   shapes：散る形 / ring：輪の数 / wash：画面を染める濃さ

export const CLIMAX_KINDS = {
  bind: {
    label: '拘束で果てる', color: '#ff4fa3', shapes: ['heart', 'heartLine'], ring: 1, wash: 0,
    lines: ['つかまえたまま、ぜんぶ出しちゃったね♡', '逃げられないまま、いっちゃった♡', 'ぎゅってされたまま……腕の中で、ぴゅっぴゅ♡', 'もがいてたの、最初だけだったね♡', '離してあげなかったの、わたしだけのせい？♡']
  },
  skill: {
    label: '技で果てる', color: '#ff6fb5', shapes: ['heart', 'star'], ring: 1, wash: 0,
    lines: ['わたしの技だけで、いっちゃうんだ♡', 'つかまってもいないのに……ね♡', '一発もらっただけで、もうおしまい？♡', '効いちゃった？ ……顔に、ぜんぶ出てる♡', 'よけられたのに、よけなかったね♡']
  },
  combo: {
    label: '連携で果てる', color: '#ff5fd2', shapes: ['heart', 'heartLine', 'star'], ring: 2, wash: 0.1,
    lines: ['ふたりがかりは、ずるかった？♡', 'ふたりで、ぜんぶもらっちゃうね♡', '息、ぴったりだったでしょ？♡', 'どっちにやられたか、わかんないね♡', 'ひとりじゃ勝てても、ふたりは無理だった？♡']
  },
  ultimate: {
    label: '最上位技で果てる', color: '#ffd36b', shapes: ['star', 'heart'], ring: 3, wash: 0.2,
    lines: ['これが、わたしのいちばん……♡', 'もう、わたしにしか、いかされないね♡', 'とっておき、ちゃんと味わえた？♡', 'いちばん強いので、いちばん情けなく♡', '覚えちゃったね。……この技の味♡']
  },
  gaze: {
    label: '見とれて果てる', color: '#ff9fd0', shapes: ['heart', 'bubble'], ring: 1, wash: 0.1,
    lines: ['見てるだけで、いっちゃったの？♡', '目が、離せなかったんだね♡', '見とれてるうちに、おしまい♡', 'ぽーっとした顔のまま、出しちゃった♡', '目をそらせば、まだ我慢できたのにね♡']
  },
  burst: {
    label: '暴発', color: '#ffb36b', shapes: ['star', 'dot', 'heart'], ring: 1, wash: 0.1,
    lines: ['逃げたって、もう遅いよ♡', '我慢、できなかったね♡', 'え、もう？ ……ぷっ♡', 'いまので？ ほんとに？♡', 'あっけなさすぎ♡ まだ残ってるでしょ？']
  },
  declared: {
    label: '宣言どおり', color: '#ff2d86', shapes: ['heart', 'heartLine'], ring: 2, wash: 0.15,
    lines: ['ほら、言ったとおりでしょ？♡', '宣言どおり、いっちゃったね♡', '予告されてたのに、よけないんだ♡', '予告どおりに、ちゃんと出しちゃうんだ♡', '知ってて来たんだよね？♡']
  },
  edgeBreak: {
    label: '寸止めの決壊', color: '#ffd36b', shapes: ['heart', 'star', 'heartLine'], ring: 3, wash: 0.25,
    lines: ['ずーっと我慢してたもんね……ぜんぶ、溢れちゃえ♡', 'あんなに止められて……もう、止まらないね♡', '止めて、止めて……はい、決壊♡', 'ためこんだぶん、どろっどろ♡', 'おあずけのごほうび、ぜーんぶ♡']
  },
  showTouch: {
    label: '見せつけに触れて', color: '#ff7bb5', shapes: ['heart', 'bubble'], ring: 2, wash: 0.15,
    lines: ['触っちゃったら、もう我慢できないよね♡', '自分から触れて、いっちゃった♡', '見るだけって、約束だったのに♡', '手、のばしちゃったね……♡', '触れた指から、ぜんぶ抜けちゃった♡']
  },
  selfAccept: {
    label: '自分から', color: '#ff2d86', shapes: ['heart', 'heart', 'heartLine'], ring: 2, wash: 0.3,
    lines: ['自分から来たんだもんね……いい子♡', 'ほしかったんでしょ？ ぜんぶ、あげて♡', '負けたくなかったのに、来ちゃったね♡', '選んだのは、あなただよ？♡', 'こうなりたかったんでしょ？ ……知ってた♡']
  },
  crowd: {
    label: '何人かに同時に', color: '#c86bff', shapes: ['heart', 'heartLine', 'dot'], ring: 3, wash: 0.2,
    lines: ['みんなで、いっしょに……♡', 'こんなに囲まれたら、無理だよね♡', 'だれのせいで出ちゃったか、わかる？♡', 'みんなで見てたよ、いまの顔♡', 'ひとりじめは、なしね♡ みんなで分けよ']
  },
  afterglow: {
    label: '追い絶頂', color: '#ff5fa8', shapes: ['heart', 'heartLine', 'star'], ring: 3, wash: 0.3,
    lines: ['まだ余韻のなかなのに、また……♡', 'とろとろのまま、もう一回♡', 'さっき出したばっかりなのに♡', '休ませてあげるなんて、言ってないよ？♡', '二回目のほうが、早かったね♡']
  },
  counted: {
    label: '数えられて果てる', color: '#9a7bff', shapes: ['heart', 'star', 'heartLine'], ring: 3, wash: 0.25,
    lines: ['ちゃんと、ゼロで出しちゃったね♡', '数えられたとおりに、いっちゃった♡', 'ゼロって言われたら、我慢できないんだ？♡', '数を聞いただけで、体が覚えてる♡', 'いち、で止めたのに……ゼロまで待てたね♡']
  },
  trapped: {
    label: '罠にかかって果てる', color: '#ff6f91', shapes: ['heart', 'dot', 'heartLine'], ring: 2, wash: 0.2,
    lines: ['罠にかかって、そのまま……ばかだね♡', 'ふふ、ここに罠があるって知ってたよ？♡', 'かかったら、もう逃げられないね♡ また仕掛けとこ', '足もと、見てなかったの？♡', 'わざと踏んだんじゃないの？♡']
  },
  // ステージ 2 の子の果て方（2026-11-21）：その子の技のすぐあとに果てた（目印は save.currentRun.girlClimaxTag）
  beamed: {
    label: '撃ち抜かれて果てる', color: '#ff3355', shapes: ['heart', 'star', 'heartLine'], ring: 3, wash: 0.25,
    lines: ['撃ち抜かれて、そのまま……♡', 'ゼロ距離は、痛いって言ったのに♡', '命中♡', 'まっすぐ来たから、まっすぐ撃っちゃった♡', '一発で、ど真ん中♡']
  },
  countered: {
    label: '返されて果てる', color: '#7755ff', shapes: ['heart', 'heartLine', 'dot'], ring: 3, wash: 0.25,
    lines: ['手を出したのは、あなたよ♡', '返されて、そのまま出しちゃった♡', '……はい、残念♡', '自分の力で、果てちゃったね♡', '殴ったぶんだけ、返ってきたの♡']
  },
  cornered: {
    label: '追いつめられて果てる', color: '#ff9933', shapes: ['heart', 'dot', 'heartLine'], ring: 2, wash: 0.2,
    lines: ['もう逃げ場、なかったね♡', '行き止まりで、果てちゃった♡', '袋のねずみ～♡', '壁、つめたかった？♡', 'そっちに逃げたら、こうなるって思わなかった？♡']
  },
  cloned: {
    label: '分身に果てる', color: '#ffd36b', shapes: ['heart', 'star', 'lips'], ring: 3, wash: 0.25,
    lines: ['分身に負けるなんて、なさけないですわね♡', '本物は、わたくしですのに♡', 'あなたの力で、本物がまた強くなりますのよ♡', '見分けもつかないまま、果てましたわね♡', '偽物でも、満足できましたの？♡']
  },
  // エロ味方の「こっそり出しちゃお」（2026-12-11。combatLewdAllyTech.js）：味方の手で、こっそり（……でも、ばれる）
  allyHand: {
    label: '味方の手で、こっそり果てる', color: '#ff7ac8', shapes: ['heart', 'bubble', 'heartLine'], ring: 1, wash: 0.1,
    lines: ['しー……♡ ぜんぶ、出ちゃったね', 'こっそり、のはずだったのにね♡', '仲間の手で、出しちゃったね……♡', '声、がまんできてなかったね♡', 'こっそりでも、ぜーんぶ見えてた♡']
  }
};

/**
 * 重ねて名乗る 2 つめ（2026-12-22）。いちばん上の種類は、今までどおり上から順（battle/climaxKind.js の climaxKindMatches）。
 *   2 つめは、その冒険でまだ少ないほうを選ぶ。同じ数なら、この順（めずらしいほうが先。寸止めの決壊は、拘束の絶頂ではほとんどいつも当てはまるので、うしろのほう）。
 *   「拘束で」は、言わない
 */
export const CLIMAX_SUB_ORDER = [
  'counted', 'declared', 'trapped', 'beamed', 'countered', 'cornered', 'cloned', 'ultimate', 'combo', 'showTouch',
  'selfAccept', 'crowd', 'afterglow', 'edgeBreak', 'gaze', 'burst', 'skill', 'allyHand'
];

/** 名乗り：ひとつなら今までどおり「技で果てる」、ふたつ重なったら〈追い絶頂・技で〉のように短く */
export function climaxLabel(kind, sub = null) {
  const label = CLIMAX_KINDS[kind]?.label ?? kind;
  if (!sub) return label;
  const short = (k) => (CLIMAX_KINDS[k]?.label ?? k).replace(/果てる$/, '');
  return `${short(kind)}・${short(sub)}`;
}

// 深い絶頂（どの種類にも重なる）：経験値がいちばん濃いときに果てる
export const DEEP_CLIMAX = {
  label: '深い絶頂', color: '#b85cff', glow: '#ffd6ec', shapes: ['heart', 'heartLine', 'star', 'dot'],
  lines: ['こんなに濃いのを、いっぺんに……♡', 'いちばん深いところまで、いっちゃったね♡', 'とろっとろ……ぜんぶ、わたしの中に♡', 'ためてたの、ぜんぶ出ちゃった♡', '濃すぎて……のどに、からまる♡']
};

