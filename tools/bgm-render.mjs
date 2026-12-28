// File: tools/bgm-render.mjs
// 曲を、本物の楽器と響きで書き出して、大きさ・明るさ・役ごとのつり合いを測る（2026-12-28）
//   node tools/bgm-render.mjs [--songs dungeon:stone,meadow:boss:bound]（ステージ:マップ[:場面]。ステージの名前だけなら、そのステージ全部。無ければ全部）
//     [--modes explore,bound,limit]（場面。ふつうは explore） [--sec 60]（長さ。ふつうは曲ひと回り）
//     [--wav 出す先]（WAV も保存） [--roles]（役ごとの大きさも書く。旋律との差） [--part 1/3]（分けて、同時に走らせるとき） [--json 出す先]
//   大きさをそろえる：--json に書いた結果を、--fix a.json b.json で src/data/bgm/trim.js へ書く（そのあと、もう一度測って確かめる）
//   見るところ：rms（聞こえる大きさ。響きと音量の設定をかける前）・peak（山。1 をこえると割れる）・低音／中音／高音の割合・LR（左右の似かた。1 はモノラル）
import fs from 'node:fs';
import path from 'node:path';
import { launch } from './proof/harness.mjs';
import { BGM_SONGS } from '../src/data/bgmSongs.js';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const has = (n) => args.includes(`--${n}`);

const TRIM_FILE = 'src/data/bgm/trim.js';
const all = [];
for (const [stage, S] of Object.entries(BGM_SONGS)) for (const map of [...Object.keys(S.maps), ...(S.boss ? ['boss'] : [])]) all.push([stage, map]);
const modes = String(opt('modes', 'explore')).split(',');
const want = opt('songs', '') ? String(opt('songs', '')).split(',').flatMap((w) => {
  const [stage, map, mode] = w.split(':');
  return all.filter((a) => a[0] === stage && (!map || a[1] === map)).flatMap((a) => (mode ? [mode] : modes).map((m) => [...a, m]));
}) : all.flatMap((a) => modes.map((m) => [...a, m]));
const [part, parts] = String(opt('part', '1/1')).split('/').map(Number);
const list = want.filter((_, i) => i % parts === part - 1);
const wavDir = opt('wav', '');
if (wavDir) fs.mkdirSync(wavDir, { recursive: true });

/** 役ごとの、旋律に対する大きさの目安（耳の感じ方に合わせた大きさ。LUFS の差）。曲の mix の分を、これに足したものへそろえる */
const WANT = { lead: 0, double: -10, counter: -7, pad: -11, arp: -9, comp: -9, bass: -6, drums: -7, sigh: -13 };
const ALL = -28;   // 曲全体の大きさ（LUFS。設定の音量をかける前）。曲の loud で足し引きする
const ROLES = Object.keys(WANT);

/** ページの中で：1 曲を書き出して測る。1 回の書き出しで、混ぜた音（2 チャンネル）と、役ごとの音（1 つずつ）をいっしょに取る */
const inPage = async ({ stage, map, mode, sec, wav, ROLES, flat }) => {
  const [{ BgmPlayer }, { B }, { BGM_TRIM }] = await Promise.all([import('/src/core/bgm.js'), import('/src/data/balance.js'), import('/src/data/bgm/trim.js')]);
  if (flat) for (const k of Object.keys(BGM_TRIM)) delete BGM_TRIM[k];   // 直しをかけずに測る
  const sr = 44100, nb = new AudioBuffer({ length: sr * 2, numberOfChannels: 1, sampleRate: sr }), d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const p = new BgmPlayer({ audio: { ctx: { sampleRate: sr }, noiseBuffer: nb }, B: { ...B, bgm: { ...B.bgm, keepSec: 1e9 } } });
  p.sync = () => {};
  p.setStage(stage === 'base' || stage === 'title' ? null : stage);
  if (stage === 'title') p.title = true;
  p.setFloor({ map, boss: map === 'boss' });
  p.want = mode === 'bound' ? 'bound' : 'explore';
  p.limit = mode === 'limit';
  const song = p.songNow(), sps = 60 / song.bpm / 4;
  const len = Math.min(sec || 1e9, song.plan.loopSteps * sps) + 0.1;
  const off = new OfflineAudioContext(2 + ROLES.length, Math.ceil((len + 1) * sr), sr);
  off.destination.channelInterpretation = 'discrete';
  const merge = off.createChannelMerger(2 + ROLES.length), bus = off.createGain(), split = off.createChannelSplitter(2);
  bus.channelCount = 2; bus.channelCountMode = 'explicit';
  bus.connect(split); split.connect(merge, 0, 0); split.connect(merge, 1, 1); merge.connect(off.destination);
  p.audio = { ctx: off, bgmBus: bus, noiseBuffer: nb };
  p.bank.audio = p.audio;
  p.ensureTimer = () => {};
  p.load = async () => {};
  p.buffers.set(p.trackId(), null);
  // 役ごとに、音量のあと・響きの前から、耳の感じ方のフィルター（K 特性）を通して取り出す
  const kWeight = (from, i) => {
    const mono = off.createGain(), sh = off.createBiquadFilter(), hp = off.createBiquadFilter();
    mono.channelCount = 1; mono.channelCountMode = 'explicit';
    sh.type = 'highshelf'; sh.frequency.value = 1500; sh.gain.value = 4; hp.type = 'highpass'; hp.frequency.value = 38; hp.Q.value = -6;
    from.forEach((g) => g.connect(mono)); mono.connect(sh).connect(hp).connect(merge, 0, 2 + i);
  };
  BgmPlayer.prototype.sync.call(p);
  while (p.bank.busy || p.bank.queue.length) await new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => r(); c.port2.postMessage(0); });
  const e = p.current, s = e.synth;
  for (const g of [e.gain, e.verb]) { g.gain.cancelScheduledValues(0); g.gain.setValueAtTime(e.level, 0); }   // 書き出しでは、だんだん大きくする所を省く
  for (const st of s.ev.steps) for (const n of st) if (n.perc) e.ch.lane((window.__perc ??= (await import('/src/core/bgm/percussion.js')).PERC)[n.inst]?.pan);
  ROLES.forEach((r, i) => kWeight(r === 'arp' ? [e.ch.arp, e.ch.arp2] : r === 'drums' ? Object.keys(e.ch).filter((k) => k === 'drums' || /^d-?[\d.]+$/.test(k)).map((k) => e.ch[k]) : [e.ch[r]], i));
  const count = {};
  for (const st of s.ev.steps) for (const n of st) if (n.deep <= p.mood) count[n.role === 'arp2' ? 'arp' : n.role] = (count[n.role === 'arp2' ? 'arp' : n.role] ?? 0) + 1;
  // 音は、2 秒先の分までを、書き出しを止めながら予約する（全部をはじめに置くと、待っている音の分だけ、書き出しが遅くなる。10 倍ほど違う）
  let i = 0, t = 0.05;
  const upTo = (end) => { for (; i < s.plan.loopSteps && t < len && t < end; i++, t += s.sps) p.playStep(e, i, t, s.sps); };
  upTo(2.5);
  for (let c = 2; c < len; c += 2) void off.suspend(c).then(() => { upTo(c + 2.5); return off.resume(); });
  const buf = await off.startRendering();
  const silent = s.ev.jobs.filter((j) => !p.bank.get(j.key)?.k).map((j) => j.key);
  // 鳴っている所だけの大きさ：0.4 秒ずつ。いちばん大きい所より 25 デシベル以上小さい所は、数えない
  const loud = (chs) => {
    const w = Math.floor(sr * 0.4), v = [];
    for (let a = 0; a + w <= chs[0].length; a += w) { let q = 0; for (const c of chs) for (let j = a; j < a + w; j += 2) q += c[j] * c[j]; v.push(q / (w / 2)); }
    const top = Math.max(...v), on = v.filter((x) => x > top * 0.00316);
    return top > 1e-12 ? 10 * Math.log10(on.reduce((x, y) => x + y, 0) / on.length) - 0.69 : null;
  };
  const L = buf.getChannelData(0), R = buf.getChannelData(1), n0 = L.length;
  let peak = 0, ll = 0, rr = 0, lr = 0, nan = 0;
  for (let i = 0; i < n0; i++) { const a = L[i], b = R[i]; if (!(a === a)) nan++; peak = Math.max(peak, Math.abs(a), Math.abs(b)); ll += a * a; rr += b * b; lr += a * b; }
  // 混ぜた音：全体の大きさ（K 特性）と、1 オクターブずつの帯の大きさ
  const bands = [63, 125, 250, 500, 1000, 2000, 4000, 8000], out = [];
  let lufs;
  {
    const o2 = new OfflineAudioContext(bands.length + 2, n0, sr), src = o2.createBufferSource(), mg = o2.createChannelMerger(bands.length + 2), two = new AudioBuffer({ length: n0, numberOfChannels: 2, sampleRate: sr });
    two.copyToChannel(L, 0); two.copyToChannel(R, 1);
    o2.destination.channelInterpretation = 'discrete';
    src.buffer = two; mg.connect(o2.destination);
    const mono = o2.createGain(); mono.channelCount = 1; mono.channelCountMode = 'explicit'; src.connect(mono);
    bands.forEach((f, i) => { const h = o2.createBiquadFilter(), l = o2.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = f / Math.SQRT2; l.type = 'lowpass'; l.frequency.value = f * Math.SQRT2; h.Q.value = l.Q.value = -3; mono.connect(h).connect(l).connect(mg, 0, i); });
    const sh = o2.createBiquadFilter(), hp = o2.createBiquadFilter(), sp = o2.createChannelSplitter(2);
    sh.type = 'highshelf'; sh.frequency.value = 1500; sh.gain.value = 4; hp.type = 'highpass'; hp.frequency.value = 38; hp.Q.value = -6;
    src.connect(sh).connect(hp).connect(sp); sp.connect(mg, 0, bands.length); sp.connect(mg, 1, bands.length + 1);
    src.start();
    const b = await o2.startRendering();
    for (let i = 0; i < bands.length; i++) { const c = b.getChannelData(i); let a = 0; for (let j = 0; j < c.length; j += 2) a += c[j] * c[j]; out.push(Math.sqrt(a / (c.length / 2))); }
    lufs = loud([b.getChannelData(bands.length), b.getChannelData(bands.length + 1)]);
  }
  // 4 秒ごとの大きさ（曲の中の山と谷。おわりの響きは入れない）
  const w = sr * 4, curve = [];
  for (let i = 0; i + w <= n0 - sr; i += w) { let a = 0; for (let j = i; j < i + w; j += 2) { const v = (L[j] + R[j]) / 2; a += v * v; } curve.push(Math.sqrt(a / (w / 2))); }
  const roles = Object.fromEntries(ROLES.map((r, i) => [r, count[r] ? loud([buf.getChannelData(2 + i)]) : null]));
  const res = { id: `${stage}:${map}:${mode}`, key: song.key, bpm: song.bpm, sec: +(len).toFixed(1), rms: Math.sqrt((ll + rr) / 2 / n0), lufs, peak, lr: lr / Math.sqrt(ll * rr), nan, silent, bands: out, curve, count, roles, mix: song.mix ?? {}, loud: song.loud ?? 0, trim: e.trim, jobs: s.ev.jobs.length, bankSec: Math.round(p.bank.total) };
  if (wav) {
    const n = n0, dv = new DataView(new ArrayBuffer(44 + n * 4)), tx = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    tx(0, 'RIFF'); dv.setUint32(4, 36 + n * 4, true); tx(8, 'WAVEfmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); tx(36, 'data'); dv.setUint32(40, n * 4, true);
    const k = Math.min(0.12 / Math.max(res.rms, 1e-4), 0.95 / Math.max(peak, 1e-4)) * 32767;   // 聞きやすい大きさにそろえる
    for (let i = 0; i < n; i++) { dv.setInt16(44 + i * 4, Math.max(-32768, Math.min(32767, L[i] * k)), true); dv.setInt16(46 + i * 4, Math.max(-32768, Math.min(32767, R[i] * k)), true); }
    const by = new Uint8Array(dv.buffer), bits = [];
    for (let i = 0; i < by.length; i += 0x8000) bits.push(String.fromCharCode.apply(null, by.subarray(i, i + 0x8000)));
    res.wav = btoa(bits.join(''));
  }
  return JSON.stringify(res);
};

/** 測った結果（--json で書いたもの）から、曲ごとの直しを書く。直しをかけて測った結果なら、その上に足す */
function writeTrim(files) {
  const old = Object.fromEntries([...fs.readFileSync(TRIM_FILE, 'utf8').matchAll(/^  '([^']+)': (\{[^}]*\})/gm)].map((m) => [m[1], new Function(`return ${m[2]}`)()]));
  let most = 0;
  for (const J of files.flatMap((f) => JSON.parse(fs.readFileSync(f, 'utf8')))) {
    const want = (r) => WANT[r] + (J.mix[r] ?? 0), ref = ['lead', 'pad', 'arp', 'bass', 'drums'].find((r) => J.roles[r] != null), t = {};
    for (const r of ROLES) {
      if (J.roles[r] == null) continue;
      const v = (want(r) - want(ref)) - (J.roles[r] - J.roles[ref]);
      most = Math.max(most, Math.abs(v));
      t[r] = Math.round(Math.max(-18, Math.min(r === 'drums' ? 10 : 18, (J.trim[r] ?? 0) + v)) * 10) / 10;
      if (Math.abs(t[r]) > 14) console.log(`  ？ ${J.key} ${r} ${t[r]}`);
    }
    const now = J.trim.all ?? 0;
    t.all = Math.round((now + ALL + J.loud - J.lufs) * 10) / 10;
    old[J.key] = t;
  }
  const obj = (t) => `{ ${Object.entries(t).filter(([k, v]) => v || k === 'all').map(([k, v]) => `${k}: ${v}`).join(', ')} }`;
  fs.writeFileSync(TRIM_FILE, `// File: src/data/bgm/trim.js
// 曲ごとの音量の直し（デシベル）。tools/bgm-render.mjs で書き出して測り、--fix で書いた値（手では直さない。docs/bgm.md の「音量」）
//   all：曲全体・ほかは役ごと（旋律との差を、どの曲も同じつり合いにそろえる。わざと変えたい分は、曲の mix と loud に書く）
export const BGM_TRIM = {
${Object.keys(old).sort().map((k) => `  '${k}': ${obj(old[k])}`).join(',\n')}
};
`);
  console.log(`書いた：${Object.keys(old).length} 曲（役の直しは、大きくて ${most.toFixed(1)} デシベル）`);
}

if (has('fix')) { writeTrim(args.slice(args.indexOf('--fix') + 1)); process.exit(0); }
const H = await launch({ width: 400, height: 300 });
const results = [];
const f = (v, n = 3) => v.toFixed(n), dB = (v) => (20 * Math.log10(Math.max(v, 1e-6))).toFixed(0);
try {
  const p = await H.blank();
  const queue = [...list];
  const one = async ([stage, map, mode]) => {
    const r = await p.run(`return (${inPage.toString()})(${JSON.stringify({ stage, map, mode, sec: Number(opt('sec', '0')), wav: Boolean(wavDir), ROLES, flat: has('flat') })});`);
    if (!r) { console.log(`  ✗ ${stage}:${map}:${mode} 書き出せない`); return; }
    const J = JSON.parse(r);
    if (J.wav) { fs.writeFileSync(path.join(wavDir, `${stage}_${map}_${mode}.wav`), Buffer.from(J.wav, 'base64')); delete J.wav; }
    results.push(J);
    const sum = J.bands.reduce((a, v) => a + v * v, 0), pct = (a, b) => Math.round((J.bands.slice(a, b).reduce((x, v) => x + v * v, 0) / sum) * 100);
    console.log(`${J.nan || J.silent.length ? '✗' : ' '} ${J.id.padEnd(28)} ${String(J.bpm).padStart(3)}拍 ${String(J.sec).padStart(5)}秒 大きさ ${J.lufs?.toFixed(1)} rms ${f(J.rms)} peak ${f(J.peak, 2)} LR ${f(J.lr, 2)} 低${pct(0, 2)} 中低${pct(2, 4)} 中${pct(4, 6)} 高${pct(6, 8)} 谷山 ${dB(Math.min(...J.curve))}..${dB(Math.max(...J.curve))} 音${J.jobs}（${J.bankSec}秒）${J.nan ? ` NaN ${J.nan}` : ''}${J.silent.length ? ` 無音 ${J.silent.join(' ')}` : ''}`);
    if (has('roles') && J.roles) console.log('     ' + ROLES.filter((k) => J.roles[k] != null).map((k) => `${k} ${(J.roles[k] - (J.roles.lead ?? J.lufs)).toFixed(0)}`).join('  '));
  };
  // 書き出しは、ブラウザの別のスレッドで進む。1 つのページで 3 曲ずつ、同時に
  await Promise.all(Array.from({ length: Number(opt('jobs', '3')) }, async () => { while (queue.length) await one(queue.shift()); }));
} finally { await H.close(); }
for (const q of H.problems) console.log(`  ✗ ${q.kind}: ${q.text}`);
if (opt('json', '')) fs.writeFileSync(opt('json', ''), JSON.stringify(results));
process.exit(H.problems.length ? 1 : 0);
