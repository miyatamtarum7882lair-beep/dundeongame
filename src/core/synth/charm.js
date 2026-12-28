// File: src/core/synth/charm.js
// 女の子の技に重ねる「魅了・ドレインの音」（2026-12-28。設計は data/skillSounds.js、鳴らす所は battle/skillVoice.js）
//   どの音も、ゲームの主題「誘惑の主題」（5–♭6–5–♭3：上がって、甘く落ちる、ため息の形）の仲間。高さは、いま流れている曲の調（params.root・maj）に合わせるので、曲と濁らない
//     skillTell … 予告：ふしの前半だけ（問いかけ）。音がのぼったまま、止まる
//     skillAura … 技が来た：ふしを最後まで（答え）。気分（m）で、まわりの音が変わる
//     charmSink … 我慢が減った（主人公の側）：きゅぅん、と胸がつままれ、力が半音ずつ抜けていく
//     drainFill … 経験値を吸われた（その子の側）：ごくっ、と飲みこみ、和音が下から満ちて、満足の息
//     heroSweet … 主人公のスキルに重ねる：堕ちているほど、甘い声が混じり、響きがゆるむ
//   決まり：rig.params と乱数だけで作る（作り置きのため）。形を崩さないように、高さの揺らぎは掛けない（rig.fixed）
import { tone, noise, vib, breath, hum, heartbeat, bubble, syllables, pluck, mallet, glass, pad, suckReal, slosh } from '../synthParts.js';
import { jit, wetBits } from './parts.js';
import { clamp01 } from '../util.js';

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

/** ふしの形（短調。主音からの半音）。どれも「上がって、甘く落ちる」。前半 2 つが予告、4 つで全部 */
export const FIGURES = [
  [7, 8, 7, 3],      // 主題
  [3, 5, 3, 0],
  [10, 12, 10, 7],
  [7, 10, 8, 7],
  [3, 7, 5, 3],
  [8, 12, 8, 7],
  [0, 3, 2, 0],
  [5, 8, 7, 3]
];
const MAJ = { 3: 4, 8: 9, 10: 9 };   // 長調の曲では、明るい側の音に

/** ふしの高さ（Hz）。params：root 主音（0〜11）・maj 長調か・f 形・r 高さ（-1・0・1） */
function tuneOf(P, over = {}) {
  const base = 57 + ((((P.root ?? 9) - 9) % 12) + 12) % 12 + 12 * ((over.r ?? P.r ?? 0));   // A3〜G#4
  const st = (n) => (P.maj ? MAJ[n] ?? n : n);
  const fig = FIGURES[(P.f ?? 0) % FIGURES.length];
  return { base, at: (semi) => hz(base + st(semi)), fig, note: (i) => hz(base + st(fig[i])) };
}

// ---- 音色（技ごと）：1 音を鳴らす ----
//   (rig, f, start, dur, g)：f 高さ（A3〜G#5 あたり）。大きさは、どれも同じくらいに聞こえるように、LEVEL でそろえてある
const VOICES = {
  // ハート：まるく、ぽわっとふくらむ（出だしが、少し下からすべる）
  heart(rig, f, t, d, g) {
    tone(rig, { type: 'sine', f0: f * 0.94, f1: f, start: t, dur: 0.05, gain: g * 0.6, attack: 0.012 });
    vib(rig, { type: 'triangle', f0: f, start: t + 0.02, dur: d, gain: g, attack: 0.03, vibHz: 5.6, vibDepth: f * 0.008, release: 0.75 });
    tone(rig, { type: 'sine', f0: f * 2, start: t + 0.02, dur: d * 0.5, gain: g * 0.28, attack: 0.02 });
  },
  // 鈴：ちりん（小さな玉が、中で転がる）
  bell(rig, f, t, d, g) {
    const b = f * 2;
    for (const [k, a, l] of [[1, 1, 1], [2.41, 0.5, 0.55], [3.9, 0.28, 0.3], [5.6, 0.14, 0.2]]) tone(rig, { type: 'sine', f0: b * k, start: t, dur: d * 1.3 * l, gain: g * 0.7 * a, attack: 0.002 });
    for (let i = 0; i < 3; i++) tone(rig, { type: 'sine', f0: b * 3.9 * jit(1, 0.04), start: t + 0.03 + i * 0.028 * jit(1, 0.3), dur: 0.05, gain: g * 0.18, attack: 0.001 });
  },
  // 吐息：息そのものに、高さがある
  breath(rig, f, t, d, g) {
    noise(rig, { filter: 'bandpass', f0: f * 0.96, f1: f, q: 22, start: t, dur: d * 1.15, gain: g * 5.2, attack: d * 0.3 });
    noise(rig, { filter: 'bandpass', f0: f * 2, f1: f * 1.96, q: 14, start: t, dur: d, gain: g * 1.7, attack: d * 0.35 });
    noise(rig, { filter: 'highpass', f0: 3400, f1: 2600, q: 0.6, start: t, dur: d, gain: g * 0.34, attack: d * 0.4 });
    tone(rig, { type: 'sine', f0: f, start: t, dur: d, gain: g * 0.42, attack: d * 0.25 });
  },
  // しずく：ぽたん。水面に落ちて、輪が広がる
  water(rig, f, t, d, g) {
    bubble(rig, { start: t, f: f * 1.02, rise: 1.9, dur: 0.05, gain: g * 0.9 });
    tone(rig, { type: 'sine', f0: f * 0.985, f1: f, start: t + 0.012, dur: d * 1.1, gain: g * 0.95, attack: 0.004 });
    tone(rig, { type: 'sine', f0: f * 2.01, start: t + 0.02, dur: d * 0.5, gain: g * 0.3, attack: 0.004 });
    bubble(rig, { start: t + 0.07 + 0.04 * Math.random(), f: f * 2.2, rise: 1.5, gain: g * 0.24 });
  },
  // 花びら：ハープを、やわらかくはじく。花びらがすれる
  petal(rig, f, t, d, g) {
    pluck(rig, { f, start: t, dur: d * 1.4, gain: g });
    tone(rig, { type: 'sine', f0: f / 2, start: t, dur: d, gain: g * 0.3, attack: 0.004 });
    noise(rig, { filter: 'bandpass', f0: 5200, f1: 3000, q: 0.9, start: t + 0.02, dur: 0.14, gain: g * 0.16, attack: 0.05 });
  },
  // 鏡・幻：澄んだ音が、少し遅れて、もう 1 人ぶん重なる
  mirror(rig, f, t, d, g) {
    glass(rig, { f, start: t, dur: d * 1.5, gain: g * 0.8 });
    glass(rig, { f: f * 1.007, start: t + 0.085, dur: d * 1.3, gain: g * 0.42 });
    glass(rig, { f: f * 2, start: t + 0.17, dur: d, gain: g * 0.16 });
  },
  // 金貨：ちゃりん
  coin(rig, f, t, d, g) {
    for (const dt of [0, 0.045]) {
      const k = dt ? 0.7 : 1;
      tone(rig, { type: 'triangle', f0: f * 2, start: t + dt, dur: d * 0.7, gain: g * 0.62 * k, attack: 0.001 });
      tone(rig, { type: 'sine', f0: f * 5.43, start: t + dt, dur: 0.12, gain: g * 0.3 * k, attack: 0.001 });
      tone(rig, { type: 'sine', f0: f * 7.9, start: t + dt, dur: 0.07, gain: g * 0.16 * k, attack: 0.001 });
    }
  },
  // 布：しゅるっ、とすべって、低く、ぽん
  cloth(rig, f, t, d, g) {
    noise(rig, { filter: 'bandpass', f0: 2400, f1: 5200, q: 1.1, start: Math.max(0, t - 0.03), dur: 0.13, gain: g * 0.55, attack: 0.05 });
    tone(rig, { type: 'triangle', f0: f, start: t, dur: d * 0.75, gain: g * 0.95, attack: 0.006 });
    tone(rig, { type: 'sine', f0: f / 2, start: t, dur: d * 0.8, gain: g * 0.45, attack: 0.006 });
  },
  // 子守唄：オルゴール
  lullaby(rig, f, t, d, g) {
    tone(rig, { type: 'sine', f0: f * 2, start: t, dur: d * 1.6, gain: g * 0.8, attack: 0.002 });
    tone(rig, { type: 'sine', f0: f * 4, start: t, dur: d * 0.7, gain: g * 0.22, attack: 0.001 });
    tone(rig, { type: 'sine', f0: f * 12.2, start: t, dur: 0.04, gain: g * 0.12, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 3000, q: 3, start: t, dur: 0.012, gain: g * 0.3, attack: 0.001 });
  },
  // ささやき：言葉にならない小声と、鼻にかかった一音
  whisper(rig, f, t, d, g) {
    hum(rig, { start: t, dur: d * 1.05, f: f > 520 ? f / 2 : f, bend: 0.985, gain: g * 0.85, shape: 'u', breathy: 1.2 });
    syllables(rig, { start: t, count: 2, gap: d * 0.45, f0: 3000, spread: 700, q: 4, gain: g * 0.42 });
    tone(rig, { type: 'sine', f0: f, start: t + 0.02, dur: d, gain: g * 0.3, attack: 0.05 });
  },
  // 学校：チャイム（木琴のやわらかい音）と、チョークの一打ち
  school(rig, f, t, d, g) {
    mallet(rig, { f, start: t, dur: d * 1.5, gain: g });
    tone(rig, { type: 'sine', f0: f * 2.76, start: t, dur: d * 0.5, gain: g * 0.18, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 1900, q: 3, start: t, dur: 0.02, gain: g * 1.3, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 4200, f1: 3200, q: 1.4, start: t + 0.03, dur: 0.08, gain: g * 0.26, attack: 0.02 });   // すっ（書く）
  },
  // 玉座：やわらかい金管と、五度の響き
  crown(rig, f, t, d, g) {
    for (const [k, a] of [[1, 0.6], [1.006, 0.6], [1.498, 0.32], [2, 0.34], [3, 0.16]]) vib(rig, { type: k < 2 ? 'triangle' : 'sine', f0: f * k, start: t, dur: d * 1.1, gain: g * a, attack: 0.035, vibHz: 5, vibDepth: f * 0.004, release: 0.6 });
  },
  // 祈り：小さなオルガン
  holy(rig, f, t, d, g) {
    for (const [k, a] of [[0.5, 0.45], [1, 0.8], [2, 0.36], [3, 0.2], [4, 0.12]]) vib(rig, { type: 'sine', f0: f * k, start: t, dur: d * 1.3, gain: g * a, attack: 0.045, vibHz: 6.4, vibDepth: f * k * 0.003, release: 0.6 });
  },
  // 狐：神楽鈴（しゃん）と、三味線のひとはじき
  fox(rig, f, t, d, g) {
    for (const k of [1, 1.004]) tone(rig, { type: 'sawtooth', f0: f * k * 1.03, f1: f * k, start: t, dur: d * 0.95, gain: g * 0.26, attack: 0.001 });   // さわり（びぃん）
    tone(rig, { type: 'triangle', f0: f, start: t, dur: d * 0.8, gain: g * 0.6, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 1500, f1: 900, q: 2, start: t, dur: 0.018, gain: g * 0.8, attack: 0.001 });
    for (let i = 0; i < 6; i++) tone(rig, { type: 'sine', f0: jit(4700 + 900 * (i % 3), 0.08), start: t + 0.014 * i, dur: 0.13, gain: g * 0.16, attack: 0.001 });
  },
  // 踊り：撥弦と、腰の飾り（しゃらっ）
  dance(rig, f, t, d, g) {
    tone(rig, { type: 'triangle', f0: f * 1.02, f1: f * 0.998, start: t, dur: d * 0.7, gain: g, attack: 0.002 });
    tone(rig, { type: 'sine', f0: f * 3, start: t, dur: d * 0.25, gain: g * 0.3, attack: 0.001 });
    tone(rig, { type: 'sine', f0: 150, f1: 78, start: t, dur: 0.13, gain: g * 0.95, attack: 0.002 });   // 手太鼓（とん）
    noise(rig, { filter: 'highpass', f0: 6400, f1: 5000, q: 0.8, start: t, dur: 0.09, gain: g * 0.42, attack: 0.002 });
    noise(rig, { filter: 'highpass', f0: 6400, f1: 5200, q: 0.8, start: t + d * 0.42, dur: 0.06, gain: g * 0.3, attack: 0.002 });
  },
  // 魔法：二つの高さのあいだで、うねる光
  magic(rig, f, t, d, g) {
    vib(rig, { type: 'sine', f0: f, start: t, dur: d * 1.2, gain: g * 0.9, attack: 0.02, vibHz: 11, vibDepth: f * 0.022, release: 0.7 });
    vib(rig, { type: 'sine', f0: f * 2.005, start: t + 0.015, dur: d, gain: g * 0.36, attack: 0.03, vibHz: 13, vibDepth: f * 0.03, release: 0.7 });
    tone(rig, { type: 'sine', f0: f * 3.01, f1: f * 4, start: t + 0.03, dur: d * 0.6, gain: g * 0.1, attack: 0.05 });
  },
  // 撮影：カシャッ と、残る光
  camera(rig, f, t, d, g) {
    noise(rig, { filter: 'highpass', f0: 3000, f1: 2200, q: 0.8, start: t, dur: 0.014, gain: g * 0.9, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 1800, f1: 1100, q: 2, start: t + 0.045, dur: 0.02, gain: g * 0.8, attack: 0.001 });
    glass(rig, { f, start: t + 0.05, dur: d * 1.3, gain: g * 0.85 });
  },
  // 飴：つやつやの丸い音が、ころん
  candy(rig, f, t, d, g) {
    tone(rig, { type: 'sine', f0: f * 0.8, f1: f, start: t, dur: 0.035, gain: g * 0.7, attack: 0.002 });
    tone(rig, { type: 'sine', f0: f, start: t + 0.02, dur: d, gain: g * 0.95, attack: 0.004 });
    tone(rig, { type: 'triangle', f0: f * 2, start: t + 0.02, dur: d * 0.4, gain: g * 0.3, attack: 0.002 });
    tone(rig, { type: 'sine', f0: f * 1.5, start: t + d * 0.45, dur: d * 0.35, gain: g * 0.22, attack: 0.003 });
  },
  // 診察：ぴん、と冷たい器具と、やわらかい電子音
  needle(rig, f, t, d, g) {
    for (const [dt, a] of [[0, 1], [d * 0.36, 0.55]]) tone(rig, { type: 'sine', f0: f * 2, start: t + dt, dur: d * 0.32, gain: g * 0.85 * a, attack: 0.006 });   // ぴっ、ぴ（心音計のように、二つずつ）
    tone(rig, { type: 'triangle', f0: f, start: t, dur: d * 0.9, gain: g * 0.5, attack: 0.01 });
    tone(rig, { type: 'sine', f0: f * 6.3, start: t, dur: 0.09, gain: g * 0.2, attack: 0.001 });
  },
  // 夜：低い女声の重なり（影・暗闇・淫紋）
  night(rig, f, t, d, g) {
    const b = f / 2;
    pad(rig, { f: b, start: t, dur: d * 1.5, gain: g * 0.62, attack: 0.05 });
    vib(rig, { type: 'triangle', f0: b * 1.5, start: t, dur: d * 1.3, gain: g * 0.36, attack: 0.07, vibHz: 4.2, vibDepth: b * 0.008, release: 0.7 });
    tone(rig, { type: 'sine', f0: f, start: t, dur: d, gain: g * 0.45, attack: 0.03 });
    breath(rig, { start: t, dur: d * 1.2, gain: g * 0.3, mouth: 0.3 });
  },
  // 鎖：かちゃ、と輪が鳴り、低く引かれる
  chain(rig, f, t, d, g) {
    for (let i = 0; i < 3; i++) tone(rig, { type: 'sine', f0: jit(2900 + 1300 * (i % 2), 0.07), start: t + 0.022 * i, dur: 0.05, gain: g * 0.24, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: f, start: t, dur: d, gain: g * 0.85, attack: 0.004 });
    tone(rig, { type: 'sine', f0: f / 2, f1: f / 2.02, start: t, dur: d * 1.1, gain: g * 0.5, attack: 0.01 });
  },
  // 猫：にゃ、と甘えてすべる
  cat(rig, f, t, d, g) {
    const b = f > 560 ? f / 2 : f;
    hum(rig, { start: t, dur: d * 1.1, f: b * 1.06, bend: 0.93, gain: g * 0.9, shape: 'a', breathy: 0.4 });
    tone(rig, { type: 'triangle', f0: f * 0.9, f1: f * 1.02, start: t, dur: d * 0.4, gain: g * 0.45, attack: 0.03 });
    tone(rig, { type: 'triangle', f0: f * 1.02, f1: f * 0.98, start: t + d * 0.4, dur: d * 0.5, gain: g * 0.45, attack: 0.01 });
  }
};
export const VOICE_NAMES = Object.keys(VOICES);
/** 音色だけを、続けて鳴らす（大きさを測る道具 tools/se-render.mjs --voices 用） */
export const playVoices = (rig, name, freqs, step, g) => freqs.forEach((f, i) => VOICES[name](rig, f, i * step, step * 1.5, g));

// 音色どうしの大きさをそろえる倍率（tools/se-render.mjs --voices で測った値。聞こえの大きさが、どの音色でもほぼ同じ）
const LEVEL = { heart: 0.69, bell: 1.00, breath: 1.15, water: 1.00, petal: 1.01, mirror: 0.87, coin: 1.45, cloth: 1.27, lullaby: 0.91, whisper: 0.5, school: 0.85, crown: 0.5, holy: 0.45, fox: 1.2, dance: 1.1, magic: 0.52, camera: 1.02, candy: 1.08, needle: 1.20, night: 0.46, chain: 1.15, cat: 0.74 };

const voiceOf = (P) => VOICES[P.v] ?? VOICES.heart;
const lvOf = (P) => LEVEL[P.v] ?? 1;

// ---- 気分の部品 ----
/** 甘い息：吸う（近づく） */
const inhale = (rig, t, d, g) => breath(rig, { start: t, dur: d, gain: g, inhale: true, mouth: 0.45 });
/** ハートが、ぽんっ */
function heartPopLite(rig, t, g) {
  tone(rig, { type: 'sine', f0: 420, f1: 980, start: t, dur: 0.07, gain: g, attack: 0.003 });
  tone(rig, { type: 'sine', f0: 640, f1: 1240, start: t + 0.05, dur: 0.06, gain: g * 0.5, attack: 0.003 });
  noise(rig, { filter: 'bandpass', f0: 2600, f1: 1400, q: 1.4, start: t, dur: 0.05, gain: g * 0.5, attack: 0.002 });
}
/** 吸い上げ：じゅ、じゅる……と、脈打ちながら高くなる。n 回 */
function suction(rig, { t = 0, dur = 0.6, n = 4, g = 0.1, s = 0.5 }) {
  const step = dur / n;
  for (let i = 0; i < n; i++) {
    const u = i / Math.max(1, n - 1);
    const at = t + i * step;
    noise(rig, { filter: 'bandpass', f0: jit(420 + 320 * u), f1: jit(820 + 620 * u), q: 7, start: at, dur: step * 0.95, gain: g * (0.75 + 0.5 * u), attack: step * 0.6 });
    noise(rig, { filter: 'lowpass', f0: 260, f1: 420, q: 1.4, start: at, dur: step * 0.9, gain: g * 0.7, attack: step * 0.5 });
  }
  suckReal(rig, { start: t + step * 0.4, dur: dur - step * 0.4, gain: g * 0.55, s });
  wetBits(rig, { start: t, dur, count: 3 + Math.round(5 * s), lo: 600, hi: 2600, q: 14, gain: g * 0.4 });
}
/** ごくっ：のどを通る */
function gulp(rig, t, g, low = 1) {
  tone(rig, { type: 'triangle', f0: 170 * low, f1: 62 * low, start: t, dur: 0.12, gain: g, attack: 0.004 });
  noise(rig, { filter: 'lowpass', f0: 760, f1: 180, q: 1.8, start: t, dur: 0.09, gain: g * 0.6, attack: 0.003 });
  bubble(rig, { start: t + 0.055, f: 330 * low, rise: 1.8, dur: 0.05, gain: g * 0.4 });
}

const PACE = [0.2, 0.165, 0.135];   // 1 音の間（秒）。女の子ごと

/** 気分ごとの、技が来たときの音。R：{ T ふし, V 音色, step 間, g 音の大きさ, k 強さ } */
export const MOODS = {
  // 魅了：息が近づいて、ふしが甘く落ち、ハートが、ぽんっ。胸が鳴る
  charm(rig, { T, V, step, g, k }) {
    inhale(rig, 0, 0.26, 0.05 + 0.03 * k);
    const t0 = 0.14;
    T.fig.forEach((_, i) => V(rig, T.note(i), t0 + i * step, i === 3 ? step * 3.4 : step * 1.5, g * (i === 1 ? 1.08 : i === 3 ? 0.95 : 0.88)));
    pad(rig, { f: T.at(0) / 2, start: t0, dur: step * 6, gain: 0.02 + 0.012 * k, attack: 0.2 });
    heartPopLite(rig, t0 + step * 3 + 0.05, 0.05 + 0.04 * k);
    heartbeat(rig, { start: t0 + step * 3 + 0.12, gain: 0.14 + 0.14 * k });
    breath(rig, { start: t0 + step * 3.4, dur: 0.42, gain: 0.035 + 0.02 * k, mouth: 0.35 });
  },
  // 吸い取り：吸い上げの脈に、ふしが乗って、一音ごとに引っぱられて沈む。最後に、ごくっ
  drain(rig, { T, V, step, g, k }) {
    const L = step * 4.4;
    suction(rig, { t: 0, dur: L, n: 4, g: 0.1 + 0.05 * k, s: 0.4 + 0.5 * k });
    T.fig.forEach((_, i) => {
      const f = T.note(i);
      const t = 0.05 + i * step * 1.08;
      V(rig, f, t, step * (i === 3 ? 2.4 : 1.25), g * 0.86);
      tone(rig, { type: 'sine', f0: f, f1: f * 0.79, start: t + step * 0.45, dur: step * 0.7, gain: g * 0.5, attack: step * 0.2 });   // 引っぱられて、沈む
    });
    tone(rig, { type: 'sine', f0: T.at(0) / 2, f1: T.at(0) / 4, start: L * 0.45, dur: L * 0.75, gain: 0.09 + 0.05 * k, attack: L * 0.3 });
    gulp(rig, L + 0.06, 0.2 + 0.1 * k);
    if (k > 0.55) gulp(rig, L + 0.27, 0.16 + 0.08 * k, 0.9);
    pad(rig, { f: T.at(0) / 2, start: L + 0.05, dur: 0.75, gain: 0.02 + 0.014 * k, attack: 0.18 });
  },
  // 拘束：ゆっくり、低く。五度の響きが、まわりを閉じる。鼓動が二つ
  hold(rig, { T, V, step, g, k }) {
    const s = step * 1.35;
    pad(rig, { f: T.at(0) / 2, dur: s * 5.4, gain: 0.034 + 0.02 * k, attack: 0.16 });
    pad(rig, { f: T.at(7) / 2, start: 0.1, dur: s * 5, gain: 0.026 + 0.014 * k, attack: 0.24 });
    noise(rig, { filter: 'lowpass', f0: 180, f1: 420, q: 1.6, dur: s * 3, gain: 0.12 + 0.06 * k, attack: s * 2 });   // 閉じてくる
    T.fig.forEach((_, i) => V(rig, T.note(i) / (i === 3 ? 2 : 1), 0.08 + i * s, i === 3 ? s * 2.6 : s * 1.5, g * 0.85));
    heartbeat(rig, { start: s * 2, gain: 0.2 + 0.14 * k });
    heartbeat(rig, { start: s * 4.2, gain: 0.24 + 0.16 * k });
    breath(rig, { start: s * 3.4, dur: 0.6, gain: 0.05 + 0.02 * k, mouth: 0.25 });
  },
  // 予告・宣言：低い三全音のうねりの上で、ふしが、一つ下の高さから見おろす
  omen(rig, { T, V, step, g, k }) {
    vib(rig, { type: 'triangle', f0: T.at(0) / 2, dur: step * 6.4, gain: 0.06 + 0.03 * k, attack: 0.3, vibHz: 3.4, vibDepth: 3, release: 0.5 });
    vib(rig, { type: 'triangle', f0: T.at(6) / 2, start: 0.12, dur: step * 5.6, gain: 0.034 + 0.02 * k, attack: 0.4, vibHz: 3.9, vibDepth: 3, release: 0.5 });
    noise(rig, { filter: 'bandpass', f0: 300, f1: 1100, q: 3, dur: step * 4, gain: 0.05 + 0.03 * k, attack: step * 3 });
    T.fig.forEach((_, i) => V(rig, T.note(i), 0.06 + i * step * 1.2, i === 3 ? step * 3 : step * 1.3, g * (0.7 + 0.1 * i)));
    heartbeat(rig, { start: step * 4.8, gain: 0.22 + 0.16 * k });
  },
  // からかい・動く：ふしが、追いかけっこ（遅れて、もう一人が高い所で）。くすっ
  trick(rig, { T, V, step, g }) {
    const s = step * 0.8;
    T.fig.forEach((_, i) => {
      V(rig, T.note(i), 0.03 + i * s, s * 1.2, g * 1.25);
      V(rig, T.note(i) * 2, 0.03 + (i + 0.5) * s, s, g * 0.6);
    });
    noise(rig, { filter: 'bandpass', f0: 900, f1: 3000, q: 1.6, dur: s * 1.6, gain: 0.07, attack: s });
    noise(rig, { filter: 'bandpass', f0: 3000, f1: 900, q: 1.6, start: s * 2, dur: s * 1.8, gain: 0.06, attack: s * 0.6 });
    for (let i = 0; i < 3; i++) hum(rig, { start: s * 4.6 + i * 0.085, dur: 0.07, f: 330 * (1 - 0.04 * i), bend: 1.06, gain: 0.04 * (1 - 0.15 * i), shape: 'n', breathy: 0.9 });
  },
  // 術：ふしが輪になって、二まわり。二まわり目は高く、薄く
  spell(rig, { T, V, step, g, k }) {
    const s = step * 0.72;
    pad(rig, { f: T.at(0) / 2, dur: s * 10, gain: 0.03 + 0.014 * k, attack: 0.3 });
    for (let j = 0; j < 2; j++) T.fig.forEach((_, i) => V(rig, T.note(i) * (j ? 2 : 1), 0.05 + (j * 4 + i) * s, s * (j && i === 3 ? 3 : 1.3), g * (j ? 0.55 : 1.05)));
    noise(rig, { filter: 'bandpass', f0: 1200, f1: 4200, q: 1.4, dur: s * 8, gain: 0.035, attack: s * 6 });
  },
  // ふつうの一撃：ふしの終わりの二音だけ、小さく（毎ターン鳴るので、短く）
  hit(rig, { T, V, step, g }) {
    V(rig, T.note(2), 0, step * 1.1, g * 0.75);
    V(rig, T.note(3), step * 0.85, step * 2, g * 0.68);
    breath(rig, { start: 0.02, dur: 0.2, gain: 0.03, mouth: 0.4 });
  },
  // 奥義：息をのみ、ふしが二つの高さで重なる。和音が開き、吸い上げが駆けあがって、ハートと鼓動
  ult(rig, { T, V, step, g, k }) {
    const s = step * 1.18;
    inhale(rig, 0, 0.34, 0.08);
    const t0 = 0.24;
    suction(rig, { t: t0, dur: s * 4, n: 5, g: 0.075 + 0.035 * k, s: 0.8 });
    T.fig.forEach((_, i) => {
      V(rig, T.note(i), t0 + i * s, i === 3 ? s * 4 : s * 1.6, g * 0.95);
      V(rig, T.note(i) / 2, t0 + i * s, i === 3 ? s * 4 : s * 1.6, g * 0.5);
    });
    for (const [semi, d] of [[0, 0], [3, 0.05], [7, 0.1], [12, 0.15]]) pad(rig, { f: T.at(semi) / 2, start: t0 + s * 3 + d, dur: 1.25, gain: 0.034, attack: 0.12 });
    tone(rig, { type: 'sine', f0: 92, f1: 40, start: t0 + s * 3, dur: 0.5, gain: 0.3 + 0.1 * k, attack: 0.004 });
    heartPopLite(rig, t0 + s * 3 + 0.03, 0.1);
    heartPopLite(rig, t0 + s * 3 + 0.16, 0.07);
    heartbeat(rig, { start: t0 + s * 3 + 0.5, gain: 0.34 });
    breath(rig, { start: t0 + s * 4.4, dur: 0.7, gain: 0.06, mouth: 0.4 });
  }
};

const K = (rig, d = 0.5) => clamp01(rig.params?.k ?? d);

export const CHARM_SYNTH = {
  /** 予告：ふしの前半だけ。二音目が、のぼったまま、ほどけない。気分の色を少し（吸う技は、吸い上げの気配） */
  skillTell(rig) {
    rig.rate = 1; rig.fixed = true;
    const P = rig.params ?? {};
    const T = tuneOf(P);
    const V = voiceOf(P);
    const g = 0.115 * lvOf(P);
    const step = PACE[P.p ?? 1] * 1.1;
    V(rig, T.note(0), 0, step * 1.4, g * 0.85);
    V(rig, T.note(1), step, step * 3.6, g);
    if (P.m === 'drain' || P.m === 'ult') suction(rig, { t: step * 0.6, dur: step * 2.6, n: 3, g: 0.05, s: 0.3 });
    else if (P.m === 'hold') { pad(rig, { f: T.at(0) / 2, dur: step * 4, gain: 0.03, attack: 0.2 }); noise(rig, { filter: 'bandpass', f0: 2200, f1: 4200, q: 1, start: step, dur: step * 1.6, gain: 0.03, attack: step }); }
    else if (P.m === 'omen') vib(rig, { type: 'triangle', f0: T.at(6) / 4, dur: step * 4.4, gain: 0.07, attack: 0.3, vibHz: 3.4, vibDepth: 2, release: 0.4 });
    else inhale(rig, step * 0.4, step * 2.4, 0.05);
    heartbeat(rig, { start: step * 2.8, gain: 0.16 });
  },
  /** 技が来た：ふしを最後まで */
  skillAura(rig) {
    rig.rate = 1; rig.fixed = true;
    const P = rig.params ?? {};
    const k = K(rig);
    (MOODS[P.m] ?? MOODS.charm)(rig, { T: tuneOf(P), V: voiceOf(P), step: PACE[P.p ?? 1], g: 0.125 * lvOf(P), k });
  },
  /** しのいだ：ふしが二音目で切れて、すべり落ちる。残念そうな、ふぅん */
  skillCut(rig) {
    rig.rate = 1; rig.fixed = true;
    const P = rig.params ?? {};
    const T = tuneOf(P);
    const V = voiceOf(P);
    const g = 0.11 * lvOf(P);
    const step = PACE[P.p ?? 1] * 0.8;
    V(rig, T.note(0), 0, step * 1.1, g * 0.9);
    V(rig, T.note(1), step, step * 0.9, g);
    tone(rig, { type: 'triangle', f0: T.note(1), f1: T.note(1) * 0.42, start: step * 1.9, dur: 0.24, gain: 0.07, attack: 0.01 });
    noise(rig, { filter: 'bandpass', f0: 2400, f1: 600, q: 1.6, start: step * 1.9, dur: 0.2, gain: 0.05, attack: 0.02 });
    hum(rig, { start: step * 1.9 + 0.26, dur: 0.3, f: 320, bend: 0.8, gain: 0.035, shape: 'n', breathy: 0.7 });
  },
  /** 我慢が減った（主人公の側）：きゅぅん。胸がつままれて、半音ずつ、力が抜ける。k：減った多さ */
  charmSink(rig) {
    rig.rate = 1; rig.fixed = true;
    const P = rig.params ?? {};
    const k = K(rig);
    const T = tuneOf({ ...P, f: 0 }, { r: 0 });
    // きゅっ：つままれる
    vib(rig, { type: 'triangle', f0: T.at(3), f1: T.at(8), dur: 0.11 + 0.03 * k, gain: 0.1, attack: 0.02, vibHz: 9, vibDepth: 6, release: 0.5 });
    noise(rig, { filter: 'bandpass', f0: 1500, f1: 2600, q: 12, start: 0.02, dur: 0.09, gain: 0.07, attack: 0.04 });
    // ぅん……：♭6 → 5 → ♭5 →（多いほど、さらに下へ）
    const steps = [8, 7, 6, 5, 3].slice(0, 2 + Math.round(3 * k));
    steps.forEach((n, i) => {
      const t = 0.12 + i * 0.115;
      const last = i === steps.length - 1;
      vib(rig, { type: 'sine', f0: T.at(n), start: t, dur: last ? 0.42 : 0.17, gain: 0.105 - 0.008 * i, attack: 0.025, vibHz: 5.5, vibDepth: T.at(n) * 0.009, release: 0.7 });
      tone(rig, { type: 'triangle', f0: T.at(n) / 2, start: t, dur: last ? 0.36 : 0.14, gain: 0.045, attack: 0.03 });
    });
    breath(rig, { start: 0.16, dur: 0.36 + 0.3 * k, gain: 0.05 + 0.04 * k, mouth: 0.55 });
    heartbeat(rig, { start: 0.1, gain: 0.18 + 0.2 * k });
  },
  /** 経験値を吸われた（その子の側）：ごくっ（多いほど何度も）→ 和音が、下から満ちる → 満足の息。k：吸われた多さ */
  drainFill(rig) {
    rig.rate = 1; rig.fixed = true;
    const P = rig.params ?? {};
    const k = K(rig);
    const T = tuneOf(P, { r: 0 });
    const n = 1 + Math.round(2 * k);
    for (let i = 0; i < n; i++) gulp(rig, i * 0.17, 0.2 + 0.05 * i, 1 - 0.06 * i);
    slosh(rig, { start: 0.02, dur: n * 0.17, count: 4 + 3 * n, lo: 300, hi: 1500, gain: 0.035, dense: 0.2 });
    const t0 = n * 0.17 - 0.02;
    // 満ちる：主音 → 3 → 5 → 8（多いほど、上まで）
    [0, 3, 7, 12, 15].slice(0, 3 + Math.round(2 * k)).forEach((s, i) => {
      vib(rig, { type: 'triangle', f0: T.at(s) * (s === 15 ? 1 : 1), start: t0 + i * 0.075, dur: 0.75 - i * 0.05, gain: 0.05, attack: 0.05, vibHz: 5, vibDepth: 3, release: 0.7 });
      tone(rig, { type: 'sine', f0: T.at(s) * 2, start: t0 + i * 0.075, dur: 0.34, gain: 0.02, attack: 0.02 });
    });
    tone(rig, { type: 'sine', f0: T.at(0) / 4, f1: T.at(0) / 2, start: t0, dur: 0.5, gain: 0.1 + 0.06 * k, attack: 0.12 });   // からだの奥が、あたたまる
    hum(rig, { start: t0 + 0.32, dur: 0.32 + 0.1 * k, f: 262, bend: 0.9, gain: 0.03 + 0.02 * k, shape: 'n', breathy: 0.9 });
    breath(rig, { start: t0 + 0.5, dur: 0.45, gain: 0.045 + 0.02 * k, mouth: 0.4 });
  },
  /** 主人公のスキルに重ねる：堕ちているほど（k）、甘い声が混じり、ふしの終わりが、だらりと下がる */
  heroSweet(rig) {
    rig.rate = 1; rig.fixed = true;
    const P = rig.params ?? {};
    const k = K(rig, 0.3);
    const T = tuneOf({ ...P, f: 0 }, { r: 0 });
    [7, 8].forEach((n, i) => vib(rig, { type: 'sine', f0: T.at(n), start: 0.05 + i * 0.13, dur: 0.22, gain: 0.03 + 0.025 * k, attack: 0.03, vibHz: 5.5, vibDepth: 4 + 6 * k }));
    vib(rig, { type: 'sine', f0: T.at(7), f1: T.at(7) * (1 - 0.055 * k * 2), start: 0.31, dur: 0.4 + 0.25 * k, gain: 0.035 + 0.03 * k, attack: 0.04, vibHz: 5, vibDepth: 5 + 9 * k, release: 0.8 });
    if (k > 0.25) hum(rig, { start: 0.2, dur: 0.38, f: 294, bend: 0.9, gain: 0.02 + 0.03 * k, shape: 'u', breathy: 1.1 });
    if (k > 0.5) heartbeat(rig, { start: 0.3, gain: 0.12 + 0.16 * k });
    breath(rig, { start: 0.12, dur: 0.4 + 0.3 * k, gain: 0.025 + 0.035 * k, mouth: 0.5 });
  }
};
