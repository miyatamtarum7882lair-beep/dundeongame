// File: src/core/visceralSynth.js
// 2026-12-02：生々しい音（よく鳴る音を作り直し）。audio.js の SYNTH の、いちばん最後に重ねる（同じ名前は、こちらが勝つ）
//   ねらい：本物の録音の粒（core/grainBank.js：キス・唇・吸い付き）を芯にして、合成の層は支えに回す。
//     ・唾・唇・吸い付き：録音の粒（ちゅ・ぴちゃ・ちゅうう）
//     ・喉：舌が離れる「く」→ 喉が持ち上がって落ちる「ごく」→ 喉の奥へ流れていく液（低い粒）
//     ・肉：唇の音を、ずっと低く落とすと、柔らかい肉が押しつぶされる粘りになる（むにゅ・ぐちゅ）
//     ・息・小さな声（ん……♡）：synthParts.breath・hum。声は小さく、息っぽく（前に出すぎない）
//   耳元で鳴ると（core/spatial3d.js の near）、近接効果と息の細部で、さらに近く聞こえる
import { tone, noise, heartbeat, bubble, slosh, smack, chime, breath, hum, grains, suckReal } from './synthParts.js';
import { jit, wetBits, skinHit, roomTail, munyu, chupo, dosun, gyuu, dochu, shiko } from './enemySynth.js';
import { GIRL_ATTACK_SYNTH as GA } from './girlAttackSynth.js';
import { ENEMY_SYNTH as ES } from './enemySynth.js';

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const ATTR_PITCH = { mouth: 1.12, bust: 0.82, hip: 0.7, foot: 1.0, hand: 1.25, thigh: 0.9, all: 1 };

/**
 * 飲み込む（ごくっ）。t：始まり・g：大きさ・k：量（0〜1。多いほど低く長く）
 *   ① 舌が上あごから離れる、湿った「く」 ② 喉が持ち上がる圧（帯域が下がる）と、低い押し下げ ③ 液が喉を流れていく粒 ④ 喉の奥の小さな「っ」
 */
export function gulpReal(rig, { start = 0, g = 1, k = 0.5 } = {}) {
  const t = start;
  grains(rig, { src: 'kiss', start: t, dur: 0.005, count: 1, len: [0.035, 0.055], rate: [0.62, 0.78], gain: 0.22 * g, filter: 'bandpass', f: 1300, q: 0.9 });   // ①く
  noise(rig, { filter: 'bandpass', f0: jit(950 - 200 * k), f1: 240, q: 5.5, start: t + 0.03, dur: 0.13 + 0.05 * k, gain: 0.3 * g, attack: 0.012 });   // ②喉の共鳴が沈む
  tone(rig, { type: 'sine', f0: jit(118 - 20 * k), f1: 52, start: t + 0.04, dur: 0.15 + 0.05 * k, gain: 0.34 * g, attack: 0.006 });
  grains(rig, { src: 'kiss', start: t + 0.05, dur: 0.1, count: 2 + Math.round(2 * k), len: [0.04, 0.07], rate: [0.36, 0.5], gain: 0.2 * g, filter: 'lowpass', f: 900, q: 0.8 });   // ③液が流れる
  slosh(rig, { start: t + 0.05, dur: 0.1, count: 4, lo: 160, hi: 650, gain: 0.05 * g, dense: 0.5 });
  noise(rig, { filter: 'bandpass', f0: 1100, f1: 650, q: 4, start: t + 0.17 + 0.04 * k, dur: 0.035, gain: 0.1 * g, attack: 0.003 });   // ④っ
  noise(rig, { filter: 'lowpass', f0: 260, f1: 80, q: 1, start: t + 0.18, dur: 0.2 + 0.1 * k, gain: 0.1 * g, attack: 0.02 });
}

/** 柔らかい肉が押しつぶされる粘り（唇の粒を低く）。s：柔らかさ */
function fleshSquelch(rig, { start = 0, dur = 0.2, s = 0.5, gain = 0.16, pitch = 1 } = {}) {
  grains(rig, { src: 'kiss', start, dur, count: 2 + Math.round(3 * s), len: [0.05, 0.1], rate: [0.3 * pitch, 0.5 * pitch], gain, filter: 'lowpass', f: 1200 * pitch, q: 0.8 });
  grains(rig, { src: 'smack', start: start + dur * 0.6, dur: 0.01, count: 1, len: [0.06, 0.1], rate: [0.4 * pitch, 0.55 * pitch], gain: gain * 0.9, filter: 'lowpass', f: 1600 * pitch, q: 0.7 });
}

/** 女の子の、満足した小さな声（ときどき）。chance：鳴らす確率 */
function pleasedHum(rig, { start = 0, gain = 0.03, chance = 0.4, shape = 'n' } = {}) {
  if (Math.random() >= chance) return;
  hum(rig, { start, dur: 0.32 + 0.15 * Math.random(), f: jit(250, 0.08), bend: 0.9 + 0.08 * Math.random(), gain, shape, breathy: 0.7 });
}

export const VISCERAL_SYNTH = {
  // ---- 仲間（僧侶ちゃん・魔法使いちゃん）が捕まって吸われている（2026-12-03）：息と、小さな声 ----
  //   params：k 吸われた割合（0〜1。上がるほど速く・高く・大きく）・voice 'priest'（やわらかく低め）| 'mage'（高めで、とがった）| 'monk'（明るく、まんなか）・kind 'pant' 息づかい | 'moan' 声 | 'gasp' 息をのむ
  companionMoan(rig) {
    const k = clamp01(rig.params?.k ?? 0);
    const mage = rig.params?.voice === 'mage';
    const kind = rig.params?.kind ?? 'pant';
    const base = (mage ? 360 : rig.params?.voice === 'monk' ? 335 : 305) * (1 + 0.16 * k) * jit(1, 0.04);   // 武闘家ちゃん（2026-12-04）：明るく、まんなか
    if (kind === 'gasp') {
      breath(rig, { dur: 0.16, gain: 0.07 + 0.03 * k, inhale: true, mouth: 0.7 });
      hum(rig, { start: 0.14, dur: 0.22 + 0.12 * k, f: base * 1.18, bend: 0.86, gain: 0.05 + 0.03 * k, shape: 'a', breathy: 0.8 });
      breath(rig, { start: 0.4 + 0.1 * k, dur: 0.35, gain: 0.05, mouth: 0.4 });
      return;
    }
    if (kind === 'moan') {
      breath(rig, { dur: 0.12, gain: 0.04 + 0.02 * k, inhale: true, mouth: 0.5 });
      const d = 0.45 + 0.45 * k;
      hum(rig, { start: 0.1, dur: d, f: base, bend: 0.8 - 0.08 * k, gain: 0.045 + 0.035 * k, shape: k > 0.5 ? 'a' : 'u', breathy: 0.75 });
      if (k > 0.45) hum(rig, { start: 0.12 + d * 0.55, dur: d * 0.6, f: base * 1.07, bend: 0.84, gain: 0.025 + 0.02 * k, shape: 'a', breathy: 0.9 });   // ふるえる尾
      breath(rig, { start: 0.12 + d, dur: 0.3, gain: 0.04 + 0.02 * k, mouth: 0.3 });
      return;
    }
    // 息づかい：はぁ、はぁ……（吸われるほど、速く・浅く。ときどき声がもれる）
    const n = 2 + Math.round(3 * k);
    const gap = 0.36 - 0.15 * k;
    for (let i = 0; i < n; i++) {
      const t = i * gap * jit(1, 0.1);
      breath(rig, { start: t, dur: gap * 0.4, gain: 0.04 + 0.02 * k, inhale: true, mouth: 0.6 });
      breath(rig, { start: t + gap * 0.42, dur: gap * 0.55, gain: 0.05 + 0.03 * k, mouth: 0.45 });
      if (Math.random() < 0.15 + 0.55 * k) hum(rig, { start: t + gap * 0.45, dur: gap * 0.5, f: base * jit(1, 0.05), bend: 0.88, gain: 0.02 + 0.025 * k, shape: 'n', breathy: 0.9 });
    }
  },

  // ---- キス（技の音）：本物の唇の音を芯に ----
  kiss(rig) {
    const p = clamp01(rig.params?.progress ?? 0);
    breath(rig, { dur: 0.12, gain: 0.04, mouth: 0.2 });   // 鼻からの息が、かかる
    const real = grains(rig, { src: 'kiss', start: 0.08, dur: 0.01, count: 1, len: [0.13, 0.18], rate: [0.92, 1.1], gain: 0.26 + 0.06 * p });
    if (!real) noise(rig, { filter: 'bandpass', f0: jit(650), f1: jit(1350), q: 6, start: 0.08, dur: 0.09 + 0.04 * p, gain: 0.13, attack: 0.05 });
    wetBits(rig, { start: 0.08, dur: 0.1 + 0.05 * p, count: 3 + Math.round(4 * p), lo: 900, hi: 3000, q: 16, gain: 0.05 });
    smack(rig, { start: 0.18 + 0.04 * p, gain: 0.2, pitch: jit(1, 0.06) });
    if (p > 0.4 || Math.random() < 0.4) breath(rig, { start: 0.28 + 0.04 * p, dur: 0.24, gain: 0.03, mouth: 0.15 });
    if (p > 0.6) pleasedHum(rig, { start: 0.36, gain: 0.022, chance: 0.35 });
  },

  // ---- 冒険者が吸われている（リアルタイム）：本物の吸い付きが芯。部位の質感・激しさ k ----
  npcSuck(rig) {
    const attr = rig.params?.attr ?? 'all';
    const k = clamp01(rig.params?.k ?? 0);
    const pitch = (ATTR_PITCH[attr] ?? 1) * (0.85 + 0.15 * Math.random());
    const len = 0.22 + 0.1 * (1 - k);
    const real = suckReal(rig, { dur: len, gain: 0.3 + 0.2 * k, s: k, pitch });
    if (!real) noise(rig, { filter: 'bandpass', f0: 380 * pitch, f1: (900 + 600 * k) * pitch, q: 5, dur: len, gain: 0.2, attack: len * 0.5 });
    if (attr === 'bust' || attr === 'hip' || attr === 'thigh') fleshSquelch(rig, { start: 0.04, dur: len, s: 0.4 + 0.5 * k, gain: 0.1 + 0.06 * k, pitch: ATTR_PITCH[attr] });
    if (attr === 'foot') grains(rig, { src: 'smack', start: len * 0.7, dur: 0.01, count: 1, len: [0.05, 0.08], rate: [0.5, 0.6], gain: 0.12 + 0.06 * k, filter: 'lowpass', f: 1500, q: 0.7 });
    if (attr === 'mouth' && Math.random() < 0.5 + 0.4 * k) smack(rig, { start: len, gain: 0.12 + 0.06 * k, pitch: 0.95 });
    if (attr === 'hand') shikoLite(rig, len * 0.5, 0.06 + 0.04 * k);
    noise(rig, { filter: 'lowpass', f0: 300 * pitch, f1: 140, q: 1.2, dur: len, gain: 0.14 + 0.08 * k, attack: len * 0.3 });   // こもった重み
  },

  // ---- 冒険者から、まとめて吸い込まれた：ごくっ（喉）・満足した小さな声・鼓動 ----
  npcGulp(rig) {
    const k = clamp01(rig.params?.k ?? 0);
    suckReal(rig, { dur: 0.14, gain: 0.08 + 0.04 * k, s: 0.5, pitch: 0.9 });
    gulpReal(rig, { start: 0.12, g: 0.85 + 0.3 * k, k });
    pleasedHum(rig, { start: 0.5, gain: 0.02 + 0.015 * k, chance: 0.25 + 0.4 * k });
    heartbeat(rig, { start: 0.52, gain: 0.25 + 0.2 * k });
  },

  // ---- 拘束中の吸い付き（バキュームキス）：吸い上げ → ちゅぽ ----
  bindSuck(rig) {
    const real = suckReal(rig, { dur: 0.2, gain: 0.12, s: 0.6 });
    if (!real) noise(rig, { filter: 'bandpass', f0: 600, f1: 1800, q: 5, dur: 0.22, gain: 0.22, attack: 0.12 });
    smack(rig, { start: 0.2, gain: 0.16, pitch: 0.85 });
    noise(rig, { filter: 'lowpass', f0: 500, f1: 200, start: 0.2, dur: 0.06, gain: 0.12, attack: 0.003 });
  },

  // ---- のしかかる重み：柔らかい肉が、ずしっと押しつぶして、粘る ----
  bindHeavy(rig) {
    ES.bindHeavy(rig);
    fleshSquelch(rig, { start: 0.04, dur: 0.3, s: 0.8, gain: 0.16, pitch: 0.8 });
  },

  // ---- 吸われる（部位ごとのぐにっ）：専用の音のない部位も、肉の粘りを ----
  expSquish(rig) {
    ES.expSquish(rig);
    const a = rig.params?.attr;
    if (!a || a === 'all') fleshSquelch(rig, { start: 0.02, dur: 0.18, s: clamp01(rig.params?.soft ?? 0.5), gain: 0.13 });
  },

  // ---- 経験値が漏れ出る：くちゅ・ぴゅっ（本物の湿りを足す） ----
  expLeak(rig) {
    ES.expLeak(rig);
    const k = clamp01(rig.params?.k ?? 0.5);
    grains(rig, { src: 'kiss', start: 0, dur: 0.25, count: 3 + Math.round(3 * k), len: [0.025, 0.05], rate: [0.6, 0.95], gain: 0.16 + 0.06 * k, filter: 'bandpass', f: 1100, q: 0.8 });
  },

  // ---- 雫が床に落ちた：ぴちゃっ（本物の湿りの粒は slosh の中に） ----
  spillSplat(rig) {
    ES.spillSplat(rig);
    const k = clamp01(((rig.params?.size ?? 1) - 1) / 3);
    grains(rig, { src: 'smack', start: 0.002, dur: 0.01, count: 1, len: [0.05, 0.08], rate: [0.55 - 0.15 * k, 0.75 - 0.15 * k], gain: 0.14 + 0.08 * k, filter: 'lowpass', f: 2200, q: 0.7 });
  },

  // ---- 拾ったこぼれを、女の子が飲み込む：ちゅるっ → ゴクッ（大きいほど、何度も） ----
  spillGulp(rig) {
    const size = Math.max(1, Math.min(4, rig.params?.size ?? 1));
    const k = Math.min(1, (size - 1) / 2);
    const slurp = suckReal(rig, { dur: 0.1 + 0.04 * size, gain: 0.08 + 0.02 * size, s: 0.4, pitch: 1.05 });   // ちゅるっ（口に含む）
    if (!slurp) noise(rig, { filter: 'bandpass', f0: 700, f1: 1600, q: 6, dur: 0.1 + 0.04 * size, gain: 0.08 + 0.03 * size, attack: 0.03 });
    const t0 = 0.1 + 0.03 * size;
    gulpReal(rig, { start: t0, g: 0.8 + 0.2 * k, k });
    if (size >= 3) gulpReal(rig, { start: t0 + 0.42, g: 0.85, k });
    if (size >= 4) gulpReal(rig, { start: t0 + 0.8, g: 1, k: 1 });
    if (rig.params?.web) [1175, 880, 659].forEach((f, i) => chime(rig, { f, start: 0.5 + 0.1 * i, dur: 0.7, gain: 0.05 }));
    else pleasedHum(rig, { start: t0 + 0.32 + (size >= 3 ? 0.42 : 0), gain: 0.02, chance: 0.3 });
  },

  // ---- 絞りのひと押し・最後のドレイン：喉が何度も鳴る ----
  drainGulp(rig) {
    suckReal(rig, { dur: 0.16, gain: 0.1, s: 0.7 });
    gulpReal(rig, { start: 0.1, g: 1, k: 0.6 });
  },
  megaDrain(rig) {
    // 吸い上げのうねり（本物の吸い付きを長く）＋ 低いうねり
    suckReal(rig, { dur: 1.4, gain: 0.12, s: 0.9, pitch: 0.92 });
    noise(rig, { filter: 'lowpass', f0: 400, f1: 900, q: 1.2, dur: 1.6, gain: 0.18, attack: 0.3 });
    const gulps = [0.2, 0.55, 0.85, 1.1, 1.3, 1.46];
    gulps.forEach((t, i) => gulpReal(rig, { start: t, g: 0.75 + 0.05 * i, k: 0.4 + 0.1 * i }));
    tone(rig, { type: 'sine', f0: 70, f1: 30, start: 1.7, dur: 0.7, gain: 0.45, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 1200, f1: 120, q: 1, start: 1.7, dur: 0.6, gain: 0.28, attack: 0.004 });
    hum(rig, { start: 1.75, dur: 0.6, f: 240, bend: 0.86, gain: 0.03, shape: 'u', breathy: 0.8 });   // ふぅ……ん♡
    [784, 622, 523, 392].forEach((f, i) => chime(rig, { f, start: 1.85 + i * 0.12, dur: 1.2, gain: 0.05, bright: 1.1 }));
    heartbeat(rig, { start: 2.0, gain: 0.55 });
  },

  // ---- 深いキス：吸いついて離さない（本物の吸い付き・最後に大きくちゅぽっ・満足の息） ----
  deepDrainKiss(rig) {
    GA.deepDrainKiss(rig);
    suckReal(rig, { start: 0.62, dur: 0.38, gain: 0.1, s: 0.9 });
    breath(rig, { start: 1.08, dur: 0.35, gain: 0.035, mouth: 0.3 });
    pleasedHum(rig, { start: 1.15, gain: 0.026, chance: 0.6 });
  },

  // ---- 胸で包んで吸う：重み・こもり・肉の粘り ----
  pafuDrain(rig) {
    GA.pafuDrain(rig);
    fleshSquelch(rig, { start: 0.14, dur: 0.35, s: 0.8, gain: 0.15, pitch: 0.85 });
  },

  // ---- 背後から：耳元に、ふぅっと息がかかってから、のしかかる ----
  backAttack(rig) {
    breath(rig, { dur: 0.32, gain: 0.08, inhale: false, mouth: 0.4 });
    tone(rig, { type: 'triangle', f0: 82, f1: 40, start: 0.3, dur: 0.4, gain: 0.42, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 150, start: 0.3, dur: 0.3, gain: 0.26, attack: 0.004 });
    fleshSquelch(rig, { start: 0.3, dur: 0.2, s: 0.7, gain: 0.12, pitch: 0.85 });
    heartbeat(rig, { start: 0.55, gain: 0.45 });
  },

  // ---- 絶頂の脈：湿った圧が、どくどくと（本物の粘りを足す） ----
  climaxPulse(rig) {
    const p = rig.params?.progress ?? 0;
    tone(rig, { f0: 100 + 80 * p, f1: 40, dur: 0.35, gain: 0.3 + 0.15 * p, attack: 0.005 });
    noise(rig, { f0: 600 + 1200 * p, q: 2, dur: 0.3, gain: 0.16, attack: 0.02 });
    fleshSquelch(rig, { start: 0.01, dur: 0.22, s: 0.6 + 0.4 * p, gain: 0.12 + 0.06 * p, pitch: 0.9 });
    grains(rig, { src: 'suck', at: 'active', start: 0.02, dur: 0.18, count: 2, len: [0.08, 0.12], rate: [0.7, 0.85], gain: 0.08 + 0.05 * p });
  }
};

// ---- 絶頂のドレイン 1 回ごと（2026-12-04。battle/combatClimaxDrain.js）：部位ごとの「当たり」→ 経験値が吸い出される流れ → その子が飲みこむ ----
//   params：big（0〜1。吸われた多さ。大きいほど長く・重く）
/** 吸い出される流れ：主人公から抜けていく、引っぱられる湿った吸い上げ（帯域が上がっていく） */
function drainFlow(rig, { start = 0, dur = 0.3, g = 1 } = {}) {
  noise(rig, { filter: 'bandpass', f0: jit(320), f1: jit(1500), q: 3.5, start, dur, gain: 0.12 * g, attack: dur * 0.5 });
  grains(rig, { src: 'suck', at: 'active', start, dur, count: 2, len: [0.08, 0.13], rate: [0.62, 0.8], gain: 0.07 * g });
  slosh(rig, { start: start + dur * 0.3, dur: dur * 0.7, count: 3, lo: 300, hi: 900, gain: 0.04 * g, dense: 0.5 });
}
const drainBig = (rig) => clamp01(rig.params?.big ?? 0.5);

Object.assign(VISCERAL_SYNTH, {
  // 口：じゅるるっと吸い上げ → ちゅぽっと離す → ごくっ
  climaxDrainSuck(rig) {
    const b = drainBig(rig);
    const L = 0.26 + 0.22 * b;
    if (!suckReal(rig, { dur: L, gain: 0.11 + 0.04 * b, s: 0.8, pitch: 1.05 })) noise(rig, { filter: 'bandpass', f0: 600, f1: 1700, q: 6, dur: L, gain: 0.12, attack: L * 0.6 });
    drainFlow(rig, { start: 0.04, dur: L, g: 0.8 });
    grains(rig, { src: 'smack', start: L, dur: 0.005, count: 1, len: [0.05, 0.08], rate: [0.9, 1.05], gain: 0.2, filter: 'bandpass', f: 1500, q: 0.8 });   // ちゅぽっ
    gulpReal(rig, { start: L + 0.08, g: 0.75 + 0.25 * b, k: b });
    pleasedHum(rig, { start: L + 0.4, gain: 0.022, chance: 0.35 });
  },
  // 胸：むにゅうっと沈める → 谷間の粘り → 搾り出される流れ
  climaxDrainSmother(rig) {
    const b = drainBig(rig);
    munyu(rig, 0.5 + 0.5 * b);
    fleshSquelch(rig, { start: 0.1, dur: 0.3, s: 0.9, gain: 0.14 + 0.04 * b, pitch: 0.8 });
    drainFlow(rig, { start: 0.18, dur: 0.3 + 0.15 * b, g: 0.85 });
    gulpReal(rig, { start: 0.5 + 0.12 * b, g: 0.6 + 0.2 * b, k: 0.4 + 0.4 * b });
  },
  // 尻：どすんっと打ちつけ → 弾む肉 → 押し出される流れ → 鼓動
  climaxDrainPound(rig) {
    const b = drainBig(rig);
    dosun(rig, 0.5 + 0.5 * b);
    skinHit(rig, { start: 0.2, gain: 0.18 + 0.08 * b, body: 1.2, bright: 0.9 });   // ぱんっ（跳ね返り）
    fleshSquelch(rig, { start: 0.05, dur: 0.22, s: 0.8, gain: 0.13, pitch: 0.7 });
    drainFlow(rig, { start: 0.14, dur: 0.28 + 0.12 * b, g: 0.9 });
    heartbeat(rig, { start: 0.42, gain: 0.3 + 0.2 * b });
  },
  // 足：ぎゅうっと踏む → ぐりぐり擦りつけ → 床へ搾り出される
  climaxDrainGrind(rig) {
    const b = drainBig(rig);
    gyuu(rig, 0.5 + 0.5 * b);
    const n = 3 + Math.round(2 * b);
    for (let i = 0; i < n; i++) {
      const t = 0.08 + i * 0.09;
      noise(rig, { filter: 'bandpass', f0: jit(700), f1: jit(420), q: 2.2, start: t, dur: 0.07, gain: 0.07 + 0.02 * b, attack: 0.02 });   // すり、すり
      if (i % 2) fleshSquelch(rig, { start: t, dur: 0.08, s: 0.5, gain: 0.08, pitch: 0.75 });
    }
    drainFlow(rig, { start: 0.12, dur: 0.3 + 0.1 * b, g: 0.75 });
    wetBits(rig, { start: 0.1 + n * 0.09, dur: 0.14, count: 5, lo: 400, hi: 1500, gain: 0.07 });   // ぴゅっ（床へ）
  },
  // 手：しこしこ（だんだん速く）→ さきっぽまで扱き上げる → ぴゅっ
  climaxDrainMilk(rig) {
    const b = drainBig(rig);
    const n = 3 + Math.round(2 * b);
    let t = 0;
    for (let i = 0; i < n; i++) { shikoLite(rig, t, 0.09 + 0.02 * b); t += Math.max(0.06, 0.13 - 0.015 * i); }
    drainFlow(rig, { start: t * 0.5, dur: t * 0.6 + 0.12, g: 0.85 });
    noise(rig, { filter: 'bandpass', f0: 900, f1: 2600, q: 4, start: t, dur: 0.08, gain: 0.12 + 0.04 * b, attack: 0.004 });   // ぴゅっ
    wetBits(rig, { start: t + 0.02, dur: 0.14, count: 5, lo: 700, hi: 2400, gain: 0.07 });
    pleasedHum(rig, { start: t + 0.2, gain: 0.02, chance: 0.3 });
  }
});

// ---- NPC が捕まっているあいだ（2026-12-04。ui/npcTurnBanner.js・battle/combatNpcRite.js） ----
//   params.k：0〜1（吸われた割合・儀式の進み）
Object.assign(VISCERAL_SYNTH, {
  // 時を刻む鼓動：ドッ・クン＋湿った吸い上げの粒（吸われるほど、粒が濃く高く）。迷っているあいだも、時間が進んでいるのを耳で
  npcTurnTick(rig) {
    const k = clamp01(rig.params?.k ?? 0);
    heartbeat(rig, { start: 0, gain: 0.34 + 0.2 * k });
    grains(rig, { src: 'suck', at: 'active', start: 0.05, dur: 0.12, count: 1 + Math.round(2 * k), len: [0.05, 0.09], rate: [0.7 + 0.2 * k, 0.85 + 0.25 * k], gain: 0.03 + 0.05 * k });
    if (k > 0.4) fleshSquelch(rig, { start: 0.2, dur: 0.12, s: 0.4 + 0.4 * k, gain: 0.04 + 0.05 * k, pitch: 0.9 + 0.2 * k });
  },
  // あなたの番：ふわっと上がる二音の鈴と、小さな「とくん」
  npcYourTurn(rig) {
    chime(rig, { f: 1319, start: 0, dur: 0.35, gain: 0.05, bright: 0.7 });
    chime(rig, { f: 1760, start: 0.08, dur: 0.45, gain: 0.05, bright: 0.7 });
    heartbeat(rig, { start: 0.02, gain: 0.16 });
  },
  // 捧げの儀式の鐘：低い鐘と、うなる倍音・ねばる水音（進むほど速く重なる）
  npcRiteBell(rig) {
    const k = clamp01(rig.params?.k ?? 0);
    tone(rig, { type: 'sine', f0: 196, f1: 192, dur: 1.6, gain: 0.12 + 0.06 * k, attack: 0.004 });
    tone(rig, { type: 'sine', f0: 466, f1: 460, dur: 1.1, gain: 0.05 + 0.03 * k, attack: 0.004 });
    tone(rig, { type: 'triangle', f0: 98, f1: 96, dur: 1.4, gain: 0.07, attack: 0.01 });
    chime(rig, { f: 784, start: 0.02, dur: 1.2, gain: 0.04, bright: 0.5 });
    if (k > 0.3) { chime(rig, { f: 196 * 1.5, start: 0.45, dur: 1.0, gain: 0.05 * k, bright: 0.4 }); slosh(rig, { start: 0.2, dur: 0.5, count: 5, lo: 200, hi: 800, gain: 0.03 + 0.03 * k, dense: 0.4 }); }
    heartbeat(rig, { start: 0.1, gain: 0.18 + 0.2 * k });
  },
  // 捧げられた：ずぶっと沈む鐘・吸い込まれる流れ・ごくっ（大きく、取り返しがつかない）
  npcRiteOffer(rig) {
    tone(rig, { type: 'sine', f0: 147, f1: 110, dur: 2.2, gain: 0.16, attack: 0.004 });
    tone(rig, { type: 'sine', f0: 349, f1: 330, dur: 1.6, gain: 0.06, attack: 0.004 });
    chime(rig, { f: 587, start: 0.02, dur: 1.6, gain: 0.05, bright: 0.4 });
    drainFlow(rig, { start: 0.15, dur: 0.6, g: 1.1 });
    fleshSquelch(rig, { start: 0.3, dur: 0.3, s: 0.9, gain: 0.14, pitch: 0.75 });
    gulpReal(rig, { start: 0.8, g: 1, k: 0.9 });
    noise(rig, { filter: 'lowpass', f0: 400, f1: 60, q: 0.8, start: 0.1, dur: 1.4, gain: 0.1, attack: 0.3 });
    heartbeat(rig, { start: 1.3, gain: 0.4 });
  }
});

// 手：しこっ（短く）
function shikoLite(rig, start, gain) {
  noise(rig, { filter: 'bandpass', f0: jit(1300), f1: jit(2400), q: 2.2, start, dur: 0.07, gain: gain * 0.9, attack: 0.02 });
  grains(rig, { src: 'kiss', start: start + 0.02, dur: 0.04, count: 1, len: [0.04, 0.06], rate: [0.62, 0.8], gain: gain * 1.4, filter: 'bandpass', f: 1400, q: 0.8 });
  noise(rig, { filter: 'lowpass', f0: 620, f1: 220, q: 1.4, start: start + 0.06, dur: 0.035, gain: gain * 1.6, attack: 0.002 });
}

// 使っていない部品の警告を出さないため（ほかの音から使えるように残す）
export { munyu, chupo, dosun, gyuu, dochu, shiko, skinHit, roomTail, bubble };

// 淫魔城の生々しい部屋（2026-12-05。battle/combatCastle.js）
Object.assign(VISCERAL_SYNTH, {
  // 肉の壁が脈打つ：低い鼓動と、むにゅっと押しつぶされる粘り
  fleshPulse(rig) {
    heartbeat(rig, { start: 0, gain: 0.32 });
    munyu(rig, 0.4);
    grains(rig, { src: 'kiss', start: 0.08, dur: 0.18, count: 3, len: [0.04, 0.07], rate: [0.34, 0.46], gain: 0.16, filter: 'lowpass', f: 700, q: 0.8 });
  },
  // 胎内：くぐもった、ゆっくりの鼓動が二つ。水の中のような低いうなり
  wombThrob(rig) {
    heartbeat(rig, { start: 0, gain: 0.42 });
    heartbeat(rig, { start: 0.42, gain: 0.3 });
    noise(rig, { filter: 'lowpass', f0: 220, f1: 90, q: 0.9, start: 0, dur: 1.0, gain: 0.12, attack: 0.25 });
    slosh(rig, { start: 0.2, dur: 0.5, count: 5, lo: 120, hi: 420, gain: 0.04, dense: 0.4 });
  },
  // 搾りの台：吸い上げる、規則正しい「きゅうう……ぽっ」
  pumpSuck(rig) {
    for (let i = 0; i < 3; i++) {
      const t = i * 0.34;
      noise(rig, { filter: 'bandpass', f0: 380, f1: 1300, q: 3, start: t, dur: 0.22, gain: 0.12, attack: 0.15 });
      grains(rig, { src: 'kiss', start: t + 0.2, dur: 0.03, count: 1, len: [0.03, 0.05], rate: [0.5, 0.62], gain: 0.22, filter: 'bandpass', f: 900, q: 0.9 });
    }
    tone(rig, { type: 'sine', f0: 70, f1: 55, start: 0, dur: 1.0, gain: 0.06, attack: 0.1 });
  },
  // 嬌声の寝所：壁の向こうの、いくつもの小さな声と息（遠く、くぐもって）
  moanRoom(rig) {
    for (let i = 0; i < 3; i++) {
      const f = 280 + 70 * i;
      hum(rig, { start: i * 0.3 * jit(1, 0.2), dur: 0.5, f: f * jit(1, 0.05), bend: 0.82, gain: 0.03, shape: i % 2 ? 'a' : 'u', breathy: 0.85 });
      breath(rig, { start: 0.15 + i * 0.32, dur: 0.3, gain: 0.03, mouth: 0.4 });
    }
    roomTail(rig, 0.1, 0.03, 0.4);
  }
});

// 淫魔城の 2〜6 階、マップごとの環境音と足音（2026-12-05。data/castleMaps.js の ambient・step。battle/combatCastle.castleAmbientTick）
//   環境音は小さく、遠く。足音は主人公の一歩ごと（params.alt で左右の足）
const stepAlt = (rig) => (rig.params?.alt ? 1.1 : 1);
Object.assign(VISCERAL_SYNTH, {
  // 寝室の回廊：遠くの寝息と、衣ずれ。ときどき、甘いため息
  ambBedchamber(rig) {
    breath(rig, { start: 0, dur: 0.9, gain: 0.03, inhale: true, mouth: 0.3 });
    breath(rig, { start: 1.0, dur: 1.1, gain: 0.03, mouth: 0.25 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 1800, q: 0.8, start: 0.5, dur: 0.6, gain: 0.025, attack: 0.25 });   // 衣ずれ
    if (Math.random() < 0.4) hum(rig, { start: 1.6, dur: 0.6, f: 330 * jit(1, 0.06), bend: 0.86, gain: 0.022, shape: 'n', breathy: 0.8 });
  },
  // 魔鏡の間：澄んだ、ガラスの鳴り（響きが長い）。くすくす笑いが、鏡の奥から
  ambMirror(rig) {
    const f = [1568, 1760, 2093, 2349][Math.floor(Math.random() * 4)];
    chime(rig, { f, start: 0, dur: 1.8, gain: 0.03, bright: 1.2 });
    chime(rig, { f: f * 1.5, start: 0.35, dur: 1.4, gain: 0.018, bright: 1.2 });
    if (Math.random() < 0.5) for (let i = 0; i < 3; i++) hum(rig, { start: 0.9 + i * 0.13, dur: 0.1, f: 520 * jit(1, 0.05), bend: 0.94, gain: 0.014, shape: 'a', breathy: 0.9 });
  },
  // 淫魔の浴場：ぽたん、と落ちるしずくと、湯のゆらぎ。遠くで、湯をかける音
  ambBath(rig) {
    for (let i = 0; i < 2; i++) bubble(rig, { start: i * 0.45 * jit(1, 0.3), f: 1100 * jit(1, 0.2), rise: 2.2, gain: 0.05 });
    slosh(rig, { start: 0.3, dur: 0.8, count: 6, lo: 200, hi: 900, gain: 0.025, dense: 0.3 });
    noise(rig, { filter: 'lowpass', f0: 500, f1: 300, q: 0.6, start: 0, dur: 1.4, gain: 0.02, attack: 0.5 });   // 湯けむりのこもり
  },
  // 宝物庫：遠くで金貨が崩れる、ちゃりちゃり
  ambTreasury(rig) {
    const n = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) tone(rig, { type: 'sine', f0: 3200 * jit(1, 0.12), f1: 3000, start: i * 0.07 * jit(1, 0.4), dur: 0.12, gain: 0.018, attack: 0.002 });
    noise(rig, { filter: 'highpass', f0: 5000, q: 0.7, start: 0, dur: 0.35, gain: 0.012, attack: 0.01 });
  },
  // 地下牢：鎖のきしみと、遠いしずく。低い石のうなり
  ambDungeon(rig) {
    for (let i = 0; i < 3; i++) tone(rig, { type: 'square', f0: 1900 * jit(1, 0.1), f1: 1500, start: i * 0.09, dur: 0.05, gain: 0.012, attack: 0.002 });   // ちゃり
    bubble(rig, { start: 0.6, f: 750, rise: 1.5, gain: 0.04 });
    noise(rig, { filter: 'lowpass', f0: 160, f1: 110, q: 0.8, start: 0, dur: 1.6, gain: 0.03, attack: 0.6 });
    if (Math.random() < 0.35) breath(rig, { start: 1.0, dur: 0.6, gain: 0.02, mouth: 0.2 });   // 囚われの誰かの息
  },
  // 魔香の間：香炉のぷつぷつと、ふうっと漂う煙。甘い、低い響き
  ambIncense(rig) {
    noise(rig, { filter: 'bandpass', f0: 1200, f1: 700, q: 0.7, start: 0, dur: 1.4, gain: 0.03, attack: 0.6 });
    for (let i = 0; i < 3; i++) bubble(rig, { start: 0.2 + i * 0.22 * jit(1, 0.3), f: 420 * jit(1, 0.2), rise: 1.4, gain: 0.03 });
    tone(rig, { type: 'sine', f0: 220, f1: 233, start: 0, dur: 1.6, gain: 0.018, attack: 0.6 });
  },
  // 魔導の学び舎：白墨のこつこつと、くすくす、ひそひそ
  ambClassroom(rig) {
    for (let i = 0; i < 3; i++) noise(rig, { filter: 'bandpass', f0: 3000, f1: 2400, q: 2, start: i * 0.16, dur: 0.04, gain: 0.03, attack: 0.002 });
    for (let i = 0; i < 4; i++) noise(rig, { filter: 'bandpass', f0: 4200 * jit(1, 0.15), q: 3, start: 0.6 + i * 0.12, dur: 0.07, gain: 0.012, attack: 0.01 });   // ひそひそ
    if (Math.random() < 0.5) for (let i = 0; i < 2; i++) hum(rig, { start: 1.2 + i * 0.12, dur: 0.09, f: 560 * jit(1, 0.05), bend: 0.95, gain: 0.014, shape: 'a', breathy: 0.9 });
  },
  // 肉の深層：城そのものの鼓動と、ぬちゃっと動く肉
  ambFlesh(rig) {
    heartbeat(rig, { start: 0, gain: 0.2 });
    heartbeat(rig, { start: 0.34, gain: 0.14 });
    grains(rig, { src: 'kiss', start: 0.5, dur: 0.4, count: 3, len: [0.05, 0.09], rate: [0.3, 0.42], gain: 0.09, filter: 'lowpass', f: 600, q: 0.8 });
    noise(rig, { filter: 'lowpass', f0: 140, f1: 90, q: 0.9, start: 0, dur: 1.2, gain: 0.04, attack: 0.3 });
  },
  // 搾りの工房：遠くのポンプの往復と、管を流れる液。小さな声が混じる
  ambMilking(rig) {
    for (let i = 0; i < 2; i++) {
      noise(rig, { filter: 'bandpass', f0: 300, f1: 900, q: 2.5, start: i * 0.55, dur: 0.35, gain: 0.04, attack: 0.25 });
      grains(rig, { src: 'kiss', start: i * 0.55 + 0.33, dur: 0.03, count: 1, len: [0.03, 0.05], rate: [0.45, 0.55], gain: 0.08, filter: 'bandpass', f: 800, q: 0.9 });
    }
    slosh(rig, { start: 0.2, dur: 0.9, count: 5, lo: 150, hi: 500, gain: 0.02, dense: 0.3 });
    if (Math.random() < 0.4) hum(rig, { start: 1.1, dur: 0.45, f: 300 * jit(1, 0.06), bend: 0.82, gain: 0.018, shape: 'a', breathy: 0.85 });
  },
  // 1 階・主の間：広い石の間の、遠い鈴と、遠い笑い
  ambCastle(rig) {
    chime(rig, { f: 1319, start: 0, dur: 1.2, gain: 0.02, bright: 0.8 });
    if (Math.random() < 0.5) for (let i = 0; i < 3; i++) hum(rig, { start: 0.6 + i * 0.12, dur: 0.1, f: 480 * jit(1, 0.05), bend: 0.94, gain: 0.012, shape: 'a', breathy: 0.9 });
    noise(rig, { filter: 'lowpass', f0: 300, f1: 200, q: 0.6, start: 0, dur: 1.2, gain: 0.015, attack: 0.4 });
  },

  // 足音：絨毯（ふかっ、とこもる）
  stepCarpet(rig) {
    const a = stepAlt(rig);
    noise(rig, { filter: 'lowpass', f0: 420 * a, f1: 180, q: 0.7, dur: 0.09, gain: 0.2, attack: 0.008 });
  },
  // 大理石（こつっ、と響く）
  stepMarble(rig) {
    const a = stepAlt(rig);
    noise(rig, { filter: 'bandpass', f0: 2400 * a, f1: 1400, q: 2.2, dur: 0.05, gain: 0.18, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 180 * a, f1: 110, dur: 0.06, gain: 0.08, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 1800 * a, q: 4, start: 0.06, dur: 0.18, gain: 0.03, attack: 0.02 });   // 響き
  },
  // 濡れたタイル（ぴちゃっ）
  stepWet(rig) {
    const a = stepAlt(rig);
    noise(rig, { filter: 'bandpass', f0: 1500 * a, f1: 700, q: 1.4, dur: 0.06, gain: 0.16, attack: 0.002 });
    slosh(rig, { start: 0.01, dur: 0.08, count: 3, lo: 600, hi: 1800, gain: 0.05, dense: 0.5 });
  },
  // 金粉と金貨（しゃりっ、ちゃり）
  stepCoin(rig) {
    const a = stepAlt(rig);
    noise(rig, { filter: 'highpass', f0: 3500 * a, q: 0.8, dur: 0.06, gain: 0.08, attack: 0.002 });
    tone(rig, { type: 'sine', f0: 3100 * a * jit(1, 0.08), f1: 2900, start: 0.01, dur: 0.08, gain: 0.025, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 600, f1: 250, q: 0.8, dur: 0.06, gain: 0.1, attack: 0.002 });
  },
  // 石畳と藁（ざっ、と冷たい）
  stepStone(rig) {
    const a = stepAlt(rig);
    noise(rig, { filter: 'lowpass', f0: 1100 * a, f1: 350, q: 0.9, dur: 0.07, gain: 0.2, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 3200, q: 1, start: 0.01, dur: 0.05, gain: 0.04, attack: 0.004 });   // 藁くず
  },
  // 板の床（ことっ、と少しきしむ）
  stepWood(rig) {
    const a = stepAlt(rig);
    tone(rig, { type: 'triangle', f0: 240 * a, f1: 150, dur: 0.07, gain: 0.12, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 900 * a, f1: 600, q: 1.5, dur: 0.06, gain: 0.12, attack: 0.002 });
    if (Math.random() < 0.15) tone(rig, { type: 'sawtooth', f0: 420, f1: 380, start: 0.05, dur: 0.12, gain: 0.012, attack: 0.03 });   // きしみ
  },
  // 肉の床（ぬちゅっ、と沈む）
  stepFlesh(rig) {
    const a = stepAlt(rig);
    noise(rig, { filter: 'lowpass', f0: 380 * a, f1: 150, q: 1.1, dur: 0.1, gain: 0.18, attack: 0.01 });
    grains(rig, { src: 'kiss', start: 0.02, dur: 0.04, count: 1, len: [0.04, 0.07], rate: [0.38 * a, 0.48 * a], gain: 0.12, filter: 'lowpass', f: 800, q: 0.8 });
  },
  // 金属の格子（かんっ、と鳴る）
  stepGrate(rig) {
    const a = stepAlt(rig);
    tone(rig, { type: 'square', f0: 620 * a, f1: 560, dur: 0.05, gain: 0.03, attack: 0.001 });
    tone(rig, { type: 'sine', f0: 1240 * a, f1: 1180, dur: 0.14, gain: 0.025, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 2000 * a, q: 1.5, dur: 0.05, gain: 0.1, attack: 0.001 });
  }
});

// ---- 吸われる音の作り直し（2026-12-15）：主人公から経験値・レベルが「抜かれていく」ことを、耳で ----
//   params：attr（部位）・big（0〜1。吸われた多さ）・levels（下がった段の数）
//   ねらい：きれいな鈴の音ではなく、体の中から引きずり出される湿った吸い上げ → 力がこぼれ落ちていく音 → 相手が飲みこむ（取られた側の音）
const DRAIN_NOTES = [1568, 1319, 1175, 988, 880, 784, 659, 587, 523, 440, 392];   // 落ちていく音の段（下がるほど、力が抜けていく）

/** 引きずり出される吸い上げ（ずるるっ）：帯域が上がっていく（体の奥から、口のほうへ）＋本物の吸い付きの粒 */
function pullOut(rig, { start = 0, dur = 0.3, g = 1, pitch = 1 } = {}) {
  noise(rig, { filter: 'bandpass', f0: jit(260 * pitch), f1: jit(1700 * pitch), q: 4.2, start, dur, gain: 0.16 * g, attack: dur * 0.7 });
  noise(rig, { filter: 'lowpass', f0: 180 * pitch, f1: 520 * pitch, q: 2.4, start, dur: dur * 0.9, gain: 0.14 * g, attack: dur * 0.5 });
  grains(rig, { src: 'suck', at: 'active', start: start + dur * 0.15, dur: dur * 0.8, count: 2 + Math.round(2 * g), len: [0.06, 0.11], rate: [0.7 * pitch, 0.95 * pitch], gain: 0.09 * g });
  slosh(rig, { start: start + dur * 0.35, dur: dur * 0.6, count: 3 + Math.round(3 * g), lo: 260, hi: 1100, gain: 0.035 * g, dense: 0.55 });
}

/** 力がこぼれ落ちていく：高いところから、柔らかい鈴が段を下りていく（多いほど、深く落ちる） */
//   light：軽い鈴（部品 2 つ。よく鳴る音向け。ふつうの鈴 chime は 5 つ）
function fallAway(rig, { start = 0, steps = 3, from = 0, gain = 0.045, gap = 0.055, pitch = 1, light = false } = {}) {
  for (let i = 0; i < steps; i++) {
    const f = DRAIN_NOTES[Math.min(DRAIN_NOTES.length - 1, from + i)] * pitch;
    const t = start + i * gap;
    const gi = gain * (1 - 0.06 * i);
    if (light) {
      tone(rig, { type: 'triangle', f0: f, f1: f * 0.985, start: t, dur: 0.32 + 0.04 * i, gain: gi * 0.9, attack: 0.004 });
      tone(rig, { type: 'sine', f0: f * 2.01, f1: f * 1.99, start: t, dur: 0.14, gain: gi * 0.22, attack: 0.002 });
    } else chime(rig, { f, start: t, dur: 0.38 + 0.05 * i, gain: gi, bright: 0.55 });
  }
}

Object.assign(VISCERAL_SYNTH, {
  // 経験値を吸われた（吸われる音の間隔ごとに 1 回）：ずるるっと引き抜かれ → 力がこぼれ落ち → 多ければ、ごくっ
  expDrained(rig) {
    const attr = rig.params?.attr ?? 'all';
    const p = ATTR_PITCH[attr] ?? 1;
    const b = clamp01(rig.params?.big ?? 0.4);
    const L = 0.16 + 0.16 * b;
    pullOut(rig, { dur: L, g: 0.7 + 0.5 * b, pitch: p });
    tone(rig, { type: 'sine', f0: 96 * p, f1: 44, start: L * 0.6, dur: 0.22 + 0.1 * b, gain: 0.16 + 0.1 * b, attack: 0.01 });   // 抜けていく、低い沈み
    fallAway(rig, { start: L * 0.7, steps: 2 + Math.round(2 * b), from: Math.round(3 * (1 - p * 0.6)), gain: 0.03 + 0.015 * b, pitch: p > 1 ? 1.06 : 1, light: true });
    if (b > 0.55) gulpReal(rig, { start: L + 0.12, g: 0.45 + 0.4 * (b - 0.55), k: b });   // 多く吸われた：向こうで、飲みこむ
  },

  // レベルが下がった：溜め（ずぅぅっ）→ ぽんっと抜かれる → 宝石の段が落ちていく → ごくっ → 満足そうな「ん♡」と鼓動
  levelDown(rig) {
    const n = Math.max(1, Math.min(6, Math.round(rig.params?.levels ?? 1)));
    const m = Math.min(1, (n - 1) / 4);
    const attr = rig.params?.attr ?? 'all';
    const p = ATTR_PITCH[attr] ?? 1;
    // ① 溜め：吸い上げが、だんだん強く・高く（抜かれる寸前）
    const S = 0.3 + 0.08 * m;
    pullOut(rig, { dur: S, g: 1.1 + 0.3 * m, pitch: p });
    noise(rig, { filter: 'bandpass', f0: 500, f1: 2600, q: 7, dur: S, gain: 0.07, attack: S * 0.9 });   // 細く上がる笛（張りつめる）
    // ② ぽんっ：抜かれた瞬間（唇が離れる本物の粒・こもった破裂・ごく低い沈み）
    grains(rig, { src: 'smack', start: S, dur: 0.005, count: 1, len: [0.05, 0.08], rate: [0.62, 0.78], gain: 0.26, filter: 'bandpass', f: 1300, q: 0.8 });
    tone(rig, { type: 'sine', f0: 640, f1: 190, start: S, dur: 0.09, gain: 0.16, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 1400, f1: 200, q: 1, start: S, dur: 0.12, gain: 0.22, attack: 0.002 });
    tone(rig, { type: 'sine', f0: 72, f1: 30, start: S + 0.01, dur: 0.6 + 0.2 * m, gain: 0.42 + 0.1 * m, attack: 0.004 });
    tone(rig, { type: 'triangle', f0: 140, f1: 52, start: S + 0.01, dur: 0.3, gain: 0.12, attack: 0.004 });
    // ③ 宝石の段が落ちていく（下がった段が多いほど、長く・深く）
    fallAway(rig, { start: S + 0.06, steps: 4 + Math.min(5, n), from: 0, gain: 0.07, gap: 0.075 - 0.01 * m, pitch: 1 });
    chime(rig, { f: 196, start: S + 0.1, dur: 1.8, gain: 0.08, bright: 1.2 });   // 底で鳴る、低い鐘（取り返しがつかない）
    // ④ 向こうで、飲みこむ（多いほど、何度も）
    const G0 = S + 0.42;
    gulpReal(rig, { start: G0, g: 0.85, k: 0.6 + 0.4 * m });
    if (n >= 3) gulpReal(rig, { start: G0 + 0.4, g: 0.9, k: 0.9 });
    // ⑤ 満足そうな「ん……♡」と、こちらの鼓動
    const H = G0 + (n >= 3 ? 0.8 : 0.42);
    pleasedHum(rig, { start: H, gain: 0.03, chance: 0.75, shape: 'n' });
    if (Math.random() < 0.35) [1760, 1976, 1760].forEach((f, i) => tone(rig, { type: 'triangle', f0: f, f1: f * 0.97, start: H + 0.35 + i * 0.07, dur: 0.05, gain: 0.018, attack: 0.004 }));   // くすっ
    heartbeat(rig, { start: S + 0.5, gain: 0.5 });
    heartbeat(rig, { start: S + 1.25, gain: 0.32 });
  },

  // 吸われるたびの「ぐにっ」：多く吸われたときは、その下に短い吸い上げを足す
  expSquish(rig) {
    ES.expSquish(rig);
    const a = rig.params?.attr;
    const b = clamp01(rig.params?.big ?? 0.3);
    if (!a || a === 'all') fleshSquelch(rig, { start: 0.02, dur: 0.18, s: clamp01(rig.params?.soft ?? 0.5), gain: 0.13 });
    if (b > 0.45) pullOut(rig, { start: 0.08, dur: 0.12 + 0.08 * b, g: 0.35 + 0.4 * b, pitch: ATTR_PITCH[a] ?? 1 });
  }
});
