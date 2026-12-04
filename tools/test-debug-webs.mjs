// File: tools/test-debug-webs.mjs
// 2026-12-04：デバッグ「女の子のスキルウェブを全て消す」「この敵のスキルウェブを消す」（core/debugTools.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { runDebugAction, DEBUG_ACTIONS } from '../src/core/debugTools.js';

const save = createDefaultSave();
const p = save.persistent;
p.skillTrees = { kissDevil: { pts: { charm: 40, cruel: 10, tease: 5 }, complete: true }, peachGal: { pts: { charm: 3 }, complete: false } };
p.webTrophies = { kissDevil: 4, peachGal: 1 };
assert.ok(DEBUG_ACTIONS.some((a) => a.id === 'clearGirlWebsAll' && a.group === 'all'), 'パネルに出る');

let r = runDebugAction('clearGirlWeb', save, B, { raceId: 'kissDevil' });
assert.ok(r.ok, r.message);
assert.equal(p.skillTrees.kissDevil, undefined, 'その子のウェブだけ消える');
assert.equal(p.webTrophies.kissDevil, undefined);
assert.ok(p.skillTrees.peachGal, 'ほかの子は残る');
assert.equal(runDebugAction('clearGirlWeb', save, B, {}).ok, false, '敵を選んでいないと使えない');

r = runDebugAction('clearGirlWebsAll', save, B);
assert.ok(r.ok, r.message);
assert.deepEqual(p.skillTrees, {});
assert.deepEqual(p.webTrophies, {});
console.log('debug webs: ok');
