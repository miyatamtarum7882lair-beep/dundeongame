// File: src/core/synth/common.js
// 合成音（core/enemySynth.js）：どの子も使う音と、敵どうしの絆
import { tone, noise, chime, whoosh, vib, heartbeat, sparkle, syllables, smack, breath, hum } from '../synthParts.js';

export const COMMON_SYNTH = {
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
  // 敵の技が強化された：主人公にとって悪い知らせ。低い鐘ひとつ・低いうねり・重い鼓動
  skillEvolve(rig) {
    chime(rig, { f: 196, start: 0.05, dur: 1.5, gain: 0.12, bright: 0.6 });
    vib(rig, { type: 'sawtooth', f0: 98, f1: 73, dur: 1.2, gain: 0.07, attack: 0.25, vibHz: 4, vibDepth: 5 });
    noise(rig, { filter: 'lowpass', f0: 600, f1: 180, q: 1.5, dur: 1.0, gain: 0.12, attack: 0.3 });
    tone(rig, { type: 'triangle', f0: 70, f1: 45, start: 0.55, dur: 0.3, gain: 0.35, attack: 0.004 });
    tone(rig, { type: 'triangle', f0: 62, f1: 40, start: 0.78, dur: 0.35, gain: 0.3, attack: 0.004 });
  },
  // 最上位技の構え：低いうねりがせり上がり、深く息を吸う
  ultimateCharge(rig) {
    vib(rig, { type: 'sawtooth', f0: 55, f1: 110, dur: 1.4, gain: 0.09, attack: 0.5, vibHz: 6, vibDepth: 6 });
    noise(rig, { filter: 'bandpass', f0: 300, f1: 2400, q: 1.2, dur: 1.3, gain: 0.14, attack: 0.9 });
    breath(rig, { start: 0.35, dur: 1.0, gain: 0.12, inhale: true, mouth: 0.5 });
    heartbeat(rig, { start: 0.2, gain: 0.4 });
    heartbeat(rig, { start: 0.9, gain: 0.5 });
  },
  // 最上位技の発動：白い閃光の破裂、低い衝撃、低い鐘ひとつと、長い息
  ultimateBoom(rig) {
    noise(rig, { filter: 'highpass', f0: 5000, f1: 1200, q: 0.8, dur: 0.25, gain: 0.25, attack: 0.002 });
    tone(rig, { type: 'triangle', f0: 120, f1: 32, dur: 0.9, gain: 0.55, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 1200, f1: 120, dur: 0.8, gain: 0.3, attack: 0.003 });
    chime(rig, { f: 165, start: 0.06, dur: 2.0, gain: 0.12, bright: 0.6 });
    breath(rig, { start: 0.3, dur: 1.1, gain: 0.11, mouth: 0.5 });
    sparkle(rig, { start: 0.2, spread: 0.5, gain: 0.08 });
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
    // 2026-12-29：ゆれながら上がる合成音をやめて、息を吸って近づき、耳もとでほどける
    breath(rig, { dur: 0.44, gain: 0.08, inhale: true, mouth: 0.4 });
    breath(rig, { start: 0.44, dur: 0.66, gain: 0.12, mouth: 0.45 });
    hum(rig, { start: 0.3, dur: 0.62, f: 247, bend: 0.92, gain: 0.05, shape: 'n', breathy: 0.8 });
    syllables(rig, { start: 0.2, count: 4, gap: 0.12, f0: 2600, gain: 0.07 });
    heartbeat(rig, { start: 0.45, gain: 0.4 });
    chime(rig, { f: 1568, start: 0.9, dur: 0.8, gain: 0.05 });
  },
  // 永続デバフが深まった（重く沈む鐘・粘つく下降音・鼓動）
  debuffDeepen(rig) {
    chime(rig, { f: 233, dur: 1.8, gain: 0.2, bright: 1.4 });
    chime(rig, { f: 220, start: 0.05, dur: 1.8, gain: 0.12 });
    noise(rig, { filter: 'bandpass', f0: 1500, f1: 260, q: 2, start: 0.1, dur: 1.1, gain: 0.12, attack: 0.06 });   // 2026-12-29：ふるえながら落ちる合成音をやめて、力が抜けていく空気に
    breath(rig, { start: 0.3, dur: 0.8, gain: 0.07, mouth: 0.5 });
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
    noise(rig, { f0: 400, f1: 2200, q: 1.6, dur: 0.8, gain: 0.14, attack: 0.5 });
    noise(rig, { filter: 'lowpass', f0: 180, f1: 420, q: 1.5, dur: 0.7, gain: 0.18, attack: 0.5 });   // 輪が、せばまる
    heartbeat(rig, { start: 0.4, gain: 0.5 });
    heartbeat(rig, { start: 0.86, gain: 0.4 });
  },
  // ---- 敵どうしの絆（チャームポイントのこすり合わせ）----
  // 始まり：二人の甘い声が重なる
  pairStart(rig) {
    hum(rig, { dur: 0.6, f: 294, bend: 1.08, gain: 0.05, shape: 'u', breathy: 1 });
    hum(rig, { start: 0.16, dur: 0.62, f: 330, bend: 1.06, gain: 0.045, shape: 'n', breathy: 1 });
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
    hum(rig, { dur: 0.42, f: 311, bend: 1.05, gain: 0.05, shape: 'u', breathy: 1 });
    breath(rig, { start: 0.1, dur: 0.5, gain: 0.07, mouth: 0.5 });
    heartbeat(rig, { start: 0.25, gain: 0.45 });
  },
  // 30秒を完遂した：二人の声が重なって、大きな鼓動
  pairComplete(rig) {
    hum(rig, { dur: 0.8, f: 294, bend: 1.12, gain: 0.06, shape: 'a', breathy: 1 });
    hum(rig, { start: 0.12, dur: 0.9, f: 349, bend: 0.92, gain: 0.055, shape: 'u', breathy: 1 });
    breath(rig, { start: 0.6, dur: 0.7, gain: 0.09, mouth: 0.6 });
    noise(rig, { filter: 'highpass', f0: 3000, f1: 8000, dur: 1.0, gain: 0.06, attack: 0.4 });
    heartbeat(rig, { start: 0.3, gain: 0.6 });
    heartbeat(rig, { start: 0.75, gain: 0.5 });
  }
};
