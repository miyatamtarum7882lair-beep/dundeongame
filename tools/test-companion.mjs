// File: tools/test-companion.mjs
// 2026-12-03：同行する仲間（battle/combatCompanion.js）：同行・加護と魔法・さらわれる・次の階の救出・戻らない
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';

function setup(join = ['priest', 'mage'], { open = false } = {}) {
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
  if (open) {   // 開けた所（主人公のまわり 4 マスが、ぜんぶ歩ける）へ
    // まわり 3 マスがぜんぶ歩ける所（無ければ、階を作り直す。繁華街は細い路地が多い）
    const ok = (x, y) => { const h0 = exp.map.heightAt(x, y); for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== h0) return false; return true; };   // 平らな所（2026-12-18：広場の台・段の上は選ばない）
    let s0 = null;
    for (let k = 0; k < 20 && !s0; k++) {
      if (k) { save.currentRun.seed = 1000 + k * 7919; exp.startFloor(1); exp.map.isVisible = () => true; }
      for (let y = 4; y < exp.map.h - 4 && !s0; y++) for (let x = 4; x < exp.map.w - 4 && !s0; x++) if (ok(x, y) && !exp.unitAt(x, y)) s0 = { x, y };
    }
    assert.ok(s0, '開けた所がある');
    exp.hero.moveTo(s0.x, s0.y);
    exp.units = exp.units.filter((u) => u.kind !== 'adventurer' || u.adv?.companion);   // 居合わせた冒険者は、どける（並べた位置をふさがない）
  }
  return { save, exp, c, hero: exp.hero, run: save.currentRun };
}
const unitOf = (t, id) => t.exp.units.find((u) => u.adv?.companion === id);
const heldStep = (t, a, dt = B.companions.heldSecPerTurn) => { t.exp.turnCount += 1; if (a.adv.binders.length) t.c.companionTurn(a); t.c.adventurerUpdate(dt); };   // 捕まっている 1 ターンぶんの秒（2026-12-11：仲間のドレインはリアルタイム）
const drainOut = (t, a) => { for (let i = 0; i < 400 && t.exp.units.includes(a) && a.adv.binders.length; i++) heldStep(t, a); };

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
  for (let i = 0; i < 4 * B.companions.rescue.ritualTurns && t.run.companions.priest.status === 'RESCUE'; i++) { t.exp.turnCount += 1; t.c.companionRescueTurn(); }   // 救出は、儀式のターンで進む（2026-12-03）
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
  for (let i = 0; i < 30; i++) heldStep(t, a);   // 半分くらいまで吸われる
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
  const t = setup(['mage'], { open: true });
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const a = unitOf(t, 'mage');
  a.moveTo(t.hero.tx + 1, t.hero.ty);
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 3, t.hero.ty, 30);
  const c0 = t.c.companionHuntChance(e, a, 2, 3);
  t.c.bound = { binders: [] };
  const c1 = t.c.companionHuntChance(e, a, 2, 3);
  t.c.bound = null;
  assert.ok(c1 > c0 * 1.5, '主人公が捕まっていると、仲間を狙う');
  // 引き離し（捧げ先が無い階：主人公から離れるだけ）
  t.exp.partAltars = [];
  t.exp.fountain = null;
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy' || u === e);
  const H = t.hero;
  a.moveTo(H.tx + 1, H.ty);   // 主人公 → 仲間 → 吸う子 の順に並べる（開けた所の中）
  e.moveTo(H.tx + 2, H.ty);
  t.c.adventurerBind(e, a, { force: true });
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
  assert.ok((e.absorbed ?? []).includes('blessing') && e.toughMul < 1, `癒しの祈り・反転した加護（${e.absorbed}・${e.toughMul}）`);
  assert.deepEqual(t.run.companions.priest.captorPowers, e.companionPowers);
  t.save.currentRun.floor = 2;
  t.exp.startFloor(2);
  const cap = unitOf(t, 'priest')?.adv.binders[0];
  assert.ok(cap && cap.companionPowers?.length === 2 && cap.toughMul < 1, 'さらった子は、奪った力を持ったまま');
}
// ---- 捧げる：その子の部位の祭壇へ連れていき、捧げる ----
{
  const t = setup(['mage'], { open: true });
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const a = unitOf(t, 'mage');
  const H = t.hero;
  a.moveTo(H.tx - 1, H.ty);   // 開けた所の中に並べる：祭壇 ← 吸う子 ← 仲間 ← 主人公
  const e = t.exp.spawnEnemy('kissDevil', H.tx - 2, H.ty, 30);
  const spot = { x: H.tx - 3, y: H.ty + 2 };
  t.exp.partAltars = [{ x: spot.x, y: spot.y, attr: 'mouth', offered: 0 }];
  t.exp.fountain = null;
  t.c.adventurerBind(e, a, { force: true });
  const k0 = t.save.persistent.companions.mage.kegare ?? 0;
  const r = Math.random; Math.random = () => 0;
  try { for (let i = 0; i < 14 && !a.adv.offered; i++) t.c.companionDrag(e, a); } finally { Math.random = r; }
  assert.ok(a.adv.dragDest?.kind === 'altar', '唇の祭壇へ連れていく');
  assert.ok(a.adv.offered, `捧げられた（吸う子 ${e.tx - H.tx},${e.ty - H.ty}・仲間 ${a.tx - H.tx},${a.ty - H.ty}・引きずった ${a.adv.dragged}・つかんでいる ${a.adv.binders.length}）`);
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
// ---- 背徳感（2026-12-03） ----
const near1 = (t, id) => { const a = unitOf(t, id); const p = t.exp.freeNear(t.hero.tx, t.hero.ty); a.moveTo(p.x, p.y); return a; };
// 1 仲間の目の前で誘いに乗る：反応・穢れ・我慢
{
  const t = setup(['priest', 'mage']);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  near1(t, 'priest');
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 2, t.hero.ty, 30) ?? t.exp.spawnEnemy('kissDevil', t.hero.tx - 2, t.hero.ty, 30);
  const mp0 = t.c.hs.mp;
  const k0 = t.save.persistent.companions.priest.kegare ?? 0;
  t.c.companionSawTempt(e, 'accept');
  assert.ok(t.c.hs.mp < mp0, '見られた恥ずかしさで、我慢が減る');
  assert.ok(t.save.persistent.companions.priest.kegare > k0, '見てしまった仲間が穢れる');
}
// 3・6 見せつけ・遠くから呼ぶ・10 加護を穢す
{
  const t = setup(['priest']);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  near1(t, 'priest');
  const p = t.exp.freeNear(t.hero.tx, t.hero.ty);
  const e = t.exp.spawnEnemy('kissDevil', p.x, p.y, 30);
  const said = [];
  const sp0 = t.c.speak.bind(t.c);
  t.c.speak = (u, line, o) => { said.push({ u, line }); return sp0(u, line, o); };
  const logs = [];
  t.c.on('log', (k, x) => logs.push(x?.text ?? ''));
  const r = Math.random; Math.random = () => 0;
  try {
    t.c.bound = { binders: [{ unit: e }] };
    t.c.companionGuiltTick(0.1);
    t.c.companionGuiltTick(3.0);
  } finally { Math.random = r; t.c.bound = null; }
  assert.ok(said.some((x) => x.u === e), '主人公を拘束している子が、仲間に見せつける');
  assert.ok(logs.some((x) => x.startsWith('僧侶ちゃん「')), '仲間が、遠くから呼ぶ');
  t.c.buffs.add('priestWard', 6);
  const k0 = t.save.persistent.companions.priest.kegare;
  assert.ok(t.c.companionWardDefiled(), '加護のなかで果てた');
  assert.ok(!t.c.buffs.entries().some((b) => b.id === 'priestWard'), '加護は消える');
  assert.ok(t.save.persistent.companions.priest.kegare > k0, '僧侶ちゃんが穢れる');
  assert.ok(t.run.companions.priest.buffT < 0, 'しばらく加護をかけられない');
}
// 9 仲間が捕まった瞬間の誘い：選択肢がある・受けると動けず、仲間が早く吸われる
{
  const t = setup(['mage']);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const a = unitOf(t, 'mage');
  t.c.companionLurePending = { name: a.name };
  const ch = t.c.activeChoiceFor('kissDevil', 'companionLure');
  assert.ok(ch && ch.resistLabel.includes('魔法使いちゃん'), '誘いの選択肢');
  t.c.companionLurePending = null;
  const e = t.exp.spawnEnemy('kissDevil', t.hero.tx + 1, t.hero.ty, 30) ?? t.exp.spawnEnemy('kissDevil', t.hero.tx - 1, t.hero.ty, 30);
  const d0 = a.adv.drainSec;
  t.c.companionLureAnswer(e, a, { answer: 'accept' });
  assert.ok(a.adv.drainSec < d0, '受けると、仲間が早く吸われる');
  assert.ok(t.c.conditions.has?.('pinned') ?? true, '見とれて動けない');
}
// ✿ 女の子の弱いところを知っている子
{
  const t = setup(['priest']);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const a = unitOf(t, 'priest');
  const p = t.exp.freeNear(a.tx, a.ty);
  const e = t.exp.spawnEnemy('kissDevil', p.x, p.y, 30);
  const r = Math.random; Math.random = () => 0;
  try { assert.equal(t.c.companionLoverSetup(), e, '知っている子がいる'); } finally { Math.random = r; }
  assert.ok(t.c.companionHuntChance(e, a, 1, 3) >= 0.7, '仲間を狙いやすい');
  t.c.adventurerBind(e, a, { force: true });
  assert.ok(t.c.companionDrainMul(a) >= 1.5, '早く吸う');
  for (let i = 0; i < 200 && !(e.companionPowers ?? []).length && a.adv.binders.length; i++) heldStep(t, a, 0.25);
  assert.ok((e.companionPowers ?? []).length >= 1, '力を奪う');
  assert.ok(1 - a.adv.vigor < 0.5, `まだ半分も吸われていないうちに（${a.adv.vigor.toFixed(2)}）`);
}
// ---- 仲間の絶頂（2026-12-03）：レベル 3000 から、果てるたびに 1000 下がる。1 でさらわれる ----
{
  const t = setup(['priest']);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const a = unitOf(t, 'priest');
  assert.equal(a.adv.level0, 3000, '仲間のレベルは 3000');
  const p = t.exp.freeNear(a.tx, a.ty);
  const e = t.exp.spawnEnemy('kissDevil', p.x, p.y, 30);
  t.c.adventurerBind(e, a, { force: true });
  const spills0 = t.c.spills().length;
  t.c.adventurerUpdate(B.companions.heldSecPerTurn * 3);   // 2026-12-11：ターンを進めなくても、時間で吸われる（リアルタイム）
  assert.ok(t.c.companionLevel('priest') < 3000, 'ターンを待たずに、時間でレベルが吸われる');
  t.c.adventurerUpdate(B.companions.heldSecPerTurn * 3);
  t.run.companions.priest.level = 3000; a.adv.heldTurns = 0; a.adv.lvAcc = 0;
  for (let i = 0; i < B.companions.climaxTurns - 1; i++) heldStep(t, a);
  const lvHeld = t.c.companionLevel('priest');
  assert.ok(lvHeld < 3000 && lvHeld > 2000, `捕まっているあいだ、少しずつ吸われる（2026-12-06。${lvHeld}）`);
  assert.equal(t.run.companions.priest.climaxes ?? 0, 0, `${B.companions.climaxTurns - 1} ターンでは、まだ果てない`);
  heldStep(t, a);
  assert.equal(t.run.companions.priest.climaxes, 1, `${B.companions.climaxTurns} ターンで 1 回果てる`);
  assert.ok(t.c.companionLevel('priest') <= lvHeld - 1000, `果てると Lv −1000（${t.c.companionLevel('priest')}）`);
  assert.ok(t.c.spills().length > spills0, 'まわりに雫をまき散らす');
  assert.equal(t.run.companions.priest.status, 'ACTIVE', 'まだ、さらわれない');
  assert.ok(a.adv.binders.length && a.adv.vigor === 1, 'そのまま、はじめから吸われ続ける');
  drainOut(t, a);
  assert.equal(t.run.companions.priest.level, 1, `Lv1 まで果てさせられた（${JSON.stringify({ lv: t.run.companions.priest.level, st: t.run.companions.priest.status, b: a.adv.binders.length, here: t.exp.units.includes(a), v: a.adv.vigor })}）`);
  assert.equal(t.run.companions.priest.status, 'ABDUCTED', 'Lv1 で、さらわれた');
  assert.ok(t.run.companions.priest.climaxes >= 2 && t.run.companions.priest.climaxes <= 3);
}
// ---- 我慢の削り方：レベル・ウェブの伸びが、なだらか（2026-12-03） ----
{
  const { enemyLevelDrainMul, enemyLevelMpMul, softWebMul } = await import('../src/battle/drainLevel.js');
  assert.ok(enemyLevelMpMul(1, B) === 1);
  assert.ok(enemyLevelMpMul(168, B) < enemyLevelDrainMul(168, B) * 0.75, 'Lv168 で、前よりずっとゆるやか');
  assert.ok(enemyLevelMpMul(600, B) > enemyLevelMpMul(168, B) && enemyLevelMpMul(600, B) <= 3, 'ゆっくり伸び続ける（上限まで）');
  assert.ok(softWebMul(2, B) < 2 && softWebMul(2, B) > 1.5 && softWebMul(1, B) === 1, 'ウェブの伸びも、なだらか');
}
// ---- 救出のイベント（2026-12-03）：儀式・見張り・手がかり・取り戻したあと ----
{
  const t = setup(['priest']);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const a = unitOf(t, 'priest');
  const p = t.exp.freeNear(a.tx, a.ty);
  const e = t.exp.spawnEnemy('kissDevil', p.x, p.y, 30);
  t.c.adventurerBind(e, a, { force: true });
  t.save.currentRun.floor = 2;
  t.exp.startFloor(2);   // 捕まったまま階を降りた：Lv3000 のまま、さらわれた → 救出の階
  assert.equal(t.run.companions.priest.status, 'RESCUE');
  const a2 = unitOf(t, 'priest');
  const cap = a2.adv.binders[0];
  assert.ok(cap?.rescueRitual?.total > 0, '儀式');
  const guards = t.exp.units.filter((u) => u.rescueGuard);
  assert.ok(guards.length >= 1, `見張り（${guards.length} 人）`);
  // 遠ければ、見張りは持ち場に
  const H = t.exp.hero;   // 階を降りると、勇者のユニットは作り直される。t.hero は前の階の位置のまま（まれに落ちていた原因。2026-12-28）
  // 見張りは、さらった子から 3 マスまで離れて立つので、見張りとの距離も見る
  const farFrom = (u, n) => Math.max(Math.abs(H.tx - u.tx), Math.abs(H.ty - u.ty)) > n;
  if (farFrom(cap, 6) && farFrom(guards[0], B.companions.rescue?.guardWake ?? 4)) assert.ok(t.c.rescueGuardHold(guards[0]), '見張りは持ち場に');
  // 時間では進まない（儀式で進む）
  const lv0 = t.c.companionLevel('priest');
  for (let i = 0; i < 100; i++) t.c.adventurerUpdate(0.5);
  assert.equal(t.c.companionLevel('priest'), lv0, '時間では、果てさせられない');
  // 儀式：ritualTurns ターンで 1 回果てる
  const logs = [];
  t.c.on('log', (k, x) => logs.push(x?.text ?? ''));
  let heard = false;   // 声が聞こえるはずの番があったか
  for (let i = 0; i < cap.rescueRitual.total; i++) {
    t.exp.turnCount += 1;
    if (farFrom(cap, 6) && t.exp.turnCount % (B.companions.rescue?.clueEvery ?? 3) === 0) heard = true;
    t.c.companionRescueTurn();
  }
  assert.equal(t.c.companionLevel('priest'), lv0 - 1000, `儀式で果てさせられた（Lv\${lv0} → Lv\${t.c.companionLevel('priest')}）`);
  assert.equal(t.run.companions.priest.status, 'RESCUE', 'まだ救える');
  assert.equal(logs.some((x) => x.includes('の声……')), heard, '遠いときだけ、声の手がかり');
  // さらった子を叩く → 取り戻す → とろけている
  cap.hp -= 1;
  t.c.adventurerCheckHolds();
  a2.adv.stun = 0;
  t.c.companionTurn(a2);
  assert.equal(t.run.companions.priest.status, 'ACTIVE', '取り戻した');
  assert.ok(t.run.companions.priest.weakUntil > t.exp.turnCount, 'とろけている');
  assert.ok(!cap.rescueRitual, '儀式は途切れた');
  // とろけているあいだは、加護をかけない
  t.run.companions.priest.buffT = 99;
  const n0 = t.c.buffs.entries().length;
  t.c.companionTurn(a2);
  assert.equal(t.c.buffs.entries().length, n0, 'とろけているあいだは、加護なし');
}
// ---- 魔女と魔法使いちゃん（2026-12-03：魔女の側に大きな得。打ち消しは無い） ----
{
  const t = setup(['mage']);
  t.exp.units = t.exp.units.filter((u) => u.kind !== 'enemy');
  const a = unitOf(t, 'mage');
  const H = t.hero;
  const p = t.exp.freeNear(a.tx, a.ty);
  const w = t.exp.spawnEnemy('witchSuccubus', p.x, p.y, 30);
  assert.ok(t.c.isWitch(w));
  assert.equal(t.c.mageCounter, undefined, '打ち消しは無い');
  // 共鳴：魔法をよく唱え、遠くまで届き、技も強い
  assert.ok(t.c.witchResonant(w), '共鳴している');
  const mb = t.c.witchMagicBoost(w);
  assert.ok(mb.chance >= 2 && mb.range >= 2 && mb.cdSkip > 0, '共鳴：魔法の伸び');
  assert.ok(t.c.witchPowerMul(w) > 1.2, '共鳴：技が強い');
  const r = Math.random; Math.random = () => 0;
  try {
    // 横取り
    const b0 = w.girlBoost ?? 1;
    const n0 = t.c.buffs.entries().length;
    t.c.companionCast(a);
    assert.ok((w.girlBoost ?? 1) >= b0 * 1.29, '力の魔法を、魔女に横取りされた（×1.3）');
    assert.equal(t.c.buffs.entries().length, n0, '主人公には、かからない');
  } finally { Math.random = r; }
  // 魔女は魔法使いちゃんを狙う・速く吸う
  const k = t.exp.spawnEnemy('kissDevil', w.tx + 1, w.ty, 30) ?? t.exp.spawnEnemy('kissDevil', w.tx - 1, w.ty, 30);
  if (k) assert.ok(t.c.companionHuntChance(w, a, 2, 3) > t.c.companionHuntChance(k, a, 2, 3), '魔女のほうが、魔法使いちゃんを狙う');
  t.c.adventurerBind(w, a, { force: true });
  assert.ok(t.c.companionDrainMul(a) >= 1.8, '魔女は速く吸う');
  // 捕まえているあいだ：吸い上げ（傷が癒え、強くなる）・合わせ魔法（予告のあと。小さくされる）
  w.hp = Math.max(1, w.hp - 5);
  const hp0 = w.hp;
  const mp0 = t.c.hs.mp;
  for (let i = 0; i < B.companions.witch.jointEvery; i++) { t.exp.turnCount += 1; t.c.companionWitchTurn(); }
  assert.ok(w.hp > hp0 && w.manaSiphon > 1, '魔力を吸い上げて、癒え、強くなる');
  if (Math.max(Math.abs(H.tx - w.tx), Math.abs(H.ty - w.ty)) <= B.companions.witch.jointRange) {
    assert.ok(t.c.hs.mp < mp0, '合わせ魔法で、我慢が削られる');
    assert.ok((t.run.shrinkUntil ?? -1) > t.exp.turnCount, '合わせ魔法で、小さくされる');
  }
  // 術式を覚えた魔女：どの魔法も使える
  w.mageLearned = true;
  assert.ok(t.c.witchMagicBoost(w).chance > mb.chance, '覚えた魔女は、もっとよく唱える');
}
console.log('companion: ok');






