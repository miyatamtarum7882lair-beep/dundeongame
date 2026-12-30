// File: tools/test-spots.mjs
// 物の置き場所（2026-12-31。dungeon/explore/spots.js）
//   1 道をふさがない：高い台へ上がる 1 本の段・飛び降りた先の行き止まりを、置き物でふさがない（上りと下りの両方で見る）
//   2 段・はしごの上、閉じた牢の中、賭けの場、出口のとなりに、置き物を置かない。拾い物・罠も、段の上と牢の中には置かない
//   3 物どうしが重ならない
//   4 牢獄の、閉じた牢の子は、何ターンたっても牢の中の子のまま（格子から手だけ出す）
//   5 どのステージでも、置き物（行商ちゃん・像・泉・祭壇）が、ちゃんと出る（きびしくしすぎて、出なくなっていない）
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
const { B } = await import('../src/data/balance.js');
const { createDefaultSave } = await import('../src/data/saveSchema.js');
const { freshDreamHero } = await import('../src/core/storage.js');
const { Exploration } = await import('../src/dungeon/exploration.js');
const { STAGES, stageDungeon } = await import('../src/data/stages.js');
const { climbOk, levelAt } = await import('../src/dungeon/levels.js');
const { AROUND8, canStep } = await import('../src/dungeon/gridMath.js');
const { DECO, TILE } = await import('../src/dungeon/tiles.js');
const { spotMethods } = await import('../src/dungeon/explore/spots.js');

let checks = 0;
const ok = (v, msg) => { checks += 1; assert.ok(v, msg); };

// ---- 1：小さな地図で、ふさぐかどうか ----
/** 絵から地図を作る：# 壁／. 床／2 高さ 2 の台／/ 段（下が南、上が北） */
function tiny(rows) {
  const w = rows[0].length;
  const h = rows.length;
  const at = (x, y) => rows[y]?.[x] ?? '#';
  const m = {
    w, h,
    tiles: new Uint8Array(w * h).fill(TILE.WALL), deco: new Uint8Array(w * h), height: new Int8Array(w * h),
    isWalkable: (x, y) => at(x, y) !== '#', tileAt: (x, y) => (at(x, y) === '#' ? TILE.WALL : TILE.FLOOR),
    decoAt: (x, y) => (at(x, y) === '/' ? DECO.STEPS : DECO.NONE), heightAt: (x, y) => (at(x, y) === '2' ? 2 : 0), inBounds: (x, y) => x >= 0 && y >= 0 && x < w && y < h
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; m.tiles[i] = m.tileAt(x, y); m.deco[i] = m.decoAt(x, y); m.height[i] = m.heightAt(x, y); }
  return { map: m, units: [], fountain: null, unitAt: () => null, ...spotMethods };
}
{
  const flat = tiny(['#######', '#.....#', '#.....#', '#.....#', '#######']);
  ok(!flat.sealsFloor(3, 2), '広い床のまん中は、よけて通れる');
  const hall = tiny(['#######', '#..#..#', '#.....#', '#..#..#', '#######']);
  ok(hall.sealsFloor(3, 2), '部屋と部屋のあいだの口は、ふさがない');
  const deck = tiny(['#########', '#..222..#', '#..222..#', '#...../.#', '#.......#', '#########']);
  ok(deck.unevenAt(4, 3), '台のきわは、でこぼこした所');
  ok(!deck.unevenAt(1, 4), '台から離れた床は、平ら');
}

// ---- 2〜5：いろいろな階で ----
const seedOf = Number(process.env.TEST_SEED ?? 0);
const mul = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
/** (sx, sy) から行ける床（back：そこへ来られる床）。block のマスは通れない */
function flood(m, block, sx, sy, back = false) {
  const seen = new Uint8Array(m.w * m.h);
  const q = [[sx, sy]];
  seen[sy * m.w + sx] = 1;
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of AROUND8) {
      const [nx, ny] = back ? [x - dx, y - dy] : [x + dx, y + dy];
      if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h || seen[ny * m.w + nx] || block.has(ny * m.w + nx) || !m.isWalkable(nx, ny)) continue;
      const [ax, ay, bx, by] = back ? [nx, ny, x, y] : [x, y, nx, ny];
      if (!canStep((u, v) => m.isWalkable(u, v), ax, ay, dx, dy) || !climbOk(m, ax, ay, bx, by)) continue;
      seen[ny * m.w + nx] = 1;
      q.push([nx, ny]);
    }
  }
  return seen;
}
const total = { npc: 0, statue: 0, fountain: 0, altar: 0, caged: 0 };
const real = Math.random;
for (const { id } of STAGES) {
  const here = { npc: 0, statue: 0, fountain: 0, altar: 0, floors: 0 };
  const top = stageDungeon(B, id).floorsPerDungeon;
  for (let s = 1; s <= 3; s++) for (const f of new Set([1, 2, Math.ceil(top / 2) + 1, top])) {
    const save = createDefaultSave();
    save.currentRun.stageId = id;
    save.currentRun.seed = ((s + seedOf * 101) * 7919 + f * 131) >>> 0;
    freshDreamHero(save);
    Math.random = mul((save.currentRun.seed + 17) >>> 0);
    const ex = new Exploration(B, save);
    ex.startFloor(f);
    const m = ex.map;
    const W = m.w;
    const T = `${id} 種 ${save.currentRun.seed}・${f} 階`;
    const props = ex.units.filter((u) => u.kind === 'npc' || (u.kind === 'prop' && u.speciesId === 'kissStatue'));
    const things = [...props.map((u) => ({ n: u.speciesId, x: u.tx, y: u.ty })), ...(ex.fountain ? [{ n: '泉', x: ex.fountain.x, y: ex.fountain.y }] : []), ...(ex.partAltars ?? []).map((a) => ({ n: '部位の祭壇', x: a.x, y: a.y }))];
    const drops = [...(ex.pickups ?? []).map((p) => ({ n: `拾い物 ${p.kind}`, x: p.x, y: p.y })), ...(ex.floorTraps ?? []).map((t) => ({ n: `罠 ${t.id}`, x: t.x, y: t.y }))];
    here.npc += props.filter((u) => u.kind === 'npc').length;
    here.statue += props.filter((u) => u.kind === 'prop').length;
    here.fountain += ex.fountain ? 1 : 0;
    here.altar += ex.partAltars?.length ?? 0;
    here.floors += 1;
    // 1：行ける・戻れる
    const block = new Set([...props.map((u) => u.ty * W + u.tx), ...(ex.fountain ? [ex.fountain.y * W + ex.fountain.x] : [])]);
    const none = new Set();
    const [go0, go1] = [flood(m, none, ex.hero.tx, ex.hero.ty), flood(m, block, ex.hero.tx, ex.hero.ty)];
    let lost = 0;
    for (let i = 0; i < go0.length; i++) if (go0[i] && !go1[i] && !block.has(i)) lost += 1;
    ok(lost === 0, `${T}：置き物で、${lost} マスに行けなくなった`);
    const [back0, back1] = [flood(m, none, ex.hero.tx, ex.hero.ty, true), flood(m, block, ex.hero.tx, ex.hero.ty, true)];
    let shut = 0;
    for (let i = 0; i < go1.length; i++) if (go1[i] && back0[i] && !back1[i]) shut += 1;
    ok(shut === 0, `${T}：置き物で、${shut} マスから戻れなくなった`);
    // 2：段・牢・出口のとなり
    const step = (o) => [DECO.STEPS, DECO.LADDER].includes(m.decoAt(o.x, o.y));
    const cell = new Set((ex.prisonCells ?? []).filter((c) => !c.open).flatMap((c) => c.inside.map((p) => p.y * W + p.x)));
    for (const o of [...things, ...drops]) {
      ok(!step(o), `${T}：${o.n} が段・はしごの上（${o.x},${o.y}）`);
      ok(!cell.has(o.y * W + o.x), `${T}：${o.n} が閉じた牢の中（${o.x},${o.y}）`);
    }
    const st = m.stairs;
    if (st) for (const o of things) ok(Math.max(Math.abs(st.x - o.x), Math.abs(st.y - o.y)) > 1, `${T}：${o.n} が出口のとなり`);
    // 3：重なり
    const at = new Map();
    for (const o of [...things, ...drops]) { const k = `${o.x},${o.y}`; ok(!at.has(k), `${T}：${at.get(k)} と ${o.n} が重なった（${k}）`); at.set(k, o.n); }
    if (ex.combat.teaTable) ok(levelAt(m, ex.combat.teaTable.x, ex.combat.teaTable.y) === 0, `${T}：お茶会の机が高い所`);
    // 4：牢の子
    const caged = ex.units.filter((u) => u.caged);
    if (caged.length) {
      total.caged += caged.length;
      for (let t = 0; t < 2; t++) ex.doWait();
      ok(caged.every((u) => u.caged || !ex.units.includes(u)), `${T}：牢の子が、牢の子でなくなった`);
    }
  }
  // 5：出なくなっていない
  ok(here.npc + here.statue + here.fountain + here.altar >= here.floors, `${id}：置き物が少なすぎる ${JSON.stringify(here)}`);
  for (const k of Object.keys(total)) total[k] += here[k] ?? 0;
}
Math.random = real;
console.log(`test-spots: ${checks} 件 OK（行商 ${total.npc}・像 ${total.statue}・泉 ${total.fountain}・祭壇 ${total.altar}・牢の子 ${total.caged}）`);
