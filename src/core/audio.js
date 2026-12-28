// File: src/core/audio.js
// Web Audio による SE 再生。assets/se/<ID>.(ogg|mp3|wav) があればそれを、無ければ合成音を鳴らす。
import { SE_TABLE } from '../data/seTable.js';
import { SE_TRIM, SE_LOW } from '../data/seTrim.js';   // 2026-12-22：大きさをそろえる倍率（tools/se-level.mjs）
import { clamp } from './util.js';

// 合成音の部品は synthParts.js、敵の固有技の音は enemySynth.js
import { tone, noise, vib, chime, heartbeat, pluck, suckReal } from './synthParts.js';
import { ENEMY_SYNTH } from './enemySynth.js';
import { GIRL_ATTACK_SYNTH } from './girlAttackSynth.js';
import { VISCERAL_SYNTH } from './visceralSynth.js';
import { HERO_ATTACK_SYNTH } from './heroAttackSynth.js';
import { HERO_SKILL_SYNTH } from './heroSkillSynth.js';
import { GIRL_MOTIF_SYNTH } from './girlMotifSynth.js';
import { LOSS_SYNTH } from './lossSynth.js';
import { UI_SYNTH } from './uiSynth.js';
import { ALLY_SYNTH } from './allySynth.js';
import { CHARM_SYNTH } from './synth/charm.js';
import { MOMENT_SYNTH } from './synth/moments.js';
import { KISS_SE } from '../data/kissSounds.js';
import { buildSeMaster, makeStereoNoise } from './seMaster.js';
import { buildGrainBank } from './grainBank.js';
import { buildEarChain } from './spatial3d.js';
import { createDrainBed } from './drainBed.js';
import { createSeBake, bakeParams } from './seBake.js';
import { hasAudioFile } from './audioFiles.js';

const SYNTH_BUDGET_MS = 5;   // 1 コマで合成音に使ってよい時間（ms）。こえた分は次のコマへ

// ---- 仮の合成音（本番の音は assets/se/ に置いて差し替える）----
const OPEN_HZ = 20000;   // こもらせない（ローパスを開ききる）

export const SYNTH = {
  // キスの音
  // キス（2026-11-21：音程のある「コテッ」をやめ、湿った吸い付きと、ちゅっ の離れる音だけに）
  kiss(rig) {
    noise(rig, { filter: 'bandpass', f0: 600, f1: 1300, q: 5, dur: 0.12, gain: 0.16, attack: 0.05 });   // ちゅう：吸い付く
    noise(rig, { filter: 'bandpass', f0: 1600, f1: 750, q: 3.5, start: 0.1, dur: 0.06, gain: 0.2, attack: 0.01 });
    noise(rig, { filter: 'lowpass', f0: 950, f1: 330, q: 1.2, start: 0.1, dur: 0.05, gain: 0.15, attack: 0.008 });
    noise(rig, { filter: 'highpass', f0: 3200, f1: 2100, q: 0.8, start: 0.15, dur: 0.018, gain: 0.12, attack: 0.001 });   // っ：離れる
  },
  // ぐりぐりする音
  rub(rig) {
    noise(rig, { f0: 350, f1: 650, q: 3, dur: 0.5, gain: 0.28, attack: 0.1 });
    noise(rig, { start: 0.05, f0: 180, f1: 260, q: 2, dur: 0.4, gain: 0.18, attack: 0.1 });
  },
  // 衣擦れの音
  stroke(rig) {
    noise(rig, { filter: 'highpass', f0: 1800, f1: 3200, q: 0.7, dur: 0.38, gain: 0.2, attack: 0.12 });
  },
  // 踏みつける音
  press(rig) {
    tone(rig, { f0: 150, f1: 55, dur: 0.22, gain: 0.35 });
    noise(rig, { filter: 'lowpass', f0: 400, dur: 0.1, gain: 0.25 });
  },
  // 吐息
  breath(rig) {
    noise(rig, { f0: 1400, f1: 900, q: 0.8, dur: 0.75, gain: 0.22, attack: 0.3 });
  },
  // 能力ダウン
  down(rig) {
    tone(rig, { type: 'triangle', f0: 520, f1: 170, dur: 0.55, gain: 0.22 });
    tone(rig, { f0: 260, f1: 90, dur: 0.55, gain: 0.12 });
  },
  // 敵が強くなった：主人公にとって悪い知らせ。低く沈む短調と、のしかかる鼓動
  grow(rig) {
    chime(rig, { f: 196, dur: 1.0, gain: 0.12, bright: 0.7 });   // 2026-12-29：下りてくる 3 音をやめて、低い鐘ひとつに
    vib(rig, { type: 'sawtooth', f0: 110, f1: 82, dur: 0.8, gain: 0.06, attack: 0.15, vibHz: 4, vibDepth: 4 });
    tone(rig, { type: 'triangle', f0: 75, f1: 46, start: 0.3, dur: 0.28, gain: 0.32, attack: 0.004 });
    tone(rig, { type: 'triangle', f0: 66, f1: 42, start: 0.5, dur: 0.3, gain: 0.26, attack: 0.004 });
  },
  // 特殊攻撃の習得
  learn(rig) {
    tone(rig, { type: 'triangle', f0: 880, dur: 0.15, gain: 0.18 });
    tone(rig, { type: 'triangle', start: 0.12, f0: 1175, dur: 0.35, gain: 0.2 });
    tone(rig, { start: 0.12, f0: 1760, dur: 0.2, gain: 0.08 });
  },
  // フラッシュバック（上がっていく音と、冒頭のチャイム）
  swell(rig) {
    tone(rig, { f0: 320, f1: 980, dur: 0.9, gain: 0.22, attack: 0.12 });
    tone(rig, { type: 'triangle', f0: 1318, dur: 0.3, gain: 0.18, attack: 0.01 });
  },
  // 確認用の短い音
  tick(rig) {
    tone(rig, { f0: 1200, dur: 0.04, gain: 0.08 });
  },
  // 斬る音
  slash(rig) {
    noise(rig, { filter: 'bandpass', f0: 2400, f1: 700, q: 0.8, dur: 0.22, gain: 0.23, attack: 0.012 });
    noise(rig, { filter: 'highpass', f0: 5200, f1: 1800, q: 0.6, start: 0.015, dur: 0.11, gain: 0.12 });
    tone(rig, { type: 'triangle', f0: 1180, f1: 360, dur: 0.16, gain: 0.07, attack: 0.004 });
  },
  // 弓：弦が「びぃん」と鳴って、矢が風を切る
  bowShot(rig) {
    tone(rig, { type: 'triangle', f0: 220, f1: 180, dur: 0.18, gain: 0.16, attack: 0.002 });
    tone(rig, { type: 'sine', f0: 440, f1: 360, dur: 0.12, gain: 0.07, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 1800, f1: 4200, q: 1.4, start: 0.03, dur: 0.2, gain: 0.12, attack: 0.02 });
  },
  // 杖：きらめく魔力の弾が、ぱちっと弾ける
  staffShot(rig) {
    vib(rig, { type: 'sine', f0: 660, f1: 1320, dur: 0.22, gain: 0.1, attack: 0.01, vibHz: 18, vibDepth: 30 });
    chime(rig, { f: 1760, start: 0.1, dur: 0.35, gain: 0.06 });
    noise(rig, { filter: 'highpass', f0: 3000, f1: 6000, q: 0.7, start: 0.12, dur: 0.12, gain: 0.08 });
  },
  // 呪われていた：甘く、沈んでいく和音
  cursed(rig) {
    tone(rig, { type: 'triangle', f0: 523, f1: 392, dur: 0.9, gain: 0.12, attack: 0.02 });
    tone(rig, { type: 'triangle', f0: 622, f1: 466, dur: 0.9, gain: 0.09, attack: 0.02 });
    tone(rig, { type: 'sine', f0: 131, f1: 98, start: 0.1, dur: 1.0, gain: 0.18, attack: 0.05 });
    chime(rig, { f: 1046, start: 0.35, dur: 0.8, gain: 0.05 });
  },
  // 長居の警告：遠くで鳴る、甘い鐘が 2 つ
  floorWarn(rig) {
    chime(rig, { f: 784, dur: 1.2, gain: 0.09 });
    chime(rig, { f: 622, start: 0.45, dur: 1.4, gain: 0.08 });
    tone(rig, { type: 'sine', f0: 98, f1: 92, start: 0.2, dur: 1.2, gain: 0.12, attack: 0.1 });
  },
  // 殴られる音
  thud(rig) {
    tone(rig, { type: 'triangle', f0: 150, f1: 48, dur: 0.24, gain: 0.42, attack: 0.003 });
    tone(rig, { type: 'sine', f0: 82, f1: 44, start: 0.025, dur: 0.22, gain: 0.2 });
    noise(rig, { filter: 'lowpass', f0: 620, f1: 160, q: 0.8, dur: 0.12, gain: 0.26, attack: 0.002 });
  },
  // 身体検査（2026-11-30。combatHarvest.inspectTick）：するりとなぞる指（こすれ）と、確かめるような小さな鈴、ふふっという息
  inspectScan(rig) {
    for (let i = 0; i < 3; i++) noise(rig, { filter: 'bandpass', f0: 2200 - 300 * i, f1: 1400, q: 2, start: 0.12 * i, dur: 0.14, gain: 0.05, attack: 0.04 });
    chime(rig, { f: 1319, start: 0.4, dur: 0.6, gain: 0.04 });
    chime(rig, { f: 1568, start: 0.55, dur: 0.6, gain: 0.035 });
  },
  // 余韻に入った（2026-11-30）：ふうっと長い息と、遠くの柔らかい鈴（落ち着きを取り戻す）
  afterglowCalm(rig) {
    noise(rig, { filter: 'bandpass', f0: 900, f1: 500, q: 0.8, dur: 1.4, gain: 0.05, attack: 0.5 });
    chime(rig, { f: 659, start: 0.3, dur: 1.6, gain: 0.04, bright: 0.6 });
    chime(rig, { f: 494, start: 0.9, dur: 1.8, gain: 0.03, bright: 0.5 });
  },
  // 見つかった（2026-11-29。combatThreat.noticeCheck）：鋭い「ジャン」と、きゅんと上がる甘い音、どくんと 1 回
  noticeSting(rig) {
    for (const f of [311, 466, 698]) tone(rig, { type: 'sawtooth', f0: f, f1: f * 0.985, dur: 0.32, gain: 0.05, attack: 0.004 });
    noise(rig, { filter: 'highpass', f0: 4200, f1: 2600, q: 0.7, dur: 0.12, gain: 0.08, attack: 0.002 });
    vib(rig, { type: 'triangle', f0: 1046, f1: 1568, start: 0.06, dur: 0.24, gain: 0.08, attack: 0.01, vibHz: 14, vibDepth: 24 });
    heartbeat(rig, { start: 0.12, gain: 0.45 });
  },
  // 構え：「きゅん」と上がる甘い音と、小さな鼓動
  warning(rig) {
    vib(rig, { type: 'triangle', f0: 880, f1: 1319, dur: 0.22, gain: 0.1, attack: 0.01, vibHz: 12, vibDepth: 20 });
    chime(rig, { f: 1760, start: 0.12, dur: 0.45, gain: 0.06 });
    heartbeat(rig, { start: 0.05, gain: 0.3 });
  },
  bind(rig) {
    noise(rig, { filter: 'bandpass', f0: 900, f1: 320, q: 1.4, dur: 0.28, gain: 0.18, attack: 0.03 });
    tone(rig, { type: 'triangle', f0: 420, f1: 260, start: 0.08, dur: 0.3, gain: 0.11 });
    tone(rig, { type: 'sine', f0: 180, f1: 120, start: 0.04, dur: 0.22, gain: 0.09 });
  },
  unite(rig) {
    noise(rig, { filter: 'bandpass', f0: 1800, f1: 400, q: 1.1, dur: 0.42, gain: 0.21, attack: 0.04 });
    tone(rig, { type: 'triangle', f0: 260, f1: 130, dur: 0.3, gain: 0.16 });
    tone(rig, { type: 'sine', f0: 620, f1: 300, start: 0.08, dur: 0.35, gain: 0.07 });
  },
  vacuumKiss(rig) {
    noise(rig, { f0: 500, f1: 3400, q: 4, dur: 0.45, gain: 0.26, attack: 0.3 });
    suckReal(rig, { start: 0.02, dur: 0.42, gain: 0.11, s: 0.6 });   // 2026-12-29：せり上がる合成音をやめて、吸い上げの録音の粒に
    tone(rig, { f0: 900, f1: 180, start: 0.43, dur: 0.07, gain: 0.3, attack: 0.002 });
    noise(rig, { filter: 'highpass', f0: 3200, f1: 2000, start: 0.43, dur: 0.05, gain: 0.22, attack: 0.002 });
    noise(rig, { f0: 1800, q: 3, start: 0.52, dur: 0.06, gain: 0.15, attack: 0.004 });
    noise(rig, { f0: 1300, q: 3, start: 0.61, dur: 0.07, gain: 0.12, attack: 0.004 });
  },
  levelDrainKiss(rig) {
    noise(rig, { f0: 400, f1: 3000, q: 5, dur: 0.75, gain: 0.3, attack: 0.5 });
    suckReal(rig, { dur: 0.76, gain: 0.13, s: 0.9 });   // 2026-12-29：下がっていく合成音をやめて、吸い上げの録音の粒に
    tone(rig, { type: 'triangle', f0: 190, f1: 85, start: 0.78, dur: 0.2, gain: 0.32, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 200, start: 0.78, dur: 0.18, gain: 0.2, attack: 0.004 });
  },
  deepDrainKiss(rig) {
    noise(rig, { f0: 350, f1: 3200, q: 5, dur: 1.0, gain: 0.32, attack: 0.7 });
    tone(rig, { f0: 600, f1: 140, dur: 1.0, gain: 0.13, attack: 0.1 });
    tone(rig, { type: 'triangle', f0: 180, f1: 80, start: 0.98, dur: 0.2, gain: 0.34, attack: 0.004 });
    tone(rig, { type: 'triangle', f0: 160, f1: 70, start: 1.24, dur: 0.24, gain: 0.3, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 800, f1: 160, start: 0.98, dur: 0.5, gain: 0.18, attack: 0.004 });
  },
  pafuDrain(rig) {
    noise(rig, { filter: 'lowpass', f0: 500, f1: 1200, q: 0.8, dur: 0.5, gain: 0.24, attack: 0.15 });
    noise(rig, { f0: 800, q: 1, start: 0.2, dur: 0.3, gain: 0.12, attack: 0.1 });
    tone(rig, { f0: 120, f1: 80, dur: 0.45, gain: 0.14, attack: 0.1 });
  },
  drainPulse(rig) {
    tone(rig, { f0: 140, f1: 45, dur: 0.5, gain: 0.38, attack: 0.01 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 150, q: 0.8, dur: 0.4, gain: 0.25, attack: 0.01 });
    tone(rig, { type: 'triangle', f0: 70, f1: 50, start: 0.1, dur: 0.4, gain: 0.18, attack: 0.02 });
  },
  bindRelease(rig) {
    [392, 494, 587].forEach((f, i) => {
      tone(rig, { f0: f, start: i * 0.08, dur: 0.8, gain: 0.1, attack: 0.05 });
    });
    noise(rig, { filter: 'highpass', f0: 3000, f1: 1800, dur: 0.4, gain: 0.08, attack: 0.1 });
  },
  // 技の発光：ハートがはじけるきらめき
  skillFlash(rig) {
    // 2026-12-22：しゅっと光って、弦を 2 本いっしょに、ぱんっ（heartPop・ribbonTouch・peekWink と聞き分けられるように）
    noise(rig, { filter: 'bandpass', f0: 900, f1: 5200, q: 1.6, dur: 0.16, gain: 0.12, attack: 0.09 });
    for (const f of [1175, 1760]) pluck(rig, { f, start: 0.1, dur: 0.4, gain: 0.07 });
  },
  climaxStart(rig) {
    tone(rig, { f0: 80, f1: 220, dur: 1.2, gain: 0.35, attack: 0.4 });
    noise(rig, { f0: 400, f1: 5000, q: 3, dur: 1.1, gain: 0.3, attack: 0.6 });
    tone(rig, { f0: 120, f1: 35, start: 1.1, dur: 0.6, gain: 0.5, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 3000, f1: 120, q: 0.8, start: 1.1, dur: 0.5, gain: 0.4, attack: 0.004 });
    tone(rig, { f0: 3800, f1: 3600, start: 1.15, dur: 2.0, gain: 0.03, attack: 0.05 });
  },
  climaxPulse(rig) {
    const p = rig.params?.progress ?? 0;
    tone(rig, { f0: 100 + 80 * p, f1: 40, dur: 0.35, gain: 0.3 + 0.15 * p, attack: 0.005 });
    noise(rig, { f0: 600 + 1200 * p, q: 2, dur: 0.3, gain: 0.2, attack: 0.02 });
    tone(rig, { type: 'triangle', f0: 900 + 600 * p, f1: 300, dur: 0.25, gain: 0.06, attack: 0.01 });
  },
  climaxExtend(rig) {
    tone(rig, { f0: 120, f1: 240, dur: 0.8, gain: 0.3, attack: 0.3 });
    noise(rig, { f0: 400, f1: 3500, q: 5, dur: 0.7, gain: 0.3, attack: 0.3 });
    tone(rig, { f0: 70, f1: 45, start: 0.5, dur: 0.16, gain: 0.5, attack: 0.004 });
    tone(rig, { f0: 60, f1: 40, start: 0.68, dur: 0.2, gain: 0.38, attack: 0.004 });
  },
  flashbackHit(rig) {
    noise(rig, { f0: 300, f1: 6000, q: 5, dur: 0.35, gain: 0.35, attack: 0.3 });
    tone(rig, { f0: 110, f1: 38, start: 0.33, dur: 0.5, gain: 0.55, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 2500, f1: 120, q: 0.8, start: 0.33, dur: 0.4, gain: 0.4, attack: 0.003 });
    tone(rig, { f0: 3800, f1: 3600, start: 0.36, dur: 2.4, gain: 0.04, attack: 0.05 });
    tone(rig, { f0: 70, f1: 45, start: 0.8, dur: 0.16, gain: 0.4, attack: 0.004 });
    tone(rig, { f0: 60, f1: 40, start: 0.98, dur: 0.2, gain: 0.3, attack: 0.004 });
  },
  priestCast(rig) {
    [523, 659, 784, 1047].forEach((f, i) => {
      tone(rig, { f0: f, start: i * 0.09, dur: 0.9, gain: 0.09, attack: 0.06 });
    });
    noise(rig, { filter: 'highpass', f0: 3500, f1: 6500, dur: 0.6, gain: 0.06, attack: 0.2 });
  },
  // 低MP時の心音（ドッ・クン）。三角波で小さなスピーカーでも聞こえる倍音を足す。
  lowMpHeartbeat(rig) {
    const { ctx, out, t0, rate } = rig;
    const thump = (at, f0, f1, peak, dur) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.value = 0;   // 2026-12-07：始まる前は無音（プチッを防ぐ）
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f0 * rate, t0 + at);
      osc.frequency.exponentialRampToValueAtTime(f1 * rate, t0 + at + dur);
      gain.gain.setValueAtTime(0.0001, t0 + at);
      gain.gain.exponentialRampToValueAtTime(peak, t0 + at + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      osc.connect(gain);
      gain.connect(out);
      osc.start(t0 + at);
      osc.stop(t0 + at + dur + 0.02);
      rig.sources.push(osc);
    };
    thump(0, 80, 50, 0.9, 0.16);
    thump(0.17, 70, 46, 0.6, 0.18);
    rig.end = Math.max(rig.end, 0.17 + 0.18 + 0.05);
  },
  // スキルを得る・選ぶ：力がみなぎるバフの音。下から駆け上がる光（スイープ）＋ 上がっていく和音 ＋ きらめき
  skillBuff(rig) {
    noise(rig, { filter: 'bandpass', f0: 600, f1: 5200, q: 2.5, dur: 0.45, gain: 0.12, attack: 0.15 });
    tone(rig, { type: 'sawtooth', f0: 220, f1: 880, dur: 0.4, gain: 0.035, attack: 0.05 });
    [523, 659, 784, 1047, 1319].forEach((f, i) => {
      tone(rig, { type: 'triangle', f0: f, start: 0.18 + i * 0.055, dur: 0.7 - i * 0.06, gain: 0.1, attack: 0.008 });
    });
    tone(rig, { f0: 1047, start: 0.48, dur: 0.9, gain: 0.07, attack: 0.02 });
    tone(rig, { f0: 1568, start: 0.48, dur: 0.9, gain: 0.05, attack: 0.02 });
    [2637, 3136, 3520, 4186].forEach((f, i) => {
      tone(rig, { f0: f, start: 0.5 + i * 0.07, dur: 0.22, gain: 0.03, attack: 0.003 });
    });
    noise(rig, { filter: 'highpass', f0: 5000, f1: 8000, start: 0.45, dur: 0.6, gain: 0.05, attack: 0.05 });
  },
  buffGain(rig) {
    tone(rig, { type: 'triangle', f0: 880, dur: 0.18, gain: 0.12, attack: 0.005 });
    tone(rig, { type: 'triangle', f0: 1320, start: 0.1, dur: 0.3, gain: 0.12, attack: 0.005 });
  },
  autoGuard(rig) {
    tone(rig, { f0: 880, f1: 1760, dur: 0.12, gain: 0.3, attack: 0.002 });
    tone(rig, { type: 'triangle', f0: 2640, start: 0.02, dur: 0.35, gain: 0.1, attack: 0.002 });
    noise(rig, { f0: 4000, f1: 1200, q: 3, dur: 0.25, gain: 0.2, attack: 0.005 });
  },
  ...ENEMY_SYNTH,
  ...GIRL_ATTACK_SYNTH,   // 女の子の攻撃の音（2026-12-01 作り直し。同じ名前は、こちらが勝つ）
  ...HERO_SKILL_SYNTH,   // 主人公のスキル・深呼吸の音（2026-12-09）
  ...HERO_ATTACK_SYNTH,   // 主人公の攻撃の音（2026-12-08：振る・手応え・会心・ひらり・むにゅっ）
  ...VISCERAL_SYNTH,      // 2026-12-02：生々しい音（本物の録音の粒・喉・息。core/visceralSynth.js）
  ...GIRL_MOTIF_SYNTH,    // 2026-12-07：耳に刻まれる合図（捕まえた・笑い）・仲間の危機・誘惑して狩る（core/girlMotifSynth.js）
  ...LOSS_SYNTH,          // 2026-12-11：主人公が失うときの音（我慢・濃さ・HP・能力・ウェブ。core/lossSynth.js）
  ...UI_SYNTH,            // 2026-12-11：画面の音（閉じる・タブ・行・数・選んだ・階に着いた。core/uiSynth.js）
  ...ALLY_SYNTH,          // エロ味方の技の音（2026-12-11。core/allySynth.js）
  ...MOMENT_SYNTH,        // 2026-12-28：足りなかった場面（登る・落ちる・呼ぶ・物陰から出る・もつれる。core/synth/moments.js）
  ...CHARM_SYNTH          // 2026-12-28：女の子の技に重ねる、からだの音（魅了・ドレイン。core/synth/charm.js）
};

function createNoiseBuffer(ctx) {
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

// 技ごとの音の個性。敵と技の組み合わせから、音の高さと、重ねる「色」を決める（毎回同じ）
function hashString(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

// 重ねる色：どれも甘く沈む方向（吐息・低いうねり・湿ったすべり・短調の揺らぎ・鼓動）
function signatureLayer(rig, h) {
  const kind = h % 5;
  const f = 150 + ((h >>> 3) % 120);
  const at = ((h >>> 8) % 5) * 0.03;
  if (kind === 0) noise(rig, { filter: 'lowpass', f0: 500 + (h % 400), f1: 1300, q: 0.9, start: at, dur: 0.55, gain: 0.08, attack: 0.25 });
  else if (kind === 1) {
    tone(rig, { type: 'sawtooth', f0: f / 2, f1: f / 2.4, start: at, dur: 0.45, gain: 0.035, attack: 0.06 });
    tone(rig, { type: 'sawtooth', f0: f / 2 * 1.012, f1: f / 2.4, start: at, dur: 0.45, gain: 0.03, attack: 0.06 });
  } else if (kind === 2) noise(rig, { filter: 'bandpass', f0: 280 + (h % 200), f1: 900 + (h % 300), q: 6, start: at, dur: 0.35, gain: 0.1, attack: 0.08 });
  else if (kind === 3) {
    vib(rig, { type: 'triangle', f0: f, f1: f * 0.94, start: at, dur: 0.7, gain: 0.04, attack: 0.12, vibHz: 5, vibDepth: 4 });
    vib(rig, { type: 'triangle', f0: f * 1.189, f1: f * 1.12, start: at + 0.05, dur: 0.65, gain: 0.03, attack: 0.12, vibHz: 5, vibDepth: 4 });
  } else heartbeat(rig, { start: at + 0.05, gain: 0.25 });
}

/** 技ごと（params.variant）の、音の高さ */
const variantRateOf = (vh) => (vh ? 0.84 + 0.3 * ((vh % 1000) / 1000) : 1);

export class AudioEngine {
  constructor(B) {
    this.B = B;
    this.ctx = null;
    this.master = null;
    this.seBus = null;
    this.bgmBus = null;
    this.noiseBuffer = null;
    this.buffers = new Map();   // SE ID → AudioBuffer（ファイルが読めたもの）
    this.voices = [];
    this.volume = { master: 1, bgm: 0.8, se: 1, voice: 1 };   // voice：録音の声（setStream）
    this.spatial = true;
    this.streams = new Map();   // 長い録音（拘束中のキスの音など）。id → { el, node, gain }
    this.drainBed = createDrainBed(this);   // 2026-12-15：吸われ続けている音（core/drainBed.js）
    this.bake = createSeBake(this, (o) => this.buildSynth(o));   // 2026-12-25：合成音の作り置き（core/seBake.js）
  }

  /** 経験値を吸われた：下に敷く「じゅるる……どくん」を強める（k：0〜1 吸われた多さ） */
  feedDrain(k) {
    if (this.seSilenced) return;
    this.drainBed.feed(k);
  }

  get state() {
    return this.ctx ? this.ctx.state : 'locked';
  }

  // ブラウザの制限のため、最初のキー入力かクリックのあとに呼ぶ
  unlock() {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) {
        console.warn('Web Audio に未対応のため、音を出せません');
        return null;
      }
      // 2026-12-25：いちばん短い 10ms ずつの受け渡しだと、少しの遅れで音が途切れる。少しだけまとめて渡す（数値は balance.audio.latencySec）
      this.ctx = new Ctor({ latencyHint: this.B.audio.latencySec ?? 'interactive' });
      this.master = this.ctx.createGain();
      this.seBus = this.ctx.createGain();
      this.bgmBus = this.ctx.createGain();
      this.clearBus = this.ctx.createGain();   // こもらせない音（耳元の拘束役の音）
      this.voiceBus = this.ctx.createGain();   // 流し続ける録音の声（耳元・拘束中。setStream）。声だけの音量（2026-12-28）
      this.ambBus = this.ctx.createGain();     // 環境音の録音（2026-12-28。core/ambience.js）。環境音だけの音量
      this.ambDuck = this.ctx.createGain();    // 拘束中・メニュー中に、小さくする所（setAmbDuck）
      this.ambBus.connect(this.ambDuck).connect(this.master);   // 効果音の仕上げ（コンプ）は通さない：大きな音のたびに、雨や虫の声が引っこまないように
      // 周りの音は「こもり」フィルタを通す。両耳をふさがれると、ここで高い音が削られる
      this.muffleFilter = this.ctx.createBiquadFilter();
      this.muffleFilter.type = 'lowpass';
      this.muffleFilter.frequency.value = 20000;
      // BGM のこもり（SE と分けた。2026-11-29：SE だけ、仕上げの段を通す）
      this.muffleBgm = this.ctx.createBiquadFilter();
      this.muffleBgm.type = 'lowpass';
      this.muffleBgm.frequency.value = 20000;
      this.seBus.connect(this.muffleFilter);
      this.bgmBus.connect(this.muffleBgm);
      this.bgmCalm = this.ctx.createGain();   // 余韻の静けさ（2026-11-30。setCalm）：BGM だけ小さく
      this.muffleBgm.connect(this.bgmCalm).connect(this.master);
      const F = this.B.audio.fx;
      this.fx = F?.enabled ? buildSeMaster(this.ctx, F, this.master) : null;   // 効果音の仕上げ（core/seMaster.js）：コンプ・リミッター・低音の倍音・つや・共通の残響
      this.muffleFilter.connect(this.fx ? this.fx.input : this.master);
      this.clearBus.connect(this.fx ? this.fx.input : this.master);
      this.voiceBus.connect(this.fx ? this.fx.input : this.master);
      this.master.connect(this.ctx.destination);
      this.applyMuffle();
      this.noiseBuffer = F?.enabled ? makeStereoNoise(this.ctx, { sec: 3, corr: F.noiseCorr ?? 0.7 }) : createNoiseBuffer(this.ctx);   // 左右で少し違うノイズ（湿った音が広がる）
      this.applyVolume();
      this.preload();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  setVolume(volume) {
    this.volume = { ...this.volume, ...volume };
    this.applyVolume();
  }

  applyVolume() {
    if (!this.ctx) return;
    const se = this.seSilenced ? 0 : this.volume.se;
    // 2026-12-25：鳴っている途中に音量が飛ぶと「プツッ」と鳴るので、なめらかに（はじめの 1 回は、そのまま）
    const t = this.ctx.currentTime;
    const set = (param, v) => {
      if (this.volumeSet) param.setTargetAtTime(v, t, 0.015);
      else param.value = v;
    };
    set(this.master.gain, this.volume.master);
    set(this.seBus.gain, se);
    set(this.clearBus.gain, se);
    set(this.voiceBus.gain, this.seSilenced ? 0 : this.volume.voice);
    set(this.ambBus.gain, this.seSilenced ? 0 : this.volume.amb ?? 1);
    set(this.bgmBus.gain, this.volume.bgm);
    this.volumeSet = true;
  }

  /** 環境音の引っこみ（0〜1。2026-12-28）：sec 秒かけて */
  setAmbDuck(k, sec = 1) {
    if (this.ctx) this.ambDuck.gain.setTargetAtTime(clamp(k, 0, 1), this.ctx.currentTime, sec / 3);
  }

  /** 効果音を止める・戻す（敗北の「目を閉じる」：飛ばしている間の音を鳴らさない） */
  setSeSilenced(on) {
    this.seSilenced = Boolean(on);
    this.applyVolume();
  }

  /**
   * 余韻の静けさ（2026-11-30）：k（0〜1）で、BGM だけを小さく（calmGain まで）・高い音を落として（calmHz まで）、遠くで鳴っているように。
   *   ゆっくり変わる（calmSec）。効果音は変えない
   */
  setCalm(k) {
    const C = this.B.audio.calm ?? {};
    const v = clamp(k ?? 0, 0, 1);
    if (this.calmK === v) return;
    this.calmK = v;
    if (!this.ctx || !this.bgmCalm) return;
    const t = this.ctx.currentTime;
    const sec = C.sec ?? 1.2;
    this.bgmCalm.gain.setTargetAtTime(1 - (1 - (C.gain ?? 0.45)) * v, t, sec / 3);
    this.applyMuffle();
  }

  // 周りの音のこもり（0: なし 〜 1: 強くこもる）
  setMuffle(amount) {
    // 両耳をふさがれても、音はこもらせない（こもり自体をやめた。B.audio.muffleEnabled で戻せる）
    this.muffle = this.B.audio.muffleEnabled ? clamp(amount ?? 0, 0, 1) : 0;
    this.applyMuffle();
  }

  applyMuffle() {
    if (!this.ctx) return;
    const a = this.muffle ?? 0;
    const hz = 20000 * Math.pow(this.B.audio.muffleMinHz / 20000, a);
    this.muffleFilter.frequency.setTargetAtTime(hz, this.ctx.currentTime, 0.15);
    const calmHz = 20000 * Math.pow((this.B.audio.calm?.hz ?? 1400) / 20000, this.calmK ?? 0);   // 余韻：BGM の高い音を落とす
    this.muffleBgm?.frequency.setTargetAtTime(Math.min(hz, calmHz), this.ctx.currentTime, (this.B.audio.calm?.sec ?? 1.2) / 3);
  }

  // false でモノラル（左右の定位と背後のこもりをなくす）
  setSpatialEnabled(enabled) {
    this.spatial = enabled;
  }

  async preload() {
    await Promise.all(Object.keys(SE_TABLE).map((id) => this.loadFile(id)));
    this.grainBank = buildGrainBank(this.buffers);   // 2026-12-02：本物の録音の粒（core/grainBank.js）
    this.bake.clear();   // 粒の入っていない作り置きは、作り直す
  }

  /** 立体定位を使うか（2026-12-02。core/spatial3d.js） */
  ear3dOn() {
    return this.spatial && this.B.spatial?.ear3d?.enabled !== false && Boolean(this.ctx?.createChannelMerger);
  }

  async loadFile(id) {
    for (const ext of this.B.audio.fileExts) {
      const file = `${SE_TABLE[id]?.file ?? id}.${ext}`;
      if (!hasAudioFile('se', file)) continue;
      try {
        const res = await fetch(`assets/se/${file}`);
        if (!res.ok) continue;
        const type = res.headers.get('content-type') ?? '';
        if (type.includes('text/html')) continue;   // 開発サーバーが index.html を返したとき
        const data = await res.arrayBuffer();
        this.buffers.set(id, await this.ctx.decodeAudioData(data));
        return true;
      } catch (error) {
        // 読めなければ次の拡張子へ。最後まで読めなければ合成音を使う
      }
    }
    return false;
  }

  /** その音を、何通り作り置くか（SE_TABLE の variants。無ければ balance.audio.bake.variants） */
  variantsOf(id) { return SE_TABLE[id]?.variants ?? null; }

  /** 合成音を組み立てる（その場で鳴らすときも、作り置きを書き出すときも、ここを通る） */
  buildSynth({ ctx, out, id, params, t0, rate = 1, sources = [] }) {
    const synth = SYNTH[SE_TABLE[id]?.synth];
    if (!synth) return null;
    const vh = params?.variant ? hashString(params.variant) : 0;
    const base = { ctx, out, t0, noiseBuffer: this.noiseBuffer, sources, end: 0, params, grains: this.grainBank ?? null };   // grains：本物の録音の粒（2026-12-02）
    const rig = { ...base, rate: rate * variantRateOf(vh) };
    synth(rig);
    const layer = { ...base, rate: 1, end: 0 };
    if (vh) signatureLayer(layer, vh);   // 技ごとの色を重ねる
    return { end: Math.max(rig.end, layer.end), fixed: Boolean(rig.fixed) };
  }

  // opts: { pan: -1〜1, gain: 0〜, behind: 背後ならこもらせる, ally: 仲間なら音量を下げる, vertical: 前後定位, params: 合成音用 }
  // 戻り値: 鳴らせたら true（ロック解除前は false）
  // exact: true で、ピッチの揺らぎを付けない（録音した声などに使う）
  // clear: true で、こもりフィルタを通さない（耳元で鳴る音）
  // dry（2026-11-29）：響きへ送らない（耳元で、その耳だけから聞こえる音）
  //   dist（マス）・near（耳元 0〜1。2026-12-02）：立体定位（core/spatial3d.js）
  // pitch（2026-12-25）：全体の高さの倍率（作り置き・録音は、低いほどゆっくりにもなる）。音の中身は同じまま、大きい・小さいを聞かせる
  playSE(id, opts = {}) {
    let { pan = 0, gain = 1, behind = false, ally = false, vertical = 0, params = {}, exact = false, clear = false, dry = false, dist = null, near = 0, pitch = 1 } = opts;
    this.seCalls = (this.seCalls ?? 0) + 1;   // 2026-12-11：鳴らそうとした回数（app/windowEvents.js のボタンの音：押した処理が音を鳴らさなかったときだけ鳴らす）
    const def = SE_TABLE[id];
    if (!def) {
      console.warn(`未定義のSEです: ${id}`);
      return false;
    }
    if (!this.ctx || this.ctx.state !== 'running') return false;
    // 2026-12-25：作り置き（core/seBake.js）があれば、録音と同じように部品 1 つで鳴らす
    const file = this.buffers.get(id);
    const bakedParams = file ? null : bakeParams(params);
    const baked = file ? null : this.bake.take(id, bakedParams);
    // 2026-12-14：合成音は、鳴らすたびに音の部品をたくさん作る。こぼれ・連携の決めなどで同じ瞬間に何十も重なると、
    //   1 コマで 30ms ほど止まっていた。1 コマ（16ms）のあいだに合成へ使った時間が SYNTH_BUDGET_MS をこえたら、残りは次のコマへ回す（最大 4 コマ）
    const tMs = performance.now();
    if (tMs - (this.synthWin ?? -1e9) > 16) { this.synthWin = tMs; this.synthMs = 0; }
    if (!file && !baked && this.synthMs > SYNTH_BUDGET_MS && (opts.deferN ?? 0) < 4) {
      // 2026-12-15 直し：次のコマへ回した音は、まだ鳴っていないので「同じ音がほぼ同時」の間引きをすり抜けていた（10 回 → 10 回鳴る）。
      //   待っている同じ音と、鳴っている同じ音を合わせて 2 つまで
      this.deferring ??= new Map();
      const pend = this.deferring.get(id) ?? 0;
      if (!opts.deferN && pend + this.voices.filter((v) => v.id === id).length >= 2) return false;
      this.deferring.set(id, pend + 1);
      setTimeout(() => { this.deferring.set(id, Math.max(0, (this.deferring.get(id) ?? 1) - 1)); this.playSE(id, { ...opts, deferN: (opts.deferN ?? 0) + 1 }); }, 16);
      return true;
    }
    // 2026-12-25：はじめて鳴る音で、いま鳴っている部品が多いとき：先に書き出して（別のスレッドで作られる）、できたら鳴らす
    if (!file && !baked && !opts.baking) {
      //   静かなとき（鳴っている部品が liveMax の 1/4 まで）は、部品の多い大きな音（段が下がる音など）も、待たせずにその場で鳴らす
      const size = this.bake.size(id, bakedParams);
      const playing = this.voices.reduce((s, v) => s + v.sources.length, 0);
      const liveMax = (this.B.audio.bake?.liveMax ?? Infinity) * (playing <= (this.B.audio.bake?.liveMax ?? 0) / 4 ? 2.5 : 1);
      if (size > 0 && playing + size > liveMax) {
        this.deferring ??= new Map();
        const pend = this.deferring.get(id) ?? 0;
        if (pend + this.voices.filter((v) => v.id === id).length >= 2) return false;
        this.deferring.set(id, pend + 1);
        const st = performance.now();
        const made = this.bake.now(id, bakedParams);
        this.synthMs = (this.synthMs ?? 0) + (performance.now() - st);
        void made.then(() => { this.deferring.set(id, Math.max(0, (this.deferring.get(id) ?? 1) - 1)); this.playSE(id, { ...opts, baking: true }); });
        return true;
      }
    }
    // キスの音は、両耳をふさがれてもこもらせない（耳元で鳴っているので）
    if (def.clear || KISS_SE.has(id)) clear = true;
    if (near >= 0.8) { clear = true; dry = true; }   // 耳元：こもらせず、響きにも送らない（耳のすぐそば）
    if (KISS_SE.has(id)) gain *= this.B.audio.kissSeMul ?? 1;   // キスの音は大きめ

    const { ctx, B } = this;
    const now = ctx.currentTime;
    const jitter = exact ? 1 : 1 + (Math.random() * 2 - 1) * B.audio.pitchJitter;
    const vh = params?.variant ? hashString(params.variant) : 0;
    const wobble = pitch * (exact ? 1 : jitter * (1 + clamp(vertical, -1, 1) * (B.spatial.verticalPitch ?? 0.04)));   // 毎回の高さの揺らぎ・前後の高さ
    const rate = exact ? pitch : wobble * variantRateOf(vh);   // 技ごとに音の高さが違う
    const F = B.audio.fx ?? {};
    let level = (def.gain ?? 1) * (B.audio.seTrim ? SE_TRIM[id] ?? 1 : 1) * gain * (ally ? B.audio.allyGain : 1);
    if (!exact && F.gainJitter) level *= 1 + (Math.random() * 2 - 1) * F.gainJitter;   // 毎回すこし違う大きさ（機械的に聞こえない）
    // 同じ音が、ほぼ同時に重なった：大きくなりすぎ・位相で「ビーン」と鳴るのを防ぐ（2026-11-29）
    this.lastPlay ??= new Map();
    const lastAt = this.lastPlay.get(id) ?? -1;
    const A = B.audio;
    const same = this.voices.filter((v) => v.id === id);
    // 2026-11-29 直し（まき散らしなどで音がぶつぶつになる）：同じ音が、ごく短いあいだに何度も → あとの音は鳴らさない
    if (same.length >= 2 && now - lastAt < (A.sameSkipSec ?? 0)) return false;
    if (now - lastAt < (F.dupWindowSec ?? 0)) level *= F.dupGainMul ?? 1;
    this.lastPlay.set(id, now);
    // 同じ音は sameMax まで（超えたら、同じ音のいちばん古いものを、すっと止める。ほかの音は止めない）
    const sameMax = def.maxSame ?? A.sameMax ?? Infinity;
    while (same.length >= sameMax) this.stealVoice(same.shift());
    // 混みあっている：鳴っている数が duckFrom をこえるほど、新しい音を少し小さく（仕上げの段で、つぶれて濁らない）
    if (this.voices.length > (A.duckFrom ?? Infinity)) level *= Math.sqrt(A.duckFrom / this.voices.length);

    // 同時発音の上限。超えたら、いちばん早く鳴り終わる音を止める（古くても、まだ長く鳴る大事な音は残す）
    while (this.voices.length >= A.maxVoices) this.stealVoice(this.voiceToSteal());

    const voiceGain = ctx.createGain();
    voiceGain.gain.value = level;
    let node = voiceGain;
    const extra = [];
    // 低音の譲り合い（2026-12-22）：低い音が主の SE は、低音だけを下げられる棚（lowshelf）を通す。重なったとき、弱いほうが下がる（yieldLow）
    let low = null;
    const Y = A.lowYield;
    if (Y?.enabled && SE_LOW[id] != null) {
      const shelf = ctx.createBiquadFilter();
      shelf.type = 'lowshelf';
      shelf.frequency.value = Y.hz;
      shelf.gain.value = 0;
      node.connect(shelf);
      node = shelf;
      extra.push(shelf);
      low = { gain: shelf.gain, power: SE_LOW[id][0] + 20 * Math.log10(Math.max(0.01, level / ((def.gain ?? 1) * (A.seTrim ? SE_TRIM[id] ?? 1 : 1)))) - Math.min(7.5, Math.max(0, (dist ?? 0) - 1) * (Y.distDb ?? 0)), end: now + SE_LOW[id][1] / rate, until: 0 };
    }
    let revMul = 1;
    const placed = pan !== 0 || behind || vertical !== 0 || dist != null || near > 0;
    if (placed && this.ear3dOn()) {
      // 2026-12-02：両耳の時間差・頭の影・距離・背後・耳元（core/spatial3d.js）
      const chain = buildEarChain(ctx, node, clear ? this.clearBus : this.seBus, { pan, vertical: behind && vertical >= 0 ? -1 : vertical, dist: dist ?? 1, near }, B.spatial.ear3d, { moving: false });
      extra.push(...chain.nodes);
      node = chain.out;
      revMul = chain.reverbMul;
    } else {
      if (this.spatial && behind) {
        const lowpass = ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = B.spatial.behindLowpassHz;
        node.connect(lowpass);
        node = lowpass;
        extra.push(lowpass);
      }
      if (this.spatial && ctx.createStereoPanner) {
        const panner = ctx.createStereoPanner();
        panner.pan.value = clamp(pan, -1, 1);
        node.connect(panner);
        node = panner;
        extra.push(panner);
      }
      node.connect(clear ? this.clearBus : this.seBus);
    }
    // 部屋の響きへ送る（耳元の音は乾いて近く、背後の音は響いて遠く。SE_TABLE の reverb で個別に）
    if (this.fx && !dry) {
      const send = ctx.createGain();
      send.gain.value = (def.reverb ?? (clear ? F.reverbClear ?? 0.05 : F.reverbSend ?? 0.14)) * (behind ? F.behindReverbMul ?? 1.8 : 1) * revMul * (this.seSilenced ? 0 : this.volume.se);
      node.connect(send).connect(this.fx.reverbIn);
      extra.push(send);
    }

    const voice = { voiceGain, extra, sources: [], id, at: now, endAt: now };
    let durationSec = 0;
    const buffer = file ?? baked?.buffer;
    if (buffer) {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const speed = file ? rate : baked.fixed ? pitch : wobble;   // 作り置きには、技ごとの高さ（variant）が、もう入っている
      src.playbackRate.value = speed;
      src.connect(voiceGain);
      src.start(now);   // 録音・作り置きは、組み立てが少し遅れても、頭から鳴る（出だしが欠けない）
      voice.sources.push(src);
      durationSec = buffer.duration / speed;
      if (file && vh) {
        const layer = { ctx, out: voiceGain, t0: now, rate: 1, noiseBuffer: this.noiseBuffer, sources: voice.sources, end: 0, params, grains: this.grainBank ?? null };
        signatureLayer(layer, vh);   // 技ごとの色を重ねる
        durationSec = Math.max(durationSec, layer.end);
      }
    } else {
      // その場で合成する（はじめて鳴る音）。2026-12-25：組み立てているあいだに時計が進むので、少し先（lead）から鳴らす。
      //   前は「いま」から鳴らしていて、半分くらいの音で、鳴り始めの時刻をすぎてから届き、出だしが欠けて「プツッ」と鳴っていた
      const lead = Math.min(0.05, (ctx.baseLatency || 0.01) + 0.008);
      const st0 = performance.now();
      const made = this.buildSynth({ ctx, out: voiceGain, id, params, t0: now + lead, rate: wobble, sources: voice.sources });
      this.synthMs = (this.synthMs ?? 0) + (performance.now() - st0);
      if (!made) {
        console.warn(`合成音が未定義です: ${def.synth}`);
        return false;
      }
      voice.startAt = now + lead;
      durationSec = lead + made.end;
      this.bake.want(id, bakedParams);   // 次からは、作り置きで
    }
    voice.endAt = now + durationSec;
    if (low) { voice.low = low; this.yieldLow(voice, now); }
    this.voices.push(voice);
    voice.timer = window.setTimeout(() => this.releaseVoice(voice), (durationSec + 0.2) * 1000);
    // 音の部品（発振器・ノイズ）の数の上限（合成音は 1 つで何十もの部品を使う。多すぎると処理が追いつかず、音が途切れる）
    const cap = A.maxSources ?? Infinity;
    let total = this.voices.reduce((s, v) => s + v.sources.length, 0);
    while (total > cap && this.voices.length > 1) {
      const v = this.voiceToSteal(voice);
      if (!v) break;
      total -= v.sources.length;
      this.stealVoice(v);
    }
    return true;
  }

  /**
   * 低音の譲り合い（2026-12-22）：低い音が主の SE が重なったら、弱いほうの低音だけを db 下げて、holdSec あとに戻す。
   *   同じ強さなら、あとから鳴ったほうを聞かせる。高い音（音の形）は、そのまま残る。低い音がもう消えかけている音（low.end をすぎた）には、譲らない
   */
  yieldLow(voice, now) {
    const Y = this.B.audio.lowYield;
    const dip = (v, until, atOnce = false) => {
      v.low.until = Math.max(v.low.until, until);
      const g = v.low.gain;
      g.cancelScheduledValues(now);
      if (atOnce) g.setValueAtTime(Y.db, now); else g.setTargetAtTime(Y.db, now, 0.012);
      g.setTargetAtTime(0, v.low.until, Y.recover);
    };
    for (const v of this.voices) {
      if (!v.low || v.low.end <= now + 0.03) continue;
      if (voice.low.power >= v.low.power) dip(v, Math.min(voice.low.end, now + Y.holdSec));
      else dip(voice, Math.min(v.low.end, now + Y.holdSec), true);
    }
  }

  /** 止める音を選ぶ：いちばん早く鳴り終わる音（keep は除く） */
  voiceToSteal(keep = null) {
    let best = null;
    for (const v of this.voices) if (v !== keep && (!best || v.endAt < best.endAt)) best = v;
    return best;
  }

  /** 鳴っている音を、一覧から外して、すっと止める */
  stealVoice(voice) {
    if (!voice) return;
    const i = this.voices.indexOf(voice);
    if (i >= 0) this.voices.splice(i, 1);
    window.clearTimeout(voice.timer);
    this.stopVoice(voice);
  }

  /**
   * 録音を、あとから止められる形で鳴らす（バキュームなど長い音）。offset: 'random' でランダムな位置から
   * 戻り値の handle.fade(sec) で、フェードして止める
   */
  playHandle(id, { pan = 0, gain = 1, offset = 0, loop = false, clear = true, fadeIn = 0.05, near = 0, vertical = 0, dist = null } = {}) {
    const def = SE_TABLE[id];
    const buffer = this.buffers.get(id);
    if (!def || !this.ctx || this.ctx.state !== 'running') return null;
    if (KISS_SE.has(id)) gain *= this.B.audio.kissSeMul ?? 1;
    if (!buffer) {
      // 録音が読めていなければ、合成音を1回だけ
      this.playSE(id, { pan, gain, clear });
      return { fade() {}, stopped: true };
    }
    const { ctx } = this;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime((def.gain ?? 1) * gain, now + fadeIn);
    let node = g;
    let panner = null;
    let chain = null;
    let pos = { pan, near, vertical, dist: dist ?? 1 };
    if (this.ear3dOn()) {
      // 2026-12-02：立体定位（耳に吸い付いている子は、耳元で。向きを変えると、なめらかに動く）
      chain = buildEarChain(ctx, g, clear ? this.clearBus : this.seBus, pos, this.B.spatial.ear3d);
    } else {
      if (this.spatial && ctx.createStereoPanner) {
        panner = ctx.createStereoPanner();
        panner.pan.value = clamp(pan, -1, 1);
        g.connect(panner);
        node = panner;
      }
      node.connect(clear ? this.clearBus : this.seBus);
    }
    const cut = () => { g.disconnect(); panner?.disconnect(); for (const n of chain?.nodes ?? []) n.disconnect(); };
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = loop;
    src.connect(g);
    const start = offset === 'random' ? Math.random() * Math.max(0, buffer.duration - 4) : Math.min(offset, buffer.duration);
    src.start(now, start);
    const handle = {
      stopped: false,
      /** 左右を、なめらかに動かす（耳に吸い付いた子が、主人公の向きで動いた。2026-11-29） */
      setPan: (p, near2 = null) => {
        if (handle.stopped) return;
        if (chain) { pos = { ...pos, pan: clamp(p, -1, 1), near: near2 ?? pos.near }; chain.update(pos); return; }
        if (!panner) return;
        panner.pan.setTargetAtTime(clamp(p, -1, 1), ctx.currentTime, 0.06);
      },
      /** 位置ごと動かす（左右・前後・距離。鳴っている途中に主人公が向きを変えた。2026-12-09） */
      setPos: (p2) => {
        if (handle.stopped || !p2) return;
        if (chain) {
          pos = { ...pos, pan: clamp(p2.pan ?? pos.pan, -1, 1), near: p2.near ?? pos.near, vertical: p2.vertical ?? pos.vertical, dist: p2.dist ?? pos.dist };
          chain.update(pos);
          return;
        }
        if (panner) panner.pan.setTargetAtTime(clamp(p2.pan ?? 0, -1, 1), ctx.currentTime, 0.06);
      },
      fade: (sec = 0.6) => {
        if (handle.stopped) return;
        handle.stopped = true;
        const t = ctx.currentTime;
        g.gain.cancelScheduledValues(t);
        g.gain.setValueAtTime(g.gain.value, t);
        g.gain.linearRampToValueAtTime(0.0001, t + sec);
        try { src.stop(t + sec + 0.05); } catch (error) { /* 止まっている */ }
        window.setTimeout(cut, (sec + 0.2) * 1000);
      }
    };
    src.onended = () => {
      if (!handle.stopped) {
        handle.stopped = true;
        cut();
      }
    };
    return handle;
  }

  /**
   * 長い録音を流し続ける（13 分ある拘束中のキスの音など）。全部は読み込まず、少しずつ再生する。
   * level: 0 で止める（フェード）。始めるたびにランダムな位置から。左右はファイル側で決まっているので、定位はしない
   *   left・right（2026-12-06）：左右のチャンネルを、別々の大きさで（0〜1）。耳元の録音は「左の耳元の子」「右の耳元の子」が
   *   それぞれのチャンネルに入っているので、右にいる子の声だけなら right だけを鳴らす（右の音は右の耳のまま）
   *   lowL・lowR（2026-12-11）：左右のチャンネルごとの、こもり（ローパスの周波数 Hz。背後・足もとの子の声は、こもって遠く）
   */
  setStream(id, url, level, { fadeSec = 0.5, left = 1, right = 1, lowL = OPEN_HZ, lowR = OPEN_HZ } = {}) {
    if (!this.ctx) return;
    const { ctx } = this;
    let s = this.streams.get(id);
    const ramp = (param, v) => {
      const t = ctx.currentTime;
      param.cancelScheduledValues(t);
      param.setValueAtTime(param.value, t);
      param.linearRampToValueAtTime(v, t + fadeSec);
    };
    if (level <= 0) {
      if (s && s.level > 0) {
        s.level = 0;
        ramp(s.gain.gain, 0);
        const el = s.el;
        s.pauseTimer = window.setTimeout(() => { if (s.level <= 0) { el.pause(); s.gain.disconnect(); s.off = true; } }, (fadeSec + 0.1) * 1000);   // 2026-12-25：止めているあいだは、つなぎを外す（つながっているだけで、処理を食う）
      }
      return;
    }
    if (!s) {
      const el = new Audio();
      el.src = url;
      el.loop = true;
      el.preload = 'auto';
      const node = ctx.createMediaElementSource(el);
      // 左右のチャンネルを分けて、それぞれの大きさで、もとの耳へ戻す
      const up = ctx.createGain();   // モノラルの録音は、ここで左右の両方へ広げる（そのまま分けると左だけになる）
      up.channelCount = 2;
      up.channelCountMode = 'explicit';
      up.channelInterpretation = 'speakers';
      const split = ctx.createChannelSplitter(2);
      const merge = ctx.createChannelMerger(2);
      const chL = ctx.createGain();
      const chR = ctx.createGain();
      chL.gain.value = left;
      chR.gain.value = right;
      const lpL = ctx.createBiquadFilter();
      const lpR = ctx.createBiquadFilter();
      lpL.type = lpR.type = 'lowpass';
      lpL.Q.value = lpR.Q.value = 0.5;
      lpL.frequency.value = lowL;
      lpR.frequency.value = lowR;
      node.connect(up);
      up.connect(split);
      split.connect(chL, 0);
      split.connect(chR, 1);
      chL.connect(lpL).connect(merge, 0, 0);
      chR.connect(lpR).connect(merge, 0, 1);
      const gain = ctx.createGain();
      gain.gain.value = 0;
      merge.connect(gain);
      gain.connect(this.voiceBus);   // こもらせない
      s = { el, node, gain, chL, chR, lpL, lpR, left, right, lowL, lowR, level: 0 };
      this.streams.set(id, s);
    }
    if (s.level <= 0) {
      window.clearTimeout(s.pauseTimer);
      if (s.off) { s.gain.connect(this.voiceBus); s.off = false; }
      const el = s.el;
      const begin = () => {
        if (Number.isFinite(el.duration) && el.duration > 10) el.currentTime = Math.random() * (el.duration - 10);
        void el.play().catch(() => {});
      };
      if (el.readyState >= 1) begin();
      else el.addEventListener('loadedmetadata', begin, { once: true });
    }
    if (Math.abs(s.left - left) > 0.001) { ramp(s.chL.gain, left); s.left = left; }
    if (Math.abs(s.right - right) > 0.001) { ramp(s.chR.gain, right); s.right = right; }
    // こもり：周波数は、なめらかに（指数的に近づける。ramp だと、こもりが急に抜けて聞こえる）
    if (Math.abs(s.lowL - lowL) > 1) { s.lpL.frequency.setTargetAtTime(lowL, ctx.currentTime, fadeSec / 3); s.lowL = lowL; }
    if (Math.abs(s.lowR - lowR) > 1) { s.lpR.frequency.setTargetAtTime(lowR, ctx.currentTime, fadeSec / 3); s.lowR = lowR; }
    if (Math.abs(s.level - level) > 0.001) ramp(s.gain.gain, level);
    s.level = level;
  }

  stopVoice(voice) {
    if (!voice) return;
    const now = this.ctx.currentTime;
    try {
      voice.voiceGain.gain.cancelScheduledValues(now);
      voice.voiceGain.gain.setTargetAtTime(0, now, 0.035);   // 古い音を止めるときも、すっと消す（プツッと切れない）
      for (const src of voice.sources) src.stop(now + 0.25);
    } catch (error) {
      // すでに止まっている音は無視する
    }
    window.setTimeout(() => this.disconnectVoice(voice), 330);
  }

  releaseVoice(voice) {
    const i = this.voices.indexOf(voice);
    if (i >= 0) this.voices.splice(i, 1);
    this.disconnectVoice(voice);
  }

  disconnectVoice(voice) {
    voice.voiceGain.disconnect();
    for (const n of voice.extra) n.disconnect();
  }
}
