// File: tools/test-char-clear.mjs
// 2026-12-23：演出が、キャラの居場所を隠さない
//   ・型紙に入れる子（ui/spriteClear.js の maskable）：隠れている子・透明な子・倒れて消える子は、入れない（居場所がばれないように）
//   ・pass：そこまでに描いたものだけを抜く cut・入れ子・だれもいないときは、裏の絵を使わない
//   ・first：まだ空の画面に、じかに描いて、じかに抜く（裏の絵を使わない。2026-12-27）
//   ・床に書いた文字（viewZoom.textAt の low）は、体のうしろ。ふつうの文字は、上
//   ・組の札（ui/signatureView.js の groupLabelSpot）は、体にも、ほかの札にも重ならない所へ
//   ・演出の組分け（ui/battleFx.js の fxLayerOf）：床・体にかかる・当たった一瞬の印・文字
//   ・煙（両端しか無い）と斬撃（中心だけ）が、正しい場所に描かれる
//   ・数字は、顔をよける
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
globalThis.Path2D ??= class { arc() {} moveTo() {} lineTo() {} closePath() {} bezierCurveTo() {} quadraticCurveTo() {} ellipse() {} rect() {} addPath() {} };

/** 描いた命令を書きとめる、にせの canvas */
const calls = [];
function fakeCtx(name, width = 1280, height = 720) {
  const g = { name, canvas: { name, width, height }, shadowBlur: 0, globalAlpha: 1, globalCompositeOperation: 'source-over' };
  const stack = [];
  g.save = () => { stack.push([g.globalAlpha, g.globalCompositeOperation]); };
  g.restore = () => { [g.globalAlpha, g.globalCompositeOperation] = stack.pop() ?? [1, 'source-over']; };
  const p = new Proxy(g, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'getTransform') return () => ({});
      if (k === 'createRadialGradient' || k === 'createLinearGradient') return () => ({ addColorStop() {} });
      if (k === 'measureText') return () => ({ width: 10 });
      return (...a) => { calls.push({ on: name, fn: String(k), a, op: t.globalCompositeOperation, alpha: t.globalAlpha }); };
    },
    set(t, k, v) { t[k] = v; return true; }
  });
  g.canvas.getContext = () => p;
  return p;
}
let made = 0;
globalThis.document ??= { createElement: () => { made += 1; const c = fakeCtx(`裏${made}`, 0, 0); return c.canvas; } };

const { createSpriteClear, maskable, cutTo } = await import('../src/ui/spriteClear.js');
const { viewZoom } = await import('../src/ui/viewZoom.js');
const { groupLabelSpot } = await import('../src/ui/signatureView.js');
const { BattleFx, fxLayerOf } = await import('../src/ui/battleFx.js');

// 型紙に入れる子
assert.equal(maskable({ kind: 'hero' }), true);
assert.equal(maskable({ kind: 'enemy' }), true);
assert.equal(maskable({ kind: 'adventurer' }), true);
for (const u of [null, { kind: 'prop' }, { kind: 'statue' }, { kind: 'enemy', hiding: true }, { kind: 'enemy', cloaked: true }, { kind: 'enemy', fallK: 0.2 }]) assert.equal(maskable(u), false, `入れない：${JSON.stringify(u)}`);
assert.equal(maskable({ kind: 'enemy', appearFx: { at: 10, dur: 2 } }, 11), false, '現れるところ');
assert.equal(maskable({ kind: 'enemy', appearFx: { at: 10, dur: 2 } }, 13), true, '現れ終わった');

// pass：抜く順・入れ子・だれもいない
{
  const view = (unit) => ({ unit, v: { x: 5, y: 6, noShadow: false, draw(g) { assert.equal(this.x, 0); assert.equal(this.noShadow, true); g.fillRect(0, 0, 1, 1); } }, q: { x: 100, y: 200, s: 1 } });
  let drawn = [view({ kind: 'hero' }), view({ kind: 'enemy', hiding: true })];
  const sc = createSpriteClear({ B, viewZoom, getDrawn: () => drawn });
  const g = fakeCtx('画面');
  sc.frame();
  const seen = [];
  sc.pass(g, true, (f, cut) => {
    seen.push(f.name); f.fillRect(0, 0, 9, 9); cut(1); f.fillRect(0, 0, 8, 8);
    sc.pass(f, true, (f2) => seen.push(f2.name));   // 入れ子：そのまま、同じ絵に
  });
  assert.equal(sc.debug().count, 1, '隠れている子は、型紙に入れない');
  assert.equal(drawn[0].v.x, 5, '描いたあと、姿の置き場所を戻す');
  assert.equal(drawn[0].v.noShadow, false);
  assert.notEqual(seen[0], '画面', '裏の絵に描く');
  assert.equal(seen[1], seen[0]);
  const on = calls.filter((c) => c.on === seen[0] && ['fillRect', 'drawImage'].includes(c.fn));
  assert.deepEqual(on.map((c) => [c.fn, c.op === 'destination-out' ? c.alpha : null]), [['fillRect', null], ['drawImage', 1], ['fillRect', null], ['drawImage', B.render.charMask.fx]], '床のものは、ぜんぶ抜いてから、体にかかる演出を描いて、fx の強さで抜く');
  assert.equal(calls.filter((c) => c.on === '画面' && c.fn === 'drawImage').length, 1);
  // 演出が無い・消してある・だれもいない：そのまま
  for (const off of ['on', 'enabled', 'empty']) {
    sc.enabled = off !== 'enabled';
    if (off === 'empty') { drawn = []; sc.frame(); }
    let where = null;
    sc.pass(g, off !== 'on', (f, cut) => { where = f.name; cut(1); });
    assert.equal(where, '画面', off);
  }
}

// first：じかに描いて、まとめて抜く
{
  const drawn = [{ unit: { kind: 'hero' }, v: { x: 0, y: 0, draw(g) { g.fillRect(0, 0, 1, 1); } }, q: { x: 100, y: 200, s: 1 } }];
  const sc = createSpriteClear({ B, viewZoom, getDrawn: () => drawn });
  const g = fakeCtx('画面1');
  sc.frame();
  const { floor, fx, tint } = B.render.charMask;
  sc.first(g, true, (f, cut) => { assert.equal(f.name, '画面1', '裏の絵を使わない'); f.fillRect(0, 0, 9, 9); cut(floor); f.fillRect(0, 0, 8, 8); cut(cutTo(fx, tint)); f.fillRect(0, 0, 7, 7); cut(tint); });
  const on = calls.filter((c) => c.on === '画面1' && ['fillRect', 'drawImage'].includes(c.fn));
  assert.deepEqual(on.map((c) => (c.op === 'destination-out' ? '抜く' : '描く')), ['描く', '抜く', '描く', '抜く', '描く', '抜く']);
  const left = (1 - on[3].alpha) * (1 - on[5].alpha);
  assert.ok(Math.abs(left - (1 - fx)) < 1e-9, '2 回抜かれる演出も、合わせて fx の強さ');
  assert.equal(on[5].alpha, tint, '画面の色付けは、少しだけ抜く');
  let n = 0;
  sc.first(g, false, (f, cut) => { cut(1); n = calls.filter((c) => c.on === '画面1' && c.op === 'destination-out').length; });
  assert.equal(n, 3, 'タイトルの画面などでは、抜かない');
}

// 床に書いた文字は、体のうしろ（under の中）・ふつうの文字は、そのあと
{
  const order = [];
  const g = fakeCtx('画面2');
  const gg = fakeCtx('床');
  const { persp } = viewZoom;
  const on0 = persp.on;
  const ground0 = persp.ground;
  viewZoom.under = (to, draw) => { order.push('under'); draw(fakeCtx('裏の床')); order.push('/under'); };
  persp.on = true;
  persp.ground = (x, y) => ({ x, y, s: 1 });
  gg.__ground = { g, ox: 0, oy: 0, k: 1, lw: 1280, lh: 720, texts: [], low: [], sh: 0 };
  viewZoom.textAt(gg, 1, 2, (to) => order.push(`札@${to.name}`));
  viewZoom.textAt(gg, 1, 2, (to) => order.push(`数字@${to.name}`), { low: true });
  viewZoom.groundEnd(g, gg);
  assert.deepEqual(order, ['under', '数字@裏の床', '/under', '札@画面2']);
  persp.on = on0;
  persp.ground = ground0;
  viewZoom.under = null;
}

// 組の札の置き場所
{
  const T = 60;
  const toScreen = (x, y, dy) => ({ x: x * T, y: (y + dy) * T });
  const body = (x, y) => ({ x0: x * T - 24, x1: x * T + 24, y0: y * T - 96, y1: y * T });
  const tiles = [];
  for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) tiles.push({ x, y });
  const from = { x: 2, y: 2 };
  const place = (taken, o = {}) => groupLabelSpot({ tiles, from, half: 40, toScreen, taken, ...o });
  assert.deepEqual([place([]).x, place([]).y, place([]).up], [2, 2, true], '空いていれば、もとの所');
  for (const at of [[2, 2], [2, 3]]) {
    const taken = [body(...at)];
    const s = place(taken);
    assert.ok(!taken.some((q) => s.rect.x0 < q.x1 && s.rect.x1 > q.x0 && s.rect.y0 < q.y1 && s.rect.y1 > q.y0), `立っている子（${at}）に重ならない`);
  }
  const first = place([]);
  const second = place([first.rect]);
  assert.ok(second.x !== first.x || second.y !== first.y || second.up !== first.up, 'もう置いた札にも重ならない');
  const full = place([{ x0: -1e4, x1: 1e4, y0: -1e4, y1: 1e4 }]);
  assert.deepEqual([full.x, full.y, full.up], [2, 2, true], 'どこも空いていなければ、もとの所');
  const dark = place([body(2, 2), body(2, 3)], { ok: (x) => x >= 3 });
  assert.ok(dark.x >= 3 || (dark.x === 2 && dark.y === 2), '見えないマスには置かない');
}

// 演出の組分けと、置き場所
assert.deepEqual(['glyph', 'tileMark', 'telegraph', 'motes', 'cloud', 'impact', 'slash', 'damage', 'bubble'].map((kind) => fxLayerOf({ kind })), ['under', 'under', 'under', 'over', 'over', 'hit', 'hit', 'text', 'text']);
{
  const fx = new BattleFx(B, { hearts: { burst() {}, items: [] }, kissMarks: { stamp() {} }, getCam: () => ({ x: 1000, y: 500 }), getSettings: () => ({}) });
  fx.fire({ type: 'sparks', x: 1100, y: 600 });
  assert.equal(fxLayerOf(fx.items[0]), 'hit', '当たった火花は、体の上に出す');
  fx.fire({ type: 'sparkle', x: 1100, y: 600 });
  assert.equal(fxLayerOf(fx.items[1]), 'over');
  // 遠近で描いたときの、煙と斬撃の場所（前は、どちらも、画面の外・ちがう所に描かれていた）
  const { persp } = viewZoom;
  const keep = [persp.on, persp.ground];
  persp.on = true;
  persp.ground = (x, y) => ({ x: x + 10, y: y + 20, s: 1.5 });
  fx.items = [];
  fx.fire({ type: 'cloud', from: { x: 1100, y: 600 }, to: { x: 1200, y: 600 }, count: 6, r: [10, 40], life: 1, spanSec: 0.01, spread: 0, lift: 0 });
  fx.fire({ type: 'slash', x: 1200, y: 650, dx: 1, dy: 0 });
  for (const it of fx.items) it.age = it.life * 0.5;
  const g = fakeCtx('演出');
  calls.length = 0;
  fx.drawWorld(g, 'over');
  const puffs = calls.filter((c) => c.fn === 'arc');
  assert.ok(puffs.length >= 3, '煙が描かれる');
  for (const c of puffs) { assert.ok(c.a[0] > 110 && c.a[0] <= 211 && Math.abs(c.a[1] - 120) < 2, `煙は、両端のあいだに（${c.a[0]}, ${c.a[1]}）`); assert.ok(c.a[2] >= 10 * 0.7 * 1.5, '玉の大きさは、奥行きに合わせる'); }
  calls.length = 0;
  fx.drawWorld(g, 'hit');
  const arc = calls.find((c) => c.fn === 'arc');
  assert.deepEqual(arc.a.slice(0, 2), [1200 - 30 - 1000 + 10, 650 - 500 + 20], '斬撃は、当たった所のすぐ手前に');
  // 'fx' は、これまでどおり、床・体・印をまとめて
  calls.length = 0;
  fx.drawWorld(g, 'fx');
  assert.ok(calls.filter((c) => c.fn === 'arc').length >= puffs.length + 1);
  [persp.on, persp.ground] = keep;

  // 数字は、顔をよける（どの向きも空いていれば、かならず）
  const plain = new BattleFx(B, { hearts: {}, kissMarks: {}, getCam: () => ({ x: 0, y: 0 }), getSettings: () => ({}) });
  plain.getHero = () => ({ x: 600, top: 300, feet: 396 });
  plain.getObstacles = () => ({ girls: [{ x: 660, y: 396, s: 1 }] });
  const on1 = persp.on;
  persp.on = false;
  const over = (it) => { let n = 0; for (const f of plain.faceRects()) for (let a = 0; a < 0.8; a += 0.1) { const r = 48 * (1 - (1 - a) ** 2); if (it.x + 40 > f.x0 && it.x - 40 < f.x1 && it.y - r + 10 > f.y0 && it.y - r - 10 < f.y1) n += 1; } return n; };
  assert.equal(plain.faceRects().length, 2);
  for (let i = 0; i < 4; i++) plain.fire({ type: 'damage', x: 600, y: 330, text: '我慢 -21', color: '#fff' });
  plain.fire({ type: 'expGain', x: 660, y: 330, amount: 24, ref: 100 });
  const first = plain.items[0];
  assert.ok(first.x !== 600 || first.y !== 330, '顔の上には出さない');
  assert.equal(over(first), 0, `ひとつめの数字は、顔にかからない（${first.x}, ${first.y}）`);
  assert.equal(new Set(plain.items.map((it) => `${Math.round(it.x)},${Math.round(it.y)}`)).size, plain.items.length, '数字どうしも、別の場所に');
  persp.on = on1;
}
console.log('test-char-clear: ok');
