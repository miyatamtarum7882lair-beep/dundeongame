// File: src/core/synth/summoned.js
// 合成音（core/enemySynth.js）：小悪魔キトゥン・黒髪リボンちゃん・ピンク髪きつねちゃん
import { noise, tone, smack, vib, chime, sparkle, whoosh, heartbeat, pluck, syllables, boing, slosh, bubble, suckReal } from '../synthParts.js';
import { munyu } from './parts.js';

export const SUMMONED_SYNTH = {

  // ---- 小悪魔キトゥン ----
  // 小悪魔タッチ：ぺちっ＋くすくす笑い
  kittenTouch(rig) {
    noise(rig, { filter: 'lowpass', f0: 1800, f1: 600, dur: 0.06, gain: 0.25, attack: 0.002 });
    tone(rig, { type: 'triangle', f0: 1319, start: 0.06, dur: 0.06, gain: 0.08 });
    tone(rig, { type: 'triangle', f0: 1568, start: 0.12, dur: 0.07, gain: 0.08 });
    smack(rig, { start: 0.04, gain: 0.12, pitch: 1.2 });
  },
  // ざぁこ♡の誘惑：「ざぁ〜こ♡」の抑揚（下がって、上がる）
  kittenTease(rig) {
    vib(rig, { type: 'triangle', f0: 740, f1: 520, dur: 0.24, gain: 0.12, attack: 0.02, vibHz: 7, vibDepth: 10 });
    vib(rig, { type: 'triangle', f0: 560, f1: 900, start: 0.25, dur: 0.3, gain: 0.12, attack: 0.02, vibHz: 8, vibDepth: 16 });
    noise(rig, { f0: 4200, q: 2, dur: 0.12, gain: 0.05 });
    chime(rig, { f: 1568, start: 0.5, dur: 0.6, gain: 0.09 });
    sparkle(rig, { start: 0.55, count: 3, spread: 0.2, gain: 0.04 });
  },
  // 小悪魔の投げキッス：ちゅっ → ひゅ〜ん
  kittenBlowKiss(rig) {
    smack(rig, { gain: 0.24 });
    smack(rig, { start: 0.1, gain: 0.14, pitch: 0.8 });
    whoosh(rig, { start: 0.18, dur: 0.55, f0: 700, f1: 2600, gain: 0.12 });
    vib(rig, { f0: 1047, f1: 1568, start: 0.2, dur: 0.5, gain: 0.05, vibHz: 10, vibDepth: 30 });
  },
  // ねえ、負けちゃう？♡：低く甘い膨らみと鼓動
  kittenDare(rig) {
    vib(rig, { f0: 220, f1: 330, dur: 0.85, gain: 0.12, attack: 0.3, vibHz: 5, vibDepth: 7 });
    vib(rig, { type: 'triangle', f0: 440, f1: 660, dur: 0.85, gain: 0.05, attack: 0.3, vibHz: 5, vibDepth: 9 });
    heartbeat(rig, { start: 0.3, gain: 0.45 });
    chime(rig, { f: 1319, start: 0.78, dur: 0.8, gain: 0.09 });
    chime(rig, { f: 1976, start: 0.86, dur: 0.8, gain: 0.06 });
  },
  // ざぁこ♡キッスホールド：吸いつき＋紫のきらめき
  kittenKissHold(rig) {
    noise(rig, { f0: 450, f1: 3200, q: 5, dur: 0.65, gain: 0.26, attack: 0.45 });
    tone(rig, { f0: 650, f1: 170, dur: 0.7, gain: 0.1, attack: 0.05 });
    smack(rig, { start: 0.66, gain: 0.26, pitch: 0.9 });
    sparkle(rig, { start: 0.7, count: 3, spread: 0.25, base: 1760, gain: 0.05 });
  },
  // 小悪魔の完全誘惑（1ヒット分。繰り返し鳴らす）
  temptSuck(rig) {
    const p = rig.params?.progress ?? 0;
    noise(rig, { f0: 500 + 600 * p, f1: 2600 + 1200 * p, q: 4, dur: 0.24, gain: 0.2, attack: 0.15 });
    smack(rig, { start: 0.22, gain: 0.16, pitch: 0.9 + 0.3 * p });
    tone(rig, { type: 'triangle', f0: 880 + 440 * p, f1: 440, start: 0.2, dur: 0.15, gain: 0.05 });
  },

  // ---- 黒髪リボンちゃん ----
  // リボンタッチ：衣擦れ＋小さな鈴
  ribbonTouch(rig) {
    noise(rig, { filter: 'highpass', f0: 2200, f1: 4200, dur: 0.18, gain: 0.16, attack: 0.05 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 400, dur: 0.07, gain: 0.18, attack: 0.002 });
    for (const [i, f] of [784, 1047].entries()) pluck(rig, { f, start: 0.09 + 0.09 * i, dur: 0.4, gain: 0.08 });   // 2026-12-22：結び目を、ちょん、ちょん
  },
  // 桃色の吐息：長い吐息＋ガラスのような甘いきらめき
  peachBreath(rig) {
    noise(rig, { f0: 1700, f1: 700, q: 0.7, dur: 1.15, gain: 0.24, attack: 0.4 });
    noise(rig, { filter: 'highpass', f0: 4500, f1: 2500, dur: 0.9, gain: 0.04, attack: 0.4 });
    [1760, 2217, 2637].forEach((f, i) => {
      vib(rig, { f0: f, start: 0.25 + i * 0.08, dur: 0.9, gain: 0.025, attack: 0.3, vibHz: 4 + i, vibDepth: 9 });
    });
  },
  // 甘い囁き：耳元の小さな声
  sweetWhisper(rig) {
    syllables(rig, { count: 6, gap: 0.1, f0: 3000, spread: 1100, gain: 0.13 });
    noise(rig, { f0: 900, f1: 600, q: 0.7, dur: 0.75, gain: 0.07, attack: 0.25 });
    chime(rig, { f: 1760, start: 0.62, dur: 0.6, gain: 0.06 });
  },
  // あまあま吐息：至近距離の温かい吐息とキス
  closeBreath(rig) {
    noise(rig, { filter: 'lowpass', f0: 1100, f1: 500, q: 0.8, dur: 0.45, gain: 0.25, attack: 0.15 });
    smack(rig, { start: 0.38, gain: 0.14, pitch: 0.85 });
  },
  // 桃色吐息ホールド：吐息と鼓動
  peachBreathHold(rig) {
    noise(rig, { f0: 1400, f1: 650, q: 0.8, dur: 0.8, gain: 0.22, attack: 0.3 });
    heartbeat(rig, { start: 0.15, gain: 0.32 });
    vib(rig, { f0: 1760, start: 0.3, dur: 0.6, gain: 0.025, vibHz: 5, vibDepth: 10 });
  },
  // 極上の桃色吐息：濃い霧が満ちる（和音の膨らみ＋鐘）
  supremePeachBreath(rig) {
    noise(rig, { f0: 500, f1: 2400, q: 0.9, dur: 1.4, gain: 0.26, attack: 0.9 });
    [440, 554, 659].forEach((f) => {
      vib(rig, { type: 'triangle', f0: f, start: 0.2, dur: 1.3, gain: 0.05, attack: 0.6, vibHz: 5, vibDepth: 6 });
    });
    chime(rig, { f: 880, start: 1.2, dur: 1.4, gain: 0.12 });
    sparkle(rig, { start: 1.25, count: 5, spread: 0.4, gain: 0.05 });
  },
  // 泡がはじける（吐息の追加音）
  bubblePop(rig) {
    tone(rig, { f0: 600, f1: 1400, dur: 0.05, gain: 0.12 });
    tone(rig, { f0: 900, f1: 1900, start: 0.06, dur: 0.04, gain: 0.08 });
  },

  // ---- ピンク髪きつねちゃん ----
  // きつねステップ：軽い足音＋しっぽ
  foxStep(rig) {
    noise(rig, { filter: 'lowpass', f0: 700, dur: 0.05, gain: 0.25, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 650, start: 0.08, dur: 0.05, gain: 0.22, attack: 0.002 });
    whoosh(rig, { start: 0.1, dur: 0.18, f0: 1500, f1: 3500, gain: 0.08, q: 0.7 });
    tone(rig, { type: 'triangle', f0: 150, f1: 60, start: 0.12, dur: 0.15, gain: 0.25 });
  },
  // きつねヒップアタック：ぶんっ → どすん＋ぷるん
  foxHipAttack(rig) {
    whoosh(rig, { dur: 0.2, f0: 300, f1: 1600, gain: 0.22 });
    tone(rig, { type: 'triangle', f0: 140, f1: 42, start: 0.2, dur: 0.32, gain: 0.5, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 150, start: 0.2, dur: 0.18, gain: 0.3, attack: 0.002 });
    boing(rig, { start: 0.24, f0: 280, f1: 170, gain: 0.14 });
  },
  // 押し合い：うなる低音ときしみ
  foxPushStrain(rig) {
    noise(rig, { filter: 'lowpass', f0: 220, f1: 520, q: 1, dur: 0.8, gain: 0.28, attack: 0.4 });
    tone(rig, { type: 'triangle', f0: 90, f1: 135, dur: 0.8, gain: 0.16, attack: 0.3 });
    noise(rig, { f0: 620, f1: 820, q: 14, start: 0.25, dur: 0.4, gain: 0.07, attack: 0.15 });
  },
  // 力比べに勝った
  // 押し返した（それでも甘い余韻が残る）
  contestWin(rig) {
    whoosh(rig, { dur: 0.18, f0: 500, f1: 2500, gain: 0.16 });
    heartbeat(rig, { start: 0.35, gain: 0.25 });
    [523, 659, 784, 1047].forEach((f, i) => chime(rig, { f, start: 0.1 + i * 0.07, dur: 0.6, gain: 0.08 }));
  },
  // 力比べに負けた（へなっと下がる）
  contestLose(rig) {
    vib(rig, { type: 'triangle', f0: 620, f1: 260, dur: 0.5, gain: 0.12, vibHz: 9, vibDepth: 20, release: 0.7 });
    tone(rig, { type: 'triangle', f0: 120, f1: 50, start: 0.35, dur: 0.25, gain: 0.35 });
    boing(rig, { start: 0.4, f0: 240, f1: 150, gain: 0.12 });
  },
  // しっぽフェイント：ふぁさっ、ふぁさっ＋くすっ
  tailFeint(rig) {
    whoosh(rig, { dur: 0.12, f0: 2000, f1: 4500, gain: 0.14, q: 0.7 });
    whoosh(rig, { start: 0.13, dur: 0.12, f0: 2400, f1: 5000, gain: 0.12, q: 0.7 });
    tone(rig, { type: 'triangle', f0: 1568, start: 0.25, dur: 0.06, gain: 0.07 });
    tone(rig, { type: 'triangle', f0: 1760, start: 0.32, dur: 0.08, gain: 0.07 });
  },
  // 背面すりすり（きつね）：こすれる音としっぽ
  foxBackRub(rig) {
    noise(rig, { f0: 380, f1: 700, q: 2.5, dur: 0.55, gain: 0.24, attack: 0.15 });
    noise(rig, { filter: 'highpass', f0: 2600, f1: 4200, start: 0.2, dur: 0.3, gain: 0.07, attack: 0.1 });
    vib(rig, { f0: 196, dur: 0.55, gain: 0.06, attack: 0.15, vibHz: 6, vibDepth: 5 });
  },
  // 極上ヒッププレス（1ヒット分）
  hipBounce(rig) {
    const p = rig.params?.progress ?? 0;
    tone(rig, { type: 'triangle', f0: 130 + 30 * p, f1: 44, dur: 0.26, gain: 0.42, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 800, f1: 150, dur: 0.14, gain: 0.24, attack: 0.002 });
    boing(rig, { start: 0.04, f0: 260 + 60 * p, f1: 160, dur: 0.26, gain: 0.1 });
  },
  // ================= サキュバス学園の子（2026-12-18。docs/academy/design.md） =================
  // 腰振り：ふぁさっ（腰布が大きく振れる）と、低い ゆらり
  hipSway(rig) {
    whoosh(rig, { dur: 0.3, f0: 500, f1: 2200, gain: 0.16, q: 0.8 });
    tone(rig, { type: 'sine', f0: 150, f1: 92, start: 0.04, dur: 0.3, gain: 0.16, attack: 0.05 });
    noise(rig, { filter: 'highpass', f0: 2600, f1: 4200, start: 0.12, dur: 0.16, gain: 0.05, attack: 0.05 });
  },
  // 腕輪・腰の飾り：しゃらん
  bangleJingle(rig) {
    for (let i = 0; i < 6; i++) chime(rig, { f: [3136, 3951, 2794, 4186, 3520, 2637][i], start: i * 0.035 + (i % 2) * 0.01, dur: 0.35, gain: 0.03, bright: 1.6 });
    noise(rig, { filter: 'highpass', f0: 7000, f1: 5000, dur: 0.14, gain: 0.03, attack: 0.01 });
  },
  // 筆：すうっ（濡れた太い筆が、管の上をすべる）
  brushStroke(rig) {
    noise(rig, { filter: 'bandpass', f0: 700, f1: 1700, q: 1.6, dur: 0.5, gain: 0.14, attack: 0.12 });
    noise(rig, { filter: 'highpass', f0: 3200, f1: 5200, start: 0.08, dur: 0.36, gain: 0.035, attack: 0.1 });
    slosh(rig, { start: 0.1, dur: 0.3, count: 4, lo: 420, hi: 1200, gain: 0.025, dense: 0.6 });
    tone(rig, { type: 'sine', f0: 520, f1: 780, start: 0.3, dur: 0.3, gain: 0.03, attack: 0.1 });
  },
  // 淫紋が脈打つ：どくん、と光る
  crestPulse(rig) {
    heartbeat(rig, { start: 0, gain: 0.3 });
    vib(rig, { type: 'sine', f0: 392, f1: 523, start: 0.08, dur: 0.7, gain: 0.07, attack: 0.15, vibHz: 6, vibDepth: 8 });
    [1047, 1319, 1568].forEach((f, i) => chime(rig, { f, start: 0.18 + i * 0.09, dur: 0.8, gain: 0.05 }));
  },
  // 墨が流れて消える：さらさら……
  inkWash(rig) {
    noise(rig, { filter: 'bandpass', f0: 2400, f1: 600, q: 1.2, dur: 0.8, gain: 0.12, attack: 0.1 });
    for (let i = 0; i < 5; i++) bubble(rig, { start: 0.1 + i * 0.12, f: 900 - i * 110, rise: 0.8, gain: 0.04 });
    tone(rig, { type: 'sine', f0: 660, f1: 220, start: 0.1, dur: 0.7, gain: 0.04, attack: 0.1 });
  },
  // 谷間に、とぷん（やわらかい所へ沈む）
  cleavageSink(rig) {
    munyu(rig, 0.5);
    tone(rig, { type: 'sine', f0: 340, f1: 88, start: 0.05, dur: 0.3, gain: 0.26, attack: 0.01 });
    bubble(rig, { start: 0.2, f: 420, rise: 1.6, gain: 0.08 });
    bubble(rig, { start: 0.3, f: 560, rise: 1.5, gain: 0.05 });
  },
  // 谷間から、ぷはっ（浮かび上がる）
  cleavagePop(rig) {
    tone(rig, { type: 'sine', f0: 180, f1: 760, dur: 0.14, gain: 0.22, attack: 0.005 });
    noise(rig, { filter: 'bandpass', f0: 900, f1: 2600, q: 1.4, start: 0.1, dur: 0.22, gain: 0.1, attack: 0.02 });
    boing(rig, { start: 0.12, f0: 320, f1: 210, dur: 0.3, gain: 0.08 });
  },
  // 谷間で、むにゅっ（締めつける）
  bustSqueeze(rig) {
    munyu(rig, 0.7);
    noise(rig, { filter: 'lowpass', f0: 240, f1: 120, q: 1.6, start: 0.04, dur: 0.3, gain: 0.16, attack: 0.08 });
    chime(rig, { f: 1319, start: 0.26, dur: 0.5, gain: 0.035 });
  },
  // キスマークが、ちゅっ、ちゅっ（すぼまって吸う）
  kissSuck(rig) {
    for (let i = 0; i < 2; i++) {
      suckReal(rig, { start: i * 0.24, dur: 0.16, gain: 0.09, s: 0.4, pitch: 1.15 });
      noise(rig, { filter: 'bandpass', f0: 700, f1: 2400, q: 6, start: i * 0.24, dur: 0.14, gain: 0.1, attack: 0.09 });
      smack(rig, { start: i * 0.24 + 0.15, gain: 0.12, pitch: 1.3 });
    }
  },
  // 足の指で、きゅっ（つまむ）
  toePinch(rig) {
    tone(rig, { type: 'triangle', f0: 880, f1: 1560, dur: 0.09, gain: 0.1, attack: 0.004 });
    noise(rig, { filter: 'bandpass', f0: 1800, f1: 2600, q: 5, dur: 0.07, gain: 0.08, attack: 0.004 });
    tone(rig, { type: 'sine', f0: 300, f1: 220, start: 0.05, dur: 0.1, gain: 0.08 });
  },
  // とろー……（糸を引いて、のびる）
  toePull(rig) {
    vib(rig, { type: 'sine', f0: 300, f1: 560, dur: 0.7, gain: 0.06, attack: 0.2, vibHz: 9, vibDepth: 10 });
    noise(rig, { filter: 'bandpass', f0: 500, f1: 1500, q: 4, dur: 0.7, gain: 0.07, attack: 0.3 });
    slosh(rig, { start: 0.15, dur: 0.45, count: 5, lo: 400, hi: 1300, gain: 0.03, dense: 0.5 });
  },
  // ぷちゅっ（抜けた）
  toePluck(rig) {
    noise(rig, { filter: 'bandpass', f0: 600, f1: 2200, q: 5, dur: 0.1, gain: 0.12, attack: 0.06 });
    tone(rig, { type: 'sine', f0: 520, f1: 1700, start: 0.08, dur: 0.07, gain: 0.2, attack: 0.002 });
    smack(rig, { start: 0.1, gain: 0.16, pitch: 1.2 });
    bubble(rig, { start: 0.16, f: 1100, rise: 1.7, gain: 0.07 });
    chime(rig, { f: 2093, start: 0.2, dur: 0.5, gain: 0.04 });
  },
  // 南京錠：かちゃん（つるが、はまる）
  padlockClick(rig) {
    noise(rig, { filter: 'highpass', f0: 4200, f1: 2800, dur: 0.025, gain: 0.22, attack: 0.001 });
    tone(rig, { type: 'square', f0: 2300, f1: 2100, dur: 0.03, gain: 0.05, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 1500, f1: 900, q: 3, start: 0.07, dur: 0.05, gain: 0.26, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 1240, f1: 1180, start: 0.07, dur: 0.22, gain: 0.07, attack: 0.002 });
    tone(rig, { type: 'sine', f0: 3100, start: 0.07, dur: 0.18, gain: 0.03, attack: 0.002 });
    chime(rig, { f: 1760, start: 0.16, dur: 0.6, gain: 0.04 });
  },
  // 鍵を少し回す：かちり……ちょろ（すきまから、細く漏れる）
  keyTurn(rig) {
    noise(rig, { filter: 'highpass', f0: 5000, f1: 3600, dur: 0.02, gain: 0.16, attack: 0.001 });
    tone(rig, { type: 'square', f0: 2700, dur: 0.02, gain: 0.035, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 2000, f1: 1500, q: 4, start: 0.09, dur: 0.03, gain: 0.14, attack: 0.001 });
    for (let i = 0; i < 5; i++) bubble(rig, { start: 0.2 + i * 0.07, f: 1300 - i * 90, rise: 1.3, gain: 0.045 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 1800, q: 3, start: 0.2, dur: 0.38, gain: 0.035, attack: 0.08 });
  },
  // 錠があく：かちゃり、と つるが跳ねて、きらきら
  padlockOpen(rig) {
    noise(rig, { filter: 'highpass', f0: 4600, f1: 3000, dur: 0.025, gain: 0.2, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 1300, f1: 800, q: 3, start: 0.08, dur: 0.05, gain: 0.26, attack: 0.001 });
    boing(rig, { start: 0.1, f0: 620, f1: 900, dur: 0.2, gain: 0.07 });
    tone(rig, { type: 'triangle', f0: 1480, f1: 1760, start: 0.1, dur: 0.3, gain: 0.06, attack: 0.004 });
    [1568, 2093, 2637, 3136].forEach((f, i) => chime(rig, { f, start: 0.2 + i * 0.07, dur: 0.8, gain: 0.05, bright: 1.3 }));
    sparkle(rig, { start: 0.3, count: 5, spread: 0.3, base: 2637, gain: 0.04 });
  },
  // 鍵が落ちる：ちゃりん、ちゃり……
  keyDrop(rig) {
    [0, 0.16, 0.27, 0.34].forEach((at, i) => {
      const g = 0.07 * (1 - i * 0.22);
      chime(rig, { f: 3520 - i * 180, start: at, dur: 0.4, gain: g, bright: 1.6 });
      noise(rig, { filter: 'highpass', f0: 6000, f1: 4200, start: at, dur: 0.02, gain: g * 1.6, attack: 0.001 });
    });
    tone(rig, { type: 'sine', f0: 4186, f1: 3900, start: 0.02, dur: 0.5, gain: 0.02, attack: 0.002 });
  }
};
