// File: tools/test-castle-rooms.mjs
// 2026-12-05：淫魔城の部屋の種類（data/castleRooms.js・dungeon/castleRooms.js・battle/combatCastle.js）
//   どの階にも部屋の種類が付く・棟の顔の部屋がある・印の置き方・部屋のしくみ・生々しい部屋・部屋の地の利
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE } from '../src/dungeon/generate.js';
import { BROTHEL_FLOORS, BROTHEL_BY_ID, rollBrothelOrder, brothelChoices, chooseBrothelFloor } from '../src/data/brothelFloors.js';
import { CASTLE_ROOMS, CASTLE_WINGS, CASTLE_FAVORITES, CASTLE_COMBOS, CASTLE_ROOM_COMBO } from '../src/data/castleRooms.js';
import { GIRL_COMBOS } from '../src/data/girlCombos.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { FORCED_GEAR } from '../src/data/forcedGear.js';
import { CASTLE_MAPS, CASTLE_MIXED_SOUND } from '../src/data/castleMaps.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { DECO } from '../src/dungeon/generate.js';

// ---- データ ----
assert.equal(CASTLE_ROOMS.length, 16, '部屋は 16 種類');
assert.deepEqual(CASTLE_ROOMS.filter((r) => r.raw).map((r) => r.id), ['flesh', 'womb', 'milking', 'moan'], '生々しい部屋は 4 種類');
for (const V of ['lobby', ...BROTHEL_FLOORS.map((f) => f.id), 'throne']) {
  const W = CASTLE_WINGS[V];
  assert.ok(W, `${V}：棟がある`);
  for (const id of [W.must, W.start, W.theme, ...Object.keys(W.rooms ?? {})].filter(Boolean)) assert.ok(CASTLE_ROOMS.some((r) => r.id === id), `${V}：${id} は部屋の種類`);
}
for (const [room, list] of Object.entries(CASTLE_FAVORITES)) for (const id of list) assert.equal(ENEMIES_BY_ID[id]?.stage, 5, `${room}：${id} は淫魔城の子`);
const COMBO = Object.fromEntries(GIRL_COMBOS.map((c) => [c.id, c]));
for (const [room, list] of Object.entries(CASTLE_COMBOS)) {
  assert.ok(CASTLE_ROOM_COMBO[room], `${room}：地の利がある`);
  for (const id of list) assert.ok(COMBO[id]?.guest === 'brothel' || COMBO[id]?.members.every((m) => ENEMIES_BY_ID[m]?.stage === 5), `${room}：${id} は淫魔城の組（か、城のゲストとの組）`);
}
assert.ok(FORCED_GEAR.pageCostume, '小姓の衣装（付けられ物）');

function setup(variantId, { floor = 2 } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  save.currentRun.gold = 500;
  save.currentRun.brothelOrder = [variantId, ...BROTHEL_FLOORS.map((f) => f.id).filter((id) => id !== variantId)].slice(0, 6);
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.startFloor(variantId === 'lobby' ? 1 : floor);
  exp.combat.later = (_s, fn) => fn();
  exp.map.isVisible = () => true;
  return { save, run: save.currentRun, exp, c: exp.combat, hero: exp.hero };
}
const pinned = (t) => t.c.conditions.has?.('pinned') ?? Boolean(t.c.conditions.statusOf?.('pinned'));
const clearStatus = (t) => { for (const id of ['pinned', 'weakExposed', 'charmed']) t.c.conditions.remove?.(id); };
const kindsOf = (t) => new Set(t.c.castle().rooms.map((r) => r.kind));

// ---- 1 階：いろいろな部屋がまざる（生々しい部屋は出ない）。2〜6 階：その種類だけの階（廊下も） ----
assert.equal(BROTHEL_FLOORS.length, 9, '2〜6 階は 9 種類');
for (const f of BROTHEL_FLOORS) assert.ok(CASTLE_WINGS[f.id]?.theme, `${f.id}：その種類だけの階`);
assert.equal(new Set(BROTHEL_FLOORS.map((f) => CASTLE_WINGS[f.id].theme)).size, 9, '9 種類とも、ちがう部屋');
{
  const seen = new Set();
  for (let i = 0; i < 6; i++) {
    const t = setup('lobby');
    const ks = kindsOf(t);
    assert.ok(ks.has('gate'), '1 階：城門の広間');
    for (const k of ks) seen.add(k);
    assert.ok(![...ks].some((k) => CASTLE_ROOMS.find((r) => r.id === k).raw), '1 階に、生々しい部屋は出ない');
    assert.equal(t.c.castle().theme, null, '1 階は、まざった階');
  }
  assert.ok(seen.size >= 4, `1 階は、いろいろな部屋（${[...seen].join('・')}）`);
}
for (const V of BROTHEL_FLOORS.map((f) => f.id)) {
  const t = setup(V);
  const cs = t.c.castle();
  const W = CASTLE_WINGS[V];
  assert.ok(cs?.kindMap, `${V}：部屋の地図`);
  assert.equal(cs.theme, W.theme, `${V}：その種類の階`);
  assert.equal(cs.corridor, W.theme, `${V}：廊下も、その種類`);
  const ks = kindsOf(t);
  assert.ok([...ks].every((k) => k === W.theme || k === W.must), `${V}：ほかの種類の部屋はまざらない（${[...ks].join('・')}）`);
  if (W.must) assert.ok(ks.has(W.must), `${V}：顔の部屋（${W.must}）`);
  assert.ok(t.c.castleKindAt(t.hero.tx, t.hero.ty), `${V}：始まりの場所も、その種類`);
  for (const m of cs.marks) assert.equal(t.exp.map.tileAt(m.x, m.y), TILE.FLOOR, `${V}：印は床の上`);
  for (const m of cs.marks) assert.ok(!(m.x === t.hero.tx && m.y === t.hero.ty), `${V}：印は始まりのマスに置かない`);
}
// 城の主の間（7 階）も、部屋の種類がつく（謁見の間）
{
  const t = setup('corridor', { floor: 7 });
  assert.equal(t.run.brothelFloorName, '城の主の間');
  assert.ok(kindsOf(t).has('audience'), '城の主の間は、謁見の間');
}
// 生々しい階：肉の深層は、肉の回廊と胎内。廊下も肉
{
  const t = setup('fleshDepths');
  assert.ok(kindsOf(t).has('womb'), '肉の深層：胎内');
  assert.equal(t.c.castle().corridor, 'flesh', '廊下も、肉');
  assert.ok(t.c.castle().marks.some((m) => m.id === 'core'), '胎内の芯');
  const t2 = setup('milkery');
  assert.ok(kindsOf(t2).has('milking'), '搾りの工房：搾りの間');
  assert.ok(t2.c.castle().marks.some((m) => m.id === 'pump'), '搾りの台');
}

// ---- 部屋のしくみ ----
// 印のある階を探す（くじなので、何度か作り直す）
function withMark(V, id, tries = 12, floor = 2) {
  for (let i = 0; i < tries; i++) {
    const t = setup(V, { floor });
    const m = t.c.castle().marks.find((q) => q.id === id);
    if (m) {
      t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
      clearStatus(t);
      t.hero.moveTo(m.x, m.y);
      t.exp.refresh?.();
      return { t, m };
    }
  }
  assert.fail(`${V}：${id} の印が出ない`);
}
const girlNear = (t, x, y, id = 'queenSucc') => {
  const sp = t.exp.freeNear(x + 2, y) ?? t.exp.freeNear(x, y);
  return t.exp.spawnEnemy(id, sp.x, sp.y, 20);
};
// 寝室：寝台で、我慢が戻る・動けない
{
  const { t, m } = withMark('corridor', 'bed');
  assert.ok(t.c.castle().marks.filter((q) => q.id === 'bed').length >= 3, '寝室の回廊：どの部屋にも寝台');
  t.c.hs.mp = 50000;
  t.c.castleStep(m.x, m.y);
  assert.ok(t.c.hs.mp > 50000, '寝台：我慢が戻る');
  assert.ok(pinned(t), '寝台：1 ターン動けない');
}
// 謁見の間：見られていると、ひざまずかされる（1 つの階で 1 回）
{
  const { t, m } = withMark('corridor', 'carpet', 6, 7);   // 城の主の間：謁見の間
  t.c.castleStep(m.x, m.y);
  assert.ok(!pinned(t), '誰も見ていなければ、ひざまずかない');
  girlNear(t, m.x, m.y);
  t.c.castleStep(m.x, m.y);
  assert.ok(pinned(t), '絨毯の上で、ひざまずかされた');
  assert.ok(t.run.castleKneel, '1 つの階で 1 回');
}
// 宝物庫：金貨を拾う・番に気づかれる
{
  const { t, m } = withMark('counter', 'coins');
  const g0 = t.run.gold;
  const u = girlNear(t, m.x, m.y);
  u.lured = false;
  t.c.castleStep(m.x, m.y);
  assert.ok(t.run.gold > g0, '金貨を拾った');
  assert.ok(m.gone, '金貨は、なくなる');
  assert.ok(u.lured, '番の子に気づかれた');
}
// 地下牢：隠れた枷
{
  const { t, m } = withMark('captives', 'shackle');
  assert.ok(m.hidden, '枷は隠れている');
  t.c.castleStep(m.x, m.y);
  assert.ok(pinned(t), '枷につながれた');
}
// 魔導の教室：机に座ると、補習（経験値が濃くなる）
{
  const { t, m } = withMark('academy', 'desk');
  const d0 = t.c.density?.() ?? t.run.expDensity ?? 0;
  t.c.castleStep(m.x, m.y);
  assert.ok(pinned(t), '補習：動けない');
  assert.ok((t.c.density?.() ?? t.run.expDensity ?? 0) >= d0, '補習：濃くなる');
  assert.ok(m.used, '机は 1 回');
}
// 衣装室：小姓の衣装
{
  const { t, m } = withMark('lobby', 'dress', 40);   // 衣装室は、1 階にまざる
  girlNear(t, m.x, m.y, 'crestGal');
  t.c.castleStep(m.x, m.y);
  assert.ok((t.run.relics ?? []).some((r) => r.id === 'pageCostume'), '小姓の衣装を着せられた');
}
// 胎内の芯：1 つの階で 1 回
{
  const { t, m } = withMark('fleshDepths', 'core');
  t.c.castleStep(m.x, m.y);
  assert.ok(t.run.castleCore, '芯に触れた');
}
// 搾りの台：つながれて、毎ターン経験値を搾られる・城の蓄え
{
  const { t, m } = withMark('milkery', 'pump');
  t.c.castleStep(m.x, m.y);
  assert.ok(pinned(t), '台につながれた');
  const lv0 = t.c.hs.level;
  const exp0 = t.c.hs.exp;
  t.c.castleTurn();
  assert.ok(t.c.hs.level < lv0 || t.c.hs.exp < exp0, '経験値を搾られた');
  assert.ok(t.run.castleTank > 0, '城の蓄えに、たまった');
  const tank = t.run.castleTank;
  t.hero.moveTo(m.x + 1, m.y);
  t.c.castleTurn();
  assert.equal(t.run.castleTank, tank, '台から離れたら、搾られない');
}
// 肉の回廊：肉の壁のとなりで、濃くなる（我慢は削れない。2026-12-05）
{
  const t = setup('fleshDepths');
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const cs = t.c.castle();
  const w = t.exp.map.w;
  let spot = null;
  for (let i = 0; i < cs.kindMap.length && !spot; i++) {
    const x = i % w;
    const y = Math.floor(i / w);
    if (t.exp.map.tileAt(x, y) !== TILE.FLOOR || t.c.castleMarkAt(x, y)) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => t.exp.map.tileAt(x + dx, y + dy) === TILE.WALL) && (cs.kindMap[i] === 0 || CASTLE_ROOMS[cs.kindMap[i] - 1].id === 'flesh')) spot = { x, y };
  }
  assert.ok(spot, '肉の壁のとなり');
  t.hero.moveTo(spot.x, spot.y);
  t.c.hs.mp = 50000;
  const d0 = t.run.expDensity ?? 0;
  for (let i = 0; i < 5; i++) t.c.castleTurn();
  assert.equal(t.c.hs.mp, 50000, '肉の壁のそばにいても、我慢は減り続けない');
  assert.ok((t.run.expDensity ?? 0) > d0, '肉の壁に揉まれて、濃くなる');
}
// 嬌声の寝所：声に聞き入る（くじ 0 で必ず）
{
  let done = false;
  for (let i = 0; i < 12 && !done; i++) {
    const t = setup('milkery');
    const r = t.c.castle().rooms.find((q) => q.kind === 'moan');
    if (!r) continue;
    t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
    clearStatus(t);
    let p = null;
    for (let y = r.y; y < r.y + r.h && !p; y++) for (let x = r.x; x < r.x + r.w && !p; x++) if (t.exp.map.tileAt(x, y) === TILE.FLOOR && t.c.castleRoomAt(x, y)?.id === 'moan') p = { x, y };
    if (!p) continue;
    t.hero.moveTo(p.x, p.y);
    t.exp.turnCount = 8;
    const rr = Math.random;
    Math.random = () => 0;
    try { t.c.castleTurn(); } finally { Math.random = rr; }
    assert.ok(t.c.conditions.has?.('charmed') ?? Boolean(t.c.conditions.statusOf?.('charmed')), '嬌声に、見とれた');
    done = true;
  }
  assert.ok(done, '嬌声の寝所が出た');
}

// ---- 部屋の地の利：その組の部屋で放つと、強くなる ----
{
  const { t, m } = withMark('academy', 'desk');
  const E = COMBO.remedialDemo;
  const a = t.exp.spawnEnemy(E.members[0], m.x + 1, m.y, 20) ?? t.exp.spawnEnemy(E.members[0], t.exp.freeNear(m.x, m.y).x, t.exp.freeNear(m.x, m.y).y, 20);
  const b0 = t.exp.freeNear(m.x, m.y + 1);
  const b = t.exp.spawnEnemy(E.members[1], b0.x, b0.y, 20);
  const combo = t.c.comboOf(a, b);
  assert.equal(t.c.comboEntry(combo)?.id, 'remedialDemo');
  const mul0 = combo.mul;
  const room = t.c.comboRoomBonus(combo);
  assert.equal(room, 'classroom', '教室の地の利');
  assert.ok(combo.mul > mul0, '技が強くなる');
}

// ---- 得意な子：部屋に合う子が、入れ替わって出る（何階か作って、どこかで出る） ----
{
  let hit = 0;
  for (let i = 0; i < 6; i++) {
    const t = setup('academy');
    for (const u of t.exp.units.filter((q) => q.kind === 'enemy')) {
      const room = t.c.castleRoomAt(u.tx, u.ty);
      if (room && (CASTLE_FAVORITES[room.id] ?? []).includes(u.speciesId)) hit += 1;
    }
  }
  assert.ok(hit > 0, '部屋が得意な子が出る');
}
// ---- マップごとの作り（2026-12-05。data/castleMaps.js）：高低差・置き物・地形・音 ----
const { VISCERAL_SYNTH } = await import('../src/core/visceralSynth.js');
{
  // 音：どのマップにも環境音と足音があり、SE の表と音の作りがある
  const ids = new Set(['fleshPulse', 'wombThrob', 'pumpSuck', 'moanRoom', CASTLE_MIXED_SOUND.ambient.se, CASTLE_MIXED_SOUND.step]);
  for (const f of BROTHEL_FLOORS) {
    const M = CASTLE_MAPS[CASTLE_WINGS[f.id].theme];
    assert.ok(M?.relief && M.pal && M.ambient?.se && M.step, `${f.id}：マップの作り`);
    ids.add(M.ambient.se); ids.add(M.step);
  }
  for (const id of ids) assert.ok(SE_TABLE[id] && typeof VISCERAL_SYNTH[SE_TABLE[id].synth] === 'function', `音 ${id} が鳴る`);
  assert.equal(new Set(BROTHEL_FLOORS.map((f) => CASTLE_MAPS[CASTLE_WINGS[f.id].theme].ambient.se)).size, 9, '環境音は 9 マップとも、ちがう');
  // 音の作りが、偽の音の部品で最後まで動く（例外を出さない）
  const node = () => new Proxy(function () {}, { get: (_t, k) => (k === 'value' ? 0 : node()), apply: () => node(), set: () => true });
  const ctx = node();
  for (const id of ids) VISCERAL_SYNTH[SE_TABLE[id].synth]({ ctx, out: node(), t0: 0, rate: 1, sources: [], params: { alt: true } });
}
{
  const count = (t, d) => { let n = 0; for (let i = 0; i < t.exp.map.deco.length; i++) if (t.exp.map.deco[i] === DECO[d]) n += 1; return n; };
  const tally = {};
  for (const f of BROTHEL_FLOORS) {
    const M = CASTLE_MAPS[CASTLE_WINGS[f.id].theme];
    const got = { structs: 0, props: {}, carve: 0 };
    for (let i = 0; i < 3; i++) {
      const t = setup(f.id);
      got.structs += t.exp.structures.length;
      for (const p of M.props) got.props[p.deco] = (got.props[p.deco] ?? 0) + count(t, p.deco);
      if (M.carve === 'pool') got.carve += count(t, 'WATER');
      if (M.carve === 'prison') got.carve += count(t, 'BARS');
      if (M.carve === 'desks') got.carve += count(t, 'DESK');
      if (M.carve === 'pillars') got.carve += 1;
      // 主人公の足音は、その階の床の音
      const step = t.c.castleStepSe();
      assert.ok(SE_TABLE[step], `${f.id}：足音 ${step}`);
    }
    tally[f.id] = got;
    for (const [d, n] of Object.entries(got.props)) assert.ok(n > 0, `${f.id}：置き物 ${d} が置かれる`);
    if (M.carve) assert.ok(got.carve > 0, `${f.id}：地形 ${M.carve}`);
  }
  // 高低差：9 マップのほとんどに、立体構造が出る
  const withStructs = Object.values(tally).filter((g) => g.structs > 0).length;
  assert.ok(withStructs >= 7, `立体構造のある階 ${withStructs}/9`);
  // 環境音：数秒おきに、その階の音が鳴る
  const t = setup('bathhouse');
  const heard = [];
  t.c.on?.('se', (e) => heard.push(e.id));
  for (let i = 0; i < 40; i++) t.c.castleAmbientTick(0.25);
  assert.ok(heard.includes('ambBath'), '浴場の環境音');
}
// ---- 地下牢の階には、かならず地下室（2026-12-05：部屋が密で、半分ほど掘れていなかった） ----
for (let k = 0; k < 12; k++) {
  const t = setup('captives');
  assert.ok(t.exp.cellar, '地下牢の階：地下室がある');
  const m = t.exp.map;
  assert.ok((t.exp.cellar.tiles ?? []).some((q) => m.heightAt(q.x, q.y) <= -t.exp.cellar.depth && m.isWalkable(q.x, q.y)), '地下室の底まで下りられる');
}
// ---- 2 階からは、階段で 2 種類のマップから選ぶ（2026-12-05） ----
{
  const RAW = new Set(BROTHEL_FLOORS.filter((f) => f.raw).map((f) => f.id));
  for (let k = 0; k < 200; k++) {
    const run = { brothelTop: 7, brothelOrder: rollBrothelOrder(Math.random, 6) };
    for (let floor = 2; floor <= 6; floor++) {
      const ch = brothelChoices(run, floor);
      assert.equal(ch.length, 2, `${floor} 階：2 種類`);
      assert.ok(ch.includes(run.brothelOrder[floor - 2]), '決まっていた階が候補にある');
      assert.ok(!ch.some((id) => run.brothelOrder.slice(0, floor - 2).includes(id)), '通った階は出ない');
      if (floor < 4) assert.ok(!ch.some((id) => RAW.has(id)), '生々しい階は 4 階から');
      const pick = ch[Math.floor(Math.random() * 2)];
      chooseBrothelFloor(run, floor, pick);
      assert.equal(run.brothelOrder[floor - 2], pick, '選んだ階になる');
      assert.equal(new Set(run.brothelOrder).size, run.brothelOrder.length, '並びは重ならない');
    }
    assert.deepEqual(brothelChoices(run, 1), [], '1 階は選ばない');
    assert.deepEqual(brothelChoices(run, 7), [], '主の間は選ばない');
  }
  // 階段：選ぶ画面に 2 つ出て、選んだマップの階になる
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  const exp = new Exploration(B, save);
  exp.startFloor(1);
  let asked = null;
  exp.on('detour', (o) => { asked = o; });
  exp.descend();
  assert.equal(asked?.terrains?.length, 2, '階段：2 種類のマップ');
  const want = asked.terrains[1];
  exp.resolveDetour(asked.options[0], want);
  assert.equal(save.currentRun.floor, 2);
  assert.equal(exp.brothelVariant?.id, want, '選んだマップの階');
  assert.equal(exp.brothel?.castle?.theme, CASTLE_WINGS[want].theme, 'そのマップの部屋');
}
console.log('castle rooms: ok', BROTHEL_BY_ID.fleshDepths.name);
