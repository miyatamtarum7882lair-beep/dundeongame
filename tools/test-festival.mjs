// File: tools/test-festival.mjs
// 東洋の町の「縁日の参道」（2026-12-31。src/dungeon/festivalTerrain.js・src/ui/east/stalls.js・hut.js）
//   まっすぐな参道と 2 か所の石段（地面そのものが高くなる）／屋台の裏の暗い道へ、すき間から出入りできる／社には入れない
import assert from 'node:assert/strict';
import { STALL_KINDS } from '../src/dungeon/festivalTerrain.js';
import { cityCap, cityFace } from '../src/ui/cityFaces.js';
import { checkFloor, checkSame, checkTables, DECO, enter, fakeCanvas, reach, TILE } from './mapChecks.mjs';

checkTables('east', 'festival');
fakeCanvas();
const seed0 = 1 + Math.floor(Math.random() * 1e6);
checkSame('east', 'festival', seed0);
for (let k = 0; k < 8; k++) {
  const seed = seed0 + k * 7919, tag = `縁日の参道 種 ${seed}`, ex = enter('east', 'festival', seed), m = ex.map, F = m.district.festival, land = m.district.land;
  checkFloor(ex, { cells: [760, 1010], girls: [3, 16], exit: 22 }, tag);
  const at = (x, y) => y * m.w + x, deco = (x, y) => m.decoAt(x, y), wall = (x, y) => m.tiles[at(x, y)] === TILE.WALL;

  // 石段：2 か所・3 行ずつ。参道の幅ぜんぶが石で、何も立っていない。となりの行にも、置き物が無い
  assert.deepEqual(land.map((s) => s.rows), [3, 3], tag);
  assert.ok(land[0].y > land[1].y + 5, `${tag}：石段は、南から北へ`);
  for (const s of land) for (let y = s.y; y < s.y + s.rows; y++) for (let x = F.ax0; x <= F.ax1; x++) assert.ok(deco(x, y) === DECO.SANDO && m.isWalkable(x, y), `${tag}：石段の上 (${x},${y})`);
  for (let y = 1; y < m.h - 1; y++) if (land.some((s) => y >= s.y && y < s.y + s.rows)) for (let x = 1; x < m.w - 1; x++) assert.ok(!wall(x, y) || !deco(x, y), `${tag}：石段の行に、置き物 (${x},${y})`);
  // 参道：南のはしから社の前まで、まっすぐ見通せて、石畳（幅 4）は、どこもふさがっていない
  for (let y = F.shrine.y + F.shrine.h; y <= F.flats[2].y + F.flats[2].h - 1; y++) for (let x = F.cx - 2; x <= F.cx + 1; x++) assert.ok(m.isWalkable(x, y), `${tag}：参道に、物が立っている (${x},${y})`);
  // 鳥居：石畳の両わきに 1 対ずつ
  const cols = [...m.columns.keys()];
  assert.ok(cols.length >= 6 && cols.length % 2 === 0, `${tag}：鳥居の柱 ${cols.length}`);

  // 社：ぜんぶ壁（入れない）。前は、砂利の庭
  for (let y = F.shrine.y; y < F.shrine.y + F.shrine.h; y++) for (let x = F.shrine.x; x < F.shrine.x + F.shrine.w; x++) assert.ok(wall(x, y) && !deco(x, y), `${tag}：社 (${x},${y})`);

  // 屋台：向いた側の前に立てる。参道の屋台の裏にも、道がある
  let gaps = 0;
  for (const s of F.stalls) {
    assert.ok(STALL_KINDS.includes(s.kind), `${tag}：知らない屋台 ${s.kind}`);
    for (let y = s.y; y < s.y + s.h; y++) for (let x = s.x; x < s.x + s.w; x++) assert.ok(deco(x, y) === DECO.YATAI && m.isOpaque(x, y), `${tag}：屋台 (${x},${y}) は、見通しを切る`);
    if (s.face === 's') { for (let x = s.x; x < s.x + s.w; x++) assert.ok(m.isWalkable(x, s.y + 1), `${tag}：屋台の前 (${x},${s.y + 1})`); continue; }
    const front = s.face === 'e' ? s.x + 2 : s.x - 1, behind = s.face === 'e' ? s.x - 1 : s.x + 2;
    for (let y = s.y; y < s.y + s.h; y++) assert.ok(m.isWalkable(front, y) && m.isWalkable(behind, y), `${tag}：屋台の前と裏 (${s.x},${y})`);
    if (m.isWalkable(s.x, s.y + s.h) && m.isWalkable(s.x + 1, s.y + s.h)) gaps++;
  }
  assert.ok(gaps >= 5, `${tag}：裏へ抜けるすき間 ${gaps}`);
  // すり抜けられる：参道の砂利と石畳を通らずに、下の段の裏から、境内まで行ける（石段の行も、裏の道でのぼれる）
  const back = (side) => (side < 0 ? F.ax0 - 3 : F.ax1 + 3);
  for (const side of [-1, 1]) {
    const y0 = F.flats[2].y + 2, seen = reach(m, { x: back(side), y: y0 }, { only: (x) => x < F.ax0 || x > F.ax1 });
    assert.ok(seen.some((v, i) => v && Math.floor(i / m.w) < land[1].y), `${tag}：屋台の裏から、境内へ（${side}）`);
  }
  // 明かりの付く部屋に、屋台の裏と林は入らない
  for (const r of m.rooms.filter((q) => q.avenue)) assert.ok(r.x === F.ax0 && r.w === 8, `${tag}：参道の明かり`);

  // 壁の絵：床に面した壁には、どの向きにも、このマップの絵がある。上の面も
  if (k < 2) for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) if (wall(x, y) && !deco(x, y)) {
    assert.ok(cityCap(m, x, y, 'festival'), `${tag}：上の面の絵 (${x},${y})`);
    for (const [side, dx, dy] of [[0, 0, 1], [-1, -1, 0], [1, 1, 0]]) if (!wall(x + dx, y + dy)) assert.ok(cityFace(m, x, y, 'festival', side)?.whole, `${tag}：壁の絵が無い (${x},${y}) ${side}`);
  }
}
console.log('festival: ok');
