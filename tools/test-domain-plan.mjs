// File: tools/test-domain-plan.mjs
// 蜜室の間取り（2026-12-31。docs/girl-domains.md）：表・点の入り方・部屋ごとの効き目・大きく開く・祭壇で消す
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { GIRL_DOMAIN_IDS, DOMAIN_TRAITS, girlDomainOf } from '../src/data/girlDomains.js';
import { PLAN_LOOKS, PLAN_ROOMS, TRAIT_UP, planExtraTrait, planRoomsOf } from '../src/data/domainPlans.js';
import { LAGOON_SHORE } from '../src/data/lagoonCast.js';
import { addPlanPoints, domainSpecOf, planOpen, planView, traitNums } from '../src/battle/domainPlan.js';
import { erasePlanRoom, lastPlanRoom } from '../src/battle/webTrade.js';
import { webFieldOf } from '../src/battle/skillTree.js';
import { ENEMIES_BY_ID } from '../src/data/enemies.js';
import { DECO } from '../src/dungeon/tiles.js';
import { chebyshev } from '../src/dungeon/gridMath.js';
import { always, awake, room } from './domain-fixture.mjs';

globalThis.Path2D ??= class { addPath() {} };   // 形の表（fxShapes.js）が、読み込むときに使う
const { LOOKS } = await import('../src/ui/domain/looks.js');
const G = B.girlDomain, P = G.plan, FULL = { door: 99, floor: 99, inner: 99 };
const logs = (c) => { const out = []; c.on('log', (_k, v) => { if (v?.text) out.push(v.text); }); return out; };

// ---- 表 ----
assert.deepEqual([...PLAN_LOOKS].sort(), Object.keys(LOOKS).sort(), 'どの見た目にも、部屋の名前がある');
assert.equal(new Set(PLAN_ROOMS.map((r) => `${r.x},${r.y}`)).size, 8);
assert.ok(PLAN_ROOMS.every((r) => !(r.x === 1 && r.y === 1)), 'まん中は、その子');
for (const row of Object.keys(P.need)) {
  assert.equal(PLAN_ROOMS.filter((r) => r.row === row).length, P.need[row].length, `${row}：部屋の数`);
  assert.ok(P.need[row].every((n, i, a) => n > (a[i - 1] ?? 0)));
}
for (const id of GIRL_DOMAIN_IDS) {
  const D = girlDomainOf(id), rooms = planRoomsOf(id, P), extra = planExtraTrait(id);
  assert.equal(rooms.length, 8);
  assert.equal(new Set(rooms.map((r) => r.name)).size, 8, `${id}：同じ名前の部屋が無い`);
  assert.equal(new Set(rooms.map((r) => r.effect)).size, 8, `${id}：同じ言葉の効き目が無い`);
  for (const r of rooms) assert.ok(r.name && [...r.name].length <= 10 && [...r.effect].length <= 11 && !/東屋|浮島|星の火/.test(r.name), `${id}：${r.name}・${r.effect}`);
  assert.ok(DOMAIN_TRAITS[extra] && !D.traits.includes(extra) && extra !== 'swell', `${id}：もう 1 つの効き目`);
  if (LAGOON_SHORE.includes(id)) assert.notEqual(extra, 'mire', `${id}：花の道に、濃い床は作らない`);
  for (const t of D.traits) assert.ok(TRAIT_UP[t] && P.ups[t]?.length >= (D.traits.length === 1 ? 2 : 1), `${id}：${t} の、よくなる数値`);
}

// ---- 点と部屋 ----
{
  const p = {};
  assert.equal(planOpen(p, 'peachGal', B).n, 0);
  const none = domainSpecOf(p, 'peachGal', B);
  assert.deepEqual({ ...none }, { traits: girlDomainOf('peachGal').traits, up: {}, pull: 0, veil: G.veil, soon: 1, power: 0, webBoost: G.webBoost, wide: false }, '1 部屋も無ければ、いままでと同じ');
  assert.deepEqual(addPlanPoints(p, 'peachGal', 'door', 1, B), []);
  assert.deepEqual(addPlanPoints(p, 'peachGal', 'door', 1, B).map((r) => r.name), ['花のアーチ']);
  assert.equal(planView(p, 'peachGal', B).rooms.find((r) => r.name === '高い生け垣').left, 3, 'あと 3 回');
  assert.equal(planView(p, 'peachGal', B).rooms.find((r) => r.name === '花の寝床').left, 1, '果てるのは、あと 1 回');
  assert.equal(addPlanPoints(p, 'peachGal', 'inner', 9, B).length, 2, 'いちどに 2 部屋');
  addPlanPoints(p, 'peachGal', 'floor', 99, B);
  addPlanPoints(p, 'peachGal', 'inner', 99, B);
  assert.equal(p.domainPlans.peachGal.inner, P.need.inner.at(-1), 'いちばん後の部屋の点で、止まる');
  const last = addPlanPoints(p, 'peachGal', 'door', 99, B);
  assert.ok(last.at(-1).full && last.length === 3, '8 部屋そろった');
  const s = domainSpecOf(p, 'peachGal', B);
  assert.deepEqual(s.traits, [...girlDomainOf('peachGal').traits, planExtraTrait('peachGal')]);
  assert.deepEqual([s.pull, s.veil, s.soon, s.power, s.webBoost, s.wide], [P.pull, P.veil, P.soon, P.power, P.webBoost, true]);
  assert.deepEqual(s.up, { heat: 1, gather: 1 });
  assert.deepEqual(domainSpecOf({ domainPlans: { kissDevil: { floor: 99 } } }, 'kissDevil', B).up, { sure: 2 }, '効き目が 1 つの子は、2 段');
  for (const [t, ups] of Object.entries(P.ups)) for (let lv = 1; lv <= 3; lv++) assert.deepEqual(traitNums(B, t, lv), { ...G.traits[t], ...ups[Math.min(lv, ups.length) - 1] });
  // 祭壇：後の部屋から消える。払えなければ、消えない
  p.rp = 0;
  assert.ok(!erasePlanRoom(p, 'peachGal', 'inner', B).ok);
  p.rp = 1000;
  const names = [];
  while (lastPlanRoom(p, 'peachGal', 'inner', B)) { const before = p.rp, r = erasePlanRoom(p, 'peachGal', 'inner', B); assert.ok(r.ok && before - p.rp === r.cost); names.push(r.name); }
  assert.deepEqual(names, ['大温室', '蜂蜜の棚', '花の寝床']);
  assert.ok(!planOpen(p, 'peachGal', B).full && !domainSpecOf(p, 'peachGal', B).wide);
}

// ---- 戦いの中で、点が入る ----
{
  const t = room('peachGal', { half: 5 }), { c, exp, e, hero } = t, p = c.p, pts = () => ({ door: 0, floor: 0, inner: 0, ...p.domainPlans?.peachGal });
  awake(t);
  const said = logs(c);
  c.planGain('climax');
  assert.deepEqual(pts(), { door: 0, floor: 0, inner: 0 }, '蜜室の外では、入らない');
  const z = c.girlDomainOpen(e);
  assert.ok(z && z.r === G.r);
  exp.refresh();
  assert.equal(pts().door, 0, '開いたとき中にいたのは、数えない');
  hero.moveTo(z.cx - z.r - 1, z.cy); exp.refresh();
  hero.moveTo(z.cx - z.r + 1, z.cy); exp.refresh();
  assert.equal(pts().door, P.gain.enter, '外から、自分で入った');
  hero.moveTo(z.cx - z.r - 1, z.cy); exp.refresh();
  hero.moveTo(z.cx - z.r + 1, z.cy); exp.refresh();
  assert.equal(pts().door, P.gain.enter, '1 つの蜜室で 1 回だけ');
  c.domainFed(); c.domainFed();
  assert.equal(pts().floor, P.gain.spill, 'こぼすのは、1 ターンに 1 回');
  exp.turnCount += 1; c.domainFed();
  assert.equal(pts().floor, 2 * P.gain.spill);
  hero.moveTo(e.tx - 1, e.ty); exp.refresh();
  c.startBound(e, ENEMIES_BY_ID.peachGal.bindSkills[0], true, { answer: 'resist' });
  assert.ok(c.bound, '捕まった');
  assert.equal(pts().door, P.gain.enter + P.gain.caught);
  assert.ok(said.some((s) => s.includes('「花のアーチ」がふえた')), '記録には、すぐ');
  assert.equal(c.planNews.length, 1, '頭の上の文字は、手が空いてから');
  c.planFlush();
  assert.equal(c.planNews.length, 1);
  c.bound = null;
  exp.refresh();
  assert.equal(c.planNews.length, 0);
  c.planGain('climax'); c.planGain('deep');
  assert.equal(pts().inner, P.gain.climax + P.gain.deep);
  assert.equal(z.spec.power, 0, '開いているあいだは、開いたときのまま');
  const was = JSON.stringify(p.domainPlans);
  exp.arena = true; c.planGain('climax'); exp.arena = false;
  c.save.sandboxBackup = {}; c.planGain('climax'); c.save.sandboxBackup = null;
  assert.equal(JSON.stringify(p.domainPlans), was, '模擬戦・回想では、ふえない');
}

// ---- 部屋ごとの効き目 ----
const open = (id, pts, half = 6) => { const t = room(id, { half, w: 41 }); awake(t); t.c.p.domainPlans = { [id]: pts }; t.hero.moveTo(t.e.tx - 3, t.e.ty); t.exp.refresh(); return t; };
{
  const a = open('peachGal', {}), za = a.c.girlDomainOpen(a.e), b = open('peachGal', FULL), before = [...b.map.tiles], deco = [...b.map.deco], zb = b.c.girlDomainOpen(b.e);
  assert.equal(chebyshev(a.hero.tx, a.hero.ty, a.e.tx, a.e.ty), 3);
  assert.equal(chebyshev(b.hero.tx, b.hero.ty, b.e.tx, b.e.ty), 2, '1 マス引き寄せる');
  assert.deepEqual([za.r, zb.r], [G.r, G.r + 1], 'ひとまわり大きく開く');
  a.exp.refresh(); b.exp.refresh();
  assert.ok(Math.abs(b.c.domainPower(b.e) - a.c.domainPower(a.e) - P.power) < 1e-9);
  assert.deepEqual([webFieldOf(a.c.p, 'peachGal'), webFieldOf(b.c.p, 'peachGal')], [G.webBoost, P.webBoost]);
  assert.ok(zb.traits.includes(planExtraTrait('peachGal')) && !za.traits.includes(planExtraTrait('peachGal')));
  for (const [t, veil] of [[a, G.veil], [b, P.veil]]) { t.hero.moveTo(2, t.cx); t.exp.refresh(); assert.equal(t.c.domainGuard(t.e), veil, '外からの攻撃'); }
  for (const [t, z, soon] of [[a, za, 1], [b, zb, P.soon]]) { z.ending = true; z.why = 'left'; t.c.girlDomainClose(z); assert.equal(t.e.domainCd - t.exp.turnCount, Math.round(G.cooldown * soon), 'また開けるまで'); }
  assert.deepEqual([...b.map.tiles], before, '大きく開いても、もとの地図に戻る');
  assert.deepEqual([...b.map.deco], deco);
}
{   // せまい所では、もとの大きさで
  const t = room('peachGal', { half: 2, w: 13 });
  awake(t); t.c.p.domainPlans = { peachGal: FULL };
  const plan = t.c.domainPlan(t.e);
  assert.ok(plan && plan.r <= G.r + 1 && plan.floor >= G.minFloor);
}
{   // 広がる子：7×7 で開き、叩いても、続けては縮まない。5×5 までは縮む
  const t = open('gooGirl', FULL), z = t.c.girlDomainOpen(t.e), W = G.traits.swell;
  assert.ok(z.swell && z.r === W.from + 1);
  t.e.moveTo(z.cx, z.cy); t.hero.moveTo(z.cx - 1, z.cy); t.exp.refresh();
  t.c.domainHurt(t.e); t.exp.refresh();
  assert.equal(z.r, W.from);
  for (let i = 0; i < 3; i++) t.c.domainResize(z, 1);
  const r = z.r;
  t.exp.turnCount += 1; t.c.domainHurt(t.e); t.exp.refresh();
  assert.equal(z.r, r, '次のターンは、縮まない');
  t.exp.turnCount += 1; t.c.domainHurt(t.e); t.exp.refresh();
  assert.equal(z.r, r - 1);
}
{   // 濃い床・賽の目・深く決まる・ほどく力・射程・守り・回復・濃さ・拾う数・呼ぶ間
  const deep = (pts) => { const t = open('fallenSister', pts); t.c.girlDomainOpen(t.e); return [...t.map.deco].filter((d) => d === DECO.DOMDEEP).length; };
  const n = [{}, { floor: 4 }, { floor: 10 }].map(deep);
  assert.ok(n[0] < n[1] && n[1] < n[2], `濃い床がふえる：${n}`);
  const t = open('casinoBunny', { floor: 10 }), z = t.c.girlDomainOpen(t.e);
  for (let i = 0; i < 60; i++) { t.c.domainRoll(z); assert.ok(z.dice.k >= 1, '賽の 1 が出ない'); }
  always(() => t.c.domainRoll(z), 0); assert.equal(z.dice.k, 1);
  const k = open('kissDevil', { floor: 4 }); k.c.girlDomainOpen(k.e); k.exp.refresh();
  assert.equal(k.c.domainCrit(k.e), P.ups.sure[0].crit);
  assert.equal((() => { const q = open('kissDevil', {}); q.c.girlDomainOpen(q.e); q.exp.refresh(); return q.c.domainCrit(q.e); })(), 0);
  const h = open('thighBunny', { floor: 10 }); h.c.girlDomainOpen(h.e); h.exp.refresh();
  assert.equal(h.c.domainHold([{ unit: h.e }]), P.ups.hold[1].mul);
  const r = open('bustSuccubus', { floor: 4 }); r.c.girlDomainOpen(r.e); r.exp.refresh();
  assert.equal(r.c.domainRange(r.e, 1), 1 + P.ups.reach[0].add);
  const g = open('hipOnee', { floor: 10 }); g.c.girlDomainOpen(g.e); g.exp.refresh();
  assert.equal(g.c.domainGuard(g.e), P.ups.guard[1].mul);
  const m = open('sweetOnee', { floor: 10 }); m.c.girlDomainOpen(m.e); m.e.hp = 1; m.c.girlDomainTurn(m.e, true);
  assert.equal(m.e.hp, 1 + Math.max(1, Math.round(m.e.maxHp * P.ups.mend[0].hpRate)));
}
{   // 背中のほうから現れる（置き物が、前にも後ろにもあるとき）
  const t = open('hipThief', { floor: 10 }), z = t.c.girlDomainOpen(t.e), { hero, e, exp, c } = t;
  hero.moveTo(z.cx, z.cy); hero.setDir(0, 1);
  z.props = [{ x: z.cx, y: z.cy + 2, v: 0 }, { x: z.cx, y: z.cy - 2, v: 1 }];
  e.moveTo(z.cx + z.r, z.cy); exp.refresh();
  assert.ok(c.domainHop(e, z));
  assert.ok(e.ty < hero.ty, '背中から');
  exp.turnCount += 1; e.moveTo(z.cx + z.r, z.cy); exp.refresh();
  assert.ok(c.domainHop(e, z), '毎ターン');
}
{   // 重ねた子の間取りも効き、二人とも育つ。抜けると、もとに戻る
  const t = open('peachHorn', {}), { c, exp, hero } = t, z = c.girlDomainOpen(t.e), g = exp.spawnEnemy('violetHorn', z.cx + 2, z.cy + 2, 30);
  c.p.domainPlans.violetHorn = { floor: 10 };
  hero.moveTo(z.cx, z.cy); exp.refresh();
  c.domainJoin(g, z, t.e);
  assert.ok(z.traits.includes('reach') && z.up.reach === 1 && z.up.hold === 1);
  assert.equal(c.domainNum(z, 'reach').add, P.ups.reach[0].add);
  c.planGain('spill');
  assert.equal(c.p.domainPlans.peachHorn.floor, P.gain.spill);
  assert.equal(c.p.domainPlans.violetHorn.floor, P.need.floor.at(-1), 'いちばん上まで来ていれば、そのまま');
  z.guest.shoved = true; exp.refresh();
  assert.ok(!z.traits.includes('reach') && !z.up.reach && !z.up.hold);
}
console.log('蜜室の間取り：表・点・部屋の効き目・重ねる・祭壇 ok');
