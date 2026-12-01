// File: tools/test-spite.mjs
// 2026-11-30：ハメの追加（battle/combatSpite.js）：蹴り飛ばし・追い込み漁・最後のひとつ・空っぽ・保証人・いちばん嫌な行動
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ADVENTURERS_BY_ID } from '../src/data/adventurers.js';
import { weakPct } from '../src/battle/weakness.js';
import { SKILL_DEFS } from '../src/data/skills.js';

const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };
function setup() {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 800, maxMp: 800 });
  const exp = new Exploration(B, save);
  exp.arena = { enemies: [] };
  exp.startFloor(1);
  exp.arena = null;
  exp.map.isVisible = () => true;
  exp.map.explored?.fill(1);
  exp.units = exp.units.filter((u) => u.kind === 'hero');
  exp.combat.on('later', ({ fn }) => fn());
  exp.combat.later = (_s, fn) => fn();
  const open = (x, y) => { for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) if (!exp.map.isWalkable(x + dx, y + dy)) return false; return true; };
  let s = null;
  for (let y = 7; y < exp.map.h - 7 && !s; y++) for (let x = 7; x < exp.map.w - 7 && !s; x++) if (open(x, y)) s = { x, y };
  if (!s) for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (exp.map.isWalkable(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  const fx = [];
  exp.combat.on('fx', (f) => fx.push(f));
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun, fx };
}
const xp = (c) => c.hs.level * 1e9 + c.hs.exp;
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

// ---- 3 蹴り飛ばし：予告して蹴る。蹴った瞬間、主人公からまき散らし。重なった雫は飛び散る ----
{
  const t = setup();
  const h = { x: t.hero.tx, y: t.hero.ty };
  const drop = { x: h.x + 2, y: h.y, kind: 'exp', exp: 900, units: 3, levels: 0, count: 3, size: 3, born: 0, seed: 1 };
  t.c.spills().push(drop);
  const e = t.exp.spawnEnemy('nekoMaid', h.x + 3, h.y, 30);
  const it = withRandom(0, () => t.c.tacticIntent(e, 3));
  assert.equal(it?.kind, 'kick', '予告：雫を蹴り飛ばす');
  const x0 = xp(t.c);
  const before = t.c.spills().length;
  withRandom(0.5, () => t.c.tacticAct(e, 3));
  assert.ok(xp(t.c) < x0, '蹴られた瞬間、まき散らされた');
  assert.ok(!t.c.spills().includes(drop) || cheb(drop, h) > 2, '雫が遠くへ');
  const far = t.c.spills().filter((s) => s.kicked);
  assert.ok(far.length >= 2, `重なった雫は、飛び散った（${far.length}）`);
  assert.ok(t.c.spills().length > before);
  const tot = far.reduce((n, s) => n + s.exp, 0);
  assert.ok(Math.abs(tot - 900) <= far.length, '飛び散っても、合計は同じ');
  // 主人公が先に拾えば、蹴れない
  const t2 = setup();
  const h2 = { x: t2.hero.tx, y: t2.hero.ty };
  t2.c.spills().push({ x: h2.x + 1, y: h2.y, kind: 'exp', exp: 10, units: 1, levels: 0, count: 1, size: 1, born: 0, seed: 1 });
  const e2 = t2.exp.spawnEnemy('nekoMaid', h2.x + 2, h2.y, 30);
  withRandom(0, () => t2.c.tacticIntent(e2, 2));
  t2.c.spillHeroStep(h2.x + 1, h2.y);
  assert.equal(t2.c.tacticAct(e2, 2), undefined, '先に拾えば、蹴られない');
}
// ---- 6 追い込み漁：逃げ場の無い所の反対側へ回り込む ----
{
  const t = setup();
  let done = false;
  for (let y = 3; y < t.exp.map.h - 3 && !done; y++) for (let x = 3; x < t.exp.map.w - 3 && !done; x++) {
    if (!t.exp.walk(x, y)) continue;
    t.hero.moveTo(x, y);
    t.exp.units = t.exp.units.filter((u) => u.kind === 'hero');
    const spots = [];
    for (let r = 3; r <= 5 && spots.length < 2; r++) for (const [dx, dy] of [[r, 0], [-r, 0], [0, r], [0, -r]]) if (spots.length < 2 && t.exp.walk(x + dx, y + dy)) spots.push({ x: x + dx, y: y + dy });
    if (spots.length < 2) continue;
    const gs = spots.map((p) => t.exp.spawnEnemy('kissDevil', p.x, p.y, 30));
    for (const g of gs) { g.planned = true; g.intent = { kind: 'move' }; }   // 追い込み漁は、予告が「接近」の子だけ
    t.c.herdTrap = null;
    t.c.herdPlan();
    if (!t.c.herdTrap) continue;
    done = true;
    const trap = t.c.herdTrap;
    const slotted = gs.filter((g) => g.herdSlot && !g.herdSlot.guard);
    assert.ok(slotted.length >= 1, '回り込む場所が決まった');
    assert.ok(slotted.every((g) => g.intent?.label === '回り込む'), '札に「回り込む」');
    for (const g of slotted) {
      const s = g.herdSlot;
      // 回り込む場所は、主人公から見て、袋小路の反対側
      const v1 = { x: Math.sign(x - trap.x), y: Math.sign(y - trap.y) };
      const v2 = { x: Math.sign(s.x - x), y: Math.sign(s.y - y) };
      assert.ok(v1.x * v2.x + v1.y * v2.y >= 0, '袋小路の反対側から');
    }
    const g = slotted[0];
    const at = { x: g.tx, y: g.ty };
    const moved = t.c.herdMove(g);
    if (cheb(at, g.herdSlot) > 1) assert.ok(moved && cheb({ x: g.tx, y: g.ty }, g.herdSlot) < cheb(at, g.herdSlot), '回り込む場所へ歩く');
  }
  assert.ok(done, '追い込み漁が起きる場所がある');
}
// ---- 13 最後のひとつ ----
{
  const t = setup();
  t.c.harvestLow = () => true;
  t.c.p.rp = 50;
  t.c.harvestInspect = () => [{ kind: 'rp', attr: null, have: t.c.p.rp, size: 1 }];
  const e = t.exp.spawnEnemy('nekoMaid', t.hero.tx + 1, t.hero.ty, 30);
  t.c.spiteTurn();
  assert.equal(t.run.spiteLast?.kind, 'rp', '最後のひとつを狙う');
  assert.ok(t.fx.some((f) => f.type === 'callout' && /最後に残った/.test(f.text)));
  assert.deepEqual(t.c.harvestPick(e), { kind: 'rp', attr: null }, 'どの子も、それを狙う');
  t.c.spiteAfterSkill({ e, def: SKILL_DEFS.nekoLick, attr: 'hand', skillId: 'nekoLick' });
  assert.ok(t.c.p.rp < 50, '技が当たるたびに取られる');
}
// ---- 14 空っぽ ----
{
  const t = setup();
  t.c.harvestLow = () => true;
  t.c.harvestInspect = () => [];
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.spiteTurn();
  assert.ok(t.run.spiteEmpty, '空っぽ認定');
  const w0 = weakPct(t.c.p, 'mouth');
  t.c.spiteAfterSkill({ e, def: SKILL_DEFS.kissPeck, attr: 'mouth', skillId: 'kissPeck' });   // 攻撃は数えない
  assert.equal(weakPct(t.c.p, 'mouth'), w0);
  t.c.spiteAfterSkill({ e, def: SKILL_DEFS.kissVacuum, attr: 'mouth', skillId: 'kissVacuum' });
  assert.ok(weakPct(t.c.p, 'mouth') > w0, '技が当たるたびに、弱さが刻まれる');
}
// ---- 18 保証人 ----
{
  const t = setup();
  const a = t.exp.spawnAdventurer(ADVENTURERS_BY_ID.npcWarrior, t.hero.tx + 3, t.hero.ty);
  const e = t.exp.spawnEnemy('nekoMaid', a.tx + 1, a.ty, 30);
  t.c.adventurerBind(e, a, { force: true });
  t.c.senseLink(a, 'watch');
  assert.ok(a.adv.guarantor, '保証人にされた');
  // 2026-12-01：吸い尽くさない。じっくりいたぶる（吸われる速さが遅い）。離れるほど、主人公のこぼれ・弱さが大きい
  const G = B.spite.guarantor;
  const near = () => { const mp0 = t.c.hs.mp; const w0 = weakPct(t.c.p, 'mouth') + weakPct(t.c.p, 'bust') + weakPct(t.c.p, 'hand'); return { mp0, w0 }; };
  t.hero.moveTo(a.tx - 1, a.ty);
  const s0 = near();
  t.c.senseTurn();
  assert.equal(t.c.hs.mp, s0.mp0, 'そばにいれば、何も起きない');
  t.hero.moveTo(a.tx - G.near - 4, a.ty);
  const s1 = near();
  const sp0 = t.c.spills().length;
  const r = Math.random; Math.random = () => 0;
  try { t.c.senseTurn(); } finally { Math.random = r; }
  assert.ok(!(a.adv.down > 0), '離れても、その場で吸い尽くされない');
  assert.ok(t.run.senseLink, 'つながったまま');
  assert.ok(t.c.hs.mp < s1.mp0, '離れるほど、我慢が削れる');
  assert.ok(t.c.spills().length > sp0, '離れるほど、こぼれる');
  assert.ok(a.adv.guarantorK >= 4, '遠いほど重い');
  // じっくり：保証人は、ふつうより遅く吸われる
  const el0 = a.adv.elapsed ?? 0;
  t.c.adventurerUpdate(1);
  assert.ok((a.adv.elapsed ?? 0) - el0 <= G.slowMul + 1e-9 + 0.6, 'じっくり吸われる');
}
// ---- いちばん嫌な行動 ----
{
  const t = setup();
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30);
  t.c.p.weak = { ...(t.c.p.weak ?? {}), mouth: 60 };
  t.c.hs.mp = Math.round(t.c.hs.maxMp * 0.1);
  const acts = [{ id: 'kissHug', category: 'bind', skillId: 'kissHug', weight: 1 }, { id: 'kissVacuum', category: 'special', skillId: 'kissVacuum', weight: 1 }];
  t.c.spiteWeights(e, acts);
  assert.ok(acts[0].weight > 1.5 && acts[1].weight > 1.5, '弱い部位・我慢が少ないときの拘束を選びやすい');
  // 横取り：主人公が近づいている雫を、先に拾いに行く
  const h = { x: t.hero.tx, y: t.hero.ty };
  t.c.spills().push({ x: h.x + 4, y: h.y + 4, kind: 'exp', exp: 5, units: 1, count: 1, size: 1, born: 0 });
  t.c.spills().push({ x: h.x - 2, y: h.y, kind: 'exp', exp: 5, units: 1, count: 1, size: 1, born: 0 });
  const g = t.exp.spawnEnemy('nekoMaid', h.x, h.y + 3, 30);
  const tile = withRandom(0.5, () => t.c.spillSeekPlan(g, 3, null));
  assert.deepEqual(tile, { x: h.x - 2, y: h.y }, '主人公が拾いに来ている雫を、横取りしに行く');
}
console.log('test-spite: ok');
