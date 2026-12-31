// File: tools/se/loudness.mjs
// wav の大きさを、耳の感じ方に合わせて測る（2026-12-31。放送で使う決まり ITU-R BS.1770 の重み付け：低い音は小さく、高い音は少し大きく数える）
//   なぜ：音を減らして整えると、1 つずつは はっきりしても、全体が前より小さくなって「弱くなった」と聞こえることがある。直す前と後を、同じ物差しで比べる
import fs from 'node:fs';

function biquad(x, b0, b1, b2, a1, a2) {
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v;
    y[i] = v;
  }
  return y;
}
/** 重み付け：高い所を 4 dB 持ち上げる → 40 Hz より下を切る */
function weigh(x, sr) {
  const K = Math.tan((Math.PI * 1681.9745) / sr), Q = 0.70717524, Vh = 10 ** (3.99984385 / 20), Vb = Vh ** 0.49966677, a = 1 + K / Q + K * K;
  const y = biquad(x, (Vh + (Vb * K) / Q + K * K) / a, (2 * (K * K - Vh)) / a, (Vh - (Vb * K) / Q + K * K) / a, (2 * (K * K - 1)) / a, (1 - K / Q + K * K) / a);
  const k = Math.tan((Math.PI * 38.13547) / sr), q = 0.50032704, c = 1 + k / q + k * k;
  return biquad(y, 1, -2, 1, (2 * (k * k - 1)) / c, (1 - k / q + k * k) / c);
}

/** @returns {{ peak: number, long: number, all: number }} いちばん大きい 0.4 秒・1.5 秒・全体（dB） */
export function loudnessOf(file) {
  const b = fs.readFileSync(file), ch = b.readUInt16LE(22), sr = b.readUInt32LE(24);
  let o = 12;
  while (b.toString('latin1', o, o + 4) !== 'data') o += 8 + b.readUInt32LE(o + 4);
  const n = Math.floor(b.readUInt32LE(o + 4) / 2 / ch), power = new Float64Array(n);
  for (let c = 0; c < ch; c++) {
    const x = new Float64Array(n);
    for (let i = 0; i < n; i++) x[i] = b.readInt16LE(o + 8 + 2 * (i * ch + c)) / 32768;
    const y = weigh(x, sr);
    for (let i = 0; i < n; i++) power[i] += y[i] * y[i];
  }
  const db = (v) => +(-0.691 + 10 * Math.log10(v + 1e-12)).toFixed(1);
  const top = (sec) => {
    const w = Math.min(n, Math.round(sr * sec));
    let sum = 0, max = 0;
    for (let i = 0; i < n; i++) { sum += power[i]; if (i >= w) sum -= power[i - w]; if (i >= w - 1) max = Math.max(max, sum / w); }
    return db(max);
  };
  return { peak: top(0.4), long: top(1.5), all: db(power.reduce((a, v) => a + v, 0) / n) };
}
