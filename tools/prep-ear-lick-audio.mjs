// File: tools/prep-ear-lick-audio.mjs
// 耳舐めの録音（耳舐め音声/。git には入れない）を、ゲーム用に切り出して work/voice-wav/ へ置く（2026-12-20）
//   このあと node tools/compress-voice.mjs で、Ogg にして public/assets/stream/voice/ へ（2026-12-27）
//   24 bit → 16 bit・頭から SEC 秒ぶんを切り出し、終わりと頭を FADE 秒でつないで、とぎれずにループさせる
//   使い方： node tools/prep-ear-lick-audio.mjs [秒数（既定 180。0 なら全部）]
import fs from 'node:fs';
import path from 'node:path';

const SRC = '耳舐め音声';
const OUT = 'work/voice-wav';
const SEC = Number(process.argv[2] ?? 180);
const FADE = 2;
const SKIP = 5;   // 頭の 5 秒は飛ばす（録音の入りを避ける）
const FILES = [
  ['Tr_ex01_W耳舐めループ.wav', 'earLickW.wav'],
  ['Tr_ex01_超スロー耳奥舐めループ音声_左.wav', 'earLickSlowL.wav'],
  ['Tr_ex01_超スロー耳奥舐めループ音声_右.wav', 'earLickSlowR.wav'],
  ['Tr_ex02_超スロー耳奥舐め喘ぎ音ループ左.wav', 'earLickBreathL.wav'],
  ['Tr_ex02_超スロー耳奥舐め喘ぎ音ループ右.wav', 'earLickBreathR.wav'],
  ['Tr_ex02_超スロー耳奥舐め喘ぎループ音声_左.wav', 'earLickMoanL.wav'],
  ['Tr_ex02_超スロー耳奥舐め喘ぎループ音声_右.wav', 'earLickMoanR.wav']
];

function wavInfo(fd) {
  const head = Buffer.alloc(12);
  fs.readSync(fd, head, 0, 12, 0);
  if (head.toString('ascii', 0, 4) !== 'RIFF') throw new Error('RIFF でない');
  let pos = 12; let fmt = null;
  for (;;) {
    const h = Buffer.alloc(8);
    if (fs.readSync(fd, h, 0, 8, pos) < 8) throw new Error('data が無い');
    const id = h.toString('ascii', 0, 4); const size = h.readUInt32LE(4);
    if (id === 'fmt ') { const b = Buffer.alloc(size); fs.readSync(fd, b, 0, size, pos + 8); fmt = { ch: b.readUInt16LE(2), sr: b.readUInt32LE(4), bits: b.readUInt16LE(14) }; }
    if (id === 'data') return { ...fmt, at: pos + 8, bytes: size };
    pos += 8 + size + (size % 2);
  }
}

/** [from, from + n) フレームを、16 bit の Int16Array（左右たがいちがい）で読む */
function read16(fd, W, from, n) {
  const bps = W.bits / 8; const fr = bps * W.ch;
  const buf = Buffer.alloc(n * fr);
  fs.readSync(fd, buf, 0, buf.length, W.at + from * fr);
  const out = new Int16Array(n * 2);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) {
    const o = i * fr + Math.min(c, W.ch - 1) * bps;
    out[i * 2 + c] = W.bits === 24 ? buf.readIntLE(o, 3) >> 8 : W.bits === 16 ? buf.readInt16LE(o) : (() => { throw new Error('bits ' + W.bits); })();
  }
  return out;
}

fs.mkdirSync(OUT, { recursive: true });
for (const [src, dst] of FILES) {
  const p = path.join(SRC, src);
  if (!fs.existsSync(p)) { console.log('無い：', p); continue; }
  const fd = fs.openSync(p, 'r');
  const W = wavInfo(fd);
  const total = Math.floor(W.bytes / ((W.bits / 8) * W.ch));
  const skip = SEC > 0 ? Math.min(SKIP * W.sr, Math.max(0, total - (SEC + FADE) * W.sr)) : 0;
  const n = SEC > 0 ? Math.min(SEC * W.sr, total - skip - FADE * W.sr) : total - FADE * W.sr;
  const fadeN = FADE * W.sr;
  const out = fs.openSync(path.join(OUT, dst), 'w');
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + n * 4, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22);
  head.writeUInt32LE(W.sr, 24); head.writeUInt32LE(W.sr * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(n * 4, 40);
  fs.writeSync(out, head);
  // 頭の FADE 秒は、「切り出しのすぐあと（n 〜 n + FADE）」から入ってきて、切り出しの頭へ移る：終わり → 頭が、なめらかにつながる
  const tail = read16(fd, W, skip + n, fadeN);
  let sumL = 0; let sumR = 0; let peak = 0;
  const STEP = W.sr * 4;
  for (let at = 0; at < n; at += STEP) {
    const m = Math.min(STEP, n - at);
    const a = read16(fd, W, skip + at, m);
    for (let i = 0; i < m; i++) {
      const g = at + i;
      if (g < fadeN) { const k = g / fadeN; const u = Math.sin(k * Math.PI / 2); const v = Math.cos(k * Math.PI / 2); a[i * 2] = Math.round(a[i * 2] * u + tail[g * 2] * v); a[i * 2 + 1] = Math.round(a[i * 2 + 1] * u + tail[g * 2 + 1] * v); }
      sumL += a[i * 2] ** 2; sumR += a[i * 2 + 1] ** 2; peak = Math.max(peak, Math.abs(a[i * 2]), Math.abs(a[i * 2 + 1]));
    }
    fs.writeSync(out, Buffer.from(a.buffer, a.byteOffset, m * 4));
  }
  fs.closeSync(out); fs.closeSync(fd);
  const db = (s) => (10 * Math.log10(s / n / 32768 ** 2)).toFixed(1);
  console.log(`${dst}：${(n / W.sr).toFixed(0)} 秒（もと ${(total / W.sr).toFixed(0)} 秒・${W.bits} bit）  左 ${db(sumL)} dB・右 ${db(sumR)} dB・ピーク ${(peak / 32768).toFixed(2)}  ${(fs.statSync(path.join(OUT, dst)).size / 1e6).toFixed(0)} MB`);
}
