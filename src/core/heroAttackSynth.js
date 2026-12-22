// File: src/core/heroAttackSynth.js
// 主人公の攻撃の音（2026-12-08）。振る音（空振りでも鳴る）・当たった手応え・会心・かわされた・胸で止められた。
// 武器ごとに振る音が違う。仮の合成音（assets/se/<ID> があれば、そちらが鳴る）。
import { tone, noise, vib, chime, whoosh, boing, pluck, mallet, glass } from './synthParts.js';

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
    noise(rig, { filter: 'bandpass', f0: j(1800), f1: j(3200), q: 2.4, dur: 0.07, gain: 0.15, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: j(2600), f1: 1100, q: 2.2, start: 0.03, dur: 0.3, gain: 0.13, attack: 0.004 });   // 布を引く、尾
    tone(rig, { type: 'sine', f0: j(160), f1: 70, dur: 0.12, gain: 0.18, attack: 0.002 });
  },
  // 会心：重い一撃と、高く伸びるきらめき
  critHit(rig) {
    // 2026-12-22：割れるような立ち上がり・沈む芯・長い余韻
    const w = Math.min(1.5, Math.max(0.8, rig.params?.w ?? 1));
    noise(rig, { filter: 'highpass', f0: 6000, f1: 2000, q: 0.6, dur: 0.05, gain: 0.2, attack: 0.0008 });
    tone(rig, { type: 'triangle', f0: 230, f1: 44, dur: 0.3 + 0.06 * w, gain: 0.42, attack: 0.0015 });
    tone(rig, { type: 'square', f0: 330, f1: 110, dur: 0.06, gain: 0.07, attack: 0.001 });
    noise(rig, { filter: 'lowpass', f0: 1800, f1: 170, q: 0.8, dur: 0.2, gain: 0.3, attack: 0.0015 });
    noise(rig, { filter: 'lowpass', f0: 700, f1: 140, q: 0.8, start: 0.08, dur: 0.85, gain: 0.26 * w, attack: 0.02 });
    glass(rig, { f: 1320, start: 0.03, dur: 0.7, gain: 0.05 });
    glass(rig, { f: 1980, start: 0.09, dur: 0.6, gain: 0.035 });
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
  },
  // ---- 2026-12-21：手応え・封印・攻撃の向きのます目・画面の切り替わり ----
  // 当たった芯（どの武器でも）：短く重い「どっ」
  hitBody(rig) {
    // 2026-12-22：最初の「カッ」・重い芯・短い余韻。params.w：一撃の重さ（combatSkills.hitWeight。0.75〜1.5）・params.weapon：武器ごとの響き
    const w = Math.min(1.5, Math.max(0.6, rig.params?.w ?? 1));
    const p = 1.12 - 0.12 * w;   // 重いほど、低い
    noise(rig, { filter: 'highpass', f0: 2600, f1: 1500, q: 0.7, dur: 0.02, gain: 0.16, attack: 0.0008 });
    tone(rig, { type: 'sine', f0: j(190) * p, f1: 54 * p, dur: 0.24 + 0.1 * w, gain: 0.32 * w ** 0.6, attack: 0.0015 });
    tone(rig, { type: 'triangle', f0: j(300) * p, f1: 120 * p, dur: 0.07, gain: 0.16, attack: 0.001 });   // 小さなスピーカーでも聞こえる芯
    noise(rig, { filter: 'lowpass', f0: 1300, f1: 220, q: 0.9, dur: 0.1, gain: 0.22, attack: 0.0015 });
    noise(rig, { filter: 'lowpass', f0: 760, f1: 170, q: 0.8, start: 0.04, dur: 0.36 + 0.16 * w, gain: 0.26 * w, attack: 0.012 });   // 余韻（指数で減るので、聞こえるのは半分ほど）
    const kind = rig.params?.weapon;
    if (kind === 'sword' || kind === 'spear') { tone(rig, { type: 'sine', f0: kind === 'sword' ? 2140 : 1620, f1: kind === 'sword' ? 2090 : 1580, start: 0.01, dur: 0.24, gain: 0.022, attack: 0.001 }); noise(rig, { filter: 'bandpass', f0: 3400, f1: 2400, q: 3, dur: 0.05, gain: 0.07, attack: 0.001 }); }
    else if (kind === 'fist') noise(rig, { filter: 'bandpass', f0: j(760), f1: 380, q: 1.3, dur: 0.08, gain: 0.2, attack: 0.001 });
    else if (kind === 'bow') mallet(rig, { f: j(410), dur: 0.09, gain: 0.12 });   // 矢が、とすっ
    else if (kind === 'staff') glass(rig, { f: j(980), dur: 0.35, gain: 0.03 });   // 魔力がはじける
  },
  // 倒した一撃：重い芯・はじける高い粒・上っていくきらめき
  killBlow(rig) {
    // 2026-12-22：重い芯が二段（どっ・どん）で落ちて、破片が散って、ふしが上っていく
    const w = Math.min(1.5, Math.max(0.8, rig.params?.w ?? 1));
    noise(rig, { filter: 'highpass', f0: 5200, f1: 2200, q: 0.6, dur: 0.05, gain: 0.18, attack: 0.0008 });
    tone(rig, { type: 'triangle', f0: 200, f1: 46, dur: 0.28, gain: 0.42, attack: 0.0015 });
    tone(rig, { type: 'sine', f0: 96, f1: 36, start: 0.09, dur: 0.42, gain: 0.26 * w ** 0.5, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 2000, f1: 160, q: 0.8, dur: 0.24, gain: 0.28, attack: 0.0015 });
    noise(rig, { filter: 'lowpass', f0: 620, f1: 120, q: 0.8, start: 0.12, dur: 1.0, gain: 0.26 * w, attack: 0.03 });
    for (let i = 0; i < 5; i++) noise(rig, { filter: 'bandpass', f0: j(2800, 0.3), f1: 1500, q: 5, start: 0.06 + 0.035 * i, dur: 0.03, gain: 0.05 - 0.006 * i, attack: 0.001 });
    for (const [i, f] of [660, 880, 1320].entries()) pluck(rig, { f, start: 0.1 + 0.065 * i, dur: 0.5, gain: 0.06 });
  },
  // つぎつぎに当たる（2 人目から）：少しずつ高くなる、短い「たん」（params.n：何人目）
  hitChain(rig) {
    // 2026-12-22：当たるごとに、どすっと当たって、音が一段ずつ上がる（params.n：何人目・params.w：一撃の重さ）
    const n = Math.min(6, rig.params?.n ?? 1);
    const w = Math.min(1.5, Math.max(0.6, rig.params?.w ?? 1));
    noise(rig, { filter: 'highpass', f0: 3000, f1: 1800, q: 0.7, dur: 0.02, gain: 0.1, attack: 0.0008 });
    tone(rig, { type: 'triangle', f0: 230, f1: 70, dur: 0.2, gain: 0.22 * w ** 0.5, attack: 0.0015 });
    noise(rig, { filter: 'lowpass', f0: 1100, f1: 200, q: 0.8, dur: 0.24, gain: 0.16 * w, attack: 0.002 });
    pluck(rig, { f: 523 * 2 ** (n / 6), dur: 0.35, gain: 0.07 });
  },
  // 封印の錠が、スキルの枠に落ちる：がしゃん
  sealSlam(rig) {
    noise(rig, { filter: 'lowpass', f0: 2200, f1: 240, q: 1, dur: 0.16, gain: 0.3, attack: 0.001 });
    tone(rig, { type: 'square', f0: 110, f1: 52, dur: 0.22, gain: 0.12, attack: 0.002 });
    for (let i = 0; i < 4; i++) noise(rig, { filter: 'bandpass', f0: 3400 - 300 * i, f1: 2000, q: 7, start: 0.03 + 0.035 * i, dur: 0.03, gain: 0.08, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 233, f1: 228, start: 0.1, dur: 0.6, gain: 0.04, attack: 0.01 });
  },
  // 封印されているスキルを押した：鎖が引っぱられて、びくともしない「がちっ、がちっ」
  sealDeny(rig) {
    for (let i = 0; i < 2; i++) {
      noise(rig, { filter: 'bandpass', f0: 2600, f1: 1800, q: 6, start: 0.09 * i, dur: 0.035, gain: 0.14, attack: 0.001 });
      tone(rig, { type: 'square', f0: 150, f1: 120, start: 0.09 * i, dur: 0.05, gain: 0.07, attack: 0.002 });
    }
  },
  // 封印が解けた：錠がはずれる「かちゃ」・鎖がほどけて落ちる・明るい上りの鈴
  sealBreak(rig) {
    noise(rig, { filter: 'highpass', f0: 3800, f1: 2600, q: 1, dur: 0.03, gain: 0.14, attack: 0.001 });
    for (let i = 0; i < 6; i++) noise(rig, { filter: 'bandpass', f0: 2400 + 300 * (i % 3), f1: 1500, q: 6, start: 0.05 + 0.04 * i, dur: 0.03, gain: 0.06 - 0.006 * i, attack: 0.001 });
    for (const [i, f] of [784, 988, 1175, 1568].entries()) chime(rig, { f, start: 0.12 + 0.08 * i, dur: 0.6, gain: 0.05, bright: 1.4 });
  },
  // ます目の上で、向きが変わった：小さな「こっ」
  padTick(rig) {
    tone(rig, { type: 'sine', f0: j(880), f1: 660, dur: 0.035, gain: 0.07, attack: 0.001 });
  },
  // まん中へ戻して、やめた：下がる 2 音
  padCancel(rig) {
    tone(rig, { type: 'triangle', f0: 520, f1: 500, dur: 0.06, gain: 0.07, attack: 0.002 });
    tone(rig, { type: 'triangle', f0: 392, f1: 370, start: 0.06, dur: 0.1, gain: 0.07, attack: 0.002 });
  },
  // 画面の切り替わり：幕がひらく、やわらかい風と、上っていく鈴
  irisOpen(rig) {
    whoosh(rig, { dur: 0.55, f0: 500, f1: 2400, gain: 0.07, q: 0.9 });
    tone(rig, { type: 'sine', f0: 196, f1: 392, dur: 0.5, gain: 0.04, attack: 0.15 });
    for (const [i, f] of [1047, 1319, 1568].entries()) chime(rig, { f, start: 0.22 + 0.09 * i, dur: 0.7, gain: 0.035, bright: 1.3 });
  }
};
