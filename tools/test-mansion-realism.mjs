// File: tools/test-mansion-realism.mjs
// 2026-12-18：ステージ 4（夢見の屋敷）のマップの作りこみ。部屋の種類の階ごと（大浴場・狐の社・魔女の研究室・書庫・庭園・温室・舞踏室・音楽室・
//   礼拝堂・お仕置き部屋・厨房・洗濯場・肖像画の回廊・時計塔・大食堂）と、主の間
//   地下：階ごとの大中小（B.relief.underground.mansion）・地下の無い階もある。大はどれも出入り口 2 つ。音楽室・主の間には無い。
//     パンストのお姉さんがいる階は、これまでどおり牢のある地下室（cellar）。置き物のある壁（棚・肖像画・大釜 など）は掘らない
//   水たまりは、合う階だけ（大浴場・洗濯場・研究室・大食堂・厨房・庭園・社・温室・お仕置き部屋）。鏡は、合う階だけ（舞踏室・大浴場・大食堂 など）。高窓には掛けない
//   高い渡り橋：書庫（書架の塔）・肖像画の回廊。礼拝堂のステンドグラスの光は、柱ごとに色がある
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { climbOk } from '../src/dungeon/levels.js';
import { realismOf } from '../src/ui/dungeonRealism.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { puddlesOf, shaftsOf, mirrorAt } from '../src/ui/realism/places.js';

function enter(terrain, seed, floor = 3) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  save.currentRun.seed = seed;
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  if (terrain) save.currentRun.nextTerrain = terrain;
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
const UGM = B.relief.underground.mansion;
const UNDER_OK = new Set([DECO.NONE, DECO.WATER, DECO.BARS, DECO.SHELF, DECO.BARREL, DECO.BRIDGE, DECO.STEPS, DECO.STEAM].filter((v) => v != null));
const PUD = new Set(['bath', 'shrine', 'lab', 'garden', 'greenhouse', 'punish', 'kitchen', 'laundry', 'dining']);
const MIR = new Set(['bath', 'lab', 'ballroom', 'music', 'portrait', 'dining']);
const SKY = new Set(['library', 'portrait']);
const NO_SKY = new Set(['bath', 'shrine', 'garden', 'greenhouse', 'music', 'punish', 'kitchen', 'laundry', 'dining', 'ballroom', 'lab']);
const N = 6;
const report = {};
for (const terrain of Object.keys(B.stages.mansion.terrains)) {
  const kinds = { none: 0 };
  let surf = 0, mirrors = 0, sky = 0, n = 0;
  for (let s = 1; s <= N; s++) {
    let exp = enter(terrain, s * 4021);
    for (let t = 1; t < 12 && (exp.map.terrain !== terrain || exp.map.theme); t++) exp = enter(terrain, s * 4021 + t);   // 特別な階を引いたら、引き直す
    const map = exp.map;
    if (map.terrain !== terrain) continue;
    n++;
    assert.equal(map.mansionLook, terrain, `${terrain}：見た目の種類`);
    const look = realismOf(map);
    assert.ok(look, `${terrain}：作りこみの見た目がある`);
    const reach = reachOf(map, { x: exp.hero.tx, y: exp.hero.ty });
    const U = map.under;
    if (!U) kinds.none++;
    else {
      kinds[U.kind] = (kinds[U.kind] ?? 0) + 1;
      assert.ok(U.kind === 'cellar' || Object.values(UGM[terrain].kinds).includes(U.kind), `${terrain}：地下の種類 ${U.kind} はこの階のもの`);
      if (U.size === 'large') assert.equal(U.entrances.length, 2, `${terrain} ${U.kind}：大は出入り口 2 つ`);
      const inCell = (q) => (U.cells ?? []).some((c) => c.inside?.some((p) => p.x === q.x && p.y === q.y));
      for (const q of [...U.tiles, { x: U.cx, y: U.cy }].filter((q) => !inCell(q))) assert.ok(reach[q.y * map.w + q.x], `${terrain} ${U.kind}：地下の床（${q.x},${q.y}）に行ける`);
      for (const r of U.water ?? []) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        const i = y * map.w + x;
        assert.equal(map.deco[i], DECO.WATER, `${terrain} ${U.kind}：地下の水`);
        assert.equal(map.height[i], -U.depth, `${terrain} ${U.kind}：地下の水は地下の床と同じ深さ`);
      }
      // 地下には、地下の物（水・格子・本棚・樽・橋・大浴場の湯気）だけ。屋敷の置き物（大釜・社・肖像画 など）を掘っていない
      for (let i = 0; i < map.w * map.h; i++) if (map.height[i] <= -U.depth) assert.ok(UNDER_OK.has(map.deco[i]), `${terrain}：地下に屋敷の置き物（${map.deco[i]}）が無い`);
    }
    for (const o of exp.structures ?? map.skyBridges ?? []) {
      if (!o.sky) continue;
      sky++;
      for (const p of o.perch ?? []) {
        assert.equal(map.height[p.y * map.w + p.x], 6, `${terrain}：渡り橋の高さ`);
        assert.ok(reach[p.y * map.w + p.x], `${terrain}：渡り橋（${p.x},${p.y}）に行ける`);
      }
    }
    const pud = puddlesOf(map, look, T).filter((p) => !p.under);
    surf += pud.length;
    for (const p of pud) assert.equal(map.height?.[p.ty * map.w + p.tx] ?? 0, 0, `${terrain}：地上の水たまりは高さ 0 の床に`);
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      if (!mirrorAt(map, look, T, x, y)) continue;
      mirrors++;
      assert.ok(!map.mansionWindows?.has(y * map.w + x), `${terrain}：高窓には鏡を掛けない`);
    }
    if (terrain === 'chapel') {
      const sh = shaftsOf(map, look, T).filter((q) => !q.under);
      assert.ok(sh.length > 0 && sh.every((q) => look.beams.includes(q.beam)), '礼拝堂：ステンドグラスの色の光');
      assert.ok(sh.length <= 30, `礼拝堂：光の柱は多すぎない（${sh.length}）`);
    }
  }
  assert.ok(n >= 4, `${terrain}：その階が引けた（${n}）`);
  if (PUD.has(terrain)) assert.ok(surf > 0, `${terrain}：地上の水たまりがある`); else assert.equal(surf, 0, `${terrain}：地上に水たまりは無い`);
  if (MIR.has(terrain)) assert.ok(mirrors > 0, `${terrain}：鏡がある`);
  if (!look0(terrain).mirror) assert.equal(mirrors, 0, `${terrain}：鏡は無い`);
  if (SKY.has(terrain)) assert.ok(sky > 0, `${terrain}：高い渡り橋が出る`);
  if (NO_SKY.has(terrain)) assert.equal(sky, 0, `${terrain}：高い渡り橋は出ない`);
  if (terrain === 'music') assert.equal(Object.keys(kinds).filter((k) => k !== 'cellar').length, 1, '音楽室：地下は無い（牢の地下室のほか）');
  report[terrain] = { n, kinds, surf, mirrors, sky };
}
function look0(terrain) { return realismOf({ stageId: 'mansion', mansionLook: terrain }) ?? {}; }
// 地下の大きさがいろいろ・大きな地下（入口 2 つ）が出る
assert.ok(Object.values(report).some((r) => Object.keys(r.kinds).some((k) => ['hotConduit', 'foxPassage', 'stacks', 'gardenCanal', 'catacomb', 'sewer', 'wellStream', 'laundryDrain', 'secretPassage'].includes(k))), '大きな地下（入口 2 つ）が出る');
assert.ok(Object.values(report).filter((r) => r.kinds.none > 0).length >= 5, '地下の無い階もある');
// 主の間（最後の階）：地下も渡り橋も無い（パンストのお姉さんの牢は別）
for (let s = 1; s <= 3; s++) {
  const exp = enter(null, s * 577, B.stages.mansion.dungeon.floorsPerDungeon);
  assert.equal(exp.map.mansionLook, 'throne', '主の間の見た目');
  assert.ok(!exp.map.under || exp.map.under.kind === 'cellar', '主の間に地下は無い');
  assert.ok(!(exp.structures ?? []).some((o) => o.sky), '主の間に渡り橋は無い');
}
console.log('mansion realism: ok', JSON.stringify(report));
