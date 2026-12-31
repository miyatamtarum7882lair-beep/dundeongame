// File: tools/test-columns.mjs
// 2026-12-28：柱とアーチ（data/columns.js・dungeon/columns.js）と、梯子・落下の動き（dungeon/climbTime.js）
//   1. どのマップにも、柱かアーチが出る ／ 2. 柱で、行けない床ができない ／ 3. 立ててはいけない所に無い ／ 4. 同じ種なら、同じ柱
//   5. 上り下り・落下の途中の姿は、始まりのマスから、着くマスまで、とぎれない
//   6. 段（地下室・塔・大階段）を歩いて下りるのは、落ちる動きにならない。境目の高さは、両側のマスの高さのあいだ
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { generateFloor } from '../src/dungeon/generate.js';
import { FloorMap } from '../src/dungeon/floorMap.js';
import { COLUMN_MAPS, COLUMN_STYLES } from '../src/data/columns.js';
import { CASTLE_FLOOR_ORDER } from '../src/data/brothelFloors.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { climbOk, levelAt, levelH, liftAt, stairAt, stairWalk } from '../src/dungeon/levels.js';
import { verticalMove, verticalPose, verticalSec } from '../src/dungeon/climbTime.js';

const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const mapIdOf = (F) => (F.mansion ? F.terrain ?? (F.mansion.throne ? 'throne' : 'hall') : F.terrain);

for (const [k, m] of Object.entries(COLUMN_MAPS)) {
  assert.ok(COLUMN_STYLES[m.style], `${k}：知らない柱 ${m.style}`);
  for (const p of m.plans) assert.ok(!p.style || COLUMN_STYLES[p.style], `${k}：知らない柱 ${p.style}`);
  for (const s of [m.portal?.style ?? []].flat()) assert.ok(COLUMN_STYLES[s], `${k}：知らないアーチ ${s}`);
}

const got = {}, moves = { up: 0, down: 0, drop: 0, stair: 0 };
/** 歩いて行ける床。cols：柱をよけるか */
function reach(g, m, cols) {
  const seen = new Uint8Array(g.w * g.h), q = [g.start.x + g.start.y * g.w];
  seen[q[0]] = 1;
  while (q.length) {
    const i = q.pop(), x = i % g.w, y = (i - x) / g.w;
    for (const [dx, dy] of N8) {
      const nx = x + dx, ny = y + dy, j = ny * g.w + nx;
      if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h || seen[j] || g.tiles[j] === TILE.WALL || (cols && m.columns?.has(j))) continue;
      if (dx && dy && (g.tiles[y * g.w + nx] === TILE.WALL || g.tiles[ny * g.w + x] === TILE.WALL || (cols && (m.columns?.has(y * g.w + nx) || m.columns?.has(ny * g.w + x))))) continue;   // 角は、すり抜けない
      if (!climbOk(m, x, y, nx, ny)) continue;
      seen[j] = 1;
      q.push(j);
    }
  }
  return seen;
}
const make = (st, floor, seed, v) => generateFloor(seed, floor, B, {}, {}, null, st, v);
function check(st, floor, seed, v = null) {
  const g = make(st, floor, seed, v), m = new FloorMap(g), id = `${st}:${v?.id ?? mapIdOf(g)}`, tag = `${id}（種 ${seed}・${floor} 階）`;
  const list = g.columns?.list ?? [], links = g.columns?.links ?? [], arches = g.columns?.arches ?? [];
  (got[id] ??= []).push(list.length + arches.length);
  // 行けない床ができない
  const free = reach(g, m, false), now = reach(g, m, true);
  for (let i = 0; i < free.length; i++) if (free[i] && !m.columns?.has(i)) assert.ok(now[i], `${tag}：柱で行けなくなった床 (${i % g.w},${Math.floor(i / g.w)})`);
  if (g.stairs) assert.ok(now[g.stairs.y * g.w + g.stairs.x], `${tag}：階段へ行けない`);
  // 立ててはいけない所
  for (const c of list) {
    const i = c.y * g.w + c.x;
    assert.ok(COLUMN_STYLES[c.style], `${tag}：柱の形`);
    assert.ok(g.tiles[i] === TILE.FLOOR || (c.post === 'fount' && g.deco[i] === DECO.WATER), `${tag}：床の上（泉の水盤だけは、水の上）`);
    assert.ok(!m.isWalkable(c.x, c.y), `${tag}：柱は、通れない`);
    assert.ok(![DECO.STEPS, DECO.LADDER, DECO.DOOR, DECO.ROOMDOOR, DECO.BRIDGE].includes(g.deco[i]), `${tag}：段・扉・橋の上に、柱`);
    assert.ok(Math.max(Math.abs(c.x - g.start.x), Math.abs(c.y - g.start.y)) > 1, `${tag}：始まりの真横に、柱`);
    for (const e of g.enemySpawns ?? []) assert.ok(e.x !== c.x || e.y !== c.y, `${tag}：女の子の場所に、柱`);
  }
  for (const l of links) for (const [x, y] of [[l.x0, l.y0], [l.x1, l.y1]]) assert.ok(m.columns.has(y * g.w + x), `${tag}：渡す先に、柱が無い`);
  for (const l of links) assert.equal(levelAt(m, l.x0, l.y0), levelAt(m, l.x1, l.y1), `${tag}：高さのちがう柱に、渡している`);
  // 同じ種なら、同じ柱
  const g2 = floor === 1 ? make(st, floor, seed, v) : g;
  assert.deepEqual(g2.columns?.list?.map((c) => [c.x, c.y, c.style]), g.columns?.list?.map((c) => [c.x, c.y, c.style]), `${tag}：同じ種で、ちがう柱`);
  // 縦の動き
  if (!m.height) return;
  const RH = levelH(m, B.render.persp);
  // 段を歩く：落ちる動き・梯子の動きにならない
  for (let y = 1; y < g.h - 1; y++) for (let x = 1; x < g.w - 1; x++) {
    const s = stairAt(m, x, y);
    if (!s || s.ladder || !m.isWalkable(x, y)) continue;
    for (const [dx, dy, rim] of [[s.dx, s.dy, s.bot], [-s.dx, -s.dy, s.top]]) {   // 段の下の側・上の側
      const nx = x + dx, ny = y + dy, t = stairAt(m, nx, ny);
      if (!m.isWalkable(nx, ny) || t?.ladder || (t ? t.dx !== s.dx || t.dy !== s.dy || (rim === s.bot ? t.top : t.bot) !== rim : levelAt(m, nx, ny) !== rim)) continue;   // つながっている所だけ
      moves.stair += 1;
      for (const [ax, ay, bx, by] of [[x, y, nx, ny], [nx, ny, x, y]]) {
        assert.equal(verticalMove(m, ax, ay, bx, by), null, `${tag}：段を歩くのに、落ちる (${ax},${ay})→(${bx},${by})`);
        const r = stairWalk(m, ax, ay, bx, by) * RH, a = liftAt(m, ax, ay, B.render.persp), b = liftAt(m, bx, by, B.render.persp);
        assert.ok(r >= Math.min(a, b) - 0.01 && r <= Math.max(a, b) + 0.01, `${tag}：段の境目の高さ ${r}（${a}〜${b}）`);
      }
    }
  }
  let n = 0;
  for (let y = 1; y < g.h - 1 && n < 60; y++) for (let x = 1; x < g.w - 1 && n < 60; x++) {
    if (!now[y * g.w + x]) continue;
    for (const [dx, dy] of N8) {
      const nx = x + dx, ny = y + dy;
      if (!m.isWalkable(nx, ny) || !climbOk(m, x, y, nx, ny)) continue;
      const v = verticalMove(m, x, y, nx, ny);
      if (!v) continue;
      moves[v.kind] += 1;
      n += 1;
      const sec = verticalSec(v, RH);
      assert.ok(sec > 0.1 && sec <= 1.1, `${tag}：${v.kind} の長さ ${sec}`);
      const a = verticalPose(v, x, y, nx, ny, 0, RH), b = verticalPose(v, x, y, nx, ny, 1, RH);
      assert.ok(Math.hypot(a.x - x, a.y - y) < 0.02 && Math.hypot(b.x - nx, b.y - ny) < 0.02, `${tag}：${v.kind} の始まり・終わりのマス`);
      if (!(m.deco[y * g.w + x] === DECO.STEPS) && !(m.deco[ny * g.w + nx] === DECO.STEPS)) {
        assert.ok(Math.abs(a.lift - liftAt(m, x, y, B.render.persp)) < 1, `${tag}：${v.kind} の始まりの高さ ${a.lift} ${liftAt(m, x, y, B.render.persp)}`);
        assert.ok(Math.abs(b.lift - liftAt(m, nx, ny, B.render.persp)) < 1, `${tag}：${v.kind} の終わりの高さ ${b.lift} ${liftAt(m, nx, ny, B.render.persp)}`);
      }
      const N = Math.ceil(sec * 120);
      for (let i = 1, p = a; i <= N; i++) {
        const q = verticalPose(v, x, y, nx, ny, i / N, RH);
        assert.ok(Math.hypot(q.x - p.x, q.y - p.y) < 0.16 && Math.abs(q.lift - p.lift) < 16, `${tag}：${v.kind} の途中で、とんだ`);
        p = q;
      }
    }
  }
}
const FLOORS = { dungeon: [1, 2, 3, 5], meadow: [1, 2, 3, 5], district: [1, 2, 3, 5], mansion: [1, 2, 3, 4, 5, 9], east: [1, 2, 3, 5], academy: [1, 2, 3, 5], lagoon: [1, 2, 3, 5] };
const only = process.argv[2];
for (const [st, fl] of Object.entries(FLOORS)) if (!only || only === st) for (const f of fl) for (let s = 1; s <= 5; s++) check(st, f, s * 7919 + f * 131 + 5);
if (!only || only === 'brothel') CASTLE_FLOOR_ORDER.forEach((v, i) => { for (let s = 1; s <= 3; s++) check('brothel', i + 1, s * 7919 + i * 131 + 5, v); });

const none = [];
for (const [id, a] of Object.entries(got)) if (COLUMN_MAPS[id] && a.length >= 3 && a.every((n) => n === 0)) none.push(id);
assert.deepEqual(none, [], '柱もアーチも出ないマップ');
for (const id of Object.keys(got)) assert.ok(COLUMN_MAPS[id], `柱の表に無いマップ：${id}`);
if (!only) for (const k of ['up', 'down', 'drop', 'stair']) assert.ok(moves[k] > 0, `${k} の動きが、1 つも無い`);
console.log(`columns: ok（${Object.keys(got).length} マップ・${Object.values(got).flat().length} 階。上り ${moves.up}・下り ${moves.down}・落下 ${moves.drop}・段 ${moves.stair}）`);
