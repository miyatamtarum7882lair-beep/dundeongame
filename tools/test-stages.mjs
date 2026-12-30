// ステージ（data/stages.js）：草原の地形・草むら・花畑・解放。永続デバフの発動中の光り方
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { STAGES, stageUnlocked, stageDungeon, FINAL_STAGE_ID } from '../src/data/stages.js';
import { enemyLevel } from '../src/battle/enemyStats.js';
import { CONDITIONS } from '../src/data/conditioning.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';

// ステージの一覧と解放
{
  assert.equal(STAGES.length, 8);
  assert.deepEqual(STAGES.map((s) => s.no), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.deepEqual(STAGES.map((s) => s.id), ['dungeon', 'meadow', 'district', 'mansion', 'brothel', 'east', 'academy', 'lagoon'], '屋敷が 4、大娼館が 5（2026-12-01：夢魔の寝室を消した）・6 はエクストラの東洋の町（2026-12-15）・7 はエクストラ 2 のサキュバス学園（2026-12-19）');
  assert.ok(STAGES.find((s) => s.id === 'east').extra && STAGES.find((s) => s.id === 'academy').extra && STAGES.find((s) => s.id === 'lagoon').extra && FINAL_STAGE_ID === 'brothel', 'エクストラは、物語の最後のステージに数えない');
  const p = { stageClears: {}, debugSettings: {} };
  assert.ok(stageUnlocked(p, 'dungeon'));
  assert.ok(!stageUnlocked(p, 'meadow'), 'ダンジョンをクリアするまで、草原には入れない');
  p.stageClears.dungeon = 1;
  assert.ok(stageUnlocked(p, 'meadow'));
  assert.ok(!stageUnlocked(p, 'stage4'), '準備中のステージには入れない');
  assert.ok(stageUnlocked({ debugSettings: { allStages: true } }, 'meadow'), 'デバッグなら選べる');
  assert.equal(stageDungeon(B, 'meadow').layout, 'meadow');
  assert.deepEqual(stageDungeon(B, 'dungeon'), { ...B.dungeon, ...B.stages.dungeon.dungeon }, 'ステージ 1 も、上書きを重ねる（2026-12-28）');
}

// 草原の地形（2026-11-21 から、草原・森・川辺のくじ。くわしくは test-stage2-terrain.mjs）：全部つながっていて、地形ごとの飾りがある
for (let seed = 1; seed <= 12; seed++) {
  const g = generateFloor(seed * 7919, 1 + (seed % 3), B, {}, {}, null, 'meadow');
  const walk = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.tiles[y * g.w + x] !== TILE.WALL;
  assert.ok(walk(g.start.x, g.start.y), '始まりは床');
  const dist = bfsDistances(g.w, g.h, walk, g.start.x, g.start.y);
  for (let k = 0; k < g.tiles.length; k++) if (g.tiles[k] !== TILE.WALL) assert.ok(dist[k] >= 0, '床はぜんぶつながっている');
  assert.equal(g.tiles[g.stairs.y * g.w + g.stairs.x], TILE.STAIRS);
  const count = (d) => g.deco.reduce((s, v) => s + (v === d ? 1 : 0), 0);
  assert.ok(count(DECO.PATH) > 50, '小道');
  if (g.terrain === 'meadow') assert.ok(count(DECO.GRASS) > 0 && count(DECO.FLOWER) > 0, '草原：草むら（少し）・花畑');
  if (g.terrain === 'riverside') assert.ok(count(DECO.WATER) > 0, '川辺：川');
  assert.ok(g.enemySpawns.length >= B.stages.meadow.dungeon.enemiesPerFloor.min - 1, '敵がいる');
  assert.ok(g.rooms.every((r) => r.clearing || r.deadEnd), '部屋は野原（森は空き地）か、行き止まり');
}
// ダンジョンは今までどおり（飾りなし）
{
  const g = generateFloor(5, 1, B);
  assert.ok(g.deco.every((v) => v === DECO.NONE || v === DECO.STEPS || v === DECO.BARS || v === DECO.LADDER || v === DECO.HEDGE), '飾りなし（狩り場の起伏の段・梯子・地下室の牢の格子・根と蔦の帳だけ。2026-12-02／12-10）');
  assert.ok(g.rooms.length >= B.dungeon.rooms.min);
}

function enter(stageId, theme = null) {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);   // 種を先に決めておく（最初の乱数を、特別な階の抽選に使う）
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: theme };
  const exp = new Exploration(B, save);
  // 特別な階を決めていなければ、ふつうの階にする（確率に外れるように）
  const r = Math.random;
  let first = !theme;
  if (first) Math.random = () => { if (first) { first = false; return 0.999; } return r(); };
  try {
    exp.startFloor(1);
  } finally {
    Math.random = r;
  }
  return { save, exp, c: exp.combat };
}

// 草原に入る：視界・敵の強さ・特別な階の地形
{
  let m = enter('meadow');
  for (let k = 0; k < 20 && !m.exp.units.some((u) => u.kind === 'enemy' && !u.chief && !u.dojoRole); k++) m = enter('meadow');   // 1 階に、ふつうの敵がいないこともある
  assert.equal(m.exp.map.stageId, 'meadow');
  assert.equal(m.exp.dcfg.fovRadius, B.stages.meadow.terrains[m.exp.map.terrain]?.dungeon?.fovRadius ?? B.stages.meadow.dungeon.fovRadius, '視界（森は狭い）');
  const plain = (u) => u.kind === 'enemy' && !u.chief && !u.dojoRole;   // 特別な階の、メイド長・先輩などは除く
  const e = m.exp.units.find(plain);
  assert.equal(e.level, enemyLevel(e.speciesId, 1, m.save.persistent, B) + B.stages.meadow.enemyLevelAdd, '草原の敵は少し強い');
  const d = enter('dungeon');
  const e2 = d.exp.units.find(plain);
  assert.equal(e2.level, enemyLevel(e2.speciesId, 1, d.save.persistent, B));
  assert.equal(enter('meadow', 'bigHall').save.currentRun.floorTheme, null, '草原は、大広間の階にならない');
  assert.equal(enter('meadow', 'darkness').save.currentRun.floorTheme?.id, 'darkness', '地形を変えない特別な階にはなる');
}

// 草むら：奥は見えない（隣なら見える）。主人公が中にいると、気づかれにくい
{
  const m = enter('meadow');
  const map = m.exp.map;
  const hero = m.exp.hero;
  // 主人公から2〜5マス先の、見えるはずの草むら
  let far = null;
  let near = null;
  for (let y = 0; y < map.h; y++) {
    for (let x = 0; x < map.w; x++) map.deco[y * map.w + x] = DECO.NONE;
  }
  // 草むらがなければ見えるマス（木の陰は除く）から選ぶ
  map.explored.fill(0);
  map.updateVisibility(hero.tx, hero.ty, B);
  for (let dx = -4; dx <= 4; dx++) {
    for (let dy = -4; dy <= 4; dy++) {
      const x = hero.tx + dx;
      const y = hero.ty + dy;
      if (!map.isWalkable(x, y) || !map.isVisible(x, y)) continue;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      if (d === 1 && !near) near = { x, y };
      if (d >= 3 && !far) far = { x, y };
    }
  }
  map.deco[far.y * map.w + far.x] = DECO.GRASS;
  map.deco[near.y * map.w + near.x] = DECO.GRASS;
  map.updateVisibility(hero.tx, hero.ty, B);
  assert.ok(!map.isVisible(far.x, far.y), '草むらの奥は見えない');
  assert.ok(map.explored[far.y * map.w + far.x], '地面は覚える');
  assert.ok(map.isVisible(near.x, near.y), '隣の草むらは見える');
  assert.ok(map.inTallGrass(far.x, far.y));
}

// 草むらの待ち伏せ：踏み込むと、まわりの見えない草むらから飛び出してくる（しばらくは起きない）
{
  const m = enter('meadow');
  const map = m.exp.map;
  const hero = m.exp.hero;
  for (const u of m.exp.units.filter((x) => x.kind === 'enemy')) m.exp.removeUnit(u);
  map.deco.fill(DECO.NONE);
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (map.isWalkable(hero.tx + dx, hero.ty + dy)) map.deco[(hero.ty + dy) * map.w + hero.tx + dx] = DECO.GRASS;
  map.updateVisibility(hero.tx, hero.ty, B);
  const seen = [];
  m.exp.on('grassAmbush', (e) => seen.push(e));
  const r = Math.random;
  Math.random = () => 0;
  try {
    const out = m.exp.checkGrassAmbush(hero.tx, hero.ty);
    assert.ok(out.length >= 1 && out.every((u) => u.lured && map.inTallGrass(u.tx, u.ty)), '草むらから飛び出してくる');
    assert.equal(seen.length, 1);
    assert.equal(m.exp.checkGrassAmbush(hero.tx, hero.ty).length, 0, 'しばらくは起きない');
  } finally {
    Math.random = r;
  }
  const d = enter('dungeon');
  assert.equal(d.exp.checkGrassAmbush(d.exp.hero.tx, d.exp.hero.ty).length, 0, 'ダンジョンでは起きない');
}

// 花畑：MP が戻る代わりに、濃くなる・香りに気づかれる
{
  const m = enter('meadow');
  const map = m.exp.map;
  const hero = m.exp.hero;
  map.deco[hero.ty * map.w + hero.tx] = DECO.FLOWER;
  m.c.hs.mp = 10;
  const d0 = m.save.currentRun.expDensity ?? 0;
  const logs = [];
  m.c.on('log', (k) => logs.push(k));
  const r = Math.random;
  Math.random = () => 0;
  try {
    m.c.floorStep(hero.tx, hero.ty);
  } finally {
    Math.random = r;
  }
  assert.ok(m.c.hs.mp > 10, 'MP が戻る');
  assert.ok((m.save.currentRun.expDensity ?? 0) > d0, '濃くなる');
  assert.ok(logs.includes('flowerScent'));
}

// クリアすると、次のステージが入れるようになる
{
  const d = enter('dungeon');
  const seen = [];
  d.exp.on('stageClear', (e) => seen.push(e));
  d.exp.clearDungeon();
  assert.equal(d.save.persistent.stageClears.dungeon, 1);
  assert.equal(seen[0]?.stageId, 'dungeon');
  assert.ok(stageUnlocked(d.save.persistent, 'meadow'));
}

// 永続デバフ：効いている間は光る（欄のID）。その子に吸われた瞬間にも光る
{
  const d = enter('dungeon');
  const c = d.c;
  c.p.weak = { mouth: 14, crowd: 7 };
  const kissDevil = d.exp.spawnEnemy('kissDevil', d.exp.hero.tx + 1, d.exp.hero.ty);
  assert.ok(!c.activeDebuffIds().has('weak:mouth'), '拘束されていなければ、光らない');
  c.startBound(kissDevil, 'kissHug', true, { answer: 'resist', drainMul: 1 });
  assert.ok(c.activeDebuffIds().has('weak:mouth'), '唇の子に拘束されている間は光る');
  assert.ok(!c.activeDebuffIds().has('weak:crowd'), '一人だけなら、囲まれていない');
  const fired = [];
  c.on('debuffFire', ({ id }) => fired.push(id));
  c.gainDrainExperience(kissDevil, 10);
  assert.ok(fired.includes('weak:mouth'), 'その子に吸われた瞬間に光る');
}
console.log('stages / debuff glow: ok');

// クリックで遠くへ歩く：まっすぐ横なら、斜めを挟まない
{
  const d = enter('dungeon');
  const exp = d.exp;
  const map = exp.map;
  for (const u of exp.units.filter((x) => x !== exp.hero)) exp.removeUnit(u);
  for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) map.tiles[y * map.w + x] = TILE.FLOOR;
  map.height?.fill(0);   // 2026-12-03：高低差のない平らな床で
  map.columns = null;    // 2026-12-28：柱と、祭壇などの特別なマスも片づける（まっすぐの道に残ると、よけて斜めになる）
  exp.walkHazardAt = () => null;   // 罠・ぬるぬるの床・泉なども、よけない
  exp.specialTiles = [];
  exp.terrain = [];
  map.deco?.fill(0);
  map.explored.fill(1);
  const hero = exp.hero;
  hero.tx = 3;
  hero.ty = 5;
  const moves = [];
  exp.doMove = (dx, dy) => {
    moves.push([dx, dy]);
    hero.tx += dx;
    hero.ty += dy;
    return true;
  };
  exp.clickTile(15, 5);
  for (let i = 0; i < 30 && exp.travel; i++) exp.travelStep();
  assert.equal(hero.tx, 15);
  assert.ok(moves.every(([, dy]) => dy === 0), `斜めを挟まない ${JSON.stringify(moves)}`);
  // 特別な階の名前（左上）
}
console.log('travel straight: ok');
