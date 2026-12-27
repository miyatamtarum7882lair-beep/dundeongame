// エクストラステージ 2「サキュバス学園」（2026-12-19。docs/academy/stage.md・dungeon/academyTerrains.js・ui/academy3d.js）
//   東洋の町のあと・ランダムな区画の 4 階（同じ区画は 1 回まで・札は出さない）＋最後に生徒会室（ボスの曲・生徒会長）
//   区画ごとの作り（教室・ベッド・トラック・プール・カウンター・本棚・社）・どの階も全部つながっている・置き物に戸をふさがれない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { STAGES, STAGES_BY_ID, stageUnlocked, spawnWeightsFor, FINAL_STAGE_ID, stageRoster, stageLabel } from '../src/data/stages.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { ACADEMY_BOSS } from '../src/data/academyGirls.js';
import { TERRAIN_CAST } from '../src/data/terrainCast.js';
import { STAGE_GUESTS } from '../src/data/stageGuests.js';
import { BGM_SONGS } from '../src/data/bgmSongs.js';
import { ACADEMY_TERRAINS, ACADEMY_INDOOR, clearDoorways, academyMovable } from '../src/dungeon/academyTerrains.js';
import { placeSafeRoom } from '../src/dungeon/safeRoom.js';
import { pickFloorTheme, floorThemePairs } from '../src/data/floorThemes.js';
import { FloorMap } from '../src/dungeon/floorMap.js';
import { isAcademy, academyStill, ACADEMY_FURN, ACADEMY_BORROW } from '../src/ui/academy3d.js';
import { furnOf, isLowFurn } from '../src/ui/district3d.js';
import { drawDistrictWall, drawDistrictCeiling, districtIndoor } from '../src/ui/districtView.js';
import { drawStreetTile, drawRoofTile } from '../src/ui/street3d.js';
import { persp } from '../src/ui/perspective.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { academyFrame } from '../src/ui/academy/where.js';
import { drawAcademyCap } from '../src/ui/academy/caps.js';
import { drawAcademyPropPersp } from '../src/ui/academy/props.js';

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
  bookMusic: (g) => count(g, DECO.BOOKCASE) >= 100 && [4, 1].includes(count(g, DECO.GPIANO)) && count(g, DECO.REDCARPET) >= 300 && count(g, DECO.BENCH) >= 20,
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

// ---- 低い置き物は、壁のように溶かさない（ui/wallMelt.js。机・ベッド・会長の机・ピアノが、近づくと消えて見えた） ----
for (const k of ['SDESK', 'CAFETBL', 'TDESK', 'SICKBED', 'VAULT', 'GPIANO', 'KCOUNTER', 'FLOWERBED', 'BENCH', 'PRESDESK']) assert.ok(isLowFurn(furnOf(DECO[k])), `${k}：低い置き物`);
for (const k of ['LOCKER', 'BOOKCASE', 'YASHIRO', 'TORIIP']) assert.ok(!isLowFurn(furnOf(DECO[k])), `${k}：高い・立体の置き物は、低い置き物ではない`);
{
  const src = (await import('node:fs')).readFileSync(new URL('../src/ui/view/stageRows.js', import.meta.url), 'utf8');
  assert.ok(/isLowFurn\(F\)\) AL\.fxLow\(y\)/.test(src), '低い置き物は、主人公・女の子の体にかかる所だけ溶ける（2026-12-24）');
  // 中の区画（天井が高い）：主人公の南へ 4 マス目の壁まで透かす（3 マスまでだと、4 マス目の壁が、主人公の胸から下を隠していた）
  //   2026-12-24：何マス手前の壁でも、主人公にかかれば溶ける
  const { MELT } = await import('../src/ui/wallMelt.js');
  assert.ok(MELT.hero.rows >= 8 && MELT.body.rows >= 8, '南へ 4 マス目より手前の壁も溶ける');
}

// ================= 2026-12-19 の見直し（バグさがし）=================

// ---- 戸のすぐ内がわに置き物が無い・教室には教卓・ピアノは 2×2 で戸の前をさける・桜は鳥居から離す ----
{
  const sealed = (g) => {
    const { w, h, tiles, deco } = g;
    const T = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? TILE.WALL : tiles[y * w + x]);
    const D = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? DECO.NONE : deco[y * w + x]);
    const solid = (x, y) => T(x, y) === TILE.WALL && (D(x, y) === DECO.NONE || D(x, y) === DECO.BBOARD);
    const furn = (x, y) => T(x, y) === TILE.WALL && !solid(x, y);
    const floor = (x, y) => T(x, y) !== TILE.WALL;
    let n = 0;
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (!floor(x, y)) continue;
      if (solid(x - 1, y) && solid(x + 1, y) && ((floor(x, y - 1) && furn(x, y + 1)) || (floor(x, y + 1) && furn(x, y - 1)))) n++;
      if (solid(x, y - 1) && solid(x, y + 1) && ((floor(x - 1, y) && furn(x + 1, y)) || (floor(x + 1, y) && furn(x - 1, y)))) n++;
    }
    return n;
  };
  for (const t of [...BLOCKS, LAST]) {
    for (let seed = 1; seed <= 30; seed++) {
      const last = t === LAST;
      const g = generateFloor(1000 + seed * 7919, last ? FLOORS : 2, B, spawnWeightsFor(null, B, 'academy'), {}, null, 'academy', null, { terrain: last ? null : t });
      assert.equal(sealed(g), 0, `${t} seed ${seed}：戸を入ってすぐが置き物、という戸は無い`);
      if (t === 'classWing') {
        for (const r of g.rooms) {
          if (r.kind === 'cafe' || r.court) continue;
          let desk = false;
          for (let x = r.x; x < r.x + r.w; x++) if (g.deco[r.y * g.w + x] === DECO.TDESK) desk = true;
          assert.ok(desk, `classWing seed ${seed}：教室 (${r.x},${r.y}・幅 ${r.w}) に教卓がある`);
        }
      }
      if (t === 'bookMusic' && count(g, DECO.GPIANO) === 4) {
        const cells = [];
        for (let k = 0; k < g.deco.length; k++) if (g.deco[k] === DECO.GPIANO) cells.push({ x: k % g.w, y: Math.floor(k / g.w) });
        const x0 = Math.min(...cells.map((c) => c.x)), y0 = Math.min(...cells.map((c) => c.y));
        assert.ok(cells.every((c) => c.x - x0 <= 1 && c.y - y0 <= 1), 'グランドピアノは 2×2');
        for (const dx of [0, 1]) assert.equal(g.tiles[(y0 - 1) * g.w + x0 + dx], TILE.WALL, 'ピアノの奥は壁（戸の前に置かない）');
        assert.ok([0, 1].some((dx) => g.tiles[(y0 + 2) * g.w + x0 + dx] !== TILE.WALL), '鍵盤の前に立てる');
      }
      if (t === 'dormShrine') {
        const pil = [], tree = [];
        for (let k = 0; k < g.deco.length; k++) { if (g.deco[k] === DECO.TORIIP) pil.push({ x: k % g.w, y: Math.floor(k / g.w) }); if (g.deco[k] === DECO.SAKURA) tree.push({ x: k % g.w, y: Math.floor(k / g.w) }); }
        for (const p of pil) for (const s of tree) assert.ok(Math.max(Math.abs(p.x - s.x), Math.abs(p.y - s.y)) >= 4, `dormShrine seed ${seed}：桜は、鳥居の柱から 4 マス以上`);
      }
    }
  }
  // 戸の前の置き物をどける部品：机はどけて、となりの床と同じ床に。水・ピアノは、動かさない
  const w = 7, h = 7;
  const mkMap = (furnDeco) => {
    const tiles = new Uint8Array(w * h).fill(TILE.WALL);
    const deco = new Uint8Array(w * h).fill(DECO.NONE);
    for (let x = 1; x <= 5; x++) { tiles[1 * w + x] = TILE.FLOOR; deco[1 * w + x] = DECO.HALLWAY; }   // 廊下
    tiles[2 * w + 3] = TILE.FLOOR; deco[2 * w + 3] = DECO.HALLWAY;                                      // 戸
    for (let y = 3; y <= 5; y++) for (let x = 1; x <= 5; x++) { tiles[y * w + x] = TILE.FLOOR; deco[y * w + x] = DECO.CLASSFLOOR; }
    tiles[3 * w + 3] = TILE.WALL; deco[3 * w + 3] = furnDeco;                                           // 戸を入ってすぐ
    return { w, h, tiles, deco };
  };
  const a = mkMap(DECO.SDESK);
  assert.equal(clearDoorways(a), 1, '戸の前の机を、1 つどける');
  assert.ok(a.tiles[3 * w + 3] === TILE.FLOOR && a.deco[3 * w + 3] === DECO.CLASSFLOOR, 'どけた所は、部屋の床');
  const b = mkMap(DECO.POOLW);
  assert.equal(clearDoorways(b), 0, '水は、どけない');
  assert.equal(b.tiles[3 * w + 3], TILE.WALL);
}

// ---- 低い置き物：借りている長椅子・岩も、壁のようには透かさない ----
for (const k of ['SOFA', 'ROCK']) assert.ok(isLowFurn(furnOf(DECO[k])), `${k}：低い置き物（借りもの）`);
assert.ok(ACADEMY_BORROW[DECO.SOFA]?.face && ACADEMY_BORROW[DECO.SOFA].h <= 0.62, '長椅子の横の面は、学園の色');

// ---- セーフティルーム：開けた床も岩も無いときは、机を片づけて作る ----
{
  const w = 11, h = 11;
  const tiles = new Uint8Array(w * h).fill(TILE.WALL);
  const deco = new Uint8Array(w * h).fill(DECO.NONE);
  for (let y = 2; y <= 8; y++) for (let x = 2; x <= 8; x++) { tiles[y * w + x] = TILE.FLOOR; deco[y * w + x] = DECO.CLASSFLOOR; }
  for (let y = 3; y <= 7; y += 2) for (let x = 3; x <= 7; x += 2) { tiles[y * w + x] = TILE.WALL; deco[y * w + x] = DECO.SDESK; }
  const gen = () => ({ w, h, tiles: tiles.slice(), deco: deco.slice(), rooms: [], start: { x: 50, y: 50 }, stairs: { x: 60, y: 60 } });
  assert.equal(placeSafeRoom(gen(), () => 0.5), null, '机の並ぶ部屋だけ（どける物の表が無い）：作れない');
  const g2 = gen();
  const r = placeSafeRoom(g2, () => 0.5, academyMovable());
  assert.ok(r && r.tidied && r.w === 5 && r.h === 5, '机を片づけて作る');
  for (let y = r.y; y < r.y + 5; y++) for (let x = r.x; x < r.x + 5; x++) assert.ok(g2.tiles[y * w + x] === TILE.FLOOR && g2.deco[y * w + x] === DECO.CLASSFLOOR, '中は、ぜんぶ教室の床');
  const g3 = gen();
  g3.deco[5 * w + 5] = DECO.BOOKCASE;   // どけられない物（本棚）が、どの 5×5 にも入る
  assert.equal(placeSafeRoom(g3, () => 0.5, academyMovable()), null, '本棚は、どけない');
}

// ---- 本物の階（Exploration）：3 階には、どの区画でもセーフティルーム・置き物で床が閉じこめられない・置き物の下に罠が無い ----
const runFloor = (t, floor) => {
  const save = createDefaultSave();
  save.currentRun.stageId = 'academy';
  save.persistent.stageClears = { east: 1 };
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  save.currentRun.eastTerrains = floor < FLOORS ? { [floor]: t } : {};
  exp.startFloor(floor);
  return exp;
};
const lostCells = (exp) => {
  const m = exp.map;
  const block = new Set();
  for (const u of exp.units) if (u.kind === 'prop' || u.kind === 'npc') block.add(u.ty * m.w + u.tx);
  if (exp.fountain) block.add(exp.fountain.y * m.w + exp.fountain.x);
  const flood = (bl) => {
    const seen = new Uint8Array(m.w * m.h);
    const q = [exp.hero.ty * m.w + exp.hero.tx];
    seen[q[0]] = 1;
    let n = 0;
    while (q.length) {
      const i = q.pop();
      n++;
      const x = i % m.w, y = (i - x) / m.w;
      for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
        const j = ny * m.w + nx;
        if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h || seen[j] || bl.has(j) || !m.isWalkable(nx, ny)) continue;
        seen[j] = 1;
        q.push(j);
      }
    }
    return n;
  };
  return flood(new Set()) - flood(block) - [...block].filter((i) => m.isWalkable(i % m.w, Math.floor(i / m.w))).length;
};
const underFixture = (exp) => {
  const m = exp.map;
  const fix = new Set((exp.partAltars ?? []).map((a) => a.y * m.w + a.x));
  if (exp.fountain) fix.add(exp.fountain.y * m.w + exp.fountain.x);
  for (const u of exp.units) if (u.kind === 'prop' || u.kind === 'npc') fix.add(u.ty * m.w + u.tx);
  return (exp.floorTraps ?? []).filter((p) => fix.has(p.y * m.w + p.x)).length;
};
for (const t of BLOCKS) {
  for (let k = 0; k < 8; k++) {
    const exp = runFloor(t, 3);
    assert.equal(exp.map.terrain, t);
    const r = exp.safeRoom;
    assert.ok(r, `${t}：3 階にセーフティルームがある`);
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) assert.ok(exp.map.isWalkable(x, y), `${t}：セーフティルームの中は床`);
    assert.equal(lostCells(exp), 0, `${t}：行商ちゃん・泉・像で、閉じこめられた床が無い`);
    assert.equal(underFixture(exp), 0, `${t}：置き物の下に、罠が無い`);
  }
}

// ---- 生徒会室：会長の部屋には、行商ちゃん・泉・像・祭壇・罠を置かない（会長の正面がふさがっていた）----
{
  let shops = 0;
  for (let k = 0; k < 40; k++) {
    const exp = runFloor(LAST, FLOORS);
    const c = exp.map.rooms.find((q) => q.council);
    assert.ok(c?.noFixture, '会長の部屋は、置き物を置かない部屋');
    const inC = (x, y) => x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h;
    if (exp.merchant) { shops++; assert.ok(!inC(exp.merchant.tx, exp.merchant.ty), '行商ちゃんは、会長の部屋にいない'); }
    assert.ok(!exp.fountain || !inC(exp.fountain.x, exp.fountain.y), '捧げの泉は、会長の部屋に無い');
    for (const u of exp.units) if (u.kind === 'prop') assert.ok(!inC(u.tx, u.ty), `${u.speciesId}：会長の部屋に無い`);
    for (const a of exp.partAltars ?? []) assert.ok(!inC(a.x, a.y), '部位の祭壇は、会長の部屋に無い');
    for (const a of exp.specialTiles ?? []) assert.ok(!inC(a.x, a.y), '祭壇は、会長の部屋に無い');
    for (const a of exp.floorTraps ?? []) assert.ok(!inC(a.x, a.y), '罠は、会長の部屋に無い');
    assert.equal(lostCells(exp), 0, '生徒会室：閉じこめられた床が無い');
  }
  assert.ok(shops >= 5, `行商ちゃんは、わきの部屋には来る（${shops}/40）`);
}

// ---- 特別な階：学園に当てはまる子・二人組のいないもの（メイドの館・組み合わせ技の試練）は選ばない。2026-12-20：学園にも投げキッスの子ができたので、投げキッスの雨は出る。道場の二人は、学園に出る子 ----
{
  const wts = spawnWeightsFor(null, B, 'academy');
  const can = (id) => (wts[id] ?? 0) > 0;
  const seen = new Set();
  for (let i = 0; i < 6000; i++) { const th = pickFloorTheme(3, B, Math.random, null, 'academy', can); if (th) seen.add(th.id); }
  for (const id of ['maidManor']) assert.ok(!seen.has(id), `学園では「${id}」の階にならない`);
  // 2026-12-20：学園にも二人組ができた（data/academyCombos.js）ので、組み合わせ技の試練も出る。出るのは、学園に出る子の組
  assert.ok(seen.has('comboTrial'), '学園でも、組み合わせ技の試練の階になる');
  for (let i = 0; i < 200; i++) {
    const duo = floorThemePairs({ id: 'comboTrial', pairs: 'combo' }, Math.random, can);
    assert.ok(duo?.comboId, '試練の二人組が決まる');
    for (const m of duo.members) assert.ok(can(m), `試練の二人は、学園に出る子（${m}）`);
  }
  assert.ok(seen.has('kissRain'), '学園でも、投げキッスの雨の階になる（応援団長・アイドル・ハートのお手々のメイド）');
  assert.ok(seen.has('dojo') && seen.size >= 5, `ほかの特別な階は出る（${[...seen].join('・')}）`);
  for (let i = 0; i < 200; i++) {
    const duo = floorThemePairs({ id: 'dojo' }, Math.random, can);
    assert.ok(duo && duo.members.length === 2 && duo.members[0] !== duo.members[1] && duo.members.every(can), '道場の先輩と後輩は、学園に出る子');
  }
  //   学園に出る固有の二人組は、ゲストの 1 組だけ（2 組に足りないので、試練の階にはならない）。デバッグで試練にしたときも、出る子の組だけ
  for (let i = 0; i < 40; i++) { const duo = floorThemePairs({ id: 'comboTrial' }, Math.random, can); assert.ok(!duo || duo.members.every(can), '試練の二人組は、学園に出る子'); }
  // ほかのステージ：試練の二人は、二人ともそのステージに出る子
  for (const st of ['dungeon', 'meadow', 'district', 'mansion', 'brothel', 'east']) {
    const ws = spawnWeightsFor(null, B, st);
    const canS = (id) => (ws[id] ?? 0) > 0;
    for (let i = 0; i < 60; i++) {
      const duo = floorThemePairs({ id: 'comboTrial' }, Math.random, canS);
      if (duo) assert.ok(duo.members.every(canS), `${st}：試練の二人組は、二人とも出る子`);
      const dj = floorThemePairs({ id: 'dojo' }, Math.random, canS);
      if (dj) assert.ok(dj.members.every(canS), `${st}：道場の二人は、出る子`);
    }
  }
}

console.log('academy stage: ok');
