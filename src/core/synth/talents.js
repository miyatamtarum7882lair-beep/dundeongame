// File: src/core/synth/talents.js
// 素質が働いた音（2026-12-31。data/girlTalents.js・docs/se-master.md「素質の音」）。蜜室の効き目で、同じ名前の物も同じ音（docs/girl-domains.md）
//   なぜ：前は、14 の素質のうち「立ちなおる」しか音が無く、何が起きたのか、耳では分からなかった
//   作らない 2 つ：「魔力も吸う」は manaPull が、「みんなを呼ぶ」は callGirl（声の輪）が、もう鳴っている
//   決まり：0.2〜0.8 秒・手ざわりで聞き分ける。いちばん大事なのは吸われる音（core/drainSynth.js）なので、
//     吸ったすぐあとに働く物（mend・share・again・pluck）は 1.2 kHz より上で、小さくきらっと。高さのちがう音は、順に並べない
//   息・布の擦れ・風は、入れない（利用者が聞き比べで決めた）。録音の部品（唇・水・泡・鼓動・吸いこむ）を芯にする。rig.params と乱数だけで決める（作り置きのため）
import { tone, noise, bubble, heartbeat, clip, grains, glass, mallet, pluck, pad } from '../synthParts.js';
import { place, roundPull } from './drainParts.js';
import { jit } from './parts.js';

/** 唇・手のひら・足の裏が、ひとつ：ぴたっ（rate が高いほど、小さく軽い。lp：これより上を切る） */
const pat = (rig, start, rate, gain, lp = 3200) => grains(rig, { src: 'smack', start, dur: 0.004, count: 1, len: [0.05, 0.08], rate: [rate * 0.94, rate * 1.06], gain, filter: 'lowpass', f: lp, q: 0.7 });
/** 丸い水の粒：ぽこぽこ、と集まる */
const beads = (rig, { start = 0, dur, rate, gain, hp = 900 }) => clip(rig, { src: 'bubbles', start, dur, from: 'any', even: true, rate, rateTo: rate * 1.2, gain, attack: dur * 0.2, release: dur * 0.55, hp, lp: 3800 });

export const TALENT_SYNTH = {
  /** 速く動く：たたっ、たっ（裸足の、速い足どり） */
  talSwift(rig) {
    for (const [t, g] of [[0, 0.7], [0.075, 0.85], [0.165, 1]]) {
      pat(rig, t, 0.95, 0.5 * g, 2400);
      noise(rig, { filter: 'bandpass', f0: jit(900), f1: 420, q: 1.8, start: t, dur: 0.035, gain: 0.3 * g, attack: 0.001 });
    }
  },
  /** 離れても触れてくる：むにゅーっと伸びて、ぴたっ */
  talReach(rig) {
    roundPull(rig, { dur: 0.34, gain: 0.2, rate: 0.8, up: 1.9, top: 1900, pan: -0.35, water: 0.5 });
    noise(rig, { filter: 'bandpass', f0: jit(420), f1: 980, q: 9, dur: 0.34, gain: 0.26, attack: 0.24 });
    pat(rig, 0.345, 1.1, 0.42);
  },
  /** ほどきにくい：ぎゅうう……きしっ、と締まる */
  talHold(rig) {
    noise(rig, { filter: 'bandpass', f0: jit(430), f1: 800, q: 8, dur: 0.36, gain: 0.42, attack: 0.18 });
    grains(rig, { src: 'kiss', start: 0.05, dur: 0.28, count: 3, len: [0.06, 0.1], rate: [0.36, 0.5], gain: 0.2, filter: 'lowpass', f: 1200, q: 0.8 });
    for (let i = 0; i < 5; i++) noise(rig, { filter: 'bandpass', f0: jit(1350, 0.14), q: 17, start: 0.06 + 0.055 * i, dur: 0.03, gain: 0.13 + 0.02 * i, attack: 0.005 });
    tone(rig, { type: 'triangle', f0: 156, f1: 104, start: 0.33, dur: 0.12, gain: 0.26, attack: 0.004 });
  },
  /** 傷がふさがる：とくん……ほわっ（吸った分が、その子に満ちる） */
  talMend(rig) {
    place(rig, { hp: 700 }, (r) => { for (const [t, f] of [[0, 1250], [0.06, 1500], [0.12, 1350]]) bubble(r, { start: t, f: jit(f, 0.12), rise: 1.5, dur: 0.05, gain: 0.09 }); });
    beads(rig, { start: 0.08, dur: 0.42, rate: 1.7, gain: 0.26, hp: 1100 });
    for (const f of [1661, 2217]) glass(rig, { f, start: 0.17, dur: 0.6, gain: 0.042 });
  },
  /** 攻撃が通りにくい：ぽふっ……と、柔らかく受け止める */
  talGuard(rig) {
    noise(rig, { filter: 'lowpass', f0: 900, f1: 220, q: 0.8, dur: 0.15, gain: 0.5, attack: 0.004 });
    pat(rig, 0.004, 0.5, 0.4, 1100);
    for (const f of [330, 495]) mallet(rig, { f, start: 0.012, dur: 0.34, gain: 0.12 });
    glass(rig, { f: 1320, start: 0.012, dur: 0.4, gain: 0.02 });
  },
  /** よけられない：左、右、と回りこんで、とんっ */
  talSure(rig) {
    for (const [t, pan, g] of [[0, -0.75, 0.8], [0.12, 0.75, 0.9]]) place(rig, { pan }, (r) => { pat(r, t, 0.9, 0.34 * g, 2200); noise(r, { filter: 'bandpass', f0: jit(1000), f1: 480, q: 1.8, start: t, dur: 0.03, gain: 0.2 * g, attack: 0.001 }); });
    pat(rig, 0.27, 0.8, 0.4, 2600);
    tone(rig, { type: 'triangle', f0: 300, f1: 150, start: 0.27, dur: 0.09, gain: 0.26, attack: 0.002 });
  },
  /** こぼれを集める：ちゅるるっ、と手もとへ */
  talGather(rig) {
    roundPull(rig, { dur: 0.22, gain: 0.2, rate: 1.15, up: 1.4, top: 2600, water: 0.4 });
    for (let i = 0; i < 5; i++) bubble(rig, { start: 0.2 * Math.pow((i + 0.5 * Math.random()) / 5, 0.7), f: jit(1300, 0.25), rise: 1.6, dur: 0.04, gain: 0.05 + 0.012 * i });
    pat(rig, 0.24, 1.2, 0.34);
  },
  /** 濃くなっていく：どくん……ぐつぐつ、と熱い */
  talHeat(rig) {
    heartbeat(rig, { gain: 0.34 });
    clip(rig, { src: 'bubbles', start: 0.08, dur: 0.5, from: 'any', even: true, rate: 0.7, gain: 0.34, attack: 0.14, release: 0.28, lp: 1300 });
    noise(rig, { filter: 'lowpass', f0: 380, f1: 760, q: 1.4, dur: 0.5, gain: 0.12, attack: 0.28 });
  },
  /** つづけざま：とん、とんっ（同じ所を、もう一回） */
  talAgain(rig) {
    for (const [t, g] of [[0, 0.8], [0.15, 1]]) {
      pat(rig, t, 1.35, 0.6 * g);
      mallet(rig, { f: 1661, start: t + 0.004, dur: 0.16, gain: 0.12 * g });
    }
  },
  /** 立ちなおる：どくん……どくんっ、と満ちて、起きあがる */
  talRise(rig) {
    heartbeat(rig, { gain: 0.42 });
    heartbeat(rig, { start: 0.46, gain: 0.62 });
    roundPull(rig, { start: 0.2, dur: 0.6, gain: 0.16, rate: 0.7, up: 1.6, top: 1500, water: 1 });
    tone(rig, { type: 'sine', f0: 66, f1: 132, start: 0.26, dur: 0.56, gain: 0.16, attack: 0.4 });
    for (const f of [277.2, 415.3, 554.4]) pad(rig, { f, start: 0.8, dur: 0.85, gain: 0.055, attack: 0.03 });
    beads(rig, { start: 0.78, dur: 0.5, rate: 1.5, gain: 0.22 });
  },
  /** おすそわけ：ぽろん、と粒がこぼれて、左右の子へ */
  talShare(rig) {
    glass(rig, { f: 2217, start: 0.02, dur: 0.5, gain: 0.045 });
    for (const [t, pan] of [[0.06, -0.75], [0.2, 0.75]]) place(rig, { pan, hp: 800 }, (r) => {
      beads(r, { start: t, dur: 0.26, rate: 1.6, gain: 0.24, hp: 1000 });
      bubble(r, { start: t + 0.2, f: 1400, rise: 1.7, dur: 0.06, gain: 0.12 });
    });
  },
  /** もうひと粒：ぷちっ、と摘みとる */
  talPluck(rig) {
    pat(rig, 0, 1.5, 0.6);
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 1300, q: 3, start: 0.004, dur: 0.025, gain: 0.45, attack: 0.001 });
    pluck(rig, { f: 1661, start: 0.02, dur: 0.34, gain: 0.15 });
  }
};
