// File: src/core/synth/money.js
// 合成音（core/enemySynth.js）：お金・装備・アイテム・商人
import { tone, chime, heartbeat, noise, vib, boing, pluck, bubble, whoosh, breath, pad, sparkle, syllables, hum } from '../synthParts.js';
import { SQUISH_BY_ATTR, coinClink, skinHit } from './parts.js';

export const MONEY_SYNTH = {
  // ---- お金・装備・アイテム・商人 ----
  // 貢ぐ：硬貨がちゃりんと落ちて、甘い鼓動
  coinTribute(rig) {
    for (let i = 0; i < 5; i++) coinClink(rig, { start: i * 0.055 * (0.8 + 0.4 * Math.random()), gain: 0.12 * (1 - 0.1 * i) });   // ちゃりちゃりっ
    heartbeat(rig, { start: 0.32, gain: 0.35 });
  },
  // 装備が溶かされた：とろりと溶ける音
  gearMelt(rig) {
    noise(rig, { filter: 'lowpass', f0: 1600, f1: 200, q: 1.5, dur: 0.7, gain: 0.2, attack: 0.05 });
    vib(rig, { type: 'sine', f0: 523, f1: 196, dur: 0.8, gain: 0.08, attack: 0.05, vibHz: 7, vibDepth: 12 });
    boing(rig, { start: 0.15, gain: 0.08 });
  },
  // 敵にポーチを漁られる：布ずれ、ごそごそ、最後に「ちゅぽん」
  pouchRummage(rig) {
    for (let i = 0; i < 4; i++) noise(rig, { f0: 1400 + i * 300, f1: 900, q: 1.8, start: i * 0.09, dur: 0.08, gain: 0.12, attack: 0.01 });
    tone(rig, { type: 'sine', f0: 880, f1: 1760, start: 0.4, dur: 0.09, gain: 0.12, attack: 0.003 });
    for (let i = 0; i < 2; i++) coinClink(rig, { start: 0.5 + i * 0.07, gain: 0.1 });
  },
  // 奪ったアイテムを、敵が甘く使う：ふわっと広がる和音と鼓動
  snatchUse(rig) {
    noise(rig, { filter: 'lowpass', f0: 600, f1: 2400, q: 1.2, dur: 0.6, gain: 0.1, attack: 0.2 });
    [523, 659, 784, 1047].forEach((f, i) => vib(rig, { type: 'triangle', f0: f, start: 0.1 + i * 0.08, dur: 0.9, gain: 0.05, attack: 0.1, vibHz: 5, vibDepth: 9 }));
    heartbeat(rig, { start: 0.45, gain: 0.45 });
    heartbeat(rig, { start: 0.85, gain: 0.35 });
  },
  // 経験値を吸われる：「ぐにっ、ぐにっ」と柔らかく押しつぶされる湿った音
  // バキュームキスの吸い付き（短い、湿った吸引）
  bindSuck(rig) {
    noise(rig, { filter: 'bandpass', f0: 600, f1: 1800, q: 5, dur: 0.22, gain: 0.22, attack: 0.12 });
    noise(rig, { filter: 'lowpass', f0: 500, f1: 200, start: 0.2, dur: 0.06, gain: 0.18, attack: 0.003 });
  },
  // 電気あんま：小刻みに震える低いうなり
  bindBuzz(rig) {
    vib(rig, { type: 'sawtooth', f0: 62, f1: 58, dur: 0.32, gain: 0.08, attack: 0.02, vibHz: 28, vibDepth: 8 });
    noise(rig, { filter: 'lowpass', f0: 300, f1: 220, q: 2, dur: 0.3, gain: 0.14, attack: 0.02 });
  },
  // ずしっと、のしかかる重い圧（柔らかい低音と湿り気）
  bindHeavy(rig) {
    tone(rig, { type: 'triangle', f0: 90, f1: 38, dur: 0.45, gain: 0.5, attack: 0.01 });
    noise(rig, { filter: 'lowpass', f0: 700, f1: 120, q: 1.2, dur: 0.4, gain: 0.35, attack: 0.01 });
    noise(rig, { filter: 'bandpass', f0: 420, f1: 260, q: 3, start: 0.08, dur: 0.3, gain: 0.16, attack: 0.05 });
  },
  // 自分から敗北に向かう選択をした：沈んでいく甘い和声、ため息、遅くなる鼓動（params.k で強さ 0〜1）
  fallSting(rig) {
    const k = rig.params?.k ?? 0.5;
    const dur = 1.2 + 1.0 * k;
    hum(rig, { start: 0.1, dur: dur * 0.7, f: 262, bend: 0.75, gain: 0.05 + 0.03 * k, shape: 'u', breathy: 0.9 });   // 2026-12-29：三つの合成音が下がる和音をやめて、力の抜けた声ひとつに
    breath(rig, { start: 0.2, dur: dur * 0.8, gain: 0.07 + 0.04 * k, mouth: 0.5 });
    noise(rig, { filter: 'lowpass', f0: 1400, f1: 300, q: 0.8, dur, gain: 0.12 + 0.08 * k, attack: 0.4 });
    tone(rig, { type: 'sine', f0: 98, f1: 49, start: 0.2, dur: dur * 0.9, gain: 0.18 + 0.15 * k, attack: 0.2 });
    tone(rig, { type: 'triangle', f0: 70, f1: 44, start: dur * 0.5, dur: 0.3, gain: 0.3, attack: 0.004 });
    tone(rig, { type: 'triangle', f0: 62, f1: 40, start: dur * 0.5 + 0.32 + 0.15 * k, dur: 0.34, gain: 0.26, attack: 0.004 });
  },
  // 背後から：耳元の吐息がすっと近づき、背中にどんっとのしかかる
  backAttack(rig) {
    noise(rig, { filter: 'bandpass', f0: 900, f1: 2200, q: 1.5, dur: 0.35, gain: 0.18, attack: 0.25 });
    tone(rig, { type: 'triangle', f0: 82, f1: 40, start: 0.3, dur: 0.4, gain: 0.45, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 150, start: 0.3, dur: 0.3, gain: 0.3, attack: 0.004 });
    vib(rig, { type: 'sawtooth', f0: 147, f1: 110, start: 0.35, dur: 0.8, gain: 0.04, attack: 0.1, vibHz: 5, vibDepth: 4 });
    heartbeat(rig, { start: 0.55, gain: 0.45 });
  },
  // 1回のドレインに1回。音程のある「コロン」にならないよう、ノイズ主体の湿った圧縮音にする
  // params.soft（0〜1。無ければ 0.5）：柔らかいほど低く・長く・湿った「むにゅぅ……」、硬いほど短く高い「きゅっ」
  expSquish(rig) {
    const s = Math.max(0, Math.min(1, rig.params?.soft ?? 0.5));
    const A = SQUISH_BY_ATTR[rig.params?.attr] ?? SQUISH_BY_ATTR.all;   // 部位ごとの吸われ方（音の高さ・長さと、その部位だけの音）
    if (A.custom) { A.custom(rig, s); return; }   // 部位ごとの専用の音（口 ちゅぽっ・胸 むにゅうっ・尻 ドスン・足 ドチュッ・手 しこっ・太もも ぎゅうっ）
    const pitch = (1.45 - 0.9 * s) * A.pitch;   // 硬い 1.45 倍 〜 柔らかい 0.55 倍
    const len = (0.6 + 1.1 * s) * A.len;        // 硬い 0.6 倍 〜 柔らかい 1.7 倍
    A.extra?.(rig, len);
    const wet = 0.6 + 0.8 * s;        // 湿り（低域の厚み）
    // ぐ：こもった低い押しつぶし（帯域ノイズが沈み込む）。柔らかいほど、ゆっくり沈む
    noise(rig, { filter: 'bandpass', f0: 520 * pitch, f1: 260 * pitch, q: 2.2, dur: 0.14 * len, gain: 0.42, attack: 0.025 * len });
    noise(rig, { filter: 'lowpass', f0: 380 * pitch, f1: 140 * pitch, q: 1.2, dur: 0.16 * len, gain: 0.3 * wet, attack: 0.02 * len });
    // に：粘る、こすれる中域（細かいざらつき）
    noise(rig, { filter: 'bandpass', f0: 900 * pitch, f1: 1400 * pitch, q: 4, start: 0.08 * len, dur: 0.1 * len, gain: 0.18, attack: 0.03 });
    // 柔らかい子：沈み込んだまま、むにゅぅ……と低くうねる
    if (s > 0.5) noise(rig, { filter: 'bandpass', f0: 300, f1: 170, q: 3, start: 0.1 * len, dur: 0.22 * len, gain: 0.2 * (s - 0.5) * 2, attack: 0.06 });
    // っ：吸い付いて離れる、短い湿った破裂（硬いほど鋭い）
    noise(rig, { filter: 'highpass', f0: 1800 * pitch, f1: 1100 * pitch, q: 0.9, start: 0.19 * len, dur: 0.035, gain: 0.16 * (1.3 - 0.6 * s), attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 700 * pitch, f1: 200 * pitch, start: 0.19 * len, dur: 0.06 * len, gain: 0.22 * wet, attack: 0.002 });
  },
  // アイテムを使った
  itemUse(rig) {
    // 2026-12-22：弦を 2 つはじいて、ぽんっ（使った）
    pluck(rig, { f: 659, dur: 0.35, gain: 0.12 });
    pluck(rig, { f: 988, start: 0.09, dur: 0.5, gain: 0.12 });
    bubble(rig, { start: 0.17, f: 620, rise: 1.7, gain: 0.09 });
  },
  // 行商ちゃんの店のベル
  shopBell(rig) {
    chime(rig, { f: 1568, dur: 0.9, gain: 0.09 });
    chime(rig, { f: 2093, start: 0.12, dur: 0.9, gain: 0.07 });
    chime(rig, { f: 2637, start: 0.24, dur: 1.0, gain: 0.05 });
  },
  // ユナイト攻撃：二人が息を合わせて飛びかかる
  uniteStrike(rig) {
    whoosh(rig, { f0: 600, f1: 3000, dur: 0.35, gain: 0.22, q: 0.8 });
    whoosh(rig, { f0: 800, f1: 3600, start: 0.08, dur: 0.35, gain: 0.18, q: 0.8 });
    tone(rig, { type: 'triangle', f0: 180, f1: 55, start: 0.32, dur: 0.35, gain: 0.45, attack: 0.003 });
    skinHit(rig, { start: 0.32, gain: 0.3, body: 1.1 });
    skinHit(rig, { start: 0.38, gain: 0.24, body: 0.9 });   // ふたりぶん
    breath(rig, { start: 0.44, dur: 0.5, gain: 0.08, mouth: 0.5 });
    heartbeat(rig, { start: 0.5, gain: 0.55 });
  },
  // 足音（軽い靴音）。params.side で左右の足の高さを少し変える
  footstep(rig) {
    const alt = rig.params?.alt ? 1.12 : 1;
    noise(rig, { filter: 'lowpass', f0: 900 * alt, f1: 300, q: 0.9, dur: 0.07, gain: 0.22, attack: 0.002 });
    tone(rig, { type: 'triangle', f0: 120 * alt, f1: 70, dur: 0.07, gain: 0.12, attack: 0.002 });
  },
  // 敵の足音（ヒール。こつっ）
  heelStep(rig) {
    const alt = rig.params?.alt ? 1.08 : 1;
    tone(rig, { type: 'triangle', f0: 1700 * alt, f1: 900, dur: 0.035, gain: 0.07, attack: 0.001 });
    noise(rig, { filter: 'highpass', f0: 2500, dur: 0.03, gain: 0.08, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 180, f1: 90, dur: 0.06, gain: 0.08, attack: 0.002 });
  },
  // 選択肢の残り3秒（鼓動が強くなる）
  choiceWarning(rig) {
    heartbeat(rig, { start: 0, gain: 0.55 });
    vib(rig, { f0: 220, f1: 330, dur: 0.6, gain: 0.07, attack: 0.2, vibHz: 7, vibDepth: 8 });
  },
  // 誘いを受け入れた・誘う技が当たった（いちばん多くの技が使う）
  temptAccept(rig) {
    // 2026-12-29：下りてくる鈴 4 つ（240 の技の当たりの音だった。電子音の「テレレレ」）をやめて、耳もとの甘い息に
    breath(rig, { dur: 0.2, gain: 0.07, inhale: true, mouth: 0.4 });
    breath(rig, { start: 0.2, dur: 0.62, gain: 0.13, mouth: 0.5 });
    syllables(rig, { start: 0.28, count: 3, gap: 0.12, f0: 2900, spread: 600, q: 4, gain: 0.06 });
    noise(rig, { filter: 'lowpass', f0: 700, f1: 260, q: 0.9, start: 0.16, dur: 0.55, gain: 0.12, attack: 0.18 });   // むわっと、あたたかい
    heartbeat(rig, { start: 0.34, gain: 0.26 });
  },
  // 蓄積の警告（3）
  conditionWarn(rig) {
    chime(rig, { f: 1319, dur: 0.6, gain: 0.08 });
    chime(rig, { f: 988, start: 0.14, dur: 0.7, gain: 0.08 });
    tone(rig, { f0: 196, dur: 0.5, gain: 0.06, attack: 0.1 });
  },
  // 発症（5）
  conditionOnset(rig) {
    chime(rig, { f: 1109, dur: 0.9, gain: 0.1 });
    chime(rig, { f: 1175, start: 0.02, dur: 0.9, gain: 0.08 });
    vib(rig, { f0: 147, f1: 220, dur: 0.9, gain: 0.12, attack: 0.3, vibHz: 4, vibDepth: 5 });
    heartbeat(rig, { start: 0.25, gain: 0.45 });
  },
  // 危険域（7以上）
  conditionDanger(rig) {
    chime(rig, { f: 587, dur: 1.2, gain: 0.12, bright: 1.3 });
    chime(rig, { f: 622, start: 0.03, dur: 1.2, gain: 0.08 });
    heartbeat(rig, { start: 0.1, gain: 0.6 });
    heartbeat(rig, { start: 0.55, gain: 0.5 });
  },
  // 永続化（低い鐘が2回）
  conditionPermanent(rig) {
    chime(rig, { f: 196, dur: 1.6, gain: 0.2, bright: 1.4 });
    chime(rig, { f: 185, start: 0.6, dur: 1.8, gain: 0.18, bright: 1.4 });
    noise(rig, { f0: 300, f1: 2500, q: 2, dur: 0.9, gain: 0.12, attack: 0.8 });
  },
  // 永続デバフの回復
  conditionRecover(rig) {
    // 2026-12-22：下りてきて、落ち着く 3 音と、ほっとした息（治った）
    [1175, 988, 784].forEach((f, i) => pluck(rig, { f, start: i * 0.13, dur: 0.6, gain: 0.1 }));
    breath(rig, { start: 0.3, dur: 0.5, gain: 0.05, mouth: 0.4 });
    pad(rig, { f: 392, start: 0.26, dur: 0.7, gain: 0.03 });
  },
  // 経験値を吸われた（きらめきが下へ吸い出される）
  expDrained(rig) {
    const A = SQUISH_BY_ATTR[rig.params?.attr] ?? SQUISH_BY_ATTR.all;
    noise(rig, { f0: 3200 * A.pitch, f1: 900 * A.pitch, q: 3, dur: 0.3, gain: 0.12, attack: 0.05 });
    A.chimes.forEach((f, i) => chime(rig, { f, start: i * 0.05, dur: 0.3, gain: 0.04 }));
  },
  // ステージクリア（2026-11-22）：ハートがはじけるきらめきと、甘く明るい上昇の和音・鼓動（約 2.5 秒）
  stageClear(rig) {
    sparkle(rig, { count: 10, spread: 0.5, base: 1568, gain: 0.06, notes: true });
    [523, 659, 784, 1047].forEach((f, i) => chime(rig, { f, start: 0.1 + i * 0.12, dur: 1.4, gain: 0.1 }));
    [698, 880, 1047, 1397].forEach((f, i) => chime(rig, { f, start: 0.75 + i * 0.05, dur: 1.8, gain: 0.08, bright: 1.2 }));
    [1047, 1319, 1568, 2093].forEach((f, i) => chime(rig, { f, start: 1.1 + i * 0.03, dur: 2.0, gain: 0.07 }));
    vib(rig, { type: 'triangle', f0: 262, f1: 262, start: 0.7, dur: 1.8, gain: 0.06, attack: 0.3, vibHz: 5, vibDepth: 5 });
    heartbeat(rig, { start: 0.7, gain: 0.5 });
    heartbeat(rig, { start: 1.5, gain: 0.4 });
    sparkle(rig, { start: 1.1, count: 14, spread: 1.0, base: 2093, gain: 0.05, notes: true });
  },
  // レベルが下がった（甘く沈む鐘と鼓動）
  levelDown(rig) {
    chime(rig, { f: 784, dur: 1.0, gain: 0.12 });
    chime(rig, { f: 523, start: 0.18, dur: 1.2, gain: 0.12 });
    chime(rig, { f: 392, start: 0.36, dur: 1.5, gain: 0.14, bright: 1.3 });
    vib(rig, { f0: 330, f1: 165, dur: 1.2, gain: 0.08, attack: 0.1, vibHz: 6, vibDepth: 8 });
    heartbeat(rig, { start: 0.5, gain: 0.55 });
  },
  // 魔法陣のうなり
  glyphHum(rig) {
    vib(rig, { type: 'triangle', f0: 98, dur: 0.95, gain: 0.12, attack: 0.3, vibHz: 7, vibDepth: 3 });
    noise(rig, { filter: 'lowpass', f0: 240, f1: 460, q: 2.2, dur: 0.95, gain: 0.14, attack: 0.5 });
    sparkle(rig, { start: 0.1, spread: 0.4, gain: 0.05 });
  }
};
