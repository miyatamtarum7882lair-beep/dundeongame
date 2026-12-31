// File: tools/test-room-mouths.mjs
// 置き物が、通り道をふさがない（2026-12-31。マップを 1 枚ずつ点検して見つけた物の見張り）
//   1 屋敷・淫魔城：部屋の口（通路の先）が、置き物で行き止まりになっていない（調理台・鳥籠・柱時計・大燭台が、口に立っていた）
//   2 主の間：玉座がいつもあって、うしろの通路の口をふさがない（3 階に 1 階で、玉座の裏が行き止まりだった）
//   3 狐の社：廊下からの石段の先が、植え込みでない　4 水の都：赤い絨毯のとちゅうに、置き物が無い　5 1 マス幅の通り道・家の戸口を、置き物がふさがない（L 字に欠けた部屋の首に、大釜・歯車が立っていた）
//   6 拠点の仲間の立つ場所は、花壇の上でない　7 厨房：出口がクリームの床でない・ぬれた出口でも、すべらずに乗れる（60 階に 3 階、下りられない階があった）
//   8 出口の手前（南）：すぐ手前は歩ける。5 マス先までに、部位の祭壇・口づけの像・行商ちゃんが立たない（出口が、祭壇のうしろに隠れていた）
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { B } = await import('../src/data/balance.js');
const { createDefaultSave } = await import('../src/data/saveSchema.js');
const { freshDreamHero } = await import('../src/core/storage.js');
const { Exploration } = await import('../src/dungeon/exploration.js');
const { TILE, DECO } = await import('../src/dungeon/tiles.js');
const { stairAt } = await import('../src/dungeon/levels.js');
const { TOUR } = await import('./map-tour.mjs');

let checks = 0;
const ok = (v, msg) => { checks += 1; assert.ok(v, msg); };
const seedOf = Number(process.env.TEST_SEED ?? 0), NAME = Object.fromEntries(Object.entries(DECO).map(([a, b]) => [b, a]));
const mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
function floorOf(stageId, [id, floor, terrain = id], k) {
  const save = createDefaultSave(), run = save.currentRun, seed = (7919 * (k + 1) + 131 + seedOf * 104729) >>> 0;
  Object.assign(run, { stageId, seed });
  freshDreamHero(save);
  Math.random = mul(seed + 17);
  const ex = new Exploration(B, save);
  ex.pickTheme = () => null;   // 特別な階にしない
  run.nextTerrain = terrain;
  ex.startFloor(floor);
  return { ex, m: ex.map, say: `${stageId}:${id} 種${seed}` };
}

/** 部屋の外から見た口（外の床のつづき）ごとに、中へ入れるか（1 マスとなりからでもよい。角をかすめる 2 マス幅の通路）。ふさいでいる置き物を返す */
function shutMouths(m) {
  const low = (x, y) => (m.height?.[y * m.w + x] ?? 0) < 0;   // 地下室は、部屋の欠けた角の下に入りこむことがある（口ではない）
  const out = [], wall = (x, y) => m.tiles[y * m.w + x] === TILE.WALL, inRoom = (x, y) => m.rooms.some((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  for (const r of m.rooms) for (const [n, at] of [[r.w, (k) => [r.x + k, r.y - 1, r.x + k, r.y]], [r.w, (k) => [r.x + k, r.y + r.h, r.x + k, r.y + r.h - 1]], [r.h, (k) => [r.x - 1, r.y + k, r.x, r.y + k]], [r.h, (k) => [r.x + r.w, r.y + k, r.x + r.w - 1, r.y + k]]]) {
    let run = [];
    for (let k = 0; k <= n; k++) {
      const q = k < n ? at(k) : null;
      if (q && q[0] > 0 && q[1] > 0 && q[0] < m.w - 1 && q[1] < m.h - 1 && !wall(q[0], q[1]) && !low(q[0], q[1]) && !inRoom(q[0], q[1])) { run.push(q); continue; }
      const props = run.filter(([, , x, y]) => wall(x, y) && m.deco[y * m.w + x] && m.deco[y * m.w + x] !== DECO.VOID);
      const pass = (j) => { const [a, b, x, y] = at(j); return a > 0 && b > 0 && a < m.w - 1 && b < m.h - 1 && x > 0 && y > 0 && x < m.w - 1 && y < m.h - 1 && !wall(a, b) && !wall(x, y); };
      if (run.length && props.length && !Array.from({ length: run.length + 2 }, (_, j) => k - run.length - 1 + j).some(pass)) out.push(`口(${run[0][0]},${run[0][1]}) に ${NAME[m.deco[props[0][3] * m.w + props[0][2]]]}`);
      run = [];
    }
  }
  return out;
}
/** 両わきが、ただの壁の 1 マス幅の通り道を、置き物がふさいでいる所：通り道の中に立つ・出口の正面に立つ */
function inNarrow(m, decos) {
  const out = [], bare = (x, y) => m.tiles[y * m.w + x] === TILE.WALL && !m.deco[y * m.w + x], open = (x, y) => m.tiles[y * m.w + x] !== TILE.WALL;
  const prop = (x, y) => !open(x, y) && decos.has(m.deco[y * m.w + x]), lane = (x, y, dx) => (dx ? bare(x, y - 1) && bare(x, y + 1) : bare(x - 1, y) && bare(x + 1, y));
  for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) for (const [dx, dy] of [[1, 0], [0, 1]]) {
    if (!lane(x, y, dx)) continue;
    if (prop(x, y) && open(x - dx, y - dy) && open(x + dx, y + dy)) out.push([x, y]);
    if (open(x, y)) for (const s of [-1, 1]) if (prop(x + s * dx, y + s * dy) && open(x - s * dx, y - s * dy)) out.push([x + s * dx, y + s * dy]);
  }
  return out.map(([x, y]) => `(${x},${y}) ${NAME[m.deco[y * m.w + x]]}`);
}
const THINGS = new Set(['CANDELA', 'WARDROBE', 'BUST', 'HCAGE', 'CAULDRON', 'TUB', 'DESK', 'TABLE', 'BED', 'HARP', 'GCLOCK', 'VASE', 'COG', 'PIANO', 'DAYBED', 'VANITY', 'PLANTER', 'WFOUNT'].map((k) => DECO[k]).filter((v) => v != null));

/** 8：出口の手前 */
function exitFront({ ex, m, say }) {
  const i = m.tiles.indexOf(TILE.STAIRS), x = i % m.w, y = (i - x) / m.w;
  if (i < 0) return;   // 大階段で上る階・ボスの階
  ok(m.isWalkable(x, y + 1), `${say}：出口（${x},${y}）のすぐ手前が、歩けない`);
  const things = [...(ex.partAltars ?? []).map((a) => ({ x: a.x, y: a.y, say: '祭壇' })), ...ex.units.filter((u) => u.kind === 'npc' || u.kind === 'prop').map((u) => ({ x: u.tx, y: u.ty, say: u.kind === 'npc' ? '行商ちゃん' : '像' }))];
  const hide = things.filter((o) => Math.abs(o.x - x) <= 1 && o.y > y && o.y <= y + 5);
  ok(!hide.length, `${say}：出口（${x},${y}）の手前に ${hide.map((o) => `${o.say}(${o.x},${o.y})`).join('・')}`);
}
for (const [stage, id, ks] of [['mansion', 'clock', [29]], ['lagoon', 'canalRow', [0, 6, 20]], ['lagoon', 'glassHouse', [0, 20]], ['academy', 'canteen', [0, 1]]]) for (const k of ks) exitFront(floorOf(stage, TOUR[stage].find((r) => r[0] === id), k));

// 5：水の都の家の戸口（天蓋の寝台・鏡台が、戸口に立っていた）
for (let k = 0; k < 3; k++) { const { m, say } = floorOf('lagoon', TOUR.lagoon.find((r) => r[0] === 'canalRow'), k), thin = inNarrow(m, THINGS); ok(!thin.length, `${say}：家の戸口・1 マス幅の道に、置き物 ${thin.slice(0, 3).join('・')}`); }

// 1・5：屋敷 17 枚・城 10 枚を 1 階ずつ。前にふさいでいた厨房・お仕置き部屋・時計塔・研究室・渡り廊下のある城は、多めに
for (const stage of ['mansion', 'brothel']) for (const row of TOUR[stage]) for (let k = 0; k < (['kitchen', 'punish', 'clock', 'lab', 'overlook'].includes(row[0]) ? 3 : 1); k++) {
  const F = floorOf(stage, row, k), { m, say } = F, shut = shutMouths(m), thin = inNarrow(m, THINGS);
  exitFront(F);
  ok(!shut.length, `${say}：通路の先が、置き物で行き止まり ${shut.slice(0, 3).join('・')}`);
  ok(!thin.length, `${say}：1 マス幅の通り道に、置き物 ${thin.slice(0, 3).join('・')}`);
}

// 2：玉座
for (const [stage, n] of [['mansion', 6], ['brothel', 3]]) for (let k = 0; k < n; k++) {
  const { m, say } = floorOf(stage, TOUR[stage].at(-1), k), T = m.throne, open = (x, y) => m.tiles[y * m.w + x] !== TILE.WALL;
  ok(T, `${say}：玉座がある`);
  for (const d of [-1, 0, 1]) if (open(T.x + d, T.y - 1)) {
    const by = [1, -1].some((s) => { for (let x = T.x + d + s, j = 0; j < 4 && open(x, T.y - 1); j++, x += s) if (open(x, T.y)) return true; return false; });
    ok(by, `${say}：玉座のうしろ（${T.x + d},${T.y - 1}）から、よけて前へ出られる`);
  }
}

// 3：狐の社の石段
for (let k = 0; k < 3; k++) {
  const { m, say } = floorOf('mansion', TOUR.mansion.find((r) => r[0] === 'shrine'), k), bad = [];
  for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) { const st = stairAt(m, x, y); if (st && st.top > 0 && m.deco[(y - st.dy) * m.w + x - st.dx] === DECO.HEDGE) bad.push(`(${x},${y})`); }
  ok(!bad.length, `${say}：石段の先が植え込み ${bad.slice(0, 4).join('')}`);
}

// 4：水の都の、赤い絨毯
for (const id of ['boatInn', 'moonPalace']) for (let k = 0; k < 3; k++) {
  const { m, say } = floorOf('lagoon', TOUR.lagoon.find((r) => r[0] === id), k), bad = [], rug = (x, y) => m.deco[y * m.w + x] === DECO.REDCARPET;
  for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) if (m.tiles[y * m.w + x] === TILE.WALL && m.deco[y * m.w + x] && ((rug(x - 1, y) && rug(x + 1, y)) || (rug(x, y - 1) && rug(x, y + 1)))) bad.push(`(${x},${y}) ${NAME[m.deco[y * m.w + x]]}`);
  ok(!bad.length, `${say}：絨毯のとちゅうに置き物 ${bad.slice(0, 4).join('・')}`);
}

// 7：厨房のクリームの床と出口
{
  let fast = null;
  for (let k = 0; k < 12; k++) {
    const { ex, m, say } = floorOf('mansion', TOUR.mansion.find((r) => r[0] === 'kitchen'), k), i = m.tiles.indexOf(TILE.STAIRS), x = i % m.w, y = (i - x) / m.w;
    ok((ex.terrain ?? []).some((t) => t.kind === 'slick') && !ex.terrain.some((t) => t.kind === 'slick' && t.x === x && t.y === y), `${say}：出口（${x},${y}）がクリームの床`);
    // すべる先がある向き（となりから出口へ、出口の向こうも床）
    const d = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => m.isWalkable(x - a, y - b) && m.isWalkable(x + a, y + b) && !ex.unitAt(x + a, y + b) && !ex.unitAt(x - a, y - b));
    if (d && !fast) fast = { ex, x, y, d, say };
  }
  ok(fast, '厨房：通りぬけられる出口がある');
  const { ex, x, y, d, say } = fast;
  ex.units = ex.units.filter((u) => u.kind !== 'enemy');
  ex.terrain.push({ kind: 'slick', owner: null, x, y, turns: 9, born: 0, label: 'ぬるぬるの床', color: '#9fe3ff', ready: 0 });
  Object.assign(ex.hero, { tx: x, ty: y, fromX: x, fromY: y });
  ex.combat.sigHeroStepped(x, y, d[0], d[1]);
  ok(ex.hero.tx === x && ex.hero.ty === y, `${say}：ぬれた出口に乗ると、すべって通りすぎる`);
}

// 6：拠点の仲間の立つ場所
{
  const { generateBaseMap, CAMP_BUDDY_SPOTS } = await import('../src/dungeon/baseMap.js');
  const { STAGES } = await import('../src/data/stages.js');
  const m = generateBaseMap([], STAGES, 'camp', mul(5));
  for (const s of CAMP_BUDDY_SPOTS) {
    const i = s.y * m.w + s.x;
    ok(m.tiles[i] !== TILE.WALL, `拠点の仲間の場所（${s.x},${s.y}）は、歩ける床`);
    ok(![DECO.FLOWER, DECO.HEDGE].includes(m.deco[i]), `拠点の仲間の場所（${s.x},${s.y}）は、花壇の上でない`);
  }
}
console.log(`OK 通り道をふさぐ置き物：${checks} 個`);
