// エクストラステージ 2「サキュバス学園」（2026-12-19。docs/academy/stage.md・dungeon/academyTerrains.js・ui/academy3d.js）
//   東洋の町のあと・ランダムな区画の 4 階（同じ区画は 1 回まで・札は出さない）＋最後に生徒会室（ボスの曲・生徒会長）
//   区画ごとの作り（教室・ベッド・トラック・プール・カウンター・本棚・社）・どの階も全部つながっている・置き物に戸をふさがれない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor, TILE, DECO } from '../src/dungeon/generate.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { STAGES, STAGES_BY_ID, stageUnlocked, spawnWeightsFor, FINAL_STAGE_ID, stageRoster, stageLabel } from '../src/data/stages.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { ACADEMY_BOSS } from '../src/data/academyGirls.js';
import { TERRAIN_CAST } from '../src/data/terrainCast.js';
import { STAGE_GUESTS } from '../src/data/stageGuests.js';
import { BGM_SONGS } from '../src/data/bgmSongs.js';
import { ACADEMY_TERRAINS, ACADEMY_INDOOR } from '../src/dungeon/academyTerrains.js';
import { FloorMap } from '../src/dungeon/floorMap.js';
import { isAcademy, academyStill, ACADEMY_FURN, ACADEMY_LOW, drawAcademyCap, drawAcademyPropPersp, academyFrame } from '../src/ui/academy3d.js';
import { drawDistrictWall, drawDistrictCeiling, districtIndoor } from '../src/ui/districtView.js';
import { drawStreetTile, drawRoofTile } from '../src/ui/street3d.js';
import { persp } from '../src/ui/perspective.js';

const SC = B.stages.academy;
const FLOORS = SC.dungeon.floorsPerDungeon;
const BLOCKS = Object.keys(SC.terrains);
const LAST = SC.lastTerrain;

// 解放・数え方・呼び名
{
  const st = STAGES_BY_ID.academy;
  assert.ok(st && st.extra && st.no === 7, 'エクストラステージ（7 番目）');
  assert.equal(st.unlockAfter, 'east', '東洋の町を抜けると開く');
  assert.ok(!stageUnlocked({ stageClears: { brothel: 1 }, debugSettings: {} }, 'academy'));
  assert.ok(stageUnlocked({ stageClears: { east: 1 }, debugSettings: {} }, 'academy'));
  assert.equal(FINAL_STAGE_ID, 'brothel', '物語の最後は淫魔城のまま');
  assert.equal(stageLabel(STAGES_BY_ID.east), 'エクストラ', '東洋の町の呼び名は、そのまま');
  assert.equal(stageLabel(st), 'エクストラ2', '2 つ目のエクストラ');
  assert.equal(stageLabel(STAGES[0]), 'ステージ1');
  assert.equal(FLOORS, 5);
  assert.equal(BLOCKS.length, 7, '区画は 7 つ');
  assert.ok(SC.randomTerrains && LAST === 'councilRoom');
  assert.deepEqual([...ACADEMY_TERRAINS].sort(), [...BLOCKS, LAST].sort(), '区画の作り手が、数値の区画とそろっている');
  for (const t of ACADEMY_TERRAINS) assert.equal(districtIndoor(t), ACADEMY_INDOOR.has(t), `${t}：中・外`);
  assert.ok(BGM_SONGS.academy?.boss, '曲と、生徒会室の曲');
}

// 出てくる子：学園の 22 人＋ボス。区画ごとの看板・ゲストは、みな名簿にいる。ボスは、ふつうには湧かない
{
  const roster = stageRoster('academy');
  assert.equal(roster.size, 23, '学園の 23 人');
  assert.ok(roster.has(ACADEMY_BOSS) && ENEMIES_BY_ID[ACADEMY_BOSS].boss, 'ボスは生徒会長');
  const guests = STAGE_GUESTS.academy.girls;
  assert.ok(guests.length >= 4 && guests.every((id) => ENEMIES_BY_ID[id] && !ENEMIES_BY_ID[id].boss && ENEMIES_BY_ID[id].stage !== 7), 'ゲストは、ほかのステージの、ボスでない子');
  const w = spawnWeightsFor(null, B, 'academy');
  assert.ok(Object.values(w).filter((v) => v > 0).length >= 22);
  assert.ok(!(w[ACADEMY_BOSS] > 0), 'ボスは、ふつうには湧かない');
  const featured = new Set();
  for (const t of [...BLOCKS, LAST]) {
    const cast = TERRAIN_CAST.academy[t];
    assert.ok(cast && Object.keys(cast).length >= 2, `${t}：よく出る子がいる`);
    for (const [id, mul] of Object.entries(cast)) {
      assert.ok(ENEMIES_BY_ID[id], `${t}：${id} は名簿にいる`);
      assert.ok(roster.has(id) || guests.includes(id), `${t}：${id} は学園の子かゲスト`);
      assert.ok(id !== ACADEMY_BOSS && mul > 1, `${t}：${id} の倍率`);
      if (roster.has(id)) featured.add(id);
    }
  }
  assert.equal(featured.size, 22, '学園の 22 人は、みなどこかの区画の看板');
}

// 区画ごとの作り：全部つながっている・はじめの場所は床・区画の飾りがある
const floorCells = (g) => { let n = 0; for (let k = 0; k < g.tiles.length; k++) if (g.tiles[k] !== TILE.WALL) n++; return n; };
const count = (g, d) => { let n = 0; for (let k = 0; k < g.deco.length; k++) if (g.deco[k] === d) n++; return n; };
const TRAIT = {
  classWing: (g) => count(g, DECO.BBOARD) >= 30 && count(g, DECO.SDESK) >= 60 && count(g, DECO.CAFETBL) >= 3 && count(g, DECO.LOCKER) >= 4 && g.deco.includes(DECO.SAKURA),
  clinicLab: (g) => count(g, DECO.SICKBED) >= 10 && count(g, DECO.TDESK) >= 10 && count(g, DECO.LOCKER) >= 10 && g.deco.includes(DECO.TILEF),
  gymField: (g) => count(g, DECO.TRACK) >= 80 && count(g, DECO.GYMFLOOR) >= 200 && count(g, DECO.VAULT) >= 4 && g.district.gym && g.district.track,
  poolBeach: (g) => count(g, DECO.POOLW) >= 150 && count(g, DECO.LAKE) >= 200 && count(g, DECO.SAND) >= 200 && count(g, DECO.PARASOL) >= 5 && g.district.pools.length >= 2,
  canteen: (g) => count(g, DECO.KCOUNTER) >= 8 && count(g, DECO.TDESK) >= 40 && count(g, DECO.LOCKER) >= 10,
  bookMusic: (g) => count(g, DECO.BOOKCASE) >= 100 && count(g, DECO.GPIANO) === 1 && count(g, DECO.REDCARPET) >= 300 && count(g, DECO.BENCH) >= 20,
  dormShrine: (g) => count(g, DECO.YASHIRO) === 8 && count(g, DECO.TORIIP) === 2 && count(g, DECO.BED) >= 15 && count(g, DECO.SAKURA) >= 6 && count(g, DECO.LANTERN) >= 4,
  councilRoom: (g) => count(g, DECO.PRESDESK) === 5 && count(g, DECO.SOFA) >= 12 && count(g, DECO.BOOKCASE) >= 16 && count(g, DECO.REDCARPET) >= 100
};
for (const t of [...BLOCKS, LAST]) {
  for (let seed = 1; seed <= 10; seed++) {
    const last = t === LAST;
    const g = generateFloor(seed * 7919, last ? FLOORS : 2, B, spawnWeightsFor(null, B, 'academy'), {}, null, 'academy', null, { terrain: last ? null : t });
    assert.equal(g.terrain, t, `${t}：その区画`);
    assert.notEqual(g.tiles[g.start.y * g.w + g.start.x], TILE.WALL, `${t}：はじめの場所は床`);
    const d = bfsDistances(g.w, g.h, (x, y) => g.tiles[y * g.w + x] !== TILE.WALL, g.start.x, g.start.y);
    let reach = 0;
    for (let k = 0; k < d.length; k++) if (g.tiles[k] !== TILE.WALL && d[k] >= 0) reach++;
    assert.equal(reach, floorCells(g), `${t} seed ${seed}：床は全部つながっている`);
    assert.ok(d[g.stairs.y * g.w + g.stairs.x] >= 0, `${t}：出口へ行ける`);
    assert.ok(g.enemySpawns.length >= 3, `${t}：女の子がいる（${g.enemySpawns.length}）`);
    assert.ok(TRAIT[t](g), `${t} seed ${seed}：区画の作り`);
    assert.equal(Boolean(g.bossMusic), last, `${t}：ボスの曲は生徒会室だけ`);
    // 部屋：どの部屋にも入れる（置き物・壁で、床が 1 マスも無い部屋は無い）
    for (const r of g.rooms) {
      let open = 0;
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (g.tiles[y * g.w + x] !== TILE.WALL && d[y * g.w + x] >= 0) open++;
      assert.ok(open >= Math.min(6, Math.floor((r.w * r.h) / 3)), `${t} seed ${seed}：部屋 (${r.x},${r.y}) に入れる（床 ${open}）`);
    }
    // 見通し：低い置き物（机・ベッド・プール）は視線を通す。棚・本棚・社は通さない
    if (seed === 1) {
      const fm = new FloorMap(g);
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
        const dk = g.deco[y * g.w + x];
        if (g.tiles[y * g.w + x] !== TILE.WALL) continue;
        if (dk === DECO.SDESK || dk === DECO.SICKBED || dk === DECO.POOLW || dk === DECO.TDESK || dk === DECO.CAFETBL || dk === DECO.TORIIP) assert.ok(!fm.isOpaque(x, y), `${t}：低い置き物は見通せる`);
        if (dk === DECO.LOCKER || dk === DECO.BOOKCASE || dk === DECO.YASHIRO || dk === DECO.BBOARD) assert.ok(fm.isOpaque(x, y), `${t}：棚・黒板の壁は見通せない`);
      }
    }
    if (last) {
      // 生徒会室：ボスの場所は机の手前・出口は机の奥。どちらも歩ける
      const b = g.bossSpot;
      assert.ok(b && g.tiles[b.y * g.w + b.x] !== TILE.WALL && d[b.y * g.w + b.x] >= 0, 'ボスの場所は床');
      assert.ok(g.stairs.y < b.y && g.stairs.x === b.x, '出口は、ボスの後ろ（机の奥）');
      let desk = false;
      for (let y = g.stairs.y + 1; y < b.y; y++) if (g.deco[y * g.w + b.x] === DECO.PRESDESK) desk = true;
      assert.ok(desk, 'あいだに、生徒会長の机');
      assert.ok(d[g.stairs.y * g.w + g.stairs.x] > d[b.y * g.w + b.x], '出口は、ボスの場所より遠い（机を回りこむ）');
    }
  }
}

// 見た目：どの区画のどのマスも、学園の絵で描ける（にせのキャンバス。落ちない・学園の絵が受け持つ）
{
  const grad = { addColorStop() {} };
  const gx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => grad : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const T = B.tile.size;
  persp.setup(B.render.persp, 1280, 720, 600, 400, T);
  for (const t of [...BLOCKS, LAST]) {
    const last = t === LAST;
    const g = generateFloor(4242, last ? FLOORS : 2, B, spawnWeightsFor(null, B, 'academy'), {}, null, 'academy', null, { terrain: last ? null : t });
    const map = { w: g.w, h: g.h, tiles: g.tiles, deco: g.deco, terrain: t, district: g.district, decoAt: (x, y) => (x >= 0 && y >= 0 && x < g.w && y < g.h ? g.deco[y * g.w + x] : -1), tileAt: (x, y) => (x >= 0 && y >= 0 && x < g.w && y < g.h ? g.tiles[y * g.w + x] : TILE.WALL) };
    assert.ok(isAcademy(t));
    academyFrame(map, g.district);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const i = y * g.w + x;
      const dk = g.deco[i];
      if (g.tiles[i] !== TILE.WALL) { assert.ok(drawStreetTile(gx, map, T, x, y, dk, t, g.district), `${t}：床 ${dk}`); continue; }
      assert.ok(drawDistrictWall(gx, T, x, y, dk, false, t, 1.2) && drawDistrictWall(gx, T, x, y, dk, true, t, 1.2), `${t}：壁 ${dk}`);
      const F = ACADEMY_FURN[dk];
      if (F && !F.flat && !F.prop) assert.ok(F.art && drawAcademyCap(gx, T, x, y, dk, t), `${t}：置き物 ${dk} の上面`);
      if (F?.prop) assert.ok(drawAcademyPropPersp({ heroPos: { x: 3, y: 3 } }, gx, map, x, y, T, persp, { x: 0, y: 0 }, 1, 1, false));
      assert.equal(academyStill(t, dk), dk !== DECO.POOLW && dk !== DECO.LAKE, '動くのは水だけ');
    }
    drawDistrictCeiling(gx, T, 3, 3, t, true);
    drawRoofTile(gx, T, 3, 3, false, 1, map);
  }
}

// 1 回の冒険：4 階は、くじで違う区画（札は出さない）。5 階は生徒会室で、生徒会長が机の前にいる
const seenBlocks = new Set();
for (let k = 0; k < 8; k++) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'academy';
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: null };
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  const seen = [];
  for (let f = 1; f <= FLOORS; f++) {
    exp.startFloor(f);
    seen.push(exp.map.terrain);
    assert.deepEqual(exp.terrainOptions?.(f + 1) ?? [], [], '札は出さない');
    assert.ok(exp.map.district?.zones || exp.map.district?.torii, '区画の作りが、見た目に渡る（地図の district）');
    assert.equal(exp.district, null, '繁華街のしくみ（夜・出口の条件・賭け）は無い');
    if (f < FLOORS) assert.ok(!exp.units.some((u) => u.kind === 'enemy' && u.speciesId === ACADEMY_BOSS), `${f} 階：生徒会長は、まだいない`);
  }
  assert.equal(seen[FLOORS - 1], LAST, '最後は生徒会室');
  assert.ok(exp.map.bossMusic, '生徒会室はボスの曲');
  const boss = exp.units.filter((u) => u.kind === 'enemy' && u.speciesId === ACADEMY_BOSS);
  assert.equal(boss.length, 1, '生徒会長が 1 人');
  assert.ok(boss[0].boss && boss[0].tx === exp.map.bossSpot.x && boss[0].ty === exp.map.bossSpot.y, '机の前で待つ');
  const firsts = seen.slice(0, FLOORS - 1);
  assert.equal(new Set(firsts).size, firsts.length, `同じ区画は 1 回まで（${firsts.join('・')}）`);
  assert.ok(firsts.every((t) => BLOCKS.includes(t)));
  for (const t of firsts) seenBlocks.add(t);
  // 同じ階を作り直しても、同じ区画
  exp.startFloor(2);
  assert.equal(exp.map.terrain, seen[1], '同じ階は同じ区画');
}
assert.ok(seenBlocks.size >= 5, `くじで、いろいろな区画が出る（${seenBlocks.size}）`);

// ---- 低い置き物は、壁のように透かさない（dungeonView の wallAlpha0。机・ベッド・会長の机・ピアノが、近づくと消えて見えた） ----
for (const k of ['SDESK', 'CAFETBL', 'TDESK', 'SICKBED', 'VAULT', 'GPIANO', 'KCOUNTER', 'FLOWERBED', 'BENCH', 'PRESDESK']) assert.ok(ACADEMY_LOW.has(DECO[k]), `${k}：低い置き物`);
for (const k of ['LOCKER', 'BOOKCASE', 'YASHIRO', 'TORIIP', 'POOLW']) assert.ok(!ACADEMY_LOW.has(DECO[k]), `${k}：高い・平ら・立体の置き物は、いままでどおり`);
{
  const src = (await import('node:fs')).readFileSync(new URL('../src/ui/dungeonView.js', import.meta.url), 'utf8');
  assert.ok(/acaLow && ACADEMY_LOW\.has\(map\.deco\[i\]\)/.test(src) && /nearLow\.has\(i\) \? 0\.6 : 1/.test(src), '低い置き物は、奥では透けず、すぐ手前の 1 マスだけうすく');
}

console.log('academy stage: ok');
