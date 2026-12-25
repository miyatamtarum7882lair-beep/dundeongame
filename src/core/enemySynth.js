// File: src/core/enemySynth.js
// 敵の固有技と、状態異常・選択肢の合成音。audio.js の SYNTH に合流する。
// 本番の音は public/assets/se/<SE ID>.ogg などを置くと、そちらが優先される。
import { tone, noise, vib, chime, sparkle, syllables, heartbeat, whoosh, boing, smack, bubble, slosh, grains, suckReal, breath, pluck, mallet, glass, pad } from './synthParts.js';

// 短いくすくす笑い（罠の音に添える）
function insultGiggleLite(rig, start) {
  for (let i = 0; i < 3; i++) tone(rig, { type: 'triangle', f0: 1319 + (i % 2) * 196, start: start + i * 0.07, dur: 0.05, gain: 0.05 });
}

// 吸われる音を、チャームポイントの部位ごとに少し変える（expSquish・expDrained）
//   pitch・len：高さと長さの倍率／extra：その部位だけの音／chimes：吸われたときの鈴の音
const SQUISH_BY_ATTR = {
  // 口：ちゅうっと吸い上げる、湿った吸引音（上がっていく）
  mouth: { pitch: 1.15, len: 0.9, chimes: [2093, 1760, 1319], custom: (rig, s) => chupo(rig, s),
    extra: (rig, len) => noise(rig, { filter: 'bandpass', f0: 700, f1: 1900, q: 6, start: 0.04 * len, dur: 0.18 * len, gain: 0.16, attack: 0.04 }) },
  // 胸：むにゅうっと沈む、柔らかく低いうねり
  bust: { pitch: 0.82, len: 1.25, chimes: [1568, 1319, 1047], custom: (rig, s) => munyu(rig, s),
    extra: (rig, len) => noise(rig, { filter: 'lowpass', f0: 260, f1: 120, q: 1.4, start: 0.05 * len, dur: 0.3 * len, gain: 0.24, attack: 0.08 }) },
  // 尻：ずしっと重く、押しつぶす
  hip: { pitch: 0.7, len: 1.1, chimes: [1319, 1047, 784], custom: (rig, s) => dosun(rig, s),
    extra: (rig, len) => tone(rig, { f0: 90, f1: 48, start: 0.02, dur: 0.22 * len, gain: 0.26, attack: 0.004 }) },
  // 足（2026-11-22）：ドチュッ、ドチュッ……と、重く湿って踏みこまれる（custom：ふつうの「ぐにっ」の代わりに鳴らす）
  foot: { pitch: 1.05, len: 0.85, chimes: [1760, 1397, 1175], custom: (rig, s) => dochu(rig, s) },
  // 手：きゅっと絡めて、指先から抜けていく（高く短い）
  hand: { pitch: 1.3, len: 0.75, chimes: [2349, 1976, 1568], custom: (rig, s) => shiko(rig, s),
    extra: (rig, len) => tone(rig, { type: 'triangle', f0: 1400, f1: 2200, start: 0.05 * len, dur: 0.1 * len, gain: 0.05, attack: 0.01 }) },
  // 太もも（むちももバニー。その子の drainSound）：ぎゅうっと締めつけて、搾り出す
  thigh: { pitch: 0.9, len: 1.1, chimes: [1568, 1319, 1047], custom: (rig, s) => gyuu(rig, s),
    extra: (rig, len) => noise(rig, { filter: 'lowpass', f0: 160, f1: 300, q: 2, start: 0.02, dur: 0.3 * len, gain: 0.18, attack: 0.1 }) },
  all: { pitch: 1, len: 1, chimes: [2093, 1760, 1319] }
};

// ---- 吸われる音の部品（2026-11-22。できるだけ生々しく）----
//   本物の湿った音は「とても短い、狭い帯域の粒」がばらばらに弾けてできている（wetBits）。
//   肌が当たる音は、乾いた高い割れ＋こもった肉の重み（skinHit）。最後に部屋の響き（roomTail）。
//   同じ音のくり返しに聞こえないように、高さと間を毎回少しずつずらす（jit）
export const jit = (v, r = 0.08) => v * (1 + (Math.random() * 2 - 1) * r);

/**
 * 漏れ出す音（2026-11-23。踏みこぼし）：低い、湿ったぶるぶる。のこぎり波を低く絞って、音の大きさを不規則に震わせる（ぶりゅりゅっ）。
 *   f0 → f1：高さ／flutter：震えの速さ／cutoff：こもり具合（低いほど、こもって生々しい）
 */
function sputter(rig, { start = 0, dur = 0.4, f0 = 95, f1 = 60, gain = 0.3, flutter = 26, cutoff = 520 }) {
  const { ctx, out, t0, rate } = rig;
  const t = t0 + start;
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(f0 * rate, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1) * rate, t + dur);
  const filt = ctx.createBiquadFilter();
  filt.type = 'lowpass';
  filt.Q.value = 3;
  filt.frequency.setValueAtTime(cutoff * 1.4, t);
  filt.frequency.exponentialRampToValueAtTime(cutoff * 0.5, t + dur);
  // 震え：方形の LFO で、音の大きさを ぶる・ぶる と切る（速さも少しずつ落ちる）
  const amp = ctx.createGain();
  amp.gain.value = 0;
  const lfo = ctx.createOscillator();
  lfo.type = 'square';
  lfo.frequency.setValueAtTime(flutter * (0.9 + 0.2 * Math.random()), t);
  lfo.frequency.linearRampToValueAtTime(flutter * 0.55, t + dur);
  const depth = ctx.createGain();
  depth.gain.value = 0.5;
  const bias = ctx.createConstantSource ? ctx.createConstantSource() : null;
  const env = ctx.createGain();
  env.gain.value = 0;   // 2026-12-07：始まる前は無音（プチッを防ぐ）
  env.gain.setValueAtTime(0.0001, t);
  env.gain.linearRampToValueAtTime(gain, t + 0.03);
  env.gain.setValueAtTime(gain, t + dur * 0.6);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  lfo.connect(depth).connect(amp.gain);
  if (bias) { bias.offset.value = 0.5; bias.connect(amp.gain); bias.start(t); bias.stop(t + dur + 0.05); }
  osc.connect(filt).connect(amp).connect(env).connect(out);
  osc.start(t);
  lfo.start(t);
  osc.stop(t + dur + 0.05);
  lfo.stop(t + dur + 0.05);
  rig.sources.push(osc, lfo, ...(bias ? [bias] : []));
  rig.end = Math.max(rig.end, start + dur + 0.05);
}

/** 漏れ出す一回分：ぶりゅっ（震え）→ べちゃっ（床に重く落ちる）→ ぬちゃ・ぽたっ（粘って垂れる）。k：深刻さ（0〜1） */
function leakOut(rig, start = 0, k = 0.5) {
  const len = 0.22 + 0.25 * k + 0.1 * Math.random();
  noise(rig, { filter: 'lowpass', f0: 380, f1: 160, q: 2, start, dur: len, gain: 0.1 + 0.08 * k, attack: 0.02 });   // こもった、空気が押し出される
  sputter(rig, { start, dur: len, f0: jit(110 - 25 * k), f1: jit(55), gain: 0.22 + 0.14 * k, flutter: 22 + 10 * Math.random(), cutoff: 460 + 180 * Math.random() });
  const hit = start + len * 0.85;
  // べちゃっ（2026-11-29：重い粘液が床に広がる。ドン、という太鼓の音にならないように、下降の sine は弱く・短く）
  tone(rig, { type: 'sine', f0: jit(120), f1: 55, start: hit, dur: 0.12, gain: 0.16 + 0.08 * k, attack: 0.003 });
  noise(rig, { filter: 'lowpass', f0: 1300, f1: 160, q: 0.9, start: hit, dur: 0.16, gain: 0.3 + 0.1 * k, attack: 0.002 });   // 広がる塊
  noise(rig, { filter: 'bandpass', f0: jit(2400), f1: 900, q: 1.2, start: hit, dur: 0.05, gain: 0.1 + 0.04 * k, attack: 0.001 });   // しぶきの、はじけ
  slosh(rig, { start: hit, dur: 0.32, count: 10 + Math.round(8 * k), lo: 220, hi: 1400, gain: 0.07 + 0.03 * k, dense: 0.8 });   // ぬちゃ（粘って、泡がはじける）
  for (let i = 0; i < 3; i++) bubble(rig, { start: hit + 0.24 + 0.14 * i + 0.05 * Math.random(), f: jit(700 + 200 * i, 0.15), rise: 2.2, gain: 0.07 - 0.015 * i });   // ぽたっ、ぽた（垂れた滴）
  return hit + 0.6;
}

/** 湿った粒：数ミリ秒の、狭い帯域の粒が、ばらばらの高さで弾ける（ぬちゅ・くちゅの水っぽさ） */
//   2026-11-29：粒のおよそ 6 割を「泡」（上向きにすべる、はじける音）に。ノイズの粒だけだと、さらさらした作り物に聞こえた
export function wetBits(rig, { start = 0, dur = 0.2, count = 6, lo = 500, hi = 2400, q = 14, gain = 0.08 }) {
  // 2026-12-02：本物の唾の粒（キスの録音の立ち上がりを、ごく短く）。帯域は、合成の粒と同じあたりに
  const mid = Math.sqrt(lo * hi);
  const real = grains(rig, { src: 'kiss', start, dur, count: Math.max(1, Math.round(count * 0.55)), len: [0.012, 0.035], rate: [Math.max(0.5, lo / 1000), Math.min(1.9, hi / 1300)], gain: gain * 2.4, filter: 'bandpass', f: mid, q: 0.9 });
  if (real) gain *= 0.62;
  for (let i = 0; i < count; i++) {
    const t = start + Math.random() * dur;
    const f = lo * Math.pow(hi / lo, Math.random());
    if (Math.random() < 0.6) bubble(rig, { start: t, f: f * 0.8, rise: 1.4 + Math.random() * 0.9, gain: gain * (0.5 + 0.5 * Math.random()) });
    else noise(rig, { filter: 'bandpass', f0: f, f1: f * (0.7 + 0.7 * Math.random()), q, start: t, dur: 0.008 + 0.016 * Math.random(), gain: gain * (0.45 + 0.55 * Math.random()), attack: 0.001 });
  }
}

/** 肌が当たる：ぱちっと乾いた高い割れ（肌）と、こもった肉の重み。body：重さ／bright：肌の割れの高さ */
export function skinHit(rig, { start = 0, gain = 0.3, body = 1, bright = 1 }) {
  // 2026-12-02：湿った肌どうしの、ぺちっ（唇の音を低く落とすと、汗ばんだ肌が当たる音になる）
  grains(rig, { src: 'smack', start, dur: 0.005, count: 1, len: [0.04, 0.07], rate: [0.42 * bright, 0.55 * bright], gain: gain * 1.1, filter: 'lowpass', f: 2600 * bright, q: 0.7 });
  noise(rig, { filter: 'highpass', f0: jit(1700 * bright), f1: jit(900 * bright), q: 0.7, start, dur: 0.026, gain: gain * 0.65, attack: 0.001 });
  noise(rig, { filter: 'bandpass', f0: jit(950), f1: 380, q: 1.1, start, dur: 0.05, gain: gain * 0.45, attack: 0.001 });
  noise(rig, { filter: 'lowpass', f0: 440, f1: 110, q: 1, start, dur: 0.09 * body, gain: gain * 0.75 * body, attack: 0.002 });
  tone(rig, { type: 'sine', f0: jit(125), f1: 48, start, dur: 0.1 * body, gain: gain * 0.9 * body, attack: 0.002 });
}

/** 部屋の響き：音のあとに、かすかに残る（すぐそばで鳴っている感じ） */
export function roomTail(rig, start, gain = 0.04, dur = 0.16) {
  noise(rig, { filter: 'bandpass', f0: 900, f1: 360, q: 0.6, start, dur, gain, attack: 0.012 });
}

/**
 * 口：ちゅぽっ、ちゅううっ。唇が吸いついて（ちゅ）、離れて（ぽっ）、また吸いついて長く吸い上げる（ちゅううっ）
 *   ちゅ：細い隙間を空気が吸われる、狭い帯域の上昇と湿った粒／ぽっ：空洞の、低い破裂／ちゅううっ：吸い上げが、脈打ちながら上がる
 */
export function chupo(rig, s = 0.5) {
  const a = 0.09 + 0.03 * s;
  noise(rig, { filter: 'bandpass', f0: jit(700), f1: jit(1600), q: 9, dur: a, gain: 0.13, attack: a * 0.8 });
  wetBits(rig, { dur: a, count: 4, lo: 800, hi: 2800, q: 16, gain: 0.08 });
  // ぽっ
  tone(rig, { type: 'sine', f0: jit(540), f1: 170, start: a, dur: 0.035, gain: 0.3, attack: 0.001 });
  noise(rig, { filter: 'lowpass', f0: 1300, f1: 300, q: 2, start: a, dur: 0.04, gain: 0.2, attack: 0.001 });
  noise(rig, { filter: 'bandpass', f0: 2500, f1: 1200, q: 4, start: a + 0.004, dur: 0.022, gain: 0.07, attack: 0.001 });
  // ちゅううっ：短い吸い上げを重ねて、脈打つように（一つごとに少し高く）
  const b = a + 0.08;
  const n = 4 + Math.round(2 * s);
  for (let i = 0; i < n; i++) {
    const t = b + i * 0.055;
    noise(rig, { filter: 'bandpass', f0: jit(620 + 120 * i), f1: jit(900 + 220 * i), q: 8, start: t, dur: 0.07, gain: (0.08 + 0.02 * i) * (0.8 + 0.4 * Math.random()), attack: 0.03 });
  }
  noise(rig, { filter: 'bandpass', f0: 1400, f1: 3000, q: 5, start: b, dur: n * 0.055, gain: 0.04, attack: n * 0.04 });   // 吸われる息の、細い高み
  suckReal(rig, { start: b, dur: n * 0.055, gain: 0.09, s });   // 2026-12-02：本物の吸い付きの録音
  wetBits(rig, { start: b, dur: n * 0.055, count: 6 + Math.round(6 * s), lo: 700, hi: 3200, q: 16, gain: 0.08 });
  // 離れる：小さな ちゅぱっ と、糸を引く名残
  const e = b + n * 0.055;
  tone(rig, { type: 'sine', f0: jit(700), f1: 260, start: e, dur: 0.028, gain: 0.16, attack: 0.001 });
  noise(rig, { filter: 'bandpass', f0: 1800, f1: 900, q: 5, start: e, dur: 0.03, gain: 0.08, attack: 0.001 });
  wetBits(rig, { start: e + 0.02, dur: 0.1, count: 3, lo: 1000, hi: 2600, q: 14, gain: 0.04 });
  roomTail(rig, e, 0.03);
}

/**
 * 胸：むにゅうっ。柔らかい重みが、ゆっくり押しつぶされ（む）、肌どうしがこすれて空気が逃げ（にゅ）、沈みきって戻る（うっ）
 */
export function munyu(rig, s = 0.5) {
  const L = 0.34 + 0.24 * s;
  noise(rig, { filter: 'lowpass', f0: jit(400), f1: 110, q: 1.6, dur: L, gain: 0.3, attack: L * 0.4 });
  tone(rig, { type: 'sine', f0: jit(100), f1: 60, dur: L * 0.9, gain: 0.16, attack: L * 0.35 });
  // にゅ：中域が、ゆっくり形を変える（柔らかいものが、隙間を押し広げる）
  noise(rig, { filter: 'bandpass', f0: jit(460), f1: jit(860), q: 4, start: L * 0.2, dur: L * 0.6, gain: 0.12, attack: L * 0.3 });
  noise(rig, { filter: 'bandpass', f0: jit(860), f1: jit(520), q: 5, start: L * 0.45, dur: L * 0.4, gain: 0.07, attack: L * 0.2 });
  // 肌のこすれ（ごく小さく、ざらっと）
  noise(rig, { filter: 'bandpass', f0: jit(2300), f1: jit(1500), q: 1.1, start: L * 0.15, dur: L * 0.6, gain: 0.03, attack: L * 0.3 });
  wetBits(rig, { start: L * 0.25, dur: L * 0.6, count: 3 + Math.round(4 * s), lo: 380, hi: 1300, q: 10, gain: 0.06 });
  grains(rig, { src: 'kiss', start: L * 0.2, dur: L * 0.6, count: 3 + Math.round(3 * s), len: [0.05, 0.1], rate: [0.32, 0.5], gain: 0.16, filter: 'lowpass', f: 1100, q: 0.8 });   // 2026-12-02：むにゅっと粘る肉
  // うっ：沈みきって、ゆっくり揺り戻す
  noise(rig, { filter: 'lowpass', f0: 280, f1: 140, q: 2, start: L * 0.85, dur: 0.18, gain: 0.14, attack: 0.03 });
  tone(rig, { type: 'sine', f0: 72, f1: 58, start: L * 0.85, dur: 0.16, gain: 0.08, attack: 0.03 });
  roomTail(rig, L * 0.9, 0.025, 0.2);
}

/**
 * 尻：ドスン。重いお尻が落ちてくる（肌が当たる割れと、床まで響く深い沈み）。そのあと、ぷるん……と肉が揺れて収まる
 */
export function dosun(rig, s = 0.5) {
  skinHit(rig, { gain: 0.42, body: 1.5, bright: 0.85 });
  tone(rig, { type: 'sine', f0: jit(88), f1: 30, dur: 0.34, gain: 0.55, attack: 0.002 });
  noise(rig, { filter: 'lowpass', f0: 320, f1: 55, q: 1.2, dur: 0.32, gain: 0.32, attack: 0.002 });
  wetBits(rig, { start: 0.008, dur: 0.1, count: 3 + Math.round(2 * s), lo: 450, hi: 1500, q: 10, gain: 0.05 });
  grains(rig, { src: 'smack', start: 0.004, dur: 0.01, count: 1, len: [0.08, 0.12], rate: [0.3, 0.38], gain: 0.22, filter: 'lowpass', f: 900, q: 0.7 });   // 2026-12-02：重い肉の、べちっ
  // ぷるん：小さくなっていく揺れ（柔らかいほど、よく揺れる）
  const n = 2 + Math.round(2 * s);
  for (let i = 1; i <= n; i++) {
    const t = 0.06 + 0.065 * i;
    noise(rig, { filter: 'lowpass', f0: 260, f1: 120, q: 3, start: t, dur: 0.06, gain: (0.17 / i) * (0.6 + 0.8 * s), attack: 0.006 });
    tone(rig, { type: 'sine', f0: 96, f1: 70, start: t, dur: 0.05, gain: 0.1 / i, attack: 0.006 });
  }
  roomTail(rig, 0.05, 0.05, 0.24);
}

/**
 * 手：きゅっ、しこっ、しこっ。手のひらが滑り（こすれ）、湿ったまま握りしめ（きゅっ）、止まる（しこっ）。だんだん速く
 */
export function shiko(rig, s = 0.5) {
  const n = 3;
  let t = 0;
  for (let i = 0; i < n; i++) {
    const g = i === n - 1 ? 1 : 0.78;
    const up = i % 2 === 0;
    noise(rig, { filter: 'bandpass', f0: jit(up ? 1300 : 2500), f1: jit(up ? 2500 : 1300), q: 2.2, start: t, dur: 0.075, gain: 0.085 * g, attack: 0.02 });
    wetBits(rig, { start: t + 0.01, dur: 0.07, count: 3 + Math.round(3 * s), lo: 800, hi: 3400, q: 15, gain: 0.07 * g });
    grains(rig, { src: 'kiss', start: t + 0.02, dur: 0.05, count: 1, len: [0.04, 0.07], rate: [0.6, 0.8], gain: 0.12 * g, filter: 'bandpass', f: 1400, q: 0.8 });   // 2026-12-02：湿った手のひら
    noise(rig, { filter: 'bandpass', f0: jit(1100), f1: jit(1500), q: 18, start: t + 0.05, dur: 0.035, gain: 0.065 * g, attack: 0.004 });   // きゅっ（肌が鳴く）
    noise(rig, { filter: 'lowpass', f0: 620, f1: 220, q: 1.4, start: t + 0.068, dur: 0.035, gain: 0.15 * g, attack: 0.002 });   // しこっ
    tone(rig, { type: 'sine', f0: jit(180), f1: 110, start: t + 0.068, dur: 0.03, gain: 0.06 * g, attack: 0.002 });
    t += jit(0.13 - 0.02 * i, 0.06);
  }
  roomTail(rig, t, 0.025);
}

/**
 * 太もも：ぎゅうっ。太ももが閉じて圧がかかり（低い圧が強まる）、肌どうしがきしみ、締めきって、湿ったまま押し出される
 */
export function gyuu(rig, s = 0.5) {
  const L = 0.4 + 0.16 * s;
  noise(rig, { filter: 'lowpass', f0: 140, f1: 340, q: 2.4, dur: L, gain: 0.26, attack: L * 0.5 });
  tone(rig, { type: 'sine', f0: 68, f1: 104, dur: L, gain: 0.12, attack: L * 0.5 });
  // きしみ：とても狭い帯域が、かすかに上がる（肌と肌が締まって鳴く）
  noise(rig, { filter: 'bandpass', f0: jit(780), f1: jit(1150), q: 22, start: L * 0.3, dur: L * 0.55, gain: 0.05, attack: L * 0.25 });
  noise(rig, { filter: 'bandpass', f0: jit(1600), f1: jit(2150), q: 25, start: L * 0.5, dur: L * 0.35, gain: 0.03, attack: L * 0.15 });
  wetBits(rig, { start: L * 0.2, dur: L * 0.6, count: 2 + Math.round(2 * s), lo: 400, hi: 1200, q: 10, gain: 0.04 });
  // 締めきって、押し出される
  const p = L * 0.9;
  noise(rig, { filter: 'lowpass', f0: 520, f1: 150, q: 1.5, start: p, dur: 0.11, gain: 0.22, attack: 0.004 });
  tone(rig, { type: 'sine', f0: jit(130), f1: 60, start: p, dur: 0.1, gain: 0.16, attack: 0.003 });
  wetBits(rig, { start: p, dur: 0.12, count: 4 + Math.round(3 * s), lo: 500, hi: 1800, q: 12, gain: 0.07 });
  grains(rig, { src: 'kiss', start: p - 0.02, dur: 0.1, count: 2 + Math.round(2 * s), len: [0.05, 0.09], rate: [0.38, 0.55], gain: 0.15, filter: 'lowpass', f: 1300, q: 0.8 });   // 2026-12-02：締めきって、押し出される肉の粘り
  roomTail(rig, p + 0.03, 0.03, 0.18);
}

/**
 * ドチュッ、ドチュッ：足で踏みこまれて、経験値が押し出される。2 回（柔らかいほど、低く湿って長い）
 *   ド：低く沈む重い打撃／チュ：湿った吸着がはじける／ッ：短い水っぽい抜け
 */
export function dochu(rig, s = 0.5) {
  const wet = 0.7 + 0.6 * s;
  for (let i = 0; i < 2; i++) {
    const t = i * jit(0.15 + 0.04 * s, 0.06);
    const g = i ? 0.85 : 1;
    // ド：低い打撃（すばやく沈む）と、こもった押しつぶし
    skinHit(rig, { start: t, gain: 0.2 * g, body: 0.6, bright: 1.1 });   // 足の裏が、ぱちっと当たる
    tone(rig, { type: 'sine', f0: jit(150 - 30 * s), f1: 46, start: t, dur: 0.12, gain: 0.5 * g, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 520, f1: 140, q: 1.4, start: t, dur: 0.09, gain: 0.34 * g * wet, attack: 0.002 });
    // チュ：湿った吸着が、はじける（狭い帯域が下から上へ）
    noise(rig, { filter: 'bandpass', f0: jit(480), f1: 1500 + 300 * Math.random(), q: 7, start: t + 0.035, dur: 0.06 + 0.03 * s, gain: 0.24 * g * wet, attack: 0.004 });
    wetBits(rig, { start: t + 0.03, dur: 0.08, count: 4 + Math.round(3 * s), lo: 500, hi: 2200, q: 13, gain: 0.08 * g });
    grains(rig, { src: 'smack', start: t + 0.03, dur: 0.01, count: 1, len: [0.06, 0.09], rate: [0.5, 0.65], gain: 0.2 * g * wet, filter: 'lowpass', f: 1800, q: 0.7 });   // 2026-12-02：チュ：本物の吸着が、はじける
    noise(rig, { filter: 'bandpass', f0: 1900, f1: 900, q: 5, start: t + 0.07, dur: 0.045, gain: 0.12 * g, attack: 0.003 });
    // ッ：短い水っぽい抜け
    noise(rig, { filter: 'highpass', f0: 2600, f1: 1600, q: 0.8, start: t + 0.1, dur: 0.025, gain: 0.08 * g, attack: 0.002 });
  }
  roomTail(rig, 0.3, 0.035, 0.18);
}

export const ENEMY_SYNTH = {
  // ---- 2026-11-30：新しい手（combatTactics.js）----
  // 抱え上げられる：ふわっと浮く息と、布のこすれ、どくん
  carryLift(rig) {
    noise(rig, { filter: 'bandpass', f0: 700, f1: 1500, q: 1.2, dur: 0.35, gain: 0.08, attack: 0.1 });
    tone(rig, { type: 'sine', f0: 220, f1: 330, dur: 0.3, gain: 0.05, attack: 0.08 });
    heartbeat(rig, { start: 0.2, gain: 0.35 });
  },
  // 鈴をつけられた：かちっと留まる音と、ちりりん
  bellAttach(rig) {
    noise(rig, { filter: 'highpass', f0: 3200, f1: 2400, q: 1, dur: 0.03, gain: 0.1, attack: 0.001 });
    for (let i = 0; i < 3; i++) chime(rig, { f: 2637, start: 0.05 + 0.09 * i, dur: 0.5, gain: 0.05 - 0.01 * i, bright: 1.6 });
  },
  // 歩くたびの鈴：ちりん
  heroBell(rig) {
    chime(rig, { f: 2637 * (0.97 + 0.06 * Math.random()), dur: 0.45, gain: 0.05, bright: 1.6 });
    chime(rig, { f: 3520, start: 0.04, dur: 0.3, gain: 0.025, bright: 1.4 });
  },
  // 声真似：遠くから「たすけて」と聞こえる、か細い声（囁きの音節を高めに）
  mimicCall(rig) {
    syllables(rig, { count: 4, gap: 0.13, f0: 2300, spread: 500, q: 4, gain: 0.12 });
    vib(rig, { type: 'triangle', f0: 520, f1: 470, start: 0.05, dur: 0.6, gain: 0.04, attack: 0.08, vibHz: 6, vibDepth: 10 });
  },
  // 包囲された：まわりから、ひたひたと寄る足音と、低い不協和
  surroundSting(rig) {
    for (let i = 0; i < 4; i++) noise(rig, { filter: 'highpass', f0: 2400, f1: 1600, q: 1, start: 0.07 * i, dur: 0.03, gain: 0.06, attack: 0.001 });
    tone(rig, { type: 'sawtooth', f0: 98, f1: 92, start: 0.1, dur: 0.6, gain: 0.05, attack: 0.05 });
    tone(rig, { type: 'sawtooth', f0: 104, f1: 98, start: 0.1, dur: 0.6, gain: 0.04, attack: 0.05 });
    heartbeat(rig, { start: 0.2, gain: 0.4 });
  },
  // 限界に入った（2026-12-01）：底が抜けるような低い落下・速い二つの鼓動・高い耳鳴り
  limitEnter(rig) {
    tone(rig, { type: 'sine', f0: 220, f1: 55, dur: 0.9, gain: 0.08, attack: 0.01 });
    tone(rig, { type: 'sawtooth', f0: 110, f1: 52, dur: 1.0, gain: 0.03, attack: 0.02 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 120, q: 1, dur: 0.7, gain: 0.12, attack: 0.01 });
    for (let i = 0; i < 4; i++) heartbeat(rig, { start: 0.15 + 0.32 * i, gain: 0.45 - 0.06 * i });
    tone(rig, { type: 'sine', f0: 3520, f1: 3400, start: 0.3, dur: 1.4, gain: 0.012, attack: 0.4 });
    chime(rig, { f: 1245, start: 0.5, dur: 1.0, gain: 0.04, bright: 1.1 });
  },
  // 封印（2026-12-01）：じゃらじゃらと鎖が巻きつき、重い錠が「がちゃん」と下りる。最後に、低く濁った鈴
  sealLock(rig) {
    for (let i = 0; i < 7; i++) noise(rig, { filter: 'bandpass', f0: 3200 + 400 * (i % 3), f1: 2200, q: 6, start: 0.04 * i + 0.01 * Math.random(), dur: 0.035, gain: 0.07, attack: 0.001 });
    for (let i = 0; i < 4; i++) chime(rig, { f: 1900 + 260 * i, start: 0.03 + 0.06 * i, dur: 0.12, gain: 0.02, bright: 2.2 });
    tone(rig, { type: 'sine', f0: 130, f1: 48, start: 0.42, dur: 0.35, gain: 0.12, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 1400, f1: 200, q: 1, start: 0.42, dur: 0.18, gain: 0.16, attack: 0.002 });
    noise(rig, { filter: 'highpass', f0: 4200, f1: 3000, q: 1, start: 0.5, dur: 0.02, gain: 0.12, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 466, f1: 460, start: 0.55, dur: 0.9, gain: 0.03, attack: 0.01 });
    tone(rig, { type: 'triangle', f0: 494, f1: 490, start: 0.55, dur: 0.9, gain: 0.025, attack: 0.01 });
    roomTail(rig, 0.4, 0.04, 0.2);
  },
  // 結界（2026-12-01）：光の壁が立ちのぼる「ふぃぃん」と、上っていく鈴、最後に澄んだ「きぃん」（params.pre：構えの前触れ。短く小さく）
  barrierRise(rig) {
    const pre = rig.params?.pre ? 0.5 : 1;
    tone(rig, { type: 'sine', f0: 330, f1: 1320, dur: 0.6 * pre, gain: 0.05, attack: 0.3 * pre });
    tone(rig, { type: 'sawtooth', f0: 110, f1: 112, dur: 0.8 * pre, gain: 0.018, attack: 0.2 });
    noise(rig, { filter: 'bandpass', f0: 1800, f1: 5200, q: 3, dur: 0.6 * pre, gain: 0.05, attack: 0.25 * pre });
    const notes = [1047, 1319, 1568, 2093];
    for (let i = 0; i < notes.length; i++) chime(rig, { f: notes[i], start: (0.08 + 0.1 * i) * pre, dur: 0.6, gain: 0.035, bright: 1.5 });
    if (pre >= 1) {
      chime(rig, { f: 2637, start: 0.55, dur: 1.4, gain: 0.05, bright: 1.8 });
      chime(rig, { f: 3951, start: 0.56, dur: 1.0, gain: 0.025, bright: 1.8 });
    }
    roomTail(rig, 0.5, 0.03, 0.25);
  },
  // おねだり：甘くすがる、上ずった鈴と、短い息（主人公は話さないので、声は出さない）
  begPlead(rig) {
    noise(rig, { filter: 'bandpass', f0: 1200, f1: 1800, q: 2, dur: 0.18, gain: 0.05, attack: 0.04 });
    chime(rig, { f: 1047, start: 0.05, dur: 0.5, gain: 0.05, bright: 1.2 });
    chime(rig, { f: 1319, start: 0.16, dur: 0.6, gain: 0.05, bright: 1.2 });
    chime(rig, { f: 1760, start: 0.28, dur: 0.8, gain: 0.045, bright: 1.3 });
    heartbeat(rig, { start: 0.1, gain: 0.3 });
  },
  // 溜め（2026-11-30）：params.sec かけて上がっていくうなり・速くなる鼓動・最後に甘い鈴（big：必殺の溜め。低い和音も）
  chargeRise(rig) {
    const sec = Math.max(0.6, Math.min(3, rig.params?.sec ?? 1.2));
    const big = rig.params?.big ? 1 : 0;
    tone(rig, { type: 'sawtooth', f0: 110, f1: 440, dur: sec, gain: 0.035 + 0.02 * big, attack: sec * 0.8 });
    tone(rig, { type: 'sine', f0: 220, f1: 880, dur: sec, gain: 0.04, attack: sec * 0.7 });
    noise(rig, { filter: 'bandpass', f0: 600, f1: 3200, q: 2, dur: sec, gain: 0.03, attack: sec * 0.9 });
    const n = Math.max(2, Math.round(sec / 0.3));
    for (let i = 0; i < n; i++) heartbeat(rig, { start: sec * (1 - Math.pow(1 - i / n, 1.6)), gain: 0.2 + 0.2 * (i / n) });
    chime(rig, { f: 1568, start: sec - 0.05, dur: 0.6, gain: 0.05, bright: 1.2 });
    if (big) { tone(rig, { type: 'sawtooth', f0: 55, f1: 55, dur: sec, gain: 0.04, attack: sec * 0.5 }); chime(rig, { f: 2093, start: sec, dur: 0.8, gain: 0.05, bright: 1.3 }); }
  },
  // 感覚共有がつながった（2026-11-30）：糸がぴんと張る高い響き・重なる二つの鼓動・甘い鈴
  senseLink(rig) {
    tone(rig, { type: 'sine', f0: 1760, f1: 1980, dur: 0.5, gain: 0.05, attack: 0.01 });
    tone(rig, { type: 'triangle', f0: 880, f1: 990, start: 0.02, dur: 0.6, gain: 0.04, attack: 0.02 });
    heartbeat(rig, { start: 0.12, gain: 0.35 });
    heartbeat(rig, { start: 0.26, gain: 0.25 });
    chime(rig, { f: 1319, start: 0.18, dur: 0.7, gain: 0.05, bright: 1.1 });
    chime(rig, { f: 1568, start: 0.3, dur: 0.7, gain: 0.04, bright: 1.1 });
  },
  // 感覚共有がほどけた：糸がぷつっと切れて、響きが下がって消える
  senseBreak(rig) {
    noise(rig, { filter: 'highpass', f0: 3000, f1: 2200, q: 1, dur: 0.025, gain: 0.08, attack: 0.001 });
    tone(rig, { type: 'sine', f0: 1320, f1: 520, start: 0.02, dur: 0.4, gain: 0.05, attack: 0.005 });
  },
  // ---- 2026-11-29：足りなかった音 ----
  // まき散らされた主人公が、びくっと身をすくめる：体が震える低いこもり・短い息の詰まり・鼓動 1 回（主人公は話さないので、声は出さない）
  heroFlinch(rig) {
    noise(rig, { filter: 'lowpass', f0: 260, f1: 120, q: 1.2, dur: 0.18, gain: 0.18, attack: 0.004 });
    noise(rig, { filter: 'bandpass', f0: 1400, f1: 900, q: 2, start: 0.02, dur: 0.09, gain: 0.05, attack: 0.03 });   // 息が詰まる
    heartbeat(rig, { start: 0.08, gain: 0.32 });
  },
  // 雫が床に落ちた（落ちたマスで。params.size 1〜4：大きいほど重く・泡が多い）
  spillSplat(rig) {
    const k = Math.max(0, Math.min(1, ((rig.params?.size ?? 1) - 1) / 3));
    noise(rig, { filter: 'lowpass', f0: 1500 - 400 * k, f1: 180, q: 0.9, dur: 0.1 + 0.08 * k, gain: 0.18 + 0.12 * k, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 1100, q: 1.3, dur: 0.035, gain: 0.07, attack: 0.001 });   // ぴちゃ
    tone(rig, { type: 'sine', f0: 110 - 20 * k, f1: 60, dur: 0.08 + 0.05 * k, gain: 0.06 + 0.08 * k, attack: 0.003 });
    slosh(rig, { start: 0.005, dur: 0.18 + 0.12 * k, count: 5 + Math.round(8 * k), lo: 260, hi: 1800, gain: 0.05 + 0.02 * k, dense: 0.9 });
  },
  // こぼれ連鎖が伸びた：粘る泡のあとに、上がっていく甘い鈴（連鎖が長いほど高く・多く）
  spillChain(rig) {
    const n = Math.max(2, Math.min(7, rig.params?.n ?? 2));
    slosh(rig, { dur: 0.16, count: 6, lo: 400, hi: 1600, gain: 0.05, dense: 0.5 });
    const base = [659, 784, 880, 1047, 1175, 1319][n - 2] ?? 1319;
    for (let i = 0; i < Math.min(4, n); i++) chime(rig, { f: base * Math.pow(2, (i * 4) / 12), start: 0.08 + 0.07 * i, dur: 0.5, gain: 0.05, bright: 1.2 });
    heartbeat(rig, { start: 0.05, gain: 0.25 + 0.04 * n });
  },
  // みんなが、こぼれへ寄っていく：くすくす笑う息と、近づくヒールの気配、ぬちゅっ
  collectStir(rig) {
    syllables(rig, { count: 4, gap: 0.08, f0: 3000, spread: 900, gain: 0.06 });
    for (let i = 0; i < 3; i++) noise(rig, { filter: 'highpass', f0: 2600, f1: 1800, q: 1, start: 0.1 + 0.12 * i, dur: 0.03, gain: 0.07 - 0.015 * i, attack: 0.001 });
    slosh(rig, { start: 0.3, dur: 0.15, count: 5, lo: 400, hi: 1500, gain: 0.04 });
  },
  // ---- スキルウェブ（2026-11-21。battle/combatTree.js・ui/webAltarView.js）----
  // 2026-11-21：低く、不穏に（「このままだと、やばい」）。高い鈴はやめ、低いうなり・増四度・沈む鼓動で
  // ノードが開いた：低い糸がぶぅんと震え、増四度の暗い和音が沈み、重い鼓動（約 1.4 秒）
  webNode(rig) {
    vib(rig, { type: 'sawtooth', f0: 73, f1: 65, dur: 1.1, gain: 0.11, attack: 0.03, vibHz: 7, vibDepth: 3 });
    noise(rig, { filter: 'lowpass', f0: 420, f1: 120, q: 1.6, dur: 0.6, gain: 0.18, attack: 0.02 });
    tone(rig, { type: 'sine', f0: 82, f1: 41, start: 0.05, dur: 0.45, gain: 0.45, attack: 0.004 });
    [147, 208, 294].forEach((f, i) => chime(rig, { f, start: 0.12 + i * 0.1, dur: 1.1, gain: 0.07, bright: 0.6 }));
    heartbeat(rig, { start: 0.6, gain: 0.6 });
  },
  // ブリッジが開いた：二本の低い糸がつながる。うなりがせり上がり、暗い和音が重なって、鼓動が二つ（約 2 秒）
  webBridge(rig) {
    vib(rig, { type: 'sawtooth', f0: 49, f1: 73, dur: 1.5, gain: 0.13, attack: 0.5, vibHz: 5, vibDepth: 3 });
    noise(rig, { filter: 'bandpass', f0: 120, f1: 520, q: 2.5, dur: 1.0, gain: 0.2, attack: 0.6 });
    tone(rig, { type: 'sine', f0: 88, f1: 34, start: 0.75, dur: 0.6, gain: 0.55, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 110, q: 0.9, start: 0.75, dur: 0.4, gain: 0.26, attack: 0.002 });
    [110, 156, 185, 220].forEach((f, i) => chime(rig, { f, start: 0.8 + i * 0.07, dur: 1.4, gain: 0.07, bright: 0.65 }));
    heartbeat(rig, { start: 1.15, gain: 0.7 });
    heartbeat(rig, { start: 1.55, gain: 0.55 });
  },
  // 中央が開いた（魔性）：地の底からのうなりが長くせり上がり、沈黙、どぉん。暗い和音が尾を引き、遅い鼓動（約 3 秒）
  webCore(rig) {
    vib(rig, { type: 'sawtooth', f0: 33, f1: 62, dur: 1.6, gain: 0.15, attack: 0.9, vibHz: 4, vibDepth: 3 });
    noise(rig, { filter: 'bandpass', f0: 80, f1: 700, q: 2, dur: 1.5, gain: 0.24, attack: 1.0 });
    tone(rig, { type: 'sine', f0: 70, f1: 26, start: 1.7, dur: 1.0, gain: 0.7, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 1200, f1: 80, q: 0.9, start: 1.7, dur: 0.7, gain: 0.32, attack: 0.002 });
    [73, 104, 147, 156, 208].forEach((f, i) => chime(rig, { f: f * 2, start: 1.75 + i * 0.06, dur: 1.8, gain: 0.07, bright: 0.6 }));
    heartbeat(rig, { start: 2.2, gain: 0.8 });
    heartbeat(rig, { start: 2.8, gain: 0.6 });
  },
  // 2026-12-09：ウェブが 1 つ進んだ（小さな知らせ・冒険の終わりの全体図）。糸を指ではじく「ぴん」と、甘い鈴が一つ。
  //   params.step：何個目か（0〜）。進むほど、音が一段ずつ上がる（「進んだ」感）。約 0.5 秒
  webStep(rig) {
    const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    const step = Math.max(0, Math.min(SCALE.length - 1, Math.round(rig.params?.step ?? 0)));
    const f = 392 * 2 ** (SCALE[step] / 12);
    tone(rig, { type: 'triangle', f0: f * 2, f1: f * 1.98, dur: 0.09, gain: 0.07, attack: 0.002 });   // ぴん（糸）
    noise(rig, { filter: 'bandpass', f0: f * 3, f1: f * 2, q: 6, dur: 0.05, gain: 0.05, attack: 0.001 });
    chime(rig, { f, start: 0.01, dur: 0.5, gain: 0.09, bright: 0.8 });
    tone(rig, { type: 'sine', f0: 120, f1: 70, start: 0.02, dur: 0.12, gain: 0.12, attack: 0.004 });   // とくん（小さく）
  },
  // 冒険の終わりの全体図：進んだ分を数え終えた。上へ駆け上がる鈴と、ゆっくりの鼓動（約 1.6 秒）
  webRecap(rig) {
    const n = Math.max(1, Math.min(6, Math.round(rig.params?.n ?? 4)));
    [0, 4, 7, 12, 16, 19].slice(0, n).forEach((st, i) => chime(rig, { f: 330 * 2 ** (st / 12), start: i * 0.07, dur: 1.2, gain: 0.07, bright: 0.7 }));
    noise(rig, { filter: 'bandpass', f0: 900, f1: 2400, q: 1.2, dur: 0.6, gain: 0.06, attack: 0.3 });
    heartbeat(rig, { start: 0.5, gain: 0.45 });
  },
  // チャームポイントで直接：溜め。息を吸い込むように、湿った空気がふくらんでいく（とくん、とくん）
  strikeCharge(rig) {
    const d = Math.max(0.4, Math.min(1.6, rig.params?.sec ?? 0.9));
    noise(rig, { filter: 'bandpass', f0: 260, f1: 900, q: 1.6, dur: d, gain: 0.16, attack: d * 0.85 });
    vib(rig, { type: 'triangle', f0: 110, f1: 165, dur: d, gain: 0.05, attack: d * 0.7, vibHz: 5, vibDepth: 4 });
    heartbeat(rig, { start: 0, gain: 0.35 });
    heartbeat(rig, { start: d * 0.55, gain: 0.5 });
  },
  // 経験値が漏れ出る（2026-11-22）：くちゅ、くちゅ……と湿った音のあと、ぴゅっ、ぴゅっ……と経験値がこぼれる
  //   params.k（0〜1）：漏れる量（多いほど、くちゅくちゅが多く、ぴゅっが多く、低く太い）
  expLeak(rig) {
    const k = Math.max(0, Math.min(1, rig.params?.k ?? 0.5));
    const squish = 2 + Math.round(2 * k);
    for (let i = 0; i < squish; i++) {
      const s = i * (0.07 + 0.02 * Math.random());
      // くちゅ：湿った帯域ノイズが、すばやく上下する（Q を高く）
      noise(rig, { filter: 'bandpass', f0: 520 + 180 * Math.random(), f1: 1500 + 500 * Math.random(), q: 7, start: s, dur: 0.05, gain: 0.11 + 0.05 * k, attack: 0.004 });
      noise(rig, { filter: 'bandpass', f0: 1800, f1: 700, q: 5, start: s + 0.03, dur: 0.045, gain: 0.07 + 0.04 * k, attack: 0.003 });
      tone(rig, { type: 'sine', f0: 230 + 60 * Math.random(), f1: 140, start: s, dur: 0.05, gain: 0.05 + 0.04 * k, attack: 0.003 });   // ぬちゅっとした重み
    }
    const base = squish * 0.08;
    const pyu = 2 + Math.round(2 * k);
    for (let i = 0; i < pyu; i++) {
      const s = base + i * (0.11 - 0.02 * k);
      // ぴゅっ（2026-11-29）：細い流れが噴き出す（狭い帯域の勢い）と、泡。あとに、ぽたっ（滴）
      noise(rig, { filter: 'bandpass', f0: 900 - 120 * k, f1: 2600 - 300 * k, q: 6, start: s, dur: 0.07, gain: 0.07 + 0.03 * k, attack: 0.003 });
      bubble(rig, { start: s + 0.01, f: 700 - 100 * k, rise: 2.4, gain: 0.05 + 0.02 * k });
      noise(rig, { filter: 'bandpass', f0: 3200, f1: 1200, q: 3, start: s, dur: 0.06, gain: 0.04 + 0.02 * k, attack: 0.002 });
      bubble(rig, { start: s + 0.09 + 0.02 * Math.random(), f: jit(1000, 0.2), rise: 2, gain: 0.04 });
    }
  },
  // 実習で、ものにした技（2026-11-22）：金色にきらめく上昇と、甘い唸り・鼓動。params.n（1〜3）：ものにした回数
  masteredSkill(rig) {
    const n = Math.max(1, Math.min(3, rig.params?.n ?? 1));
    [0, 4, 7, 12, 16, 19].slice(0, 3 + n).forEach((d, i) => tone(rig, { type: 'triangle', f0: 523 * Math.pow(2, d / 12), start: i * 0.07, dur: 0.5, gain: 0.07, attack: 0.004 }));
    vib(rig, { type: 'sawtooth', f0: 220, f1: 330, dur: 0.9, gain: 0.04 + 0.015 * n, attack: 0.4, vibHz: 6, vibDepth: 8 });
    noise(rig, { filter: 'highpass', f0: 5000, f1: 9000, dur: 0.7, gain: 0.05, attack: 0.2 });
    heartbeat(rig, { start: 0.45, gain: 0.3 + 0.1 * n });
  },
  // セクシービーム（2026-11-21）
  //   beamCharge：胸元に光が集まる。上がっていく甘い唸りと、きらきら、とくん
  beamCharge(rig) {
    const d = Math.max(0.4, Math.min(1.4, rig.params?.sec ?? 0.8));
    vib(rig, { type: 'sine', f0: 320, f1: 1180, dur: d, gain: 0.07, attack: d * 0.9, vibHz: 9, vibDepth: 10 });
    vib(rig, { type: 'triangle', f0: 160, f1: 590, dur: d, gain: 0.045, attack: d * 0.9, vibHz: 6, vibDepth: 6 });
    noise(rig, { filter: 'bandpass', f0: 1800, f1: 5200, q: 3, dur: d, gain: 0.05, attack: d * 0.8 });
    for (let i = 0; i < 5; i++) tone(rig, { type: 'sine', f0: 1800 + i * 260, f1: 2400 + i * 300, start: d * (0.3 + 0.13 * i), dur: 0.06, gain: 0.03, attack: 0.004 });
    heartbeat(rig, { start: d * 0.6, gain: 0.35 });
  },
  //   sexyBeam：撃つ。甘い「びゅいーん」と、きらめく尾。params.near（0〜1）で太く低く（近いほど痛い）
  sexyBeam(rig) {
    const k = Math.max(0, Math.min(1, rig.params?.near ?? 0));
    tone(rig, { type: 'sawtooth', f0: 1500 - 500 * k, f1: 380 - 120 * k, dur: 0.42, gain: 0.07 + 0.04 * k, attack: 0.005 });
    vib(rig, { type: 'sine', f0: 900 - 300 * k, f1: 520 - 180 * k, dur: 0.55, gain: 0.09, attack: 0.01, vibHz: 22, vibDepth: 40 });
    noise(rig, { filter: 'bandpass', f0: 3200, f1: 900, q: 2.2, dur: 0.38, gain: 0.12 + 0.06 * k, attack: 0.004 });
    tone(rig, { type: 'sine', f0: 140 - 30 * k, f1: 70, dur: 0.3, gain: 0.18 + 0.2 * k, attack: 0.004 });   // 当たった重み
    for (let i = 0; i < 4; i++) tone(rig, { type: 'sine', f0: 2600 - i * 200, f1: 3100 - i * 220, start: 0.18 + i * 0.07, dur: 0.07, gain: 0.025, attack: 0.004 });   // 尾のきらめき
  },
  //   zeroBeamCharge：ゼロ距離。胸を押しつけたまま、低く唸って、ためる（震え）
  zeroBeamCharge(rig) {
    const d = Math.max(0.6, Math.min(2.0, rig.params?.sec ?? 1.0));
    vib(rig, { type: 'sawtooth', f0: 70, f1: 150, dur: d, gain: 0.07, attack: d * 0.85, vibHz: 14, vibDepth: 8 });
    vib(rig, { type: 'sine', f0: 400, f1: 1500, dur: d, gain: 0.06, attack: d * 0.9, vibHz: 11, vibDepth: 18 });
    noise(rig, { filter: 'lowpass', f0: 200, f1: 900, q: 2.5, dur: d, gain: 0.12, attack: d * 0.8 });
    heartbeat(rig, { start: d * 0.25, gain: 0.4 });
    heartbeat(rig, { start: d * 0.62, gain: 0.55 });
    heartbeat(rig, { start: d * 0.86, gain: 0.7 });
  },
  //   zeroBeam：ゼロ距離で弾ける。どん、と低い衝撃・ひび割れる光・長く尾を引く甘い唸り
  zeroBeam(rig) {
    tone(rig, { type: 'sine', f0: 110, f1: 38, dur: 0.6, gain: 0.6, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 1400, f1: 160, q: 1, dur: 0.6, gain: 0.4, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 5000, f1: 1500, q: 1.6, dur: 0.35, gain: 0.16, attack: 0.002 });
    tone(rig, { type: 'sawtooth', f0: 1100, f1: 260, dur: 0.7, gain: 0.07, attack: 0.004 });
    vib(rig, { type: 'sine', f0: 620, f1: 420, start: 0.1, dur: 1.0, gain: 0.08, attack: 0.05, vibHz: 18, vibDepth: 30 });
    for (let i = 0; i < 6; i++) tone(rig, { type: 'sine', f0: 2200 + i * 180, f1: 2900 + i * 200, start: 0.12 + i * 0.08, dur: 0.08, gain: 0.03, attack: 0.004 });
  },
  // チャームポイントで直接：むわっ。温かく湿った空気が一気に広がり、低くふくらんで、甘く溶ける
  muwa(rig) {
    noise(rig, { filter: 'lowpass', f0: 700, f1: 180, q: 0.9, dur: 0.7, gain: 0.34, attack: 0.03 });
    noise(rig, { filter: 'bandpass', f0: 1200, f1: 380, q: 1.4, dur: 0.55, gain: 0.18, attack: 0.02 });
    tone(rig, { type: 'sine', f0: 120, f1: 62, dur: 0.5, gain: 0.32, attack: 0.01 });
    noise(rig, { filter: 'highpass', f0: 4200, f1: 2400, q: 0.7, start: 0.02, dur: 0.4, gain: 0.05, attack: 0.15 });   // 熱気の、かすかなざわめき
    vib(rig, { type: 'triangle', f0: 220, f1: 196, start: 0.15, dur: 0.7, gain: 0.04, attack: 0.2, vibHz: 4, vibDepth: 5 });
  },
  // 冒険者が吸われている（リアルタイム）：湿った吸い付きが、ふくらんで吸い上げられる。部位ごとに質感が違う。params.k（0〜1）で激しく
  npcSuck(rig) {
    const A = SQUISH_BY_ATTR[rig.params?.attr] ?? SQUISH_BY_ATTR.all;
    const k = Math.max(0, Math.min(1, rig.params?.k ?? 0));
    const p = A.pitch * 0.72;   // 低めに（湿って、重い吸い上げ）
    const len = A.len * (1 - 0.25 * k);
    noise(rig, { filter: 'bandpass', f0: 380 * p, f1: (900 + 600 * k) * p, q: 5, dur: 0.26 * len, gain: 0.2, attack: 0.12 * len });
    noise(rig, { filter: 'lowpass', f0: 320 * p, f1: 150 * p, q: 1.3, dur: 0.24 * len, gain: 0.16 + 0.08 * k, attack: 0.05 });
    tone(rig, { type: 'sine', f0: 180 * p, f1: (260 + 160 * k) * p, start: 0.04, dur: 0.2 * len, gain: 0.06, attack: 0.06 });
    A.extra?.(rig, len * 0.7);
  },
  // 冒険者から、まとめて吸い込まれた：ごくっ、と飲み込む低い音、上がっていく吸い上げ、とくん
  //   2026-11-21：低く、生々しく。①溜めた唾液を吸い寄せる湿った音 ②喉が上下する「ごく」（低い共鳴が沈む）③喉の奥の小さな湿り ④重い鼓動
  npcGulp(rig) {
    const A = SQUISH_BY_ATTR[rig.params?.attr] ?? SQUISH_BY_ATTR.all;
    const k = Math.max(0, Math.min(1, rig.params?.k ?? 0));
    const p = A.pitch * 0.8;
    noise(rig, { filter: 'bandpass', f0: 420 * p, f1: 900 * p, q: 5, dur: 0.16, gain: 0.18, attack: 0.07 });   // ①
    noise(rig, { filter: 'lowpass', f0: 380, f1: 180, q: 1.4, dur: 0.14, gain: 0.14, attack: 0.05 });
    // ②ごく：喉の共鳴（低い帯域ノイズが沈む）と、低い押し下げ
    noise(rig, { filter: 'bandpass', f0: 330, f1: 120, q: 6, start: 0.15, dur: 0.16, gain: 0.42, attack: 0.012 });
    tone(rig, { type: 'sine', f0: 95, f1: 48, start: 0.15, dur: 0.2, gain: 0.5 + 0.1 * k, attack: 0.006 });
    tone(rig, { type: 'triangle', f0: 190, f1: 96, start: 0.16, dur: 0.09, gain: 0.12, attack: 0.004 });
    // ③喉の奥の湿り（ごくっ の「っ」）
    noise(rig, { filter: 'bandpass', f0: 900, f1: 500, q: 4, start: 0.29, dur: 0.04, gain: 0.12, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 260, f1: 90, q: 1, start: 0.3, dur: 0.22, gain: 0.12 + 0.06 * k, attack: 0.02 });
    heartbeat(rig, { start: 0.48, gain: 0.32 + 0.2 * k });   // ④
  },
  // 女の子のレベルが 100 の区切りを越えた：ふわっと上がる鈴と、ハートのはじける音
  enemyLvMilestone(rig) {
    // 2026-12-22：木をころころっと上って、ぷくっ（その子が育った。よく鳴るので短く）
    [392, 523, 698].forEach((f, i) => mallet(rig, { f, start: i * 0.055, dur: 0.2, gain: 0.13 }));
    bubble(rig, { start: 0.19, f: 480, rise: 2.0, dur: 0.07, gain: 0.1 });
  },
  // ---- イベント（battle/combatEvents.js）----
  // 敵の力が目覚めた：低く沈むうなりから、妖しい和音が開いて、鼓動とハートのきらめきが降る（約 2.6 秒）
  awakenUnlock(rig) {
    vib(rig, { type: 'sawtooth', f0: 42, f1: 84, dur: 1.4, gain: 0.14, attack: 0.5, vibHz: 5, vibDepth: 4 });
    noise(rig, { filter: 'bandpass', f0: 180, f1: 1200, q: 3, dur: 1.3, gain: 0.22, attack: 0.6 });
    // ふっと止まって、どんっ
    tone(rig, { type: 'sine', f0: 88, f1: 30, start: 1.3, dur: 0.8, gain: 0.6, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 1800, f1: 140, q: 0.9, start: 1.3, dur: 0.5, gain: 0.32, attack: 0.002 });
    // 妖しい和音（短調に、増四度を混ぜる）
    [311, 370, 466, 622, 740].forEach((f, i) => chime(rig, { f, start: 1.34 + i * 0.05, dur: 1.6, gain: 0.07, bright: 1.1 }));
    [1245, 1480, 1865].forEach((f, i) => chime(rig, { f, start: 1.6 + i * 0.09, dur: 1.0, gain: 0.045, bright: 1.4 }));
    sparkle(rig, { start: 1.45, count: 12, spread: 0.9, base: 1760, gain: 0.05 });
    heartbeat(rig, { start: 1.8, gain: 0.7 });
    heartbeat(rig, { start: 2.25, gain: 0.5 });
  },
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
  },
  // ---- 共通 ----
  // ハートが弾ける
  heartPop(rig) {
    tone(rig, { f0: 820, f1: 1500, dur: 0.08, gain: 0.16 });
    noise(rig, { f0: 3000, q: 1.5, dur: 0.05, gain: 0.12 });
    chime(rig, { f: 2093, start: 0.05, dur: 0.4, gain: 0.07 });
  },
  // 身をかわした
  missWhoosh(rig) {
    whoosh(rig, { f0: 1400, f1: 4200, dur: 0.18, gain: 0.2, q: 0.9 });
    chime(rig, { f: 1568, start: 0.08, dur: 0.4, gain: 0.06 });
  },
  // 技が強化（進化）した
  // 敵の技が強化された：主人公にとって悪い知らせ。沈む短調の鐘・低いうねり・重い鼓動
  skillEvolve(rig) {
    [622, 523, 466, 311].forEach((f, i) => chime(rig, { f, start: i * 0.12, dur: 1.0, gain: 0.08 }));
    vib(rig, { type: 'sawtooth', f0: 98, f1: 73, dur: 1.2, gain: 0.07, attack: 0.25, vibHz: 4, vibDepth: 5 });
    noise(rig, { filter: 'lowpass', f0: 600, f1: 180, q: 1.5, dur: 1.0, gain: 0.12, attack: 0.3 });
    tone(rig, { type: 'triangle', f0: 70, f1: 45, start: 0.55, dur: 0.3, gain: 0.35, attack: 0.004 });
    tone(rig, { type: 'triangle', f0: 62, f1: 40, start: 0.78, dur: 0.35, gain: 0.3, attack: 0.004 });
  },
  // 最上位技の構え：低いうねりがせり上がり、金色の鐘が重なっていく
  ultimateCharge(rig) {
    vib(rig, { type: 'sawtooth', f0: 55, f1: 110, dur: 1.4, gain: 0.09, attack: 0.5, vibHz: 6, vibDepth: 6 });
    noise(rig, { filter: 'bandpass', f0: 300, f1: 2400, q: 1.2, dur: 1.3, gain: 0.14, attack: 0.9 });
    [523, 659, 784, 1047].forEach((f, i) => chime(rig, { f, start: 0.3 + i * 0.22, dur: 1.0, gain: 0.06 }));
    heartbeat(rig, { start: 0.2, gain: 0.4 });
    heartbeat(rig, { start: 0.9, gain: 0.5 });
  },
  // 最上位技の発動：白い閃光の破裂、低い衝撃、甘い和音が長く尾を引く
  ultimateBoom(rig) {
    noise(rig, { filter: 'highpass', f0: 5000, f1: 1200, q: 0.8, dur: 0.25, gain: 0.25, attack: 0.002 });
    tone(rig, { type: 'triangle', f0: 120, f1: 32, dur: 0.9, gain: 0.55, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 1200, f1: 120, dur: 0.8, gain: 0.3, attack: 0.003 });
    [659, 831, 988, 1319, 1661].forEach((f, i) => chime(rig, { f, start: 0.12 + i * 0.06, dur: 2.2, gain: 0.07 }));
    vib(rig, { f0: 330, f1: 440, start: 0.3, dur: 1.8, gain: 0.07, attack: 0.4, vibHz: 5, vibDepth: 8 });
    sparkle(rig, { start: 0.2, gain: 0.08 });
    heartbeat(rig, { start: 0.6, gain: 0.6 });
  },
  // 選択肢が出た（甘い膨らみと鼓動）
  choiceAppear(rig) {
    vib(rig, { f0: 330, f1: 440, dur: 0.7, gain: 0.08, attack: 0.25, vibHz: 5, vibDepth: 6 });
    chime(rig, { f: 1319, start: 0.1, dur: 0.9, gain: 0.08 });
    chime(rig, { f: 1760, start: 0.22, dur: 0.9, gain: 0.06 });
    heartbeat(rig, { start: 0.3, gain: 0.35 });
  },
  // 選択肢の前置き：敵がにじり寄って誘う（甘い膨らみと鼓動）
  temptPrelude(rig) {
    vib(rig, { f0: 247, f1: 370, dur: 1.0, gain: 0.11, attack: 0.4, vibHz: 5, vibDepth: 7 });
    vib(rig, { type: 'triangle', f0: 494, f1: 740, dur: 1.0, gain: 0.04, attack: 0.4, vibHz: 5, vibDepth: 9 });
    syllables(rig, { start: 0.2, count: 4, gap: 0.12, f0: 2600, gain: 0.07 });
    heartbeat(rig, { start: 0.45, gain: 0.4 });
    chime(rig, { f: 1568, start: 0.9, dur: 0.8, gain: 0.07 });
  },
  // 永続デバフが深まった（重く沈む鐘・粘つく下降音・鼓動）
  debuffDeepen(rig) {
    chime(rig, { f: 233, dur: 1.8, gain: 0.2, bright: 1.4 });
    chime(rig, { f: 220, start: 0.05, dur: 1.8, gain: 0.12 });
    vib(rig, { f0: 660, f1: 165, start: 0.1, dur: 1.2, gain: 0.08, attack: 0.05, vibHz: 7, vibDepth: 18, release: 0.8 });
    noise(rig, { filter: 'lowpass', f0: 1200, f1: 200, start: 0.2, dur: 1.0, gain: 0.12, attack: 0.3 });
    heartbeat(rig, { start: 0.6, gain: 0.6 });
    heartbeat(rig, { start: 1.25, gain: 0.45 });
  },
  // 別の敵が拘束に加わった（どすっ＋ずぶっと沈む）
  bindJoin(rig) {
    tone(rig, { type: 'triangle', f0: 160, f1: 50, dur: 0.3, gain: 0.45, attack: 0.003 });
    noise(rig, { f0: 500, f1: 2600, q: 4, start: 0.05, dur: 0.4, gain: 0.18, attack: 0.25 });
    heartbeat(rig, { start: 0.3, gain: 0.5 });
    chime(rig, { f: 1319, start: 0.25, dur: 0.6, gain: 0.07 });
  },
  // 拘束の陣形が成立した（ぐるりと囲まれる）
  formationOn(rig) {
    [392, 466, 554, 659].forEach((f, i) => vib(rig, { type: 'triangle', f0: f, start: i * 0.06, dur: 0.9, gain: 0.05, attack: 0.2, vibHz: 6, vibDepth: 6 }));
    noise(rig, { f0: 400, f1: 3000, q: 3, dur: 0.8, gain: 0.12, attack: 0.5 });
    heartbeat(rig, { start: 0.4, gain: 0.5 });
  },
  // ---- 敵どうしの絆（チャームポイントのこすり合わせ）----
  // 始まり：二人の甘い声が重なる
  pairStart(rig) {
    vib(rig, { f0: 392, f1: 523, dur: 0.8, gain: 0.07, attack: 0.25, vibHz: 6, vibDepth: 8 });
    vib(rig, { f0: 494, f1: 659, start: 0.12, dur: 0.8, gain: 0.06, attack: 0.25, vibHz: 6.5, vibDepth: 8 });
    chime(rig, { f: 1568, start: 0.3, dur: 0.7, gain: 0.06 });
    heartbeat(rig, { start: 0.45, gain: 0.35 });
  },
  // こすり合わせの1回。params.attr で質感を変える（キス・むにゅ・すりすり）
  pairRub(rig) {
    const attr = rig.params?.attr ?? 'bust';
    const k = 0.8 + 0.4 * (rig.params?.progress ?? 0);
    if (attr === 'mouth') {
      smack(rig, { gain: 0.16 * k });
      noise(rig, { f0: 1800, f1: 900, q: 2, start: 0.05, dur: 0.18, gain: 0.05 * k });
    } else if (attr === 'bust' || attr === 'hip') {
      noise(rig, { filter: 'lowpass', f0: 700, f1: 260, q: 1.2, dur: 0.28, gain: 0.18 * k, attack: 0.05 });
      tone(rig, { type: 'sine', f0: attr === 'hip' ? 150 : 190, f1: 110, dur: 0.22, gain: 0.12 * k, attack: 0.03 });
    } else {
      noise(rig, { f0: 1400, f1: 2400, q: 3, dur: 0.22, gain: 0.08 * k, attack: 0.06 });
      noise(rig, { f0: 2400, f1: 1300, q: 3, start: 0.22, dur: 0.2, gain: 0.07 * k, attack: 0.05 });
    }
    chime(rig, { f: 1760 + 220 * k, start: 0.12, dur: 0.35, gain: 0.03 * k });
  },
  // 絆の段階が上がった
  pairStage(rig) {
    [659, 831, 988].forEach((f, i) => chime(rig, { f, start: i * 0.08, dur: 0.7, gain: 0.07 }));
    heartbeat(rig, { start: 0.25, gain: 0.45 });
  },
  // 30秒を完遂した：二人の和音と、大きな鼓動
  pairComplete(rig) {
    [523, 659, 784, 988, 1175, 1568].forEach((f, i) => chime(rig, { f, start: i * 0.06, dur: 1.2, gain: 0.07 }));
    vib(rig, { f0: 262, f1: 392, dur: 1.2, gain: 0.1, attack: 0.3, vibHz: 5, vibDepth: 8 });
    noise(rig, { filter: 'highpass', f0: 3000, f1: 8000, dur: 1.0, gain: 0.06, attack: 0.4 });
    heartbeat(rig, { start: 0.3, gain: 0.6 });
    heartbeat(rig, { start: 0.75, gain: 0.5 });
  },
  // ---- 追加18体・前半8体 ----
  // メイドたちの声がそろう（「せー、の……♡」）：三つの声が少しずつずれて重なる
  maidChorus(rig) {
    [0, 0.05, 0.1].forEach((d, i) => syllables(rig, { start: d, count: 3, f0: 2200 + i * 300, gain: 0.05 }));
    vib(rig, { f0: 392, f1: 523, start: 0.2, dur: 0.8, gain: 0.07, attack: 0.25, vibHz: 6, vibDepth: 8 });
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
    chime(rig, { f: 2637, dur: 0.5, gain: 0.08 });
    chime(rig, { f: 3520, start: 0.05, dur: 0.4, gain: 0.05 });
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
    vib(rig, { type: 'sine', f0: 659, f1: 523, start: 0.25, dur: 0.6, gain: 0.05, attack: 0.2, vibHz: 5, vibDepth: 6 });
  },
  // ---- 追加18体・後半10体 ----
  // 王家の鈴：澄んだ高い鐘が、静かに重なる
  royalBell(rig) {
    // 2026-12-22：手に持った呼び鈴。同じ高さで、ちりちりちりん
    for (let i = 0; i < 6; i++) glass(rig, { f: i % 2 ? 2230 : 2090, start: i * 0.062, dur: i === 5 ? 0.9 : 0.22, gain: i === 5 ? 0.075 : 0.05 });
  },
  // アイドルのきらめき
  idolSparkle(rig) {
    sparkle(rig, { count: 5, base: 2349, gain: 0.06 });
    chime(rig, { f: 1568, start: 0.08, dur: 0.6, gain: 0.06 });
    tone(rig, { type: 'triangle', f0: 880, f1: 1320, dur: 0.15, gain: 0.06, attack: 0.01 });
  },
  // ハート型のビーム：きゅいーんと伸びて、ぽわん
  heartBeam(rig) {
    vib(rig, { type: 'sawtooth', f0: 600, f1: 1800, dur: 0.45, gain: 0.05, attack: 0.05, vibHz: 18, vibDepth: 30 });
    noise(rig, { f0: 2000, f1: 5000, q: 2, dur: 0.4, gain: 0.08, attack: 0.1 });
    chime(rig, { f: 1760, start: 0.4, dur: 0.7, gain: 0.08 });
    heartbeat(rig, { start: 0.5, gain: 0.4 });
  },
  // サキュバスの吸精：低く長く吸い込む
  succubusSuck(rig) {
    noise(rig, { filter: 'bandpass', f0: 400, f1: 1600, q: 3, dur: 0.9, gain: 0.18, attack: 0.4 });
    vib(rig, { type: 'sine', f0: 110, f1: 220, dur: 0.9, gain: 0.12, attack: 0.3, vibHz: 6, vibDepth: 10 });
    heartbeat(rig, { start: 0.6, gain: 0.5 });
  },
  // ---- お金・装備・アイテム・商人 ----
  // 貢ぐ：硬貨がちゃりんと落ちて、甘い鼓動
  coinTribute(rig) {
    [2637, 3136, 2794, 3520].forEach((f, i) => tone(rig, { type: 'triangle', f0: f, f1: f * 0.98, start: i * 0.06, dur: 0.12, gain: 0.07, attack: 0.002 }));
    chime(rig, { f: 1568, start: 0.22, dur: 0.6, gain: 0.06 });
    heartbeat(rig, { start: 0.32, gain: 0.35 });
  },
  // 装備が溶かされた：とろりと溶ける音
  gearMelt(rig) {
    noise(rig, { filter: 'lowpass', f0: 1600, f1: 200, q: 1.5, dur: 0.7, gain: 0.2, attack: 0.05 });
    vib(rig, { type: 'sine', f0: 523, f1: 196, dur: 0.8, gain: 0.08, attack: 0.05, vibHz: 7, vibDepth: 12 });
    boing(rig, { start: 0.15, gain: 0.08 });
  },
  // 敵にポーチを漁られる：布ずれ、ごそごそ、最後に「ちゅぽん」
  pouchRummage(rig) {
    for (let i = 0; i < 4; i++) noise(rig, { f0: 1400 + i * 300, f1: 900, q: 1.8, start: i * 0.09, dur: 0.08, gain: 0.12, attack: 0.01 });
    tone(rig, { type: 'sine', f0: 880, f1: 1760, start: 0.4, dur: 0.09, gain: 0.12, attack: 0.003 });
    [1319, 1661, 1976].forEach((f, i) => chime(rig, { f, start: 0.5 + i * 0.06, dur: 0.4, gain: 0.05 }));
  },
  // 奪ったアイテムを、敵が甘く使う：ふわっと広がる和音と鼓動
  snatchUse(rig) {
    noise(rig, { filter: 'lowpass', f0: 600, f1: 2400, q: 1.2, dur: 0.6, gain: 0.1, attack: 0.2 });
    [523, 659, 784, 1047].forEach((f, i) => vib(rig, { type: 'triangle', f0: f, start: 0.1 + i * 0.08, dur: 0.9, gain: 0.05, attack: 0.1, vibHz: 5, vibDepth: 9 }));
    heartbeat(rig, { start: 0.45, gain: 0.45 });
    heartbeat(rig, { start: 0.85, gain: 0.35 });
  },
  // 経験値を吸われる：「ぐにっ、ぐにっ」と柔らかく押しつぶされる湿った音
  // バキュームキスの吸い付き（短い、湿った吸引）
  bindSuck(rig) {
    noise(rig, { filter: 'bandpass', f0: 600, f1: 1800, q: 5, dur: 0.22, gain: 0.22, attack: 0.12 });
    noise(rig, { filter: 'lowpass', f0: 500, f1: 200, start: 0.2, dur: 0.06, gain: 0.18, attack: 0.003 });
  },
  // 電気あんま：小刻みに震える低いうなり
  bindBuzz(rig) {
    vib(rig, { type: 'sawtooth', f0: 62, f1: 58, dur: 0.32, gain: 0.08, attack: 0.02, vibHz: 28, vibDepth: 8 });
    noise(rig, { filter: 'lowpass', f0: 300, f1: 220, q: 2, dur: 0.3, gain: 0.14, attack: 0.02 });
  },
  // ずしっと、のしかかる重い圧（柔らかい低音と湿り気）
  bindHeavy(rig) {
    tone(rig, { type: 'triangle', f0: 90, f1: 38, dur: 0.45, gain: 0.5, attack: 0.01 });
    noise(rig, { filter: 'lowpass', f0: 700, f1: 120, q: 1.2, dur: 0.4, gain: 0.35, attack: 0.01 });
    noise(rig, { filter: 'bandpass', f0: 420, f1: 260, q: 3, start: 0.08, dur: 0.3, gain: 0.16, attack: 0.05 });
  },
  // 自分から敗北に向かう選択をした：沈んでいく甘い和声、ため息、遅くなる鼓動（params.k で強さ 0〜1）
  fallSting(rig) {
    const k = rig.params?.k ?? 0.5;
    const dur = 1.2 + 1.0 * k;
    for (const [f, d] of [[330, 0], [392, 4], [262, -3]]) {
      vib(rig, { type: 'sawtooth', f0: f, f1: f * 0.75, dur, gain: 0.025 + 0.02 * k, attack: 0.25, vibHz: 4.5, vibDepth: 4 + d });
    }
    noise(rig, { filter: 'lowpass', f0: 1400, f1: 300, q: 0.8, dur, gain: 0.12 + 0.08 * k, attack: 0.4 });
    tone(rig, { type: 'sine', f0: 98, f1: 49, start: 0.2, dur: dur * 0.9, gain: 0.18 + 0.15 * k, attack: 0.2 });
    tone(rig, { type: 'triangle', f0: 70, f1: 44, start: dur * 0.5, dur: 0.3, gain: 0.3, attack: 0.004 });
    tone(rig, { type: 'triangle', f0: 62, f1: 40, start: dur * 0.5 + 0.32 + 0.15 * k, dur: 0.34, gain: 0.26, attack: 0.004 });
  },
  // 背後から：耳元の吐息がすっと近づき、背中にどんっとのしかかる
  backAttack(rig) {
    noise(rig, { filter: 'bandpass', f0: 900, f1: 2200, q: 1.5, dur: 0.35, gain: 0.18, attack: 0.25 });
    tone(rig, { type: 'triangle', f0: 82, f1: 40, start: 0.3, dur: 0.4, gain: 0.45, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 150, start: 0.3, dur: 0.3, gain: 0.3, attack: 0.004 });
    vib(rig, { type: 'sawtooth', f0: 147, f1: 110, start: 0.35, dur: 0.8, gain: 0.04, attack: 0.1, vibHz: 5, vibDepth: 4 });
    heartbeat(rig, { start: 0.55, gain: 0.45 });
  },
  // 1回のドレインに1回。音程のある「コロン」にならないよう、ノイズ主体の湿った圧縮音にする
  // params.soft（0〜1。無ければ 0.5）：柔らかいほど低く・長く・湿った「むにゅぅ……」、硬いほど短く高い「きゅっ」
  expSquish(rig) {
    const s = Math.max(0, Math.min(1, rig.params?.soft ?? 0.5));
    const A = SQUISH_BY_ATTR[rig.params?.attr] ?? SQUISH_BY_ATTR.all;   // 部位ごとの吸われ方（音の高さ・長さと、その部位だけの音）
    if (A.custom) { A.custom(rig, s); return; }   // 部位ごとの専用の音（口 ちゅぽっ・胸 むにゅうっ・尻 ドスン・足 ドチュッ・手 しこっ・太もも ぎゅうっ）
    const pitch = (1.45 - 0.9 * s) * A.pitch;   // 硬い 1.45 倍 〜 柔らかい 0.55 倍
    const len = (0.6 + 1.1 * s) * A.len;        // 硬い 0.6 倍 〜 柔らかい 1.7 倍
    A.extra?.(rig, len);
    const wet = 0.6 + 0.8 * s;        // 湿り（低域の厚み）
    // ぐ：こもった低い押しつぶし（帯域ノイズが沈み込む）。柔らかいほど、ゆっくり沈む
    noise(rig, { filter: 'bandpass', f0: 520 * pitch, f1: 260 * pitch, q: 2.2, dur: 0.14 * len, gain: 0.42, attack: 0.025 * len });
    noise(rig, { filter: 'lowpass', f0: 380 * pitch, f1: 140 * pitch, q: 1.2, dur: 0.16 * len, gain: 0.3 * wet, attack: 0.02 * len });
    // に：粘る、こすれる中域（細かいざらつき）
    noise(rig, { filter: 'bandpass', f0: 900 * pitch, f1: 1400 * pitch, q: 4, start: 0.08 * len, dur: 0.1 * len, gain: 0.18, attack: 0.03 });
    // 柔らかい子：沈み込んだまま、むにゅぅ……と低くうねる
    if (s > 0.5) noise(rig, { filter: 'bandpass', f0: 300, f1: 170, q: 3, start: 0.1 * len, dur: 0.22 * len, gain: 0.2 * (s - 0.5) * 2, attack: 0.06 });
    // っ：吸い付いて離れる、短い湿った破裂（硬いほど鋭い）
    noise(rig, { filter: 'highpass', f0: 1800 * pitch, f1: 1100 * pitch, q: 0.9, start: 0.19 * len, dur: 0.035, gain: 0.16 * (1.3 - 0.6 * s), attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 700 * pitch, f1: 200 * pitch, start: 0.19 * len, dur: 0.06 * len, gain: 0.22 * wet, attack: 0.002 });
  },
  // アイテムを使った
  itemUse(rig) {
    // 2026-12-22：弦を 2 つはじいて、ぽんっ（使った）
    pluck(rig, { f: 659, dur: 0.35, gain: 0.12 });
    pluck(rig, { f: 988, start: 0.09, dur: 0.5, gain: 0.12 });
    bubble(rig, { start: 0.17, f: 620, rise: 1.7, gain: 0.09 });
  },
  // 行商ちゃんの店のベル
  shopBell(rig) {
    chime(rig, { f: 1568, dur: 0.9, gain: 0.09 });
    chime(rig, { f: 2093, start: 0.12, dur: 0.9, gain: 0.07 });
    chime(rig, { f: 2637, start: 0.24, dur: 1.0, gain: 0.05 });
  },
  // ユナイト攻撃：二人が息を合わせて飛びかかる
  uniteStrike(rig) {
    whoosh(rig, { f0: 600, f1: 3000, dur: 0.35, gain: 0.22, q: 0.8 });
    whoosh(rig, { f0: 800, f1: 3600, start: 0.08, dur: 0.35, gain: 0.18, q: 0.8 });
    tone(rig, { type: 'triangle', f0: 180, f1: 55, start: 0.32, dur: 0.35, gain: 0.45, attack: 0.003 });
    [784, 988, 1319].forEach((f, i) => chime(rig, { f, start: 0.36 + i * 0.05, dur: 0.8, gain: 0.08 }));
    heartbeat(rig, { start: 0.5, gain: 0.55 });
  },
  // 足音（軽い靴音）。params.side で左右の足の高さを少し変える
  footstep(rig) {
    const alt = rig.params?.alt ? 1.12 : 1;
    noise(rig, { filter: 'lowpass', f0: 900 * alt, f1: 300, q: 0.9, dur: 0.07, gain: 0.22, attack: 0.002 });
    tone(rig, { type: 'triangle', f0: 120 * alt, f1: 70, dur: 0.07, gain: 0.12, attack: 0.002 });
  },
  // 敵の足音（ヒール。こつっ）
  heelStep(rig) {
    const alt = rig.params?.alt ? 1.08 : 1;
    tone(rig, { type: 'triangle', f0: 1700 * alt, f1: 900, dur: 0.035, gain: 0.07, attack: 0.001 });
    noise(rig, { filter: 'highpass', f0: 2500, dur: 0.03, gain: 0.08, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 180, f1: 90, dur: 0.06, gain: 0.08, attack: 0.002 });
  },
  // 選択肢の残り3秒（鼓動が強くなる）
  choiceWarning(rig) {
    heartbeat(rig, { start: 0, gain: 0.55 });
    vib(rig, { f0: 220, f1: 330, dur: 0.6, gain: 0.07, attack: 0.2, vibHz: 7, vibDepth: 8 });
  },
  // 誘いを受け入れた
  temptAccept(rig) {
    [1568, 1319, 1047, 880].forEach((f, i) => chime(rig, { f, start: i * 0.08, dur: 0.7, gain: 0.07 }));
    noise(rig, { f0: 1200, f1: 700, q: 0.8, start: 0.1, dur: 0.6, gain: 0.1, attack: 0.25 });
  },
  // 蓄積の警告（3）
  conditionWarn(rig) {
    chime(rig, { f: 1319, dur: 0.6, gain: 0.08 });
    chime(rig, { f: 988, start: 0.14, dur: 0.7, gain: 0.08 });
    tone(rig, { f0: 196, dur: 0.5, gain: 0.06, attack: 0.1 });
  },
  // 発症（5）
  conditionOnset(rig) {
    chime(rig, { f: 1109, dur: 0.9, gain: 0.1 });
    chime(rig, { f: 1175, start: 0.02, dur: 0.9, gain: 0.08 });
    vib(rig, { f0: 147, f1: 220, dur: 0.9, gain: 0.12, attack: 0.3, vibHz: 4, vibDepth: 5 });
    heartbeat(rig, { start: 0.25, gain: 0.45 });
  },
  // 危険域（7以上）
  conditionDanger(rig) {
    chime(rig, { f: 587, dur: 1.2, gain: 0.12, bright: 1.3 });
    chime(rig, { f: 622, start: 0.03, dur: 1.2, gain: 0.08 });
    heartbeat(rig, { start: 0.1, gain: 0.6 });
    heartbeat(rig, { start: 0.55, gain: 0.5 });
  },
  // 永続化（低い鐘が2回）
  conditionPermanent(rig) {
    chime(rig, { f: 196, dur: 1.6, gain: 0.2, bright: 1.4 });
    chime(rig, { f: 185, start: 0.6, dur: 1.8, gain: 0.18, bright: 1.4 });
    noise(rig, { f0: 300, f1: 2500, q: 2, dur: 0.9, gain: 0.12, attack: 0.8 });
  },
  // 永続デバフの回復
  conditionRecover(rig) {
    // 2026-12-22：下りてきて、落ち着く 3 音と、ほっとした息（治った）
    [1175, 988, 784].forEach((f, i) => pluck(rig, { f, start: i * 0.13, dur: 0.6, gain: 0.1 }));
    breath(rig, { start: 0.3, dur: 0.5, gain: 0.05, mouth: 0.4 });
    pad(rig, { f: 392, start: 0.26, dur: 0.7, gain: 0.03 });
  },
  // 経験値を吸われた（きらめきが下へ吸い出される）
  expDrained(rig) {
    const A = SQUISH_BY_ATTR[rig.params?.attr] ?? SQUISH_BY_ATTR.all;
    noise(rig, { f0: 3200 * A.pitch, f1: 900 * A.pitch, q: 3, dur: 0.3, gain: 0.12, attack: 0.05 });
    A.chimes.forEach((f, i) => chime(rig, { f, start: i * 0.05, dur: 0.3, gain: 0.04 }));
  },
  // ステージクリア（2026-11-22）：ハートがはじけるきらめきと、甘く明るい上昇の和音・鼓動（約 2.5 秒）
  stageClear(rig) {
    sparkle(rig, { count: 10, spread: 0.5, base: 1568, gain: 0.06 });
    [523, 659, 784, 1047].forEach((f, i) => chime(rig, { f, start: 0.1 + i * 0.12, dur: 1.4, gain: 0.1 }));
    [698, 880, 1047, 1397].forEach((f, i) => chime(rig, { f, start: 0.75 + i * 0.05, dur: 1.8, gain: 0.08, bright: 1.2 }));
    [1047, 1319, 1568, 2093].forEach((f, i) => chime(rig, { f, start: 1.1 + i * 0.03, dur: 2.0, gain: 0.07 }));
    vib(rig, { type: 'triangle', f0: 262, f1: 262, start: 0.7, dur: 1.8, gain: 0.06, attack: 0.3, vibHz: 5, vibDepth: 5 });
    heartbeat(rig, { start: 0.7, gain: 0.5 });
    heartbeat(rig, { start: 1.5, gain: 0.4 });
    sparkle(rig, { start: 1.1, count: 14, spread: 1.0, base: 2093, gain: 0.05 });
  },
  // レベルが下がった（甘く沈む鐘と鼓動）
  levelDown(rig) {
    chime(rig, { f: 784, dur: 1.0, gain: 0.12 });
    chime(rig, { f: 523, start: 0.18, dur: 1.2, gain: 0.12 });
    chime(rig, { f: 392, start: 0.36, dur: 1.5, gain: 0.14, bright: 1.3 });
    vib(rig, { f0: 330, f1: 165, dur: 1.2, gain: 0.08, attack: 0.1, vibHz: 6, vibDepth: 8 });
    heartbeat(rig, { start: 0.5, gain: 0.55 });
  },
  // 魔法陣のうなり
  glyphHum(rig) {
    vib(rig, { type: 'triangle', f0: 330, dur: 0.9, gain: 0.07, attack: 0.3, vibHz: 9, vibDepth: 4 });
    sparkle(rig, { start: 0.1, count: 3, spread: 0.4, gain: 0.04 });
  },

  // ---- 前半9体 ----
  // シーフちゃん：さっと掠め取る（布をかすめる音＋小さな鈴）
  thiefSwipe(rig) {
    whoosh(rig, { dur: 0.14, f0: 1800, f1: 4200, gain: 0.16, q: 0.8 });
    tone(rig, { type: 'triangle', f0: 1760, f1: 2349, start: 0.08, dur: 0.08, gain: 0.06 });
    chime(rig, { f: 2637, start: 0.12, dur: 0.3, gain: 0.05 });
  },
  // ハートを抜き取る（吸い上げて、ぽんっと手に収まる）
  heartSteal(rig) {
    noise(rig, { f0: 600, f1: 3200, q: 4, dur: 0.4, gain: 0.18, attack: 0.3 });
    tone(rig, { f0: 500, f1: 1400, dur: 0.4, gain: 0.07, attack: 0.3 });
    tone(rig, { f0: 900, f1: 1500, start: 0.4, dur: 0.07, gain: 0.16 });
    sparkle(rig, { start: 0.42, count: 4, spread: 0.2, base: 1760, gain: 0.05 });
  },
  // ウインク（ちらっ）
  peekWink(rig) {
    tone(rig, { type: 'triangle', f0: 1319, f1: 1976, dur: 0.1, gain: 0.08 });
    chime(rig, { f: 2093, start: 0.08, dur: 0.5, gain: 0.07 });
    whoosh(rig, { start: 0.02, dur: 0.2, f0: 2500, f1: 4500, gain: 0.06, q: 0.7 });
  },
  // ミクちゃん：「おねがい♡」の甘い上がり調子
  mikuPlease(rig) {
    vib(rig, { type: 'triangle', f0: 660, f1: 990, dur: 0.22, gain: 0.1, attack: 0.02, vibHz: 9, vibDepth: 14 });
    vib(rig, { type: 'triangle', f0: 880, f1: 1320, start: 0.24, dur: 0.26, gain: 0.1, attack: 0.02, vibHz: 9, vibDepth: 18 });
    chime(rig, { f: 1760, start: 0.48, dur: 0.6, gain: 0.07 });
  },
  // おねだりバニー：恥ずかしそうな小さな声（震える高音と吐息）
  shyPlea(rig) {
    vib(rig, { f0: 740, f1: 620, dur: 0.5, gain: 0.07, attack: 0.1, vibHz: 7, vibDepth: 10 });
    noise(rig, { f0: 1500, f1: 900, q: 0.8, dur: 0.5, gain: 0.08, attack: 0.2 });
    chime(rig, { f: 1568, start: 0.45, dur: 0.5, gain: 0.05 });
  },
  // 味見（ちゅるっ）
  tasteLick(rig) {
    noise(rig, { f0: 1200, f1: 2600, q: 5, dur: 0.18, gain: 0.16, attack: 0.08 });
    smack(rig, { start: 0.16, gain: 0.14, pitch: 1.1 });
    tone(rig, { type: 'triangle', f0: 1046, f1: 1568, start: 0.2, dur: 0.12, gain: 0.05 });
  },
  // 天使ちゃん：聖なる鐘（明るい和音）
  holyChime(rig) {
    // 2026-12-22：礼拝堂の大きな鐘を、ゆっくり 2 つ。うしろで、声のような響き
    for (const [f, t] of [[523, 0], [784, 0.32]]) { glass(rig, { f, start: t, dur: 1.3, gain: 0.09 }); tone(rig, { type: 'sine', f0: f / 2, start: t, dur: 1.0, gain: 0.05, attack: 0.01 }); }
    pad(rig, { f: 392, start: 0.1, dur: 1.2, gain: 0.028, attack: 0.4 });
  },
  // 子守唄のハープ
  harpLullaby(rig) {
    [523, 659, 784, 1047, 784, 659].forEach((f, i) => tone(rig, { type: 'triangle', f0: f, start: i * 0.11, dur: 0.6, gain: 0.07, attack: 0.004 }));
    vib(rig, { f0: 262, dur: 0.9, gain: 0.04, attack: 0.3, vibHz: 4, vibDepth: 3 });
  },
  // 慈愛の魔眼（吸い込まれるようなうなり）
  angelGaze(rig) {
    vib(rig, { f0: 330, f1: 220, dur: 0.8, gain: 0.08, attack: 0.3, vibHz: 5, vibDepth: 6 });
    chime(rig, { f: 1319, start: 0.1, dur: 0.9, gain: 0.07 });
    chime(rig, { f: 1397, start: 0.12, dur: 0.9, gain: 0.05 });
    heartbeat(rig, { start: 0.45, gain: 0.35 });
  },
  // 羽で包む（ふわっ）
  featherHug(rig) {
    noise(rig, { filter: 'highpass', f0: 2500, f1: 1500, dur: 0.4, gain: 0.1, attack: 0.15 });
    noise(rig, { filter: 'lowpass', f0: 700, f1: 300, dur: 0.35, gain: 0.12, attack: 0.08 });
    chime(rig, { f: 1568, start: 0.15, dur: 0.6, gain: 0.05 });
  },
  // グラマーバニーさん：ぱふっ（柔らかく弾む）
  pafuBounce(rig) {
    noise(rig, { filter: 'lowpass', f0: 600, f1: 250, dur: 0.16, gain: 0.26, attack: 0.01 });
    tone(rig, { f0: 140, f1: 90, dur: 0.18, gain: 0.2, attack: 0.01 });
    boing(rig, { start: 0.04, f0: 220, f1: 160, dur: 0.24, gain: 0.08 });
  },
  // ぎゅ〜っと締める
  squeezeHug(rig) {
    noise(rig, { filter: 'lowpass', f0: 300, f1: 700, q: 1, dur: 0.6, gain: 0.2, attack: 0.3 });
    vib(rig, { f0: 196, f1: 165, dur: 0.6, gain: 0.07, attack: 0.25, vibHz: 6, vibDepth: 5 });
    heartbeat(rig, { start: 0.3, gain: 0.3 });
  },
  // 逃がさない視線（ロックするような甘い一音）
  gazeLock(rig) {
    vib(rig, { type: 'triangle', f0: 523, f1: 784, dur: 0.35, gain: 0.08, attack: 0.15, vibHz: 6, vibDepth: 8 });
    tone(rig, { f0: 1568, start: 0.32, dur: 0.15, gain: 0.08 });
    whoosh(rig, { start: 0.3, dur: 0.25, f0: 400, f1: 1600, gain: 0.12 });
  },
  // 必殺技で吸い取られる：低いうなり・吸い込む逆さの風・不協和の下降（悪魔が魂をすする）
  demonSteal(rig) {
    vib(rig, { type: 'sawtooth', f0: 82, f1: 55, dur: 1.4, gain: 0.16, attack: 0.08, vibHz: 7, vibDepth: 6, release: 0.5 });
    vib(rig, { type: 'sawtooth', f0: 116, f1: 78, dur: 1.4, gain: 0.1, attack: 0.1, vibHz: 5.5, vibDepth: 5, release: 0.5 });   // 三全音（悪魔の音程）
    whoosh(rig, { dur: 1.0, f0: 3200, f1: 260, gain: 0.22, q: 1.6 });   // 吸い込む
    noise(rig, { filter: 'lowpass', f0: 300, f1: 90, dur: 1.2, gain: 0.18, attack: 0.3 });
    tone(rig, { type: 'square', f0: 440, f1: 110, start: 0.1, dur: 0.9, gain: 0.05, attack: 0.02 });
    tone(rig, { type: 'square', f0: 311, f1: 78, start: 0.15, dur: 0.9, gain: 0.04, attack: 0.02 });
    heartbeat(rig, { start: 1.0, gain: 0.5 });
  },
  // 吸い取った力を、自分のものにする：暗い和音が持ち上がり、低いくすくす笑い
  demonAbsorb(rig) {
    [98, 139, 165, 196].forEach((f, i) => vib(rig, { type: 'sawtooth', f0: f, f1: f * 2, start: i * 0.03, dur: 0.9, gain: 0.05, attack: 0.25, vibHz: 6, vibDepth: 8 }));
    chime(rig, { f: 233, start: 0.6, dur: 1.4, gain: 0.1, bright: 1.6 });
    chime(rig, { f: 330, start: 0.62, dur: 1.4, gain: 0.07, bright: 1.6 });   // 三全音の鐘
    for (let i = 0; i < 4; i++) tone(rig, { type: 'triangle', f0: 196 - (i % 2) * 24, start: 0.9 + i * 0.09, dur: 0.07, gain: 0.07 });   // ふふふ……
    noise(rig, { filter: 'bandpass', f0: 900, f1: 220, q: 2, start: 0.55, dur: 0.6, gain: 0.08 });
  },
  // 青髪ギャル：むぎゅっ（重く柔らかい）
  muchiPress(rig) {
    tone(rig, { type: 'triangle', f0: 130, f1: 48, dur: 0.3, gain: 0.42, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 700, f1: 200, dur: 0.22, gain: 0.26, attack: 0.004 });
    boing(rig, { start: 0.05, f0: 200, f1: 140, dur: 0.3, gain: 0.1 });
  },
  // 太もものむにゅっとした圧
  thighSquish(rig) {
    noise(rig, { filter: 'lowpass', f0: 450, f1: 900, q: 1.5, dur: 0.45, gain: 0.22, attack: 0.15 });
    vib(rig, { f0: 175, dur: 0.45, gain: 0.06, attack: 0.15, vibHz: 7, vibDepth: 5 });
  },
  // よしよし（なでる衣擦れと、甘い鈴）
  pamperPat(rig) {
    noise(rig, { filter: 'highpass', f0: 2000, f1: 3000, dur: 0.15, gain: 0.08, attack: 0.05 });
    noise(rig, { filter: 'highpass', f0: 2000, f1: 3000, start: 0.2, dur: 0.15, gain: 0.08, attack: 0.05 });
    chime(rig, { f: 1319, start: 0.3, dur: 0.6, gain: 0.06 });
  },
  // 主人公の力が、女の子に移る（2026-11-23）：①力が抜ける（低い音が沈み、湿った吸いこみが遠ざかる・主人公の遅く弱くなる鼓動）
  //   ②受け渡し（二つの鼓動が重なって入れ替わる）③満ちる（甘い和音が上がり、きらめき・その子の速く明るい鼓動）。params.k（0〜1）：強さ（約 2.2 秒）
  powerShift(rig) {
    const k = Math.max(0, Math.min(1, rig.params?.k ?? 0.5));
    // ① 抜ける
    tone(rig, { type: 'sine', f0: 220, f1: 55, dur: 0.9, gain: 0.22, attack: 0.05 });
    noise(rig, { filter: 'bandpass', f0: 1600, f1: 300, q: 3, dur: 0.8, gain: 0.12, attack: 0.1 });
    noise(rig, { filter: 'lowpass', f0: 600, f1: 120, q: 1.2, dur: 0.9, gain: 0.14, attack: 0.2 });
    heartbeat(rig, { start: 0.05, gain: 0.5 });
    heartbeat(rig, { start: 0.62, gain: 0.32 });
    // ② 受け渡し：遠ざかる鼓動と、近づく鼓動が重なる
    heartbeat(rig, { start: 1.05, gain: 0.18 });
    heartbeat(rig, { start: 1.2, gain: 0.4 + 0.2 * k });
    // ③ 満ちる：甘い和音が上がっていく・きらめき・速く明るい鼓動
    [392, 494, 587, 784].forEach((f, i) => chime(rig, { f, start: 1.1 + 0.09 * i, dur: 1.2, gain: 0.07 + 0.02 * k, bright: 1.1 }));
    vib(rig, { type: 'triangle', f0: 330, f1: 660, start: 1.05, dur: 1.1, gain: 0.05 + 0.03 * k, attack: 0.5, vibHz: 6, vibDepth: 8 });
    sparkle(rig, { start: 1.3, count: 6 + Math.round(4 * k), spread: 0.6, base: 1760, gain: 0.05 });
    heartbeat(rig, { start: 1.55, gain: 0.5 + 0.2 * k });
    heartbeat(rig, { start: 1.85, gain: 0.55 + 0.2 * k });
  },
  // 踏みこぼし（2026-11-23）：経験値が、ぽたっ、ぽたっ……と床に落ちる。湿った粒の落ちる音と、床ではねる小さな音。params.n：粒の数
  //   2026-11-23：とろっとした粘り気。にゅるっと垂れて（下がる狭い帯域）、べちゃっと床に広がる（低い湿った破裂と、粘る粒）
  //   2026-11-23：もっと深刻に。こらえきれずに漏れ出す、湿った ぶりゅっ → べちゃっ → ぽたっ（こぼれる数だけ、重く）。最後に沈む低いうなり
  //   2026-11-29：経験値の量と、まき散らさせた子のスキルウェブで変わる（combatSpill.spillSeParams）
  //     amt（0〜1）：多いほど、低く・重く・長く。半分を越えると、はじめに「どぷっ」と重いかたまり／huge：特大の雫ができた（どぷっ、を深く）
  //     skilled：ウェブにまき散らしのノード（ぬちゅっ、と粘る）／web（0〜1）：甘い鈴（ウェブが進むほど、多く）
  //     lap：回り終えた周。2 から鼓動（その子の、満ちていく鼓動）・4 からきらめき・7 から低い和音（取りこまれていく）
  spillDrop(rig) {
    const P = rig.params ?? {};
    const c01 = (v) => Math.max(0, Math.min(1, v));
    const n = Math.max(1, Math.min(6, P.n ?? 2));
    const amt = c01(P.amt ?? 0.3);
    const web = c01(P.web ?? 0);
    const lap = Math.max(0, Math.min(10, P.lap ?? 0));
    vib(rig, { type: 'sine', f0: 62 - 16 * amt, f1: 44 - 12 * amt, dur: 0.5 + 0.2 * n + 0.5 * amt, gain: 0.08 + 0.08 * amt, attack: 0.08, vibHz: 4 - amt, vibDepth: 2 + 2 * amt });   // 腹の底の、いやな低さ
    let lead = 0;
    if (amt >= 0.5 || P.huge) {   // どぷっ：重いかたまりが、押し出される
      const h = P.huge ? 1 : amt;
      tone(rig, { type: 'sine', f0: 110 - 25 * h, f1: 45, dur: 0.22 + 0.14 * h, gain: 0.2 + 0.12 * h, attack: 0.004 });   // 2026-11-29：太鼓に聞こえないよう、弱く短く
      slosh(rig, { start: 0.02, dur: 0.35 + 0.2 * h, count: 12 + Math.round(10 * h), lo: 160, hi: 1100, gain: 0.08 + 0.04 * h, dense: 0.7 });   // どぷっ：重い塊の中で、泡がはじける
      noise(rig, { filter: 'lowpass', f0: 520, f1: 90, q: 1.6, dur: 0.4 + 0.2 * h, gain: 0.2 + 0.12 * h, attack: 0.01 });
      sputter(rig, { start: 0.05, dur: 0.3 + 0.2 * h, f0: 80, f1: 40, gain: 0.2 + 0.1 * h, flutter: 16, cutoff: 360 });
      lead = 0.2;
    }
    let end = 0;
    const gap = 0.32 - 0.08 * amt;
    for (let i = 0; i < n; i++) end = leakOut(rig, lead + i * (gap + 0.06 * Math.random()), Math.min(1, 0.4 + 0.12 * i + 0.3 * amt));
    if (P.skilled) wetBits(rig, { start: lead + 0.1, dur: Math.max(0.3, end - lead), count: 10 + 4 * n, lo: 200, hi: 1400, q: 12, gain: 0.06 });   // ぬちゅ、ぬちゅっ
    if (web > 0.05) {   // その子のウェブ：甘い鈴が、こぼれるのに合わせて下がっていく
      const notes = [1568, 1319, 1175, 988, 880, 784];
      const m = 1 + Math.round(4 * web);
      for (let i = 0; i < m; i++) chime(rig, { f: notes[i % notes.length], start: lead + 0.3 + 0.13 * i, dur: 0.7, gain: 0.03 + 0.03 * web, bright: 1.1 });
    }
    if (lap >= 2) { heartbeat(rig, { start: lead + 0.4, gain: 0.2 + 0.03 * lap }); heartbeat(rig, { start: lead + 0.75, gain: 0.25 + 0.03 * lap }); }
    if (lap >= 4) sparkle(rig, { start: lead + 0.35, count: 2 + lap, spread: 0.7, base: 1760, gain: 0.035 });
    if (lap >= 7) [196, 247, 294].forEach((f) => vib(rig, { type: 'triangle', f0: f, f1: f * 0.94, start: lead + 0.2, dur: 1.3, gain: 0.03, attack: 0.3, vibHz: 5, vibDepth: 4 }));
    roomTail(rig, end, 0.04 + 0.03 * amt, 0.25 + 0.25 * amt);
  },
  // こぼれたスキル（金）：はっきり目立つように。きらめきが落ちてきて、ずしっ、べちゃっ。金の鈴が、ゆっくり下がる（大事なものが落ちた）
  spillSkill(rig) {
    leakOut(rig, 0, 1);   // 2026-11-23：まず、深く漏れ出す
    const base = rig;
    rig = { ...rig, t0: rig.t0 + 0.55, end: 0 };   // 鈴などは、漏れ出したあとに（長さは base へ返す）
    sparkle(rig, { count: 8, spread: 0.3, base: 2093, gain: 0.07 });
    tone(rig, { type: 'triangle', f0: 1760, f1: 440, dur: 0.45, gain: 0.08, attack: 0.01 });   // 落ちていく
    tone(rig, { type: 'sine', f0: 140, f1: 45, start: 0.42, dur: 0.4, gain: 0.5, attack: 0.003 });   // ずしっ
    noise(rig, { filter: 'lowpass', f0: 900, f1: 120, q: 1.2, start: 0.42, dur: 0.3, gain: 0.3, attack: 0.002 });
    wetBits(rig, { start: 0.44, dur: 0.25, count: 9, lo: 300, hi: 1600, q: 12, gain: 0.09 });   // べちゃっ
    [1568, 1319, 1047, 784].forEach((f, i) => chime(rig, { f, start: 0.55 + i * 0.12, dur: 1.0, gain: 0.08, bright: 1.2 }));   // 金の鈴が、下がる
    heartbeat(rig, { start: 0.9, gain: 0.6 });
    base.end = Math.max(base.end, rig.end + 0.55);
  },
  // こぼれたノード（青）：もっと重く。低いうなりが沈み、ガラスが割れるように砕けて、冷たい鈴。体の芯が抜けた感じ
  spillNode(rig) {
    leakOut(rig, 0, 1);   // 2026-11-23：まず、深く漏れ出す（いちばん長く）
    sputter(rig, { start: 0.45, dur: 0.5, f0: 70, f1: 38, gain: 0.25, flutter: 18, cutoff: 380 });
    const base = rig;
    rig = { ...rig, t0: rig.t0 + 0.8, end: 0 };
    vib(rig, { type: 'sawtooth', f0: 110, f1: 46, dur: 0.9, gain: 0.1, attack: 0.05, vibHz: 6, vibDepth: 3 });   // 沈むうなり
    tone(rig, { type: 'sine', f0: 90, f1: 30, start: 0.3, dur: 0.6, gain: 0.55, attack: 0.003 });   // どすん
    for (let i = 0; i < 10; i++) noise(rig, { filter: 'bandpass', f0: 3000 + 3000 * Math.random(), f1: 1500 + 2000 * Math.random(), q: 14, start: 0.32 + Math.random() * 0.2, dur: 0.05 + 0.05 * Math.random(), gain: 0.06, attack: 0.001 });   // 砕ける
    noise(rig, { filter: 'highpass', f0: 5200, f1: 2600, q: 0.8, start: 0.3, dur: 0.25, gain: 0.07, attack: 0.002 });
    wetBits(rig, { start: 0.34, dur: 0.22, count: 7, lo: 300, hi: 1400, q: 12, gain: 0.08 });   // べちゃっ
    [988, 740, 554, 415].forEach((f, i) => chime(rig, { f, start: 0.6 + i * 0.16, dur: 1.2, gain: 0.07, bright: 0.8 }));   // 冷たい鈴
    heartbeat(rig, { start: 1.1, gain: 0.5 });
    heartbeat(rig, { start: 1.6, gain: 0.35 });
    base.end = Math.max(base.end, rig.end + 0.8);
  },
  // こぼれを拾われた：ずるっ、ちゅるっと吸い上げられて、甘く鳴る（スキル・ノードなら、低く沈んでから冷たい鈴）
  spillPick(rig) {
    const web = rig.params?.kind ? rig.params.kind !== 'exp' : Boolean(rig.params?.web);
    noise(rig, { filter: 'bandpass', f0: 300, f1: 900, q: 6, dur: 0.12, gain: 0.08, attack: 0.04 });   // ずるっ（粘りが、はがれる）
    noise(rig, { filter: 'bandpass', f0: 600, f1: 2200, q: 7, dur: 0.18, gain: 0.1, attack: 0.08 });
    slosh(rig, { start: 0.02, dur: 0.2, count: 9, lo: 500, hi: 2400, gain: 0.05, dense: 0.2 });   // ちゅるっ（すすり上げる泡。2026-11-29）
    tone(rig, { type: 'triangle', f0: 660, f1: 1320, start: 0.05, dur: 0.16, gain: 0.05, attack: 0.02 });
    if (web) {
      tone(rig, { type: 'sine', f0: 180, f1: 60, start: 0.15, dur: 0.4, gain: 0.25, attack: 0.01 });
      [1319, 988, 784].forEach((f, i) => chime(rig, { f, start: 0.25 + 0.08 * i, dur: 0.8, gain: 0.06 }));
    } else chime(rig, { f: 1568, start: 0.14, dur: 0.4, gain: 0.05 });
  },
  // 拾ったこぼれを、女の子が飲み込む（2026-11-28）：ちゅるっと口に含んで、喉が鳴る「ゴクッ」。
  //   params.size（1〜4）：雫が大きいほど、喉の音が低く・深く・長く。大なら「ゴクッ、ゴクン」と二度。特大（4。2026-11-29）は三度。web：能力なら、最後に冷たい鈴
  spillGulp(rig) {
    const size = Math.max(1, Math.min(4, rig.params?.size ?? 1));
    const k = Math.min(1, (size - 1) / 2);   // 0〜1
    noise(rig, { filter: 'bandpass', f0: 700, f1: 1600, q: 6, dur: 0.1 + 0.04 * size, gain: 0.08 + 0.03 * size, attack: 0.03 });   // ちゅるっ（口に含む）
    const gulp = (t, g) => {
      noise(rig, { filter: 'bandpass', f0: 360 - 60 * k, f1: 110, q: 6, start: t, dur: 0.15 + 0.05 * k, gain: 0.4 * g, attack: 0.01 });   // 喉の共鳴
      tone(rig, { type: 'sine', f0: 105 - 25 * k, f1: 50 - 8 * k, start: t, dur: 0.14 + 0.06 * k, gain: 0.32 * g, attack: 0.005 });   // ゴク（押し下げ。2026-11-29：弱く短く）
      noise(rig, { filter: 'bandpass', f0: 1800, f1: 1100, q: 3, start: t + 0.005, dur: 0.012, gain: 0.16 * g, attack: 0.0008 });   // コクッ（喉の、短い鳴り）
      slosh(rig, { start: t + 0.01, dur: 0.12, count: 5 + Math.round(3 * k), lo: 160, hi: 700, gain: 0.08 * g, dense: 0.6 });   // 液が喉を通る
      tone(rig, { type: 'triangle', f0: 210 - 40 * k, f1: 90, start: t + 0.01, dur: 0.09, gain: 0.12 * g, attack: 0.004 });
      noise(rig, { filter: 'bandpass', f0: 950, f1: 520, q: 4, start: t + 0.14 + 0.03 * k, dur: 0.04, gain: 0.12 * g, attack: 0.003 });   // 「ッ」
      noise(rig, { filter: 'lowpass', f0: 280, f1: 80, q: 1, start: t + 0.15, dur: 0.2 + 0.1 * k, gain: 0.12 * g, attack: 0.02 });   // 喉の奥へ落ちていく
    };
    gulp(0.1 + 0.03 * size, 0.8 + 0.2 * k);
    if (size >= 3) gulp(0.5, 0.85);   // 大：ゴクッ、ゴクン
    if (size >= 4) gulp(0.88, 1);   // 特大：ゴクッ、ゴクッ……ゴクン
    if (rig.params?.web) [1175, 880, 659].forEach((f, i) => chime(rig, { f, start: 0.45 + 0.1 * i, dur: 0.7, gain: 0.05 }));
    else chime(rig, { f: 1568 - 300 * k, start: 0.4 + 0.15 * k + (size >= 4 ? 0.45 : 0), dur: 0.35, gain: 0.03 + 0.02 * k });   // 甘い余韻
  },
  // 主人公が拾い戻した：ちゅぽん、と戻ってきて、明るく上がる（スキル・ノードなら、和音も）
  spillRegain(rig) {
    const kind = rig.params?.kind ?? 'exp';
    noise(rig, { filter: 'bandpass', f0: 400, f1: 1400, q: 7, dur: 0.14, gain: 0.08, attack: 0.04 });
    bubble(rig, { start: 0.12, f: 420, rise: 2.3, dur: 0.05, gain: 0.16 });   // ちゅぽん（2026-11-29：泡に）
    noise(rig, { filter: 'lowpass', f0: 1200, f1: 300, q: 1.5, start: 0.12, dur: 0.04, gain: 0.1, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 440, f1: 880, start: 0.16, dur: 0.25, gain: 0.07, attack: 0.01 });
    if (kind !== 'exp') [523, 659, 784, 1047].forEach((f, i) => chime(rig, { f, start: 0.2 + i * 0.06, dur: 0.9, gain: 0.07 }));
    else chime(rig, { f: 1319, start: 0.2, dur: 0.5, gain: 0.06 });
  },
  // 移った力を使った：きらっと弾ける、短い決めの音（金の鈴と、甘い上昇）
  powerUse(rig) {
    // 2026-12-22：下からせり上がって、どんっと決まる（力を使う）
    tone(rig, { type: 'sawtooth', f0: 110, f1: 440, dur: 0.26, gain: 0.05, attack: 0.12 });
    noise(rig, { filter: 'bandpass', f0: 300, f1: 2400, q: 1.4, dur: 0.26, gain: 0.1, attack: 0.16 });
    tone(rig, { type: 'triangle', f0: 180, f1: 62, start: 0.26, dur: 0.24, gain: 0.26, attack: 0.002 });
    pad(rig, { f: 330, start: 0.27, dur: 0.6, gain: 0.05, attack: 0.02 });
  },
  // 数える（2026-11-22。にぎにぎアイドルの握手会）：どくん、どくん……と鼓動が二つ。数が減るほど速く・強く・低く、
  //   うしろで張りつめた唸りが高くなっていく（ドキドキ）。params.n：残りの数（10〜0）／back：数を戻された（ふっと緩む）
  countHeart(rig) {
    const n = Math.max(0, Math.min(10, rig.params?.n ?? 5));
    const q = 1 - n / 10;   // 0（はじめ）〜 1（0 の直前）
    const back = Boolean(rig.params?.back);
    const gap = 0.24 - 0.1 * q;   // どくん と どくん の間（速くなる）
    for (let i = 0; i < 2; i++) {
      const t = i * gap;
      const g = (i ? 0.7 : 1) * (0.55 + 0.45 * q);
      // どくん：胸の奥の、低く重い鼓動（すばやく沈む）と、体に響くこもった厚み
      tone(rig, { type: 'sine', f0: 78 - 14 * q, f1: 38, start: t, dur: 0.16 + 0.04 * q, gain: 0.55 * g, attack: 0.004 });
      noise(rig, { filter: 'lowpass', f0: 260, f1: 70, q: 1.2, start: t, dur: 0.12, gain: 0.3 * g, attack: 0.003 });
      tone(rig, { type: 'sine', f0: 150, f1: 90, start: t + 0.005, dur: 0.05, gain: 0.12 * g, attack: 0.002 });
    }
    // 張りつめた唸り：数が減るほど高く、大きく（息をのむ）
    vib(rig, { type: 'sine', f0: 220 + 220 * q, f1: 240 + 260 * q, start: 0.02, dur: 0.5, gain: 0.03 + 0.05 * q, attack: 0.12, vibHz: 5 + 6 * q, vibDepth: 4 + 6 * q });
    noise(rig, { filter: 'bandpass', f0: 1800 + 1400 * q, f1: 2400 + 1600 * q, q: 6, start: 0.04, dur: 0.4, gain: 0.015 + 0.03 * q, attack: 0.15 });
    if (back) {
      // 数を戻された：張りつめたのが、ふっと緩んで下がる（でも鼓動は止まらない）
      tone(rig, { type: 'triangle', f0: 880, f1: 440, start: 0.05, dur: 0.35, gain: 0.06, attack: 0.01 });
      chime(rig, { f: 1319, start: 0.02, dur: 0.5, gain: 0.05 });
    }
  },
  // シスターさん：カウントの鐘（params.progress で少しずつ低く、重く）
  countBell(rig) {
    const p = rig.params?.progress ?? 0;
    const f = 660 - 260 * p;
    chime(rig, { f, dur: 1.2, gain: 0.12 + 0.08 * p, bright: 1.2 });
    chime(rig, { f: f * 1.5, start: 0.01, dur: 0.6, gain: 0.04 });
    heartbeat(rig, { start: 0.15, gain: 0.25 + 0.3 * p });
  },
  // 懺悔の鐘（低く重い）
  repentToll(rig) {
    chime(rig, { f: 262, dur: 1.4, gain: 0.16, bright: 1.4 });
    chime(rig, { f: 247, start: 0.03, dur: 1.4, gain: 0.08 });
    noise(rig, { filter: 'lowpass', f0: 500, f1: 150, dur: 0.6, gain: 0.08, attack: 0.1 });
  },
  // 黒羽の告解（羽ばたきと暗い和音）
  featherConfess(rig) {
    for (let i = 0; i < 3; i++) whoosh(rig, { start: i * 0.12, dur: 0.14, f0: 900, f1: 2200, gain: 0.1, q: 0.8 });
    [311, 370, 466].forEach((f) => vib(rig, { type: 'triangle', f0: f, start: 0.2, dur: 0.8, gain: 0.04, attack: 0.3, vibHz: 4, vibDepth: 4 }));
  },
  // 夢見のお姉さん：オルゴール
  musicBox(rig) {
    [1568, 1319, 1175, 1047, 1175, 1319].forEach((f, i) => chime(rig, { f, start: i * 0.16, dur: 0.7, gain: 0.06, bright: 0.6 }));
  },
  // ふわふわと漂う
  dreamFloat(rig) {
    vib(rig, { f0: 392, f1: 523, dur: 1.0, gain: 0.07, attack: 0.4, vibHz: 3, vibDepth: 6 });
    vib(rig, { type: 'triangle', f0: 784, f1: 1047, dur: 1.0, gain: 0.03, attack: 0.4, vibHz: 3, vibDepth: 8 });
    noise(rig, { f0: 1200, f1: 800, q: 0.7, dur: 0.9, gain: 0.05, attack: 0.4 });
  },
  // キスハンター：ロックオン（ぴぴっ＋ハート）
  markLock(rig) {
    tone(rig, { type: 'square', f0: 1760, dur: 0.05, gain: 0.04 });
    tone(rig, { type: 'square', f0: 1760, start: 0.09, dur: 0.05, gain: 0.04 });
    tone(rig, { type: 'triangle', f0: 1319, f1: 2093, start: 0.2, dur: 0.15, gain: 0.08 });
    chime(rig, { f: 2093, start: 0.32, dur: 0.5, gain: 0.06 });
  },
  // ハンターのキス（素早く吸う）
  //   part（2026-12-25）：'in' 風の「ひゅっ」だけ／'kiss' 「ちゅっ」だけ（頭から）。投げキッスは、「ひゅっ」を着く前に鳴らして、着く瞬間に「ちゅっ」を合わせる（battle/blownKiss.js）。無ければ、続けて両方
  hunterKiss(rig) {
    const part = rig.params?.part;
    if (part !== 'kiss') noise(rig, { f0: 700, f1: 3600, q: 4, dur: 0.3, gain: 0.2, attack: 0.18 });
    if (part !== 'in') smack(rig, { start: part === 'kiss' ? 0 : 0.28, gain: 0.2, pitch: 1.1 });
  },
  // 追いかけてくるハート（ひゅんひゅん）
  homingHeart(rig) {
    whoosh(rig, { dur: 0.2, f0: 800, f1: 2400, gain: 0.12 });
    whoosh(rig, { start: 0.14, dur: 0.2, f0: 1000, f1: 2800, gain: 0.1 });
    tone(rig, { f0: 820, f1: 1500, start: 0.32, dur: 0.08, gain: 0.12 });
  },

  // ---- 後半9体 ----
  // 小悪魔お嬢さん：優雅なお辞儀（衣擦れと上品な鈴）
  ladyCurtsy(rig) {
    noise(rig, { filter: 'highpass', f0: 2600, f1: 1800, dur: 0.3, gain: 0.08, attack: 0.1 });
    [1319, 1661, 1976].forEach((f, i) => chime(rig, { f, start: 0.1 + i * 0.07, dur: 0.7, gain: 0.06 }));
  },
  // ヒールの小走り
  ladyStepSe(rig) {
    for (let i = 0; i < 4; i++) {
      tone(rig, { type: 'triangle', f0: 1700, f1: 900, start: i * 0.07, dur: 0.035, gain: 0.07 });
      noise(rig, { filter: 'highpass', f0: 2500, start: i * 0.07, dur: 0.03, gain: 0.06 });
    }
    chime(rig, { f: 1568, start: 0.3, dur: 0.5, gain: 0.06 });
  },
  // 脚が絡む（すべすべと擦れる）
  legWrap(rig) {
    noise(rig, { filter: 'highpass', f0: 1800, f1: 3200, dur: 0.5, gain: 0.12, attack: 0.2 });
    noise(rig, { filter: 'lowpass', f0: 500, f1: 800, dur: 0.5, gain: 0.12, attack: 0.2 });
    vib(rig, { f0: 220, dur: 0.5, gain: 0.04, attack: 0.2, vibHz: 6, vibDepth: 4 });
  },
  // 甘やかしレディ：やわらかな鼻歌
  pamperHum(rig) {
    vib(rig, { f0: 392, f1: 349, dur: 0.5, gain: 0.07, attack: 0.15, vibHz: 5, vibDepth: 6 });
    vib(rig, { f0: 440, f1: 392, start: 0.45, dur: 0.6, gain: 0.07, attack: 0.15, vibHz: 5, vibDepth: 6 });
    chime(rig, { f: 1319, start: 0.8, dur: 0.6, gain: 0.05 });
  },
  // 怪力バニーさん：突進の溜め（上がっていくうなり）
  rocketCharge(rig) {
    tone(rig, { type: 'sawtooth', f0: 80, f1: 260, dur: 0.9, gain: 0.05, attack: 0.3 });
    noise(rig, { filter: 'lowpass', f0: 200, f1: 1600, dur: 0.9, gain: 0.16, attack: 0.5 });
    tone(rig, { type: 'triangle', f0: 400, f1: 1200, start: 0.5, dur: 0.4, gain: 0.06, attack: 0.2 });
  },
  // 突進の衝突（どかんっ）
  rocketImpact(rig) {
    whoosh(rig, { dur: 0.16, f0: 300, f1: 2400, gain: 0.25 });
    tone(rig, { type: 'triangle', f0: 120, f1: 36, start: 0.14, dur: 0.45, gain: 0.55, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 1400, f1: 120, start: 0.14, dur: 0.35, gain: 0.35, attack: 0.002 });
    boing(rig, { start: 0.2, f0: 260, f1: 160, dur: 0.3, gain: 0.1 });
  },
  // どっかーんヒップ（もっと重く、地響き）
  dokkan(rig) {
    whoosh(rig, { dur: 0.2, f0: 250, f1: 1400, gain: 0.22 });
    tone(rig, { type: 'triangle', f0: 100, f1: 30, start: 0.2, dur: 0.6, gain: 0.6, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 80, start: 0.2, dur: 0.6, gain: 0.35, attack: 0.002 });
    boing(rig, { start: 0.26, f0: 240, f1: 140, dur: 0.4, gain: 0.12 });
  },
  // 銀狐メイドさん：呼び鈴（ちりん）
  maidBell(rig) {
    chime(rig, { f: 2349, dur: 0.9, gain: 0.1, bright: 1.2 });
    chime(rig, { f: 2349, start: 0.12, dur: 0.7, gain: 0.06 });
  },
  // 魔力がしたたる（ぽた、ぽた）
  manaDrip(rig) {
    for (let i = 0; i < 4; i++) tone(rig, { f0: 1400 - i * 120, f1: 700, start: i * 0.15, dur: 0.08, gain: 0.08 });
    noise(rig, { f0: 900, f1: 600, q: 2, dur: 0.6, gain: 0.05, attack: 0.2 });
  },
  // 回収のストンプ（ヒールで踏み、吸い上げる）
  collectStomp(rig) {
    tone(rig, { type: 'triangle', f0: 1700, f1: 900, dur: 0.04, gain: 0.08 });
    tone(rig, { type: 'triangle', f0: 140, f1: 55, start: 0.02, dur: 0.22, gain: 0.35 });
    noise(rig, { f0: 500, f1: 3000, q: 4, start: 0.15, dur: 0.4, gain: 0.16, attack: 0.25 });
  },
  // ベルベットバニー：重い圧（ずしっ）
  wallPress(rig) {
    noise(rig, { filter: 'lowpass', f0: 250, f1: 600, q: 1, dur: 0.6, gain: 0.26, attack: 0.2 });
    tone(rig, { type: 'triangle', f0: 90, f1: 60, dur: 0.6, gain: 0.25, attack: 0.15 });
    heartbeat(rig, { start: 0.35, gain: 0.3 });
  },
  // ハートの刻印（どすっ＋ぽんっ）
  heartStampSe(rig) {
    tone(rig, { type: 'triangle', f0: 150, f1: 50, dur: 0.25, gain: 0.45, attack: 0.003 });
    tone(rig, { f0: 820, f1: 1500, start: 0.08, dur: 0.08, gain: 0.14 });
    chime(rig, { f: 1760, start: 0.12, dur: 0.5, gain: 0.06 });
  },
  // ぽしょぽしょ悪魔ちゃん：たくさんの囁き
  whisperPosho(rig) {
    syllables(rig, { count: 10, gap: 0.085, f0: 3200, spread: 1400, gain: 0.12 });
    noise(rig, { f0: 1000, f1: 700, q: 0.7, dur: 0.9, gain: 0.05, attack: 0.3 });
  },
  // くすくす笑い
  insultGiggle(rig) {
    for (let i = 0; i < 4; i++) tone(rig, { type: 'triangle', f0: 1175 + (i % 2) * 220, start: i * 0.08, dur: 0.06, gain: 0.06 });
    syllables(rig, { start: 0.32, count: 3, gap: 0.09, f0: 3000, gain: 0.08 });
  },
  // 手のひらで吸い取る（吸い上げと、きらめき）
  handDrain(rig) {
    noise(rig, { f0: 400, f1: 2800, q: 4, dur: 0.5, gain: 0.2, attack: 0.35 });
    tone(rig, { f0: 300, f1: 900, dur: 0.5, gain: 0.07, attack: 0.35 });
    sparkle(rig, { start: 0.48, count: 4, spread: 0.2, base: 1568, gain: 0.05 });
  },
  // 魔性のチャイナ娘：小さな銅鑼
  chinaGong(rig) {
    chime(rig, { f: 330, dur: 1.4, gain: 0.14, bright: 1.6 });
    chime(rig, { f: 349, start: 0.01, dur: 1.2, gain: 0.08, bright: 1.3 });
    noise(rig, { filter: 'bandpass', f0: 600, f1: 400, q: 3, dur: 0.6, gain: 0.08, attack: 0.01 });
  },
  // お仕置き（ぺしっ）
  punishSlap(rig) {
    noise(rig, { filter: 'highpass', f0: 1500, f1: 800, dur: 0.06, gain: 0.32, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 600, f1: 200, dur: 0.08, gain: 0.12 });
    tone(rig, { type: 'triangle', f0: 1319, start: 0.12, dur: 0.06, gain: 0.06 });
  },
  // 金的の構え（2026-12-15）：ヒールで床をこつん、足を引く衣ずれ、張りつめていく低いうなり、くすっ
  kickWindup(rig) {
    tone(rig, { type: 'triangle', f0: 1800, f1: 1100, dur: 0.04, gain: 0.12 });
    noise(rig, { filter: 'highpass', f0: 3000, f1: 2000, dur: 0.03, gain: 0.14, attack: 0.001 });
    whoosh(rig, { start: 0.08, dur: 0.45, f0: 2200, f1: 500, gain: 0.09, q: 0.8 });
    vib(rig, { type: 'triangle', f0: 110, f1: 165, start: 0.1, dur: 0.8, gain: 0.07, attack: 0.5, vibHz: 6, vibDepth: 4 });
    insultGiggleLite(rig, 0.55);
  },
  // 金的（2026-12-15）：振り上げる風切り → 重く鈍い当たり → ぶら下がったものが、ぶるんと揺れる → こぼれる雫と、くすくす
  kickUp(rig) {
    whoosh(rig, { dur: 0.12, f0: 500, f1: 2600, gain: 0.16, q: 1.4 });
    tone(rig, { type: 'sine', f0: 150, f1: 48, start: 0.11, dur: 0.32, gain: 0.5, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 200, start: 0.11, dur: 0.12, gain: 0.32, attack: 0.001 });
    smack(rig, { start: 0.115, gain: 0.2, pitch: 0.7 });
    boing(rig, { start: 0.2, f0: 230, f1: 120, dur: 0.38, gain: 0.14 });
    boing(rig, { start: 0.5, f0: 190, f1: 110, dur: 0.32, gain: 0.08 });
    slosh(rig, { start: 0.28, dur: 0.45, count: 9, lo: 400, hi: 2000, gain: 0.05, dense: 0.5 });
    insultGiggleLite(rig, 0.75);
  },
  // おたま肥大の魔法を唱える（2026-12-15）：きらきらした詠唱の上り音と、魔法陣のうなり、ハートの鈴
  otamaCast(rig) {
    vib(rig, { type: 'triangle', f0: 330, f1: 660, dur: 0.6, gain: 0.08, attack: 0.15, vibHz: 7, vibDepth: 8 });
    sparkle(rig, { start: 0.05, count: 6, spread: 0.45, base: 1568, gain: 0.05 });
    chime(rig, { f: 1319, start: 0.5, dur: 0.6, gain: 0.07, bright: 1.2 });
    insultGiggleLite(rig, 0.55);
  },
  // 玉が、むくむくっとふくらむ（2026-12-15）：低く膨らんでいく音・ぷくっとした泡・最後に、たぷんと重い揺れ
  otamaSwell(rig) {
    tone(rig, { type: 'sine', f0: 70, f1: 140, dur: 0.7, gain: 0.32, attack: 0.25 });
    tone(rig, { type: 'triangle', f0: 180, f1: 320, dur: 0.6, gain: 0.08, attack: 0.3 });
    for (let i = 0; i < 5; i++) bubble(rig, { start: 0.15 + i * 0.09, f: 500 + i * 120, gain: 0.06 });
    boing(rig, { start: 0.62, f0: 160, f1: 90, dur: 0.42, gain: 0.16 });
    slosh(rig, { start: 0.66, dur: 0.35, count: 6, lo: 300, hi: 1400, gain: 0.04, dense: 0.5 });
  },
  // 歩くたびに、ふくらんだ玉がこすれる（2026-12-15）：小さな、すりっ・たぷん
  otamaRub(rig) {
    noise(rig, { filter: 'bandpass', f0: 1400, f1: 900, q: 1.6, dur: 0.16, gain: 0.07, attack: 0.04 });
    boing(rig, { start: 0.08, f0: 140, f1: 95, dur: 0.22, gain: 0.07 });
    slosh(rig, { start: 0.1, dur: 0.18, count: 3, lo: 400, hi: 1200, gain: 0.025, dense: 0.6 });
  },
  // ---- 東洋の町の子（2026-12-15）----
  // おあずけの札がはがれる：紙の裂ける音（びりっ）→ ほどける鈴
  sealTear(rig) {
    noise(rig, { filter: 'highpass', f0: 4200, f1: 1600, q: 0.9, dur: 0.16, gain: 0.26, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 900, q: 1.4, start: 0.05, dur: 0.12, gain: 0.16, attack: 0.002 });
    for (let i = 0; i < 4; i++) chime(rig, { f: [2637, 3136, 2349, 3520][i], start: 0.14 + 0.07 * i, dur: 0.6, gain: 0.05, bright: 1.5 });
  },
  // 注射：ちくっ（細い高い音）
  needlePrick(rig) {
    tone(rig, { type: 'sine', f0: 3800, f1: 2600, dur: 0.05, gain: 0.12, attack: 0.001 });
    noise(rig, { filter: 'highpass', f0: 6000, f1: 4000, dur: 0.03, gain: 0.08, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 1400, f1: 900, start: 0.04, dur: 0.06, gain: 0.05 });
  },
  // 押し子：きゅうう（ゴムのこすれ）と、薬の泡
  plungerPush(rig) {
    vib(rig, { type: 'sawtooth', f0: 520, f1: 380, dur: 0.5, gain: 0.035, attack: 0.08, vibHz: 22, vibDepth: 14 });
    for (let i = 0; i < 4; i++) bubble(rig, { start: 0.2 + i * 0.08, f: 700 + i * 160, gain: 0.05 });
  },
  // ネイルのカリカリ：硬い爪先が、細かく 3 回
  nailScratch(rig) {
    for (let i = 0; i < 3; i++) {
      noise(rig, { filter: 'bandpass', f0: 5200, f1: 3400, q: 3, start: i * 0.045, dur: 0.035, gain: 0.16, attack: 0.001 });
      tone(rig, { type: 'square', f0: 2400 + 200 * i, start: i * 0.045, dur: 0.012, gain: 0.02 });
    }
    slosh(rig, { start: 0.15, dur: 0.18, count: 3, lo: 500, hi: 1400, gain: 0.025, dense: 0.6 });
  },
  // 指わっか：にゅこ、にゅこ（2 拍。湿った手袋が滑る）
  ringStroke(rig) {
    for (let i = 0; i < 2; i++) {
      noise(rig, { filter: 'bandpass', f0: 900, f1: 1500, q: 2.2, start: i * 0.26, dur: 0.18, gain: 0.1, attack: 0.03 });
      slosh(rig, { start: i * 0.26 + 0.04, dur: 0.16, count: 3, lo: 380, hi: 1100, gain: 0.03, dense: 0.6 });
    }
    insultGiggleLite(rig, 0.55);
  },
  // 2026-12-16：耐性・攻撃力を、口・しっぽでちゅうちゅう吸い上げる（ui/statSqueezeFx.js）。バキューム感を強く：
  //   ぴたっと吸いつく → 細い管を空気が抜ける、口笛のような吸引（上がっていく）＋負圧の低いうなり（脈打つ）＋中を通る粘液のごぼごぼ → ちゅぽんっ
  statVacuum(rig) {
    smack(rig, { start: 0, gain: 0.16, pitch: 0.8 });
    noise(rig, { filter: 'bandpass', f0: 520, f1: 2600, q: 9, start: 0.05, dur: 0.85, gain: 0.26, attack: 0.55 });
    noise(rig, { filter: 'bandpass', f0: 900, f1: 4200, q: 14, start: 0.12, dur: 0.75, gain: 0.12, attack: 0.5 });
    noise(rig, { filter: 'lowpass', f0: 260, f1: 420, q: 2.5, start: 0.04, dur: 0.85, gain: 0.2, attack: 0.25 });
    vib(rig, { type: 'sine', f0: 64, f1: 92, start: 0.04, dur: 0.85, gain: 0.16, attack: 0.25, vibHz: 9, vibDepth: 9 });
    suckReal(rig, { start: 0.1, dur: 0.7, gain: 0.12, s: 0.95, pitch: 0.85 });
    slosh(rig, { start: 0.2, dur: 0.55, count: 12, lo: 220, hi: 1300, gain: 0.05, dense: 0.2 });
    tone(rig, { type: 'sine', f0: 380, f1: 1250, start: 0.9, dur: 0.07, gain: 0.2, attack: 0.002 });
    noise(rig, { filter: 'highpass', f0: 2600, f1: 1800, start: 0.9, dur: 0.04, gain: 0.16, attack: 0.001 });
    bubble(rig, { start: 0.93, f: 320, rise: 2.4, gain: 0.08 });
  },
  // 吸いきる（いちばん強いひと吸い）：ずぞぞぞっと一気に → ごくっと飲みこむ → ちゅぽんっ
  statVacuumGulp(rig) {
    smack(rig, { start: 0, gain: 0.14, pitch: 0.75 });
    noise(rig, { filter: 'bandpass', f0: 700, f1: 3400, q: 8, start: 0.03, dur: 0.5, gain: 0.3, attack: 0.3 });
    noise(rig, { filter: 'bandpass', f0: 1200, f1: 5200, q: 13, start: 0.06, dur: 0.45, gain: 0.13, attack: 0.28 });
    noise(rig, { filter: 'lowpass', f0: 300, f1: 520, q: 3, start: 0.02, dur: 0.5, gain: 0.24, attack: 0.15 });
    vib(rig, { type: 'sawtooth', f0: 55, f1: 80, start: 0.02, dur: 0.5, gain: 0.05, attack: 0.15, vibHz: 14, vibDepth: 6 });
    suckReal(rig, { start: 0.05, dur: 0.45, gain: 0.14, s: 1, pitch: 0.95 });
    slosh(rig, { start: 0.1, dur: 0.4, count: 14, lo: 200, hi: 1500, gain: 0.06, dense: 0.1 });
    tone(rig, { type: 'triangle', f0: 190, f1: 85, start: 0.56, dur: 0.14, gain: 0.26, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 700, f1: 160, start: 0.56, dur: 0.14, gain: 0.2, attack: 0.004 });
    tone(rig, { type: 'sine', f0: 420, f1: 1400, start: 0.76, dur: 0.07, gain: 0.2, attack: 0.002 });
    noise(rig, { filter: 'highpass', f0: 2800, f1: 1900, start: 0.76, dur: 0.04, gain: 0.15, attack: 0.001 });
    bubble(rig, { start: 0.79, f: 280, rise: 2.5, gain: 0.08 });
  },
  // 触手（2026-12-17）：ぐぽっ……吸ったエナジーが、こぶになって触手を上っていく（低く湿った吸いこみ ＋ 管の中を通る、こもった泡）
  tentacleGupo(rig) {
    suckReal(rig, { dur: 0.22, gain: 0.08, s: 0.7, pitch: 0.75 });
    tone(rig, { type: 'sine', f0: 150, f1: 70, dur: 0.16, gain: 0.2, attack: 0.008 });
    noise(rig, { filter: 'lowpass', f0: 520, f1: 180, q: 2.5, dur: 0.14, gain: 0.16, attack: 0.01 });
    bubble(rig, { start: 0.09, f: 240, rise: 2.4, gain: 0.08 });
    bubble(rig, { start: 0.17, f: 300, rise: 2.0, gain: 0.06 });
    slosh(rig, { start: 0.05, dur: 0.3, count: 5, lo: 180, hi: 700, gain: 0.04, dense: 0.5 });
  },
  // 触手が、魔法陣から、ぬるりと出てくる（湿った、すべる音 ＋ 低いうなり）
  tentacleOut(rig) {
    vib(rig, { type: 'triangle', f0: 110, f1: 165, dur: 0.6, gain: 0.06, attack: 0.15, vibHz: 7, vibDepth: 4 });
    noise(rig, { filter: 'bandpass', f0: 300, f1: 900, q: 1.6, start: 0.05, dur: 0.55, gain: 0.1, attack: 0.25 });
    slosh(rig, { start: 0.1, dur: 0.5, count: 8, lo: 220, hi: 1200, gain: 0.05, dense: 0.4 });
    bubble(rig, { start: 0.5, f: 380, rise: 2.0, gain: 0.05 });
  },
  // 女の子が、いきなり現れた（2026-12-17。分身・召喚・呼ばれて来た子）：約 2 秒。
  //   床にハートの魔法陣が灯る低いうなり → 光の柱が立ちのぼる（上がっていく風と鈴の階段）→ 「ぽわん♡」と姿が結ばれて、きらきらの余韻
  girlAppear(rig) {
    vib(rig, { type: 'triangle', f0: 196, f1: 294, dur: 1.2, gain: 0.07, attack: 0.35, vibHz: 6, vibDepth: 4 });
    noise(rig, { filter: 'bandpass', f0: 500, f1: 3200, q: 1.1, start: 0.25, dur: 1.05, gain: 0.12, attack: 0.7 });
    [784, 988, 1175, 1568, 1976].forEach((f, i) => chime(rig, { f, start: 0.3 + i * 0.16, dur: 0.6, gain: 0.04 + i * 0.006, bright: 0.7 }));
    tone(rig, { type: 'sine', f0: 523, f1: 1047, start: 1.12, dur: 0.12, gain: 0.1, attack: 0.01 });
    boing(rig, { start: 1.18, f0: 880, f1: 620, dur: 0.3, gain: 0.07 });
    chime(rig, { f: 2093, start: 1.2, dur: 0.9, gain: 0.07 });
    sparkle(rig, { start: 1.35, count: 3, spread: 0.45, base: 2349, gain: 0.05 });
  },
  // 分身の術（2026-12-17）：姿が、ゆらっと二重にぶれる（少しずれた二つの声が、離れていく）→ 左右へ分かれていく風 → 着地の、ぽんっと鈴
  cloneSplit(rig) {
    vib(rig, { type: 'triangle', f0: 660, f1: 640, dur: 0.55, gain: 0.05, attack: 0.12, vibHz: 11, vibDepth: 14 });
    vib(rig, { type: 'triangle', f0: 668, f1: 720, dur: 0.55, gain: 0.05, attack: 0.12, vibHz: 8, vibDepth: 12 });
    noise(rig, { filter: 'bandpass', f0: 800, f1: 2800, q: 1.4, start: 0.28, dur: 0.38, gain: 0.09, attack: 0.14 });
    noise(rig, { filter: 'bandpass', f0: 2800, f1: 700, q: 1.4, start: 0.34, dur: 0.38, gain: 0.08, attack: 0.14 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 220, q: 0.9, start: 0.74, dur: 0.14, gain: 0.1, attack: 0.004 });
    [1319, 1568, 1976].forEach((f, i) => chime(rig, { f, start: 0.76 + i * 0.06, dur: 0.45, gain: 0.035, bright: 1.3 }));
    boing(rig, { start: 0.78, f0: 740, f1: 520, dur: 0.22, gain: 0.05 });
  },
  // 鎖・リードを、くいっと引く（2026-12-17）：細い鎖の、ちゃりちゃり ＋ 引かれる重み ＋ 首もとのハートの鈴
  chainTug(rig) {
    for (let i = 0; i < 4; i++) noise(rig, { filter: 'highpass', f0: 4200 + i * 300, f1: 3000, q: 1, start: i * 0.035, dur: 0.03, gain: 0.07, attack: 0.001 });
    [2637, 3136, 3520].forEach((f, i) => chime(rig, { f, start: 0.01 + i * 0.04, dur: 0.18, gain: 0.025, bright: 1.8 }));
    tone(rig, { type: 'triangle', f0: 220, f1: 140, start: 0.05, dur: 0.12, gain: 0.08, attack: 0.005 });
    chime(rig, { f: 1760, start: 0.14, dur: 0.4, gain: 0.03 });
  },
  // 鞭（2026-12-17）：ひゅんっとしなって、床で、ぴしっ（主人公には当てない）
  whipLash(rig) {
    noise(rig, { filter: 'bandpass', f0: 600, f1: 3800, q: 1.2, dur: 0.22, gain: 0.12, attack: 0.15 });
    noise(rig, { filter: 'highpass', f0: 3500, f1: 2000, start: 0.21, dur: 0.05, gain: 0.28, attack: 0.001 });
    tone(rig, { type: 'square', f0: 1800, f1: 900, start: 0.21, dur: 0.02, gain: 0.05 });
    chime(rig, { f: 2093, start: 0.26, dur: 0.4, gain: 0.03 });
  },
  // ウェブのノードが、濃さにとろけていく（2026-12-16）：ガラスのような澄んだ音が、とろりと下へ溶けて、粘る水音に
  webMelt(rig) {
    vib(rig, { type: 'triangle', f0: 1568, f1: 880, dur: 0.7, gain: 0.05, attack: 0.02, vibHz: 5, vibDepth: 18 });
    chime(rig, { f: 2093, dur: 0.5, gain: 0.035 });
    noise(rig, { filter: 'lowpass', f0: 1400, f1: 300, q: 2, start: 0.15, dur: 0.6, gain: 0.08, attack: 0.15 });
    slosh(rig, { start: 0.25, dur: 0.55, count: 7, lo: 260, hi: 1100, gain: 0.04, dense: 0.3 });
    bubble(rig, { start: 0.7, f: 340, rise: 2.2, gain: 0.05 });
  },
  // 見返りの妖女：ふわりと翻る裾の音（と鈴）
  sakuraWind(rig) {
    noise(rig, { f0: 600, f1: 1800, q: 0.7, dur: 0.9, gain: 0.12, attack: 0.35 });
    sparkle(rig, { start: 0.3, count: 3, spread: 0.4, base: 1760, gain: 0.04 });
  },
  // 花吹雪（強い風と、鈴の雨）
  petalStorm(rig) {
    noise(rig, { f0: 400, f1: 2600, q: 0.6, dur: 1.4, gain: 0.18, attack: 0.5 });
    for (let i = 0; i < 8; i++) chime(rig, { f: [1568, 1760, 2093, 2349][i % 4], start: 0.3 + i * 0.12, dur: 0.5, gain: 0.04, bright: 0.6 });
    vib(rig, { f0: 330, f1: 247, dur: 1.4, gain: 0.05, attack: 0.5, vibHz: 4, vibDepth: 5 });
  },
  // ずるっこ悪魔ちゃん：罠を仕掛ける（魔法陣のうなりと、かちっ）
  trapSet(rig) {
    vib(rig, { type: 'triangle', f0: 220, f1: 330, dur: 0.6, gain: 0.06, attack: 0.2, vibHz: 9, vibDepth: 5 });
    tone(rig, { type: 'square', f0: 1200, start: 0.5, dur: 0.03, gain: 0.04 });
    insultGiggleLite(rig, 0.6);
  },
  // 罠が弾ける（ばちんっ＋ぷるん＋くすっ）
  trapSpring(rig) {
    noise(rig, { filter: 'highpass', f0: 2000, f1: 600, dur: 0.1, gain: 0.3, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 180, f1: 60, dur: 0.25, gain: 0.35, attack: 0.003 });
    boing(rig, { start: 0.08, f0: 320, f1: 180, dur: 0.35, gain: 0.12 });
    insultGiggleLite(rig, 0.4);
  },
  // うそ泣き（ひっく、ひっく）
  fakeSob(rig) {
    for (let i = 0; i < 3; i++) vib(rig, { f0: 820 - i * 40, f1: 620, start: i * 0.22, dur: 0.16, gain: 0.07, attack: 0.02, vibHz: 14, vibDepth: 30 });
    noise(rig, { f0: 1500, f1: 900, q: 0.8, start: 0.6, dur: 0.4, gain: 0.06, attack: 0.15 });
  },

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
  },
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
