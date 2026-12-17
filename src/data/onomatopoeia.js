// File: src/data/onomatopoeia.js
// オノマトペ（2026-12-16。ui/onoma.js が桃色の文字で出す）：技の拍ごと・ぴゅっぴゅ・金的・もみほぐし
//   技は、演出の型（data/strikeFx.js の motion）から選ぶ。型が分からなければ、部位（attr）から

/** 技の型 → 拍ごとの言葉 */
export const ONOMA_BY_MOTION = {
  pop: ['ぽんっ♡', 'ぺちっ♡', 'とんっ♡'],
  press: ['ぎゅっ♡', 'むぎゅ♡', 'ぐぐっ♡'],
  smother: ['むぎゅう♡', 'もふっ♡', 'むにゅう♡'],
  grind: ['ぐりぐり♡', 'ぐりっ♡', 'ぐにぐに♡'],
  sway: ['ゆさっ♡', 'ぷるんっ♡', 'たぷん♡'],
  hypno: ['とろ〜ん♡', 'ゆら〜り♡'],
  kiss: ['ちゅっ♡', 'ちゅう♡', 'ちゅぱっ♡'],
  whisper: ['ふぅ〜♡', 'ささ……♡', 'はぁ……♡'],
  caress: ['すりすり♡', 'しゅっしゅっ♡', 'なでなで♡'],
  slam: ['どすんっ♡', 'ずしっ♡'],
  charge: ['むわっ♡', 'むわぁ♡'],
  sandwich: ['むぎゅっ♡', 'ぎゅむっ♡', 'はさみっ♡'],
  suck: ['ちゅううっ♡', 'じゅるっ♡', 'ちゅぽっ♡'],
  squish: ['むにゅっ♡', 'むにぃ♡', 'ぷにゅ♡'],
  sit: ['ずっしり♡', 'どすっ♡', 'むにっ♡'],
  tread: ['ふみっ♡', 'ぐにっ♡', 'ふみふみ♡'],
  milk: ['しぼしぼ♡', 'ぎゅっぎゅっ♡', 'きゅうっ♡'],
  bounce: ['ぽよんっ♡', 'ぼよんっ♡', 'ぷるるんっ♡'],
  lick: ['れろぉ♡', 'ぺろっ♡', 'ちろちろ♡'],
  yusa: ['ゆさっ♡', 'たゆんっ♡', 'ぶるんっ♡', 'ゆっさゆっさ♡']   // 2026-12-17：左右にゆさゆさ
};

/** 部位 → 型が分からないときの言葉 */
export const ONOMA_BY_ATTR = {
  bust: ['むにゅっ♡', 'ぷるんっ♡'],
  hip: ['むちっ♡', 'ずしっ♡'],
  foot: ['すりっ♡', 'ぐにっ♡'],
  hand: ['しゅっ♡', 'きゅっ♡'],
  mouth: ['ちゅっ♡', 'れろっ♡'],
  all: ['むにゅっ♡', 'ちゅっ♡']
};

/** ぴゅっぴゅ（濃さが使われた）：量で強さを変える。0 小・1 中・2 大 */
export const ONOMA_SPURT = [
  ['ぴゅっ♡', 'ぴゅるっ♡'],
  ['どぴゅっ♡', 'びゅるっ♡', 'ぴゅるるっ♡'],
  ['どぴゅるるるっ♡', 'びゅるるるっ♡', 'どっぴゅん♡']
];

const pick = (a) => a[Math.floor(Math.random() * a.length)];
/** 技の拍の言葉 */
export function onomaForStrike(motion, attr = null) {
  return pick(ONOMA_BY_MOTION[motion] ?? ONOMA_BY_ATTR[attr] ?? ONOMA_BY_ATTR.all);
}
/** ぴゅっぴゅの言葉（use：使われた濃さ） */
export function onomaForSpurt(use) {
  const lv = use >= 120 ? 2 : use >= 35 ? 1 : 0;
  return { text: pick(ONOMA_SPURT[lv]), lv };
}
