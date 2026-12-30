// File: tools/test-stair-return.mjs
// 2026-12-18：行けるのに戻れない所が無い（地下・窪地・高台から、必ず上がって戻れる）
//   ・始まりから（canStep＋climbOk で）行けるマスは、どれも始まりへ戻れる（一方通行の段差が無い）
//   ・地下へ下りる階段の上の出口は、段の上と同じ高さ（0）の床。前は、屋敷の高い床（高さ 1）から高さ 0 の段を掘っていて、下りると上がれなかった
//   全ステージ（ダンジョン・繁華街・屋敷・淫魔城・東洋の町）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { climbOk, stairAt, levelAt } from '../src/dungeon/levels.js';
import { canStep } from '../src/dungeon/gridMath.js';

const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

function floorOf(stage, seed, floor) {
  const save = createDefaultSave();
  save.currentRun.stageId = stage;
  save.currentRun.seed = seed;
  freshDreamHero(save);
  const ex = new Exploration(B, save);
  ex.startFloor(floor);
  return ex;
}

/** 行けるのに戻れないマス */
function oneWay(ex) {
  const m = ex.map;
  const W = m.w;
  const H = m.h;
  const h0 = ex.hero;
  const ok = (x, y, dx, dy) => canStep(ex.walk, x, y, dx, dy) && climbOk(m, x, y, x + dx, y + dy);
  const inMap = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
  const fw = new Uint8Array(W * H);
  const bw = new Uint8Array(W * H);
  let q = [[h0.tx, h0.ty]];
  fw[h0.ty * W + h0.tx] = 1;
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of D8) {
      const nx = x + dx;
      const ny = y + dy;
      if (!inMap(nx, ny) || fw[ny * W + nx] || !ok(x, y, dx, dy)) continue;
      fw[ny * W + nx] = 1;
      q.push([nx, ny]);
    }
  }
  q = [[h0.tx, h0.ty]];
  bw[h0.ty * W + h0.tx] = 1;
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of D8) {
      const px = x - dx;
      const py = y - dy;
      if (!inMap(px, py) || bw[py * W + px] || !ok(px, py, dx, dy)) continue;
      bw[py * W + px] = 1;
      q.push([px, py]);
    }
  }
  const out = [];
  for (let i = 0; i < W * H; i++) if (fw[i] && !bw[i]) out.push([i % W, Math.floor(i / W)]);
  return out;
}

let floors = 0;
let unders = 0;
for (const stage of ['dungeon', 'meadow', 'district', 'mansion', 'brothel', 'east', 'academy', 'lagoon']) {
  for (let s = 1; s <= 8; s++) {
    for (const fl of [1, 2, 3]) {
      const ex = floorOf(stage, s * 811 + fl, fl);
      floors++;
      const stuck = oneWay(ex);
      assert.equal(stuck.length, 0, `${stage} seed ${s * 811 + fl} ${fl}F：行けるのに戻れないマス ${JSON.stringify(stuck.slice(0, 4))}`);
      const U = ex.map.under ?? null;
      if (!U?.steps?.length) continue;
      unders++;
      for (const p of U.steps) {
        const st = stairAt(ex.map, p.x, p.y);
        if (!st || st.top !== 0) continue;
        const ux = p.x - st.dx;
        const uy = p.y - st.dy;
        if (stairAt(ex.map, ux, uy)) continue;
        assert.equal(levelAt(ex.map, ux, uy), 0, `${stage} seed ${s * 811 + fl} ${fl}F：地下の階段（${p.x},${p.y}）の上の出口が高さ ${levelAt(ex.map, ux, uy)}`);
      }
    }
  }
}
// 前に上がれなかった屋敷の階（入口が高さ 1 の床）：いまは地下の入口が高さ 0 の床
for (const [s, fl] of [[12, 2], [14, 1]]) {
  const ex = floorOf('mansion', s * 811 + fl, fl);
  assert.equal(oneWay(ex).length, 0, `屋敷 seed ${s * 811 + fl}：戻れないマス`);
}
assert.ok(unders >= 10, `地下のある階が少ない（${unders}）`);
console.log(`ok：${floors} 階（地下 ${unders}）で、行けるのに戻れないマスは無し・地下の階段の出口は高さ 0`);
