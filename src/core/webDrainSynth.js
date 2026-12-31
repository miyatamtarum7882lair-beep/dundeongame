// File: src/core/webDrainSynth.js
// 勇者のウェブを吸われる見せ場の音（2026-12-31。合図は battle/combatWebDrain.js、絵は ui/fx/webDrain.js）
//   落差で聞かせる：
//     webFeast   女の子の側（その子のいる方向から）：深く吸いこみ → 飲みこむ一打 → 満ちた和音がひとつ、ぱっと開く → 声だけの、満ち足りた「ん……♡」
//     webWither  主人公の側（まん中・まわりに何も足さない）：糸が切れる → 鼓動がひとつ、途切れる → 短い間 → 沈む鐘を 1 音（大事な力は、より低く長く）
//   息・布の擦れ・風は入れない（利用者が聞き比べで決めた。「沈む鐘」は、そのとき好評だった音。2026-12-31）
//   和音は、いつも「ひとかたまり」で 1 回だけ（音を順に並べない。敵の側の音の決まり。docs/se-master.md）。
//   params.k：続けて吸った深さ（0・0.5・1）／more：続きの拍（支度の音と「ん……♡」を省く）／done：負けの最後の拍／core：大事な力／taken：床の物を拾った（吸いこみを省く）
import { tone, noise, vib, heartbeat, bubble, clip, glass } from './synthParts.js';
import { undertow } from './synth/real.js';
import { roundPull, voiceN, lastBeat, sinkBell } from './synth/drainParts.js';
import { jit } from './synth/parts.js';

const LAND = 1.04;   // 宝石が冠に収まる時刻（ui/fx/webDrain.js の WEB_DRAIN.land と同じ）
// 満ちる和音（変ニ長調の、明るく甘い重なり）。低いほうから
const CHORD = [138.6, 207.7, 277.2, 349.2, 415.3, 523.3];

/** ふくらむ和音：吸いこみの下で、だんだん満ちる */
function swell(rig, { start, dur, gain, notes }) {
  for (const f of notes) vib(rig, { type: 'triangle', f0: f, start, dur, gain, attack: dur * 0.85, vibHz: 4.4, vibDepth: f * 0.005, release: 0.12 });
}
/** 開く和音：一打で開いて、ゆっくり引く */
function bloom(rig, { start, dur, gain, notes }) {
  notes.forEach((f, i) => {
    tone(rig, { type: 'triangle', f0: f * 1.003, f1: f, start, dur: dur * (1 - 0.06 * i), gain: gain * (1 - 0.09 * i), attack: 0.012 });
    tone(rig, { type: 'sine', f0: f * 0.997, f1: f * 0.999, start: start + 0.01, dur: dur * 0.9, gain: gain * 0.5, attack: 0.05 });
  });
}
/** 光の粉：和音のいちばん上で、ガラスがひと粒だけ光る（高い所の、さーっという雑音は使わない） */
function glitter(rig, { start, dur, gain }) {
  glass(rig, { f: CHORD.at(-1) * 4, start, dur, gain });
}

export const WEB_DRAIN_SYNTH = {
  webFeast(rig) {
    const p = rig.params ?? {};
    const k = p.done ? 1 : p.k ?? 0;
    const land = p.taken ? 0.4 : LAND;
    if (!p.taken) {
      if (!p.more) glass(rig, { f: 1318.5, start: 0.3, dur: 0.5, gain: 0.03 });   // 宝石が、台座から抜ける
      roundPull(rig, { start: 0.3, dur: land - 0.36, gain: 0.24 + 0.08 * k, rate: 0.82, up: 1.4 + 0.1 * k, top: 1700 + 200 * k, water: 0.8 });
      swell(rig, { start: 0.34, dur: land - 0.3, gain: 0.016 + 0.008 * k, notes: CHORD.slice(1, 4) });
    }
    // 飲みこむ一打
    if (!clip(rig, { src: 'gurgle', start: land - 0.05, dur: 0.24, from: 'any', rate: 0.72, rateTo: 1.25, gain: 0.3 + 0.08 * k, attack: 0.01, release: 0.12, lp: 900 })) bubble(rig, { start: land - 0.03, f: 240, rise: 1.7, dur: 0.12, gain: 0.16 });
    tone(rig, { type: 'sine', f0: 118, f1: p.core || p.done ? 40 : 50, start: land, dur: 0.42 + 0.2 * k, gain: 0.24 + 0.04 * k, attack: 0.006 });
    heartbeat(rig, { start: land + 0.02, gain: 0.42 + 0.06 * k });
    // 満開：和音がひとつ、ぱっと開く
    const long = p.done ? 2.6 : p.more ? 1.0 : 1.7;
    bloom(rig, { start: land + 0.03, dur: long, gain: 0.05 + 0.006 * k, notes: p.core || k >= 1 ? CHORD : CHORD.slice(1) });
    glitter(rig, { start: land + 0.03, dur: p.done ? 1.7 : p.more ? 0.6 : 1.1, gain: 0.022 + 0.01 * k });
    if (p.done) { heartbeat(rig, { start: land + 0.72, gain: 0.46 }); undertow(rig, { start: land + 0.1, dur: 1.1, gain: 0.07, rate: 0.6, lp: 420 }); }
    // 満ち足りた「ん……♡」（声だけ）
    if (!p.more || p.done) voiceN(rig, { start: land + (p.done ? 1.08 : 0.51), dur: 0.46, f: 330, gain: 0.05, shape: 'u' });
  },

  webWither(rig) {
    const p = rig.params ?? {};
    // 糸が、ぷつ、ぷつ……（乾いて、小さい）
    for (const [i, t] of [0.34, 0.47, 0.66].entries()) {
      noise(rig, { filter: 'bandpass', f0: 2600 - 320 * i, f1: 1100, q: 1.6, start: t, dur: 0.03, gain: 0.2 - 0.03 * i, attack: 0.001 });
      tone(rig, { type: 'triangle', f0: jit(380, 0.04), f1: 190, start: t, dur: 0.05, gain: 0.09, attack: 0.001 });   // 高さは、どれも同じ（ふしにしない）
    }
    // 鼓動がひとつ、途切れる → 短い間 → 鐘が、低く沈む
    lastBeat(rig, { start: 0.86, gain: p.core ? 0.34 : 0.28 });
    if (p.core) sinkBell(rig, { start: 1.42, len: 2.4, gain: 0.56, rate: 0.81, to: 0.38 });
    else sinkBell(rig, { start: 1.3, len: 1.5, gain: 0.44, rate: 1.01, to: 0.6 });
  }
};
