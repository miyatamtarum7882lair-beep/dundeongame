// File: tools/test-bgm.mjs
// BGM（2026-12-28：マップごとに 1 曲。全部の曲を 1 から作り直し）。楽譜（data/bgm/*.js）・読み方（core/bgmTheory.js）・編曲（core/bgm/arrange.js）・鳴らす側（core/bgm.js）。
//   音の部品の偽物で、全曲・全場面を最後まで鳴らしてみる。和音と旋律が濁らないか・曲の形も確かめる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { STAGES } from '../src/data/stages.js';
import { parseChord, voiceChord, bassMidi, stepInPlan, midiOf } from '../src/core/bgmTheory.js';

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

// ---- 楽器と打楽器：名前が重ならない（重なると、低音が鈴の音で鳴る。2026-12-28）----
const { INST } = await import('../src/core/bgm/instruments.js');
const { PERC } = await import('../src/core/bgm/percussion.js');
const G = await import('../src/core/bgm/grooves.js');
const { compile } = await import('../src/core/bgm/arrange.js');
const { BGM_TRIM } = await import('../src/data/bgm/trim.js');
const { TOUR } = await import('./map-tour.mjs');
assert.deepEqual(Object.keys(INST).filter((k) => PERC[k]), [], '楽器と打楽器の名前が重ならない');
for (const [k, lines] of Object.entries(G.DRUMS)) for (const [inst] of lines) assert.ok(PERC[inst] || inst === 'timpani', `太鼓 ${k}：${inst} がある`);

// ---- 楽譜：マップごとに 1 曲（2026-12-28）----
const songs = [];   // [ステージ, マップ, ボスか]
for (const [stage, S] of Object.entries(BGM_SONGS)) for (const map of [...Object.keys(S.maps), ...(S.boss ? ['boss'] : [])]) songs.push([stage, map, map === 'boss']);
for (const s of STAGES) assert.ok(BGM_SONGS[s.id]?.boss, `${s.id}：ボスの曲がある`);
for (const [stage, maps] of Object.entries(TOUR)) for (const [map, , terrain = map] of maps) {
  const S = BGM_SONGS[stage];
  assert.ok(S.maps[terrain ?? map] || S.maps[map] || S.boss, `${stage}:${map}：曲がある`);
}
const strike = (song) => {   // 強拍の旋律の音が、和音の音と半音でぶつからない
  for (const bar of song.plan.bars) for (let s = 0; s < song.plan.perBar; s += 4) for (const n of bar.sec.lines.melody?.get(bar.barInSec * song.plan.perBar + s) ?? []) {
    const chord = [...bar.chords].reverse().find((c) => c.start <= s) ?? bar.chords[0], pc = n.midi % 12;
    assert.ok(chord.pcs.includes(pc) || !chord.pcs.some((p) => (pc - p + 12) % 12 === 1), `${song.key} ${bar.sec.id}${bar.barInSec + 1}：${chord.sym} の上の ${n.midi} が、半音でぶつかる`);
  }
};
const faces = new Map();
for (const [stage, map, boss] of songs) {
  const id = `${stage}:${map}`, song = resolveSong(stage, 'explore', map, boss), score = boss ? BGM_SONGS[stage].boss : BGM_SONGS[stage].maps[map];
  const sec = (song.plan.bars.length * song.meter * 60) / song.bpm;
  assert.ok(sec >= 60, `${id}：ひと回り 1 分以上（${sec.toFixed(0)} 秒）`);
  for (const key of Object.keys(score)) {
    if (!/^[A-H]$/.test(key)) continue;
    const [chords, melody] = score[key], bars = chords.split('|').length, m = parseMelody(melody);
    assert.equal(m.bars.length, bars, `${id}.${key}：小節の数が和音と同じ`);
    m.bars.forEach((len, i) => assert.equal(len, song.meter * 2, `${id}.${key} ${i + 1} 小節目：${song.meter} 拍`));
  }
  strike(song);
  for (const inst of [score.lead, score.lead2, score.ctr, score.pad, score.arp?.[0], score.comp?.[0], score.bass?.[0]]) if (inst) assert.ok(INST[inst], `${id}：楽器 ${inst}`);
  assert.ok(G.DRUMS[score.drums], `${id}：太鼓の型 ${score.drums}`);
  const face = [score.lead, score.lead2, score.drums, song.meter, song.bpm].join('/');
  assert.ok(!faces.has(face), `${id}：${faces.get(face)} と、旋律の楽器・太鼓・速さが同じ`);
  faces.set(face, id);
  for (const mode of ['explore', 'bound', 'limit']) assert.ok(BGM_TRIM[`${id}:${mode}`] || (stage === 'title' && mode !== 'explore'), `${id}:${mode}：音量をそろえてある（tools/bgm-render.mjs --fix）`);
}
// ステージの主題が、ほとんどの曲に入っている
{
  const has = songs.filter(([s, m, b]) => /T\d/.test((b ? BGM_SONGS[s].boss : BGM_SONGS[s].maps[m]).form ?? ''));
  assert.ok(has.length >= songs.length * 0.8, `ステージの主題の入った曲（${has.length}／${songs.length}）`);
}
assert.equal(B.bgm.synthWhileLoading, true, 'ステージに入ったら、すぐに曲');

// 拘束中・限界の編曲：同じ和音・鼓動の太鼓・旋律は遠く
{
  const ex = resolveSong('dungeon', 'explore', 'stone'), bd = resolveSong('dungeon', 'bound', 'stone'), li = resolveSong('dungeon', 'limit', 'stone');
  assert.deepEqual(bd.plan.bars.map((c) => c.chords[0].sym), ex.plan.bars.slice(ex.plan.introBars).map((c) => c.chords[0].sym), '拘束中も、同じ和音');
  assert.equal(bd.drums, 'heart', '拘束中：鼓動');
  assert.ok((bd.mix.lead ?? 0) < (ex.mix?.lead ?? 0), '拘束中：旋律は遠く');
  assert.ok(bd.bpm > ex.bpm && li.bpm < bd.bpm, '拘束中は速く、限界は拘束中よりゆっくり');
  assert.equal(li.lead, null, '限界：旋律が消える');
  const club = resolveSong('district', 'bound', 'club');
  assert.equal(club.drums, BGM_SONGS.district.maps.club.drums, 'クラブの拘束中：ノリはそのまま');
}
// 形：はじめの前奏（I）は、くり返しでは飛ばす
{
  const { plan } = resolveSong('title', 'title');
  assert.ok(plan.introSteps > 0, 'タイトル：前奏がある');
  assert.equal(stepInPlan(plan, plan.loopSteps), plan.introSteps, 'くり返しは、前奏のあとから');
  assert.equal(stepInPlan(plan, plan.loopSteps - 1), plan.loopSteps - 1);
}

// ---- 全曲・全場面を鳴らす（曲ひと回りぶん。作り置きなしで、その場で組み立てる）----
const player = () => { const p = new BgmPlayer({ audio, B }); p.buffers = { has: () => true, get: () => null, set() {} }; return p; };
for (const [stage, map, boss] of songs) {
  for (const mode of stage === 'title' ? ['title'] : ['explore', 'bound', 'limit']) {
    const p = player();
    p.setStage(stage === 'base' || stage === 'title' ? null : stage);
    if (mode === 'title') p.setTitle(true);
    p.setFloor({ map, boss });
    if (mode === 'limit') p.setLimit(true);
    p.setMood(0.8);
    p.play(mode === 'bound' || mode === 'limit' ? 'bound' : 'explore');
    const want = mode === 'title' ? 'title' : stage === 'base' ? mode : boss && mode === 'explore' ? `boss_${stage}` : `${mode}_${stage}_${map}`;
    assert.equal(p.current?.id, want, '曲のファイル名');
    const before = made, s = p.current.synth;
    for (let i = 0; i < s.plan.loopSteps + 16; i++) p.playStep(p.current, i, i * s.sps, s.sps);
    assert.ok(made - before > s.plan.bars.length * 4, `${want}：音が鳴る（${made - before}）`);
    if (map !== Object.keys(BGM_SONGS[stage].maps)[0]) continue;
    p.setLayers({ binders: 3, group: 4, stage5: true, threat: 0.9 });
    for (let k = 0; k < 8; k++) p.playLayerBeat(k, k * 0.5, 0.5);   // 状況で重ねる音も、和音を読める
  }
}
// 階ができるまで、前の曲のまま待つ（ステージの代表の曲が、一瞬だけ鳴らない）
{
  const p = player();
  p.play('explore');
  assert.equal(p.current.id, 'explore', '拠点の曲');
  p.setStage('dungeon');
  assert.equal(p.current.id, 'explore', '階ができるまでは、拠点の曲のまま');
  p.setFloor({ map: 'prison' });
  assert.equal(p.current.id, 'explore_dungeon_prison');
  p.setFloor({ map: 'nowhere' });
  assert.equal(p.current.id, 'explore_dungeon_stone', '曲の無いマップは、ステージの代表の曲');
  p.setBoss(true);
  assert.equal(p.current.id, 'boss_dungeon', 'ボスの曲');
}
// 拘束されても、もどっても、同じ和音の所から続ける
{
  const p = player();
  p.setStage('meadow');
  p.setFloor({ map: 'forest' });
  p.play('explore');
  const s = p.current.synth, per = s.plan.perBar;
  s.step = (s.plan.introBars + 13) * per + 3;   // 前奏のあと、14 小節目の途中
  p.play('bound');
  assert.equal(p.current.synth.step, (p.current.synth.plan.introBars + 12) * per, '拘束中の曲は、同じ 4 小節の頭から');
  p.play('explore');
  assert.equal(p.current.synth.step, (s.plan.introBars + 12) * per, 'もどっても、続きから');
}
// タイトルを閉じたら、もとの曲へ
{
  const p = player();
  p.play('explore');
  p.setTitle(true);
  assert.equal(p.current.id, 'title');
  p.setTitle(false);
  assert.equal(p.current.id, 'explore', 'タイトルのあとは拠点の曲');
}
console.log(`bgm: ok（${songs.length} 曲）`);
