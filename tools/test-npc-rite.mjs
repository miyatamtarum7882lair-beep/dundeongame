// File: tools/test-npc-rite.mjs
// 2026-12-04：捧げの儀式（battle/combatNpcRite.js）：捕まった冒険者が祭壇へ連れていかれ、儀式のあと捧げられる。
//   地図の印・あなたの番の帯の中身・叩いて止める・捧げられたときの損・飢えた祭壇に近づいた主人公が捧げられる
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ADVENTURERS_BY_ID } from '../src/data/adventurers.js';
import { weakPct } from '../src/battle/weakness.js';

const R = B.npcRite;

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
  // 横に 9 マス、上下に 2 マス開いた場所
  const open = (x, y) => { for (let dy = -2; dy <= 2; dy++) for (let dx = -1; dx <= 9; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 3; y < exp.map.h - 3 && !s; y++) for (let x = 2; x < exp.map.w - 10 && !s; x++) if (open(x, y)) s = { x, y };
  assert.ok(s, '開けた場所がある');
  exp.hero.moveTo(s.x, s.y);
  exp.fountain = null;
  exp.partAltars = [{ x: s.x + 8, y: s.y, attr: 'bust', offered: 0 }];
  exp.refresh();
  const t = { save, exp, c: exp.combat, hero: exp.hero, s };
  t.a = exp.spawnAdventurer(ADVENTURERS_BY_ID.npcWarrior, s.x + 3, s.y);
  t.e = exp.spawnEnemy('nekoMaid', s.x + 4, s.y, 30);
  t.c.adventurerBind(t.e, t.a, { force: true });
  t.a.adv.rite = null;   // 捕まえたときのくじは、ここでは使わない（決めて確かめる）
  return t;
}
/** 祭壇まで引きずる */
function dragToAltar(t) {
  const dest = t.c.riteDest(t.e);
  assert.equal(dest?.kind, 'altar', '行き先は祭壇');
  t.c.npcRiteMark(t.e, t.a, dest);
  for (let i = 0; i < 80 && t.a.adv.rite?.phase === 'drag'; i++) t.c.npcRiteDrag(t.e, t.a);
  assert.equal(t.a.adv.rite?.phase, 'rite', '祭壇に着いて、儀式が始まった');
}

// ---- 連れていかれる：印が出る・帯の中身 ----
{
  const t = setup();
  const dest = t.c.riteDest(t.e);
  t.c.npcRiteMark(t.e, t.a, dest);
  const m = t.c.npcRiteMarks();
  assert.equal(m.length, 1);
  assert.equal(m[0].phase, 'drag');
  assert.deepEqual([m[0].x, m[0].y], [t.s.x + 8, t.s.y], '印は祭壇の場所');
  const st = t.c.npcBindStatus();
  assert.equal(st.length, 1, 'あなたの番の帯：捕まっている子が 1 人');
  assert.ok(st[0].sec > 0, '残りの秒');
  assert.equal(st[0].rite.phase, 'drag');
}
// ---- 儀式：吸われ方が速い・叩いて放させると途切れる ----
{
  const t = setup();
  dragToAltar(t);
  t.c.adventurerUpdate(0.1);
  assert.ok(t.a.adv.drainMulNow >= R.drainMul - 1e-9, '儀式のあいだは速く吸われる');
  t.c.adventurerRelease(t.a);
  assert.equal(t.a.adv.rite, null, '放させると、儀式は途切れる');
  assert.equal(t.c.npcRiteMarks().length, 0, '印も消える');
}
// ---- 儀式は 50 ターン。そのあいだ冒険者は、吸い尽くされる手前で止められる ----
{
  const t = setup();
  assert.equal(R.turns, 50);
  dragToAltar(t);
  for (let i = 0; i < 600; i++) t.c.adventurerUpdate(0.5);
  assert.ok(t.exp.units.includes(t.a) && !t.a.adv.absorb && !(t.a.adv.down > 0), '儀式のあいだは、吸い尽くされない');
  assert.ok(1 - t.a.adv.vigor > 0.5, 'でも、ぎりぎりまで吸われている');
  assert.equal(t.a.adv.rite?.phase, 'rite');
}
// ---- 捧げられた：冒険者は消え、その子は完全体・主人公に弱さ・飢えた祭壇 ----
{
  const t = setup();
  dragToAltar(t);
  const w0 = weakPct(t.c.p, 'bust');
  const mp0 = t.c.hs.mp;
  for (let i = 0; i < R.turns; i++) t.c.npcRiteTurn();
  assert.ok(!t.exp.units.includes(t.a), '冒険者は捧げられて消えた');
  assert.ok(t.e.perfect, '捧げた子は完全体');
  assert.ok(weakPct(t.c.p, 'bust') >= w0 + R.heroWeak - 1e-9, '主人公に、祭壇の部位の弱さ');
  assert.ok(t.c.hs.mp < mp0, '我慢が削られる');
  const m = t.c.npcRiteMarks();
  assert.equal(m.length, 1);
  assert.equal(m[0].phase, 'hunger', '飢えた祭壇の印');
  // 近づくと、主人公が捧げられる（祭壇へ運ばれる）
  let tac = null;
  t.c.carryDestAct = (e, x) => { tac = { e, ...x }; return 1; };
  const al = t.exp.partAltars[0];
  const spot = [[-1, 0], [-1, -1], [-1, 1], [0, -1], [0, 1]].map(([dx, dy]) => ({ x: al.x + dx, y: al.y + dy })).find((p) => t.exp.walk(p.x, p.y) && !t.exp.unitAt(p.x, p.y));
  t.hero.moveTo(spot.x, spot.y);
  t.exp.busySec = 0;
  t.c.npcRiteTurn();
  assert.ok(tac, '飢えた祭壇に近づいた主人公が、捧げられる');
  assert.equal(tac.dest, 'altar');
  assert.equal(tac.attr, 'bust');
  assert.equal(t.c.npcRiteMarks().length, 0, '捧げられたら、飢えはおさまる');
}
// ---- 間に合わなかった：儀式が終わった瞬間にそばにいると、そのまま捧げられる ----
{
  const t = setup();
  dragToAltar(t);
  let tac = null;
  t.c.carryDestAct = (e, x) => { tac = x; return 1; };
  const al = t.exp.partAltars[0];
  const spot = [[-2, 0], [-2, -1], [-2, 1], [-1, -2], [0, -2], [0, 2]].map(([dx, dy]) => ({ x: al.x + dx, y: al.y + dy })).find((p) => t.exp.walk(p.x, p.y) && !t.exp.unitAt(p.x, p.y));
  t.hero.moveTo(spot.x, spot.y);
  t.exp.busySec = 0;
  for (let i = 0; i < R.turns; i++) t.c.npcRiteTurn();
  assert.ok(tac, '間に合わなかった主人公が、その場所で捧げられる');
}
// ---- 遠くにいれば、すぐには捧げられない（飢えた祭壇は時間でおさまる） ----
{
  const t = setup();
  dragToAltar(t);
  let tac = null;
  t.c.carryDestAct = (e, x) => { tac = x; return 1; };
  t.hero.moveTo(t.s.x - 1, t.s.y);
  for (let i = 0; i < R.turns + R.hungerTurns + 1; i++) t.c.npcRiteTurn();
  assert.equal(tac, null, '近づかなければ、捧げられない');
  assert.equal(t.c.npcRiteMarks().length, 0, '飢えは、時間でおさまる');
}
// ---- 飢えた祭壇へ踏みこむ前に、いちど止まる（もう一度で進む）・危ないマスが分かる ----
{
  const t = setup();
  dragToAltar(t);
  t.c.carryDestAct = () => 1;
  t.hero.moveTo(t.s.x - 1, t.s.y);
  for (let i = 0; i < R.turns; i++) t.c.npcRiteTurn();
  const al = t.exp.partAltars[0];
  assert.equal(t.c.riteDangerAt(al.x - 1, al.y)?.kind, 'hunger', '祭壇のとなりは危ない');
  assert.equal(t.c.riteDangerAt(al.x - 3, al.y), null, '離れれば危なくない');
  // 祭壇の 2 マス手前に立って、1 歩踏みこむ
  const from = { x: al.x - 2, y: al.y };
  for (const u of [...t.exp.units]) if (u !== t.hero && Math.abs(u.tx - al.x) <= 2 && Math.abs(u.ty - al.y) <= 1) t.exp.removeUnit(u);
  t.hero.moveTo(from.x, from.y);
  t.exp.refresh();
  const turn0 = t.exp.turnCount ?? 0;
  assert.equal(t.c.riteStepGuard(from.x + 1, from.y), 'block', 'はじめの 1 歩は止まる');
  assert.deepEqual([t.hero.tx, t.hero.ty], [from.x, from.y], '動いていない');
  assert.equal(t.exp.turnCount ?? 0, turn0, 'ターンも進まない');
  assert.equal(t.c.riteStepGuard(from.x + 1, from.y), null, '同じマスへ、もう一度で進める');
  assert.equal(t.c.riteStepGuard(from.x, from.y - 1), null, '危なくないマスは止めない');
}
console.log('npc rite: ok');
