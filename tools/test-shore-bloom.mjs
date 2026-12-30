// File: tools/test-shore-bloom.mjs
// 水の都の「岸の子」と、花の近道（2026-12-30。docs/new-girls-3/water-city.md・battle/combatShoreBloom.js・dungeon/shoreGirls.js）
//   水ぎわまで来れば、かならずつぼみ（それまでは、迎えに出ない）・咲いた花は、入るまで待っている・まっすぐ渡れる・渡ると、追わずに閉じて、自分の島へもどる・倒すと、花が橋になって残る・叩けば止まる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { bfsDistances, chebyshev } from '../src/dungeon/gridMath.js';
import { LAGOON_SHORE, LAGOON_BRIDGE, SHORE_WORDS, canShore, flowerOf } from '../src/data/lagoonCast.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { always, onFloor } from './domain-fixture.mjs';
import { Exploration } from '../src/dungeon/exploration.js';
import { createDefaultSave } from '../src/data/saveSchema.js';

const SC = B.stages.lagoon, C = SC.bloom, TERR = [...Object.keys(SC.terrains), SC.lastTerrain];
const steps = (m, a, b) => bfsDistances(m.w, m.h, (x, y) => m.isWalkable(x, y), a.x, a.y)[b.y * m.w + b.x];
const snap = (m) => `${[...m.tiles]}|${[...m.deco]}`;

// ---- 顔ぶれ：岸の子は、渡れる蜜室の子だけ ----
for (const id of LAGOON_SHORE) { assert.ok(ENEMIES_BY_ID[id] && canShore(id), `${id}：岸の子に選べる蜜室`); assert.ok(flowerOf(id).name, `${id}：花がある`); }
for (const id of LAGOON_BRIDGE) assert.ok(ENEMIES_BY_ID[id] && !LAGOON_SHORE.includes(id), `${id}：橋の子`);
for (const [k, l] of Object.entries(SHORE_WORDS)) assert.ok(l.length && l.every((t) => t.length <= 44), `${k}：ひとことは短く`);

// ---- 実際の階：水路ごとに 1 人。待たせも、帰しもしない ----
/** 区画を指定して、階を始める */
function start(terrain, seed) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'lagoon';
  save.currentRun.seed = seed;
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save), last = terrain === SC.lastTerrain;
  if (!last) save.currentRun.nextTerrain = terrain;
  exp.startFloor(last ? SC.dungeon.floorsPerDungeon : 2);
  exp.combat.later = (_s, fn) => fn();
  return { save, exp, c: exp.combat, map: exp.map, hero: exp.hero };
}
const seed0 = 1 + Math.floor(Math.random() * 1e6);
for (const [k, terrain] of TERR.entries()) {
  const t = start(terrain, seed0 + k * 101), girls = t.exp.units.filter((u) => u.shore);
  assert.equal(t.map.terrain, terrain);
  assert.equal(girls.length, t.map.district.shores.length, `${terrain}：岸の子が、水路の数だけいる`);
  assert.equal(new Set(girls.map((g) => g.speciesId)).size, girls.length, `${terrain}：岸の子は、みんなちがう子`);
  for (const g of girls) assert.ok(chebyshev(g.tx, g.ty, g.shore.cx, g.shore.cy) <= B.girlDomain.r, `${terrain}：花のとどく所に立っている`);
}

/** 岸の子 1 人だけの場面。i：何本目の水路か */
function scene(terrain = 'lilyGarden', i = 0, seed = seed0) {
  const t = start(terrain, seed), { exp, map, hero } = t;
  t.e = exp.units.filter((u) => u.shore).sort((a, b) => a.shore.isle - b.shore.isle)[i];
  exp.units = exp.units.filter((u) => u === hero || u === t.e);
  Object.assign(exp, { pickups: [], floorTraps: [], traps: [], hazards: [], waveQueue: [] });
  t.S = t.e.shore;
  // 進む向き：岸の子の島から、向こう岸へ
  const d = { x: Math.sign(t.S.cx - t.S.x), y: Math.sign(t.S.cy - t.S.y) }, lat = map.district.north;
  t.fwd = lat ? { x: 0, y: d.y } : { x: d.x, y: 0 };
  const isle = (x, y) => map.district.isleOf[y * map.w + x];
  t.isle = isle;
  t.goto = (x, y) => { hero.moveTo(x, y); hero.fromX = x; hero.fromY = y; exp.refresh(); };
  /** 水路のまん中の列で、岸の子から near マスの、手前の島の床 */
  t.near = { x: t.S.cx - t.fwd.x * 4, y: t.S.cy - t.fwd.y * 4 };
  t.far = { x: t.S.cx + t.fwd.x * 5, y: t.S.cy + t.fwd.y * 5 };
  while (isle(t.far.x, t.far.y) !== t.S.isle + 1) { t.far.x += t.fwd.x; t.far.y += t.fwd.y; assert.ok(map.inBounds(t.far.x, t.far.y)); }
  t.plan = () => { t.e.intent = null; t.c.planIntents(); return t.e.intent; };
  t.turn = () => { exp.turnCount += 1; exp.heroDist = bfsDistances(map.w, map.h, exp.walk, hero.tx, hero.ty); exp.actEnemy(t.e, false); for (const d of [...t.c.terrain()]) if (d.real) t.c.domainTurn(d, false); exp.refresh(); };
  t.open = () => { const it = t.plan(); assert.equal(it?.kind, 'domain', 'つぼみが浮かぶ'); t.e.domainPromise = it.area; const z = t.c.girlDomainOpen(t.e); assert.ok(z?.shore, '花が咲く'); return z; };
  return t;
}

// ---- つぼみ：くじに外れても（chance に関係なく）、花の咲く 9×9 マスに入ったら、かならず。その手前では出ない・その子も迎えに出ない ----
for (const terrain of TERR) for (let i = 0; i < 3; i++) {
  const t = scene(terrain, i);
  t.goto(t.near.x, t.near.y);
  assert.equal(chebyshev(t.S.cx, t.S.cy, t.hero.tx, t.hero.ty), B.girlDomain.r, 'いちばん手前の、花の咲くマス');
  always(() => {
    const it = t.plan();
    assert.equal(it?.kind, 'domain', `${terrain}・${i + 1} 本目：くじに外れても、つぼみが浮かぶ`);
    assert.deepEqual([it.area.cx, it.area.cy], [t.S.cx, t.S.cy], '開く所は、水路のまん中');
    assert.ok(/花の道/.test(it.sub));
  }, 0.999);
  t.goto(t.far.x, t.far.y);
  assert.notEqual(t.plan()?.kind, 'domain', '水の向こうの人には、咲かせない');
  // 1 マスでも手前なら、出ない。その子は、持ち場で待っている（前は、迎えに出てきて、花から離せた）
  const back = [...Array(12)].map((_, k) => ({ x: t.near.x - t.fwd.x * (1 + k), y: t.near.y - t.fwd.y * (1 + k) })).filter((p) => t.map.isWalkable(p.x, p.y) && t.isle(p.x, p.y) === t.S.isle && chebyshev(p.x, p.y, t.e.tx, t.e.ty) > 1);
  for (const p of back) {
    t.goto(p.x, p.y);
    assert.notEqual(t.plan()?.kind, 'domain', `${terrain}・${i + 1} 本目：まだ水ぎわではない`);
    t.turn();
    assert.deepEqual([t.e.tx, t.e.ty], [t.S.x, t.S.y], '持ち場で、手まねき');
  }
  if (back.length) { t.e.hp -= 1; assert.ok(!t.c.shoreAct(t.e), '遠くから叩かれたら、だまっていない'); }
}

// ---- 咲いた花は、入るまで待っている：岸で引き返しても、誘い出そうとしても、消えない ----
for (const terrain of TERR) {
  const t = scene(terrain, 1);
  t.goto(t.near.x, t.near.y);
  const z = t.open(), out = { x: t.near.x - t.fwd.x, y: t.near.y - t.fwd.y };
  if (!t.map.isWalkable(out.x, out.y)) continue;
  t.goto(out.x, out.y);
  for (let k = 0; k < 14; k++) { t.c.bound = null; t.turn(); assert.ok(z.live && chebyshev(z.cx, z.cy, t.e.tx, t.e.ty) <= z.r, `${terrain}：${k + 1} ターンたっても、咲いたまま・その子も中`); t.goto(out.x, out.y); }
  assert.ok(t.c.domainVeiled(t.e), '外からの攻撃は、効きにくい');
}

// ---- 渡る：手前から向こう岸まで、花を通れば近い。渡って wait ターンで閉じ、追ってこない ----
for (const terrain of TERR) {
  const t = scene(terrain, 1), before = snap(t.map);
  t.goto(t.near.x, t.near.y);
  const around = steps(t.map, t.near, t.far), z = t.open(), across = steps(t.map, t.near, t.far);
  assert.ok(across <= 11 && across < around, `${terrain}：花なら ${across} 歩・橋なら ${around} 歩`);
  t.goto(t.S.cx, t.S.cy);
  if (!t.map.isWalkable(t.S.cx, t.S.cy)) continue;
  t.turn();
  assert.ok(z.live);
  assert.ok(z.rode, '花に乗った');
  t.goto(t.far.x + t.fwd.x * 2, t.far.y + t.fwd.y * 2);
  let n = 0;
  while (z.live && n < 12) { t.turn(); n += 1; assert.notEqual(t.isle(t.e.tx, t.e.ty), t.S.isle + 1, `${terrain}：岸の子は、向こう岸へ上がらない`); }
  assert.ok(n <= C.wait + 1, `${terrain}：渡って ${n} ターンで閉じる`);
  assert.equal(snap(t.map), before, `${terrain}：もとの水に戻る`);
  assert.equal(t.isle(t.e.tx, t.e.ty), t.S.isle, `${terrain}：自分の島にもどっている`);
  for (let k = 0; k < 6; k++) { t.turn(); assert.equal(t.isle(t.e.tx, t.e.ty), t.S.isle, '橋にも乗らない'); }
  assert.ok(chebyshev(t.e.tx, t.e.ty, t.S.x, t.S.y) <= 3, '持ち場へもどる');
}

// ---- 花の上で倒す：花は、橋になって残る。閉じたときに、花の上にいた人は、岸か橋の上にいる ----
{
  const t = scene('fountainCourt', 0);
  t.goto(t.near.x, t.near.y);
  const around = steps(t.map, t.near, t.far), z = t.open();
  t.goto(t.S.cx, t.S.cy);
  t.c.girlDomainOnKill(t.e);
  t.e.hp = 0;
  t.exp.units = t.exp.units.filter((u) => u !== t.e);
  t.exp.refresh();
  assert.ok(!z.live && z.kept, '蜜室は閉じる');
  const left = [...t.map.deco].filter((d) => d === DECO.PETALBR).length;
  assert.ok(left >= 30, `水の上だった床が、花の橋として残る（${left} マス）`);
  assert.ok(t.map.isWalkable(t.hero.tx, t.hero.ty), '主人公は、花の橋の上のまま');
  assert.ok(steps(t.map, t.near, t.far) < around && steps(t.map, t.near, t.far) <= 11, '倒したあとも、まっすぐ渡れる');
  assert.ok(![...t.map.deco].some((d) => d === DECO.DOMAIN || d === DECO.DOMPROP), '蜜室の床や置き物は、残らない');
  assert.equal(t.map.petalBridges.length, 1);
}

// ---- 花の上にいるときに閉じた：水に落ちず、岸へ ----
{
  const t = scene('boatInn', 0);
  t.goto(t.near.x, t.near.y);
  const z = t.open();
  t.goto(t.S.cx, t.S.cy);
  z.ending = true; z.why = 'left';
  t.exp.refresh();
  assert.ok(!z.live && t.map.isWalkable(t.hero.tx, t.hero.ty) && t.map.tileAt(t.hero.tx, t.hero.ty) !== TILE.WALL, '岸に上がっている');
  assert.ok(steps(t.map, { x: t.hero.tx, y: t.hero.ty }, t.map.stairs) >= 0, '出口まで行ける');
}

// ---- つぼみを叩く：咲かない。again ターンは、また咲かせない ----
{
  const t = scene('canalRow', 0);
  t.goto(t.near.x, t.near.y);
  assert.equal(t.plan()?.kind, 'domain');
  t.e.intentBroken = true;
  t.c.domainIntentAct(t.e);
  t.e.intentBroken = false;
  assert.equal(t.c.liveDomains().length, 0, '叩くと、咲かない');
  assert.notEqual(t.plan()?.kind, 'domain', 'すぐには、また咲かせない');
  t.exp.turnCount += C.again + B.girlDomain.retry;
  assert.equal(t.plan()?.kind, 'domain', 'しばらくすると、また咲かせる');
}

// ---- つぎの水路：前の花が開いていても、次の子に近づけば、そちらが咲く（待たせない） ----
{
  const t = scene('moonPalace', 0);
  const u = start('moonPalace', seed0), girls = u.exp.units.filter((x) => x.shore).sort((a, b) => a.shore.isle - b.shore.isle);
  u.exp.units = u.exp.units.filter((x) => x === u.hero || girls.slice(0, 2).includes(x));
  const go = (x, y) => { u.hero.moveTo(x, y); u.exp.refresh(); };
  go(t.near.x, t.near.y);
  u.c.planIntents();
  girls[0].domainPromise = girls[0].intent.area;
  const z = u.c.girlDomainOpen(girls[0]);
  assert.ok(z);
  const S2 = girls[1].shore;
  go(S2.cx - t.fwd.x * 4, S2.cy - t.fwd.y * 4);
  u.exp.turnCount += 1;
  u.c.planIntents();
  assert.ok(!z.live, '前の花は、閉じる');
  assert.equal(girls[1].intent?.kind, 'domain', '次のつぼみが、すぐ浮かぶ');
}

// ---- ほかのステージでは、何も変わらない ----
{
  const t = onFloor('meadow', 1, 'peonyFox', 3);
  assert.equal(t.c.bloomCfg(), null);
  assert.equal(t.c.shorePlanStart(), null);
  assert.ok(!t.map.petalBridges);
}
console.log('OK test-shore-bloom');
