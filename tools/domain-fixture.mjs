// File: tools/domain-fixture.mjs
// 蜜室のテストの下ごしらえ（test-girl-domains.mjs・test-domain-multi.mjs）：実際の階・平らな部屋・魔性にする
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE } from '../src/dungeon/tiles.js';

const quietly = (c) => { c.later = (_s, fn) => fn(); };

/** 実際の階（柱・段・名所もそのまま）で、床の広い所に主人公と子を置く */
export function onFloor(stageId, floor, species, seed = 1) {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  save.currentRun.seed = seed;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.startFloor(floor);
  quietly(exp.combat);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  return { save, exp, c: exp.combat, hero: exp.hero, map: exp.map, species };
}
/** 平らな部屋（まわりは壁）。half：部屋の半分の広さ */
export function room(species, { half = 2, w = 31 } = {}) {
  const t = onFloor('dungeon', 1, species);
  const m = t.map;
  Object.assign(m, { columns: null, columnLinks: [], arches: [], height: null, landmarks: [], scenery: [], frames: null, stairMeta: null, under: null, rooms: [] });
  m.w = w; m.h = w;
  for (const k of ['tiles', 'deco', 'explored', 'visible', 'edge']) m[k] = new Uint8Array(w * w);
  const c = w >> 1;
  for (let y = c - half; y <= c + half; y++) for (let x = c - half; x <= c + half; x++) m.tiles[y * w + x] = TILE.FLOOR;
  for (let x = 1; x < c; x++) m.tiles[c * w + x] = TILE.FLOOR;   // 西へ、長い通路
  m.stairs = { x: 1, y: c };
  m.tiles[c * w + 1] = TILE.STAIRS;
  m.computeEdges();
  Object.assign(t.exp, { safeRoom: null, pickups: [], floorTraps: [], traps: [], hazards: [], specialTiles: [], terrain: [], barriers: [], waveQueue: [], district: null, brothel: null, night: null });
  t.hero.moveTo(c - 1, c);
  t.e = t.exp.spawnEnemy(species, c + 1, c, 30);
  t.cx = c;
  t.exp.refresh();
  return t;
}
/** 魔性にする：その子のウェブの中央を、開いたことに */
export const awake = (t, e = t.e) => { (t.c.p.skillTrees ??= {})[e.speciesId] = { ...(t.c.p.skillTrees[e.speciesId] ?? { pts: {} }), complete: true }; e.noticed = true; return e; };
/** くじは、かならず当たり（0）。fn のあいだだけ */
export function always(fn, v = 0) { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } }
