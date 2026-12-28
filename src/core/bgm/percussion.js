// File: src/core/bgm/percussion.js
// BGM の打楽器（2026-12-28：作り直し）。1 打ずつ（core/bgm/noteBank.js が書き出しておく）
//   PERC[名前] = { sec：長さ, lv：大きさ（ほかの打楽器とのつり合い）, pan：左右, ch, play(k, t) }
//   リズムの型（どの 16 分で打つか）は core/bgm/grooves.js
import { NOTE } from './instruments.js';

/** 下がっていく低い音（太鼓） */
function drop(k, t, { f0, f1, sweep, sec, a = 1, type = 'sine' }) {
  const e = k.env(t, [[0, 0.0001], [0.004, a], [sec, 0.0001]], [2]);
  e.connect(k.out);
  const o = k.osc(e, { type, f: f0, t, end: t + sec });
  o.frequency.exponentialRampToValueAtTime(f1, t + sweep);
}
function ring(k, t, modes, at = 0.002) {
  for (const [f, a, d] of modes) {
    const e = k.env(t, [[0, 0.0001], [at, a], [d, 0.0001]], [2]);
    e.connect(k.out);
    k.osc(e, { f, t, end: t + d });
  }
}
const hiss = (k, t, sec, a, o) => k.tick(t, sec, a, o);
/** ふくらむ雑音（シンバルのうねり・ブラシ） */
function swell(k, t, sec, a, o, peak = 0.5) {
  const e = k.env(t, [[0, 0.0001], [sec * peak, a], [sec, 0.0001]], [1, 2]);
  e.connect(k.out);
  k.noise(e, t, t + sec, o);
}

export const PERC = {
  // 太鼓
  kick: { sec: 0.4, lv: 0.95, play: (k, t) => { drop(k, t, { f0: 128, f1: 46, sweep: 0.11, sec: 0.34 }); hiss(k, t, 0.012, 0.3, { f: 3000, q: 0.7 }); } },
  soft: { sec: 0.45, lv: 0.8, play: (k, t) => drop(k, t, { f0: 92, f1: 44, sweep: 0.12, sec: 0.4 }) },
  house: { sec: 0.36, lv: 1, play: (k, t) => { drop(k, t, { f0: 175, f1: 48, sweep: 0.075, sec: 0.32 }); hiss(k, t, 0.008, 0.4, { f: 4500, q: 0.6 }); } },
  heart: { sec: 0.3, lv: 0.85, play: (k, t) => drop(k, t, { f0: 82, f1: 45, sweep: 0.15, sec: 0.24, type: 'triangle' }) },
  frame: { sec: 0.6, lv: 0.6, play: (k, t) => { drop(k, t, { f0: 118, f1: 84, sweep: 0.1, sec: 0.5 }); drop(k, t, { f0: 190, f1: 160, sweep: 0.1, sec: 0.18, a: 0.3 }); hiss(k, t, 0.05, 0.14, { f: 700, q: 0.8 }); } },
  tom: { sec: 0.5, lv: 0.6, pan: -0.25, play: (k, t) => { drop(k, t, { f0: 185, f1: 112, sweep: 0.18, sec: 0.42 }); hiss(k, t, 0.03, 0.2, { f: 1200, q: 0.8 }); } },
  tomL: { sec: 0.6, lv: 0.65, pan: 0.25, play: (k, t) => { drop(k, t, { f0: 135, f1: 80, sweep: 0.2, sec: 0.52 }); hiss(k, t, 0.03, 0.18, { f: 900, q: 0.8 }); } },
  conga: { sec: 0.35, lv: 0.4, pan: 0.35, play: (k, t) => { drop(k, t, { f0: 330, f1: 285, sweep: 0.05, sec: 0.26 }); hiss(k, t, 0.02, 0.25, { f: 1800, q: 1 }); } },
  congaL: { sec: 0.45, lv: 0.45, pan: 0.25, play: (k, t) => { drop(k, t, { f0: 230, f1: 196, sweep: 0.06, sec: 0.36 }); hiss(k, t, 0.02, 0.2, { f: 1300, q: 1 }); } },
  taiko: { sec: 1.3, lv: 1, play: (k, t) => { drop(k, t, { f0: 98, f1: 58, sweep: 0.12, sec: 1.1 }); drop(k, t, { f0: 160, f1: 120, sweep: 0.1, sec: 0.4, a: 0.4 }); hiss(k, t, 0.05, 0.35, { f: 500, q: 0.7 }); } },
  taikoS: { sec: 0.6, lv: 0.6, pan: 0.2, play: (k, t) => { drop(k, t, { f0: 210, f1: 165, sweep: 0.08, sec: 0.45 }); hiss(k, t, 0.03, 0.3, { f: 1100, q: 0.8 }); } },
  rimT: { sec: 0.12, lv: 0.32, pan: 0.3, play: (k, t) => { ring(k, t, [[820, 1, 0.07], [1310, 0.5, 0.05]]); hiss(k, t, 0.02, 0.4, { f: 2600, q: 1 }); } },   // 太鼓のふち
  // 小太鼓・手
  snare: { sec: 0.3, lv: 0.5, play: (k, t) => { drop(k, t, { f0: 235, f1: 178, sweep: 0.05, sec: 0.12, a: 0.6 }); hiss(k, t, 0.2, 0.7, { f: 3800, q: 0.5 }); } },
  lofiS: { sec: 0.25, lv: 0.42, play: (k, t) => { drop(k, t, { f0: 205, f1: 165, sweep: 0.05, sec: 0.12, a: 0.6 }); hiss(k, t, 0.13, 0.6, { f: 1900, q: 0.7 }); } },
  brush: { sec: 0.3, lv: 0.26, play: (k, t) => swell(k, t, 0.26, 0.8, { f: 3600, q: 0.7 }, 0.18) },
  march: { sec: 0.2, lv: 0.36, pan: 0.1, play: (k, t) => { drop(k, t, { f0: 270, f1: 230, sweep: 0.04, sec: 0.08, a: 0.5 }); hiss(k, t, 0.11, 0.7, { f: 4300, q: 0.6 }); } },
  rim: { sec: 0.1, lv: 0.3, pan: -0.15, play: (k, t) => { ring(k, t, [[1700, 1, 0.045], [2550, 0.4, 0.03]], 0.001); hiss(k, t, 0.02, 0.4, { f: 2500, q: 2 }); } },
  clap: { sec: 0.3, lv: 0.4, ch: 2, play: (k, t) => { for (const [d, p] of [[0, -0.5], [0.011, 0.4], [0.021, -0.2]]) { const e = k.env(t + d, [[0, 0.0001], [0.002, 0.7], [0.03, 0.0001]], [2]); e.connect(k.pan(p)); k.noise(e, t + d, t + d + 0.03, { f: 1500, q: 1.1 }); } hiss(k, t + 0.028, 0.17, 0.6, { f: 1650, q: 0.9 }); } },
  snap: { sec: 0.14, lv: 0.3, pan: 0.2, play: (k, t) => { hiss(k, t, 0.05, 0.9, { f: 2300, q: 2.6 }); ring(k, t, [[1850, 0.3, 0.05]]); } },
  stamp: { sec: 0.3, lv: 0.4, play: (k, t) => { drop(k, t, { f0: 150, f1: 70, sweep: 0.06, sec: 0.2 }); hiss(k, t, 0.05, 0.4, { f: 480, q: 0.8 }); } },
  // 金物
  hat: { sec: 0.07, lv: 0.16, pan: 0.25, play: (k, t) => hiss(k, t, 0.045, 1, { type: 'highpass', f: 8200, q: 0.7 }) },
  hatO: { sec: 0.35, lv: 0.16, pan: 0.25, play: (k, t) => hiss(k, t, 0.3, 1, { type: 'highpass', f: 7400, q: 0.7 }) },
  hatP: { sec: 0.08, lv: 0.13, pan: 0.2, play: (k, t) => hiss(k, t, 0.06, 1, { type: 'highpass', f: 6000, q: 0.7 }) },
  ride: { sec: 0.9, lv: 0.15, pan: -0.3, play: (k, t) => { hiss(k, t, 0.5, 0.5, { f: 7600, q: 1.8 }); ring(k, t, [[3120, 0.12, 0.7], [4630, 0.09, 0.6], [6480, 0.06, 0.45], [5240, 0.05, 0.5]]); } },
  cymbal: { sec: 2.2, lv: 0.26, ch: 2, play: (k, t) => { for (const [p, f] of [[-0.6, 6200], [0.6, 7400]]) { const e = k.env(t, [[0, 0.0001], [0.012, 0.8], [2, 0.0001]], [2]); e.connect(k.pan(p)); k.noise(e, t, t + 2, { f, q: 0.5 }); } } },
  swell: { sec: 1.7, lv: 0.17, ch: 2, play: (k, t) => { for (const [p, f] of [[-0.6, 5200], [0.6, 6900]]) { const e = k.env(t, [[0, 0.0001], [1.45, 1], [1.65, 0.0001]], [1, 2]); e.connect(k.pan(p)); k.noise(e, t, t + 1.65, { f, q: 0.5 }); } } },
  tri: { sec: 1.8, lv: 0.1, pan: 0.35, play: (k, t) => ring(k, t, [[2420, 1, 1.6], [6680, 0.5, 0.9], [4300, 0.25, 1.1], [9100, 0.2, 0.4]]) },
  zill: { sec: 1.4, lv: 0.13, pan: 0.3, play: (k, t) => ring(k, t, [[3380, 1, 1.2], [3410, 0.6, 1.1], [7900, 0.3, 0.5]]) },   // 指につける小さなシンバル
  suzu: { sec: 0.6, lv: 0.12, pan: 0.3, play: (k, t) => { for (let i = 0; i < 5; i++) ring(k, t + i * 0.024 * (1 + (i % 2) * 0.4), [[4100 + i * 230, 0.8, 0.24], [6900 + i * 170, 0.4, 0.14]]); } },   // 鈴の束
  tamb: { sec: 0.25, lv: 0.18, pan: -0.2, play: (k, t) => { hiss(k, t, 0.15, 0.7, { f: 8800, q: 1.2 }); for (const d of [0, 0.013, 0.027]) ring(k, t + d, [[5300 + d * 20000, 0.25, 0.12], [7600, 0.2, 0.1]]); } },
  bell: { sec: 3.4, lv: 0.4, play: (k, t) => ring(k, t, [[196, 0.7, 3.3], [392, 0.6, 2.8], [466, 0.42, 2.2], [587, 0.28, 1.7], [880, 0.2, 1]], 0.004) },
  gong: { sec: 3.4, lv: 0.4, ch: 2, play: (k, t) => { ring(k, t, [[92, 0.8, 3.3], [147, 0.5, 2.8], [233, 0.35, 2.2], [371, 0.2, 1.6]], 0.02); swell(k, t, 2.2, 0.14, { f: 1500, q: 0.6 }, 0.2); } },
  anvil: { sec: 0.7, lv: 0.14, pan: -0.35, play: (k, t) => ring(k, t, [[1230, 0.8, 0.4], [2890, 1, 0.55], [4710, 0.5, 0.35]]) },
  chain: { sec: 0.5, lv: 0.17, pan: -0.35, play: (k, t) => { for (const [d, f] of [[0, 2700], [0.05, 3300], [0.085, 2450], [0.15, 3900], [0.19, 2900]]) { ring(k, t + d, [[f, 0.5, 0.1], [f * 1.63, 0.35, 0.07]], 0.001); hiss(k, t + d, 0.02, 0.35, { f: 4800, q: 1 }); } } },
  // 振る・木
  shaker: { sec: 0.12, lv: 0.17, pan: 0.3, play: (k, t) => swell(k, t, 0.1, 1, { f: 6400, q: 1.1 }, 0.35) },
  egg: { sec: 0.09, lv: 0.13, pan: -0.3, play: (k, t) => swell(k, t, 0.07, 1, { f: 7800, q: 1.4 }, 0.4) },
  block: { sec: 0.16, lv: 0.24, pan: 0.3, play: (k, t) => ring(k, t, [[960, 1, 0.09], [1540, 0.35, 0.05]], 0.001) },
  blockL: { sec: 0.18, lv: 0.24, pan: -0.3, play: (k, t) => ring(k, t, [[690, 1, 0.1], [1120, 0.35, 0.06]], 0.001) },
  temple: { sec: 0.4, lv: 0.3, pan: -0.25, play: (k, t) => ring(k, t, [[318, 1, 0.28], [655, 0.4, 0.12], [980, 0.12, 0.07]]) },   // 木魚
  hyoshi: { sec: 0.4, lv: 0.24, pan: 0.35, play: (k, t) => ring(k, t, [[1480, 1, 0.16], [2210, 0.6, 0.12], [3390, 0.3, 0.07]], 0.001) },   // 拍子木
  casta: { sec: 0.12, lv: 0.24, pan: 0.35, play: (k, t) => { for (const d of [0, 0.018]) ring(k, t + d, [[2150, 0.8, 0.04], [3250, 0.5, 0.03]], 0.001); } },
  cork: { sec: 0.12, lv: 0.22, pan: 0.25, play: (k, t) => drop(k, t, { f0: 420, f1: 980, sweep: 0.05, sec: 0.08 }) },
  spoon: { sec: 0.5, lv: 0.12, pan: 0.35, play: (k, t) => ring(k, t, [[3120, 1, 0.35], [5230, 0.6, 0.22], [7810, 0.3, 0.12]], 0.001) },   // さじとグラス
  // しくみ・水
  tickA: { sec: 0.07, lv: 0.2, pan: -0.3, play: (k, t) => { ring(k, t, [[2350, 1, 0.022], [3700, 0.5, 0.015]], 0.001); hiss(k, t, 0.01, 0.4, { f: 5200, q: 1 }); } },
  tockA: { sec: 0.08, lv: 0.2, pan: 0.3, play: (k, t) => { ring(k, t, [[1650, 1, 0.03], [2600, 0.5, 0.018]], 0.001); hiss(k, t, 0.01, 0.35, { f: 3600, q: 1 }); } },
  ratchet: { sec: 0.3, lv: 0.14, pan: 0.2, play: (k, t) => { for (let i = 0; i < 6; i++) hiss(k, t + i * 0.036, 0.014, 0.8, { f: 2100 + i * 160, q: 3 }); } },
  drip: { sec: 0.25, lv: 0.18, pan: 0.4, play: (k, t) => { const e = k.env(t, [[0, 0.0001], [0.004, 1], [0.19, 0.0001]], [2]); e.connect(k.out); k.osc(e, { f: 880, t, end: t + 0.2 }).frequency.exponentialRampToValueAtTime(2100, t + 0.045); } },
  bubble: { sec: 0.22, lv: 0.2, pan: -0.35, play: (k, t) => { const e = k.env(t, [[0, 0.0001], [0.012, 1], [0.12, 0.0001]], [2]); e.connect(k.out); k.osc(e, { f: 310, t, end: t + 0.13 }).frequency.exponentialRampToValueAtTime(860, t + 0.1); } },
  beep: { sec: 0.25, lv: 0.07, pan: 0.45, play: (k, t) => { const e = k.env(t, [[0, 0.0001], [0.01, 1], [0.1, 0.9], [0.16, 0.0001]], [3]); e.connect(k.out); k.osc(e, { f: 988, t, end: t + 0.17 }); } },
  vinyl: { sec: 0.5, lv: 0.05, ch: 2, play: (k, t) => { for (const [d, p] of [[0.02, -0.6], [0.13, 0.5], [0.21, -0.2], [0.34, 0.7], [0.45, -0.5]]) { const e = k.env(t + d, [[0, 0.0001], [0.001, 0.9], [0.008, 0.0001]], [2]); e.connect(k.pan(p)); k.noise(e, t + d, t + d + 0.01, { f: 3000 + p * 1500, q: 0.8 }); } } },
  // 息（甘い吐息）
  sigh: { sec: 1.5, lv: 0.12, ch: 2, play: (k, t) => { for (const [p, f] of [[-0.4, 1500], [0.4, 1750]]) { const e = k.env(t, [[0, 0], [0.22, 0.45], [0.5, 1], [0.85, 0.5], [1.4, 0]]); e.connect(k.pan(p)); const fl = k.noise(e, t, t + 1.4, { f, q: 1.1 }); fl?.frequency.exponentialRampToValueAtTime(620, t + 1.3); } } }
};

/** ティンパニ（高さのある太鼓）：INST と同じ形で */
export function timpani(k, f, t) {
  const e = k.env(t, [[0, 0.0001], [0.008, 1], [1.5, 0.0001]], [2]);
  e.connect(k.out);
  k.osc(e, { f: f * 1.05, t, end: t + 1.5 }).frequency.exponentialRampToValueAtTime(f, t + 0.09);
  ring(k, t, [[f * 1.5, 0.35, 0.8], [f * 1.98, 0.2, 0.55], [f * 2.44, 0.12, 0.4]], 0.008);
  hiss(k, t, 0.06, 0.25, { f: 420, q: 0.7 });
}
export { NOTE };
