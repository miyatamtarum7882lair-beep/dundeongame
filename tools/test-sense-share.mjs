// File: tools/test-sense-share.mjs
// 2026-11-30：NPC との感覚共有（battle/combatSenseShare.js）：つながる条件・ほどける条件・耳の共有・NPC のまき散らし・誘いの印
import assert from 'node:assert/strict';
import { B } from '../src/data/balance.js';
import { createDefaultSave } from '../src/data/saveSchema.js';
import { Exploration } from '../src/dungeon/exploration.js';
import { ADVENTURERS_BY_ID } from '../src/data/adventurers.js';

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
  const open = (x, y) => { for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) if (!exp.map.isWalkable(x + dx, y + dy) || exp.map.heightAt(x + dx, y + dy) !== exp.map.heightAt(x, y)) return false; return true; };
  let s = null;
  for (let y = 6; y < exp.map.h - 6 && !s; y++) for (let x = 6; x < exp.map.w - 6 && !s; x++) if (open(x, y)) s = { x, y };
  if (!s) for (let y = 4; y < exp.map.h - 4 && !s; y++) for (let x = 4; x < exp.map.w - 4 && !s; x++) if (exp.map.isWalkable(x, y)) s = { x, y };
  exp.hero.moveTo(s.x, s.y);
  exp.refresh();
  return { save, exp, c: exp.combat, hero: exp.hero, run: save.currentRun };
}
const S = B.senseShare;
/** 主人公から dx, dy の所に、捕まった冒険者（吸っている子つき） */
function caught(t, dx, dy, defId = 'npcWarrior', girl = 'nekoMaid') {
  const a = t.exp.spawnAdventurer(ADVENTURERS_BY_ID[defId], t.hero.tx + dx, t.hero.ty + dy);
  const e = t.exp.spawnEnemy(girl, a.tx + (dx >= 0 ? 1 : -1), a.ty, 30);
  t.c.adventurerBind(e, a, { force: true });
  return { a, e };
}

// ---- 見入る：3 秒でつながる ----
{
  const t = setup();
  const { a } = caught(t, 3, 0);
  t.c.senseWatchTick(a, 1.5);
  assert.ok(!t.run.senseLink, '1.5 秒では、まだ');
  t.c.senseWatchTick(null, 0.1);   // 目を離すと、数え直し
  t.c.senseWatchTick(a, 2);
  assert.ok(!t.run.senseLink, '続けて見ていないと、つながらない');
  t.c.senseWatchTick(a, 1.2);
  assert.equal(t.run.senseLink?.advId, a.id, '見入って、つながった');
  assert.equal(t.run.senseLink.why, 'watch');
  assert.equal(t.c.senseThread()?.a, a, '糸が見える');
}
// ---- そばにいる：2 ターン ----
{
  const t = setup();
  const { a } = caught(t, 2, 0);
  t.hero.setDir(1, 0);
  t.c.senseTurn();
  assert.ok(!t.run.senseLink, '1 ターンでは、まだ');
  t.c.senseTurn();
  assert.equal(t.run.senseLink?.why, 'near', '2 ターンそばにいて、つながった');
  a.adv.guarantor = false;   // 保証人（見捨てると吸い尽くされる）は、test-spite.mjs で確かめる
  // 2026-12-01：背を向けても・見えなくなっても、ほどけない（ほどけるのは、冒険者が放される・倒れたときだけ）
  t.hero.setDir(-1, 0);
  for (let i = 0; i < 5; i++) t.c.senseTurn();
  assert.ok(t.run.senseLink, '背を向け続けても、ほどけない');
  t.c.exp.map.isVisible = () => false;
  t.c.senseTurn();
  assert.ok(t.run.senseLink, '見えなくなっても、ほどけない');
  // 見えなくても、効き目は続く（2026-12-01：冒険者のこぼれと、主人公のこぼれ）
  { const r = Math.random; Math.random = () => 0; const n0 = t.c.spills().length; try { t.c.sensePulse(a, 0.9); } finally { Math.random = r; } assert.ok(t.c.spills().length > n0, '見えなくても、こぼれる'); }
  t.c.adventurerRelease(a);
  t.c.senseTurn();
  assert.ok(!t.run.senseLink, '放されたら、ほどける');
}
// ---- 離れると、ほどける ----
{
  const t = setup();
  const { a } = caught(t, 3, 0);
  t.c.senseLink(a, 'watch');
  assert.ok(t.run.senseLink);
  a.adv.guarantor = false;   // 保証人（離れると吸い尽くされる）は、test-spite.mjs で
  t.hero.moveTo(a.tx - S.breakRange - 1, a.ty);
  t.c.senseTurn();
  assert.ok(t.run.senseLink, '2026-12-01：離れても、ほどけない（保証人でなければ）');
}
// ---- 同じ弱さ・助けたことがある：捕まった瞬間に ----
{
  const t = setup();
  t.save.persistent.weak = { ...(t.save.persistent.weak ?? {}), bust: 25, mouth: 25, hip: 25, foot: 25, hand: 25 };
  const { a } = caught(t, 3, 0, 'npcWarrior', 'nekoMaid');
  t.c.adventurerRelease(a);
  t.run.senseLink = null;
  const e2 = t.exp.spawnEnemy('bustSuccubus', a.tx, a.ty + 1, 30);
  t.c.adventurerBind(e2, a, { force: true });
  assert.equal(t.run.senseLink?.why, 'weak', '弱い部位を責められて、すぐつながる');
}
{
  const t = setup();
  t.save.persistent.weak = {};
  t.c.p.senseRescued = ['npcThief'];
  const { a } = caught(t, 3, 0, 'npcThief');
  assert.equal(t.run.senseLink?.why, 'rescued', '前に助けた冒険者は、捕まった瞬間につながる');
}
// ---- 助けると、覚える ----
{
  const t = setup();
  const a = t.exp.spawnAdventurer(ADVENTURERS_BY_ID.npcArcher, t.hero.tx + 2, t.hero.ty);
  t.c.adventurerRescued(a);
  assert.ok(t.c.p.senseRescued.includes('npcArcher'));
}
// ---- 耳の共有：その耳からだけ。我慢が減る ----
{
  const t = setup();
  const { a } = caught(t, -3, 0);
  t.c.senseLink(a, 'watch');
  const ses = [];
  t.c.on('se', (x) => ses.push(x));
  const mp0 = t.c.hs.mp;
  for (let i = 0; i < 6; i++) withRandom(0.99, () => t.c.sensePulse(a, 0.5));
  assert.ok(ses.some((x) => x.id === 'npcSuck' && x.ear === 'L'), '左にいる冒険者の音は、左の耳だけ');
  assert.ok(t.c.hs.mp < mp0, '我慢が減る');
}
// ---- NPC のまき散らし：水色の雫。つながっていると、主人公からも ----
{
  const t = setup();
  const { a } = caught(t, 3, 0);
  const n0 = t.c.spills().length;
  withRandom(0, () => t.c.sensePulse(a, 0.2));
  const npc = t.c.spills().filter((s) => s.kind === 'npc');
  assert.ok(npc.length >= 1, '冒険者から、水色の雫がこぼれる');
  assert.equal(t.c.spills().filter((s) => s.kind === 'exp').length, 0, 'つながっていなければ、主人公はこぼれない');
  // 主人公が拾うと、冒険者が持ち直す
  a.adv.elapsed = 20;
  t.c.spillPick(t.hero, npc[0], { hero: true });
  assert.ok(a.adv.elapsed < 20, '拾い戻すと、冒険者が持ち直す');
  // 女の子が拾うと、育つ
  withRandom(0, () => t.c.sensePulse(a, 0.2));
  const s2 = t.c.spills().find((s) => s.kind === 'npc');
  const g = t.exp.spawnEnemy('kissDevil', s2.x, s2.y, 30);
  const lv0 = g.level;
  const xp0 = g.drainExp ?? 0;
  withRandom(0.99, () => t.c.spillPick(g, s2));   // 口移し（隣の子へ渡す）は起きないように
  assert.ok(g.level > lv0 || (g.drainExp ?? 0) !== xp0 || (g.npcLevelCarry ?? 0) > 0, '女の子が拾って、育つ');
  // つながっていると、主人公からも
  t.c.senseLink(a, 'watch');
  const exp0 = t.c.spills().filter((s) => s.kind === 'exp').length;
  withRandom(0, () => t.c.sensePulse(a, 0.2));
  assert.ok(t.c.spills().filter((s) => s.kind === 'exp').length > exp0, 'つながっていると、主人公からもこぼれる');
  void n0;
}
// ---- 誘いの印：乗るとつながる ----
{
  const t = setup();
  const { a } = caught(t, 3, 0);
  withRandom(0.99, () => t.c.senseInviteTry(a));
  assert.ok(!t.run.senseInvite, 'くじに外れれば、置かない');
  withRandom(0, () => t.c.senseInviteTry(a));
  const inv = t.run.senseInvite;
  assert.ok(inv && Math.max(Math.abs(inv.x - a.tx), Math.abs(inv.y - a.ty)) <= 1, '冒険者のそばに印');
  assert.equal(t.c.senseHeroStep(inv.x + 9, inv.y), false);
  assert.equal(t.c.senseHeroStep(inv.x, inv.y), true, '印に乗ると、つながる');
  assert.equal(t.run.senseLink?.why, 'invite');
}
// ---- 放されると、ほどける・同時に 1 人まで ----
{
  const t = setup();
  const { a } = caught(t, 3, 0);
  const { a: b } = caught(t, -3, 0, 'npcThief', 'kissDevil');
  t.c.senseLink(a, 'watch');
  t.c.senseLink(b, 'near');
  assert.equal(t.run.senseLink.advId, b.id, '新しいつながりが優先');
  t.c.adventurerRelease(b);
  assert.equal(t.c.senseLinked(), null, '放されると、ほどける');
}
console.log('test-sense-share: ok');
