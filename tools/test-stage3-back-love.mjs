// File: tools/test-stage3-back-love.mjs
// 2026-11-27：背後のバニー（5-9）・両想いのバニー（5-10）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { hasMark, heroRelations } from '../src/battle/defeatMarks.js';
import { loveOf, addLove } from '../src/battle/girls/stage3/loveBunny.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  return { save, exp, c: exp.combat, hero: exp.hero };
}

// ---- 背後のバニー：背後から強い・うしろ！の時間制限・脱力 → 手 ----
{
  const t = setup();
  const kit = GIRL_KITS.backBunny;
  t.hero.setDir(1, 0);   // 右を向く
  const e = t.exp.spawnEnemy('backBunny', t.hero.tx - 1, t.hero.ty, 30);   // 背中側
  assert.equal(kit.drainMul.call(t.c, e, 'bkPress'), B.girls.backBunny.back.mul, '背後からは、とても強い');
  for (let i = 0; i < 2; i++) kit.realtime.call(t.c, 0.1);
  assert.ok(e.bkWarn > 0, 'うしろ！（時間制限）');
  for (let i = 0; i < 30; i++) kit.realtime.call(t.c, 0.1);
  assert.ok(t.c.conditions.has('handLed'), '振り向かないと、胸を押し当てられて脱力');
  assert.ok(kit.drainMul.call(t.c, e, 'bkStroke') >= B.girls.backBunny.back.mul * B.girls.backBunny.back.limpMul, '脱力しているところへ、手');
}

// ---- 両想いのバニー：恋心で叩けない・告白 ----
{
  const t = setup();
  const kit = GIRL_KITS.loveBunny;
  const e = t.exp.spawnEnemy('loveBunny', t.hero.tx + 1, t.hero.ty, 30);
  addLove(t.c, e, 50);
  assert.ok(kit.defendSelf.call(t.c, e).mul < 1, '恋心で、攻撃が弱い');
  const mp0 = t.c.hs.mp;
  kit.damaged.call(t.c, e);
  assert.ok(t.c.hs.mp < mp0, '叩くと、胸が痛む（我慢が削れる）');
  addLove(t.c, e, 60);
  assert.equal(t.save.currentRun.loveConfess, e.id, '恋心 100：告白が待っている');
  kit.choice.call(t.c, e, 'lvConfess', 'accept');
  assert.ok(hasMark(t.save.persistent, 'loveBunny'), '受け入れると、負けの証');
  assert.deepEqual(heroRelations(t.save.persistent), ['彼女：両想いのバニー']);
  const t2 = setup();
  const e2 = t2.exp.spawnEnemy('loveBunny', t2.hero.tx + 1, t2.hero.ty, 30);
  addLove(t2.c, e2, 100);
  const m0 = t2.c.hs.mp;
  GIRL_KITS.loveBunny.choice.call(t2.c, e2, 'lvConfess', 'resist');
  assert.ok(t2.c.hs.mp < m0 && loveOf(t2.c) === B.girls.loveBunny.love.rejectBack, '断ると失恋：我慢が削れ、恋心が戻る');
}

console.log('test-stage3-back-love: ok');
