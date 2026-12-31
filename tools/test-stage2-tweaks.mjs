// File: tools/test-stage2-tweaks.mjs
// 2026-11-22：森の長居が緩い・お尻シーフは誘いこんでから入れ替える・イベントの発生率・イベントの責めの吸う量・
//   実習で、ものにした技の強化・最後のドレイン（始めたレベルの 5%）・経験値が漏れ出る音
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { SE_TABLE } from '../src/data/seTable.js';
import { openAround } from '../src/battle/girls/hipThief.js';
import { besideHero } from './testFixtures.mjs';

const kit = (id) => GIRL_KITS[id];
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
const cheb = (a, b) => Math.max(Math.abs(a.tx - b.tx), Math.abs(a.ty - b.ty));

function setup({ floor = 2, level = 3000, seed = null } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'meadow';
  if (seed != null) save.currentRun.seed = seed;
  Object.assign(save.currentRun.hero, { level, startLevel: level, hpLevel: level, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.startFloor(floor);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.map.isVisible = () => true;
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hero: exp.hero };
}

// ---- 森：長居のターンが緩い ----
{
  const t = setup();
  t.exp.map.terrain = 'forest';
  assert.equal(t.exp.pressureMul(), B.stages.meadow.terrains.forest.pressureMul);
  assert.ok(t.exp.pressureMul() > 1, '森は緩い');
  t.exp.floorStartTurn = t.exp.turnCount - Math.ceil(B.floorPressure.warnTurn * 1.1);
  t.exp.checkFloorPressure();
  assert.equal(t.exp.floorWarned, false, '森：ふつうの警告のターンでは、まだ警告しない');
  t.exp.floorStartTurn = t.exp.turnCount - Math.ceil(B.floorPressure.warnTurn * t.exp.pressureMul());
  t.exp.checkFloorPressure();
  assert.equal(t.exp.floorWarned, true, '森：倍率ぶん長くいると、警告');
  t.exp.map.terrain = 'meadow';
  assert.equal(t.exp.pressureMul(), 1, '草原は、ふつう');
}

// ---- お尻シーフ：イベントの発生率は半分・誘いこんでから入れ替える ----
assert.equal(B.girls.hipThief.event.chance, 0.35, 'イベントの発生率は半分（0.7 → 0.35）');
{
  // 行き止まりのある階
  let t = null;
  for (let s = 1; s < 80 && !t; s++) {
    const x = setup({ seed: s * 7717 });
    if ((x.exp.map.deadEnds ?? []).length >= 2) t = x;
  }
  assert.ok(t, '行き止まりのある階');
  const { exp, c, hero } = t;
  const d = exp.map.deadEnds[0];
  // 行き止まりの近く（4 マスほど離れた所）に主人公、そのあいだに彼女
  const path = [];
  for (let r = 1; r <= 6; r++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const x = d.x + dx * r;
    const y = d.y + dy * r;
    if (exp.map.isWalkable(x, y)) path.push({ x, y, r });
  }
  const far = path.filter((p) => p.r >= 4).sort((a, b) => a.r - b.r)[0] ?? exp.freeNear(d.x, d.y);
  hero.moveTo(far.x, far.y);
  const near = exp.freeNear(d.x, d.y);
  const e = exp.spawnEnemy('hipThief', near.x, near.y, 30);
  e.hthEventRoll = 1;   // イベントは起こさない（ふつうの立ち回り）
  for (let i = 0; i < 12 && !(e.tx === d.x && e.ty === d.y); i++) { exp.turnCount += 1; withRandom(0.9, () => kit('hipThief').act.call(c, e)); }
  assert.deepEqual({ x: e.tx, y: e.ty }, { x: d.x, y: d.y }, '行き止まりの奥へ下がって、誘う');
  // 主人公が追ってきて、隣に立つ：入れ替えて、奥に閉じこめる
  let used = null;
  c.useSkill = (u, id) => { used = id; };
  const mouth = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([dx, dy]) => ({ x: d.x + dx, y: d.y + dy })).find((p) => exp.map.isWalkable(p.x, p.y) && !exp.unitAt(p.x, p.y));
  hero.moveTo(mouth.x, mouth.y);
  assert.ok(openAround(c, e.tx, e.ty) < openAround(c, hero.tx, hero.ty), '彼女のほうが奥');
  kit('hipThief').act.call(c, e);
  assert.equal(used, 'hthSwap', '隣に来たら、入れ替える');
  // 開けた所で隣にいるだけなら、入れ替えない
  used = null;
  e.hthSwapReady = -99;
  const walk = exp.map.isWalkable.bind(exp.map);
  exp.map.isWalkable = () => true;
  kit('hipThief').act.call(c, e);
  exp.map.isWalkable = walk;
  assert.notEqual(used, 'hthSwap', '奥でなければ、入れ替えない');
}

// ---- イベントの責めのあいだは、吸う量・上限・濃さが大きい（おしりでハメハメと同じ） ----
for (const id of ['soleImp', 'sexyBunny', 'traineeSuccubus']) {
  const t = setup();
  const p = t.exp.freeNear(t.hero.tx + 1, t.hero.ty);
  const e = t.exp.spawnEnemy(id, p.x, p.y, 30);
  assert.equal(t.c.expDrainBoost(), null, `${id}：ふだんは、ふつう`);
  e.gev = { phase: 'run', round: 1, rounds: 3, skill: 'x' };
  const b = t.c.expDrainBoost();
  assert.ok(b && b.mul >= 4 && b.capMul >= 6 && b.beatMul >= 100, `${id}：責めのあいだは、大幅に吸う`);
  assert.ok(kit(id).densityBurst.call(t.c, e, 'x')?.flat >= 300, `${id}：責めの技で、一気に濃くなる`);
  t.c.hs.exp = 10 ** 9;
  const big = t.c.drainHeroExp(0.05).lost;
  e.gev = null;
  const small = t.c.drainHeroExp(0.05).lost;
  assert.ok(big > small * 20, `${id}：吸う量（${small} → ${big}）`);
}

// ---- 実習で、ものにした技：性能・演出・音が大きく ----
{
  const t = setup();
  const p = t.exp.freeNear(t.hero.tx + 1, t.hero.ty);
  const e = t.exp.spawnEnemy('traineeSuccubus', p.x, p.y, 30);
  const plain = t.c.strikePlan('trnFirst', false, e);
  const d0 = kit('traineeSuccubus').drainMul.call(t.c, e, 'trnFirst');
  t.c.p.trnMastery = { trnFirst: 2 };
  const up = t.c.strikePlan('trnFirst', false, e);
  assert.ok(up.beats > plain.beats && up.size > plain.size && up.power > plain.power, '拍・絵・強さの段が上がる');
  assert.ok(kit('traineeSuccubus').drainMul.call(t.c, e, 'trnFirst') >= d0 * 3, '吸う量が大幅に（2 回で ×3.4）');
  assert.ok(kit('traineeSuccubus').densityBurst.call(t.c, e, 'trnFirst')?.flat > 0, '濃さも上がる');
  const se = [];
  t.c.on('se', (s) => se.push(s.id));
  kit('traineeSuccubus').strikeStart.call(t.c, e, { payload: { skillId: 'trnFirst' } });
  assert.ok(se.includes('masteredSkill'), 'ものにした技の音');
  assert.ok(SE_TABLE.masteredSkill, '音の表');
}

// ---- 最後のドレイン：冒険を始めたレベルの 5% ----
{
  const t = setup({ floor: 1, level: 5000 });
  t.exp.arena = { enemies: [] };
  const p = besideHero(t.exp);
  const e = t.exp.spawnEnemy('kissDevil', p.x, p.y, 10);
  t.c.hs.mp = 1;
  t.c.startBound(e, 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  t.c.hs.mp = 0;
  t.c.climax.tryStart({ bound: true, mp: 0 });
  const lv = t.c.hs.level;
  t.c.climaxFinalDrain();
  assert.equal(lv - t.c.hs.level, Math.round(5000 * B.expDensity.finalLevelRate), `始めたレベルの 5%（${lv - t.c.hs.level} 段）`);
}

// ---- 経験値が漏れ出る音（くちゅくちゅ、ぴゅっぴゅ） ----
{
  assert.ok(SE_TABLE.expLeak, '音の表');
  const t = setup();
  const p = t.exp.freeNear(t.hero.tx + 1, t.hero.ty);
  const e = t.exp.spawnEnemy('nekoMaid', p.x, p.y, 30);
  const se = [];
  t.c.on('se', (s) => se.push(s));
  t.c.hs.exp = 10 ** 6;
  const stage = { hits: { count: 3 }, perHit: { mp: 1 / 3, exp: 1 / 3 }, hitNumbers: true, fx: [], se: [] };
  const pl = { e, skillId: 'nekoAll', def: { category: 'special', attr: 'hand' }, nums: { mpRate: 0, expRate: 0.3 }, attr: 'hand', mpMul: 1, flags: {}, total: { hp: 0, mp: 0, exp: 0 }, ctx: {} };
  t.c.onStageHit({ stage, payload: pl }, 0);
  const leak = se.find((s) => s.id === 'expLeak');
  assert.ok(leak && leak.params.k > 0 && leak.params.k <= 1, '経験値を吸われると、漏れ出る音');
}
// ---- エスカレート：回を追うごと・吸われるたびに、吸う量が増える。見習いサキュバスがいちばん急 ----
{
  const ratio = {};
  for (const id of ['soleImp', 'sexyBunny', 'traineeSuccubus']) {
    const t = setup();
    const p = t.exp.freeNear(t.hero.tx + 1, t.hero.ty);
    const e = t.exp.spawnEnemy(id, p.x, p.y, 30);
    e.gev = { phase: 'run', round: 1, rounds: 3, skill: 'x', pulls: 0 };
    const b1 = t.c.expDrainBoost();
    const b1b = t.c.expDrainBoost();
    assert.ok(b1b.mul > b1.mul, `${id}：吸われるたびに増える`);
    const peek = t.c.expDrainBoost({ peek: true }).mul;
    assert.equal(t.c.expDrainBoost({ peek: true }).mul, peek, `${id}：見るだけなら進まない`);
    e.gev.round = 3; e.gev.pulls = 0;
    const b3 = t.c.expDrainBoost();
    assert.ok(b3.mul >= b1.mul * 3, `${id}：3 回目は大幅に（${b1.mul} → ${b3.mul}）`);
    assert.ok(kit(id).densityBurst.call(t.c, { ...e, gev: { ...e.gev, skill: 'x' } }, 'x').flat > B.girls[id].event.density.flat, `${id}：濃さも増える`);
    ratio[id] = b3.mul / b1.mul;
    if (id === 'traineeSuccubus') {
      t.c.p.trnMastery = { trnFirst: 2, trnShow: 1 };
      e.gev.pulls = 0;
      assert.ok(t.c.expDrainBoost().mul > b3.mul * 1.5, '実習を終えた数だけ、次の実習はもっと激しい');
      const m0 = kit(id).drainMul.call(t.c, e, 'trnFirst');
      t.c.p.trnMasterUses = { trnFirst: 10 };
      assert.ok(kit(id).drainMul.call(t.c, e, 'trnFirst') >= m0 * 1.9, 'ものにした技は、使うたびに育つ');
    }
  }
  assert.ok(ratio.traineeSuccubus > ratio.soleImp * 2 && ratio.traineeSuccubus > ratio.sexyBunny * 2, '見習いサキュバスがいちばん急');
  // お尻でハメハメも
  const t = setup();
  const p = t.exp.freeNear(t.hero.tx + 1, t.hero.ty);
  const e = t.exp.spawnEnemy('hipThief', p.x, p.y, 30);
  e.hthHaming = true; e.hthRound = 1;
  const h1 = t.c.expDrainBoost().mul;
  e.hthRound = 3; e.hthPulls = 0;
  assert.ok(t.c.expDrainBoost().mul >= h1 * 3, 'ハメハメも回ごとに増える');
}
console.log('stage2 tweaks: ok');
