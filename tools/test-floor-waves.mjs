// File: tools/test-floor-waves.mjs
// 2026-12-04：ハメの緩和
//   余韻の守り（combat.afterglowShield）：余韻のあいだは、我慢・経験値を吸われず、こぼれない
//   敵を段階的に出す（dungeon/floorWaves.js）・屋敷（ステージ 4）は階段が早く分かり、長居の締めつけと強敵が遅い
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createBasicHeroSave } from './hero-baseline.mjs';
import { freshDreamHero } from '../src/core/storage.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { tickFloorWaves, floorWaveCfg } from '../src/dungeon/floorWaves.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

function enter(stageId = 'dungeon', seed = 12345) {
  const save = createBasicHeroSave();
  save.currentRun.seed = seed;
  save.currentRun.stageId = stageId;
  save.persistent.debugSettings = { ...(save.persistent.debugSettings ?? {}), floorTheme: null };
  freshDreamHero(save);
  const exp = new Exploration(B, save);
  withRandom(0.999, () => exp.startFloor(1));
  exp.combat.on('later', ({ fn }) => fn());
  const logs = [];
  exp.combat.on('log', (kind, p) => logs.push({ kind, p }));
  return { save, exp, c: exp.combat, hero: exp.hero, logs };
}
const enemies = (t) => t.exp.units.filter((u) => u.kind === 'enemy');

// ---- 余韻の守り ----
{
  const t = enter();
  const c = t.c;
  c.hs.exp = 10 ** 9;
  assert.ok(c.drainHeroExp(0.3).lost > 0, 'ふだんは吸われる');
  c.climax.afterglowLeft = 3;
  assert.ok(c.afterglowShield(), '余韻：守られている');
  assert.equal(c.afterglowCut(100), 0, '我慢は減らない');
  assert.equal(c.drainHeroExp(0.3).lost, 0, '経験値も吸われない');
  assert.equal(c.spillFrom(null, 3, { near: true }), 0, 'こぼれない');
  assert.ok(c.climax.blocksBinding(), '拘束もされない（前から）');
  c.limitBypass = true;
  assert.ok(!c.afterglowShield(), '自分から受けたもの（おねだり・イベント）は守らない');
  c.limitBypass = false;
  c.climax.afterglowLeft = 0;
  assert.ok(!c.afterglowShield(), '余韻が切れたら、ふつう');
}

// ---- 敵を段階的に出す ----
{
  // ステージ 1 は 1 階に 2〜4 人なので、待たせる子がいない。人数の多い草原で確かめる（2026-12-28）
  const Wm = floorWaveCfg(enter('meadow', 1).exp);
  assert.ok(Wm?.enabled);
  let held = 0;
  let total = 0;
  for (let s = 1; s <= 8; s++) {
    const t = enter('meadow', s * 7919);
    held += t.exp.waveQueue.length;
    const here = t.exp.waveQueue.length + enemies(t).length;   // この階の人数
    total += here;
    assert.ok(enemies(t).length >= Math.min(Wm.minStart, here), '最初から少しはいる');
  }
  assert.ok(held > 0 && held < total, `待たせる子がいる（${held} / ${total}）`);

  // 時が来ると、perWave 人ずつ入ってくる。強敵は strongAfter から
  const t = enter('dungeon', 4242);
  const W = floorWaveCfg(t.exp);
  t.exp.map.isVisible = () => false;
  t.exp.waveQueue.push({ species: enemies(t)[0]?.speciesId ?? t.exp.waveQueue[0].species, level: 10, x: -1, y: -1, strong: true, elite: [] });   // 階の始めにエリートになった子
  t.exp.waveQueue.unshift({ species: 'kissDevil', level: 10, x: -1, y: -1, strong: false, elite: null });   // 2026-12-10：待っている子が強い子だけの階もあるので、ふつうの子も 1 人
  const n0 = enemies(t).length;
  const q0 = t.exp.waveQueue.length;
  t.exp.turnCount = t.exp.floorStartTurn + W.every - 1;
  assert.equal(tickFloorWaves(t.exp), 0, 'まだ来ない');
  // 余韻のあいだは来ない
  t.exp.turnCount += 1;
  t.c.climax.afterglowLeft = 2;
  assert.equal(tickFloorWaves(t.exp), 0, '余韻のあいだは来ない');
  t.c.climax.afterglowLeft = 0;
  const came = tickFloorWaves(t.exp);
  assert.ok(came >= 1 && came <= W.perWave, `入ってきた（${came} 人）`);
  assert.equal(enemies(t).length, n0 + came);
  assert.equal(t.exp.waveQueue.length, q0 - came);
  assert.ok(t.logs.some((l) => l.kind === 'waveArrive'));
  assert.ok(t.exp.waveQueue.some((q) => q.strong), '強敵は、まだ待っている');
  for (let k = 0; k < 40 && t.exp.waveQueue.length; k++) { t.exp.turnCount += W.every; tickFloorWaves(t.exp); }
  assert.equal(t.exp.waveQueue.length, 0, 'みんな入ってきた');
  assert.ok(t.logs.some((l) => l.kind === 'waveStrong'), '強敵が来た知らせ');
  assert.ok(enemies(t).some((u) => u.waveStrong && u.elite), 'エリートのまま入ってきた');
  // 待っている子がいるあいだは、援軍は来ない
  const t2 = enter('dungeon', 777);
  if (t2.exp.waveQueue.length) {
    let r = 0;
    t2.exp.on('reinforce', () => { r += 1; });
    t2.exp.reinforceTurns = 10 ** 6;
    for (const u of enemies(t2)) t2.exp.removeUnit(u);
    t2.exp.tickReinforce();
    assert.equal(r, 0, '援軍は来ない');
  }
}

// ---- 屋敷（ステージ 4）：階段が早く分かる・長居の締めつけと強敵が遅い ----
{
  const M = B.stages.mansion;
  assert.ok(M.revealStairsTurns < B.explore.revealStairsTurns, '階段が早く分かる');
  assert.ok(M.pressureMul > 1);
  assert.ok(M.floorWaves.strongAfter > B.floorWaves.strongAfter, '強敵が遅い');
  const t = enter('mansion', 99);
  assert.equal(t.exp.pressureMul(), M.pressureMul);
  assert.equal(floorWaveCfg(t.exp).strongAfter, M.floorWaves.strongAfter);
  t.exp.save.persistent.baseUpgrades.stairSense = 1;
  const need = Math.max(20, M.revealStairsTurns - B.explore.stairSensePer);
  t.exp.turnCount = t.exp.floorStartTurn + need - 1;
  t.exp.checkRevealStairs();
  assert.ok(!t.exp.stairsRevealed);
  t.exp.turnCount += 1;
  t.exp.checkRevealStairs();
  assert.ok(t.exp.stairsRevealed, `${need} ターンで階段が分かる`);
  t.exp.turnCount = t.exp.floorStartTurn + B.floorPressure.warnTurn;
  t.exp.checkFloorPressure();
  assert.ok(!t.exp.floorWarned, '長居の警告は、ふつうより遅い');
  t.exp.turnCount = t.exp.floorStartTurn + Math.ceil(B.floorPressure.warnTurn * M.pressureMul);
  t.exp.checkFloorPressure();
  assert.ok(t.exp.floorWarned);
}
console.log('test-floor-waves: ok');
