// File: tools/compress-voice.mjs
// 長い録音（wav）を、Ogg Opus へ小さくして public/assets/stream/voice/ へ置く（2026-12-27）
//   もとの wav は work/voice-wav/ に置く（git には入れない）。外のソフトは要らない：この PC の Edge / Chrome の変換機能（WebCodecs）を、画面なしで使う
//   ループの長さは、もとと 1 サンプルもちがわない（Ogg の頭と終わりの切り落としの印を、正しく書く）
//   使い方： node tools/compress-voice.mjs [--kbps 192] [--only earKiss1,earKiss2]
//     --src・--out：別のフォルダ（2026-12-28。環境音は tools/ambience-build.mjs から）／--same：もとの波形との似かたの下限（雨や風は、少ない量だと波形は似ないので下げる）
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { browserRun } from './browser-run.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : d; };
const SRC = opt('src', 'work/voice-wav'), OUT = opt('out', 'public/assets/stream/voice'), SAME = Number(opt('same', 0.98));
const KBPS = Number(opt('kbps', 192));
const only = opt('only', '').split(',').filter(Boolean);
const files = fs.readdirSync(SRC).filter((f) => f.endsWith('.wav') && f !== 'earLick.wav' && (!only.length || only.includes(f.slice(0, -4))));   // earLick.wav：12-20 から使っていない
const browser = [process.env.SMOKE_BROWSER, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].filter(Boolean).find((p) => fs.existsSync(p));
if (!browser) { console.error('Edge / Chrome が見つからない'); process.exit(2); }

// ---- Ogg の入れ物 ----
const CRC = Array.from({ length: 256 }, (_, i) => { let r = i << 24; for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1; return r >>> 0; });
const crc = (b) => { let r = 0; for (const v of b) r = ((r << 8) ^ CRC[((r >>> 24) ^ v) & 255]) >>> 0; return r; };
function oggPage(packets, { granule, seq, serial, flags }) {
  const lace = packets.flatMap((p) => [...Array(Math.floor(p.length / 255)).fill(255), p.length % 255]);
  if (lace.length > 255) throw new Error('1 ページに入りきらない');
  const h = Buffer.alloc(27 + lace.length);
  h.write('OggS', 0); h[5] = flags; h.writeBigUInt64LE(BigInt(granule), 6); h.writeUInt32LE(serial, 14); h.writeUInt32LE(seq, 18); h[26] = lace.length; Buffer.from(lace).copy(h, 27);
  const page = Buffer.concat([h, ...packets]);
  page.writeUInt32LE(crc(page), 22);
  return page;
}
/** head：OpusHead。packets：1 つ 20 ミリ秒（960 サンプル）。samples：もとの長さ（48 kHz） */
function oggOpus(head, packets, samples, serial) {
  const preSkip = head.readUInt16LE(10), end = preSkip + samples;
  const need = Math.ceil(end / 960);
  if (packets.length < need) throw new Error(`音の束が足りない（${packets.length} / ${need}）`);
  const vendor = Buffer.from('M_dangeon'), tags = Buffer.alloc(16 + vendor.length);
  tags.write('OpusTags', 0); tags.writeUInt32LE(vendor.length, 8); vendor.copy(tags, 12);
  const pages = [oggPage([head], { granule: 0, seq: 0, serial, flags: 2 }), oggPage([tags], { granule: 0, seq: 1, serial, flags: 0 })];
  const PER = 40;   // 1 ページ 0.8 秒
  for (let i = 0; i < need; i += PER) {
    const last = i + PER >= need;
    pages.push(oggPage(packets.slice(i, Math.min(need, i + PER)), { granule: last ? end : (i + PER) * 960, seq: pages.length, serial, flags: last ? 4 : 0 }));
  }
  return Buffer.concat(pages);
}

// ---- ブラウザの中で動く部分 ----
const page = async (files, kbps) => {
  const log = (o) => fetch('/log', { method: 'POST', body: JSON.stringify(o) });
  try {
    for (const f of files) {
      const read = async (url) => new OfflineAudioContext(2, 1, 48000).decodeAudioData(await (await fetch(url)).arrayBuffer());
      const src = await read('/wav/' + f), n = src.length, ch = [src.getChannelData(0), src.getChannelData(Math.min(1, src.numberOfChannels - 1))];
      let head = null; const out = [];
      const enc = new AudioEncoder({
        output: (c, m) => { if (m?.decoderConfig?.description) head ??= new Uint8Array(m.decoderConfig.description.slice ? m.decoderConfig.description.slice(0) : m.decoderConfig.description); const b = new Uint8Array(c.byteLength); c.copyTo(b); out.push(b); },
        error: (e) => log({ error: f + '：' + e.message })
      });
      enc.configure({ codec: 'opus', sampleRate: 48000, numberOfChannels: 2, bitrate: kbps * 1000, opus: { frameDuration: 20000, complexity: 10, application: 'audio' } });
      const total = Math.ceil(n / 960) * 960 + 960 * 4;   // 終わりのあとは、頭の続き（ループのつなぎ目が、切れない）
      for (let at = 0; at < total; at += 960) {
        const d = new Float32Array(1920);
        for (let i = 0; i < 960; i++) { d[i] = ch[0][(at + i) % n]; d[960 + i] = ch[1][(at + i) % n]; }
        const a = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: 960, numberOfChannels: 2, timestamp: (at / 48000) * 1e6, data: d });
        enc.encode(a); a.close();
        if (enc.encodeQueueSize > 200) await new Promise((r) => setTimeout(r, 5));
      }
      await enc.flush(); enc.close();
      const size = new Uint32Array([head.length, n, out.length, ...out.map((b) => b.length)]);
      await fetch('/ogg/' + f, { method: 'POST', body: new Blob([size, head, ...out]) });
      // 読み戻して、もとと比べる
      //   聞こえる高さだけで比べる：Opus は、はじめに数 Hz の空気のゆれを取り除く（耳には聞こえないが、波形の大きさでは 1 割になる録音がある）
      const heard = async (buf) => { const o = new OfflineAudioContext(2, buf.length, 48000), s = o.createBufferSource(); s.buffer = buf; let at = s; for (let i = 0; i < 2; i++) { const h = o.createBiquadFilter(); h.type = 'highpass'; h.frequency.value = 40; at.connect(h); at = h; } at.connect(o.destination); s.start(); return o.startRendering(); };
      const back = await read('/check/' + f), res = { file: f, samples: n, back: back.length, ch: [] }, A = await heard(src), K = await heard(back);
      for (let c = 0; c < 2; c++) {
        const a = A.getChannelData(c), b = K.getChannelData(c); let aa = 0, bb = 0, ab = 0, pk = 0;
        for (let i = 0; i < Math.min(a.length, b.length); i++) { aa += a[i] * a[i]; bb += b[i] * b[i]; ab += a[i] * b[i]; pk = Math.max(pk, Math.abs(b[i])); }
        res.ch.push({ before: 10 * Math.log10(aa / n), after: 10 * Math.log10(bb / n), same: ab / Math.sqrt(aa * bb), peak: pk });
      }
      await log(res);
    }
    await log({ done: true });
  } catch (e) { await log({ error: String(e?.stack ?? e), done: true }); }
};

const session = browserRun('mdproof-');
let bad = 0, finish; const done = new Promise((r) => { finish = r; });
const made = new Map();
const body = (q) => new Promise((r) => { const b = []; q.on('data', (d) => b.push(d)); q.on('end', () => r(Buffer.concat(b))); });
const server = http.createServer(async (q, r) => {
  const name = path.basename(decodeURIComponent(q.url));
  if (q.url === '/') { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(`<!doctype html><script type="module">(${page})(${JSON.stringify(files)}, ${KBPS})</script>`); return; }
  if (q.url.startsWith('/wav/') && files.includes(name)) { r.end(fs.readFileSync(path.join(SRC, name))); return; }
  if (q.url.startsWith('/check/') && made.has(name)) { r.end(made.get(name)); return; }
  if (q.method === 'POST' && q.url.startsWith('/ogg/') && files.includes(name)) {
    const b = await body(q), hl = b.readUInt32LE(0), n = b.readUInt32LE(4), cnt = b.readUInt32LE(8); let at = 12 + cnt * 4; const head = b.subarray(at, at + hl); at += hl; const packs = [];
    for (let i = 0; i < cnt; i++) { const l = b.readUInt32LE(12 + i * 4); packs.push(b.subarray(at, at + l)); at += l; }
    try { made.set(name, oggOpus(head, packs, n, 1000 + files.indexOf(name))); } catch (e) { console.error(name, e.message); bad++; }
    r.end('ok'); return;
  }
  if (q.method === 'POST' && q.url === '/log') {
    const o = JSON.parse(await body(q)); r.end('ok');
    if (o.error) { console.error('✗', o.error); bad++; }
    if (o.file) {
      const ogg = made.get(o.file), ok = o.back === o.samples && o.ch.every((c) => (c.same > SAME && Math.abs(c.after - c.before) < 0.3) || c.before < -70);
      if (ok) fs.writeFileSync(path.join(OUT, o.file.replace(/\.wav$/, '.ogg')), ogg); else bad++;
      console.log(`${ok ? '○' : '✗'} ${o.file}：${(fs.statSync(path.join(SRC, o.file)).size / 1e6).toFixed(1)} → ${(ogg.length / 1e6).toFixed(1)} MB・長さ ${o.samples} → ${o.back}・` + o.ch.map((c, i) => `${'左右'[i]} ${c.before.toFixed(1)} → ${c.after.toFixed(1)} dB（一致 ${c.same.toFixed(4)}）`).join('・'));
    }
    if (o.done) finish();
    return;
  }
  r.statusCode = 404; r.end();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
try {
  await session.startBrowser(browser, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--mute-audio', `http://127.0.0.1:${server.address().port}/`]);
  await Promise.race([done, new Promise((_, no) => setTimeout(() => no(new Error('時間切れ（10 分）')), 600000).unref())]);
} finally { await session.close(); server.close(); }
console.log(bad ? `だめだったもの ${bad} 件（そのファイルは書き出していない）` : 'すべて変換した');
process.exit(bad ? 1 : 0);
