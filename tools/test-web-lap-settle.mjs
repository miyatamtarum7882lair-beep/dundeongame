// File: tools/test-web-lap-settle.mjs
// 2026-12-02：1 つのゾーンだけが周を先に進まない。周の終わりを越えた点は、遅れているゾーンへ回る（外周が開かないままにならない）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { addTreePoints, treeView, lapsDone, lapEndOf, lapStart, stageOfPoints } from '../src/battle/skillTree.js';
import { migrate } from '../src/core/storage.js';
import { SAVE_VERSION } from '../src/data/saveSchema.js';

const ID = 'milkMama';
// 1 つのゾーンにだけ、たくさん入る：周の終わりで止まり、あふれは、ほかのゾーンへ
{
  const p = {};
  addTreePoints(p, ID, { cruel: 30 }, B);
  addTreePoints(p, ID, { cruel: 200 }, B);
  const pts = p.skillTrees[ID].pts;
  assert.ok(pts.cruel <= lapStart(2, B) + 1e-6, '1 周目の終わりを越えない');
  assert.ok(pts.charm > 0 && pts.tease > 0, 'あふれは、ほかのゾーンへ');
  assert.ok(Math.abs(pts.charm + pts.cruel + pts.tease - 230) < 0.05, '点は減らない');
  addTreePoints(p, ID, { cruel: 200 }, B);
  assert.ok(lapsDone(p, ID, B) >= 1, '3 つそろって、1 周目を回り終えた');
  const v = treeView(p, ID, B);
  assert.ok(lapsDone(p, ID, B) === 1 ? true : v.branches.every((b) => b.stage >= 0));
  for (const b of ['charm', 'cruel', 'tease']) assert.equal(stageOfPoints(p.skillTrees[ID].pts[b], B).stage, B.skillTree.stageNeed.length, `1 周目の外周まで開いた（${b}）`);
}
// 前のセーブ：1 つのゾーンだけ 6 周目まで進んでいた → 読み込むと、ほかのゾーンへ回る
{
  const data = { version: SAVE_VERSION, persistent: { skillTrees: { [ID]: { pts: { charm: 60, cruel: 900, tease: 60 }, complete: true } } } };
  migrate(data);
  const pts = data.persistent.skillTrees[ID].pts;
  const p = data.persistent;
  assert.ok(pts.cruel < 900 && pts.charm > 60 && pts.tease > 60, '遅れているゾーンへ回った');
  assert.ok(lapsDone(p, ID, B) >= 1, '1 周目（外周まで）を回り終えた');
  for (const b of ['charm', 'cruel', 'tease']) assert.ok(pts[b] <= lapEndOf(p, ID, B) + 1e-6, 'どのゾーンも、いまの周の終わりまで');
}
console.log('web lap settle: ok');
