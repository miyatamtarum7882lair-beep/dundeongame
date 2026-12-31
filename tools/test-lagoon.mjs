// File: tools/test-lagoon.mjs
// ステージ「花ひらく水の都」（2026-12-30。docs/new-girls-3/water-city.md・dungeon/lagoonTerrains.js・ui/lagoon/）
//   解放・数え方／どの区画も、橋だけで出口まで行ける（花は近道で、無くても困らない）／島と水のつじつま／見た目の表がそろっている
//   花の見た目：咲ききるまで、花の下は水のまま（壁を立てない）・倒したあとの花の道
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { FloorMap } from '../src/dungeon/floorMap.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { surveyDomain, openDomainGround, closeDomainGround, keepDomainGround } from '../src/dungeon/domainGround.js';
import { LAGOON_BUILDERS, LAGOON_TERRAINS } from '../src/dungeon/lagoonTerrains.js';
import { STAGES_BY_ID, stageUnlocked, spawnWeightsFor, FINAL_STAGE_ID, stageRoster } from '../src/data/stages.js';
import { LAGOON_BRIDGE, LAGOON_SHORE } from '../src/data/lagoonCast.js';
import { TERRAIN_CAST } from '../src/data/terrainCast.js';
import { BGM_SONGS } from '../src/data/bgmSongs.js';
import { AMBIENCE } from '../src/data/ambience.js';
import { MAP_ENTERS } from '../src/data/entrances.js';
import { columnPlanOf } from '../src/data/columns.js';
import { wallTrimOf } from '../src/ui/relief/wallTrim.js';
import { furnOf } from '../src/ui/district3d.js';
import { isLagoon, lagoonWallH, LAGOON_FURN, LAGOON_WATER } from '../src/ui/lagoon3d.js';
import { bankOf } from '../src/ui/lagoon/where.js';
import { bloomK, flowerAt, flowerNo, flowerSig, wasWater } from '../src/ui/lagoon/flower.js';
import { domainLayerMethods } from '../src/ui/domain/layer.js';
import { closePetalPath, openPetalPath } from '../src/dungeon/petalPath.js';

const SC = B.stages.lagoon, FLOORS = SC.dungeon.floorsPerDungeon, BLOCKS = Object.keys(SC.terrains), ALL = [...BLOCKS, SC.lastTerrain];

// ---- 解放・数え方 ----
{
  const st = STAGES_BY_ID.lagoon;
  assert.ok(st?.no === 8 && !st.final && stageUnlocked({ stageClears: {}, debugSettings: {} }, 'lagoon'), '通常ステージ（はじめから選べる。2026-12-30）');
  assert.equal(FINAL_STAGE_ID, 'brothel', '物語の最後は、淫魔城のまま');
  assert.equal(BLOCKS.length, 6);
  assert.ok(SC.randomTerrains && SC.lastTerrain === 'moonPalace' && FLOORS === 5);
  assert.deepEqual([...LAGOON_TERRAINS].sort(), [...ALL].sort());
  assert.deepEqual(Object.keys(LAGOON_BUILDERS).sort(), [...ALL].sort());
  const roster = stageRoster('lagoon'), w = spawnWeightsFor(null, B, 'lagoon');
  for (const id of LAGOON_BRIDGE) assert.ok(roster.has(id) && w[id] > 0, `${id}：橋の子が出る`);
  for (const id of LAGOON_SHORE) { assert.ok(roster.has(id), `${id}：岸の子も、この都の子`); for (const t of ALL) assert.ok(TERRAIN_CAST.lagoon[t][id] <= 0.2, `${id}：橋には、めったに出ない（水路のそばに置く。dungeon/shoreGirls.js）`); }
}

// ---- 見た目・音の表 ----
for (const t of ALL) {
  assert.ok(isLagoon(t) && (BGM_SONGS.lagoon.maps[t] || (t === SC.lastTerrain && BGM_SONGS.lagoon.boss)), `${t}：曲`);
  assert.ok(AMBIENCE.lagoon[t], `${t}：環境音`);
  assert.ok(MAP_ENTERS[`lagoon:${t}`], `${t}：現れ方`);
  assert.ok(columnPlanOf('lagoon', t), `${t}：柱`);
}
for (const t of ['canalRow', 'glassHouse', 'moonPalace']) assert.ok(wallTrimOf(t) && lagoonWallH(t, 1) > 100, `${t}：軒と、壁の高さ`);
for (const d of Object.keys(LAGOON_FURN)) assert.ok(furnOf(Number(d)), `${d}：置き物の形`);

// ---- 区画の作り ----
const floors = (m) => m.tiles.reduce((n, t, i) => n + (t !== TILE.WALL && !m.columns?.has(i) ? 1 : 0), 0);   // 柱の立つマスは、歩けない
const dist = (m, a) => bfsDistances(m.w, m.h, (x, y) => m.isWalkable(x, y), a.x, a.y);
const weights = spawnWeightsFor(null, B, 'lagoon');
const base = 1 + Math.floor(Math.random() * 1e6);
for (const [k, t] of ALL.entries()) for (let n = 0; n < 4; n++) {
  const last = t === SC.lastTerrain, tag = `${t} ${base + n}`;
  const g = generateFloor((base + n) * 7919 + k, last ? FLOORS : 2, B, weights, {}, null, 'lagoon', null, { terrain: last ? null : t }), m = new FloorMap(g);
  assert.equal(m.terrain, t, tag);
  const d = dist(m, g.start), far = d[g.stairs.y * m.w + g.stairs.x], { shores, isleOf } = g.district;
  assert.ok(far > 0, `${tag}：橋だけで、出口まで行ける`);
  assert.equal([...d].filter((v) => v >= 0).length, floors(m), `${tag}：床は、全部つながっている`);
  assert.equal(shores.length, 3, `${tag}：水路は 3 本`);
  assert.equal(isleOf[g.start.y * m.w + g.start.x], 1, `${tag}：はじまりは、1 つめの島`);
  assert.equal(isleOf[g.stairs.y * m.w + g.stairs.x], 4, `${tag}：出口は、4 つめの島`);
  assert.deepEqual(shores.map((s) => s.isle), [1, 2, 3], `${tag}：岸の子は、手前の 3 つの島に 1 人ずつ`);
  // 水は、歩けない。向こうは見える
  let wet = 0;
  for (let i = 0; i < m.tiles.length; i++) if (LAGOON_WATER.has(m.deco[i])) { wet++; assert.equal(m.tiles[i], TILE.WALL, `${tag}：水は歩けない`); }
  assert.ok(wet > m.tiles.length * 0.2, `${tag}：水が多い（${wet}）`);
  const lake = m.deco.findIndex((q, i) => q === DECO.LAKE && m.tiles[i] === TILE.WALL);
  assert.ok(!m.isOpaque(lake % m.w, Math.floor(lake / m.w)), '水の向こうが見える');
  // 花は近道：3 つ咲けば、だいぶ近い。閉じれば、もとどおり
  const before = `${[...m.tiles]}|${[...m.deco]}`, zones = shores.map((s) => { const plan = surveyDomain(m, s.cx, s.cy, B.girlDomain.r, s, null); assert.ok(plan, `${tag}：花が開く`); return openDomainGround(m, plan, { layout: n, rnd: () => 0.5 }); });
  const short = dist(m, g.start)[g.stairs.y * m.w + g.stairs.x];
  assert.ok(short <= far * 0.85, `${tag}：花なら ${short} 歩・橋なら ${far} 歩`);
  for (const z of zones) closeDomainGround(m, z);
  assert.equal(`${[...m.tiles]}|${[...m.deco]}`, before, `${tag}：もとの水に戻る`);
}

// ---- 咲いているあいだの絵：咲ききるまで、花の下は水のまま ----
const clock = globalThis.performance, real = clock.now.bind(clock);
let now = 1e6;
clock.now = () => now;
try {
  const save = createDefaultSave();
  Object.assign(save.currentRun, { stageId: 'lagoon', seed: 11, nextTerrain: 'canalRow' });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  const { map, hero, combat: c } = exp, e = exp.units.find((u) => u.shore?.isle === 1), S = e.shore;
  c.later = (_s, fn) => fn();
  const second = exp.units.find((u) => u.shore?.isle === 2), exp2 = () => second;
  exp.units = [hero, e];
  hero.moveTo(S.x, S.y); e.moveTo(S.x, S.y);
  hero.moveTo(S.x + (map.isWalkable(S.x + 1, S.y) ? 1 : -1), S.y);
  exp.refresh();
  e.domainPromise = { map, cx: S.cx, cy: S.cy, r: B.girlDomain.r };   // 予告した場所（水路のまん中）
  const wet = (m, x, y) => m.tileAt(x, y) === TILE.WALL && LAGOON_WATER.has(m.decoAt(x, y)), at = [];
  for (let y = S.cy - 4; y <= S.cy + 4; y++) for (let x = S.cx - 4; x <= S.cx + 4; x++) if (wet(map, x, y)) at.push([x, y]);
  const out = [];   // 蜜室のとなりの水：岸の石が、開いたとたんに変わらないように
  for (let y = S.cy - 5; y <= S.cy + 5; y++) for (const x of [S.cx - 5, S.cx + 5]) for (const dx of [-1, 1]) out.push([x + dx, y]);
  const banks = out.map(([x, y]) => bankOf(map, x, y));
  const z = c.girlDomainOpen(e), view = { ...domainLayerMethods }, frame = (look) => { const back = view.domainFrame(map); try { look(); } finally { back?.(); } };
  assert.ok(z?.shore && at.length > 30, `水の上に開く（${at.length} マス）`);
  const props = new Set(z.props.map((p) => `${p.x},${p.y}`)), under = at.filter(([x, y]) => !props.has(`${x},${y}`));
  assert.ok(under.every(([x, y]) => !wet(map, x, y)), '決まりの上では、開いた時から歩ける');
  now += 500;
  assert.ok(bloomK(z) > 0 && bloomK(z) < 1);
  frame(() => { for (const [x, y] of under) assert.ok(wet(map, x, y), '咲くとちゅう：花の下は、まだ水（壁を立てない）'); });
  now += 3000;
  assert.equal(bloomK(z), 1);
  frame(() => { for (const [x, y] of under) assert.ok(!wet(map, x, y), '咲ききった：花の上は、床'); });
  assert.deepEqual(out.map(([x, y]) => bankOf(map, x, y)), banks, 'まわりの岸は、変わらない');
  const was = z.undo.find((u) => u.i === at[0][1] * map.w + at[0][0]);
  assert.ok(wasWater(was) && !wasWater({ tile: TILE.WALL, deco: DECO.NONE }) && !wasWater(null));
  // 倒したあと：花の道。花びらの先は、1 マス外まで
  keepDomainGround(map, z);
  z.live = false; z.end = now / 1000; z.kept = true;
  assert.equal(bloomK(z), 0, '下の花の道と同じ絵なので、重ねて描かない');
  assert.equal(map.petalBridges.length, 1);
  assert.ok(flowerAt(map, S.cx + 5, S.cy) && !flowerAt(map, S.cx + 6, S.cy));
  const no = flowerNo(map, S.cx, S.cy);
  assert.ok(Number.isInteger(no) && no > 0 && no + 2e7 < 2 ** 31, '床の印は、32 ビットの整数に入る');
  assert.equal(flowerNo(map, S.cx + 9, S.cy), 0);
  assert.equal(flowerSig(map, S.cx + 9, S.cy), '');
  // 花びらの道：開ききるまでは、床の絵に入れない（開くとちゅうは、上に重ねて描く）。沈めると、すぐに消える
  const e2 = exp2(), S2 = e2.shore, P = openPetalPath(map, S2, { owner: 1, species: e2.speciesId, at: now / 1000 }), at2 = [S2.cx, S2.cy];
  assert.ok(P?.live && !flowerAt(map, ...at2) && flowerNo(map, ...at2) === 0);
  now += 2000;
  assert.ok(flowerAt(map, ...at2)?.r === 1 && flowerSig(map, ...at2) && flowerNo(map, ...at2) > 0);
  assert.ok(flowerNo(map, ...at2) + 2e7 < 2 ** 31);
  closePetalPath(map, P); P.end = now / 1000;
  assert.equal(flowerNo(map, ...at2), 0);
} finally { clock.now = real; }

console.log('test-lagoon: OK');
