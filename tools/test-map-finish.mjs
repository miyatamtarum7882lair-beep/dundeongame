// File: tools/test-map-finish.mjs
// マップの仕上げの描き方のうち、計算だけで確かめられる所（2026-12-31。マップを 1 枚ずつ点検して直した物の見張り。docs/map-look.md）
//   1 通り口のアーチの上の壁：まぐさの上から壁の上まで。すき間が無ければ、立てない
//   2 部屋のあいだの上面：厚いかたまりのまん中の、細い抜けだけをつなぐ（床をまたがない・6 マスまで）
//   3 地下へ下りる口：奥の低い床は、口の手前のふちまで。北へ下りる口でも、足もとの床の上に、はみ出さない
//   4 溶けた壁の切り口：屋敷は、石の部屋（狐の社・礼拝堂・お仕置き部屋）だけ石積みで、ほかはれんが（書庫が、石積みになっていた）。石の地下迷宮は石積み
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { overSpan } = await import('../src/ui/relief/overArch.js');
const { bridgeGaps } = await import('../src/ui/voidScenery.js');
const { lowRows } = await import('../src/ui/view/pitRim.js');
const { reliefStyleOf, sectionOf } = await import('../src/ui/relief/styles.js');
const { MANSION_ROOMS } = await import('../src/data/mansionRooms.js');
const { stairAt, inUnder } = await import('../src/dungeon/levels.js');
const { B } = await import('../src/data/balance.js');
const { createDefaultSave } = await import('../src/data/saveSchema.js');
const { freshDreamHero } = await import('../src/core/storage.js');
const { Exploration } = await import('../src/dungeon/exploration.js');

let checks = 0;
const ok = (v, msg) => { checks += 1; assert.ok(v, msg); };

// 1：アーチの上
{
  const [lo, hi] = overSpan(198, 297);
  ok(lo < 198 && lo > 180 && hi === 297, 'まぐさの上のはしに少し重ねて、壁の上のふちまで');
  ok(overSpan(198, 200) === null && overSpan(198, 190) === null, 'まぐさが壁の上まで届いているときは、立てない');
}

// 2：上面の抜け。15 マスのかたまりを、両わきの 4 マスずつだけ描いているとき
{
  const row = (n, far) => { const d = new Int16Array(n); for (let x = 0; x < n; x++) d[x] = Math.min(x, n - 1 - x) + (far ?? 0); return d; };
  const on = (d, solid, R = 4) => [...bridgeGaps(d, d.length, 1, R, solid)].join('');
  ok(on(row(15), () => true) === '000001111100000', 'まん中の 5 マスをつなぐ');
  ok(on(row(17), () => true) === '0'.repeat(17), '7 マスより広い所は、まだ見ていない暗がりのまま');
  ok(on(row(15), (i) => i !== 7) === '0'.repeat(15), '床をまたいでは、つながない（見ていない床の中の、離れた壁が黒い板に見えた）');
  const d = row(15), tall = [...bridgeGaps(d, 1, 15, 4, () => true)].join('');
  ok(tall === '000001111100000', '縦にもつなぐ');
}

// 3：地下へ下りる口
let mouths = 0, deep = 0;
for (const [stageId, terrain] of [['mansion', 'bath'], ['mansion', 'greenhouse'], ['dungeon', 'stone'], ['dungeon', 'aqueduct']]) for (let k = 1; k <= 6; k++) {
  const save = createDefaultSave(), run = save.currentRun;
  Object.assign(run, { stageId, seed: 7919 * k + 131 });
  freshDreamHero(save);
  const ex = new Exploration(B, save);
  ex.pickTheme = () => null;
  run.nextTerrain = terrain;
  ex.startFloor(2);
  const m = ex.map, low = (x, y) => m.height?.[y * m.w + x] < 0 || (stairAt(m, x, y)?.bot ?? 0) < 0;
  for (let y = 1; y < m.h - 1; y++) for (let x = 1; x < m.w - 1; x++) {
    if (!inUnder(m, x, y)) continue;
    let n = 0;
    while (y + n + 1 < m.h && low(x, y + n + 1)) n++;
    const got = lowRows(m, x, y);
    ok(got === n, `${stageId}:${terrain} 種${k} (${x},${y})：低い所は、口の手前のふち（${n} マス南）で切る（いま ${got}）`);
    ok(!low(x, y + got + 1), `${stageId}:${terrain} 種${k} (${x},${y})：切る所のすぐ南は、もう地面`);
    deep++;
    const st = stairAt(m, x, y);
    if (st && st.dy < 0 && !low(x, y + 1)) mouths++;
  }
}
ok(mouths > 0 && deep > 100, `北へ下りる口のある階も見た（口 ${mouths}・低いマス ${deep}）`);

// 4：切り口の中身
for (const r of MANSION_ROOMS) {
  const kind = sectionOf(reliefStyleOf({ mansionLook: r.id }, 'mansion')).kind;
  ok(kind === (['shrine', 'chapel', 'punish'].includes(r.id) ? 'rubble' : 'brick'), `屋敷の ${r.id}：壁の切り口が ${kind}`);
}
for (const terrain of ['stone', 'library']) ok(sectionOf(reliefStyleOf({ terrain }, 'dungeon', { look: { stone: ['#554a6a'], mortar: '#221a30' } })).kind === 'rubble', `石の地下迷宮の ${terrain}：切り口は石積み`);
console.log(`OK マップの仕上げ：${checks} 個（北へ下りる口 ${mouths}）`);
