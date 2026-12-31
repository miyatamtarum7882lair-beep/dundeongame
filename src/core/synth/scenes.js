// File: src/core/synth/scenes.js
// 場面の区切りの音（2026-12-31。docs/se-master.md「足した音」）。音が無かった所・別の場面の音を使い回していた所だけ
//   manaEmpty 魔力が足りない・manaBack 魔力がもどる／petalLay 花びらの道が開く・petalSink 沈む（水の都）
//   bossPresence ボスのそばへ来た・stairsRise 倒して階段が現れた・nightFall 夜になった・castleGate 淫魔城の門が開いた・dreamSink 夢は、まだ続く
//   決まり：録音の部品（水・泡・鼓動・唇）を芯にする。息・布の擦れ・風は、入れない（利用者が聞き比べで決めた）。和音は 1 度に開くだけ（順に並べない）。rig.params と乱数だけで決める（作り置きのため）
import { tone, noise, heartbeat, clip, glass, grains, mallet, pad, bubble } from '../synthParts.js';
import { undertow } from './real.js';
import { sinkWater } from './drainParts.js';
import { jit } from './parts.js';

/** 重い物が、こすれて動く：ごごご……（だんだん強く） */
function rumble(rig, { start = 0, dur, gain }) {
  undertow(rig, { start, dur, gain, rate: 0.45, lp: 420 });
  const n = Math.round(dur / 0.09);
  for (let i = 0; i < n; i++) noise(rig, { filter: 'bandpass', f0: jit(260, 0.3), f1: jit(180, 0.2), q: 1.2, start: start + (dur * (i + 0.7 * Math.random())) / n, dur: 0.11, gain: gain * (0.5 + 0.7 * (i / n)) * jit(1, 0.3), attack: 0.03 });
}
/** 重い物が、はまる：ごとん */
function thunk(rig, { start, gain }) {
  tone(rig, { type: 'triangle', f0: 128, f1: 46, start, dur: 0.24, gain, attack: 0.002 });
  noise(rig, { filter: 'lowpass', f0: 1500, f1: 180, q: 0.8, start, dur: 0.12, gain: gain * 0.9, attack: 0.001 });
}
/** 和音が、1 度に開く */
const chord = (rig, notes, o) => { for (const [f, g] of notes) pad(rig, { f, gain: g, ...o }); };

export const SCENE_SYNTH = {
  /** 魔力が足りない：ぽこ……と、光が集まらずに、ほどける */
  manaEmpty(rig) {
    clip(rig, { src: 'bubbles', dur: 0.24, from: 'any', even: true, rate: 1.9, rateTo: 0.9, gain: 0.42, attack: 0.02, release: 0.16, hp: 500, lp: 3000 });
    bubble(rig, { start: 0.02, f: 900, rise: 0.55, dur: 0.09, gain: 0.12 });
    mallet(rig, { f: 370, start: 0.13, dur: 0.1, gain: 0.09 });
  },
  /** 魔力がもどる：水の粒が、胸へ集まって、ぽう、と灯る */
  manaBack(rig) {
    clip(rig, { src: 'bubbles', dur: 0.4, from: 'any', even: true, rate: 1.4, rateTo: 2.1, gain: 0.46, attack: 0.3, release: 0.07, hp: 700, lp: 3800 });
    undertow(rig, { dur: 0.4, gain: 0.14, rate: 0.9, lp: 900 });
    for (const f of [880, 1318.5]) glass(rig, { f, start: 0.36, dur: 0.75, gain: 0.06 });
    pad(rig, { f: 440, start: 0.34, dur: 0.6, gain: 0.055, attack: 0.05 });
  },

  /** 花びらの道が開く：岸から順に、ぽ、ぽ、ぽ……と花が開いて、水が揺れる。n：花の数 */
  petalLay(rig) {
    const n = Math.max(2, Math.min(6, Math.round(rig.params?.n ?? 3)));
    for (let i = 0; i < n; i++) {
      const t = 0.16 * i;
      bubble(rig, { start: t, f: jit(640, 0.04), rise: 1.6, dur: 0.07, gain: 0.17 });
      grains(rig, { src: 'kiss', start: t + 0.015, dur: 0.01, count: 1, len: [0.07, 0.11], rate: [0.5, 0.62], gain: 0.28, filter: 'lowpass', f: 1300, q: 0.7 });   // 花びらが、やわらかく開く
    }
    const end = 0.16 * (n - 1);
    clip(rig, { src: 'gurgle', dur: end + 0.5, from: 'any', even: true, rate: 1.1, gain: 0.16, attack: 0.1, release: 0.4, lp: 1600 });
    chord(rig, [[415.3, 0.055], [622.3, 0.055]], { start: end + 0.04, dur: 0.8, attack: 0.08 });   // さいごの花が開いて、道になる
  },
  /** 花びらの道が沈む：花が閉じて、こぽこぽと、水の下へ */
  petalSink(rig) {
    grains(rig, { src: 'kiss', dur: 0.12, count: 2, len: [0.08, 0.12], rate: [0.42, 0.55], gain: 0.3, filter: 'lowpass', f: 1200, q: 0.7 });
    sinkWater(rig, { start: 0.08, dur: 0.98, gain: 0.24, rate: 0.95, lp: 900 });
    clip(rig, { src: 'bubbles', start: 0.2, dur: 0.85, from: 'any', even: true, rate: 1.2, rateTo: 0.6, gain: 0.32, attack: 0.08, release: 0.6, lp: 2400 });
    bubble(rig, { start: 0.98, f: 420, rise: 1.5, dur: 0.09, gain: 0.12 });
  },

  /** ボスのそばへ来た：重い鼓動がふたつ。低い和音が、ゆっくりふくらむ */
  bossPresence(rig) {
    heartbeat(rig, { gain: 0.66 });
    heartbeat(rig, { start: 0.95, gain: 0.8 });
    tone(rig, { type: 'sine', f0: 62, f1: 52, start: 0.02, dur: 1.9, gain: 0.22, attack: 0.5 });
    chord(rig, [[138.6, 0.14], [207.7, 0.14], [329.6, 0.12], [415.3, 0.1]], { start: 0.15, dur: 2.1, attack: 0.9 });
    undertow(rig, { start: 0.15, dur: 1.8, gain: 0.16, rate: 0.5, lp: 420 });
  },
  /** ボスを倒した所に、出口の階段が現れた：石が、ごごご……とせり上がって、ごとん。光が差す */
  stairsRise(rig) {
    rumble(rig, { dur: 0.85, gain: 0.34 });
    thunk(rig, { start: 0.88, gain: 0.5 });
    for (const f of [523.3, 784, 1046.5]) glass(rig, { f, start: 0.98, dur: 1.2, gain: 0.055 });
    chord(rig, [[261.6, 0.065], [392, 0.065]], { start: 0.96, dur: 1.2, attack: 0.06 });
  },
  /** 夜になった：低いうなりが沈んで、灯りが、じじっ……ぽっ、とともる */
  nightFall(rig) {
    sinkWater(rig, { dur: 1.2, gain: 0.22, rate: 0.6, lp: 420 });
    for (const [f, g] of [[220, 0.1], [329.6, 0.07]]) tone(rig, { type: 'triangle', f0: f, f1: f * 0.667, start: 0.02, dur: 1.25, gain: g, attack: 0.3 });   // 明るさが、ゆっくり下りていく（1 度に）
    for (let i = 0; i < 6; i++) noise(rig, { filter: 'bandpass', f0: jit(1900, 0.1), q: 7, start: 0.92 + 0.045 * i * jit(1, 0.3), dur: 0.02, gain: 0.15, attack: 0.001 });   // じじっ
    noise(rig, { filter: 'bandpass', f0: 900, f1: 420, q: 1.4, start: 1.22, dur: 0.09, gain: 0.3, attack: 0.002 });   // ぽっ
    chord(rig, [[146.8, 0.1], [220, 0.08], [349.2, 0.06], [523.3, 0.03]], { start: 1.22, dur: 1.5, attack: 0.12 });
  },
  /** 淫魔城の門が開いた：かんぬきが外れて、重い扉が、ぎいい……と開き、中から、甘い和音と鼓動があふれる */
  castleGate(rig) {
    thunk(rig, { start: 0, gain: 0.55 });
    for (const [k, g] of [[1, 0.09], [2.76, 0.05]]) tone(rig, { type: 'sine', f0: 311 * k, start: 0.01, dur: 0.35, gain: g, attack: 0.001 });
    rumble(rig, { start: 0.22, dur: 1.15, gain: 0.32 });
    for (let i = 0, t = 0.3; i < 8; i++, t += 0.07 + 0.1 * Math.random()) noise(rig, { filter: 'bandpass', f0: jit(600 + 40 * i, 0.12), q: 22, start: t, dur: 0.08 + 0.1 * Math.random(), gain: 0.2 * jit(1, 0.4), attack: 0.03 });   // ちょうつがい（間を、そろえない）
    undertow(rig, { start: 0.9, dur: 1.4, gain: 0.2, rate: 0.6, toLow: true, lp: 600 });
    chord(rig, [[138.6, 0.095], [207.7, 0.085], [277.2, 0.07], [349.2, 0.06]], { start: 1.4, dur: 1.6, attack: 0.25 });
    heartbeat(rig, { start: 1.5, gain: 0.5 });
    heartbeat(rig, { start: 2.2, gain: 0.4 });
  },
  /** 城を抜けても、夢は続く：甘い和音が、ゆっくり沈みながら、遠くなっていく */
  dreamSink(rig) {
    for (const [f, g] of [[277.2, 0.09], [349.2, 0.075], [523.3, 0.05]]) for (const d of [0.997, 1.003]) tone(rig, { type: 'triangle', f0: f * d, f1: f * d * 0.84, start: 0.05, dur: 2.5, gain: g, attack: 0.5 });
    undertow(rig, { start: 0.2, dur: 2, gain: 0.16, rate: 0.5, toLow: true, lp: 600 });
    heartbeat(rig, { start: 0.9, gain: 0.3 });
  }
};
