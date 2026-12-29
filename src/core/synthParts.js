// File: src/core/synthParts.js
// 合成音の部品。rig: { ctx, out, t0, rate, noiseBuffer, sources, end, params, grains }
// 2026-12-02：rig.grains（core/grainBank.js）があれば、唇・湿り・吸い付きに、本物の録音の粒を混ぜる（生々しく）。無ければ、合成音だけ
import { clip, grains, hasGrains } from './grainBank.js';
export { clip, grains, hasGrains };
// start / dur は秒。gain は 0〜1 程度。周波数は rate（ピッチの揺らぎ）を掛けて鳴らす。

export function tone(rig, { type = 'sine', f0, f1 = f0, start = 0, dur, gain = 0.2, attack = 0.005 }) {
  const { ctx, out, t0, rate } = rig;
  const t = Math.max(0, t0 + start);   // 2026-12-11：鳴り始めの直後に、少し前へずらした音（s・sh）が負の時刻になって例外になっていた
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  g.gain.value = 0;   // 2026-12-07：始まる前は無音（初期値 1 のままだと、鳴り始めの 1 サンプルが素通りして、プチッと鳴っていた）
  osc.type = type;
  osc.frequency.setValueAtTime(f0 * rate, t);
  if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1 * rate, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + Math.min(attack, dur * 0.5));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.05);
  rig.sources.push(osc);
  rig.end = Math.max(rig.end, start + dur + 0.05);
}

export function noise(rig, { filter = 'bandpass', f0 = 1000, f1 = f0, q = 1, start = 0, dur, gain = 0.2, attack = 0.005 }) {
  const { ctx, out, t0, rate } = rig;
  const t = Math.max(0, t0 + start);   // 2026-12-11：鳴り始めの直後に、少し前へずらした音（s・sh）が負の時刻になって例外になっていた
  const src = ctx.createBufferSource();
  src.buffer = rig.noiseBuffer;
  src.loop = true;
  const filt = ctx.createBiquadFilter();
  filt.type = filter;
  filt.Q.value = q;
  filt.frequency.automationRate = 'k-rate';   // 2026-12-25：フィルタの動きは 3ms ごとでよい（1 サンプルごとに計算し直すと、重い）
  filt.frequency.setValueAtTime(f0 * rate, t);
  if (f1 !== f0) filt.frequency.exponentialRampToValueAtTime(f1 * rate, t + dur);
  const g = ctx.createGain();
  g.gain.value = 0;   // 2026-12-07：始まる前は無音（初期値 1 のままだと、鳴り始めの 1 サンプルが素通りして、プチッと鳴っていた）
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + Math.min(attack, dur * 0.5));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filt).connect(g).connect(out);
  src.start(t, Math.random() * Math.max(0.4, (rig.noiseBuffer?.duration ?? 1) - 0.6));   // 長いノイズのどこからでも（同じ粒が繰り返して聞こえない）
  src.stop(t + dur + 0.05);
  rig.sources.push(src);
  rig.end = Math.max(rig.end, start + dur + 0.05);
}

// ビブラート付きの音（甘い声・うなりの代わり）。vibHz で揺れの速さ、vibDepth で揺れ幅（Hz）
export function vib(rig, {
  type = 'sine', f0, f1 = f0, start = 0, dur, gain = 0.15, attack = 0.03, vibHz = 6, vibDepth = 12, release = 0.6
}) {
  const { ctx, out, t0, rate } = rig;
  const t = Math.max(0, t0 + start);   // 2026-12-11：鳴り始めの直後に、少し前へずらした音（s・sh）が負の時刻になって例外になっていた
  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const g = ctx.createGain();
  g.gain.value = 0;   // 2026-12-07：始まる前は無音（初期値 1 のままだと、鳴り始めの 1 サンプルが素通りして、プチッと鳴っていた）
  osc.type = type;
  osc.frequency.setValueAtTime(f0 * rate, t);
  if (f1 !== f0) osc.frequency.exponentialRampToValueAtTime(f1 * rate, t + dur);
  lfo.frequency.value = vibHz;
  lfoGain.gain.value = vibDepth * rate;
  lfo.connect(lfoGain).connect(osc.frequency);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + Math.min(attack, dur * 0.5));
  g.gain.setValueAtTime(gain, t + dur * (1 - release));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(out);
  osc.start(t);
  lfo.start(t);
  osc.stop(t + dur + 0.05);
  lfo.stop(t + dur + 0.05);
  rig.sources.push(osc, lfo);
  rig.end = Math.max(rig.end, start + dur + 0.05);
}

// 鈴・ベル。基音と、少しずれた倍音を重ねる
// 鐘。きらきらした「キラン」ではなく、低めでやわらかく揺れる、甘く沈む鐘にする
// （高い音は1オクターブ下げ、立ち上がりを遅く、短3度の揺らぎと低い影を重ねる）
export function chime(rig, { f, start = 0, dur = 0.8, gain = 0.12, bright = 1 }) {
  let base = f;
  while (base > 700) base /= 2;
  const att = Math.min(0.07, dur * 0.2);
  tone(rig, { type: 'triangle', f0: base, f1: base * 0.985, start, dur: dur * 1.15, gain: gain * 0.85, attack: att });
  tone(rig, { type: 'sine', f0: base * 1.189, f1: base * 1.17, start: start + 0.02, dur, gain: gain * 0.3 * bright, attack: att * 1.4 });
  tone(rig, { type: 'sine', f0: base / 2, start, dur: dur * 0.9, gain: gain * 0.35, attack: att });
  // 2026-11-29：鐘らしい、ずれた倍音（すぐ消える）と、ゆっくりうなる二つめの基音（生きた揺れ）
  tone(rig, { type: 'sine', f0: base * 2.76, f1: base * 2.74, start, dur: dur * 0.35, gain: gain * 0.07 * bright, attack: att * 0.5 });
  tone(rig, { type: 'sine', f0: base * 1.004, f1: base * 0.99, start: start + 0.01, dur: dur * 1.05, gain: gain * 0.22, attack: att * 1.2 });
}

// ---- 2026-12-22：きらきらした音を聞き分けられるように、鐘（chime）のほかの楽器 ----
//   chime は 700 Hz より高い音を 1 オクターブずつ下げるので、書いてあるふしが違っても同じように聞こえる。ふしの高さをそのまま使いたい音は、こちらで
// 弦：はじいて、すぐ細くなる（ハープ）
export function pluck(rig, { f, start = 0, dur = 0.5, gain = 0.1 }) {
  tone(rig, { type: 'triangle', f0: f * 1.006, f1: f, start, dur, gain, attack: 0.002 });
  tone(rig, { type: 'sine', f0: f * 2, start, dur: dur * 0.45, gain: gain * 0.35, attack: 0.002 });
  noise(rig, { filter: 'bandpass', f0: f * 3, f1: f * 2, q: 2, start, dur: 0.02, gain: gain * 0.5, attack: 0.001 });
}
// 木：こつん、ころん（木琴）
export function mallet(rig, { f, start = 0, dur = 0.22, gain = 0.14 }) {
  tone(rig, { type: 'sine', f0: f, start, dur, gain, attack: 0.001 });
  tone(rig, { type: 'sine', f0: f * 3.93, start, dur: dur * 0.25, gain: gain * 0.3, attack: 0.001 });
  noise(rig, { filter: 'bandpass', f0: 1800, f1: 900, q: 1.2, start, dur: 0.014, gain: gain * 0.6, attack: 0.001 });
}
// ガラス：澄んで、長く残る（割り切れない倍音）
export function glass(rig, { f, start = 0, dur = 0.9, gain = 0.06 }) {
  tone(rig, { type: 'sine', f0: f, start, dur, gain, attack: 0.002 });
  tone(rig, { type: 'sine', f0: f * 2.32, start, dur: dur * 0.55, gain: gain * 0.4, attack: 0.002 });
  tone(rig, { type: 'sine', f0: f * 4.25, start, dur: dur * 0.2, gain: gain * 0.2, attack: 0.001 });
}
// 声のような響き：ゆっくりふくらむ、やわらかい重なり
export function pad(rig, { f, start = 0, dur = 1, gain = 0.05, attack = 0.25 }) {
  for (const [k, g] of [[0.996, 1], [1.004, 1], [2.001, 0.3]]) vib(rig, { type: 'triangle', f0: f * k, start, dur, gain: gain * g, attack, vibHz: 4.6, vibDepth: f * 0.006, release: 0.55 });
}

// きらめき：甘い吐息のもやが、ふわっと広がって沈む
//   2026-12-29：鈴（count・base）は、notes: true のときだけ（ごほうび・場面の区切り・主人公のスキル）。女の子の技には付けない（鈴が並ぶと「テレレレ」という電子音に聞こえる）
export function sparkle(rig, { start = 0, count = 4, spread = 0.25, base = 2093, gain = 0.06, notes = false }) {
  noise(rig, { filter: 'bandpass', f0: 1600, f1: 700, q: 1.5, start, dur: spread + 0.4, gain: gain * 1.4, attack: 0.15 });
  if (!notes) return;
  for (let i = 0; i < Math.min(count, 3); i++) {
    const f = base * [1, 0.84, 0.75][i];
    chime(rig, { f, start: start + (i / Math.max(1, count - 1)) * spread, dur: 0.5, gain: gain * 0.8, bright: 0.5 });
  }
}

// 囁き。帯域を絞ったノイズを、音節のように区切って鳴らす
//   2026-11-29：人の囁きに近く。息（広い帯域）に、口の形の 2 つの響き（低い F1・高い F2）を重ね、子音の「s・sh」をときどき
export function syllables(rig, { start = 0, count = 5, gap = 0.11, f0 = 2800, spread = 900, q = 3, gain = 0.14 }) {
  const VOWELS = [[750, 1200], [300, 2300], [350, 900], [500, 1800], [450, 800]];   // あ・い・う・え・お の口の形（大まかに）
  for (let i = 0; i < count; i++) {
    const f = f0 + (Math.random() - 0.5) * spread;
    const len = gap * (0.6 + Math.random() * 0.5);
    const t = start + i * gap;
    const g = gain * (0.7 + Math.random() * 0.4);
    const [F1, F2] = VOWELS[Math.floor(Math.random() * VOWELS.length)];
    noise(rig, { f0: f, f1: f * 0.85, q, start: t, dur: len, gain: g * 0.55, attack: len * 0.35 });   // 息
    noise(rig, { f0: F1, f1: F1 * 0.92, q: 6, start: t, dur: len, gain: g * 0.5, attack: len * 0.3 });   // 口の形（低い響き）
    noise(rig, { f0: F2, f1: F2 * 0.95, q: 8, start: t, dur: len, gain: g * 0.4, attack: len * 0.3 });   // 口の形（高い響き）
    if (Math.random() < 0.35) noise(rig, { filter: 'highpass', f0: 5200, f1: 4200, q: 0.7, start: t - 0.03, dur: 0.05, gain: g * 0.35, attack: 0.01 });   // s・sh
  }
}

// 鼓動（ドッ・クン）
//   2026-11-29：胸の中で鳴るように。ドッ（こもった肉の当たり）と、低い胴鳴り（sine）を足した
//   2026-12-29：本物の心音の録音（どっ・くん）を芯にして、合成は、小さなスピーカーでも聞こえる低い支えだけに
export function heartbeat(rig, { start = 0, gain = 0.5 }) {
  if (clip(rig, { src: 'heart', start, rate: 1.42 + 0.1 * Math.random(), gain: gain * 0.82, attack: 0.003, release: 0.1 })) {   // 速さ 1.45 倍で、どっ・くん の間が 0.25 秒
    tone(rig, { type: 'triangle', f0: 82, f1: 48, start, dur: 0.15, gain: gain * 0.36, attack: 0.008 });
    tone(rig, { type: 'triangle', f0: 72, f1: 46, start: start + 0.25, dur: 0.14, gain: gain * 0.22, attack: 0.008 });
    return;
  }
  tone(rig, { type: 'triangle', f0: 80, f1: 50, start, dur: 0.16, gain, attack: 0.01 });
  tone(rig, { type: 'sine', f0: 58, f1: 40, start, dur: 0.2, gain: gain * 0.5, attack: 0.008 });
  noise(rig, { filter: 'lowpass', f0: 260, f1: 90, q: 0.9, start, dur: 0.07, gain: gain * 0.35, attack: 0.003 });
  tone(rig, { type: 'triangle', f0: 70, f1: 46, start: start + 0.17, dur: 0.18, gain: gain * 0.7, attack: 0.01 });
  noise(rig, { filter: 'lowpass', f0: 220, f1: 80, q: 0.9, start: start + 0.17, dur: 0.06, gain: gain * 0.25, attack: 0.003 });
}

// 風を切る音。f0 → f1 に動く帯域ノイズ
export function whoosh(rig, { start = 0, dur = 0.25, f0 = 600, f1 = 2400, gain = 0.2, q = 1.2 }) {
  noise(rig, { f0, f1, q, start, dur, gain, attack: dur * 0.45 });
}

// 弾むような音（ぷるん）。速いビブラートで下がっていく
export function boing(rig, { start = 0, f0 = 300, f1 = 170, dur = 0.32, gain = 0.16 }) {
  vib(rig, { f0, f1, start, dur, gain, attack: 0.005, vibHz: 17, vibDepth: f0 * 0.12, release: 0.8 });
}

/**
 * 泡（2026-11-29。水っぽい音を、リアルに）：小さな泡がはじけるときの、上向きにすべる短い音（水滴・粘液の「ぷちゅ」）。
 *   f：泡の大きさ（低いほど大きい泡で、長く鳴る）／rise：上がる割合
 */
export function bubble(rig, { start = 0, f = 900, rise = 1.8, dur = null, gain = 0.06 }) {
  const { ctx, out, t0, rate } = rig;
  const t = Math.max(0, t0 + start);   // 2026-12-11：鳴り始めの直後に、少し前へずらした音（s・sh）が負の時刻になって例外になっていた
  const d = dur ?? Math.min(0.09, Math.max(0.012, 22 / f));
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(f * rate, t);
  osc.frequency.exponentialRampToValueAtTime(f * rise * rate, t + d);
  const g = ctx.createGain();
  g.gain.value = 0;   // 2026-12-07：始まる前は無音（初期値 1 のままだと、鳴り始めの 1 サンプルが素通りして、プチッと鳴っていた）
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.0015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  osc.connect(g).connect(out);
  osc.start(t);
  osc.stop(t + d + 0.02);
  rig.sources.push(osc);
  rig.end = Math.max(rig.end, start + d + 0.02);
}

/**
 * 粘液がかき回される（2026-11-29）：大小の泡が、ばらばらの時間・高さで、はじけ続ける（ぬちゅ・くちゅ・ぷちゅ）。
 *   lo〜hi：泡の高さの幅／dense：前半に寄せる（0：均一〜1：最初に集まる）
 */
export function slosh(rig, { start = 0, dur = 0.3, count = 10, lo = 300, hi = 2200, gain = 0.05, dense = 0.4 }) {
  // 2026-12-02：本物の湿った粒（キスの録音を、低めに）。粘る水音の芯になる
  const real = grains(rig, { src: 'kiss', start, dur, count: Math.max(1, Math.round(count * 0.35)), len: [0.02, 0.05], rate: [Math.max(0.45, lo / 900), Math.min(1.6, hi / 1400)], gain: gain * 2.2, filter: 'bandpass', f: Math.sqrt(lo * hi), q: 0.7 });
  if (real) { gain *= 0.7; count = Math.max(2, Math.round(count * 0.7)); }
  for (let i = 0; i < count; i++) {
    const u = Math.random();
    const t = start + dur * Math.pow(u, 1 + dense * 1.5);
    const f = lo * Math.pow(hi / lo, Math.random());
    bubble(rig, { start: t, f, rise: 1.3 + Math.random() * 1.1, gain: gain * (0.4 + 0.6 * Math.random()) * Math.min(1.4, Math.sqrt(900 / f)) });
  }
}

// 唇を離す音（ちゅっ）。2026-11-21：音程のある下降（「コテッ」と聞こえる）をやめ、湿ったノイズだけで
//   吸い付き（こもった帯域が沈む）→ 離れる瞬間の、短い湿った破裂
//   2026-11-29：離れる瞬間に、唾の小さな泡がはじける（リアルな湿り気）
export function smack(rig, { start = 0, gain = 0.22, pitch = 1 }) {
  // 2026-12-02：本物の唇が離れる音（lipSmack の立ち上がり）を 1 粒。あれば、合成の層は控えめに
  const real = grains(rig, { src: 'smack', start: start + 0.03, dur: 0.01, count: 1, len: [0.06, 0.1], rate: [0.92 * pitch, 1.12 * pitch], gain: gain * 1.6 });
  if (real) {
    grains(rig, { src: 'kiss', start: start + 0.035, dur: 0.01, count: 1, len: [0.03, 0.05], rate: [1.0 * pitch, 1.3 * pitch], gain: gain * 0.6, filter: 'highpass', f: 1500, q: 0.7 });
    gain *= 0.55;
  }
  noise(rig, { filter: 'bandpass', f0: 1500 * pitch, f1: 700 * pitch, q: 3.5, start, dur: 0.06, gain: gain * 0.9, attack: 0.012 });
  noise(rig, { filter: 'lowpass', f0: 900 * pitch, f1: 320 * pitch, q: 1.2, start, dur: 0.05, gain: gain * 0.7, attack: 0.008 });
  noise(rig, { filter: 'highpass', f0: 3200 * pitch, f1: 2200 * pitch, q: 0.8, start: start + 0.045, dur: 0.018, gain: gain * 0.55, attack: 0.001 });
  bubble(rig, { start: start + 0.044, f: (1300 + 500 * Math.random()) * pitch, rise: 1.9, gain: gain * 0.45 });
  bubble(rig, { start: start + 0.05 + 0.02 * Math.random(), f: (2200 + 900 * Math.random()) * pitch, rise: 1.6, gain: gain * 0.22 });
}

/**
 * 2026-12-02：息（生々しく）。口の形の響き（F1・F2）を持つ乱流が、細かく揺らぎながら流れる。鼻にかかる低い成分と、唇の擦れ（高いところ）。
 *   inhale：吸いこむ（だんだん強く・高く）／mouth：口の開き（0 鼻息〜1 大きく開いた口）
 *   耳元で鳴らすと（spatial3d の near）、高い細部と低い温かみが増えて、息がかかるように聞こえる
 */
export function breath(rig, { start = 0, dur = 0.4, gain = 0.06, inhale = false, mouth = 0.5 } = {}) {
  // 2026-12-29：本物の息の録音を芯に。前は、短い区間のノイズをつないでいて、1 秒に 14 回の細かい縞（ざらざら）が出ていた
  const src = inhale ? 'breathIn' : 'breathOut', whole = inhale ? 0.75 : 0.6;
  const rate = Math.max(0.78, Math.min(1.22, whole / Math.max(0.05, dur))) * (0.95 + 0.1 * mouth);
  if (clip(rig, { src, start, dur, from: dur < 0.25 && !inhale ? 0.05 : 0, rate, gain: gain * (inhale ? 0.28 : 0.32), attack: Math.min(0.05, dur * 0.3), release: dur * (inhale ? 0.25 : 0.5), lp: 2600 + 7000 * mouth, hp: 180 })) {
    noise(rig, { filter: 'bandpass', f0: 420 + 420 * mouth, f1: 380 + 380 * mouth, q: 1.6, start, dur: dur * 1.05, gain: gain * 0.1, attack: dur * (inhale ? 0.7 : 0.25) });   // 近さ（口の中の響き）
    return;
  }
  const F1 = 420 + 420 * mouth;
  const F2 = 1100 + 500 * mouth;
  const seg = Math.max(3, Math.round(dur / 0.07));
  for (let i = 0; i < seg; i++) {   // 乱流の揺らぎ：短い区間ごとに、大きさと高さが少しずつ違う
    const u = i / seg;
    const env = inhale ? Math.pow(u, 0.7) : Math.pow(1 - u, 0.8) * Math.min(1, u * 6 + 0.25);
    const t = start + u * dur;
    const len = dur / seg * 1.8;
    const g = gain * env * (0.7 + 0.6 * Math.random());
    const k = inhale ? 1 + 0.25 * u : 1 - 0.15 * u;
    noise(rig, { filter: 'bandpass', f0: F1 * k, f1: F1 * k * 0.95, q: 3.5, start: t, dur: len, gain: g * 0.7, attack: len * 0.4 });
    noise(rig, { filter: 'bandpass', f0: F2 * k, f1: F2 * k * 0.97, q: 4.5, start: t, dur: len, gain: g * 0.45, attack: len * 0.4 });
    noise(rig, { filter: 'highpass', f0: 2600 + 1600 * mouth, f1: 2400, q: 0.6, start: t, dur: len, gain: g * 0.55, attack: len * 0.4 });
  }
  noise(rig, { filter: 'lowpass', f0: 320, f1: 260, q: 0.8, start, dur, gain: gain * (1 - mouth) * 0.5, attack: dur * 0.3 });   // 鼻息の、こもった低み
}

/**
 * 2026-12-02：鼻にかかった、小さな声（ん……♡・ふふ・んっ）。喉の震え（のこぎり波）を、鼻と口の響きでくぐもらせ、息を混ぜる。
 *   f：声の高さ（Hz）／bend：高さの動き（1.0 平ら・>1 上がる・<1 下がる）／shape：'n'（ん：鼻）・'u'（う：こもる）・'a'（あ：開く）
 *   とても小さく、息っぽく鳴らす（声として前に出すぎない）
 */
export function hum(rig, { start = 0, dur = 0.35, f = 230, bend = 0.92, gain = 0.035, shape = 'n', breathy = 0.5 } = {}) {
  const { ctx, out, t0, rate } = rig;
  const t = Math.max(0, t0 + start);   // 2026-12-11：鳴り始めの直後に、少し前へずらした音（s・sh）が負の時刻になって例外になっていた
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(f * rate, t);
  osc.frequency.linearRampToValueAtTime(f * rate * (1 + (bend - 1) * 0.4), t + dur * 0.3);
  osc.frequency.exponentialRampToValueAtTime(f * rate * bend, t + dur);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 5.2 + Math.random();
  const lfoG = ctx.createGain();
  lfoG.gain.value = f * 0.012;
  lfo.connect(lfoG).connect(osc.frequency);
  const FORM = { n: [[260, 6, 1], [2300, 9, 0.12]], u: [[330, 6, 1], [800, 8, 0.35], [2400, 9, 0.08]], a: [[720, 5, 1], [1150, 6, 0.6], [2700, 8, 0.15]] }[shape] ?? [[260, 6, 1]];
  const g = ctx.createGain();
  g.gain.value = 0;   // 2026-12-07：始まる前は無音（初期値 1 のままだと、鳴り始めの 1 サンプルが素通りして、プチッと鳴っていた）
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + Math.min(0.06, dur * 0.25));
  g.gain.setValueAtTime(gain, t + dur * 0.55);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = shape === 'a' ? 3200 : 1800;
  osc.connect(lp);
  for (const [ff, q, a] of FORM) {
    const b = ctx.createBiquadFilter();
    b.type = 'bandpass';
    b.frequency.value = ff * rate;
    b.Q.value = q;
    const bg = ctx.createGain();
    bg.gain.value = a * 2.2;
    lp.connect(b).connect(bg).connect(g);
  }
  g.connect(out);
  osc.start(t); lfo.start(t);
  osc.stop(t + dur + 0.05); lfo.stop(t + dur + 0.05);
  rig.sources.push(osc, lfo);
  rig.end = Math.max(rig.end, start + dur + 0.05);
  if (breathy > 0) breath(rig, { start, dur: dur * 1.05, gain: gain * 0.9 * breathy, mouth: shape === 'a' ? 0.8 : 0.15 });
}

/**
 * 2026-12-02：吸い上げ（本物の吸い付きの録音の続き＋合成の細い吸気）。s：強さ（0〜1）
 */
export function suckReal(rig, { start = 0, dur = 0.3, gain = 0.1, s = 0.5, pitch = 1 } = {}) {
  // 2026-12-29：つなげた録音（吸いこむ音）を芯に、だんだん速く・高く。粒（唇・湿り）は、上に少しだけ
  const long = dur > 1.05, r0 = (0.78 + 0.12 * s) * pitch;
  if (clip(rig, { src: long ? 'drinkLong' : 'drink', start, dur, from: long ? 0 : 'any', rate: r0, rateTo: r0 * (1.18 + 0.22 * s), gain: gain * (long ? 0.36 : 0.62) * (0.8 + 0.5 * s), attack: dur * 0.35, release: Math.min(0.09, dur * 0.2), lp: 2400, lpTo: 3600 + 3400 * s })) {
    clip(rig, { src: 'gurgle', start, dur, from: 'any', rate: 0.8 * pitch, rateTo: 1.1 * pitch, gain: gain * 0.4, attack: dur * 0.5, release: dur * 0.2, lp: 520 });   // 奥で、うなる
    grains(rig, { src: 'suck', at: 'active', start: start + dur * 0.1, dur: dur * 0.8, count: Math.max(1, Math.round(dur / 0.16)), len: [0.09, 0.15], rate: [0.9 * pitch, 1.1 * pitch], gain: gain * 0.7 });
    grains(rig, { src: 'kiss', start: start + dur * 0.1, dur: dur * 0.8, count: 1 + Math.round(3 * s), len: [0.02, 0.04], rate: [1.0 * pitch, 1.5 * pitch], gain: gain * 0.8, filter: 'bandpass', f: 1800, q: 0.7 });
    return 1;
  }
  const n = Math.max(2, Math.round(dur / 0.06));
  const made = grains(rig, { src: 'suck', at: 'active', start, dur, count: n, len: [0.07, 0.12], rate: [0.9 * pitch, 1.15 * pitch], gain: gain * (1.4 + 0.8 * s), spread: 0.95 });
  grains(rig, { src: 'kiss', start: start + dur * 0.1, dur: dur * 0.8, count: 2 + Math.round(3 * s), len: [0.02, 0.04], rate: [1.0 * pitch, 1.5 * pitch], gain: gain * 0.9, filter: 'bandpass', f: 1800, q: 0.8 });
  noise(rig, { filter: 'bandpass', f0: 900 * pitch, f1: 2200 * pitch, q: 6, start, dur, gain: gain * (made ? 0.35 : 0.9), attack: dur * 0.6 });
  return made;
}
