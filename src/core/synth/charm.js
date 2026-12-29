// File: src/core/synth/charm.js
// 女の子の技に重ねる「魅了・ドレインの音」（設計は data/skillSounds.js、鳴らす所は battle/skillVoice.js）
//   2026-12-29：音の高さを並べた「ふし」と、22 種類の楽器の音色をやめた（利用者「敵の技の、テレレレーみたいな電子音をはずしてください」）。
//     いまは、からだの音だけ：息・ささやき・吸い上げ・飲みこむ音・衣ずれ・鼓動
//     skillTell … 予告：息を吸う・衣ずれ・吸い上げの気配（気分ごと）と、鼓動ひとつ
//     skillAura … 技が来た：気分（m）ごとの、からだの音
//     skillCut  … しのいだ：吸いかけた息が、途中で抜ける
//     charmSink … 我慢が減った（主人公の側）：はっ、と息をのみ、力の抜けた息がもれる。鼓動
//     drainFill … 経験値を吸われた（その子の側）：ごくっ、と飲みこみ、満足の息
//     heroSweet … 主人公のスキルに重ねる：堕ちているほど、甘い息と声が混じる
//   2026-12-29：息・鼓動・衣ずれ・水・風を、本物の録音に（core/synth/real.js・core/grainBank.js の clip）
//   決まり：① 音の高さを順に並べない（tools/test-skill-voice.mjs が見張る） ② rig.params と乱数だけで作る（作り置きのため）
import { tone, noise, breath, hum, heartbeat, bubble, syllables, slosh } from '../synthParts.js';
import { wetBits, giggle } from './parts.js';
import { ebb, fizz, pullIn, silk, undertow, wind } from './real.js';
import { clamp01 } from '../util.js';

// ---- 部品 ----
/** その子の息づかい（params.b。女の子ごと。data/skillSounds.js の girlBreathOf）：口の開き・長さ */
const BREATHS = [{ mouth: 0.22, len: 1.14 }, { mouth: 0.42, len: 1 }, { mouth: 0.62, len: 0.88 }];
const breathOf = (P) => BREATHS[P.b ?? 1] ?? BREATHS[1];

/** 衣ずれ：布が肌をすべる */
const rustle = (rig, { t = 0, dur = 0.24, g = 0.05, shape = 'out' }) => silk(rig, { start: t, dur: dur * 1.2, gain: g * 0.9, shape });
/** 吸い上げ：つながった一息で、だんだん速く・高く。脈（どく、どく）が、下で n 回打つ */
function suction(rig, { t = 0, dur = 0.6, n = 4, g = 0.1, s = 0.5 }) {
  pullIn(rig, { start: t, dur, gain: g * 1.35, s });
  const step = dur / n;
  for (let k = 0; k < n; k++) tone(rig, { type: 'sine', f0: 92 + 8 * k, f1: 58, start: t + k * step, dur: step * 0.8, gain: g * (0.55 + 0.5 * k / n), attack: step * 0.25 });
  wetBits(rig, { start: t, dur, count: 2 + Math.round(3 * s), lo: 600, hi: 2600, q: 14, gain: g * 0.3 });
}
/** ごくっ：のどを通る */
function gulp(rig, t, g, low = 1) {
  tone(rig, { type: 'triangle', f0: 170 * low, f1: 62 * low, start: t, dur: 0.12, gain: g, attack: 0.004 });
  noise(rig, { filter: 'lowpass', f0: 760, f1: 180, q: 1.8, start: t, dur: 0.09, gain: g * 0.6, attack: 0.003 });
  bubble(rig, { start: t + 0.055, f: 330 * low, rise: 1.8, dur: 0.05, gain: g * 0.4 });
  fizz(rig, { start: t + 0.05, dur: 0.12, gain: g * 0.35, rate: 0.62 * low });   // のどの奥を、流れていく
}

/** 気分ごとの、技が来たときの音。R：{ k 強さ, B 息づかい }。山（当たる瞬間に重ねる所）は battle/skillVoice.js の PEAK */
export const MOODS = {
  // 魅了：息が近づいて、耳もとで、ふぅ……っとほどける。ささやきと鼓動
  charm(rig, { k, B }) {
    breath(rig, { dur: 0.3, gain: 0.06 + 0.03 * k, inhale: true, mouth: B.mouth });
    breath(rig, { start: 0.3, dur: 0.62 * B.len, gain: 0.1 + 0.05 * k, mouth: B.mouth });
    syllables(rig, { start: 0.42, count: 3, gap: 0.1 * B.len, f0: 3000, spread: 700, q: 4, gain: 0.05 + 0.02 * k });
    wind(rig, { start: 0, gain: 0.05 + 0.03 * k, rate: 0.62, lp: 1500, attack: 0.2 });   // あたたかい空気が、寄ってくる
    rustle(rig, { t: 0.1, dur: 0.3, g: 0.03 });
    heartbeat(rig, { start: 0.44, gain: 0.2 + 0.18 * k });
    if (k > 0.8) heartbeat(rig, { start: 0.98, gain: 0.24 });
  },
  // 吸い取り：吸い上げが脈打って、強くなる。最後に、ごくっ
  drain(rig, { k, B }) {
    suction(rig, { dur: 0.68, n: 4, g: 0.12 + 0.06 * k, s: 0.4 + 0.5 * k });
    gulp(rig, 0.72, 0.24 + 0.12 * k);
    if (k > 0.55) gulp(rig, 0.93, 0.18 + 0.1 * k, 0.9);
    breath(rig, { start: 0.98, dur: 0.44 * B.len, gain: 0.055 + 0.025 * k, mouth: B.mouth });
  },
  // 拘束：ゆっくり閉じてくる圧と、衣ずれ。鼓動が二つ
  hold(rig, { k, B }) {
    undertow(rig, { dur: 0.74, gain: 0.1 + 0.05 * k, rate: 0.55, lp: 420 });
    noise(rig, { filter: 'lowpass', f0: 180, f1: 440, q: 1.6, dur: 0.74, gain: 0.08 + 0.04 * k, attack: 0.5 });
    rustle(rig, { t: 0.06, dur: 0.5, g: 0.075 + 0.025 * k, shape: 'in' });
    silk(rig, { start: 0.6, dur: 0.16, gain: 0.09, rate: 0.8 });
    noise(rig, { filter: 'lowpass', f0: 520, f1: 160, q: 1.4, start: 0.6, dur: 0.22, gain: 0.14 + 0.06 * k, attack: 0.02 });   // ぎゅっ
    heartbeat(rig, { start: 0.46, gain: 0.24 + 0.16 * k });
    heartbeat(rig, { start: 0.94, gain: 0.28 + 0.18 * k });
    breath(rig, { start: 0.72, dur: 0.6 * B.len, gain: 0.07 + 0.03 * k, mouth: B.mouth * 0.7 });
  },
  // 予告・宣言：足もとから、低い空気がせり上がる。息をひそめて、どくん
  omen(rig, { k, B }) {
    undertow(rig, { dur: 0.86, gain: 0.13 + 0.05 * k, rate: 0.5, lp: 380 });
    noise(rig, { filter: 'lowpass', f0: 110, f1: 320, q: 1.8, dur: 0.86, gain: 0.1 + 0.05 * k, attack: 0.7 });
    wind(rig, { dur: 0.8, gain: 0.045 + 0.03 * k, rate: 0.55, rateTo: 1.0, lp: 900, lpTo: 2600, attack: 0.6 });
    breath(rig, { start: 0.28, dur: 0.5, gain: 0.05 + 0.02 * k, inhale: true, mouth: B.mouth });
    heartbeat(rig, { start: 0.78, gain: 0.32 + 0.2 * k });
  },
  // からかい・動く：すっと右へ、さっと左へ。くすくす
  trick(rig, { B }) {
    wind(rig, { src: 'swish', gain: 0.11, rate: 0.9, lp: 6000, pan: -0.5 });
    wind(rig, { src: 'swish', start: 0.22, gain: 0.1, rate: 1.1, lp: 6000, pan: 0.5 });
    rustle(rig, { t: 0.16, dur: 0.2, g: 0.08 });
    giggle(rig, { start: 0.42, n: 3, f: 320, gain: 0.045, open: B.mouth > 0.5 });
  },
  // 術：空気が、ひと回りして、包んでくる
  spell(rig, { k, B }) {
    for (let i = 0; i < 3; i++) wind(rig, { start: i * 0.2, dur: 0.44, gain: (0.09 + 0.035 * k) * (1 - 0.15 * i), rate: i % 2 ? 1.05 : 0.7, rateTo: i % 2 ? 0.7 : 1.05, lp: 2600, attack: 0.16, pan: [-0.7, 0, 0.7][i] });   // 左から右へ、ひと回り
    undertow(rig, { dur: 0.76, gain: 0.09, rate: 0.6, lp: 460 });
    breath(rig, { start: 0.5, dur: 0.5 * B.len, gain: 0.1 + 0.03 * k, mouth: B.mouth });
  },
  // ふつうの一撃：短い息だけ（毎ターン鳴るので）
  hit(rig, { B }) {
    breath(rig, { dur: 0.24 * B.len, gain: 0.13, mouth: B.mouth });
  },
  // 奥義：息をのみ、吸い上げが駆けあがって、どくんと沈む。長い息
  ult(rig, { k, B }) {
    breath(rig, { dur: 0.36, gain: 0.1, inhale: true, mouth: B.mouth });
    suction(rig, { t: 0.3, dur: 0.72, n: 5, g: 0.12 + 0.05 * k, s: 0.9 });
    noise(rig, { filter: 'lowpass', f0: 160, f1: 520, q: 1.4, start: 0.2, dur: 0.82, gain: 0.09, attack: 0.7 });
    tone(rig, { type: 'sine', f0: 92, f1: 38, start: 1.02, dur: 0.55, gain: 0.4 + 0.12 * k, attack: 0.004 });
    ebb(rig, { start: 1.02, dur: 0.7, gain: 0.13, low: 0 });
    gulp(rig, 1.14, 0.2 + 0.08 * k);
    heartbeat(rig, { start: 1.4, gain: 0.38 });
    breath(rig, { start: 1.26, dur: 0.76 * B.len, gain: 0.1, mouth: B.mouth });
  }
};

const K = (rig, d = 0.5) => clamp01(rig.params?.k ?? d);

export const CHARM_SYNTH = {
  /** 予告：気分ごとの気配と、鼓動ひとつ */
  skillTell(rig) {
    const P = rig.params ?? {};
    const B = breathOf(P);
    if (P.m === 'drain' || P.m === 'ult') suction(rig, { t: 0.08, dur: 0.44, n: 3, g: 0.075, s: 0.3 });
    else if (P.m === 'hold') rustle(rig, { t: 0.04, dur: 0.42, g: 0.075, shape: 'in' });
    else if (P.m === 'omen') undertow(rig, { dur: 0.6, gain: 0.13, rate: 0.5, lp: 360 });
    else if (P.m === 'spell') wind(rig, { dur: 0.6, gain: 0.06, rate: 0.6, rateTo: 0.95, lp: 1600, attack: 0.4 });
    else if (P.m === 'trick') rustle(rig, { t: 0, dur: 0.2, g: 0.07 });
    breath(rig, { start: 0.06, dur: 0.46 * B.len, gain: 0.08, inhale: true, mouth: B.mouth });
    heartbeat(rig, { start: 0.5, gain: 0.22 });
  },
  /** 技が来た */
  skillAura(rig) {
    const P = rig.params ?? {};
    (MOODS[P.m] ?? MOODS.charm)(rig, { k: K(rig), B: breathOf(P) });
  },
  /** しのいだ：吸いかけた息が、途中で抜ける。残念そうな、ふぅん */
  skillCut(rig) {
    const B = breathOf(rig.params ?? {});
    breath(rig, { dur: 0.2, gain: 0.08, inhale: true, mouth: B.mouth });
    wind(rig, { src: 'swish', start: 0.2, gain: 0.06, rate: 0.9, rateTo: 0.6, lp: 3600, lpTo: 900 });
    hum(rig, { start: 0.44, dur: 0.3, f: 300, bend: 0.82, gain: 0.04, shape: 'n', breathy: 0.9 });
  },
  /** 我慢が減った（主人公の側）：はっ、と息をのみ、ふるえる息がもれる。k：減った多さ */
  charmSink(rig) {
    const k = K(rig);
    breath(rig, { dur: 0.13, gain: 0.08 + 0.03 * k, inhale: true, mouth: 0.6 });
    const n = 2 + Math.round(2 * k);   // ふるえて、とぎれとぎれに
    for (let i = 0; i < n; i++) breath(rig, { start: 0.17 + i * 0.13, dur: i === n - 1 ? 0.34 + 0.2 * k : 0.15, gain: (0.09 + 0.04 * k) * (1 - 0.12 * i), mouth: 0.55 });
    heartbeat(rig, { start: 0.1, gain: 0.26 + 0.24 * k });
    if (k > 0.55) heartbeat(rig, { start: 0.58, gain: 0.26 + 0.16 * k });
    ebb(rig, { start: 0.12, dur: 0.5 + 0.35 * k, gain: 0.035 + 0.035 * k, low: 0.25 });   // 張っていた気が、ゆるんで流れる
  },
  /** 経験値を吸われた（その子の側）：ごくっ（多いほど何度も）→ からだの奥があたたまって、満足の息。k：吸われた多さ */
  drainFill(rig) {
    const k = K(rig);
    const n = 1 + Math.round(2 * k);
    for (let i = 0; i < n; i++) gulp(rig, i * 0.17, 0.22 + 0.05 * i, 1 - 0.06 * i);
    slosh(rig, { start: 0.02, dur: n * 0.17, count: 3 + 2 * n, lo: 300, hi: 1500, gain: 0.03, dense: 0.2 });
    const t0 = n * 0.17 - 0.02;
    noise(rig, { filter: 'lowpass', f0: 150, f1: 340, q: 1.6, start: t0, dur: 0.5, gain: 0.08 + 0.05 * k, attack: 0.2 });   // あたたまる
    heartbeat(rig, { start: t0 + 0.12, gain: 0.12 + 0.14 * k });   // 吸った力で、その子の胸が鳴る
    hum(rig, { start: t0 + 0.2, dur: 0.34 + 0.12 * k, f: 262, bend: 0.9, gain: 0.034 + 0.02 * k, shape: 'n', breathy: 0.9 });
    breath(rig, { start: t0 + 0.4, dur: 0.5, gain: 0.065 + 0.03 * k, mouth: 0.4 });
  },
  /** 主人公のスキルに重ねる：堕ちているほど（k）、甘い息と声が混じる */
  heroSweet(rig) {
    const k = K(rig, 0.3);
    breath(rig, { start: 0.08, dur: 0.44 + 0.3 * k, gain: 0.04 + 0.045 * k, mouth: 0.5 });
    if (k > 0.25) hum(rig, { start: 0.2, dur: 0.38, f: 280, bend: 0.88, gain: 0.02 + 0.03 * k, shape: 'u', breathy: 1.1 });
    if (k > 0.5) heartbeat(rig, { start: 0.3, gain: 0.12 + 0.16 * k });
  }
};
