// File: tools/test-drain-sound.mjs
// 吸われる音（2026-12-31。docs/se-master.md「ドレイン：3 つの役」）
//   順番：① 吸い上げ → ② その子に届く → ③ 主人公が失う。1 つずつ・時刻が重ならない・帯が分かれている・大きさの段が 小＜中＜大＜特大
//   続けて吸われると深くなる・絶頂の拍と敗北では、同じ役を 2 つ鳴らさない・主役のあいだ、ほかの音がよける（キスと画面の音は、そのまま）
//   利用者が聞き比べで決めたこと：吸い付きは、いまの「ぐにっ」（expSquish）のまま・新しい音に、息・布の擦れ・風を入れない・長い吸い上げは、高い所を切る・失う側は、沈む鐘を 1 音だけ
//   素質の音・場面の音の、表のそろい
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { B } from '../src/data/balance.js';
import { SYNTH } from '../src/core/audio.js';
import { GRAIN_POOLS, buildGrainBank } from '../src/core/grainBank.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { KISS_SE } from '../src/data/kissSounds.js';
import { DRAIN_LEN, DRAIN_ROLE, drainTier, pullLen } from '../src/data/drainSounds.js';
import { SE_LEAD, SE_SMALL, seRank } from '../src/data/seFocus.js';
import { seFocusMethods } from '../src/core/seFocus.js';
import { TALENTS } from '../src/data/girlTalents.js';
import { DOMAIN_TRAITS } from '../src/data/girlDomains.js';
import { TALENT_SYNTH } from '../src/core/synth/talents.js';
import { SCENE_SYNTH } from '../src/core/synth/scenes.js';
import { DRAIN_SYNTH } from '../src/core/drainSynth.js';
import { WEB_DRAIN_SYNTH } from '../src/core/webDrainSynth.js';
import { DrainAudio } from '../src/ui/drainAudio.js';
import { installGameAudio } from '../src/ui/gameAudio.js';
import { createDefaultSave, newRunHero } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

const D = B.audio.drain, F = B.audio.focus, LV = 9999;

// ================= 順番（にせの時計で、ui/drainAudio.js を動かす） =================
const girl = { speciesId: 'kissDevil' };
/** list：[秒, 知らせ]（mana：魔力の割合／gate：ほかの所の音／nobody：吸った子が分からない／claim：あとから、その子の分だと分かる） */
function play(list, sec = 9, cfg = B) {
  let t = 0, seq = 0;
  const q = [], out = [];
  const at = (s, fn) => q.push([s, seq++, fn]);
  const d = new DrainAudio({ B: cfg, play: (id, o) => out.push({ t, id, ...o }), later: (s, fn) => (s > 0 ? at(t + s, fn) : fn()), now: () => t, where: () => ({ pan: 0.4, dist: 5, near: 0, behind: true }) });
  for (const [s, x] of list) at(s, () => {
    if (x.mana != null) d.mana(girl, x.mana);
    else if (x.gate) { const k = d.gate(x.gate); if (k > 0) out.push({ t, id: x.gate, gain: k }); }
    else if (x.claim) d.claim(girl, 'bust');
    else { d.drained(x); if (!x.nobody) d.taker(girl); }
  });
  while (q.length) {
    q.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const [s, , fn] = q.shift();
    if (s > sec) break;
    t = s;
    fn();
  }
  return out;
}
const drain = (levels, o = {}) => ({ levelsLost: levels, level: LV - levels, attr: 'mouth', ...o });
const ids = (r) => r.map((x) => x.id);
const TIERS = [0.001, 0.005, 0.02, 0.1].map((r) => drain(Math.round(LV * r)));

// ---- 1 回のドレイン：3 つの役が 1 回ずつ。前の役が終わってから、つぎの役 ----
const runs = TIERS.map((x) => play([[0, x]]));
runs.forEach((r, s) => {
  assert.deepEqual(ids(r), ['drainPull', 'drainTake', 'drainLose'], `段 ${s}：役は 3 つだけ・この順`);
  for (const x of r) assert.equal(x.params.s, s, `段 ${s}：3 つとも、同じ大きさの段`);
  const [pull, take, lose] = r;
  assert.ok(pull.t + pullLen(s, 0) * 0.95 <= take.t + 0.02, `段 ${s}：吸い上げが終わってから、ごくっ（${pull.t}＋${pullLen(s, 0)} → ${take.t}）`);
  assert.ok(take.t + DRAIN_LEN.take[s] <= lose.t + 1e-6, `段 ${s}：届いてから、しぼむ`);
  assert.equal(take.behind, false, 'その子の音は、こもらせない');
  assert.ok(take.dist <= 2 && take.near >= 0.25, '遠くの子が吸っても、はっきり届く');
  assert.ok(lose.dry && lose.pan == null, '主人公の側は、まん中で、響かない');
});
for (const role of ['pull', 'take', 'lose']) {
  for (let s = 1; s < 4; s++) {
    assert.ok(DRAIN_LEN[role][s] > DRAIN_LEN[role][s - 1], `${role}：大きいほど長い`);
    assert.ok(D.gain[role][s] > D.gain[role][s - 1], `${role}：大きいほど大きい`);
  }
}
assert.ok(runs.at(-1).at(-1).t + DRAIN_LEN.lose[3] < 5 && DRAIN_LEN.lose[3] <= 2.5, 'たくさん下がっても、こぼれ落ちるのは 2.5 秒まで');

// ---- 大きさの段：いまのレベルに対する割合。1 段だけなら、レベルが低くても特大にしない ----
assert.deepEqual([0, 0.001, 0.004, 0.02, 0.1].map((r) => drainTier(Math.round(LV * r), LV, D)), [0, 0, 1, 2, 3]);
assert.equal(drainTier(1, 3, D), D.oneLevelMax);
assert.equal(drainTier(2, 10, D), 3);
assert.deepEqual(ids(play([[0, drain(0)]])), ['drainPull', 'drainTake'], 'レベルが下がらなければ、③は無し');

// ---- 続けて吸われる：①だけが、だんだん深く。つぎが来なくなったら、②と③を 1 回ずつ ----
{
  const r = play([0, 0.27, 0.54, 0.81, 1.08].map((t) => [t, drain(10)]));
  const pulls = r.filter((x) => x.id === 'drainPull');
  assert.ok(pulls.length >= 3, '続けて吸われているのが、分かる');
  for (let i = 1; i < pulls.length; i++) assert.ok(pulls[i].params.n > pulls[i - 1].params.n || pulls[i].params.n === 3, '同じ音のくり返しにしない（だんだん深く）');
  assert.equal(r.filter((x) => x.id === 'drainTake').length, 1);
  assert.equal(r.filter((x) => x.id === 'drainLose').length, 1);
  assert.ok(r.findIndex((x) => x.id === 'drainTake') > ids(r).lastIndexOf('drainPull'), '②は、①がぜんぶ終わってから');
  assert.ok(r.at(-1).params.s >= 1, '小さく何度も吸われた分は、合わせた大きさで飲みこまれる');
}
{   // 拘束の中：0.4 秒ごとに、長く続く → くり返しても、いちばん深い所で頭打ち・ときどき飲みこむ・詰まらない
  const r = play(Array.from({ length: 20 }, (_, i) => [0.4 * i, drain(0)]));
  const pulls = r.filter((x) => x.id === 'drainPull'), takes = r.filter((x) => x.id === 'drainTake');
  assert.equal(Math.max(...pulls.map((x) => x.params.n)), 3);
  assert.ok(takes.length >= 2 && takes.length <= 6, `飲みこむのは、ときどき（${takes.length} 回）`);
  for (const k of takes) {
    const p = pulls.filter((x) => x.t < k.t).at(-1);
    assert.ok(p.t + pullLen(p.params.s, p.params.n) * 0.95 <= k.t + 0.02, `②は、いつも①が終わってから（${p.t.toFixed(2)} → ${k.t.toFixed(2)}）`);
  }
  const roles = r.filter((x) => x.id !== 'expSquish');
  for (let i = 1; i < roles.length; i++) assert.ok(roles[i].t - roles[i - 1].t >= 0.1, `2 つの役が、同じ瞬間に鳴らない（${roles[i - 1].id} → ${roles[i].id} ${(roles[i].t - roles[i - 1].t).toFixed(2)} 秒）`);
}
{   // 間隔は、いまの「ぐにっ、ぐにっ」のまま：吸われるたびに鳴る（②③の最中・吸いっぱなしの最中は、いまの「ぐにっ」だけ）
  assert.equal(D.pullGapSec, 0.12, '前からの「ぐにっ」の最短の間');
  const hits = Array.from({ length: 12 }, (_, i) => 0.25 * i), r = play(hits.map((t) => [t, drain(8, { soft: 0.52 })]));
  const each = r.filter((x) => x.id === 'drainPull' || x.id === 'expSquish');
  assert.ok(each.length >= hits.length - 2, `吸われた回数だけ、聞こえる（${each.length} / ${hits.length}）`);
  assert.ok(each.some((x) => x.id === 'expSquish') && each.some((x) => x.id === 'drainPull'));
  for (const x of each) assert.ok([0, 1 / 3, 2 / 3, 1].includes(x.params.soft), '柔らかさも渡す（4 通りにまとめて）');
}

// ---- 吸った子が得た分まで、同じ瞬間にもう一度減る（battle/combatBind.js の loseMatchedExp）：1 回のドレインとして、①も②③と同じ大きさ ----
{
  const twin = (levels) => ({ ...drain(levels, { quiet: true }), nobody: true });
  const r = play([[0, drain(200)], [0, twin(203)]]);
  assert.deepEqual(r.map((x) => [x.id, x.params.s]), [['drainPull', 3], ['drainTake', 3], ['drainLose', 3]], '合わせて 4% をこえたら、3 つとも特大');
  assert.ok(r[0].t + pullLen(3, 0) * 0.95 <= r[1].t + 0.02, '大きくなった①が、終わってから');
  const many = play([0, 0.3, 0.6].flatMap((t) => [[t, drain(5)], [t, twin(5)]])).filter((x) => x.id === 'drainPull');
  assert.deepEqual(many.map((x) => x.params.n), [0, 1, 2], '深まりは、1 回ずつ');
}
// ---- 音を立てない減り：鳴らない。あとから、その子が吸った分だと分かったら、①から ----
assert.deepEqual(play([[0, drain(0, { quiet: true })]]), []);
assert.equal(ids(play([[0, drain(3, { quiet: true, nobody: true })], [0.01, { claim: true }]]))[0], 'drainPull');

// ---- 絶頂：拍では①を鳴らさない（部位ごとの吸い上げ climaxDrain〜 が①・射精音の録音が③）。瞬間の大きな吸い上げは、録音が引いてから飲みこむ ----
{
  const beat = play(Array.from({ length: 8 }, (_, i) => [0.4 * i, drain(12, { climax: true })]));
  assert.ok(!ids(beat).includes('drainPull') && !ids(beat).includes('drainLose'));
  assert.ok(beat.filter((x) => x.id === 'drainTake').length <= 2, '拍ごとに飲みこまない');
  for (const scene of ['start', 'deep', 'final']) {
    const r = play([[0, drain(60, { climax: true, scene })]]);
    assert.deepEqual(ids(r), ['drainPull', 'drainTake', ...(scene === 'final' ? ['drainLose'] : [])], `${scene}：拍が続くあいだの③は、射精音の録音`);
    assert.equal(r[0].params.c, 1, '射精音の録音の高さを、あける');
    assert.ok(r[0].params.s >= 2 && r[1].t >= D.scene[scene].wait - 1e-6, `${scene}：見せ場は、大きく・待ってから`);
  }
  // 大きなドレインの最中は、技や拍の「吸う音」を重ねない
  assert.deepEqual(ids(play([[0, drain(1000)], [0.1, { gate: 'climaxDrainSuck' }], [0.1, { gate: 'bindSuck' }], [0.1, { gate: 'suctionSwell' }], [0.1, { gate: 'heartBurst' }]])).filter((x) => !DRAIN_ROLE[x]), ['heartBurst']);
  assert.deepEqual(ids(play([[0, drain(10)], [0.1, { gate: 'expLeak' }], [5, { gate: 'expLeak' }]])).filter((x) => x === 'expLeak').length, 1, '吸われている最中は、漏れる音を重ねない');
  assert.ok(ids(play([[0, { gate: 'climaxDrainSuck' }], [0.1, { gate: 'bindSuck' }]])).length === 2, 'ふだんは、そのまま鳴る');
  assert.deepEqual(ids(play([[0, drain(50)], [0.45, { gate: 'bindSuck' }], [0.7, { gate: 'suctionSwell' }], [4, { gate: 'bindSuck' }]])), ['drainPull', 'drainTake', 'drainLose', 'bindSuck'], '技の側の吸う音は、ひと続きが終わってから');
}
{   // どっと吸う奥義の「ごくっ、ごくっ」（megaDrain）：②と二重にしない。②と③が「大」になる
  const r = play([[0, drain(10)], [0.2, { gate: 'megaDrain' }], [5, { gate: 'megaDrain' }]]);
  assert.deepEqual(r.map((x) => [x.id, x.params?.s]), [['drainPull', 0], ['drainTake', 2], ['drainLose', 2], ['megaDrain', undefined]], '吸われていないときは、そのまま鳴る');
}
{   // 量が少なくても、長く吸ったあとは、しっかり飲みこむ
  const r = play(Array.from({ length: D.longHits }, (_, i) => [0.25 * i, drain(0)])).filter((x) => x.id === 'drainTake');
  assert.deepEqual(r.map((x) => x.params.s), [1]);
}
// ---- 敗北：最後の一声（この中に、3 つの役が入っている）が鳴ったら、ひと続きは打ち切り ----
assert.deepEqual(ids(play([[0, drain(1, { level: 1 })], [0.005, { gate: 'drainLast' }], [0.4, drain(0)]])), ['drainLast']);
assert.deepEqual(ids(play([[0, { gate: 'drainLast' }], [0.3, { gate: 'temptPrelude' }], [1.2, { gate: 'drainPull' }], [1.4, { gate: 'ultimateCharge' }], [2.07, { gate: 'lowMpHeartbeat' }], [3.2, { gate: 'drainPull' }]])), ['drainLast', 'drainPull'], '静けさと「ごくん」に、ほかの音を重ねない');
// ---- 魔力：1 つだけ・詰めて鳴らさない・多いほど段が上がる ----
{
  const r = play([[0, { mana: 0.05 }], [0.1, { mana: 0.05 }], [1, { mana: 0.15 }], [2, { mana: 0.5 }]]);
  assert.deepEqual(r.map((x) => [x.id, x.params.k]), [['manaPull', 0], ['manaPull', 1], ['manaPull', 3]]);
}
// ---- 蜜室の中：部屋も、いっしょに飲む（音は足さず、②に低い残りが付くだけ） ----
{
  const r = play([[0, drain(50, { room: 2 })]]);
  assert.deepEqual(ids(r), ['drainPull', 'drainTake', 'drainLose']);
  assert.equal(r[1].params.r, 1);
}
{   // 沈む鐘は、いつも 1 つ
  const big = (r) => r.find((x) => x.id === 'drainLose').params;
  assert.deepEqual(big(play([[0, drain(1000)], [0.2, { gate: 'webWither' }]])), { s: 3, mute: 1 }, 'ノードを失った鐘が鳴る所では、③の鐘は休む');
  assert.deepEqual(big(play([[0, drain(1000)]])), { s: 3 });
}
// ---- ノードを吸われている最中（webFeast・webWither に、3 つの役が入っている）：小さな吸い取りは「ぐにっ」だけ。大きいドレインは、いつもどおり ----
{
  const small = play([[0, { gate: 'webFeast' }], [0.3, drain(20)], [0.6, drain(20)], [0.9, drain(20)]]);
  assert.deepEqual([...new Set(ids(small))], ['webFeast', 'expSquish'], '小さな吸い取りの②③は、ノードの音にまかせる');
  assert.equal(ids(small).filter((x) => x === 'expSquish').length, 3, '吸われた回数は、そのまま聞こえる');
  assert.deepEqual(ids(play([[0, { gate: 'webFeast' }], [0.3, drain(1000)]])).slice(1), ['drainPull', 'drainTake', 'drainLose'], '大きいドレインは、休ませない');
  assert.deepEqual(ids(play([[0, { gate: 'webFeast' }], [2.2, drain(50)]])).slice(1), ['drainPull', 'drainTake', 'drainLose'], '言いきったあとは、もとどおり');
}
assert.deepEqual(play([[0, drain(50)]], 9, { ...B, audio: { ...B.audio, drain: { ...D, enabled: false } } }), [], '切れる');

// ================= 音（にせの音の台で、つないだ先をたどる） =================
const SR = 48000;
const tape = (sec) => { const d = Float32Array.from({ length: Math.round(SR * sec) }, (_, i) => 0.3 * Math.sin(i / 20)); return { sampleRate: SR, length: d.length, duration: sec, getChannelData: () => d }; };
const bank = buildGrainBank(new Map(Object.values(GRAIN_POOLS).flat().map((id) => [id, tape(/Bell/.test(id) ? 3.4 : /Suck3|Cloth|Gurgle|Bubble/.test(id) ? 4.1 : 0.9)])));
/** grains：録音の部品（null：読めていないとき。合成だけの、代わりの音） */
function render(synth, params, grains = bank) {
  const made = [];
  const param = () => { const p = { value: 0, last: 0, setValueAtTime(v) { p.last = v; if (!p.value) p.value = v; }, linearRampToValueAtTime(v) { p.last = v; }, exponentialRampToValueAtTime(v) { p.last = v; }, setTargetAtTime() {}, setValueCurveAtTime() {}, cancelScheduledValues() {} }; return p; };
  const make = (kind) => () => { const o = { kind, to: [], gain: param(), frequency: param(), detune: param(), Q: param(), pan: param(), playbackRate: param(), delayTime: param(), connect: (x) => { o.to.push(x); return x; }, disconnect() {}, start(t) { o.t = t; }, stop(t) { o.end = t; } }; made.push(o); return o; };
  const ctx = { currentTime: 0, sampleRate: SR, createBuffer: (c, l) => tape(l / SR), createPeriodicWave: () => ({}) };
  for (const [n, k] of [['createOscillator', 'osc'], ['createGain', 'gain'], ['createBiquadFilter', 'filter'], ['createBufferSource', 'buffer'], ['createStereoPanner', 'pan'], ['createDelay', 'delay'], ['createWaveShaper', 'shape'], ['createConvolver', 'conv']]) ctx[n] = make(k);
  const out = { kind: 'out', to: [] };
  const rig = { ctx, out, t0: 0, rate: 1, noiseBuffer: tape(1), sources: [], end: 0, params, grains };
  SYNTH[synth](rig);
  /** 出口までに通る、低域カット（Hz）のいちばん高いもの */
  const cut = (node) => {
    let best = 0;
    for (const n of node.to) best = Math.max(best, n.kind === 'filter' && n.type === 'highpass' ? n.frequency.value : 0, n.to ? cut(n) : 0);
    return best;
  };
  /** 出口までに通る、高域カット（Hz。動くときは終わりの高さ）のいちばん低いもの */
  const top = (node) => {
    let best = Infinity;
    for (const n of node.to) best = Math.min(best, n.kind === 'filter' && n.type === 'lowpass' ? Math.max(n.frequency.value, n.frequency.last) : Infinity, n.to ? top(n) : Infinity);
    return best;
  };
  const heard = (n) => n === out || Boolean(n.to?.some(heard));   // ゆらぎ用の発振器は、音として出ない
  const src = made.filter((o) => (o.kind === 'osc' || o.kind === 'buffer') && o.t != null && heard(o));
  return { rig, src, cut, top, from: Math.min(...src.map((o) => o.t)), parts: rig.sources.length };
}
/** 乱数をそろえて、鳴らす（2 つの音の中身を比べるため） */
function seeded(fn) {
  const real = Math.random;
  let s = 7;
  Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647;
  try { return fn(); } finally { Math.random = real; }
}
const isOf = (o, ...srcs) => srcs.some((k) => bank[k].some((a) => a.buffer === o.buffer));
const PARTS = ['mouth', 'bust', 'hip', 'hand', 'foot', 'thigh', 'all'];
for (let s = 0; s < 4; s++) {
  const pull = render('drainPull', { s, a: 'mouth', n: 0 }), lose = render('drainLose', { s }), take = render('drainTake', { s, b: 1 });
  const under = render('drainPull', { s, a: 'mouth', n: 2, c: 1 });
  for (const o of under.src) assert.ok(under.cut(o) >= 230 && under.top(o) <= 1200, `絶頂の瞬間の①は、絶頂のうねりと、射精音の録音の、あいだを通る（段 ${s}）`);
  // ③：低い音は、大・特大で沈む鐘だけ。打つのは、ひとつの場面で 1 回だけ
  const bell = lose.src.filter((o) => isOf(o, 'bell'));
  assert.equal(bell.length > 0, s >= 2, `沈む鐘は、大きく失ったときだけ（段 ${s}）`);
  for (const o of lose.src) if (!bell.includes(o)) assert.ok(lose.cut(o) >= 450, `③の、鐘のほかの音は、高い所だけ（段 ${s}）`);
  assert.ok(!render('drainLose', { s, mute: 1 }).src.some((o) => isOf(o, 'bell')), '鐘を休ませられる');
  if (bell.length) { assert.equal(bell.length, 2, '打つ音はひとつ（もう 1 本は、同じ余韻の低い所だけ）'); assert.ok(bell[1].t > bell[0].t && bell[1].playbackRate.last < bell[1].playbackRate.value && bell[0].playbackRate.last < bell[0].playbackRate.value, '鐘は、低く沈んでいく'); }
  assert.ok(take.src.some((o) => o.kind === 'osc' && take.cut(o) === 0), '②は、低い所から鳴る');
  assert.ok(pull.rig.end <= pullLen(s, 0) + 0.4, `①は、②の前に終わる（余韻をいれて ${pull.rig.end.toFixed(2)} 秒）`);
  for (const [r, x] of [['①', pull], ['②', take], ['③', lose]]) assert.ok(x.parts > 0 && x.parts <= 60, `${r} 段 ${s}：部品 ${x.parts}`);
}
for (const [id, fn] of Object.entries({ ...DRAIN_SYNTH, ...TALENT_SYNTH, ...SCENE_SYNTH })) {
  assert.equal(SYNTH[id], fn, `${id}：ほかの合成に、上書きされていない`);
  const r = render(id, {});
  assert.ok(r.parts > 0 && r.parts <= (id === 'drainLast' ? 100 : 60) && r.rig.end > 0.1 && r.rig.end < (id === 'drainLast' ? 3 : 4), `${id}：部品 ${r.parts}・${r.rig.end.toFixed(2)} 秒`);
  assert.ok(render(id, {}, null).parts > 0, `${id}：録音が読めていなくても、鳴る`);
  assert.ok(Object.values(SE_TABLE).some((d) => d.synth === id), `${id}：表から使っている`);
}
// ---- ①は「いまの音が、強くなった」：吸い付きは、いまの「ぐにっ」（expSquish）そのまま。そのうしろの吸い上げは、丸く（高い所を切る） ----
for (const a of PARTS) for (const s of [0, 3]) for (const n of [0, 3]) {
  const now = seeded(() => render('expSquish', { attr: a, soft: 0.5, big: 0.3 })), pull = seeded(() => render('drainPull', { s, a, n }));
  const shape = (o) => [o.kind, +o.t.toFixed(4), o.type ?? '', +(o.frequency?.value ?? 0).toFixed(1), +(o.playbackRate?.value ?? 0).toFixed(3)];
  assert.deepEqual(pull.src.slice(0, now.src.length).map(shape), now.src.map(shape), `${a}：いまの「ぐにっ」が、そのまま入っている`);
  const behind = pull.src.slice(now.src.length);
  assert.ok(behind.some((o) => isOf(o, 'drink')) && behind.length >= 3, `${a}：うしろに、吸い上げ`);
  for (const o of behind) if (isOf(o, 'drink', 'gurgle', 'suck')) assert.ok(pull.top(o) <= 2200, `${a}：吸い上げは、高い所を切る（${pull.top(o)} Hz）`);
  assert.ok(pull.parts <= 70, `${a} 段 ${s} 深さ ${n}：部品 ${pull.parts}（「ぐにっ」だけで ${now.parts}）`);
}
assert.ok(render('drainPull', { s: 1, a: '知らない部位' }).parts > 0, '知らない部位でも鳴る');
// ---- 新しい音に、息・布の擦れ・風を入れない（利用者が聞き比べで決めた）。部品の名前も、録音も ----
{
  const cases = [
    ...PARTS.flatMap((a) => [0, 1, 2, 3].map((s) => ['drainPull', { s, a, n: s }])), ...[0, 1, 2, 3].flatMap((s) => [['drainTake', { s, b: s % 3 }], ['drainTake', { s, b: 1, r: 1 }], ['drainLose', { s }], ['manaPull', { k: s }]]), ['drainLast', { a: 'bust' }],
    ['webFeast', { k: 0 }], ['webFeast', { k: 1, more: true, core: true }], ['webFeast', { done: true }], ['webFeast', { taken: true }], ['webWither', {}], ['webWither', { core: true }],
    ...Object.keys({ ...TALENT_SYNTH, ...SCENE_SYNTH }).map((id) => [id, {}])
  ];
  for (const [id, p] of cases) for (let i = 0; i < 4; i++) assert.ok(!render(id, p).src.some((o) => isOf(o, 'breathIn', 'breathOut', 'cloth', 'whoosh', 'swish')), `${id}：息・布・風の録音を使わない`);
  for (const f of ['drainSynth', 'webDrainSynth', 'synth/drainParts', 'synth/talents', 'synth/scenes']) {
    const code = fs.readFileSync(new URL(`../src/core/${f}.js`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '');
    assert.ok(!/\b(breath|silk|wind|pullIn|ebb|whoosh|syllables|pleasedHum|giggle|laughBit)\s*\(/.test(code), `${f}：息・布・風の部品を呼ばない`);
    for (const m of code.matchAll(/\bhum\([^;]*/g)) assert.match(m[0], /breathy: 0\b/, `${f}：声には、息を混ぜない`);
  }
  // 失う側の鐘は、1 音だけ：糸が切れて、鼓動が途切れて、短い間のあと
  for (const core of [false, true]) {
    const w = render('webWither', { core }), bell = w.src.filter((o) => isOf(o, 'bell')), rest = w.src.filter((o) => !isOf(o, 'bell'));
    assert.equal(bell.length, 2);
    assert.ok(bell[0].t - Math.max(...rest.map((o) => o.end ?? o.t)) >= 0.15, '鐘の前に、短い間');
  }
  const [low, high] = [true, false].map((core) => render('webWither', { core }).src.find((o) => isOf(o, 'bell')));
  assert.ok(low.playbackRate.value < high.playbackRate.value && low.playbackRate.last < high.playbackRate.last && low.end - low.t > high.end - high.t, '大事な力は、より低く長く');
}

// ================= 主役のあいだ、ほかの音がよける（core/seFocus.js） =================
{
  const eng = { B, voices: [], ...seFocusMethods };
  const voice = (id, now, sec, level = 1, o) => {
    if (eng.focusSkips(id, now)) return null;
    const log = [];
    const v = { id, endAt: now + sec, log, voiceGain: { gain: { cancelScheduledValues() {}, setValueAtTime: (x, t) => log.push([x, t]), setTargetAtTime: (x, t) => log.push([x, t]) } } };
    eng.focusVoice(v, id, now, level, o);
    eng.voices.push(v);
    return v;
  };
  const step = voice('footstep', 0, 1), hit = voice('hipBounce', 0, 1), kiss = voice('kissAir', 0, 1), ui = voice('uiSelect', 0, 1);
  assert.equal(step.log.length + hit.log.length, 0, '主役がいなければ、そのまま');
  const lead = voice('drainTake', 0.1, 1, 1, { focus: 2, hold: 0.6 });
  const low = (v) => Math.min(...v.log.map((x) => x[0]));
  assert.ok(low(step) < low(hit) && low(hit) < 0.8, '小さな音は、うんと。ふつうの音は、少し');
  assert.equal(kiss.log.length + ui.log.length + lead.log.length, 0, 'キスの音・画面の音・主役は、そのまま');
  assert.deepEqual(step.log.at(-1), [1, 0.7], '主役が終わったら、もどる');
  assert.equal(voice('tick', 0.25, 0.3), null, '大きなドレインの最中は、小さな音を、これ以上ふやさない');
  assert.ok(voice('tick', 1.5, 0.3), '主役が終われば、鳴る');
  eng.voices = [];
  voice('drainPull', 3, 1, 1, { focus: 1, hold: 0.6 });
  const late = voice('statusAfflict', 3.1, 0.3);
  assert.ok(late && low(late) < 0.5, 'あとから鳴る音も、はじめから小さく');
  for (let k = 1; k < 4; k++) for (const key of ['smallDb', 'midDb']) assert.ok(F[key][k] < F[key][k - 1], '大きなドレインほど、よける');
}

// ================= 表のそろい =================
for (const id of [...Object.keys(DRAIN_ROLE), ...Object.keys(SE_LEAD), ...SE_SMALL]) assert.ok(SE_TABLE[id], `${id}：表にある音`);
for (const id of SE_SMALL) assert.ok(!KISS_SE.has(id) && !SE_LEAD[id], `${id}：キス・主役は、小さな音にしない`);
for (const id of KISS_SE) assert.equal(seRank(id), 0, `${id}：キスの音は、さわらない`);
{   // 素質：それぞれ別の音。「呼ぶ」「魔力も吸う」は、いまある音（callGirl・manaPull）
  const se = Object.entries(TALENTS).filter(([, T]) => T.se).map(([, T]) => T.se);
  assert.equal(new Set(se).size, se.length, '同じ音を、2 つの素質に使わない');
  assert.deepEqual(Object.keys(TALENTS).filter((k) => !TALENTS[k].se), ['call', 'mana']);
  for (const id of se) assert.ok(SE_TABLE[id] && TALENT_SYNTH[id], id);
  assert.ok(Object.keys(DOMAIN_TRAITS).filter((t) => TALENTS[t]?.se).length >= 7, '蜜室の、同じ名前の効き目も、同じ音');
}

// ================= 戦闘からの知らせ：同じ場面で、2 つの所から鳴らさない =================
{
  const save = createDefaultSave(), run = save.currentRun;
  run.stageId = 'dungeon';
  run.hero = newRunHero(save.persistent, B.battle.levelUp, LV);
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  const c = exp.combat, h = exp.hero;
  exp.units = [h];
  const e = exp.spawnEnemy('kissDevil', h.tx, h.ty, 30);
  c.later = () => {};
  const se = [], info = [];
  const light = [];
  c.on('se', (x) => (x.mute ? light : se).push(x.id));   // mute：音は鳴らさず、揺れと光だけ
  c.on('heroExpDrained', (x) => info.push(x));
  const res = c.drainHeroExp(0, { focus: true, exact: c.expForLevels(50) });
  assert.ok(res.levelsLost >= 49 && info.length === 1 && info[0].levelsLost === res.levelsLost, '下がった段が、知らせに入っている');
  assert.ok('scene' in info[0] && info[0].climax === false && info[0].room === 1);
  assert.ok(!se.some((id) => ['expDrained', 'levelDown', 'megaDrain', 'expSquish'].includes(id)), `吸われた音は、司令塔だけが鳴らす（${se}）`);
  se.length = 0;
  c.gainDrainExperience(e, res.units);
  assert.ok(!se.includes('drainFill') && !se.includes('expDrained'));
  // 素質が働いた：その子の所から、その素質の音
  se.length = 0;
  exp.map.isVisible = () => true;
  c.talentPop(e, 'guard', { always: true });
  assert.deepEqual(se, ['talGuard']);
  // 吸い尽くされた：最後の一声が 1 回だけ
  se.length = 0;
  run.hero.level = c.hs.level = 1;
  c.hs.exp = 0;
  c.exhaustDefeat(e);
  assert.equal(se.filter((id) => id === 'drainLast').length, 1);
  assert.ok(!se.includes('levelDown') && !se.includes('expDrained'), `敗北の一声に、ほかを重ねない（${se}）`);
  assert.deepEqual(light, ['levelDown'], '紫の光は、前のまま');
}
{   // 音を休んでも、揺れと光は、前のまま（ui/gameAudio.js）
  const on = {}, heard = [], seen = [], emitter = (map) => ({ on: (k, fn) => { (map[k] ??= []).push(fn); }, emit: (k, x) => { for (const fn of map[k] ?? []) fn(x); } });
  installGameAudio({ B, combat: emitter(on), exploration: { ...emitter({}), hero: { tx: 0, ty: 0 } }, audio: { playSE: (id) => heard.push(id) }, clock: { time: 0 }, later: (s, fn) => fn(), spatialAudioOptions: () => ({ pan: 0 }), charmStrikeActive: () => false, seGate: (id) => (id === 'ultimateCharge' ? 0 : 1), fxHandle: (e) => seen.push(e.type) });
  on.se[0]({ id: 'levelDown', mute: true });
  assert.deepEqual([heard, seen], [[], ['flash']], 'mute：光だけ');
  on.se[0]({ id: 'ultimateCharge' });
  assert.deepEqual([heard, seen], [[], ['flash', 'shake']], '同じ役が鳴っていて休む音も、揺れは出る');
  on.se[0]({ id: 'climaxPulse' });
  assert.deepEqual([heard, seen], [['climaxPulse'], ['flash', 'shake', 'shake']]);
}
console.log(`OK: 吸われる音（3 つの役・4 つの段・主役 ${Object.keys(SE_LEAD).length} 音・小さな音 ${SE_SMALL.size} 音・素質 ${Object.keys(TALENT_SYNTH).length} 音・場面 ${Object.keys(SCENE_SYNTH).length} 音）`);
