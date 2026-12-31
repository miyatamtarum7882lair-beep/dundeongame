// File: src/ui/isle/tint.js
// 星空の浮島の色（2026-12-28）：空・雲海・月・星の火の色
//   景色の明るさ（掛け算の amb）は data/atmosphere.js の ATMOS.isle。ここは、空・雲・崖・火の色

export const hexRgb = (h) => { const n = parseInt(h.slice(1, 7), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
export const lerp3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
export const css = (c, a = 1) => (a >= 1 ? `rgb(${c.map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(',')})` : `rgba(${c.map((v) => Math.max(0, Math.min(255, Math.round(v)))).join(',')},${a})`);

/** 名前 → 色 */
const LOOK = {
  skyTop: '#04061f', skyMid: '#141450', skyLow: '#5d50ae',
  cloudLit: '#dcdcff', cloudBody: '#7f7ecb', cloudShade: '#474697', cloudDeep: '#25255f',
  moon: '#fffbe8', moonSea: '#dcd6ea', halo: '#aab4ff',
  rock: '#a79ab0', rockDark: '#565084',
  fire: '#ffd98a', fireCore: '#fffbe6', lamp: '#ffe9b8'
};
const PLAIN = { k: 0, id: 'isle', ...Object.fromEntries(Object.entries(LOOK).map(([n, c]) => [n, hexRgb(c)])) };
// ボス戦の前のセーフティルーム（2026-12-30。data/havens.js の 1 行）：ステージごとの空の色。拠点は null。描く前に、毎コマ入れる（ui/view/isleView.js・ui/lampSources.js）
const moods = new Map();
let mood = null;
export function setIsleMood(m) { mood = m ?? null; }
/** ボス戦の前の部屋か（小さな島なので、星の火と門の明かりを、すこし弱める。2026-12-31：床が白く飛んでいた） */
export const inHaven = () => Boolean(mood);
/** いまの色。{ 名前: [r, g, b] }・k：桃色の度合い 0〜1（セーフティルームの空だけ）・id：色の組の名前（空の絵の使い回しに使う） */
export function isleLook() {
  if (!mood) return PLAIN;
  let m = moods.get(mood);
  if (!m) {
    m = { ...PLAIN, k: mood.k ?? 0, id: `m${moods.size}` };
    for (const [n, c] of Object.entries(mood.sky ?? {})) m[n] = hexRgb(c);
    moods.set(mood, m);
  }
  return m;
}
/** 題名の画面のうしろの空（isle/titleSky.js）：拠点と同じ色。明かりの場の掛け算が無いので、絵は拠点の空と分けて作る（id は、絵の使い回しの名前） */
const TITLE = { ...PLAIN, id: 'title' };
export const titleLook = () => TITLE;
/** 暗くする掛け算（明かりの場）のぶん、先に明るくしておく（空・雲は、まわりの明るさの影響を受けない） */
export function lifted(A, c) {
  return c.map((v, i) => Math.min(255, (v * 255) / Math.max(40, A.amb[i])));
}
