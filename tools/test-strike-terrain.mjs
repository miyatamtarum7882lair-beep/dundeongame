// File: tools/test-strike-terrain.mjs
// 2026-12-03：予告マスの技の作り直し（その子ごとの弾け方・効き目／高低差）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { STRIKE_STYLES, IMPACTS, strikeStyleOf } from '../src/data/strikeStyles.js';
import { ENEMIES } from '../src/data/enemies.js';
globalThis.Path2D ??= class { constructor() {} };
const { SHAPES } = await import('../src/ui/fxShapes.js');

// ---- 型：全員ぶん、形・弾け方・効き目がある ----
for (const e of ENEMIES) {
  const st = strikeStyleOf(e.id, e.attr);
  assert.ok(st && IMPACTS[st.impact], `${e.id}：弾け方`);
  assert.ok(SHAPES[st.shape], `${e.id}：形 ${st.shape}`);
  assert.ok(st.word && st.hitText, `${e.id}：擬音と効き目の文`);
}
assert.ok(Object.keys(STRIKE_STYLES).length >= 30);
const impacts = new Set(Object.values(STRIKE_STYLES).map((s) => s.impact));
assert.ok(impacts.size >= 8, '弾け方は、いろいろ');

// ---- 高低差 ----
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  const map = exp.map;
  map.height = new Int8Array(map.w * map.h);   // 平らな床に、高さの表を足す
  return { exp, c, map, hero: exp.hero };
}
{
  const { exp, c, map, hero } = setup();
  const e = { tx: hero.tx, ty: hero.ty, speciesId: 'x' };
  const tiles = [];
  for (let dx = -2; dx <= 2; dx++) if (map.isWalkable(hero.tx + dx, hero.ty)) tiles.push({ x: hero.tx + dx, y: hero.ty });
  assert.ok(tiles.length >= 3);
  const far = tiles[tiles.length - 1];
  map.height[far.y * map.w + far.x] = 2;   // 2 段上
  const g = c.strikeTerrain(e, tiles, { impact: 'wave' });
  assert.ok(g.blocked.some((t) => t.x === far.x), '床を伝う技は、2 段ちがう床に届かない');
  const l = c.strikeTerrain(e, tiles, { impact: 'liquid' });
  assert.ok(l.blocked.some((t) => t.x === far.x), '流れる技は、高い床へ上らない');
  const a = c.strikeTerrain(e, tiles, { impact: 'drop' });
  assert.equal(a.blocked.length, 0, '降る技は、どこへでも');
  map.height[far.y * map.w + far.x] = 0;
  // 高台から：降る技はひとまわり広い・見下ろされて強い
  map.height[e.ty * map.w + e.tx] = 2;
  const hero2 = { tx: far.x, ty: far.y };
  exp.hero.tx = hero2.tx; exp.hero.ty = hero2.ty;
  const h = c.strikeTerrain(e, [{ x: far.x, y: far.y }], { impact: 'rain' });
  assert.ok(h.high && h.tiles.length > 1, '高台から降る技は、広がる');
  assert.equal(c.strikeHeightMul(e, { ownerLevel: 2 }), B.signature.strike.lookDownMul, '見下ろされて強い');
  assert.equal(c.strikeHeightMul(e, { ownerLevel: 0 }), 1);
  assert.equal(exp.hero, exp.hero);
  void hero;
}
// 押し出し：高い床へは押し上げられない
{
  const { exp, c, map, hero } = setup();
  const nx = hero.tx + 1;
  if (map.isWalkable(nx, hero.ty) && map.isWalkable(hero.tx - 1, hero.ty)) {
    map.height[hero.ty * map.w + nx] = 1;
    const e = { tx: hero.tx - 1, ty: hero.ty };
    assert.equal(c.pushHeroFrom(e, 2), 0, '高い床へは、押し上げられない');
    map.height[hero.ty * map.w + nx] = 0;
    assert.ok(c.pushHeroFrom(e, 1) >= 1, '平らなら、押し出される');
  }
  void exp;
}
console.log('strike terrain: ok');
