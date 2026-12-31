// File: src/core/drainSynth.js
// 吸われる音の 3 つの役（2026-12-31。決まりと大きさの段は data/drainSounds.js、鳴らす順番は ui/drainAudio.js、docs/se-master.md「ドレイン：3 つの役」）
//     drainPull  ① 吸い上げ：いまの「ぐにっ」（部位ごとの expSquish）を、そのまま → うしろから、丸く太い吸い上げ → ちゅぽっ、と切れる。s 大きさ 0〜3／a 部位／n 続けて吸われた深さ 0〜3／soft 柔らかさ／c 絶頂の瞬間（こもらせて、射精音の録音をあける）
//     drainTake  ② その子に届く：重い「ごくっ」（大きいほど何度も）→ どくんと満ちる（大から、和音がひとつ開く）→ 声だけの、短い「ん♡」。s／b その子の声の高さ／r 蜜室の中（部屋も、いっしょに飲む）
//     drainLose  ③ 主人公が失う：細い音がしぼんで、乾いた粒がこぼれ落ちる。大・特大は、低く沈む鐘がひとつ。s／mute 鐘を鳴らさない（ノードを失った鐘が、もう鳴っている）
//     drainLast  敗北：最後の一滴まで吸い上げて、ひと呼吸の静けさ → 深い、ごくん → 満ちた和音と「ん……♡」 → 主人公の側は、しぼんで、最後の粒がこぼれる
//     manaPull   魔力を吸われる：丸い水の粒が、だんだん詰まって引かれて、ぽちょん、と届く。k 量
//   決まり（利用者が聞き比べで決めた）：経験値の吸収は「いまの音が、強くなった」に聞こえるように（別の音色に替えない）。息・布の擦れ・風は、入れない。長い吸い上げは、高い所の「ざー」を切る
//   和音は 1 度に開くだけ（音を順に並べない）。どれも、本物の録音（吸いこむ・飲みこむ・水・鼓動・鐘）を芯にする。rig.params と乱数だけで決める（作り置きのため）
import { tone, noise, vib, heartbeat, bubble, clip, grains, glass } from './synthParts.js';
import { place, roundPull, popOff, voiceN, sinkBell, sinkWater } from './synth/drainParts.js';
import { jit } from './synth/parts.js';
import { gulpReal, VISCERAL_SYNTH } from './visceralSynth.js';
import { DRAIN_LEN, PULL_LATCH, pullLen } from '../data/drainSounds.js';

/** 部位ごとの、吸い上げの高さ（口は高く、尻は低い）。吸い付きの違いは、expSquish の中 */
const PITCH = { mouth: 1.08, bust: 0.88, hip: 0.8, foot: 0.96, hand: 1.14, thigh: 0.9, all: 1 };
const step = (v) => Math.max(0, Math.min(3, Math.round(v ?? 1)));

/** 吸い付き：いまの「ぐにっ」を、そのまま（中身には手を入れない）。大きさだけ、部位どうしで近づける（もとは、尻が手より 19 dB も大きく、大きさの段が分からなかった） */
const LATCH_LEVEL = { mouth: 1, bust: 0.9, hip: 0.5, foot: 0.7, hand: 1.35, thigh: 1, all: 1.15 };
const latch = (rig, { a, soft, gain }) => place(rig, { gain: gain * LATCH_LEVEL[a], params: { attr: a, soft: soft ?? 0.5, big: 0.3 } }, VISCERAL_SYNTH.expSquish);

// ②の和音（変ニ長調。webFeast と同じ重なり）：かならず 1 度に開く
const CHORD = [138.6, 207.7, 277.2, 349.2, 415.3];
function bloom(rig, { start, dur, gain, notes }) {
  notes.forEach((f, i) => {
    tone(rig, { type: 'triangle', f0: f * 1.003, f1: f, start, dur: dur * (1 - 0.07 * i), gain: gain * (1 - 0.1 * i), attack: 0.03 });
    if (i < 2) tone(rig, { type: 'sine', f0: f * 0.997, f1: f * 0.999, start: start + 0.01, dur: dur * 0.9, gain: gain * 0.55, attack: 0.06 });
  });
}

/** 乾いた粒が、こぼれ落ちる：はじめは詰まって、だんだん間があいて、低く小さく。間は、そろえない（そろうと、時計の音に聞こえる） */
function crumble(rig, { start, dur, count, gain }) {
  for (let i = 0; i < count; i++) {
    const u = count > 1 ? i / (count - 1) : 0;
    const gap = (dur * 1.45 * Math.pow(u, 0.45)) / Math.max(1, count - 1);
    const t = start + Math.min(dur, dur * Math.pow(u, 1.45) + (Math.random() - 0.5) * 1.1 * gap + 0.012 * Math.random());
    const f = jit(2500 - 1450 * u, 0.16);
    noise(rig, { filter: 'bandpass', f0: f, f1: f * 0.62, q: 6, start: t, dur: 0.018 + 0.016 * Math.random(), gain: gain * (1 - 0.55 * u) * (0.6 + 0.5 * Math.random()), attack: 0.001 });
  }
}
/** しぼむ：細い音が、力なく落ちて消える（息は混ぜない） */
function shrivel(rig, { start, dur, gain }) {
  vib(rig, { type: 'triangle', f0: 900, f1: 430, start, dur, gain, attack: 0.02, vibHz: 6.5, vibDepth: 12, release: 0.85 });
  tone(rig, { type: 'sine', f0: 1356, f1: 640, start: start + 0.01, dur: dur * 0.7, gain: gain * 0.3, attack: 0.02 });
}

const VOICE = [276, 306, 338];   // その子の声の高さ（data/skillSounds.js の girlBreathOf：0 おちついた・1 ふつう・2 はしゃぐ）

/** 飲みこむ：重い「ごくっ」→ どくん → 和音 → 声だけの、短い「ん♡」 */
function swallow(rig) {
  const P = rig.params ?? {};
  const s = step(P.s);
  const count = [1, 1, 2, 3][s], gap = 0.2;
  // ごくっ：大きいほど、重く・何度も。上の細かい音は切って、低く太く（①③と場所を分ける）
  place(rig, { lp: 950, round: 0.24 }, (r) => {
    for (let i = 0; i < count; i++) {
      const t = i * gap;
      gulpReal(r, { start: t, g: [1, 1.08, 1.05, 1][s] * (1 - 0.06 * i), k: 0.35 + 0.2 * s - 0.2 * i, drops: i ? 0 : 4 });
      tone(r, { type: 'triangle', f0: jit(205 - 18 * s, 0.03), f1: 74, start: t + 0.035, dur: 0.13 + 0.03 * s, gain: 0.3 + 0.01 * s, attack: 0.004 });   // のどを通る、丸い「く」
      noise(r, { filter: 'bandpass', f0: jit(880), f1: 400, q: 2.6, start: t + 0.03, dur: 0.075, gain: 0.34, attack: 0.003 });   // 小さなスピーカーでも聞こえる「ごくっ」の芯
      if (s) tone(r, { type: 'sine', f0: 92 - 6 * s, f1: 40, start: t + 0.05, dur: 0.16 + 0.05 * s, gain: 0.14 + 0.04 * s, attack: 0.008 });   // おなかに落ちる重さ
    }
  });
  const t1 = count * gap + 0.05;
  if (s >= 1) heartbeat(rig, { start: t1 - 0.07, gain: 0.2 + 0.1 * s });   // 吸った力で、その子の胸が鳴る
  if (P.r) {   // 蜜室：倍率で余分に吸われた分を、部屋が、ごぼり……と飲みこむ（低く、左右に広い）
    sinkWater(rig, { start: t1 - 0.04, dur: 0.5 + 0.18 * s, gain: 0.2 + 0.05 * s, rate: 0.62, lp: 420 });
    for (const pan of [-0.75, 0.75]) clip(rig, { src: 'gurgle', start: t1, dur: 0.5 + 0.12 * s, from: 'any', even: true, rate: 0.6, rateTo: 0.42, gain: 0.09 + 0.02 * s, attack: 0.12, release: 0.3, lp: 620, lpTo: 300, pan });
  }
  if (s >= 2) {
    tone(rig, { type: 'sine', f0: 112, f1: s > 2 ? 40 : 50, start: t1 - 0.06, dur: 0.4 + 0.14 * s, gain: 0.22 + 0.02 * s, attack: 0.008 });   // どくん、と満ちる
    bloom(rig, { start: t1 - 0.02, dur: s > 2 ? 1.7 : 0.95, gain: s > 2 ? 0.06 : 0.042, notes: s > 2 ? CHORD : CHORD.slice(1, 4) });
  }
  if (s >= 2 || (s === 1 && Math.random() < 0.5)) voiceN(rig, { start: t1 + 0.1, dur: 0.2 + 0.07 * s, f: jit(VOICE[P.b ?? 1] ?? VOICE[1], 0.03), gain: 0.028 + 0.008 * s, shape: s > 2 ? 'u' : 'n' });
}

export const DRAIN_SYNTH = {
  drainPull(rig) {
    const P = rig.params ?? {};
    const s = step(P.s), n = step(P.n ?? 0), a = PITCH[P.a] ? P.a : 'all';
    const t0 = PULL_LATCH, L = pullLen(s, n) - t0;
    const p = PITCH[a] * (1 - 0.07 * n);          // 続けて吸われるほど、低く・深く
    const g = [0.32, 0.58, 0.54, 0.46][s] * (1 + (s < 2 ? 0.14 : 0.05) * n);   // 続けて吸われるほど、吸い上げのほうが、太くなっていく
    const each = (P.c ? [0.8, 0.8, 0.55, 0.66] : [1, 1, 0.86, 1])[s];   // 大きい段は、本数と長さで大きくなるので、1 本ずつは少し下げる
    place(rig, P.c ? { hp: 240, lp: 1150, steep: true, gain: each } : { gain: each }, (r) => {   // c：絶頂の瞬間。射精音の録音（1.25〜3.15 kHz）の下を通る
      latch(r, { a, soft: P.soft, gain: [1.15, 1.2, 1.1, 1.1][s] });
      place(r, { round: 0.5 }, (q) => roundPull(q, { start: t0, dur: L, gain: g, rate: 0.8 * p, up: 1.24 + 0.1 * s, top: 1500 + 130 * s, water: 0.7 + 0.12 * n }));   // 山を丸めて、太さだけを上げる
      // 引きずり出される、湿った粒
      grains(r, { src: 'suck', at: 'active', start: t0 + L * 0.2, dur: L * 0.7, count: 1 + (s > 0 ? 1 : 0) + (n > 1 ? 1 : 0), len: [0.09, 0.14], rate: [0.78 * p, p], gain: 0.5 * g, filter: 'lowpass', f: 2100, q: 0.7 });
      if (s >= 1) tone(r, { type: 'sine', f0: 74 * p, f1: (104 + 12 * s) * p, start: t0, dur: L, gain: 0.05 + 0.03 * s, attack: L * 0.6 });   // 体の奥から、引っぱられる
      if (s >= 2) for (const side of [-1, 1]) place(r, { round: 0.3, pan: 0.65 * side }, (q) => roundPull(q, { start: t0 + 0.03, dur: L * 0.95, gain: 0.62 * g, rate: (side < 0 ? 0.56 : 0.64) * p, up: 1.5, top: 1250, water: 0.5 }));   // 大きいほど太く：左右から、低めをもう 2 本
      if (n >= 3) for (let i = 0; i < 3; i++) roundPull(r, { start: t0 + L * (0.1 + 0.28 * i), dur: L * 0.27, gain: 0.55 * g, rate: 0.62 * p * (1 + 0.05 * i), up: 1.35, top: 1300, pan: i % 2 ? 0.35 : -0.35, water: 0 });   // いちばん深い所：じゅるっ、じゅるっ、と脈打つ
      if (s >= 1) popOff(r, { start: t0 + L, gain: 0.07 + 0.03 * s, pitch: p });   // ちゅぽっ：吸いきって、離れる
    });
  },

  drainTake(rig) { place(rig, { gain: [1, 1, 0.72, 0.73][step(rig.params?.s)] }, swallow); },   // 大きい段は、回数と和音で大きくなるので、ひとつずつは、少し下げる

  drainLose(rig) {
    const s = step(rig.params?.s);
    const L = DRAIN_LEN.lose[s];
    place(rig, { hp: 480 }, (r) => {
      shrivel(r, { start: 0.01, dur: Math.min(L, 0.8), gain: 0.06 });
      crumble(r, { start: 0.05, dur: L * 0.92, count: [2, 5, 10, 26][s], gain: 0.55 });
    });
    if (s >= 2 && !rig.params?.mute) sinkBell(rig, { start: 0.1, len: s > 2 ? 2 : 1.15, gain: s > 2 ? 0.16 : 0.1, rate: s > 2 ? 0.82 : 1.1, to: s > 2 ? 0.46 : 0.72 });   // 大きく失った：鐘がひとつ、低く沈む
  },

  drainLast(rig) {
    const a = PITCH[rig.params?.a] ? rig.params.a : 'all';
    const L = 0.95, land = 1.2;   // 敗北の波（はじめは 1.2 秒）・もう一度の抱きすくめ（1.4 秒）が続くので、2.8 秒までに言いきる
    latch(rig, { a, gain: 1.1 });
    place(rig, { round: 0.5 }, (q) => roundPull(q, { src: 'drinkLong', start: 0.06, dur: L - 0.02, gain: 0.62, rate: 0.66, up: 1.9, top: 1900, water: 0.8 }));
    for (const side of [-1, 1]) place(rig, { round: 0.3, pan: 0.7 * side }, (q) => roundPull(q, { start: 0.12, dur: L - 0.08, gain: 0.36, rate: side < 0 ? 0.52 : 0.6, up: 1.9, top: 1350, water: 0.6 }));
    grains(rig, { src: 'suck', at: 'active', start: 0.26, dur: 0.64, count: 3, len: [0.09, 0.14], rate: [0.72, 0.95], gain: 0.18, filter: 'lowpass', f: 2100, q: 0.7 });
    tone(rig, { type: 'sine', f0: 62, f1: 128, start: 0.1, dur: L - 0.06, gain: 0.16, attack: L * 0.7 });
    popOff(rig, { start: L + 0.02, gain: 0.2 });
    // ひと呼吸の静けさ → ごくん
    place(rig, { lp: 1000, round: 0.5 }, (r) => {
      gulpReal(r, { start: land, g: 1.6, k: 1 });
      tone(r, { type: 'triangle', f0: 176, f1: 62, start: land + 0.04, dur: 0.24, gain: 0.42, attack: 0.004 });
    });
    tone(rig, { type: 'sine', f0: 104, f1: 36, start: land + 0.2, dur: 0.75, gain: 0.36, attack: 0.01 });
    heartbeat(rig, { start: land + 0.22, gain: 0.5 });
    bloom(rig, { start: land + 0.24, dur: 1.2, gain: 0.066, notes: CHORD });
    voiceN(rig, { start: land + 0.5, dur: 0.42, f: 300, gain: 0.055, shape: 'u' });
    // 主人公の側：しぼんで、最後の粒がこぼれる（沈む鐘は、このあとの場面で、最後のノードを失ったとき。webWither）
    place(rig, { hp: 480 }, (r) => {
      shrivel(r, { start: land + 0.95, dur: 0.5, gain: 0.075 });
      crumble(r, { start: land + 1, dur: 0.55, count: 5, gain: 0.7 });
    });
  },

  manaPull(rig) {
    const k = step(rig.params?.k);
    const L = 0.4 + 0.12 * k, count = 4 + 2 * k;
    place(rig, { hp: 900, lp: 5200 }, (r) => {
      // 丸い水の粒が、だんだん詰まって、引かれていく
      clip(r, { src: 'bubbles', dur: L, from: 'any', even: true, rate: 1.7, rateTo: 2.4, gain: 0.3 + 0.03 * k, attack: L * 0.5, release: 0.07, hp: 800, lp: 3400 });
      for (let i = 0; i < count; i++) bubble(r, { start: L * Math.pow((i + 0.6 * Math.random()) / count, 0.6), f: jit(1500, 0.28), rise: 1.5, dur: 0.045, gain: 0.05 + 0.05 * (i / count) });
      // 届いて、ぽちょん。ガラスがひと粒、光る
      bubble(r, { start: L + 0.02, f: 1050, rise: 1.9, dur: 0.075, gain: 0.16 });
      bubble(r, { start: L + 0.075, f: 1650, rise: 1.5, dur: 0.05, gain: 0.07 });
      glass(r, { f: 2637, start: L + 0.04, dur: 0.5, gain: 0.03 + 0.004 * k });
    });
  }
};

// 絶頂の拍の①：部位ごとの吸い上げ（中身は visceralSynth.js のまま）。ほかの役の場所をあける：低い所は、②の「ごくっ」・鼓動・絶頂の瞬間のうねり（climaxStart）／2 kHz のまわりは、射精音の録音
for (const [id, hp] of [['climaxDrainSuck', 240], ['climaxDrainSmother', 240], ['climaxDrainGrind', 240], ['climaxDrainMilk', 240], ['climaxDrainPound', 170]]) {
  DRAIN_SYNTH[id] = (rig) => place(rig, { hp, dip: 2000, gain: 1.6 }, VISCERAL_SYNTH[id]);
}
