// File: tools/test-bgm.mjs
// BGM（2026-12-15：全部の曲を 1 から作り直し）。楽譜（data/bgmSongs.js）・読み方（core/bgmTheory.js）・鳴らす側（core/bgm.js）。
//   音の部品の偽物で、全曲・全場面を最後まで鳴らしてみる。和音と旋律が濁らないか・曲の形も確かめる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { STAGES } from '../src/data/stages.js';
import { parseChord, voiceChord, bassMidi, buildPlan, stepInPlan, midiOf } from '../src/core/bgmTheory.js';

globalThis.window = { setInterval: () => 1, setTimeout: (fn) => { fn(); return 1; } };
const { BgmPlayer, BGM_SONGS, parseMelody, resolveSong } = await import('../src/core/bgm.js');

// 偽の AudioContext：作った音の数を数える
let made = 0;
const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
const node = (extra = {}) => ({ connect(n) { return n; }, disconnect() {}, ...extra });
const ctx = {
  currentTime: 0,
  sampleRate: 44100,
  createGain: () => node({ gain: param() }),
  createOscillator: () => { made += 1; return node({ type: 'sine', frequency: param(), detune: param(), start() {}, stop() {} }); },
  createBiquadFilter: () => node({ type: 'lowpass', frequency: param(), Q: param(), gain: param() }),
  createDelay: () => node({ delayTime: param() }),
  createStereoPanner: () => node({ pan: param() }),
  createConvolver: () => node({ buffer: null }),
  createBuffer: (ch, len, sr) => { const d = Array.from({ length: ch }, () => new Float32Array(len)); return { duration: len / sr, length: len, numberOfChannels: ch, getChannelData: (i) => d[i] }; },
  createBufferSource: () => { made += 1; return node({ buffer: null, loop: false, playbackRate: param(), start() {}, stop() {} }); }
};
const audio = { ctx, bgmBus: node(), noiseBuffer: ctx.createBuffer(1, 4410, 44100) };

// ---- 読み方 ----
assert.deepEqual(parseMelody('C4:2 r E4').notes, [{ at: 0, midi: 60, len: 2 }, { at: 3, midi: 64, len: 1 }]);
assert.equal(midiOf('A4'), 69);
assert.equal(midiOf('Bb3'), 58);
assert.deepEqual(parseChord('Cm7').pcs, [0, 3, 7, 10]);
assert.equal(parseChord('F/A').bass, 9, '分数和音：ベースは A');
assert.deepEqual(parseChord('D7sus4').pcs.sort((a, b) => a - b), [0, 2, 7, 9]);
// 声部：前の和音から近い形へ（大きく跳ばない）
{
  const a = voiceChord(parseChord('C'));
  const b = voiceChord(parseChord('Am'), a);
  assert.ok(a.every((n) => n >= 55 && n <= 79) && b.every((n) => n >= 55 && n <= 79), '声部は G3〜G5 の中');
  const move = a.reduce((s, n, i) => s + Math.abs(n - (b[i] ?? n)), 0);
  assert.ok(move <= 6, `C → Am は近い形（動き ${move}）`);
  const bm = bassMidi(parseChord('G/B'));
  assert.equal(bm % 12, 11, '分数和音のベースは、分母の音');
  assert.ok(bm >= 36 && bm <= 47, 'ベースは C2〜B2');
}

// ---- 楽譜 ----
const songIds = ['title', 'base', ...STAGES.map((s) => s.id)];
for (const id of songIds) {
  const song = BGM_SONGS[id];
  assert.ok(song, `${id}：曲がある`);
  const plan = buildPlan(song);
  assert.ok(plan.bars.length >= 16, `${id}：16 小節以上（${plan.bars.length}）`);
  // 旋律：各小節の長さが拍子と合う・音がある
  for (const [sid, sec] of Object.entries(song.sections)) {
    const bars = sec.chords.split('|').length;
    for (const line of ['melody', 'counter']) {
      if (!sec[line]) continue;
      const m = parseMelody(sec[line]);
      assert.equal(m.bars.length, bars, `${id}.${sid}.${line}：小節の数が和音と同じ`);
      m.bars.forEach((len, i) => assert.equal(len, (song.meter ?? 4) * 2, `${id}.${sid}.${line} ${i + 1} 小節目：${song.meter ?? 4} 拍`));
    }
  }
  assert.ok(Object.values(song.sections).some((s) => s.melody), `${id}：旋律がある`);
  // 強拍の旋律の音が、和音と短 9 度でぶつからない（濁らない）
  for (const bar of plan.bars) {
    for (const [step, notes] of bar.sec.lines.melody ?? []) {
      const inBar = step - bar.barInSec * plan.perBar;
      if (inBar < 0 || inBar >= plan.perBar || inBar % 4 !== 0) continue;
      const chord = [...bar.chords].reverse().find((c) => c.start <= inBar) ?? bar.chords[0];
      for (const n of notes) {
        const pc = ((n.midi % 12) + 12) % 12;
        const clash = chord.pcs.some((p) => (pc - p + 12) % 12 === 1 && !chord.pcs.includes(pc));
        assert.ok(!clash || n.len < 2, `${id}：${chord.sym} の上の ${n.midi} が、半音でぶつかる`);
      }
    }
  }
}
// ステージごとに、旋律の楽器・調・拍子のどれかが違う
const leads = new Set(STAGES.map((s) => BGM_SONGS[s.id].lead.inst));
assert.equal(leads.size, STAGES.length, 'ステージごとに、旋律の楽器が違う');
assert.notEqual(BGM_SONGS.title.lead.inst, BGM_SONGS.base.lead.inst, 'タイトルと拠点で、旋律の楽器が違う');
assert.equal(BGM_SONGS.meadow.boss?.meter, 3, '草原のボス：ワルツ（3 拍子）');
assert.ok(BGM_SONGS.district.swing > 0, '歓楽街：スウィング');
for (const id of songIds) {
  const s = BGM_SONGS[id];
  if (s.pad) assert.ok(s.lead.gain >= s.pad.gain * 3, `${id}：旋律が、パッドより前に出る`);
  assert.ok(s.bpm.bound > s.bpm.explore || id === 'title', `${id}：拘束中は速い`);
}
assert.equal(B.bgm.synthWhileLoading, true, 'ステージに入ったら、すぐにステージの曲');

// 拘束中・限界の編曲：同じ和音・鼓動の太鼓・旋律は遠く
{
  const ex = resolveSong('dungeon', 'explore');
  const bd = resolveSong('dungeon', 'bound');
  const li = resolveSong('dungeon', 'limit');
  assert.deepEqual(bd.plan.chords.map((c) => c.sym), ex.plan.chords.filter((_, i) => i < bd.plan.chords.length).map((c) => c.sym).slice(0, bd.plan.chords.length), '拘束中も、同じ和音');
  assert.equal(bd.drums.style, 'heart', '拘束中：鼓動');
  assert.ok(bd.lead.gain < ex.lead.gain, '拘束中：旋律は遠く');
  assert.ok(li.bpm.limit < bd.bpm.bound, '限界：拘束中より、ゆっくり重い');
  const dj = resolveSong('district', 'bound');
  assert.equal(dj.drums.style, BGM_SONGS.district.drums.style, '歓楽街の拘束中：ノリはそのまま');
}
// 形：はじめの前奏（I）は、くり返しでは飛ばす
{
  const plan = buildPlan(BGM_SONGS.title);
  assert.ok(plan.introSteps > 0, 'タイトル：前奏がある');
  assert.equal(stepInPlan(plan, plan.loopSteps), plan.introSteps, 'くり返しは、前奏のあとから');
  assert.equal(stepInPlan(plan, plan.loopSteps - 1), plan.loopSteps - 1);
}

// ---- 全曲・全場面を鳴らす（曲ひと回りぶん） ----
const cases = [[null, 'title', false]];
for (const stage of [null, ...STAGES.map((s) => s.id)]) {
  for (const [id, boss, limit] of [['explore', false, false], ['bound', false, false], ['explore', true, false], ['bound', false, true]]) cases.push([stage, id, boss, limit]);
}
for (const [stage, id, boss, limit] of cases) {
  const p = new BgmPlayer({ audio, B: { ...B, bgm: { ...B.bgm, synthWhileLoading: true } } });
  p.buffers = { has: () => true, get: () => null, set() {} };
  p.setStage(stage);
  p.setBoss(boss);
  if (id === 'title') p.setTitle(true);
  if (limit) p.setLimit(true);
  p.setMood(0.8);
  p.play(id === 'title' ? 'explore' : id);
  assert.ok(p.current?.synth, `${stage ?? '拠点'} ${id}：合成の曲が鳴る`);
  const want = id === 'title' ? 'title' : limit ? 'limit' : boss && BGM_SONGS[stage]?.boss ? 'boss' : id;
  assert.equal(p.current.id, want === 'title' ? 'title' : stage ? `${want}_${stage}` : want, '曲のファイル名');
  const before = made;
  const s = p.current.synth;
  const steps = s.plan.loopSteps + 16;
  for (let i = 0; i < steps; i++) p.playStep(p.current, i, i * s.sps, s.sps);
  assert.ok(made - before > steps / 2, `${stage ?? '拠点'} ${want}：音が鳴る（${made - before}）`);
  p.setLayers({ binders: 3, group: 4, stage5: true, threat: 0.9 });
  for (let b = 0; b < 8; b++) p.playLayerBeat(b, b * 0.5, 0.5);   // 状況で重ねる音も、和音を読める
}
// タイトルを閉じたら、もとの曲へ
{
  const p = new BgmPlayer({ audio, B });
  p.buffers = { has: () => true, get: () => null, set() {} };
  p.play('explore');
  p.setTitle(true);
  assert.equal(p.current.id, 'title');
  p.setTitle(false);
  assert.equal(p.current.id, 'explore', 'タイトルのあとは拠点の曲');
}
console.log('bgm: ok');
