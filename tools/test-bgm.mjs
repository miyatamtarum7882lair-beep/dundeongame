// File: tools/test-bgm.mjs
// 2026-11-21：ステージごとの専用 BGM（core/bgm.js の SONGS）。音の部品の偽物で、全曲・全場面を最後まで鳴らしてみる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { STAGES } from '../src/data/stages.js';

globalThis.window = { setInterval: () => 1, setTimeout: (fn) => { fn(); return 1; } };
const { BgmPlayer, BGM_SONGS, parseMelody } = await import('../src/core/bgm.js');

// 偽の AudioContext：作った音の数を数える
let made = 0;
const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
const node = (extra = {}) => ({ connect(n) { return n; }, disconnect() {}, ...extra });
const ctx = {
  currentTime: 0,
  createGain: () => node({ gain: param() }),
  createOscillator: () => { made += 1; return node({ type: 'sine', frequency: param(), detune: param(), start() {}, stop() {} }); },
  createBiquadFilter: () => node({ type: 'lowpass', frequency: param(), Q: param() }),
  createDelay: () => node({ delayTime: param() }),
  createBufferSource: () => { made += 1; return node({ buffer: null, loop: false, start() {}, stop() {} }); }
};
const audio = { ctx, bgmBus: node(), noiseBuffer: {} };

// 旋律の読み方
assert.deepEqual(parseMelody('C4:2 r E4').notes, [{ at: 0, midi: 60, len: 2 }, { at: 3, midi: 64, len: 1 }]);

// どのステージにも、専用の曲
for (const s of Object.values(STAGES)) {
  assert.ok(BGM_SONGS[s.id], `${s.name}：専用の曲`);
  assert.ok(BGM_SONGS[s.id].melodyNotes?.length >= 16, `${s.name}：旋律がある`);
}
const leads = new Set(Object.values(STAGES).map((s) => BGM_SONGS[s.id].lead));
assert.equal(leads.size, Object.values(STAGES).length, 'ステージごとに、旋律の楽器が違う');
assert.ok(BGM_SONGS.meadow.boss?.meter === 3, '草原のボス：ワルツ（3 拍子）');
// 拠点の曲とは、和音が重ならない・旋律が前に出る（パッドに埋もれない）・拠点の鈴の分散和音を使わない
const key = (c) => c.map((x) => x.root + ':' + x.tones.join(',')).join('|');
for (const s of STAGES) {
  const song = BGM_SONGS[s.id];
  assert.ok(!key(song.chords).includes(key(BGM_SONGS.base.chords)), `${s.name}：拠点の和音の進行と違う`);
  assert.ok(song.chords.slice(0, 4).every((c, i) => key([c]) !== key([BGM_SONGS.base.chords[i]])), `${s.name}：はじめの 4 小節が、拠点と違う`);
  assert.ok(song.leadGain >= song.pad.gain * 3, `${s.name}：旋律が、パッドより前に出る`);
  assert.notEqual(song.arp?.inst, 'bell', `${s.name}：拠点の鈴の分散和音を使わない`);
}
assert.equal(B.bgm.synthWhileLoading, true, 'ステージに入ったら、すぐにステージの曲（ファイルを探すあいだも、拠点の曲が残らない）');

// 全曲・全場面を鳴らす（16 小節ぶん）
for (const stage of [null, ...Object.values(STAGES).map((s) => s.id)]) {
  for (const [id, boss] of [['explore', false], ['bound', false], ['explore', true]]) {
    const p = new BgmPlayer({ audio, B: { ...B, bgm: { ...B.bgm, synthWhileLoading: true } } });
    p.buffers = new Map([[`explore_${stage}`, null], [`bound_${stage}`, null], [`boss_${stage}`, null], ['explore', null], ['bound', null]]);
    p.setStage(stage);
    p.setBoss(boss);
    p.setMood(0.8);
    p.play(id);
    assert.ok(p.current?.synth, `${stage ?? '拠点'} ${id}：合成の曲が鳴る`);
    const want = boss && BGM_SONGS[stage]?.boss ? 'boss' : id;
    assert.equal(p.current.id, stage ? `${want}_${stage}` : want, '曲のファイル名');
    const before = made;
    const s = p.current.synth;
    const steps = s.song.chords.length * (s.song.meter ?? 4) * 2 * 2;
    for (let i = 0; i < steps; i++) p.playStep(p.current, i, i * s.sps, s.sps);
    assert.ok(made - before > steps, `${stage ?? '拠点'} ${want}：音が鳴る（${made - before}）`);
  }
}
// 拘束中は速い
assert.ok(BGM_SONGS.district.bpm.bound > BGM_SONGS.district.bpm.explore);
console.log('bgm: ok');
