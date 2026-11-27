// File: tools/test-stage3-casino.mjs
// 2026-11-27：カジノのバニー（docs/stage3/design.md 5-15・6 章）。最後の階に置く・20 ターンに 1 回の賭け・負けると出口が閉じる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { spawnWeightsFor } from '../src/data/stages.js';

const kit = GIRL_KITS.casinoBunny;
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

// ---- ふつうの階には出ない。最後の階（カジノの館）に、奥に置かれる ----
{
  const w = spawnWeightsFor(createDefaultSave().persistent, B, 'district');
  assert.equal(w.casinoBunny, 0, 'ふつうには出ない');
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  const exp = new Exploration(B, save);
  exp.startFloor(B.stages.district.dungeon.floorsPerDungeon);
  const boss = exp.units.find((u) => u.speciesId === 'casinoBunny');
  assert.ok(boss && boss.boss, '最後の階に、カジノのバニー');
}

// ---- 賭け：勝つと我慢が戻ってすぐ「もう一回」、負けると胸で払って出口が閉じる ----
{
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 400, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  const c = exp.combat;
  c.on('later', ({ fn }) => fn());
  const e = exp.spawnEnemy('casinoBunny', exp.hero.tx + 3, exp.hero.ty, 30);
  const mp0 = c.hs.mp;
  withRandom(0, () => kit.choice.call(c, e, 'casWager', 'accept'));
  assert.ok(c.hs.mp > mp0 && save.currentRun.casinoStreak === 1, '勝った：我慢が戻る');
  assert.equal(save.currentRun.casinoNextTurn, (exp.turnCount ?? 0) + 1, 'すぐに「もう一回だけ♡」');
  const mp1 = c.hs.mp;
  withRandom(0.99, () => kit.choice.call(c, e, 'casWager', 'accept'));
  assert.ok(c.hs.mp < mp1 && save.currentRun.casinoStreak === 0, '負けた：胸で払わされる');
  if (exp.map.stairs) assert.ok(c.barriers().some((b) => b.label === 'ハウスの結界'), '出口の階段が、結界で閉じる');
}

console.log('test-stage3-casino: ok');
