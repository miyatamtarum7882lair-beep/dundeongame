// File: src/core/synth/real.js
// 本物の録音で作る部品（2026-12-29。材料は core/grainBank.js の clip・assets/se/mat*.ogg。docs/se-master.md「本物の録音」）
//   衣ずれ・風・水のうなり・泡・吸い寄せ・抜けていく。録音が読めていないときは、ノイズで代わりをする
import { noise, tone, clip, suckReal } from '../synthParts.js';

/** 衣ずれ：しゅる……（shape：'in' だんだん／'out' すっと消える） */
export function silk(rig, { start = 0, dur = 0.3, gain = 0.05, rate = 1.15, shape = 'out', pan = 0 } = {}) {
  const attack = dur * (shape === 'in' ? 0.7 : 0.25), release = dur * (shape === 'in' ? 0.2 : 0.65);
  if (clip(rig, { src: 'cloth', start, dur, from: 'any', rate, rateTo: rate * (shape === 'in' ? 1.2 : 0.88), gain: gain * 1.5, attack, release, hp: 500, pan })) return;
  noise(rig, { filter: 'bandpass', f0: 1900, f1: 2700, q: 0.8, start, dur, gain, attack });
}

/** 風：ふわっと寄る（whoosh）・すっと切る（swish）。rate が低いほど、大きく・ゆっくり */
export function wind(rig, { start = 0, gain = 0.15, rate = 0.8, rateTo = null, src = 'whoosh', lp = 3200, lpTo = null, attack = 0.04, dur = null, pan = 0 } = {}) {
  const L = clip(rig, { src, start, dur, rate, rateTo, gain, attack, release: 0.2, lp, lpTo, pan });
  if (L) return L;
  const d = dur ?? 0.6 / rate;
  noise(rig, { filter: 'bandpass', f0: 500 * rate, f1: 1500 * rate, q: 1.1, start, dur: d, gain, attack: d * 0.45 });
  return d;
}

/** 水のうなり：奥で、ごぼごぼと引かれる。toLow：沈んでいく */
export function undertow(rig, { start = 0, dur = 0.6, gain = 0.12, rate = 0.8, toLow = false, lp = 700 } = {}) {
  if (clip(rig, { src: 'gurgle', start, dur, from: 'any', rate: toLow ? rate * 1.25 : rate, rateTo: toLow ? rate * 0.7 : rate * 1.3, gain, attack: dur * (toLow ? 0.12 : 0.55), release: dur * (toLow ? 0.6 : 0.2), lp: toLow ? lp * 1.6 : lp, lpTo: toLow ? lp * 0.5 : lp * 1.8 })) return;
  noise(rig, { filter: 'lowpass', f0: toLow ? lp * 1.5 : lp * 0.5, f1: toLow ? lp * 0.4 : lp * 1.4, q: 1.3, start, dur, gain, attack: dur * (toLow ? 0.1 : 0.5) });
}

/** 泡：こぽ、こぽ……と、のぼる */
export function fizz(rig, { start = 0, dur = 0.4, gain = 0.08, rate = 1 } = {}) {
  return clip(rig, { src: 'bubbles', start, dur, from: 'any', rate, rateTo: rate * 1.1, gain, attack: 0.03, release: dur * 0.5, hp: 180, lp: 3200 });
}

/** 吸い寄せ：息・水・風が、ひとつになって、相手のほうへ引かれていく（だんだん速く・高く） */
export function pullIn(rig, { start = 0, dur = 0.6, gain = 0.14, s = 0.5, pitch = 1 } = {}) {
  suckReal(rig, { start, dur, gain, s, pitch });
  undertow(rig, { start, dur, gain: gain * 0.9, rate: 0.75 * pitch });
  wind(rig, { start: start + dur * 0.1, dur: dur * 0.95, gain: gain * 0.4, rate: 0.62 * pitch, rateTo: 1.05 * pitch, lp: 1400, lpTo: 4200, attack: dur * 0.6 });
}

/** 抜けていく：からだの芯から、すうっと力が流れ出て、低く沈む */
export function ebb(rig, { start = 0, dur = 0.7, gain = 0.14, pitch = 1, low = 0.5 } = {}) {
  wind(rig, { start, dur, gain: gain * 0.7, rate: 1.0 * pitch, rateTo: 0.5 * pitch, lp: 4200, lpTo: 500, attack: 0.03 });
  undertow(rig, { start, dur: dur * 1.15, gain: gain * 0.9, rate: 0.85 * pitch, toLow: true });
  if (low > 0) tone(rig, { type: 'sine', f0: 88, f1: 36, start: start + 0.03, dur: dur * 0.9, gain: gain * 2 * low, attack: 0.02 });
}
