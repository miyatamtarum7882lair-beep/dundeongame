// File: src/core/synth/moments.js
// 足りなかった場面の音（2026-12-28。docs/se-master.md「足した音」）
//   登る・飛び降りる・着地する／女の子が、別の子を呼ぶ・返事をする・駆けてくる／物陰から出てくる（所ごと）／体が言うことを聞かない・しのいだ
//   決まり：rig.params と乱数だけで作る（作り置きのため）
import { tone, noise, vib, chime, whoosh, breath, hum, heartbeat, bubble, glass, pluck, pad, boing } from '../synthParts.js';
import { jit, skinHit, roomTail, wetBits } from './parts.js';
import { clamp01 } from '../util.js';

const K = (rig, d = 0.5) => clamp01(rig.params?.k ?? d);

/** 布がはためく：ばさ、ばさっ */
function flutter(rig, { start = 0, n = 3, gap = 0.07, g = 0.1 }) {
  for (let i = 0; i < n; i++) noise(rig, { filter: 'bandpass', f0: jit(900, 0.2), f1: jit(2100, 0.2), q: 0.9, start: start + i * gap * jit(1, 0.2), dur: gap * 1.1, gain: g * (0.7 + 0.5 * Math.random()), attack: gap * 0.35 });
}
/** 砂や小石が、ぱらぱら落ちる */
function pebbles(rig, { start = 0, dur = 0.35, n = 6, g = 0.05 }) {
  for (let i = 0; i < n; i++) noise(rig, { filter: 'bandpass', f0: jit(2600, 0.5), f1: jit(1500, 0.4), q: 6, start: start + Math.pow(Math.random(), 1.5) * dur, dur: 0.018, gain: g * (0.4 + 0.6 * Math.random()), attack: 0.001 });
}
/** 声の二音（ねーえ♡）。f：高さ、far：遠くの声（こもって、響く） */
function callTwo(rig, { start = 0, f = 392, g = 0.07, far = false, shape = 'a' }) {
  const m = far ? 0.55 : 1;
  hum(rig, { start, dur: 0.2, f, bend: 1.1, gain: g * m, shape: far ? 'u' : shape, breathy: 0.5 });
  hum(rig, { start: start + 0.19, dur: 0.42, f: f * 1.19, bend: 0.86, gain: g * 1.05 * m, shape: far ? 'u' : shape, breathy: 0.7 });
  if (!far) hum(rig, { start: start + 0.62, dur: 0.34, f: f * 1.19, bend: 0.86, gain: g * 0.24, shape: 'u', breathy: 0.9 });   // 廊下の奥へ、こだま
}
/** 小走り：ぱた、ぱた……（近づく） */
function patter(rig, { start = 0, n = 6, gap = 0.12, g = 0.12 }) {
  for (let i = 0; i < n; i++) {
    const t = start + i * gap * (1 - 0.03 * i);
    const a = g * (0.35 + 0.65 * (i + 1) / n);
    tone(rig, { type: 'triangle', f0: jit(190, 0.08), f1: 95, start: t, dur: 0.05, gain: a, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: jit(1500, 0.15), f1: 800, q: 1.6, start: t, dur: 0.03, gain: a * 0.55, attack: 0.001 });
  }
}

export const MOMENT_SYNTH = {
  // ================= 登る・落ちる =================
  /** 木の梯子の段：とっ、きし（体の重みで、横木が鳴く） */
  rungWood(rig) {
    tone(rig, { type: 'triangle', f0: jit(240, 0.06), f1: 150, dur: 0.06, gain: 0.2, attack: 0.002 });
    tone(rig, { type: 'sine', f0: jit(610, 0.08), f1: 480, dur: 0.035, gain: 0.07, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 1700, f1: 900, q: 1.6, dur: 0.02, gain: 0.12, attack: 0.001 });
    for (let i = 0; i < 4; i++) noise(rig, { filter: 'bandpass', f0: jit(720 + 60 * i, 0.06), q: 20, start: 0.05 + i * 0.022, dur: 0.03, gain: 0.08, attack: 0.006 });   // きし
  },
  /** 鉄の梯子・はしご段：こん、と輪が残る */
  rungMetal(rig) {
    const f = jit(520, 0.05);
    for (const [k, a, d] of [[1, 0.12, 0.2], [2.76, 0.08, 0.14], [5.4, 0.045, 0.08]]) tone(rig, { type: 'sine', f0: f * k, start: 0, dur: d, gain: a, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 1500, q: 2, dur: 0.016, gain: 0.14, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 170, f1: 105, dur: 0.05, gain: 0.12, attack: 0.002 });
  },
  /** 綱・蔓・布：ぎゅっ（握って、繊維がきしむ） */
  rungRope(rig) {
    noise(rig, { filter: 'bandpass', f0: 620, f1: 420, q: 3, dur: 0.09, gain: 0.16, attack: 0.02 });
    for (let i = 0; i < 5; i++) noise(rig, { filter: 'bandpass', f0: jit(1150, 0.2), q: 16, start: 0.02 + i * 0.02, dur: 0.022, gain: 0.07, attack: 0.004 });
    tone(rig, { type: 'triangle', f0: 130, f1: 95, start: 0.02, dur: 0.06, gain: 0.08, attack: 0.01 });
  },
  /** 飛び降りた：ふわっ、と体が浮いて、風が落ちていく。k：高さ */
  dropWhoosh(rig) {
    const k = K(rig, 0.4);
    const L = 0.24 + 0.3 * k;
    noise(rig, { filter: 'lowpass', f0: 500, f1: 260, q: 0.9, dur: 0.07, gain: 0.16, attack: 0.004 });   // 足が離れる
    whoosh(rig, { start: 0.03, dur: L, f0: 2600, f1: 520, gain: 0.2 + 0.08 * k, q: 0.9 });
    flutter(rig, { start: 0.06, n: 2 + Math.round(4 * k), gap: 0.065, g: 0.09 });
    tone(rig, { type: 'sine', f0: 660, f1: 240 - 60 * k, start: 0.05, dur: L, gain: 0.045, attack: 0.05 });
  },
  /** 着地（主人公・重い）：どっ、と膝が沈んで、砂が落ちる。k：高さ */
  landHeavy(rig) {
    const k = K(rig, 0.4);
    tone(rig, { type: 'sine', f0: 118 - 24 * k, f1: 42, dur: 0.16 + 0.14 * k, gain: 0.34 + 0.16 * k, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 160, q: 0.9, dur: 0.1 + 0.08 * k, gain: 0.26 + 0.1 * k, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 2200, f1: 1100, q: 1, dur: 0.03, gain: 0.12, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 700, f1: 300, q: 0.7, start: 0.05, dur: 0.24 + 0.2 * k, gain: 0.07 + 0.05 * k, attack: 0.05 });   // 砂ぼこり
    pebbles(rig, { start: 0.08, dur: 0.3 + 0.2 * k, n: 4 + Math.round(6 * k), g: 0.06 });
    if (k > 0.5) breath(rig, { start: 0.1, dur: 0.22, gain: 0.05, mouth: 0.3 });   // 息が詰まる
  },
  /** 着地（女の子）：とんっ、とつま先で降りて、ふわっと裾が遅れて落ちる。k：高さ */
  landLight(rig) {
    const k = K(rig, 0.4);
    tone(rig, { type: 'triangle', f0: jit(260, 0.05), f1: 120, dur: 0.07, gain: 0.24 + 0.08 * k, attack: 0.002 });
    tone(rig, { type: 'sine', f0: 92, f1: 50, dur: 0.12, gain: 0.16 + 0.12 * k, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 1900, f1: 1000, q: 1.4, dur: 0.022, gain: 0.14, attack: 0.001 });
    boing(rig, { start: 0.05, f0: 250, f1: 170, dur: 0.24, gain: 0.05 + 0.03 * k });   // ふわん
    flutter(rig, { start: 0.07, n: 2, gap: 0.09, g: 0.08 });
    tone(rig, { type: 'sine', f0: 1175, start: 0.12, dur: 0.28, gain: 0.03, attack: 0.004 });
    hum(rig, { start: 0.2, dur: 0.16, f: 392, bend: 1.08, gain: 0.03, shape: 'n', breathy: 0.8 });   // ふふっ
  },
  /** 転げ落ちる：がたん、どたっ、どさっ */
  tumble(rig) {
    [[0, 0.8], [0.13, 0.65], [0.29, 1]].forEach(([t, g], i) => {
      tone(rig, { type: 'triangle', f0: jit(180 - 26 * i, 0.06), f1: 60, start: t, dur: 0.1, gain: 0.26 * g, attack: 0.002 });
      noise(rig, { filter: 'lowpass', f0: 1100 - 200 * i, f1: 220, q: 1, start: t, dur: 0.08, gain: 0.24 * g, attack: 0.002 });
      skinHit(rig, { start: t, gain: 0.1 * g, body: 1.1, bright: 0.8 });
    });
    pebbles(rig, { start: 0.3, dur: 0.4, n: 8, g: 0.055 });
    breath(rig, { start: 0.4, dur: 0.24, gain: 0.05, mouth: 0.5 });
  },
  /** 見上げる高さから、影が落ちてくる前ぶれ：天井がみしっ、砂がぱらぱら、衣ずれ */
  overheadCreak(rig) {
    for (let i = 0; i < 6; i++) noise(rig, { filter: 'bandpass', f0: jit(430 + 30 * i, 0.08), q: 18, start: i * 0.05, dur: 0.055, gain: 0.13, attack: 0.012 });
    pebbles(rig, { start: 0.12, dur: 0.6, n: 10, g: 0.07 });
    noise(rig, { filter: 'bandpass', f0: 3200, f1: 1800, q: 1, start: 0.3, dur: 0.3, gain: 0.05, attack: 0.12 });
    hum(rig, { start: 0.55, dur: 0.24, f: 440, bend: 0.94, gain: 0.024, shape: 'n', breathy: 1 });   // くす……
  },

  // ================= 呼ぶ・来る =================
  /** 「ねーえ♡」：女の子が、別の子を呼ぶ。声が、廊下の奥へ抜けていく。p：声の高さ（0〜1。女の子ごと） */
  callGirl(rig) {
    const p = clamp01(rig.params?.p ?? 0.5);
    const f = 330 + 120 * p;
    breath(rig, { dur: 0.12, gain: 0.04, inhale: true, mouth: 0.5 });
    callTwo(rig, { start: 0.1, f, g: 0.085 });
    chime(rig, { f: 659, start: 0.16, dur: 0.7, gain: 0.03, bright: 0.8 });
    noise(rig, { filter: 'bandpass', f0: 900, f1: 600, q: 0.7, start: 0.35, dur: 0.7, gain: 0.03, attack: 0.2 });   // 奥の響き
  },
  /** 「はぁい♡」：呼ばれた子の返事。遠くから */
  callReply(rig) {
    const p = clamp01(rig.params?.p ?? 0.5);
    const f = 370 + 130 * p;
    hum(rig, { start: 0, dur: 0.16, f, bend: 1.12, gain: 0.05, shape: 'a', breathy: 0.6 });
    hum(rig, { start: 0.15, dur: 0.2, f: f * 1.26, bend: 0.96, gain: 0.055, shape: 'a', breathy: 0.6 });
    hum(rig, { start: 0.34, dur: 0.32, f: f * 1.12, bend: 0.88, gain: 0.045, shape: 'u', breathy: 0.8 });
    noise(rig, { filter: 'bandpass', f0: 800, f1: 500, q: 0.7, start: 0.1, dur: 0.7, gain: 0.028, attack: 0.2 });
  },
  /** 何人もの足音が、ぱたぱた近づいてくる。k：人数 */
  gatherSteps(rig) {
    const k = K(rig, 0.4);
    const n = 1 + Math.round(2 * k);
    for (let i = 0; i < n; i++) patter(rig, { start: i * 0.07 * jit(1, 0.3), n: 6, gap: 0.118 + 0.014 * i, g: 0.15 / Math.sqrt(n) });
    for (let i = 0; i < n; i++) hum(rig, { start: 0.32 + i * 0.13, dur: 0.1, f: [392, 349, 440][i % 3], bend: 1.08, gain: 0.024, shape: 'n', breathy: 0.9 });
  },

  // ================= 物陰から、出てくる（所ごと）=================
  /** 草むら・生け垣：がさっ、がさがさっ */
  rustleOut(rig) {
    for (let i = 0; i < 7; i++) noise(rig, { filter: 'bandpass', f0: jit(3600, 0.3), f1: jit(2200, 0.3), q: 1.1, start: i * 0.04 * jit(1, 0.4), dur: 0.05, gain: 0.16 * (i < 2 ? 1 : 0.7), attack: 0.008 });
    pluck(rig, { f: 587, start: 0.2, dur: 0.4, gain: 0.04 });
    patter(rig, { start: 0.18, n: 2, gap: 0.12, g: 0.12 });
  },
  /** 物陰・柱の後ろ・暗がり：息をひそめていた影が、すうっと前へ。ヒールが二つ */
  shadowStep(rig) {
    noise(rig, { filter: 'bandpass', f0: 300, f1: 1700, q: 1.6, dur: 0.34, gain: 0.13, attack: 0.3 });
    vib(rig, { type: 'triangle', f0: 196, f1: 185, dur: 0.6, gain: 0.05, attack: 0.25, vibHz: 4, vibDepth: 3 });
    for (const t of [0.34, 0.56]) {
      tone(rig, { type: 'triangle', f0: jit(900, 0.04), f1: 420, start: t, dur: 0.04, gain: 0.16, attack: 0.001 });
      noise(rig, { filter: 'bandpass', f0: 2600, f1: 1500, q: 2, start: t, dur: 0.02, gain: 0.12, attack: 0.001 });
    }
    hum(rig, { start: 0.62, dur: 0.24, f: 330, bend: 0.92, gain: 0.032, shape: 'n', breathy: 0.9 });
  },
  /** 湯けむり・水ぎわ：ちゃぷ、ざぁ……と、水から上がる */
  waterRise(rig) {
    for (let i = 0; i < 8; i++) bubble(rig, { start: i * 0.035 * jit(1, 0.4), f: jit(480 + 60 * i, 0.2), rise: 1.8, gain: 0.08 });
    noise(rig, { filter: 'bandpass', f0: 900, f1: 2400, q: 0.8, start: 0.12, dur: 0.4, gain: 0.14, attack: 0.14 });
    for (let i = 0; i < 6; i++) bubble(rig, { start: 0.45 + 0.09 * i * jit(1, 0.3), f: jit(1300, 0.25), rise: 1.6, gain: 0.05 });   // しずくが落ちる
    breath(rig, { start: 0.5, dur: 0.36, gain: 0.045, mouth: 0.5 });
  },
  /** 幕・カーテン・のれん・扉のかげ：しゃっ、と布が開く */
  curtainOut(rig) {
    noise(rig, { filter: 'bandpass', f0: 1400, f1: 4200, q: 1.1, dur: 0.2, gain: 0.2, attack: 0.06 });
    for (let i = 0; i < 6; i++) tone(rig, { type: 'sine', f0: jit(3400, 0.12), start: 0.02 + i * 0.026, dur: 0.03, gain: 0.05, attack: 0.001 });   // 金具
    flutter(rig, { start: 0.18, n: 3, gap: 0.08, g: 0.09 });
    pluck(rig, { f: 494, start: 0.22, dur: 0.4, gain: 0.05 });
  },
  /** 鏡・水晶・ガラス：表が波打って、しずかに抜け出る */
  mirrorOut(rig) {
    [880, 1175, 1319].forEach((f, i) => glass(rig, { f, start: i * 0.09, dur: 0.8, gain: 0.05 }));
    vib(rig, { type: 'sine', f0: 440, f1: 660, dur: 0.6, gain: 0.05, attack: 0.3, vibHz: 9, vibDepth: 16 });
    noise(rig, { filter: 'highpass', f0: 5200, f1: 3400, q: 0.7, start: 0.05, dur: 0.5, gain: 0.03, attack: 0.25 });
  },
  /** ロッカー・掃除箱・隠し戸：がちゃ、きぃ、ばたん */
  lockerOut(rig) {
    noise(rig, { filter: 'bandpass', f0: 2400, f1: 1200, q: 3, dur: 0.03, gain: 0.2, attack: 0.001 });
    tone(rig, { type: 'sine', f0: 640, f1: 600, dur: 0.12, gain: 0.08, attack: 0.001 });
    for (let i = 0; i < 6; i++) noise(rig, { filter: 'bandpass', f0: 700 + 70 * i, q: 22, start: 0.07 + i * 0.03, dur: 0.035, gain: 0.09, attack: 0.008 });
    tone(rig, { type: 'triangle', f0: 170, f1: 80, start: 0.3, dur: 0.1, gain: 0.24, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 1200, f1: 300, q: 1, start: 0.3, dur: 0.1, gain: 0.18, attack: 0.002 });
    patter(rig, { start: 0.38, n: 2, gap: 0.11, g: 0.12 });
  },
  /** 花・香り：つぼみが、ふわっと開いて、花びらが散る */
  bloomOut(rig) {
    pad(rig, { f: 330, dur: 0.6, gain: 0.04, attack: 0.25 });
    [659, 784, 988, 1175].forEach((f, i) => pluck(rig, { f, start: 0.12 + i * 0.05, dur: 0.5, gain: 0.05 }));
    noise(rig, { filter: 'bandpass', f0: 2400, f1: 5200, q: 0.9, start: 0.1, dur: 0.4, gain: 0.06, attack: 0.18 });
  },
  /** 霧・香のけむり：空気が集まって、かたちになる */
  mistForm(rig) {
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 500, q: 1.1, dur: 0.6, gain: 0.12, attack: 0.4 });
    noise(rig, { filter: 'lowpass', f0: 300, f1: 700, q: 1.2, dur: 0.6, gain: 0.1, attack: 0.5 });
    vib(rig, { type: 'sine', f0: 392, f1: 523, start: 0.2, dur: 0.6, gain: 0.05, attack: 0.3, vibHz: 6, vibDepth: 6 });
    chime(rig, { f: 523, start: 0.56, dur: 0.6, gain: 0.05, bright: 0.8 });
    breath(rig, { start: 0.56, dur: 0.4, gain: 0.05, mouth: 0.4 });
  },
  /** 分身・幻が消える：ふっ…… */
  clonePuff(rig) {
    noise(rig, { filter: 'bandpass', f0: 1800, f1: 500, q: 0.9, dur: 0.24, gain: 0.14, attack: 0.02 });
    tone(rig, { type: 'sine', f0: 740, f1: 300, dur: 0.26, gain: 0.06, attack: 0.01 });
    glass(rig, { f: 988, start: 0.06, dur: 0.4, gain: 0.022 });
  },

  // ================= 体が、言うことを聞かない・しのいだ =================
  /** 足がもつれる：よろ、よろっ。膝が笑う */
  legTangle(rig) {
    [0, 0.12, 0.2, 0.36].forEach((t, i) => {
      tone(rig, { type: 'triangle', f0: jit(150, 0.12), f1: 80, start: t, dur: 0.06, gain: 0.16, attack: 0.002 });
      noise(rig, { filter: 'bandpass', f0: 800, f1: 420, q: 1.2, start: t + 0.01, dur: 0.09, gain: 0.08, attack: 0.02 });   // 引きずる
      if (i === 3) heartbeat(rig, { start: t + 0.12, gain: 0.26 });
    });
    vib(rig, { type: 'sine', f0: 311, f1: 233, start: 0.1, dur: 0.6, gain: 0.05, attack: 0.05, vibHz: 7, vibDepth: 12 });
  },
  /** 力が入らない：ぎゅ……と握って、ほどける。甘いため息 */
  faintNo(rig) {
    noise(rig, { filter: 'bandpass', f0: 500, f1: 900, q: 3, dur: 0.16, gain: 0.12, attack: 0.1 });
    vib(rig, { type: 'sine', f0: 392, f1: 262, start: 0.14, dur: 0.6, gain: 0.07, attack: 0.03, vibHz: 6, vibDepth: 9 });
    tone(rig, { type: 'triangle', f0: 131, f1: 87, start: 0.16, dur: 0.5, gain: 0.08, attack: 0.03 });
    breath(rig, { start: 0.2, dur: 0.5, gain: 0.07, mouth: 0.5 });
    heartbeat(rig, { start: 0.32, gain: 0.24 });
  },
  /** 蔓・布・尾が巻きつく：しゅるしゅるっ、きゅっ */
  vineCoil(rig) {
    for (let i = 0; i < 4; i++) noise(rig, { filter: 'bandpass', f0: jit(1100 + 320 * i, 0.08), f1: jit(1700 + 380 * i, 0.08), q: 2.2, start: i * 0.075, dur: 0.09, gain: 0.12, attack: 0.03 });
    noise(rig, { filter: 'bandpass', f0: 1400, f1: 900, q: 14, start: 0.32, dur: 0.08, gain: 0.16, attack: 0.01 });
    tone(rig, { type: 'triangle', f0: 180, f1: 130, start: 0.32, dur: 0.1, gain: 0.12, attack: 0.004 });
  },
  /** 弱いところに、深く入った（クリティカル♡）：きぃん、と澄んで、どくん */
  critCharm(rig) {
    [1175, 1397, 1760].forEach((f, i) => glass(rig, { f, start: i * 0.02, dur: 0.7, gain: 0.055 }));
    tone(rig, { type: 'sine', f0: 110, f1: 44, dur: 0.3, gain: 0.32, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 3000, f1: 900, q: 1.4, dur: 0.12, gain: 0.14, attack: 0.002 });
    heartbeat(rig, { start: 0.16, gain: 0.36 });
    hum(rig, { start: 0.2, dur: 0.3, f: 349, bend: 0.88, gain: 0.03, shape: 'a', breathy: 0.9 });
  },
  /** 印・記録・深さが、ひとつ増えた：ぽっ（数が多いほど高い）。n：いくつ目 */
  meterTick(rig) {
    const n = Math.max(0, Math.min(12, rig.params?.n ?? 3));
    const f = 392 * 2 ** ([0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19, 20][Math.round(n)] / 12);
    tone(rig, { type: 'sine', f0: f * 0.86, f1: f, dur: 0.04, gain: 0.1, attack: 0.002 });
    tone(rig, { type: 'triangle', f0: f, start: 0.02, dur: 0.22, gain: 0.1, attack: 0.004 });
    tone(rig, { type: 'sine', f0: f * 2, start: 0.02, dur: 0.12, gain: 0.035, attack: 0.002 });
  },
  /** 甘い考えが、頭の中をよぎる：自分のものではない声が、うしろから */
  thoughtDrift(rig) {
    noise(rig, { filter: 'bandpass', f0: 900, f1: 2600, q: 2, dur: 0.4, gain: 0.05, attack: 0.36 });
    hum(rig, { start: 0.3, dur: 0.36, f: 330, bend: 0.94, gain: 0.04, shape: 'u', breathy: 1.1 });
    hum(rig, { start: 0.38, dur: 0.4, f: 392, bend: 0.92, gain: 0.024, shape: 'u', breathy: 1.1 });
    vib(rig, { type: 'sine', f0: 622, f1: 587, start: 0.3, dur: 0.7, gain: 0.03, attack: 0.12, vibHz: 4.5, vibDepth: 5 });
  },
  /** ふりほどいた・押し返した・止めた：ぱしっ、と離れて、息を吸う */
  shakeOff(rig) {
    noise(rig, { filter: 'bandpass', f0: 1700, f1: 3800, q: 1, dur: 0.1, gain: 0.2, attack: 0.02 });
    skinHit(rig, { start: 0.05, gain: 0.16, body: 0.6, bright: 1.2 });
    tone(rig, { type: 'triangle', f0: 392, f1: 587, start: 0.08, dur: 0.18, gain: 0.08, attack: 0.01 });
    breath(rig, { start: 0.16, dur: 0.24, gain: 0.06, inhale: true, mouth: 0.6 });
  },
  /** 床や体に、ぴちゃっと落ちる・抜ける：ぬるん */
  slipOut(rig) {
    noise(rig, { filter: 'bandpass', f0: 1500, f1: 480, q: 5, dur: 0.2, gain: 0.16, attack: 0.03 });
    tone(rig, { type: 'sine', f0: 360, f1: 190, dur: 0.18, gain: 0.08, attack: 0.02 });
    wetBits(rig, { start: 0.12, dur: 0.18, count: 6, lo: 500, hi: 1900, q: 12, gain: 0.07 });
    roomTail(rig, 0.2, 0.02);
  }
};
