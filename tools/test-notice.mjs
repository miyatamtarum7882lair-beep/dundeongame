// File: tools/test-notice.mjs
// 2026-12-28：見える広さを広げても、女の子に気づかれる距離は延びない（dungeon/floorMap.js の canNotice・balance の dungeon.noticeLess）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

const NL = B.dungeon.noticeLess;
let wider = 0, lit = 0;
for (const st of ['dungeon', 'meadow', 'district', 'mansion', 'brothel', 'east', 'academy', 'lagoon']) for (let n = 0; n < 6; n++) {
  const save = createDefaultSave();
  save.currentRun.stageId = st;
  const exp = new Exploration(B, save);
  exp.startFloor(1 + (n % 4));
  const m = exp.map, h = exp.hero;
  if (!m || exp.base) continue;
  assert.ok(m.noticeR <= m.fovR && m.noticeR >= m.fovR - NL.far, `${st}：気づく広さ ${m.noticeR}・見える広さ ${m.fovR}`);
  assert.ok(m.canNotice(h.tx, h.ty), '足もと');
  const r = m.noticeAt.room;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const see = m.isVisible(x, y), can = m.canNotice(x, y), d2 = (x - h.tx) ** 2 + (y - h.ty) ** 2;
    if (can) assert.ok(see, `${st}：見えない子には、気づかれない`);
    if (see && d2 <= m.noticeR ** 2) assert.ok(can, `${st}：近ければ、気づく`);
    if (see && !can) { wider += 1; assert.ok(d2 > m.noticeR ** 2); }
    if (can && d2 > m.noticeR ** 2 + 1) { lit += 1; assert.ok(r && x >= r.x - 1 && x <= r.x + r.w && y >= r.y - 1 && y <= r.y + r.h, `${st}：遠くから気づくのは、同じ明るい部屋だけ`); }
  }
}
assert.ok(wider > 50, `見えるだけで、まだ気づかれないマスがある（${wider}）`);
console.log(`notice: ok（見えるが気づかれないマス ${wider}・同じ部屋で気づくマス ${lit}）`);
