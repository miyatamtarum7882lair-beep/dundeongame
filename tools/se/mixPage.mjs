// File: tools/se/mixPage.mjs
// 効果音の場面を、1 本に混ぜて書き出し、「どの音が、どれに埋もれているか」を測る（2026-12-31。tools/se-scene.mjs が、ページの中で走らせる）
//   ゲームと同じ core/audio.js（定位・譲り合い・仕上げのコンプまで）を、書き出し用の音の台（OfflineAudioContext）の上で動かす。
//   1 つ 1 つの音を別の線にも取り出し（仕上げの前）、帯ごと・0.02 秒ごとの強さを比べる：
//     埋もれている … その音の、いま鳴っている強さの半分以上が、ほかの音ぜんぶを足したものより 6 dB 以上 弱い帯にある
export const BAND_EDGES = [40, 80, 125, 200, 315, 500, 800, 1250, 2000, 3150, 5000, 8000, 15000];

/** ページの中で走る（文字にして渡すので、外の物を使わない） */
export async function mixInPage({ events, sec, seed, edges, pngOf, bake = false }) {
  const sr = 44100, STEP = 512, TAPS = 30;
  const [{ AudioEngine }, { B }, { buildGrainBank }] = await Promise.all([import('/src/core/audio.js'), import('/src/data/balance.js'), import('/src/core/grainBank.js')]);
  const thaw = (v) => (Array.isArray(v) ? v.map(thaw) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, thaw(x)])) : v);
  const BX = { audio: thaw(B.audio), spatial: thaw(B.spatial) };
  BX.audio.bake.enabled = bake;   // 作り置きを待たずに、その場で合成する（中身は同じ）
  if (!window.__bufs) {   // 録音は 1 回だけ読む
    // 何も無いページは /src/core/ の下で開くので、そのままでは assets/se/ の録音が 1 つも読めない（気づかずに、代わりの合成音で測ってしまう）
    if (!document.querySelector('base')) { const root = document.createElement('base'); root.href = '/'; document.head.append(root); }
    const probe = new AudioEngine(B);
    probe.ctx = new OfflineAudioContext(2, sr, sr);
    await probe.preload();
    if (probe.buffers.size < 20) throw new Error(`録音が読めていない（${probe.buffers.size} 本）`);
    window.__bufs = probe.buffers;
  }
  const real = { now: performance.now.bind(performance), st: window.setTimeout.bind(window), ct: window.clearTimeout.bind(window), rnd: Math.random, AC: window.AudioContext };
  const pass = async (from) => {
    let s = seed >>> 0 || 1, vt = 0, tid = 1;
    const timers = new Map();
    Math.random = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
    performance.now = () => vt * 1000;
    window.setTimeout = (fn, ms = 0) => { const id = tid++; timers.set(id, { at: vt + ms / 1000, fn }); return id; };
    window.clearTimeout = (id) => timers.delete(id);
    const off = new OfflineAudioContext(2 + TAPS, Math.ceil(sr * (sec + 0.05)), sr);
    Object.defineProperty(off, 'state', { get: () => 'running' });
    window.AudioContext = function () { return off; };
    const played = [];
    try {
      const eng = new AudioEngine(BX);
      eng.preload = () => {};
      eng.unlock();
      for (const [k, v] of window.__bufs) eng.buffers.set(k, v);
      eng.grainBank = buildGrainBank(eng.buffers);
      const merger = off.createChannelMerger(2 + TAPS), split = off.createChannelSplitter(2);
      eng.master.disconnect(); eng.master.connect(split); split.connect(merger, 0, 0); split.connect(merger, 1, 1);
      merger.connect(off.destination); off.destination.channelInterpretation = 'discrete';
      const buses = [eng.seBus, eng.clearBus];
      const q = [...events].sort((a, b) => a[0] - b[0]);
      const tick = () => {
        for (const [id, t] of [...timers]) if (t.at <= vt) { timers.delete(id); t.fn(); }
        while (q.length && q[0][0] <= vt + 1e-6) {
          const [t, id, o] = q.shift();
          const mono = off.createGain();
          mono.channelCount = 1; mono.channelCountMode = 'explicit';
          const tap = buses.map((b) => { const n = off.createGain(); n.connect(b); n.connect(mono); return n; });
          [eng.seBus, eng.clearBus] = tap;
          const n0 = eng.voices.length, last0 = eng.voices.at(-1);
          const ok = eng.playSE(id, o ?? {});
          [eng.seBus, eng.clearBus] = buses;
          const v = eng.voices.at(-1);
          const did = Boolean(ok) && Boolean(v) && (v !== last0 || eng.voices.length > n0) && v.id === id;
          if (did) { const k = played.length; if (k >= from && k < from + TAPS) mono.connect(merger, 0, 2 + k - from); }
          played.push({ t: +t.toFixed(3), id, did, gain: o?.gain ?? 1, params: o?.params ?? null, n: eng.voices.length, src: did ? v.sources.length : 0 });
        }
      };
      const N = Math.floor((sec * sr) / STEP);
      const go = OfflineAudioContext.prototype.resume.bind(off);
      for (let k = 1; k < N; k++) off.suspend((k * STEP) / sr).then(() => { vt = (k * STEP) / sr; try { tick(); } finally { void go(); } });
      const buf = await off.startRendering();
      return { buf, played };
    } finally {
      performance.now = real.now; window.setTimeout = real.st; window.clearTimeout = real.ct; Math.random = real.rnd; window.AudioContext = real.AC;
    }
  };

  // ---- 書き出す（音が 30 より多ければ、同じ乱数で、つぎの 30 を取り出しに回る） ----
  const first = await pass(0);
  const played = first.played, stems = [];
  const take = (r, from) => { for (let i = 0; i < TAPS && from + i < played.length; i++) stems[from + i] = r.buf.getChannelData(2 + i); };
  take(first, 0);
  for (let from = TAPS; from < played.length; from += TAPS) take(await pass(from), from);
  const L = first.buf.getChannelData(0), R = first.buf.getChannelData(1);

  // ---- 帯ごとの強さ（耳の感じ方に合わせた重み：低い所を下げ、1.5 kHz から上を少し上げる） ----
  const FN = 2048, HOP = 1024, NB = edges.length - 1, frames = Math.floor((L.length - FN) / HOP);
  const win = Float64Array.from({ length: FN }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / FN));
  const bandOf = new Int8Array(FN / 2).fill(-1), wt = new Float64Array(FN / 2);
  for (let i = 1; i < FN / 2; i++) {
    const f = (i * sr) / FN;
    for (let b = 0; b < NB; b++) if (f >= edges[b] && f < edges[b + 1]) bandOf[i] = b;
    wt[i] = ((f * f) / (f * f + 60 * 60)) * (1 + 1.5 * (f * f) / (f * f + 1500 * 1500));   // およそ K 特性
  }
  const fft = (re, im) => {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
    for (let l = 2; l <= n; l <<= 1) { const a = (-2 * Math.PI) / l; for (let q = 0; q < l / 2; q++) { const c = Math.cos(a * q), d = Math.sin(a * q); for (let i = q; i < n; i += l) { const v = i + l / 2, x = re[v] * c - im[v] * d, y = re[v] * d + im[v] * c; re[v] = re[i] - x; im[v] = im[i] - y; re[i] += x; im[i] += y; } } }
  };
  /** rough（あれば）：ざらつきも測る。hi … 4 kHz より上の割合／flat … 150 Hz〜10 kHz の平たさ（1 に近いほど、ホワイトノイズ） */
  const bands = (x, rough = null) => {
    const out = new Float64Array(frames * NB);
    let all = 0, hi = 0, flat = 0;
    for (let f = 0; f < frames; f++) {
      let any = 0;
      const re = new Float64Array(FN), im = new Float64Array(FN);
      for (let i = 0; i < FN; i++) { const v = x[f * HOP + i]; re[i] = v * win[i]; if (v > 1e-5 || v < -1e-5) any = 1; }
      if (!any) continue;
      fft(re, im);
      let e = 0, up = 0, lg = 0, mid = 0, n = 0;
      for (let i = 1; i < FN / 2; i++) {
        const v = re[i] * re[i] + im[i] * im[i], hz = (i * sr) / FN;
        if (bandOf[i] >= 0) out[f * NB + bandOf[i]] += v * wt[i];
        if (!rough) continue;
        e += v; if (hz > 4000) up += v;
        if (hz > 150 && hz < 10000) { mid += v; lg += Math.log(v + 1e-12); n += 1; }
      }
      if (rough && e > 0) { all += e; hi += up; flat += e * (Math.exp(lg / n) / (mid / n + 1e-12)); }
    }
    if (rough) { rough.hi = +(100 * hi / (all || 1)).toFixed(1); rough.flat = +(flat / (all || 1)).toFixed(3); }
    return out;
  };
  const SC = 4 / (FN * FN) * 1.5;   // 正弦の波が、そのままの強さになるように
  const E = stems.map((x, i) => (played[i].did ? bands(x, played[i]) : null));
  const sum = new Float64Array(frames * NB);
  for (const e of E) if (e) for (let i = 0; i < sum.length; i++) sum[i] += e[i];
  const dB = (e) => 10 * Math.log10(e * SC + 1e-12);
  const DT = HOP / sr;
  const rows = [];
  for (const [i, e] of E.entries()) {
    const p = played[i];
    if (!e) { rows.push({ ...p }); continue; }
    const fr = new Float64Array(frames), tot = new Float64Array(NB);
    let peak = 0, at = 0;
    for (let f = 0; f < frames; f++) { let s = 0; for (let b = 0; b < NB; b++) { s += e[f * NB + b]; tot[b] += e[f * NB + b]; } fr[f] = s; if (s > peak) { peak = s; at = f; } }
    const th = peak * 0.02;   // 山から 17 dB 下までを「鳴っている」とみる
    let on = 0, hid = 0, a = -1, z = 0;
    const by = {};
    for (let f = 0; f < frames; f++) {
      if (fr[f] < th || !(peak > 0)) continue;
      on++; if (a < 0) a = f; z = f;
      let h = 0;
      for (let b = 0; b < NB; b++) { const v = e[f * NB + b], o = sum[f * NB + b] - v; if (o > 4 * v) h += v; }
      if (h > 0.5 * fr[f]) {
        hid++;
        let best = -1, bi = -1;
        for (const [j, e2] of E.entries()) { if (!e2 || j === i) continue; let v = 0; for (let b = 0; b < NB; b++) v += Math.min(e2[f * NB + b], e[f * NB + b] * 1000) * (e[f * NB + b] / fr[f]); if (v > best) { best = v; bi = j; } }
        if (bi >= 0) by[played[bi].id] = (by[played[bi].id] ?? 0) + 1;
      }
    }
    const all = tot.reduce((x, y) => x + y, 0) || 1;
    const top = [...tot].map((v, b) => [b, v / all]).sort((x, y) => y[1] - x[1]).filter((x) => x[1] > 0.12).slice(0, 3).map((x) => x[0]).sort((x, y) => x - y);
    rows.push({ ...p, db: +dB(peak).toFixed(1), peakAt: +(at * DT).toFixed(2), from: +(a * DT).toFixed(2), to: +((z + 1) * DT).toFixed(2), on: +(on * DT).toFixed(2), hid: +(hid * DT).toFixed(2), bands: top, by: Object.entries(by).sort((x, y) => y[1] - x[1]).slice(0, 2).map((x) => x[0]) });
  }
  // 重なっている数（0.02 秒ごと。山から 17 dB 下までの音を数える）
  const live = [];
  for (let f = 0; f < frames; f++) live.push(rows.reduce((n, r) => n + (r.from != null && r.from <= f * DT && r.to > f * DT ? 1 : 0), 0));
  const mix = bands(L), mixR = bands(R), curve = [];
  for (let f = 0; f < frames; f++) { let s = 0; for (let b = 0; b < NB; b++) s += (mix[f * NB + b] + mixR[f * NB + b]) / 2; curve.push(+dB(s).toFixed(1)); }
  let peak = 0;
  for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));

  // ---- 絵：上に音の絵（横：時間・縦：高さ）、下に 1 音ずつの帯（鳴っている所。暗い所は、埋もれている） ----
  let png = null;
  if (pngOf) {
    const vis = rows.map((r, i) => [r, i]).filter(([r]) => r.from != null);
    const W = 1000, H1 = 220, RH = 13, H = H1 + 20 + vis.length * RH;
    const cv = new OffscreenCanvas(W, H), cx = cv.getContext('2d');
    cx.fillStyle = '#101014'; cx.fillRect(0, 0, W, H);
    const X = (t) => (t / sec) * W;
    for (let x = 0; x < W; x += 2) {
      const at = Math.floor((x / W) * sec * sr), re = new Float64Array(FN), im = new Float64Array(FN);
      for (let i = 0; i < FN; i++) re[i] = ((L[at + i - FN / 2] ?? 0) + (R[at + i - FN / 2] ?? 0)) * 0.5 * win[i];
      fft(re, im);
      for (let y = 0; y < H1; y += 2) { const f = 50 * Math.pow(280, 1 - y / H1), k = Math.min(FN / 2 - 2, Math.round((f * FN) / sr)), v = Math.max(0, Math.min(1, (20 * Math.log10(Math.hypot(re[k], im[k]) + 1e-6) + 25) / 65)); cx.fillStyle = `rgb(${255 * Math.min(1, v * 1.6)},${255 * Math.max(0, v * 1.7 - 0.6)},${40 + 160 * v})`; cx.fillRect(x, y, 2, 2); }
    }
    cx.font = '10px sans-serif';
    for (let t = 0; t <= sec; t += 0.5) { cx.fillStyle = '#ffffff30'; cx.fillRect(X(t), 0, 1, H); cx.fillStyle = '#fff'; cx.fillText(t.toFixed(1), X(t) + 2, H1 + 12); }
    vis.forEach(([r, i], k) => {
      const y = H1 + 18 + k * RH, e = E[i], hue = pngOf[r.id] ?? 220;
      let top = 0;
      for (let f = 0; f < frames; f++) { let s = 0; for (let b = 0; b < NB; b++) s += e[f * NB + b]; top = Math.max(top, s); }
      for (let f = 0; f < frames; f++) {
        let s = 0, h = 0;
        for (let b = 0; b < NB; b++) { const v = e[f * NB + b]; s += v; if (sum[f * NB + b] - v > 4 * v) h += v; }
        if (s < top * 0.02) continue;
        cx.fillStyle = h > 0.5 * s ? `hsl(${hue} 25% 28%)` : `hsl(${hue} 85% ${35 + 30 * Math.min(1, Math.sqrt(s / top))}%)`;
        cx.fillRect(X(f * DT), y, Math.max(1, X(DT)), RH - 2);
      }
      cx.fillStyle = '#fff'; cx.fillText(`${r.id} ${r.db}`, Math.min(W - 130, X(r.from) + 3), y + 9);
    });
    const u = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer());
    let t = ''; for (let i = 0; i < u.length; i += 0x8000) t += String.fromCharCode(...u.subarray(i, i + 0x8000));
    png = btoa(t);
  }
  const n = Math.min(L.length, Math.round(sec * sr)), pcm = new Int16Array(n * 2);
  for (let i = 0; i < n; i++) { const g = i > n - 2205 ? (n - i) / 2205 : 1; pcm[i * 2] = Math.max(-1, Math.min(1, L[i] * g)) * 32767; pcm[i * 2 + 1] = Math.max(-1, Math.min(1, R[i] * g)) * 32767; }
  const u8 = new Uint8Array(pcm.buffer);
  let txt = ''; for (let i = 0; i < u8.length; i += 0x8000) txt += String.fromCharCode(...u8.subarray(i, i + 0x8000));
  return { rows, live, curve, peak: +peak.toFixed(3), pcm: btoa(txt), png };
}

/** 16 bit・左右の wav */
export function wavOf(b64, sr = 44100) {
  const d = Buffer.from(b64, 'base64'), h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
  h.writeUInt32LE(sr, 24); h.writeUInt32LE(sr * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40);
  return Buffer.concat([h, d]);
}
