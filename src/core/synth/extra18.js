// File: src/core/synth/extra18.js
// 合成音（core/enemySynth.js）：追加の 18 体
import { syllables, vib, tone, heartbeat, noise, chime, sparkle, boing, glass, breath, hum } from '../synthParts.js';

export const EXTRA18_SYNTH = {
  // ---- 追加18体・前半8体 ----
  // メイドたちの声がそろう（「せー、の……♡」）：三つの声が少しずつずれて重なる
  maidChorus(rig) {
    // 2026-12-29：声の代わりにしていた合成音を、口の形のあるハミング（三人ぶん）に
    [0, 0.05, 0.1].forEach((d, i) => syllables(rig, { start: d, count: 3, f0: 2200 + i * 300, gain: 0.05 }));
    [262, 330, 392].forEach((f, i) => hum(rig, { start: 0.2 + 0.015 * i, dur: 0.75, f, bend: 0.96, gain: 0.026, shape: i === 1 ? 'a' : 'u', breathy: 0.8 }));
    tone(rig, { type: 'triangle', f0: 1700, f1: 900, start: 0.02, dur: 0.035, gain: 0.06, attack: 0.001 });
    heartbeat(rig, { start: 0.45, gain: 0.4 });
  },
  // ヤンデレの囁き：低く湿った吐息と、遅れて来る鼓動
  yandereWhisper(rig) {
    noise(rig, { filter: 'bandpass', f0: 900, f1: 600, q: 2.2, dur: 0.6, gain: 0.12, attack: 0.25 });
    vib(rig, { type: 'sine', f0: 247, f1: 220, start: 0.1, dur: 0.7, gain: 0.07, attack: 0.3, vibHz: 4, vibDepth: 5 });
    heartbeat(rig, { start: 0.55, gain: 0.55 });
    heartbeat(rig, { start: 0.85, gain: 0.45 });
  },
  // 錠がかかる：かちり、と甘い鈴
  lockClick(rig) {
    tone(rig, { type: 'square', f0: 2400, f1: 1200, dur: 0.025, gain: 0.07, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 320, f1: 160, start: 0.03, dur: 0.12, gain: 0.2, attack: 0.002 });
    chime(rig, { f: 1175, start: 0.12, dur: 0.6, gain: 0.06 });
  },
  // ティーカップがかちんと鳴る（メイドのご奉仕）
  teacupClink(rig) {
    for (const [t, g] of [[0, 0.08], [0.09, 0.045]]) glass(rig, { f: 2637, start: t, dur: 0.34, gain: g });
    noise(rig, { filter: 'highpass', f0: 4200, f1: 3000, start: 0, dur: 0.02, gain: 0.12, attack: 0.001 });
    sparkle(rig, { start: 0.15, gain: 0.04 });
  },
  // キョンシーの跳ねる音（ぴょん）
  jiangshiHop(rig) {
    boing(rig, { f0: 420, f1: 240, dur: 0.25, gain: 0.14 });
    tone(rig, { type: 'triangle', f0: 140, f1: 70, start: 0.2, dur: 0.1, gain: 0.18, attack: 0.002 });
  },
  // お札がぺたりと貼られる
  talismanSlap(rig) {
    noise(rig, { f0: 2200, f1: 800, q: 1.2, dur: 0.08, gain: 0.18, attack: 0.002 });
    tone(rig, { type: 'sine', f0: 660, f1: 880, start: 0.06, dur: 0.4, gain: 0.07, attack: 0.05 });
    chime(rig, { f: 1568, start: 0.12, dur: 0.6, gain: 0.05 });
  },
  // しょんぼりした溜め息（甘えた鼻声）
  sulkySigh(rig) {
    vib(rig, { type: 'triangle', f0: 523, f1: 349, dur: 0.6, gain: 0.08, attack: 0.08, vibHz: 7, vibDepth: 10 });
    noise(rig, { filter: 'bandpass', f0: 1400, f1: 700, q: 1.8, dur: 0.5, gain: 0.06, attack: 0.15 });
  },
  // 無表情サキュバス：時計の針のように冷たく刻む
  coldTick(rig) {
    for (let i = 0; i < 3; i++) tone(rig, { type: 'square', f0: 1800, f1: 1700, start: i * 0.18, dur: 0.02, gain: 0.05, attack: 0.001 });
    tone(rig, { type: 'sine', f0: 196, f1: 196, start: 0.05, dur: 0.6, gain: 0.05, attack: 0.2 });
  },
  // 「ぜろ。」：低く落ちる一打
  zeroDrop(rig) {
    tone(rig, { type: 'triangle', f0: 220, f1: 55, dur: 0.5, gain: 0.4, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 600, f1: 120, dur: 0.4, gain: 0.15, attack: 0.005 });
    chime(rig, { f: 988, start: 0.3, dur: 0.9, gain: 0.05 });
  },
  // 猫の喉鳴らし（ごろごろ）
  catPurr(rig) {
    vib(rig, { type: 'sawtooth', f0: 55, f1: 50, dur: 0.7, gain: 0.05, attack: 0.15, vibHz: 24, vibDepth: 8 });
    noise(rig, { filter: 'lowpass', f0: 300, f1: 200, dur: 0.7, gain: 0.08, attack: 0.15 });
    chime(rig, { f: 1760, start: 0.3, dur: 0.5, gain: 0.04 });
  },
  // 「ふ～っ……♡」と吹きかける吐息
  catBreath(rig) {
    noise(rig, { filter: 'bandpass', f0: 1600, f1: 900, q: 1.4, dur: 0.7, gain: 0.14, attack: 0.3 });
    hum(rig, { start: 0.22, dur: 0.5, f: 311, bend: 0.86, gain: 0.045, shape: 'n', breathy: 1 });   // 2026-12-29：合成音をやめて、のどの奥の甘え声に
    breath(rig, { start: 0.5, dur: 0.36, gain: 0.05, mouth: 0.4 });
  },
  // ---- 追加18体・後半10体 ----
  // 王家の鈴：澄んだ高い鐘が、静かに重なる
  royalBell(rig) {
    // 2026-12-22：手に持った呼び鈴。同じ高さで、ちりちりちりん
    for (let i = 0; i < 6; i++) glass(rig, { f: 2090, start: i * 0.062, dur: i === 5 ? 0.9 : 0.22, gain: i === 5 ? 0.075 : 0.05 });
  },
  // アイドルのきらめき
  idolSparkle(rig) {
    sparkle(rig, { count: 5, base: 2349, gain: 0.06 });
    chime(rig, { f: 1568, start: 0.08, dur: 0.6, gain: 0.06 });
    tone(rig, { type: 'triangle', f0: 880, f1: 1320, dur: 0.15, gain: 0.06, attack: 0.01 });
  },
  // ハート型のビーム：きゅいーんと伸びて、ぽわん
  heartBeam(rig) {
    // 2026-12-29：ふるえながら上がる合成音をやめて、熱い空気が押し寄せる音に
    noise(rig, { f0: 700, f1: 2800, q: 1.4, dur: 0.45, gain: 0.13, attack: 0.16 });
    noise(rig, { filter: 'lowpass', f0: 260, f1: 620, q: 1.3, dur: 0.46, gain: 0.14, attack: 0.3 });
    breath(rig, { start: 0.32, dur: 0.5, gain: 0.07, mouth: 0.5 });
    chime(rig, { f: 1760, start: 0.4, dur: 0.7, gain: 0.06 });
    heartbeat(rig, { start: 0.5, gain: 0.4 });
  },
  // サキュバスの吸精：低く長く吸い込む
  succubusSuck(rig) {
    noise(rig, { filter: 'bandpass', f0: 400, f1: 1600, q: 3, dur: 0.9, gain: 0.18, attack: 0.4 });
    vib(rig, { type: 'sine', f0: 110, f1: 220, dur: 0.9, gain: 0.12, attack: 0.3, vibHz: 6, vibDepth: 10 });
    heartbeat(rig, { start: 0.6, gain: 0.5 });
  }
};
