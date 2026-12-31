// ステージ「東洋の町」（2026-12-15。docs/new-girls-2/east-stage.md・dungeon/eastTerrains.js）
//   淫魔城のあと・ランダムな街区の 4 階（同じ街区は 1 回まで・札は出さない）＋最後に楼閣の庭（ボスの曲）
//   街区ごとの作り（湯船・宿の座敷・薬屋の棚・桜の公園・湖・竹林の庵・縁日の石段と屋台）・どの階も全部つながっている
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { STAGES_BY_ID, stageUnlocked, spawnWeightsFor, FINAL_STAGE_ID, stageRoster } from '../src/data/stages.js';
import { BGM_SONGS } from '../src/data/bgmSongs.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';

const SC = B.stages.east;
const FLOORS = SC.dungeon.floorsPerDungeon;
const BLOCKS = Object.keys(SC.terrains);

// 解放・数え方
{
  const st = STAGES_BY_ID.east;
  assert.ok(st && !st.final && stageUnlocked({ stageClears: {}, debugSettings: {} }, 'east'), '通常ステージ（はじめから選べる。2026-12-30）');
  assert.equal(FINAL_STAGE_ID, 'brothel', '物語の最後は淫魔城のまま（東洋の町を抜けても、目は覚めない）');
  assert.equal(FLOORS, 5);
  assert.equal(BLOCKS.length, 7, '街区は 7 つ（露天風呂・宿・薬屋通り・夜桜・湖畔・竹林の小道・縁日の参道）');
  assert.ok(SC.randomTerrains && SC.lastTerrain === 'pavilion');
  assert.ok(stageRoster('east').size >= 6, '出てくる子がいる（仮の顔ぶれ）');
  assert.ok(Object.values(spawnWeightsFor(null, B, 'east')).filter((w) => w > 0).length >= 6);
  assert.ok(BGM_SONGS.east?.boss, '曲と、楼閣の庭の曲');
}

// 街区ごとの作り：全部つながっている・はじめの場所は床・街区の飾りがある
const floorCells = (g) => { let n = 0; for (let k = 0; k < g.tiles.length; k++) if (g.tiles[k] !== TILE.WALL) n++; return n; };
const TRAIT = {
  onsen: (g) => g.deco.includes(DECO.ONSEN) && g.deco.includes(DECO.ROCK),
  inn: (g) => g.deco.includes(DECO.TATAMI) && g.deco.includes(DECO.ZATAKU),
  apothecary: (g) => g.deco.includes(DECO.KUSURI),
  sakura: (g) => g.deco.includes(DECO.SAKURA) && g.deco.includes(DECO.PETALS),
  lakeside: (g) => g.deco.includes(DECO.LAKE) && g.deco.includes(DECO.SAND),
  bamboo: (g) => g.district.bamboo?.huts.length >= 2 && g.deco.includes(DECO.TSUKUBAI) && g.deco.includes(DECO.SANDO),   // 2026-12-31。くわしくは test-bamboo.mjs
  festival: (g) => g.district.land?.length === 2 && g.deco.includes(DECO.YATAI) && g.deco.includes(DECO.SANDO)   // test-festival.mjs
};
for (const t of [...BLOCKS, 'pavilion']) {
  for (let seed = 1; seed <= 8; seed++) {
    const last = t === 'pavilion';
    const g = generateFloor(seed * 7919, last ? FLOORS : 2, B, spawnWeightsFor(null, B, 'east'), {}, null, 'east', null, { terrain: last ? null : t });
    assert.equal(g.terrain, t, `${t}：その街区`);
    assert.notEqual(g.tiles[g.start.y * g.w + g.start.x], TILE.WALL, `${t}：はじめの場所は床`);
    const d = bfsDistances(g.w, g.h, (x, y) => g.tiles[y * g.w + x] !== TILE.WALL, g.start.x, g.start.y);
    let reach = 0;
    for (let k = 0; k < d.length; k++) if (g.tiles[k] !== TILE.WALL && d[k] >= 0) reach++;
    assert.equal(reach, floorCells(g), `${t} seed ${seed}：床は全部つながっている`);
    assert.ok(d[g.stairs.y * g.w + g.stairs.x] >= 0, `${t}：出口へ行ける`);
    assert.ok(g.enemySpawns.length >= 3, `${t}：女の子がいる`);
    if (TRAIT[t]) assert.ok(TRAIT[t](g), `${t} seed ${seed}：街区の作り`);
    assert.equal(Boolean(g.bossMusic), last, `${t}：ボスの曲は楼閣の庭だけ`);
  }
}

// 1 回の冒険：4 階は、くじで違う街区（札は出さない）。5 階は楼閣の庭
for (let k = 0; k < 6; k++) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'east';
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: null };
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  const seen = [];
  for (let f = 1; f <= FLOORS; f++) {
    exp.startFloor(f);
    seen.push(exp.map.terrain);
    assert.deepEqual(exp.terrainOptions?.(f + 1) ?? [], [], '札は出さない');
  }
  assert.equal(seen[FLOORS - 1], 'pavilion', '最後は楼閣の庭');
  assert.ok(exp.map.bossMusic, '楼閣の庭はボスの曲');
  const firsts = seen.slice(0, FLOORS - 1);
  assert.equal(new Set(firsts).size, firsts.length, `同じ街区は 1 回まで（${firsts.join('・')}）`);
  assert.ok(firsts.every((t) => BLOCKS.includes(t)));
  // 同じ階を作り直しても、同じ街区
  exp.startFloor(2);
  assert.equal(exp.map.terrain, seen[1], '同じ階は同じ街区');
}

console.log('east: ok');
