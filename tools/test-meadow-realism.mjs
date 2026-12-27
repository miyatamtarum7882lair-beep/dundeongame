// File: tools/test-meadow-realism.mjs
// 2026-12-18：ステージ 2（甘い香りの草原）のマップの作りこみ。地形ごと（草原・森・川辺・お花畑・ボスの庭）
//   地下：マップごとの大中小（B.relief.underground）・地下の無い階もある。大はどれも出入り口 2 つ。お花畑は小だけ。ボスの庭には無い
//   掘るのは木のマスだけ（川・生け垣・川の橋は掘らない）。地下の床・水・橋は、どれも同じ深さ
//   木の上の吊り橋（canopy）：2 つの空き地の岩の塔（高さ 6）を、木のマスの上で結ぶ。森・草原・川辺に出る（お花畑・ボスの庭には出ない）
//   水たまりは、合う地形だけ（森・川辺の地上。お花畑・草原の地上には無い）。光の柱（木漏れ月）は森だけ。鏡は無い
//   どの床も、段のきまり（climbOk）でスタートから行ける
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { climbOk } from '../src/dungeon/levels.js';
import { realismOf } from '../src/ui/dungeonRealism.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { puddlesOf, shaftsOf, mirrorAt } from '../src/ui/realism/places.js';

function enter(terrain, seed, floor = 2) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  save.currentRun.seed = seed;
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  save.currentRun.nextTerrain = terrain;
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
const UG = B.relief.underground;
const WANT = {
  meadow: { surfPuddle: false, shaft: false, sky: true },
  forest: { surfPuddle: true, shaft: true, sky: true },
  riverside: { surfPuddle: true, shaft: false, sky: true },
  flowerField: { surfPuddle: false, shaft: false, sky: false }
};
const report = {};
for (const terrain of Object.keys(WANT)) {
  const W = WANT[terrain];
  const kinds = { none: 0 };
  let surf = 0, shafts = 0, sky = 0;
  for (let s = 1; s <= 18; s++) {
    let exp = enter(terrain, s * 3011);
    for (let t = 1; t < 12 && exp.map.terrain !== terrain; t++) exp = enter(terrain, s * 3011 + t);   // 特別な階（地形なし）を引いたら、引き直す
    const map = exp.map;
    if (map.terrain !== terrain) continue;
    const look = realismOf(map);
    assert.ok(look, `${terrain}：作りこみの見た目がある`);
    assert.equal(look.mirror, 0, `${terrain}：外なので鏡は無い`);
    assert.ok(look.outdoor, `${terrain}：外の水たまり（夜空と木の影が映る）`);
    const reach = reachOf(map, exp.hero ? { x: exp.hero.tx, y: exp.hero.ty } : map.start);
    // 地下
    const U = map.under;
    if (!U) kinds.none++;
    else {
      kinds[U.kind] = (kinds[U.kind] ?? 0) + 1;
      const conf = UG[terrain];
      assert.ok(Object.values(conf.kinds).includes(U.kind), `${terrain}：地下の種類 ${U.kind} はこのマップのもの`);
      if (U.size === 'large') assert.equal(U.entrances.length, 2, `${terrain} ${U.kind}：大は出入り口 2 つ`);
      for (const q of [...U.tiles, { x: U.cx, y: U.cy }]) assert.ok(reach[q.y * map.w + q.x], `${terrain} ${U.kind}：地下の床（${q.x},${q.y}）に行ける`);
      for (const r of U.water ?? []) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        const i = y * map.w + x;
        assert.equal(map.deco[i], DECO.WATER, `${terrain} ${U.kind}：地下の水`);
        assert.equal(map.height[i], -U.depth, `${terrain} ${U.kind}：地下の水は地下の床と同じ深さ`);
      }
      for (const b of U.bridges ?? []) assert.equal(map.height[b.y * map.w + b.x], -U.depth, `${terrain} ${U.kind}：地下の橋の高さ`);
    }
    // 川・生け垣・川の橋は掘られていない（地上の高さのまま）
    for (let i = 0; i < map.w * map.h; i++) if (map.deco[i] === DECO.HEDGE || (map.deco[i] === DECO.WATER && !U?.water?.length)) assert.ok(!(map.height?.[i] < 0), `${terrain}：川・生け垣を掘らない`);
    // 木の上の吊り橋
    for (const o of exp.structures ?? []) {
      if (!o.canopy) continue;
      sky++;
      for (const p of o.perch) {
        assert.equal(map.height[p.y * map.w + p.x], 6, `${terrain}：吊り橋の高さ`);
        assert.ok(reach[p.y * map.w + p.x], `${terrain}：吊り橋（${p.x},${p.y}）に行ける`);
      }
    }
    // 水たまり・光の柱（地上）
    const pud = puddlesOf(map, look, T).filter((p) => !p.under);
    surf += pud.length;
    for (const p of pud) assert.equal(map.height?.[p.ty * map.w + p.tx] ?? 0, 0, `${terrain}：地上の水たまりは高さ 0 の床に`);
    const sh = shaftsOf(map, look, T).filter((p) => !p.under);
    shafts += sh.length;
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) assert.equal(mirrorAt(map, look, T, x, y), null, `${terrain}：鏡は無い`);
  }
  if (W.surfPuddle) assert.ok(surf > 0, `${terrain}：地上の水たまりがある`); else assert.equal(surf, 0, `${terrain}：地上に水たまりは無い`);
  if (W.shaft) assert.ok(shafts > 0, `${terrain}：木漏れ月がある`); else assert.equal(shafts, 0, `${terrain}：外の光の柱は無い`);
  if (W.sky) assert.ok(sky > 0, `${terrain}：木の上の吊り橋が出る`); else assert.equal(sky, 0, `${terrain}：高い吊り橋は出ない`);
  assert.ok(kinds.none > 0, `${terrain}：地下の無い階もある`);
  assert.ok(Object.keys(kinds).length >= (terrain === 'flowerField' ? 2 : 3), `${terrain}：地下の大きさがいろいろ ${JSON.stringify(kinds)}`);
  report[terrain] = { kinds, surf, shafts, sky };
}
// ボスの庭：地下も吊り橋も無い
for (let s = 1; s <= 4; s++) {
  const exp = enter('meadow', s * 577, 5);
  if (exp.map.terrain !== 'boss') continue;
  assert.equal(exp.map.under ?? null, null, 'ボスの庭に地下は無い');
  assert.ok(!(exp.structures ?? []).some((o) => o.canopy), 'ボスの庭に吊り橋は無い');
}
console.log('meadow realism: ok', JSON.stringify(report));
