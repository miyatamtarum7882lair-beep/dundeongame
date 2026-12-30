// File: src/ui/isle/tint.js
// 星空の浮島の色（2026-12-28）：拠点の浸食（map.camp.invasion 0〜4）が進むほど、空・雲海・月・星の火が桃色に寄る
//   景色の明るさ（掛け算の amb）は data/atmosphere.js の ATMOS.isle。ここは、空・雲・崖・火の色
import { ISLE_PINK } from '../../data/atmosphere.js';

export const hexRgb = (h) => { const n = parseInt(h.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const css = (c, a = 1) => (a >= 1 ? `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(',')})` : `rgba(${c.map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(',')},${a})`);

/** 名前 → [いつもの色, 浸食の終わりの色] */
const LOOK = {
  skyTop: ['#04061f', '#220728'], skyMid: ['#141450', '#661c62'], skyLow: ['#5d50ae', '#e274b0'],
  cloudLit: ['#dcdcff', '#ffd4e8'], cloudBody: ['#7f7ecb', '#e288b8'], cloudShade: ['#474697', '#a04584'], cloudDeep: ['#25255f', '#64245c'],
  moon: ['#fffbe8', '#ffd0e4'], moonSea: ['#dcd6ea', '#ff9cc4'], halo: ['#aab4ff', '#ff8cc4'],
  rock: ['#a79ab0', '#c08aac'], rockDark: ['#565084', '#7c4678'],
  fire: ['#ffd98a', '#ff7fbe'], fireCore: ['#fffbe6', '#fff0f8'], lamp: ['#ffe9b8', '#ffc0de']
};
const sets = [];
// ボス戦の前のセーフティルーム（2026-12-30。data/havens.js の 1 行）：ステージごとの空の色。拠点は null。描く前に、毎コマ入れる（ui/view/isleView.js・ui/lampSources.js）
const moods = new Map();
let mood = null;
export function setIsleMood(m) { mood = m ?? null; }
/** ボス戦の前の部屋か（小さな島なので、星の火と門の明かりを、すこし弱める。2026-12-31：床が白く飛んでいた） */
export const inHaven = () => Boolean(mood);
/** 浸食の段ごとの色。{ 名前: [r, g, b] }・k：桃色の度合い 0〜1・inv：色の組の名前（空の絵の使い回しに使う） */
export function isleLook(inv = 0) {
  if (mood) {
    let m = moods.get(mood);
    if (!m) {
      m = { ...plainLook(0), k: mood.k ?? 0, inv: `m${moods.size}` };
      for (const [n, c] of Object.entries(mood.sky ?? {})) m[n] = hexRgb(c);
      moods.set(mood, m);
    }
    return m;
  }
  return plainLook(inv);
}
/** 題名の画面のうしろの空（isle/titleSky.js）：浸食の無い色。明かりの場の掛け算が無いので、絵は拠点の空と分けて作る（inv は、絵の使い回しの名前） */
export const titleLook = () => (sets.title ??= { ...plainLook(0), inv: 'title' });
function plainLook(inv) {
  const i = Math.max(0, Math.min(ISLE_PINK.length - 1, inv | 0));
  if (sets[i]) return sets[i];
  const k = ISLE_PINK[i];
  const o = { k, inv: i };
  for (const [n, [a, b]] of Object.entries(LOOK)) o[n] = lerp3(hexRgb(a), hexRgb(b), k);
  return (sets[i] = o);
}
/** 暗くする掛け算（明かりの場）のぶん、先に明るくしておく（空・雲は、まわりの明るさの影響を受けない） */
export function lifted(A, c) {
  return c.map((v, i) => Math.min(255, (v * 255) / Math.max(40, A.amb[i])));
}
