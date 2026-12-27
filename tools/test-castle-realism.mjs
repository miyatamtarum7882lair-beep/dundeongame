// File: tools/test-castle-realism.mjs
// 2026-12-18：ステージ 5（淫魔城）のマップの作りこみ。10 枚のマップ（城門前・使用人の区画／学び舎・大広間／楽士の桟敷・搾精場／見下ろしの桟敷・
//   寝室の回廊／魔鏡の吹き抜け・城の主の間）ごとの見た目（map.castleLook）
//   地下：城門前（堀の水門・外の牢・堀の抜け道）と使用人の区画（食料庫・洗い場・下水道）だけ。大は出入り口 2 つ。ほかのマップに地下は無い
//   城門前には高い渡り橋（塔の上・高さ 6）。水たまりは合うマップだけ（城門前・使用人の区画・大広間・搾精場）。鏡は城の魔鏡（足さない）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { climbOk } from '../src/dungeon/levels.js';
import { realismOf } from '../src/ui/dungeonRealism.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { puddlesOf, shaftsOf, mirrorAt } from '../src/ui/realism/places.js';

function enter(floor, seed) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  save.currentRun.seed = seed;
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  exp.startFloor(floor);
  return exp;
}
const DIRS4 = [[0, -1], [0, 1], [-1, 0], [1, 0]];
function reachOf(map, start) {
  const seen = new Uint8Array(map.w * map.h);
  const q = [[start.x, start.y]];
  seen[start.y * map.w + start.x] = 1;
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of DIRS4) {
      const nx = x + dx, ny = y + dy;
      if (!map.inBounds(nx, ny) || seen[ny * map.w + nx] || map.tiles[ny * map.w + nx] === TILE.WALL) continue;
      if (!climbOk(map, x, y, nx, ny)) continue;
      seen[ny * map.w + nx] = 1;
      q.push([nx, ny]);
    }
  }
  return seen;
}

const T = B.tile.size;
const UGB = B.relief.underground.brothel;
const UNDER_OK = new Set([DECO.NONE, DECO.WATER, DECO.BARS, DECO.BARREL, DECO.BRIDGE, DECO.STEPS].filter((v) => v != null));
const PUD = new Set(['gate', 'servants', 'greatHall', 'milkery']);
const UNDER = new Set(['gate', 'servants']);
const N = 8;
const report = {};
for (let floor = 1; floor <= 10; floor++) {
  const kinds = { none: 0 };
  let surf = 0, mirrors = 0, sky = 0, shafts = 0, id = null;
  for (let s = 1; s <= N; s++) {
    const exp = enter(floor, s * 3307 + floor);
    const map = exp.map;
    id = exp.brothelVariant?.id;
    assert.equal(map.castleLook, id, `${floor}F：見た目の種類（${id}）`);
    const look = realismOf(map);
    assert.ok(look, `${id}：作りこみの見た目がある`);
    assert.equal(look.mirror, 0, `${id}：鏡は城の魔鏡だけ（足さない）`);
    const reach = reachOf(map, { x: exp.hero.tx, y: exp.hero.ty });
    const U = map.under;
    if (!U) kinds.none++;
    else {
      const kind = U.kind ?? 'cellar';   // 種類の無い地下：パンストのお姉さんの牢の地下室（これまでどおり）
      kinds[kind] = (kinds[kind] ?? 0) + 1;
      if (kind !== 'cellar') {
        assert.ok(UNDER.has(id), `${id}：このマップに地下は無い（${U.kind}）`);
        assert.ok(Object.values(UGB[id].kinds).includes(U.kind), `${id}：地下の種類 ${U.kind} はこのマップのもの`);
      }
      if (U.size === 'large') assert.equal(U.entrances.length, 2, `${id} ${U.kind}：大は出入り口 2 つ`);
      const inCell = (q) => (U.cells ?? []).some((c) => c.inside?.some((p) => p.x === q.x && p.y === q.y));
      for (const q of [...U.tiles, { x: U.cx, y: U.cy }].filter((q) => !inCell(q))) assert.ok(reach[q.y * map.w + q.x], `${id} ${kind}：地下の床（${q.x},${q.y}）に行ける`);
      for (const r of U.water ?? []) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        const i = y * map.w + x;
        assert.equal(map.deco[i], DECO.WATER, `${id} ${U.kind}：地下の水`);
        assert.equal(map.height[i], -U.depth, `${id} ${U.kind}：地下の水は地下の床と同じ深さ`);
      }
      for (let i = 0; i < map.w * map.h; i++) if (map.height[i] <= -U.depth) assert.ok(UNDER_OK.has(map.deco[i]), `${id}：地下に城の置き物（${map.deco[i]}）が無い`);
    }
    for (const o of exp.structures ?? []) {
      if (!o.sky) continue;
      sky++;
      for (const p of o.perch ?? []) {
        assert.equal(map.height[p.y * map.w + p.x], 6, `${id}：渡り橋の高さ`);
        assert.ok(reach[p.y * map.w + p.x], `${id}：渡り橋（${p.x},${p.y}）に行ける`);
      }
    }
    const pud = puddlesOf(map, look, T).filter((p) => !p.under);
    surf += pud.length;
    for (const p of pud) {
      const i = p.ty * map.w + p.tx;
      assert.equal(map.tiles[i] !== TILE.WALL, true, `${id}：水たまりは床に`);
    }
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (mirrorAt(map, look, T, x, y)) mirrors++;
    shafts += shaftsOf(map, look, T).filter((q) => !q.under).length;
  }
  if (PUD.has(id)) assert.ok(surf > 0, `${id}：水たまりがある`); else assert.equal(surf, 0, `${id}：水たまりは無い`);
  assert.equal(mirrors, 0, `${id}：作りこみの鏡は足さない`);
  if (id === 'gate') assert.ok(sky > 0, '城門前：高い渡り橋が出る'); else assert.equal(sky, 0, `${id}：高い渡り橋は出ない`);
  if (UNDER.has(id)) assert.ok(Object.keys(kinds).length > 1, `${id}：地下が出る`);
  else assert.equal(Object.keys(kinds).filter((k) => k !== 'none' && k !== 'cellar').length, 0, `${id}：地下は無い`);
  if (id !== 'gate') assert.ok(shafts > 0, `${id}：差しこむ光がある`);
  report[id] = { kinds, surf, sky, shafts };
}
assert.ok(Object.values(report).some((r) => Object.keys(r.kinds).some((k) => ['moatTunnel', 'sewer'].includes(k))), '大きな地下（入口 2 つ）が出る');
console.log('castle realism: ok', JSON.stringify(report));
