// File: tools/test-shore-bloom.mjs
// 水の都の「岸の子」と、花の近道（2026-12-30。docs/new-girls-3/water-city.md・battle/combatShoreBloom.js・dungeon/shoreGirls.js）
//   2026-12-31 作り直し：水ぎわまで来ると、花びらの道だけが渡る（蜜室は開かない）・道を水のまん中まで来ると、かならずつぼみ・足もとを中心に咲く
//   引き返せば咲かない・花から出れば、道だけに戻る・渡れば、道は沈んで、もとの水に・倒せば、橋として残る
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';
import { bfsDistances, chebyshev } from '../src/dungeon/gridMath.js';
import { LAGOON_SHORE, LAGOON_BRIDGE, SHORE_WORDS, canShore, flowerOf } from '../src/data/lagoonCast.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { surveyPath, petalPathAt } from '../src/dungeon/petalPath.js';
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
  /** 水のまん中から k 歩ぶん手前（道の上） */
  t.mid = (k = 1) => t.goto(t.S.cx - t.fwd.x * k, t.S.cy - t.fwd.y * k);
  t.path = () => { t.goto(t.near.x, t.near.y); t.plan(); const P = t.c.shorePathOf(t.e); assert.ok(P, '花びらの道が渡る'); return P; };
  t.open = () => { if (!t.c.shorePathOf(t.e)) t.path(); t.mid(); const it = t.plan(); assert.equal(it?.kind, 'domain', 'つぼみが浮かぶ'); t.e.domainPromise = it.area; const z = t.c.girlDomainOpen(t.e); assert.ok(z?.shore, '花が咲く'); return z; };
  return t;
}

// ---- 花びらの道：水ぎわまで来ると渡る。まだ蜜室は開かない。その子は、持ち場で手まねき ----
for (const terrain of TERR) for (let i = 0; i < 3; i++) {
  const t = scene(terrain, i), tag = `${terrain}・${i + 1} 本目`, before = snap(t.map), around = steps(t.map, t.near, t.far);
  const at = (k) => ({ x: t.S.cx - t.fwd.x * k, y: t.S.cy - t.fwd.y * k }), away = at(C.near + 1);
  if (t.map.isWalkable(away.x, away.y) && t.isle(away.x, away.y) === t.S.isle) { t.goto(away.x, away.y); t.plan(); assert.ok(!t.c.shorePathOf(t.e), `${tag}：遠くでは、まだ渡さない`); }
  t.goto(t.near.x, t.near.y);
  always(() => {
    const it = t.plan(), P = t.c.shorePathOf(t.e);
    assert.ok(P, `${tag}：水ぎわまで来ると、道が渡る`);
    assert.notEqual(it?.kind, 'domain', `${tag}：岸に立っただけでは、蜜室は開かない`);
    assert.equal(P.on.size, P.len * 3, `${tag}：幅 3 の道（${P.on.size} マス・水路の幅 ${P.len}）`);
    assert.ok(P.flowers.length >= 2 && P.flowers.every((q) => q.species === t.e.speciesId), '小さな花が並ぶ');
    for (const k of P.on) assert.ok(t.map.tiles[k] === TILE.FLOOR && t.map.deco[k] === DECO.PETALBR && !t.map.district.isleOf[k], '水のマスだけが、道になる');
    const across = steps(t.map, t.near, t.far);
    assert.ok(across <= 11 && across < around, `${tag}：道なら ${across} 歩・橋なら ${around} 歩`);
    // 持ち場から動かない（迎えに出ると、花から離せてしまう）
    if (chebyshev(t.e.tx, t.e.ty, t.hero.tx, t.hero.ty) > 1) { t.turn(); assert.deepEqual([t.e.tx, t.e.ty], [t.S.x, t.S.y], `${tag}：持ち場で、手まねき`); }
    // 道の上へ：まん中から mid マスの所で、くじに外れても、かならずつぼみ。どちらの岸から来ても
    for (const k of [C.mid, 1, 0, -1]) {
      t.goto(at(k).x, at(k).y);
      if (!petalPathAt(t.map, t.hero.tx, t.hero.ty) || (k < 0 && !t.map.isVisible(t.e.tx, t.e.ty))) continue;   // 渡りきるころは、水ぎわの植えこみの陰に入ることがある（予告は、見えている子だけ）
      const bud = t.plan();
      assert.equal(bud?.kind, 'domain', `${tag}：まん中まで ${k} 歩で、つぼみ`);
      assert.deepEqual([bud.area.cx, bud.area.cy], [t.S.cx, t.S.cy], '開く所は、水路のまん中');
    }
  }, 0.999);
  t.goto(t.near.x, t.near.y);
  t.e.hp -= 1; t.plan();
  assert.ok(!t.c.shoreHolds(t.e), '叩かれたら、だまっていない');
  // 遠くへ行くと、道は沈む。もとの水に戻る
  t.goto(t.map.start.x, t.map.start.y);
  if (t.isle(t.hero.tx, t.hero.ty) !== t.S.isle || chebyshev(t.S.cx, t.S.cy, t.hero.tx, t.hero.ty) > C.stay) {
    for (let k = 0; k <= C.wait + 1; k++) { t.exp.turnCount += 1; t.plan(); }
    assert.ok(!t.c.shorePathOf(t.e), `${tag}：道が沈む`);
    assert.equal(snap(t.map), before, `${tag}：もとの水に戻る`);
  }
}

// ---- 花：主人公の足もとを中心に咲く。引き返した人には、咲かない ----
for (const terrain of TERR) {
  const t = scene(terrain, 1);
  t.path(); t.mid(C.mid);
  if (!petalPathAt(t.map, t.hero.tx, t.hero.ty)) t.mid(1);
  assert.equal(t.plan()?.kind, 'domain');
  t.goto(t.near.x, t.near.y);
  t.c.domainIntentAct(t.e);
  assert.ok(!t.c.liveDomains().length && t.c.shorePathOf(t.e), `${terrain}：岸へ引き返すと、咲かない。道は、そのまま`);
  t.mid(1); const it = t.plan();
  assert.equal(it?.kind, 'domain', 'また乗れば、またつぼみ');
  t.e.domainPromise = it.area;
  const z = t.c.girlDomainOpen(t.e);
  t.exp.refresh();
  assert.ok(z?.shore && chebyshev(z.cx, z.cy, t.hero.tx, t.hero.ty) <= C.mid, `${terrain}：まん中に、主人公がいる`);
  assert.equal(t.c.domainLive(), z, `${terrain}：咲いた時から、効き目の中`);
}

// ---- 花から出ると、fold ターンで閉じて、道だけに戻る。again ターンは、咲かない（そのまま渡れる）。渡ると、道も沈む。追ってこない ----
for (const terrain of TERR) {
  const t = scene(terrain, 1), before = snap(t.map), P = t.path(), laid = snap(t.map), z = t.open();
  assert.ok(z.rode, '花の上にいる');
  t.goto(t.near.x - t.fwd.x, t.near.y - t.fwd.y);
  if (!t.map.isWalkable(t.hero.tx, t.hero.ty)) continue;
  assert.ok(t.c.domainVeiled(t.e), '外からの攻撃は、効きにくい');
  let n = 0;
  while (z.live && n < 12) { t.turn(); n += 1; }
  assert.ok(n <= C.fold + 1, `${terrain}：花の外へ出て、${n} ターンで閉じる`);
  assert.ok(P.live && snap(t.map) === laid, `${terrain}：道だけに戻る`);
  assert.equal(t.isle(t.e.tx, t.e.ty), t.S.isle, `${terrain}：自分の島にもどっている`);
  t.mid(1);
  assert.notEqual(t.plan()?.kind, 'domain', 'つづけては、咲かない');
  t.goto(t.far.x + t.fwd.x * 2, t.far.y + t.fwd.y * 2);
  if (!t.map.isWalkable(t.hero.tx, t.hero.ty)) t.goto(t.far.x, t.far.y);
  for (n = 0; P.live && n < 12; n++) { t.turn(); t.plan(); assert.equal(t.isle(t.e.tx, t.e.ty), t.S.isle, `${terrain}：向こう岸へは、上がらない`); }
  assert.ok(n <= C.wait + 1, `${terrain}：渡って ${n} ターンで、道が沈む`);
  assert.equal(snap(t.map), before, `${terrain}：もとの水に戻る`);
  assert.ok(chebyshev(t.e.tx, t.e.ty, t.S.x, t.S.y) <= 3, '持ち場へもどる');
}

// ---- 道の上にいるあいだは、沈まない。倒した子の道は、橋として残る。クリックで歩くときは、勝手に入らない ----
{
  const t = scene('lilyGarden', 0), P = t.path();
  const [i] = P.on, x = i % t.map.w, y = Math.floor(i / t.map.w);
  assert.equal(t.exp.walkHazardAt(x, y), '花びらの道');
  assert.ok(t.exp.hazardTiles().some(([a, b]) => a === x && b === y));
  t.mid(0);
  t.e.domainCd = Infinity;   // つぼみは出さない
  for (let k = 0; k < 12; k++) { t.exp.turnCount += 1; t.plan(); assert.ok(P.live, '乗っているあいだは、沈まない'); }
  t.e.hp = 0; t.exp.units = t.exp.units.filter((u) => u !== t.e);
  t.goto(t.map.start.x, t.map.start.y);
  for (let k = 0; k < 12; k++) { t.exp.turnCount += 1; t.c.planIntents(); }
  assert.ok(P.live && P.kept && steps(t.map, t.near, t.far) <= 11, '倒すと、道が残る');
  assert.equal(t.exp.walkHazardAt(x, y), null, '残った道は、ふつうの床');
}

// ---- 花の上で倒す：花は、橋になって残る。閉じたときに、花の上にいた人は、岸か橋の上にいる ----
{
  const t = scene('fountainCourt', 0);
  t.goto(t.near.x, t.near.y);
  const around = steps(t.map, t.near, t.far), z = t.open();
  t.goto(t.S.cx + 2, t.S.cy + 1);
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
  const t = scene('canalRow', 0), P = t.path();
  t.mid(1);
  assert.equal(t.plan()?.kind, 'domain');
  t.e.intentBroken = true;
  t.c.domainIntentAct(t.e);
  t.e.intentBroken = false;
  assert.equal(t.c.liveDomains().length, 0, '叩くと、咲かない');
  assert.ok(P.live, '道は残る：そのまま渡れる');
  assert.notEqual(t.plan()?.kind, 'domain', 'すぐには、また咲かせない');
  t.exp.turnCount += C.again + B.girlDomain.retry;
  assert.equal(t.plan()?.kind, 'domain', 'しばらくすると、また咲かせる');
}

// ---- つぎの水路：前の花が開いていても、次の子の道に乗れば、そちらが咲く（待たせない） ----
{
  const u = start('moonPalace', seed0), girls = u.exp.units.filter((x) => x.shore).sort((a, b) => a.shore.isle - b.shore.isle).slice(0, 2);
  u.exp.units = u.exp.units.filter((x) => x === u.hero || girls.includes(x));
  const go = (e, k) => { const S = e.shore, n = u.map.district.north, s = n ? Math.sign(S.cy - S.y) : Math.sign(S.cx - S.x); u.hero.moveTo(n ? S.cx : S.cx - s * k, n ? S.cy - s * k : S.cy); u.exp.refresh(); u.exp.turnCount += 1; u.c.planIntents(); };
  go(girls[0], 4); go(girls[0], 1);
  girls[0].domainPromise = girls[0].intent.area;
  const z = u.c.girlDomainOpen(girls[0]);
  assert.ok(z);
  go(girls[1], 4);
  assert.ok(u.c.shorePathOf(girls[1]), '次の道は、前の花が開いていても渡る');
  go(girls[1], 1);
  assert.ok(!z.live, '前の花は、閉じる');
  assert.equal(girls[1].intent?.kind, 'domain', '次のつぼみが、すぐ浮かぶ');
}

// ---- ほかのステージでは、何も変わらない ----
{
  const t = onFloor('meadow', 1, 'peonyFox', 3);
  assert.equal(t.c.bloomCfg(), null);
  assert.equal(t.c.shorePlanStart(), null);
  assert.ok(!t.map.petalBridges && !t.map.petalPaths);
  t.c.shorePaths();
  assert.equal(surveyPath(t.map, { x: 1, y: 1, cx: 5, cy: 5 }), null);
}
console.log('OK test-shore-bloom');
