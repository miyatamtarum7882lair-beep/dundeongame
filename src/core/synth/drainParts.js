// File: src/core/synth/drainParts.js
// 吸われる音・失う音の部品（2026-12-31。core/drainSynth.js・webDrainSynth.js・synth/talents.js・synth/scenes.js）
//   決まり：息（breath・ささやき）・布の擦れ・風を入れない（利用者が聞き比べで決めた：「息無しがいい」・衣ずれのざらつきが気になる）。tools/test-drain-sound.mjs が見張る
//   長い吸い上げは、低い〜中くらいの帯だけ：高い所の「ざー」を切って、丸く・太く
import { tone, clip, grains, noise, hum } from '../synthParts.js';
import { undertow } from './real.js';

const CURVES = new Map();
/** 山だけを、ゆるく丸める曲線（top より大きくならない。小さい所は、そのまま） */
function roundOff(top) {
  if (!CURVES.has(top)) CURVES.set(top, Float32Array.from({ length: 1025 }, (_, i) => top * Math.tanh((i / 512 - 1) / top)));
  return CURVES.get(top);
}

/**
 * この中の音だけ、帯と左右を決める（役どうしの場所を分ける）。hp：これより下を切る／lp：これより上を切る（steep：急に）／dip：この高さのまわりを 7 dB ゆずる
 *   round：とがった山を、この高さで丸める（一瞬の山があると、仕上げのリミッターが全体を下げて、太い所まで小さくなる）
 */
export function place(rig, { hp = 0, lp = 0, steep = false, dip = 0, round = 0, gain = 1, pan = 0, params = rig.params } = {}, fn) {
  const { ctx } = rig;
  const head = ctx.createGain();
  head.gain.value = gain;
  let node = head;
  for (const [type, f] of [['highpass', hp], ['highpass', hp], ['lowpass', lp], ['lowpass', steep ? lp : 0]]) {   // 下は 2 段で、しっかり切る
    if (!f) continue;
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = 0.7;
    node = node.connect(fl);
  }
  if (dip) {
    const fl = ctx.createBiquadFilter();
    fl.type = 'peaking';
    fl.frequency.value = dip;
    fl.Q.value = 0.8;
    fl.gain.value = -7;
    node = node.connect(fl);
  }
  if (round) {
    const sh = ctx.createWaveShaper();
    sh.curve = roundOff(round);
    node = node.connect(sh);
  }
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; node = node.connect(p); }
  node.connect(rig.out);
  const sub = { ...rig, out: head, end: 0, params };
  fn(sub);
  rig.end = Math.max(rig.end, sub.end);
}

/**
 * 丸い吸い上げ：いまの吸う音（synthParts.js の suckReal）と同じ録音を、低めに・こもらせて太く。だんだん速く・高く
 *   rate：低いほど太い／up：終わりまでに、どれだけ速くなるか／top：終わりの、いちばん上の高さ（Hz）／water：奥でうなる水の量
 */
export function roundPull(rig, { start = 0, dur, gain, rate = 0.8, up = 1.3, top = 1700, pan = 0, water = 0.7, src = 'drink' } = {}) {
  const L = clip(rig, { src, start, dur, from: 'any', even: true, rate, rateTo: rate * up, gain, attack: dur * 0.42, release: Math.min(0.07, dur * 0.2), lp: top * 0.55, lpTo: top, q: 1.1, pan });
  if (!L) noise(rig, { filter: 'bandpass', f0: top * 0.35, f1: top * 0.7, q: 3, start, dur, gain: gain * 0.8, attack: dur * 0.5 });
  if (water > 0) clip(rig, { src: 'gurgle', start, dur, from: 'any', even: true, rate: rate * 0.95, rateTo: rate * up * 1.05, gain: gain * water, attack: dur * 0.5, release: dur * 0.18, lp: top * 0.34, lpTo: top * 0.6, pan });
}

/** 吸い付いた所が、ちゅぽっ、と離れる（唇の録音を低めに。高い所は切る） */
export function popOff(rig, { start, gain, pitch = 1 }) {
  grains(rig, { src: 'smack', start, dur: 0.004, count: 1, len: [0.05, 0.08], rate: [0.6 * pitch, 0.74 * pitch], gain: gain * 1.5, filter: 'lowpass', f: 2000, q: 0.7 });
  tone(rig, { type: 'sine', f0: 600 * pitch, f1: 210, start, dur: 0.055, gain, attack: 0.002 });
}

/** 声だけの、短い「ん♡」（息は混ぜない。控えめ）。f：その子の声の高さ */
export const voiceN = (rig, { start, dur = 0.3, f = 300, gain = 0.035, shape = 'n' }) => hum(rig, { start, dur, f, bend: 0.9, gain, shape, breathy: 0 });

/** 鼓動が、ひとつだけ。「くん」が来ないまま、途切れる */
export function lastBeat(rig, { start, gain }) {
  clip(rig, { src: 'heart', start, dur: 0.17, rate: 1.2, gain: gain * 0.9, attack: 0.003, release: 0.035, lp: 420 });
  tone(rig, { type: 'triangle', f0: 78, f1: 46, start, dur: 0.15, gain: gain * 0.6, attack: 0.006 });
}

/**
 * 沈む鐘を、ひとつだけ（本物の鐘の録音。利用者の聞き比べで好評だった「沈む鐘」と同じ作り方）：打つ所の硬い音は使わず、余韻が、ゆっくり低く沈んでいく
 *   rate → to：高さ（低いほど、大事な物を失った）／len：余韻の長さ
 */
export function sinkBell(rig, { start, len, gain, rate = 1, to = 0.6 }) {
  const L = clip(rig, { src: 'bell', start, dur: len, from: 0.33, rate, rateTo: to, gain, attack: 0.07, release: len * 0.72, hp: 45, lp: 1450, lpTo: 300 });
  if (!L) {   // 録音が無いとき：同じ高さの重なりを、沈ませる
    for (const [f, g] of [[108, 0.5], [253, 1], [320, 0.35]]) tone(rig, { type: 'sine', f0: f * rate, f1: f * to, start, dur: len, gain: gain * 0.5 * g, attack: 0.05 });
    return;
  }
  clip(rig, { src: 'bell', start: start + 0.24, dur: len * 0.92, from: 0.6, rate: rate * 0.72, rateTo: to * 0.74, gain: gain * 0.5, attack: len * 0.25, release: len * 0.6, hp: 38, lp: 230, lpTo: 140 });   // 低い余韻だけを、うしろで押し出す（もう一度は、打たない）
}

/** 部屋・水の奥が、ごぼり……と沈む */
export const sinkWater = (rig, o) => undertow(rig, { toLow: true, ...o });
