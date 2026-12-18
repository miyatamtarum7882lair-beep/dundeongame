// File: tools/test-npc-absorb.mjs
// 2026-12-02：NPC を守る（battle/combatNpcAbsorb.js）：拘束の段階・吸収（10 ターン）・叩いて止める・完全体・感覚共有とのかねあい
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ADVENTURERS_BY_ID } from '../src/data/adventurers.js';
import { weakPct } from '../src/battle/weakness.js';
import { ATTR_WEAKNESS } from '../src/data/weaknesses.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.map.explored?.fill(1);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 6; y < exp.map.h - 6 && !s; y++) for (let x = 6; x < exp.map.w - 6 && !s; x++) if (open(x, y)) s = { x, y };
  if (!s) for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 5 && !s; x++) if ([0,1,2,3,4].every((d) => exp.map.isWalkable(x + d, y))) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
function caught(t) {
  const a = t.exp.spawnAdventurer(ADVENTURERS_BY_ID.npcWarrior, t.hero.tx + 3, t.hero.ty);
  const e = t.exp.spawnEnemy('nekoMaid', a.tx + 1, a.ty, 30);
  t.c.adventurerBind(e, a, { force: true });
  return { a, e };
}
/** 吸い尽くすまで進める */
function empty(t, a) {
  for (let i = 0; i < 2000 && !a.adv.absorb && !(a.adv.down > 0); i++) t.c.adventurerUpdate(0.5);
}
const A = B.npcAbsorb;
const N = Math.round(A.absorbSec / A.tickSec);   // 2026-12-13：吸収はリアルタイム（tickSec ごとに 1 回）
const step = (t) => t.c.adventurerUpdate(A.tickSec);

// ---- 拘束の段階：吸われるほど、段が上がる ----
{
  const t = setup();
  const { a } = caught(t);
  for (let i = 0; i < 2000 && (a.adv.phase ?? 0) < 2; i++) t.c.adventurerUpdate(0.5);
  assert.ok((a.adv.phase ?? 0) >= 2, '段が上がる');
  assert.ok(1 - a.adv.vigor >= A.phases[1], '半分を越えている');
}
// ---- 絞り切ると、すぐには消えず吸収が始まる。absorbSec 秒で完全体 ----
{
  const t = setup();
  const { a, e } = caught(t);
  empty(t, a);
  assert.ok(a.adv.absorb, '吸収が始まった');
  assert.equal(a.adv.absorb.by, e);
  assert.equal(e.npcAbsorb, a);
  const lv0 = e.level;
  const hp0 = e.maxHp;
  for (let i = 0; i < N - 1; i++) step(t);
  assert.ok(t.exp.units.includes(a), '吸収しきる前は、まだ消えない');
  for (let i = 0; i < 5; i++) t.exp.adventurersAct();
  assert.ok(t.exp.units.includes(a) && a.adv.absorb, 'ターンが進んでも、吸収は進まない（秒で進む）');
  assert.ok(!e.perfect);
  step(t);
  assert.ok(!t.exp.units.includes(a), 'absorbSec 秒で、吸収されて消えた');
  assert.ok(e.perfect, '完全体');
  assert.ok(e.level > lv0 * 1.4, 'レベルが大きく上がる');
  assert.ok(e.maxHp > hp0, 'HP が上がる');
  assert.equal(e.npcHold, null);
  // 完全体：ウェブの伸びが大きい
  // ウェブに渡る点を見る（2026-12-03：合計の差で見ると、周の終わりを越えた点が回されて、たまに合わなかった）
  let got = null;
  const add = t.c.webAdd.bind(t.c);
  t.c.webAdd = (sp, pts) => { if (sp === e.speciesId) got = pts; return add(sp, pts); };
  t.c.treeGain(e, { charm: 1 }, e);
  t.c.webAdd = add;
  assert.ok(Math.abs((got?.charm ?? 0) - A.perfect.webMul) < 1e-9, '完全体の子のウェブは、webMul 倍で伸びる');
}
// ---- 吸収中の子を breakHits 回叩くと止まり、冒険者は持ち直す ----
{
  const t = setup();
  const { a, e } = caught(t);
  empty(t, a);
  step(t);
  for (let i = 0; i < A.breakHits - 1; i++) t.c.onEnemyDamaged(e, 1);
  assert.ok(a.adv.absorb, 'まだ止まらない');
  t.c.onEnemyDamaged(e, 1);
  assert.equal(a.adv.absorb, null, '止まった');
  assert.ok(t.exp.units.includes(a), '冒険者は消えていない');
  assert.equal(a.adv.down, 0);
  assert.ok(Math.abs(a.adv.vigor - A.rescueVigor) < 1e-9, '少し持ち直した');
  assert.ok(!e.perfect && !e.npcAbsorb && !e.npcHold, 'その子は放した');
}
// ---- 吸収中の子を倒すと、途切れる ----
{
  const t = setup();
  const { a, e } = caught(t);
  empty(t, a);
  t.exp.removeUnit(e);
  step(t);
  assert.equal(a.adv.absorb, null, '途切れた');
  assert.ok(t.exp.units.includes(a));
}
// ---- 感覚共有：吸収のあいだ、つながりはほどけず、主人公も削られる。吸収しきられると大きく弱くなる ----
{
  const t = setup();
  const { a, e } = caught(t);
  t.c.senseLink(a, 'watch');
  assert.equal(t.run.senseLink?.advId, a.id);
  empty(t, a);
  assert.equal(t.c.senseLinked(), a, '吸収中も、つながったまま');
  const mp0 = t.c.hs.mp;
  step(t);
  assert.ok(t.c.hs.mp < mp0, '吸収のたび、我慢が減る');
  const wid = ATTR_WEAKNESS[e.npcAttr];
  const w0 = wid ? weakPct(t.c.p, wid) : 0;
  for (let i = 0; i < N; i++) if (t.exp.units.includes(a)) step(t);
  assert.ok(!t.exp.units.includes(a));
  assert.equal(t.run.senseLink, null, '吸収しきられて、つながりが途切れた');
  if (wid) assert.ok(weakPct(t.c.p, wid) >= w0 + A.link.finalWeak - 1e-9, '感覚ごと持っていかれて、その部位に弱くなる');
}
// ---- まき散らし：吸収のたびにこぼれる ----
{
  const t = setup();
  const { a } = caught(t);
  empty(t, a);
  t.c.spills().splice(0);   // 吸い尽くすまでのこぼれで、まわりが埋まっている（テストではターンが進まず消えない）
  const n0 = t.c.spills().filter((s) => s.kind === 'npc').length;
  step(t);
  assert.ok(t.c.spills().filter((s) => s.kind === 'npc').length > n0, '吸収のたび、冒険者からこぼれる');
}
console.log('npc-absorb: ok');
