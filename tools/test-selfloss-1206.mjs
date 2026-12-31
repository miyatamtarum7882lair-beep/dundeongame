// 2026-12-06：堕ち度＝自分から負けに向かった重さ・仲間の声・こぼれ技の連続・仲間のレベルと捧げの儀式
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { fallLevelOf, resetFall, CORRUPTION } from '../src/data/corruption.js';
import { COMPANIONS } from '../src/data/companions.js';

function setup(join = ['priest', 'mage']) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000 });
  for (const id of join) save.persistent.companions[id].join = true;
  const exp = new Exploration(B, save);
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  c.companionsStartRun();
  exp.startFloor(1);
  exp.map.isVisible = () => true;
  resetFall(save.persistent);
  return { save, exp, c, hero: exp.hero, run: save.currentRun };
}
const unitOf = (t, id) => t.exp.units.find((u) => u.adv?.companion === id);
const withRandom = (v, fn) => { const r = Math.random; Math.random = () => v; try { return fn(); } finally { Math.random = r; } };

// ---- 堕ち度：自分から負けに向かうと上がる。仲間が声をあげる ----
{
  const t = setup();
  const said = [];
  t.c.on('log', (k, p) => { if (k === 'speech' || k === 'say') said.push(p); });
  const speak0 = t.c.speak.bind(t.c);
  t.c.speak = (u, line, o) => { said.push({ u, line }); return speak0(u, line, o); };
  for (const id of ['priest', 'mage']) { const a = unitOf(t, id); const p = t.exp.freeNear(t.hero.tx, t.hero.ty); a.moveTo(p.x, p.y); }
  assert.equal(fallLevelOf(t.save.persistent), 0);
  t.c.fallSting(1, 'sandwich');
  assert.ok(said.some((s) => s.u?.adv?.companion), '仲間が声をあげる');
  assert.ok(said.some((s) => s.u?.adv?.companion && COMPANIONS[s.u.adv.companion].lines.selfLossSandwich.includes(s.line)), 'こすり合わせの間に入ったときの声');
  const n0 = said.length;
  t.exp.turnCount += 1;
  t.c.selfLoss(CORRUPTION.pts[2], 'statue');
  assert.ok(fallLevelOf(t.save.persistent) >= 2, '点がたまって、段が上がる');
  assert.ok(said.length > n0, '像の投げキッスをよけなかったときも、声をあげる');
  // 絶頂では上がらない
  const lv = fallLevelOf(t.save.persistent);
  const e = t.exp.spawnEnemy('kissDevil', t.exp.freeNear(t.hero.tx, t.hero.ty).x, t.exp.freeNear(t.hero.tx, t.hero.ty).y, 5);
  t.c.startBound(e, 'levelDrainKiss', true, { answer: 'resist', drainMul: 1 });
  t.c.hs.mp = 0;
  t.c.climax.tryStart({ bound: true, mp: 0 });
  assert.equal(fallLevelOf(t.save.persistent), lv, '絶頂では、堕ち度は上がらない');
}

// ---- 像の投げキッス：続けてよけないと、堕ち度の点 ----
{
  const t = setup([]);
  let pts = 0;
  const sl = t.c.selfLoss.bind(t.c);
  t.c.selfLoss = (p, k) => { if (k === 'statue') pts += p; return sl(p, k); };
  t.c.statueKissHit(null, { tx: t.hero.tx, ty: t.hero.ty - 2, prop: {} });
  assert.equal(pts, 0, '1 回目は、まだ');
  t.c.statueKissHit(null, { tx: t.hero.tx, ty: t.hero.ty - 2, prop: {} });
  assert.ok(pts > 0, '2 回続けてよけないと、自分から負けに向かったことに');
  t.c.shotMiss({ sp: 'statueKiss', tx: 0, ty: 0 });
  assert.equal(t.run.statueStay, 0, 'よけたら、数えなおし');
}

// ---- こぼれ技の連続：決まると、次の番も同じ技（ボーナスも大きい） ----
{
  const t = setup([]);
  const p = t.exp.freeNear(t.hero.tx, t.hero.ty);
  const e = t.exp.spawnEnemy('soleImp', p.x, p.y, 30);
  // 同じマスの雫はまとまるので、床の場所の数ではなく元の個数を比べる。
  const total = () => t.c.spills().reduce((n, s) => n + (s.count ?? 1), 0);
  const s0 = total();
  withRandom(0, () => t.c.spillSkillDone(e, { skillId: 'bhDrop', attr: 'hip', spillSerial0: t.c.spillSerial }));
  assert.ok(e.spillRepeat?.skillId === 'bhDrop', '次の番も、続けて使うつもり');
  const acts = [{ id: 'move', weight: 5 }, { id: 'bhDrop', skillId: 'bhDrop', weight: 1 }, { id: 'kissPeck', skillId: 'kissPeck', weight: 3 }];
  t.c.spillChainWeights(e, acts);
  assert.ok(acts[1].weight > 0 && acts[0].weight === 0 && acts[2].weight === 0, 'その技だけを選ぶ');
  assert.equal(e.spillRepeat, null, '1 回きり');
  const mid = total();
  withRandom(0, () => t.c.spillSkillDone(e, { skillId: 'bhDrop', attr: 'hip', spillSerial0: t.c.spillSerial }));
  assert.equal(t.c.spillChainNow(), 2, 'こぼれ連鎖 ×2');
  assert.ok(total() - mid > mid - s0, `連鎖すると、多くこぼれる（${mid - s0} → ${total() - mid}）`);
}

// ---- こぼれ技以外のこぼれは、減った ----
{
  const t = setup([]);
  const p = t.exp.freeNear(t.hero.tx, t.hero.ty);
  const e = t.exp.spawnEnemy('kissDevil', p.x, p.y, 30);
  // 両方とも同じ 400 分位で比べ、確率の大小が乱数で逆転しないようにする。
  let n = 0;
  for (let i = 0; i < 400; i++) if (withRandom((i + 0.5) / 400, () => t.c.spillOtherOk('strike'))) n += 1;
  assert.ok(n < 400 * 0.6, `ほかの子の技でのこぼれは、確率で（${n}/400）`);
  // 2026-12-06（2 回目）：遠距離攻撃でのこぼれは、さらに少なく
  let r = 0;
  for (let i = 0; i < 400; i++) if (withRandom((i + 0.5) / 400, () => t.c.spillOtherOk('ranged'))) r += 1;
  assert.ok(r < n && r < 400 * 0.3, `遠距離攻撃でのこぼれは、もっと少なく（${r}/400）`);
  void e;
}

// ---- 仲間：捕まっているあいだ、レベルが減る。捧げの儀式の終わりは「捧げの絶頂」（レベルが残っていれば、さらわれない） ----
{
  const t = setup(['priest']);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const a = unitOf(t, 'priest');
  const p = t.exp.freeNear(a.tx, a.ty);
  const e = t.exp.spawnEnemy('kissDevil', p.x, p.y, 30);
  t.c.adventurerBind(e, a, { force: true });
  const lv0 = t.c.companionLevel('priest');
  t.c.companionHeldTick(a, B.companions.heldSecPerTurn);   // 2026-12-11：リアルタイム（1 ターンぶんの秒）
  assert.ok(t.c.companionLevel('priest') < lv0, '1 ターンぶんの秒で、もうレベルが減る');
  // 儀式
  t.c.npcRiteBegin(e, a, { kind: 'fountain', x: e.tx, y: e.ty });
  assert.equal(a.adv.rite.total, B.npcRite.companionTurns, '仲間の儀式は短い');
  const lv1 = t.c.companionLevel('priest');
  t.c.companionHeldTick(a, B.companions.heldSecPerTurn);   // 2026-12-11：リアルタイム（1 ターンぶんの秒）
  assert.ok(lv1 - t.c.companionLevel('priest') > lv0 - lv1, '儀式のあいだは、速く減る');
  const st = t.c.npcBindStatus().find((r) => r.unit === a);
  assert.ok(st.lv > 0 && st.riteLoss === B.npcRite.companionLoss, '帯に、レベルと捧げの絶頂の重さ');
  const lv2 = t.c.companionLevel('priest');
  t.c.npcRiteComplete(a, e);
  assert.ok(t.c.companionLevel('priest') <= lv2 - B.npcRite.companionLoss, '捧げの絶頂でレベルが大きく減る');
  assert.equal(t.run.companions.priest.status, 'ACTIVE', 'レベルが残っていれば、さらわれない');
  // Lv が尽きると、さらわれる
  t.run.companions.priest.level = 300;
  a.adv.level0 = 300;
  t.c.npcRiteBegin(e, a, { kind: 'fountain', x: e.tx, y: e.ty });
  t.c.npcRiteComplete(a, e);
  assert.equal(t.c.companionLevel('priest'), 1);
  assert.ok(a.adv.abducting || t.run.companions.priest.status === 'ABDUCTED', 'Lv1 で、さらわれる');
}
console.log('selfloss 1206: ok');
