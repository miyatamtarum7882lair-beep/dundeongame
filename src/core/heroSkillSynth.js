// File: src/core/heroSkillSynth.js
// 主人公のスキル（data/runSkills.js の汎用スキル・拳の技）と、深呼吸の音（2026-12-09）。
//   スキルごとに違う音にする（前は「敵の技が強化された」悪い知らせの音や、ただの「カチッ」を使い回していた）。
//   SE の ID は hs_<スキルの ID>（battle/combatSkills.js の heroSkill が鳴らす）。仮の合成音（assets/se/<ID> があれば、そちらが鳴る）
import { tone, noise, vib, chime, whoosh, heartbeat, breath, sparkle, pluck, glass, pad } from './synthParts.js';

const j = (v, k = 0.05) => v * (1 + (Math.random() * 2 - 1) * k);

export const HERO_SKILL_SYNTH = {
  // ---- 動く ----
  // 跳躍：踏み切りの低い「とっ」、上へ抜ける風、着地の「とん」
  hs_vault(rig) {
    tone(rig, { type: 'triangle', f0: 150, f1: 90, dur: 0.08, gain: 0.22, attack: 0.002 });
    whoosh(rig, { start: 0.04, f0: 500, f1: 2600, dur: 0.3, gain: 0.16, q: 1 });
    tone(rig, { type: 'sine', f0: j(520), f1: j(880), start: 0.05, dur: 0.22, gain: 0.04, attack: 0.04 });
    tone(rig, { type: 'triangle', f0: 120, f1: 70, start: 0.38, dur: 0.1, gain: 0.2, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 300, start: 0.38, dur: 0.08, gain: 0.08, attack: 0.002 });
  },
  // 飛び退き：さっと後ろへ下がる、短い逆向きの風と、靴の擦れ
  hs_backstep(rig) {
    whoosh(rig, { f0: 2400, f1: 700, dur: 0.18, gain: 0.17, q: 1.3 });
    noise(rig, { filter: 'highpass', f0: 3200, f1: 2200, q: 0.7, start: 0.12, dur: 0.07, gain: 0.07, attack: 0.004 });
    tone(rig, { type: 'triangle', f0: 140, f1: 90, start: 0.16, dur: 0.07, gain: 0.14, attack: 0.002 });
  },
  // 駆け抜け：たたたっ と足音が速まり、風が尾を引く
  hs_sprint(rig) {
    for (let i = 0; i < 4; i++) tone(rig, { type: 'triangle', f0: j(160), f1: 95, start: i * 0.07, dur: 0.05, gain: 0.12 + i * 0.02, attack: 0.002 });
    whoosh(rig, { start: 0.05, f0: 600, f1: 3000, dur: 0.35, gain: 0.15, q: 0.9 });
  },
  // 入れ替わり：ひゅるっと二つの音が交差する
  hs_swap(rig) {
    tone(rig, { type: 'sine', f0: 440, f1: 1320, dur: 0.24, gain: 0.07, attack: 0.02 });
    tone(rig, { type: 'sine', f0: 1320, f1: 440, dur: 0.24, gain: 0.07, attack: 0.02 });
    noise(rig, { filter: 'bandpass', f0: 1800, f1: 600, q: 2, dur: 0.22, gain: 0.08, attack: 0.05 });
    chime(rig, { f: 1760, start: 0.22, dur: 0.4, gain: 0.05 });
  },
  // 気配消し：すうっと音が遠のく（低い息と、細く消えていく鈴）
  hs_stealth(rig) {
    noise(rig, { filter: 'lowpass', f0: 900, f1: 200, q: 0.8, dur: 0.6, gain: 0.1, attack: 0.15 });
    tone(rig, { type: 'sine', f0: 880, f1: 660, dur: 0.7, gain: 0.04, attack: 0.1 });
    chime(rig, { f: 1319, start: 0.15, dur: 0.7, gain: 0.03, bright: 0.4 });
  },
  // 瞬間移動：きゅいん と吸いこまれて、ぽん と別の場所に出る
  hs_blink(rig) {
    tone(rig, { type: 'sine', f0: 300, f1: 2400, dur: 0.18, gain: 0.08, attack: 0.01 });
    noise(rig, { filter: 'bandpass', f0: 600, f1: 4000, q: 3, dur: 0.18, gain: 0.08, attack: 0.08 });
    tone(rig, { type: 'triangle', f0: 1100, f1: 700, start: 0.24, dur: 0.1, gain: 0.08, attack: 0.002 });
    sparkle(rig, { start: 0.26, count: 4, spread: 0.18, base: 2349, gain: 0.04, notes: true });
  },
  // ---- 整える ----
  // 癒しの祈り：澄んだ和音がふわっと広がる
  hs_heal(rig) {
    // 2026-12-22：あたたかい響きが、ふわっとふくらんで上がる（鐘は使わない）
    pad(rig, { f: 294, dur: 0.8, gain: 0.05, attack: 0.2 });
    pad(rig, { f: 440, start: 0.22, dur: 0.95, gain: 0.05, attack: 0.25 });
    breath(rig, { start: 0.1, dur: 0.6, gain: 0.03, inhale: true, mouth: 0.4 });
    pluck(rig, { f: 880, start: 0.5, dur: 0.6, gain: 0.05 });
  },
  // 冷や水：ばしゃっ と水がかかり、しゅう と冷える
  hs_coolSplash(rig) {
    noise(rig, { filter: 'bandpass', f0: 1400, f1: 700, q: 0.9, dur: 0.22, gain: 0.2, attack: 0.004 });
    noise(rig, { filter: 'highpass', f0: 3000, f1: 5000, q: 0.6, start: 0.06, dur: 0.5, gain: 0.07, attack: 0.05 });
    chime(rig, { f: 1976, start: 0.15, dur: 0.6, gain: 0.04, bright: 0.5 });
  },
  // ---- 守る ----
  // 見切り：目が冴える「きん」と、時間がゆっくりになるうなり
  hs_mikiri(rig) {
    tone(rig, { type: 'sine', f0: 2637, f1: 2637, dur: 0.35, gain: 0.05, attack: 0.002 });
    tone(rig, { type: 'sine', f0: 2650, f1: 2650, dur: 0.35, gain: 0.04, attack: 0.002 });
    vib(rig, { type: 'triangle', f0: 220, f1: 165, start: 0.05, dur: 0.6, gain: 0.05, attack: 0.1, vibHz: 3, vibDepth: 4 });
  },
  // 不動の心：どっしり低い鐘と、地を踏みしめる響き
  hs_steadfast(rig) {
    tone(rig, { type: 'sine', f0: 82, f1: 70, dur: 0.6, gain: 0.3, attack: 0.004 });
    chime(rig, { f: 392, start: 0.02, dur: 1.2, gain: 0.08, bright: 0.4 });
    chime(rig, { f: 587, start: 0.08, dur: 1.0, gain: 0.05, bright: 0.4 });
  },
  // 聖なる結界：きらきらと立ち上がる光の膜
  hs_barrier(rig) {
    // 2026-12-22：ガラスの覆いが、下から閉じて、きぃんと張る
    noise(rig, { filter: 'bandpass', f0: 500, f1: 3600, q: 3, dur: 0.24, gain: 0.1, attack: 0.18 });
    tone(rig, { type: 'sine', f0: 200, f1: 400, dur: 0.24, gain: 0.07, attack: 0.1 });
    glass(rig, { f: 1245, start: 0.23, dur: 1.0, gain: 0.09 });
    tone(rig, { type: 'triangle', f0: 156, f1: 150, start: 0.23, dur: 0.5, gain: 0.09, attack: 0.003 });
  },
  // ---- 止める・攻める ----
  // 閃光：ぱしっ と白くはじける
  hs_flash(rig) {
    if (rig.params?.shot) {   // 写真を撮られた（召喚の子）：幕が開いて閉じる、かしゃっ
      for (const [t, f] of [[0, 3200], [0.055, 2300]]) {
        noise(rig, { filter: 'bandpass', f0: f, f1: f * 0.7, q: 2.4, start: t, dur: 0.035, gain: 0.34, attack: 0.001 });
        noise(rig, { filter: 'lowpass', f0: 900, f1: 300, q: 1, start: t, dur: 0.04, gain: 0.2, attack: 0.001 });
      }
      noise(rig, { filter: 'highpass', f0: 4200, f1: 6500, q: 0.7, start: 0.02, dur: 0.24, gain: 0.05, attack: 0.02 });
      return;
    }
    noise(rig, { filter: 'highpass', f0: 5000, f1: 1500, q: 0.7, dur: 0.18, gain: 0.2, attack: 0.002 });
    tone(rig, { type: 'square', f0: 3000, f1: 1200, dur: 0.12, gain: 0.03, attack: 0.002 });
    sparkle(rig, { start: 0.05, count: 6, spread: 0.3, base: 2637, gain: 0.04, notes: true });
  },
  // 封印の印：低い押印の「ずん」と、閉じる錠の音
  hs_seal(rig) {
    tone(rig, { type: 'triangle', f0: 110, f1: 60, dur: 0.25, gain: 0.25, attack: 0.003 });
    noise(rig, { filter: 'bandpass', f0: 1200, f1: 900, q: 6, start: 0.2, dur: 0.06, gain: 0.12, attack: 0.002 });
    chime(rig, { f: 659, start: 0.22, dur: 0.8, gain: 0.05, bright: 0.3 });
  },
  // 雷鳴：ばりっ と裂けて、ごろごろ と転がる
  hs_thunder(rig) {
    noise(rig, { filter: 'highpass', f0: 3000, f1: 800, q: 0.5, dur: 0.12, gain: 0.25, attack: 0.001 });
    noise(rig, { filter: 'lowpass', f0: 600, f1: 90, q: 0.9, start: 0.08, dur: 1.1, gain: 0.3, attack: 0.02 });
    tone(rig, { type: 'sawtooth', f0: 70, f1: 40, start: 0.1, dur: 0.8, gain: 0.07, attack: 0.05 });
  },
  // ---- 拳の技 ----
  // 正拳：ため息のような踏み込みと、重い「どっ」
  hs_seiken(rig) {
    noise(rig, { filter: 'bandpass', f0: 400, f1: 1400, q: 1.2, dur: 0.12, gain: 0.12, attack: 0.06 });
    tone(rig, { type: 'sine', f0: 120, f1: 50, start: 0.1, dur: 0.22, gain: 0.4, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 1500, f1: 200, start: 0.1, dur: 0.12, gain: 0.18, attack: 0.001 });
  },
  // 発勁：ずどん と内側から弾ける、低い波
  hs_hakkei(rig) {
    tone(rig, { type: 'sine', f0: 90, f1: 35, dur: 0.45, gain: 0.45, attack: 0.002 });
    noise(rig, { filter: 'lowpass', f0: 2000, f1: 150, q: 0.8, dur: 0.3, gain: 0.2, attack: 0.001 });
    whoosh(rig, { start: 0.08, f0: 1800, f1: 400, dur: 0.35, gain: 0.12, q: 0.8 });
  },

  // 武器技のレベルが上がった（使いこなしてきた）：明るく駆け上がる鈴と、きらめき（前は敵の「悪い知らせ」の音だった）
  hs_levelUp(rig) {
    // 2026-12-22：弦が駆け上がって、和音で決まる（武器技が育った）
    [392, 494, 587, 784, 988].forEach((f, i) => pluck(rig, { f, start: i * 0.055, dur: 0.35, gain: 0.09 }));
    for (const f of [587, 784, 1175]) pluck(rig, { f, start: 0.33, dur: 0.9, gain: 0.075 });
    pad(rig, { f: 392, start: 0.33, dur: 0.8, gain: 0.03, attack: 0.05 });
  },

  // ---- 深呼吸（battle/combatBreath.js） ----
  // ふつう：すう……（吸う）　はぁ……（吐く）。澄んだ鈴がひとつ
  breathCalm(rig) {
    breath(rig, { dur: 0.7, gain: 0.08, inhale: true, mouth: 0.3 });
    breath(rig, { start: 0.85, dur: 0.9, gain: 0.07, inhale: false, mouth: 0.6 });
    chime(rig, { f: 1047, start: 0.8, dur: 1.0, gain: 0.04, bright: 0.5 });
  },
  // 限界：吸おうとして、震えて途切れる。どくん……
  breathFail(rig) {
    breath(rig, { dur: 0.25, gain: 0.08, inhale: true, mouth: 0.4 });
    breath(rig, { start: 0.3, dur: 0.18, gain: 0.07, inhale: true, mouth: 0.5 });
    breath(rig, { start: 0.55, dur: 0.4, gain: 0.06, inhale: false, mouth: 0.8 });
    heartbeat(rig, { start: 0.35, gain: 0.45 });
  },
  // 香りの中：すう〜……と長く吸いこみ、力の抜けた息がもれる。どくん、どくん
  breathScent(rig) {
    breath(rig, { dur: 1.0, gain: 0.09, inhale: true, mouth: 0.25 });
    noise(rig, { filter: 'lowpass', f0: 260, f1: 620, q: 1.1, start: 0.3, dur: 1.2, gain: 0.13, attack: 0.5 });   // 香りが、まとわりつく
    breath(rig, { start: 1.02, dur: 0.8, gain: 0.09, mouth: 0.5 });
    heartbeat(rig, { start: 1.0, gain: 0.45 });
    heartbeat(rig, { start: 1.5, gain: 0.55 });
  },
  // 拘束中：あの子の肌に鼻をうずめて、すう……っ。とろける低いうねりと、早まる鼓動
  breathBound(rig) {
    breath(rig, { dur: 0.9, gain: 0.1, inhale: true, mouth: 0.2 });
    noise(rig, { filter: 'lowpass', f0: 400, f1: 220, q: 1.2, start: 0.2, dur: 0.9, gain: 0.08, attack: 0.3 });
    vib(rig, { type: 'sawtooth', f0: 98, f1: 82, start: 0.5, dur: 1.0, gain: 0.04, attack: 0.3, vibHz: 4, vibDepth: 4 });
    breath(rig, { start: 0.96, dur: 0.8, gain: 0.09, mouth: 0.45 });
    heartbeat(rig, { start: 0.9, gain: 0.5 });
    heartbeat(rig, { start: 1.3, gain: 0.6 });
    heartbeat(rig, { start: 1.65, gain: 0.7 });
  }
};
