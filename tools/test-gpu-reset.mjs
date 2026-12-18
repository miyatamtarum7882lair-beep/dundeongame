// File: tools/test-gpu-reset.mjs
// GPU が落ちて戻ったとき（2026-12-18。ui/gpuReset.js）：登録した覚え場所が空になる・WeakMap の代わりが作り直される・
//   同じコマに何度来ても 1 回だけ・覚え場所を包んだ描画の部品が、node でも読みこめる
import assert from 'node:assert/strict';
import { gpuCache, gpuWeakCache, onGpuReset, gpuResetNow, gpuEpoch, watchGpuCanvas } from '../src/ui/gpuReset.js';

// 1. Map は空に、WeakMap の代わりは作り直し、足した処理も呼ばれる
const m = gpuCache(new Map([['a', 1], ['b', 2]]));
const w = gpuWeakCache();
const key = {};
w.set(key, 'canvas');
assert.equal(w.get(key), 'canvas');
assert.equal(w.has(key), true);
let called = 0;
onGpuReset(() => { called += 1; });
const e0 = gpuEpoch();
assert.equal(gpuResetNow('test'), true);
assert.equal(m.size, 0, 'Map は空になる');
assert.equal(w.get(key), undefined, 'WeakMap の代わりは空になる');
assert.equal(w.has(key), false);
assert.equal(called, 1);
assert.equal(gpuEpoch(), e0 + 1);

// 2. 続けて来ても（2D の画面 2 枚・WebGL 2 つ）、1 回だけ
assert.equal(gpuResetNow('again'), false);
assert.equal(called, 1);
await new Promise((r) => setTimeout(r, 60));
assert.equal(gpuResetNow('later'), true);
assert.equal(called, 2);

// 3. 1 つの処理が失敗しても、ほかは呼ばれる
let after = 0;
const warn = console.warn;
console.warn = () => {};
let thrown = false;
onGpuReset(() => { if (!thrown) { thrown = true; throw new Error('boom'); } });
onGpuReset(() => { after += 1; });
await new Promise((r) => setTimeout(r, 60));
gpuResetNow('throws');
console.warn = warn;
assert.equal(after, 1);

// 4. 画面のキャンバスを見張る：contextrestored で描き直す
const listeners = {};
watchGpuCanvas({ addEventListener: (t, fn) => { listeners[t] = fn; } }, 'fake');
assert.equal(typeof listeners.contextrestored, 'function');
await new Promise((r) => setTimeout(r, 60));
const before = called;
listeners.contextrestored();
assert.equal(called, before + 1);
watchGpuCanvas(null);   // キャンバスが無くても落ちない

// 5. 覚え場所を包んだ描画の部品が、node でも読みこめる（document の無い所で、包んだ Map を作るだけ）
for (const f of ['dungeonView', 'district3d', 'voidScenery', 'dungeonRealism', 'mapRealism', 'heroWebHud', 'minimap', 'debuffPanel', 'ringStrokeFx', 'glScene', 'glGround', 'garden3d', 'charmCanvas', 'kickFx', 'tentacleArt', 'camp3dKit', 'baseFixtures3d']) {
  await import(`../src/ui/${f}.js`);
}
await new Promise((r) => setTimeout(r, 60));
assert.equal(gpuResetNow('after imports'), true, '読みこんだ部品の処理を呼んでも落ちない');

console.log('gpu reset: ok');
