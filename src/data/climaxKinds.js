// File: src/data/climaxKinds.js
// 絶頂のしかた（docs/rework-plan.md 6 章）。名前・色・演出の形・台詞。数値は balance.js の climaxKinds・deepClimax。
//   どの種類になるかは battle/climaxKind.js の classifyClimax。演出は battle/climaxKind.js の showClimaxKind
//   lines：絶頂させた子の台詞（主人公は話さない。気持ちは女の子が代弁する）。子ごとの台詞は
//          ENEMY_DIALOGUE[子].lines['climax_<種類>'] に書けば、そちらを使う
//   shapes：散る形 / ring：輪の数 / wash：画面を染める濃さ

export const CLIMAX_KINDS = {
  bind: {
    label: '拘束で果てる', color: '#ff4fa3', shapes: ['heart', 'heartLine'], ring: 1, wash: 0,
    lines: ['つかまえたまま、ぜんぶ出しちゃったね♡', '逃げられないまま、いっちゃった♡']
  },
  skill: {
    label: '技で果てる', color: '#ff6fb5', shapes: ['heart', 'star'], ring: 1, wash: 0,
    lines: ['わたしの技だけで、いっちゃうんだ♡', '触れてもいないのに……ね♡']
  },
  combo: {
    label: '連携で果てる', color: '#ff5fd2', shapes: ['heart', 'heartLine', 'star'], ring: 2, wash: 0.1,
    lines: ['ふたりがかりは、ずるかった？♡', 'ふたりで、ぜんぶもらっちゃうね♡']
  },
  ultimate: {
    label: '最上位技で果てる', color: '#ffd36b', shapes: ['star', 'heart'], ring: 3, wash: 0.2,
    lines: ['これが、わたしのいちばん……♡', 'もう、わたしにしか、いかされないね♡']
  },
  gaze: {
    label: '見とれて果てる', color: '#ff9fd0', shapes: ['heart', 'bubble'], ring: 1, wash: 0.1,
    lines: ['見てるだけで、いっちゃったの？♡', '目が、離せなかったんだね♡']
  },
  burst: {
    label: '暴発', color: '#ffb36b', shapes: ['star', 'dot', 'heart'], ring: 1, wash: 0.1,
    lines: ['逃げたって、もう遅いよ♡', '我慢、できなかったね♡']
  },
  declared: {
    label: '宣言どおり', color: '#ff2d86', shapes: ['heart', 'heartLine'], ring: 2, wash: 0.15,
    lines: ['ほら、言ったとおりでしょ？♡', '宣言どおり、いっちゃったね♡']
  },
  edgeBreak: {
    label: '寸止めの決壊', color: '#ffd36b', shapes: ['heart', 'star', 'heartLine'], ring: 3, wash: 0.25,
    lines: ['ずーっと我慢してたもんね……ぜんぶ、溢れちゃえ♡', 'あんなに止められて……もう、止まらないね♡']
  },
  showTouch: {
    label: '見せつけに触れて', color: '#ff7bb5', shapes: ['heart', 'bubble'], ring: 2, wash: 0.15,
    lines: ['触っちゃったら、もう我慢できないよね♡', '自分から触れて、いっちゃった♡']
  },
  selfAccept: {
    label: '自分から', color: '#ff2d86', shapes: ['heart', 'heart', 'heartLine'], ring: 2, wash: 0.3,
    lines: ['自分から来たんだもんね……♡ いい子♡', 'ほしかったんでしょ？ ぜんぶ、あげて♡']
  },
  crowd: {
    label: '何人かに同時に', color: '#c86bff', shapes: ['heart', 'heartLine', 'dot'], ring: 3, wash: 0.2,
    lines: ['みんなで、いっしょに……♡', 'こんなに囲まれたら、無理だよね♡']
  },
  afterglow: {
    label: '追い絶頂', color: '#ff5fa8', shapes: ['heart', 'heartLine', 'star'], ring: 3, wash: 0.3,
    lines: ['まだ余韻のなかなのに、また……♡', 'とろとろのまま、もう一回♡']
  },
  counted: {
    label: '数えられて果てる', color: '#9a7bff', shapes: ['heart', 'star', 'heartLine'], ring: 3, wash: 0.25,
    lines: ['ちゃんと、ゼロで出しちゃったね♡', '数えられたとおりに、いっちゃった♡', 'ゼロって言われたら、我慢できないんだ？♡']
  },
  trapped: {
    label: '罠にかかって果てる', color: '#ff6f91', shapes: ['heart', 'dot', 'heartLine'], ring: 2, wash: 0.2,
    lines: ['罠にかかって、そのまま……♡ ばかだね♡', 'ふふ、ここに罠があるって知ってたよ？♡', 'かかったら、もう逃げられないね♡ また仕掛けとこ♡']
  }
};

// 深い絶頂（どの種類にも重なる）：経験値がいちばん濃いときに果てる
export const DEEP_CLIMAX = {
  label: '深い絶頂', color: '#b85cff', glow: '#ffd6ec', shapes: ['heart', 'heartLine', 'star', 'dot'],
  lines: ['こんなに濃いのを、いっぺんに……♡', 'いちばん深いところまで、いっちゃったね♡', 'とろっとろ……ぜんぶ、わたしの中に♡']
};

export const CLIMAX_KIND_IDS = Object.keys(CLIMAX_KINDS);
