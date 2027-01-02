// File: src/data/balance/profile.js
// 銀髪のメイドの着衣モデルで用意した範囲。実寸や倍率には使わない。
export const PROFILE = Object.freeze({ id: 'bustOnee', min: 65, standard: 100, max: 120, columns: 8 });

// 着衣シートを持つ髪型だけを登録。ほかの子は従来のドット絵を使用する。
export const PROFILE_CATALOG = Object.freeze([
  Object.freeze({ ...PROFILE, release: 'M46', styles: Object.freeze(['loose', 'side']), motions: 'maid-48-16' })
]);
export const PROFILE_SHEETS = Object.freeze(Object.fromEntries(
  PROFILE_CATALOG.flatMap(p => p.styles.map(style => [p.id + '.' + style, p]))
));

export function bustSize(value) {
  if (!Number.isFinite(value)) return PROFILE.standard;
  return Math.max(PROFILE.min, Math.min(PROFILE.max, Math.round(value)));
}

// M38。視線が合った瞬間からの時刻（秒）と、裾が左右へ流れ切る直前の待機位相（1 周が 1）。
export const PROFILE_REACTION = Object.freeze({
  look: 0.04, corner: 0.19, both: 0.39, full: 0.58, ease: 0.84, calm: 1.02, end: 1.24,
  reset: 0.85, hemPhase: 0.285, arrivalSec: 0.20
});

// M41。仕草の長さと間。近づき方は短い区間で測り、フレームレートに依存させない。
export const PROFILE_ACTING = Object.freeze({
  duration: Object.freeze({ nod: 0.74, cuff: 1.15, think: 0.97, glance: 0.53, beckon: 1.05, tea: 1.42 }),
  pause: 6.3, offset: 2.85, departAfter: 0.55, reset: 1.36, partAfter: 0.48,
  near: 1.58, sample: 0.22, quick: 0.45, cooldown: 2.45, nodAt: 1.42, recovery: 0.48,
  release: 0.12, follow: 0.18, followEnd: 0.63, away: 0.76, return: 0.95, surprise: 0.2,
  small: 107, labelGap: 4, stagger: 0.14, preview: 0.48, contactAlpha: 0.24, contactDepth: 1.12
});

// M44。戦闘の秒数と独立した表情の時計。対象の髪型以外では使わない。
export const PROFILE_MOOD = Object.freeze({
  stagger: 0.23, speaker: 1.45, reset: 1.36, warm: 0.44, rest: 0.28, teaDown: 0.13, teaUp: 0.56,
  crossing: 0.64, touch: 0.87, pull: 0.45, settle: 0.34, surprise: 0.18, pause: 0.21, line: 1.55,
  blink: 0.26, hitPause: 0.15, falling: 0.62, glance: 0.32, check: 0.19, wait: 0.51,
  awayRange: 6, heartSide: 32, heartDown: 26, previewStep: 0.58, heldStep: 0.23,
  start: 0.11, half: 0.48, last: 0.72, finish: 0.89, still: 0.81, eyes: 0.67,
  echo: 0.39, softBlink: 0.57, wave: 0.79, farReturn: 0.23, firstBreath: 0.17,
  lowNod: 0.52, laugh: 0.42, prompt: 0.72, gentle: 0.66, steam: 158, short: 0.59
});

// 仕草の形と台詞の対応。キャラクター本人が話した場合だけ拾う。
export const PROFILE_LINES = Object.freeze([
  [/おかえり|また来|また会|覚えて/, 'return'],
  [/うふふ|ふふっ/, 'laugh'],
  [/がんばりすぎ|無理し|がんばって/, 'care'],
  [/ちゃんと見て|いい子|よしよし|えらい/, 'praise'],
  [/休んで|休み|おいで|ひと休み/, 'ask'],
  [/おやすみ|ねんね|子守唄/, 'lull']
]);
