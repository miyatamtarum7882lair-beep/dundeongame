// File: tools/test-stage3-bighip.mjs
// 2026-11-27：大きなお尻のバニー（docs/stage3/design.md 5-7）。押す・壁際で座る・夢中・負けの証
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { GIRL_KITS } from '../src/battle/girls/index.js';
import { hasMark } from '../src/battle/defeatMarks.js';
import { crazeOf, addCraze } from '../src/battle/girls/stage3/bigHipBunny.js';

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
const kit = GIRL_KITS.bigHipBunny;

// ---- 押す：壁が無ければ 1 マス下がる。壁なら座られる ----
{
  const t = setup();
  const walk = t.exp.map.isWalkable.bind(t.exp.map);
  const hx = t.hero.tx;
  const hy = t.hero.ty;
  t.exp.map.isWalkable = (x, y) => (y === hy && x >= hx - 3 && x <= hx + 1) || walk(x, y);
  t.exp.walk = (x, y) => t.exp.map.isWalkable(x, y);
  const e = t.exp.spawnEnemy('bigHipBunny', hx + 1, hy, 30);
  kit.skillHit.call(t.c, e, { skillId: 'bhPush' });
  assert.equal(t.hero.tx, hx - 1, '1 マス押される');
  t.exp.map.isWalkable = (x, y) => (y === hy && x >= hx - 1 && x <= hx + 1);
  e.moveTo(t.hero.tx + 1, hy);
  kit.skillHit.call(t.c, e, { skillId: 'bhPush' });
  assert.ok(t.c.bound?.binders.some((b) => b.unit === e), '後ろが壁なら、座られる');
  kit.climaxStart.call(t.c);
  assert.ok(hasMark(t.save.persistent, 'bigHipBunny'), '座られて果てると、負けの証');
}

// ---- 夢中：カーソルを合わせると溜まる。100 で避けられない大きな一撃 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('bigHipBunny', t.hero.tx + 2, t.hero.ty, 30);
  t.c.pointerTile = { tx: e.tx, ty: e.ty };
  for (let i = 0; i < 20; i++) kit.realtime.call(t.c, 0.1);
  assert.ok(crazeOf(t.c) > 0, '見入ると、夢中が溜まる');
  addCraze(t.c, 100);
  const flags = {};
  kit.skillGate.call(t.c, e, 'bhDrop', flags);
  assert.ok(flags.noEvade, '避けられない');
  assert.equal(kit.drainMul.call(t.c, e, 'bhDrop'), 2, '大きな一撃');
  assert.equal(crazeOf(t.c), 0, '撃ったら 0 に');
}

console.log('test-stage3-bighip: ok');
