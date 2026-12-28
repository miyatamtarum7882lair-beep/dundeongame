// 階の始まりに、だれも壁・柱・置き物の中にいない（2026-12-29）
//   柱（dungeon/columns.js）や棚（dungeon/castleRooms.js）は、女の子・席・賭けのイベントの場所が決まったあとに置く。場所の一覧を渡し忘れると、まれに重なる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { stageDungeon, STAGES } from '../src/data/stages.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';

const N = Number(process.env.SPOTS_RUNS ?? 9);
const bad = [];
let floors = 0;
for (const { id } of STAGES) {
  const top = stageDungeon(B, id).floorsPerDungeon;
  for (let k = 0; k < (id === 'district' ? N * 2 : N); k++) {
    const save = createDefaultSave();
    save.currentRun.stageId = id;
    save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
    freshDreamHero(save);
    const exp = new Exploration(B, save);
    for (let floor = 1; floor <= top; floor++) {
      exp.startFloor(floor);
      floors += 1;
      for (const s of [...(exp.district?.info?.gambles ?? []), ...(exp.district?.info?.seats ?? [])]) if (!exp.map.isWalkable(s.x, s.y)) bad.push(`${id} ${floor} 階 ${exp.map.terrain}（種 ${save.currentRun.seed}）：${s.kind ?? '席'} ${s.x},${s.y}`);
      for (const u of exp.units) if (!exp.map.isWalkable(u.tx, u.ty)) bad.push(`${id} ${floor} 階 ${exp.map.terrain ?? exp.map.castleVariant ?? ''}（種 ${save.currentRun.seed}）：${u.name} ${u.tx},${u.ty}${exp.map.columnAt(u.tx, u.ty) ? ' 柱' : ''}${u.dormant ? ` ${u.dormant}` : ''}${u.seated ? ' 席' : ''}`);
    }
  }
}
assert.deepEqual(bad, [], `${floors} 階のうち、歩けないマスにいる子`);
console.log(`spots free: ok（${floors} 階）`);
