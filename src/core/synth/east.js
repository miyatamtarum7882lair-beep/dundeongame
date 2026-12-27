// File: src/core/synth/east.js
// 合成音（core/enemySynth.js）：東洋の町の子
import { noise, chime, tone, vib, bubble, slosh, smack, suckReal, boing, sparkle } from '../synthParts.js';
import { insultGiggleLite } from './parts.js';

export const EAST_SYNTH = {
  // ---- 東洋の町の子（2026-12-15）----
  // おあずけの札がはがれる：紙の裂ける音（びりっ）→ ほどける鈴
  sealTear(rig) {
    noise(rig, { filter: 'highpass', f0: 4200, f1: 1600, q: 0.9, dur: 0.16, gain: 0.26, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 2600, f1: 900, q: 1.4, start: 0.05, dur: 0.12, gain: 0.16, attack: 0.002 });
    for (let i = 0; i < 4; i++) chime(rig, { f: [2637, 3136, 2349, 3520][i], start: 0.14 + 0.07 * i, dur: 0.6, gain: 0.05, bright: 1.5 });
  },
  // 注射：ちくっ（細い高い音）
  needlePrick(rig) {
    tone(rig, { type: 'sine', f0: 3800, f1: 2600, dur: 0.05, gain: 0.12, attack: 0.001 });
    noise(rig, { filter: 'highpass', f0: 6000, f1: 4000, dur: 0.03, gain: 0.08, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 1400, f1: 900, start: 0.04, dur: 0.06, gain: 0.05 });
  },
  // 押し子：きゅうう（ゴムのこすれ）と、薬の泡
  plungerPush(rig) {
    vib(rig, { type: 'sawtooth', f0: 520, f1: 380, dur: 0.5, gain: 0.035, attack: 0.08, vibHz: 22, vibDepth: 14 });
    for (let i = 0; i < 4; i++) bubble(rig, { start: 0.2 + i * 0.08, f: 700 + i * 160, gain: 0.05 });
  },
  // ネイルのカリカリ：硬い爪先が、細かく 3 回
  nailScratch(rig) {
    for (let i = 0; i < 3; i++) {
      noise(rig, { filter: 'bandpass', f0: 5200, f1: 3400, q: 3, start: i * 0.045, dur: 0.035, gain: 0.16, attack: 0.001 });
      tone(rig, { type: 'square', f0: 2400 + 200 * i, start: i * 0.045, dur: 0.012, gain: 0.02 });
    }
    slosh(rig, { start: 0.15, dur: 0.18, count: 3, lo: 500, hi: 1400, gain: 0.025, dense: 0.6 });
  },
  // 指わっか：にゅこ、にゅこ（2 拍。湿った手袋が滑る）
  ringStroke(rig) {
    for (let i = 0; i < 2; i++) {
      noise(rig, { filter: 'bandpass', f0: 900, f1: 1500, q: 2.2, start: i * 0.26, dur: 0.18, gain: 0.1, attack: 0.03 });
      slosh(rig, { start: i * 0.26 + 0.04, dur: 0.16, count: 3, lo: 380, hi: 1100, gain: 0.03, dense: 0.6 });
    }
    insultGiggleLite(rig, 0.55);
  },
  // 2026-12-16：耐性・攻撃力を、口・しっぽでちゅうちゅう吸い上げる（ui/statSqueezeFx.js）。バキューム感を強く：
  //   ぴたっと吸いつく → 細い管を空気が抜ける、口笛のような吸引（上がっていく）＋負圧の低いうなり（脈打つ）＋中を通る粘液のごぼごぼ → ちゅぽんっ
  statVacuum(rig) {
    smack(rig, { start: 0, gain: 0.16, pitch: 0.8 });
    noise(rig, { filter: 'bandpass', f0: 520, f1: 2600, q: 9, start: 0.05, dur: 0.85, gain: 0.26, attack: 0.55 });
    noise(rig, { filter: 'bandpass', f0: 900, f1: 4200, q: 14, start: 0.12, dur: 0.75, gain: 0.12, attack: 0.5 });
    noise(rig, { filter: 'lowpass', f0: 260, f1: 420, q: 2.5, start: 0.04, dur: 0.85, gain: 0.2, attack: 0.25 });
    vib(rig, { type: 'sine', f0: 64, f1: 92, start: 0.04, dur: 0.85, gain: 0.16, attack: 0.25, vibHz: 9, vibDepth: 9 });
    suckReal(rig, { start: 0.1, dur: 0.7, gain: 0.12, s: 0.95, pitch: 0.85 });
    slosh(rig, { start: 0.2, dur: 0.55, count: 12, lo: 220, hi: 1300, gain: 0.05, dense: 0.2 });
    tone(rig, { type: 'sine', f0: 380, f1: 1250, start: 0.9, dur: 0.07, gain: 0.2, attack: 0.002 });
    noise(rig, { filter: 'highpass', f0: 2600, f1: 1800, start: 0.9, dur: 0.04, gain: 0.16, attack: 0.001 });
    bubble(rig, { start: 0.93, f: 320, rise: 2.4, gain: 0.08 });
  },
  // 吸いきる（いちばん強いひと吸い）：ずぞぞぞっと一気に → ごくっと飲みこむ → ちゅぽんっ
  statVacuumGulp(rig) {
    smack(rig, { start: 0, gain: 0.14, pitch: 0.75 });
    noise(rig, { filter: 'bandpass', f0: 700, f1: 3400, q: 8, start: 0.03, dur: 0.5, gain: 0.3, attack: 0.3 });
    noise(rig, { filter: 'bandpass', f0: 1200, f1: 5200, q: 13, start: 0.06, dur: 0.45, gain: 0.13, attack: 0.28 });
    noise(rig, { filter: 'lowpass', f0: 300, f1: 520, q: 3, start: 0.02, dur: 0.5, gain: 0.24, attack: 0.15 });
    vib(rig, { type: 'sawtooth', f0: 55, f1: 80, start: 0.02, dur: 0.5, gain: 0.05, attack: 0.15, vibHz: 14, vibDepth: 6 });
    suckReal(rig, { start: 0.05, dur: 0.45, gain: 0.14, s: 1, pitch: 0.95 });
    slosh(rig, { start: 0.1, dur: 0.4, count: 14, lo: 200, hi: 1500, gain: 0.06, dense: 0.1 });
    tone(rig, { type: 'triangle', f0: 190, f1: 85, start: 0.56, dur: 0.14, gain: 0.26, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 700, f1: 160, start: 0.56, dur: 0.14, gain: 0.2, attack: 0.004 });
    tone(rig, { type: 'sine', f0: 420, f1: 1400, start: 0.76, dur: 0.07, gain: 0.2, attack: 0.002 });
    noise(rig, { filter: 'highpass', f0: 2800, f1: 1900, start: 0.76, dur: 0.04, gain: 0.15, attack: 0.001 });
    bubble(rig, { start: 0.79, f: 280, rise: 2.5, gain: 0.08 });
  },
  // 触手（2026-12-17）：ぐぽっ……吸ったエナジーが、こぶになって触手を上っていく（低く湿った吸いこみ ＋ 管の中を通る、こもった泡）
  tentacleGupo(rig) {
    suckReal(rig, { dur: 0.22, gain: 0.08, s: 0.7, pitch: 0.75 });
    tone(rig, { type: 'sine', f0: 150, f1: 70, dur: 0.16, gain: 0.2, attack: 0.008 });
    noise(rig, { filter: 'lowpass', f0: 520, f1: 180, q: 2.5, dur: 0.14, gain: 0.16, attack: 0.01 });
    bubble(rig, { start: 0.09, f: 240, rise: 2.4, gain: 0.08 });
    bubble(rig, { start: 0.17, f: 300, rise: 2.0, gain: 0.06 });
    slosh(rig, { start: 0.05, dur: 0.3, count: 5, lo: 180, hi: 700, gain: 0.04, dense: 0.5 });
  },
  // 触手が、魔法陣から、ぬるりと出てくる（湿った、すべる音 ＋ 低いうなり）
  tentacleOut(rig) {
    vib(rig, { type: 'triangle', f0: 110, f1: 165, dur: 0.6, gain: 0.06, attack: 0.15, vibHz: 7, vibDepth: 4 });
    noise(rig, { filter: 'bandpass', f0: 300, f1: 900, q: 1.6, start: 0.05, dur: 0.55, gain: 0.1, attack: 0.25 });
    slosh(rig, { start: 0.1, dur: 0.5, count: 8, lo: 220, hi: 1200, gain: 0.05, dense: 0.4 });
    bubble(rig, { start: 0.5, f: 380, rise: 2.0, gain: 0.05 });
  },
  // 女の子が、いきなり現れた（2026-12-17。分身・召喚・呼ばれて来た子）：約 2 秒。
  //   床にハートの魔法陣が灯る低いうなり → 光の柱が立ちのぼる（上がっていく風と鈴の階段）→ 「ぽわん♡」と姿が結ばれて、きらきらの余韻
  girlAppear(rig) {
    vib(rig, { type: 'triangle', f0: 196, f1: 294, dur: 1.2, gain: 0.07, attack: 0.35, vibHz: 6, vibDepth: 4 });
    noise(rig, { filter: 'bandpass', f0: 500, f1: 3200, q: 1.1, start: 0.25, dur: 1.05, gain: 0.12, attack: 0.7 });
    [784, 988, 1175, 1568, 1976].forEach((f, i) => chime(rig, { f, start: 0.3 + i * 0.16, dur: 0.6, gain: 0.04 + i * 0.006, bright: 0.7 }));
    tone(rig, { type: 'sine', f0: 523, f1: 1047, start: 1.12, dur: 0.12, gain: 0.1, attack: 0.01 });
    boing(rig, { start: 1.18, f0: 880, f1: 620, dur: 0.3, gain: 0.07 });
    chime(rig, { f: 2093, start: 1.2, dur: 0.9, gain: 0.07 });
    sparkle(rig, { start: 1.35, count: 3, spread: 0.45, base: 2349, gain: 0.05 });
  },
  // 分身の術（2026-12-17）：姿が、ゆらっと二重にぶれる（少しずれた二つの声が、離れていく）→ 左右へ分かれていく風 → 着地の、ぽんっと鈴
  cloneSplit(rig) {
    vib(rig, { type: 'triangle', f0: 660, f1: 640, dur: 0.55, gain: 0.05, attack: 0.12, vibHz: 11, vibDepth: 14 });
    vib(rig, { type: 'triangle', f0: 668, f1: 720, dur: 0.55, gain: 0.05, attack: 0.12, vibHz: 8, vibDepth: 12 });
    noise(rig, { filter: 'bandpass', f0: 800, f1: 2800, q: 1.4, start: 0.28, dur: 0.38, gain: 0.09, attack: 0.14 });
    noise(rig, { filter: 'bandpass', f0: 2800, f1: 700, q: 1.4, start: 0.34, dur: 0.38, gain: 0.08, attack: 0.14 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 220, q: 0.9, start: 0.74, dur: 0.14, gain: 0.1, attack: 0.004 });
    [1319, 1568, 1976].forEach((f, i) => chime(rig, { f, start: 0.76 + i * 0.06, dur: 0.45, gain: 0.035, bright: 1.3 }));
    boing(rig, { start: 0.78, f0: 740, f1: 520, dur: 0.22, gain: 0.05 });
  },
  // 鎖・リードを、くいっと引く（2026-12-17）：細い鎖の、ちゃりちゃり ＋ 引かれる重み ＋ 首もとのハートの鈴
  chainTug(rig) {
    for (let i = 0; i < 4; i++) noise(rig, { filter: 'highpass', f0: 4200 + i * 300, f1: 3000, q: 1, start: i * 0.035, dur: 0.03, gain: 0.07, attack: 0.001 });
    [2637, 3136, 3520].forEach((f, i) => chime(rig, { f, start: 0.01 + i * 0.04, dur: 0.18, gain: 0.025, bright: 1.8 }));
    tone(rig, { type: 'triangle', f0: 220, f1: 140, start: 0.05, dur: 0.12, gain: 0.08, attack: 0.005 });
    chime(rig, { f: 1760, start: 0.14, dur: 0.4, gain: 0.03 });
  },
  // 鞭（2026-12-17）：ひゅんっとしなって、床で、ぴしっ（主人公には当てない）
  whipLash(rig) {
    noise(rig, { filter: 'bandpass', f0: 600, f1: 3800, q: 1.2, dur: 0.22, gain: 0.12, attack: 0.15 });
    noise(rig, { filter: 'highpass', f0: 3500, f1: 2000, start: 0.21, dur: 0.05, gain: 0.28, attack: 0.001 });
    tone(rig, { type: 'square', f0: 1800, f1: 900, start: 0.21, dur: 0.02, gain: 0.05 });
    chime(rig, { f: 2093, start: 0.26, dur: 0.4, gain: 0.03 });
  },
  // ウェブのノードが、濃さにとろけていく（2026-12-16）：ガラスのような澄んだ音が、とろりと下へ溶けて、粘る水音に
  webMelt(rig) {
    vib(rig, { type: 'triangle', f0: 1568, f1: 880, dur: 0.7, gain: 0.05, attack: 0.02, vibHz: 5, vibDepth: 18 });
    chime(rig, { f: 2093, dur: 0.5, gain: 0.035 });
    noise(rig, { filter: 'lowpass', f0: 1400, f1: 300, q: 2, start: 0.15, dur: 0.6, gain: 0.08, attack: 0.15 });
    slosh(rig, { start: 0.25, dur: 0.55, count: 7, lo: 260, hi: 1100, gain: 0.04, dense: 0.3 });
    bubble(rig, { start: 0.7, f: 340, rise: 2.2, gain: 0.05 });
  },
  // 見返りの妖女：ふわりと翻る裾の音（と鈴）
  sakuraWind(rig) {
    noise(rig, { f0: 600, f1: 1800, q: 0.7, dur: 0.9, gain: 0.12, attack: 0.35 });
    sparkle(rig, { start: 0.3, count: 3, spread: 0.4, base: 1760, gain: 0.04 });
  },
  // 花吹雪（強い風と、鈴の雨）
  petalStorm(rig) {
    noise(rig, { f0: 400, f1: 2600, q: 0.6, dur: 1.4, gain: 0.18, attack: 0.5 });
    for (let i = 0; i < 8; i++) chime(rig, { f: [1568, 1760, 2093, 2349][i % 4], start: 0.3 + i * 0.12, dur: 0.5, gain: 0.04, bright: 0.6 });
    vib(rig, { f0: 330, f1: 247, dur: 1.4, gain: 0.05, attack: 0.5, vibHz: 4, vibDepth: 5 });
  },
  // ずるっこ悪魔ちゃん：罠を仕掛ける（魔法陣のうなりと、かちっ）
  trapSet(rig) {
    vib(rig, { type: 'triangle', f0: 220, f1: 330, dur: 0.6, gain: 0.06, attack: 0.2, vibHz: 9, vibDepth: 5 });
    tone(rig, { type: 'square', f0: 1200, start: 0.5, dur: 0.03, gain: 0.04 });
    insultGiggleLite(rig, 0.6);
  },
  // 罠が弾ける（ばちんっ＋ぷるん＋くすっ）
  trapSpring(rig) {
    noise(rig, { filter: 'highpass', f0: 2000, f1: 600, dur: 0.1, gain: 0.3, attack: 0.001 });
    tone(rig, { type: 'triangle', f0: 180, f1: 60, dur: 0.25, gain: 0.35, attack: 0.003 });
    boing(rig, { start: 0.08, f0: 320, f1: 180, dur: 0.35, gain: 0.12 });
    insultGiggleLite(rig, 0.4);
  },
  // うそ泣き（ひっく、ひっく）
  fakeSob(rig) {
    for (let i = 0; i < 3; i++) vib(rig, { f0: 820 - i * 40, f1: 620, start: i * 0.22, dur: 0.16, gain: 0.07, attack: 0.02, vibHz: 14, vibDepth: 30 });
    noise(rig, { f0: 1500, f1: 900, q: 0.8, start: 0.6, dur: 0.4, gain: 0.06, attack: 0.15 });
  }
};
