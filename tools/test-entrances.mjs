// File: tools/test-entrances.mjs
// 2026-12-28：女の子が途中から出てくる・高い所から降ってくる・仲間を呼ぶ（data/entrances.js・battle/combatAppear.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENTERS, MAP_ENTERS, enterPose, DROP_AT, LEAP_AT, entersOf, mapLookOf } from '../src/data/entrances.js';
import { COLUMN_MAPS } from '../src/data/columns.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { vertMotionMethods } from '../src/ui/view/vertMotion.js';

// ---- 表 ----
assert.deepEqual(Object.keys(MAP_ENTERS).sort(), Object.keys(COLUMN_MAPS).sort(), 'マップの分け方は、柱の表と同じ（どのマップにも、出かたがある）');
for (const [k, list] of Object.entries(MAP_ENTERS)) {
  assert.ok(list.length && list.every((h) => ENTERS[h]), `${k}：知らない出かた`);
  assert.ok(!list.includes('magic'), `${k}：魔法陣は、召喚された子だけ`);
}
for (const [k, e] of Object.entries(ENTERS)) {
  assert.ok(e.sec >= 0.5 && e.sec <= 2.1, `${k}：秒`);
  for (const [id, at = 0] of e.se) { assert.ok(SE_TABLE[id], `${k}：音 ${id} が、表に無い`); assert.ok(at < e.sec, `${k}：音 ${id} が、出終わってから鳴る`); }
}
// ---- 体の動き：どの出かたも、なめらかに、ふつうの立ち姿で終わる ----
const NUM = ['x', 'y', 'lift', 'a', 'sx', 'sy', 'sink', 'dark', 'glow', 'shadow', 'open'];
for (const kind of Object.keys(ENTERS)) {
  if (kind === 'magic' || kind === 'split') continue;
  const o = { x: 1, y: -1, h: 60 };
  let last = null;
  const N = 240;
  for (let i = 0; i <= N; i++) {
    const p = enterPose(kind, i / N, o);
    for (const n of NUM) assert.ok(Number.isFinite(p[n]), `${kind}：${n}`);
    assert.ok(p.a >= 0 && p.a <= 1 && p.sink >= 0 && p.sink <= 1 && p.sx > 0 && p.sy > 0, `${kind}：範囲`);
    if (last && last.a > 0.05 && p.a > 0.05) {
      assert.ok(Math.hypot(p.x - last.x, p.y - last.y) < 0.06, `${kind}：横に跳んだ（${i}/${N}）`);
      assert.ok(Math.abs(p.lift - last.lift) < 14, `${kind}：縦に跳んだ（${i}/${N}）`);
      assert.ok(Math.abs(p.sy - last.sy) < 0.08, `${kind}：急に伸びた`);
    }
    last = p;
  }
  const e = enterPose(kind, 1, o);
  assert.ok(Math.abs(e.x) + Math.abs(e.y) + Math.abs(e.lift) + e.sink + e.dark + e.glow < 0.05, `${kind}：終わりは、自分のマスで、ふつうの姿`);
  assert.ok(e.a > 0.98 && Math.abs(e.sx - 1) < 0.03 && Math.abs(e.sy - 1) < 0.03, `${kind}：終わりの形`);
}
assert.ok(enterPose('drop', DROP_AT.fall * 0.8).a === 0 && enterPose('drop', DROP_AT.fall * 0.8).shadow > 0.3, '落ちてくる：体より先に、影');
assert.ok(enterPose('drop', DROP_AT.land).lift < 1, '着地');
{
  const o = { x: 2, y: 0, h: 60 };
  const s = enterPose('leap', 0, o);
  assert.ok(Math.abs(s.x - 2) < 1e-9 && Math.abs(s.lift - 60) < 1e-9, '跳ぶ：元いた所の、元の高さから');
  assert.ok(enterPose('leap', 0.45, { x: 2, y: 0, h: 0 }).lift > 40, '平らな所でも、弧を描く');
  assert.ok(enterPose('leap', LEAP_AT.land, o).lift < 1);
}

// ---- ゲームの中で ----
function setup(stageId, terrain = null, floor = 1, n = 0) {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  if (terrain) save.currentRun.nextTerrain = terrain;
  const exp = new Exploration(B, save);
  exp.startFloor(floor);
  if (terrain && exp.map.terrain !== terrain && n < 20) return setup(stageId, terrain, floor, n + 1);   // まれに出る、全部が見えている階（闘技場）を避ける
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.turnCount += 5;
  exp.refresh?.();
  const c = exp.combat, fx = [], se = [];
  c.later = (_s, fn) => fn();
  const fx0 = c.fx.bind(c);
  c.fx = (e) => { fx.push(e); return fx0(e); };
  c.on('se', (e) => se.push(e));
  return { exp, c, fx, se };
}
const seenCell = (exp, r = 3) => {
  const h = exp.hero;
  for (let d = 1; d <= r; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) {
    const x = h.tx + dx, y = h.ty + dy;
    if ((dx || dy) && exp.map.isWalkable(x, y) && exp.map.isVisible(x, y) && !exp.unitAt(x, y)) return { x, y };
  }
  return null;
};
/** 見えていない床を 1 マス */
const darkCell = (exp) => {
  const { map } = exp;
  for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) if (map.isWalkable(x, y) && !map.isVisible(x, y) && !exp.unitAt(x, y)) return { x, y };
  return null;
};
// わけを書いた子は、そのとおりに
for (const how of ['grass', 'stairs', 'mist', 'drop', 'lift', 'none']) {
  const { exp } = setup('dungeon', 'stone', 2);
  const at = seenCell(exp);
  const u = exp.spawnEnemy('kissDevil', at.x, at.y, 5);
  u.enter = { how };
  await Promise.resolve();
  assert.equal(u.appearFx?.kind ?? 'none', how);
  assert.equal(u.enter, null, '読んだら、消す');
}
// 見えない所で出た子には、出さない
{
  const { exp, fx } = setup('dungeon', 'stone', 2);
  const at = darkCell(exp);
  assert.ok(at);
  const u = exp.spawnEnemy('kissDevil', at.x, at.y, 5);
  fx.length = 0;
  await Promise.resolve();
  assert.equal(u.appearFx, null);
  assert.equal(fx.length, 0);
}
// 書いていない子：そのマップの表から
for (const [stage, terr] of [['dungeon', 'bath'], ['meadow', 'forest'], ['district', 'club'], ['east', 'onsen'], ['academy', 'gymField'], ['lagoon', 'canalRow']]) {
  const { exp } = setup(stage, terr, 2);
  const list = entersOf(stage, mapLookOf(exp.map));
  const kinds = new Set();
  for (let i = 0; i < 12; i++) {
    const at = seenCell(exp);
    if (!at) break;
    const u = exp.spawnEnemy('kissDevil', at.x, at.y, 5);
    await Promise.resolve();
    if (u.appearFx) kinds.add(u.appearFx.kind);
    exp.units = exp.units.filter((x) => x.kind === 'hero');
  }
  for (const k of kinds) assert.ok(k === 'leap' ? list.includes('drop') : list.includes(k) || k === 'mist', `${stage}:${terr} で ${k}`);
}
// 呼ばれた子は、見えない所から走ってくる（隣に、ぱっと出ない）
{
  const { exp, c, se } = setup('dungeon', 'stone', 2);
  const at = seenCell(exp);
  const r = c.girlRunIn('peachGal', at.x, at.y, 5);
  await Promise.resolve();
  assert.ok(r?.u && r.u.tx === at.x && r.u.ty === at.y, '着く所は、呼ばれた所');
  if (r.u.glide) {
    const g = r.u.glide;
    assert.ok(!exp.map.isVisible(g.path[0].x, g.path[0].y), '走りはじめは、見えない所');
    assert.equal(r.u.appearFx, null, '走ってくる子に、登場の光は無い');
    assert.ok(r.sec > 0.2 && r.sec <= 1.8);
    assert.ok(se.some((e) => e.id === 'gatherSteps'));
  }
}
// 呼ぶ声 → 返事 → 足音 の順
{
  const { exp, c, se } = setup('dungeon', 'stone', 2);
  const at = seenCell(exp), far = darkCell(exp);
  const a = exp.spawnEnemy('kissDevil', at.x, at.y, 5), b = exp.spawnEnemy('peachGal', far.x, far.y, 5);
  await Promise.resolve();
  se.length = 0;
  c.callOutFx(a, [b]);
  const t = (id) => se.find((e) => e.id === id)?.delay ?? 0;
  assert.ok(se.some((e) => e.id === 'callGirl') && t('callReply') > 0.4 && t('gatherSteps') > t('callReply'), '呼ぶ声 → 返事 → 足音');
}
// 跳ぶ：もう着いたマスにいて、見た目だけ、元の所から
{
  const { exp, c } = setup('dungeon', 'stone', 2);
  const at = seenCell(exp);
  const u = exp.spawnEnemy('kissDevil', at.x, at.y, 5);
  await Promise.resolve();
  u.appearFx = null;
  const land = c.girlLeap(u, at.x + 2, at.y - 1, { sec: 0.42 });
  assert.deepEqual([u.tx, u.ty, u.appearFx.kind, u.appearFx.o.x, u.appearFx.o.y], [at.x, at.y, 'leap', 2, -1]);
  assert.ok(land > 0.25 && land < 0.42);
}
// ---- わけのない瞬間移動（ui/view/vertMotion.js の slip）----
{
  const { exp, c } = setup('dungeon', 'stone', 2);
  const map = exp.map, h = exp.hero;
  const DV = { ...vertMotionMethods, B, views: new Map(), far: [], onFar(u, x, y) { this.far.push([u, x, y]); } };
  const row = (() => { for (let d = 1; d < 9; d++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const cells = [0, 1, 2, 3].map((k) => [h.tx + dx * (k + d) , h.ty + dy * (k + d)]); if (cells.every(([x, y]) => map.isWalkable(x, y) && !exp.unitAt(x, y)) && cells.every(([x, y]) => (map.height?.[y * map.w + x] ?? 0) === (map.height?.[cells[0][1] * map.w + cells[0][0]] ?? 0))) return cells; } return null; })();
  assert.ok(row, '4 マスの、まっすぐな床');
  const u = exp.spawnEnemy('kissDevil', ...row[0], 5);
  await Promise.resolve();
  u.appearFx = null; u.glide = null;
  const v = { hitSquash() {} };
  DV.views.set(u.id, v);
  const tick = (p = 1, dt = 1 / 60) => { DV.vertTick(u, v, map, dt, p); return DV.poseOf(u, p, map); };
  const put = ([x, y]) => { u.moveTo(x, y); u.fromX = x; u.fromY = y; };
  tick(); tick();
  // ふつうの 1 歩：すべらない（体は、いつもの補間のまま）
  u.moveTo(...row[1]);
  for (let i = 1; i <= 8; i++) { const a = tick(i / 8), b = u.renderTile(i / 8); assert.ok(Math.hypot(a.x - b.x, a.y - b.y) < 1e-9 && !v.slip, 'ふつうの 1 歩に、すべりが付いた'); }
  // 2 マス、ぱっと置き直す：もとの所から、とぎれずに移る
  put(row[3]);
  let last = { x: row[1][0], y: row[1][1] }, n = 0;
  for (; n < 60; n++) { const a = tick(); assert.ok(Math.hypot(a.x - last.x, a.y - last.y) < 0.45, `すべりの途中で、とんだ（${n}）`); last = a; if (!v.slip) break; }
  assert.ok(n >= 6 && n <= 24, `すべる長さ（${n} コマ）`);
  assert.ok(Math.hypot(last.x - row[3][0], last.y - row[3][1]) < 0.02 && !DV.far.length);
  // 遠くから：すべらず、受け皿（girlArrive）へ
  const far = (() => { for (let y = 1; y < map.h - 1; y++) for (let x = 1; x < map.w - 1; x++) if (map.isWalkable(x, y) && !exp.unitAt(x, y) && Math.hypot(x - row[2][0], y - row[2][1]) > 9) return { x, y }; return null; })();
  put([far.x, far.y]); DV.far.length = 0; v.seen = null; tick();
  put(row[2]); tick();
  assert.equal(DV.far.length, 1, '遠くからの置き直しは、受け皿へ');
  assert.equal(v.slip, null);
  assert.ok(Math.hypot(DV.far[0][1] - far.x, DV.far[0][2] - far.y) < 0.01, '前に見えていた所を渡す');
  // 受け皿：道なりに近ければ駆けてくる・遠ければ、その場で物の陰から
  exp.refresh?.();
  assert.equal(c.girlArrive(u, ...row[0]), 'run');
  assert.ok(u.glide?.path.length >= 2 && u.glide.dur <= 0.56);
  u.glide = null;
  const how = c.girlArrive(u, far.x, far.y);
  assert.ok(how === 'enter' ? u.appearFx : how === 'run' ? u.glide : false, how);
  // 受け皿とつないで：1 回だけ走って、とぎれずに着く（走り出しを、また瞬間移動と数えない）
  {
    const calls = [];
    DV.onFar = (e, x, y) => calls.push(c.girlArrive(e, x, y));
    const near = exp.map.isWalkable(row[0][0], row[0][1]) && row[0];
    // 時計を差し替える（2026-12-30。前は本物の時計で待っていて、PC が忙しいと、1 コマで走り終わって「とんだ」と数えた）
    const realNow = performance.now;
    let clock = performance.now();
    performance.now = () => clock;
    u.glide = null; u.appearFx = null; v.slip = null; put([far.x, far.y]); v.seen = null; tick();
    put(near); tick();
    assert.equal(calls.length, 1);
    let q = tick();
    for (let i = 0; i < 20; i++) { clock += 16; const a = tick(1, 0.016); assert.ok(u.appearFx || Math.hypot(a.x - q.x, a.y - q.y) < 1.5, '走っている途中で、とんだ'); q = a; }
    assert.equal(calls.length, 1, `受け皿が、何度も働いた（${calls}）`);
    performance.now = realNow;
    DV.onFar = (e, x, y) => DV.far.push([e, x, y]);
    put(row[2]); v.seen = null; v.slip = null;
  }
  // 絵がそっくりな子の入れ替え：どちらも、すべらない
  u.glide = null; u.appearFx = null;
  const w = exp.spawnEnemy('kissDevil', ...row[0], 5);
  await Promise.resolve();
  w.appearFx = null; tick();
  c.girlSwap(u, w);
  assert.deepEqual([u.tx, u.ty, w.tx, w.ty], [...row[0], ...row[2]]);
  DV.far.length = 0; tick();
  assert.ok(!v.slip && !DV.far.length && u.appearFx && w.appearFx, '入れ替えは、動きで見せない');
}
console.log('entrances: ok');
