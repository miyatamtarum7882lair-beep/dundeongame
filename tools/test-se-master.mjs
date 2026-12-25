// File: tools/test-se-master.mjs
// 2026-11-29：効果音の仕上げ（core/seMaster.js）。にせの AudioContext で、段が組めること・インパルスとノイズの数値が正しいこと
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { buildSeMaster, makeImpulse, makeStereoNoise, softCurve } from '../src/core/seMaster.js';

const param = (v = 0) => ({ value: v, setValueAtTime() {}, setTargetAtTime() {} });
function fakeCtx() {
  const made = [];
  const node = (type) => { const n = { type, links: [], connect(x) { this.links.push(x); return x; }, gain: param(1), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() }; made.push(n); return n; };
  return {
    sampleRate: 8000, made,
    createGain: () => node('gain'), createBiquadFilter: () => node('biquad'), createWaveShaper: () => node('shaper'),
    createDynamicsCompressor: () => node('comp'), createConvolver: () => node('conv'),
    createBuffer: (ch, len, rate) => { const d = Array.from({ length: ch }, () => new Float32Array(len)); return { numberOfChannels: ch, length: len, sampleRate: rate, duration: len / rate, getChannelData: (i) => d[i] }; }
  };
}

// 飽和の形：まんなかは 0、端は ±1、なめらかに増える
{
  const c = softCurve(1.4, 101);
  assert.ok(Math.abs(c[50]) < 1e-6 && Math.abs(c[100] - 1) < 1e-6 && Math.abs(c[0] + 1) < 1e-6);
  for (let i = 1; i < c.length; i++) assert.ok(c[i] > c[i - 1], '単調に増える');
}
// 響き：2 チャンネル・数値が正しい・大きさがそろう・左右で違う・後ろほど小さい
{
  const ctx = fakeCtx();
  const ir = makeImpulse(ctx, { sec: 1.2 });
  assert.equal(ir.numberOfChannels, 2);
  const L = ir.getChannelData(0);
  const R = ir.getChannelData(1);
  let peak = 0;
  let diff = 0;
  for (let i = 0; i < L.length; i++) { assert.ok(Number.isFinite(L[i]) && Number.isFinite(R[i])); peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i])); diff += Math.abs(L[i] - R[i]); }
  assert.ok(peak <= 0.9001 && peak > 0.5, `大きさ ${peak}`);
  assert.ok(diff > 1, '左右で違う（広がる）');
  const e = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += L[i] * L[i]; return s; };
  assert.ok(e(0, 2000) > e(L.length - 2000, L.length) * 10, '減衰する');
}
// ノイズ：左右が corr くらい似ていて、端も同じ大きさ（2026-12-25：前は両端をフェードしていて、くり返す音に、3 秒ごとの穴があいていた）
{
  const ctx = fakeCtx();
  const nb = makeStereoNoise(ctx, { sec: 2, corr: 0.7 });
  const L = nb.getChannelData(0);
  const R = nb.getChannelData(1);
  let lr = 0, ll = 0, rr = 0;
  for (let i = 0; i < L.length; i++) { lr += L[i] * R[i]; ll += L[i] * L[i]; rr += R[i] * R[i]; }
  const corr = lr / Math.sqrt(ll * rr);
  assert.ok(corr > 0.6 && corr < 0.8, `左右の似かた ${corr.toFixed(2)}`);
  const rms = (d, a, b) => { let s = 0; for (let i = a; i < b; i++) s += d[i] * d[i]; return Math.sqrt(s / (b - a)); };
  const edge = Math.min(200, L.length >> 2);
  for (const d of [L, R]) assert.ok(Math.min(rms(d, 0, edge), rms(d, d.length - edge, d.length)) > rms(d, 0, d.length) * 0.7, '端に、穴がない');
}
// 段：入り口 → … → 出口、響きの送り口がある・コンプとリミッター
{
  const ctx = fakeCtx();
  const dest = { type: 'dest' };
  const m = buildSeMaster(ctx, B.audio.fx, dest);
  assert.ok(m.input && m.reverbIn && m.output);
  assert.ok(m.output.links.includes(dest), '出口は master へ');
  const comps = ctx.made.filter((n) => n.type === 'comp');
  assert.equal(comps.length, 2, 'コンプとリミッター');
  assert.ok(comps[1].ratio.value >= 10 && comps[1].threshold.value < 0, 'リミッター');
  assert.ok(ctx.made.some((n) => n.type === 'conv' && n.buffer), '響き');
  // 入り口から出口までつながっている
  const seen = new Set();
  const reach = (n) => { if (!n || seen.has(n)) return false; seen.add(n); if (n === dest) return true; return (n.links ?? []).some(reach); };
  assert.ok(reach(m.input), '乾いた音が出口まで届く');
  seen.clear();
  assert.ok(reach(m.reverbIn), '響きも出口まで届く');
}
assert.ok(B.audio.maxVoices >= 24, '同時に鳴らせる数');
console.log('test-se-master: ok');
