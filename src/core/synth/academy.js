// File: src/core/synth/academy.js
// 合成音（core/enemySynth.js）：サキュバス学園の子（2・3 回目の 12 人）
import { noise, tone, chime, bubble, slosh, vib, sparkle, whoosh, boing, smack, glass } from '../synthParts.js';

export const ACADEMY_SYNTH = {
  // ---- 2 回目の 6 人（2026-12-19） ----
  // ハートのお手々：手を合わせる（ぽふっ、と やわらかく）
  handsCup(rig) {
    noise(rig, { filter: 'lowpass', f0: 1400, f1: 500, dur: 0.07, gain: 0.2, attack: 0.004 });
    tone(rig, { type: 'sine', f0: 420, f1: 300, dur: 0.1, gain: 0.1, attack: 0.004 });
    [1319, 1760].forEach((f, i) => chime(rig, { f, start: 0.08 + i * 0.07, dur: 0.6, gain: 0.04 }));
  },
  // ちょん（指さきで、つつく）
  fingerPoke(rig) {
    tone(rig, { type: 'sine', f0: 980, f1: 1380, dur: 0.05, gain: 0.14, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 2200, f1: 1600, q: 3, dur: 0.03, gain: 0.07, attack: 0.001 });
    bubble(rig, { start: 0.04, f: 1500, rise: 1.3, gain: 0.04 });
  },
  // 手のひらで受け止める：とぷ、とぷ……（あたたかいとろみが溜まる）と、きらきら
  handsCatch(rig) {
    slosh(rig, { dur: 0.7, count: 7, lo: 320, hi: 900, gain: 0.07, dense: 0.7 });
    for (let i = 0; i < 4; i++) bubble(rig, { start: 0.08 + i * 0.13, f: 520 + i * 60, rise: 1.25, gain: 0.07 });
    vib(rig, { type: 'sine', f0: 392, f1: 587, start: 0.2, dur: 0.8, gain: 0.05, attack: 0.2, vibHz: 5, vibDepth: 6 });
    sparkle(rig, { start: 0.5, count: 5, spread: 0.4, base: 2093, gain: 0.035 });
  },
  // こく、こく（手のひらから、飲みほす）
  handsGulp(rig) {
    [0, 0.26, 0.52].forEach((at, i) => {
      tone(rig, { type: 'sine', f0: 210 - i * 10, f1: 120, start: at, dur: 0.1, gain: 0.2, attack: 0.004 });
      noise(rig, { filter: 'lowpass', f0: 700, f1: 260, start: at, dur: 0.08, gain: 0.1, attack: 0.004 });
      bubble(rig, { start: at + 0.07, f: 620, rise: 1.5, gain: 0.05 });
    });
    chime(rig, { f: 1568, start: 0.8, dur: 0.7, gain: 0.04 });
  },
  // ヒップドロップ：ひゅっ……どすん（重く、やわらかく）
  hipDrop(rig) {
    whoosh(rig, { dur: 0.24, f0: 1800, f1: 400, gain: 0.12, q: 0.9 });
    tone(rig, { type: 'sine', f0: 120, f1: 44, start: 0.24, dur: 0.34, gain: 0.5, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 700, f1: 120, start: 0.24, dur: 0.2, gain: 0.3, attack: 0.002 });
    boing(rig, { start: 0.3, f0: 210, f1: 130, dur: 0.3, gain: 0.1 });
  },
  // むぎゅっ（オーブが、やわらかくつぶれる）
  orbSquish(rig) {
    noise(rig, { filter: 'bandpass', f0: 500, f1: 1300, q: 3, dur: 0.16, gain: 0.14, attack: 0.03 });
    tone(rig, { type: 'triangle', f0: 240, f1: 150, dur: 0.18, gain: 0.14, attack: 0.02 });
    boing(rig, { start: 0.12, f0: 300, f1: 420, dur: 0.22, gain: 0.07 });
    slosh(rig, { start: 0.04, dur: 0.2, count: 3, lo: 380, hi: 1000, gain: 0.035, dense: 0.6 });
  },
  // ぱしゃっ（雫が、しぶきのように飛び散る）
  dropSplash(rig) {
    noise(rig, { filter: 'highpass', f0: 2400, f1: 5200, dur: 0.16, gain: 0.12, attack: 0.004 });
    noise(rig, { filter: 'bandpass', f0: 1400, f1: 700, q: 2, dur: 0.12, gain: 0.1, attack: 0.003 });
    for (let i = 0; i < 5; i++) bubble(rig, { start: 0.05 + i * 0.05, f: 900 + ((i * 370) % 800), rise: 1.4, gain: 0.05 });
  },
  // れろ～っ（長い舌が、下から上へ）
  lickUp(rig) {
    noise(rig, { filter: 'bandpass', f0: 600, f1: 2000, q: 2.2, dur: 0.6, gain: 0.12, attack: 0.15 });
    vib(rig, { type: 'sine', f0: 260, f1: 520, dur: 0.6, gain: 0.05, attack: 0.15, vibHz: 7, vibDepth: 8 });
    slosh(rig, { start: 0.06, dur: 0.5, count: 6, lo: 500, hi: 1500, gain: 0.04, dense: 0.7 });
  },
  // とろっ……ぺろっ、こくん（あふれた雫を、舌で受けて、飲みこむ）
  lickCatch(rig) {
    bubble(rig, { f: 700, rise: 0.8, gain: 0.07 });
    noise(rig, { filter: 'bandpass', f0: 1800, f1: 900, q: 3, start: 0.1, dur: 0.07, gain: 0.1, attack: 0.01 });
    smack(rig, { start: 0.14, gain: 0.1, pitch: 1.1 });
    tone(rig, { type: 'sine', f0: 200, f1: 118, start: 0.3, dur: 0.1, gain: 0.18, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 650, f1: 250, start: 0.3, dur: 0.08, gain: 0.08, attack: 0.004 });
  },
  // はむっ（くちびるで、ふくむ）
  candyIn(rig) {
    noise(rig, { filter: 'lowpass', f0: 1200, f1: 420, dur: 0.1, gain: 0.2, attack: 0.01 });
    tone(rig, { type: 'sine', f0: 330, f1: 200, dur: 0.12, gain: 0.14, attack: 0.01 });
    smack(rig, { start: 0.08, gain: 0.1, pitch: 0.8 });
    bubble(rig, { start: 0.16, f: 480, rise: 1.2, gain: 0.05 });
  },
  // ころん（口の中で、飴玉が歯にあたって転がる）
  candyRoll(rig) {
    [0, 0.13].forEach((at, i) => {
      tone(rig, { type: 'sine', f0: 1500 - i * 260, f1: 1100 - i * 200, start: at, dur: 0.05, gain: 0.1, attack: 0.002 });
      noise(rig, { filter: 'bandpass', f0: 2600, f1: 1800, q: 5, start: at, dur: 0.02, gain: 0.06, attack: 0.001 });
    });
    slosh(rig, { start: 0.04, dur: 0.3, count: 4, lo: 400, hi: 1100, gain: 0.035, dense: 0.6 });
  },
  // ちゅぽっ（口から出す）
  candyPop(rig) {
    noise(rig, { filter: 'bandpass', f0: 700, f1: 2400, q: 5, dur: 0.1, gain: 0.12, attack: 0.06 });
    tone(rig, { type: 'sine', f0: 380, f1: 1500, start: 0.09, dur: 0.06, gain: 0.22, attack: 0.002 });
    smack(rig, { start: 0.1, gain: 0.14, pitch: 1.3 });
    boing(rig, { start: 0.16, f0: 520, f1: 700, dur: 0.2, gain: 0.06 });
  },
  // するする（ストッキングが、すべる）
  stockingSlip(rig) {
    noise(rig, { filter: 'highpass', f0: 3200, f1: 6000, dur: 0.45, gain: 0.07, attack: 0.12 });
    noise(rig, { filter: 'bandpass', f0: 1500, f1: 2600, q: 1.4, start: 0.05, dur: 0.38, gain: 0.05, attack: 0.1 });
  },
  // ぎゅう（ねじって、絞る）
  stockingWring(rig) {
    noise(rig, { filter: 'bandpass', f0: 900, f1: 400, q: 6, dur: 0.5, gain: 0.12, attack: 0.1 });
    vib(rig, { type: 'triangle', f0: 180, f1: 130, dur: 0.5, gain: 0.07, attack: 0.1, vibHz: 14, vibDepth: 10 });
    noise(rig, { filter: 'highpass', f0: 4000, f1: 3000, start: 0.1, dur: 0.3, gain: 0.03, attack: 0.1 });
  },
  // にゅるっ（網目から、こし出される）
  nodeOoze(rig) {
    noise(rig, { filter: 'bandpass', f0: 500, f1: 1600, q: 4, dur: 0.22, gain: 0.1, attack: 0.08 });
    tone(rig, { type: 'sine', f0: 300, f1: 900, start: 0.05, dur: 0.2, gain: 0.1, attack: 0.05 });
    bubble(rig, { start: 0.2, f: 1000, rise: 1.6, gain: 0.07 });
    chime(rig, { f: 1976, start: 0.26, dur: 0.5, gain: 0.04 });
  },
  // ぎりっ（指を、引きしぼる）
  flickDraw(rig) {
    for (let i = 0; i < 5; i++) noise(rig, { filter: 'bandpass', f0: 1600 + i * 240, f1: 1500 + i * 240, q: 9, start: i * 0.045, dur: 0.02, gain: 0.07, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 300, f1: 520, dur: 0.26, gain: 0.04, attack: 0.05 });
  },
  // ぴんっ（弾く）
  flickSnap(rig) {
    noise(rig, { filter: 'highpass', f0: 3600, f1: 2200, dur: 0.02, gain: 0.26, attack: 0.001 });
    tone(rig, { type: 'sine', f0: 1900, f1: 1250, dur: 0.07, gain: 0.2, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 620, f1: 400, start: 0.005, dur: 0.06, gain: 0.12, attack: 0.001 });
    chime(rig, { f: 2637, start: 0.02, dur: 0.4, gain: 0.05, bright: 1.4 });
  },
  // ぷるん（弾かれたオーブが、揺れて戻る）
  orbWobble(rig) {
    boing(rig, { f0: 300, f1: 190, dur: 0.34, gain: 0.12 });
    vib(rig, { type: 'sine', f0: 230, f1: 170, start: 0.02, dur: 0.4, gain: 0.07, attack: 0.01, vibHz: 11, vibDepth: 22 });
    slosh(rig, { start: 0.05, dur: 0.25, count: 3, lo: 360, hi: 900, gain: 0.03, dense: 0.5 });
  },
  // ---- 3 回目の 6 人（2026-12-19） ----
  // ファンサ：きらっ
  fanSparkle(rig) {
    // 2026-12-22：客席の光が、ちらちらまたたく（高いガラスの粒）
    for (let i = 0; i < 9; i++) glass(rig, { f: 1700 * 2 ** (Math.floor(Math.random() * 8) / 12), start: i * 0.045 + Math.random() * 0.02, dur: 0.16, gain: 0.035 });
    noise(rig, { filter: 'highpass', f0: 7000, f1: 5000, dur: 0.3, gain: 0.03, attack: 0.05 });
  },
  // ハートが、ふわっと浮かんで、吸い寄せられる
  heartFloat(rig) {
    vib(rig, { type: 'sine', f0: 520, f1: 1040, dur: 0.6, gain: 0.07, attack: 0.15, vibHz: 6, vibDepth: 8 });
    noise(rig, { filter: 'bandpass', f0: 1200, f1: 3200, q: 1.2, dur: 0.55, gain: 0.04, attack: 0.2 });
    for (let i = 0; i < 3; i++) bubble(rig, { start: 0.3 + i * 0.1, f: 1300 + i * 220, rise: 1.3, gain: 0.04 });
  },
  // ずしっ（やわらかくて重いものが、乗る）
  bustLand(rig) {
    tone(rig, { type: 'sine', f0: 96, f1: 46, dur: 0.4, gain: 0.5, attack: 0.012 });
    noise(rig, { filter: 'lowpass', f0: 520, f1: 110, dur: 0.26, gain: 0.26, attack: 0.01 });
    boing(rig, { start: 0.1, f0: 170, f1: 110, dur: 0.34, gain: 0.09 });
  },
  // ぱふっ（やわらかい胸が、弾む）
  pafu(rig) {
    noise(rig, { filter: 'lowpass', f0: 1500, f1: 380, dur: 0.11, gain: 0.24, attack: 0.008 });
    tone(rig, { type: 'sine', f0: 260, f1: 150, dur: 0.14, gain: 0.2, attack: 0.006 });
    boing(rig, { start: 0.07, f0: 330, f1: 460, dur: 0.18, gain: 0.07 });
    chime(rig, { f: 1760, start: 0.1, dur: 0.4, gain: 0.025 });
  },
  // むにゅ（やわらかさに、沈む）
  softSink(rig) {
    noise(rig, { filter: 'bandpass', f0: 420, f1: 900, q: 2.6, dur: 0.22, gain: 0.12, attack: 0.07 });
    tone(rig, { type: 'triangle', f0: 210, f1: 140, dur: 0.22, gain: 0.1, attack: 0.05 });
  },
  // とく、とく……（枝管を、中身が流れていく）
  pipeFlow(rig) {
    slosh(rig, { dur: 0.5, count: 5, lo: 360, hi: 1000, gain: 0.06, dense: 0.7 });
    for (let i = 0; i < 4; i++) bubble(rig, { start: 0.06 + i * 0.1, f: 560 + i * 110, rise: 1.3, gain: 0.06 });
    tone(rig, { type: 'sine', f0: 300, f1: 620, start: 0.1, dur: 0.4, gain: 0.04, attack: 0.1 });
  },
  // むにっ（太ももが、はさむ）
  thighClamp(rig) {
    tone(rig, { type: 'sine', f0: 150, f1: 80, dur: 0.22, gain: 0.34, attack: 0.01 });
    noise(rig, { filter: 'bandpass', f0: 480, f1: 900, q: 2.4, dur: 0.18, gain: 0.14, attack: 0.04 });
    boing(rig, { start: 0.1, f0: 230, f1: 300, dur: 0.2, gain: 0.06 });
  },
  // きゅっ（太ももを、閉じる）
  thighSqueeze(rig) {
    tone(rig, { type: 'sine', f0: 520, f1: 1180, dur: 0.11, gain: 0.13, attack: 0.02 });
    noise(rig, { filter: 'bandpass', f0: 1400, f1: 2600, q: 7, dur: 0.1, gain: 0.08, attack: 0.02 });
    tone(rig, { type: 'sine', f0: 170, f1: 100, start: 0.05, dur: 0.16, gain: 0.22, attack: 0.008 });
    noise(rig, { filter: 'highpass', f0: 4200, f1: 5600, start: 0.02, dur: 0.12, gain: 0.03, attack: 0.03 });
  },
  // しゅり（タイツが、こすれる）
  tightsRub(rig) {
    [0, 0.17].forEach((at, i) => {
      noise(rig, { filter: 'highpass', f0: 3800 + i * 500, f1: 6200, start: at, dur: 0.14, gain: 0.06, attack: 0.04 });
      noise(rig, { filter: 'bandpass', f0: 2000, f1: 2900, q: 1.6, start: at, dur: 0.12, gain: 0.035, attack: 0.04 });
    });
  },
  // とくん、とくん（胸の鼓動）
  heartThump(rig) {
    [[0, 74, 0.44], [0.17, 62, 0.3]].forEach(([at, f, gain]) => {
      tone(rig, { type: 'sine', f0: f * 1.5, f1: f * 0.7, start: at, dur: 0.14, gain, attack: 0.006 });
      noise(rig, { filter: 'lowpass', f0: 320, f1: 90, start: at, dur: 0.08, gain: gain * 0.35, attack: 0.004 });
    });
  },
  // 脈が、流れていく（細く、あたたかく）
  pulseFlow(rig) {
    vib(rig, { type: 'sine', f0: 330, f1: 740, dur: 0.55, gain: 0.06, attack: 0.1, vibHz: 9, vibDepth: 10 });
    for (let i = 0; i < 3; i++) bubble(rig, { start: 0.1 + i * 0.13, f: 800 + i * 160, rise: 1.25, gain: 0.04 });
    chime(rig, { f: 1568, start: 0.42, dur: 0.5, gain: 0.03 });
  },
  // ニットが、こすれる（やわらかく、こもった音）
  knitRub(rig) {
    noise(rig, { filter: 'bandpass', f0: 900, f1: 1700, q: 1.1, dur: 0.3, gain: 0.08, attack: 0.1 });
    noise(rig, { filter: 'lowpass', f0: 1400, f1: 700, start: 0.12, dur: 0.24, gain: 0.05, attack: 0.08 });
  },
  // ちょん、ぷに（指先で、管の先をつまむ）
  stringPinch(rig) {
    tone(rig, { type: 'sine', f0: 820, f1: 1150, dur: 0.045, gain: 0.12, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 1900, f1: 1300, q: 4, dur: 0.035, gain: 0.07, attack: 0.002 });
    bubble(rig, { start: 0.05, f: 900, rise: 1.2, gain: 0.05 });
  },
  // とろ～（白いとろみが、糸を引いて のびる）
  stringStretch(rig) {
    vib(rig, { type: 'sine', f0: 240, f1: 560, dur: 0.7, gain: 0.06, attack: 0.25, vibHz: 4, vibDepth: 6 });
    noise(rig, { filter: 'bandpass', f0: 600, f1: 1500, q: 3.2, dur: 0.65, gain: 0.06, attack: 0.25 });
    slosh(rig, { start: 0.1, dur: 0.5, count: 4, lo: 420, hi: 1100, gain: 0.03, dense: 0.5 });
  },
  // ちゅるん（糸を、すする）
  stringSlurp(rig) {
    noise(rig, { filter: 'bandpass', f0: 700, f1: 3400, q: 4, dur: 0.3, gain: 0.14, attack: 0.1 });
    tone(rig, { type: 'sine', f0: 340, f1: 1500, dur: 0.3, gain: 0.1, attack: 0.08 });
    smack(rig, { start: 0.3, gain: 0.14, pitch: 1.25 });
    bubble(rig, { start: 0.36, f: 1250, rise: 1.5, gain: 0.06 });
    chime(rig, { f: 2093, start: 0.4, dur: 0.5, gain: 0.035 });
  },
  // からん（首のカウベル）
  cowbell(rig) {
    [0, 0.19].forEach((at, i) => {
      const g = 0.11 * (1 - i * 0.4);
      tone(rig, { type: 'square', f0: 562, f1: 556, start: at, dur: 0.24, gain: g * 0.5, attack: 0.001 });
      tone(rig, { type: 'square', f0: 845, f1: 838, start: at, dur: 0.2, gain: g * 0.36, attack: 0.001 });
      tone(rig, { type: 'triangle', f0: 1410, f1: 1396, start: at, dur: 0.14, gain: g * 0.5, attack: 0.001 });
      noise(rig, { filter: 'bandpass', f0: 2400, f1: 1800, q: 3, start: at, dur: 0.02, gain: g, attack: 0.001 });
    });
  },
  // ===== サキュバス学園　4 回目の 5 人（2026-12-19）=====
  // ことん（2 つのオーブを、胸の天秤に乗せる）
  scaleSet(rig) {
    [0, 0.16].forEach((at, i) => {
      tone(rig, { type: 'sine', f0: 190 - i * 30, f1: 96, start: at, dur: 0.2, gain: 0.26, attack: 0.008 });
      noise(rig, { filter: 'lowpass', f0: 900, f1: 260, start: at, dur: 0.1, gain: 0.12, attack: 0.006 });
    });
    chime(rig, { f: 1318, start: 0.3, dur: 0.7, gain: 0.04, bright: 1.2 });
    chime(rig, { f: 1976, start: 0.36, dur: 0.6, gain: 0.025 });
  },
  // むぎゅう（重いほうのオーブを、胸で締めつけて搾る）
  bustSeize(rig) {
    tone(rig, { type: 'sine', f0: 132, f1: 58, dur: 0.46, gain: 0.42, attack: 0.03 });
    noise(rig, { filter: 'bandpass', f0: 380, f1: 1000, q: 2.4, dur: 0.4, gain: 0.14, attack: 0.12 });
    vib(rig, { type: 'triangle', f0: 240, f1: 420, start: 0.08, dur: 0.36, gain: 0.07, attack: 0.1, vibHz: 12, vibDepth: 14 });
    for (let i = 0; i < 3; i++) bubble(rig, { start: 0.3 + i * 0.08, f: 520 + i * 140, rise: 1.3, gain: 0.05 });
  },
  // ぱちん（没収のしるし。生徒会の木づちのように、かるく、きっぱり）
  seizeSnap(rig) {
    tone(rig, { type: 'triangle', f0: 1180, f1: 620, dur: 0.06, gain: 0.2, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 1500, q: 3, dur: 0.035, gain: 0.16, attack: 0.001 });
    tone(rig, { type: 'sine', f0: 220, f1: 130, start: 0.01, dur: 0.12, gain: 0.16, attack: 0.004 });
    chime(rig, { f: 1568, start: 0.07, dur: 0.5, gain: 0.03 });
  },
  // ぽわっ（ほぐれのハートが、オーブのふちに灯る）
  loosenHeart(rig) {
    vib(rig, { type: 'sine', f0: 620, f1: 930, dur: 0.3, gain: 0.09, attack: 0.08, vibHz: 7, vibDepth: 8 });
    bubble(rig, { start: 0.05, f: 980, rise: 1.4, gain: 0.07 });
    chime(rig, { f: 1760, start: 0.16, dur: 0.5, gain: 0.035, bright: 1.2 });
  },
  // ぱんっ……ぽろぽろ（ほぐれのハートが、いっせいにはじける）
  heartBurstPop(rig) {
    noise(rig, { filter: 'bandpass', f0: 1900, f1: 700, q: 1.6, dur: 0.07, gain: 0.26, attack: 0.001 });
    tone(rig, { type: 'sine', f0: 880, f1: 320, dur: 0.12, gain: 0.2, attack: 0.002 });
    for (let i = 0; i < 5; i++) bubble(rig, { start: 0.08 + i * 0.07, f: 1500 - i * 150, rise: 0.8, gain: 0.06 });
    sparkle(rig, { start: 0.05, count: 5, spread: 0.3, base: 2349, gain: 0.035 });
  },
  // すぽっ（オーブを、巫女装束の懐へ、抱き入れる）
  bosomTuck(rig) {
    noise(rig, { filter: 'bandpass', f0: 1100, f1: 2000, q: 1.2, dur: 0.16, gain: 0.07, attack: 0.05 });
    tone(rig, { type: 'sine', f0: 420, f1: 170, start: 0.1, dur: 0.14, gain: 0.2, attack: 0.008 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 300, start: 0.1, dur: 0.12, gain: 0.14, attack: 0.01 });
    boing(rig, { start: 0.2, f0: 250, f1: 320, dur: 0.2, gain: 0.05 });
  },
  // とろ……（あたためられたノードが、溶けて、流れだす）
  bosomMelt(rig) {
    vib(rig, { type: 'sine', f0: 700, f1: 300, dur: 0.6, gain: 0.07, attack: 0.15, vibHz: 5, vibDepth: 9 });
    noise(rig, { filter: 'bandpass', f0: 800, f1: 420, q: 2.6, dur: 0.5, gain: 0.05, attack: 0.18 });
    for (let i = 0; i < 3; i++) bubble(rig, { start: 0.28 + i * 0.11, f: 700 - i * 90, rise: 1.2, gain: 0.05 });
  },
  // ちりん（お守りの小さな鈴が、灯る）
  omamoriBell(rig) {
    [2637, 3520].forEach((f, i) => chime(rig, { f, start: i * 0.03, dur: 0.9, gain: 0.05 - i * 0.015, bright: 1.4 }));
    tone(rig, { type: 'sine', f0: 5274, f1: 5200, dur: 0.3, gain: 0.012, attack: 0.002 });
  },
  // しゅりっ（ニーハイが、こすれる）
  sockRub(rig) {
    noise(rig, { filter: 'bandpass', f0: 1700, f1: 3100, q: 1.3, dur: 0.16, gain: 0.07, attack: 0.05 });
    noise(rig, { filter: 'highpass', f0: 4600, f1: 6400, start: 0.03, dur: 0.12, gain: 0.035, attack: 0.04 });
    tone(rig, { type: 'sine', f0: 200, f1: 150, start: 0.02, dur: 0.1, gain: 0.05, attack: 0.02 });
  },
  // ぐぐっ（締められた管の中で、液面が、押し上がる）
  tubeSurge(rig) {
    tone(rig, { type: 'sine', f0: 210, f1: 640, dur: 0.34, gain: 0.12, attack: 0.08 });
    slosh(rig, { dur: 0.36, count: 4, lo: 420, hi: 1300, gain: 0.05, dense: 0.8 });
    for (let i = 0; i < 3; i++) bubble(rig, { start: 0.12 + i * 0.08, f: 700 + i * 200, rise: 1.5, gain: 0.06 });
  },
  // ぽーん（足の甲で、オーブをはずませる）
  liftPon(rig) {
    tone(rig, { type: 'sine', f0: 300, f1: 560, dur: 0.16, gain: 0.24, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 1300, f1: 420, dur: 0.06, gain: 0.14, attack: 0.002 });
    boing(rig, { start: 0.05, f0: 420, f1: 620, dur: 0.24, gain: 0.07 });
  },
  // ぽよん（胸でトラップ）
  liftPoyon(rig) {
    tone(rig, { type: 'sine', f0: 230, f1: 130, dur: 0.16, gain: 0.3, attack: 0.008 });
    noise(rig, { filter: 'lowpass', f0: 1100, f1: 320, dur: 0.1, gain: 0.16, attack: 0.008 });
    boing(rig, { start: 0.08, f0: 250, f1: 400, dur: 0.34, gain: 0.11 });
    boing(rig, { start: 0.3, f0: 300, f1: 360, dur: 0.2, gain: 0.05 });
  },
  // ぺた（素足が、オーブにふれる）
  barefootPat(rig) {
    noise(rig, { filter: 'bandpass', f0: 1500, f1: 800, q: 1.4, dur: 0.05, gain: 0.15, attack: 0.002 });
    tone(rig, { type: 'sine', f0: 250, f1: 150, dur: 0.07, gain: 0.14, attack: 0.003 });
  }
};
