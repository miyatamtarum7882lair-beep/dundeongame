// File: src/core/uiSynth.js
// 2026-12-11：画面（UI）の音。開く（heartPop）と対になる「閉じる」・タブ・行が出る・数が増える・選んだ など。
//   どれも短く、甘く、小さめ（ピンクとハートの世界の音色）。重さ・高さは params.k（0〜1）・params.step（0,1,2…）で変える
//   assets/se/<ID> を置くと、そちらが優先される（data/seTable.js）
import { tone, noise, chime, vib, heartbeat, mallet, glass } from './synthParts.js';
import { clamp01 } from './util.js';

// 長音階の段（step ごとに上がっていく）
const SCALE = [0, 2, 4, 5, 7, 9, 11, 12, 14, 16, 17, 19];
const stepF = (base, step = 0) => base * Math.pow(2, SCALE[Math.max(0, Math.min(SCALE.length - 1, Math.round(step)))] / 12);

export const UI_SYNTH = {
  /** 拘束が始まった（2026-12-13）：「ガチャ」――錠が下りる金具の音。低い「ガ」と、明るい「チャ」の掛け金。最後に小さなハートの鈴 */
  bindLock(rig) {
    const k = clamp01(rig.params?.k ?? 0.7);
    // ガ：金具がぶつかる、鈍い音
    noise(rig, { filter: 'bandpass', f0: 1100, f1: 600, q: 1.4, dur: 0.06, gain: 0.2 + 0.08 * k, attack: 0.001 });
    tone(rig, { type: 'square', f0: 190, f1: 120, dur: 0.07, gain: 0.06, attack: 0.001 });
    tone(rig, { type: 'sine', f0: 110, f1: 70, dur: 0.1, gain: 0.12, attack: 0.002 });
    // チャ：掛け金が噛み合う、明るい音と金属の響き
    noise(rig, { filter: 'highpass', f0: 3800, f1: 5200, start: 0.075, dur: 0.035, gain: 0.16 + 0.06 * k, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 2600, q: 5, start: 0.075, dur: 0.1, gain: 0.1, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 2217, f1: 2190, start: 0.08, dur: 0.26, gain: 0.045, attack: 0.002 });
    tone(rig, { type: 'triangle', f0: 3135, f1: 3100, start: 0.08, dur: 0.18, gain: 0.025, attack: 0.002 });
    chime(rig, { f: 1319, start: 0.16, dur: 0.4, gain: 0.025 });
  },
  /** 閉じる：heartPop の逆（下がる、やわらかい 2 音） */
  uiClose(rig) {
    tone(rig, { f0: 1400, f1: 900, dur: 0.07, gain: 0.1, attack: 0.003 });
    tone(rig, { type: 'triangle', f0: 1047, f1: 1000, start: 0.06, dur: 0.16, gain: 0.07, attack: 0.004 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 1600, q: 1.6, dur: 0.04, gain: 0.05 });
  },
  /** タブ・小さな切り替え：やわらかい「こつ」 */
  uiTab(rig) {
    tone(rig, { type: 'triangle', f0: 1600, f1: 1350, dur: 0.035, gain: 0.08, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 3400, q: 2.2, dur: 0.025, gain: 0.04 });
  },
  /** 合わせた（選ぶカード・スキルの枠。2026-12-27）：uiTab より高く、ごく短い「ぽ」 */
  uiHover(rig) {
    tone(rig, { type: 'sine', f0: 1180, f1: 1320, dur: 0.04, gain: 0.06, attack: 0.003 });
  },
  /** できない・足りない：低めの 2 回の「とと」（tick より分かりやすく、責めない） */
  uiDeny(rig) {
    tone(rig, { type: 'triangle', f0: 520, f1: 470, dur: 0.06, gain: 0.1, attack: 0.003 });
    tone(rig, { type: 'triangle', f0: 440, f1: 400, start: 0.08, dur: 0.08, gain: 0.09, attack: 0.003 });
  },
  /** 行が出る（結果の表など）：step ごとに上がる、ぽっ */
  uiRow(rig) {
    const f = stepF(784, rig.params?.step ?? 0);
    tone(rig, { f0: f * 0.9, f1: f, dur: 0.05, gain: 0.08, attack: 0.002 });
    chime(rig, { f: f * 2, start: 0.02, dur: 0.25, gain: 0.035 });
  },
  /** 数が増えた（女の子の成長カードの、行ごと）：とくっ。相手が育つ＝こちらの損なので、低く、下の行ほど少し重い。2026-12-29：行ごとに上がる音階をやめた */
  growTick(rig) {
    const w = clamp01((rig.params?.step ?? 0) / 6);
    tone(rig, { type: 'sine', f0: 128, f1: 66, dur: 0.13, gain: 0.2 + 0.08 * w, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 260, q: 1.2, dur: 0.06, gain: 0.1, attack: 0.003 });
    noise(rig, { filter: 'bandpass', f0: 2300, f1: 1500, q: 1.4, start: 0.012, dur: 0.05, gain: 0.05, attack: 0.004 });   // 小さな手ざわり
  },
  /** 取った・選んだ（レリック・レアスキル・装備）：明るく上がる 2 音とハートのきらめき */
  uiGain(rig) {
    const k = clamp01(rig.params?.k ?? 0.6);
    tone(rig, { type: 'triangle', f0: 880, dur: 0.12, gain: 0.11, attack: 0.004 });
    tone(rig, { type: 'triangle', f0: 1319, start: 0.08, dur: 0.22, gain: 0.11, attack: 0.004 });
    chime(rig, { f: 1760, start: 0.14, dur: 0.6, gain: 0.05 + 0.03 * k });
    noise(rig, { filter: 'highpass', f0: 6000, f1: 8000, start: 0.12, dur: 0.25, gain: 0.025 + 0.02 * k, attack: 0.03 });
  },
  /** 階に着いた：ふわっと降りて、足もとに届く（descendSweep より短く、毎階でもうるさくない） */
  floorArrive(rig) {
    tone(rig, { type: 'triangle', f0: 990, f1: 330, dur: 0.45, gain: 0.07, attack: 0.02 });
    noise(rig, { filter: 'lowpass', f0: 1800, f1: 300, q: 0.7, dur: 0.5, gain: 0.05, attack: 0.05 });
    chime(rig, { f: 659, start: 0.42, dur: 0.7, gain: 0.05 });
    tone(rig, { type: 'sine', f0: 90, f1: 60, start: 0.42, dur: 0.16, gain: 0.12, attack: 0.006 });
  },
  /** 階段を見つけた：小さな鈴 2 つ */
  stairsFound(rig) {
    chime(rig, { f: 1319, dur: 0.35, gain: 0.05 });
    chime(rig, { f: 1760, start: 0.09, dur: 0.5, gain: 0.05 });
  },
  /** 確かめる（撤退・あきらめるの 1 回目）：胸がきゅっとなる、ためらいの 2 音（もう一度押すと決まる） */
  uiArm(rig) {
    tone(rig, { type: 'triangle', f0: 740, f1: 700, dur: 0.12, gain: 0.1, attack: 0.01 });
    tone(rig, { type: 'triangle', f0: 698, f1: 659, start: 0.14, dur: 0.22, gain: 0.09, attack: 0.01 });
    tone(rig, { type: 'sine', f0: 70, f1: 50, start: 0.14, dur: 0.15, gain: 0.1, attack: 0.008 });
  },
  /** 新しく開いた（ステージの解放・目覚め）：上る三和音 */
  uiUnlock(rig) {
    // 2026-12-22：錠がかちゃりと外れて、木の音が 2 つ上がる（新しく開いた）
    for (const t of [0, 0.07]) noise(rig, { filter: 'bandpass', f0: 2600, f1: 1700, q: 5, start: t, dur: 0.03, gain: 0.16, attack: 0.001 });
    mallet(rig, { f: 587, start: 0.17, dur: 0.3, gain: 0.13 });
    mallet(rig, { f: 880, start: 0.29, dur: 0.45, gain: 0.13 });
    glass(rig, { f: 1760, start: 0.3, dur: 0.7, gain: 0.025 });
  },
  /** 特別な階：甘い霧がひろがるような、ゆっくりふくらむ和音と、ひとつの鼓動（ここは、ふつうの階じゃない） */
  floorTheme(rig) {
    vib(rig, { type: 'triangle', f0: 392, f1: 415, dur: 1.4, gain: 0.06, attack: 0.5, vibHz: 4.5, vibDepth: 5 });
    vib(rig, { type: 'sine', f0: 587, f1: 622, start: 0.1, dur: 1.3, gain: 0.04, attack: 0.5, vibHz: 5, vibDepth: 6 });
    noise(rig, { filter: 'bandpass', f0: 900, f1: 2400, q: 0.8, dur: 1.2, gain: 0.04, attack: 0.6 });
    chime(rig, { f: 1245, start: 0.7, dur: 1.0, gain: 0.05 });
    heartbeat(rig, { start: 0.9, gain: 0.22 });
  },
  // ---- 戦闘の小さな合図（2026-12-11） ----
  /** 扉が開く（大娼館の部屋）：木のきしみが上ずって、最後に、こつん */
  doorCreak(rig) {
    vib(rig, { type: 'sawtooth', f0: 180, f1: 260, dur: 0.5, gain: 0.035, attack: 0.08, vibHz: 17, vibDepth: 14 });
    noise(rig, { filter: 'bandpass', f0: 700, f1: 1100, q: 6, dur: 0.5, gain: 0.05, attack: 0.08 });
    tone(rig, { type: 'triangle', f0: 140, f1: 90, start: 0.5, dur: 0.12, gain: 0.14, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 300, start: 0.5, dur: 0.06, gain: 0.08, attack: 0.002 });
  },
  /** 仲間に、見られていた：はっと息をのむ高い音・どくん、と大きな鼓動・顔が熱くなるような、下がる和音 */
  watchedShame(rig) {
    noise(rig, { filter: 'bandpass', f0: 2400, f1: 3600, q: 2, dur: 0.12, gain: 0.05, attack: 0.01 });
    heartbeat(rig, { start: 0.08, gain: 0.35 });
    heartbeat(rig, { start: 0.36, gain: 0.25 });
    chime(rig, { f: 622, start: 0.2, dur: 0.9, gain: 0.05, bright: 0.5 });
  }
};
