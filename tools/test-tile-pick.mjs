// File: tools/test-tile-pick.mjs
// 2026-12-25：画面の点 → マス（ui/dungeonView.js の pickHighTile・pickTilePersp・pickCellarTile。docs/click-walk.md）
//   高い床・大階段：見えているマスのまん中を押したら、そのマス（前は、いちばん高い面がカメラより高いと、ずっと奥のマスになった）
//   地下：部屋のまわりの土を押しても、上の階のマスにならない
import assert from 'node:assert/strict';
globalThis.HTMLElement ??= class {};
const { B } = await import('../src/data/balance.js');
const { DungeonView } = await import('../src/ui/dungeonView.js');
const { persp } = await import('../src/ui/perspective.js');
const { viewZoom } = await import('../src/ui/viewZoom.js');
const { liftAt } = await import('../src/dungeon/levels.js');
const { TILE, DECO } = await import('../src/dungeon/generate.js');

const T = B.tile.size;
const PC = B.render.persp;
const { logicalWidth: lw, logicalHeight: lh } = B.render;

/** w×h の床だけの地図。height(x, y) で高さ、stairs で段（[x, y, 下の高さ, 上の高さ]。北へ上る） */
function mapOf(w, h, height, stairs = []) {
  const m = {
    w, h, tiles: new Uint8Array(w * h).fill(TILE.FLOOR), deco: new Uint8Array(w * h), explored: new Uint8Array(w * h).fill(1), edge: new Uint8Array(w * h),
    height: new Int8Array(w * h), stairMeta: new Map(),
    inBounds: (x, y) => x >= 0 && y >= 0 && x < w && y < h, isWalkable: (x, y) => x >= 0 && y >= 0 && x < w && y < h && m.tiles[y * w + x] !== TILE.WALL,
    tileAt: (x, y) => m.tiles[y * w + x], heightAt: (x, y) => m.height[y * w + x]
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m.height[y * w + x] = height(x, y);
  for (const [x, y, bot, top] of stairs) { m.deco[y * w + x] = DECO.STEPS; m.stairMeta.set(y * w + x, { dx: 0, dy: -1, bot, top }); m.height[y * w + x] = bot; }
  return m;
}

/** 主人公が (hx, hy) に立っているときの、カメラと画面 */
function viewAt(m, hx, hy, cellarK = 0) {
  const view = Object.create(DungeonView.prototype);
  Object.assign(view, { B, heroPos: { x: hx, y: hy }, cellarK });
  persp.setup(PC, lw, lh, lw / 2, lh / 2, T, liftAt(m, hx, hy, PC));
  persp.on = true;
  viewZoom.k = 1; viewZoom.ky = 1;
  const camX = hx * T + T / 2 - persp.tx;
  const camY = hy * T + T / 2 - persp.ty;
  const at = (x, y, ox = 0.5, oy = 0.5) => persp.ground((x + ox) * T - camX, (y + oy) * T - camY, liftAt(m, x, y, PC));
  return { at, pick: (p) => view.pickTilePersp(m, p.x, p.y, camX, camY) };
}
const onScreen = (p) => p.z > 40 && p.x > 0 && p.y > 0 && p.x < lw && p.y < lh;

// ---- 平らな床と、低い台：見えているマスのまん中 → そのマス ----
{
  const m = mapOf(20, 16, (x, y) => (x >= 12 && y <= 7 ? 4 : 0));
  const v = viewAt(m, 9, 11);
  for (const [x, y] of [[9, 9], [6, 8], [8, 5], [12, 6], [13, 7], [14, 5], [12, 4]]) {
    const p = v.at(x, y);
    assert.ok(onScreen(p), `${x},${y} は画面の中`);
    assert.deepEqual(v.pick(p), { tx: x, ty: y }, `(${x},${y}) を押したら、そのマス`);
  }
  // 台の手前の面：その台のマス。台のすぐ裏の床は、台に隠れている
  const top = v.at(14, 7, 0.5, 1);
  assert.deepEqual(v.pick({ x: top.x, y: top.y + 20 }), { tx: 14, ty: 7 }, '台の手前の面を押したら、その台');
}
// ---- 城の大階段：1 段ずつ上がって、いちばん上はカメラより高い ----
{
  const stairs = [];
  for (let k = 1; k <= 12; k++) for (let x = 6; x <= 11; x++) stairs.push([x, 20 - k, k - 1, k]);
  const m = mapOf(18, 24, (x, y) => (y < 8 ? 12 : 0), stairs);
  const v = viewAt(m, 8, 20);
  assert.ok(liftAt(m, 8, 5, PC) > PC.height, 'いちばん高い床は、カメラより高い');
  let n = 0;
  for (let k = 1; k <= 12; k++) for (const x of [7, 8, 10]) {
    const p = v.at(x, 20 - k);
    if (!onScreen(p)) continue;
    n += 1;
    assert.deepEqual(v.pick(p), { tx: x, ty: 20 - k }, `${k} 段目（${x}）を押したら、その段`);
  }
  assert.ok(n >= 12, `画面に見えている段を、調べた（${n}）`);
}
// ---- 地下：部屋の外の土を押したら、部屋の中の、いちばん近い床（上の階へ出ていかない）。床を押したら、その床 ----
{
  const m = mapOf(24, 20, (x, y) => (x >= 8 && x <= 13 && y >= 8 && y <= 12 ? -4 : 0));
  const v = viewAt(m, 11, 11, 1);
  assert.deepEqual(v.pick(v.at(9, 10)), { tx: 9, ty: 10 });
  const right = persp.ground((19.5 - 11) * T + persp.tx - T / 2, persp.ty - T / 2, liftAt(m, 11, 11, PC));
  const out = v.pick(right);
  assert.ok(out.wall && out.tx === 13 && m.heightAt(out.tx, out.ty) === -4, `部屋の右の土 → 部屋の右はしの床（${JSON.stringify(out)}）`);
}
persp.on = false;
console.log('tile pick: ok');
