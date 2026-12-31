// File: tools/test-base-todo-light.mjs
// 能力だけ失った場合も、拠点で知らせる。確認だけではセーブは変わらない。
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { baseTodo, baseNoticeOf } from '../src/battle/baseTodo.js';
import { loseHeroNode, restoreHeroWeb } from '../src/battle/heroWeb.js';
const p = createDefaultSave().persistent;
const priest = { speciesId: 'priest' }, potion = { prop: { kind: 'levelPotion' } };
for (const rp of [0, 1e7]) {
  p.rp = rp;
  assert.equal(baseTodo(p, B).web, 0);
  assert.equal(baseNoticeOf(baseTodo(p, B), priest), null);
  loseHeroNode(p, 'manaCycle', 'absorb');
  const before = structuredClone(p);
  const todo = baseTodo(p, B);
  assert.equal(todo.web, 1);
  assert.ok(todo.level && baseNoticeOf(todo, priest) && baseNoticeOf(todo, potion));
  assert.deepEqual(p, before);
  restoreHeroWeb(p);
  assert.equal(baseNoticeOf(baseTodo(p, B), potion), null);
  assert.equal(p.rp, rp);
}
assert.equal(baseTodo(null, B).web, 0);

console.log('base todo light: ok');
