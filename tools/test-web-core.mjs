// File: tools/test-web-core.mjs
// 2026-12-01：スキルウェブの中央「完全体の力」（data/webCores.js・battle/combatWebCore.js）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { SKILL_TREES } from '../src/data/skillTrees.js';
import { WEB_CORES } from '../src/data/webCores.js';

// ---- どの子の中央にも、その子だけの力 ----
for (const id of Object.keys(SKILL_TREES)) {
  const c = SKILL_TREES[id].complete;
  assert.ok(c.effects.some((e) => e.kind === 'core'), `${id}：完全体の力`);
  assert.match(c.desc, /完全体の力「/, `${id}：説明`);
}
assert.equal(new Set(Object.values(WEB_CORES).map((c) => c.type)).size, 8, '8 種類のしくみ');

function setup(complete = []) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  save.currentRun.gold = 1000;
  for (const id of complete) (save.persistent.skillTrees ??= {})[id] = { pts: {}, complete: true };
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun, p: save.persistent };
}
const near = (t, id, dx = 1, dy = 0) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 30) ?? t.exp.spawnEnemy(id, t.hero.tx - dx, t.hero.ty - dy, 30);
const zero = (fn) => { const r = Math.random; Math.random = () => 0; try { return fn(); } finally { Math.random = r; } };

// 完全体でなければ、力は無い
{
  const t = setup();
  assert.equal(t.c.webCoreOf(near(t, 'oldFox')), null);
}
// 戦利品：果てるたびに回数が刻まれ、その子への負けぐせがつく（吸う量は負けぐせの 1 本）
{
  const t = setup(['oldFox']);
  const e = near(t, 'oldFox');
  const m0 = t.c.burstHabitDrainMul(e);
  t.c.webCoreBy = e;
  t.c.webCoreClimaxEnd();
  assert.equal(t.p.webTrophies.oldFox, 1);
  assert.equal(t.c.burstHabitOf('oldFox'), 1, '負けぐせがついた');
  assert.ok(t.c.burstHabitDrainMul(e) > m0, '負けぐせのぶん、強く吸われる');
  assert.equal(t.c.webCoreDrainMul(e), 1, '戦利品じたいは、吸う量を重ねない');
}
// 呼び名：同じ系統の子みんなに強く吸われる
{
  const t = setup(['smugAngel']);
  const e = near(t, 'smugAngel');
  const other = near(t, 'kissDevil', -1, 0);
  zero(() => t.c.webCoreSkillHit(e, { skillId: 'saRain', total: { exp: 0 } }));
  assert.equal(t.run.nickname?.name, 'ざこ');
  assert.ok(t.c.webCoreDrainMul(other) > 1, '小悪魔の子みんなに、強く吸われる');
}
// 根こそぎ：もうひと粒こぼれて、すぐ拾われる
{
  const t = setup(['thiefChan']);
  const e = near(t, 'thiefChan');
  const lv0 = t.run.hero.level;
  zero(() => t.c.webCoreSkillHit(e, { skillId: 'x', total: { exp: 100 } }));
  assert.ok(t.run.hero.level < lv0, 'こぼれた');
  assert.equal(t.c.spills().length, 0, 'すぐに拾われた');
}
// 部位の刻印：その部位に弱くなる
{
  const t = setup(['kissDevil']);
  const e = near(t, 'kissDevil');
  const w0 = t.p.weak?.mouth ?? 0;
  const sid = Object.entries((await import('../src/data/skills.js')).SKILL_DEFS).find(([k, d]) => d.attr === 'mouth' && k.startsWith('kiss'))?.[0];
  zero(() => t.c.webCoreSkillHit(e, { skillId: sid, total: { exp: 0 } }));
  assert.ok((t.p.weak?.mouth ?? 0) > w0, '唇に弱くなった');
}
// 見物：捕まると、まわりの子が集まり、強く吸われる
{
  const t = setup(['nigiIdol']);
  const e = near(t, 'nigiIdol');
  const w = near(t, 'kissDevil', 5, 0);
  const bind = (await import('../src/data/enemies.js')).ENEMIES_BY_ID.nigiIdol.bindSkills[0];
  t.c.startBound(e, bind, true);
  assert.ok(t.c.bound?.audience?.watchers.includes(w.id), '見物に来た');
  assert.ok(t.c.webCoreDrainMul(e) > 1, '見られているぶん、強く吸われる');
}
// 貢がせ：捕まっているあいだ、お金を取られる
{
  const t = setup(['casinoBunny']);
  const e = near(t, 'casinoBunny');
  t.c.webCoreBindSecond(e);
  assert.ok(t.run.gold < 1000, 'お金を取られた');
}
// 首輪：果てると、付けられる
{
  const t = setup(['hipOnee']);
  const e = near(t, 'hipOnee');
  t.c.webCoreBy = e;
  t.c.webCoreClimaxEnd();
  assert.ok((t.run.relics ?? []).some((r) => r.id === 'loserCollar'), '負け犬の首輪');
}
// 余韻の収穫：果てたまわりのこぼれを、ぜんぶ拾う
{
  const t = setup(['milkMama']);
  const e = near(t, 'milkMama');
  t.c.spillFrom(e, 3, { near: true });
  assert.ok(t.c.spills().length > 0);
  t.c.webCoreBy = e;
  t.c.webCoreClimaxEnd();
  assert.equal(t.c.spills().filter((s) => Math.max(Math.abs(s.x - t.hero.tx), Math.abs(s.y - t.hero.ty)) <= B.webCore.afterglow.range).length, 0, 'ぜんぶ拾われた');
}
console.log('web core: ok');
