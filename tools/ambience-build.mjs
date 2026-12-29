// File: tools/ambience-build.mjs
// 環境音の録音を作る（2026-12-28。docs/ambience.md）：元の録音から、きれいな区間を切り → 低いうなりを取り → 大きさをそろえ → つなぎ目の無い輪にして、public/assets/ambience/<名前>.ogg へ
//   元の録音は work/ambience-src/（git には入れない）。どこから取ったかは tools/ambience-sources.mjs（無いものは --fetch で取りに行く）
//   使い方： node tools/ambience-build.mjs [--only cave,brook] [--fetch] [--wav]（--wav：書き出しだけ。圧縮しない）
//          node tools/ambience-build.mjs --se … 効果音の材料（assets/se/mat*.ogg。SE_CUTS）を作る
//          node tools/ambience-build.mjs [--se] --credits … 出典の一覧（assets/CREDITS.md）を書き直す
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { browserRun } from './browser-run.mjs';
import { CREDIT_HEAD, CUTS, SE_CUTS, SE_HEAD, creditText, seCreditText, urlOf } from './ambience-sources.mjs';

const args = process.argv.slice(2), SE = args.includes('--se');
if (args.includes('--credits')) {   // 出典の一覧だけを書き直す
  const HEAD = SE ? SE_HEAD : CREDIT_HEAD, creditTextOf = SE ? seCreditText : creditText;
  const f = 'public/assets/CREDITS.md', old = fs.readFileSync(f, 'utf8'), at = old.indexOf(HEAD), next = at < 0 ? -1 : old.indexOf('\n## ', at + 5);
  fs.writeFileSync(f, at < 0 ? `${old.trimEnd()}\n\n${creditTextOf()}` : old.slice(0, at) + creditTextOf() + (next < 0 ? '' : old.slice(next)));
  console.log('書いた：', f);
  process.exit(0);
}
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const SRC = 'work/ambience-src', WAV = 'work/ambience-wav', OUT = SE ? 'public/assets/se' : 'public/assets/ambience';
const only = opt('only', '').split(',').filter(Boolean);
const cuts = (SE ? SE_CUTS : CUTS).filter((c) => !only.length || only.includes(c.id));
for (const d of [SRC, WAV, OUT]) fs.mkdirSync(d, { recursive: true });
if (args.includes('--fetch')) for (const src of new Set(cuts.map((c) => c.src))) {
  if (fs.existsSync(path.join(SRC, src))) continue;
  const r = await fetch(urlOf(src), { headers: { 'User-Agent': 'ambience-fetch/1.0' } });
  if (!r.ok) throw new Error(`${src}：${r.status}`);
  fs.writeFileSync(path.join(SRC, src), Buffer.from(await r.arrayBuffer()));
  console.log('取った：', src);
}
const missing = cuts.filter((c) => !fs.existsSync(path.join(SRC, c.src)));
if (missing.length) { console.error(`元の録音が無い（--fetch で取る）：${missing.map((c) => c.src).join('・')}`); process.exit(2); }

// ---- ブラウザの中：切る・そろえる・輪にする ----
const page = async (cuts) => {
  const SR = 48000, post = (u, b) => fetch(u, { method: 'POST', body: b });
  /** 耳の感じ方に合わせた大きさ（K 特性。0.4 秒ごと。max：いちばん大きい所） */
  const loud = async (ch) => {
    const n = ch[0].length, o = new OfflineAudioContext(2, n, SR), b = o.createBuffer(2, n, SR); ch.forEach((d, i) => b.copyToChannel(d, i));
    const s = o.createBufferSource(), sh = o.createBiquadFilter(), hp = o.createBiquadFilter(); s.buffer = b; sh.type = 'highshelf'; sh.frequency.value = 1500; sh.gain.value = 4; hp.type = 'highpass'; hp.frequency.value = 38; hp.Q.value = 0.5;
    s.connect(sh).connect(hp).connect(o.destination); s.start(); const r = await o.startRendering(), L = r.getChannelData(0), R = r.getChannelData(1), W = Math.round(SR * 0.4), e = [];
    for (let i = 0; i + W <= n; i += W / 2) { let x = 0; for (let k = i; k < i + W; k++) x += L[k] * L[k] + R[k] * R[k]; e.push(x / W); }
    if (!e.length) { let x = 0; for (let k = 0; k < n; k++) x += L[k] * L[k] + R[k] * R[k]; e.push(x / n); }
    const db = (x) => -0.691 + 10 * Math.log10(x + 1e-12), mean = (a) => a.reduce((p, q) => p + q, 0) / a.length, g1 = e.filter((x) => db(x) > -70), rel = db(mean(g1.length ? g1 : e)) - 10, g2 = e.filter((x) => db(x) > rel);
    return { all: db(mean(g2.length ? g2 : e)), max: db(Math.max(...e)) };
  };
  for (const c of cuts) {
    try {
      const src = await new OfflineAudioContext(2, 1, SR).decodeAudioData(await (await fetch('/src/' + encodeURIComponent(c.src))).arrayBuffer());
      const xf = c.shot ? 0 : c.xfade ?? 3, total = Math.round((c.len + xf + (c.align ?? 0)) * SR);
      // フィルター。wide（モノラルの録音）：左右に、別の時刻の同じ録音を置く（ざわめきや風は、これで広がる。左右で同じ音にならない）
      const o = new OfflineAudioContext(2, total, SR), merge = o.createChannelMerger(2);
      const chain = (at, out, pick) => {
        const s = o.createBufferSource(); s.buffer = src; let node = s;
        if (pick !== null && src.numberOfChannels > 1) { const sp = o.createChannelSplitter(2); node.connect(sp); const g = o.createGain(); sp.connect(g, pick); node = g; }
        const put = (type, f, q, gain) => { const b = o.createBiquadFilter(); b.type = type; b.frequency.value = f; if (q) b.Q.value = q; if (gain) b.gain.value = gain; node.connect(b); node = b; };
        if (c.hp) { put('highpass', c.hp, 0.54); put('highpass', c.hp, 1.3); }
        if (c.lp) put('lowpass', c.lp, 0.6);
        for (const [f, q, g] of c.eq ?? []) put('peaking', f, q, g);
        node.connect(merge, 0, out); s.start(0, at);
      };
      if (c.wide) { chain(c.from, 0, null); chain(c.from + c.wide, 1, null); } else { chain(c.from, 0, src.numberOfChannels > 1 ? 0 : null); chain(c.from, 1, src.numberOfChannels > 1 ? 1 : null); }
      merge.connect(o.destination);
      const r = await o.startRendering();
      // つなぎ目を、刻みに合わせる（時計）：頭の xf 秒と、いちばん似ている所を、len のまわりで探す
      let n = Math.round(c.len * SR);
      if (c.align) {
        const d = r.getChannelData(0), K = 48, env = Float32Array.from({ length: Math.floor(d.length / K) }, (_, i) => { let m = 0; for (let k = 0; k < K; k++) m = Math.max(m, Math.abs(d[i * K + k])); return m; });
        const M = Math.round(xf * SR / K), at = Math.round(c.len * SR / K), w = Math.round(c.align * SR / K); let best = -1;
        const mean = env.reduce((a, b) => a + b, 0) / env.length;
        for (let q = at - w; q <= at + w && q + M < env.length; q++) { let ab = 0, bb = 0; for (let i = 0; i < M; i++) { const a = env[i] - mean, b = env[q + i] - mean; ab += a * b; bb += b * b; } const v = ab / Math.sqrt(bb + 1e-12); if (v > best) { best = v; n = q * K; } }
      }
      const ch = [0, 1].map((k) => { const d = r.getChannelData(k), out = new Float32Array(n); out.set(d.subarray(0, n)); const X = Math.round(xf * SR); for (let i = 0; i < X; i++) { const t = i / X * Math.PI / 2; out[i] = d[i] * Math.sin(t) + d[n + i] * Math.cos(t); } return out; });
      if (c.wide) { const [a, b] = ch; for (let i = 0; i < n; i++) { const l = a[i], q = b[i]; a[i] = l * 0.94 + q * 0.34; b[i] = q * 0.94 + l * 0.34; } }
      if (c.shot) { const fi = Math.round((c.fi ?? 0.01) * SR), fo = Math.round((c.fo ?? 0.4) * SR); for (const d of ch) { for (let i = 0; i < fi; i++) d[i] *= i / fi; for (let i = 0; i < fo; i++) d[n - 1 - i] *= (i / fo) ** 2; } }
      const m = await loud(ch), g = 10 ** (((c.lufs ?? (c.shot ? -24 : -30)) - (c.shot ? m.max : m.all)) / 20); let peak = 0, cut = 0;
      const T = c.top ?? 0.3, M = c.max ?? 0.7; for (const d of ch) for (let i = 0; i < n; i++) { let v = d[i] * g; const a = Math.abs(v); if (a > T) { v = Math.sign(v) * (T + (M - T) * Math.tanh((a - T) / (M - T))); cut++; } d[i] = v; peak = Math.max(peak, Math.abs(v)); }
      let step = 0, usual = 0; if (!c.shot) { for (const d of ch) { step = Math.max(step, Math.abs(d[0] - d[n - 1])); for (let i = 1; i < n; i += 7) usual = Math.max(usual, Math.abs(d[i] - d[i - 1])); } }
      const wav = new DataView(new ArrayBuffer(44 + n * 4)), w = (at, s) => [...s].forEach((q, i) => wav.setUint8(at + i, q.charCodeAt(0)));
      w(0, 'RIFF'); wav.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); wav.setUint32(16, 16, true); wav.setUint16(20, 1, true); wav.setUint16(22, 2, true); wav.setUint32(24, SR, true); wav.setUint32(28, SR * 4, true); wav.setUint16(32, 4, true); wav.setUint16(34, 16, true); w(36, 'data'); wav.setUint32(40, n * 4, true);
      for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) wav.setInt16(44 + i * 4 + k * 2, Math.max(-32768, Math.min(32767, Math.round(ch[k][i] * 32767 + Math.random() - Math.random()))), true);
      await post('/wav/' + c.id, wav.buffer);
      await post('/log', JSON.stringify({ id: c.id, sec: +(n / SR).toFixed(2), was: m.all, gain: 20 * Math.log10(g), peak, cut: cut / n / 2, seam: step / (usual || 1), shot: Boolean(c.shot), over: c.from + (c.wide ?? 0) + c.len + xf > src.duration + 0.05 }));
    } catch (e) { await post('/log', JSON.stringify({ id: c.id, error: String(e?.message ?? e) })); }
  }
  await post('/done', '');
};

let bad = 0, finish; const done = new Promise((r) => { finish = r; });
const body = (q) => new Promise((r) => { const b = []; q.on('data', (d) => b.push(d)); q.on('end', () => r(Buffer.concat(b))); });
const server = http.createServer(async (q, r) => {
  const name = decodeURIComponent(q.url.split('/').pop());
  if (q.url === '/') { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(`<!doctype html><script type="module">(${page})(${JSON.stringify(cuts)})</script>`); return; }
  if (q.url.startsWith('/src/') && cuts.some((c) => c.src === name)) { r.end(fs.readFileSync(path.join(SRC, name))); return; }
  if (q.method !== 'POST') { r.statusCode = 404; r.end(); return; }
  const b = await body(q); r.end('ok');
  if (q.url.startsWith('/wav/') && cuts.some((c) => c.id === name)) fs.writeFileSync(path.join(WAV, `${name}.wav`), b);
  if (q.url === '/log') { const o = JSON.parse(b); if (o.error || o.over) bad++; console.log(o.error ? `✗ ${o.id}：${o.error}` : `${o.over ? '✗ 録音の終わりをこえている ' : ''}${o.id.padEnd(14)} ${o.shot ? '単発' : '輪　'} ${o.sec} 秒・もと ${o.was.toFixed(0)} LUFS（${o.gain >= 0 ? '+' : ''}${o.gain.toFixed(0)} dB）・山 ${o.peak.toFixed(2)}・まるめた所 ${(o.cut * 100).toFixed(3)}%${o.shot ? '' : `・つなぎ目 ${o.seam.toFixed(2)}`}`); }
  if (q.url === '/done') finish();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const browser = [process.env.SMOKE_BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].filter(Boolean).find((p) => fs.existsSync(p));
const session = browserRun('mdproof-');
try {
  await session.startBrowser(browser, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--mute-audio', `http://127.0.0.1:${server.address().port}/`]);
  await Promise.race([done, new Promise((_, no) => setTimeout(() => no(new Error('時間切れ（5 分）')), 300000).unref())]);
} finally { await session.close(); server.close(); }
if (bad) { console.log(`だめだったもの ${bad} 件`); process.exit(1); }
if (!args.includes('--wav')) process.exit(spawnSync(process.execPath, ['tools/compress-voice.mjs', '--src', WAV, '--out', OUT, '--kbps', opt('kbps', '96'), '--same', '0.8', '--only', cuts.map((c) => c.id).join(',')], { stdio: 'inherit' }).status ?? 1);
process.exit(0);
