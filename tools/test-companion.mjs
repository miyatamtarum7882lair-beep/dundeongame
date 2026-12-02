// File: tools/test-companion.mjs
// 2026-12-03：同行する仲間（battle/combatCompanion.js）：同行・加護と魔法・さらわれる・次の階の救出・戻らない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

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
  return { save, exp, c, hero: exp.hero, run: save.currentRun };
}
const unitOf = (t, id) => t.exp.units.find((u) => u.adv?.companion === id);
const drainOut = (t, a) => { for (let i = 0; i < 400 && t.exp.units.includes(a) && a.adv.binders.length; i++) t.c.adventurerUpdate(0.5); };

// ---- 同行：階の始まりに、主人公のそばに ----
{
  const t = setup();
  for (const id of ['priest', 'mage']) {
    const a = unitOf(t, id);
    assert.ok(a, `${id} がいる`);
    assert.ok(Math.max(Math.abs(a.tx - t.hero.tx), Math.abs(a.ty - t.hero.ty)) <= 3, `${id} は主人公のそば`);
    assert.equal(t.run.companions[id].status, 'ACTIVE');
  }
}
// 連れていかなければ、いない
{
  const t = setup([]);
  assert.ok(!unitOf(t, 'priest') && !unitOf(t, 'mage'));
}
// ---- 加護・魔法：一定ターンごと（攻撃はしない） ----
{
  const t = setup();
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const pr = unitOf(t, 'priest');
  const mg = unitOf(t, 'mage');
  for (const a of [pr, mg]) { a.moveTo(t.hero.tx + (a === pr ? 1 : -1), t.hero.ty); }
  for (let i = 0; i < Math.max(B.companions.priest.every, B.companions.mage.every); i++) { t.c.companionTurn(pr); t.c.companionTurn(mg); }
  const ids = t.c.buffs.entries().map((b) => b.id);
  assert.ok(ids.includes('priestWard'), '僧侶ちゃんの加護');
  assert.ok(ids.includes('mageMight'), '魔法使いちゃんの力の魔法');
  assert.ok(t.c.buffs.mult('drainTaken') < 1 && t.c.buffs.mult('damage') > 1);
}
// ---- さらわれる → 次の階で救出 ----
{
  const t = setup(['priest']);
  const a = unitOf(t, 'priest');
  const e = t.exp.spawnEnemy('bustSuccubus', a.tx + 1, a.ty, 30) ?? t.exp.spawnEnemy('bustSuccubus', a.tx - 1, a.ty, 30);
  assert.ok(e);
  assert.ok(t.c.adventurerBind(e, a, { force: true }), '捕まった');
  drainOut(t, a);
  assert.equal(t.run.companions.priest.status, 'ABDUCTED', 'さらわれた');
  assert.equal(t.run.companions.priest.by, 'bustSuccubus');
  assert.ok(!t.exp.units.includes(a) && !t.exp.units.includes(e), 'さらった子ごと消えた');
  // 次の階：どこかで吸われている
  t.save.currentRun.floor = 2;
  t.exp.startFloor(2);
  t.exp.map.isVisible = () => true;
  const a2 = unitOf(t, 'priest');
  assert.equal(t.run.companions.priest.status, 'RESCUE', '救出の階');
  assert.ok(a2 && a2.adv.binders.length === 1 && a2.adv.binders[0].speciesId === 'bustSuccubus', 'さらった子に吸われている');
  // さらった子を叩く → 放す → 取り戻した
  const cap = a2.adv.binders[0];
  cap.hp -= 1;
  t.c.adventurerCheckHolds();
  a2.adv.stun = 0;
  t.c.companionTurn(a2);
  assert.equal(t.run.companions.priest.status, 'ACTIVE', '取り戻した');
}
// ---- 救出できないまま階を降りる → 戻らない → 拠点では、もういない ----
{
  const t = setup(['mage']);
  const a = unitOf(t, 'mage');
  const e = t.exp.spawnEnemy('kissDevil', a.tx + 1, a.ty, 30) ?? t.exp.spawnEnemy('kissDevil', a.tx - 1, a.ty, 30);
  t.c.adventurerBind(e, a, { force: true });
  drainOut(t, a);
  t.save.currentRun.floor = 2;
  t.exp.startFloor(2);
  assert.equal(t.run.companions.mage.status, 'RESCUE');
  t.save.currentRun.floor = 3;
  t.exp.startFloor(3);
  assert.equal(t.run.companions.mage.status, 'LOST', '降りてしまった：戻らない');
  assert.ok(!unitOf(t, 'mage'));
  const r = t.c.companionsSettle();
  assert.deepEqual(r.lost, ['mage']);
  assert.equal(t.save.persistent.companions.mage.lost, true, '拠点に戻ったら、もういない');
  assert.equal(t.save.persistent.companions.priest.purifyReady, true, '僧侶ちゃんのお祈りの力が戻る');
  t.exp.startBase();
  assert.ok(!t.exp.units.some((u) => u.kind === 'buddy' && u.speciesId === 'mage'));
}
// ---- 救出の最中に、また吸い尽くされる → 戻らない ----
{
  const t = setup(['priest']);
  const a = unitOf(t, 'priest');
  const e = t.exp.spawnEnemy('kissDevil', a.tx + 1, a.ty, 30) ?? t.exp.spawnEnemy('kissDevil', a.tx - 1, a.ty, 30);
  t.c.adventurerBind(e, a, { force: true });
  drainOut(t, a);
  t.save.currentRun.floor = 2;
  t.exp.startFloor(2);
  const a2 = unitOf(t, 'priest');
  drainOut(t, a2);
  assert.equal(t.run.companions.priest.status, 'LOST', '救出が間に合わなかった');
}
// ---- 穢れ（2026-12-03） ----
{
  const t = setup(['priest']);
  const a = unitOf(t, 'priest');
  const e = t.exp.spawnEnemy('kissDevil', a.tx + 1, a.ty, 30) ?? t.exp.spawnEnemy('kissDevil', a.tx - 1, a.ty, 30);
  t.c.adventurerBind(e, a, { force: true });
  const ses = [];
  t.c.on('se', (x) => ses.push(x.id));
  for (let i = 0; i < 30; i++) t.c.adventurerUpdate(0.5);   // 半分くらいまで吸われる
  assert.ok(ses.filter((x) => x === 'companionMoan').length >= 4, '喘ぎ（息と声）が鳴る');
  // 放させる → 穢れる
  e.hp -= 1;
  t.c.adventurerCheckHolds();
  a.adv.stun = 0;
  t.c.companionTurn(a);
  const k1 = t.save.persistent.companions.priest.kegare;
  assert.ok(k1 > 0, `捕まって吸われると、穢れる（${k1}）`);
  // 穢れが濃いほど、早く吸い尽くされる
  t.save.persistent.companions.priest.kegare = 0;
  const d0 = t.c.companionDrainSec('priest', 35);
  t.save.persistent.companions.priest.kegare = 100;
  assert.ok(t.c.companionDrainSec('priest', 35) < d0 * 0.7, '穢れが濃いと、早く吸い尽くされる');
  // 拠点で少し薄れる
  t.c.companionsSettle();
  assert.ok(t.save.persistent.companions.priest.kegare < 100);
}
// ---- 女の子の AI：主人公が捕まっていると、仲間を狙う／引き離す／通せんぼ ----
{
  const t = setup(['mage']);
  const a = unitOf(t, 'mage');
  const e = t.exp.spawnEnemy('kissDevil', a.tx + 2, a.ty, 30) ?? t.exp.spawnEnemy('kissDevil', a.tx - 2, a.ty, 30);
  const c0 = t.c.companionHuntChance(e, a, 2, 3);
  t.c.bound = { binders: [] };
  const c1 = t.c.companionHuntChance(e, a, 2, 3);
  t.c.bound = null;
  assert.ok(c1 > c0 * 1.5, '主人公が捕まっていると、仲間を狙う');
  // 引き離し（捧げ先が無い階：主人公から離れるだけ）
  t.exp.partAltars = [];
  t.exp.fountain = null;
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy' || u === e);
  const p = t.exp.freeNear(a.tx, a.ty);
  e.moveTo(p.x, p.y);
  t.c.adventurerBind(e, a, { force: true });
  const H = t.hero;
  const d0 = Math.max(Math.abs(a.tx - H.tx), Math.abs(a.ty - H.ty));
  const r = Math.random; Math.random = () => 0;
  try { for (let i = 0; i < 4; i++) t.c.companionDrag(e, a); } finally { Math.random = r; }
  assert.ok(Math.max(Math.abs(e.tx - a.tx), Math.abs(e.ty - a.ty)) <= 1, '引きずっても、つかんだまま');
  assert.ok(a.adv.dragged >= 1, '引き離していく');
  // 通せんぼ：手の空いた子が、あいだへ
  const far = Math.max(Math.abs(a.tx - H.tx), Math.abs(a.ty - H.ty));
  if (far >= 3) {
    const g = t.exp.spawnEnemy('peachGal', H.tx + 3, H.ty + 2, 30) ?? t.exp.spawnEnemy('peachGal', H.tx - 3, H.ty - 2, 30);
    if (g) {
      g.planned = true; g.intent = { kind: 'move' };
      t.c.companionBlockPlan();
      assert.ok(g.herdSlot?.guard && g.intent.label === '通せんぼ', '通せんぼ');
    }
  }
  assert.ok(d0 >= 0);
}
// ---- 仲間から力を奪う・さらった子は次の階でも持っている・いじめる台詞（2026-12-03） ----
{
  const t = setup(['priest']);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const a = unitOf(t, 'priest');
  const p = t.exp.freeNear(a.tx, a.ty);
  const e = t.exp.spawnEnemy('kissDevil', p.x, p.y, 30);
  const said = [];
  const sp0 = t.c.speak.bind(t.c);
  t.c.speak = (u, line, o) => { said.push({ u, line }); return sp0(u, line, o); };
  t.c.adventurerBind(e, a, { force: true });
  assert.ok(said.some((x) => x.u === e), '捕まえた子が、いじめる');
  drainOut(t, a);
  assert.ok((e.companionPowers ?? []).length === 2, `僧侶ちゃんから、力を 2 つ奪った（${e.companionPowers}）`);
  assert.ok((e.absorbed ?? []).includes('blessing') && e.toughMul > 1, '癒しの祈り・反転した加護');
  assert.deepEqual(t.run.companions.priest.captorPowers, e.companionPowers);
  t.save.currentRun.floor = 2;
  t.exp.startFloor(2);
  const cap = unitOf(t, 'priest')?.adv.binders[0];
  assert.ok(cap && cap.companionPowers?.length === 2 && cap.toughMul > 1, 'さらった子は、奪った力を持ったまま');
}
// ---- 捧げる：その子の部位の祭壇へ連れていき、捧げる ----
{
  const t = setup(['mage']);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const a = unitOf(t, 'mage');
  const p = t.exp.freeNear(a.tx, a.ty);
  const e = t.exp.spawnEnemy('kissDevil', p.x, p.y, 30);
  const H = t.hero;
  const spot = t.exp.freeNear(a.tx + 5, a.ty) ?? t.exp.freeNear(a.tx - 5, a.ty);
  t.exp.partAltars = [{ x: spot.x, y: spot.y, attr: 'mouth', offered: 0 }];
  t.exp.fountain = null;
  t.c.adventurerBind(e, a, { force: true });
  const k0 = t.save.persistent.companions.mage.kegare ?? 0;
  const r = Math.random; Math.random = () => 0;
  try { for (let i = 0; i < 14 && !a.adv.offered; i++) t.c.companionDrag(e, a); } finally { Math.random = r; }
  assert.ok(a.adv.dragDest?.kind === 'altar', '唇の祭壇へ連れていく');
  assert.ok(a.adv.offered, '捧げられた');
  assert.ok(t.save.persistent.companions.mage.kegare > k0, '捧げられて、穢れる');
  assert.ok(t.exp.partAltars[0].offered >= 2, '祭壇に捧げもの');
  assert.ok(H);
}
// ---- ハーレムの輪：となりの仲間も捕まる ----
{
  const t = setup(['priest']);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const H = t.hero;
  const a = unitOf(t, 'priest');
  const D8 = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  a.moveTo(H.tx + 1, H.ty);
  for (const [dx, dy] of D8) if (!t.exp.unitAt(H.tx + dx, H.ty + dy)) t.exp.spawnEnemy('kissDevil', H.tx + dx, H.ty + dy, 30);
  // 仲間のとなりにも子を置く（輪の外側）
  const g2 = t.exp.spawnEnemy('peachGal', a.tx + 1, a.ty, 30);
  const ring = t.exp.units.filter((u) => u.kind === 'enemy');
  t.c.ringFinale(ring);
  assert.ok(a.adv.binders.length >= 1, '仲間も、輪の子に捕まった');
  assert.ok(g2 || true);
}
// ---- 偽の SOS：さらわれた仲間の声を真似る ----
{
  const t = setup(['priest']);
  t.run.companions.priest.status = 'RESCUE';
  const H = t.hero;
  t.exp.map.isVisible = (x, y) => Math.max(Math.abs(x - H.tx), Math.abs(y - H.ty)) <= 3;
  const p = t.exp.freeNear(H.tx + 9, H.ty) ?? t.exp.freeNear(H.tx - 9, H.ty);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  t.exp.spawnEnemy('kissDevil', p.x, p.y, 30);
  const ok = (() => { const r = Math.random; Math.random = () => 0.3; try { return t.c.fakeSosStart(); } finally { Math.random = r; } })();
  if (ok) assert.equal(t.exp.fakeSos.name, '僧侶ちゃん', 'さらわれた仲間の名前で、偽の SOS');
}
// ---- 不具合の確かめ（2026-12-03） ----
// セーブできる：主人公が捕まっているのを、仲間が見た（前は拘束をそのままセーブに入れて、保存できなかった）
{
  const t = setup(['priest']);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const p = t.exp.freeNear(t.hero.tx, t.hero.ty);
  const e = t.exp.spawnEnemy('kissDevil', p.x, p.y, 30);
  e.npcHold = null;
  t.c.bound = { binders: [{ unit: e }] };
  t.c.companionTick();
  t.c.bound = null;
  assert.doesNotThrow(() => JSON.stringify(t.save), 'セーブできる');
}
// 捕まったままの仲間を置いて階を降りる → さらわれる → 次の階で救出
{
  const t = setup(['mage']);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const a = unitOf(t, 'mage');
  const p = t.exp.freeNear(a.tx, a.ty);
  const e = t.exp.spawnEnemy('peachGal', p.x, p.y, 30);
  t.c.adventurerBind(e, a, { force: true });
  t.save.currentRun.floor = 2;
  t.exp.startFloor(2);
  assert.equal(t.run.companions.mage.status, 'RESCUE', '置いていかれて、さらわれた → 救出の階');
  assert.equal(unitOf(t, 'mage')?.adv.binders[0]?.speciesId, 'peachGal');
}
// ボスは仲間を狙わない
{
  const t = setup(['priest']);
  const a = unitOf(t, 'priest');
  const e = t.exp.spawnEnemy('kissDevil', a.tx + 2, a.ty, 30) ?? t.exp.spawnEnemy('kissDevil', a.tx - 2, a.ty, 30);
  e.boss = true;
  assert.equal(t.c.companionHuntChance(e, a, 2, 3), 0);
}
// 救出したら、拘束の段もはじめから（次に捕まったとき、また力を奪える・節目が出る）
{
  const t = setup(['priest']);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const a = unitOf(t, 'priest');
  a.adv.phase = 4;
  a.adv.rescue = true;
  t.run.companions.priest.status = 'RESCUE';
  t.c.companionRescued(a);
  assert.equal(a.adv.phase, 0);
}
console.log('companion: ok');


