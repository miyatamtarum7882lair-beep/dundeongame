// File: tools/test-mouse-only.mjs
// 2026-12-09：マウスだけで遊ぶための操作（右ボタンの長押しで調べる・長押しの長さ・全画面を覚える）と、配った exe でのデバッグの扱い
import assert from 'node:assert/strict';
globalThis.HTMLElement ??= class {};   // Node にはない（キー入力の「文字入力中か」の判定だけで使う）
import { Input } from '../src/core/input.js';
import { DEFAULT_KEY_BINDINGS, saveSchema } from '../src/data/saveSchema.js';
import { deepMerge } from '../src/core/storage.js';
import { DEBUG_ENABLED } from '../src/core/debugFlag.js';
import { BATTLE } from '../src/data/balance/battle.js';
import { isApp, isFullscreen, quitGame } from '../src/core/shell.js';

function makeInput() {
  const input = new Input(new EventTarget());
  input.setBindings(DEFAULT_KEY_BINDINGS);
  return input;
}
const rightDown = (input, x = 100, y = 100) => input.onPointerDown({ button: 2, clientX: x, clientY: y, pointerId: 1, target: {}, shiftKey: false });

// ---- 右ボタンを押す：向きを変える（look）と、長押しの記録が始まる ----
{
  const input = makeInput();
  rightDown(input, 120, 80);
  assert.ok(input.rightPress, '右の長押しの記録が始まる');
  assert.equal(input.rightPress.x, 120);
  assert.equal(input.rightPress.done, false);
  assert.deepEqual(input.drain().map((e) => e.action), ['look'], '押した瞬間は、今までどおり向きを変える');
  input.onPointerUp({ button: 2, clientX: 120, clientY: 80, pointerId: 1 });
  assert.equal(input.rightPress, null, '離したら消える');
  assert.equal(input.pointer.rightDown, false);
}

// ---- 押したまま動かす：動いた幅を覚える（main.js が、なぞったら調べない） ----
{
  const input = makeInput();
  rightDown(input, 100, 100);
  input.onPointerMove({ clientX: 130, clientY: 100, buttons: 2, ctrlKey: false, target: {} });
  assert.equal(input.rightPress.maxD, 30);
}

// ---- 離したのを取りこぼした（ウィンドウの外で離した）：次に動かしたときに消える ----
{
  const input = makeInput();
  rightDown(input);
  input.onPointerMove({ clientX: 100, clientY: 100, buttons: 0, ctrlKey: false, target: {} });
  assert.equal(input.rightPress, null);
}

// ---- ウィンドウから離れた・タッチが中断された：消える ----
{
  const input = makeInput();
  rightDown(input);
  input.onBlur();
  assert.equal(input.rightPress, null, 'blur');
  rightDown(input);
  input.onPointerCancel({ type: 'pointercancel', pointerId: 1 });
  assert.equal(input.rightPress, null, 'pointercancel');
}

// ---- 左ボタンでは、右の長押しの記録は始まらない ----
{
  const input = makeInput();
  input.onPointerDown({ button: 0, clientX: 100, clientY: 100, pointerId: 1, target: {}, shiftKey: false });
  assert.equal(input.rightPress, null);
}

// ---- 長押しの長さ：短い < 標準 < 長い。標準は今までと同じ ----
{
  const M = BATTLE.aim.holdSpeedMul;
  assert.equal(M.normal, 1);
  assert.ok(M.short < 1 && M.long > 1);
}

// ---- 古いセーブにも、長押しの長さ・全画面の設定が補われる ----
{
  const old = structuredClone(saveSchema);
  delete old.settings.holdSpeed;
  delete old.settings.fullscreen;
  const merged = deepMerge(saveSchema, old);
  assert.equal(merged.settings.holdSpeed, 'normal');
  assert.equal(merged.settings.fullscreen, false);
}

// ---- デバッグ：開発中（vite）でも ?debug でもなければ、使えない（配った exe と同じ） ----
assert.equal(DEBUG_ENABLED, false);

// ---- アプリの窓口が無いとき（ブラウザ・Node）：終了は何もしない・全画面ではない ----
{
  assert.equal(isApp(), false);
  assert.equal(await isFullscreen(), false);
  quitGame();   // 落ちない
}

console.log('test-mouse-only: ok');
