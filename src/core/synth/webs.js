// File: src/core/synth/webs.js
// 合成音（core/enemySynth.js）：スキルウェブと、イベント
import { vib, noise, tone, chime, heartbeat, bubble, sparkle, breath } from '../synthParts.js';
import { jit, SQUISH_BY_ATTR } from './parts.js';

export const WEB_SYNTH = {
  // ---- スキルウェブ（2026-11-21。battle/combatTree.js・ui/webAltarView.js）----
  // 2026-11-21：低く、不穏に（「このままだと、やばい」）。高い鈴はやめ、低いうなり・増四度・沈む鼓動で
  // ノードが開いた：低い糸がぶぅんと震え、増四度の暗い和音が沈み、重い鼓動（約 1.4 秒）
  webNode(rig) {
    vib(rig, { type: 'sawtooth', f0: 73, f1: 65, dur: 1.1, gain: 0.11, attack: 0.03, vibHz: 7, vibDepth: 3 });
    noise(rig, { filter: 'lowpass', f0: 420, f1: 120, q: 1.6, dur: 0.6, gain: 0.18, attack: 0.02 });
    tone(rig, { type: 'sine', f0: 82, f1: 41, start: 0.05, dur: 0.45, gain: 0.45, attack: 0.004 });
    [147, 208].forEach((f) => chime(rig, { f, start: 0.12, dur: 1.2, gain: 0.08, bright: 0.6 }));   // 和音は、ひとかたまりで（2026-12-29）
    heartbeat(rig, { start: 0.6, gain: 0.6 });
  },
  // ブリッジが開いた：二本の低い糸がつながる。うなりがせり上がり、暗い和音が重なって、鼓動が二つ（約 2 秒）
  webBridge(rig) {
    vib(rig, { type: 'sawtooth', f0: 49, f1: 73, dur: 1.5, gain: 0.13, attack: 0.5, vibHz: 5, vibDepth: 3 });
    noise(rig, { filter: 'bandpass', f0: 120, f1: 520, q: 2.5, dur: 1.0, gain: 0.2, attack: 0.6 });
    tone(rig, { type: 'sine', f0: 88, f1: 34, start: 0.75, dur: 0.6, gain: 0.55, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 900, f1: 110, q: 0.9, start: 0.75, dur: 0.4, gain: 0.26, attack: 0.002 });
    [110, 156, 185].forEach((f) => chime(rig, { f, start: 0.8, dur: 1.5, gain: 0.07, bright: 0.65 }));   // 和音は、ひとかたまりで（2026-12-29）
    heartbeat(rig, { start: 1.15, gain: 0.7 });
    heartbeat(rig, { start: 1.55, gain: 0.55 });
  },
  // 中央が開いた（魔性）：地の底からのうなりが長くせり上がり、沈黙、どぉん。暗い和音が尾を引き、遅い鼓動（約 3 秒）
  webCore(rig) {
    vib(rig, { type: 'sawtooth', f0: 33, f1: 62, dur: 1.6, gain: 0.15, attack: 0.9, vibHz: 4, vibDepth: 3 });
    noise(rig, { filter: 'bandpass', f0: 80, f1: 700, q: 2, dur: 1.5, gain: 0.24, attack: 1.0 });
    tone(rig, { type: 'sine', f0: 70, f1: 26, start: 1.7, dur: 1.0, gain: 0.7, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 1200, f1: 80, q: 0.9, start: 1.7, dur: 0.7, gain: 0.32, attack: 0.002 });
    [73, 104, 147].forEach((f) => chime(rig, { f: f * 2, start: 1.75, dur: 1.9, gain: 0.08, bright: 0.6 }));   // 和音は、ひとかたまりで（2026-12-29）
    heartbeat(rig, { start: 2.2, gain: 0.8 });
    heartbeat(rig, { start: 2.8, gain: 0.6 });
  },
  // 2026-12-09：ウェブが 1 つ進んだ（小さな知らせ・冒険の終わりの全体図）。糸を指ではじく「ぴん」と、甘い鈴が一つ。
  //   params.step：何個目か（0〜）。進むほど、音が一段ずつ上がる（「進んだ」感）。約 0.5 秒
  webStep(rig) {
    const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    const step = Math.max(0, Math.min(SCALE.length - 1, Math.round(rig.params?.step ?? 0)));
    const f = 392 * 2 ** (SCALE[step] / 12);
    tone(rig, { type: 'triangle', f0: f * 2, f1: f * 1.98, dur: 0.09, gain: 0.07, attack: 0.002 });   // ぴん（糸）
    noise(rig, { filter: 'bandpass', f0: f * 3, f1: f * 2, q: 6, dur: 0.05, gain: 0.05, attack: 0.001 });
    chime(rig, { f, start: 0.01, dur: 0.5, gain: 0.09, bright: 0.8 });
    tone(rig, { type: 'sine', f0: 120, f1: 70, start: 0.02, dur: 0.12, gain: 0.12, attack: 0.004 });   // とくん（小さく）
  },
  // 冒険の終わりの全体図：進んだ分を数え終えた。上へ駆け上がる鈴と、ゆっくりの鼓動（約 1.6 秒）
  webRecap(rig) {
    const n = Math.max(1, Math.min(6, Math.round(rig.params?.n ?? 4)));
    [0, 4, 7, 12, 16, 19].slice(0, n).forEach((st, i) => chime(rig, { f: 330 * 2 ** (st / 12), start: i * 0.07, dur: 1.2, gain: 0.07, bright: 0.7 }));
    noise(rig, { filter: 'bandpass', f0: 900, f1: 2400, q: 1.2, dur: 0.6, gain: 0.06, attack: 0.3 });
    heartbeat(rig, { start: 0.5, gain: 0.45 });
  },
  // チャームポイントで直接：溜め。息を吸い込むように、湿った空気がふくらんでいく（とくん、とくん）
  strikeCharge(rig) {
    const d = Math.max(0.4, Math.min(1.6, rig.params?.sec ?? 0.9));
    noise(rig, { filter: 'bandpass', f0: 260, f1: 900, q: 1.6, dur: d, gain: 0.16, attack: d * 0.85 });
    vib(rig, { type: 'triangle', f0: 110, f1: 165, dur: d, gain: 0.05, attack: d * 0.7, vibHz: 5, vibDepth: 4 });
    heartbeat(rig, { start: 0, gain: 0.35 });
    heartbeat(rig, { start: d * 0.55, gain: 0.5 });
  },
  // 経験値が漏れ出る（2026-11-22）：くちゅ、くちゅ……と湿った音のあと、ぴゅっ、ぴゅっ……と経験値がこぼれる
  //   params.k（0〜1）：漏れる量（多いほど、くちゅくちゅが多く、ぴゅっが多く、低く太い）
  expLeak(rig) {
    const k = Math.max(0, Math.min(1, rig.params?.k ?? 0.5));
    const squish = 2 + Math.round(2 * k);
    for (let i = 0; i < squish; i++) {
      const s = i * (0.07 + 0.02 * Math.random());
      // くちゅ：湿った帯域ノイズが、すばやく上下する（Q を高く）
      noise(rig, { filter: 'bandpass', f0: 520 + 180 * Math.random(), f1: 1500 + 500 * Math.random(), q: 7, start: s, dur: 0.05, gain: 0.11 + 0.05 * k, attack: 0.004 });
      noise(rig, { filter: 'bandpass', f0: 1800, f1: 700, q: 5, start: s + 0.03, dur: 0.045, gain: 0.07 + 0.04 * k, attack: 0.003 });
      tone(rig, { type: 'sine', f0: 230 + 60 * Math.random(), f1: 140, start: s, dur: 0.05, gain: 0.05 + 0.04 * k, attack: 0.003 });   // ぬちゅっとした重み
    }
    const base = squish * 0.08;
    const pyu = 2 + Math.round(2 * k);
    for (let i = 0; i < pyu; i++) {
      const s = base + i * (0.11 - 0.02 * k);
      // ぴゅっ（2026-11-29）：細い流れが噴き出す（狭い帯域の勢い）と、泡。あとに、ぽたっ（滴）
      noise(rig, { filter: 'bandpass', f0: 900 - 120 * k, f1: 2600 - 300 * k, q: 6, start: s, dur: 0.07, gain: 0.07 + 0.03 * k, attack: 0.003 });
      bubble(rig, { start: s + 0.01, f: 700 - 100 * k, rise: 2.4, gain: 0.05 + 0.02 * k });
      noise(rig, { filter: 'bandpass', f0: 3200, f1: 1200, q: 3, start: s, dur: 0.06, gain: 0.04 + 0.02 * k, attack: 0.002 });
      bubble(rig, { start: s + 0.09 + 0.02 * Math.random(), f: jit(1000, 0.2), rise: 2, gain: 0.04 });
    }
  },
  // 実習で、ものにした技（2026-11-22）：鐘をひとつと、甘い唸り・鼓動。params.n（1〜3）：ものにした回数
  masteredSkill(rig) {
    const n = Math.max(1, Math.min(3, rig.params?.n ?? 1));
    chime(rig, { f: 262, start: 0.06, dur: 1.2, gain: 0.09 + 0.02 * n, bright: 1.0 });
    vib(rig, { type: 'sawtooth', f0: 220, f1: 330, dur: 0.9, gain: 0.04 + 0.015 * n, attack: 0.4, vibHz: 6, vibDepth: 8 });
    noise(rig, { filter: 'highpass', f0: 5000, f1: 9000, dur: 0.7, gain: 0.05, attack: 0.2 });
    heartbeat(rig, { start: 0.45, gain: 0.3 + 0.1 * n });
  },
  // セクシービーム（2026-11-21）
  //   beamCharge：胸元に熱が集まる。せり上がる空気と、吸いこむ息、とくん
  beamCharge(rig) {
    // 2026-12-29：うなりながら上がる合成音と、粒の音階をやめて、熱い空気が胸元へ集まる音に
    const d = Math.max(0.4, Math.min(1.4, rig.params?.sec ?? 0.8));
    noise(rig, { filter: 'bandpass', f0: 500, f1: 2600, q: 1.5, dur: d, gain: 0.12, attack: d * 0.9 });
    noise(rig, { filter: 'lowpass', f0: 150, f1: 560, q: 1.6, dur: d, gain: 0.15, attack: d * 0.85 });
    breath(rig, { start: d * 0.1, dur: d * 0.85, gain: 0.07, inhale: true, mouth: 0.45 });
    for (let i = 0; i < 6; i++) noise(rig, { filter: 'highpass', f0: jit(4200, 0.2), f1: jit(6200, 0.2), q: 0.7, start: d * (0.25 + 0.7 * Math.random()), dur: 0.03, gain: 0.04, attack: 0.004 });   // 光の粒
    heartbeat(rig, { start: d * 0.6, gain: 0.35 });
  },
  //   sexyBeam：撃つ。熱い息が「ぶわっ」と押し寄せる。params.near（0〜1）で太く低く（近いほど痛い）
  sexyBeam(rig) {
    // 2026-12-29：「ピュン」と下がる合成音をやめて、熱い息が、ぶわっと押し寄せて包む音に
    const k = Math.max(0, Math.min(1, rig.params?.near ?? 0));
    noise(rig, { filter: 'bandpass', f0: 3200, f1: 900, q: 1.3, dur: 0.42, gain: 0.2 + 0.08 * k, attack: 0.004 });
    noise(rig, { filter: 'lowpass', f0: 1100, f1: 200, q: 1.2, dur: 0.5, gain: 0.2 + 0.08 * k, attack: 0.02 });
    tone(rig, { type: 'sine', f0: 140 - 30 * k, f1: 70, dur: 0.3, gain: 0.18 + 0.2 * k, attack: 0.004 });   // 当たった重み
    breath(rig, { start: 0.14, dur: 0.5, gain: 0.08 + 0.03 * k, mouth: 0.5 });
    for (let i = 0; i < 4; i++) noise(rig, { filter: 'highpass', f0: jit(4600, 0.2), f1: 6400, q: 0.7, start: 0.18 + 0.07 * i, dur: 0.05, gain: 0.03, attack: 0.004 });   // 尾のきらめき
  },
  //   zeroBeamCharge：ゼロ距離。胸を押しつけたまま、低く唸って、ためる（震え）
  zeroBeamCharge(rig) {
    const d = Math.max(0.6, Math.min(2.0, rig.params?.sec ?? 1.0));
    vib(rig, { type: 'sawtooth', f0: 70, f1: 150, dur: d, gain: 0.07, attack: d * 0.85, vibHz: 14, vibDepth: 8 });
    noise(rig, { filter: 'bandpass', f0: 600, f1: 3000, q: 1.6, dur: d, gain: 0.1, attack: d * 0.9 });   // 2026-12-29：上がる合成音をやめた
    noise(rig, { filter: 'lowpass', f0: 200, f1: 900, q: 2.5, dur: d, gain: 0.12, attack: d * 0.8 });
    heartbeat(rig, { start: d * 0.25, gain: 0.4 });
    heartbeat(rig, { start: d * 0.62, gain: 0.55 });
    heartbeat(rig, { start: d * 0.86, gain: 0.7 });
  },
  //   zeroBeam：ゼロ距離で弾ける。どん、と低い衝撃・ひび割れる光・長く尾を引く甘い唸り
  zeroBeam(rig) {
    tone(rig, { type: 'sine', f0: 110, f1: 38, dur: 0.6, gain: 0.6, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 1400, f1: 160, q: 1, dur: 0.6, gain: 0.4, attack: 0.002 });
    noise(rig, { filter: 'bandpass', f0: 5000, f1: 1500, q: 1.6, dur: 0.35, gain: 0.16, attack: 0.002 });
    // 2026-12-29：「ビィーン」とうなる合成音と、粒の音階をやめて、熱い風が吹き抜ける音に
    noise(rig, { filter: 'bandpass', f0: 1800, f1: 420, q: 1.2, start: 0.04, dur: 0.95, gain: 0.2, attack: 0.06 });
    breath(rig, { start: 0.3, dur: 0.8, gain: 0.1, mouth: 0.55 });
    for (let i = 0; i < 6; i++) noise(rig, { filter: 'highpass', f0: jit(4600, 0.2), f1: 6400, q: 0.7, start: 0.12 + 0.08 * i, dur: 0.05, gain: 0.035, attack: 0.004 });
  },
  // チャームポイントで直接：むわっ。温かく湿った空気が一気に広がり、低くふくらんで、甘く溶ける
  muwa(rig) {
    noise(rig, { filter: 'lowpass', f0: 700, f1: 180, q: 0.9, dur: 0.7, gain: 0.34, attack: 0.03 });
    noise(rig, { filter: 'bandpass', f0: 1200, f1: 380, q: 1.4, dur: 0.55, gain: 0.18, attack: 0.02 });
    tone(rig, { type: 'sine', f0: 120, f1: 62, dur: 0.5, gain: 0.32, attack: 0.01 });
    noise(rig, { filter: 'highpass', f0: 4200, f1: 2400, q: 0.7, start: 0.02, dur: 0.4, gain: 0.05, attack: 0.15 });   // 熱気の、かすかなざわめき
    vib(rig, { type: 'triangle', f0: 220, f1: 196, start: 0.15, dur: 0.7, gain: 0.04, attack: 0.2, vibHz: 4, vibDepth: 5 });
  },
  // 冒険者が吸われている（リアルタイム）：湿った吸い付きが、ふくらんで吸い上げられる。部位ごとに質感が違う。params.k（0〜1）で激しく
  npcSuck(rig) {
    const A = SQUISH_BY_ATTR[rig.params?.attr] ?? SQUISH_BY_ATTR.all;
    const k = Math.max(0, Math.min(1, rig.params?.k ?? 0));
    const p = A.pitch * 0.72;   // 低めに（湿って、重い吸い上げ）
    const len = A.len * (1 - 0.25 * k);
    noise(rig, { filter: 'bandpass', f0: 380 * p, f1: (900 + 600 * k) * p, q: 5, dur: 0.26 * len, gain: 0.2, attack: 0.12 * len });
    noise(rig, { filter: 'lowpass', f0: 320 * p, f1: 150 * p, q: 1.3, dur: 0.24 * len, gain: 0.16 + 0.08 * k, attack: 0.05 });
    tone(rig, { type: 'sine', f0: 180 * p, f1: (260 + 160 * k) * p, start: 0.04, dur: 0.2 * len, gain: 0.06, attack: 0.06 });
    A.extra?.(rig, len * 0.7);
  },
  // 冒険者から、まとめて吸い込まれた：ごくっ、と飲み込む低い音、上がっていく吸い上げ、とくん
  //   2026-11-21：低く、生々しく。①溜めた唾液を吸い寄せる湿った音 ②喉が上下する「ごく」（低い共鳴が沈む）③喉の奥の小さな湿り ④重い鼓動
  npcGulp(rig) {
    const A = SQUISH_BY_ATTR[rig.params?.attr] ?? SQUISH_BY_ATTR.all;
    const k = Math.max(0, Math.min(1, rig.params?.k ?? 0));
    const p = A.pitch * 0.8;
    noise(rig, { filter: 'bandpass', f0: 420 * p, f1: 900 * p, q: 5, dur: 0.16, gain: 0.18, attack: 0.07 });   // ①
    noise(rig, { filter: 'lowpass', f0: 380, f1: 180, q: 1.4, dur: 0.14, gain: 0.14, attack: 0.05 });
    // ②ごく：喉の共鳴（低い帯域ノイズが沈む）と、低い押し下げ
    noise(rig, { filter: 'bandpass', f0: 330, f1: 120, q: 6, start: 0.15, dur: 0.16, gain: 0.42, attack: 0.012 });
    tone(rig, { type: 'sine', f0: 95, f1: 48, start: 0.15, dur: 0.2, gain: 0.5 + 0.1 * k, attack: 0.006 });
    tone(rig, { type: 'triangle', f0: 190, f1: 96, start: 0.16, dur: 0.09, gain: 0.12, attack: 0.004 });
    // ③喉の奥の湿り（ごくっ の「っ」）
    noise(rig, { filter: 'bandpass', f0: 900, f1: 500, q: 4, start: 0.29, dur: 0.04, gain: 0.12, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 260, f1: 90, q: 1, start: 0.3, dur: 0.22, gain: 0.12 + 0.06 * k, attack: 0.02 });
    heartbeat(rig, { start: 0.48, gain: 0.32 + 0.2 * k });   // ④
  },
  // その子が、区切りまで育った：とくん、とふくらんで、ぷくっ（よく鳴るので、短く小さく）
  enemyLvMilestone(rig) {
    // 2026-12-29：木琴のふし（3 音）をやめた
    tone(rig, { type: 'sine', f0: 62, f1: 104, dur: 0.2, gain: 0.26, attack: 0.05 });
    noise(rig, { filter: 'lowpass', f0: 200, f1: 480, q: 1.8, dur: 0.2, gain: 0.12, attack: 0.1 });
    bubble(rig, { start: 0.14, f: 380, rise: 1.8, dur: 0.06, gain: 0.09 });
    breath(rig, { start: 0.12, dur: 0.22, gain: 0.05, mouth: 0.4 });
  },
  // ---- イベント（battle/combatEvents.js）----
  // 敵の力が目覚めた：低く沈むうなりから、妖しい和音が開いて、鼓動とハートのきらめきが降る（約 2.6 秒）
  awakenUnlock(rig) {
    vib(rig, { type: 'sawtooth', f0: 42, f1: 84, dur: 1.4, gain: 0.14, attack: 0.5, vibHz: 5, vibDepth: 4 });
    noise(rig, { filter: 'bandpass', f0: 180, f1: 1200, q: 3, dur: 1.3, gain: 0.22, attack: 0.6 });
    // ふっと止まって、どんっ
    tone(rig, { type: 'sine', f0: 88, f1: 30, start: 1.3, dur: 0.8, gain: 0.6, attack: 0.003 });
    noise(rig, { filter: 'lowpass', f0: 1800, f1: 140, q: 0.9, start: 1.3, dur: 0.5, gain: 0.32, attack: 0.002 });
    // 妖しい和音（短調に、増四度を混ぜる）
    [311, 370, 466, 622, 740].forEach((f, i) => chime(rig, { f, start: 1.34 + i * 0.05, dur: 1.6, gain: 0.07, bright: 1.1 }));
    [1245, 1480, 1865].forEach((f, i) => chime(rig, { f, start: 1.6 + i * 0.09, dur: 1.0, gain: 0.045, bright: 1.4 }));
    sparkle(rig, { start: 1.45, count: 12, spread: 0.9, base: 1760, gain: 0.05, notes: true });
    heartbeat(rig, { start: 1.8, gain: 0.7 });
    heartbeat(rig, { start: 2.25, gain: 0.5 });
  }
};
