// ステージ4：大娼館 桃源楼（7 階建て。1 階はロビー、2〜7 階は 10 種類から）。夢魔の寝室はステージ5
//   個室の扉の札・鏡張りの壁（技が跳ね返る／結界が映る／割ると弁償）・呼び鈴・お代・お出迎え・格子見世・囚われの客・指名ナンバーワン
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { generateFloor, TILE, DECO } from '../src/dungeon/generate.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { STAGES_BY_ID, stageUnlocked } from '../src/data/stages.js';
import { BROTHEL_FLOORS, BROTHEL_LOBBY, BROTHEL_BY_ID, rollBrothelOrder, brothelFloorOf } from '../src/data/brothelFloors.js';
import { reflectArea } from '../src/battle/combatIntents.js';
import { SKILL_DEFS } from '../src/data/skills.js';

// ---- 並びと解放 ----
assert.equal(STAGES_BY_ID.brothel.no, 4);
assert.equal(STAGES_BY_ID.boudoir.no, 5);
assert.equal(B.stages.brothel.dungeon.floorsPerDungeon, 7, '7 階建て');
assert.ok(stageUnlocked({ stageClears: { district: 1 }, debugSettings: {} }, 'brothel'));
assert.ok(!stageUnlocked({ stageClears: { district: 1 }, debugSettings: {} }, 'boudoir'));
assert.ok(stageUnlocked({ stageClears: { brothel: 1 }, debugSettings: {} }, 'boudoir'));
assert.ok(stageUnlocked({ stageClears: { mirror: 1 }, debugSettings: {} }, 'boudoir'), '鏡の迷宮を抜けた記録は、引き継ぐ');

// ---- 階：10 種類、それぞれ名前。2〜7 階は重ならない ----
assert.equal(BROTHEL_FLOORS.length, 10);
assert.equal(new Set(BROTHEL_FLOORS.map((f) => f.name)).size, 10, '名前はすべて違う');
assert.ok(BROTHEL_FLOORS.every((f) => f.name && f.desc));
for (let i = 0; i < 20; i++) {
  const order = rollBrothelOrder(Math.random, 6);
  assert.equal(order.length, 6);
  assert.equal(new Set(order).size, 6, '同じ階は二度出ない');
  const run = { brothelOrder: order };
  assert.equal(brothelFloorOf(run, 1).id, 'lobby', '1 階はロビー');
  for (let f = 2; f <= 7; f++) assert.equal(brothelFloorOf(run, f).id, order[f - 2]);
}

// ---- 地形：どの階でも、全部つながっていて、扉・鏡・呼び鈴がある ----
for (const V of [BROTHEL_LOBBY, ...BROTHEL_FLOORS]) {
  let doors = 0;
  let mirrors = 0;
  let bells = 0;
  for (let s = 1; s <= 4; s++) {
    const g = generateFloor(s * 7919, 2, B, {}, {}, null, 'brothel', V);
    const walk = (x, y) => x >= 0 && y >= 0 && x < g.w && y < g.h && g.tiles[y * g.w + x] !== TILE.WALL;
    assert.ok(walk(g.start.x, g.start.y));
    const dist = bfsDistances(g.w, g.h, walk, g.start.x, g.start.y);
    for (let k = 0; k < g.tiles.length; k++) if (g.tiles[k] !== TILE.WALL) assert.ok(dist[k] >= 0, `${V.id}: 床はぜんぶつながっている`);
    assert.equal(g.tiles[g.stairs.y * g.w + g.stairs.x], TILE.STAIRS);
    assert.equal(g.brothel.variant, V.id);
    doors += g.brothel.doors.length;
    bells += g.brothel.bells.length;
    for (let k = 0; k < g.tiles.length; k++) if (g.deco[k] === DECO.MIRROR) { mirrors += 1; assert.equal(g.tiles[k], TILE.WALL, '鏡は壁'); }
    // 札は、中の敵で決まる
    for (const d of g.brothel.doors) {
      const r = g.rooms[d.room];
      const n = g.enemySpawns.filter((sp) => sp.x >= r.x && sp.x < r.x + r.w && sp.y >= r.y && sp.y < r.y + r.h).length;
      if (n === 0) assert.equal(d.kind, 'vacant');
      else assert.notEqual(d.kind, 'vacant');
    }
    if (V.grandMirror) assert.ok(g.brothel.grandMirror, '鏡の大広間には、大きな姿見');
    if (V.greeters) assert.ok(g.brothel.greeters.length >= V.greeters[0] - 1, 'ロビーには、お出迎えの列');
    if (V.lattice) assert.ok(g.brothel.doors.some((d) => d.kind === 'lattice') || g.brothel.doors.every((d) => d.kind === 'vacant'));
  }
  assert.ok(mirrors > 0, `${V.id}: 鏡張りの壁がある`);
  assert.ok(bells > 0, `${V.id}: 呼び鈴がある`);
  if (V.doorRate >= 0.9) assert.ok(doors > 0, `${V.id}: 扉がある`);
}

// ---- 反射：鏡張りの壁で、まっすぐの技が跳ね返る。ふつうの壁では止まる ----
{
  // 部屋（x 0〜8・y 0〜20）。右の壁（x = 9）が鏡。斜めに飛んだ技が、鏡で折り返す
  const walk = (x, y) => x >= 0 && x <= 8 && y >= 0 && y <= 20;
  const mirrorAt = (x) => x === 9;
  const noMirror = () => false;
  const shape = { shape: 'line', len: 9 };
  const bounced = reflectArea(shape, 2, 2, 5, 5, walk, mirrorAt);
  const stopped = reflectArea(shape, 2, 2, 5, 5, walk, noMirror);
  assert.ok(bounced.some((t) => t.reflected && t.x < 8 && t.y > 8), '鏡で跳ね返って、向きが変わった');
  assert.ok(bounced.length > stopped.length, '跳ね返ったぶん長く届く');
  assert.ok(stopped.every((t) => t.x <= 8), 'ふつうの壁で止まる');
}

function setup(variantId, floor = 3) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'brothel';
  save.currentRun.brothelOrder = [variantId, ...BROTHEL_FLOORS.map((f) => f.id).filter((id) => id !== variantId)].slice(0, 6);
  Object.assign(save.currentRun.hero, { level: 1000, hpLevel: 1000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(variantId === 'lobby' ? 1 : 2);
  void floor;
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}
const has = (log, kind) => log.some((l) => l.kind === kind);

// ---- ロビー：行商ちゃん（売店）と、お出迎えの列 ----
{
  const t = setup('lobby');
  assert.equal(t.save.currentRun.brothelFloorName, 'お出迎えのロビー');
  assert.ok(t.exp.merchant, 'ロビーには行商ちゃん');
  const greeters = t.exp.units.filter((u) => u.greeter);
  assert.ok(greeters.length >= 3, 'お出迎えの列');
  // 前を向いて通ると、見せつけ
  const g = greeters[0];
  t.exp.map.isWalkable = () => true;
  t.hero.moveTo(g.tx, g.ty + 1);
  t.hero.setDir(0, -1);
  let shown = 0;
  t.c.showOff = () => { shown += 1; };
  t.exp.actEnemy(g, false);
  assert.equal(shown, 1, '前を向いて通ると、見せつけられる');
  const g2 = greeters[1];
  t.hero.moveTo(g2.tx, g2.ty + 1);
  t.hero.setDir(0, 1);   // 背を向ける
  t.exp.actEnemy(g2, false);
  assert.equal(shown, 1, '背を向けると、見せつけは来ない');
  assert.ok(g2.greeterFree, '列を離れて、後ろから来る');
}

// ---- 扉：札どおり。指名待ちは、見とれて濃くなる（得るものは無い） ----
{
  let t = null;
  let d = null;
  for (let i = 0; i < 10 && !d; i++) {
    t = setup('corridor');
    d = t.exp.brothel.doors.find((x) => x.kind === 'nominate');
  }
  assert.ok(d, '指名待ちの扉がある');
  const room = t.exp.map.rooms[d.room];
  assert.ok(t.exp.map.isOpaque(d.x, d.y), '閉じた扉の向こうは見えない');
  const d0 = t.c.expDensity?.() ?? 0;
  t.exp.openRoomDoor(d.x, d.y, true);
  assert.ok(!t.exp.map.isOpaque(d.x, d.y), '開いた');
  assert.ok(t.c.conditions.has('charmed'), '見とれて動けない');
  assert.ok((t.c.expDensity?.() ?? 1) > d0, '経験値が濃くなる');
  assert.ok(t.exp.units.filter((u) => u.kind === 'enemy' && u.tx >= room.x && u.tx < room.x + room.w && u.ty >= room.y && u.ty < room.y + room.h).every((u) => u.lured), '中の子に気づかれる');
  assert.ok(has(t.logs, 'doorNominate'));
}

// ---- 呼び鈴：子が集まる代わりに、MP 回復・チップ・階段の場所 ----
{
  const t = setup('counter');
  const b = t.exp.brothel.bells[0];
  assert.ok(b);
  t.c.hs.mp = 100;
  const gold0 = t.save.currentRun.gold ?? 0;
  t.exp.ringBell(b.x, b.y);
  assert.ok(t.c.hs.mp > 100, 'MP 回復');
  assert.ok((t.save.currentRun.gold ?? 0) > gold0, 'チップ');
  assert.ok(t.exp.stairsRevealed, '階段の場所');
  assert.ok(b.used && !t.exp.ringBell(b.x, b.y), '1 回だけ');
  assert.ok(has(t.logs, 'bellRung'));
  assert.ok(t.exp.merchant, '帳場には行商ちゃん');
}

// ---- 鏡張りの壁：2 回で割れて曇る。弁償代。足りなければ体で払う ----
{
  const t = setup('mirrorHall');
  const map = t.exp.map;
  let k = -1;
  for (let i = 0; i < map.deco.length && k < 0; i++) if (map.deco[i] === DECO.MIRROR && !(t.exp.brothel.grandMirror && i === t.exp.brothel.grandMirror.y * map.w + t.exp.brothel.grandMirror.x)) k = i;
  const x = k % map.w;
  const y = (k - x) / map.w;
  t.save.currentRun.gold = 0;
  const mp0 = t.c.hs.mp;
  t.exp.smashMirror(x, y);
  assert.ok(t.exp.isMirrorPane(x, y), '1 回目はひびだけ');
  assert.ok(has(t.logs, 'mirrorCracked'));
  t.exp.smashMirror(x, y);
  assert.ok(!t.exp.isMirrorPane(x, y), '2 回目で割れて曇る');
  assert.equal(map.tileAt(x, y), TILE.WALL, '壁のまま');
  assert.ok(t.c.hs.mp < mp0, 'お金が無いので、体で払う');
  // 大きな姿見：割ると、階じゅうの鏡が曇る
  const gm = t.exp.brothel.grandMirror;
  assert.ok(gm);
  t.save.currentRun.gold = 99999;
  t.exp.smashMirror(gm.x, gm.y);
  t.exp.smashMirror(gm.x, gm.y);
  assert.ok(![...map.deco].some((d) => d === DECO.MIRROR), 'ぜんぶ曇った');
  assert.ok(t.save.currentRun.gold < 99999, '弁償代');
  assert.ok(has(t.logs, 'grandMirrorBroken'));
}

// ---- 結界が鏡に映る：反対側にもう 1 組。その鏡を割れば消える ----
{
  const t = setup('mirrorHall');
  const map = t.exp.map;
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  // 床だけの 7×7 の場所を探して、主人公の 3 マス上に鏡を 1 枚置く
  let spot = null;
  for (let y = 4; y < map.h - 4 && !spot; y++) {
    for (let x = 4; x < map.w - 4 && !spot; x++) {
      let ok = true;
      for (let dy = -3; dy <= 3 && ok; dy++) for (let dx = -3; dx <= 3 && ok; dx++) if (map.tileAt(x + dx, y + dy) !== TILE.FLOOR || map.decoAt(x + dx, y + dy) !== DECO.NONE) ok = false;
      if (ok) spot = { x, y, mx: x, my: y - 3 };
    }
  }
  assert.ok(spot);
  for (let i = 0; i < map.deco.length; i++) if (map.deco[i] === DECO.MIRROR) map.deco[i] = DECO.NONE;
  t.exp.brothel.grandMirror = null;
  map.tiles[spot.my * map.w + spot.mx] = TILE.WALL;
  map.deco[spot.my * map.w + spot.mx] = DECO.MIRROR;
  t.hero.moveTo(spot.x, spot.y);
  t.exp.refresh();
  const e = t.exp.spawnEnemy('lilacNeko', spot.x + 2, spot.y, 10);
  t.c.castSetup(e, 'teaserBarrier');
  const mirrored = t.exp.barriers.filter((b) => b.mirrorKey != null);
  assert.ok(mirrored.length > 0, '結界が鏡に映った');
  assert.ok(has(t.logs, 'barrierMirrored'));
  const mk = mirrored[0].mirrorKey;
  const mx = mk % map.w;
  const my = (mk - mx) / map.w;
  t.exp.smashMirror(mx, my);
  t.exp.smashMirror(mx, my);
  assert.ok(!t.exp.barriers.some((b) => b.mirrorKey === mk), 'その鏡を割ると、映った結界は消える');
}

// ---- 格子見世：格子の向こうの子は出てこない。格子を壊すと出てくる ----
{
  let t = null;
  let room = null;
  for (let i = 0; i < 12 && room == null; i++) {
    t = setup('lattice');
    const d = t.exp.brothel.doors.find((x) => x.kind === 'lattice');
    if (d && t.exp.units.some((u) => u.caged && u.cageRoom === d.room)) room = d.room;
  }
  assert.ok(room != null, '格子の部屋に子がいる');
  const caged = t.exp.units.find((u) => u.caged && u.cageRoom === room);
  const at = { x: caged.tx, y: caged.ty };
  t.exp.actEnemy(caged, false);
  assert.deepEqual({ x: caged.tx, y: caged.ty }, at, '格子の向こうから出てこない');
  const lat = t.exp.barriers.filter((b) => b.latticeRoom === room);
  assert.ok(lat.length && lat.every((b) => b.hp === 3));
  for (let i = 0; i < 3; i++) t.c.hitBarrier(lat[0].x, lat[0].y);
  assert.ok(!caged.caged && caged.lured, '格子が壊れると出てくる');
}

// ---- 囚われの客の間：冒険者（NPC）が吸われている ----
{
  let t = null;
  let n = 0;
  for (let i = 0; i < 8 && !n; i++) {
    t = setup('captives');
    n = t.exp.units.filter((u) => u.kind === 'adventurer' && u.adv.binders.length).length;
  }
  assert.ok(n > 0, '捕まっている冒険者がいる');
}

// ---- 貴賓室：結界を張る強敵が、指名ナンバーワン（エリート） ----
{
  const t = setup('vipSuite');
  const vip = t.exp.units.find((u) => u.vip);
  assert.ok(vip && vip.elite && vip.name.startsWith('指名No.1'), '指名ナンバーワン');
  assert.ok(B.stages.brothel.strong.guarantee.includes(vip.speciesId));
}

// ---- 湯殿・香の間：館の場 ----
{
  const t = setup('bathhouse');
  assert.ok(t.exp.hazards.some((h) => h.kind === 'zone' && h.zone === 'wet'));
  const u = setup('incense');
  assert.ok(u.exp.hazards.some((h) => h.kind === 'zone' && h.zone === 'mist'));
}

// ---- お代：果てるたびに、持っているお金の 25% ----
{
  const t = setup('banquet');
  t.save.currentRun.gold = 400;
  t.c.brothelClimaxFee();
  assert.equal(t.save.currentRun.gold, 300);
  assert.ok(has(t.logs, 'climaxFee'));
}

// ---- 反射する技は、大娼館では予告マスも跳ね返った形 ----
assert.ok(['straightKiss', 'heartHandBeam', 'fingerLickTease'].every((id) => ['line', 'cone'].includes(SKILL_DEFS[id].area?.shape)));
void BROTHEL_BY_ID;

console.log('brothel: ok');
