// File: tools/test-combo-plots.mjs
// 2026-12-07：組み合わせの企み（battle/combatPlot.js・data/comboSchemes.js）
//   A 呼び寄せ（叩けば途切れる）・相談（頭上の札・叩けば崩れる）
//   B 行き止まり・転ばせて座る（仲間は起こしてくれない）・3 人のハートの檻（誰か 1 人を倒すまで）
//   C 見せつけ（主人公の経験値が、もう一人へ）・催眠の鐘・組の二人で同じ冒険者を
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ADVENTURERS_BY_ID } from '../src/data/adventurers.js';
import { COMBO_BY_ID2 } from '../src/data/girlCombos.js';
import { SCHEME_OF, SCHEMES } from '../src/data/comboSchemes.js';
import { chebyshev } from '../src/dungeon/gridMath.js';

const S = { ...B.girlCombo.scheme, callChance: 1, callSpawnChance: 1, planChance: 1, showChance: 1, herdChance: 1 };   // 運の分岐は、必ず起こす

function setup({ join = [] } = {}) {
  const save = createDefaultSave();
  save.currentRun.stageId = 'district';
  Object.assign(save.currentRun.hero, { level: 3000, hpLevel: 3000, mp: 1000, maxMp: 1000 });
  for (const id of join) save.persistent.companions[id].join = true;
  const exp = new Exploration(B, save);
  const c = exp.combat;
  c.later = (_s, fn) => fn();
  c.schemeCfg = () => S;
  if (join.length) c.companionsStartRun();
  const ok = (x, y) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s0 = null;
  for (let k = 0; k < 30 && !s0; k++) {
    save.currentRun.seed = 500 + k * 7919;
    exp.startFloor(1);
    for (let y = 5; y < exp.map.h - 5 && !s0; y++) for (let x = 5; x < exp.map.w - 5 && !s0; x++) if (ok(x, y)) s0 = { x, y };
  }
  assert.ok(s0, '開けた所がある');
  exp.castWeights = null;   // 「◯◯だけ」の特別な階に当たる種では、呼んだ相方が来ない（それは正しい）。ここは、ふつうの階で確かめる
  exp.map.isVisible = () => true;
  exp.units = exp.units.filter((u) => u.kind === 'hero' || u.adv?.companion);
  const hero = exp.hero;
  hero.tx = s0.x; hero.ty = s0.y; hero.fromX = s0.x; hero.fromY = s0.y;
  for (const a of exp.units.filter((u) => u.adv?.companion)) { a.tx = s0.x - 3; a.ty = s0.y + 3; }
  exp.turnCount = 100;
  return { save, exp, c, hero };
}
const at = (t, id, dx, dy) => t.exp.spawnEnemy(id, t.hero.tx + dx, t.hero.ty + dy, 10);
const plotOf = (t) => t.exp.scheme;

// ---- データ ----
{
  for (const [id, kind] of Object.entries(SCHEME_OF)) {
    assert.ok(COMBO_BY_ID2[id], `組 ${id} がある`);
    assert.ok(SCHEMES[kind], `企み ${kind}`);
  }
  for (const [k, D] of Object.entries(SCHEMES)) assert.ok((D.label || k === 'strike') && D.plan?.length >= 2, `${k}：札と相談の台詞`);
}

// ---- A 呼び寄せ：この階にいない相方を呼ぶ。2 番で駆けつけて、そのまま相談へ ----
{
  const t = setup();
  const e = at(t, 'kissBunny', 3, 0);
  assert.equal(t.c.schemeAct(e), true, '呼びはじめる');
  assert.ok(e.schemeCall, '呼んでいる');
  assert.equal(t.c.schemeAct(e), true);
  assert.equal(t.c.schemeAct(e), true, '呼び終えた');
  assert.equal(e.schemeCall, null);
  const mate = t.exp.units.find((u) => u.kind === 'enemy' && u !== e);
  assert.ok(mate && chebyshev(mate.tx, mate.ty, e.tx, e.ty) <= 2, `相方が、そばに駆けつけた（${mate?.speciesId}）`);
  assert.ok(plotOf(t)?.ids.includes(e.id) && plotOf(t).ids.includes(mate.id), '二人で相談に入った');
  assert.equal(plotOf(t).phase, 'plan');
}
// 呼んでいるあいだに叩くと、途切れる
{
  const t = setup();
  const e = at(t, 'kissBunny', 3, 0);
  t.c.schemeAct(e);
  e.hp -= 1;
  assert.equal(t.c.schemeAct(e), false, '叩かれた：いつもの行動へ');
  assert.equal(e.schemeCall, null, '呼び声が途切れた');
  assert.equal(t.exp.units.filter((u) => u.kind === 'enemy').length, 1, '相方は来ない');
  assert.equal(t.c.schemeAct(e), false, '呼ぶのは 1 人 1 回');
}

// ---- A 相談：組の子がそろうと企みを立てる。予告のあいだに 2 回叩くと崩れる ----
{
  const t = setup();
  const a = at(t, 'sweetOnee', 3, 0);
  const b = at(t, 'pinkBreathImp', 3, 1);
  t.c.schemeTurn();
  const s = plotOf(t);
  assert.ok(s && s.phase === 'plan' && s.left === S.planTurns, '企みを立てた');
  t.c.comboTags?.(); t.c.schemeTags();
  assert.match(a.comboTag.text, /^企み・.+（あと 3）$/, `頭上の札（${a.comboTag.text}）`);
  assert.equal(t.c.schemeAct(a), true, '相談のあいだは、企みのとおりに');
  a.hp -= 1; t.c.schemeTurn();
  b.hp -= 1; t.c.schemeTurn();
  assert.equal(plotOf(t), null, '2 回叩いて、崩した');
  assert.ok(t.exp.schemeReady > t.exp.turnCount, '次の企みまで、間がある');
  t.c.schemeTurn();
  assert.equal(plotOf(t), null, '間のあいだは、立てない');
}
// 予告が尽きると動きだす。先導の子が隣に来たら、組み合わせ技で決める
{
  const t = setup();
  const a = at(t, 'sweetOnee', 3, 0);
  at(t, 'pinkBreathImp', 3, 1);
  t.c.schemeTurn();
  for (let i = 0; i < S.planTurns; i++) t.c.schemeTurn();
  const s = plotOf(t);
  assert.equal(s.phase, 'run', '動きだした');
  a.tx = t.hero.tx + 1; a.ty = t.hero.ty;
  let fired = null;
  const orig = t.c.comboAttack.bind(t.c);
  t.c.comboAttack = (x, y, o) => { fired = o; return orig(x, y, o); };
  t.c.schemeAct(s.ids[0] === a.id ? a : t.exp.units.find((u) => u.id === s.ids[0]));
  assert.ok(fired, '組み合わせ技で決めた');
  assert.equal(plotOf(t), null);
}

// ---- B 行き止まり：まわりの空きが無くなったら、組み合わせ技 ×boost ----
{
  const t = setup();
  const a = at(t, 'crowdOnee', 1, 0);
  const b = at(t, 'bigHipBunny', -1, 0);
  t.c.schemeStart(COMBO_BY_ID2.deadEndHips, [a, b]);
  assert.equal(plotOf(t).kind, 'deadEnd');
  plotOf(t).left = 1; t.c.schemeTurn();
  assert.equal(plotOf(t).phase, 'run');
  assert.equal(t.c.schemeCornered(), false, 'まだ開けている');
  t.c.schemeCornered = () => true;   // 壁ぎわまで追いこんだ
  let fired = null;
  t.c.comboAttack = (_x, _y, o) => { fired = o; };
  t.c.stage = { canStart: () => true, begin: () => {} };
  t.c.schemeTurn();
  assert.equal(fired?.boost, S.deadEnd.boost, '行き止まり：強い');
  assert.match(fired.boostTag, /行き止まり/);
}

// ---- B 転ばせて座る：足の子が払う → 倒れて動けない → 尻の子が座る（仲間は起こしてくれない） ----
{
  const t = setup({ join: ['priest'] });
  const foot = at(t, 'soleImp', 1, 0);
  const hip = at(t, 'hipOnee', 0, 3);
  t.c.schemeStart(COMBO_BY_ID2.tripSit, [hip, foot]);
  const s = plotOf(t);
  assert.equal(s.kind, 'trip');
  assert.equal(s.ids[0], foot.id, '足の子が先導');
  s.left = 1; t.c.schemeTurn();
  t.c.schemeAct(foot);
  assert.ok(s.trip && s.trip.left === S.trip.downTurns, '倒れた');
  assert.equal(t.c.schemeMoveCheck(), 'wait', '倒れていて、歩けない');
  const pr = t.exp.units.find((u) => u.adv?.companion === 'priest');
  if (pr) { pr.tx = t.hero.tx - 1; pr.ty = t.hero.ty; t.c.companionTurn(pr); }
  assert.ok(s.trip, '仲間が隣にいても、起こしてくれない');
  t.c.schemeAct(hip);
  assert.ok(t.c.bound, '上に座られた（拘束）');
  assert.ok(t.c.bound.choiceDrainMul >= S.trip.drainMul, '倒れたまま座られると、深い');
  assert.equal(plotOf(t), null);
  assert.equal(t.c.schemeMoveCheck(), null);
}
// 座りに来る前に、起き上がる
{
  const t = setup();
  const foot = at(t, 'soleImp', 1, 0);
  const hip = at(t, 'hipOnee', 4, 4);
  t.c.schemeStart(COMBO_BY_ID2.tripSit, [foot, hip]);
  plotOf(t).left = 1; t.c.schemeTurn();
  t.c.schemeAct(foot);
  for (let i = 0; i < S.trip.downTurns; i++) t.c.schemeTurn();
  assert.equal(plotOf(t), null, '起き上がった：企みは終わり');
  assert.equal(t.c.schemeMoveCheck(), null, '歩ける');
}

// ---- B 3 人のハートの檻：囲んで輪をふさぐ。誰か 1 人を倒すまで消えない ----
{
  const t = setup();
  const us = ['pleadBunny', 'loveBunny', 'pamperOnee'].map((id, i) => at(t, id, 3, i - 1));
  t.c.schemeStart(COMBO_BY_ID2.heartNet, us);
  assert.equal(plotOf(t).kind, 'cage');
  plotOf(t).left = 1; t.c.schemeTurn();
  const cage = t.c.barriers().filter((b) => b.schemeCage);
  assert.ok(cage.length >= 10, `輪をふさいだ（${cage.length} マス）`);
  for (const u of us) assert.equal(chebyshev(u.tx, u.ty, t.hero.tx, t.hero.ty), S.cage.r, '3 人とも輪の上');
  const mp0 = t.c.hs.mp;
  t.c.comboTurn();
  assert.ok(t.c.hs.mp < mp0, '中にいるあいだ、吸われる');
  us[1].hp = 0;
  t.c.gimmickOnKill(us[1]);
  assert.equal(t.c.barriers().filter((b) => b.schemeCage).length, 0, '1 人倒したら、檻が消えた');
  t.c.comboTurn();
  assert.equal(plotOf(t), null, '企みも終わり');
}

// ---- C 見せつけ：片方が冒険者を捕まえ、もう片方が主人公を押さえる。主人公の経験値が、冒険者を責める子へ ----
{
  const t = setup();
  const a = t.exp.spawnAdventurer(ADVENTURERS_BY_ID.npcWarrior, t.hero.tx + 3, t.hero.ty - 2);
  a.adv.met = true;
  const holder = at(t, 'plumpGal', 2, 0);   // むちむちギャルは冒険者を吸わない：押さえる側
  const lead = at(t, 'thighBunny', 3, -1);
  t.c.schemeStart(COMBO_BY_ID2.watchedCling, [holder, lead]);
  assert.equal(plotOf(t).ids[0], lead.id, '冒険者を吸える子が先導');
  const s = plotOf(t);
  assert.equal(s.kind, 'show');
  assert.equal(s.targetId, a.id);
  s.left = 1; t.c.schemeTurn();
  t.c.schemeAct(lead);
  assert.ok(a.adv.binders.includes(lead) && a.adv.schemeShow, '冒険者を捕まえた');
  holder.tx = t.hero.tx + 1; holder.ty = t.hero.ty;
  t.c.schemeAct(holder);
  assert.ok(t.c.bound?.schemeShow, '押さえつけられて、見せつけられる');
  const exp0 = t.c.hs.exp ?? 0;
  const lv0 = t.c.hs.level;
  const lx0 = lead.exp ?? 0;
  t.c.schemeShowTick(S.show.leakSec + 0.1);
  assert.ok((t.c.hs.exp ?? 0) < exp0 || t.c.hs.level < lv0, '主人公の経験値が流れた');
  assert.ok((lead.exp ?? 0) > lx0 || lead.level > 10, '冒険者を責める子が育った');
  const mul = t.c.schemeCfg().show.drainMul;
  assert.equal(a.adv.schemeShow ? mul : 1, S.show.drainMul, '見せつけの冒険者は速く吸われる');
}

// ---- C 催眠の鐘：仲間が数番、敵に回る ----
{
  const t = setup({ join: ['priest'] });
  const pr = t.exp.units.find((u) => u.adv?.companion === 'priest');
  assert.ok(pr, '仲間がいる');
  const a = at(t, 'hypnoSister', 3, 0);
  const b = at(t, 'fallenSister', 3, 1);
  t.c.schemeStart(COMBO_BY_ID2.hypnoBell, [a, b]);
  assert.equal(plotOf(t).kind, 'bell');
  plotOf(t).left = 1; t.c.schemeTurn();
  assert.equal(pr.adv.hypno, S.bell.turns, '鐘で、敵に回った');
  assert.equal(plotOf(t), null);
  pr.tx = t.hero.tx - 1; pr.ty = t.hero.ty;
  const mp0 = t.c.hs.mp;
  t.c.companionTurn(pr);
  assert.ok(t.c.hs.mp < mp0, '仲間に、我慢を吸われる');
  const kg0 = t.c.companionKegare('priest');
  for (let i = 1; i < S.bell.turns; i++) t.c.companionTurn(pr);
  assert.equal(pr.adv.hypno, 0, '我に返った');
  assert.ok(t.c.companionKegare('priest') > kg0, '勇者さまを責めてしまった：穢れ');
}

// ---- 見せ方の違い（2026-12-07）：屋敷の子はお部屋に閉じこめ（二人でも檻）・足と胸の組は、のしかかる ----
{
  const t = setup();
  const a = at(t, COMBO_BY_ID2.wetThighCage.members[0], 3, 0);
  const b = at(t, COMBO_BY_ID2.wetThighCage.members[1], 3, 1);
  t.c.schemeStart(COMBO_BY_ID2.wetThighCage, [a, b]);
  const s = plotOf(t);
  assert.equal(s.kind, 'cage');
  assert.equal(s.text, 'room');
  assert.equal(s.label, SCHEMES.room.label, 'お部屋に閉じこめ');
  s.left = 1; t.c.schemeTurn();
  assert.ok(t.c.barriers().some((b) => b.schemeCage), '二人でも、閉じこめる');
  t.c.gimmickOnKill(Object.assign(a, { hp: 0 }));
  assert.equal(t.c.barriers().filter((b) => b.schemeCage).length, 0, '1 人倒せば、出られる');
}
{
  const t = setup();
  const [m0, m1] = COMBO_BY_ID2.throneFootrest.members;
  const u0 = at(t, m0, 1, 0);
  const u1 = at(t, m1, 0, 2);
  t.c.schemeStart(COMBO_BY_ID2.throneFootrest, [u0, u1]);
  const s = plotOf(t);
  assert.equal(s.kind, 'trip');
  assert.equal(s.text, 'tripBust');
  let said = [];
  t.c.speak = (_u, line) => said.push(line);
  s.left = 1; t.c.schemeTurn();
  const foot = t.exp.units.find((u) => u.id === s.ids[0]);
  foot.tx = t.hero.tx + 1; foot.ty = t.hero.ty;
  t.c.schemeAct(foot);
  assert.ok(s.trip, '倒れた');
  t.c.schemeAct(t.exp.units.find((u) => u.id === s.ids[1]));
  assert.ok(said.includes(SCHEMES.tripBust.sit), `胸でのしかかる台詞（${said.join(' / ')}）`);
}
// 城の子：踊り場へ追いこむ（行き止まりのしくみ。カットインの札も見せ方の名前）
{
  const t = setup();
  const [m0, m1] = COMBO_BY_ID2.bellRush.members;
  const u0 = at(t, m0, 1, 0);
  const u1 = at(t, m1, -1, 0);
  t.c.schemeStart(COMBO_BY_ID2.bellRush, [u0, u1]);
  assert.equal(plotOf(t).kind, 'deadEnd');
  plotOf(t).left = 1; t.c.schemeTurn();
  let fired = null;
  t.c.comboAttack = (_x, _y, o) => { fired = o; };
  t.c.stage = { canStart: () => true, begin: () => {} };
  t.c.schemeAct(u0);
  assert.equal(fired?.boostTag, `♥ ${SCHEMES.stairs.label} ♥`, '二人に挟まれて、踊り場の隅');
}

// ---- C 組の二人で、同じ冒険者を：速い ----
{
  const t = setup();
  const a = t.exp.spawnAdventurer(ADVENTURERS_BY_ID.npcWarrior, t.hero.tx + 3, t.hero.ty);
  const x = at(t, 'plumpGal', 4, 0);
  const y = at(t, 'thighBunny', 2, 0);
  a.adv.binders = [x];
  assert.equal(t.c.schemeNpcPairMul(a), 1, '一人なら、ふつう');
  a.adv.binders = [x, y];
  assert.equal(t.c.schemeNpcPairMul(a), S.npcPair.mul, '組の二人なら、速い');
  const z = at(t, 'soleImp', 3, 1);
  a.adv.binders = [x, z];
  assert.equal(t.c.schemeNpcPairMul(a), 1, '組でない二人は、ふつう');
}

console.log('test-combo-plots: ok');
