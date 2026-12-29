// File: tools/test-se-materials.mjs
// 効果音の材料（本物の録音。2026-12-29。docs/se-master.md「本物の録音」）：表・ファイル・出典のそろい、つなげて鳴らす clip、状態異常ごとの音
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { GRAIN_POOLS, MATERIAL_IDS, buildGrainBank, clip } from '../src/core/grainBank.js';
import { SYNTH } from '../src/core/audio.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { STATUSES } from '../src/data/conditioning.js';
import { SE_CUTS, SE_WHERE, seCreditText } from './ambience-sources.mjs';

// ---- 表・ファイル・出典 ----
assert.deepEqual([...MATERIAL_IDS].sort(), SE_CUTS.map((c) => c.id).sort(), '切り出した材料と、使う材料が同じ');
let bytes = 0;
for (const id of MATERIAL_IDS) { const f = `public/assets/se/${id}.ogg`; assert.ok(fs.existsSync(f), `${f} が無い（node tools/ambience-build.mjs --se）`); bytes += fs.statSync(f).size; assert.ok(!SE_TABLE[id], `${id} は、材料だけ（表には入れない）`); }
assert.ok(bytes < 1e6, `材料の大きさ（${bytes}）`);
for (const c of SE_CUTS) assert.ok(/CC0|Public Domain/.test(SE_WHERE[c.src]?.lic ?? ''), `${c.id}：ライセンス`);
assert.ok(fs.readFileSync('public/assets/CREDITS.md', 'utf8').includes(seCreditText().trim()), '出典の一覧（node tools/ambience-build.mjs --se --credits）');
assert.match(fs.readFileSync('src/core/audio.js', 'utf8'), /MATERIAL_IDS\]\.map\(\(id\) => this\.loadFile/, '材料を読みこむ');

// ---- にせの音の台：鳴らした録音と、音量の動きを記録する ----
const SR = 48000;
const tape = (sec) => { const d = Float32Array.from({ length: SR * sec }, (_, i) => 0.3 * Math.sin(i / 20)); return { sampleRate: SR, length: d.length, duration: sec, getChannelData: () => d }; };
const LEN = { matSuck3: 4.1, matCloth: 6.4, matGurgle: 8, matBubble: 5.6 };
const bank = buildGrainBank(new Map(Object.values(GRAIN_POOLS).flat().map((id) => [id, tape(LEN[id] ?? 0.7)])));
function rigOf(params = {}, grains = bank) {
  const log = [], param = (o, k) => ({ value: 0, setValueAtTime: (v, t) => { (o[k] ??= []).push([t, v]); }, linearRampToValueAtTime: (v, t) => { (o[k] ??= []).push([t, v]); }, exponentialRampToValueAtTime: (v, t) => { (o[k] ??= []).push([t, v]); }, setTargetAtTime() {}, setValueCurveAtTime() {}, cancelScheduledValues() {} });
  const make = (kind) => () => { const o = { kind, to: [] }; for (const k of ['gain', 'frequency', 'Q', 'detune', 'pan', 'playbackRate', 'delayTime']) Object.defineProperty(o, k, { value: param(o, '_' + k) }); o.connect = (x) => { o.to.push(x); return x; }; o.disconnect = () => {}; o.start = (t, off = 0) => { o.t = t; o.off = off; }; o.stop = (t) => { o.end = t; }; log.push(o); return o; };
  const ctx = { currentTime: 0, sampleRate: SR };
  for (const [n, k] of [['createOscillator', 'osc'], ['createGain', 'gain'], ['createBiquadFilter', 'filter'], ['createBufferSource', 'buffer'], ['createStereoPanner', 'pan'], ['createDelay', 'delay'], ['createWaveShaper', 'shape']]) ctx[n] = make(k);
  ctx.createBuffer = () => tape(0.1);
  return { rig: { ctx, out: make('out')(), t0: 1, rate: 1, noiseBuffer: tape(1), sources: [], end: 0, params, grains }, log };
}

// ---- clip：録音の長さをこえない・無音から始まって無音で終わる・材料が無ければ鳴らさない ----
{
  const { rig, log } = rigOf();
  const L = clip(rig, { src: 'drinkLong', start: 0.2, dur: 9, from: 0.5, rate: 0.8, rateTo: 1.2, gain: 0.2, lp: 900, lpTo: 3000, pan: 0.5 });
  const s = log.find((o) => o.kind === 'buffer'), g = log.find((o) => o.kind === 'gain')._gain;
  assert.ok(L > 3 && L * 1.0 + s.off <= 4.1, `録音の中におさまる（${L}）`);
  assert.ok(s.end >= s.t + L && Math.abs(s.t - 1.2) < 1e-9);
  assert.equal(g[0][1], 0); assert.equal(g.at(-1)[1], 0); assert.ok(rig.end >= 0.2 + L);
  assert.equal(clip(rigOf({}, null).rig, { src: 'heart' }), 0, '材料が無ければ 0');
}

// ---- 状態異常は、10 種類とも別の音。どれも本物の録音が入り、録音が無くても鳴る ----
const shape = (id, grains = bank) => { const { rig, log } = rigOf({ id }, grains); SYNTH.statusAfflict(rig); assert.ok(rig.sources.length > 0 && rig.end > 0.3 && rig.end < 1.6, `${id}（${rig.end}）`); return log.filter((o) => o.kind === 'buffer').length + ':' + rig.end.toFixed(2) + ':' + rig.sources.length; };
const shapes = new Set(Object.keys(STATUSES).map((id) => shape(id)));
assert.ok(shapes.size >= 8, `状態ごとの音（${[...shapes]}）`);
for (const id of Object.keys(STATUSES)) shape(id, null);
assert.match(fs.readFileSync('src/battle/enemy/push.js', 'utf8'), /'statusAfflict'[^\n]*params: \{ id: ev\.id \}/, '付いた状態を渡す');

// ---- 魅了・ドレインの音は、つなげた録音を芯に。部品の数が、増えすぎない ----
for (const [id, params, max] of [['skillAura', { m: 'charm', k: 1 }, 45], ['skillAura', { m: 'drain', k: 1 }, 60], ['skillAura', { m: 'ult', k: 1 }, 75], ['charmSink', { k: 1 }, 35], ['drainFill', { k: 1 }, 55], ['levelDown', { levels: 1 }, 90], ['megaDrain', {}, 190], ['demonSteal', {}, 45], ['lowMpHeartbeat', {}, 6]]) {
  const { rig, log } = rigOf(params); SYNTH[SE_TABLE[id].synth](rig);
  assert.ok(log.some((o) => o.kind === 'buffer' && bankHas(o)), `${id}：本物の録音`);
  assert.ok(rig.sources.length <= max, `${id}：部品 ${rig.sources.length}`);
}
function bankHas(o) { return o.buffer && o.buffer.duration !== 1; }
console.log(`効果音の材料 ok（${MATERIAL_IDS.length} 本・${Math.round(bytes / 1024)} KB・状態異常 ${Object.keys(STATUSES).length} 種）`);
