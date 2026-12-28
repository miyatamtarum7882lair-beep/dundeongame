// File: src/core/synth/tactics.js
// 合成音（core/enemySynth.js）：運ぶ・鈴・声真似などの手と、足りなかった音
import { noise, tone, heartbeat, chime, syllables, slosh, bubble, hum } from '../synthParts.js';
import { roomTail, coinClink } from './parts.js';

export const TACTICS_SYNTH = {
  // ---- 2026-11-30：新しい手（combatTactics.js）----
  // 抱え上げられる：ふわっと浮く息と、布のこすれ、どくん
  carryLift(rig) {
    noise(rig, { filter: 'bandpass', f0: 700, f1: 1500, q: 1.2, dur: 0.35, gain: 0.08, attack: 0.1 });
    tone(rig, { type: 'sine', f0: 220, f1: 330, dur: 0.3, gain: 0.05, attack: 0.08 });
    heartbeat(rig, { start: 0.2, gain: 0.35 });
  },
  // 鈴をつけられた：かちっと留まる音と、ちりりん
  bellAttach(rig) {
    noise(rig, { filter: 'highpass', f0: 3200, f1: 2400, q: 1, dur: 0.03, gain: 0.1, attack: 0.001 });
    for (let i = 0; i < 3; i++) chime(rig, { f: 2637, start: 0.05 + 0.09 * i, dur: 0.5, gain: 0.05 - 0.01 * i, bright: 1.6 });
  },
  // 歩くたびの鈴：ちりん
  heroBell(rig) {
    chime(rig, { f: 2637 * (0.97 + 0.06 * Math.random()), dur: 0.45, gain: 0.05, bright: 1.6 });
    chime(rig, { f: 3520, start: 0.04, dur: 0.3, gain: 0.025, bright: 1.4 });
  },
  // 声真似：遠くから「たすけて」と聞こえる、か細い声（囁きの音節を高めに）
  mimicCall(rig) {
    syllables(rig, { count: 4, gap: 0.13, f0: 2300, spread: 500, q: 4, gain: 0.12 });
    hum(rig, { start: 0.05, dur: 0.52, f: 330, bend: 0.9, gain: 0.05, shape: 'a', breathy: 0.8 });   // 2026-12-29：合成音をやめて、口の形のある声に
  },
  // 包囲された：まわりから、ひたひたと寄る足音と、低い不協和
  surroundSting(rig) {
    for (let i = 0; i < 4; i++) noise(rig, { filter: 'highpass', f0: 2400, f1: 1600, q: 1, start: 0.07 * i, dur: 0.03, gain: 0.06, attack: 0.001 });
    tone(rig, { type: 'sawtooth', f0: 98, f1: 92, start: 0.1, dur: 0.6, gain: 0.05, attack: 0.05 });
    tone(rig, { type: 'sawtooth', f0: 104, f1: 98, start: 0.1, dur: 0.6, gain: 0.04, attack: 0.05 });
    heartbeat(rig, { start: 0.2, gain: 0.4 });
  },
  // 限界に入った（2026-12-01）：底が抜けるような低い落下・速い二つの鼓動・高い耳鳴り
  limitEnter(rig) {
    tone(rig, { type: 'sine', f0: 220, f1: 55, dur: 0.9, gain: 0.08, attack: 0.01 });
    tone(rig, { type: 'sawtooth', f0: 110, f1: 52, dur: 1.0, gain: 0.03, attack: 0.02 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 120, q: 1, dur: 0.7, gain: 0.12, attack: 0.01 });
    for (let i = 0; i < 4; i++) heartbeat(rig, { start: 0.15 + 0.32 * i, gain: 0.45 - 0.06 * i });
    tone(rig, { type: 'sine', f0: 3520, f1: 3400, start: 0.3, dur: 1.4, gain: 0.012, attack: 0.4 });
    chime(rig, { f: 1245, start: 0.5, dur: 1.0, gain: 0.04, bright: 1.1 });
  },
  // 封印（2026-12-01）：じゃらじゃらと鎖が巻きつき、重い錠が「がちゃん」と下りる。最後に、低く濁った鈴
  sealLock(rig) {
    for (let i = 0; i < 7; i++) noise(rig, { filter: 'bandpass', f0: 3200 + 400 * (i % 3), f1: 2200, q: 6, start: 0.04 * i + 0.01 * Math.random(), dur: 0.035, gain: 0.07, attack: 0.001 });
    for (let i = 0; i < 4; i++) coinClink(rig, { start: 0.03 + 0.06 * i, gain: 0.05 });
    tone(rig, { type: 'sine', f0: 130, f1: 48, start: 0.42, dur: 0.35, gain: 0.12, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 1400, f1: 200, q: 1, start: 0.42, dur: 0.18, gain: 0.16, attack: 0.002 });
    noise(rig, { filter: 'highpass', f0: 4200, f1: 3000, q: 1, start: 0.5, dur: 0.02, gain: 0.12, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 466, f1: 460, start: 0.55, dur: 0.9, gain: 0.03, attack: 0.01 });
    tone(rig, { type: 'triangle', f0: 494, f1: 490, start: 0.55, dur: 0.9, gain: 0.025, attack: 0.01 });
    roomTail(rig, 0.4, 0.04, 0.2);
  },
  // 結界（2026-12-01）：光の壁が立ちのぼる「ふぃぃん」と、上っていく鈴、最後に澄んだ「きぃん」（params.pre：構えの前触れ。短く小さく）
  barrierRise(rig) {
    const pre = rig.params?.pre ? 0.5 : 1;
    noise(rig, { filter: 'bandpass', f0: 700, f1: 3600, q: 1.6, dur: 0.6 * pre, gain: 0.1, attack: 0.3 * pre });   // 2026-12-29：せり上がる合成音をやめて、張っていく空気に
    noise(rig, { filter: 'lowpass', f0: 200, f1: 700, q: 1.6, dur: 0.6 * pre, gain: 0.12, attack: 0.4 * pre });
    if (pre >= 1) {
      chime(rig, { f: 2637, start: 0.55, dur: 1.4, gain: 0.05, bright: 1.8 });
    }
    roomTail(rig, 0.5, 0.03, 0.25);
  },
  // おねだり：甘くすがる、上ずった鈴と、短い息（主人公は話さないので、声は出さない）
  begPlead(rig) {
    noise(rig, { filter: 'bandpass', f0: 1200, f1: 1800, q: 2, dur: 0.18, gain: 0.05, attack: 0.04 });
    chime(rig, { f: 1047, start: 0.05, dur: 0.5, gain: 0.05, bright: 1.2 });
    chime(rig, { f: 1319, start: 0.16, dur: 0.6, gain: 0.05, bright: 1.2 });
    chime(rig, { f: 1760, start: 0.28, dur: 0.8, gain: 0.045, bright: 1.3 });
    heartbeat(rig, { start: 0.1, gain: 0.3 });
  },
  // 溜め（2026-11-30）：params.sec かけて上がっていくうなり・速くなる鼓動・最後に甘い鈴（big：必殺の溜め。低い和音も）
  chargeRise(rig) {
    const sec = Math.max(0.6, Math.min(3, rig.params?.sec ?? 1.2));
    const big = rig.params?.big ? 1 : 0;
    // 2026-12-29：せり上がる合成音をやめて、低い空気のうねりと、吸いこまれる風に
    noise(rig, { filter: 'lowpass', f0: 130, f1: 520, q: 1.8, dur: sec, gain: 0.16 + 0.06 * big, attack: sec * 0.85 });
    noise(rig, { filter: 'bandpass', f0: 500, f1: 2800, q: 1.5, dur: sec, gain: 0.075, attack: sec * 0.9 });
    const n = Math.max(2, Math.round(sec / 0.3));
    for (let i = 0; i < n; i++) heartbeat(rig, { start: sec * (1 - Math.pow(1 - i / n, 1.6)), gain: 0.2 + 0.2 * (i / n) });
    chime(rig, { f: 1568, start: sec - 0.05, dur: 0.6, gain: 0.05, bright: 1.2 });
    if (big) { tone(rig, { type: 'sawtooth', f0: 55, f1: 55, dur: sec, gain: 0.04, attack: sec * 0.5 }); chime(rig, { f: 2093, start: sec, dur: 0.8, gain: 0.05, bright: 1.3 }); }
  },
  // 感覚共有がつながった（2026-11-30）：糸がぴんと張る高い響き・重なる二つの鼓動・甘い鈴
  senseLink(rig) {
    tone(rig, { type: 'sine', f0: 1760, f1: 1980, dur: 0.5, gain: 0.05, attack: 0.01 });
    tone(rig, { type: 'triangle', f0: 880, f1: 990, start: 0.02, dur: 0.6, gain: 0.04, attack: 0.02 });
    heartbeat(rig, { start: 0.12, gain: 0.35 });
    heartbeat(rig, { start: 0.26, gain: 0.25 });
    chime(rig, { f: 1319, start: 0.18, dur: 0.7, gain: 0.05, bright: 1.1 });
  },
  // 感覚共有がほどけた：糸がぷつっと切れて、響きが下がって消える
  senseBreak(rig) {
    noise(rig, { filter: 'highpass', f0: 3000, f1: 2200, q: 1, dur: 0.025, gain: 0.08, attack: 0.001 });
    tone(rig, { type: 'sine', f0: 1320, f1: 520, start: 0.02, dur: 0.4, gain: 0.05, attack: 0.005 });
  },
  // ---- 2026-11-29：足りなかった音 ----
  // まき散らされた主人公が、びくっと身をすくめる：体が震える低いこもり・短い息の詰まり・鼓動 1 回（主人公は話さないので、声は出さない）
  heroFlinch(rig) {
    noise(rig, { filter: 'lowpass', f0: 260, f1: 120, q: 1.2, dur: 0.18, gain: 0.18, attack: 0.004 });
    noise(rig, { filter: 'bandpass', f0: 1400, f1: 900, q: 2, start: 0.02, dur: 0.09, gain: 0.05, attack: 0.03 });   // 息が詰まる
    heartbeat(rig, { start: 0.08, gain: 0.32 });
  },
  // 雫が床に落ちた（落ちたマスで。params.size 1〜4：大きいほど重く・泡が多い）
  spillSplat(rig) {
    const k = Math.max(0, Math.min(1, ((rig.params?.size ?? 1) - 1) / 3));
    noise(rig, { filter: 'lowpass', f0: 1500 - 400 * k, f1: 180, q: 0.9, dur: 0.1 + 0.08 * k, gain: 0.18 + 0.12 * k, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 1100, q: 1.3, dur: 0.035, gain: 0.07, attack: 0.001 });   // ぴちゃ
    tone(rig, { type: 'sine', f0: 110 - 20 * k, f1: 60, dur: 0.08 + 0.05 * k, gain: 0.06 + 0.08 * k, attack: 0.003 });
    slosh(rig, { start: 0.005, dur: 0.18 + 0.12 * k, count: 5 + Math.round(8 * k), lo: 260, hi: 1800, gain: 0.05 + 0.02 * k, dense: 0.9 });
  },
  // こぼれ連鎖が伸びた：粘る泡のあとに、ぽ、ぽ、ぽっ（連鎖が長いほど、多く・大きな鼓動で）
  spillChain(rig) {
    const n = Math.max(2, Math.min(7, rig.params?.n ?? 2));
    slosh(rig, { dur: 0.16, count: 6, lo: 400, hi: 1600, gain: 0.05, dense: 0.5 });
    for (let i = 0; i < Math.min(4, n); i++) bubble(rig, { start: 0.08 + 0.07 * i, f: 300 + 25 * n, rise: 2.2, dur: 0.06, gain: 0.13 });   // ぽ、ぽ、ぽっ（続いた数だけ）
    heartbeat(rig, { start: 0.05, gain: 0.25 + 0.04 * n });
  },
  // みんなが、こぼれへ寄っていく：くすくす笑う息と、近づくヒールの気配、ぬちゅっ
  collectStir(rig) {
    syllables(rig, { count: 4, gap: 0.08, f0: 3000, spread: 900, gain: 0.06 });
    for (let i = 0; i < 3; i++) noise(rig, { filter: 'highpass', f0: 2600, f1: 1800, q: 1, start: 0.1 + 0.12 * i, dur: 0.03, gain: 0.07 - 0.015 * i, attack: 0.001 });
    slosh(rig, { start: 0.3, dur: 0.15, count: 5, lo: 400, hi: 1500, gain: 0.04 });
  }
};
