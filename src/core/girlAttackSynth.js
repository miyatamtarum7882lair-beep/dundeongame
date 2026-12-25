// File: src/core/girlAttackSynth.js
// 女の子の攻撃の音（2026-12-01 作り直し）。audio.js の SYNTH に、ENEMY_SYNTH のあとで重ねる（同じ名前は、こちらが勝つ）
//   ねらい：すぐそばで起きているように聞こえること。1 つの音を、
//     ①近づく気配（衣ずれ・ストッキング・吐息）→ ②当たる（肌・肉・湿り）→ ③余韻（揺れ戻し・部屋の響き）
//   の 3 層で組む。多段の技は params.progress（0〜1）で、だんだん湿って重くなる。毎回、高さと間を少しずらす（jit）
//   画面を揺らす音（どーん、という太鼓）は使わない。低い音は、肉の重みとして短く
import { tone, noise, vib, chime, heartbeat, bubble, slosh, smack, breath, grains, suckReal } from './synthParts.js';
import { jit, wetBits, skinHit, roomTail, chupo, munyu, dosun, shiko, gyuu } from './enemySynth.js';

const P = (rig) => Math.max(0, Math.min(1, rig.params?.progress ?? 0));

// ---- 部品 ----

/** 衣ずれ：布がこすれる、ざらっとした短い粒の集まり（服・エプロン・スカート）。bright：布の薄さ */
function cloth(rig, { start = 0, dur = 0.25, gain = 0.06, bright = 1, grains = 6 } = {}) {
  noise(rig, { filter: 'bandpass', f0: jit(1800 * bright), f1: jit(2600 * bright), q: 0.8, start, dur, gain: gain * 0.6, attack: dur * 0.4 });
  for (let i = 0; i < grains; i++) {
    const t = start + Math.random() * dur;
    noise(rig, { filter: 'highpass', f0: jit(2800 * bright, 0.2), f1: jit(4200 * bright, 0.2), q: 0.7, start: t, dur: 0.02 + 0.04 * Math.random(), gain: gain * (0.5 + 0.6 * Math.random()), attack: 0.006 });
  }
}

/** ストッキング：ナイロンが肌をこする、細く高い「しゅるっ」 */
function nylon(rig, { start = 0, dur = 0.18, gain = 0.05 } = {}) {
  noise(rig, { filter: 'bandpass', f0: jit(5200), f1: jit(7600), q: 3.5, start, dur, gain, attack: dur * 0.35 });
  noise(rig, { filter: 'bandpass', f0: jit(3400), f1: jit(4800), q: 6, start: start + dur * 0.2, dur: dur * 0.7, gain: gain * 0.5, attack: dur * 0.3 });
}

/** 吐息：耳もとに、ふぅっとかかる息（声は出さない）。in：吸いこむ（上がる） */
function breathe(rig, { start = 0, dur = 0.35, gain = 0.05, inhale = false } = {}) {
  // 2026-12-02：口の形の響きと、揺らぐ乱流の息（synthParts.breath）。前より、息がかかるように
  breath(rig, { start, dur, gain: gain * 1.25, inhale, mouth: inhale ? 0.6 : 0.35 });
}

/** 体が寄ってくる気配：こもった空気が押されて動く（低い、ふわっ） */
function lean(rig, { start = 0, dur = 0.22, gain = 0.07 } = {}) {
  noise(rig, { filter: 'lowpass', f0: 240, f1: 520, q: 1.1, start, dur, gain, attack: dur * 0.7 });
}

/** ヒールの音：硬い床に、こつっ */
function heel(rig, { start = 0, gain = 0.12 } = {}) {
  noise(rig, { filter: 'bandpass', f0: jit(3100), f1: jit(2200), q: 4, start, dur: 0.025, gain, attack: 0.001 });
  tone(rig, { type: 'triangle', f0: jit(1150), f1: 900, start, dur: 0.04, gain: gain * 0.35, attack: 0.001 });
  noise(rig, { filter: 'lowpass', f0: 700, f1: 240, q: 1, start, dur: 0.05, gain: gain * 0.6, attack: 0.001 });
  roomTail(rig, start + 0.01, gain * 0.25, 0.14);
}

/** 肌が肌の上を滑る（汗ばんだ、きゅっ・すうっ） */
function skinSlide(rig, { start = 0, dur = 0.16, gain = 0.06, squeak = 0.5 } = {}) {
  noise(rig, { filter: 'bandpass', f0: jit(1100), f1: jit(1900), q: 2.2, start, dur, gain, attack: dur * 0.4 });
  if (Math.random() < squeak) noise(rig, { filter: 'bandpass', f0: jit(1400), f1: jit(1750), q: 22, start: start + dur * 0.55, dur: 0.04, gain: gain * 0.8, attack: 0.006 });
}

/** 柔らかいものが、こもって当たる（顔が埋まる・胸がかぶさる） */
function muffledThump(rig, { start = 0, gain = 0.2 } = {}) {
  noise(rig, { filter: 'lowpass', f0: 360, f1: 120, q: 1.3, start, dur: 0.12, gain, attack: 0.008 });
  tone(rig, { type: 'sine', f0: jit(96), f1: 58, start, dur: 0.12, gain: gain * 0.55, attack: 0.006 });
}

// ---- 攻撃の音（技の SE。seTable の synth 名） ----
export const GIRL_ATTACK_SYNTH = {
  // 口：近づく吐息 → 唇が吸いつく → ちゅっ と離れる → 鼻からの、ふぅ（progress で湿って長く）
  kiss(rig) {
    const p = P(rig);
    breathe(rig, { dur: 0.12, gain: 0.035 });
    noise(rig, { filter: 'bandpass', f0: jit(650), f1: jit(1350), q: 6, start: 0.08, dur: 0.09 + 0.04 * p, gain: 0.13, attack: 0.05 });   // ちゅう：吸いつく
    wetBits(rig, { start: 0.08, dur: 0.1 + 0.05 * p, count: 3 + Math.round(4 * p), lo: 900, hi: 3000, q: 16, gain: 0.06 });
    smack(rig, { start: 0.17 + 0.04 * p, gain: 0.24, pitch: jit(1, 0.06) });
    if (p > 0.4 || Math.random() < 0.4) breathe(rig, { start: 0.26 + 0.04 * p, dur: 0.22, gain: 0.025 });
    roomTail(rig, 0.2, 0.02, 0.12);
  },
  // 胸でこする：服の胸元が鳴り（衣ずれ）、柔らかい重みが押しつけられて、肌がこすれる
  rub(rig) {
    const p = P(rig);
    lean(rig, { dur: 0.14, gain: 0.05 });
    cloth(rig, { start: 0.02, dur: 0.24, gain: 0.05, bright: 0.9 });
    munyu(rig, 0.3 + 0.5 * p);
    skinSlide(rig, { start: 0.12, dur: 0.2, gain: 0.04, squeak: 0.3 });
  },
  // 足で踏む：ストッキングが鳴り、足の裏が押しつけられて、湿って沈む（ぐにっ）
  press(rig) {
    const p = P(rig);
    nylon(rig, { dur: 0.12, gain: 0.04 });
    skinHit(rig, { start: 0.09, gain: 0.2, body: 0.7, bright: 1.1 });
    tone(rig, { type: 'sine', f0: jit(140), f1: 48, start: 0.09, dur: 0.12, gain: 0.34, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 520, f1: 150, q: 1.3, start: 0.09, dur: 0.1, gain: 0.22, attack: 0.002 });
    // ぐりっ：体重をかけて、ひねる
    noise(rig, { filter: 'bandpass', f0: jit(520), f1: jit(900), q: 4, start: 0.15, dur: 0.12 + 0.06 * p, gain: 0.1, attack: 0.03 });
    wetBits(rig, { start: 0.12, dur: 0.12, count: 2 + Math.round(4 * p), lo: 500, hi: 1900, q: 12, gain: 0.05 });
    roomTail(rig, 0.12, 0.03, 0.16);
  },
  // お尻でなでる：スカートが翻り（ばさっ）、肌が滑って、ぺちっと小さく当たる
  stroke(rig) {
    const p = P(rig);
    noise(rig, { filter: 'bandpass', f0: jit(600), f1: jit(2200), q: 1.2, dur: 0.16, gain: 0.07, attack: 0.08 });   // 翻る
    cloth(rig, { start: 0.04, dur: 0.16, gain: 0.04, bright: 1.1, grains: 4 });
    skinSlide(rig, { start: 0.12, dur: 0.2, gain: 0.05, squeak: 0.4 });
    skinHit(rig, { start: 0.28, gain: 0.14 + 0.06 * p, body: 0.9, bright: 1 });
    roomTail(rig, 0.3, 0.025, 0.14);
  },
  // 拘束：体ごと抱きこまれる。衣ずれ・腕がまわる・ぎゅっと締まる・耳もとの吐息
  bind(rig) {
    lean(rig, { dur: 0.2, gain: 0.07 });
    cloth(rig, { start: 0.02, dur: 0.4, gain: 0.05, grains: 9 });
    skinHit(rig, { start: 0.12, gain: 0.1, body: 0.6, bright: 0.9 });
    skinHit(rig, { start: 0.2, gain: 0.08, body: 0.6, bright: 0.95 });
    noise(rig, { filter: 'lowpass', f0: 160, f1: 360, q: 2, start: 0.18, dur: 0.3, gain: 0.16, attack: 0.15 });   // 締まる圧
    noise(rig, { filter: 'bandpass', f0: jit(820), f1: jit(1150), q: 20, start: 0.3, dur: 0.14, gain: 0.03, attack: 0.05 });   // 肌のきしみ
    breathe(rig, { start: 0.38, dur: 0.32, gain: 0.04 });
    roomTail(rig, 0.3, 0.025, 0.2);
  },
  // 胸で包んで吸う：かぶさる重み（こもる）→ 押し出される空気（ぱふっ）→ 胸の奥でくぐもる鼓動 → 揺り戻し
  pafuDrain(rig) {
    const p = P(rig);
    lean(rig, { dur: 0.16, gain: 0.08 });
    cloth(rig, { start: 0.02, dur: 0.2, gain: 0.045, bright: 0.85 });
    muffledThump(rig, { start: 0.12, gain: 0.24 });
    munyu(rig, 0.7 + 0.3 * p);
    noise(rig, { filter: 'lowpass', f0: jit(900), f1: 220, q: 0.8, start: 0.16, dur: 0.14, gain: 0.14, attack: 0.01 });   // ぱふっ：押し出される空気
    // 胸に埋もれて聞こえる、こもった鼓動（主人公の耳に、その子の鼓動）
    tone(rig, { type: 'sine', f0: 62, f1: 44, start: 0.45, dur: 0.12, gain: 0.14, attack: 0.01 });
    tone(rig, { type: 'sine', f0: 56, f1: 42, start: 0.62, dur: 0.12, gain: 0.1, attack: 0.01 });
    wetBits(rig, { start: 0.3, dur: 0.3, count: 2 + Math.round(4 * p), lo: 400, hi: 1300, q: 10, gain: 0.045 });
  },
  // 深いキス：吸いついて離さない。鼻息が混ざり、何度も吸い上げられて、最後に大きく ちゅぽっ
  deepDrainKiss(rig) {
    breathe(rig, { dur: 0.14, gain: 0.04 });
    chupo(rig, 0.9);
    breathe(rig, { start: 0.32, dur: 0.3, gain: 0.03 });   // 鼻からの息
    const t = 0.62;
    for (let i = 0; i < 4; i++) noise(rig, { filter: 'bandpass', f0: jit(600 + 150 * i), f1: jit(1000 + 260 * i), q: 8, start: t + i * 0.09, dur: 0.1, gain: 0.08 + 0.015 * i, attack: 0.04 });
    slosh(rig, { start: t, dur: 0.38, count: 12, lo: 600, hi: 2800, gain: 0.05, dense: 0.3 });
    tone(rig, { type: 'sine', f0: jit(520), f1: 160, start: t + 0.4, dur: 0.04, gain: 0.3, attack: 0.001 });   // ちゅぽっ
    noise(rig, { filter: 'lowpass', f0: 1300, f1: 300, q: 2, start: t + 0.4, dur: 0.05, gain: 0.2, attack: 0.001 });
    bubble(rig, { start: t + 0.43, f: 1500, rise: 1.8, gain: 0.08 });
    roomTail(rig, t + 0.42, 0.03, 0.18);
  },
  // 手でなでる：手のひらが服の上を滑り（さすっ）、ぽん、ぽんと軽く触れる。髪をすく指の音
  pamperPat(rig) {
    const p = P(rig);
    cloth(rig, { dur: 0.18, gain: 0.04, bright: 1.2, grains: 4 });
    skinHit(rig, { start: 0.12, gain: 0.08, body: 0.4, bright: 1.25 });
    skinSlide(rig, { start: 0.16, dur: 0.14, gain: 0.035, squeak: 0.2 });
    skinHit(rig, { start: 0.34, gain: 0.07, body: 0.4, bright: 1.3 });
    for (let i = 0; i < 5; i++) noise(rig, { filter: 'highpass', f0: jit(4800, 0.15), f1: 3600, q: 0.8, start: 0.36 + 0.03 * i, dur: 0.025, gain: 0.025, attack: 0.004 });   // 髪をすく
    if (p > 0.5) shiko(rig, 0.3);
    chime(rig, { f: 1319, start: 0.42, dur: 0.5, gain: 0.018, bright: 1.1 });
  },
  // お尻で押しつぶす：スカートが翻り、重く落ちて、肉が揺れて収まる（progress で重く）
  hipBounce(rig) {
    const p = P(rig);
    noise(rig, { filter: 'bandpass', f0: jit(500), f1: jit(1500), q: 1.1, dur: 0.1, gain: 0.06, attack: 0.06 });
    dosun(rig, 0.4 + 0.6 * p);
    if (p > 0.3) wetBits(rig, { start: 0.04, dur: 0.1, count: 2 + Math.round(3 * p), lo: 500, hi: 1600, q: 11, gain: 0.04 });
  },
  // 太ももで挟む：ストッキングがこすれ、ぎゅうっと締まる
  thighSquish(rig) {
    nylon(rig, { dur: 0.16, gain: 0.045 });
    gyuu(rig, 0.5 + 0.5 * P(rig));
  },
  // 胸で弾く：ぽよん。柔らかく当たって、揺れが小さくなっていく
  pafuBounce(rig) {
    muffledThump(rig, { gain: 0.2 });
    noise(rig, { filter: 'lowpass', f0: jit(700), f1: 250, q: 1, dur: 0.12, gain: 0.12, attack: 0.008 });
    for (let i = 1; i <= 3; i++) {
      const t = 0.05 + 0.06 * i;
      noise(rig, { filter: 'lowpass', f0: 300, f1: 140, q: 3, start: t, dur: 0.05, gain: 0.12 / i, attack: 0.006 });
      tone(rig, { type: 'sine', f0: 110, f1: 82, start: t, dur: 0.05, gain: 0.08 / i, attack: 0.006 });
    }
    cloth(rig, { start: 0.04, dur: 0.12, gain: 0.03, grains: 3 });
  },

  // 見せる技（ポーズ・魅了）：部位ごとに、目を奪う音。params.attr（2026-12-01。warning の代わり）
  charmPose(rig) {
    const a = rig.params?.attr ?? 'all';
    // 共通：衣ずれと、近い吐息、甘い小さな鈴
    cloth(rig, { dur: 0.3, gain: 0.04, grains: 5 });
    if (a === 'bust' || a === 'all') {
      // 胸を寄せて、揺らす：たぷん、たぷん
      for (let i = 0; i < 3; i++) {
        const t = 0.12 + 0.13 * i;
        noise(rig, { filter: 'lowpass', f0: 320, f1: 150, q: 2.6, start: t, dur: 0.08, gain: 0.12 - 0.025 * i, attack: 0.01 });
        tone(rig, { type: 'sine', f0: jit(105), f1: 80, start: t, dur: 0.08, gain: 0.07 - 0.015 * i, attack: 0.01 });
      }
    }
    if (a === 'hip' || a === 'all') {
      // 腰を振る：スカートが翻り、ぺちっと自分のお尻を叩く
      noise(rig, { filter: 'bandpass', f0: jit(500), f1: jit(1800), q: 1.2, start: 0.05, dur: 0.18, gain: 0.07, attack: 0.08 });
      skinHit(rig, { start: 0.3, gain: 0.13, body: 0.8, bright: 1.1 });
    }
    if (a === 'foot' || a === 'thigh') {
      // 脚を組みかえる：ストッキングのしゅるっと、ヒールのこつっ
      nylon(rig, { start: 0.05, dur: 0.22, gain: 0.05 });
      heel(rig, { start: 0.3, gain: 0.1 });
    }
    if (a === 'hand') {
      // 指先で招く：指が鳴り、手のひらが空を切る
      noise(rig, { filter: 'bandpass', f0: jit(2600), f1: 1800, q: 3, start: 0.18, dur: 0.03, gain: 0.12, attack: 0.001 });
      noise(rig, { filter: 'bandpass', f0: jit(900), f1: jit(1600), q: 1.4, start: 0.05, dur: 0.14, gain: 0.04, attack: 0.06 });
    }
    if (a === 'mouth') {
      // 唇を湿らせて、投げキッス
      wetBits(rig, { start: 0.05, dur: 0.12, count: 4, lo: 1000, hi: 3000, q: 16, gain: 0.05 });
      smack(rig, { start: 0.22, gain: 0.2 });
    }
    breathe(rig, { start: 0.32, dur: 0.3, gain: 0.03 });
    chime(rig, { f: 1568, start: 0.38, dur: 0.6, gain: 0.025, bright: 1.2 });
    chime(rig, { f: 2093, start: 0.46, dur: 0.6, gain: 0.018, bright: 1.2 });
  },

  // ちゅぽっ（お茶うけなど：SE ID chupo）
  chupoSuck(rig) {
    chupo(rig, 0.6);
  },

  // ---- ステージ 4 のしくみの音（2026-12-01 補充） ----
  // 胸・お尻が育った：服がきしみ、柔らかくふくらむ
  bodyGrow(rig) {
    for (let i = 0; i < 3; i++) noise(rig, { filter: 'bandpass', f0: jit(700 + 120 * i), f1: jit(1050 + 160 * i), q: 20, start: 0.06 * i, dur: 0.07, gain: 0.04, attack: 0.02 });
    noise(rig, { filter: 'lowpass', f0: 180, f1: 420, q: 1.4, dur: 0.35, gain: 0.12, attack: 0.25 });
    tone(rig, { type: 'sine', f0: 70, f1: 110, dur: 0.35, gain: 0.07, attack: 0.25 });
    chime(rig, { f: 1760, start: 0.3, dur: 0.5, gain: 0.02, bright: 1.1 });
  },
  // はち切れそう：縫い目がきしむ音が、だんだん強く・速く。そして、どくん
  bodyStrain(rig) {
    const times = [0, 0.22, 0.38, 0.5, 0.58];
    times.forEach((t, i) => {
      noise(rig, { filter: 'bandpass', f0: jit(900 + 150 * i), f1: jit(1300 + 200 * i), q: 18, start: t, dur: 0.07, gain: 0.03 + 0.012 * i, attack: 0.015 });
      noise(rig, { filter: 'highpass', f0: 4200, f1: 3200, q: 1, start: t + 0.04, dur: 0.015, gain: 0.025 + 0.01 * i, attack: 0.001 });   // 糸がぷつっ
    });
    heartbeat(rig, { start: 0.66, gain: 0.3 });
  },
  // はち切れた：ボタンがはじけ飛んで、床で転がる。布がほどけて、ぶるんと揺れる
  buttonPop(rig) {
    noise(rig, { filter: 'highpass', f0: 3600, f1: 2400, q: 1, dur: 0.02, gain: 0.16, attack: 0.001 });   // ぷつん
    tone(rig, { type: 'triangle', f0: 2700, f1: 2500, dur: 0.06, gain: 0.05, attack: 0.001 });
    [0.28, 0.4, 0.48, 0.53].forEach((t, i) => {   // 床で、ころころ
      tone(rig, { type: 'triangle', f0: jit(2300, 0.05), f1: 2100, start: t, dur: 0.03, gain: 0.05 - 0.01 * i, attack: 0.001 });
      noise(rig, { filter: 'bandpass', f0: 3000, f1: 2600, q: 5, start: t, dur: 0.015, gain: 0.04 - 0.008 * i, attack: 0.001 });
    });
    noise(rig, { filter: 'bandpass', f0: 1200, f1: 3600, q: 1, start: 0.02, dur: 0.2, gain: 0.07, attack: 0.03 });   // 布がほどける
    for (let i = 1; i <= 4; i++) {
      const t = 0.04 + 0.07 * i;
      noise(rig, { filter: 'lowpass', f0: 280, f1: 140, q: 3, start: t, dur: 0.07, gain: 0.16 / i, attack: 0.006 });
      tone(rig, { type: 'sine', f0: 100, f1: 76, start: t, dur: 0.07, gain: 0.1 / i, attack: 0.006 });
    }
  },
  // 下敷き：重く落ちてきて、肺から空気が押し出される（主人公の、ふっ）。上からの重みは、こもって聞こえる
  bodyUnder(rig) {
    dosun(rig, 0.9);
    muffledThump(rig, { start: 0.02, gain: 0.24 });
    noise(rig, { filter: 'bandpass', f0: 900, f1: 420, q: 1, start: 0.06, dur: 0.16, gain: 0.08, attack: 0.01 });   // ふっ
    noise(rig, { filter: 'lowpass', f0: 200, f1: 140, q: 1.5, start: 0.3, dur: 0.6, gain: 0.08, attack: 0.2 });   // のしかかったままの重み
  },
  // 下敷きのまま、もがく：こもった衣ずれと、肌のきしみ
  bodyStruggle(rig) {
    noise(rig, { filter: 'lowpass', f0: 900, f1: 500, q: 1, dur: 0.3, gain: 0.07, attack: 0.08 });
    noise(rig, { filter: 'bandpass', f0: jit(1000), f1: jit(1300), q: 18, start: 0.12, dur: 0.08, gain: 0.03, attack: 0.02 });
    muffledThump(rig, { start: 0.2, gain: 0.1 });
  },
  // 下敷きから抜けた：吸いついていた肌がはがれ（ぺりっ）、空気が戻る
  bodyEscape(rig) {
    bubble(rig, { f: 260, rise: 2.2, gain: 0.12 });
    noise(rig, { filter: 'bandpass', f0: 1400, f1: 900, q: 4, dur: 0.05, gain: 0.08, attack: 0.002 });
    breathe(rig, { start: 0.06, dur: 0.35, gain: 0.06, inhale: true });
    cloth(rig, { start: 0.05, dur: 0.2, gain: 0.035, grains: 3 });
  },
  // 揺れの波紋：すぐそばで、ゆさ……ゆさ……と揺れる（小さく）
  jiggleSway(rig) {
    for (let i = 0; i < 2; i++) {
      const t = 0.24 * i;
      noise(rig, { filter: 'lowpass', f0: 300, f1: 150, q: 2.6, start: t, dur: 0.12, gain: 0.07, attack: 0.04 });
      tone(rig, { type: 'sine', f0: 95, f1: 78, start: t, dur: 0.12, gain: 0.04, attack: 0.04 });
    }
    cloth(rig, { dur: 0.4, gain: 0.02, grains: 3 });
  },
  // 谷間にしまう：ぬぷっと、胸のあいだに押しこまれる
  cleaveStash(rig) {
    munyu(rig, 0.2);
    bubble(rig, { start: 0.1, f: 420, rise: 1.6, gain: 0.08 });
    wetBits(rig, { start: 0.06, dur: 0.12, count: 3, lo: 500, hi: 1400, q: 10, gain: 0.04 });
  },
  // 領域の足どめ：足首の鈴と、腰の振りに合わせた低い太鼓
  domainSway(rig) {
    for (let i = 0; i < 3; i++) chime(rig, { f: jit(3136, 0.03), start: 0.09 * i, dur: 0.35, gain: 0.025, bright: 1.6 });
    tone(rig, { type: 'sine', f0: 120, f1: 70, start: 0.05, dur: 0.12, gain: 0.12, attack: 0.004 });
    tone(rig, { type: 'sine', f0: 110, f1: 66, start: 0.3, dur: 0.12, gain: 0.08, attack: 0.004 });
    nylon(rig, { start: 0.1, dur: 0.2, gain: 0.03 });
  },
  // 飛ばされる：吸いこまれる逆さの風 → きらめき → 着地の とすっ
  heroWarp(rig) {
    noise(rig, { filter: 'bandpass', f0: 3200, f1: 500, q: 1.6, dur: 0.3, gain: 0.12, attack: 0.25 });
    tone(rig, { type: 'sine', f0: 900, f1: 1800, dur: 0.3, gain: 0.03, attack: 0.2 });
    [2093, 2637, 3136].forEach((f, i) => chime(rig, { f, start: 0.28 + 0.04 * i, dur: 0.4, gain: 0.025, bright: 1.6 }));
    skinHit(rig, { start: 0.42, gain: 0.1, body: 0.7, bright: 0.9 });
    cloth(rig, { start: 0.42, dur: 0.14, gain: 0.03, grains: 3 });
  },
  // 付けられた：留め具がかちっ・革がきしむ・小さな鈴（首輪・ガーターなど）
  gearClasp(rig) {
    cloth(rig, { dur: 0.16, gain: 0.03, grains: 3 });
    noise(rig, { filter: 'bandpass', f0: jit(3400), f1: 2600, q: 6, start: 0.16, dur: 0.02, gain: 0.14, attack: 0.001 });   // かちっ
    tone(rig, { type: 'triangle', f0: 1800, f1: 1700, start: 0.16, dur: 0.05, gain: 0.04, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: jit(380), f1: jit(520), q: 9, start: 0.19, dur: 0.12, gain: 0.05, attack: 0.03 });   // 革のきしみ
    chime(rig, { f: 2349, start: 0.24, dur: 0.5, gain: 0.025, bright: 1.5 });
  },
  // 外れた：留め具がはずれ、ふっと軽くなる
  gearOff(rig) {
    noise(rig, { filter: 'bandpass', f0: 2900, f1: 2300, q: 6, dur: 0.02, gain: 0.12, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 600, f1: 1800, q: 1, start: 0.03, dur: 0.2, gain: 0.05, attack: 0.05 });
    [1319, 1760].forEach((f, i) => chime(rig, { f, start: 0.12 + 0.08 * i, dur: 0.5, gain: 0.03, bright: 1.1 }));
  },
  // リードが張る：鎖がじゃらっ・革がぎゅっ
  leashTug(rig) {
    for (let i = 0; i < 5; i++) noise(rig, { filter: 'bandpass', f0: jit(3000 + 300 * (i % 3)), f1: 2300, q: 7, start: 0.025 * i, dur: 0.025, gain: 0.05, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: jit(340), f1: jit(460), q: 10, start: 0.12, dur: 0.14, gain: 0.07, attack: 0.02 });
    tone(rig, { type: 'sine', f0: 140, f1: 90, start: 0.12, dur: 0.08, gain: 0.06, attack: 0.004 });
  },
  // ガーターで、もつれる：ゴムがぱちん、とん・とっ
  garterTrip(rig) {
    vib(rig, { type: 'triangle', f0: 330, f1: 200, dur: 0.12, gain: 0.05, attack: 0.002, vibHz: 30, vibDepth: 20, release: 0.7 });
    noise(rig, { filter: 'highpass', f0: 3000, f1: 2200, q: 1, dur: 0.015, gain: 0.1, attack: 0.001 });
    skinHit(rig, { start: 0.16, gain: 0.08, body: 0.6 });
    skinHit(rig, { start: 0.3, gain: 0.06, body: 0.5 });
  },
  // 武器を奪われた：すばやく空を切り、金属がかちゃっ・口にくわえる
  weaponSnatch(rig) {
    noise(rig, { filter: 'bandpass', f0: 800, f1: 3200, q: 1.4, dur: 0.12, gain: 0.12, attack: 0.05 });
    tone(rig, { type: 'triangle', f0: 2600, f1: 2450, start: 0.11, dur: 0.12, gain: 0.05, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 3900, f1: 3800, start: 0.11, dur: 0.08, gain: 0.025, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 3400, f1: 2800, q: 5, start: 0.11, dur: 0.03, gain: 0.1, attack: 0.001 });
    cloth(rig, { start: 0.14, dur: 0.16, gain: 0.03, grains: 3 });
    for (let i = 0; i < 3; i++) tone(rig, { type: 'triangle', f0: 1480 + (i % 2) * 220, start: 0.3 + i * 0.07, dur: 0.05, gain: 0.035 });   // くすくす（鈴の代わり）
  },
  // 武器が落ちた：床に金属が当たって、跳ねる
  weaponDrop(rig) {
    [0, 0.12, 0.2, 0.25].forEach((t, i) => {
      tone(rig, { type: 'triangle', f0: jit(1900, 0.05), f1: 1700, start: t, dur: 0.18 - 0.03 * i, gain: 0.06 - 0.012 * i, attack: 0.001 });
      tone(rig, { type: 'triangle', f0: jit(3100, 0.05), f1: 2900, start: t, dur: 0.1, gain: 0.03 - 0.006 * i, attack: 0.001 });
      noise(rig, { filter: 'bandpass', f0: 2600, f1: 1800, q: 3, start: t, dur: 0.03, gain: 0.08 - 0.015 * i, attack: 0.001 });
    });
  },
  // 濡れた床：小さな水しぶき（ぴちゃっ）
  wetSplash(rig) {
    noise(rig, { filter: 'bandpass', f0: jit(2200), f1: 900, q: 1.2, dur: 0.06, gain: 0.1, attack: 0.002 });
    slosh(rig, { start: 0.005, dur: 0.18, count: 8, lo: 600, hi: 2600, gain: 0.05, dense: 0.8 });
    bubble(rig, { start: 0.16, f: 1100, rise: 1.8, gain: 0.04 });
  },
  // 水たまり：まとめて、ばしゃっ
  wetPuddle(rig) {
    noise(rig, { filter: 'bandpass', f0: 1800, f1: 600, q: 0.9, dur: 0.14, gain: 0.16, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 220, q: 1, dur: 0.16, gain: 0.12, attack: 0.003 });
    slosh(rig, { start: 0.01, dur: 0.4, count: 18, lo: 400, hi: 2600, gain: 0.06, dense: 0.7 });
    for (let i = 0; i < 3; i++) bubble(rig, { start: 0.38 + 0.12 * i, f: jit(900 + 200 * i, 0.15), rise: 2, gain: 0.04 });
  },
  // 絞られた：ぎゅうっと絞って、ぽたぽた垂れる
  wringOut(rig) {
    gyuu(rig, 0.8);
    for (let i = 0; i < 5; i++) bubble(rig, { start: 0.55 + 0.11 * i + 0.03 * Math.random(), f: jit(800 + 150 * (i % 3), 0.15), rise: 2.1, gain: 0.06 - 0.008 * i });
  },
  // たくし上げ：スカートの裾が、するっと持ち上がる
  skirtLift(rig) {
    noise(rig, { filter: 'bandpass', f0: jit(900), f1: jit(2600), q: 1.3, dur: 0.3, gain: 0.07, attack: 0.2 });
    cloth(rig, { start: 0.05, dur: 0.25, gain: 0.035, bright: 1.15, grains: 5 });
    nylon(rig, { start: 0.18, dur: 0.15, gain: 0.03 });
    breathe(rig, { start: 0.3, dur: 0.25, gain: 0.02 });
  },
  // 狐の分身：ぽふん（煙）と、小さな鈴
  foxPoof(rig) {
    noise(rig, { filter: 'lowpass', f0: 900, f1: 200, q: 0.9, dur: 0.16, gain: 0.14, attack: 0.004 });
    noise(rig, { filter: 'highpass', f0: 3000, f1: 5200, q: 0.7, start: 0.02, dur: 0.3, gain: 0.04, attack: 0.05 });
    chime(rig, { f: 2489, start: 0.08, dur: 0.5, gain: 0.03, bright: 1.6 });
    chime(rig, { f: 3322, start: 0.12, dur: 0.4, gain: 0.018, bright: 1.6 });
  },
  // 化かされた：木の葉がさらさら舞って、くすくす
  foxTrick(rig) {
    for (let i = 0; i < 8; i++) noise(rig, { filter: 'bandpass', f0: jit(2400, 0.3), f1: jit(1600, 0.3), q: 2, start: Math.random() * 0.35, dur: 0.04, gain: 0.04, attack: 0.008 });
    noise(rig, { filter: 'lowpass', f0: 700, f1: 200, q: 1, start: 0.05, dur: 0.14, gain: 0.08, attack: 0.004 });
    for (let i = 0; i < 4; i++) tone(rig, { type: 'triangle', f0: 1319 + (i % 2) * 196, start: 0.35 + i * 0.07, dur: 0.05, gain: 0.04 });
  },
  // 入れ替え：二つの風が、すれ違う
  foxSwap(rig) {
    noise(rig, { filter: 'bandpass', f0: 600, f1: 2600, q: 1.3, dur: 0.2, gain: 0.08, attack: 0.1 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 600, q: 1.3, start: 0.08, dur: 0.2, gain: 0.08, attack: 0.1 });
    chime(rig, { f: 1976, start: 0.24, dur: 0.4, gain: 0.025, bright: 1.4 });
  },
  // しつけ：甘い号令の鈴と、指を鳴らす音
  obeyCommand(rig) {
    noise(rig, { filter: 'bandpass', f0: 2700, f1: 1900, q: 3, dur: 0.03, gain: 0.13, attack: 0.001 });
    [1047, 1319, 1568].forEach((f, i) => chime(rig, { f, start: 0.1 + 0.1 * i, dur: 0.6, gain: 0.035, bright: 1.2 }));
    heartbeat(rig, { start: 0.15, gain: 0.25 });
  },
  // ごほうび：包みがかさっ、甘い鈴
  treatPick(rig) {
    for (let i = 0; i < 6; i++) noise(rig, { filter: 'highpass', f0: jit(3200, 0.2), f1: 2400, q: 1, start: 0.03 * i + 0.01 * Math.random(), dur: 0.03, gain: 0.05, attack: 0.003 });
    chime(rig, { f: 1760, start: 0.18, dur: 0.6, gain: 0.035, bright: 1.2 });
  },
  // ラブレター（名刺）：紙がひらり、封のキス
  loveLetter(rig) {
    noise(rig, { filter: 'bandpass', f0: 1800, f1: 3600, q: 1.1, dur: 0.22, gain: 0.05, attack: 0.1 });
    for (let i = 0; i < 3; i++) noise(rig, { filter: 'highpass', f0: 3000, f1: 2400, q: 1, start: 0.05 + 0.06 * i, dur: 0.025, gain: 0.035, attack: 0.003 });
    smack(rig, { start: 0.3, gain: 0.18 });
    chime(rig, { f: 2093, start: 0.36, dur: 0.6, gain: 0.025, bright: 1.3 });
  },
  // ちいさくされた：すうっと縮む下降と、ぽふっ
  shrinkDown(rig) {
    tone(rig, { type: 'sine', f0: 1400, f1: 350, dur: 0.5, gain: 0.04, attack: 0.05 });
    noise(rig, { filter: 'bandpass', f0: 3000, f1: 700, q: 2, dur: 0.5, gain: 0.05, attack: 0.1 });
    noise(rig, { filter: 'lowpass', f0: 700, f1: 200, q: 1, start: 0.48, dur: 0.12, gain: 0.08, attack: 0.004 });
    chime(rig, { f: 2637, start: 0.5, dur: 0.4, gain: 0.02, bright: 1.6 });
  },
  // ねんね：オルゴールのように、ゆっくり下がる子守歌
  lullaby(rig) {
    [1568, 1319, 1175, 1047, 880].forEach((f, i) => chime(rig, { f, start: 0.22 * i, dur: 0.9, gain: 0.035 - 0.004 * i, bright: 1.4 }));
    breathe(rig, { start: 0.4, dur: 0.6, gain: 0.025 });
  },
  // 足置き：一歩ごとに、足の裏でぎゅっ（小さく）
  soleStep(rig) {
    nylon(rig, { dur: 0.08, gain: 0.025 });
    noise(rig, { filter: 'lowpass', f0: 500, f1: 160, q: 1.3, start: 0.05, dur: 0.08, gain: 0.1, attack: 0.003 });
    tone(rig, { type: 'sine', f0: jit(130), f1: 60, start: 0.05, dur: 0.08, gain: 0.1, attack: 0.003 });
    wetBits(rig, { start: 0.06, dur: 0.06, count: 2, lo: 600, hi: 1600, q: 12, gain: 0.035 });
  },
  // ラバー：きゅっ、きゅっと鳴いて、吸いつく
  latexSqueak(rig) {
    for (let i = 0; i < 2; i++) noise(rig, { filter: 'bandpass', f0: jit(900 + 300 * i), f1: jit(1500 + 300 * i), q: 25, start: 0.12 * i, dur: 0.08, gain: 0.06, attack: 0.01 });
    bubble(rig, { start: 0.26, f: 300, rise: 1.5, gain: 0.07 });
    noise(rig, { filter: 'lowpass', f0: 400, f1: 180, q: 1.5, start: 0.26, dur: 0.1, gain: 0.07, attack: 0.01 });
  },
  // 天使の減点：ぶっぶー（小ばかにした、やわらかい下降）
  smugBuzz(rig) {
    tone(rig, { type: 'square', f0: 330, f1: 320, dur: 0.12, gain: 0.025, attack: 0.005 });
    tone(rig, { type: 'square', f0: 262, f1: 240, start: 0.16, dur: 0.22, gain: 0.025, attack: 0.005 });
    for (let i = 0; i < 3; i++) tone(rig, { type: 'triangle', f0: 1568 + (i % 2) * 196, start: 0.42 + i * 0.06, dur: 0.045, gain: 0.03 });
  },
  // 献立が進む：卓上のベル、ちーん
  menuBell(rig) {
    chime(rig, { f: 2794, dur: 1.2, gain: 0.05, bright: 1.8 });
    chime(rig, { f: 4186, dur: 0.6, gain: 0.02, bright: 1.8 });
    noise(rig, { filter: 'bandpass', f0: 4200, f1: 3600, q: 4, dur: 0.01, gain: 0.08, attack: 0.001 });
  },
  // ---- 捧げの泉（2026-12-01） ----
  // 捧げられた：とぷん、と沈んで、水面に甘い鈴が広がる
  fountainOffer(rig) {
    bubble(rig, { f: 240, rise: 2.4, gain: 0.16 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 200, q: 1, dur: 0.14, gain: 0.12, attack: 0.004 });
    slosh(rig, { start: 0.03, dur: 0.3, count: 9, lo: 400, hi: 1800, gain: 0.05, dense: 0.6 });
    [1568, 2093, 2637].forEach((f, i) => chime(rig, { f, start: 0.2 + 0.09 * i, dur: 0.8, gain: 0.03, bright: 1.4 }));
  },
  // したたる：ぽた、ぽたり（水面に落ちる）
  fountainDrip(rig) {
    for (let i = 0; i < 2; i++) {
      bubble(rig, { start: 0.18 * i, f: jit(900 - 200 * i, 0.1), rise: 2.2, gain: 0.08 });
      noise(rig, { filter: 'bandpass', f0: 1600, f1: 900, q: 3, start: 0.18 * i, dur: 0.03, gain: 0.04, attack: 0.002 });
    }
  },
  // 泉に浸けられた：ざぶん。水がまとわりつき、泡が上がる
  fountainPlunge(rig) {
    noise(rig, { filter: 'lowpass', f0: 1800, f1: 260, q: 0.8, dur: 0.3, gain: 0.22, attack: 0.004 });
    noise(rig, { filter: 'bandpass', f0: 2400, f1: 700, q: 1, dur: 0.2, gain: 0.12, attack: 0.002 });
    slosh(rig, { start: 0.02, dur: 0.6, count: 22, lo: 300, hi: 2400, gain: 0.06, dense: 0.5 });
    for (let i = 0; i < 5; i++) bubble(rig, { start: 0.3 + 0.08 * i, f: jit(300 + 80 * i, 0.15), rise: 2.2, gain: 0.07 });
  },
  // 泉の絞り：水の中で、ぎゅうっと絞られて、ごぽっと泉に溶ける
  fountainSqueeze(rig) {
    const p = P(rig);
    gyuu(rig, 0.5 + 0.5 * p);
    bubble(rig, { start: 0.42, f: 220, rise: 2.4, gain: 0.14 });
    slosh(rig, { start: 0.42, dur: 0.3, count: 10 + Math.round(8 * p), lo: 300, hi: 1800, gain: 0.06, dense: 0.6 });
  },
  // ---- 運ばれた先の儀式（2026-12-04） ----
  // 儀式のはじまり：低く甘い鐘が、ゆっくり 2 つ。下がっていく和音と、どくん、どくん（逃げられない場所に着いた）
  riteToll(rig) {
    [[392, 0], [330, 0.55]].forEach(([f, s]) => {
      chime(rig, { f, start: s, dur: 2.2, gain: 0.09, bright: 0.7 });
      tone(rig, { type: 'sine', f0: f / 2, f1: f / 2 * 0.99, start: s, dur: 1.8, gain: 0.07, attack: 0.01 });
    });
    [523, 466, 392].forEach((f, i) => vib(rig, { type: 'triangle', f0: f, start: 0.2 + 0.15 * i, dur: 1.6, gain: 0.025, attack: 0.4, vibHz: 4.5, vibDepth: 6, release: 0.8 }));
    heartbeat(rig, { start: 1.2, gain: 0.32 });
    heartbeat(rig, { start: 1.62, gain: 0.26 });
  },
  // 大釜が煮える：ごぼっ、ごぼごぼ……重く、粘る泡
  cauldronBoil(rig) {
    noise(rig, { filter: 'lowpass', f0: 180, f1: 320, q: 1.2, dur: 0.9, gain: 0.09, attack: 0.25 });
    for (let i = 0; i < 9; i++) bubble(rig, { start: 0.05 + 0.09 * i + 0.04 * Math.random(), f: jit(160 + 60 * (i % 4), 0.25), rise: 2.6, gain: 0.09 });
    slosh(rig, { start: 0.2, dur: 0.6, count: 10, lo: 180, hi: 900, gain: 0.05, dense: 0.7 });
  },
  // 刻印：じゅっ……と焼きつくような甘い光。上がっていく鈴と、深い鼓動（もう消えない）
  riteBrand(rig) {
    noise(rig, { filter: 'highpass', f0: 3000, f1: 5200, q: 0.7, dur: 0.5, gain: 0.05, attack: 0.02 });
    noise(rig, { filter: 'bandpass', f0: 900, f1: 400, q: 1.4, dur: 0.6, gain: 0.06, attack: 0.05 });
    [784, 988, 1175, 1568].forEach((f, i) => chime(rig, { f, start: 0.12 + 0.11 * i, dur: 1.4, gain: 0.045, bright: 1.3 }));
    heartbeat(rig, { start: 0.7, gain: 0.45 });
    heartbeat(rig, { start: 1.1, gain: 0.35 });
  },
  // ---- 部位の祭壇（2026-12-08 作り直し） ----
  // 寝かされる：ふわっと抱き下ろされ、サテンにしずむ（衣ずれ・やわらかい沈み）。甘い女声の和音が広がり、どくん、どくん
  altarLay(rig) {
    cloth(rig, { dur: 0.35, gain: 0.07, bright: 1.2, grains: 8 });
    noise(rig, { filter: 'lowpass', f0: 420, f1: 140, q: 1, start: 0.22, dur: 0.32, gain: 0.16, attack: 0.03 });   // ふかっ
    tone(rig, { type: 'sine', f0: 110, f1: 70, start: 0.22, dur: 0.3, gain: 0.08, attack: 0.02 });
    nylon(rig, { start: 0.3, dur: 0.22, gain: 0.04 });
    [523, 659, 784, 1046].forEach((f, i) => vib(rig, { type: 'triangle', f0: f, start: 0.35 + 0.07 * i, dur: 1.6, gain: 0.022, attack: 0.35, vibHz: 5, vibDepth: 5, release: 0.9 }));   // 甘い和音
    breathe(rig, { start: 0.5, dur: 0.5, gain: 0.05 });
    heartbeat(rig, { start: 1.0, gain: 0.34 });
    heartbeat(rig, { start: 1.42, gain: 0.28 });
  },
  // 捧げられる：経験値が、きらきらと吸い上げられて、祭壇にとけこむ（上がる鈴・ちゅるっ・ハートの鈴）。params.final で大きく
  altarOffer(rig) {
    const fin = Boolean(rig.params?.final);
    noise(rig, { filter: 'bandpass', f0: 700, f1: 2600, q: 2.2, dur: 0.35, gain: 0.06, attack: 0.2 });   // 吸い上げ
    suckReal(rig, { start: 0.05, dur: 0.24, gain: 0.07, s: 0.6, pitch: 1.1 });
    const notes = fin ? [784, 988, 1175, 1568, 1976] : [988, 1175, 1568];
    notes.forEach((f, i) => chime(rig, { f, start: 0.22 + 0.07 * i, dur: 0.9, gain: fin ? 0.05 : 0.04, bright: 1.4 }));
    bubble(rig, { start: 0.25, f: 520, rise: 2.2, gain: 0.07 });
    if (fin) heartbeat(rig, { start: 0.7, gain: 0.3 });
  },
  // 加護：祭壇の甘い光が、まわりの子へ広がる（ひらく和音・きらめき）
  altarBless(rig) {
    [392, 494, 587, 784].forEach((f, i) => vib(rig, { type: 'sine', f0: f, start: 0.05 * i, dur: 1.8, gain: 0.03, attack: 0.5, vibHz: 4, vibDepth: 4, release: 1 }));
    [1568, 1976, 2349, 3136].forEach((f, i) => chime(rig, { f, start: 0.4 + 0.1 * i, dur: 1.1, gain: 0.03, bright: 1.6 }));
    noise(rig, { filter: 'highpass', f0: 4200, f1: 6000, q: 0.7, start: 0.3, dur: 0.9, gain: 0.025, attack: 0.3 });
  },
  // 祭壇の呼び声：そばにいると、遠くから甘い吐息と、低い鈴（呼ばれている）
  altarCall(rig) {
    breathe(rig, { dur: 0.6, gain: 0.04 });
    chime(rig, { f: 659, start: 0.15, dur: 1.4, gain: 0.03, bright: 0.6 });
    vib(rig, { type: 'triangle', f0: 330, start: 0.1, dur: 1.2, gain: 0.018, attack: 0.4, vibHz: 4.5, vibDepth: 4, release: 0.7 });
  },
  // 雫が這う：ずるっ、にちゃ
  slimeCrawl(rig) {
    noise(rig, { filter: 'bandpass', f0: jit(400), f1: jit(700), q: 3, dur: 0.22, gain: 0.07, attack: 0.08 });
    wetBits(rig, { start: 0.04, dur: 0.18, count: 5, lo: 400, hi: 1400, q: 10, gain: 0.05 });
  },
  // ---- ドレインスライム（2026-12-01） ----
  // 植えつけ：呪文の鈴が下がり、ぬるっ……と体の中へ入りこむ。ぐぽっ
  slimePlant(rig) {
    [1568, 1245, 988, 784].forEach((f, i) => chime(rig, { f, start: 0.08 * i, dur: 0.6, gain: 0.03, bright: 1.3 }));
    noise(rig, { filter: 'bandpass', f0: 1200, f1: 300, q: 2, start: 0.3, dur: 0.4, gain: 0.08, attack: 0.1 });
    slosh(rig, { start: 0.35, dur: 0.45, count: 14, lo: 250, hi: 1400, gain: 0.06, dense: 0.4 });
    bubble(rig, { start: 0.75, f: 180, rise: 2.4, gain: 0.16 });
    noise(rig, { filter: 'lowpass', f0: 500, f1: 120, q: 1.4, start: 0.75, dur: 0.18, gain: 0.14, attack: 0.004 });
    heartbeat(rig, { start: 0.95, gain: 0.35 });
  },
  // 大噴出：お腹の底からせり上がって、ぶしゃあっと何度も噴き出す。粘って垂れる
  slimeBurst(rig) {
    noise(rig, { filter: 'lowpass', f0: 160, f1: 520, q: 1.6, dur: 0.6, gain: 0.18, attack: 0.5 });
    tone(rig, { type: 'sine', f0: 60, f1: 120, dur: 0.6, gain: 0.1, attack: 0.5 });
    for (let w = 0; w < 4; w++) {
      const t = 0.6 + 0.25 * w;
      noise(rig, { filter: 'bandpass', f0: 2200, f1: 500, q: 0.9, start: t, dur: 0.3, gain: 0.22 - 0.03 * w, attack: 0.004 });
      noise(rig, { filter: 'lowpass', f0: 1100, f1: 160, q: 1, start: t, dur: 0.3, gain: 0.2 - 0.03 * w, attack: 0.004 });
      slosh(rig, { start: t, dur: 0.4, count: 16, lo: 200, hi: 2200, gain: 0.07, dense: 0.6 });
    }
    for (let i = 0; i < 8; i++) bubble(rig, { start: 1.7 + 0.1 * i, f: jit(400 + 100 * (i % 4), 0.2), rise: 2.2, gain: 0.06 });
  },
  // ---- 罠・像・ダイブ（2026-12-01） ----
  // 罠にかかった：かちっ（仕掛けが外れる）→ ふわっと甘い光が広がる → どくん、どくん
  trapSnap(rig) {
    noise(rig, { filter: 'bandpass', f0: 3200, f1: 2400, q: 5, dur: 0.025, gain: 0.18, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 1900, f1: 1700, dur: 0.06, gain: 0.05, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 500, f1: 3600, q: 1.2, start: 0.05, dur: 0.45, gain: 0.08, attack: 0.25 });
    [988, 1245, 1480, 1976].forEach((f, i) => chime(rig, { f, start: 0.1 + 0.07 * i, dur: 0.7, gain: 0.035, bright: 1.3 }));
    heartbeat(rig, { start: 0.45, gain: 0.45 });
    heartbeat(rig, { start: 0.85, gain: 0.38 });
  },
  // 檻が降りる：金属の格子がしゃらんと落ちて、がしゃん
  cageLock(rig) {
    for (let i = 0; i < 6; i++) chime(rig, { f: jit(2200 + 260 * (i % 3), 0.04), start: 0.03 * i, dur: 0.25, gain: 0.025, bright: 2 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 1400, q: 2, start: 0.2, dur: 0.12, gain: 0.14, attack: 0.002 });
    tone(rig, { type: 'triangle', f0: 620, f1: 560, start: 0.2, dur: 0.35, gain: 0.06, attack: 0.002 });
    tone(rig, { type: 'triangle', f0: 931, f1: 900, start: 0.2, dur: 0.3, gain: 0.035, attack: 0.002 });
    tone(rig, { type: 'sine', f0: 120, f1: 60, start: 0.2, dur: 0.15, gain: 0.12, attack: 0.003 });
    roomTail(rig, 0.25, 0.04, 0.25);
  },
  // 檻がほどける：格子がほどけて、きらきらと消える
  cageOpen(rig) {
    noise(rig, { filter: 'highpass', f0: 3000, f1: 5000, q: 0.7, dur: 0.4, gain: 0.05, attack: 0.1 });
    [1568, 1976, 2349, 3136].forEach((f, i) => chime(rig, { f, start: 0.05 + 0.06 * i, dur: 0.6, gain: 0.03, bright: 1.5 }));
  },
  // 像の投げキッス：石の唇の、ちゅっ（少し硬く響く）
  statueKiss(rig) {
    smack(rig, { gain: 0.24, pitch: 0.9 });
    tone(rig, { type: 'triangle', f0: 1400, f1: 1380, start: 0.04, dur: 0.25, gain: 0.025, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 900, f1: 2400, q: 1, start: 0.06, dur: 0.22, gain: 0.05, attack: 0.08 });
    chime(rig, { f: 2093, start: 0.08, dur: 0.5, gain: 0.025, bright: 1.3 });
  },
  // 投げキッスが近づいてくる合図（2026-12-25。battle/blownKiss.js）：口の音ではなく、やわらかい風と、小さな鈴。step 0 → 2 で、ミ・ソ・ド と上がって「ちゅっ」に着く
  kissDrift(rig) {
    const k = Math.max(0, Math.min(2, Math.round(rig.params?.step ?? 0)));
    const f = [659, 784, 1047][k];
    noise(rig, { filter: 'bandpass', f0: 420 + 110 * k, f1: 900 + 260 * k, q: 0.9, dur: 0.26, gain: 0.11, attack: 0.14 });
    tone(rig, { type: 'sine', f0: f, start: 0.04, dur: 0.28, gain: 0.075, attack: 0.012 });
    tone(rig, { type: 'triangle', f0: f * 1.004, start: 0.04, dur: 0.2, gain: 0.03, attack: 0.016 });
    tone(rig, { type: 'sine', f0: f * 2, start: 0.045, dur: 0.12, gain: 0.014, attack: 0.006 });
  },
  // 像にひび：石が、ぴしっ
  statueCrack(rig) {
    noise(rig, { filter: 'highpass', f0: 2600, f1: 1800, q: 1, dur: 0.03, gain: 0.2, attack: 0.001 });
    noise(rig, { filter: 'bandpass', f0: 1500, f1: 700, q: 2, start: 0.01, dur: 0.08, gain: 0.12, attack: 0.002 });
    tone(rig, { type: 'sine', f0: 200, f1: 90, start: 0.01, dur: 0.1, gain: 0.1, attack: 0.002 });
    for (let i = 0; i < 4; i++) noise(rig, { filter: 'bandpass', f0: jit(3000, 0.2), f1: 2200, q: 4, start: 0.12 + 0.05 * i, dur: 0.015, gain: 0.05, attack: 0.001 });
  },
  // おっぱいダイブ：ぬるるっと滑って、むぎゅうっと胸に沈む。こもった鼓動
  boobDive(rig) {
    noise(rig, { filter: 'bandpass', f0: 700, f1: 1800, q: 2, dur: 0.22, gain: 0.08, attack: 0.1 });
    wetBits(rig, { dur: 0.22, count: 8, lo: 500, hi: 2200, q: 12, gain: 0.05 });
    muffledThump(rig, { start: 0.2, gain: 0.3 });
    munyu(rig, 1);
    tone(rig, { type: 'sine', f0: 62, f1: 44, start: 0.75, dur: 0.12, gain: 0.14, attack: 0.01 });
    tone(rig, { type: 'sine', f0: 56, f1: 42, start: 0.92, dur: 0.12, gain: 0.1, attack: 0.01 });
  },
  // おしかり：扇子が、ぱしっ
  scoldSnap(rig) {
    noise(rig, { filter: 'bandpass', f0: 1200, f1: 2600, q: 1.2, dur: 0.08, gain: 0.06, attack: 0.05 });
    skinHit(rig, { start: 0.08, gain: 0.16, body: 0.4, bright: 1.4 });
    noise(rig, { filter: 'highpass', f0: 3000, f1: 2200, q: 0.8, start: 0.08, dur: 0.02, gain: 0.1, attack: 0.001 });
  }
};
