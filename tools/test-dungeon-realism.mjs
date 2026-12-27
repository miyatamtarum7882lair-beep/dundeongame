// File: tools/test-dungeon-realism.mjs
// 2026-12-17：マップの作りこみ（ui/dungeonRealism.js）の置き場所：ステージ 1 の地形ごと
//   光の差しこみは、段・階段・橋・裂け目のない平らな床に。鏡は、前（南）が 3 マス ひらけた壁に。何度呼んでも同じ所
// 2026-12-18：地下（大中小）と空中回廊。ステージ 1 の全部のマップ（石の回廊・牢獄の区画・霧の浴場・崩れた書庫・吹き抜けの大広間）
//   水たまりは、合うマップだけ（牢獄・浴場の地上。石の回廊・牢獄・浴場の地下の通路）。書庫と大広間には無い
//   地下は マップごとの 大中小（B.relief.underground）・無しの階もある。大はどれも出入り口 2 つ。牢獄の独房には牢（格子）
//   空中回廊：高い塔から高い塔へ渡る橋（石の回廊・牢獄・書庫。浴場には無い）。どの床も、段のきまり（climbOk）でスタートから行ける
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { climbOk } from '../src/dungeon/levels.js';
import { realismOf } from '../src/ui/dungeonRealism.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { puddlesOf, waterOf, shaftsOf, mirrorAt } from '../src/ui/realism/places.js';

function enter(terrain, seed, floor = 2) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'dungeon';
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
  stone: { surfPuddle: false, underPuddle: true, sky: true, mirror: true },
  prison: { surfPuddle: true, underPuddle: true, sky: true, mirror: false },
  bath: { surfPuddle: true, underPuddle: true, sky: false, mirror: true },
  library: { surfPuddle: false, underPuddle: false, sky: true, mirror: false }
};
const report = {};
for (const terrain of Object.keys(WANT)) {
  const W = WANT[terrain];
  const kinds = { none: 0 };
  let surf = 0, under = 0, shafts = 0, mirrors = 0, sky = 0, cells = 0, shelves = 0;
  // 地下の種類は、くじで決まる。20 階で出そろわなければ、出そろうまで、100 階まで見る（2026-12-28：前は 20 階だけで、20 回に 1 回ほど落ちた）
  const short = () => [...Object.values(UG[terrain].kinds), 'none'].some((k) => !kinds[k]);
  for (let s = 1; s <= 20 || (short() && s <= 100); s++) {
    let exp = enter(terrain, s * 4099);
    for (let t = 1; t < 12 && exp.map.terrain !== terrain; t++) exp = enter(terrain, s * 4099 + t);   // 特別な階（地形なし）を引いたら、引き直す
    const map = exp.map;
    assert.equal(map.terrain, terrain);
    const look = realismOf(map);
    assert.ok(look, `${terrain}：作りこみがある`);
    const at = (x, y) => y * map.w + x;
    const flat = (x, y) => map.tiles[at(x, y)] === TILE.FLOOR && !(map.height && map.height[at(x, y)] !== 0);
    const pu = puddlesOf(map, look, T);
    assert.equal(puddlesOf(map, look, T), pu, '地図ごとに 1 回だけ決める');
    const reach = reachOf(map, exp.hero ? { x: exp.hero.tx, y: exp.hero.ty } : map.start);
    for (const p of pu) {
      if (p.under) {
        assert.ok(W.underPuddle && p.lv < 0, `${terrain}：地下の水たまり`);
        assert.ok(map.isWalkable(p.tx, p.ty) && map.heightAt(p.tx, p.ty) === p.lv, '地下の水たまりは通路の床に');
        under += 1;
      } else {
        assert.ok(W.surfPuddle, `${terrain}：地上に水たまりは無い`);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) assert.ok(map.tiles[at(p.tx + dx, p.ty + dy)] === TILE.FLOOR && map.heightAt(p.tx + dx, p.ty + dy) === 0, `水たまりのまわりは平らな床 (${p.tx},${p.ty})`);
        surf += 1;
      }
    }
    // 地下
    const U = map.under;
    kinds[U?.kind ?? 'none'] = (kinds[U?.kind ?? 'none'] ?? 0) + 1;
    if (U) {
      assert.ok(Object.values(UG[terrain].kinds).includes(U.kind), `${terrain} の地下の種類（${U.kind}）`);
      const large = UG[terrain].kinds.large === U.kind;
      assert.equal(U.entrances?.length ?? 1, large ? 2 : 1, `出入り口の数（${U.kind}）`);
      for (const e of U.entrances ?? []) assert.ok(reach[at(e.x, e.y)], `出入り口へ行ける (${e.x},${e.y})`);
      const locked = new Set((U.cells ?? []).filter((c) => !c.open).flatMap((c) => c.inside.map((q) => at(q.x, q.y))));   // 閉じた牢の中は、もとから行けない
      for (const q of U.tiles) if (!locked.has(at(q.x, q.y))) assert.ok(reach[at(q.x, q.y)], `地下の床へ行ける ${U.kind} (${q.x},${q.y})`);
      assert.ok(map.isWalkable(U.cx, U.cy) && map.heightAt(U.cx, U.cy) === -U.depth, `${U.kind}：捧げの泉は地下の床に`);
      for (const c of U.cells ?? []) {
        assert.ok(c.bars.length >= 1 && c.inside.length >= 1, `${U.kind}：牢に格子`);
        for (const b of c.bars) assert.equal(map.deco[at(b.x, b.y)], DECO.BARS, '格子のマス');
        cells += 1;
      }
      if (U.kind === 'cellblock') assert.ok(U.cells.length >= 2, '地下の独房には、牢が並ぶ');
      for (const r of U.water ?? []) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        assert.equal(map.tiles[at(x, y)], TILE.WALL, '水は通れない');
        assert.equal(map.deco[at(x, y)], DECO.WATER, '水のマス');
        assert.ok(map.heightAt(x, y) < 0, '水は地下に');
      }
      if (terrain === 'library') assert.equal((U.water ?? []).length, 0, '書庫の地下に水は無い');
      if (['cistern', 'spring', 'grotto', 'waterway', 'sewer', 'hotRiver'].includes(U.kind)) assert.ok(waterOf(map, look, T).length >= 1, `${U.kind} に水がある`);
      for (const b of U.bridges ?? []) {
        assert.equal(map.deco[at(b.x, b.y)], DECO.BRIDGE, '橋のマス');
        assert.ok(map.isWalkable(b.x, b.y), '橋は歩ける');
      }
      if (['waterway', 'sewer', 'hotRiver'].includes(U.kind)) assert.ok(U.bridges.length >= 2, `${U.kind} に橋がかかる`);
      for (let y = U.y - 1; y <= U.y + U.h; y++) for (let x = U.x - 1; x <= U.x + U.w; x++) if (map.inBounds(x, y) && map.deco[at(x, y)] === DECO.SHELF && map.heightAt(x, y) < 0) shelves += 1;
    } else assert.equal(pu.filter((p) => p.under).length, 0, '地下の無い階に、地下の水たまりは無い');
    // 光の差しこみ：地上は平らな床、地下は格子の下
    for (const sh of shaftsOf(map, look, T)) {
      if (sh.under) assert.ok(sh.grate && map.heightAt(sh.tx, sh.ty) < 0, '地下の光は、格子から');
      else assert.ok(map.tiles[at(sh.tx, sh.ty)] === TILE.FLOOR && map.heightAt(sh.tx, sh.ty) === 0, '光だまりは平らな床');
      shafts += 1;
    }
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) {
      const m = mirrorAt(map, look, T, x, y);
      if (!m) continue;
      mirrors += 1;
      assert.ok(W.mirror, `${terrain}：鏡は無い`);
      assert.equal(map.tiles[at(x, y)], TILE.WALL, '鏡は壁に');
      for (let k = 1; k <= 3; k++) assert.ok(map.tiles[at(x, y + k)] === TILE.FLOOR && map.heightAt(x, y + k) === 0, '鏡の前は 3 マス ひらけている');
    }
    // 空中回廊：塔の上（高さ 6）どうしを、高い橋でつなぐ。橋の上へは、段で上がれる
    for (const o of exp.structures ?? []) {
      if (o.kind !== 'skyBridge') continue;
      sky += 1;
      assert.ok(W.sky, `${terrain}：空中回廊は無い`);
      const { by, x0, x1 } = o.sky;
      assert.ok(x1 - x0 >= 2, '橋は 3 マス以上');
      for (let x = x0; x <= x1; x++) {
        assert.equal(map.heightAt(x, by), 6, `空中回廊は高さ 6 (${x},${by})`);
        assert.ok(reach[at(x, by)], `空中回廊へ上がれる (${x},${by})`);
      }
    }
    void flat;
  }
  const sizes = Object.values(UG[terrain].kinds);
  for (const k of sizes) assert.ok((kinds[k] ?? 0) >= 1, `${terrain}：地下の ${k} が出る ${JSON.stringify(kinds)}`);
  assert.ok(kinds.none >= 1, `${terrain}：地下の無い階もある ${JSON.stringify(kinds)}`);
  if (W.surfPuddle) assert.ok(surf >= 10, `${terrain}：地上の水たまり（${surf}）`);
  if (W.underPuddle) assert.ok(under >= 2, `${terrain}：地下の水たまり（${under}）`);
  if (W.sky) assert.ok(sky >= 1, `${terrain}：空中回廊（${sky}）`);
  if (W.mirror) assert.ok(mirrors >= 1, `${terrain}：鏡（${mirrors}）`);
  if (terrain === 'prison') assert.ok(cells >= 4, `牢獄の地下に牢（${cells}）`);
  if (terrain === 'library') assert.ok(shelves >= 10, `書庫の地下に本棚（${shelves}）`);
  assert.ok(shafts >= 3, `${terrain}：光の差しこみ（${shafts}）`);
  report[terrain] = { ...kinds, 地上の水 : surf, 地下の水: under, 光: shafts, 鏡: mirrors, 空中回廊: sky };
}

// 吹き抜けの大広間（最後の階）：大きな広間に、何本もの光の柱。水たまりは無い
{
  const exp = enter('stone', 4099, B.stages?.dungeon?.dungeon?.floorsPerDungeon ?? 5);
  const map = exp.map;
  const look = realismOf(map);
  assert.ok(look, `最後の階にも作りこみ（${map.terrain}）`);
  assert.equal(puddlesOf(map, look, T).length, 0, '大広間に水たまりは無い');
  assert.ok(shaftsOf(map, look, T).length >= 2, `大広間に光の柱（${shaftsOf(map, look, T).length}）`);
  report.boss = { 光: shaftsOf(map, look, T).length };
}

// 作りこみのないマップ（ほかのステージ・決まった見た目）には出さない
assert.equal(realismOf({ stageId: 'meadow', terrain: 'stone' }), null);
assert.equal(realismOf({ stageId: 'dungeon', terrain: 'stone', look: 'camp' }), null);
assert.equal(realismOf({ stageId: 'dungeon', terrain: 'forest' }), null);
console.log('dungeon realism ok', JSON.stringify(report));
