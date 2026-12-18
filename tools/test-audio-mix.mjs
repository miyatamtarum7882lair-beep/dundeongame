// File: tools/test-audio-mix.mjs
// 2026-11-29：音が重なりすぎたとき（まき散らしなど）の鳴らし方（core/audio.js）。
//   同じ音の上限（sameMax）・ほぼ同時の同じ音は鳴らさない（sameSkipSec）・混みあうと小さく（duckFrom）・部品の数の上限（maxSources）・止めるのは早く鳴り終わる音
//   耳拘束の音の向き（combatEarLock.earPanAt）・両耳で振り向くと、二人がそろって入れかわる（earLockFollow）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { AudioEngine } from '../src/core/audio.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

globalThis.window ??= { setTimeout: () => 0, clearTimeout: () => {} };
globalThis.Path2D ??= class {};   // キスマークの絵（node には無い）
const { KissMarkLayer } = await import('../src/ui/kissmark.js');

// どんな呼び方にも答える、にせのノード
const anyFn = () => {};
const param = () => new Proxy({ value: 0 }, { get: (o, k) => (k in o ? o[k] : anyFn), set: (o, k, v) => { o[k] = v; return true; } });
function fakeNode() {
  const n = { connect: (x) => x, disconnect: anyFn, start: anyFn, stop: anyFn, gain: param(), frequency: param(), detune: param(), Q: param(), pan: param(), playbackRate: param() };
  return new Proxy(n, { get: (o, k) => (k in o ? o[k] : anyFn), set: (o, k, v) => { o[k] = v; return true; } });
}
function engine() {
  const a = new AudioEngine(B);
  let t = 0;
  a.ctx = { state: 'running', sampleRate: 8000, get currentTime() { return t; },
    createGain: fakeNode, createBiquadFilter: fakeNode, createStereoPanner: fakeNode, createOscillator: fakeNode, createBufferSource: fakeNode, createWaveShaper: fakeNode,
    createBuffer: (ch, len) => ({ duration: len / 8000, getChannelData: () => new Float32Array(len) }) };
  a.seBus = fakeNode();
  a.clearBus = fakeNode();
  a.noiseBuffer = a.ctx.createBuffer(1, 8000);
  a.advance = (s) => { t += s; };
  // 2026-12-15：合成の時間の予算（1 コマ 5ms）は、実時間で測る。テストをまとめて回すと遅くなり、音が次のコマへ回されて
  //   この場では鳴らず、結果が揺れていた。ここでは予算を切る（予算そのものは、下の「次のコマへ回した音」で確かめる）
  a.synthWin = Infinity;
  a.synthMs = -Infinity;
  return a;
}
const A = B.audio;

// 同じ音：ごく短いあいだに何度も → 2 つより多くは鳴らない
{
  const a = engine();
  const ok = [];
  for (let i = 0; i < 10; i++) ok.push(a.playSE('spillDrop', { params: { n: 3, amt: 0.5 } }));
  assert.equal(ok.filter(Boolean).length, 2, `同時に 10 回 → ${ok.filter(Boolean).length} 回だけ鳴る`);
}
// 合成の予算を使いきった（音を次のコマへ回す）ときも、同じ音は 2 つまで（2026-12-15：前は回した音が間引きをすり抜けて、10 回とも鳴った）
{
  const a = engine();
  a.synthWin = Infinity;
  a.synthMs = Infinity;
  const ok = [];
  for (let i = 0; i < 10; i++) ok.push(a.playSE('spillDrop', { params: { n: 3, amt: 0.5 } }));
  assert.equal(ok.filter(Boolean).length, 2, `予算切れで 10 回 → ${ok.filter(Boolean).length} 回だけ待つ`);
  assert.equal(a.deferring.get('spillDrop'), 2, '次のコマで鳴る同じ音は 2 つ');
}
// 少しずつずらしても、同じ音は sameMax まで（古い同じ音が止まる。ほかの音は残る）
{
  const a = engine();
  a.playSE('thud');
  for (let i = 0; i < 6; i++) { a.advance(A.sameSkipSec + 0.01); a.playSE('spillDrop', { params: { n: 2 } }); }
  assert.ok(a.voices.filter((v) => v.id === 'spillDrop').length <= A.sameMax, '同じ音は sameMax まで');
  assert.ok(a.voices.some((v) => v.id === 'thud'), 'ほかの音は止めない');
}
// 部品の数の上限
{
  const a = engine();
  const ids = ['spillDrop', 'spillNode', 'spillSkill', 'spillGulp', 'spillPick', 'expLeak', 'heartPop', 'thud'];
  for (let i = 0; i < 40; i++) { a.advance(0.07); a.playSE(ids[i % ids.length], { params: { n: 6, amt: 1, web: 1, lap: 8, skilled: true, huge: true } }); }
  const total = a.voices.reduce((s, v) => s + v.sources.length, 0);
  assert.ok(a.voices.length <= A.maxVoices, '同時に鳴る数');
  assert.ok(total <= A.maxSources || a.voices.length === 1, `部品の数 ${total} ≤ ${A.maxSources}`);
}
// 止めるのは、いちばん早く鳴り終わる音
{
  const a = engine();
  a.voices = [{ id: 'x', endAt: 5, sources: [] }, { id: 'y', endAt: 1, sources: [] }, { id: 'z', endAt: 3, sources: [] }];
  assert.equal(a.voiceToSteal().id, 'y');
  assert.equal(a.voiceToSteal(a.voices[1]).id, 'z');
}
// 混みあうと、新しい音は小さく
{
  const a = engine();
  const levels = [];
  const orig = a.ctx.createGain;
  a.ctx.createGain = () => { const g = orig(); levels.push(g); return g; };
  a.playSE('heartPop', { exact: true });
  const quiet = levels[0].gain.value;
  const many = ['heartPop', 'thud', 'tick', 'lipSmack', 'kissAir', 'warning', 'heelStep', 'missWhoosh', 'heartBurst', 'debuffDeepen', 'spillPick', 'spillGulp', 'spillRegain', 'flashback', 'tick'].filter((id, i, l) => SE_TABLE[id] && l.indexOf(id) === i);
  for (const id of many) { a.advance(0.01); a.playSE(id, { exact: true }); }
  assert.ok(a.voices.length > A.duckFrom, '混みあっている');
  levels.length = 0;
  a.advance(0.07);
  a.playSE('expLeak', { exact: true });
  const a2 = engine();
  const lv2 = [];
  const o2 = a2.ctx.createGain;
  a2.ctx.createGain = () => { const g = o2(); lv2.push(g); return g; };
  a2.playSE('expLeak', { exact: true });
  assert.ok(levels[0].gain.value < lv2[0].gain.value, '混みあうと小さく');
  void quiet;
}

// ---- 耳拘束の音の向き ----
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  return { exp, c: exp.combat, hero: exp.hero };
}
{
  const t = setup();
  t.hero.setDir(1, 0);   // 右を向く：右耳は画面の下、左耳は画面の上（真上・真下）
  const a = t.exp.spawnEnemy('twinAngel', t.hero.tx, t.hero.ty - 1, 30);
  const d = t.exp.spawnEnemy('twinDevil', t.hero.tx, t.hero.ty + 1, 30);
  assert.ok(t.c.earLockTry(a, { def: { attr: 'mouth', category: 'special' } }));
  assert.ok(t.c.earLockTry(d, { def: { attr: 'mouth', category: 'special' } }));
  assert.ok(t.c.bothEarsLocked());
  const la = t.c.earLocks().find((l) => l.id === a.id);
  const ld = t.c.earLocks().find((l) => l.id === d.id);
  assert.ok(la.side !== ld.side);
  const pa = t.c.earPanAt(a.tx, a.ty);
  const pd = t.c.earPanAt(d.tx, d.ty);
  assert.ok(Math.abs(pa) >= 0.8 && Math.abs(pd) >= 0.8 && Math.sign(pa) !== Math.sign(pd), `真上・真下でも、はっきり左右に（${pa}・${pd}）`);
  assert.equal(t.c.earPanAt(t.hero.tx + 5, t.hero.ty), null, '吸い付いていないマスは null');
  // 振り向く（左へ 180 度）：二人がそろって入れかわり、吸い付いた耳の側に立つ
  t.hero.setDir(-1, 0);
  t.c.earLockFollow();
  for (const [u, l] of [[a, la], [d, ld]]) {
    const v = t.c.earSideVec(l.side);
    assert.deepEqual({ x: u.tx, y: u.ty }, { x: t.hero.tx + v.x, y: t.hero.ty + v.y }, `${u.speciesId}：${l.side} の耳の側へ`);
  }
  // 真上・真下で入れかわっても、吸い付いた耳は同じ：音の左右も、そのまま（耳と合っている）
  assert.equal(Math.sign(t.c.earPanAt(a.tx, a.ty)), Math.sign(pa));
  // バキュームの録音の左右：向きを変えると、知らせる
  const ev = [];
  t.c.on('earLockSound', (x) => ev.push(x));
  t.c.earLocks().forEach((l) => { l.style = 'vacuum'; });
  t.c.earLockFollow();
  assert.ok(ev.filter((x) => x.phase === 'pan').length === 2, 'バキュームの録音も、左右が動く');
}

// ---- キスマーク：大きくなりすぎない・少し透ける・早く消える ----
{
  const k = new KissMarkLayer(B);
  k.setArea('screen', { x: 0, y: 0, w: 1280, h: 720 });
  k.stamp({ scale: 4 });
  assert.ok(k.marks[0].scaleX <= B.kissMark.maxScale * 1.12 + 1e-9, '大きくなりすぎない');
  assert.ok(B.kissMark.alpha < 1 && B.kissMark.fadeOutSec <= 10, '少し透ける・早く消える');
  let alpha = 1;
  const g = new Proxy({}, { get: (o, key) => (key in o ? o[key] : anyFn), set: (o, key, v) => { if (key === 'globalAlpha') alpha = v; o[key] = v; return true; } });
  k.marks[0].image = { naturalWidth: 1, naturalHeight: 1 };
  k.draw(g);
  assert.ok(alpha <= B.kissMark.alpha + 1e-9, `押された直後も、透けている（${alpha}）`);
}
// ---- 2026-11-29：耳元の音（dry）は、響きへ送らない／新しい音・泡の部品が鳴る ----
{
  const a = engine();
  let sends = 0;
  a.fx = { reverbIn: fakeNode(), input: fakeNode() };
  const orig = a.ctx.createGain;
  a.ctx.createGain = () => { sends += 1; return orig(); };
  const rnd = Math.random;
  Math.random = () => 0.5;   // 2026-12-01：キスの音は粒の数が毎回ちがう。くらべるときは、そろえる
  a.playSE('lipSmack', { pan: 1, dry: true, clear: true });
  const dryN = sends;
  sends = 0;
  a.advance(1);
  a.playSE('lipSmack', { pan: 1 });
  Math.random = rnd;
  assert.ok(sends > dryN, `耳元の音は、響きへ送らない（${dryN} < ${sends}）`);
  for (const id of ['heroFlinch', 'spillSplat', 'spillChain', 'collectStir', 'noticeSting', 'spillDrop', 'expLeak', 'spillGulp', 'spillPick', 'spillRegain']) {
    a.advance(0.5);
    assert.ok(a.playSE(id, { params: { size: 4, n: 4, amt: 1, huge: true, k: 1 } }), `${id} が鳴る`);
  }
}
console.log('test-audio-mix: ok');
