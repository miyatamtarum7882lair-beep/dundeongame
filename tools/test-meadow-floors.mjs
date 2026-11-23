// 2026-11-23：ステージ 2 だけの特別な階（姫のお茶会・収穫祭・夕暮れの野ばら）・おひめさまは口・ほかのエリアの子が 1 割
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { DECO, TILE } from '../src/dungeon/generate.js';
import { bfsDistances } from '../src/dungeon/gridMath.js';
import { pickFloorTheme } from '../src/data/floorThemes.js';
import { charmAttrsOf } from '../src/data/charmAttrs.js';
import { SKILL_DEFS } from '../src/data/skills.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { spawnWeightsFor } from '../src/data/stages.js';

function enter(themeId, stageId = 'meadow', floor = 2) {
  const save = createDefaultSave();
  save.currentRun.stageId = stageId;
  save.currentRun.seed = 1 + Math.floor(Math.random() * 1e9);
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: themeId };
  freshDreamHero(save);
  save.currentRun.hero.level = 5000;
  const exp = new Exploration(B, save);
  exp.startFloor(floor);
  return { save, exp, c: exp.combat };
}
const later0 = (c) => { c.later = (_s, fn) => fn(); };

// ---- どのステージで起きるか ----
{
  const seen = { meadow: new Set(), dungeon: new Set() };
  for (let i = 0; i < 2000; i++) {
    for (const st of ['meadow', 'dungeon']) {
      const t = pickFloorTheme(3, B, Math.random, null, st);
      if (t) seen[st].add(t.id);
    }
  }
  for (const id of ['teaParty', 'harvestFest', 'duskRoses']) {
    assert.ok(seen.meadow.has(id), `${id} はステージ 2 で起きる`);
    assert.ok(!seen.dungeon.has(id), `${id} はステージ 1 では起きない`);
  }
  assert.ok(!seen.meadow.has('maidManor'), 'ステージ 2 にメイド屋敷は無い');
  assert.ok(!seen.meadow.has('darkness'), 'ステージ 2 は暗闇の代わりに夕暮れ');
  assert.ok(seen.dungeon.has('darkness'), 'ステージ 1 は暗闇のまま');
}

// ---- 姫のお茶会 ----
{
  let ok = 0;
  for (let i = 0; i < 8; i++) {
    const { exp, c } = enter('teaParty');
    later0(c);
    const T = c.teaTable;
    if (!T) continue;
    ok += 1;
    const map = exp.map;
    assert.equal(map.deco[T.y * map.w + T.x], DECO.TABLE, '席がある');
    assert.equal(map.isWalkable(T.x, T.y), false, '席は通れない');
    assert.equal(map.isOpaque(T.x, T.y), false, '席の向こうは見える');
    const dist = bfsDistances(map.w, map.h, (x, y) => map.isWalkable(x, y), exp.hero.tx, exp.hero.ty);
    assert.ok(dist[map.stairs.y * map.w + map.stairs.x] > 0, '階段へ行ける');
    const seated = exp.units.filter((u) => u.teaSeat);
    assert.ok(seated.length >= 2, '席に座っている子がいる');
    assert.ok(seated.some((u) => u.teaHost && u.speciesId === 'princess'), '主は姫の分身');
    // 遠いあいだは、座って動かない
    const host = seated.find((u) => u.teaHost);
    const far = Math.max(Math.abs(exp.hero.tx - T.x), Math.abs(exp.hero.ty - T.y)) > B.floorThemes.themes.teaParty.wakeR;
    if (far && host.hp >= host.maxHp) assert.equal(c.teaSeated(host), true, `座って待っている（hp ${host.hp}/${host.maxHp}）`);
    // 席のそばへ：お茶うけで吸われる
    const spot = [[-2, 0], [2, 0], [0, -2], [0, 2], [-2, -2], [2, 2]].map(([dx, dy]) => ({ x: T.x + dx, y: T.y + dy })).find((p) => map.isWalkable(p.x, p.y) && !exp.unitAt(p.x, p.y));
    if (!spot) continue;
    exp.hero.moveTo(spot.x, spot.y);
    const e0 = c.hs.exp;
    const lv0 = c.hs.level;
    const ex0 = seated.map((u) => u.exp + u.level * 1e9);
    c.teaTurn();
    assert.ok(c.hs.level < lv0 || c.hs.exp < e0, 'お茶うけで、経験値を吸われた');
    assert.ok(seated.some((u, k) => u.exp + u.level * 1e9 > ex0[k]), '席の子が育った');
    assert.equal(c.teaSeated(host), false, '主人公が来たので、立ち上がる');
  }
  assert.ok(ok >= 5, `たいてい席が置ける（${ok}/8）`);
}

// ---- 収穫祭 ----
{
  const { exp, c } = enter('harvestFest');
  later0(c);
  const girls = exp.units.filter((u) => u.kind === 'enemy' && u.hp > 0).slice(0, 2);
  assert.equal(girls.length, 2);
  const [a, b] = girls;
  const m0 = c.girlUnitMul(a);
  c.harvestTrack(a, 100);
  assert.equal(a.harvestCrown, true, 'いちばん搾った子が、女王');
  assert.ok(c.girlUnitMul(a) > m0, '女王は、吸う量が多い');
  c.harvestTrack(b, 300);
  assert.equal(b.harvestCrown, true, '王冠が移る');
  assert.ok(!a.harvestCrown);
  // 吸われると数える（gainDrainExperience から）
  const before = c.harvestFest.by.get(a) ?? 0;
  c.gainDrainExperience(a, 50, { fromHero: false, shown: 999 });
  assert.equal(c.harvestFest.by.get(a), before + 999, '吸われた量（見せる数）を数える');
  // 鐘：みんな集まる
  for (const u of exp.units) u.lured = false;
  c.harvestFest.bellAt = exp.turnCount;
  { const s0 = exp.freeNear(exp.hero.tx, exp.hero.ty); b.moveTo(s0.x, s0.y); }   // 近くに 1 人（敵の場所はくじ）
  c.harvestTurn();
  assert.ok(exp.units.some((u) => u.kind === 'enemy' && u.lured), '鐘で集まってくる');
  // 結果：女王は次の階まで追ってくる
  const queen = c.harvestFest.queen;
  c.floorExit();
  exp.rememberPursuer();
  assert.equal(exp.save.currentRun.pursuer?.speciesId, queen.speciesId, '女王が追ってくる');
  assert.equal(c.harvestFest, null);
}

// ---- 夕暮れの野ばら ----
{
  const { exp, c } = enter('duskRoses');
  const base = exp.map.dcfg.fovRadius;
  assert.equal(exp.map.duskR, base, 'はじめは、ふだんの視界');
  exp.turnCount = exp.floorStartTurn + B.floorThemes.themes.duskRoses.turns;
  c.floorTurn();
  assert.equal(exp.map.duskR, B.floorThemes.themes.duskRoses.minFov, '日が沈むと、狭い');
  assert.ok(c.duskFlowerMul() > 2, '野ばらの香りが濃い');
  // ほかの階では、狭くならない
  const o = enter('edgeCorridor');
  assert.equal(o.exp.map.duskR ?? null, null);
}

// ---- おひめさま：口がチャームポイント。拘束も口 ----
{
  assert.deepEqual(charmAttrsOf('princess'), ['mouth']);
  for (const id of ENEMIES_BY_ID.princess.bindSkills) assert.equal(SKILL_DEFS[id].attr, 'mouth', `${id} は口`);
}

// ---- ほかのエリアの子が、1 割ぐらい ----
{
  const p = createDefaultSave().persistent;
  for (const [st, own] of [['meadow', 2], ['dungeon', 1]]) {
    const w = spawnWeightsFor(p, B, st);
    let tot = 0;
    let other = 0;
    for (const [k, v] of Object.entries(w)) {
      tot += v;
      if ((ENEMIES_BY_ID[k]?.stage ?? 1) !== own) other += v;
    }
    assert.ok(Math.abs(other / tot - B.dungeon.guestShare) < 0.01, `${st}：ほかのエリアの子は ${(100 * other / tot).toFixed(1)}%`);
  }
  assert.equal(spawnWeightsFor(p, B, 'dungeon').princess, 0, 'ボスは迷いこまない');
}
console.log('meadow floors: ok');
