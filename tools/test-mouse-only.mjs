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

// ---- 拠点の名札：重なる 2 つは、ずらして重ならないように・左上の表示も避ける ----
{
  const { placeBoxes, BASE_LABEL_AVOID } = await import('../src/ui/labelPlace.js');
  const box = (x, y, w, h, o) => ({ x: x + o.dx - w / 2, y: y + o.dy - 9, w, h });
  const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const items = [{ x: 600, y: 300, w: 100, h: 19 }, { x: 620, y: 302, w: 100, h: 19 }, { x: 900, y: 300, w: 80, h: 19 }];
  const offs = placeBoxes(items);
  const boxes = items.map((it, i) => box(it.x, it.y, it.w, it.h, offs[i]));
  assert.ok(!hit(boxes[0], boxes[1]), '重なっていた 2 つが、離れる');
  assert.deepEqual(offs[0], { dx: 0, dy: 0 }, '先の名札は、元の位置');
  assert.deepEqual(offs[2], { dx: 0, dy: 0 }, '離れている名札は、動かない');
  // 左上（レベルの丸の下）にかかる扉の名札は、避けて下へ
  // （ステージ 1 の扉：レベルの丸と堕ち度の間。上下だけでは置けないので、横にもずらす）
  const [d] = placeBoxes([{ x: 220, y: 112, w: 150, h: 19, priority: 1 }], BASE_LABEL_AVOID);
  assert.ok(!BASE_LABEL_AVOID.some((r) => hit(box(220, 112, 150, 19, d), r)), '左上の表示と重ならない');
  assert.ok(Math.abs(d.dy) <= 64 && Math.abs(d.dx) <= 80, '近くに置く');
  // 右上のミニマップ・場所の名前の行も避ける（2026-12-19。夢の門が 7 つになって、いちばん右の門の名札がミニマップの下にもぐっていた）
  {
    const { minimapAvoid } = await import('../src/ui/labelPlace.js');
    const mm = minimapAvoid(25, 19, 3, 40, 1280);
    assert.ok(mm.length === 2 && mm[0].x + mm[0].w === 1280 && mm[0].x <= 1280 - 25 * 3 - 16 && mm[0].y + mm[0].h >= 40 + 19 * 3, 'ミニマップの囲み');
    const avoid = [...BASE_LABEL_AVOID, ...mm];
    // 6 つ目の門の名札（先に置く）と、ミニマップにかかる 7 つ目の門の名札
    const gates = [{ x: 935, y: 70, w: 150, h: 19, priority: 1 }, { x: 1112, y: 102, w: 200, h: 19, priority: 1 }];
    const off = placeBoxes(gates, avoid);
    const b7 = box(gates[1].x, gates[1].y, gates[1].w, gates[1].h, off[1]);
    assert.ok(!avoid.some((r) => hit(b7, r)), '7 つ目の門の名札は、ミニマップ・場所の名前・拠点の用事と重ならない');
    assert.ok(!hit(b7, box(gates[0].x, gates[0].y, gates[0].w, gates[0].h, off[0])), 'となりの門の名札とも重ならない');
    assert.ok(b7.x >= 0 && b7.x + b7.w <= 1280 && b7.y >= 0, '画面の中');
  }
  // 向いている名札（priority 2）が先に場所を取る
  const pr = placeBoxes([{ x: 500, y: 400, w: 100, h: 19 }, { x: 500, y: 400, w: 100, h: 36, priority: 2 }]);
  assert.deepEqual(pr[1], { dx: 0, dy: 0 }, '向いている置き物の名札は、元の位置');
}

// ---- 拠点：離れた置き物をクリック → 歩いて、着いたらそのまま調べる（クリック 1 回で） ----
{
  const { B } = await import('../src/data/balance.js');
  const { createDefaultSave } = await import('../src/data/saveSchema.js');
  const { freshDreamHero } = await import('../src/core/storage.js');
  const { Exploration } = await import('../src/dungeon/exploration.js');
  const save = createDefaultSave();
  freshDreamHero(save);
  const ex = new Exploration(B, save);
  ex.startBase();
  const seen = [];
  ex.on('baseInteract', (u) => seen.push(u));
  const hero = ex.hero;
  const target = ex.units.filter((u) => u.kind === 'prop' && u.prop.kind !== 'door')
    .sort((a, b) => Math.max(Math.abs(a.tx - hero.tx), Math.abs(a.ty - hero.ty)) - Math.max(Math.abs(b.tx - hero.tx), Math.abs(b.ty - hero.ty)))
    .find((u) => Math.max(Math.abs(u.tx - hero.tx), Math.abs(u.ty - hero.ty)) >= 3);
  assert.ok(target, '離れた置き物がある');
  ex.clickTile(target.tx, target.ty);
  assert.ok(ex.travel, 'クリックで、そこへ歩き始める');
  for (let i = 0; i < 60 && ex.travel; i++) ex.travelStep();
  assert.equal(ex.travel, null, '着いて止まる');
  assert.equal(seen.length, 1, '着いたら、1 回だけ調べる');
  assert.equal(seen[0], target, 'クリックした置き物を');
}

// ---- 選択肢の制限時間（設定 decisionTimerScale）：止める＝0・標準＝1・範囲の外はそろえる ----
{
  const { decisionSpeed } = await import('../src/core/timeMode.js');
  const { B } = await import('../src/data/balance.js');
  assert.equal(decisionSpeed({ decisionTimerScale: 0 }, B), 0, '止める');
  assert.equal(decisionSpeed({}, B), 1, '設定が無ければ標準');
  assert.equal(decisionSpeed({ decisionTimerScale: 0.5 }, B), 0.5, '長め');
  assert.equal(decisionSpeed({ decisionTimerScale: 9 }, B), B.decision.speedMax, '速すぎない');
  assert.equal(decisionSpeed({ decisionTimerScale: 0.1 }, B), B.decision.speedMin, '遅すぎない（止めるのは 0 だけ）');

  // おかわりの誘い：設定に合わせて時間が進む・止めると答えるまで待つ
  const { climaxMethods } = await import('../src/battle/combatClimax.js');
  const mk = (scale) => {
    const answers = [];
    const c = { B, save: { settings: { decisionTimerScale: scale } }, encore: { age: 0, timeoutSec: 6 }, answerEncore: (a) => answers.push(a) };
    return { c, answers };
  };
  const stop = mk(0);
  for (let i = 0; i < 100; i++) climaxMethods.encoreUpdate.call(stop.c, 1);
  assert.deepEqual(stop.answers, [], '止めると、いつまでも待つ');
  const slow = mk(0.5);
  for (let i = 0; i < 11; i++) climaxMethods.encoreUpdate.call(slow.c, 1);
  assert.deepEqual(slow.answers, [], '長め：6 秒の誘いが、11 秒たっても残る');
  climaxMethods.encoreUpdate.call(slow.c, 1);
  assert.deepEqual(slow.answers, ['timeout'], '長め：12 秒で時間切れ');
}

// ---- Q&A に、マウスでの戦い方がある（案内猫・魔法使いちゃん） ----
{
  const { guideTopics } = await import('../src/ui/guideCatView.js');
  const { mageTopics } = await import('../src/ui/companionView.js');
  const { B } = await import('../src/data/balance.js');
  const cat = guideTopics(B).find((t) => t.id === 'controls');
  assert.ok(cat && cat.a.some((t) => t.includes('フリック')) && cat.a.some((t) => t.includes('長押し')), '案内猫が、フリックと長押しを教える');
  const mage = mageTopics(B).find((t) => t.id === 'controls');
  assert.ok(mage && !mage.a.some((t) => t.includes('にゃ')), '魔法使いちゃんの口調になっている');
}

// ---- 移動：暗がり・壁をクリック → 行ける所のうち、そこにいちばん近いマスまで歩く ----
{
  const { B } = await import('../src/data/balance.js');
  const { createDefaultSave } = await import('../src/data/saveSchema.js');
  const { freshDreamHero } = await import('../src/core/storage.js');
  const { Exploration } = await import('../src/dungeon/exploration.js');
  const save = createDefaultSave();
  freshDreamHero(save);
  const ex = new Exploration(B, save);
  ex.startBase();
  const hero = ex.hero;
  const w = ex.map.w;
  // まだ見ていないことにした、離れた歩けるマス
  let far = null;
  for (let y = 0; y < ex.map.h && !far; y++) for (let x = 0; x < w; x++) {
    if (ex.walk(x, y) && !ex.unitAt(x, y) && Math.max(Math.abs(x - hero.tx), Math.abs(y - hero.ty)) >= 5) { far = { x, y }; break; }
  }
  assert.ok(far, '離れた床がある');
  ex.map.explored[far.y * w + far.x] = 0;
  const d0 = (far.x - hero.tx) ** 2 + (far.y - hero.ty) ** 2;
  ex.clickTile(far.x, far.y);
  assert.ok(ex.travel, '暗がりをクリックしても、歩き始める');
  const dt = (ex.travel.tx - far.x) ** 2 + (ex.travel.ty - far.y) ** 2;
  assert.ok(dt < d0, 'クリックした所へ近づく');
  assert.ok(ex.map.explored[ex.travel.ty * w + ex.travel.tx], '行き先は、見たことのあるマス');
  ex.travel = null;
  // 自分のすぐ裏の、自分より近づけない所：何もしない
  const none = ex.nearestReachableToward(hero.tx, hero.ty);
  assert.equal(none, null, '今の場所がいちばん近いなら、歩かない');
}

// ---- 敵の番のあいだのクリック・フリック：最後の 1 つを取っておいて、自分の番に使う ----
{
  const { B } = await import('../src/data/balance.js');
  const { createDefaultSave } = await import('../src/data/saveSchema.js');
  const { freshDreamHero } = await import('../src/core/storage.js');
  const { Exploration } = await import('../src/dungeon/exploration.js');
  const save = createDefaultSave();
  freshDreamHero(save);
  const ex = new Exploration(B, save);
  ex.startBase();
  const hero = ex.hero;
  const flick = (dx) => ({ action: 'attackDir', dx, dy: 0, source: 'pointer', shift: false, repeat: false });
  // 敵の番（soon）：受け付けないが、取っておく。2 つ来たら、最後の 1 つ
  ex.handleEvents([flick(-1), flick(1)], false, { soon: true });
  assert.equal(ex.buffer, null, '敵の番のあいだは、まだ動かない');
  ex.handleEvents([], true);
  assert.ok(ex.buffer?.kind === 'attack' && ex.buffer.dx === 1, '自分の番になったら、最後のフリックを使う');
  ex.buffer = null;
  // 選択肢・シーンの最中（soon でない）：取っておかない
  ex.handleEvents([flick(1)], false);
  ex.handleEvents([], true);
  assert.equal(ex.buffer, null, 'シーンの最中のクリックは捨てる');
  // 古すぎる操作（pointerHoldSec より前）は、使わない
  ex.handleEvents([flick(1)], false, { soon: true });
  ex.heldPointer.at -= (B.explore.pointerHoldSec + 1) * 1000;
  ex.handleEvents([], true);
  assert.equal(ex.buffer, null, '古い操作は捨てる');
  // キーボードの操作は、今までどおり捨てる（押しっぱなしで繰り返すので）
  ex.handleEvents([{ action: 'wait', source: 'key', shift: false, repeat: false }], false, { soon: true });
  ex.handleEvents([], true);
  assert.equal(ex.buffer, null, 'キーは取っておかない');
  // 自分の番が来たあとに新しいクリックがあれば、そちらを使う
  ex.handleEvents([flick(-1)], false, { soon: true });
  ex.handleEvents([{ action: 'clickTile', tx: hero.tx, ty: hero.ty, source: 'pointer', shift: false, repeat: false }], true);
  assert.equal(ex.buffer?.kind, 'wait', '新しいクリックを優先（自分をクリック＝足踏み）');
}

// ---- 自分の番の始め（連打を捨てる 0.4 秒）に押したキー（2026-12-23）：最後の 1 つを、明けた瞬間に使う ----
{
  const { B } = await import('../src/data/balance.js');
  const { createDefaultSave } = await import('../src/data/saveSchema.js');
  const { freshDreamHero } = await import('../src/core/storage.js');
  const { Exploration } = await import('../src/dungeon/exploration.js');
  const save = createDefaultSave();
  freshDreamHero(save);
  const ex = new Exploration(B, save);
  ex.startBase();
  const key = (action, o = {}) => ({ action, source: 'key', shift: false, repeat: false, ...o });
  const lock = () => { ex.buffer = null; ex.startHeroTurn(true); assert.ok(ex.turnLockSec > 0); };
  const open = (evs = []) => { ex.turnLockSec = 0; ex.handleEvents(evs, true); };
  lock();
  ex.handleEvents([key('guard'), key('wait')], true);
  assert.equal(ex.buffer, null, '捨てる時間のあいだは、まだ動かない');
  open();
  assert.equal(ex.buffer?.kind, 'wait', '最後のキーを使う');
  ex.buffer = null;
  ex.handleEvents([], true);
  assert.equal(ex.buffer, null, '使うのは 1 回だけ');
  // Q（向いている方へ攻撃）
  lock();
  ex.handleEvents([key('weaponSwitch')], true);
  open();
  assert.equal(ex.buffer?.kind, 'attack');
  // 続けて押した 2 つの方向は、斜め
  lock();
  ex.handleEvents([key('up'), key('right')], true);
  assert.equal(ex.heldKeys.evs.length, 2);
  open();
  assert.ok(ex.buffer?.dx === 1 && ex.buffer?.dy === -1, '斜めになる');
  // 押しっぱなしの繰り返しは、取っておかない
  lock();
  ex.handleEvents([key('wait', { repeat: true })], true);
  open();
  assert.equal(ex.buffer, null, '押しっぱなしは、取っておかない');
  // 明けたときに新しいキーがあれば、そちら
  lock();
  ex.handleEvents([key('wait')], true);
  open([key('guard')]);
  assert.equal(ex.buffer?.kind, 'guard');
  // あとから押したほう（キー → フリック・フリック → キー）
  const flick = { action: 'attackDir', dx: 1, dy: 0, source: 'pointer', shift: false, repeat: false };
  lock();
  ex.handleEvents([key('wait')], true); ex.handleEvents([flick], true);
  open();
  assert.equal(ex.buffer?.kind, 'attack', 'あとのフリック');
  lock();
  ex.handleEvents([flick], true); ex.handleEvents([key('wait')], true);
  open();
  assert.equal(ex.buffer?.kind, 'wait', 'あとのキー');
  // 選択肢・シーンが入った・古い・次の番になった：捨てる
  lock();
  ex.handleEvents([key('wait')], true); ex.handleEvents([], false);
  open();
  assert.equal(ex.buffer, null, 'シーンが入ったら捨てる');
  lock();
  ex.handleEvents([key('wait')], true); ex.heldKeys.at -= (B.explore.keyHoldSec + 1) * 1000;
  open();
  assert.equal(ex.buffer, null, '古いキーは捨てる');
  lock();
  ex.handleEvents([key('wait')], true); lock();
  open();
  assert.equal(ex.buffer, null, '前の番のキーは、持ちこさない');
  // 動けない番
  ex.combat.stunTurns = 1;
  lock();
  ex.handleEvents([key('wait')], true);
  assert.equal(ex.heldKeys, null, '動けない番のキーは、取っておかない');
  assert.ok(B.explore.keyHoldSec > B.turn.inputLockSec, '捨てる時間の始めに押しても、明けるまで持つ');
}

console.log('test-mouse-only: ok');
