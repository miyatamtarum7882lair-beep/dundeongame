// File: tools/test-map-life.mjs
// マップの「生きている感じ」（2026-12-31。data/mapLife.js・ui/life/）：表のまちがい・しずくと湯口の場所・屋内の影の向き・雲のかげり
import assert from 'node:assert/strict';
import { LIFE } from '../src/data/mapLife.js';
import { ATMOS } from '../src/data/atmosphere.js';
import { AMBIENCE } from '../src/data/ambience.js';
import { DECO, TILE } from '../src/dungeon/tiles.js';
import { stairAt, inUnder } from '../src/dungeon/levels.js';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { addFloorShine, cloudK, lifeOf, swayAt } from '../src/ui/life/where.js';
import { dripSpots, isWatery } from '../src/ui/life/drips.js';
import { spoutSpots } from '../src/ui/life/spout.js';
import { floorLamps, leanShades } from '../src/ui/life/lean.js';
import { persp } from '../src/ui/perspective.js';

// 1. 表：マップの名前・場所の名前・数のはんい
const AT = new Set(['water', 'floor', 'edge', 'span', 'mouth']), KEYS = new Set(['drip', 'steam', 'shine', 'shade', 'lean', 'steps', 'sway', 'spout', 'gust', 'breeze', 'ball', 'mirror', 'gloss', 'under']);
const rows = [];
for (const [st, maps] of Object.entries(LIFE)) for (const [id, r] of Object.entries(maps)) {
  assert.ok(ATMOS[st] && (id === '_' || ATMOS[st][id]), `${st}.${id}：そのマップが無い`);
  rows.push([`${st}.${id}`, r]);
  if (r.under) rows.push([`${st}.${id}.under`, r.under]);
}
for (const [name, r] of rows) {
  for (const k of Object.keys(r)) assert.ok(KEYS.has(k), `${name} の ${k}`);
  for (const [at, n, per, h = 176] of r.drip ?? []) {
    assert.ok((AT.has(at) || DECO[at] != null) && n > 0 && n <= 10, `${name} のしずく ${at}`);   // 置き物の名前でもよい（干したシーツのすそ）
    assert.ok(per[0] >= 0.5 && per[1] > per[0] && h >= (AT.has(at) && at !== 'span' ? 40 : 14) && h < 260, `${name} のしずくの間 ${per}・高さ ${h}`);   // span（橋の下）と置き物（たるの口）は、床までが近い
  }
  if (r.steam) { for (const d of r.steam[0]) assert.ok(DECO[d] != null, `${name} の湯気 ${d}`); assert.ok(r.steam[2] <= 0.3, `${name}：湯気が濃すぎる（姿が隠れる）`); }
  if (r.spout) assert.ok(DECO[r.spout.of] != null, name);
  assert.ok((r.shine ?? 0) <= 0.4 && (r.lean ?? 0) <= 0.4, `${name}：映りこみ・影が濃すぎる`);
  if (r.shade) assert.ok(r.shade[0] <= 0.3 && r.shade[1] >= 20, `${name}：かげりが、点滅に見える`);
  if (r.sway) assert.ok(r.sway[0] <= 8 && r.sway[1] >= 3, `${name}：布のゆれが、大きい・速い`);
  if (r.gust) assert.ok(r.gust[0] > 0 && r.gust[0] <= 0.2 && r.gust[1] >= 2, `${name}：風の帯が、濃い・細い`);
  if (r.ball) assert.ok(r.ball[0] >= 110 && r.ball[1] >= 12, `${name}：鏡の玉が、低い・速い`);
  if (r.breeze) assert.ok(r.breeze[0] >= 12 && r.breeze[1] >= 4 && r.breeze[2] <= 16, `${name}：木をわたる風が、多い・遅い`);
  if (r.mirror != null) assert.ok(r.mirror > 0 && r.mirror <= 0.6, `${name}：映りこみの濃さ`);
  if (r.gloss != null) assert.ok(r.gloss > 0 && r.gloss <= 0.24, `${name}：床の映りこみが濃すぎる`);
}
// 2. しずくの音が目立つマップには、しずくの絵がある（地上）
for (const [st, maps] of Object.entries(AMBIENCE)) for (const [id, [beds]] of Object.entries(maps)) {
  if (id === '_' || !beds.some(([f, g]) => f === 'cave' && g >= 0.35)) continue;
  const L = { ...LIFE[st]?._, ...LIFE[st]?.[id] };
  assert.ok(L.drip?.length, `${st}.${id}：しずくの音がするのに、しずくが落ちない`);
}
// 3. 実際の階で：しずくの落ちる所・湯口の場所
const PC = B.render.persp, T = B.tile.size;
let drips = 0, spouts = 0, baths = 0;
const floor = (terrain, f, seed) => {
  const save = createDefaultSave();
  Object.assign(save.currentRun, { stageId: 'dungeon', seed, nextTerrain: terrain });
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  save.currentRun.nextTerrain = terrain;
  exp.startFloor(f);
  return exp.map;
};
for (const terrain of ['stone', 'prison', 'bath']) for (let n = 0; n < 3; n++) {
  const map = floor(terrain, 2, 11 + n);
  for (const under of [false, true]) {
    const L = lifeOf(map, under);
    for (const conf of L.drip ?? []) for (const s of dripSpots(map, conf, under, PC, T)) {
      drips++;
      const i = s.ty * map.w + s.tx;
      assert.equal(Boolean(inUnder(map, s.tx, s.ty)), under, `${terrain}：地上と地下が、入れかわっている`);
      if (conf[0] === 'water' && !under) assert.ok(isWatery(map, s.tx, s.ty), `${terrain}：水の無い所に、水のしずく`);
      if (conf[0] === 'mouth') assert.ok(stairAt(map, s.tx, s.ty).bot < 0, `${terrain}：地下への口でない所`);
      if (conf[0] === 'floor') assert.ok(map.tiles[i] === TILE.FLOOR && !stairAt(map, s.tx, s.ty), `${terrain}：床の無い所に、しずく`);
      assert.ok(s.per >= conf[2][0] && s.per <= conf[2][1] && s.h > s.base);
    }
  }
  if (terrain !== 'bath') continue;
  baths++;
  for (const s of spoutSpots(map, LIFE.dungeon.bath.spout)) { spouts++; assert.ok(isWatery(map, s.x, s.y) && !isWatery(map, s.x, s.y - 1), '湯口が、湯船の奥のふちに無い'); }
}
assert.ok(drips > 20, `しずくの場所が少なすぎる（${drips}）`);
// 4. 雲のかげり：1 〜 1 − 割合の中を、なめらかに
{
  const map = { stageId: 'dungeon', terrain: 'boss', w: 40, h: 30 }, [k] = LIFE.dungeon.boss.shade;
  let lo = 2, hi = 0, last = cloudK(map, 0);
  for (let t = 0; t < 90; t += 0.1) { const v = cloudK(map, t); lo = Math.min(lo, v); hi = Math.max(hi, v); assert.ok(Math.abs(v - last) < 0.02, 'かげりが、急に変わる'); last = v; }
  assert.ok(lo >= 1 - k - 1e-9 && hi <= 1 + 1e-9 && hi - lo > k * 0.6);
  assert.equal(cloudK({ stageId: 'dungeon', terrain: 'stone', w: 9, h: 9 }, 5), 1);
  assert.ok(Math.abs(swayAt(map, 3, 4, 2)) <= LIFE.dungeon.boss.sway[0] + 1e-9);
}
// 5. 床の映りこみ：床の光だまりにだけ、足す
{
  const L = [{ x: 0, y: 0, r: 100, ry: 50, i: 0.9, glow: 0.1, col: '1,2,3' }, { x: 0, y: 0, r: 50, i: 0.9, glow: 0.2, col: '1,2,3' }];
  addFloorShine(L, 0.2);
  assert.equal(L.length, 4);
  assert.ok(L[2].ry > L[2].r * 3 && L[2].i === 0, '細くのびる光になっていない');
}
// 6. 屋内の影：灯りの反対へ。遠い灯りだけなら、出ない
{
  persp.setup(PC, 1280, 720, 640, 400, T, 0);
  const u = { id: 'a' }, foot = { unit: u, fx: 640, fy: 400, h: 0 }, q = persp.ground(640, 400, 0);
  const lamp = (dx, dy) => [{ x: q.x + dx, y: q.y + dy, r: 200, ry: 100, i: 0.9 }];
  const [s] = leanShades(lamp(-90, 0), [foot], 0.3, 1);
  assert.ok(s.dir.x > 0.2 && Math.abs(s.dir.y) < 0.1 && s.a > 0 && s.a <= 0.3, '影が、灯りの反対へのびない');
  const mid = leanShades(lamp(90, 0), [foot], 0.3, 1.1)[0];
  assert.ok((mid?.dir.x ?? 0) > -0.2, '影の向きが、いっきに変わった');
  assert.equal(leanShades(lamp(-2000, 0), [{ ...foot, unit: { id: 'b' } }], 0.3, 1).length, 0);
  assert.equal(floorLamps([{ r: 90, ry: 40, i: 0.9 }, { r: 90, ry: 40, i: 0.9, own: true }, { r: 90, i: 0.9 }, { r: 900, ry: 400, i: 0.9 }], 300).length, 1);
}
console.log(`マップの「生きている感じ」：OK（しずくの場所 ${drips}・湯口 ${spouts}／浴場 ${baths} 階）`);
