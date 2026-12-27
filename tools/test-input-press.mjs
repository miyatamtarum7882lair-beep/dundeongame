// File: tools/test-input-press.mjs
// 2026-12-09：左クリックの長押し（攻撃準備）を取りこぼさない・拘束中の押し付けとおねだりのキーを、キー設定から読む
import assert from 'node:assert/strict';
globalThis.HTMLElement ??= class {};   // Node にはない（キー入力の「文字入力中か」の判定だけで使う）
import { Input } from '../src/core/input.js';
import { DEFAULT_KEY_BINDINGS } from '../src/data/saveSchema.js';
import { deepMerge } from '../src/core/storage.js';
import { saveSchema } from '../src/data/saveSchema.js';

function makeInput() {
  const target = new EventTarget();
  const input = new Input(target);
  input.setBindings(DEFAULT_KEY_BINDINGS);
  input.gestures = true;
  return { input, target };
}
let captured = null;
const canvas = { setPointerCapture: (id) => { captured = id; } };
const down = (input, x = 100, y = 100, id = 1) => input.onPointerDown({ button: 0, clientX: x, clientY: y, pointerId: id, target: canvas, shiftKey: false });
const actions = (input) => input.drain().map((e) => e.action);

// ---- 押したら、キャンバスが捕まえる（ウィンドウの外で離しても届く） ----
{
  const { input } = makeInput();
  captured = null;
  down(input, 100, 100, 7);
  assert.equal(captured, 7, '押した指を捕まえる');
  assert.equal(input.press.id, 7);
}

// ---- ふつうに離す：クリック。後から来る lostpointercapture では何も起きない ----
{
  const { input } = makeInput();
  down(input);
  input.onPointerUp({ button: 0, clientX: 101, clientY: 100, pointerId: 1, shiftKey: false });
  input.onPointerCancel({ type: 'lostpointercapture', pointerId: 1 });
  assert.deepEqual(actions(input), ['click', 'struggle']);
}

// ---- 長押し（攻撃準備）のまま、中断された：撃たずに取り消す ----
for (const type of ['pointercancel', 'lostpointercapture']) {
  const { input } = makeInput();
  down(input);
  input.press.aim = true;   // app/aiming.js の aimFrame が立てる
  input.onPointerCancel({ type, pointerId: 1 });
  assert.equal(input.press, null, `${type}：押している状態を消す`);
  assert.deepEqual(actions(input), ['aimCancel'], `${type}：攻撃準備を取り消す`);
}

// ---- ウィンドウから離れた（Alt+Tab など）：長押しなら取り消し、ふつうの押下なら何も出さない ----
{
  const { input } = makeInput();
  down(input);
  input.press.aim = true;
  input.onBlur();
  assert.deepEqual(actions(input), ['aimCancel']);
  down(input);
  input.onBlur();
  assert.deepEqual(actions(input), []);
}

// ---- 別の指の pointercancel では、消さない ----
{
  const { input } = makeInput();
  down(input, 100, 100, 1);
  input.onPointerCancel({ type: 'pointercancel', pointerId: 2 });
  assert.ok(input.press, 'ほかの指の中断は関係ない');
}

// ---- 拘束中の押し付け：スキル 2 の F とは別のキー ----
{
  const { input } = makeInput();
  assert.ok(!input.is('selfPress', 'KeyF'), 'F はスキル 2 だけ');
  assert.ok(input.is('skill2', 'KeyF'));
  assert.ok(input.is('beg', 'KeyB'));
  input.onKeyDown({ key: 'h', code: 'KeyH', repeat: false, target: null, preventDefault() {} });
  assert.ok(input.isDown('selfPress'));
  input.onKeyDown({ key: 'f', code: 'KeyF', repeat: false, target: null, preventDefault() {} });
  input.onKeyUp({ key: 'h', code: 'KeyH' });
  assert.ok(!input.isDown('selfPress'), 'F を押していても、押し付けにならない');
}

// ---- 古いセーブ（selfPress・beg が無い）にも、初期のキーが補われる ----
{
  const old = structuredClone(saveSchema);
  delete old.settings.keyBindings.selfPress;
  delete old.settings.keyBindings.beg;
  const merged = deepMerge(saveSchema, old);
  assert.deepEqual(merged.settings.keyBindings.selfPress, ['KeyH']);
  assert.deepEqual(merged.settings.keyBindings.beg, ['KeyB']);
}

console.log('test-input-press: ok');
