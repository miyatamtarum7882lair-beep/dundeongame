// File: tools/se-render.mjs
// 効果音を、ゲームと同じ合成で書き出して、大きさ・長さ・明るさを測る（2026-12-28。重ねる音 core/synth/charm.js を作るときに）
//   node tools/se-render.mjs 音ID[:params の JSON] …       … 1 つずつ測る（例：'skillAura:{"m":"drain","v":"bell","k":0.8}'）
//   node tools/se-render.mjs --voices                       … 技の音色（22）の大きさをそろえる倍率を出す（charm.js の LEVEL に写す）
//   node tools/se-render.mjs --moods                        … 気分 8 × 音色いくつかと、予告・我慢・吸われた音を、まとめて測る
//   --wav 出す先（WAV も保存）　--png 出す先.png（音の絵。横：時間、縦：高さ、明るさ：強さ）
//   loud：0.2 秒ごとのいちばん大きい所（耳の感じ方に合わせた大きさ。tools/se-level.mjs と同じ測り方）。peak が 1 をこえると割れる
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './proof/harness.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const has = (n) => args.includes(`--${n}`);
const VALS = new Set(['wav', 'png']);
const jobs = [];
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) { if (VALS.has(args[i].slice(2))) i += 1; continue; }
  const m = /^([A-Za-z_0-9]+)(?::(.*))?$/.exec(args[i]);
  if (m) jobs.push({ id: m[1], params: m[2] ? JSON.parse(m[2]) : {} });
}
const { VOICE_IDS } = await import('../src/data/skillSounds.js');
if (has('voices')) for (const v of VOICE_IDS) jobs.push({ voice: v });
if (has('moods')) {
  const pick = ['heart', 'bell', 'breath', 'water', 'fox', 'crown', 'night', 'whisper'];
  ['charm', 'drain', 'hold', 'omen', 'trick', 'spell', 'hit', 'ult'].forEach((m, i) => {
    for (const k of [0.3, 1]) jobs.push({ id: 'skillAura', params: { m, v: pick[i], k, f: i, r: 0, p: 1 } });
    jobs.push({ id: 'skillTell', params: { m, v: pick[i], f: i, r: 0, p: 1 } });
  });
  for (const id of ['charmSink', 'drainFill', 'heroSweet']) for (const k of [0, 0.5, 1]) jobs.push({ id, params: { k } });
}
if (!jobs.length) { console.log('測る音がない（--voices・--moods か、音の ID）'); process.exit(0); }

/** ページの中で：1 つ書き出して測る */
const inPage = async ({ list, files, wav, png }) => {
  const [{ SYNTH }, { SE_TABLE }, { buildGrainBank }, C] = await Promise.all([import('/src/core/audio.js'), import('/src/data/seTable.js'), import('/src/core/grainBank.js'), import('/src/core/synth/charm.js')]);
  const sr = 44100;
  const dc = new OfflineAudioContext(2, sr, sr);
  const bufs = new Map();
  for (const f of files) { const r = await fetch(`/assets/se/${f}`); bufs.set(f.replace(/\.\w+$/, ''), await dc.decodeAudioData(await r.arrayBuffer())); }
  let bank = null;
  try { bank = buildGrainBank(bufs); } catch { /* 録音の粒なし */ }
  const nb = new AudioBuffer({ length: sr * 3, numberOfChannels: 2, sampleRate: sr });
  for (let c = 0; c < 2; c++) { const d = nb.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const out = [];
  // 音の絵：横 = 時間（2.4 秒まで）、縦 = 高さ（60〜12000 Hz、対数）。下に波の形
  const W = 300, HH = 150;
  const cv = new OffscreenCanvas(W * 4, HH * Math.ceil(list.length / 4)), cx = cv.getContext('2d');
  cx.fillStyle = '#111'; cx.fillRect(0, 0, cv.width, cv.height);
  let at = 0;
  const fft = (re, im) => {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; } }
    for (let l = 2; l <= n; l <<= 1) { const a = -2 * Math.PI / l; for (let i = 0; i < n; i += l) for (let q = 0; q < l / 2; q++) { const c = Math.cos(a * q), s = Math.sin(a * q), u = i + q, v = u + l / 2, x = re[v] * c - im[v] * s, y = re[v] * s + im[v] * c; re[v] = re[u] - x; im[v] = im[u] - y; re[u] += x; im[u] += y; } }
  };
  const sheet = (L, last, name) => {
    const x0 = (at % 4) * W, y0 = Math.floor(at / 4) * HH, N = 2048, hop = Math.round(sr * 2.4 / (W - 6)), H2 = 108;
    at += 1;
    const im = cx.createImageData(W - 6, H2);
    for (let x = 0; x < W - 6; x++) {
      const re = new Float64Array(N), ii = new Float64Array(N);
      for (let i = 0; i < N; i++) re[i] = (L[x * hop + i - N / 2] ?? 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
      fft(re, ii);
      for (let y = 0; y < H2; y++) {
        const f = 60 * Math.pow(200, 1 - y / H2), b = f * N / sr, i = Math.floor(b), m = Math.hypot(re[i], ii[i]) * (1 - (b - i)) + Math.hypot(re[i + 1], ii[i + 1]) * (b - i);
        const v = Math.max(0, Math.min(1, (20 * Math.log10(m + 1e-6) + 22) / 60)), o = (y * (W - 6) + x) * 4;
        im.data[o] = 255 * Math.min(1, v * 1.6); im.data[o + 1] = 255 * Math.max(0, v * 1.7 - 0.6); im.data[o + 2] = 90 + 165 * v; im.data[o + 3] = 255;
      }
    }
    cx.putImageData(im, x0 + 3, y0 + 16);
    cx.fillStyle = '#8cf';
    for (let x = 0; x < W - 6; x++) { let m = 0; for (let i = 0; i < hop; i += 3) m = Math.max(m, Math.abs(L[x * hop + i] ?? 0)); cx.fillRect(x0 + 3 + x, y0 + HH - 2 - m * 26, 1, m * 26 + 0.5); }
    cx.fillStyle = '#fff'; cx.font = '11px sans-serif'; cx.fillText(name.replace(/"/g, '').slice(0, 52), x0 + 4, y0 + 12);
    return true;
  };
  for (const j of list) {
    const off = new OfflineAudioContext(2, sr * 5, sr);
    const g = off.createGain();
    const def = j.voice ? null : SE_TABLE[j.id];
    if (!j.voice && !def) { out.push({ name: j.id, err: '表に無い' }); continue; }
    g.gain.value = def?.gain ?? 1;
    g.connect(off.destination);
    const rig = { ctx: off, out: g, t0: 0.01, rate: 1, noiseBuffer: nb, sources: [], end: 0, params: j.params ?? {}, grains: bank };
    if (j.voice) C.playVoices(rig, j.voice, [262, 330, 392, 440, 523].flatMap((f) => [f, f * 1.189]), 0.26, 0.12);
    else SYNTH[def.synth](rig);
    const buf = await off.startRendering();
    const k = new OfflineAudioContext(2, buf.length, sr);
    const s = k.createBufferSource(); s.buffer = buf;
    const hp = k.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 38; hp.Q.value = 0.5;
    const sh = k.createBiquadFilter(); sh.type = 'highshelf'; sh.frequency.value = 1500; sh.gain.value = 4;
    s.connect(hp).connect(sh).connect(k.destination); s.start();
    const kb = await k.startRendering();
    const L = buf.getChannelData(0), KL = kb.getChannelData(0), KR = kb.getChannelData(1);
    let peak = 0, last = 0, nan = 0;
    for (let i = 0; i < L.length; i++) { const a = Math.abs(L[i]); if (Number.isNaN(a)) nan++; if (a > peak) peak = a; }
    for (let i = 0; i < L.length; i++) if (Math.abs(L[i]) > Math.max(0.0015, peak * 0.02)) last = i;
    const win = Math.round(sr * 0.2), hop = Math.round(sr * 0.05);
    let mx = 0, sum = 0, n = 0;
    for (let a = 0; a + win < L.length; a += hop) { let e = 0; for (let i = a; i < a + win; i++) e += KL[i] * KL[i] + KR[i] * KR[i]; if (e > mx) mx = e; if (a < last) { sum += e; n++; } }
    const db = (e) => +(-0.691 + 10 * Math.log10(e / win || 1e-12)).toFixed(1);
    const r = { name: j.voice ?? `${j.id} ${JSON.stringify(j.params)}`, peak: +peak.toFixed(3), loud: db(mx), mean: db(sum / Math.max(1, n)), len: +(last / sr).toFixed(2), src: rig.sources.length, nan };
    if (png) r.png = sheet(L, last, r.name);
    if (wav) { const m = Math.min(L.length, last + 4000); const d = new Int16Array(m); for (let i = 0; i < m; i++) d[i] = Math.max(-1, Math.min(1, L[i])) * 32767; const u = new Uint8Array(d.buffer); let t = ''; for (let i = 0; i < u.length; i += 0x8000) t += String.fromCharCode(...u.subarray(i, i + 0x8000)); r.pcm = btoa(t); }
    out.push(r);
  }
  let img = null;
  if (png) { const u = new Uint8Array(await (await cv.convertToBlob({ type: 'image/png' })).arrayBuffer()); let t = ''; for (let i = 0; i < u.length; i += 0x8000) t += String.fromCharCode(...u.subarray(i, i + 0x8000)); img = btoa(t); }
  return { out, img };
};

const H = await launch({ width: 800, height: 600 });
try {
  const page = await H.blank();
  const files = fs.readdirSync('public/assets/se');
  const rows = [];
  const per = 40;
  for (let i = 0; i < jobs.length; i += per) {
    const arg = { list: jobs.slice(i, i + per), files, wav: Boolean(opt('wav', '')), png: Boolean(opt('png', '')) };
    const res = await page.run(`return await (${inPage.toString()})(${JSON.stringify(arg)});`);
    rows.push(...res.out);
    if (res.img) fs.writeFileSync(i ? opt('png', '').replace(/(\.png)?$/, `-${i / per + 1}.png`) : opt('png', ''), Buffer.from(res.img, 'base64'));
  }
  for (const r of rows) console.log(`${r.err ? '✗ ' + r.err : ''}${String(r.loud).padStart(6)} dB  平均 ${String(r.mean).padStart(6)}  山 ${String(r.peak).padStart(5)}  ${String(r.len).padStart(4)} 秒  部品 ${String(r.src).padStart(3)}${r.nan ? ' NaN!' : ''}  ${r.name}`);
  if (has('voices')) {
    const mid = [...rows].sort((a, b) => a.loud - b.loud)[Math.floor(rows.length / 2)].loud;
    console.log('\nconst LEVEL = { ' + rows.map((r) => `${r.name}: ${(10 ** ((mid - r.loud) / 20)).toFixed(2)}`).join(', ') + ' };');
  }
  if (opt('wav', '')) {
    fs.mkdirSync(opt('wav', ''), { recursive: true });
    rows.forEach((r, i) => {
      const d = Buffer.from(r.pcm, 'base64'); const h = Buffer.alloc(44);
      h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(44100, 24); h.writeUInt32LE(88200, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40);
      fs.writeFileSync(path.join(opt('wav', ''), `${String(i).padStart(2, '0')}-${r.name.replace(/[^\w.]+/g, '_').slice(0, 60)}.wav`), Buffer.concat([h, d]));
    });
  }
} finally { await H.close(); }
process.exit(0);
