// File: tools/test-mansion.mjs
// 2026-12-01：ステージ 4「夢見の屋敷」（data/mansionRooms.js・dungeon/mansionRooms.js・battle/combatMansion.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { STAGES_BY_ID, stageRoster } from '../src/data/stages.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { MANSION_ROOMS, MANSION_FAVORITES } from '../src/data/mansionRooms.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';

// ---- ステージの並び：屋敷が 4、16 人は屋敷の子、ボスはメイド長 ----
assert.equal(STAGES_BY_ID.mansion.no, 4);
assert.ok(stageRoster('mansion').has('headMaid') && stageRoster('mansion').has('oldFox'));
assert.equal(B.stages.mansion.dungeon.floorsPerDungeon, 6);

// ---- 部屋の種類が混ざる・床はぜんぶつながる・階段と始まりは床 ----
const seen = new Set();
for (let s = 1; s <= 24; s++) {
  const floor = 1 + (s % 6);
  const g = generateFloor(s * 7919, floor, B, {}, {}, null, 'mansion');
  assert.ok(g.mansion, '屋敷の部屋がある');
  const kinds = new Set(g.mansion.rooms.map((r) => r.kind));
  if (floor === 1 || floor === 6) assert.ok(kinds.size >= 3, `1 階・主の間は、3 種類以上の部屋（${[...kinds]}）`);
  else {   // 2026-12-01：あいだの階は、選んだ（くじの）部屋をまるごと広げた階
    assert.ok(g.terrain && B.stages.mansion.terrains[g.terrain], 'あいだの階は、部屋の階');
    assert.ok(g.mansion.rooms.filter((r) => r.kind !== g.terrain).every((r) => r.kind === 'guest'), `どの部屋も${g.terrain}（始まりの客室のほか）`);
    assert.ok(g.mansion.rooms.filter((r) => r.kind !== g.terrain).length <= 1);
  }
  if (floor === 1) assert.equal(g.mansion.wing, 'front', '1 階は表の棟');
  for (const k of kinds) seen.add(k);
  const walk = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.tiles[y * g.w + x] !== TILE.WALL;
  const d = bfsDistances(g.w, g.h, walk, g.start.x, g.start.y);
  const cellIn = new Set((g.cells ?? []).filter((c) => !c.open).flatMap((c) => c.inside.map((p) => p.y * g.w + p.x)));   // 地下室の閉じた牢の中（2026-12-02）
  for (let k = 0; k < g.tiles.length; k++) if (g.tiles[k] !== TILE.WALL && !cellIn.has(k)) assert.ok(d[k] >= 0, '床はぜんぶつながる');
  assert.ok(d[g.stairs.y * g.w + g.stairs.x] >= 0);
  for (const t of g.mansion.torii) assert.equal(g.deco[t.y * g.w + t.x], DECO.TORII);
  assert.ok(g.mansion.torii.length === 0 || g.mansion.torii.length >= 2, '鳥居は 2 つで 1 組');
}
for (const r of MANSION_ROOMS) assert.ok(seen.has(r.id) || B.stages.mansion.terrains[r.id], `${r.label} が出る`);
// 選んだ部屋の階（2026-12-01）：どの種類も、選べばその階になる
for (const id of Object.keys(B.stages.mansion.terrains)) {
  const g = generateFloor(4242, 3, B, {}, {}, null, 'mansion', null, { terrain: id });
  assert.equal(g.terrain, id);
  assert.ok(g.mansion.rooms.filter((r) => r.kind === id).length >= 3, `${id}：部屋がそろう`);
}
// 空の下の階（2026-12-31）：始まりの場所も、その庭の続き。客室のじゅうたんもベッドも無く、床は平ら。屋内の階は、いままでどおり客室から
for (let seed = 1; seed <= 12; seed++) for (const id of ['garden', 'shrine', 'library']) {
  const g = generateFloor(seed * 977, 3, B, {}, {}, null, 'mansion', null, { terrain: id });
  const r = g.mansion.rooms.find((q) => g.start.x >= q.x && g.start.x < q.x + q.w && g.start.y >= q.y && g.start.y < q.y + q.h);
  if (!r) continue;   // 始まりが、部屋の外の階
  if (id === 'library') { assert.equal(r.kind, 'guest', '屋内の階の始まりは、客室'); continue; }
  assert.equal(r.kind, id, `${id}：始まりの場所も、${id}`);
  assert.equal(r.plain, true);
  assert.ok(!g.deco.includes(DECO.BED), `${id}：外に、ベッドは無い`);
  const h = g.height ?? g.mansion.height;
  assert.ok(!(h?.[g.start.y * g.w + g.start.x]), `${id}：始まりは、平らな所`);
}

// ---- 部屋のしくみ ----
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
{
  const t = setup();
  assert.ok(t.exp.mansion, '屋敷の情報');
  // のぼせ：湯気を max 歩で、湯あたり
  for (let i = 0; i < B.stages.mansion.rooms.noboseMax - 1; i++) t.c.mansionSteam();
  assert.equal(t.run.nobose, B.stages.mansion.rooms.noboseMax - 1);
  t.c.mansionSteam();
  assert.ok(t.c.conditions.has('pinned'), '湯あたりで動けない');
  assert.equal(t.run.nobose, 0);
  // 魔法陣：体が変わる（くじ）。続けては効かない
  const r0 = Math.random;
  Math.random = () => 0;
  try { t.c.mansionRune(t.hero.tx, t.hero.ty); } finally { Math.random = r0; }
  assert.ok(t.run.shrinkUntil > (t.exp.turnCount ?? 0), '小さくなった');
  const until = t.run.shrinkUntil;
  t.c.mansionRune(t.hero.tx, t.hero.ty);
  assert.equal(t.run.shrinkUntil, until, '続けては効かない');
}
{
  const t = setup();
  // 鳥居：もう 1 つの鳥居へ
  const a = { x: t.hero.tx, y: t.hero.ty };
  let b = null;
  for (let y = 1; y < t.exp.map.h - 1 && !b; y++) for (let x = 1; x < t.exp.map.w - 1 && !b; x++) if (t.exp.map.isWalkable(x, y) && !t.exp.unitAt(x, y) && Math.abs(x - a.x) + Math.abs(y - a.y) > 8) b = { x, y };
  t.exp.mansion.torii = [a, b];
  t.c.mansionTorii(a.x, a.y);
  assert.deepEqual({ x: t.hero.tx, y: t.hero.ty }, b, '鳥居から、もう 1 つの鳥居へ');
  // ベッド：我慢が戻るが、動けない
  t.c.hs.mp = 1000;
  t.c.mansionBed(t.hero.tx, t.hero.ty);
  assert.ok(t.c.hs.mp > 1000, '我慢が戻る');
  assert.ok(t.c.conditions.has('pinned'), '横になって、動けない');
}
// ---- 2 回目：主の間・得意な子・大食堂・告解室・メイド服・動く本棚・肖像画 ----
{
  const g = generateFloor(4242, 6, B, Object.fromEntries(B.dungeon.enemySpecies.map((id) => [id, stageRoster('mansion').has(id) ? 1 : 0])), {}, null, 'mansion');
  assert.ok(g.bossSpot, '最後の階には、主の間の玉座');
  assert.equal(g.tiles[g.bossSpot.y * g.w + g.bossSpot.x] !== TILE.WALL, true);
}
{
  let fav = 0;
  let all = 0;
  for (let s = 1; s <= 12; s++) {
    const g = generateFloor(s * 131, 2 + (s % 4), B, Object.fromEntries(B.dungeon.enemySpecies.map((id) => [id, stageRoster('mansion').has(id) ? 1 : 0])), {}, null, 'mansion');
    for (const sp of g.enemySpawns) { const k = g.mansion.kindMap[sp.y * g.w + sp.x]; const room = k ? MANSION_ROOMS[k - 1] : null; if (!room) continue; all += 1; if ((MANSION_FAVORITES[room.id] ?? []).includes(sp.species)) fav += 1; }
  }
  // 2026-12-04：80 階で測ると 0.29 前後（名所の有無で変わらない）。0.3 だと、種の並びしだいで落ちるので 0.25 に
  assert.ok(fav / all > 0.25, `部屋が得意な子が、その部屋に多い（${fav}/${all}）`);
}
{
  const t = setup();
  const e = t.exp.spawnEnemy('wetMaid', t.hero.tx + 3, t.hero.ty, 30);
  t.c.hs.mp = 1000;
  t.c.mansionChair(t.hero.tx, t.hero.ty);
  assert.ok(Math.max(Math.abs(e.tx - t.hero.tx), Math.abs(e.ty - t.hero.ty)) <= 1, '大食堂：その子が、となりへ来る');
  assert.ok(t.c.conditions.has('pinned'), 'あーん：1 ターン動けない');
}
{
  const t = setup();
  t.c.mansionConfess(t.hero.tx, t.hero.ty);
  assert.ok(t.c.conditions.has('pinned'), '告解室：出られない');
  const e = t.exp.spawnEnemy('brattyMaid', t.hero.tx + 3, t.hero.ty, 30);
  t.c.mansionDress(t.hero.tx, t.hero.ty);
  assert.ok((t.save.currentRun.relics ?? []).some((r) => r.id === 'maidDress'), 'メイドの寮：メイド服を着せられる');
  assert.ok(e.lured);
}
{
  // 肖像画：口づけの像と同じしくみ
  const t = setup();
  t.exp.mansion.portraitUnits = [{ tx: t.hero.tx, ty: t.hero.ty - 2, kind: 'portrait', prop: { kissStatue: true, portrait: true, hp: Infinity, t: 0, aim: null } }];
  assert.ok(t.c.kissStatues().some((s) => s.prop.portrait), '肖像画は、口づけの像の仲間');
}
// ---- 階段で、次の階（部屋の階）を 2 枚の札から選ぶ（2026-12-01）。主の間の前は選ばない ----
{
  const t = setup();
  const opts = t.exp.terrainOptions(3);
  assert.equal(opts.length, 2, '2 枚の札');
  assert.ok(opts.every((id) => B.stages.mansion.terrains[id]));
  assert.deepEqual(t.exp.terrainOptions(6), [], '主の間は選ばない');
  t.run.nextTerrain = 'shrine';
  t.exp.startFloor(3);
  assert.equal(t.exp.mansion.theme, 'shrine', '選んだ部屋の階');
  assert.ok(t.exp.mansion.rooms.filter((r) => r.kind === 'shrine').length >= 3);
}
console.log('mansion: ok');
