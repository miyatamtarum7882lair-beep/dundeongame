// File: tools/test-enterable.mjs
// 入れそうに見える所は、入れる。行けない所は、行けないと分かる形に（2026-12-29）
//   1. どのマップでも、床のマスには、歩いて（階段・段で）行ける。行けないのは、鉄格子の向こう（牢）だけ
//   2. 壁の飾りに、入口に見える物（人の大きさの扉）が無い
//   3. 「向こうは見えるが、通れない壁」（DECO.HEDGE）は、足もとが、中のつまった低い塀・茂みになっている
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { B } from '../src/data/balance.js';
import { STAGES, stageCfg } from '../src/data/stages.js';
import { BROTHEL_BY_ID } from '../src/data/brothelFloors.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { FloorMap } from '../src/dungeon/floorMap.js';
import { climbOk } from '../src/dungeon/levels.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { GAP_BASE_H } from '../src/ui/gapBase.js';

const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]], N4 = N8.slice(0, 4);
/** 歩いて行けない床のかたまり（鉄格子に接していない物）。[{ x, y, n }] */
function sealedOff(g) {
  const m = new FloorMap(g), w = g.w, seen = new Uint8Array(w * g.h), W = (x, y) => m.isWalkable(x, y);
  const flood = (i0, ok, dirs, mark) => {
    const q = [i0], out = [];
    mark[i0] = 1;
    while (q.length) {
      const i = q.pop(), x = i % w, y = (i - x) / w;
      out.push(i);
      for (const [dx, dy] of dirs) {
        const nx = x + dx, ny = y + dy, j = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= g.h || mark[j] || !ok(x, y, nx, ny, dx, dy)) continue;
        mark[j] = 1; q.push(j);
      }
    }
    return out;
  };
  flood(g.start.y * w + g.start.x, (x, y, nx, ny, dx, dy) => W(nx, ny) && !(dx && dy && (!W(nx, y) || !W(x, ny))) && climbOk(m, x, y, nx, ny), N8, seen);
  const bad = [], mark = new Uint8Array(w * g.h);
  for (let i = 0; i < w * g.h; i++) {
    if (g.tiles[i] === TILE.WALL || seen[i] || mark[i] || m.columns?.has(i) || m.posts?.has(i)) continue;   // 柱・塔の上の篝火（posts。2026-12-31）は、物が立っていて入れない
    const part = flood(i, (x, y, nx, ny) => g.tiles[ny * w + nx] !== TILE.WALL && !seen[ny * w + nx], N4, mark);
    const barred = part.some((k) => N4.some(([dx, dy]) => g.deco[k + dy * w + dx] === DECO.BARS));
    if (!barred) bad.push({ x: i % w, y: Math.floor(i / w), n: part.length });
  }
  return bad;
}

let floors = 0;
const problems = [];
for (const { id: st } of STAGES) {
  const SC = stageCfg(B, st), last = SC?.dungeon?.floorsPerDungeon ?? B.dungeon?.floorsPerDungeon ?? 5;
  const plans = st === 'brothel' ? Object.values(BROTHEL_BY_ID).map((v) => [v.id, v.floor ?? 2, null, v]) : [...Object.keys(SC?.terrains ?? {}).map((t) => [t, 2, t, null]), ['1 階', 1, null, null], ['最後の階', last, null, null]];
  for (const [name, floor, terrain, variant] of plans) for (let s = 1; s <= 3; s++) {
    const g = generateFloor(s * 7919 + 13, floor, B, {}, {}, null, st, variant, { terrain });
    floors++;
    for (const b of sealedOff(g)) problems.push(`${st}:${name} 種${s} (${b.x},${b.y}) ${b.n} マス`);
  }
}
assert.deepEqual(problems, [], '歩いて行けない床がある（鉄格子の向こうを除く）');

// 屋敷の狐の社：奥行き 7 の部屋でも、石段の先へ上がれる（石灯籠が、段の両わきをふさがない）
let shrines = 0;
for (let s = 1; s <= 24; s++) {
  const g = generateFloor(s * 7919 + 13, 6, B, {}, {}, null, 'mansion', null, {});
  for (const r of g.mansion?.rooms ?? []) if (r.kind === 'shrine') shrines += r.h === 7 ? 1 : 0;
  assert.deepEqual(sealedOff(g), [], `狐の社：上がれない高台がある（種 ${s}）`);
}
assert.ok(shrines > 0, '奥行き 7 の社を、少なくとも 1 つは調べた');

// 壁の飾り：人の大きさの扉を、壁の絵に使わない
const src = (f) => readFileSync(new URL(`../src/ui/${f}`, import.meta.url), 'utf8');
for (const f of ['crypt3d.js', 'manor3d.js']) assert.ok(!/'door'|paintDoor|doorArt/.test(src(f)), `${f}：入れない扉の絵を、壁に貼らない`);
// すき間の壁：どの描き手も、足もとの塀・茂みを先に描く
for (const [f, fn] of [['stage1Craft.js', 'drawRootGrillePersp'], ['voidStage3.js', 'drawFencePersp'], ['voidStage2.js', 'drawBramblePersp'], ['brothel3d.js', 'drawIvyScreenPersp']]) {
  const text = src(f), a = text.indexOf(`export function ${fn}`), body = text.slice(a, text.indexOf('\n}\n', a));
  assert.ok(a > 0, `${f}：${fn} がある`);
  const base = Math.max(body.indexOf('drawGapBase('), body.indexOf('drawHedgeBox(')), screen = body.indexOf('drawGapScreen(');
  assert.ok(base > 0 && screen > base && /\bbase\b/.test(body.slice(screen)), `${fn}：低い塀・茂みを描いてから、その上だけに格子を立てる`);
}
for (const [k, h] of Object.entries(GAP_BASE_H)) assert.ok(h >= 40, `${k}：塀は、またげない高さ（${h}）`);
console.log(`test-enterable：${floors} 階と、狐の社 ${shrines} 部屋。行けない床は、鉄格子の向こうだけ`);
