// File: tools/test-exit-spots.mjs
// 出口の置き方と、並べかえ（2026-12-31）：
//   出口は、手前（南）が床の所に置く（壁のすぐ裏では、出口の口が見えなかった）。ふさぐと先へ行けない所（戸口・橋のたもと・細い道）には置かない
//   段・はしごの途中には、女の子も人も立たせない（1 本しかない上り口が、ふさがっていた）
//   並べかえは core/util.js の shuffle だけ（sort(() => 乱数 - 0.5) は、はじめの並びにかたよる）
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { B } from '../src/data/balance.js';
import { shuffle, mulberry32 } from '../src/core/util.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { climbOk } from '../src/dungeon/levels.js';
import { canStep } from '../src/dungeon/gridMath.js';
import { DECO } from '../src/dungeon/tiles.js';
import { freeCell } from '../src/dungeon/floor/placement.js';

// 1. ふさいでも道が切れないか（まわり 8 マスだけで見る）
const cell = (rows) => freeCell((x, y) => rows[y]?.[x] === '.', 1, 1);
assert.equal(cell(['...', '...', '...']), true, '広い床');
assert.equal(cell(['###', '#..', '###']), true, '行き止まり');
assert.equal(cell(['#.#', '#.#', '#.#']), false, '1 マスの道のまん中');
assert.equal(cell(['###', '...', '###']), false, '1 マスの道のまん中（よこ）');
assert.equal(cell(['#.#', '#..', '###']), false, '曲がり角（角の内がわは壁）');
assert.equal(cell(['#..', '#..', '###']), true, '部屋のすみ');
assert.equal(cell(['...', '#.#', '...']), false, '戸口');

// 2. 並べかえ：どの物も、どの場所にも、同じくらい来る
{
  const rnd = mulberry32(4242), N = 5, T = 20000, at = Array.from({ length: N }, () => new Array(N).fill(0));
  for (let t = 0; t < T; t++) shuffle([0, 1, 2, 3, 4], rnd).forEach((v, k) => { at[v][k]++; });
  for (const row of at) for (const n of row) assert.ok(Math.abs(n / T - 1 / N) < 0.02, `かたより ${n / T}`);
}
// かたよる並べかえが、また入っていないか（ゲームのしくみの側。絵の中の、見た目だけのくじは見ない）
{
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src');
  const bad = [];
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js') && /\.sort\(\(\) => (?:\w|\.)+\(\) - 0\.5\)/.test(fs.readFileSync(p, 'utf8'))) bad.push(path.relative(root, p)); } };
  for (const d of ['dungeon', 'battle', 'core', 'app']) walk(path.join(root, d));
  assert.deepEqual(bad, [], 'core/util.js の shuffle を使う');
}

// 3. 実際の階で
const D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
function reach(m, bx, by, sx, sy) {   // (bx, by) を通らずに行ける床の数
  const seen = new Uint8Array(m.w * m.h), q = [[sx, sy]], walk = (x, y) => m.isWalkable(x, y);
  let n = 1;
  seen[sy * m.w + sx] = 1;
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of D8) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h || seen[ny * m.w + nx] || (nx === bx && ny === by) || !canStep(walk, x, y, dx, dy) || !climbOk(m, x, y, nx, ny)) continue;
      seen[ny * m.w + nx] = 1; n++;
      q.push([nx, ny]);
    }
  }
  return n;
}
const real = Math.random, seed0 = Math.floor(Math.random() * 1e6);
let floors = 0, wall = 0, shut = 0, onStep = 0;
for (const stage of ['dungeon', 'meadow', 'district', 'mansion', 'east', 'academy', 'lagoon']) for (let k = 0; k < 4; k++) {
  const seed = (seed0 + k * 7919 + stage.length * 131) >>> 0, f = 1 + (k % 4), save = createDefaultSave();
  Object.assign(save.currentRun, { stageId: stage, seed });
  freshDreamHero(save);
  Math.random = mulberry32(seed);
  const ex = new Exploration(B, save);
  try { ex.startFloor(f); } finally { Math.random = real; }
  const m = ex.map, st = m.stairs, tag = `${stage} ${m.terrain ?? ''} 種${seed}・${f}階`;
  floors++;
  if (st && m.isWalkable(st.x, st.y)) {
    if (!m.isWalkable(st.x, st.y + 1)) { wall++; console.log('  手前が壁', tag, st.x, st.y); }
    const all = reach(m, -1, -1, ex.hero.tx, ex.hero.ty), cut = reach(m, st.x, st.y, ex.hero.tx, ex.hero.ty);
    if (all - cut > 1) { shut++; console.log('  出口を踏まないと行けない', tag, st.x, st.y, all - cut - 1); }
  }
  for (const u of ex.units) if (u.kind !== 'ally' && u.kind !== 'prop' && [DECO.STEPS, DECO.LADDER].includes(m.decoAt(u.tx, u.ty))) { onStep++; console.log('  段の上に人', tag, u.speciesId, u.tx, u.ty); }
}
assert.ok(wall <= 1 && shut <= 1 && onStep <= 1, `手前が壁 ${wall}・道をふさぐ ${shut}・段の上の人 ${onStep}（${floors} 階）`);
console.log(`test-exit-spots: OK（${floors} 階）`);
