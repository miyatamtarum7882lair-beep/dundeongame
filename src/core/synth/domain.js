// File: src/core/synth/domain.js
// 合成音：女の子の蜜室（9×9。2026-12-30。docs/girl-domains.md）。床と壁が入れかわる音（domainShift）と、もとに戻る音（domainFold）
//   どちらも「低い地鳴り」は同じで、その上に、子ごとの材質（params.mat。表は data/domainStages.js）の手ざわりがのる：鳥居は木、金貨の部屋は硬貨、泡の部屋は泡……
//   材質は、床が外へ変わっていく 5 つの拍（beat）で鳴る。t：拍の時刻・k：強さ（あとの拍ほど弱い）・i：何番目
//   決まり（docs/se-master.md）：敵の側の音なので、高さの決まった音は、どの材質も 2 つまで。あとは、雑音の粒・布・空気・木や石の当たる音で作る
import { bubble, chime, glass, noise, tone, whoosh } from '../synthParts.js';
import { coinClink, jit, roomTail } from './parts.js';

const tick = (rig, t, f, g, d = 0.02, q = 3) => noise(rig, { filter: 'bandpass', f0: jit(f, 0.08), f1: f * 0.7, q, start: t, dur: d, gain: g, attack: 0.001 });
const thump = (rig, t, f, g, d = 0.14) => tone(rig, { type: 'sine', f0: jit(f, 0.06), f1: f * 0.5, start: t, dur: d, gain: g, attack: 0.003 });
const hush = (rig, t, d, f0, f1, g, q = 0.8) => noise(rig, { filter: 'bandpass', f0, f1, q, start: t, dur: d, gain: g, attack: d * 0.4 });
const rustle = (rig, t, d, f, g) => { for (let j = 0; j < 4; j++) noise(rig, { filter: 'highpass', f0: jit(f, 0.2), f1: f * 0.7, q: 0.7, start: t + (j / 4) * d + 0.01 * Math.random(), dur: d / 4, gain: g, attack: 0.006 }); };

/** 材質 → 1 拍の音。last：いちばん最後の拍（高さのある音を置くのは、ここか、はじめの拍だけ） */
const MATERIAL = {
  stone: (r, t, k) => { noise(r, { filter: 'lowpass', f0: jit(700, 0.15), f1: 220, q: 1.2, start: t, dur: 0.12, gain: 0.42 * k, attack: 0.003 }); tick(r, t + 0.01, 1900, 0.1 * k, 0.03, 1.5); },
  soft: (r, t, k) => { noise(r, { filter: 'lowpass', f0: jit(360, 0.15), f1: 120, q: 0.9, start: t, dur: 0.18, gain: 0.44 * k, attack: 0.03 }); hush(r, t + 0.02, 0.18, 900, 500, 0.06 * k); },
  cloth: (r, t, k) => { whoosh(r, { start: t, dur: 0.24, f0: 500, f1: 1500, gain: 0.2 * k, q: 0.9 }); rustle(r, t + 0.05, 0.14, 3000, 0.045 * k); },
  air: (r, t, k) => { whoosh(r, { start: t, dur: 0.36, f0: 350, f1: 1200, gain: 0.24 * k, q: 0.7 }); },
  breath: (r, t, k) => { hush(r, t, 0.34, 1100, 520, 0.2 * k, 0.7); noise(r, { filter: 'highpass', f0: 3600, f1: 2400, q: 0.6, start: t + 0.04, dur: 0.26, gain: 0.03 * k, attack: 0.1 }); },
  wind: (r, t, k) => { whoosh(r, { start: t, dur: 0.42, f0: 260, f1: 900, gain: 0.3 * k, q: 1.6 }); whoosh(r, { start: t + 0.12, dur: 0.3, f0: 1200, f1: 500, gain: 0.1 * k, q: 1.4 }); },
  leaf: (r, t, k) => { rustle(r, t, 0.22, 2600, 0.1 * k); noise(r, { filter: 'bandpass', f0: 900, f1: 420, q: 0.8, start: t, dur: 0.16, gain: 0.14 * k, attack: 0.02 }); },
  wood: (r, t, k, i) => { noise(r, { filter: 'bandpass', f0: jit(520 - 40 * i, 0.06), f1: 300, q: 5, start: t, dur: 0.07, gain: 0.75 * k, attack: 0.001 }); tick(r, t, 1700, 0.12 * k, 0.012); },
  door: (r, t, k, i) => { if (i % 2) { noise(r, { filter: 'lowpass', f0: 420, f1: 110, q: 1.1, start: t, dur: 0.16, gain: 0.5 * k, attack: 0.002 }); tick(r, t + 0.02, 2400, 0.12 * k, 0.015); } else noise(r, { filter: 'bandpass', f0: 260, f1: 420, q: 6, start: t, dur: 0.26, gain: 0.32 * k, attack: 0.1 }); },
  run: (r, t, k) => { for (let j = 0; j < 2; j++) noise(r, { filter: 'lowpass', f0: jit(520, 0.12), f1: 160, q: 1, start: t + 0.075 * j, dur: 0.06, gain: 0.42 * k, attack: 0.002 }); },
  thud: (r, t, k) => { thump(r, t, 92, 0.4 * k, 0.2); noise(r, { filter: 'lowpass', f0: 420, f1: 90, q: 1, start: t, dur: 0.16, gain: 0.4 * k, attack: 0.002 }); },
  drum: (r, t, k, i) => { thump(r, t, i % 2 ? 118 : 96, 0.44 * k, 0.22); noise(r, { filter: 'bandpass', f0: 620, f1: 300, q: 1.4, start: t, dur: 0.05, gain: 0.3 * k, attack: 0.001 }); },
  goo: (r, t, k) => { noise(r, { filter: 'lowpass', f0: jit(420, 0.15), f1: 130, q: 1.4, start: t, dur: 0.18, gain: 0.44 * k, attack: 0.02 }); bubble(r, { start: t + 0.06, f: jit(330, 0.25), rise: 1.7, dur: 0.07, gain: 0.09 * k }); },
  water: (r, t, k) => { hush(r, t, 0.3, 1400, 500, 0.2 * k, 0.7); bubble(r, { start: t + 0.08, f: jit(620, 0.25), rise: 1.8, dur: 0.05, gain: 0.07 * k }); },
  boil: (r, t, k) => { for (let j = 0; j < 4; j++) bubble(r, { start: t + 0.045 * j + 0.02 * Math.random(), f: jit(460, 0.4), rise: 1.9, dur: 0.05, gain: 0.09 * k }); noise(r, { filter: 'lowpass', f0: 520, f1: 260, q: 1, start: t, dur: 0.2, gain: 0.26 * k, attack: 0.05 }); },
  pop: (r, t, k) => { for (let j = 0; j < 2; j++) bubble(r, { start: t + 0.06 * j, f: jit(900, 0.35), rise: 2.2, dur: 0.035, gain: 0.12 * k }); tick(r, t, 2600, 0.12 * k, 0.012, 1.4); },
  steam: (r, t, k) => { noise(r, { filter: 'highpass', f0: 2400, f1: 4200, q: 0.6, start: t, dur: 0.3, gain: 0.09 * k, attack: 0.03 }); hush(r, t, 0.26, 900, 1500, 0.1 * k); },
  coin: (r, t, k) => { for (let j = 0; j < 3; j++) coinClink(r, { start: t + 0.03 * j + 0.02 * Math.random(), gain: 0.05 * k }); noise(r, { filter: 'bandpass', f0: 3200, f1: 2200, q: 1, start: t, dur: 0.12, gain: 0.06 * k, attack: 0.02 }); },
  metal: (r, t, k) => { tick(r, t, 5200, 0.16 * k, 0.05, 6); tick(r, t + 0.02, 6900, 0.1 * k, 0.07, 8); },
  chain: (r, t, k) => { for (let j = 0; j < 4; j++) tick(r, t + 0.028 * j + 0.01 * Math.random(), 4700 + 500 * (j % 2), 0.13 * k, 0.022, 5); noise(r, { filter: 'lowpass', f0: 420, f1: 180, q: 1, start: t, dur: 0.1, gain: 0.2 * k, attack: 0.004 }); },
  glass: (r, t, k, i) => { tick(r, t, 6200, 0.1 * k, 0.04, 5); tick(r, t + 0.03, 7600, 0.07 * k, 0.05, 6); if (i === 4) glass(r, { f: 1180, start: t, dur: 0.7, gain: 0.05 }); },
  clock: (r, t, k, i) => { tick(r, t, i % 2 ? 2100 : 2700, 0.3 * k, 0.014, 4); tick(r, t + 0.08, 1500, 0.12 * k, 0.012, 4); },
  bell: (r, t, k, i) => { noise(r, { filter: 'bandpass', f0: 5200, f1: 4600, q: 3, start: t, dur: 0.05, gain: 0.08 * k, attack: 0.002 }); if (i === 0) chime(r, { f: 294, start: t, dur: 1.5, gain: 0.11, bright: 0.6 }); },
  choir: (r, t, k) => { hush(r, t, 0.36, 700, 1000, 0.14 * k, 1.6); hush(r, t + 0.03, 0.34, 1700, 2100, 0.05 * k, 2.2); },
  magic: (r, t, k, i) => { for (let j = 0; j < 4; j++) tick(r, t + 0.035 * j + 0.01 * Math.random(), 3400 + 700 * j, 0.07 * k, 0.03, 4); if (i === 4) chime(r, { f: 440, start: t, dur: 1.1, gain: 0.05, bright: 0.8 }); },
  neon: (r, t, k, i) => { tick(r, t, 3300, 0.16 * k, 0.012, 1.4); if (i === 0) { tone(r, { type: 'triangle', f0: 118, f1: 121, start: t + 0.03, dur: 1.1, gain: 0.05, attack: 0.12 }); } noise(r, { filter: 'bandpass', f0: 2400, f1: 1800, q: 1, start: t + 0.02, dur: 0.05, gain: 0.08 * k, attack: 0.002 }); },
  card: (r, t, k) => { for (let j = 0; j < 4; j++) noise(r, { filter: 'bandpass', f0: jit(2700, 0.1), f1: 1500, q: 1.2, start: t + 0.03 * j, dur: 0.022, gain: 0.2 * k, attack: 0.001 }); },
  paper: (r, t, k) => { rustle(r, t, 0.16, 2100, 0.1 * k); tick(r, t + 0.15, 1300, 0.14 * k, 0.03, 1.2); },
  chalk: (r, t, k) => { noise(r, { filter: 'bandpass', f0: jit(3000, 0.1), f1: 2300, q: 2.2, start: t, dur: 0.1, gain: 0.12 * k, attack: 0.01 }); tick(r, t, 1800, 0.22 * k, 0.012, 2); },
  brush: (r, t, k) => { hush(r, t, 0.26, 2300, 1100, 0.17 * k, 0.8); },
  stamp: (r, t, k) => { thump(r, t, 130, 0.26 * k, 0.1); noise(r, { filter: 'lowpass', f0: 900, f1: 260, q: 1, start: t, dur: 0.07, gain: 0.46 * k, attack: 0.001 }); },
  rubber: (r, t, k) => { noise(r, { filter: 'bandpass', f0: jit(520, 0.1), f1: 900, q: 4, start: t, dur: 0.12, gain: 0.3 * k, attack: 0.04 }); tick(r, t + 0.12, 1500, 0.2 * k, 0.015, 1.4); },
  whip: (r, t, k) => { whoosh(r, { start: t, dur: 0.12, f0: 700, f1: 3400, gain: 0.2 * k, q: 1.5 }); tick(r, t + 0.11, 3200, 0.3 * k, 0.02, 0.9); },
  train: (r, t, k) => { for (let j = 0; j < 2; j++) { noise(r, { filter: 'lowpass', f0: 520, f1: 150, q: 1.2, start: t + 0.075 * j, dur: 0.06, gain: 0.44 * k, attack: 0.002 }); tick(r, t + 0.075 * j, 2900, 0.08 * k, 0.02, 3); } }
};
export const DOMAIN_MATERIALS = Object.keys(MATERIAL);
/** 材質ごとの大きさ（どの子の蜜室も、同じくらいの大きさで開くように。測り方：node tools/se-level.mjs domainShift@mat=coin） */
const LEVEL = {
  stone: 3.72, soft: 3.48, cloth: 2.67, air: 2.32, breath: 1.93, wind: 2.96, leaf: 1.93, wood: 7, door: 4.33,
  run: 4.85, thud: 0.58, drum: 0.52, goo: 2.76, water: 2.02, boil: 2.4, pop: 2.99, steam: 1.8, coin: 3.06,
  metal: 7, chain: 7, glass: 2.46, clock: 7, bell: 1.06, choir: 4.28, magic: 2.52, neon: 2.55, card: 5.14,
  paper: 2.46, chalk: 5.83, brush: 2.09, stamp: 1.19, rubber: 7, whip: 3.6, train: 4.91
};
/** 材質の層だけを通す音量のつまみ。as：つまみを通した rig（使い終わったら done() で、長さを元の rig へ戻す） */
function layer(rig, k = 1) {
  const g = rig.ctx.createGain();
  g.gain.value = (LEVEL[rig.params?.mat] ?? 2) * k;
  g.connect(rig.out);
  const as = { ...rig, out: g };
  return { hit: (t, a, i) => (MATERIAL[rig.params?.mat] ?? MATERIAL.stone)(as, t, a, i), done: () => { rig.end = Math.max(rig.end ?? 0, as.end ?? 0); } };
}

export const DOMAIN_SYNTH = {
  // 賽の目：かたい粒が、転がって、ことんと止まる（高さのある音は使わない）
  diceSet(rig) {
    for (const [i, t] of [0, 0.07, 0.15, 0.25, 0.37].entries()) {
      noise(rig, { filter: 'bandpass', f0: jit(1500 - 90 * i, 0.12), f1: 900, q: 3, start: t, dur: 0.035, gain: 1.25 - 0.12 * i, attack: 0.001 });
      tick(rig, t, 2600, 0.3, 0.012, 2);
    }
    noise(rig, { filter: 'lowpass', f0: 620, f1: 160, q: 1.2, start: 0.5, dur: 0.14, gain: 1.8, attack: 0.002 });
  },
  // 開く：床が 1 マスずつ入れかわっていく。低い地鳴りの上に、その子の材質が、外へ 5 拍
  domainShift(rig) {
    noise(rig, { filter: 'lowpass', f0: 70, f1: 150, q: 1.0, dur: 1.4, gain: 0.42, attack: 0.45 });                     // 地鳴り
    noise(rig, { filter: 'bandpass', f0: 260, f1: 130, q: 0.9, start: 0.12, dur: 1.05, gain: 0.2, attack: 0.3 });       // 壁が、床へ沈む
    const L = layer(rig);
    for (let i = 0; i < 5; i++) L.hit(0.06 + 0.17 * i + 0.02 * Math.random(), 1 - 0.09 * i, i);
    L.done();
    roomTail(rig, 0.85, 0.03, 0.5);
  },
  // 消える：外から、まん中へ、空気が吸いこまれる。材質は、小さく 2 拍。とん、と低い一打で、もとの床に戻る
  domainFold(rig) {
    noise(rig, { filter: 'bandpass', f0: 2300, f1: 420, q: 0.9, dur: 0.75, gain: 0.12, attack: 0.5 });
    noise(rig, { filter: 'lowpass', f0: 130, f1: 80, q: 1.0, dur: 0.8, gain: 0.22, attack: 0.3 });
    const L = layer(rig, 0.6);
    for (const [i, t] of [[1, 0.16], [3, 0.42]]) L.hit(t, 0.5, i);
    L.done();
    tone(rig, { type: 'sine', f0: 92, f1: 46, start: 0.72, dur: 0.32, gain: 0.18, attack: 0.008 });
    noise(rig, { filter: 'lowpass', f0: 420, f1: 120, q: 0.9, start: 0.72, dur: 0.18, gain: 0.17, attack: 0.006 });
    roomTail(rig, 0.5, 0.03, 0.55);
  }
};
