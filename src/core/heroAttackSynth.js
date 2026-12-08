// File: src/core/heroAttackSynth.js
// 主人公の攻撃の音（2026-12-08）。振る音（空振りでも鳴る）・当たった手応え・会心・かわされた・胸で止められた。
// 武器ごとに振る音が違う。仮の合成音（assets/se/<ID> があれば、そちらが鳴る）。
import { tone, noise, vib, chime, whoosh, boing } from './synthParts.js';

const j = (v, k = 0.06) => v * (1 + (Math.random() * 2 - 1) * k);   // 毎回少しずつ違う

export const HERO_ATTACK_SYNTH = {
  // 剣を振る：風を切る二重の「ひゅっ」と、刃の細いきらめき
  swingSword(rig) {
    noise(rig, { filter: 'bandpass', f0: j(700), f1: j(2600), q: 1.1, dur: 0.16, gain: 0.16, attack: 0.05 });
    noise(rig, { filter: 'bandpass', f0: j(2600), f1: j(900), q: 1.4, start: 0.1, dur: 0.12, gain: 0.12, attack: 0.01 });
    tone(rig, { type: 'sine', f0: j(3300), f1: j(2700), start: 0.06, dur: 0.12, gain: 0.025, attack: 0.01 });
  },
  // 槍で突く：短く鋭く伸びる風と、柄のうなり
  swingSpear(rig) {
    noise(rig, { filter: 'bandpass', f0: j(500), f1: j(3200), q: 2, dur: 0.13, gain: 0.17, attack: 0.07 });
    tone(rig, { type: 'triangle', f0: j(180), f1: j(130), dur: 0.16, gain: 0.07, attack: 0.03 });
    noise(rig, { filter: 'highpass', f0: 4200, f1: 2600, q: 0.6, start: 0.1, dur: 0.05, gain: 0.06, attack: 0.002 });
  },
  // 拳を振る：空気を押す、低く短い「ぼっ」
  swingFist(rig) {
    noise(rig, { filter: 'lowpass', f0: j(900), f1: 260, q: 0.9, dur: 0.1, gain: 0.2, attack: 0.025 });
    noise(rig, { filter: 'bandpass', f0: j(1300), f1: 600, q: 1.2, dur: 0.08, gain: 0.08, attack: 0.02 });
  },
  // 弓：誰もいないほうへ。弦の音と、遠ざかっていく矢
  bowLoose(rig) {
    tone(rig, { type: 'triangle', f0: j(230), f1: 170, dur: 0.2, gain: 0.15, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: j(3800), f1: 1400, q: 1.6, start: 0.03, dur: 0.42, gain: 0.1, attack: 0.02 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 500, start: 0.42, dur: 0.06, gain: 0.04, attack: 0.002 });   // 遠くで、こつん
  },
  // 杖：魔力の弾が、どこにも当たらず消えていく
  staffFizzle(rig) {
    vib(rig, { type: 'sine', f0: 880, f1: 520, dur: 0.4, gain: 0.07, attack: 0.01, vibHz: 16, vibDepth: 26 });
    chime(rig, { f: 1568, start: 0.05, dur: 0.3, gain: 0.035 });
    noise(rig, { filter: 'highpass', f0: 5000, f1: 2200, q: 0.6, start: 0.15, dur: 0.3, gain: 0.04, attack: 0.08 });
  },
  // 刃が当たった手応え：布を裂くような短いこすれと、鈍い芯
  hitCut(rig) {
    noise(rig, { filter: 'bandpass', f0: j(1800), f1: j(3200), q: 2.4, dur: 0.07, gain: 0.14, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: j(2600), f1: 1500, q: 3, start: 0.03, dur: 0.06, gain: 0.08, attack: 0.002 });
    tone(rig, { type: 'sine', f0: j(160), f1: 70, dur: 0.12, gain: 0.18, attack: 0.002 });
  },
  // 会心：重い一撃と、高く伸びるきらめき
  critHit(rig) {
    tone(rig, { type: 'triangle', f0: 190, f1: 46, dur: 0.3, gain: 0.4, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 1400, f1: 180, q: 0.8, dur: 0.18, gain: 0.3, attack: 0.002 });
    noise(rig, { filter: 'highpass', f0: 6000, f1: 2400, q: 0.6, dur: 0.12, gain: 0.12, attack: 0.001 });
    chime(rig, { f: 1760, start: 0.05, dur: 0.6, gain: 0.07, bright: 1.2 });
    chime(rig, { f: 2637, start: 0.12, dur: 0.5, gain: 0.05, bright: 1.2 });
  },
  // ひらり：刃が空を切り、スカートがふわっと翻る。小さく笑うような鈴
  dodgeFlit(rig) {
    whoosh(rig, { dur: 0.2, f0: 2400, f1: 900, gain: 0.08, q: 1.4 });
    noise(rig, { filter: 'highpass', f0: 2200, f1: 3600, q: 0.7, start: 0.08, dur: 0.22, gain: 0.07, attack: 0.08 });   // 布が翻る
    chime(rig, { f: 2093, start: 0.16, dur: 0.35, gain: 0.04 });
    chime(rig, { f: 2637, start: 0.24, dur: 0.35, gain: 0.035 });
  },
  // むにゅっ：振り下ろした手が、柔らかいところで止められて、押し返される
  pressBounce(rig) {
    noise(rig, { filter: 'lowpass', f0: j(460), f1: 130, q: 1.5, dur: 0.32, gain: 0.22, attack: 0.08 });
    boing(rig, { start: 0.1, f0: 260, f1: 150, dur: 0.28, gain: 0.08 });
  }
};
