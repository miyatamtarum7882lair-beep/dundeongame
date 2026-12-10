// File: tools/test-landmarks.mjs
// 2026-12-04：ステージごとの名所（dungeon/terrainRelief.js の tower・cliff・neonDeck・showStage・canopy）
//   そのステージにだけ出る・いちばん高い所まで、歩いて（段を上って）行ける・まわりの床から入れる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { climbOk, standTop } from '../src/dungeon/levels.js';

const WANT = B.relief.structures.landmark;
for (const [st, kind] of Object.entries(WANT)) {
  let found = 0;
  let tries = 0;
  // 2026-12-10：繁華街は街区（地形）がばらばらで、雨の裏通りには名所が出ない。出る割合は 3 割ほど（14 回では、ときどき 3 つに届かなかった）
  //   14 回は必ず調べ、3 つに届くまで最大 60 回まで続ける（3 割なら、60 回で 3 つに届かないことは、まず無い）
  for (let k = 0; k < 60 && (k < 14 || found < 3); k++) {
    tries = k + 1;
    const save = createDefaultSave();
    save.currentRun.stageId = st;
    if (st === 'brothel') save.currentRun.brothelOrder = ['corridor', 'mirrorHall', 'corridor', 'mirrorHall', 'corridor', 'fleshDepths'];   // 淫魔城：名所があるのは、寝室の回廊（天蓋）・魔鏡の間（舞台）だけ（2026-12-05）
    const exp = new Exploration(B, save);
    exp.startFloor(2 + (k % 3));
    const map = exp.map;
    const lms = map.landmarks ?? [];
    assert.ok(lms.length <= 1, `${st}：名所は 1 つまで`);
    // 淫魔城の寝室の回廊は、天蓋の寝台が名所（data/castleMaps.js。2026-12-05）
    const okKinds = st === 'brothel' ? ['showStage', 'canopy'] : [kind];
    for (const s of exp.structures ?? []) if (s.landmark) assert.ok(okKinds.includes(s.kind), `${st} の名所は ${okKinds.join('・')}（${s.kind}）`);
    for (const s of exp.structures ?? []) if (!s.landmark) assert.ok(!Object.values(WANT).includes(s.kind), `${st}：ほかのステージの名所は出ない（${s.kind}）`);
    const lm = (exp.structures ?? []).find((s) => s.landmark);
    if (!lm) continue;
    found += 1;
    // まわりの床（高さ 0）から、climbOk でたどって、いちばん高い所に着ける
    const W = map.w;
    const inBox = (x, y) => x >= lm.x - 1 && y >= lm.y - 1 && x <= lm.x + lm.w && y <= lm.y + lm.h;
    const seen = new Uint8Array(W * map.h);
    const q = [];
    for (let y = lm.y - 1; y <= lm.y + lm.h; y++) for (let x = lm.x - 1; x <= lm.x + lm.w; x++) {
      if ((x === lm.x - 1 || y === lm.y - 1 || x === lm.x + lm.w || y === lm.y + lm.h) && map.isWalkable(x, y) && standTop(map, x, y) === 0) { seen[y * W + x] = 1; q.push([x, y]); }
    }
    assert.ok(q.length, `${st} ${kind}：まわりに床がある`);
    let top = 0;
    while (q.length) {
      const [x, y] = q.pop();
      top = Math.max(top, standTop(map, x, y));
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx;
        const ny = y + dy;
        if (!inBox(nx, ny) || seen[ny * W + nx] || !map.isWalkable(nx, ny) || !climbOk(map, x, y, nx, ny)) continue;
        seen[ny * W + nx] = 1;
        q.push([nx, ny]);
      }
    }
    assert.equal(top, lm.top, `${st} ${kind}：いちばん高い所（${lm.top} 段）まで上れる（着いたのは ${top} 段）`);
  }
  assert.ok(found >= 3, `${st}：名所が出る（${found}/${tries}）`);
}
console.log('landmarks: ok');
