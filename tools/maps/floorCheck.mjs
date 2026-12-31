// File: tools/maps/floorCheck.mjs
// マップの点検の道具（2026-12-31）：1 階を作って、歩いて行けるか・もどれるか・表の抜けを調べる。test-aqueduct・test-fungus・test-windmill・test-ruins が使う
//   歩き方は、ゲームと同じ（ななめ・飛び降り・石段・梯子。dungeon/gridMath.js の canStep と levels.js の climbOk）
import assert from 'node:assert/strict';
import { B } from '../../src/data/balance.js';
import { createDefaultSave } from '../../src/data/saveSchema.js';
import { freshDreamHero } from '../../src/core/storage.js';
import { Exploration } from '../../src/dungeon/exploration.js';
import { climbOk } from '../../src/dungeon/levels.js';
import { AROUND8, canStep } from '../../src/dungeon/gridMath.js';
import { ATMOS } from '../../src/data/atmosphere.js';
import { LIFE } from '../../src/data/mapLife.js';
import { LENS } from '../../src/data/lens.js';
import { TERRAIN_CAST } from '../../src/data/terrainCast.js';
import { ENTERS, MAP_ENTERS } from '../../src/data/entrances.js';
import { AMBIENCE, UNDER_AMB } from '../../src/data/ambience.js';
import { FRAME_STYLES, RELIEF_DRESS } from '../../src/data/reliefDress.js';
import { COLUMN_MAPS } from '../../src/data/columns.js';
import { UG_KINDS } from '../../src/data/undergroundKinds.js';
import { BGM_SONGS } from '../../src/data/bgmSongs.js';
import { scoreOf } from '../../src/core/bgm/arrange.js';

/** その地形の階を 1 つ作る（だれかの寝室などの、特別な階は選ばない） */
export function floorOf(stage, terrain, floor = 2) {
  const save = createDefaultSave(), run = save.currentRun;
  run.stageId = stage; run.seed = 1 + Math.floor(Math.random() * 1e9);
  freshDreamHero(save);
  const ex = new Exploration(B, save);
  for (let t = 0; t < 30; t++) {
    if (t) run.seed = (run.seed + 7919) >>> 0;
    run.nextTerrain = terrain;
    ex.startFloor(floor);
    if (!ex.map.theme?.id) break;
  }
  assert.equal(ex.map.terrain, terrain, '選んだ地形になる');
  return ex;
}

/** (sx, sy) から歩いて何歩か（行けないマスは −1）。back：そこから (sx, sy) へ来るのに何歩か（飛び降りると、もどれない所がある） */
export function flood(m, sx, sy, back = false) {
  const d = new Int32Array(m.w * m.h).fill(-1), q = [[sx, sy]], open = (u, v) => m.isWalkable(u, v);
  d[sy * m.w + sx] = 0;
  for (let k = 0; k < q.length; k++) {
    const [x, y] = q[k];
    for (const [dx, dy] of AROUND8) {
      const [nx, ny] = back ? [x - dx, y - dy] : [x + dx, y + dy];
      if (!m.inBounds(nx, ny) || d[ny * m.w + nx] >= 0 || !open(nx, ny)) continue;
      const [ax, ay, bx, by] = back ? [nx, ny, x, y] : [x, y, nx, ny];
      if (!canStep(open, ax, ay, dx, dy) || !climbOk(m, ax, ay, bx, by)) continue;
      d[ny * m.w + nx] = d[y * m.w + x] + 1;
      q.push([nx, ny]);
    }
  }
  return d;
}

/** どこへも行けて、どこからも出口へ行ける・子と宝箱が、壁や置き物の中にいない。{ walk 歩けるマスの数, path 出口までの歩数, straight まっすぐの遠さ } を返す */
export function checkWalk(ex, tag) {
  const m = ex.map, go = flood(m, ex.hero.tx, ex.hero.ty), back = flood(m, m.stairs.x, m.stairs.y, true);
  const cells = new Set((ex.prisonCells ?? []).filter((c) => !c.open).flatMap((c) => c.inside.map((p) => p.y * m.w + p.x)));
  assert.ok(m.isWalkable(ex.hero.tx, ex.hero.ty), `${tag}：始まりは床`);
  assert.ok(go[m.stairs.y * m.w + m.stairs.x] > 0, `${tag}：出口まで歩いて行ける`);
  let walk = 0;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    const i = y * m.w + x;
    if (!m.isWalkable(x, y) || cells.has(i)) continue;
    walk += 1;
    assert.ok(go[i] >= 0, `${tag}：行けない床がある（${x},${y}）`);
    assert.ok(back[i] >= 0, `${tag}：出口へもどれない所がある（${x},${y}）`);
  }
  for (const u of ex.units) if (u.kind === 'enemy') assert.ok(m.isWalkable(u.tx, u.ty), `${tag}：${u.speciesId} が床の外にいる（${u.tx},${u.ty}）`);
  for (const c of ex.pickups ?? []) assert.ok(go[c.y * m.w + c.x] >= 0, `${tag}：拾い物へ行ける（${c.x},${c.y}）`);
  return { walk, path: go[m.stairs.y * m.w + m.stairs.x], straight: Math.max(Math.abs(m.stairs.x - ex.hero.tx), Math.abs(m.stairs.y - ex.hero.ty)), go };
}

/** 表の抜け：そのマップの行が、どの表にもある・札の文は短く 1 文 */
export function checkTables(stage, id) {
  const S = B.stages[stage].terrains, C = S[id], key = `${stage}:${id}`;
  assert.ok(C.weight > 0 && C.label && C.icon && /^#[0-9a-f]{6}$/.test(C.color), `${key}：札（名前・印・色）`);
  const longest = Math.max(24, ...Object.entries(S).filter(([k]) => k !== id).map(([, c]) => c.desc?.length ?? 0));
  assert.ok(C.desc.length <= longest && !/。|\n/.test(C.desc), `${key}：札の説明は、ほかのマップと同じ長さの 1 文（${C.desc}）`);
  for (const [k, c] of Object.entries(S)) if (k !== id) assert.ok(c.icon !== C.icon && c.label !== C.label && c.color !== C.color, `${key}：札が ${k} と見分けられる`);
  const rows = { 天候と光: ATMOS[stage], 動く景色: LIFE[stage], ピント: LENS[stage], よく出る子: TERRAIN_CAST[stage], 環境音: AMBIENCE[stage] };
  for (const [name, t] of Object.entries(rows)) assert.ok(t?.[id], `${key}：${name}の表に行がある`);
  for (const [name, t] of Object.entries({ 立体の飾り: RELIEF_DRESS, 柱: COLUMN_MAPS, 出てき方: MAP_ENTERS })) assert.ok(t[key], `${key}：${name}の表に行がある`);
  assert.ok(FRAME_STYLES[id], `${key}：骨組みの台の形`);
  for (const e of MAP_ENTERS[key]) assert.ok(ENTERS[e], `${key}：出てき方 ${e}`);
  const U = B.relief.underground[id];
  assert.ok(U, `${key}：地下の表に行がある（無いなら none: 1）`);
  assert.ok(Math.abs((U.none ?? 0) + (U.small ?? 0) + (U.medium ?? 0) + (U.large ?? 0) - 1) < 1e-9, `${key}：地下の割合の合計は 1`);
  for (const k of Object.values(U.kinds)) { assert.ok(UG_KINDS[k], `${key}：地下の種類 ${k}`); assert.ok(UNDER_AMB[k], `${key}：地下 ${k} の環境音`); }
  const song = scoreOf(stage, id).id;
  assert.ok(BGM_SONGS[stage].maps[song] && (song === id || BGM_SONGS[stage].like?.[id] === song), `${key}：曲の割り当て`);
}
export { B };
