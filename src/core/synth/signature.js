// File: src/core/synth/signature.js
// 合成音（core/enemySynth.js）：看板の攻めと、大量に吸われる・重い衝撃
import { whoosh, chime, tone, noise, boing, sparkle, vib, syllables, heartbeat } from '../synthParts.js';

export const SIGNATURE_SYNTH = {
  // ---- 看板の攻め（battle/combatSignature.js）----
  // 予告が刻まれた：きゅいん、と床に光が走って、小さな鈴が二つ
  sigMark(rig) {
    whoosh(rig, { dur: 0.22, f0: 900, f1: 3200, gain: 0.12, q: 2 });
    chime(rig, { f: 1568, start: 0.12, dur: 0.5, gain: 0.07, bright: 1.3 });
    chime(rig, { f: 2093, start: 0.2, dur: 0.5, gain: 0.06, bright: 1.3 });
  },
  // 予告が弾けた：ぽんっと甘く弾けて、ハートの粒が散る
  sigStrike(rig) {
    tone(rig, { type: 'sine', f0: 240, f1: 70, dur: 0.22, gain: 0.4, attack: 0.003 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 900, q: 2, dur: 0.18, gain: 0.18, attack: 0.002 });
    boing(rig, { start: 0.03, f0: 520, f1: 300, dur: 0.22, gain: 0.1 });
    sparkle(rig, { start: 0.08, count: 5, spread: 0.25, base: 1976, gain: 0.04 });
  },
  // ぬるぬる床で滑る：にゅるっ
  sigSlide(rig) {
    noise(rig, { filter: 'bandpass', f0: 500, f1: 1800, q: 7, dur: 0.32, gain: 0.2, attack: 0.03 });
    tone(rig, { type: 'triangle', f0: 380, f1: 820, dur: 0.28, gain: 0.08, attack: 0.02 });
  },
  // 部屋が暗くなる：ふっと灯が消えて、低いうなり
  sigDark(rig) {
    whoosh(rig, { dur: 0.4, f0: 2400, f1: 300, gain: 0.16, q: 1 });
    vib(rig, { type: 'sawtooth', f0: 55, f1: 48, start: 0.2, dur: 1.2, gain: 0.08, attack: 0.3, vibHz: 4, vibDepth: 3 });
    chime(rig, { f: 311, start: 0.35, dur: 1.2, gain: 0.05, bright: 0.8 });
  },
  // 絶頂の宣言：ささやきと、鼓動と、妖しい鐘
  sigDeclare(rig) {
    syllables(rig, { count: 6, gap: 0.09, f0: 3000, spread: 700, q: 4, gain: 0.08 });
    heartbeat(rig, { start: 0.45, gain: 0.55 });
    [622, 740, 932].forEach((f, i) => chime(rig, { f, start: 0.5 + i * 0.08, dur: 1.2, gain: 0.07, bright: 1.1 }));
  },
  // 宣言の残りが減った：どくん（高まるほど強く）
  sigTick(rig) {
    heartbeat(rig, { gain: 0.6 });
    chime(rig, { f: 1245, start: 0.06, dur: 0.5, gain: 0.05, bright: 1.2 });
  },
  // もう一度、寸止め（2026-12-22）：のぼりつめていく音が、頂上の手前で、ぷつっと切れる。間をおいて、どくん。意地悪な鈴
  edgeAgain(rig) {
    noise(rig, { filter: 'bandpass', f0: 400, f1: 2600, q: 5, dur: 0.34, gain: 0.22, attack: 0.26 });
    tone(rig, { type: 'triangle', f0: 330, f1: 880, dur: 0.34, gain: 0.1, attack: 0.24 });
    tone(rig, { type: 'sine', f0: 880, f1: 196, start: 0.35, dur: 0.16, gain: 0.12, attack: 0.003 });
    heartbeat(rig, { start: 0.62, gain: 0.6 });
    [1175, 988].forEach((f, i) => chime(rig, { f, start: 0.7 + i * 0.13, dur: 0.7, gain: 0.055, bright: 1.1 }));
  },
  // 宣言どおり：吸い上げのうねりが一気に上がって、鐘が降る
  sigDeclareFire(rig) {
    noise(rig, { filter: 'bandpass', f0: 200, f1: 2400, q: 3, dur: 0.9, gain: 0.3, attack: 0.25 });
    vib(rig, { type: 'sawtooth', f0: 70, f1: 160, dur: 0.9, gain: 0.1, attack: 0.2, vibHz: 8, vibDepth: 6 });
    tone(rig, { type: 'sine', f0: 90, f1: 32, start: 0.9, dur: 0.7, gain: 0.55, attack: 0.003 });
    [1047, 1319, 1568, 2093].forEach((f, i) => chime(rig, { f, start: 0.92 + i * 0.07, dur: 1.1, gain: 0.07, bright: 1.3 }));
    sparkle(rig, { start: 0.95, count: 10, spread: 0.7, base: 1760, gain: 0.05 });
    heartbeat(rig, { start: 1.3, gain: 0.6 });
  },
  // 目覚めた子の上乗せ：金色のきらめきと、短い和音
  sigAwake(rig) {
    [466, 622, 932].forEach((f, i) => chime(rig, { f, start: i * 0.04, dur: 0.9, gain: 0.06, bright: 1.4 }));
    sparkle(rig, { start: 0.1, count: 8, spread: 0.5, base: 2349, gain: 0.045 });
  },
  // イベントが進んだ：鈴が三つ、上へ
  eventProgress(rig) {
    [1047, 1319, 1760].forEach((f, i) => chime(rig, { f, start: i * 0.09, dur: 0.7, gain: 0.07, bright: 1.2 }));
    sparkle(rig, { start: 0.22, count: 5, spread: 0.3, base: 2093, gain: 0.035 });
  },
  // ---- 演出の強化：大量に吸われる・重い衝撃・吸い上げのうねり ----
  // 最後のドレイン：ごくっ、ごくっと何度も飲み下され、吸い上げのうねりが長く引いて、甘く沈む（約 2.4 秒）
  megaDrain(rig) {
    // 吸い上げのうねり：低いところから、ぐうっと上がっていく湿った吸引
    noise(rig, { filter: 'bandpass', f0: 220, f1: 1600, q: 4, dur: 1.6, gain: 0.32, attack: 0.5 });
    noise(rig, { filter: 'lowpass', f0: 400, f1: 900, q: 1.2, dur: 1.8, gain: 0.26, attack: 0.3 });
    vib(rig, { type: 'sawtooth', f0: 55, f1: 110, dur: 1.6, gain: 0.1, attack: 0.4, vibHz: 7, vibDepth: 6 });
    // ごくっ、ごくっ……（だんだん速く、深く）
    const gulps = [0.15, 0.48, 0.76, 1.0, 1.2, 1.36, 1.5];
    gulps.forEach((t, i) => {
      tone(rig, { type: 'triangle', f0: 120 - i * 6, f1: 42, start: t, dur: 0.16, gain: 0.32 + 0.03 * i, attack: 0.004 });
      noise(rig, { filter: 'lowpass', f0: 900, f1: 180, q: 2, start: t, dur: 0.12, gain: 0.22, attack: 0.003 });
      noise(rig, { filter: 'bandpass', f0: 1400, f1: 600, q: 6, start: t + 0.05, dur: 0.08, gain: 0.08, attack: 0.01 });
    });
    // 最後に、どくんと大きく吸い切られて、甘く沈む鐘
    tone(rig, { type: 'sine', f0: 70, f1: 30, start: 1.62, dur: 0.7, gain: 0.55, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 1200, f1: 120, q: 1, start: 1.62, dur: 0.6, gain: 0.35, attack: 0.004 });
    [784, 622, 523, 392].forEach((f, i) => chime(rig, { f, start: 1.7 + i * 0.12, dur: 1.2, gain: 0.07, bright: 1.2 }));
    sparkle(rig, { start: 1.65, count: 8, spread: 0.6, base: 1568, gain: 0.05 });
    heartbeat(rig, { start: 1.9, gain: 0.6 });
  },
  // 絞りのひと押し：ごくっ（最後のドレインの手前）
  drainGulp(rig) {
    tone(rig, { type: 'triangle', f0: 130, f1: 46, dur: 0.18, gain: 0.4, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 1000, f1: 200, q: 2, dur: 0.14, gain: 0.25, attack: 0.003 });
    noise(rig, { filter: 'bandpass', f0: 500, f1: 1500, q: 5, start: 0.04, dur: 0.22, gain: 0.14, attack: 0.08 });
  },
  // 重い衝撃：どんっと沈む低音と、柔らかい圧
  impactBoom(rig) {
    tone(rig, { type: 'sine', f0: 95, f1: 34, dur: 0.5, gain: 0.5, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 1600, f1: 160, q: 0.9, dur: 0.35, gain: 0.32, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 380, f1: 220, q: 2.5, start: 0.05, dur: 0.3, gain: 0.12, attack: 0.03 });
  },
  // 吸い上げのうねり（吸う技に重ねる）
  suctionSwell(rig) {
    noise(rig, { filter: 'bandpass', f0: 300, f1: 1400, q: 5, dur: 0.55, gain: 0.2, attack: 0.25 });
    tone(rig, { type: 'sine', f0: 160, f1: 90, start: 0.4, dur: 0.25, gain: 0.18, attack: 0.01 });
  },
  // きらめきが、下へ吸い出されていく（経験値が抜ける）
  sparkleFall(rig) {
    [2637, 2349, 2093, 1760, 1568, 1319].forEach((f, i) => chime(rig, { f, start: i * 0.045, dur: 0.35, gain: 0.035 }));
    noise(rig, { filter: 'highpass', f0: 6000, f1: 2500, dur: 0.35, gain: 0.05, attack: 0.02 });
  },
  // ハートが大きく弾ける（拘束・絶頂の脈）
  heartBurst(rig) {
    tone(rig, { f0: 600, f1: 1300, dur: 0.1, gain: 0.14 });
    [1047, 1319, 1568].forEach((f, i) => chime(rig, { f, start: 0.04 + i * 0.03, dur: 0.6, gain: 0.05 }));
    noise(rig, { f0: 2600, q: 1.4, dur: 0.08, gain: 0.1 });
  },
  // 甘く沈んでいく下降音（レベルが下がる・負けに近づく）
  descendSweep(rig) {
    vib(rig, { type: 'triangle', f0: 880, f1: 220, dur: 0.9, gain: 0.08, attack: 0.05, vibHz: 6, vibDepth: 10 });
    noise(rig, { filter: 'lowpass', f0: 2400, f1: 300, q: 1, dur: 0.8, gain: 0.1, attack: 0.1 });
  }
};
