// File: src/core/allySynth.js
// 2026-12-11：4 人の敵（ご奉仕メイドちゃん・おっぱいギャルちゃん・黒チャイナのおねえさん・恋人ねこちゃん）の技の音（battle/girls/four/）。ピンクとハートの世界の、軽くて甘い音色
//   assets/se/<ID> を置くと、そちらが優先される（data/seTable.js）
import { tone, noise, chime, vib, breath, heartbeat } from './synthParts.js';
import { wind } from './synth/real.js';

export const ALLY_SYNTH = {
  /** 自撮り：かしゃっ（シャッター 2 枚）＋きらっ */
  selfieShutter(rig) {
    noise(rig, { filter: 'highpass', f0: 3200, q: 0.8, dur: 0.03, gain: 0.22, attack: 0.001 });
    tone(rig, { type: 'square', f0: 1900, f1: 1200, dur: 0.02, gain: 0.05, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 2400, q: 1.4, start: 0.06, dur: 0.04, gain: 0.18, attack: 0.001 });
    tone(rig, { type: 'square', f0: 1500, f1: 1000, start: 0.06, dur: 0.025, gain: 0.04, attack: 0.001 });
    chime(rig, { f: 2093, start: 0.12, dur: 0.5, gain: 0.05 });
    chime(rig, { f: 2637, start: 0.18, dur: 0.45, gain: 0.04 });
  },
  /** お茶を注ぐ：とぽぽ……（水の泡）＋ほわっ */
  teaPour(rig) {
    for (let i = 0; i < 6; i++) tone(rig, { type: 'sine', f0: 520 + i * 70, f1: 760 + i * 90, start: i * 0.07, dur: 0.06, gain: 0.07, attack: 0.004 });
    noise(rig, { filter: 'bandpass', f0: 1800, f1: 2600, q: 1.2, dur: 0.5, gain: 0.05, attack: 0.05 });
    chime(rig, { f: 1319, start: 0.5, dur: 0.6, gain: 0.05 });
  },
  /** じゃんけん：ぽん、ぽん、ぽん（上がっていく） */
  dareJanken(rig) {
    [784, 880, 1175].forEach((f, i) => {
      tone(rig, { type: 'triangle', f0: f * 0.9, f1: f, start: i * 0.28, dur: 0.07, gain: 0.1, attack: 0.002 });
      noise(rig, { filter: 'bandpass', f0: 3000, q: 2, start: i * 0.28, dur: 0.02, gain: 0.04 });
    });
    chime(rig, { f: 1568, start: 0.82, dur: 0.4, gain: 0.05 });
  },
  /** 足払い：ひゅっ（払う）→ どさっ（尻もち） */
  sweepTrip(rig) {
    noise(rig, { filter: 'bandpass', f0: 900, f1: 2600, q: 1.1, dur: 0.12, gain: 0.16, attack: 0.01 });
    tone(rig, { type: 'triangle', f0: 140, f1: 70, start: 0.16, dur: 0.18, gain: 0.22, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 500, f1: 160, q: 0.8, start: 0.16, dur: 0.12, gain: 0.14, attack: 0.002 });
    tone(rig, { type: 'sine', f0: 990, f1: 1320, start: 0.38, dur: 0.12, gain: 0.04, attack: 0.01 });   // くすっ（見下ろされる）
  },
  /** 気の流れ：ふぅぅん……と抜けて、向こうで、きらっ */
  qiFlow(rig) {
    vib(rig, { type: 'sine', f0: 330, f1: 220, dur: 0.7, gain: 0.08, attack: 0.08, vibHz: 7, vibDepth: 10 });
    noise(rig, { filter: 'bandpass', f0: 600, f1: 1400, q: 1.6, dur: 0.6, gain: 0.05, attack: 0.1 });
    vib(rig, { type: 'triangle', f0: 440, f1: 660, start: 0.6, dur: 0.6, gain: 0.07, attack: 0.06, vibHz: 6, vibDepth: 8 });
    chime(rig, { f: 1760, start: 1.1, dur: 0.6, gain: 0.05 });
  },
  /** ハート目の魔法：きゅん（上がる 2 音）＋ふわふわの尾 */
  heartEyeSpell(rig) {
    // 2026-12-29：高い合成音をやめて、ふっと息を吹きかけ → 相手の胸が、とくん
    breath(rig, { dur: 0.42, gain: 0.16, mouth: 0.4 });
    wind(rig, { start: 0.08, dur: 0.5, gain: 0.06, rate: 0.8, rateTo: 1.1, lp: 2200, lpTo: 4800, attack: 0.2 });
    heartbeat(rig, { start: 0.42, gain: 0.42 });
  }
};
