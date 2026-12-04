// File: tools/test-fx-budget.mjs
// 2026-12-04：演出の粒の予算（ui/battleFx.js の budgetMul・push）。混んでくると新しい粒を減らし、上限では飾りから消す（数字・ふきだしは残す）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
globalThis.Path2D ??= class { constructor() {} addPath() {} };   // 描かないので、形だけ
const { BattleFx } = await import('../src/ui/battleFx.js');

const fx = new BattleFx(B, { hearts: null, kissMarks: null, getCam: () => ({ x: 0, y: 0 }), getSettings: () => ({ flashback: 'full' }) });
const burst = (count) => fx.fire({ type: 'burst', x: 0, y: 0, count, life: 5 });
assert.equal(fx.budgetMul(), 1, '空いていれば、そのまま');
burst(40);
assert.equal(fx.items.at(-1).parts.length, 40);
// 混ませる：粒がどんどん減る（消えはしない）
for (let i = 0; i < 80; i++) burst(40);
const late = fx.items.at(-1).parts.length;
assert.ok(late < 40 && late >= 1, `混んでいるほど、新しい粒は少ない（${late}）`);
assert.ok(fx.liveParts() <= 2400 + 40, `粒は予算のあたりで頭打ち（${fx.liveParts()}）`);
// 数字は、上限でも残る（飾りから消える）
fx.fire({ type: 'damage', x: 10, y: 10, text: 'EXP -100', style: 'exp' });
const dmg = fx.items.find((it) => it.kind === 'damage');
for (let i = 0; i < 400; i++) burst(4);
assert.ok(fx.items.includes(dmg), '上限を越えても、数字は残る');
assert.ok(fx.items.length <= 240);
// 時間がたって粒が消えれば、元に戻る
fx.update(10);
assert.equal(fx.liveParts(), 0);
assert.equal(fx.budgetMul(), 1);
console.log('fx budget: ok');
