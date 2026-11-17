// File: src/data/stageTemplates.js
// 技の演出台本の型（道具箱）。新しい子の技の台本を書くときに使う。
// 書式は skillStages.js の先頭を参照。いままでの子の台本（skillStagesWave*.js）から、型だけを残したもの。
//   touch：通常攻撃 / bind：拘束の始まりと吸うたび / finisher：長い吸い上げ / choice：誘いの選択肢
//   flurry：連打 / heavy：重い一撃 / single：一撃のひとこと / drainFlow：吸い取りの流れ / gentleCue：ドキッ

const gentleCue = { at: 'end', id: 'callout', text: 'ドキッ…♡', color: '$glow', size: 22, oy: 10, when: 'gentle' };

function touch({ shapes = ['heart'], extra = [], impact = 26 } = {}) {
  return {
    flashSec: 0,
    durationSec: 0.5,
    hits: { count: 1, startSec: 0.1 },
    se: [{ at: 'hit', id: '$skill' }],
    fx: [
      { at: 'hit', id: 'impact', size: impact, color: '$glow' },
      { at: 'hit', id: 'burst', anchor: 'heroHead', shapes, colors: ['$main', '$glow'], count: 6, speed: [70, 170], size: [5, 9], life: 0.6, gravity: -40 },
      { at: 'hit', id: 'burst', anchor: 'heroHead', shapes: ['heart', 'heartLine'], colors: ['$main', '$sub'], count: 4, speed: [40, 100], size: [4, 7], life: 0.5, when: 'evolved' },
      ...extra
    ]
  };
}

// 吸い取りの流れ（主人公 → 敵）。紫は経験値、ピンクは MP
const drainFlow = (extra = {}) => ({
  id: 'flow', from: 'heroHead', to: 'enemyHead', toOffset: { oy: 24 }, shapes: ['dot', 'heart'], colors: ['#c08bff', '$main'],
  count: 6, life: 0.45, spanSec: 0.2, arc: 26, size: [3, 6], glow: true, ...extra
});

// 拘束：始まりの決め台詞と、吸うたびの粒
function bind({ text, style = 'heart', shapes = ['heart'], extraStart = [], extraPulse = [] }) {
  return {
    bind: {
      start: [
        { id: 'glyph', anchor: 'heroFeet', style, mark: 'heart', color: '$main', sub: '$sub', r: 74, life: 1.6 },
        { id: 'swirl', anchor: 'hero', shapes, colors: ['$main', '$sub', '$glow'], count: 14, r0: 30, r1: 110, turns: 0.9, life: 0.9, size: [6, 10] },
        { id: 'callout', text, color: '$main', size: 28, oy: -20 },
        ...extraStart
      ],
      pulse: [
        { ...drainFlow({ shapes: ['dot', ...shapes] }) },
        { id: 'burst', anchor: 'hero', shapes, colors: ['$main', '$glow'], count: 4, speed: [30, 80], size: [4, 7], life: 0.7, gravity: -60 },
        ...extraPulse
      ]
    }
  };
}

// 上位技：長い吸い上げ
function finisher({ hits = 10, dur = 3.8, intro, outro, shapes = ['heart'], style = 'heart', extra = [], se = [] }) {
  return {
    flashSec: 0.4,
    durationSec: dur,
    hits: { count: hits, startSec: 0.6, endSec: dur - 0.5 },
    perHit: { mp: 1 / hits, exp: 1 / hits },
    hitNumbers: false,
    se: [{ at: 'start', id: '$skill' }, { at: 'hit', id: 'heartPop', every: 3, gain: 0.6 }, ...se],
    windup: [{ at: 'start', id: 'glyph', anchor: 'enemyFeet', style, color: '$main', sub: '$sub', r: 60, life: 1.2, spin: 2 }],
    fx: [
      { at: 'start', id: 'wash', color: '$main', alpha: 0.26, mode: 'full', life: dur, inSec: 0.4 },
      { at: 'start', id: 'glyph', anchor: 'heroFeet', style, mark: 'heart', color: '$main', sub: '$sub', r: 110, life: dur, spin: 1.5 },
      { at: 'start', id: 'callout', anchor: 'enemyHead', text: intro, color: '$main', size: 28, oy: -30, life: 1.6 },
      { at: 'hit', ...drainFlow({ shapes: ['dot', ...shapes], count: 5 }) },
      { at: 'hit', id: 'burst', anchor: 'hero', shapes, colors: ['$main', '$glow', '$sub'], count: 5, speed: [60, 160], size: [5, 9], life: 0.7, gravity: -30 },
      { at: 'hit', id: 'ring', anchor: 'hero', r: 70, squash: 0.5, color: '$main', width: 4, alpha: 0.6, every: 2 },
      { at: 'end', id: 'flash', color: '$main', alpha: 0.35 },
      { at: 'end', id: 'callout', text: outro, color: '$main', size: 32, wobble: 0.08, life: 1.6 },
      ...extra
    ]
  };
}


function choice({ intro, give, accepted, extraHit = [], resistText = '振り払った' }) {
  return {
    flashSec: 0.3,
    durationSec: 2.0,
    hits: { count: 2, startSec: 0.7, endSec: 1.3 },
    hitNumbers: false,
    se: [{ at: 'start', id: '$skill' }, { at: 'end', id: 'temptAccept', when: 'accepted' }],
    fx: [
      { at: 'start', id: 'callout', anchor: 'enemyHead', text: intro, color: '$main', size: 24, oy: -28, life: 1.6 },
      { at: 'hit', id: 'swirl', anchor: 'hero', shapes: ['heart', 'heartLine'], colors: ['$main', '$sub'], count: 10, r0: 90, r1: 24, turns: 0.9, life: 0.8, size: [5, 9] },
      ...extraHit,
      { at: 'end', id: 'callout', text: give, color: '$glow', size: 24, when: '!resisted' },
      { at: 'end', id: 'ring', anchor: 'hero', r: 64, color: '#ffd1e8', width: 5, alpha: 0.8, when: 'resisted' },
      { at: 'end', id: 'callout', text: resistText, color: '#ffd1e8', size: 22, when: 'resisted' },
      { at: 'end', id: 'wash', color: '$main', alpha: 0.28, mode: 'full', life: 1.4, when: 'accepted' },
      { at: 'end', id: 'callout', anchor: 'enemyHead', text: accepted, color: '$main', size: 22, oy: -36, life: 1.8, when: 'accepted' },
      gentleCue
    ]
  };
}

function flurry({ count, dur, texts, shapes, se = '$skill', ring = false, extra = [] }) {
  return {
    flashSec: 0.3,
    durationSec: dur,
    hits: { count, startSec: 0.4, endSec: dur - 0.4 },
    hitNumbers: false,
    se: [{ at: 'hit', id: se, gain: 0.7, gainEnd: 1.0 }],
    fx: [
      { at: 'hit', id: 'burst', anchor: 'heroHead', shapes, colors: ['$main', '$sub', '$glow'], count: 7, speed: [60, 160], size: [4, 8], life: 0.6, gravity: -40 },
      { at: 'hit', id: 'callout', texts, color: '$main', size: 22, ox: 50, oy: -24 },
      { at: 'hit', ...drainFlow({ shapes: ['dot', ...shapes] }) },
      ...(ring ? [{ at: 'hit', id: 'ring', anchor: 'heroFeet', r: 80, squash: 0.45, color: '$main', width: 5, alpha: 0.7, life: 0.4 }] : []),
      { at: 'end', id: 'flash', color: '$main', alpha: 0.25 },
      ...extra
    ]
  };
}

function heavy({ text, shapes = ['heart', 'star'], power = 0.9, mark = true }) {
  return {
    flashSec: 0.25,
    durationSec: 1.3,
    hits: { count: 1, startSec: 0.5 },
    se: [{ at: 'hit', id: '$skill' }],
    ...(mark ? { windup: [{ at: 'start', id: 'tileMark', color: '$main', life: 1.0 }] } : {}),
    fx: [
      { at: 'hit', id: 'impact', size: 64, color: '$glow', life: 0.3 },
      { at: 'hit', id: 'ring', anchor: 'heroFeet', r: 110, squash: 0.4, color: '$main', width: 8, alpha: 0.8, life: 0.5 },
      { at: 'hit', id: 'shake', power },
      { at: 'hit', id: 'burst', anchor: 'hero', shapes, colors: ['$main', '$sub', '$glow'], count: 14, speed: [100, 240], size: [5, 10], life: 0.7 },
      { at: 'hit', id: 'callout', text, color: '$main', size: 36, wobble: 0.08 }
    ]
  };
}

// 一撃：ひとこと＋ハートが弾ける
function single({ pre, text, shapes = ['heart', 'star'], dur = 1.4, extra = [] }) {
  return {
    flashSec: 0.25,
    durationSec: dur,
    hits: { count: 1, startSec: 0.6 },
    se: [{ at: 'hit', id: '$skill' }],
    fx: [
      ...(pre ? [{ at: 'start', id: 'callout', anchor: 'enemyHead', text: pre, color: '$main', size: 22, oy: -28 }] : []),
      { at: 'hit', id: 'burst', anchor: 'heroHead', shapes, colors: ['$main', '$sub', '$glow'], count: 12, speed: [60, 160], size: [5, 9], life: 0.8 },
      { at: 'hit', id: 'callout', text, color: '$main', size: 28, wobble: 0.08 },
      ...extra,
      gentleCue
    ]
  };
}

// 回復の光（看護師）：緑白の輪と、上がるきらきら
const healGlow = [
  { at: 'start', id: 'ring', anchor: 'hero', r: 70, color: '#bff5e6', width: 5, alpha: 0.8, life: 0.8 },
  { at: 'start', id: 'burst', anchor: 'hero', shapes: ['star', 'dot'], colors: ['#bff5e6', '#ffffff', '$main'], count: 12, speed: [20, 60], size: [3, 6], life: 1.0, gravity: -60 }
];

export { gentleCue, touch, drainFlow, bind, finisher, choice, flurry, heavy, single, healGlow };
