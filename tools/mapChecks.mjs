// File: tools/mapChecks.mjs
// 2026-12-31 に足した街のマップ（アーケード通り・屋上のネオン・竹林の小道・縁日の参道）に、共通の確かめ
//   test-arcade・test-rooftop・test-bamboo・test-festival から使う（名前が test- で始まらないので、これだけでは流れない）
//   ・階：床は全部つながっている（行ける・戻れる）・出口は遠くて、行ける・広さ・女の子の数と、始まりのまわり・拾い物・同じ種なら同じ階
//   ・表：札の文は 1 文で短い・ほかのマップと名前や色が重ならない・光やピントや環境音などの、マップごとの表に抜けが無い
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { climbOk } from '../src/dungeon/levels.js';
import { AROUND8, canStep, chebyshev } from '../src/dungeon/gridMath.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { ATMOS } from '../src/data/atmosphere.js';
import { LENS } from '../src/data/lens.js';
import { LIFE } from '../src/data/mapLife.js';
import { MAP_ENTERS } from '../src/data/entrances.js';
import { AMBIENCE } from '../src/data/ambience.js';
import { TERRAIN_CAST } from '../src/data/terrainCast.js';
import { FRAME_STYLES, RELIEF_DRESS } from '../src/data/reliefDress.js';
import { COLUMN_MAPS } from '../src/data/columns.js';
import { BGM_SONGS } from '../src/data/bgmSongs.js';
import { spawnWeightsFor } from '../src/data/stages.js';
import { TOUR } from './map-tour.mjs';

export { B, TILE, DECO };
export const len = (s) => [...s].length;

/** その街区の階（2 階）。特別な階（真っ暗など）にはしない */
export function enter(stage, terrain, seed = 1 + Math.floor(Math.random() * 1e9), floor = 2) {
  const save = createDefaultSave();
  Object.assign(save.currentRun, { stageId: stage, seed });
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: null };
  freshDreamHero(save);
  const ex = new Exploration(B, save);
  save.currentRun.nextTerrain = terrain;
  ex.startFloor(floor);
  assert.equal(ex.map.terrain, terrain);
  return ex;
}

/** 歩いて行けるマス（行けない所は 0・行ける所は、歩数 + 1）。back：そのマスから戻れるか／only(x, y)：通ってよいマスを、もっとしぼる */
export function reach(map, from, { back = false, block = new Set(), only = null } = {}) {
  const seen = new Uint16Array(map.w * map.h), q = [[from.x, from.y]], walk = (x, y) => map.isWalkable(x, y);
  seen[from.y * map.w + from.x] = 1;
  for (let k = 0; k < q.length; k++) {
    const [x, y] = q[k];
    for (const [dx, dy] of AROUND8) {
      const nx = back ? x - dx : x + dx, ny = back ? y - dy : y + dy, i = ny * map.w + nx;
      if (nx < 0 || ny < 0 || nx >= map.w || ny >= map.h || seen[i] || block.has(i) || !walk(nx, ny) || (only && !only(nx, ny))) continue;
      const [ax, ay, bx, by] = back ? [nx, ny, x, y] : [x, y, nx, ny];
      if (!canStep(walk, ax, ay, dx, dy) || !climbOk(map, ax, ay, bx, by)) continue;
      seen[i] = seen[y * map.w + x] + 1;
      q.push([nx, ny]);
    }
  }
  return seen;
}

/** 階 1 つ。want：{ cells: [少なくとも, 多くとも], girls: [少なくとも, 多くとも], exit: 出口まで、少なくとも何歩 } */
export function checkFloor(ex, want, tag) {
  const m = ex.map, W = m.w, start = { x: ex.hero.tx, y: ex.hero.ty };
  const props = ex.units.filter((u) => !['hero', 'enemy', 'ally', 'adventurer'].includes(u.kind)), block = new Set(props.map((u) => u.ty * W + u.tx));
  const go = reach(m, start, { block }), back = reach(m, start, { block, back: true });
  assert.ok(m.isWalkable(start.x, start.y), `${tag}：始まりが、壁の中`);
  let n = 0;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < W; x++) {
    if (!m.isWalkable(x, y)) continue;
    n++;
    if (block.has(y * W + x)) continue;
    assert.ok(go[y * W + x], `${tag}：行けない床 (${x},${y})`);
    assert.ok(back[y * W + x], `${tag}：戻れない床 (${x},${y})`);
  }
  assert.ok(n >= want.cells[0] && n <= want.cells[1], `${tag}：広さ ${n}（${want.cells.join('〜')}）`);
  const out = m.stairs ?? ex.night?.stairs;
  assert.ok(out && go[out.y * W + out.x], `${tag}：出口へ行けない`);
  assert.ok(go[out.y * W + out.x] > want.exit, `${tag}：出口が近い（${go[out.y * W + out.x] - 1} 歩）`);
  const touch = (x, y) => AROUND8.some(([dx, dy]) => go[(y + dy) * W + x + dx]);
  for (const u of props) assert.ok(touch(u.tx, u.ty), `${tag}：手の届かない置き物 ${u.kind} (${u.tx},${u.ty})`);
  for (const p of ex.pickups ?? []) assert.ok(go[p.y * W + p.x], `${tag}：取れない拾い物 (${p.x},${p.y})`);
  const girls = ex.units.filter((u) => u.kind === 'enemy');
  assert.ok(girls.length >= want.girls[0] && girls.length <= want.girls[1], `${tag}：女の子 ${girls.length} 人（${want.girls.join('〜')}）`);
  for (const u of girls) {
    assert.ok(go[u.ty * W + u.tx], `${tag}：女の子の所へ行けない ${u.speciesId} (${u.tx},${u.ty})`);
    assert.ok(chebyshev(u.tx, u.ty, start.x, start.y) > 3, `${tag}：始まりのすぐそばに ${u.speciesId}`);
  }
  return { go, cells: n, girls: girls.length };
}

/** 同じ種なら、同じ階 */
export function checkSame(stage, terrain, seed) {
  const one = () => generateFloor(seed, 2, B, {}, {}, null, stage, null, { terrain });
  const a = one(), b = one(), list = (g) => g.columns?.list.map((c) => [c.x, c.y]);
  assert.deepEqual([...a.tiles], [...b.tiles], `${terrain} 種 ${seed}：同じ種で、ちがう形`);
  assert.deepEqual([...a.deco], [...b.deco], `${terrain} 種 ${seed}：同じ種で、ちがう置き物`);
  assert.deepEqual([a.start, a.stairs, list(a)], [b.start, b.stairs, list(b)]);
}

/** 札の文と、マップごとの表 */
export function checkTables(stage, terrain) {
  const rows = B.stages[stage].terrains, t = rows[terrain], others = Object.entries(rows).filter(([k]) => k !== terrain).map(([, v]) => v), id = `${stage}:${terrain}`;
  assert.ok(t.weight > 0 && len(t.label) <= 8 && t.icon, `${id}：札の名前・絵文字`);
  assert.match(t.color, /^#[0-9a-f]{6}$/, `${id}：札の色`);
  assert.ok(!t.desc.includes('。') && len(t.desc) <= 26, `${id}：札の文は、短い 1 文（${t.desc}）`);
  for (const k of ['label', 'icon', 'color', 'desc']) assert.ok(others.every((o) => o[k] !== t[k]), `${id}：${k} が、ほかのマップと同じ`);
  for (const [name, table] of Object.entries({ '光（atmosphere.js）': ATMOS, 'ピント（lens.js）': LENS, '動く景色（mapLife.js）': LIFE, '環境音（ambience.js）': AMBIENCE, 'よく出る子（terrainCast.js）': TERRAIN_CAST })) assert.ok(table[stage]?.[terrain], `${id}：${name} に、行が無い`);
  assert.ok(MAP_ENTERS[id]?.length >= 2, `${id}：出てき方（entrances.js）が無い`);
  if (!B.relief.flat.includes(terrain)) {   // 平らなマップには、高台が建たない
    const D = RELIEF_DRESS[`city:${terrain}`], F = FRAME_STYLES[terrain], color = /^#[0-9a-f]{6}$/;
    assert.ok(D && F, `${id}：高台の飾り（reliefDress.js）が無い`);
    for (const k of ['c', 'd', 'deck', ...(F.roof === 'none' ? [] : ['roofC', 'roofA'])]) assert.match(String(F[k]), color, `${id}：やぐらの色 ${k}`);   // 抜けると、その階の絵が作れなくなる
  }
  assert.ok(COLUMN_MAPS[id]?.plans.length, `${id}：柱（columns.js）が無い`);
  assert.ok(TOUR[stage].some(([k]) => k === terrain), `${id}：絵を撮る道具（map-tour.mjs）の表に無い`);
  const cast = spawnWeightsFor(null, B, stage);
  for (const [sp, k] of Object.entries(TERRAIN_CAST[stage][terrain])) assert.ok(cast[sp] > 0 && k > 1, `${id}：${sp} は、このステージに出ない`);
  // 曲：ほかのマップの曲を借りる（新しい曲は作っていない）
  const S = BGM_SONGS[stage], from = S.like?.[terrain];
  assert.ok(from && rows[from] && !S.like[from], `${id}：借りる曲（${from}）`);
}

/** 絵のしくみを、ブラウザ無しで動かすための、何も描かない画布 */
export function fakeCanvas() {
  const ctx = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === 'measureText' ? () => ({ width: 8 }) : k === 'getImageData' ? (_x, _y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() {}, setTransform() {} })), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document ??= { createElement: () => { const g = ctx(); return { width: 0, height: 0, getContext: () => g }; } };
}
