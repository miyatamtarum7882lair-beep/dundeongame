// File: src/core/bgm/instruments.js
// BGM の楽器（2026-12-28：作り直し）。1 つの音を、渡された音の台（ctx）の上に組み立てる
//   ふだんは core/bgm/noteBank.js が、曲の始めに書き出しておく（OfflineAudioContext）。だから 1 音に部品を何十も使ってよい。
//   間に合わなかった音・書き出せない環境（テスト）では、同じ関数でその場に組み立てる
//   INST[名前] = {
//     ring：はじいて鳴らす楽器の、響きの長さ（秒。f で変えるなら関数）。無ければ、のばす楽器（弓・管・声・パッド）
//     damp：はじく楽器で、音符が終わったら止めるか（ピアノ・ギターは止める、ハープ・鈴は鳴らしっぱなし）
//     tail：のばす楽器の、余韻（秒）／ch：1 か 2（左右に広い音）／sr：書き出すときのサンプルレート
//     play(k, f, t, dur, midi)：音を組み立てる。k：Kit（下の部品）
//   }
//   音の大きさは、書き出したあとに noteBank がそろえる。その場で鳴らすときは norm をかける

const TAU = Math.PI * 2;
export const NOTE = (n) => 440 * Math.pow(2, (n - 69) / 12);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const waves = new WeakMap();   // ctx → 倍音の並び → PeriodicWave
/** 部品箱：ctx と出口を持って、発振器・雑音・フィルタを組む */
export class Kit {
  constructor(ctx, out, noiseBuffer, rnd = Math.random) {
    this.ctx = ctx;
    this.out = out;
    this.noiseBuffer = noiseBuffer;
    this.rnd = rnd;
  }

  /** 音量のつまみ：はじめは 0（予約の前の 1 サンプルが、素の音量 1 で鳴ってしまわないように） */
  gain(v = 0) {
    const g = this.ctx.createGain();
    g.gain.value = v;
    return g;
  }

  filter(type, f, q = 0.7, db = 0) {
    const fl = this.ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = Math.min(f, (this.ctx.sampleRate ?? 44100) * 0.46);
    fl.Q.value = q;
    if (db && fl.gain) fl.gain.value = db;
    return fl;
  }

  /** 左右に置く。台がモノラルなら、そのまま */
  pan(p, to = this.out) {
    if (!p || !this.ctx.createStereoPanner) return to;
    const n = this.ctx.createStereoPanner();
    n.pan.value = p;
    n.connect(to);
    return n;
  }

  /** 倍音の並び（1 倍音から）の波 */
  wave(harm) {
    if (!this.ctx.createPeriodicWave) return null;
    let m = waves.get(this.ctx);
    if (!m) waves.set(this.ctx, (m = new Map()));
    if (m.has(harm)) return m.get(harm);
    const re = new Float32Array(harm.length + 1), im = new Float32Array(harm.length + 1);
    harm.forEach((a, i) => { im[i + 1] = a; });
    const w = this.ctx.createPeriodicWave(re, im);
    m.set(harm, w);
    return w;
  }

  /** 発振器。type：'sine' などか、倍音の並び。vib：{ hz, cents, delay }。from：しゃくり上げの始まり（半音） */
  osc(to, { type = 'sine', f, t, end, det = 0, vib = null, from = 0, glide = 0.08 }) {
    const o = this.ctx.createOscillator();
    if (Array.isArray(type)) { const w = this.wave(type); if (w) o.setPeriodicWave(w); else o.type = 'triangle'; }
    else o.type = type;
    if (from) {
      o.frequency.setValueAtTime(f * Math.pow(2, from / 12), t);
      o.frequency.exponentialRampToValueAtTime(f, t + glide);
    } else o.frequency.setValueAtTime(f, t);
    o.detune.value = det;
    if (vib) {
      const l = this.ctx.createOscillator(), lg = this.gain();
      l.frequency.value = vib.hz;
      lg.gain.setValueAtTime(0, t);
      lg.gain.setValueAtTime(0, t + (vib.delay ?? 0.2));
      lg.gain.linearRampToValueAtTime(vib.cents, t + (vib.delay ?? 0.2) + 0.3);
      l.connect(lg).connect(o.detune);
      l.start(t);
      l.stop(end + 0.02);
    }
    o.connect(to);
    o.start(t);
    o.stop(end + 0.02);
    return o;
  }

  /** 折れ線の音量。pts：[[秒（t から）, 値], ...]。exp：指数で落とす区間の番号 */
  env(t, pts, exp = []) {
    const g = this.gain();
    g.gain.setValueAtTime(Math.max(0.0001, pts[0][1]), t + pts[0][0]);
    for (let i = 1; i < pts.length; i++) {
      const v = Math.max(0.0001, pts[i][1]);
      if (exp.includes(i)) g.gain.exponentialRampToValueAtTime(v, t + pts[i][0]);
      else g.gain.linearRampToValueAtTime(v, t + pts[i][0]);
    }
    return g;
  }

  /** 雑音。返すのは、つなぐ前の源。to へつなぐ */
  noise(to, t, end, { f = 2000, q = 1, type = 'bandpass', off = null } = {}) {
    if (!this.noiseBuffer) return;
    const s = this.ctx.createBufferSource();
    s.buffer = this.noiseBuffer;
    s.loop = true;
    const fl = this.filter(type, f, q);
    s.connect(fl).connect(to);
    s.start(t, off ?? this.rnd() * 0.8);
    s.stop(end + 0.02);
    return fl;
  }

  /** 雑音の短い 1 打 */
  tick(t, sec, g, o) {
    const e = this.env(t, [[0, 0.0001], [0.002, g], [sec, 0.0001]], [2]);
    e.connect(this.out);
    this.noise(e, t, t + sec, o);
  }
}

// ---------------------------------------------------------------- 鳴らし方の型

/** 鈴・鍵盤打楽器：倍音ごとに、違う速さで消える [倍率, 大きさ, 消えるまで（秒）] */
function modal(k, f, t, modes, { at = 0.003, to = k.out } = {}) {
  for (const [m, a, d] of modes) {
    if (f * m > 13000) continue;
    const g = k.env(t, [[0, 0.0001], [at, a], [d, 0.0001]], [2]);
    g.connect(to);
    k.osc(g, { f: f * m, t, end: t + d });
  }
}

/** 弦をはじく音（カープラス・ストロング）。JS で作って、胴の響き（フィルタ）を通す */
const KS = {
  harp: { bright: 0.55, t60: 3.0, len: 2.8, s: 0.46, pick: 0.32, body: [[240, 1.2, 3], [900, 1, 2]] },
  guitar: { bright: 0.45, t60: 2.4, len: 2.3, s: 0.45, pick: 0.2, body: [[110, 1.4, 4], [220, 1.6, 4], [450, 1.2, 2], [3200, 0.8, -4]] },
  harpsi: { bright: 0.85, t60: 3.0, len: 2.2, s: 0.22, pick: 0.13, body: [[1600, 0.8, 2], [300, 1, 2]] },
  pizz: { bright: 0.5, t60: 0.62, len: 0.8, s: 0.48, pick: 0.27, body: [[290, 1.6, 5], [520, 1.4, 4], [2600, 0.7, -5]] },
  upright: { bright: 0.34, t60: 1.5, len: 1.6, s: 0.48, pick: 0.35, body: [[95, 1.2, 4], [190, 1.2, 3], [1000, 0.7, -6]] },
  finger: { bright: 0.3, t60: 2.4, len: 1.8, s: 0.46, pick: 0.22, body: [[90, 1, 3], [700, 0.9, 2], [1800, 0.7, -5]] },
  koto: { bright: 0.85, t60: 2.1, len: 2.2, s: 0.36, pick: 0.11, body: [[420, 1.6, 5], [900, 1.4, 3], [2400, 1, 2]] },
  shamisen: { bright: 0.95, t60: 0.8, len: 1.1, s: 0.3, pick: 0.09, body: [[330, 2, 7], [760, 1.8, 5], [2100, 1.2, 4]] }
};
const strings = new Map();   // 'kind:midi:sr' → { data, sr, rate }
function ksData(kind, midi, sr) {
  const key = `${kind}:${midi}:${sr}`;
  let e = strings.get(key);
  if (e) return e;
  const P = KS[kind], f = NOTE(midi);
  const N = Math.max(3, Math.round(sr / f - P.s));
  const len = Math.floor(sr * P.len);
  const d = new Float32Array(len);
  // はじめの雑音：明るさ（bright）と、はじく場所（pick：弦の長さの何割か。その倍音が抜ける）
  let prev = 0;
  const raw = new Float32Array(N);
  let mean = 0;
  for (let i = 0; i < N; i++) { prev += P.bright * (Math.random() * 2 - 1 - prev); raw[i] = prev; mean += prev / N; }
  const off = Math.max(1, Math.round(N * P.pick));
  for (let i = 0; i < N; i++) d[i] = raw[i] - mean - 0.85 * (raw[(i - off + N) % N] - mean);
  const loss = Math.pow(10, -3 / (P.t60 * f));
  for (let i = N; i < len; i++) d[i] = loss * ((1 - P.s) * d[i - N] + P.s * (i > N ? d[i - N - 1] : 0));
  let peak = 0;
  for (let i = 0; i < len; i++) peak = Math.max(peak, Math.abs(d[i]));
  const g = peak ? 0.9 / peak : 1;
  const fade = Math.floor(sr * 0.03);
  for (let i = 0; i < len; i++) d[i] *= g * (i > len - fade ? (len - i) / fade : 1);
  e = { data: d, sr, rate: ((N + P.s) * f) / sr };
  if (strings.size > 260) strings.delete(strings.keys().next().value);
  strings.set(key, e);
  return e;
}
function pluck(k, kind, f, t, dur, midi, { bend = false, sub = 0 } = {}) {
  const ctx = k.ctx;
  if (!ctx.createBuffer) return;
  const sr = ctx.sampleRate ?? 44100;
  const { data, rate } = ksData(kind, midi, sr);
  const buf = ctx.createBuffer(1, data.length, sr);
  if (buf.copyToChannel) buf.copyToChannel(data, 0); else buf.getChannelData(0).set(data);
  const s = ctx.createBufferSource();
  s.buffer = buf;
  s.playbackRate.value = rate;
  let node = s;
  for (const [bf, q, db] of KS[kind].body) { const fl = k.filter('peaking', bf, q, db); node.connect(fl); node = fl; }
  const g = k.env(t, [[0, 0.0001], [0.0015, 1], [KS[kind].len, 1]]);   // 出だしの「プツッ」を取る
  node.connect(g).connect(k.out);
  if (bend && s.detune) {   // 箏・三味線：長い音は、弦を押して、ゆらす
    const l = ctx.createOscillator(), lg = k.gain();
    l.frequency.value = 5.2;
    lg.gain.setValueAtTime(0, t + 0.28);
    lg.gain.linearRampToValueAtTime(16, t + 0.6);
    l.connect(lg).connect(s.detune);
    l.start(t);
    l.stop(t + KS[kind].len);
  }
  s.start(t);
  s.stop(t + KS[kind].len + 0.02);
  if (sub) modal(k, f, t, [[1, sub, 0.9]], { at: 0.012 });
}

/** 管：倍音の並び＋息。長い音は、ふくらませてから細くする */
function wind(k, f, t, dur, H, { at = 0.05, rel = 0.1, breath = 0.05, chiff = 0.2, vib = { hz: 5.1, cents: 10, delay: 0.3 }, lp = 6000, det = [0], from = 0, glide = 0.07, peaks = [], trem = 0 } = {}) {
  const long = dur > 0.6;
  const e = k.env(t, long ? [[0, 0], [at, 0.82], [dur * 0.55, 1], [Math.max(at + 0.02, dur - 0.04), 0.78], [dur + rel, 0]] : [[0, 0], [Math.min(at, dur * 0.5), 1], [Math.max(at + 0.01, dur - 0.03), 0.82], [dur + rel, 0]]);
  let node = k.filter('lowpass', lp, 0.6);
  const head = node;
  for (const [pf, q, db] of peaks) { const p = k.filter('peaking', pf, q, db); node.connect(p); node = p; }
  const sway = k.gain(1);   // 息のゆれは、音量の折れ線とは別の栓で（同じ栓に足すと、消えぎわに「プツッ」と残る）
  node.connect(sway).connect(e).connect(k.out);
  const end = t + dur + rel;
  for (const d of det) k.osc(head, { type: H, f, t, end, det: d, vib: vib ? { ...vib, hz: vib.hz + d * 0.02 } : null, from, glide });
  if (trem) {   // 息のゆれ（音量）
    const l = k.ctx.createOscillator(), lg = k.gain();
    l.frequency.value = 5.1;
    lg.gain.setValueAtTime(0, t + 0.25);
    lg.gain.linearRampToValueAtTime(trem, t + 0.6);
    l.connect(lg).connect(sway.gain);
    l.start(t); l.stop(end);
  }
  if (breath) {
    const b = k.env(t, [[0, 0], [at, breath], [dur, breath * 0.7], [dur + rel, 0]]);
    b.connect(k.out);
    k.noise(b, t, end, { f: f * 2.2, q: 2.2 });
  }
  if (chiff) {
    const c = k.env(t, [[0, 0], [0.012, chiff], [0.07, 0]]);
    c.connect(k.out);
    k.noise(c, t, t + 0.08, { f: Math.min(5000, f * 3), q: 1.4 });
  }
}

const SAW = Array.from({ length: 28 }, (_, i) => 1 / (i + 1));
/** 弓でひく 1 本：胴の響き・ゆれ・こする音 */
function bowed(k, f, t, dur, { lp, peaks, at = 0.09, rel = 0.16, cents = 13, det = [-4, 4], noise = 0.04 }) {
  const long = dur > 0.7;
  const e = k.env(t, long ? [[0, 0], [at, 0.75], [dur * 0.5, 1], [Math.max(at + 0.02, dur - 0.05), 0.72], [dur + rel, 0]] : [[0, 0], [Math.min(at, dur * 0.4), 1], [Math.max(at + 0.01, dur - 0.04), 0.8], [dur + rel, 0]]);
  const head = k.filter('lowpass', lp, 0.5);
  let node = head;
  for (const [pf, q, db] of peaks) { const p = k.filter('peaking', pf, q, db); node.connect(p); node = p; }
  node.connect(e).connect(k.out);
  const end = t + dur + rel;
  for (const d of det) k.osc(head, { type: SAW, f, t, end, det: d, vib: { hz: 5.5 + d * 0.05, cents, delay: 0.22 }, from: -0.25, glide: 0.06 });
  if (noise) {
    const b = k.env(t, [[0, 0], [0.02, noise * 2], [0.12, noise * 0.5], [dur, noise * 0.4], [dur + rel, 0]]);
    b.connect(k.out);
    k.noise(b, t, end, { f: 3200, q: 0.9 });
  }
}

/** 弦の合奏（左右に 2 本ずつ。1 本ごとに、ゆれの速さが違う） */
function ensemble(k, f, t, dur, { lp0 = 1100, lp1 = 2300, at = 0.35, rel = 0.7, amp = 1, trem = 0 } = {}) {
  const end = t + dur + rel;
  const a = Math.min(at, dur * 0.45);
  for (const [side, dets] of [[-0.75, [-13, 5]], [0.75, [-5, 13]]]) {
    const out = k.pan(side);
    const e = k.env(t, [[0, 0], [a, 0.85 * amp], [dur * 0.6, amp], [Math.max(a + 0.02, dur - 0.05), 0.85 * amp], [dur + rel, 0]]);
    const l = k.filter('lowpass', lp0, 0.4);
    l.frequency.setValueAtTime(lp0, t);
    l.frequency.linearRampToValueAtTime(lp1, t + dur * 0.55);
    l.frequency.linearRampToValueAtTime(lp0 * 1.2, t + dur + rel);
    const p = k.filter('peaking', 420, 0.9, 2.5), hs = k.filter('highpass', 140, 0.5);
    const beat = k.gain(1);
    l.connect(p).connect(hs).connect(beat).connect(e).connect(out);
    dets.forEach((d, i) => k.osc(l, { type: SAW, f, t, end, det: d, vib: { hz: 4.7 + i * 0.7 + (side > 0 ? 0.35 : 0), cents: 9, delay: 0.1 } }));
    if (trem) {   // こきざみに弓を返す
      const o = k.ctx.createOscillator(), g = k.gain(trem);
      o.type = 'triangle';
      o.frequency.value = 11 + side;
      o.connect(g).connect(beat.gain);
      o.start(t); o.stop(end);
    }
  }
}

/** 声（母音の共鳴）。v：[[周波数, 鋭さ, 大きさ], ...] */
const VOWEL = {
  ah: [[760, 7, 1], [1180, 8, 0.62], [2750, 9, 0.2], [3500, 9, 0.1]],
  oo: [[340, 5, 1], [760, 7, 0.35], [2600, 9, 0.06]],
  mm: [[260, 3.5, 1], [1150, 8, 0.1], [2300, 9, 0.04]]
};
function voices(k, f, t, dur, vowel, { at = 0.45, rel = 0.7, air = 0.05, dets = [[-0.7, -9], [0.7, 9], [-0.25, 4], [0.25, -4]], cents = 14, delay = 0.25 } = {}) {
  const end = t + dur + rel, a = Math.min(at, dur * 0.45);
  for (const side of [-1, 1]) {
    const mine = dets.filter(([p]) => Math.sign(p || side) === side);
    if (!mine.length) continue;
    const e = k.env(t, [[0, 0], [a, 0.9], [dur * 0.6, 1], [Math.max(a + 0.02, dur - 0.05), 0.85], [dur + rel, 0]]);
    e.connect(k.pan(Math.abs(mine[0][0]) * side));
    const sum = k.gain(1);
    for (const [ff, q, amp] of VOWEL[vowel]) {
      const bp = k.filter('bandpass', ff * (side > 0 ? 1.03 : 0.985), q), g = k.gain(amp * 2.4);
      sum.connect(bp).connect(g).connect(e);
    }
    const low = k.filter('lowpass', 500, 0.5), lg = k.gain(0.16);   // 声の芯（低い倍音）
    sum.connect(low).connect(lg).connect(e);
    mine.forEach(([, d], i) => k.osc(sum, { type: SAW, f, t, end, det: d, vib: { hz: 5 + i * 0.6 + side * 0.25, cents, delay } }));
    if (air) { const breath = k.gain(air * 3); breath.connect(sum); k.noise(breath, t, end, { f: 1600, q: 0.6 }); }   // 声にまじる息
  }
}

const H = {
  flute: [1, 0.36, 0.17, 0.06, 0.03, 0.012],
  shaku: [1, 0.5, 0.3, 0.13, 0.08, 0.05, 0.02],
  ocarina: [1, 0.06, 0.09, 0.015],
  clarinet: [1, 0.04, 0.58, 0.05, 0.36, 0.05, 0.17, 0.04, 0.09, 0.02, 0.05],
  oboe: [0.5, 0.75, 1, 0.72, 0.42, 0.34, 0.24, 0.15, 0.1, 0.06, 0.03],
  reed: [1, 0.72, 0.8, 0.5, 0.42, 0.3, 0.24, 0.17, 0.12, 0.08, 0.05],
  sax: [1, 0.92, 0.72, 0.58, 0.46, 0.36, 0.27, 0.2, 0.15, 0.11, 0.08, 0.05],
  mute: [0.45, 0.7, 1, 0.95, 0.85, 0.7, 0.5, 0.36, 0.25, 0.16, 0.1],
  brass: [1, 0.9, 0.8, 0.62, 0.46, 0.33, 0.23, 0.15, 0.1, 0.06, 0.03],
  pipe: [1, 0.55, 0.32, 0.3, 0.1, 0.2, 0.05, 0.14],
  square: [1, 0, 0.33, 0, 0.2, 0, 0.14, 0, 0.11, 0, 0.09]
};

function piano(k, f, t, soft) {
  const T = clamp(5.6 * Math.pow(220 / f, 0.5), 1.1, 6) * (soft ? 0.8 : 1);
  const out = k.filter('lowpass', soft ? 2100 : 7000, 0.4);
  out.connect(k.out);
  const n1 = soft ? 6 : 11, B = 0.00035;
  for (let n = 1; n <= n1; n++) {
    const fn = n * f * Math.sqrt(1 + B * n * n);
    if (fn > 11000) break;
    const a = Math.pow(n, -1.15) * (0.3 + 0.7 * Math.abs(Math.sin(Math.PI * n * 0.121))) * (soft ? Math.exp(-0.32 * (n - 1)) : 1);
    const d = Math.min(3.4, T / (1 + 0.42 * (n - 1)));
    const g = k.env(t, [[0, 0.0001], [soft ? 0.009 : 0.003, a], [d * 0.16, a * 0.46], [d, 0.0001]], [2, 3]);
    g.connect(out);
    k.osc(g, { f: fn, t, end: t + d, det: -0.7 });
    if (n <= 4) k.osc(g, { f: fn, t, end: t + d, det: 0.9 });
  }
  k.tick(t, soft ? 0.05 : 0.022, soft ? 0.16 : 0.13, { f: soft ? 700 : Math.min(3600, f * 6), q: 0.8 });   // 槌の、こつん
  modal(k, 98, t, [[1, soft ? 0.1 : 0.05, 0.07]]);
}

function epiano(k, f, t) {
  const ctx = k.ctx, d = clamp(2.6 * Math.pow(260 / f, 0.35), 1.2, 3);
  for (const [side, det] of [[-0.5, -3], [0.5, 3]]) {
    const g = k.env(t, [[0, 0.0001], [0.004, 0.5], [d * 0.3, 0.24], [d, 0.0001]], [2, 3]);
    g.connect(k.pan(side));
    const c = k.osc(g, { f, t, end: t + d, det });
    const m = ctx.createOscillator(), mg = k.gain();
    m.frequency.value = f;
    mg.gain.setValueAtTime(f * 1.25, t);
    mg.gain.exponentialRampToValueAtTime(f * 0.12, t + 0.8);
    m.connect(mg).connect(c.frequency);
    m.start(t); m.stop(t + d);
    if (f * 14 < 11000) {   // 鍵をたたいた瞬間の、きらっ
      const m2 = ctx.createOscillator(), g2 = k.gain();
      m2.frequency.value = f * 14;
      g2.gain.setValueAtTime(f * 1.1, t);
      g2.gain.exponentialRampToValueAtTime(0.5, t + 0.18);
      m2.connect(g2).connect(c.frequency);
      m2.start(t); m2.stop(t + 0.25);
    }
  }
}

/** のばす和音の下じき（左右に広く） */
function pad(k, f, t, dur, { types, lp, dets = [-8, 8], at = 0.6, rel = 0.8, sub = 0.35, sweep = 1.25 }) {
  const end = t + dur + rel, a = Math.min(at, dur * 0.4);
  dets.forEach((d, i) => {
    const e = k.env(t, [[0, 0], [a, 1], [Math.max(a + 0.02, dur - 0.05), 0.9], [dur + rel, 0]]);
    const l = k.filter('lowpass', lp, 0.5);
    l.frequency.setValueAtTime(lp * 0.8, t);
    l.frequency.linearRampToValueAtTime(lp * sweep, t + dur * 0.6);
    l.frequency.linearRampToValueAtTime(lp * 0.8, t + dur + rel);
    l.connect(e).connect(k.pan(i % 2 ? 0.7 : -0.7));
    for (const ty of types) k.osc(l, { type: ty, f, t, end, det: d, vib: { hz: 0.35 + i * 0.17, cents: 5, delay: 0 } });
    if (sub && i === 0) k.osc(l, { f: f / 2, t, end });
  });
}

export const INST = {
  // ---- 鍵盤・鈴 ----
  piano: { ring: 3.2, damp: true, play: (k, f, t) => piano(k, f, t, false) },
  felt: { ring: 2.8, damp: true, play: (k, f, t) => piano(k, f, t, true) },
  epiano: { ring: 2.8, damp: true, ch: 2, sr: 32000, play: (k, f, t) => epiano(k, f, t) },
  celesta: { ring: 2, play: (k, f, t) => modal(k, f, t, [[1, 1, 1.9], [2, 0.16, 1], [4.02, 0.42, 0.7], [10.1, 0.12, 0.16]]) },
  musicBox: { ring: 1.7, play: (k, f, t) => { modal(k, f, t, [[1, 1, 1.6], [2.01, 0.2, 1], [6.27, 0.4, 0.45], [14.6, 0.1, 0.08]], { at: 0.002 }); k.tick(t, 0.012, 0.1, { f: 5200, q: 1.2 }); } },
  glock: { ring: 1.5, play: (k, f, t) => modal(k, f, t, [[1, 1, 1.4], [2.76, 0.5, 0.8], [5.4, 0.28, 0.4], [8.93, 0.1, 0.12]], { at: 0.002 }) },
  kalimba: { ring: 1.3, play: (k, f, t) => { modal(k, f, t, [[1, 1, 1.2], [2.01, 0.1, 0.5], [5.7, 0.16, 0.12], [9.4, 0.05, 0.05]]); k.tick(t, 0.02, 0.12, { f: 900, q: 1 }); } },
  marimba: { ring: 0.9, play: (k, f, t) => { const d = clamp(0.62 * Math.pow(440 / f, 0.4), 0.25, 0.9); modal(k, f, t, [[1, 1, d], [3.93, 0.22, d * 0.24], [9.5, 0.06, 0.05]]); k.tick(t, 0.015, 0.09, { f: 1400, q: 0.8 }); } },
  vibes: {
    ring: 2.6, damp: false, play: (k, f, t) => {
      const g = k.gain(0.78), l = k.ctx.createOscillator(), lg = k.gain(0.22);
      l.frequency.value = 5.1;
      l.connect(lg).connect(g.gain);
      l.start(t); l.stop(t + 2.6);
      g.connect(k.out);
      modal(k, f, t, [[1, 1, 2.5], [4, 0.15, 0.55], [10.3, 0.04, 0.1]], { at: 0.004, to: g });
    }
  },
  tubular: { ring: 3, play: (k, f, t) => modal(k, f, t, [[0.5, 0.35, 2.8], [1, 1, 3], [1.19, 0.4, 2.2], [1.5, 0.3, 1.8], [2, 0.42, 1.7], [2.74, 0.22, 1], [3.76, 0.1, 0.5]], { at: 0.004 }) },
  glass: { tail: 0.6, play: (k, f, t, dur) => {
    const e = k.env(t, [[0, 0], [Math.min(0.12, dur * 0.4), 1], [dur, 0.8], [dur + 0.6, 0]]);
    e.connect(k.out);
    const v = { hz: 4.6, cents: 8, delay: 0.35 };
    k.osc(e, { type: [1, 0.16, 0.05, 0.02], f, t, end: t + dur + 0.6, vib: v, det: -2 });
    k.osc(e, { type: [1, 0.1, 0.03], f, t, end: t + dur + 0.6, vib: { ...v, hz: 4.1 }, det: 3 });
    const b = k.env(t, [[0, 0], [0.08, 0.02], [dur, 0.012], [dur + 0.3, 0]]);
    b.connect(k.out);
    k.noise(b, t, t + dur + 0.3, { f: f * 2, q: 5 });
  } },

  // ---- はじく ----
  harp: { ring: 2.8, play: (k, f, t, d, m) => pluck(k, 'harp', f, t, d, m, { sub: 0.12 }) },
  guitar: { ring: 2.3, damp: true, play: (k, f, t, d, m) => pluck(k, 'guitar', f, t, d, m) },
  harpsi: { ring: 2.2, damp: true, play: (k, f, t, d, m) => { pluck(k, 'harpsi', f, t, d, m); pluck(k, 'harpsi', f * 2, t + 0.004, d, m + 12); } },
  pizz: { ring: 0.8, play: (k, f, t, d, m) => pluck(k, 'pizz', f, t, d, m, { sub: 0.1 }) },
  koto: { ring: 2.2, play: (k, f, t, d, m) => pluck(k, 'koto', f, t, d, m, { bend: d > 0.55 }) },
  shamisen: { ring: 1.1, play: (k, f, t, d, m) => { pluck(k, 'shamisen', f, t, d, m, { bend: d > 0.5 }); k.tick(t, 0.05, 0.22, { f: 420, q: 1.6 }); } },

  // ---- 管・弓・声 ----
  flute: { tail: 0.12, play: (k, f, t, dur) => wind(k, f, t, dur, H.flute, { at: 0.055, breath: 0.035, chiff: 0.14, trem: 0.1 }) },
  ocarina: { tail: 0.12, play: (k, f, t, dur) => wind(k, f, t, dur, H.ocarina, { at: 0.04, breath: 0.03, chiff: 0.1, vib: { hz: 5, cents: 12, delay: 0.25 } }) },
  shaku: { tail: 0.16, play: (k, f, t, dur) => wind(k, f, t, dur, H.shaku, { at: 0.08, rel: 0.16, breath: 0.13, chiff: 0.35, from: -0.7, glide: 0.11, vib: { hz: 4.4, cents: 22, delay: 0.4 }, trem: 0.16 }) },
  clarinet: { tail: 0.08, play: (k, f, t, dur) => wind(k, f, t, dur, H.clarinet, { at: 0.035, rel: 0.07, breath: 0.015, chiff: 0.05, vib: { hz: 5, cents: 5, delay: 0.4 }, lp: 4200 }) },
  oboe: { tail: 0.1, play: (k, f, t, dur) => wind(k, f, t, dur, H.oboe, { at: 0.04, breath: 0.01, chiff: 0.05, vib: { hz: 5.4, cents: 11, delay: 0.25 }, lp: 5000, peaks: [[1100, 1.4, 4]] }) },
  sax: { tail: 0.1, play: (k, f, t, dur) => wind(k, f, t, dur, H.sax, { at: 0.045, breath: 0.06, chiff: 0.18, from: -0.5, glide: 0.07, vib: { hz: 5, cents: 17, delay: 0.3 }, lp: Math.min(3600, f * 6.5), peaks: [[620, 1.2, 3], [1450, 1.4, 5]] }) },
  mute: { tail: 0.1, play: (k, f, t, dur) => wind(k, f, t, dur, H.mute, { at: 0.03, breath: 0.02, chiff: 0.08, from: -0.3, vib: { hz: 5.3, cents: 13, delay: 0.3 }, lp: 4200, peaks: [[1750, 2, 7], [500, 0.8, -5]] }) },
  brass: { ch: 2, tail: 0.16, sr: 32000, play: (k, f, t, dur) => {
    for (const s of [-0.5, 0.5]) wind(new Kit(k.ctx, k.pan(s), k.noiseBuffer, k.rnd), f, t, dur, H.brass, { at: 0.07, rel: 0.16, breath: 0, chiff: 0.04, vib: { hz: 4.9, cents: 6, delay: 0.4 }, lp: Math.min(3000, f * 5), det: [s * 8, s * -3] });
  } },
  harmonica: { tail: 0.1, play: (k, f, t, dur) => wind(k, f, t, dur, H.reed, { at: 0.05, breath: 0.05, chiff: 0.08, det: [-5, 6], from: -0.6, glide: 0.1, vib: { hz: 5.6, cents: 9, delay: 0.25 }, lp: 3600, trem: 0.14 }) },
  accordion: { tail: 0.08, play: (k, f, t, dur) => wind(k, f, t, dur, H.reed, { at: 0.035, rel: 0.08, breath: 0.01, chiff: 0.03, det: [-11, 0, 12], vib: null, lp: 4200, peaks: [[900, 1, 3]] }) },
  violin: { tail: 0.18, play: (k, f, t, dur) => bowed(k, f, t, dur, { lp: 5200, peaks: [[290, 2, 4], [480, 2, 3], [1150, 1.2, 2], [2900, 1.2, 4]] }) },
  cello: { tail: 0.22, play: (k, f, t, dur) => bowed(k, f, t, dur, { lp: 2400, at: 0.13, rel: 0.2, cents: 11, peaks: [[110, 1.6, 3], [220, 1.8, 4], [600, 1.2, 2], [1500, 1, 2]], noise: 0.03 }) },
  hum: { ch: 2, sr: 32000, tail: 0.35, play: (k, f, t, dur) => voices(k, f, t, dur, 'mm', { at: 0.12, rel: 0.3, air: 0.02, dets: [[-0.25, -5], [0.25, 5]], cents: 18, delay: 0.25 }) },
  aria: { ch: 2, sr: 32000, tail: 0.4, play: (k, f, t, dur) => voices(k, f, t, dur, 'ah', { at: 0.12, rel: 0.35, air: 0.03, dets: [[-0.2, -5], [0.2, 5]], cents: 22, delay: 0.22 }) },
  synth: { ch: 2, tail: 0.14, play: (k, f, t, dur) => {
    const e = k.env(t, [[0, 0], [0.012, 1], [Math.max(0.03, dur - 0.02), 0.75], [dur + 0.13, 0]]);
    const l = k.filter('lowpass', 2600, 2.5);
    l.frequency.setValueAtTime(900, t);
    l.frequency.exponentialRampToValueAtTime(3800, t + 0.06);
    l.frequency.exponentialRampToValueAtTime(1700, t + Math.max(0.2, dur));
    l.connect(e).connect(k.out);
    for (const [ty, d] of [[SAW, -7], [SAW, 7], [H.square, 0]]) k.osc(l, { type: ty, f, t, end: t + dur + 0.14, det: d, vib: { hz: 5.5, cents: 9, delay: 0.25 } });
  } },
  pluckSyn: { ring: 0.7, ch: 2, play: (k, f, t) => {
    for (const s of [-0.6, 0.6]) {
      const e = k.env(t, [[0, 0.0001], [0.004, 1], [0.65, 0.0001]], [2]);
      const l = k.filter('lowpass', 4200, 3);
      l.frequency.setValueAtTime(Math.min(7000, f * 9), t);
      l.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.28);
      l.connect(e).connect(k.pan(s));
      k.osc(l, { type: SAW, f, t, end: t + 0.66, det: s * 12 });
      k.osc(l, { type: H.square, f, t, end: t + 0.66, det: s * -7 });
    }
  } },
  spicc: { ch: 2, ring: 0.42, play: (k, f, t) => {   // 弦をはずませて、短く
    for (const [s, d] of [[-0.6, -9], [0.6, 9], [-0.2, 3]]) {
      const e = k.env(t, [[0, 0.0001], [0.012, 1], [0.09, 0.6], [0.36, 0.0001]], [3]);
      const l = k.filter('lowpass', 2900, 0.6);
      l.connect(e).connect(k.pan(s));
      k.osc(l, { type: SAW, f, t, end: t + 0.37, det: d });
    }
    k.tick(t, 0.03, 0.12, { f: 2600, q: 0.8 });
  } },

  // ---- のばす下じき（和音の 1 音ずつ） ----
  warm: { pad: true, ch: 2, sr: 24000, tail: 0.8, play: (k, f, t, dur) => pad(k, f, t, dur, { types: ['triangle'], lp: 1350 }) },
  air: { pad: true, ch: 2, sr: 24000, tail: 1, play: (k, f, t, dur) => {
    pad(k, f, t, dur, { types: ['sine', [0.3, 0.5, 0.2, 0.1]], lp: 2600, dets: [-6, 7, 2], rel: 1, sub: 0 });
    const e = k.env(t, [[0, 0], [dur * 0.5, 0.05], [dur + 0.8, 0]]);
    e.connect(k.out);
    k.noise(e, t, t + dur + 0.8, { f: f * 4, q: 6 });
  } },
  super: { pad: true, ch: 2, sr: 32000, tail: 0.5, play: (k, f, t, dur) => pad(k, f, t, dur, { types: [SAW], lp: 1700, dets: [-14, 14, -5, 6], at: 0.25, rel: 0.5, sweep: 1.9 }) },
  strings: { pad: true, ch: 2, sr: 24000, tail: 0.7, play: (k, f, t, dur) => ensemble(k, f, t, dur) },
  trem: { pad: true, ch: 2, sr: 24000, tail: 0.5, play: (k, f, t, dur) => ensemble(k, f, t, dur, { lp0: 1500, lp1: 2900, at: 0.15, rel: 0.4, trem: 0.4 }) },
  choir: { pad: true, ch: 2, sr: 24000, tail: 0.7, play: (k, f, t, dur) => voices(k, f, t, dur, 'ah') },
  oo: { pad: true, ch: 2, sr: 24000, tail: 0.7, play: (k, f, t, dur) => voices(k, f, t, dur, 'oo', { air: 0.03 }) },
  organ: { pad: true, ch: 2, sr: 32000, tail: 0.25, play: (k, f, t, dur) => {
    for (const s of [-0.6, 0.6]) {
      const e = k.env(t, [[0, 0], [0.05, 1], [dur, 0.95], [dur + 0.25, 0]]);
      e.connect(k.pan(s));
      k.osc(e, { type: H.pipe, f, t, end: t + dur + 0.25, det: s * 4 });
      k.osc(e, { type: [0.4, 0.3, 0.1, 0.2], f: f / 2, t, end: t + dur + 0.25, det: s * -3 });
    }
    k.tick(t, 0.05, 0.05, { f: f * 3, q: 2 });
  } },
  reeds: { pad: true, ch: 2, sr: 32000, tail: 0.15, play: (k, f, t, dur) => pad(k, f, t, dur, { types: [H.reed], lp: 2600, dets: [-9, 9], at: 0.08, rel: 0.15, sub: 0, sweep: 1 }) },

  // ---- 低音 ----
  round: { bass: true, tail: 0.12, play: (k, f, t, dur) => {
    const e = k.env(t, [[0, 0.0001], [0.012, 1], [Math.min(0.5, dur), 0.6], [Math.max(0.52, dur) + 0.1, 0.0001]], [2, 3]);
    const l = k.filter('lowpass', 750, 0.6);
    l.connect(e).connect(k.out);
    k.osc(l, { f, t, end: t + dur + 0.62 });
    const m = k.gain(0.3);
    m.connect(l);
    k.osc(m, { type: [1, 0.6, 0.3, 0.15], f, t, end: t + dur + 0.62 });
  } },
  upright: { bass: true, ring: 1.6, damp: true, play: (k, f, t, d, m) => { pluck(k, 'upright', f, t, d, m, { sub: 0.42 }); k.tick(t, 0.03, 0.07, { f: 1100, q: 0.8 }); } },
  finger: { bass: true, ring: 1.8, damp: true, play: (k, f, t, d, m) => pluck(k, 'finger', f, t, d, m, { sub: 0.4 }) },
  pizzB: { bass: true, ring: 0.8, play: (k, f, t, d, m) => pluck(k, 'pizz', f, t, d, m, { sub: 0.4 }) },
  arco: { bass: true, tail: 0.2, play: (k, f, t, dur) => bowed(k, f, t, dur, { lp: 1100, at: 0.1, rel: 0.2, cents: 7, peaks: [[90, 1.4, 4], [220, 1.4, 3]], noise: 0.015 }) },
  pedal: { bass: true, tail: 0.3, play: (k, f, t, dur) => {
    const e = k.env(t, [[0, 0], [0.06, 1], [dur, 0.95], [dur + 0.3, 0]]);
    e.connect(k.out);
    k.osc(e, { type: [1, 0.5, 0.2, 0.16, 0.05], f, t, end: t + dur + 0.3 });
  } },
  synthB: { bass: true, tail: 0.06, play: (k, f, t, dur) => {
    const e = k.env(t, [[0, 0], [0.008, 1], [Math.max(0.02, dur - 0.03), 0.8], [dur + 0.05, 0]]);
    const l = k.filter('lowpass', 420, 3);
    l.frequency.setValueAtTime(900, t);
    l.frequency.exponentialRampToValueAtTime(260, t + 0.22);
    l.connect(e).connect(k.out);
    k.osc(l, { type: SAW, f, t, end: t + dur + 0.06 });
    const s = k.gain(0.8);
    s.connect(e);
    k.osc(s, { f, t, end: t + dur + 0.06 });
  } },
  sub: { bass: true, tail: 0.08, play: (k, f, t, dur) => {
    const e = k.env(t, [[0, 0], [0.015, 1], [Math.max(0.03, dur - 0.03), 0.9], [dur + 0.07, 0]]);
    e.connect(k.out);
    k.osc(e, { type: [1, 0.22, 0.1, 0.03], f, t, end: t + dur + 0.08 });
  } }
};

/** その音の長さ（秒）：書き出すときに用意する長さ */
export function soundSec(inst, dur) {
  const I = INST[inst];
  if (I.ring) return I.ring + 0.05;
  if (inst === 'round') return dur + 0.65;
  return dur + (I.tail ?? 0.2) + 0.03;
}
export { TAU };
