// File: src/core/synth/signature.js
// 合成音（core/enemySynth.js）：看板の攻めと、大量に吸われる・重い衝撃
import { whoosh, chime, tone, noise, boing, sparkle, vib, syllables, heartbeat, breath, bubble } from '../synthParts.js';
import { jit, giggle } from './parts.js';

export const SIGNATURE_SYNTH = {
  // ---- 看板の攻め（battle/combatSignature.js）----
  // 予告が刻まれた：床に光が走って、小さな鈴がひとつ
  sigMark(rig) {
    whoosh(rig, { dur: 0.22, f0: 900, f1: 3200, gain: 0.12, q: 2 });
    chime(rig, { f: 1568, start: 0.12, dur: 0.5, gain: 0.07, bright: 1.3 });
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
  // 絶頂の宣言：ささやきと、鼓動と、低い鐘ひとつ
  sigDeclare(rig) {
    syllables(rig, { count: 6, gap: 0.09, f0: 3000, spread: 700, q: 4, gain: 0.08 });
    heartbeat(rig, { start: 0.45, gain: 0.55 });
    chime(rig, { f: 233, start: 0.5, dur: 1.4, gain: 0.11, bright: 0.8 });
  },
  // 宣言の残りが減った：どくん（高まるほど強く）
  sigTick(rig) {
    heartbeat(rig, { gain: 0.6 });
    chime(rig, { f: 1245, start: 0.06, dur: 0.5, gain: 0.05, bright: 1.2 });
  },
  // もう一度、寸止め（2026-12-22）：のぼりつめていく音が、頂上の手前で、ぷつっと切れる。間をおいて、どくん。くすくす
  edgeAgain(rig) {
    noise(rig, { filter: 'bandpass', f0: 400, f1: 2600, q: 5, dur: 0.34, gain: 0.22, attack: 0.26 });
    breath(rig, { dur: 0.34, gain: 0.12, inhale: true, mouth: 0.5 });   // 2026-12-29：せり上がる合成音をやめて、のんだ息に
    noise(rig, { filter: 'bandpass', f0: 1500, f1: 300, q: 1.6, start: 0.35, dur: 0.18, gain: 0.16, attack: 0.004 });   // すとん、と抜ける
    heartbeat(rig, { start: 0.62, gain: 0.6 });
    giggle(rig, { start: 0.86, n: 3, f: 310, gain: 0.05 });
  },
  // 宣言どおり：吸い上げのうねりが一気に上がって、どくんと沈み、低い鐘がひとつ
  sigDeclareFire(rig) {
    noise(rig, { filter: 'bandpass', f0: 200, f1: 2400, q: 3, dur: 0.9, gain: 0.3, attack: 0.25 });
    vib(rig, { type: 'sawtooth', f0: 70, f1: 160, dur: 0.9, gain: 0.1, attack: 0.2, vibHz: 8, vibDepth: 6 });
    tone(rig, { type: 'sine', f0: 90, f1: 32, start: 0.9, dur: 0.7, gain: 0.55, attack: 0.003 });
    chime(rig, { f: 175, start: 0.94, dur: 1.6, gain: 0.12, bright: 0.8 });
    breath(rig, { start: 1.0, dur: 0.9, gain: 0.1, mouth: 0.5 });
    sparkle(rig, { start: 0.95, count: 10, spread: 0.7, base: 1760, gain: 0.05 });
    heartbeat(rig, { start: 1.3, gain: 0.6 });
  },
  // 目覚めた子の上乗せ：和音をひとつ（同時に）と、甘いもや
  sigAwake(rig) {
    [466, 622, 932].forEach((f, i) => chime(rig, { f, dur: 0.9, gain: 0.05 - 0.008 * i, bright: 1.4 }));
    sparkle(rig, { start: 0.1, count: 8, spread: 0.5, base: 2349, gain: 0.045 });
  },
  // イベントが進んだ：鈴が三つ、上へ
  eventProgress(rig) {
    [1047, 1319, 1760].forEach((f, i) => chime(rig, { f, start: i * 0.09, dur: 0.7, gain: 0.07, bright: 1.2 }));
    sparkle(rig, { start: 0.22, count: 5, spread: 0.3, base: 2093, gain: 0.035, notes: true });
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
    chime(rig, { f: 196, start: 1.7, dur: 1.5, gain: 0.12, bright: 0.8 });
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
  // さらさらっと、下へ吸い出されていく（経験値が抜ける）
  sparkleFall(rig) {
    // 2026-12-29：鈴の階段をやめ、細かい粒がこぼれ落ちる音に（音の高さは持たせない）
    for (let i = 0; i < 9; i++) noise(rig, { filter: 'bandpass', f0: jit(5600 - 380 * i, 0.14), f1: jit(3600 - 260 * i, 0.14), q: 2.2, start: i * 0.032 * jit(1, 0.3), dur: 0.05, gain: 0.07 * (1 - 0.05 * i), attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 4200, f1: 900, q: 0.9, dur: 0.42, gain: 0.07, attack: 0.03 });
  },
  // ハートが大きく弾ける（拘束・絶頂の脈）：ぷっ、と張って、ぽんっ。やわらかい風
  heartBurst(rig) {
    bubble(rig, { f: 300, rise: 2.6, dur: 0.075, gain: 0.2 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 900, q: 1.2, start: 0.05, dur: 0.12, gain: 0.16, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 700, f1: 180, q: 1, start: 0.05, dur: 0.24, gain: 0.16, attack: 0.004 });
    noise(rig, { filter: 'bandpass', f0: 1500, f1: 700, q: 1, start: 0.1, dur: 0.45, gain: 0.05, attack: 0.1 });
  },
  // 甘く沈んでいく下降音（レベルが下がる・負けに近づく）
  descendSweep(rig) {
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 320, q: 1.2, dur: 0.9, gain: 0.15, attack: 0.08 });   // 2026-12-29：ゆれながら下がる合成音をやめて、羽ばたきの風に
    noise(rig, { filter: 'lowpass', f0: 2400, f1: 300, q: 1, dur: 0.8, gain: 0.12, attack: 0.1 });
    for (let i = 0; i < 3; i++) whoosh(rig, { start: 0.08 + 0.22 * i, dur: 0.18, f0: 520 - 90 * i, f1: 260, gain: 0.12, q: 0.9 });
  }
};
