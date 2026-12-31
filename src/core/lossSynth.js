// File: src/core/lossSynth.js
// 2026-12-11：主人公が「失う」ときの音（audio.js の SYNTH の、いちばん最後に重ねる）。
//   ねらい：損をした瞬間を、耳だけでも分かるように。どれも「甘く沈む」方向（ピンクとハートの世界の音色）で、
//   明るい・ごほうびっぽい音（上がる和音・きらめき）は使わない。重さは params.k（0〜1）で変える
//     ・我慢：張った糸がきしんで、ぷつっと切れる（段を越えたとき）／砂糖が溶けるように、じゅわっと減る（減るたび）
//     ・経験値の濃さ：とろっと粘る泡（濃くなるたび）／熟れていく、重い甘い和音（倍率の段を越えたとき）
//     ・HP（絶頂のときだけ）：胸の奥のハートに、ひびが入る
//     ・能力を奪われた（戻らない）：吸い上げられて、空っぽの音が残る。能力ごとに、壊れ方が違う
//     ・自分のスキルウェブのノード：砕ける／吸い取られる／その子の色に塗り替えられる
//     ・拘束中に、その子のウェブが進んだ：とくん、とくん……と、進むほど近く重くなる（相手が育つ＝こちらの損）
//   部品は synthParts（鈴・息・鼻声・泡）。音の部品の数（audio.js の maxSources）を食いすぎないよう、1 つの音で 40 個ほどまで
import { tone, noise, vib, chime, heartbeat, bubble, slosh, smack, breath, hum, suckReal } from './synthParts.js';
import { clamp01 } from './util.js';
import { jit, coinClink } from './synth/parts.js';
import { ebb, fizz, pullIn, silk, undertow, wind } from './synth/real.js';

const K = (rig, d = 0.5) => clamp01(rig.params?.k ?? d);

/** 状態異常の音。どれも 0.5〜1 秒 */
const AFFLICT = {
  // 動けない：息が止まり、鼓動だけが、ひとつ大きく
  charmed(rig) { breath(rig, { dur: 0.22, gain: 0.13, inhale: true, mouth: 0.6 }); undertow(rig, { start: 0.1, dur: 0.7, gain: 0.07, rate: 0.45, lp: 320 }); heartbeat(rig, { start: 0.32, gain: 0.5 }); },
  // 足どめ：足もとで布がからみ、ずん、と重くなる
  footTamed(rig) { silk(rig, { dur: 0.34, gain: 0.1, rate: 0.85, shape: 'in' }); tone(rig, { type: 'sine', f0: 92, f1: 46, start: 0.3, dur: 0.24, gain: 0.3, attack: 0.004 }); undertow(rig, { start: 0.28, dur: 0.4, gain: 0.08, rate: 0.55, toLow: true, lp: 320 }); },
  // 見とれ：まわりの音が、すうっと引いて、耳の奥に鼓動だけ
  gazeLocked(rig) { wind(rig, { dur: 0.5, gain: 0.08, rate: 1.0, rateTo: 0.5, lp: 5200, lpTo: 420, attack: 0.05 }); heartbeat(rig, { start: 0.46, gain: 0.3 }); breath(rig, { start: 0.6, dur: 0.4, gain: 0.06, mouth: 0.6 }); },
  // 夢の霧：あたたかい霧が、左右から包む
  dreamFog(rig) { wind(rig, { dur: 0.9, gain: 0.08, rate: 0.5, lp: 1500, attack: 0.45, pan: -0.7 }); wind(rig, { start: 0.14, dur: 0.9, gain: 0.08, rate: 0.55, lp: 1500, attack: 0.45, pan: 0.7 }); fizz(rig, { start: 0.2, dur: 0.6, gain: 0.02, rate: 0.7 }); },
  // 骨抜き：長い息といっしょに、力が下へ流れて、くたっ
  limp(rig) { breath(rig, { dur: 0.6, gain: 0.208, mouth: 0.7 }); ebb(rig, { start: 0.08, dur: 0.65, gain: 0.128, low: 0.4 }); silk(rig, { start: 0.42, dur: 0.24, gain: 0.112, rate: 0.8 }); },
  // 吸われやすい：衣をめくられて、ひやっと風が入る
  weakExposed(rig) { silk(rig, { dur: 0.26, gain: 0.176, rate: 1.25 }); wind(rig, { src: 'swish', start: 0.12, gain: 0.112, rate: 0.8, lp: 5200 }); breath(rig, { start: 0.3, dur: 0.24, gain: 0.176, inhale: true, mouth: 0.6 }); },
  // 我慢のゆるみ：せき止めていたものが、ちょろちょろと漏れだす
  manaLeak(rig) { fizz(rig, { dur: 0.7, gain: 0.168, rate: 1.2 }); undertow(rig, { start: 0.05, dur: 0.75, gain: 0.168, rate: 1.1, toLow: true, lp: 900 }); for (let i = 0; i < 3; i++) bubble(rig, { start: 0.12 + 0.2 * i, f: 620 - 60 * i, rise: 1.6, dur: 0.05, gain: 0.14 }); },
  // 脱力：指から力が抜けて、だらり
  handLed(rig) { silk(rig, { dur: 0.3, gain: 0.102, rate: 1.0 }); ebb(rig, { start: 0.05, dur: 0.5, gain: 0.102, pitch: 1.1, low: 0.3 }); tone(rig, { type: 'sine', f0: 110, f1: 62, start: 0.42, dur: 0.14, gain: 0.261, attack: 0.004 }); },
  // 暴発寸前：奥で煮えて、鼓動が速くなっていく
  condensed(rig) { fizz(rig, { dur: 0.8, gain: 0.06, rate: 0.55 }); undertow(rig, { dur: 0.85, gain: 0.09, rate: 0.6, lp: 420 }); heartbeat(rig, { start: 0.1, gain: 0.34 }); heartbeat(rig, { start: 0.5, gain: 0.44 }); },
  // 媚薬：甘い霧を吸って、からだの奥が、とくん
  aphro(rig) { fizz(rig, { dur: 0.35, gain: 0.05, rate: 0.9 }); breath(rig, { start: 0.12, dur: 0.4, gain: 0.1, inhale: true, mouth: 0.5 }); heartbeat(rig, { start: 0.5, gain: 0.34 }); breath(rig, { start: 0.62, dur: 0.4, gain: 0.09, mouth: 0.7 }); }
};

// ---- 部品 ----

/** 張りつめた糸のきしみ（高く細い音が、少しずつ上ずる） */
function threadStrain(rig, { start = 0, dur = 0.3, f = 1180, gain = 0.03 } = {}) {
  vib(rig, { type: 'triangle', f0: f, f1: f * 1.06, start, dur, gain, attack: dur * 0.7, vibHz: 23, vibDepth: f * 0.012, release: 0.15 });
  noise(rig, { filter: 'bandpass', f0: f * 1.3, f1: f * 1.5, q: 14, start, dur, gain: gain * 0.9, attack: dur * 0.8 });
}

/** 糸が切れる：ぷつっ（鋭い擦れ）と、はね返る弦の余韻 */
function threadSnap(rig, { start = 0, gain = 0.12, f = 1180 } = {}) {
  noise(rig, { filter: 'highpass', f0: 4200, f1: 2400, q: 0.8, start, dur: 0.035, gain, attack: 0.001 });
  noise(rig, { filter: 'bandpass', f0: 2000, f1: 700, q: 2.5, start, dur: 0.07, gain: gain * 0.6, attack: 0.001 });
  tone(rig, { type: 'triangle', f0: f * 0.9, f1: f * 0.45, start: start + 0.005, dur: 0.22, gain: gain * 0.35, attack: 0.002 });
}

/** 底へ沈む鐘をひとつ（base を下げるほど重い）と、沈んでいく息。2026-12-29：下りてくる三音だったのを、ひとつに */
function sinkToll(rig, { start = 0, base = 330, gain = 0.1, dur = 1.0 } = {}) {
  chime(rig, { f: base, start, dur: dur * 1.3, gain: gain * 1.2, bright: 0.7 });
  noise(rig, { filter: 'bandpass', f0: 1500, f1: 260, q: 1.1, start, dur: dur * 0.7, gain: gain * 0.8, attack: 0.05 });
}

/** 水のしずく（ぽちゃ）：上から下へ音程が落ちる短い音 */
function drip(rig, { start = 0, f = 1500, gain = 0.04 } = {}) {
  tone(rig, { type: 'sine', f0: f * 1.6, f1: f, start, dur: 0.05, gain, attack: 0.002 });
  tone(rig, { type: 'sine', f0: f, f1: f * 0.55, start: start + 0.03, dur: 0.12, gain: gain * 0.6, attack: 0.004 });
}

/** 水晶の鈴（chime は低く丸めるので、ここは高いまま鳴らす） */
function crystal(rig, { start = 0, f = 2637, dur = 0.5, gain = 0.035 } = {}) {
  tone(rig, { type: 'sine', f0: f, f1: f * 0.997, start, dur, gain, attack: 0.002 });
  tone(rig, { type: 'sine', f0: f * 2.41, start, dur: dur * 0.4, gain: gain * 0.35, attack: 0.002 });
  tone(rig, { type: 'sine', f0: f * 1.003, start, dur: dur * 0.9, gain: gain * 0.5, attack: 0.002 });
}

/** 落ちていく欠片の、ちりちり（だんだん間が空き、低くなる） */
function shards(rig, { start = 0, n = 8, spread = 0.7, hi = 4200, lo = 1800, gain = 0.03 } = {}) {
  for (let i = 0; i < n; i++) {
    const u = i / Math.max(1, n - 1);
    const t = start + Math.pow(u, 1.5) * spread * jit(1, 0.12);
    const f = jit(hi + (lo - hi) * u, 0.12);
    tone(rig, { type: 'sine', f0: f, f1: f * 0.98, start: t, dur: 0.04 + 0.06 * Math.random(), gain: gain * (1 - 0.5 * u) * jit(1, 0.3), attack: 0.001 });
  }
}

/** 胸の奥の、つまずいた鼓動（ドッ……ドクッ。間がおかしい） */
function stumbleBeat(rig, { start = 0, gain = 0.5 } = {}) {
  heartbeat(rig, { start, gain });
  tone(rig, { type: 'triangle', f0: 76, f1: 44, start: start + 0.52, dur: 0.22, gain: gain * 0.9, attack: 0.008 });
  noise(rig, { filter: 'lowpass', f0: 240, f1: 80, q: 0.9, start: start + 0.52, dur: 0.07, gain: gain * 0.3, attack: 0.003 });
}

/** 吸い上げられる（低いところから、上へ・遠くへ抜けていく息の流れ） */
function pullAway(rig, { start = 0, dur = 0.5, gain = 0.09, f0 = 500, f1 = 3200 } = {}) {
  wind(rig, { start, dur, gain: gain * 0.55, rate: 0.6, rateTo: 1.15, lp: f0 * 2, lpTo: f1 * 1.5, attack: dur * 0.6 });   // 2026-12-29：本物の風に
  noise(rig, { filter: 'bandpass', f0, f1, q: 2.2, start, dur, gain: gain * 0.4, attack: dur * 0.6 });
}

/** 空っぽになった音：中身の抜けた、うつろな低い響き（すぐ消えない） */
function hollow(rig, { start = 0, f = 196, gain = 0.06, dur = 1.1 } = {}) {
  vib(rig, { type: 'sine', f0: f, f1: f * 0.94, start, dur, gain, attack: 0.12, vibHz: 3.2, vibDepth: f * 0.012, release: 0.7 });
  vib(rig, { type: 'sine', f0: f * 1.5, f1: f * 1.38, start: start + 0.04, dur: dur * 0.8, gain: gain * 0.3, attack: 0.15, vibHz: 2.7, vibDepth: f * 0.02, release: 0.7 });
  noise(rig, { filter: 'bandpass', f0: f * 2, f1: f * 1.6, q: 9, start, dur: dur * 0.7, gain: gain * 0.5, attack: 0.2 });
}

/** 金具が外れる：かちっ・かちゃ（守りがほどけた） */
function clasp(rig, { start = 0, gain = 0.12 } = {}) {
  noise(rig, { filter: 'bandpass', f0: 3400, q: 9, start, dur: 0.025, gain, attack: 0.001 });
  tone(rig, { type: 'square', f0: 2100, f1: 1900, start, dur: 0.02, gain: gain * 0.12, attack: 0.001 });
  noise(rig, { filter: 'bandpass', f0: 2600, q: 7, start: start + 0.07, dur: 0.04, gain: gain * 0.7, attack: 0.001 });
  tone(rig, { type: 'triangle', f0: 640, f1: 410, start: start + 0.07, dur: 0.2, gain: gain * 0.3, attack: 0.002 });
}

// ---- 音 ----

export const LOSS_SYNTH = {
  /**
   * 我慢が段（75・50・25・10%）を下へ越えた。k：深さ（0.25・0.5・0.75・1）
   *   張った糸がきしみ → ぷつっと切れる → 底へ沈む鐘 → 鼓動（深いほど速く・多く）。深い段では、女の子の「ん……♡」が耳元に
   */
  patienceThread(rig) {
    const k = K(rig, 0.5);
    const f = 1250 - 260 * k;   // 深いほど、糸が低く太い（もう張りが無い）
    threadStrain(rig, { dur: 0.26 - 0.08 * k, f, gain: 0.03 + 0.012 * k });
    const s = 0.26 - 0.08 * k;
    threadSnap(rig, { start: s, gain: 0.1 + 0.06 * k, f });
    sinkToll(rig, { start: s + 0.08, base: 262 - 66 * k, gain: 0.07 + 0.04 * k, dur: 0.9 + 0.4 * k });
    const beats = 1 + Math.round(k * 2);
    const gap = 0.62 - 0.22 * k;   // 深いほど速い鼓動
    for (let i = 0; i < beats; i++) heartbeat(rig, { start: s + 0.35 + i * gap, gain: 0.32 + 0.2 * k + 0.04 * i });
    if (k >= 0.7) {
      breath(rig, { start: s + 0.5, dur: 0.3, gain: 0.035 + 0.02 * k, inhale: true, mouth: 0.25 });
      hum(rig, { start: s + 0.78, dur: 0.5, f: 370, bend: 0.84, gain: 0.03 + 0.012 * k, shape: 'u', breathy: 0.85 });   // ん……♡（我慢の限界を、代わりに）
    }
  },

  /**
   * 我慢が削れた（減るたび。まとめて鳴らす）。k：減った量（最大値に対する割合を 0〜1 に）
   *   砂糖が溶けるような、じゅわっ → しずくが落ちる → 低く沈むふくらみ。大きく減るほど、しずくが多く低い
   */
  patienceMelt(rig) {
    const k = K(rig, 0.3);
    noise(rig, { filter: 'bandpass', f0: 5200, f1: 1600, q: 1.6, dur: 0.22 + 0.25 * k, gain: 0.05 + 0.05 * k, attack: 0.02 });   // じゅわっ
    noise(rig, { filter: 'highpass', f0: 7000, f1: 3800, q: 0.7, dur: 0.15 + 0.1 * k, gain: 0.025 + 0.02 * k, attack: 0.01 });
    const n = 2 + Math.round(k * 3);
    for (let i = 0; i < n; i++) drip(rig, { start: 0.08 + i * (0.09 + 0.03 * Math.random()), f: jit(1500 - 500 * k - 90 * i, 0.06), gain: 0.04 * (1 - 0.12 * i) });
    tone(rig, { type: 'sine', f0: 220 - 50 * k, f1: 130 - 30 * k, start: 0.05, dur: 0.5 + 0.3 * k, gain: 0.07 + 0.06 * k, attack: 0.08 });   // 沈むふくらみ
    if (k > 0.45) chime(rig, { f: 330 - 60 * k, start: 0.12, dur: 0.8, gain: 0.05 + 0.04 * k, bright: 0.6 });
  },

  /**
   * 経験値が濃くなった（まとめて鳴らす）。k：いまの濃さの段（0〜1。濃いほど低く、粘る）
   *   とろっとした泡が、ゆっくり持ち上がって弾ける。下で、満ちていくような低いふくらみ
   */
  densityThicken(rig) {
    const k = K(rig, 0.3);
    const g = 0.5 + 0.5 * clamp01(rig.params?.amt ?? 0.5);   // 増えた量
    const f = 620 - 300 * k;
    bubble(rig, { f, rise: 1.35 - 0.2 * k, dur: 0.14 + 0.1 * k, gain: 0.07 * g });
    bubble(rig, { start: 0.09 + 0.04 * k, f: f * 0.78, rise: 1.3 - 0.2 * k, dur: 0.16 + 0.12 * k, gain: 0.055 * g });
    slosh(rig, { start: 0.02, dur: 0.24 + 0.2 * k, count: 5 + Math.round(4 * k), lo: 220, hi: 1200 - 400 * k, gain: 0.035 * g, dense: 0.6 + 0.3 * k });
    tone(rig, { type: 'sine', f0: 110 - 25 * k, f1: 150 - 30 * k, start: 0.04, dur: 0.45 + 0.25 * k, gain: 0.08 * g, attack: 0.2 });   // 満ちていく
    vib(rig, { type: 'triangle', f0: 523 - 120 * k, f1: 494 - 120 * k, start: 0.12, dur: 0.55, gain: 0.022 * g, attack: 0.15, vibHz: 4.5, vibDepth: 5, release: 0.6 });   // 甘い、うすい声
  },

  /**
   * 経験値の濃さが、倍率の段（×2・×3・×5・×10・×20・×40）を越えた。k：段の深さ（0〜1）
   *   熟れていく：粘る二つの声がゆっくりずり上がって重なり → どろっとした低い当たり → 甘く重い短調の和音 → 鼓動二つ
   */
  densityTier(rig) {
    const k = K(rig, 0.4);
    const b = 220 - 50 * k;
    vib(rig, { type: 'triangle', f0: b * 1.5, f1: b * 2, dur: 0.7, gain: 0.05, attack: 0.5, vibHz: 5, vibDepth: 6, release: 0.3 });
    vib(rig, { type: 'sine', f0: b * 1.49, f1: b * 2.38, start: 0.04, dur: 0.7, gain: 0.04, attack: 0.5, vibHz: 5.6, vibDepth: 7, release: 0.3 });
    slosh(rig, { start: 0.2, dur: 0.5, count: 9, lo: 200, hi: 900, gain: 0.04, dense: 0.8 });
    tone(rig, { type: 'sine', f0: 96 - 20 * k, f1: 52, start: 0.66, dur: 0.5, gain: 0.26 + 0.1 * k, attack: 0.01 });   // どろっ
    noise(rig, { filter: 'lowpass', f0: 600, f1: 150, q: 1.2, start: 0.66, dur: 0.25, gain: 0.08, attack: 0.005 });
    [1, 1.189].forEach((r) => chime(rig, { f: b * r, start: 0.7, dur: 1.5 + 0.3 * k, gain: 0.08 + 0.02 * k, bright: 0.8 }));   // 濁った和音を、ひとかたまりで
    heartbeat(rig, { start: 1.0, gain: 0.45 + 0.15 * k });
    heartbeat(rig, { start: 1.6 - 0.15 * k, gain: 0.38 + 0.15 * k });
  },

  /**
   * HP が減った（絶頂のときだけ）。k：減った割合
   *   深い当たり → 胸の奥のハートに、ひび（乾いたきしみ） → 底へ沈む鐘 → つまずいた鼓動
   */
  hpCrack(rig) {
    const k = K(rig, 0.5);
    tone(rig, { type: 'sine', f0: 92, f1: 34, dur: 0.6, gain: 0.32 + 0.12 * k, attack: 0.004 });
    tone(rig, { type: 'triangle', f0: 150, f1: 60, dur: 0.3, gain: 0.16, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 140, q: 1, dur: 0.3, gain: 0.12, attack: 0.002 });
    // ひび：短い乾いた擦れが、三つ・四つ走る
    for (let i = 0; i < 3 + Math.round(k); i++) {
      const t = 0.06 + i * 0.05 * jit(1, 0.3);
      noise(rig, { filter: 'bandpass', f0: jit(2600 - 300 * i, 0.1), f1: jit(1500, 0.1), q: 10, start: t, dur: 0.04, gain: 0.07 * (1 - 0.15 * i), attack: 0.001 });
    }
    sinkToll(rig, { start: 0.22, base: 220 - 45 * k, gain: 0.1 + 0.04 * k, dur: 1.2 });
    stumbleBeat(rig, { start: 0.55, gain: 0.5 + 0.15 * k });
  },

  /**
   * 能力を奪われた（戻らない。lossPopup）。params.kind：'maxMp'・'guard'・'resist'・'rp'・ほか
   *   どれも：吸い上げられて上へ抜ける → 空っぽの響きが残る。能力ごとに、壊れ方を一つ足す
   *     maxMp：器にひびが入って、中身がこぼれる／guard・resist：守りの金具が外れる／rp：小さな光の粒が、ばらばらに散る
   */
  statStolen(rig) {
    const kind = rig.params?.kind ?? '';
    const k = K(rig, 0.5);
    pullAway(rig, { dur: 0.45, gain: 0.11 + 0.04 * k });
    suckReal(rig, { start: 0.02, dur: 0.24, gain: 0.08, s: 0.5, pitch: 1.1 });
    tone(rig, { type: 'sine', f0: 120, f1: 48, start: 0.36, dur: 0.45, gain: 0.2 + 0.08 * k, attack: 0.01 });   // 抜けきった、どすん
    if (kind === 'maxMp') {
      noise(rig, { filter: 'bandpass', f0: 3000, f1: 1800, q: 6, start: 0.18, dur: 0.05, gain: 0.08, attack: 0.001 });   // ぴしっ
      noise(rig, { filter: 'bandpass', f0: 2300, f1: 1500, q: 9, start: 0.24, dur: 0.04, gain: 0.06, attack: 0.001 });
      slosh(rig, { start: 0.3, dur: 0.45, count: 8, lo: 250, hi: 1500, gain: 0.04, dense: 0.5 });   // こぼれる
      for (let i = 0; i < 3; i++) drip(rig, { start: 0.42 + i * 0.13, f: 1100 - 120 * i, gain: 0.03 });
    } else if (kind === 'guard' || kind === 'resist') {
      clasp(rig, { start: 0.16, gain: 0.11 });
      clasp(rig, { start: 0.34, gain: 0.08 });
      noise(rig, { filter: 'bandpass', f0: 700, f1: 420, q: 4, start: 0.42, dur: 0.25, gain: 0.04, attack: 0.05 });   // ほどけて、ずり落ちる
    } else if (kind === 'rp') {
      shards(rig, { start: 0.18, n: 7, spread: 0.55, hi: 3300, lo: 1500, gain: 0.025 });
    }
    hollow(rig, { start: 0.38, f: 208 - 30 * k, gain: 0.09 + 0.03 * k, dur: 1.0 + 0.3 * k });
    chime(rig, { f: 311, start: 0.4, dur: 1.1, gain: 0.1 + 0.03 * k, bright: 0.5 });
  },

  /** 自分のスキルウェブのノードが砕けた（こぼれた）。水晶の音 → ひび → 欠片が落ちる → ぽっかり空いた低い響き */
  webShatter(rig) {
    const k = K(rig, 0.6);
    crystal(rig, { f: 2349, dur: 0.35, gain: 0.06 });
    crystal(rig, { start: 0.04, f: 2489, dur: 0.3, gain: 0.045 });   // 半音ずれて、濁る
    noise(rig, { filter: 'highpass', f0: 5200, f1: 2600, q: 0.7, start: 0.14, dur: 0.08, gain: 0.16 + 0.05 * k, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 1100, q: 1.6, start: 0.14, dur: 0.16, gain: 0.06, attack: 0.002 });
    shards(rig, { start: 0.2, n: 9, spread: 0.8, gain: 0.03 + 0.01 * k });
    tone(rig, { type: 'sine', f0: 120, f1: 60, start: 0.18, dur: 0.6, gain: 0.22 + 0.08 * k, attack: 0.01 });
    hollow(rig, { start: 0.4, f: 185, gain: 0.08 + 0.03 * k, dur: 1.1 });
    chime(rig, { f: 311, start: 0.42, dur: 1.1, gain: 0.08, bright: 0.5 });
  },

  /** 自分のスキルウェブのノードを、女の子に吸い取られた。水晶の音 → ちゅうっと吸われて上へ抜ける → その子の側で、甘い二音（満足げな「ん♡」） */
  webAbsorbed(rig) {
    const k = K(rig, 0.6);
    const ring = rig.params?.ring ?? Infinity;
    if (ring === 1) heartbeat(rig, { start: 0.08, gain: 0.58 });
    crystal(rig, { f: ring <= 3 ? 1568 : 2349, dur: ring <= 3 ? 0.7 : 0.4, gain: 0.035 });
    suckReal(rig, { start: 0.1, dur: 0.38, gain: 0.13, s: 0.65, pitch: 0.95 });
    pullAway(rig, { start: 0.08, dur: 0.55, gain: 0.12 + 0.04 * k, f0: 400, f1: 3600 });
    tone(rig, { type: 'sine', f0: 110, f1: 50, start: 0.55, dur: 0.5, gain: 0.18 + 0.06 * k, attack: 0.01 });
    smack(rig, { start: 0.62, gain: 0.12, pitch: 1.1 });
    hum(rig, { start: 0.7, dur: 0.2, f: 440, bend: 1.0, gain: 0.045, shape: 'n', breathy: 0.6 });
    hum(rig, { start: 0.92, dur: 0.42, f: 370, bend: 0.94, gain: 0.05, shape: 'u', breathy: 0.8 });
    hollow(rig, { start: 0.55, f: 196, gain: 0.08 + 0.03 * k, dur: 1.0 });
  },

  /**
   * 自分のスキルウェブのノードを、その子の色に塗り替えられた。
   *   澄んだ音が、うなりながら濁って（二つの音がずれていく）→ 甘い短調の和音に溶ける（自分の音ではなくなる）
   */
  webRewrite(rig) {
    const k = K(rig, 0.6);
    crystal(rig, { f: 1760, dur: 0.6, gain: 0.04 });
    tone(rig, { type: 'sine', f0: 1760, f1: 1660, start: 0.15, dur: 0.7, gain: 0.03, attack: 0.1 });   // ずれていく
    tone(rig, { type: 'sine', f0: 1760, f1: 1865, start: 0.15, dur: 0.7, gain: 0.025, attack: 0.1 });
    noise(rig, { filter: 'bandpass', f0: 1200, f1: 600, q: 5, start: 0.25, dur: 0.6, gain: 0.04, attack: 0.3 });   // じわっと染みる
    [1, 1.189].forEach((r) => chime(rig, { f: 277 * r, start: 0.55, dur: 1.3, gain: 0.07 + 0.02 * k, bright: 1.0 }));
    heartbeat(rig, { start: 0.75, gain: 0.35 + 0.1 * k });
  },

  /**
   * 拘束中に、その子のスキルウェブが一つ進んだ（その子が育つ＝こちらの損）。params.step：何段目（1〜10）
   *   とくん（糸が、ぷちっとつながる）。段が上がるほど、近く重く、息が混じる。2026-12-29：一段ずつ上がる音階をやめた
   */
  enemyWebStep(rig) {
    const step = Math.max(1, Math.min(10, rig.params?.step ?? 1));
    const u = (step - 1) / 9;
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 1500, q: 2.4, dur: 0.03, gain: 0.07 + 0.03 * u, attack: 0.001 });   // ぷちっ
    tone(rig, { type: 'sine', f0: 84, f1: 52, start: 0.01, dur: 0.18, gain: 0.16 + 0.14 * u, attack: 0.006 });   // とくん
    noise(rig, { filter: 'lowpass', f0: 320, f1: 130, q: 1.2, start: 0.01, dur: 0.12, gain: 0.1 + 0.08 * u, attack: 0.004 });
    if (u > 0.3) breath(rig, { start: 0.04, dur: 0.2, gain: 0.03 + 0.04 * u, mouth: 0.45 });
  },

  /**
   * 状態異常が付いた（魅了・見とれ・押さえ込み・媚薬……）。
   *   甘い靄が、耳のまわりにまとわりつく（ふわっと膨らむ息・ゆれる二つの声）→ 小さく沈む鐘。短く、ほかの音を邪魔しない
   */
  //   2026-12-29：10 種類とも同じ音だったのを、状態ごとに（params.id。conditioning.js の STATUSES）。何が起きたかが、耳で分かる
  statusAfflict(rig) {
    (AFFLICT[rig.params?.id] ?? AFFLICT.aphro)(rig);
  },
  /** 状態異常が、ひとつ抜けた：ほうっと息をつき、からだが軽くなる */
  statusLift(rig) {
    breath(rig, { dur: 0.62, gain: 0.24, mouth: 0.5 });
    wind(rig, { start: 0.04, dur: 0.6, gain: 0.07, rate: 0.7, rateTo: 0.95, lp: 1600, lpTo: 4200, attack: 0.25 });
    silk(rig, { start: 0.1, dur: 0.3, gain: 0.06 });
  },

  /** 持ち物・お金をくすねられた：布をかすめる音 → 硬貨の音が遠ざかる → 「ふふっ」 */
  itemStolen(rig) {
    noise(rig, { filter: 'bandpass', f0: 1800, f1: 4200, q: 0.9, dur: 0.14, gain: 0.15, attack: 0.06 });
    for (let i = 0; i < 4; i++) coinClink(rig, { start: 0.1 + i * 0.08, gain: 0.1 * (1 - 0.22 * i) });   // 遠ざかる
    breath(rig, { start: 0.42, dur: 0.08, gain: 0.03, mouth: 0.3 });
    hum(rig, { start: 0.44, dur: 0.1, f: 420, bend: 1.06, gain: 0.045, shape: 'n', breathy: 0.9 });
    hollow(rig, { start: 0.38, f: 233, gain: 0.09, dur: 0.8 });
  },

  /** こぼれた経験値が、床にしみこんで消えた（もう取り戻せない）：じゅっ……と沈んで、うつろな響き */
  expSoak(rig) {
    noise(rig, { filter: 'lowpass', f0: 2200, f1: 300, q: 1.4, dur: 0.6, gain: 0.07, attack: 0.04 });
    slosh(rig, { dur: 0.35, count: 6, lo: 200, hi: 900, gain: 0.03, dense: 0.5 });
    tone(rig, { type: 'sine', f0: 300, f1: 90, start: 0.05, dur: 0.6, gain: 0.12, attack: 0.05 });
    hollow(rig, { start: 0.3, f: 175, gain: 0.06, dur: 0.9 });
  },

  /**
   * 女の子が育った（その子の頭の上の「▲」札・能力を吸収した）。k：強さ
   *   低いところから、ぐっと持ち上がる（相手が大きくなる）＋ 満ちる息 ＋ 満足げな「ん♡」
   */
  girlGrowTick(rig) {
    const k = K(rig, 0.5);
    tone(rig, { type: 'sine', f0: 70, f1: 120, dur: 0.35, gain: 0.12 + 0.08 * k, attack: 0.04 });   // ぐっと持ち上がる
    noise(rig, { filter: 'lowpass', f0: 180, f1: 460, q: 2, dur: 0.36, gain: 0.12 + 0.05 * k, attack: 0.2 });   // ふくらむ
    noise(rig, { filter: 'bandpass', f0: 500, f1: 2400, q: 2, dur: 0.3, gain: 0.05, attack: 0.2 });
    hum(rig, { start: 0.22, dur: 0.24, f: 392, bend: 0.94, gain: 0.03 + 0.015 * k, shape: 'n', breathy: 0.8 });
  },

  /**
   * 「女の子が、強くなった」カードが出る：重い短調の和音が、ゆっくり持ち上がって満ちる → 鼓動ふたつ → くすっ。k：人数
   */
  girlEmpower(rig) {
    const k = K(rig, 0.4);
    tone(rig, { type: 'sine', f0: 55, f1: 82, dur: 0.9, gain: 0.2 + 0.08 * k, attack: 0.3 });
    pullIn(rig, { dur: 0.62, gain: 0.1 + 0.04 * k, s: 0.7, pitch: 0.85 });   // 2026-12-29：うなる合成音をやめて、力を吸いこみ → その子の胸が、強く鳴る
    chime(rig, { f: 139, start: 0.6, dur: 1.4, gain: 0.05 + 0.02 * k, bright: 0.6 });
    heartbeat(rig, { start: 0.6, gain: 0.4 + 0.15 * k });
    heartbeat(rig, { start: 1.25, gain: 0.32 + 0.12 * k });
    breath(rig, { start: 1.0, dur: 0.1, gain: 0.03, mouth: 0.4 });
    hum(rig, { start: 1.05, dur: 0.12, f: 440, bend: 1.05, gain: 0.035, shape: 'n', breathy: 0.9 });
    hum(rig, { start: 1.22, dur: 0.18, f: 392, bend: 0.95, gain: 0.035, shape: 'n', breathy: 0.9 });
  },

  /** 拘束中に、その子のウェブの一周がそろった・大きく育った：重い短調の和音と、満足げな「ふふ」 */
  enemyWebBloom(rig) {
    tone(rig, { type: 'sine', f0: 82, f1: 55, dur: 0.7, gain: 0.2, attack: 0.02 });
    [1, 1.189, 1.498].forEach((r) => chime(rig, { f: 147 * r, start: 0.05, dur: 1.5, gain: 0.07, bright: 0.7 }));   // 和音は、ひとかたまりで
    breath(rig, { start: 0.55, dur: 0.12, gain: 0.03, mouth: 0.4 });
    hum(rig, { start: 0.6, dur: 0.14, f: 400, bend: 1.05, gain: 0.03, shape: 'n', breathy: 0.9 });
    hum(rig, { start: 0.8, dur: 0.22, f: 370, bend: 0.95, gain: 0.03, shape: 'n', breathy: 0.9 });
    heartbeat(rig, { start: 0.5, gain: 0.4 });
  }
};
