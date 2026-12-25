// File: tools/test-portrait-loader.mjs
// 2026-12-25：一枚絵の無い子を、毎フレーム探し直さない
//   ・無かった子は、しばらく（cfg.retrySec）探し直さない。時間がたてば、もう一度だけ探す
//   ・設定したら、すぐ出る。消したら、すぐ探し直す。探している最中に設定しても、設定した絵が勝つ
//   ・絵のある子は、1 回読んだら、もう読まない
import assert from 'node:assert/strict';
import fs from 'node:fs';

let now = 1000;
Object.defineProperty(globalThis, 'performance', { value: { now: () => now }, configurable: true });
globalThis.document = { baseURI: 'http://game/' };
globalThis.window = {};
const asked = [];
const files = new Set();
globalThis.Image = class { set src(url) { asked.push(url.split('/').pop()); queueMicrotask(() => (files.has(url.split('/').pop()) ? this.onload() : this.onerror({}))); } };
const bitmap = (blob) => ({ of: blob, width: 10, height: 10, closed: false, close() { this.closed = true; } });
globalThis.createImageBitmap = async (blob) => bitmap(blob);

// にせの IndexedDB（portraitLoader が使う分だけ）
const store = new Map();
let reads = 0;
let gate = null;   // 読むのを待たせる
globalThis.indexedDB = {
  open() {
    const req = {};
    queueMicrotask(() => {
      req.result = {
        close() {},
        transaction() {
          const tx = {};
          const done = (result) => { const r = { result }; Promise.resolve(gate).then(() => tx.oncomplete?.()); return r; };
          tx.objectStore = () => ({ get: (id) => { reads += 1; return done(store.get(id)); }, put: (v, id) => { store.set(id, v); return done(); }, delete: (id) => { store.delete(id); return done(); } });
          return tx;
        }
      };
      req.onsuccess();
    });
    return req;
  }
};

// import.meta.env は vite だけのもの：読む所を置きかえて、別のファイルとして読む
const src = fs.readFileSync(new URL('../src/ui/portraitLoader.js', import.meta.url), 'utf8');
const load = async (list) => {
  const code = src.replaceAll('import.meta.env.BASE_URL', "'./'").replace("'../core/imageStore.js'", `'${new URL('../src/core/imageStore.js', import.meta.url).href}'`).replaceAll('__PORTRAIT_FILES__', list ? JSON.stringify(list) : 'undefined');
  return import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
};
const blob = (name) => ({ name, size: 5, type: 'image/png', slice() { return this; } });
const reset = () => { asked.length = 0; reads = 0; };

{
  const P = await load(null);
  P.initPortraitLoader({ portrait: {} });
  // 60 フレームぶん、毎フレームたずねる
  for (let i = 0; i < 60; i++) { await P.preloadPortrait('nobody'); now += 16; }
  assert.equal(P.getPortrait('nobody'), null);
  assert.deepEqual([reads, asked.length], [1, 4], '探すのは 1 回だけ');
  now += 9000;
  await P.preloadPortrait('nobody');
  assert.equal(reads, 1, 'まだ探し直さない');
  now += 1000;
  files.add('nobody.jpg');
  await P.preloadPortrait('nobody');
  assert.ok(P.getPortrait('nobody'), '時間がたてば、探し直す（途中で足した絵も出る）');
  assert.equal(reads, 2);
  reset();
  await P.preloadPortrait('nobody');
  assert.deepEqual([reads, asked.length], [0, 0], '絵のある子は、もう読まない');

  // 設定・消す
  await P.preloadPortrait('girl');
  assert.equal((await P.importPortrait('girl', blob('a.png'))).ok, true);
  assert.equal(P.getPortrait('girl').of.name, 'a.png', '設定したら、すぐ出る');
  await P.removePortrait('girl');
  reset();
  await P.preloadPortrait('girl');
  assert.equal(reads, 1, '消したあとは、すぐ探し直す');
  store.set('girl', blob('b.png'));
  await P.removePortrait('girl');
  store.set('girl', blob('b.png'));
  await P.preloadPortrait('girl');
  assert.equal(P.getPortrait('girl').of.name, 'b.png');

  // 探している最中に設定した：設定した絵が残り、「無い」とは覚えない
  let open;
  gate = new Promise((r) => { open = r; });
  const slow = P.preloadPortrait('late');
  await new Promise((r) => setTimeout(r));
  gate = null;
  assert.equal((await P.importPortrait('late', blob('c.png'))).ok, true);
  open();
  await slow;
  assert.equal(P.getPortrait('late').of.name, 'c.png');
  assert.equal(P.getPortrait('late').closed, false);
}

// 作り置きの一覧があるとき（ビルドしたゲーム）：無いファイルは、たずねない
{
  const P = await load(['here.jpg', 'head~bust.webp']);
  P.initPortraitLoader({ portrait: {} });
  files.add('here.jpg');
  files.add('head~bust.webp');
  reset();
  await P.preloadPortrait('nobody2');
  await P.preloadPortrait('here');
  await P.preloadPortrait('head~bust');
  assert.deepEqual(asked, ['here.jpg', 'head~bust.webp']);
  assert.ok(P.getPortrait('here') && P.getPortrait('head~bust') && !P.getPortrait('nobody2'));
}
const cfg = fs.readFileSync(new URL('../vite.config.js', import.meta.url), 'utf8');
assert.match(cfg, /__PORTRAIT_FILES__: command === 'build'/, '開発サーバーには渡さない（足した絵がすぐ出るように）');
console.log('test-portrait-loader: ok');
