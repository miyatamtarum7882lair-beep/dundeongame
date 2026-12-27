// File: tools/test-sprite-store.mjs
// ドット絵のシートの置き場（src/ui/spriteStore.js・spriteSheet.js）：使うときに読み、選んでいる髪型だけを読み、しばらく使わない物は捨てる
import assert from 'node:assert/strict';
import { SheetStore, STORE } from '../src/ui/spriteStore.js';

// ---- 置く・捨てるの決まり ----
{
  let now = 0, pins = new Set();
  const st = new SheetStore({ clock: () => now, pins: () => pins });
  assert.equal(st.get('x'), undefined, 'まだ読んでいない：undefined');
  st.set('none', null);
  assert.equal(st.get('none'), null, '絵の無い子：null');
  for (let i = 0; i < STORE.max; i++) { now = i; st.set(`g${i}`, { i }); }
  assert.equal(st.size, STORE.max, '絵の無い子は、数に入れない');
  st.set('more', {});
  assert.equal(st.size, STORE.max + 1, '最近に使った物は、数を超えても捨てない');
  now += STORE.restMs + 1;
  st.get('g0');
  pins = new Set(['g1']);
  st.set('next', {});
  assert.equal(st.size, STORE.max, '多い分だけ捨てる');
  assert.ok(st.has('g0') && st.has('g1') && !st.has('g2') && !st.has('g3') && st.has('g4'), '使ったばかりの物・決めた子は残り、古い物から捨てる');
  assert.ok(st.has('none'), '絵が無いことは、覚えたまま');
}

// ---- 読む物：選んでいる髪型だけ・同じ絵は 1 回だけ・捨てた絵は、描くときに、また読む ----
{
  const asked = [];
  const meta = { frameW: 8, frameH: 8, tags: { idle: { from: 0, to: 1, fps: 4 }, charm: { from: 1, to: 1, fps: 8 } } };
  globalThis.fetch = async (url) => { asked.push(url); return url.includes('ghost') ? { ok: false, status: 404, headers: new Map() } : { ok: true, headers: new Map([['content-type', 'application/json']]), json: async () => meta }; };
  globalThis.Image = class { set src(v) { this.url = v; setTimeout(() => this.onload(), 1); } };
  const warn = console.warn; console.warn = () => {};
  const { getSpriteSheet, loadSpriteSheet, spriteLoading, setLookProvider, spriteSheetDebug } = await import('../src/ui/spriteSheet.js');
  const { hairStylesFor } = await import('../src/data/girlLooks.js');
  const [s0, s1] = hairStylesFor('thiefChan').map((s) => s.id);
  let style = s0;
  setLookProvider(() => ({ style, hairColor: null }));
  const wait = () => new Promise((r) => setTimeout(r, 20));

  assert.equal(getSpriteSheet('thiefChan'), null, 'はじめて：まだ無い');
  assert.ok(spriteLoading('thiefChan'), '描く側から、読みに行っている');
  getSpriteSheet('thiefChan');
  await Promise.all([loadSpriteSheet('thiefChan'), loadSpriteSheet('thiefChan')]);
  assert.deepEqual(asked, [`assets/sprites/thiefChan.${s0}.json`], '選んでいる髪型だけを、1 回だけ読む');
  assert.ok(!spriteLoading('thiefChan'));
  const first = getSpriteSheet('thiefChan');
  assert.ok(first.image.url.includes(s0));

  style = s1;
  assert.equal(getSpriteSheet('thiefChan'), first, '髪型を替えたところ：新しい絵が読めるまで、前の髪型のまま');
  await wait();
  assert.ok(getSpriteSheet('thiefChan').image.url.includes(s1), '読めたら、新しい髪型');

  asked.length = 0;
  spriteSheetDebug.drop('thiefChan');
  getSpriteSheet('thiefChan');
  await wait();
  assert.equal(asked.length, 1, '捨てた絵は、描くときに、また読む');
  assert.ok(getSpriteSheet('thiefChan').image.url.includes(s1));

  asked.length = 0;
  assert.equal(getSpriteSheet('ghost'), null); await wait();
  assert.equal(getSpriteSheet('ghost'), null); await wait();
  assert.equal(asked.length, 1, '絵の無い子は、何度も探しに行かない');
  assert.equal(getSpriteSheet(null), null, '絵の要らない物（置き物）');

  // 絵を読んでいる途中に始まったモーションは、読めたら、その絵で続ける
  const { SpriteActor } = await import('../src/ui/spriteActor.js');
  style = s0;
  const a = new SpriteActor({ id: 'bully', name: '', x: 0, y: 0, speed: 0, color: '#fff' });
  a.play('charm', { once: true });
  assert.ok(a.action.missing && a.action.late);
  await wait();
  a.catchUp(a.sheet);
  assert.ok(!a.action.missing && !a.action.late, '読めたら、その絵で');
  assert.ok(Math.abs(a.action.duration - (1 / 8 + 0.25)) < 1e-9, '長さも、その絵の長さ');
  a.play('nothing', { once: true });
  assert.ok(a.action.missing && !a.action.late, '絵の無いモーション：仮の動き');
  console.warn = warn;
}
console.log('sprite store: ok');
