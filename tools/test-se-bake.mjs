// File: tools/test-se-bake.mjs
// 2026-12-25：音がぶつぶつ途切れるのを直したところ（docs/se-master.md の「途切れ」）
//   合成音の作り置き（core/seBake.js）・混んでいるときは先に書き出す・動かさない音の軽い定位・BGM の先の予約と、間に合わなかった分の飛ばし方・音のファイルの一覧
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { B } from '../src/data/balance.js';

const noop = () => {};
const param = () => new Proxy({ value: 0 }, { get: (o, k) => (k in o ? o[k] : noop), set: (o, k, v) => { o[k] = v; return true; } });
let sourcesMade = 0;
const node = () => new Proxy({ connect: (x) => x, gain: param(), frequency: param(), detune: param(), Q: param(), pan: param(), playbackRate: param(), delayTime: param() },
  { get: (o, k) => (k in o ? o[k] : noop), set: (o, k, v) => { o[k] = v; return true; } });
const SR = 8000;
const bufferOf = (ch, len) => { const d = Array.from({ length: ch }, () => new Float32Array(len).fill(0.1)); return { length: len, duration: len / SR, getChannelData: (c) => d[c] }; };
const nodes = {
  createGain: node, createBiquadFilter: node, createStereoPanner: node, createWaveShaper: node, createDelay: node, createChannelMerger: node,
  createOscillator: () => { sourcesMade += 1; return node(); }, createBufferSource: () => { sourcesMade += 1; return node(); }, createBuffer: bufferOf
};
let rendered = 0;
class FakeOffline {
  constructor(ch, len, sr) { Object.assign(this, nodes, { sampleRate: sr, currentTime: 0, length: len, destination: node() }); }
  async startRendering() { rendered += 1; return bufferOf(2, this.length); }
}
// 裏で作る間隔（0.2 秒まで）は、すぐに進める。鳴り終わった音の片付け（0.2 秒より長い）は、進めない
globalThis.window = { setTimeout: (f, ms) => (ms <= 200 ? setTimeout(f, 1) : 0), clearTimeout, setInterval: () => 0, OfflineAudioContext: FakeOffline };
const { AudioEngine } = await import('../src/core/audio.js');
const { bakeParams, createSeBake } = await import('../src/core/seBake.js');
const { buildEarChain, earParams } = await import('../src/core/spatial3d.js');
const { BgmPlayer } = await import('../src/core/bgm.js');
const { hasAudioFile } = await import('../src/core/audioFiles.js');

function engine(bake = {}) {
  const a = new AudioEngine({ ...B, audio: { ...B.audio, bake: { ...B.audio.bake, ...bake } } });
  let t = 1;
  a.ctx = { ...nodes, state: 'running', sampleRate: SR, baseLatency: 0.02, get currentTime() { return t; } };
  a.seBus = node();
  a.clearBus = node();
  a.noiseBuffer = bufferOf(2, SR);
  a.advance = (s) => { t += s; };
  a.synthWin = Infinity;   // 1 コマの時間の予算は、ここでは見ない（test-audio-mix）
  a.synthMs = -Infinity;
  return a;
}
const settle = async (a) => { for (let i = 0; i < 400 && a.bake.stats().waiting > 0; i++) await new Promise((r) => setTimeout(r, 2)); };
const count = (v) => v.sources.length;

// 札：小数は 0.1 きざみ・並び順は関係ない・小さな整数はそのまま
assert.deepEqual(bakeParams({ k: 0.6432, n: 4, attr: 'mouth', none: undefined }), { attr: 'mouth', k: 0.6, n: 4 });
assert.equal(JSON.stringify(bakeParams({ b: 1, a: 2 })), JSON.stringify(bakeParams({ a: 2, b: 1 })));
assert.equal(bakeParams({ levels: 1234 }).levels, 1200);

// はじめは、その場で（少し先から鳴らす：組み立てているあいだに、鳴り始めの時刻をすぎない）→ 次からは、部品 1 つ
{
  const a = engine();
  assert.ok(a.playSE('spillDrop', { params: { n: 3, amt: 0.52 } }));
  assert.ok(count(a.voices[0]) > 1, 'はじめての音は、その場で組み立てる');
  assert.ok(a.voices[0].startAt >= a.ctx.currentTime + a.ctx.baseLatency, 'まとめて渡す長さより先から鳴らす');
  await settle(a);
  a.advance(1);
  assert.ok(a.playSE('spillDrop', { params: { n: 3, amt: 0.49 } }));   // 0.52 と 0.49 は、同じ札
  assert.equal(count(a.voices.at(-1)), 1, '2 回目からは、部品 1 つ');
  await settle(a);
  a.advance(1);
  a.playSE('spillDrop', { params: { n: 3, amt: 0.5 } });
  await settle(a);
  assert.equal(a.bake.stats().sounds, B.audio.bake.variants, '鳴るたびに作り足して、variants 通りまで');
  for (let i = 0; i < 5; i++) { a.advance(1); a.playSE('spillDrop', { params: { n: 3, amt: 0.5 } }); await settle(a); }
  assert.equal(a.bake.stats().sounds, B.audio.bake.variants, 'それより多くは作らない');
  // 録音の粒が読めたら、作り直す
  a.bake.clear();
  assert.equal(a.bake.stats().sounds, 0);
}
// 混んでいるとき：先に書き出してから鳴らす（その場で鳴らす部品は、liveMax をこえない）
{
  const a = engine({ liveMax: 20 });
  a.voices = [{ id: 'x', endAt: 99, sources: new Array(20).fill({ stop: noop }), voiceGain: node(), extra: [] }];
  assert.ok(a.playSE('spillDrop', { params: { n: 3 } }), '鳴らすことにした（あとで鳴る）');
  assert.equal(a.voices.length, 1, 'まだ鳴っていない');
  for (let i = 0; i < 200 && a.voices.length < 2; i++) await new Promise((r) => setTimeout(r, 2));
  assert.equal(count(a.voices[1]), 1, '書き出せたら、部品 1 つで鳴る');
  assert.equal(a.deferring.get('spillDrop'), 0, '待っている数は、もとに戻る');
}
// 書き出せない環境・書き出しに失敗した音は、これまでどおり、その場で鳴る（黙らない）
{
  const a = engine({ liveMax: 0 });
  const real = FakeOffline.prototype.startRendering;
  FakeOffline.prototype.startRendering = async () => { throw new Error('だめ'); };
  a.playSE('thud');
  for (let i = 0; i < 200 && a.voices.length < 1; i++) await new Promise((r) => setTimeout(r, 2));
  assert.equal(a.voices.length, 1, '失敗しても鳴る');
  FakeOffline.prototype.startRendering = real;
  const b = engine({ enabled: false });
  b.playSE('thud');
  b.advance(1);
  b.playSE('thud');
  assert.ok(count(b.voices[1]) >= 1 && b.bake.stats().keys === 0, 'enabled: false で、前の鳴らし方');
}
// 合計の上限：こえたら、長く鳴っていない音から捨てる
{
  const eng = { B: { audio: { bake: { ...B.audio.bake, maxSec: 3.1, variants: 1 } } }, ctx: { ...nodes, sampleRate: SR, currentTime: 0 } };
  const bk = createSeBake(eng, ({ sources }) => { sources.push(1); return { end: 1, fixed: false }; });
  for (const id of ['a', 'b', 'c']) await bk.now(id, {});
  assert.ok(bk.take('a', {}), 'a を、いま鳴らした');
  await bk.now('d', {});
  assert.ok(bk.stats().sec <= 3, `合計 ${bk.stats().sec} 秒`);
  assert.equal(bk.take('b', {}), null, 'いちばん長く鳴っていない b が消える');
  assert.ok(bk.take('a', {}) && bk.take('d', {}));
}
// 動かさない音の定位：部品が少ない。正面の音は、時間差や影のフィルタを作らない
{
  const ctx = { ...nodes, currentTime: 0 };
  const C = B.spatial.ear3d;
  for (const pos of [{ pan: 0, dist: 1 }, { pan: 1, near: 1, dist: 1 }, { pan: -0.7, dist: 4, vertical: -1 }]) {
    const full = buildEarChain(ctx, node(), node(), pos, C);
    const still = buildEarChain(ctx, node(), node(), pos, C, { moving: false });
    assert.ok(still.nodes.length < full.nodes.length, `${JSON.stringify(pos)}：${full.nodes.length} → ${still.nodes.length}`);
    assert.equal(still.reverbMul, full.reverbMul);
    assert.deepEqual(still.params, earParams(pos, C));
  }
  assert.ok(buildEarChain(ctx, node(), node(), { pan: 0, dist: 1 }, C, { moving: false }).nodes.length <= 6);
}
// BGM：aheadSec 先まで予約する。間に合わなかった分は、鳴らさずに飛ばして、拍はずらさない
{
  let t = 0;
  const audio = { ctx: { ...nodes, sampleRate: SR, get currentTime() { return t; } }, bgmBus: node() };
  const bgm = new BgmPlayer({ audio, B });
  const got = [];
  bgm.playStep = (_e, step, at) => got.push([step, at]);
  const sps = 0.2;
  bgm.current = { id: 'x', synth: { nextStep: 0.1, step: 0, sps } };
  for (let i = 0; i < 10; i++) { bgm.schedule(); t += 0.1; }
  assert.ok(got.at(-1)[1] >= t - 0.1 + B.bgm.aheadSec - sps, `${B.bgm.aheadSec} 秒先まで予約している`);
  const n = got.length;
  t += 3;   // 画面の処理が、3 秒止まった
  bgm.schedule();
  const after = got.slice(n);
  assert.ok(after.length > 0 && after.every(([, at]) => at >= t), 'すぎた音を、まとめて鳴らさない');
  for (const [step, at] of got) assert.ok(Math.abs(at - (0.1 + step * sps)) < 1e-6, '拍は、ずれない');
}
// 音のファイルの一覧：テスト（vite を通らない）では無いので、これまでどおり、たずねて回る。vite.config.js は、フォルダを見て作る
assert.equal(hasAudioFile('se', 'なんでも.ogg'), true);
assert.match(fs.readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8'), /__AUDIO_FILES__/);
assert.ok(rendered > 0 && sourcesMade > 0);
console.log('test-se-bake: ok');
