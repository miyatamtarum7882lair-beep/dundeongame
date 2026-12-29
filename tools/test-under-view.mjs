// File: tools/test-under-view.mjs
// 2026-12-29：地下・高い所でも、主人公の大きさ・見え方・動かしやすさが変わらない（docs/map-look.md「高さ」）
//   カメラは、主人公の足もとを、いつも同じ近さで見る（ui/view/frame.js の followHero）。前は、地下だけカメラが近く、主人公が 2 倍の大きさになった
//   地下への階段の途中でも、下の部屋・上の部屋が見える（dungeon/floorMap.js の peekStairs）。ここで見えた子は、まだ気づかない
import assert from 'node:assert/strict';
globalThis.HTMLElement ??= class {};
const { B } = await import('../src/data/balance.js');
const { createDefaultSave } = await import('../src/data/saveSchema.js');
const { Exploration } = await import('../src/dungeon/exploration.js');
const { DungeonView } = await import('../src/ui/dungeonView.js');
const { persp } = await import('../src/ui/perspective.js');
const { viewZoom } = await import('../src/ui/viewZoom.js');
const { levelH, stairAt, underAt } = await import('../src/dungeon/levels.js');

const PC = B.render.persp, T = B.tile.size, { logicalWidth: lw, logicalHeight: lh } = B.render;

/** 掘った地下のある階 */
function floorWithUnder(stageId, terrain) {
  for (let s = 1; s <= 80; s++) {
    const save = createDefaultSave();
    Object.assign(save.currentRun, { stageId, seed: s * 6151, nextTerrain: terrain });
    const exp = new Exploration(B, save);
    exp.startFloor(2);
    if (exp.map.under?.steps?.length) return exp;
  }
  return null;
}

for (const [stageId, terrain] of [['dungeon', 'stone'], ['meadow', 'forest'], ['district', 'plaza']]) {
  const exp = floorWithUnder(stageId, terrain);
  assert.ok(exp, `${stageId}/${terrain}：地下のある階`);
  const map = exp.map, U = map.under, hero = exp.hero;
  const dir = U.dir, first = U.steps[0], steps = U.steps.filter((q, i) => q.x === first.x + dir[0] * i && q.y === first.y + dir[1] * i), last = steps.at(-1);   // 入口 2 つの地下は、1 つ目の階段
  const from = { x: first.x - dir[0], y: first.y - dir[1] }, to = { x: last.x + dir[0], y: last.y + dir[1] };
  assert.ok(underAt(map, first.x, first.y) && underAt(map, to.x, to.y) && !underAt(map, from.x, from.y), '階段と地下室は地下、入口の床は地上');
  // ---- カメラ：入口 → 段 → 地下室。主人公の大きさは変わらず、画面の同じ高さにいる（60 コマ・30 コマのどちらでも） ----
  for (const fps of [60, 30]) {
    const view = Object.create(DungeonView.prototype);
    Object.assign(view, { B });
    const way = [from, ...steps, to], n = way.length - 1, sec = 0.26, sizes = [], feet = [];
    let time = 0, prev = null;
    for (let f = 0; f <= (n * sec + 0.5) * fps; f++, time += 1 / fps) {
      const i = Math.min(n - 1, Math.floor(time / sec)), k = Math.min(1, time / sec - i), a = way[i], b = way[i + 1];
      Object.assign(hero, { fromX: a.x, fromY: a.y, tx: b.x, ty: b.y });
      const hr = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
      view.poseOf = () => hr;
      const F = { exp, map, T, PC, lw, lh, camX: 0, camY: 0, p: 1, time };
      view.followHero(F);
      const q = persp.ground(hr.x * T + T / 2, hr.y * T + T * 0.6, view.heroLift);
      sizes.push(q.s);
      feet.push(q.y);
      if (prev) assert.ok(Math.abs(q.s / prev - 1) < 0.03, `1 コマで大きさが跳ねない（${fps}fps）`);
      prev = q.s;
    }
    assert.ok(Math.max(...sizes) / Math.min(...sizes) < 1.12, `${terrain} ${fps}fps：下りるあいだの大きさ ${Math.min(...sizes).toFixed(2)}〜${Math.max(...sizes).toFixed(2)}`);
    assert.ok(Math.abs(sizes.at(-1) / sizes[0] - 1) < 0.02, '地下室に着いたら、地上と同じ大きさ');
    assert.ok(Math.max(...feet) - Math.min(...feet) < 60, `足もとの画面の高さは、ほとんど動かない（${Math.min(...feet).toFixed(0)}〜${Math.max(...feet).toFixed(0)}）`);
    assert.ok(view.cellarK > 0.95, '地下室では、上の階が透ける');
    assert.ok(Math.abs(viewZoom.base + U.depth * levelH(map, PC)) < 2, '演出の床の高さも、地下室の床');
  }
  persp.on = false;
  viewZoom.base = 0;
  viewZoom.underK = 0;
  // ---- 視界：どの段でも、下の部屋も、上の床も見える。下の子は、段で見えただけでは気づかない ----
  for (const s of steps) {
    hero.moveTo(s.x, s.y);
    map.updateVisibility(s.x, s.y, B);
    assert.ok(stairAt(map, s.x, s.y));
    assert.ok(map.isVisible(to.x, to.y) && map.isVisible(from.x, from.y), '段の途中で、両方の口が見える');
    let seen = 0;
    for (let i = 0; i < map.visible.length; i++) seen += map.visible[i];
    assert.ok(seen >= 25, `段の途中が真っ暗にならない（${seen} マス）`);
    for (const i of map.peek ?? []) assert.ok(!map.canNotice(i % map.w, Math.floor(i / map.w)), '階段の口ごしに見えた所からは、まだ気づかれない');
  }
}
console.log('under view: ok');
