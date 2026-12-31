// File: tools/test-se-level.mjs
// 2026-12-22：効果音の大きさをそろえる倍率（data/seTrim.js・tools/se-level.mjs の targetOf・core/audio.js の playSE）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { AudioEngine } from '../src/core/audio.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { SE_TRIM, SE_LOW } from '../src/data/seTrim.js';
import { KISS_SE } from '../src/data/kissSounds.js';
import { targetOf } from './se-level.mjs';

for (const [id, k] of Object.entries(SE_TRIM)) {
  assert.ok(SE_TABLE[id], `${id}：表にある音`);
  assert.ok(k > 0.35 && k < 2.6, `${id}：倍率が極端でない（${k}）`);
  assert.ok(!/^(step[A-Z]|amb[A-Z]|footstep$|heelStep$)/.test(id), `${id}：足音・環境音は、わざと小さいので、さわらない`);
}
for (const id of KISS_SE) assert.ok(!SE_TRIM[id], `${id}：キスの音は、わざと大きくしてあるので、さわらない`);
// 決まり：順番が入れかわらない（大きい音は、そろえたあとも大きい）・山場は、ふつうの音より大きく残る・主人公の攻撃は前へ
for (const len of [0.2, 1]) for (let d = -50; d < -5; d++) assert.ok(targetOf('x', d + 1, len) >= targetOf('x', d, len), `${d} dB：大小が逆にならない`);
assert.ok(targetOf('climaxStart', -11, 1.5) > targetOf('hipBounce', -11, 0.2) + 3, '山場の音は、よく鳴る短い音より大きい');
assert.ok(targetOf('hitBody', -28, 0.06) > -28 + 3, '主人公の当たりは、前へ');
assert.ok(targetOf('hs_hakkei', -16, 0.3) >= -18, '主人公のスキルは、上げすぎない・下げすぎない');
assert.equal(targetOf('stepStone', -44, 0.03), -44, '足音は、そのまま');
for (const d of [-30, -20, -10]) assert.equal(targetOf('drainTake', d, 1), d, '吸われる音は、大きさの段（小＜中＜大＜特大）を残すため、そのまま');

// playSE：倍率が掛かる。balance の audio.seTrim: false で、前の大きさ
globalThis.window ??= { setTimeout: () => 0, clearTimeout: () => {} };
const level = (id, seTrim) => {
  const gains = [];
  const any = () => {};
  const param = () => new Proxy({ value: 0 }, { get: (o, k) => (k in o ? o[k] : any), set: (o, k, v) => { o[k] = v; return true; } });
  const node = () => new Proxy({ connect: (x) => x, gain: param(), frequency: param(), detune: param(), Q: param(), pan: param(), playbackRate: param() }, { get: (o, k) => (k in o ? o[k] : any), set: (o, k, v) => { o[k] = v; return true; } });
  const a = new AudioEngine({ ...B, audio: { ...B.audio, seTrim } });
  a.ctx = { state: 'running', sampleRate: 8000, currentTime: 0, createGain: () => { const n = node(); gains.push(n); return n; },
    createBiquadFilter: node, createStereoPanner: node, createOscillator: node, createBufferSource: node, createWaveShaper: node, createBuffer: (c, l) => ({ duration: l / 8000, getChannelData: () => new Float32Array(l) }) };
  a.seBus = node(); a.clearBus = node(); a.noiseBuffer = a.ctx.createBuffer(1, 8000); a.synthWin = Infinity; a.synthMs = -Infinity;
  assert.ok(a.playSE(id, { exact: true }), `${id} が鳴る`);
  return gains[0].gain.value;
};
for (const id of ['hipBounce', 'hitBody', 'climaxStart']) {
  assert.ok(Math.abs(level(id, true) / level(id, false) - SE_TRIM[id]) < 1e-6, `${id}：倍率が掛かる`);
  assert.equal(level(id, false), SE_TABLE[id].gain, `${id}：切ると、前の大きさ`);
}
assert.equal(B.audio.seTrim, true, 'ふだんは入っている');

// 低音の譲り合い（2026-12-22。SE_LOW・AudioEngine.yieldLow）
for (const [id, [power, sec]] of Object.entries(SE_LOW)) {
  assert.ok(SE_TABLE[id], `${id}：表にある音`);
  assert.ok(power < 0 && power > -30 && sec > 0 && sec <= 5, `${id}：低い音の大きさと、響いている秒数（${power}・${sec}）`);
  assert.ok(!KISS_SE.has(id) && !/^(step[A-Z]|amb[A-Z]|footstep$|heelStep$)/.test(id), `${id}：キス・足音・環境音は、さわらない`);
}
for (const id of ['hitBody', 'killBlow', 'bindHeavy', 'climaxStart']) assert.ok(SE_LOW[id], `${id}：低い音が効いている`);
assert.ok(SE_LOW.climaxStart[0] > SE_LOW.bindHeavy[0], '山場のほうが強い');
const Y = B.audio.lowYield;
assert.ok(Y.enabled && Y.db < 0, 'ふだんは入っている');
const engine = new AudioEngine(B);
const voice = (power, end) => {
  const log = [];
  return { log, low: { power, end, until: 0, gain: { cancelScheduledValues: (t) => log.push(['cancel', t]), setValueAtTime: (v, t) => log.push(['set', v, t]), setTargetAtTime: (v, t) => log.push(['to', v, t]) } } };
};
const dipped = (v) => v.log.some((e) => e[0] !== 'cancel' && e[1] === Y.db);
const back = (v) => v.log.filter((e) => e[0] === 'to' && e[1] === 0).at(-1)?.[2];
const run = (old, fresh, now = 1) => { engine.voices = old; engine.yieldLow(fresh, now); };
{ const a = voice(-22, 1.6), b = voice(-18, 1.3); run([a], b); assert.ok(dipped(a) && !dipped(b), 'あとから強い音：前の音が譲る'); assert.equal(back(a), 1.3, '強い音の低音が消えたら戻る'); }
{ const a = voice(-16, 9), b = voice(-22, 1.3); run([a], b); assert.ok(!dipped(a) && dipped(b), '弱い音が、譲る'); assert.equal(back(b), 1 + Y.holdSec, '長い音でも、holdSec で戻る'); assert.equal(b.log.find((e) => e[1] === Y.db)[0], 'set', '鳴り始めから下がっている'); }
{ const a = voice(-20, 2), b = voice(-20, 2); run([a], b); assert.ok(dipped(a) && !dipped(b), '同じ強さなら、新しいほうを聞かせる'); }
{ const a = voice(-10, 0.9), b = voice(-22, 1.3); run([a], b); assert.ok(!dipped(a) && !dipped(b), '低い音がもう消えた音には、譲らない'); }
{ const a = voice(-22, 2), c = voice(-24, 2), b = voice(-18, 1.4); run([a, {}, c], b); assert.ok(dipped(a) && dipped(c) && !dipped(b), 'いちばん強い 1 つだけが残る（低い音の無い声は、とばす）'); }
{ const a = voice(-22, 3); run([a], voice(-18, 1.4)); run([a], voice(-18, 1.25), 1.1); assert.equal(back(a), 1.4, '重ねて譲っても、早く戻らない'); }
console.log(`OK: 効果音の大きさ（${Object.keys(SE_TRIM).length} 音をそろえる・${Object.keys(SE_LOW).length} 音が低音を譲り合う）`);
