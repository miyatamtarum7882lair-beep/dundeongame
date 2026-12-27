// File: src/core/girlMotifSynth.js
// 2026-12-07：耳に刻まれる音（女の子の合図・仲間の危機・誘惑して狩る）。audio.js の SYNTH の、いちばん最後に重ねる
//   ねらい：
//     ・「捕まえた♡」の合図（girlClaim）：毎回おなじ形。耳元で息を吸う → 唇が離れる「ちゅ」→ 鼻にかかった二音「ん、ふ♡」（いつも同じ音程：短三度で下がる）→ 胸の奥の鼓動ひとつ。
//       同じ形で何度も聞かせることで、聞いただけで「捕まった」と体が覚える（音程は高さの揺らぎをかけず、形を崩さない）
//     ・笑い（girlMock）：くすくす、ふふっ。1〜3 人が少しずつずれて笑う。自分から負けたとき・しくじったとき
//     ・仲間の危機（companionPeril）：危機の度合い k（0〜1）で、鼓動が速く、警報の二音が濁り、仲間の呼ぶ声が高く・大きく
//   部品は synthParts（息・鼻声・録音の粒）。録音が無いときは合成音だけで鳴る
import { tone, noise, vib, chime, heartbeat, slosh, smack, breath, hum, grains, suckReal } from './synthParts.js';
import { gulpReal } from './visceralSynth.js';
import { clamp01 } from './util.js';
import { jit, skinHit, roomTail } from './synth/parts.js';

const K = (rig, d = 0.5) => clamp01(rig.params?.k ?? d);

// ---- 部品 ----

/** 笑い声の一粒（ふっ・くすっ）：鼻にかかった短い声と、抜ける息。f：高さ */
function laughBit(rig, { start = 0, f = 300, gain = 0.04, open = false } = {}) {
  breath(rig, { start, dur: 0.06, gain: gain * 1.1, mouth: open ? 0.7 : 0.2 });
  hum(rig, { start: start + 0.015, dur: 0.07 + 0.03 * Math.random(), f, bend: 1.06, gain, shape: open ? 'a' : 'n', breathy: 0.9 });
}

/** くすくす：n 粒、だんだん下がって間が空く。f：高さ */
export function giggle(rig, { start = 0, n = 4, f = 320, gain = 0.04, open = false, gap = 0.09 } = {}) {
  for (let i = 0; i < n; i++) {
    const t = start + i * gap * (1 + 0.15 * i) * jit(1, 0.08);
    laughBit(rig, { start: t, f: f * (1 - 0.035 * i) * jit(1, 0.03), gain: gain * (1 - 0.12 * i), open: open && i === 0 });
  }
  breath(rig, { start: start + n * gap * 1.3, dur: 0.25, gain: gain * 0.8, mouth: 0.3 });   // 笑い終わりの、ふぅ
}

/** 合図の二音（いつも同じ音程）：ん（G4 あたり）→ ふ♡（E4 あたり）。base を変えても、比は同じ */
function claimTwoNotes(rig, { start = 0, base = 392, gain = 0.06 } = {}) {
  hum(rig, { start, dur: 0.17, f: base, bend: 1.0, gain, shape: 'n', breathy: 0.6 });
  hum(rig, { start: start + 0.19, dur: 0.38, f: base * 0.8409, bend: 0.94, gain: gain * 1.1, shape: 'u', breathy: 0.85 });   // 短三度下
}

/** 胸の奥の、やわらかい鼓動ひとつ（ドッ……） */
function softThump(rig, { start = 0, gain = 0.3 } = {}) {
  tone(rig, { type: 'triangle', f0: 74, f1: 46, start, dur: 0.2, gain, attack: 0.008 });
  tone(rig, { type: 'sine', f0: 52, f1: 38, start, dur: 0.26, gain: gain * 0.6, attack: 0.008 });
  noise(rig, { filter: 'lowpass', f0: 240, f1: 90, q: 0.9, start, dur: 0.08, gain: gain * 0.3, attack: 0.003 });
}

/** 縄がはね上がる・締まる：短い鋭い擦れと、繊維のきしみ */
function ropeSnap(rig, { start = 0, gain = 0.2 } = {}) {
  noise(rig, { filter: 'highpass', f0: 3200, f1: 1400, q: 0.8, start, dur: 0.05, gain: gain * 0.7, attack: 0.003 });
  noise(rig, { filter: 'bandpass', f0: 900, f1: 450, q: 3, start: start + 0.01, dur: 0.12, gain: gain * 0.7, attack: 0.002 });
  for (let i = 0; i < 5; i++) noise(rig, { filter: 'bandpass', f0: jit(1500, 0.3), f1: jit(1100, 0.3), q: 18, start: start + 0.08 + i * 0.045 * jit(1, 0.3), dur: 0.035, gain: gain * 0.25, attack: 0.004 });   // きしむ繊維
  tone(rig, { type: 'triangle', f0: 110, f1: 70, start: start + 0.02, dur: 0.14, gain: gain * 0.45, attack: 0.006 });
}

/** ガラスが割れる：高い破片の粒が、ばらばらに落ちていく */
function glassBreak(rig, { start = 0, gain = 0.2 } = {}) {
  noise(rig, { filter: 'highpass', f0: 5200, f1: 2600, q: 0.7, start, dur: 0.09, gain, attack: 0.001 });
  noise(rig, { filter: 'bandpass', f0: 2400, f1: 1200, q: 1.5, start, dur: 0.16, gain: gain * 0.6, attack: 0.002 });
  for (let i = 0; i < 9; i++) {
    const t = start + 0.05 + Math.pow(Math.random(), 1.6) * 0.7;
    tone(rig, { type: 'sine', f0: jit(3400 + 2400 * Math.random(), 0.1), start: t, dur: 0.05 + 0.08 * Math.random(), gain: gain * 0.12 * (0.5 + Math.random()), attack: 0.001 });
  }
}

export const GIRL_MOTIF_SYNTH = {
  // ================= 女の子の合図 =================
  // 「捕まえた♡」：耳元で吸う息 → 唇の「ちゅ」→ 二音「ん、ふ♡」→ 鼓動。k：強さ（湿りと鼓動の重さ）
  girlClaim(rig) {
    const k = K(rig, 0.5);
    rig.rate = 1;   // 合図の形は崩さない（高さの揺らぎをかけない）
    rig.fixed = true;   // 作り置き（core/seBake.js）で鳴らすときも、揺らさない
    breath(rig, { dur: 0.16, gain: 0.07 + 0.03 * k, inhale: true, mouth: 0.4 });
    smack(rig, { start: 0.12, gain: 0.2 + 0.08 * k, pitch: 1.05 });
    grains(rig, { src: 'kiss', start: 0.16, dur: 0.12, count: 1 + Math.round(2 * k), len: [0.02, 0.045], rate: [0.8, 1.1], gain: 0.1 + 0.06 * k, filter: 'bandpass', f: 1500, q: 0.8 });   // 唾の粒
    claimTwoNotes(rig, { start: 0.24, base: 392, gain: 0.055 + 0.03 * k });
    softThump(rig, { start: 0.3, gain: 0.22 + 0.16 * k });
    if (k > 0.6) softThump(rig, { start: 0.62, gain: 0.16 + 0.1 * k });
    breath(rig, { start: 0.7, dur: 0.35, gain: 0.045 + 0.02 * k, mouth: 0.3 });   // 満足した、ふぅ……
  },
  // 笑い：くすくす（1〜3 人）。k：人数と大きさ。自分から負けた・しくじった・見られている
  girlMock(rig) {
    const k = K(rig, 0.5);
    const n = 1 + Math.round(2 * k);
    for (let i = 0; i < n; i++) {
      giggle(rig, { start: i * (0.13 + 0.07 * Math.random()), n: 3 + Math.round(2 * Math.random()), f: [330, 290, 365][i] * jit(1, 0.04), gain: (0.08 + 0.045 * k) * (i ? 0.75 : 1), open: i === 0 && k > 0.5 });
    }
    roomTail(rig, 0.3, 0.02, 0.3);
  },

  // ================= 誘惑して狩る（2026-12-07。battle/combatHunt.js） =================
  // 抑制の香：甘い煙を、深く吸いこむ。低いうなりが、すうっと消える
  incenseHuff(rig) {
    breath(rig, { dur: 0.9, gain: 0.09, inhale: true, mouth: 0.25 });
    noise(rig, { filter: 'bandpass', f0: 700, f1: 1500, q: 1.2, dur: 1.3, gain: 0.05, attack: 0.5 });
    vib(rig, { type: 'sine', f0: 196, f1: 185, start: 0.2, dur: 1.6, gain: 0.05, attack: 0.5, vibHz: 3, vibDepth: 2 });
    chime(rig, { f: 1175, start: 0.5, dur: 1.2, gain: 0.04, bright: 0.4 });
  },
  // 通りすがりの罠：縄がはね上がり、締まる → 遠くから、くすくす
  snareSnap(rig) {
    ropeSnap(rig, { gain: 0.26 });
    ropeSnap(rig, { start: 0.16, gain: 0.14 });
    heartbeat(rig, { start: 0.3, gain: 0.2 });
    giggle(rig, { start: 0.55, n: 4, f: 340, gain: 0.075 });
    giggle(rig, { start: 0.7, n: 3, f: 300, gain: 0.055 });
  },
  // 香が切れた：うなりが持ち上がり、いくつもの笑い。鼓動が速くなる
  huntTurnback(rig) {
    vib(rig, { type: 'sawtooth', f0: 82, f1: 123, dur: 1.4, gain: 0.05, attack: 0.6, vibHz: 4, vibDepth: 3 });
    noise(rig, { filter: 'bandpass', f0: 300, f1: 1400, q: 1.1, dur: 1.4, gain: 0.06, attack: 0.9 });
    for (let i = 0; i < 4; i++) heartbeat(rig, { start: 0.3 + i * (0.42 - 0.06 * i), gain: 0.17 + 0.035 * i });
    giggle(rig, { start: 0.9, n: 4, f: 350, gain: 0.08, open: true });
    giggle(rig, { start: 1.05, n: 3, f: 295, gain: 0.07 });
    giggle(rig, { start: 1.2, n: 4, f: 380, gain: 0.065 });
  },
  // 降参のふり：ぎゅっと抱きつく（布・肌）→ 「あはっ」と笑う
  girlLie(rig) {
    noise(rig, { filter: 'lowpass', f0: 240, f1: 520, q: 1.1, dur: 0.22, gain: 0.08, attack: 0.15 });   // 寄ってくる
    noise(rig, { filter: 'highpass', f0: 2600, f1: 3800, q: 0.7, start: 0.05, dur: 0.3, gain: 0.04, attack: 0.1 });   // 衣ずれ
    skinHit(rig, { start: 0.18, gain: 0.06, body: 0.7, bright: 0.85 });
    noise(rig, { filter: 'lowpass', f0: 150, f1: 380, q: 2.2, start: 0.2, dur: 0.4, gain: 0.18, attack: 0.2 });   // ぎゅう
    laughBit(rig, { start: 0.62, f: 420, gain: 0.11, open: true });   // あはっ
    giggle(rig, { start: 0.75, n: 3, f: 360, gain: 0.085 });
    softThump(rig, { start: 0.66, gain: 0.2 });
  },
  // 看病：とん、とん、と撫でる手と、低い子守唄の二音、寝息
  nurseCoo(rig) {
    for (let i = 0; i < 3; i++) skinHit(rig, { start: i * 0.32, gain: 0.022, body: 0.4, bright: 0.7 });
    hum(rig, { start: 0.05, dur: 0.45, f: 262, bend: 1.0, gain: 0.075, shape: 'u', breathy: 0.7 });
    hum(rig, { start: 0.52, dur: 0.6, f: 220, bend: 0.97, gain: 0.075, shape: 'n', breathy: 0.8 });
    breath(rig, { start: 1.0, dur: 0.5, gain: 0.07, mouth: 0.2 });
  },
  // お腹を空かせた子が目覚める：ごくっ、ごくっ → 満ちていく脈 → 合図の二音（高く）
  hungryAwake(rig) {
    gulpReal(rig, { start: 0, g: 1.1, k: 0.6 });
    gulpReal(rig, { start: 0.34, g: 1.2, k: 0.8 });
    suckReal(rig, { start: 0.05, dur: 0.5, gain: 0.08, s: 0.7 });
    vib(rig, { type: 'sawtooth', f0: 98, f1: 196, start: 0.6, dur: 0.9, gain: 0.05, attack: 0.5, vibHz: 5, vibDepth: 4 });
    claimTwoNotes(rig, { start: 1.0, base: 466, gain: 0.07 });
    softThump(rig, { start: 1.05, gain: 0.35 });
  },
  // 約束のお守りをもらう：やさしい鐘と、あたたかい和音
  promiseGive(rig) {
    [784, 988, 1175].forEach((f, i) => chime(rig, { f, start: i * 0.12, dur: 1.4, gain: 0.07, bright: 0.7 }));
    tone(rig, { type: 'sine', f0: 196, start: 0.1, dur: 1.6, gain: 0.07, attack: 0.3 });
    tone(rig, { type: 'sine', f0: 294, start: 0.2, dur: 1.5, gain: 0.05, attack: 0.3 });
  },
  // 約束が砕ける：ガラスが割れ、和音が濁って沈み、重い鼓動
  promiseShatter(rig) {
    glassBreak(rig, { gain: 0.26 });
    [784, 740, 622].forEach((f, i) => chime(rig, { f, start: 0.15 + i * 0.1, dur: 1.2, gain: 0.06, bright: 0.5 }));
    tone(rig, { type: 'sine', f0: 147, f1: 98, start: 0.2, dur: 1.4, gain: 0.12, attack: 0.2 });
    heartbeat(rig, { start: 0.9, gain: 0.3 });
  },

  // ================= 仲間の危機（2026-12-07） =================
  // params：k 危機の度合い（0〜1）・voice 'priest' | 'mage' | 'monk'・kind 'caught'（捕まった）| 'pulse'（吸われ続けている）| 'brink'（果てる寸前）| 'fall'（果てた・堕ちた）| 'taken'（さらわれた）
  //   警報の二音（増四度。k で濁る）・速くなる鼓動・仲間の、呼ぶ声（勇者さま……！）
  companionPeril(rig) {
    const k = K(rig, 0.5);
    const kind = rig.params?.kind ?? 'pulse';
    const voice = rig.params?.voice;
    const base = (voice === 'mage' ? 370 : voice === 'monk' ? 345 : 315) * (1 + 0.18 * k);
    rig.rate = 1;
    rig.fixed = true;
    // 警報：低い二音が交互に（危機が深いほど、濁って速い）
    const beats = kind === 'pulse' ? 2 : 3 + Math.round(2 * k);
    const gap = 0.3 - 0.12 * k;
    for (let i = 0; i < beats; i++) {
      const f = i % 2 ? 233 : 330;   // 増四度
      vib(rig, { type: 'triangle', f0: f * (1 - 0.02 * k), f1: f * (0.97 - 0.03 * k), start: i * gap, dur: gap * 0.9, gain: 0.03 + 0.03 * k, attack: 0.02, vibHz: 7 + 6 * k, vibDepth: 3 + 8 * k });
    }
    // 鼓動：危機が深いほど、速く強く
    const hb = kind === 'pulse' ? 2 : 3 + Math.round(3 * k);
    const hg = 0.5 - 0.22 * k;
    for (let i = 0; i < hb; i++) heartbeat(rig, { start: 0.05 + i * hg, gain: 0.16 + 0.17 * k });
    // 仲間の声
    if (kind === 'caught' || kind === 'taken') {
      breath(rig, { start: 0.02, dur: 0.14, gain: 0.08, inhale: true, mouth: 0.8 });   // ひっ
      hum(rig, { start: 0.15, dur: 0.18, f: base * 1.25, bend: 1.08, gain: 0.07, shape: 'a', breathy: 0.6 });   // ゆう
      hum(rig, { start: 0.36, dur: 0.38, f: base * 1.33, bend: 0.82, gain: 0.08, shape: 'a', breathy: 0.7 });   // しゃ……さま！
      if (kind === 'taken') hum(rig, { start: 0.9, dur: 0.6, f: base * 1.1, bend: 0.75, gain: 0.05, shape: 'u', breathy: 0.9 });   // 遠ざかる
    } else if (kind === 'brink') {
      for (let i = 0; i < 3; i++) breath(rig, { start: 0.1 + i * 0.22, dur: 0.12, gain: 0.06 + 0.02 * k, inhale: i % 2 === 0, mouth: 0.7 });
      hum(rig, { start: 0.75, dur: 0.6 + 0.3 * k, f: base * 1.4, bend: 0.78, gain: 0.07 + 0.03 * k, shape: 'a', breathy: 0.8 });   // だめ……っ
    } else if (kind === 'fall') {
      hum(rig, { start: 0.1, dur: 0.9, f: base * 1.45, bend: 0.7, gain: 0.08, shape: 'a', breathy: 0.75 });
      noise(rig, { filter: 'lowpass', f0: 1200, f1: 250, q: 0.8, start: 0.4, dur: 1.4, gain: 0.08, attack: 0.3 });
      tone(rig, { type: 'sine', f0: 110, f1: 55, start: 0.5, dur: 1.4, gain: 0.14, attack: 0.2 });
      giggle(rig, { start: 1.2, n: 4, f: 320, gain: 0.075 });   // 吸った子が、笑う
    } else if (Math.random() < 0.3 + 0.5 * k) {
      hum(rig, { start: 0.2, dur: 0.3 + 0.2 * k, f: base * (1.15 + 0.2 * k), bend: 0.85, gain: 0.04 + 0.03 * k, shape: k > 0.5 ? 'a' : 'u', breathy: 0.85 });
    }
  },

  // 仲間を奪った子の、湿った吸い上げ（ちゅるっ）。仲間の危機の pulse に重ねる
  companionSlurp(rig) {
    const k = K(rig, 0.5);
    suckReal(rig, { dur: 0.3 + 0.2 * k, gain: 0.08 + 0.05 * k, s: k });
    slosh(rig, { start: 0.15, dur: 0.25, count: 5 + Math.round(5 * k), lo: 300, hi: 1800, gain: 0.04 + 0.02 * k });
    smack(rig, { start: 0.35 + 0.2 * k, gain: 0.12 + 0.05 * k });
  }
};
