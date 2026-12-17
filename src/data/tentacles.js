// File: src/data/tentacles.js
// 触手（2026-12-17）：ゲージ・濃さの管・レベルの宝石・勇者のウェブに吸いつく、魔物の触手。
//   触手は、女の子の体やチャームポイントの絵からは伸ばさない。その子の色の小さな魔法陣（穴）から出てくる。
//   型（10 種）：胴の色・つや・太さと、先端の形（TIP_SHAPES の 6 種）。吸盤は無い。
//   2026-12-17：どれも、やわらかい肉の質感（硬い殻・ラバー・金属の輪は無し）。先端の口は、厚く盛り上がった肉の輪の吸着口（唇ではない）。垂れるとろみは無し。
//   1 本ごとの個体差（太さ・くねり・先端の大きさ）は、出てくるたびに、描く側（ui/statSqueezeFx.js）でつける。
//   画像の依頼文：docs/fx/tentacle-prompts.md（tentacle_<型>_body.png・tentacle_<型>_tip.png・_tip_suck.png）。画像が無ければ、コードの絵

/** 先端の形：heart ハートにくびれる・spade スペード形のひれ・bulb 丸いふくらみ・lips 大きな吸着口・bloom 花びらのように開く口・funnel すぼまった筒の口・bud 肉のつぼみ（ぷっくり厚い肉の花びら 3 枚が、ぱっくり開いて、閉じて包む。2026-12-17） */
export const TIP_SHAPES = ['heart', 'spade', 'bulb', 'lips', 'bloom', 'funnel', 'bud'];

/**
 * 触手の型。body：胴の色・edge：ふち・tip：先端の飾りの色・lip：吸着口（口のまわりの肉の輪）の色・base：太さ（px）・tipShape：先端の形・gloss：つや（0〜1）・fur：毛並み・clear：透ける
 */
export const TENTACLES = {
  heart: { name: 'ハートの触手', body: '#6a2a52', edge: '#3a1430', tip: '#ff6fae', lip: '#ff5fa2', base: 22, tipShape: 'heart', gloss: 0.5 },
  devil: { name: '紅のしなやかな触手', body: '#7a2040', edge: '#3e0c20', tip: '#ff7aa0', lip: '#e0406e', base: 18, tipShape: 'spade', gloss: 0.4 },
  cat: { name: 'ベルベットの触手', body: '#ffe08a', edge: '#d8b060', tip: '#fff4c8', lip: '#ff8fbf', base: 23, tipShape: 'bulb', gloss: 0.3 },
  wolf: { name: '銀の毛並みの触手', body: '#d8dcef', edge: '#9aa0c0', tip: '#ffffff', lip: '#ff9fc8', base: 30, tipShape: 'funnel', gloss: 0.3, fur: true },
  maw: { name: '肉のつぼみの触手', body: '#4e2846', edge: '#2a1428', tip: '#ff6fb8', lip: '#ff6fb8', base: 30, tipShape: 'bud', gloss: 0.5 },
  goo: { name: 'ぷるぷるの黒すみれの触手', body: '#34263e', edge: '#1c1226', tip: '#ff8fd0', lip: '#ff8fd0', base: 26, tipShape: 'lips', gloss: 0.45, clear: 0.15 },
  jelly: { name: '透きとおるゼリーの触手', body: '#ffb3dc', edge: '#ff7ac0', tip: '#ffffff', lip: '#ff4fa3', base: 24, tipShape: 'bloom', gloss: 0.6, clear: 0.45 },
  ivy: { name: '薔薇のやわらかな蔓の触手', body: '#4a7a52', edge: '#2a4a32', tip: '#ff6f8f', lip: '#ff4f7a', base: 20, tipShape: 'bloom', gloss: 0.3 },
  fox: { name: '金の絹の触手', body: '#ffe9b8', edge: '#e0a860', tip: '#ffffff', lip: '#ff9fc8', base: 26, tipShape: 'bulb', gloss: 0.4, fur: true },
  crimson: { name: '深紅のやわ肌の触手', body: '#8a1c3a', edge: '#4a0a1c', tip: '#ffb0c8', lip: '#ff5070', base: 24, tipShape: 'heart', gloss: 0.45 }
};

/** 触手を使う子 → 型（召喚の 5 人は、もとのしっぽの型。2026-12-17：5 人ふやした） */
export const TENTACLE_OF = {
  tongueFiend: 'heart', hornNun: 'devil', roseBride: 'cat', moonWolf: 'wolf', tailMaw: 'maw',
  gooGirl: 'goo', glassSaint: 'jelly', witchSuccubus: 'ivy', yuFox: 'fox', queenSucc: 'crimson'
};

/** その子の触手の型（使わない子は null） */
export function tentacleOf(speciesId) {
  const t = TENTACLE_OF[speciesId];
  return t && TENTACLES[t] ? t : null;
}

/** 触手の型の見た目（知らない型は heart） */
export function tentacleLook(type) {
  return TENTACLES[type] ?? TENTACLES.heart;
}
