// File: tools/test-district-realism.mjs
// 2026-12-18：ステージ 3（淫魔の繁華街）のマップの作りこみ。街区ごと（噴水の広場・地下のクラブ・雨の裏通り・酒場・スラム街・カジノの館）
//   地下：街区ごとの大中小（B.relief.underground）・地下の無い階もある。大はどれも出入り口 2 つ。酒場は大なし。スラム街・カジノの館には無い
//   掘るのは建物の岩（置き物 ＝ 屋台・噴水・ソファ・テーブル・樽・小屋の壁 は掘らない）。地下の床・水・橋は、どれも同じ深さ
//   高い構造：広場＝空中回廊（時計塔）と屋上の渡り橋／裏通り＝屋上の渡り橋（高さ 6）
//   水たまりは、合う街区だけ：裏通り＝「踏むと音が鳴る水たまり」のマスそのもの／広場＝雨上がり（少し）／酒場＝こぼれたお酒。クラブ・カジノは乾いた床
//   鏡：クラブ・酒場（店の中の壁）。外の街区（広場・裏通り・スラム）には無い
//   どの床も、段のきまり（climbOk）でスタートから行ける
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { climbOk } from '../src/dungeon/levels.js';
import { realismOf } from '../src/ui/dungeonRealism.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { puddlesOf, mirrorAt } from '../src/ui/realism/places.js';

function enter(terrain, seed, floor = 2) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  save.currentRun.seed = seed;
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  save.currentRun.nextTerrain = terrain;
  exp.startFloor(floor);
  return exp;
}
const DIRS4 = [[0, -1], [0, 1], [-1, 0], [1, 0]];
function reachOf(map, start) {
  const seen = new Uint8Array(map.w * map.h);
  const q = [[start.x, start.y]];
  seen[start.y * map.w + start.x] = 1;
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of DIRS4) {
      const nx = x + dx, ny = y + dy;
      if (!map.inBounds(nx, ny) || seen[ny * map.w + nx] || map.tiles[ny * map.w + nx] === TILE.WALL) continue;
      if (!climbOk(map, x, y, nx, ny)) continue;
      seen[ny * map.w + nx] = 1;
      q.push([nx, ny]);
    }
  }
  return seen;
}

const T = B.tile.size;
const UG = B.relief.underground;
const KEEP = new Set([DECO.STALL, DECO.FOUNTAIN, DECO.SOFA, DECO.COUNTER, DECO.TTABLE, DECO.CTABLE, DECO.SHACK_WALL]);
const WANT = {
  plaza: { under: true, surfPuddle: true, mirror: false, sky: true },
  club: { under: true, surfPuddle: false, mirror: true, sky: false },
  rain: { under: true, surfPuddle: true, mirror: false, sky: true },
  tavern: { under: true, surfPuddle: true, mirror: true, sky: false },
  slum: { under: false, surfPuddle: true, mirror: false, sky: false }
};
const report = {};
for (const terrain of Object.keys(WANT)) {
  const W = WANT[terrain];
  const kinds = { none: 0 };
  let surf = 0, mirrors = 0, sky = 0, n = 0;
  const seen = () => n >= 8 && (!W.under || (kinds.none > 0 && Object.keys(kinds).length >= 3)) && (!W.surfPuddle || surf) && (!W.mirror || mirrors) && (!W.sky || sky);
  for (let s = 1; s <= 16 || (s <= 80 && !seen()); s++) {   // 16 階で、まだ出ていないものがあれば、引き足す（2026-12-28。20 回に 1 回ほど、偶然で落ちていた）
    let exp = enter(terrain, s * 3011);
    for (let t = 1; t < 12 && exp.map.terrain !== terrain; t++) exp = enter(terrain, s * 3011 + t);   // 特別な階（地形なし）を引いたら、引き直す
    const map = exp.map;
    if (map.terrain !== terrain) continue;
    n++;
    const look = realismOf(map);
    assert.ok(look, `${terrain}：作りこみの見た目がある`);
    const reach = reachOf(map, exp.hero ? { x: exp.hero.tx, y: exp.hero.ty } : map.start);
    // 地下
    const U = map.under;
    if (!U) kinds.none++;
    else {
      assert.ok(W.under, `${terrain}：地下は無いはず`);
      kinds[U.kind] = (kinds[U.kind] ?? 0) + 1;
      assert.ok(Object.values(UG[terrain].kinds).includes(U.kind), `${terrain}：地下の種類 ${U.kind} はこの街区のもの`);
      if (U.size === 'large') assert.equal(U.entrances.length, 2, `${terrain} ${U.kind}：大は出入り口 2 つ`);
      const inCell = (q) => (U.cells ?? []).some((c) => c.inside?.some((p) => p.x === q.x && p.y === q.y));   // 檻の中（はじめは閉じている）は除く
      for (const q of [...U.tiles, { x: U.cx, y: U.cy }].filter((q) => !inCell(q))) assert.ok(reach[q.y * map.w + q.x], `${terrain} ${U.kind}：地下の床（${q.x},${q.y}）に行ける`);
      for (const r of U.water ?? []) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) {
        const i = y * map.w + x;
        assert.equal(map.deco[i], DECO.WATER, `${terrain} ${U.kind}：地下の水`);
        assert.equal(map.height[i], -U.depth, `${terrain} ${U.kind}：地下の水は地下の床と同じ深さ`);
      }
      for (const b of U.bridges ?? []) assert.equal(map.height[b.y * map.w + b.x], -U.depth, `${terrain} ${U.kind}：地下の橋の高さ`);
      // 地下のうえ・まわりの置き物は掘られていない（置き物のマスは、地上の高さのまま）
      for (let i = 0; i < map.w * map.h; i++) if (KEEP.has(map.deco[i])) assert.ok(!(map.height?.[i] < 0), `${terrain}：置き物（${map.deco[i]}）の下を掘らない`);
    }
    if (terrain === 'tavern' && U) assert.notEqual(U.size, 'large', '酒場：大きな地下は無い');
    // 高い渡り橋（屋上の渡り橋・空中回廊）
    for (const o of exp.structures ?? []) {
      if (!o.sky) continue;
      sky++;
      for (const p of o.perch) {
        assert.equal(map.height[p.y * map.w + p.x], 6, `${terrain}：渡り橋の高さ`);
        assert.ok(reach[p.y * map.w + p.x], `${terrain}：渡り橋（${p.x},${p.y}）に行ける`);
      }
    }
    // 水たまり（地上）
    const pud = puddlesOf(map, look, T).filter((p) => !p.under);
    surf += pud.length;
    for (const p of pud) {
      assert.equal(map.height?.[p.ty * map.w + p.tx] ?? 0, 0, `${terrain}：地上の水たまりは高さ 0 の床に`);
      if (terrain === 'rain') assert.equal(map.deco[p.ty * map.w + p.tx], DECO.PUDDLE, '裏通り：水たまりは「水たまり」のマスに');
    }
    for (let y = 0; y < map.h; y++) for (let x = 0; x < map.w; x++) if (mirrorAt(map, look, T, x, y)) mirrors++;
  }
  assert.ok(n >= 8, `${terrain}：その街区の階が引けた（${n}）`);
  if (W.surfPuddle) assert.ok(surf > 0, `${terrain}：地上の水たまりがある`); else assert.equal(surf, 0, `${terrain}：地上に水たまりは無い`);
  if (W.mirror) assert.ok(mirrors > 0, `${terrain}：店の中の鏡がある`); else assert.equal(mirrors, 0, `${terrain}：鏡は無い`);
  if (W.sky) assert.ok(sky > 0, `${terrain}：高い渡り橋が出る`); else assert.equal(sky, 0, `${terrain}：高い渡り橋は出ない`);
  if (W.under) {
    assert.ok(kinds.none > 0, `${terrain}：地下の無い階もある`);
    assert.ok(Object.keys(kinds).length >= 3, `${terrain}：地下の大きさがいろいろ ${JSON.stringify(kinds)}`);
  } else assert.equal(Object.keys(kinds).length, 1, `${terrain}：地下は無い`);
  report[terrain] = { n, kinds, surf, mirrors, sky };
}
// 大きな地下（入口 2 つ）が、どこかの街区で出る
assert.ok(Object.values(report).some((r) => Object.keys(r.kinds).some((k) => ['aqueduct', 'backTunnel', 'stormDrain'].includes(k))), '大きな地下（入口 2 つ）が出る');
// カジノの館（最後の階）：地下も渡り橋も無い
for (let s = 1; s <= 4; s++) {
  const exp = enter('plaza', s * 577, 5);
  if (exp.map.terrain !== 'casino') continue;
  assert.equal(exp.map.under ?? null, null, 'カジノの館に地下は無い');
  assert.ok(!(exp.structures ?? []).some((o) => o.sky), 'カジノの館に渡り橋は無い');
}
console.log('district realism: ok', JSON.stringify(report));
