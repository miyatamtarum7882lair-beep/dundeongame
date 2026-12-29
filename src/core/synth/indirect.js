// File: src/core/synth/indirect.js
// 合成音：直接は攻めない技（分身・入れ替わり・領域・結界・仕掛け・呼び寄せ・構え・祝福。2026-12-29。battle/combatIndirect.js）
//   攻める技と、耳でも聞き分けられるように：吸う音・肌の音・鼓動は使わない。風・布・空気・細かい粒でできている。
//   音程のある音は、どれも 2 つまで（docs/se-master.md：敵の側の音で、音程のある音を 3 つ以上並べない）
import { noise, tone, chime, breath, whoosh } from '../synthParts.js';
import { roomTail, jit } from './parts.js';

export const INDIRECT_SYNTH = {
  // 入れ替わり・すり抜け：足もとで、くるりと回る風（行って、返ってくる）
  swapSpin(rig) {
    whoosh(rig, { dur: 0.26, f0: 420, f1: 1700, gain: 0.234, q: 1.6 });
    whoosh(rig, { start: 0.2, dur: 0.3, f0: 1900, f1: 520, gain: 0.216, q: 1.4 });
    noise(rig, { filter: 'highpass', f0: 3800, f1: 2600, q: 0.7, start: 0.12, dur: 0.22, gain: 0.054, attack: 0.08 });   // 布のはためき
    noise(rig, { filter: 'lowpass', f0: 260, f1: 120, q: 0.9, start: 0.42, dur: 0.12, gain: 0.216, attack: 0.01 });       // 足が、床につく
  },
  // 領域の前ぶれ：床の下から、空気がふくらんでくる（params.big：最上位技）
  domainSwell(rig) {
    const big = rig.params?.big ? 1 : 0, len = 0.75 + 0.25 * big;
    noise(rig, { filter: 'lowpass', f0: 90, f1: 420, q: 1.1, dur: len, gain: 0.2 + 0.05 * big, attack: len * 0.8 });
    noise(rig, { filter: 'bandpass', f0: 500, f1: 1900, q: 1.1, start: 0.12, dur: len - 0.1, gain: 0.05, attack: len * 0.7 });
    tone(rig, { type: 'sine', f0: 58, f1: 86, dur: len, gain: 0.07 + 0.02 * big, attack: len * 0.7 });
  },
  // 領域が開く：やわらかい低い一打と、床を外へ広がっていく空気。最後に、澄んだ余韻がひとつ
  domainBloom(rig) {
    const big = rig.params?.big ? 1 : 0;
    tone(rig, { type: 'sine', f0: 96 - 14 * big, f1: 44, dur: 0.55 + 0.2 * big, gain: 0.2 + 0.04 * big, attack: 0.012 });
    noise(rig, { filter: 'lowpass', f0: 520, f1: 120, q: 0.8, dur: 0.32, gain: 0.18, attack: 0.01 });
    noise(rig, { filter: 'bandpass', f0: 900, f1: 2600, q: 0.8, start: 0.05, dur: 0.8 + 0.3 * big, gain: 0.07, attack: 0.3 });   // 輪が、外へ走る
    noise(rig, { filter: 'highpass', f0: 5200, f1: 3400, q: 0.6, start: 0.3, dur: 0.9, gain: 0.018, attack: 0.35 });
    chime(rig, { f: 392, start: 0.42, dur: 1.2, gain: 0.035, bright: 0.7 });
    roomTail(rig, 0.6, 0.035, 0.6);
  },
  // 仕掛け：指先に、細かい粒がさらさらと集まる
  placeGather(rig) {
    for (let i = 0; i < 9; i++) {
      const u = i / 8;
      noise(rig, { filter: 'bandpass', f0: jit(3000 + 1700 * u, 0.2), f1: 2600, q: 5, start: 0.06 * i + 0.02 * Math.random(), dur: 0.03 + 0.02 * u, gain: 0.09 + 0.105 * u, attack: 0.004 });
    }
    noise(rig, { filter: 'bandpass', f0: 1100, f1: 2400, q: 1.2, dur: 0.6, gain: 0.09, attack: 0.45 });
  },
  // 仕掛けが、床に落ちる：ぽとっ（やわらかい物が、床に落ちて、少し沈む）
  placeDrop(rig) {
    noise(rig, { filter: 'lowpass', f0: 640, f1: 170, q: 1.1, dur: 0.09, gain: 0.416, attack: 0.002 });
    tone(rig, { type: 'sine', f0: jit(170, 0.06), f1: 82, dur: 0.1, gain: 0.208, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 1500, q: 1.4, start: 0.035, dur: 0.1, gain: 0.056, attack: 0.01 });
  },
  // 構え：衣がすれて、しん……と息を整える
  stanceHush(rig) {
    noise(rig, { filter: 'bandpass', f0: 1700, f1: 3100, q: 0.9, dur: 0.2, gain: 0.147, attack: 0.07 });
    noise(rig, { filter: 'bandpass', f0: 2700, f1: 1400, q: 0.9, start: 0.16, dur: 0.24, gain: 0.116, attack: 0.08 });
    breath(rig, { start: 0.22, dur: 0.6, gain: 0.147, inhale: true, mouth: 0.25 });
  },
  // 祝福：上から、やわらかい光がふりそそぐ（空気と、鐘がひとつ）
  blessFall(rig) {
    noise(rig, { filter: 'bandpass', f0: 4200, f1: 1500, q: 0.8, dur: 1.1, gain: 0.063, attack: 0.35 });
    noise(rig, { filter: 'highpass', f0: 6000, f1: 3600, q: 0.6, start: 0.1, dur: 0.9, gain: 0.022, attack: 0.3 });
    chime(rig, { f: 523, start: 0.45, dur: 1.4, gain: 0.063, bright: 0.8 });
    roomTail(rig, 0.6, 0.03, 0.6);
  },
  // 分身がそろう：あちこちで、ふっ……と同じ息（どれが本物か、分からない）
  cloneChorus(rig) {
    for (let i = 0; i < 4; i++) {
      const t = 0.075 * i + 0.02 * Math.random();
      noise(rig, { filter: 'bandpass', f0: jit(900, 0.2), f1: 360, q: 1.1, start: t, dur: 0.16, gain: 0.152 - 0.023 * i, attack: 0.02 });
      breath(rig, { start: t + 0.03, dur: 0.24, gain: 0.095, mouth: 0.4 });
    }
  }
};
