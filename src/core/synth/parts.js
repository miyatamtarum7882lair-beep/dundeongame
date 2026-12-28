// File: src/core/synth/parts.js
// 合成音の部品：ぬれた音・吸う音・押す音・肌の音・部屋の響き（女の子の技の音は、これを組み合わせて作る）
import { tone, noise, slosh, bubble, grains, suckReal, breath, hum } from '../synthParts.js';

// 吸われる音を、チャームポイントの部位ごとに少し変える（expSquish・expDrained）
//   pitch・len：高さと長さの倍率／extra：その部位だけの音／chimes：吸われたときの鈴の音
export const SQUISH_BY_ATTR = {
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

//   本物の湿った音は「とても短い、狭い帯域の粒」がばらばらに弾けてできている（wetBits）。
//   肌が当たる音は、乾いた高い割れ＋こもった肉の重み（skinHit）。最後に部屋の響き（roomTail）。
//   同じ音のくり返しに聞こえないように、高さと間を毎回少しずつずらす（jit）
export const jit = (v, r = 0.08) => v * (1 + (Math.random() * 2 - 1) * r);

/** 笑い声の一粒（ふっ・くすっ）：鼻にかかった短い声と、抜ける息。f：高さ */
export function laughBit(rig, { start = 0, f = 300, gain = 0.04, open = false } = {}) {
  breath(rig, { start, dur: 0.06, gain: gain * 1.1, mouth: open ? 0.7 : 0.2 });
  hum(rig, { start: start + 0.015, dur: 0.07 + 0.03 * Math.random(), f, bend: 1.06, gain, shape: open ? 'a' : 'n', breathy: 0.9 });
}

/** くすくす：n 粒、だんだん下がって間が空く。f：高さ */
export function giggle(rig, { start = 0, n = 4, f = 320, gain = 0.04, open = false, gap = 0.09 } = {}) {
  for (let i = 0; i < n; i++) {
    const t = start + i * gap * (1 + 0.15 * i) * jit(1, 0.08);
    laughBit(rig, { start: t, f: f * (1 - 0.035 * i) * jit(1, 0.03), gain: gain * (1 - 0.12 * i), open: open && i === 0 });
  }
  breath(rig, { start: start + n * gap * 1.3, dur: 0.25, gain: gain * 0.8, mouth: 0.3 });   // 笑い終わりの、ふぅ
}

/** 短いくすくす笑い（ほかの音に添える） */
export const insultGiggleLite = (rig, start) => giggle(rig, { start, n: 3, f: 340, gain: 0.045 });

/** 硬貨が、ちゃりっ：硬い金属どうしの擦れ（鈴のような、決まった高さを持たせない） */
export function coinClink(rig, { start = 0, gain = 0.07 } = {}) {
  noise(rig, { filter: 'highpass', f0: 6200, f1: 4600, q: 0.8, start, dur: 0.02, gain: gain * 1.6, attack: 0.001 });
  for (const f of [5300, 7100, 9400]) tone(rig, { type: 'sine', f0: jit(f, 0.06), start, dur: 0.05 + 0.06 * Math.random(), gain: gain * 0.5 * (5300 / f), attack: 0.001 });
}

/**
 * 漏れ出す音（2026-11-23。踏みこぼし）：低い、湿ったぶるぶる。のこぎり波を低く絞って、音の大きさを不規則に震わせる（ぶりゅりゅっ）。
 *   f0 → f1：高さ／flutter：震えの速さ／cutoff：こもり具合（低いほど、こもって生々しい）
 */
export function sputter(rig, { start = 0, dur = 0.4, f0 = 95, f1 = 60, gain = 0.3, flutter = 26, cutoff = 520 }) {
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
export function leakOut(rig, start = 0, k = 0.5) {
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
