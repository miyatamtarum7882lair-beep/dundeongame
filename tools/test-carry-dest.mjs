// File: tools/test-carry-dest.mjs
// 2026-12-01：運ばれる先（battle/combatCarryDest.js）：魔女の大釜（木馬は 2026-12-02 に削除）
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { TILE, DECO } from '../src/dungeon/tiles.js';

function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'mansion';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 100000, maxMp: 100000 });
  const exp = new Exploration(B, save);
  exp.startFloor(2);
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.fountain = null;
  exp.partAltars = [];   // 2026-12-04：部位の祭壇は、いったん消す（くじで置かれると、行き先が祭壇になって、たまに落ちていた）
  exp.combat.later = (_s, fn) => fn();
  // 置き物は、いったんぜんぶ消して、主人公のそばに 1 つだけ置く
  for (let k = 0; k < exp.map.deco.length; k++) if (exp.map.deco[k] === DECO.CAULDRON) exp.map.deco[k] = DECO.NONE;
  exp.map.columns = null; exp.map.posts = null;   // 2026-12-28：柱も片づける（下で置く魔法陣のまん中に柱が残ると、召喚される子がとなりにずれて、20 回に 1 回ほど落ちた。本物の階では、柱は魔法陣に立たない）
  // 主人公のまわり 11×11 を、ただの床にする（屋敷は部屋が狭く、置き物も多い）
  const s = { x: Math.min(exp.map.w - 7, Math.max(6, exp.hero.tx)), y: Math.min(exp.map.h - 7, Math.max(6, exp.hero.ty)) };
  for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) { const k = (s.y + dy) * exp.map.w + s.x + dx; exp.map.tiles[k] = TILE.FLOOR; exp.map.deco[k] = DECO.NONE; }
  exp.map.computeEdges();
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
function place(t, deco, dx) {
  const k = t.hero.ty * t.exp.map.w + t.hero.tx + dx;
  t.exp.map.tiles[k] = TILE.WALL;
  t.exp.map.deco[k] = deco;
  t.exp.map.computeEdges();
}
const withZero = (fn) => { const r = Math.random; Math.random = () => 0; try { return fn(); } finally { Math.random = r; } };

// ---- 大釜：ミルクのお姉さんは、魔女の大釜へ ----
{
  const t = setup();
  place(t, DECO.CAULDRON, -4);
  const e = t.exp.spawnEnemy('milkMama', t.hero.tx + 1, t.hero.ty, 30);
  withZero(() => t.c.carryDestIntent(e, 1));
  assert.equal(e.tactic?.dest, 'cauldron', 'ミルクのお姉さんは、大釜へ運ぶ');
  t.exp.turnCount = e.tactic.at;
  const n0 = t.c.spills().length;
  t.c.tacticAct(e, 1);
  assert.ok(t.run.shrinkUntil > (t.exp.turnCount ?? 0), '小さくされた');
  // 2026-12-02：経験値は、床にこぼれず、大釜に溶かされる
  const pots = Object.values(t.run.cauldronPots?.pots ?? {});
  assert.ok(pots.length === 1 && pots[0].exp > 0, '経験値が、大釜に溶けた');
  assert.equal(t.c.spills().length, n0, '床には、こぼれない');
}
// ---- 好きな先が無ければ、ほかの先へ（泉） ----
{
  const t = setup();
  t.exp.fountain = { x: t.hero.tx + 3, y: t.hero.ty, offered: 0 };
  const e = t.exp.spawnEnemy('tamer', t.hero.tx - 1, t.hero.ty, 30);
  withZero(() => t.c.carryDestIntent(e, 1));
  assert.ok(e.tactic?.fountain, '大釜が無ければ、泉へ');
}
// ---- 2026-12-01：距離の上限は無し。遠い大釜でも、道がつながっていれば運ばれて、着く ----
{
  const t = setup();
  const ex = t.exp;
  const hero = t.hero;
  // 主人公から、道のりでいちばん遠い床（部屋の中）に大釜を置く
  const dist = (await import('../src/dungeon/gridMath.js')).bfsDistances(ex.map.w, ex.map.h, (x, y) => ex.walk(x, y), hero.tx, hero.ty);
  let far = -1;
  for (let k = 0; k < dist.length; k++) if (dist[k] > (far < 0 ? -1 : dist[far])) far = k;
  const fx = far % ex.map.w;
  const fy = Math.floor(far / ex.map.w);
  assert.ok(dist[far] > 20, `遠い（道のり ${dist[far]}）`);
  ex.map.tiles[far] = TILE.WALL;
  ex.map.deco[far] = DECO.CAULDRON;
  ex.map.computeEdges();
  const e = ex.spawnEnemy('milkMama', hero.tx - 1, hero.ty, 30);
  withZero(() => t.c.carryDestIntent(e, 1));
  assert.equal(e.tactic?.dest, 'cauldron', '遠い大釜でも、運ぶ');
  const holds = [];
  const hb0 = ex.holdBusy.bind(ex);
  ex.holdBusy = (s) => { holds.push(s); hb0(s); };
  ex.turnCount = e.tactic.at;
  t.c.tacticAct(e, 1);
  assert.ok(Math.max(Math.abs(hero.tx - fx), Math.abs(hero.ty - fy)) <= 1 && t.run.shrinkUntil > 0, '遠くの大釜まで運ばれて、浸けられた');
  assert.ok(holds[0] <= B.carryDest.maxSec + 0.5, `長い道のりでも、運ぶ演出は ${B.carryDest.maxSec} 秒ほど（${holds[0]?.toFixed(1)} 秒）`);
}
console.log('carry dest: ok');

// ---- 2026-12-02：大釜が満ちると、研究室の真ん中の魔法陣から、強い子が召喚される ----
{
  const t = setup();
  place(t, DECO.CAULDRON, -4);
  // 魔法陣（3×3）を、主人公の右に
  for (let dy = -1; dy <= 1; dy++) for (let dx = 2; dx <= 4; dx++) t.exp.map.deco[(t.hero.ty + dy) * t.exp.map.w + t.hero.tx + dx] = DECO.RUNE;
  const spot = { at: { x: t.hero.tx - 4, y: t.hero.ty } };
  const pot = t.c.cauldronPot(spot);
  t.c.summonState().open = true;   // 召喚の子が出る冒険（2026-12-28 のくじ）
  const before = t.exp.units.filter((u) => u.kind === 'enemy').length;
  t.c.cauldronAdd(spot, pot.need - 1);
  assert.equal(t.exp.units.filter((u) => u.kind === 'enemy').length, before, 'まだ満ちていない：召喚されない');
  t.c.cauldronAdd(spot, 5);
  const s = t.exp.units.find((u) => u.summoned);
  assert.ok(s, '満ちた：召喚された');
  assert.equal(s.tx, t.hero.tx + 3, '魔法陣の真ん中から');
  assert.equal(s.ty, t.hero.ty);
  assert.ok(s.elite && s.lured, '強い子（エリート・居場所を知っている）');
  assert.ok(s.summonGirl && s.elite.traits.length >= 3, '2026-12-12：召喚の子 7 人のだれか（ボス級）');
  assert.ok(pot.exp < pot.need, '大釜は、そのぶん空に');
}
// ---- 2026-12-02：限界のあいだに運ばれると、着いた先の場面のあと、果てさせられる（経験値は大釜へ） ----
{
  const t = setup();
  place(t, DECO.CAULDRON, -4);
  const e = t.exp.spawnEnemy('milkMama', t.hero.tx + 1, t.hero.ty, 30);
  t.c.enterLimit();
  assert.ok(t.c.limitOn(), '限界');
  withZero(() => t.c.carryDestIntent(e, 1));
  t.exp.turnCount = e.tactic.at;
  t.c.tacticAct(e, 1);
  assert.ok(t.c.climax.isClimax() || t.c.solo, '運ばれた先で、果てさせられた');
  assert.ok(t.c.solo?.offer?.dest === 'cauldron', '果てた経験値は、大釜に捧げられる');
  const pot = Object.values(t.run.cauldronPots.pots)[0];
  const e0 = pot.exp;
  t.c.carryOfferPulse(t.c.solo.offer, { lost: 50, units: 1 });
  assert.equal(pot.exp, e0 + 50, '吸われた分が、大釜へ');
}
// ---- 2026-12-02：泉も、運ぶ本体は同じ（行き先の印・限界で果てる） ----
{
  const t = setup();
  t.exp.fountain = { x: t.hero.tx + 3, y: t.hero.ty, offered: 0 };
  const e = t.exp.spawnEnemy('milkMama', t.hero.tx - 1, t.hero.ty, 30);
  t.c.enterLimit();
  t.c.fountainCarry(e);
  assert.ok(Math.max(Math.abs(t.hero.tx - t.exp.fountain.x), Math.abs(t.hero.ty - t.exp.fountain.y)) <= 1, '泉まで運ばれた');
  assert.ok(t.exp.fountain.offered > 0, '泉に捧げられた');
  assert.ok(t.c.solo?.offer?.dest === 'fountain' || t.c.climax.isClimax(), '泉で、果てさせられた');
}
console.log('carry dest 2026-12-02: ok');

// ---- 2026-12-04：大釜の刻印「大釜の味を覚えた体」：材料がひとつ多い・小さくされる時間が倍・満ちるのが早い。2 回目からは深く ----
{
  const t = setup();
  delete t.save.persistent.weak?.cauldronMark;
  place(t, DECO.CAULDRON, -4);
  const spot = t.c.carryDestSpots('cauldron')[0];
  const e = t.exp.spawnEnemy('milkMama', t.hero.tx + 1, t.hero.ty, 30);
  const need0 = t.c.cauldronPot(spot).need;
  const pours = [];
  const p0 = t.c.cauldronPour.bind(t.c);
  t.c.cauldronPour = (u, sp, d, o) => { pours.push(d); return p0(u, sp, d, o); };
  t.c.cauldronBrew(e, spot);
  assert.ok((t.save.persistent.weak?.cauldronMark ?? 0) > 0, 'はじめての大釜で、刻印');
  assert.equal(pours.length, B.carryDest.cauldron.rolls + 1, '1 回目：材料と、できあがり');
  pours.length = 0;
  t.c.cauldronBrew(e, spot);
  assert.equal(pours.length, B.carryDest.cauldron.rolls + 2, '刻印：材料がひとつ多い');
  assert.ok(pours[0] > B.carryDest.cauldron.pourDrops, '2 回目：深く');
  assert.ok(t.c.cauldronPot(spot).need < need0, '刻印：大釜が満ちるのが早い');
}
console.log('carry dest 2026-12-04: ok');

// ---- 2026-12-04：泉の刻印「泉の捧げ癖」：泉の近く（markRange マス以内）にいるだけで、したたる ----
{
  const t = setup();
  t.save.persistent.weak = { ...(t.save.persistent.weak ?? {}) };
  delete t.save.persistent.weak.fountainMark;
  t.exp.fountain = { x: t.hero.tx + 2, y: t.hero.ty, offered: 0 };
  t.c.fountainTurn();
  assert.equal(t.exp.fountain.offered, 0, '刻印が無ければ、近くにいるだけでは、したたらない');
  t.save.persistent.weak.fountainMark = 50;
  t.c.fountainTurn();
  assert.ok(t.exp.fountain.offered > 0, '刻印：泉の近くにいるだけで、したたる');
  t.exp.fountain = { x: t.hero.tx + 4, y: t.hero.ty, offered: 0 };
  t.c.fountainTurn();
  assert.equal(t.exp.fountain.offered, 0, '遠ければ、したたらない');
}
console.log('carry dest fountain mark: ok');
