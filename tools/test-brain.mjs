// File: tools/test-brain.mjs
// 2026-12-02：女の子の AI（battle/combatBrain.js・data/girlBrains.js）と、行動の競合の直し
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ENEMIES } from '../src/data/enemies.js';
import { GIRL_BRAINS, BRAIN_ROLES, brainOf } from '../src/data/girlBrains.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 5; y < exp.map.h - 5 && !s; y++) for (let x = 5; x < exp.map.w - 5 && !s; x++) if (open(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const wOf = (c, e, cat) => {
  const { actions } = c.enemyActions(e, 1, true);
  const tot = actions.reduce((s, a) => s + a.weight, 0);
  return actions.filter((a) => a.category === cat).reduce((s, a) => s + a.weight, 0) / tot;
};

// ---- 全員に AI がある（役割は 7 種類のどれか） ----
for (const e of ENEMIES.filter((x) => !x.npcOnly)) {
  assert.ok(GIRL_BRAINS[e.id], `${e.id} の AI`);
  assert.ok(BRAIN_ROLES[GIRL_BRAINS[e.id].role], `${e.id} の役割`);
}
assert.ok(new Set(Object.values(GIRL_BRAINS).map((g) => g.role)).size === 7, '役割が偏っていない');

// ---- 我慢が少ないと、拘束役（pounce）は飛びかかる ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('bustSuccubus', t.hero.tx + 1, t.hero.ty, 30);
  t.c.hs.mp = 900;
  const hi = wOf(t.c, e, 'bind');
  t.c.hs.mp = 100;
  const lo = wOf(t.c, e, 'bind');
  assert.ok(lo > hi * 1.5, `我慢が少ないと拘束（${hi.toFixed(2)} → ${lo.toFixed(2)}）`);
}
// ---- 限界（収穫の時間）：濃さが熟すまで、拘束を控える。熟したら拘束 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('bustSuccubus', t.hero.tx + 1, t.hero.ty, 30);
  t.c.enterLimit();
  t.run.expDensity = 0;
  const early = wOf(t.c, e, 'bind');
  t.run.expDensity = brainOf('bustSuccubus').limitBindAt + 100;
  const ripe = wOf(t.c, e, 'bind');
  assert.ok(ripe > early * 4, `熟したら拘束（${early.toFixed(3)} → ${ripe.toFixed(3)}）`);
}
// ---- ほかの子が拘束を予告していれば、拘束役でない子は重ねない ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.brainPlanStart();
  const a = wOf(t.c, e, 'bind');
  t.c.brainPlan.binds = 1;
  const b = wOf(t.c, e, 'bind');
  t.c.brainPlanEnd();
  assert.ok(b < a, '拘束はまかせる');
}
// ---- 拾い屋は、雫を拾いに行きやすい・収穫の時間はさらに ----
{
  const t = setup();
  const thief = t.exp.spawnEnemy('thiefChan', t.hero.tx + 3, t.hero.ty, 30);
  const binder = t.exp.spawnEnemy('peachGal', t.hero.tx - 3, t.hero.ty, 30);
  const s1 = t.c.brainSeek(thief);
  const s2 = t.c.brainSeek(binder);
  assert.ok(s1.mul > s2.mul && s1.range > s2.range, '拾い屋のほうが、拾いに行く');
  t.c.enterLimit();
  assert.ok(t.c.brainSeek(binder).mul > s2.mul, '収穫の時間は、だれでも拾いに行く');
}
// ---- 競合 1：シーフでも、組み合わせ技の予告は雫拾いで上書きしない ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('thiefChan', t.hero.tx + 3, t.hero.ty, 30);
  t.c.spills().push({ x: e.tx + 1, y: e.ty, kind: 'exp', exp: 10, units: 1, levels: 0, count: 1, size: 1, born: 0, seed: 1 });
  const r = Math.random; Math.random = () => 0;
  try {
    assert.equal(t.c.spillSeekPlan(e, 3, { kind: 'combo' }), null, '組み合わせ技は、そのまま');
    assert.ok(t.c.spillSeekPlan(e, 3, { kind: 'special', skillId: 'x' }), 'ふつうの技なら、シーフは拾いに行く');
  } finally { Math.random = r; }
}
// ---- 競合 2：予告した手口は、子ごとのしくみで崩さない ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('plumpGal', t.hero.tx + 3, t.hero.ty, 30);
  e.planned = true;
  e.tactic = { kind: 'carry', at: 99 };
  e.intent = { kind: 'carry' };
  let called = false;
  const hook = t.c.girlHook.bind(t.c);
  t.c.girlHook = (n, ...a) => { if (n === 'act') called = true; return hook(n, ...a); };
  assert.equal(t.c.girlAct(e), false);
  assert.ok(!called, '手口を予告した番は、しくみの act を呼ばない');
}
// ---- 競合 3：主人公を運ぶ手口は、1 つの番に 1 人まで ----
{
  const t = setup();
  const a = t.exp.spawnEnemy('bustOnee', t.hero.tx + 1, t.hero.ty, 30);
  const b = t.exp.spawnEnemy('bustOnee', t.hero.tx - 1, t.hero.ty, 30);
  t.exp.spawnEnemy('kissDevil', t.hero.tx + 5, t.hero.ty, 30);
  a.tactic = { kind: 'carry', at: 99 };
  const r = Math.random; Math.random = () => 0;
  try {
    const it = t.c.tacticIntent(b, 1);
    assert.ok(!it || it.kind !== 'carry', 'もう運ぶ子がいる：運ばない');
  } finally { Math.random = r; }
}
// ---- 見せつけ返し・雫の蹴り飛ばしは無い ----
assert.equal(B.counter.enabled, false);
assert.equal(B.spite.kick, undefined);
console.log('brain: ok');
