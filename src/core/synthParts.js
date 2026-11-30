// File: src/core/synthParts.js
// 合成音の部品。rig: { ctx, out, t0, rate, noiseBuffer, sources, end, params }
// start / dur は秒。gain は 0〜1 程度。周波数は rate（ピッチの揺らぎ）を掛けて鳴らす。

export function tone(rig, { type = 'sine', f0, f1 = f0, start = 0, dur, gain = 0.2, attack = 0.005 }) {
  const { ctx, out, t0, rate } = rig;
  const t = t0 + start;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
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
  const t = t0 + start;
  const src = ctx.createBufferSource();
  src.buffer = rig.noiseBuffer;
  src.loop = true;
  const filt = ctx.createBiquadFilter();
  filt.type = filter;
  filt.Q.value = q;
  filt.frequency.setValueAtTime(f0 * rate, t);
  if (f1 !== f0) filt.frequency.exponentialRampToValueAtTime(f1 * rate, t + dur);
  const g = ctx.createGain();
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
  const t = t0 + start;
  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const g = ctx.createGain();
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

// きらめき。高い鈴をばらばらに鳴らす
// きらめき → 甘い吐息のもや（高い鈴の粒ではなく、ふわっと広がって沈む）
export function sparkle(rig, { start = 0, count = 4, spread = 0.25, base = 2093, gain = 0.06 }) {
  noise(rig, { filter: 'bandpass', f0: 1600, f1: 700, q: 1.5, start, dur: spread + 0.4, gain: gain * 1.4, attack: 0.15 });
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
export function heartbeat(rig, { start = 0, gain = 0.5 }) {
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
  const t = t0 + start;
  const d = dur ?? Math.min(0.09, Math.max(0.012, 22 / f));
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(f * rate, t);
  osc.frequency.exponentialRampToValueAtTime(f * rise * rate, t + d);
  const g = ctx.createGain();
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
  noise(rig, { filter: 'bandpass', f0: 1500 * pitch, f1: 700 * pitch, q: 3.5, start, dur: 0.06, gain: gain * 0.9, attack: 0.012 });
  noise(rig, { filter: 'lowpass', f0: 900 * pitch, f1: 320 * pitch, q: 1.2, start, dur: 0.05, gain: gain * 0.7, attack: 0.008 });
  noise(rig, { filter: 'highpass', f0: 3200 * pitch, f1: 2200 * pitch, q: 0.8, start: start + 0.045, dur: 0.018, gain: gain * 0.55, attack: 0.001 });
  bubble(rig, { start: start + 0.044, f: (1300 + 500 * Math.random()) * pitch, rise: 1.9, gain: gain * 0.45 });
  bubble(rig, { start: start + 0.05 + 0.02 * Math.random(), f: (2200 + 900 * Math.random()) * pitch, rise: 1.6, gain: gain * 0.22 });
}
